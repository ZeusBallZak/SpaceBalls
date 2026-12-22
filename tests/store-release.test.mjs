// Store release preflight tests: `node tests/store-release.test.mjs`
// Spawns scripts/store-release-check.mjs against a local mock of the deployed
// static site (positive + negative cases) and checks the release docs/config.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const script = path.join(root, 'scripts', 'store-release-check.mjs');
const PKG = 'com.zeusballzak.spaceballs';
const FP = 'AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89';

let passed = 0;
const failures = [];
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log('  ✓ ' + name);
  } catch (err) {
    failures.push(name + ': ' + (err && err.stack || err));
    console.log('  ✗ ' + name + '\n    ' + (err && err.message || err));
  }
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.wav': 'audio/wav',
};
// Serve only what the deployment should expose (like Vercel with .vercelignore).
const PUBLIC_FILES = ['/', '/index.html', '/style.css', '/privacy.html', '/manifest.webmanifest', '/sw.js', '/src/main.js'];

function startMockSite({ assetlinks = true, leakReadme = false, badFingerprint = false } = {}) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    let p = url.pathname;
    if (p === '/.well-known/assetlinks.json' && assetlinks) {
      const body = JSON.stringify([{
        relation: ['delegate_permission/common.handle_all_urls'],
        target: { namespace: 'android_app', package_name: PKG, sha256_cert_fingerprints: [badFingerprint ? '00:11:22' : FP] },
      }]);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(body);
    }
    if (p === '/README.md' && leakReadme) {
      res.writeHead(200, { 'Content-Type': 'text/markdown' });
      return res.end(read('README.md'));
    }
    let file = null;
    if (p === '/' || p === '/index.html') file = 'index.html';
    else if (PUBLIC_FILES.includes(p)) file = p.slice(1);
    else if (/^\/icons\/icon-(192|512|512-maskable|48-monochrome)\.png$/.test(p)) file = p.slice(1);
    else if (/^\/src\/[a-z0-9_-]+\.js$/.test(p)) file = p.slice(1);
    if (!file) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    const buf = fs.readFileSync(path.join(root, file));
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Content-Length': buf.length });
    res.end(buf);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

function runCheck(url, extra = []) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script, url, ...extra], { cwd: root });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    const timer = setTimeout(() => { try { child.kill(); } catch (_) {} }, 30000);
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, out }); });
  });
}

await test('store preflight passes on a correctly deployed site (manifest, icons, sw, privacy, assetlinks, no dev files)', async () => {
  const { server, port } = await startMockSite();
  try {
    const url = `http://127.0.0.1:${port}`;
    const r = await runCheck(url, [PKG, FP, '--allow-http']);
    assert.equal(r.code, 0, 'preflight exits 0\n' + r.out);
    assert.ok(r.out.includes('PASS  root has the compact #launch-gate'), 'gate present');
    assert.ok(r.out.includes('PASS  no landing/intro page or landing.js on the deployed root'), 'no landing page');
    assert.ok(r.out.includes('PASS  root has the inline WebXR PWA launch bootstrap'), 'inline launch bootstrap deployed');
    assert.ok(r.out.includes('PASS  assetlinks.json authorizes package ' + PKG), 'package verified');
    assert.ok(r.out.includes('PASS  assetlinks.json lists the signing certificate SHA-256 fingerprint'), 'fingerprint verified');
    assert.ok(r.out.includes('PASS  not deployed: /icons/Designer.png'), 'source artwork not deployed');
    assert.ok(r.out.includes('PASS  not deployed: /android.keystore'), 'keystore not deployed');
    assert.ok(r.out.includes('PASS  not deployed: /twa-manifest.json'), 'Bubblewrap manifest not deployed');
    assert.ok(r.out.includes('PASS  icon monochrome 48x48 resolves as 48x48 PNG'), 'monochrome icon checked');
    assert.ok(/\d+ passed, 0 failed\./.test(r.out), 'summary reports zero failures');
    // Without package/fingerprint the assetlinks entry is still checked structurally.
    const r2 = await runCheck(url, ['--allow-http']);
    assert.equal(r2.code, 0, 'preflight without package args also passes');
    // Plain HTTP without --allow-http is rejected (HTTPS required for WebXR / PWA).
    const r3 = await runCheck(url, [PKG, FP]);
    assert.equal(r3.code, 1, 'http origin rejected without --allow-http');
  } finally { server.close(); }
});

await test('store preflight fails on missing assetlinks, wrong fingerprint or leaked dev files', async () => {
  {
    const { server, port } = await startMockSite({ assetlinks: false });
    try {
      const r = await runCheck(`http://127.0.0.1:${port}`, [PKG, FP, '--allow-http']);
      assert.equal(r.code, 1, 'missing assetlinks fails');
      assert.ok(/FAIL  GET \/\.well-known\/assetlinks\.json/.test(r.out), 'reports missing assetlinks');
    } finally { server.close(); }
  }
  {
    const { server, port } = await startMockSite({ badFingerprint: true });
    try {
      const r = await runCheck(`http://127.0.0.1:${port}`, [PKG, FP, '--allow-http']);
      assert.equal(r.code, 1, 'wrong fingerprint fails');
      assert.ok(/FAIL  assetlinks\.json lists the signing certificate SHA-256 fingerprint/.test(r.out), 'reports fingerprint mismatch');
    } finally { server.close(); }
  }
  {
    const { server, port } = await startMockSite({ leakReadme: true });
    try {
      const r = await runCheck(`http://127.0.0.1:${port}`, [PKG, FP, '--allow-http']);
      assert.equal(r.code, 1, 'leaked README.md fails');
      assert.ok(/FAIL  not deployed: \/README\.md/.test(r.out), 'reports leaked file');
    } finally { server.close(); }
  }
});

await test('store release documentation + npm script are present (STORE_RELEASE.md, store:check)', () => {
  assert.ok(fs.existsSync(path.join(root, 'STORE_RELEASE.md')), 'STORE_RELEASE.md exists');
  const doc = read('STORE_RELEASE.md');
  for (const token of ['horizonOSAppMode', 'immersive', 'bubblewrap', 'assetlinks.json', 'ovr-platform-util', 'keystore', 'targetSdk', 'privacy.html', 'Developer Distribution Agreement', 'getDigitalGoodsService', '--age-group', 'app-release-signed.apk']) {
    assert.ok(doc.includes(token), 'STORE_RELEASE.md covers ' + token);
  }
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.scripts['store:check'], 'node scripts/store-release-check.mjs', 'npm run store:check wired');
  assert.ok(pkg.scripts.test.includes('node tests/store-release.test.mjs'), 'store-release test in the npm test chain');
  const vi = read('.vercelignore');
  assert.ok(vi.split(/\r?\n/).includes('icons/Designer.png'), '.vercelignore keeps Designer.png source art off the public host');
  const wf = read('.github/workflows/pages.yml');
  assert.ok(wf.includes('icons/icon-192.png') && wf.includes('icons/icon-512.png') && wf.includes('icons/icon-512-maskable.png') && wf.includes('icons/icon-48-monochrome.png') && !wf.includes('cp -r src audio icons'), 'Pages workflow stages only the four published icon PNGs');
  assert.ok(wf.includes('cp -r src audio _site/') || (wf.includes('cp -r src _site/') && wf.includes('cp -r audio _site/')), 'Pages workflow still stages src + audio');
  assert.ok(fs.existsSync(path.join(root, 'netlify.toml')), 'netlify.toml present for the Netlify host');
  const nt = read('netlify.toml');
  assert.ok(nt.includes('publish = "dist"') && nt.includes('dist/.well-known') && nt.includes('/sw.js'), 'netlify.toml stages the static PWA + assetlinks and sets sw.js headers');
});

await test('Bubblewrap project in the repo is release-ready (immersive mode, SDK levels, assetlinks, no build cache)', () => {
  const twa = JSON.parse(read('twa-manifest.json'));
  assert.equal(twa.packageId, 'com.newearthgames.spaceballs');
  assert.equal(twa.host, 'spaceballsballs.netlify.app');
  assert.equal(twa.isMetaQuest, true);
  assert.equal(twa.horizonOSAppMode, 'immersive', 'immersive WebXR app mode');
  assert.ok(twa.minSdkVersion >= 29 && twa.minSdkVersion <= 34, 'twa minSdkVersion within Meta accepted range (got ' + twa.minSdkVersion + ')');
  assert.equal(twa.enableXRScene, true, 'USE_SCENE permission for mixed reality');
  assert.ok(!twa.features || !twa.features.horizonBilling || !twa.features.horizonBilling.enabled, 'no Horizon Billing (no IAP)');
  const g = read('app/build.gradle');
  assert.ok(/compileSdkVersion 34/.test(g), 'compileSdk 34');
  assert.ok(/minSdkVersion 32/.test(g), 'minSdk 32');
  assert.ok(/targetSdkVersion 34/.test(g) && /ExpiredTargetSdkVersion/.test(g), 'targetSdk 34 with lint suppression');
  assert.ok(!/jcenter\(\)/.test(g + read('build.gradle') + read('settings.gradle')), 'no jcenter() repositories');
  assert.ok(g.includes("resValue \"string\", \"horizonOSAppMode\", 'immersive'"), 'Gradle resValue horizonOSAppMode immersive');
  // Digital Asset Links: real Android namespace + the app package; fingerprint must be the signing cert SHA-256.
  const links = JSON.parse(read('.well-known/assetlinks.json'));
  assert.ok(Array.isArray(links) && links.length >= 1, 'assetlinks array');
  const entry = links.find((l) => l.relation && l.relation.includes('delegate_permission/common.handle_all_urls'));
  assert.ok(entry, 'handle_all_urls relation');
  assert.equal(entry.target.namespace, 'android_app', 'assetlinks target namespace must be android_app');
  assert.equal(entry.target.package_name, 'com.newearthgames.spaceballs');
  assert.ok(Array.isArray(entry.target.sha256_cert_fingerprints) && entry.target.sha256_cert_fingerprints.length >= 1, 'signing cert fingerprint present');
  for (const fp of entry.target.sha256_cert_fingerprints) {
    assert.ok(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(fp), 'SHA-256 fingerprint format: ' + fp);
  }
  // Version 1.01 is consistent across every release file.
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.version, '1.01', 'package.json version 1.01');
  assert.equal(twa.appVersion, '1.01', 'twa-manifest appVersion 1.01');
  assert.equal(twa.appVersionName, '1.01', 'twa-manifest appVersionName 1.01');
  assert.ok(/versionName "1\.01"/.test(g), 'app/build.gradle versionName 1.01');
  assert.ok(read('sw.js').includes("const CACHE_VERSION = 'v1.01-5';"), 'service worker cache version v1.01-5');
  assert.equal(twa.maskableIconUrl, 'https://spaceballsballs.netlify.app/icons/icon-512-maskable.png', 'twa maskable + monochrome icon URLs');
  assert.equal(twa.monochromeIconUrl, 'https://spaceballsballs.netlify.app/icons/icon-48-monochrome.png');
  assert.ok(read('STORE_RELEASE.md').includes('version 1.01') && !read('STORE_RELEASE.md').includes('2.1.0'), 'release guide documents 1.01');
  // Build cache must stay untracked; signing keys never committed.
  const gi = read('.gitignore');
  for (const e of ['.gradle/', 'app/build/', '*.keystore', '*.jks']) assert.ok(gi.split(/\r?\n/).includes(e), '.gitignore includes ' + e);
  const vi = read('.vercelignore');
  for (const e of ['app', 'twa-manifest.json', 'gradlew', 'store_icon.png', 'icons/Designer.png']) assert.ok(vi.split(/\r?\n/).includes(e), '.vercelignore excludes ' + e);
});

console.log(`\n${passed} store release preflight tests passed.`);
if (failures.length > 0) {
  console.error('\nFAILURES:\n' + failures.join('\n\n'));
  process.exitCode = 1;
}
