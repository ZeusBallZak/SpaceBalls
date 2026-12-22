// PWA / Meta Horizon Store preparation tests: `node tests/pwa.test.mjs`
// Covers the web app manifest + icons, the service worker (static checks and a
// VM run against mock Cache Storage), the store-installed PWA auto-launch
// (Digital Goods detection + immersive-ar), offline notice, XR hidden-session
// pause/resume, Meta-only user-facing copy, the privacy policy page and the
// deployment ignore/workflow files.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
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

// True when every pixel of an 8-bit RGBA PNG has alpha 255 (store icons must
// be opaque — no transparency or rounded corners).
function pngAllOpaque(buf) {
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20), ct = buf[25];
  if (ct !== 6) return true;
  const idat = [];
  for (let p = 8; p < buf.length;) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString('ascii', p + 4, p + 8);
    if (type === 'IDAT') idat.push(buf.subarray(p + 8, p + 8 + len));
    if (type === 'IEND') break;
    p += 12 + len;
  }
  const bpp = 4, stride = w * bpp, raw = zlib.inflateSync(Buffer.concat(idat));
  let prev = Buffer.alloc(stride), off = 0;
  for (let y = 0; y < h; y++) {
    const ft = raw[off++];
    const line = Buffer.from(raw.subarray(off, off + stride));
    off += stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? line[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      if (ft === 1) v = (v + a) & 255;
      else if (ft === 2) v = (v + b) & 255;
      else if (ft === 3) v = (v + ((a + b) >> 1)) & 255;
      else if (ft === 4) {
        const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
        v = (v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
      }
      line[x] = v;
    }
    for (let x = 3; x < stride; x += 4) if (line[x] !== 255) return false;
    prev = line;
  }
  return true;
}

// ------------------------------------------------------- manifest + icons ---
await test('manifest.webmanifest is a valid installable WebXR PWA manifest with 512px icons', () => {
  assert.equal(manifest.name, 'Space Balls');
  assert.equal(manifest.short_name, 'Space Balls');
  assert.equal(manifest.display, 'standalone');
  assert.ok(['./', '/'].includes(manifest.scope), 'scope resolves to the web root (relative or root-absolute)');
  assert.ok(['./', '/'].includes(manifest.start_url), 'start_url is the app root (direct mixed-reality launch)');
  assert.ok(['./', '/'].includes(manifest.id), 'manifest id');
  assert.equal(manifest.theme_color, '#05030f');
  assert.equal(manifest.theme_color_dark, '#000000');
  assert.equal(manifest.background_color, '#05030f');
  assert.equal(manifest.orientation, 'landscape');
  assert.ok(typeof manifest.description === 'string' && manifest.description.length >= 30 && manifest.description.length <= 300, 'store-friendly description');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 4, 'icons array (any 192/512, maskable 512, monochrome 48)');
  const icons = Object.fromEntries(manifest.icons.map((i) => [i.purpose + ':' + i.sizes, i]));
  for (const key of ['any:192x192', 'any:512x512', 'maskable:512x512', 'monochrome:48x48']) {
    const icon = icons[key];
    assert.ok(icon, 'manifest has ' + key + ' icon');
    assert.equal(icon.type, 'image/png');
    const src = icon.src.replace(/^\//, '');
    const png = pngInfo(src);
    const [w, h] = icon.sizes.split('x').map(Number);
    assert.equal(png.width, w, icon.src + ' width');
    assert.equal(png.height, h, icon.src + ' height');
    assert.equal(png.bitDepth, 8, icon.src + ' 8-bit');
    assert.ok(png.colorType === 2 || png.colorType === 6, icon.src + ' RGB/RGBA PNG');
    if (key.startsWith('monochrome')) {
      assert.ok(png.buf.length > 1000, icon.src + ' monochrome icon present');
    } else {
      assert.ok(pngAllOpaque(png.buf), icon.src + ' is fully opaque (no transparency / rounded corners)');
      assert.ok(png.buf.length > 15000, icon.src + ' has real artwork');
    }
  }
  // Designer source artwork stays in the repo; generated icons must not be
  // silently overwritten by the procedural fallback generator.
  assert.ok(exists('icons/Designer.png'), 'designer icon source kept in icons/Designer.png');
  assert.ok(read('scripts/generate-icons.mjs').includes("--force"), 'fallback icon generator requires --force before overwriting icons');
  // index.html links the manifest + icons via <link> tags (no raster <img> tags).
  assert.ok(html.includes('<link rel="manifest" href="manifest.webmanifest" />'), 'index.html links the manifest');
  assert.ok(html.includes('rel="icon"') && html.includes('href="icons/icon-192.png"') && html.includes('href="icons/icon-512.png"'), 'favicon links');
  assert.ok(html.includes('name="description"'), 'meta description');
  assert.ok(!/<img\b/i.test(html), 'no raster <img> tags in index.html');
  assert.ok(pkg.scripts.icons === 'node scripts/generate-icons.mjs' && exists('scripts/generate-icons.mjs'), 'procedural fallback icon generator script is present');
});

// ---------------------------------------------------------- service worker ---
await test('sw.js: shell precache covers every src/*.js + app files, versioned cache, bypass list', () => {
  assert.ok(/const CACHE_VERSION = '[^']+';/.test(sw), 'versioned cache name constant');
  assert.ok(sw.includes("const CACHE_PREFIX = 'spaceballs-';"));
  const m = sw.match(/const SHELL = \[([\s\S]*?)\];/);
  assert.ok(m, 'SHELL array');
  const shell = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
  for (const core of ['./', './index.html', './style.css', './privacy.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png', './icons/icon-48-monochrome.png']) {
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
await test('store-installed WebXR PWA auto-launch: getDigitalGoodsService + immersive-ar goes straight into MR; landing page removed; desktop preview disabled', () => {
  // No landing/intro page exists any more — only the compact launch gate.
  assert.ok(!html.includes('id="landing"') && !exists('src/landing.js') && !html.includes('landing.js'), 'landing page markup + script removed');
  const gate = html.slice(html.indexOf('<section id="launch-gate"'), html.indexOf('<!-- HUD rendered inside the headset'));
  assert.ok(gate.includes('class="launch-gate hidden"') && gate.includes('id="support-msg"') && gate.includes('id="error-msg"') && gate.includes('id="btn-xr"'), 'compact launch gate present and hidden until needed');
  assert.ok(!html.includes('btn-preview') && !html.includes('btn-leave-preview'), 'desktop preview buttons removed from the page');
  // Desktop preview disabled in main.js (UI bindings + preview URL entry gone, startDesktop guarded).
  assert.ok(main.includes('const DESKTOP_PREVIEW_ENABLED = false;'), 'desktop preview flag off');
  const sd = main.slice(main.indexOf('function startDesktop() {'), main.indexOf('function startDesktop() {') + 420);
  assert.ok(sd.includes('if (!DESKTOP_PREVIEW_ENABLED) return;'), 'startDesktop refuses to start while disabled');
  assert.ok(!main.includes('btnPreview') && !main.includes('btnLeavePreview'), 'no desktop preview UI bindings in main.js');
  assert.ok(!main.includes("params.get('preview')") && !main.includes('autostart'), 'no ?preview=1 / autostart desktop preview entry');
  assert.ok(!main.includes('startDesktop();'), 'nothing calls startDesktop() anymore');
  assert.ok(!main.includes('ui.landing') && !main.includes("$('landing')") && !/['"]landing['"]/.test(main), 'no landing UI/state code in main.js (app mode is now gate/xr/desktop)');
  // Installed-app auto launch (Meta WebXR PWA guide): a TWA launch (standalone/fullscreen display-mode or android-app:// referrer) requests the XR session immediately on load.
  assert.ok(main.includes('function isStoreInstalledPwa() {') && main.includes("return typeof window.getDigitalGoodsService === 'function';"), 'store PWA detection uses getDigitalGoodsService');
  assert.ok(main.includes('function isStandaloneDisplay() {') && main.includes("mm('(display-mode: standalone)').matches") && main.includes("mm('(display-mode: fullscreen)').matches"), 'standalone/fullscreen display-mode detection');
  assert.ok(main.includes('function isTwaReferrer() {') && main.includes("document.referrer.indexOf('android-app://') === 0"), 'TWA android-app:// referrer detection (works for sideloaded APKs without Digital Goods)');
  assert.ok(main.includes('function isInstalledWebApp() {') && main.includes('return isStandaloneDisplay() || isTwaReferrer();'), 'installed app = standalone display OR TWA referrer');
  assert.ok(main.includes('function launchIntoMR() {') && main.includes('function showLaunchGate(status) {'), 'launch gate helpers');
  // Immediate pre-request in index.html (before the module graph loads) + consumption in xr.js.
  assert.ok(html.includes('window.__sballsXrBoot = boot') && html.includes("navigator.xr.requestSession('immersive-ar', withDepth)"), 'index.html inline bootstrap requests immersive-ar during HTML parsing for installed TWA launches');
  assert.ok(html.includes("var pwa = typeof window.getDigitalGoodsService === 'function';") && html.includes('!(pwa || standalone || twaRef)') && html.includes('navigator.onLine === false'), 'inline bootstrap checks Digital Goods (Meta guide), standalone/referrer TWA signals and skips offline requests');
  assert.ok(xr.includes('window.__sballsXrBoot') && xr.includes('session = await boot.promise') && xr.includes('window.__sballsXrBoot = null;'), 'XRSessionController consumes the pre-requested session once');
  assert.ok(xr.indexOf("navigator.xr.requestSession('immersive-ar', withDepth)") > xr.indexOf('boot.promise'), 'xr.js falls back to its own requestSession only if no pre-requested session exists');
  const bootStart = main.indexOf('(async () => {', main.indexOf('function launchIntoMR()'));
  const boot = main.slice(bootStart, main.indexOf('service worker ---', bootStart));
  const instIdx = boot.indexOf('if (isInstalledWebApp()) {');
  const awaitIdx = boot.indexOf('const arOk = await isImmersiveARSupported();');
  assert.ok(instIdx > 0 && awaitIdx > instIdx, 'installed TWA / WebXR PWA path runs before any feature-detection await');
  const instBlock = boot.slice(instIdx, awaitIdx);
  assert.ok(instBlock.includes('launchIntoMR();') && instBlock.includes('return;'), 'TWA / sideloaded APK requests immersive-ar immediately after page load');
  assert.ok(instIdx > boot.indexOf('if (!navigator.xr) {') && instIdx > boot.indexOf('if (!window.isSecureContext) {'), 'secure-context + navigator.xr checks precede the request');
  assert.ok(boot.includes('if (isStoreInstalledPwa()) {') && awaitIdx < boot.indexOf('if (isStoreInstalledPwa()) {'), 'store-installed PWA fallback auto-enters after immersive-ar support check');
  assert.ok(boot.includes("showLaunchGate('Ready for mixed reality. Tap Enter Mixed Reality to start.');") && boot.includes('ui.btnXr.disabled = false;'), 'regular browser tab with XR support gets the gate with an enabled Enter Mixed Reality button (tap supplies user activation)');
  const launchFn = main.slice(main.indexOf('function launchIntoMR() {'), main.indexOf("window.addEventListener('online'"));
  assert.ok(launchFn.includes('enterXR();') && !launchFn.includes('await '), 'enterXR() called immediately (no await before requestSession)');
  const gateFn = main.slice(main.indexOf('function showLaunchGate(status) {'), main.indexOf('// Offline notice'));
  assert.ok(gateFn.includes("ui.launchGate.classList.remove('hidden');") && !gateFn.includes('landing'), 'gate only toggles the compact launch gate');
  // Session lifecycle: success hides gate; failure / session end show gate with retry enabled.
  const xrFn = main.slice(main.indexOf('async function enterXR() {'), main.indexOf('let xrPaused = false;'));
  assert.ok(xrFn.includes("ui.launchGate.classList.add('hidden');"), 'gate hidden once the XR session starts');
  assert.ok(xrFn.includes('xrStartedAt = performance.now();'), 'session start time recorded for the instant-teardown diagnostic');
  assert.ok(xrFn.includes("showLaunchGate('Starting mixed reality failed.');") && xrFn.includes('ui.btnXr.disabled = false;'), 'failed start shows gate + enables retry');
  const endFn = main.slice(main.indexOf('function handleXREnd() {'), main.indexOf('function cleanupXR() {'));
  assert.ok(endFn.includes('const lived = xrStartedAt ? performance.now() - xrStartedAt : Infinity;') && endFn.includes('lived < 2500'), 'near-instant session teardown is detected');
  assert.ok(endFn.includes('The mixed-reality session closed right after starting. Update Meta Quest Browser to the latest version'), 'instant-teardown hint mentions the Quest Browser update (v150 regression)');
  assert.ok(endFn.includes("showLaunchGate('Mixed-reality session ended. Tap Enter Mixed Reality to jump back in.');") && endFn.includes('ui.btnXr.disabled = false;'), 'session end shows gate with retry button');
  // manifest + CSS
  assert.ok(['./', '/'].includes(manifest.start_url));
  assert.ok(manifest.icons.some((i) => i.purpose === 'maskable') && manifest.icons.some((i) => i.purpose === 'monochrome'), 'maskable + monochrome icons declared');
  const css = read('style.css');
  assert.ok(css.includes('.launch-gate {') && css.includes('.launch-card {') && css.includes('.gate-icon {'), 'launch gate styles');
  assert.ok(css.includes('url("icons/icon-512.png")'), 'gate emblem reuses the procedural app icon');
  assert.ok(!/Desktop Preview/.test(gate), 'gate copy does not mention desktop preview');
});

await test('offline notice: shown when navigator.onLine is false and the MR launch waits for the online event', () => {
  assert.ok(main.includes('function showOfflineNotice() {') && main.includes('needs an internet connection to load'), 'offline notice copy');
  const launchFn = main.slice(main.indexOf('function launchIntoMR() {'), main.indexOf("window.addEventListener('online'"));
  assert.ok(launchFn.includes('if (!navigator.onLine) {') && launchFn.includes('launchPending = true;') && launchFn.includes('showOfflineNotice();'), 'launch defers while offline');
  assert.ok(launchFn.includes("showLaunchGate('Waiting for an internet connection…');"), 'gate explains the offline wait');
  const onOnline = main.slice(main.indexOf("window.addEventListener('online'"), main.indexOf('(async () => {', main.indexOf("window.addEventListener('online'")));
  assert.ok(onOnline.includes('if (launchPending) {') && onOnline.includes('launchIntoMR();'), 'online event retries the MR launch');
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
  assert.ok(!/other depth-sensing|other devices/i.test(html), 'no other-device copy in index.html');
  assert.ok(html.includes('Mixed Reality · Meta Quest 3 / 3S'), 'launch gate tagline names Meta Quest 3 / 3S');
  assert.ok(html.includes('href="privacy.html"') && html.includes('>Privacy policy</a>'), 'launch gate links the privacy policy');
  assert.ok(main.includes('Open SpaceBalls in Meta Quest Browser on Meta Quest 3 / 3S.'), 'gate messages name Meta Quest Browser on Meta Quest 3 / 3S');
  const catchBlock = main.slice(main.indexOf('      const detail = err && err.message ? String(err.message) : String(err);', main.indexOf('async function enterXR()')), main.indexOf('let xrPaused = false;'));
  assert.ok(catchBlock.includes('SpaceBalls could not start the mixed-reality session.') && catchBlock.includes('Make sure mixed reality is available on your headset, then try again.'), 'friendly error copy');
  assert.ok(catchBlock.includes('const devInfo = isLocalDevHost()'), 'technical detail + dev hints are gated on local hosts');
  const devFn = main.slice(main.indexOf('function isLocalDevHost() {'), main.indexOf('function showFatal('));
  assert.ok(devFn.includes("h === 'localhost'") && devFn.includes("h === '127.0.0.1'"), 'dev host check');
  assert.ok(catchBlock.indexOf('isLocalDevHost()') < catchBlock.indexOf('adb reverse'), 'adb hint only inside the local-dev-host branch');
  const launchSection = main.slice(main.indexOf('// ------------------------------------------------ launch gate & offline ---'));
  assert.ok(!/adb reverse/.test(launchSection), 'no adb hints in the direct-launch / gate path');
  const gateMarkup = html.slice(html.indexOf('<section id="launch-gate"'), html.indexOf('<!-- HUD rendered inside the headset'));
  assert.ok(!/Desktop Preview/.test(gateMarkup), 'visible gate markup has no desktop preview mention');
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
  for (const entry of ['tests', 'certs', 'scripts', 'server.js', 'README.md', '.git', '*.keystore', '*.jks', 'icons/Designer.png', 'app', 'twa-manifest.json', '.gradle']) {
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
  for (const t of ['cp index.html style.css privacy.html manifest.webmanifest sw.js _site/', 'cp -r src audio _site/', 'cp icons/icon-192.png icons/icon-512.png icons/icon-512-maskable.png icons/icon-48-monochrome.png _site/icons/', 'actions/upload-pages-artifact', 'actions/deploy-pages']) {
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
