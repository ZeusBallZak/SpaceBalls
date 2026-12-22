#!/usr/bin/env node
// SpaceBalls — Meta Horizon Store release preflight (zero dependencies).
//
//   node scripts/store-release-check.mjs <baseUrl> [packageName] [sha256Fingerprint] [--allow-http]
//   npm run store:check -- https://<domain> com.zeusballzak.spaceballs "AB:CD:...:EF"
//
// Checks the DEPLOYED site (before packaging with Bubblewrap / uploading):
//   - HTTPS origin (use --allow-http only for local mocks/tests)
//   - / serves the direct-MR shell: launch gate present, no #landing page, no
//     desktop preview buttons, manifest linked
//   - /manifest.webmanifest is valid JSON with the right content type,
//     standalone display, same-origin start_url inside scope, and 192/512
//     any + 512 maskable PNG icons that resolve and match their declared sizes
//   - /sw.js, /privacy.html are reachable
//   - /.well-known/assetlinks.json lists the package name + signing cert
//     SHA-256 fingerprint (required for an immersive TWA to launch)
//   - dev/test/signing files are NOT publicly served (server.js, certs,
//     tests, scripts, package.json, README.md, keystores, Designer.png)
//
// Exits 0 when every check passes, 1 otherwise.

const args = process.argv.slice(2);
const allowHttp = args.includes('--allow-http');
const positional = args.filter((a) => !a.startsWith('--'));
const baseArg = positional[0];
const packageName = positional[1] || '';
const fingerprint = (positional[2] || '').toUpperCase().replace(/[^0-9A-F]/g, '');

if (!baseArg) {
  console.error('Usage: node scripts/store-release-check.mjs <baseUrl> [packageName] [sha256Fingerprint] [--allow-http]');
  process.exit(2);
}

let base;
try {
  base = new URL(baseArg);
  if (!/^https?:$/.test(base.protocol)) throw new Error('http(s) only');
} catch (err) {
  console.error('Invalid base URL: ' + baseArg);
  process.exit(2);
}
if (!allowHttp && base.protocol !== 'https:') {
  console.error('FAIL  origin is HTTPS: ' + base.origin + ' (use --allow-http only for local checks)');
  process.exit(1);
}
const ORIGIN = base.origin;
const BASE = ORIGIN + base.pathname.replace(/\/+$/, '');
const basePath = base.pathname.replace(/\/+$/, '') + '/';

let passed = 0;
let failed = 0;
function report(ok, name, detail) {
  if (ok) { passed++; console.log('PASS  ' + name + (detail ? ' — ' + detail : '')); }
  else { failed++; console.log('FAIL  ' + name + (detail ? ' — ' + detail : '')); }
}

async function get(url, asBuffer = false) {
  try {
    const res = await fetch(url, { redirect: 'manual' });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (asBuffer) {
      const buf = Buffer.from(await res.arrayBuffer());
      return { ok: true, status: res.status, ct, buf, text: '' };
    }
    const text = await res.text();
    return { ok: true, status: res.status, ct, text, buf: null };
  } catch (err) {
    return { ok: false, status: 0, ct: '', text: '', buf: null, error: err && err.message ? err.message : String(err) };
  }
}

function pngSize(buf) {
  if (!buf || buf.length < 26) return null;
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!buf.subarray(0, 8).equals(sig) || buf.toString('ascii', 12, 16) !== 'IHDR') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bitDepth: buf[24], colorType: buf[25] };
}

async function main() {
  console.log('SpaceBalls store release preflight — ' + BASE + '\n');

  // 1) Root document: direct-MR shell, no landing page, no desktop preview.
  const root = await get(BASE + '/');
  const rootOk = root.ok && root.status === 200;
  report(rootOk, 'GET / returns 200', rootOk ? root.ct : (root.error || 'status ' + root.status));
  const html = root.text || '';
  report(rootOk && /text\/html/.test(root.ct), 'root is text/html');
  report(html.includes('id="launch-gate"'), 'root has the compact #launch-gate');
  report(html.includes('<link rel="manifest" href="manifest.webmanifest"'), 'root links manifest.webmanifest');
  report(!html.includes('id="landing"') && !html.includes('landing.js'), 'no landing/intro page or landing.js on the deployed root');
  report(!html.includes('btn-preview') && !html.includes('btn-leave-preview'), 'no desktop preview buttons');
  report(html.includes('<script type="module" src="./src/main.js"></script>'), 'main.js module referenced');
  report(html.includes('window.__sballsXrBoot') && html.includes("typeof window.getDigitalGoodsService === 'function'"), 'root has the inline WebXR PWA launch bootstrap (Digital Goods / installed TWA signals)');

  // 2) Manifest.
  const manRes = await get(BASE + '/manifest.webmanifest');
  report(manRes.ok && manRes.status === 200, 'GET /manifest.webmanifest returns 200', manRes.ok ? manRes.ct : (manRes.error || 'status ' + manRes.status));
  report(manRes.ok && /application\/manifest\+json/.test(manRes.ct), 'manifest content-type is application/manifest+json', manRes.ct || 'missing');
  let manifest = null;
  try { manifest = JSON.parse(manRes.text); } catch (_) { manifest = null; }
  report(!!manifest, 'manifest is valid JSON');
  if (manifest) {
    report(manifest.name === 'Space Balls' && manifest.short_name === 'Space Balls', 'manifest name/short_name = Space Balls');
    report(manifest.display === 'standalone', 'manifest display = standalone');
    let start = null, scope = null;
    try { start = new URL(manifest.start_url || './', BASE + '/manifest.webmanifest'); } catch (_) {}
    try { scope = new URL(manifest.scope || './', BASE + '/manifest.webmanifest'); } catch (_) {}
    const startOk = !!(start && scope && start.origin === ORIGIN && start.pathname.startsWith(scope.pathname));
    report(startOk, 'start_url is same-origin and inside scope', manifest.start_url + ' / ' + manifest.scope);
    const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
    const wanted = [['any', '192x192'], ['any', '512x512'], ['maskable', '512x512'], ['monochrome', '48x48']];
    for (const [purpose, sizes] of wanted) {
      const icon = icons.find((i) => String(i.purpose || '').split(/\s+/).includes(purpose) && i.sizes === sizes);
      if (!icon) { report(false, `manifest icon ${purpose} ${sizes}`); continue; }
      const iconUrl = new URL(icon.src, BASE + '/manifest.webmanifest').href;
      const got = await get(iconUrl, true);
      const info = got.ok && got.status === 200 ? pngSize(got.buf) : null;
      const [w, h] = sizes.split('x').map(Number);
      const ok = !!(info && info.width === w && info.height === h && /image\/png/.test(got.ct));
      report(ok, `icon ${purpose} ${sizes} resolves as ${w}x${h} PNG`, iconUrl.replace(ORIGIN, ''));
    }
  }

  // 3) Service worker + privacy policy.
  const swRes = await get(BASE + '/sw.js');
  report(swRes.ok && swRes.status === 200 && /javascript/.test(swRes.ct) && swRes.text.includes('const CACHE_VERSION'), 'GET /sw.js returns the versioned service worker', swRes.ok ? swRes.ct : (swRes.error || 'status ' + swRes.status));
  const priv = await get(BASE + '/privacy.html');
  report(priv.ok && priv.status === 200 && /text\/html/.test(priv.ct) && priv.text.includes('Privacy Policy') && priv.text.includes('Data we collect'), 'GET /privacy.html returns the privacy policy');

  // 4) Digital Asset Links (TWA verification — required for immersive launch).
  const alRes = await get(ORIGIN + '/.well-known/assetlinks.json');
  report(alRes.ok && alRes.status === 200, 'GET /.well-known/assetlinks.json returns 200', alRes.ok ? ('status ' + alRes.status) : (alRes.error || 'status ' + alRes.status));
  let links = null;
  try { links = JSON.parse(alRes.text); } catch (_) { links = null; }
  report(Array.isArray(links), 'assetlinks.json is a JSON array');
  if (Array.isArray(links)) {
    const targetOk = (t) => t && Array.isArray(t.relation) && t.relation.includes('delegate_permission/common.handle_all_urls') && t.target && t.target.namespace === 'android_app';
    if (packageName) {
      const match = links.find((t) => targetOk(t) && t.target.package_name === packageName);
      report(!!match, 'assetlinks.json authorizes package ' + packageName);
      if (match && fingerprint) {
        const fps = (match.target.sha256_cert_fingerprints || []).map((f) => String(f).toUpperCase().replace(/[^0-9A-F]/g, ''));
        report(fps.includes(fingerprint), 'assetlinks.json lists the signing certificate SHA-256 fingerprint');
      }
    } else {
      report(links.some(targetOk), 'assetlinks.json has a handle_all_urls android_app entry (pass packageName + fingerprint to verify them)');
    }
  }

  // 5) Dev/test/signing files must never be served from the public host.
  for (const path of ['/server.js', '/certs/key.pem', '/tests/extended.test.mjs', '/package.json', '/README.md', '/scripts/generate-icons.mjs', '/android.keystore', '/icons/Designer.png', '/twa-manifest.json', '/app/build.gradle', '/build.gradle', '/gradlew', '/store_icon.png', '/manifest-checksum.txt', '/netlify.toml']) {
    const res = await get(ORIGIN + path);
    report(res.ok && res.status !== 200, 'not deployed: ' + path, res.ok ? 'status ' + res.status : 'unreachable');
  }

  console.log(`\n${passed} passed, ${failed} failed.`);
  process.exitCode = failed > 0 ? 1 : 0;
}

main().catch((err) => {
  console.error('Preflight crashed: ' + (err && err.stack || err));
  process.exitCode = 1;
});
