// Asset loading gate tests (circular loading overlay, preload progress):
// `node tests/loader.test.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AssetLoader } from '../src/loader.js';
import {
  AudioFx,
  VOICE_LINES,
  EXPLOSION_FILES,
  MISSILE_FILE,
  MINIGUN_FILE,
  SHOTGUN_FILE,
  NUCLEAR_FILE,
  WATERMELON_FILE,
  BARK_FILE,
  FART_FILES,
} from '../src/audio.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let passed = 0;
const tests = [];
function test(name, fn) {
  tests.push([name, fn]);
}

const tick = () => new Promise((resolve) => setImmediate(resolve));

function fakeCtx() {
  return {
    decodeAudioData: async () => ({ duration: 1 }),
  };
}

// ------------------------------------------------------------ AssetLoader ---

test('AssetLoader reports weighted, monotonic progress and resolves once every task settles (failures included)', async () => {
  const loader = new AssetLoader();
  assert.equal(loader.progress, 0);
  assert.equal(loader.finished, false);
  assert.equal(loader.percent(), 0);

  const seen = [];
  loader.onProgress((p) => seen.push(p));

  const reports = {};
  const finish = {};
  loader.add('a', 1, (report) => {
    reports.a = report;
    return new Promise((resolve) => {
      finish.a = resolve;
    });
  });
  loader.add('b', 3, (report) => {
    reports.b = report;
    return new Promise((resolve) => {
      finish.b = resolve;
    });
  });
  loader.add('broken', 1, async () => {
    throw new Error('asset missing');
  });

  const ready = loader.start();
  assert.equal(loader.start(), ready, 'start() is idempotent and returns the same promise');
  await tick();

  // the broken task already rejected (settled -> counted as done, cannot hang
  // loading): partial progress is weighted a=1, b=3, broken=1 -> total 5
  assert.ok(Math.abs(loader.progress - 1 / 5) < 1e-9, `broken task counted as settled: ${loader.progress}`);
  reports.a(0.5);
  assert.ok(Math.abs(loader.progress - (0.5 + 1) / 5) < 1e-9, `progress after a=0.5: ${loader.progress}`);
  reports.b(0.5);
  assert.ok(Math.abs(loader.progress - (0.5 + 1.5 + 1) / 5) < 1e-9, `progress after b=0.5: ${loader.progress}`);
  assert.equal(loader.finished, false);

  finish.a();
  await tick();
  assert.ok(Math.abs(loader.progress - (1 + 1.5 + 1) / 5) < 1e-9, `progress after a done: ${loader.progress}`);

  reports.b(1);
  assert.ok(Math.abs(loader.progress - 1) < 1e-9, `progress after b=1: ${loader.progress}`);
  assert.equal(loader.finished, false, 'still not finished until task b settles');
  finish.b();
  const result = await ready;
  assert.equal(result, 1);
  assert.equal(loader.progress, 1);
  assert.equal(loader.finished, true);
  assert.equal(loader.percent(), 100);

  // progress never went backwards, starts at 0 and ends at 1
  assert.equal(seen[0], 0);
  assert.equal(seen[seen.length - 1], 1);
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] >= seen[i - 1] - 1e-12, 'progress is monotonic');
  assert.ok(seen.some((p) => p > 0.05 && p < 0.95), 'intermediate percentages are reported');
});

test('AssetLoader handles empty loaders and percent() rounding', async () => {
  const empty = new AssetLoader();
  const ready = empty.start();
  assert.equal(await ready, 1);
  assert.equal(empty.finished, true);
  assert.equal(empty.percent(), 100);

  const l = new AssetLoader();
  let report;
  l.add('only', 2, (r) => {
    report = r;
    return new Promise(() => {}); // never settles: we only probe partial progress
  });
  const seen = [];
  l.onProgress((p) => seen.push(p));
  l.start();
  await tick();
  report(0.5);
  assert.equal(l.percent(), 50, 'percent() rounds the weighted fraction');
  assert.equal(l.finished, false);
  assert.deepEqual(seen, [0, 0.5]);
});

// --------------------------------------------------------- AudioFx preload ---

test('AudioFx.preloadAll fetches and decodes all 171 pre-calculated audio assets, reporting 0 → 1 progress', async () => {
  const origFetch = globalThis.fetch;
  const fetched = [];
  globalThis.fetch = async (url) => {
    fetched.push(url);
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
  };
  try {
    const fx = new AudioFx();
    fx.ctx = fakeCtx();
    const files = fx.sampleFiles();
    assert.equal(files.length, 171);
    assert.deepEqual(
      [...files].sort(),
      [
        ...Object.values(VOICE_LINES),
        ...EXPLOSION_FILES,
        MISSILE_FILE,
        MINIGUN_FILE,
        SHOTGUN_FILE,
        NUCLEAR_FILE,
        WATERMELON_FILE,
        BARK_FILE,
        ...FART_FILES,
      ].sort()
    );

    const progress = [];
    const p = fx.preloadAll((f) => progress.push(f));
    const result = await p;
    assert.equal(result, 1);
    // every sample was fetched exactly once
    assert.equal(fetched.length, 171, `fetched ${fetched.length} files`);
    assert.deepEqual([...fetched].sort(), [...files].sort());
    // every buffer/map is populated
    assert.equal(fx.voiceBuffers.size, 156, 'one voice line per weapon');
    assert.equal(fx.explosionBuffers.length, 4);
    assert.ok(fx.missileBuffer && fx.missileLoaded);
    assert.ok(fx.minigunBuffer && fx.minigunLoaded);
    assert.ok(fx.shotgunBuffer && fx.shotgunLoaded);
    assert.ok(fx.nuclearBuffer && fx.nuclearLoaded);
    assert.ok(fx.watermelonBuffer && fx.watermelonLoaded);
    assert.ok(fx.barkBuffer && fx.barkLoaded, '4-second Charlie bark WAV loaded');
    assert.equal(fx.fartBuffers.length, 5, 'all 5 fart sounds loaded');
    assert.equal(fx.fartLoadedUrls.size, 5);
    // progress starts at 0, ends at 1, never decreases, visits intermediate values
    assert.equal(progress[0], 0);
    assert.equal(progress[progress.length - 1], 1);
    for (let i = 1; i < progress.length; i++) assert.ok(progress[i] >= progress[i - 1] - 1e-12, 'monotonic preload progress');
    assert.ok(progress.some((f) => f > 0.05 && f < 0.95), 'intermediate fractions reported');
    assert.ok(progress.some((f) => Math.abs(f - 156 / 171) < 1e-9), 'voices group counts 156/171');

    // calling again returns the same resolved promise and never re-fetches
    const p2 = fx.preloadAll();
    assert.equal(p2, p);
    await p2;
    assert.equal(fetched.length, 171);
    // late listeners are notified immediately with 1
    const late = [];
    fx.preloadAll((f) => late.push(f));
    assert.deepEqual(late, [1]);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('AudioFx.preloadAll tolerates a failed sample (no hang, progress still reaches 1) and retries on demand', async () => {
  const origFetch = globalThis.fetch;
  let failNuclear = true;
  const fetched = [];
  globalThis.fetch = async (url) => {
    fetched.push(url);
    if (url === NUCLEAR_FILE && failNuclear) return { ok: false };
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
  };
  try {
    const fx = new AudioFx();
    fx.ctx = fakeCtx();
    const progress = [];
    const result = await fx.preloadAll((f) => progress.push(f));
    assert.equal(result, 1, 'preload resolves even with a missing sample');
    assert.equal(progress[progress.length - 1], 1);
    assert.equal(fx.nuclearBuffer, null, 'missing nuclear sample fell back');
    assert.equal(fx.nuclearLoaded, false);
    assert.ok(fx.missileBuffer && fx.shotgunBuffer && fx.voiceBuffers.size === 156 && fx.explosionBuffers.length === 4 && fx.watermelonBuffer && fx.watermelonLoaded && fx.barkBuffer && fx.barkLoaded);

    // the failed sample can still be loaded later (retry on demand)
    failNuclear = false;
    await fx.loadNuclear();
    assert.ok(fx.nuclearBuffer && fx.nuclearLoaded, 'nuclear sample loads on retry');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('AudioFx.preloadAll completes immediately (progress 1) when Web Audio is unavailable', async () => {
  const fx = new AudioFx();
  const seen = [];
  const result = await fx.preloadAll((f) => seen.push(f));
  assert.equal(result, 1);
  assert.equal(fx.ctx, null);
  assert.deepEqual(seen, [0, 1]);
});

// --------------------------------------------- loading overlay UI wiring ---

test('index.html defines the desktop circular loading overlay; XR draws the loading ring as a camera-locked GL HUD', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const xrStart = html.indexOf('id="xr-overlay"');
  const deskStart = html.indexOf('id="desktop-hud"');
  const deskLoading = html.indexOf('id="desk-loading"');
  assert.ok(xrStart >= 0, 'XR DOM overlay exists for the HUD chips');
  assert.ok(html.indexOf('id="xr-loading"') < 0, 'no DOM loading card in XR (the camera-locked GL loading ring HUD replaces it)');
  assert.ok(deskStart >= 0 && deskLoading > deskStart, 'desk-loading lives inside the desktop HUD');
  const chunk = html.slice(deskLoading, deskLoading + 900);
  assert.ok(chunk.includes('class="loading-overlay hidden"'), 'desk-loading starts hidden');
  assert.ok(chunk.includes('class="loading-ring"'), 'desk-loading has a ring');
  assert.ok(/<svg[^>]*viewBox="0 0 120 120"/.test(chunk), 'desk-loading has the SVG ring');
  assert.ok(chunk.includes('class="loading-track"'), 'desk-loading has a track circle');
  assert.ok(chunk.includes('class="loading-fill"'), 'desk-loading has a progress circle');
  assert.ok(chunk.includes('class="loading-num"'), 'desk-loading has the percentage counter');
  assert.ok(chunk.includes('Loading assets'), 'desk-loading has a label');
  const scene = fs.readFileSync(path.join(root, 'src', 'scene.js'), 'utf8');
  assert.ok(scene.includes("createProgram(gl, LOADING_VS, LOADING_FS, 'loading-ring')") && scene.includes('this.loadingProg'), 'XR loading HUD ring program compiled');
  const src = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  assert.ok(src.includes('loading: app.loading ? { progress: Math.max(0, Math.min(1, app.loadingShownPct / 100)) } : null,'), 'XR passes the loading progress into the camera-locked HUD ring');
});

test('style.css styles the circular loading ring, percentage counter and overlays', () => {
  const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
  assert.ok(css.includes('.loading-overlay'), 'overlay layout');
  assert.ok(css.includes('#desk-loading'), 'desktop overlay positioning');
  assert.ok(css.includes('.loading-ring svg'), 'ring svg');
  assert.ok(css.includes('stroke-dasharray: 326.726'), 'ring circumference dasharray');
  assert.ok(css.includes('stroke-dashoffset: 326.726'), 'ring starts empty');
  assert.ok(css.includes('transition: stroke-dashoffset'), 'ring animates smoothly');
  assert.ok(css.includes('.loading-num'), 'percentage counter style');
  assert.ok(css.includes('.loading-pct'), 'counter centered in the ring');
});

test('main.js gates the desktop and XR launch on the asset loader with the circular overlay', () => {
  const src = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  assert.ok(src.includes("assets.add('procedural'"), 'procedural assets counted');
  assert.ok(src.includes("assets.add('audio', 12"), 'audio task counted in the loading gate (56 sample files)');
  assert.ok(src.includes('assets.start()'), 'preload starts at startup');
  assert.ok(src.includes("beginLoading('desktop')"), 'desktop enters loading before launching');
  assert.ok(src.includes("beginLoading('xr')"), 'XR enters loading before launching');
  assert.ok(src.includes('function paintLoading'), 'loading painter');
  assert.ok(src.includes('function showLoadingOverlay'), 'overlay visibility toggling');
  assert.ok(src.includes('function updateLoadingOverlay'), 'loading progress / readiness');
  assert.ok(src.includes('deskLoading') && !src.includes('xrLoading'), 'desktop DOM overlay wired; XR uses the camera-locked GL loading HUD ring');
  // desktop gameplay only launches after the loading gate completed
  const deskFrame = src.slice(src.indexOf('function desktopFrame'));
  const gate = deskFrame.indexOf('if (app.loading)');
  assert.ok(gate >= 0, 'desktopFrame checks the loading state');
  assert.ok(deskFrame.indexOf('endLoading(\'desktop\')', gate) > gate, 'ends loading before launch');
  assert.ok(deskFrame.indexOf('game.spawnPlanet(previewCtx)', gate) > deskFrame.indexOf('endLoading(\'desktop\')', gate), 'initial planets spawn after loading finishes');
  // XR gameplay (game.update) sits in the else branch of the loading gate
  const xrFrame = src.slice(src.indexOf('function onXRFrame'));
  const xrGate = xrFrame.indexOf('if (app.loading)');
  assert.ok(xrGate >= 0, 'onXRFrame checks the loading state');
  const xrElse = xrFrame.indexOf('} else {', xrGate);
  assert.ok(xrElse > xrGate, 'XR gameplay has an else branch');
  assert.ok(xrFrame.indexOf('game.update(dt,', xrGate) > xrElse, 'game.update only runs once loaded');
  assert.ok(xrFrame.indexOf('maybeGenerateStars()', xrGate) > xrElse, 'stars/gameplay start after loading');
  assert.ok(xrFrame.indexOf("endLoading('xr')", xrGate) > xrGate, 'XR ends loading when ready');
  // firing is blocked while loading
  assert.ok(src.includes('if (app.loading) return; // game not launched yet'), 'doFire guarded while loading');
});

for (const [name, fn] of tests) {
  await fn();
  passed++;
  console.log('  ✓ ' + name);
}
console.log(`\n${passed} loading gate tests passed.`);
