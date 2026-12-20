// PWA / Meta Horizon Store preparation tests: `node tests/pwa.test.mjs`
// Covers the web app manifest + procedural icons, the service worker (static
// checks and a VM run against mock Cache Storage), the store-PWA auto-launch
// (/ ?pwa=1 / Digital Goods detection), offline notice, XR hidden-session
// pause/resume, Meta-only user-facing copy, the privacy policy page and the
// deployment ignore/workflow files.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(root, p));
const html = read('index.html');
const main = read('src/main.js');
const xr = read('src/xr.js');
const sw = read('sw.js');
const manifest = JSON.parse(read('manifest.webmanifest'));
const pkg = JSON.parse(read('package.json'));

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

function pngInfo(file) {
  const buf = fs.readFileSync(path.join(root, file));
  assert.ok(buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), file + ': PNG signature');
  assert.equal(buf.toString('ascii', 12, 16), 'IHDR', file + ': IHDR first');
  return { buf, width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bitDepth: buf[24], colorType: buf[25] };
}

// ------------------------------------------------------- manifest + icons ---
await test('manifest.webmanifest is a valid installable WebXR PWA manifest with 512px icons', () => {
  assert.equal(manifest.name, 'SpaceBalls');
  assert.equal(manifest.short_name, 'SpaceBalls');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.scope, './', 'relative scope works at the domain root and on project subpaths');
  assert.ok(/\?pwa=1$/.test(manifest.start_url), 'start_url launches the store PWA path (?pwa=1)');
  assert.ok(manifest.start_url.startsWith('./'), 'start_url is relative like scope');
  assert.equal(manifest.id, './');
  assert.equal(manifest.theme_color, '#05030f');
  assert.equal(manifest.background_color, '#05030f');
  assert.ok(typeof manifest.description === 'string' && manifest.description.length >= 30 && manifest.description.length <= 300, 'store-friendly description');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3, 'icons array');
  const icons = Object.fromEntries(manifest.icons.map((i) => [i.purpose + ':' + i.sizes, i]));
  for (const key of ['any:192x192', 'any:512x512', 'maskable:512x512']) {
    const icon = icons[key];
    assert.ok(icon, 'manifest has ' + key + ' icon');
    assert.equal(icon.type, 'image/png');
    const png = pngInfo(icon.src);
    const [w, h] = icon.sizes.split('x').map(Number);
    assert.equal(png.width, w, icon.src + ' width');
    assert.equal(png.height, h, icon.src + ' height');
    assert.equal(png.bitDepth, 8, icon.src + ' 8-bit');
    assert.equal(png.colorType, 2, icon.src + ' 24-bit RGB (store icon requirement)');
    assert.ok(png.buf.length > 15000, icon.src + ' has real rendered artwork');
  }
  // The maskable variant is a distinct, smaller-safe-area rendering.
  assert.ok(!fs.readFileSync(path.join(root, 'icons/icon-512.png')).equals(fs.readFileSync(path.join(root, 'icons/icon-512-maskable.png'))), 'maskable icon differs from the any icon');
  // index.html links the manifest + icons; icons are procedural (no raster <img> tags).
  assert.ok(html.includes('<link rel="manifest" href="manifest.webmanifest" />'), 'index.html links the manifest');
  assert.ok(html.includes('rel="icon"') && html.includes('href="icons/icon-192.png"') && html.includes('href="icons/icon-512.png"'), 'favicon links');
  assert.ok(html.includes('name="description"'), 'meta description');
  assert.ok(!/<img\b/i.test(html), 'no raster <img> tags in index.html');
  assert.ok(pkg.scripts.icons === 'node scripts/generate-icons.mjs' && exists('scripts/generate-icons.mjs'), 'icons are reproducible with npm run icons');
});

// ---------------------------------------------------------- service worker ---
await test('sw.js: shell precache covers every src/*.js + app files, versioned cache, bypass list', () => {
  assert.ok(/const CACHE_VERSION = '[^']+';/.test(sw), 'versioned cache name constant');
  assert.ok(sw.includes("const CACHE_PREFIX = 'spaceballs-';"));
  const m = sw.match(/const SHELL = \[([\s\S]*?)\];/);
  assert.ok(m, 'SHELL array');
  const shell = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
  for (const core of ['./', './index.html', './style.css', './privacy.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png']) {
    assert.ok(shell.includes(core), 'SHELL includes ' + core);
  }
  const srcFiles = fs.readdirSync(path.join(root, 'src')).filter((f) => f.endsWith('.js')).sort();
  for (const f of srcFiles) assert.ok(shell.includes('./src/' + f), 'SHELL includes ./src/' + f);
  for (const entry of shell) {
    if (entry === './') continue;
    assert.ok(exists(entry), 'SHELL entry exists on disk: ' + entry);
  }
  assert.ok(!shell.some((e) => e.includes('/tests/') || e.includes('server.js') || e.includes('certs/')), 'no dev/test files in SHELL');
  assert.ok(sw.includes("p.indexOf('/api/') !== -1") && sw.includes("p.indexOf('/tests/') !== -1") && sw.includes("p.indexOf('/.well-known/') !== -1") && sw.includes("p.endsWith('/sw.js')"), 'bypass list for API/tests/assetlinks/sw.js');
  assert.ok(sw.includes("addEventListener('install'") && sw.includes("addEventListener('activate'") && sw.includes("addEventListener('fetch'"), 'install/activate/fetch listeners');
  assert.ok(sw.includes('self.skipWaiting()') && sw.includes('self.clients.claim()'), 'new worker activates immediately');
  assert.ok(sw.includes('caches.keys()') && sw.includes('caches.delete(key)'), 'old cache versions are purged');
  assert.ok(sw.includes("request.mode === 'navigate'") && sw.includes("networkFirst(request, './index.html')"), 'navigations are network-first with cached shell fallback');
  assert.ok(sw.includes("url.pathname.indexOf('/audio/') !== -1") && sw.includes('staleWhileRevalidate(request)'), 'audio is stale-while-revalidate');
});

await test('sw.js behaviour (VM + mock Cache Storage): precache, cleanup, network-first shell, SWR audio, bypass', async () => {
  const ORIGIN = 'https://game.test';
  const resolveUrl = (u) => new URL(typeof u === 'string' ? u : u.url, ORIGIN + '/sw.js').href;
  const response = (body, status = 200, type = 'basic') => ({
    body, status, type,
    clone() { return response(body, status, type); },
  });
  const stores = new Map();
  const openCache = (name) => {
    if (!stores.has(name)) {
      const map = new Map();
      stores.set(name, {
        map,
        async addAll(list) { for (const u of list) map.set(resolveUrl(u), response('cached:' + resolveUrl(u))); },
        async put(req, res) { map.set(resolveUrl(req), res); },
        async match(req, opts = {}) {
          const key = resolveUrl(req);
          if (map.has(key)) return map.get(key);
          if (opts.ignoreSearch) {
            const noQ = key.split('?')[0];
            for (const [k, v] of map) if (k.split('?')[0] === noQ) return v;
          }
          return undefined;
        },
      });
    }
    return stores.get(name);
  };
  const caches = {
    async open(name) { return openCache(name); },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); },
  };
  const handlers = {};
  let skipWaitingCalls = 0, claimCalls = 0;
  const fetchCalls = [];
  let fetchImpl = async (req) => { fetchCalls.push(resolveUrl(req)); return response('network:' + resolveUrl(req)); };
  const sandbox = {
    URL,
    caches,
    Response: { error: () => response('', 0, 'error') },
    fetch: (req) => fetchImpl(req),
    self: null,
  };
  sandbox.self = {
    location: new URL(ORIGIN + '/sw.js'),
    addEventListener(type, fn) { (handlers[type] = handlers[type] || []).push(fn); },
    skipWaiting() { skipWaitingCalls++; return Promise.resolve(); },
    clients: { claim() { claimCalls++; return Promise.resolve(); } },
  };
  const ctx = vm.createContext(sandbox);
  vm.runInContext(sw, ctx, { filename: 'sw.js' });
  const env = vm.runInContext('({ CACHE_NAME, CACHE_VERSION, SHELL })', ctx);
  assert.ok(env.CACHE_NAME.includes(env.CACHE_VERSION) && env.SHELL.length >= 80, 'SW environment loaded');

  const fire = async (type, extra = {}) => {
    const pending = [];
    const event = { ...extra, waitUntil(p) { pending.push(p); }, respondWith(p) { this._response = p; } };
    for (const fn of handlers[type] || []) fn(event);
    await Promise.all(pending);
    return event;
  };

  // install: every SHELL file is precached.
  await fire('install');
  assert.equal(skipWaitingCalls, 1, 'skipWaiting called on install');
  const cache = await caches.open(env.CACHE_NAME);
  for (const entry of env.SHELL) assert.ok(cache.map.has(resolveUrl(entry)), 'precached ' + entry);

  // activate: older spaceballs caches are deleted, unrelated caches kept.
  stores.set('spaceballs-old', {});
  stores.set('other-app', {});
  await fire('activate');
  assert.ok(!stores.has('spaceballs-old'), 'old versioned cache deleted');
  assert.ok(stores.has('other-app'), 'unrelated cache untouched');
  assert.ok(stores.has(env.CACHE_NAME), 'current cache kept');
  assert.equal(claimCalls, 1, 'clients.claim called on activate');

  // bypassed requests are never intercepted.
  for (const url of [ORIGIN + '/api/info', ORIGIN + '/tests/pwa.test.mjs', ORIGIN + '/.well-known/assetlinks.json', ORIGIN + '/sw.js', 'https://other.test/src/main.js']) {
    const ev = await fire('fetch', { request: { url, method: 'GET', mode: 'cors' } });
    assert.equal(ev._response, undefined, 'not intercepted: ' + url);
  }
  let ev = await fire('fetch', { request: { url: ORIGIN + '/src/main.js', method: 'POST', mode: 'cors' } });
  assert.equal(ev._response, undefined, 'POST not intercepted');

  // network-first shell file: online uses network + caches it.
  fetchCalls.length = 0;
  ev = await fire('fetch', { request: { url: ORIGIN + '/src/custom.js', method: 'GET', mode: 'cors' } });
  let res = await ev._response;
  assert.equal(res.body, 'network:' + ORIGIN + '/src/custom.js', 'online shell file comes from network');
  assert.ok(cache.map.has(ORIGIN + '/src/custom.js'), 'network shell response cached');

  // offline shell file: falls back to cache.
  fetchImpl = async () => { throw new Error('offline'); };
  ev = await fire('fetch', { request: { url: ORIGIN + '/src/custom.js', method: 'GET', mode: 'cors' } });
  res = await ev._response;
  assert.equal(res.body, 'network:' + ORIGIN + '/src/custom.js', 'offline shell file served from cache');

  // offline navigation with a query string falls back to the cached index.html/root shell.
  ev = await fire('fetch', { request: { url: ORIGIN + '/?pwa=1', method: 'GET', mode: 'navigate' } });
  res = await ev._response;
  assert.ok(res && res.status === 200 && res.body.startsWith('cached:'), 'offline navigation falls back to the cached index.html shell');
  assert.ok(cache.map.has(ORIGIN + '/index.html') && cache.map.has(ORIGIN + '/'), 'root and index.html shells are precached');

  // online navigation uses the network.
  fetchImpl = async (req) => response('<html>fresh ' + resolveUrl(req) + '</html>');
  ev = await fire('fetch', { request: { url: ORIGIN + '/?pwa=1', method: 'GET', mode: 'navigate' } });
  res = await ev._response;
  assert.ok(res.body.startsWith('<html>fresh'), 'online navigation is network-first');

  // audio: stale-while-revalidate -> first fetch network+cache, second returns cache then refreshes.
  const audioUrl = ORIGIN + '/audio/voice/blaster.wav';
  let audioFetches = 0;
  fetchImpl = async () => response('wav-v' + (++audioFetches));
  ev = await fire('fetch', { request: { url: audioUrl, method: 'GET', mode: 'no-cors' } });
  res = await ev._response;
  assert.equal(res.body, 'wav-v1', 'first audio fetch comes from the network');
  assert.ok(cache.map.has(audioUrl), 'audio cached after first fetch');
  ev = await fire('fetch', { request: { url: audioUrl, method: 'GET', mode: 'no-cors' } });
  res = await ev._response;
  assert.equal(res.body, 'wav-v1', 'second audio fetch returns the cached copy immediately');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert.equal(cache.map.get(audioUrl).body, 'wav-v2', 'background revalidation refreshes the cached audio');

  // offline audio that was never cached -> Response.error(), no throw.
  fetchImpl = async () => { throw new Error('offline'); };
  ev = await fire('fetch', { request: { url: ORIGIN + '/audio/voice/unknown.wav', method: 'GET', mode: 'no-cors' } });
  res = await ev._response;
  assert.ok(res && res.type === 'error', 'uncached offline audio resolves to Response.error()');
});

// ------------------------------------------------- main.js / xr.js wiring ---
await test('store PWA auto-launch: ?pwa=1 / Digital Goods detection calls enterXR() with no landing tap; normal browser keeps landing', () => {
  assert.ok(main.includes('function isStoreInstalledPwa() {') && main.includes("return typeof window.getDigitalGoodsService === 'function';"), 'installed-PWA detection uses getDigitalGoodsService');
  assert.ok(main.includes("params.get('pwa') === '1'"), '?pwa=1 launch flag');
  assert.ok(main.includes("const pwaLaunch = (isStoreInstalledPwa() && arOk) || params.get('pwa') === '1';"), 'PWA launch requires Digital Goods AND immersive-ar support (desktop Chromium can expose getDigitalGoodsService too)');
  assert.ok(main.indexOf('arOk = await isImmersiveARSupported();') < main.indexOf('const pwaLaunch = (isStoreInstalledPwa() && arOk)'), 'immersive-ar support is checked before the PWA launch decision');
  const launchFn = main.slice(main.indexOf('function launchFromPwa()'), main.indexOf("window.addEventListener('online'"));
  assert.ok(launchFn.includes('app.pwaLaunch = true;') && launchFn.includes('enterXR();'), 'PWA launch enters XR immediately');
  assert.ok(!launchFn.includes('await '), 'requestSession is called without losing the app-icon user activation');
  const boot = main.slice(main.indexOf('const pwaLaunch = (isStoreInstalledPwa()'));
  assert.ok(boot.indexOf('if (pwaLaunch) {') < boot.indexOf("params.get('preview') === '1'") && boot.includes('launchFromPwa();'), 'PWA launch checked before desktop preview');
  assert.ok(boot.includes('return;'), 'PWA launch does not fall through to the landing-page flow');
  assert.ok(boot.includes("params.get('preview') === '1'") && boot.includes('startDesktop();'), 'normal preview path preserved for browsers');
  // manifest start_url ??pwa=1 and main.js flag agree.
  assert.ok(manifest.start_url.includes('?pwa=1'));
});

await test('offline notice: shown when navigator.onLine is false and PWA launch waits for the online event', () => {
  assert.ok(main.includes('function showOfflineNotice() {') && main.includes('needs an internet connection to load'), 'offline notice copy');
  const launchFn = main.slice(main.indexOf('function launchFromPwa()'), main.indexOf("window.addEventListener('online'"));
  assert.ok(launchFn.includes('if (!navigator.onLine) {') && launchFn.includes('pwaLaunchPending = true;') && launchFn.includes('showOfflineNotice();'), 'PWA launch defers while offline');
  const onOnline = main.slice(main.indexOf("window.addEventListener('online'"), main.indexOf('(async () => {', main.indexOf("window.addEventListener('online'")));
  assert.ok(onOnline.includes('if (pwaLaunchPending) {') && onOnline.includes('launchFromPwa();'), 'online event retries the PWA launch');
  assert.ok(main.includes('if (!navigator.onLine) showOfflineNotice();'), 'regular landing also warns when offline');
});

await test('XR hidden-session pause: visibilitychange stops music/audio and skips simulation; resumes on visible', () => {
  assert.ok(xr.includes('constructor({ gl, overlayEl, onSelect, onEnd, onVisibility })') && xr.includes('this.onVisibility = onVisibility || null;'), 'XRSessionController accepts onVisibility');
  assert.ok(xr.includes("session.addEventListener('visibilitychange', this._onVisibility);"), 'session visibilitychange listener registered');
  assert.ok(xr.includes('session.removeEventListener(\'visibilitychange\', this._onVisibility);'), 'listener removed on session end');
  assert.ok(xr.includes('cb(this.session ? this.session.visibilityState : \'hidden\')'), 'forwards session.visibilityState');
  assert.ok(main.includes('onVisibility: handleXRVisibility,') && main.includes('function handleXRVisibility(state) {'), 'main wires handleXRVisibility');
  const hv = main.slice(main.indexOf('function handleXRVisibility(state) {'), main.indexOf('function handleXREnd()'));
  assert.ok(hv.includes("const hidden = state !== 'visible';"), 'treats any non-visible state as hidden');
  assert.ok(hv.includes('suspendAmbientAudio();'), 'stops music + suspends audio on hide');
  assert.ok(hv.includes('app.xrCtrl.rays.clear();') && hv.includes('app.xrCtrl.pointerRays.length = 0;'), 'clears controller rays while hidden');
  assert.ok(hv.includes('audio.unlock();') && hv.includes('startAmbientMusic();'), 'resumes audio + music on visible');
  assert.ok(hv.includes('app.xrLastTime = 0;'), 'fresh dt after resume');
  const susp = main.slice(main.indexOf('function suspendAmbientAudio() {'), main.indexOf('const game = new Game('));
  assert.ok(susp.includes('music.stop();') && susp.includes("ctx.state === 'running'") && susp.includes('ctx.suspend()'), 'suspendAmbientAudio stops music and suspends the AudioContext');
  const frame = main.slice(main.indexOf('function onXRFrame(time, frame) {'), main.indexOf('if (app.loading) {', main.indexOf('function onXRFrame(time, frame) {')));
  assert.ok(frame.includes('if (xrPaused) {') && frame.includes('app.xrLastTime = 0;'), 'XR frame loop skips simulation while paused');
  assert.ok(main.includes('if (app.mode !== \'xr\' || app.loading || xrPaused) return;'), 'XR select input ignored while paused');
  assert.ok(main.includes('cleanupXR') && main.slice(main.indexOf('function cleanupXR() {'), main.indexOf('// ----------------------------------------------------------- desktop preview')).includes('xrPaused = false;'), 'cleanup resets the pause state');
  // Desktop preview: hidden tab also pauses music/audio.
  const vis = main.slice(main.indexOf("let desktopMusicPaused = false;"), main.indexOf("window.addEventListener('resize'"));
  assert.ok(vis.includes('desktopMusicPaused = true;') && vis.includes('suspendAmbientAudio();') && vis.includes('startAmbientMusic();'), 'desktop visibilitychange pauses and resumes music');
});

await test('user-facing copy is Meta Quest only and store-safe (no Pico / other platforms / dev text in PWA errors)', () => {
  assert.ok(!/Pico/i.test(html + main + xr), 'no Pico mentions in index.html / main.js / xr.js');
  assert.ok(!/Vision Pro|HoloLens|SteamVR|PSVR|PlayStation VR/i.test(html + main), 'no other-platform headset names');
  assert.ok(!html.includes('other depth-sensing immersive-ar devices'), 'footer no longer mentions other devices');
  assert.ok(html.includes('Best on Meta Quest 3 / 3S'), 'footer names Meta Quest 3 / 3S');
  assert.ok(html.includes('href="privacy.html"') && html.includes('>Privacy policy</a>'), 'landing footer links the privacy policy');
  assert.ok(main.includes('Meta Quest 3 / 3S in Meta Quest Browser'), 'support messages name Meta Quest Browser on Meta Quest 3 / 3S');
  const catchBlock = main.slice(main.indexOf('if (app.pwaLaunch) {', main.indexOf('async function enterXR()')), main.indexOf('let xrPaused = false;'));
  assert.ok(catchBlock.includes('SpaceBalls could not start the mixed-reality session.') && catchBlock.includes('Make sure mixed reality is available on your headset, then try again.'), 'friendly PWA error copy');
  assert.ok(catchBlock.includes('isLocalDevHost()') && !/adb reverse[^\n]*\n[^\n]*showError/.test(catchBlock.replace(/`adb reverse tcp:8080 tcp:8080`/g, '')), 'dev hints only on local hosts');
  const devFn = main.slice(main.indexOf('function isLocalDevHost() {'), main.indexOf('function showFatal('));
  assert.ok(devFn.includes("h === 'localhost'") && devFn.includes("h === '127.0.0.1'"), 'dev host check');
  assert.ok(catchBlock.indexOf('isLocalDevHost()') < catchBlock.indexOf('adb reverse'), 'adb hint only inside the local-dev-host branch');
  const pwaSection = main.slice(main.indexOf('// ------------------------------------------------ PWA launch & offline ---'));
  assert.ok(!/adb reverse/.test(pwaSection), 'no adb hints in the PWA launch / offline path');
});

await test('service worker registration in main.js (best-effort on load)', () => {
  assert.ok(main.includes("if ('serviceWorker' in navigator) {"));
  assert.ok(main.includes("navigator.serviceWorker.register('./sw.js').catch(() => {});"), 'registers ./sw.js relative to the page');
  assert.ok(main.includes("if (document.readyState === 'complete') registerServiceWorker();"), 'handles late module execution');
});

// ------------------------------------------------------------ privacy page ---
await test('privacy.html: complete, labelled privacy policy (no data collected, passthrough on-device, deletion + contact)', () => {
  const p = read('privacy.html');
  assert.ok(/^<!DOCTYPE html>/i.test(p) && p.includes('<html lang="en">') && p.includes('name="viewport"'), 'valid standalone HTML page');
  for (const heading of ['Privacy Policy', 'Last updated', 'Data we collect', 'How we use data', 'Passthrough camera, depth and room data', 'On-device storage', 'Hosting logs', 'Data deletion requests', 'Children', 'Changes to this policy', 'Contact']) {
    assert.ok(p.includes(heading), 'privacy policy section: ' + heading);
  }
  assert.ok(/do <strong>not<\/strong> collect any personal information/i.test(p), 'states no personal data is collected');
  assert.ok(/no accounts, no ads, no analytics/i.test(p), 'summary: no accounts/ads/analytics');
  assert.ok(/never recorded, stored, saved to the device, or transmitted/i.test(p), 'camera/depth data stays on device');
  assert.ok(p.includes('github.com/ZeusBallZak/SpaceBalls/issues') && p.includes('href="https://github.com/ZeusBallZak/SpaceBalls/issues"'), 'working contact/deletion channel');
  assert.ok(!/TODO|lorem|example\.com|\[insert|placeholder/i.test(p), 'no placeholder text');
  assert.ok(!/<script\b/i.test(p) && !/<img\b[^>]*src="https?:/i.test(p), 'no scripts / external images');
  assert.ok(p.includes('href="./"') && p.includes('href="icons/icon-192.png"'), 'links back to the game with local icon');
  assert.ok(fs.statSync(path.join(root, 'privacy.html')).size > 3000, 'full policy text');
});

// ------------------------------------------------------- deployment files ---
await test('deployment config ignores dev/test files (Vercel ignore + headers, GitHub Pages workflow, signing keys ignored)', () => {
  assert.ok(exists('.vercelignore') && exists('vercel.json') && exists('.github/workflows/pages.yml'), 'deploy files exist');
  const vi = read('.vercelignore');
  for (const entry of ['tests', 'certs', 'scripts', 'server.js', 'README.md', '.git', '*.keystore', '*.jks']) {
    assert.ok(vi.split(/\r?\n/).includes(entry), '.vercelignore excludes ' + entry);
  }
  const vj = JSON.parse(read('vercel.json'));
  assert.ok(Array.isArray(vj.headers), 'vercel.json headers');
  const swHeader = vj.headers.find((h) => h.source === '/sw.js');
  assert.ok(swHeader && swHeader.headers.some((h) => h.key === 'Cache-Control' && /no-cache/.test(h.value)), 'sw.js is never stale-cached');
  const mfHeader = vj.headers.find((h) => h.source === '/manifest.webmanifest');
  assert.ok(mfHeader && mfHeader.headers.some((h) => h.key === 'Content-Type' && /application\/manifest\+json/.test(h.value)), 'manifest served as application/manifest+json');
  assert.ok(vj.headers.some((h) => h.source === '/.well-known/assetlinks.json'), 'assetlinks.json header rule ready');
  const wf = read('.github/workflows/pages.yml');
  for (const t of ['cp index.html style.css privacy.html manifest.webmanifest sw.js _site/', 'cp -r src audio icons _site/', 'actions/upload-pages-artifact', 'actions/deploy-pages']) {
    assert.ok(wf.includes(t), 'pages workflow stages: ' + t);
  }
  assert.ok(!/cp -r (tests|certs|scripts)|cp server\.js/.test(wf), 'pages workflow never stages tests/certs/scripts/server');
  assert.ok(wf.includes('.well-known') && wf.includes('CNAME'), 'pages workflow supports assetlinks + custom domain CNAME');
  const gi = read('.gitignore');
  for (const entry of ['.vercel/', '_site/', '*.keystore', '*.jks', 'certs/']) assert.ok(gi.split(/\r?\n/).includes(entry), '.gitignore excludes ' + entry);
});

console.log(`\n${passed} PWA / store preparation tests passed.`);
if (failures.length > 0) {
  console.error('\nFAILURES:\n' + failures.join('\n\n'));
  process.exitCode = 1;
}
