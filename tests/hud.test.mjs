// HUD tests: `node tests/hud.test.mjs`
// Covers two UI changes:
//  1) All weapon-name billboards (the on-screen `weapon-announce` callout
//     banners in both the XR DOM overlay and the desktop HUD) are gone —
//     collecting / cycling weapons only plays the pre-recorded voice line and
//     updates the regular weapon chip.
//  2) In XR the loading circle is a camera-locked WebGL HUD ring: a full-screen
//     pass rasterised in NDC once per eye at the end of renderView, so it stays
//     centred in front of the player through any head rotation until the
//     loading percentage reaches 100%. The desktop preview keeps its fixed
//     circular DOM loading overlay.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WEAPONS } from '../src/game.js';
import { VOICE_LINES } from '../src/audio.js';
import { LOADING_VS, LOADING_FS } from '../src/shaders.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

test('all weapon-name billboards are deleted: no callout elements/CSS, and weapon announcements are voice-only', () => {
  const html = read('index.html');
  const css = read('style.css');
  const main = read('src/main.js');

  // no weapon-name callout/billboard elements anywhere in the page
  for (const gone of ['weapon-announce', 'xr-announce', 'desk-announce']) {
    assert.ok(!html.includes(gone), `index.html has no ${gone} element`);
  }
  assert.ok(!html.includes('weaponPop'), 'no callout pop animation referenced in index.html');
  // ... and their styles / keyframes are deleted too
  assert.ok(!css.includes('.weapon-announce'), 'style.css has no .weapon-announce billboard styles');
  assert.ok(!css.includes('weaponPop'), 'style.css has no weaponPop keyframes');
  // main.js no longer caches or touches any announcement elements
  for (const gone of ['xrAnnounce', 'deskAnnounce', "getElementById('xr-announce')", "$('xr-announce')", "$('desk-announce')"]) {
    assert.ok(!main.includes(gone), `main.js no longer references ${gone}`);
  }
  // announceWeapon is voice-only: unlock the audio context and speak the line
  const start = main.indexOf('function announceWeapon(type)');
  assert.ok(start >= 0, 'announceWeapon exists');
  const end = main.indexOf('function processCollected()', start);
  assert.ok(end > start, 'processCollected follows announceWeapon');
  const fn = main.slice(start, end);
  assert.ok(fn.includes('const def = WEAPONS[type];') && fn.includes('if (!def) return;'), 'guards unknown weapons');
  assert.ok(fn.includes('audio.unlock();') && fn.includes('audio.speakWeapon(type);'), 'plays the pre-calculated voice line');
  for (const banned of ['textContent', 'style.', 'classList', 'setTimeout', 'clearTimeout', 'querySelector', 'innerHTML', 'document.']) {
    assert.ok(!fn.includes(banned), `announceWeapon does not touch the DOM (${banned})`);
  }
  assert.ok(!/weapon-name|billboard/i.test(fn), 'no billboard logic left in announceWeapon');
  // the normal HUD weapon chip still shows the active weapon + remaining ammo
  assert.ok(main.includes('const xrLabel = `${w.name.toUpperCase()} · ${w.ammo} LEFT`;') && main.includes('const deskLabel = `${w.name} ×${w.ammo}`;'), 'HUD weapon chips still show weapon name + ammo');
  assert.ok(main.includes('ui.xrWeapon.textContent !== xrLabel') && main.includes('ui.deskWeapon.textContent !== deskLabel'), 'chips update in both views');
  // pickups still announce (voice) + refresh the HUD
  assert.ok(main.includes('for (const type of types) announceWeapon(type);') && main.includes('updateHud(true);'), 'collected powerups announce + refresh HUD');
  assert.ok(main.includes('announceWeapon(type);\n') || main.includes('announceWeapon(type);\r\n'), 'A-button cycling still announces via voice');
  // every weapon still has its voice line
  assert.deepEqual(Object.keys(VOICE_LINES).sort(), Object.keys(WEAPONS).sort(), 'voice lines cover all weapons');
  assert.equal(Object.keys(VOICE_LINES).length, 156, '156 weapon voice lines (announcements are audio only)');
});

test('XR loading circle is a camera-locked WebGL HUD ring (full-screen NDC pass per view) fed by the smoothed loading progress', () => {
  // ---- the shader pair ----
  assert.ok(LOADING_VS.includes('gl_VertexID') && LOADING_VS.includes('gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);'), 'VS rasterises a full-screen triangle directly in NDC (head-locked)');
  assert.ok(LOADING_VS.includes('out vec2 vScreen;') && LOADING_VS.includes('vScreen = p;'));
  assert.ok(LOADING_FS.includes('uniform float uProgress;') && LOADING_FS.includes('uniform float uAspect;') && LOADING_FS.includes('uniform float uTime;'));
  // circular ring arc that fills clockwise with progress
  assert.ok(LOADING_FS.includes('float minA = min(uAspect, 1.0);') && LOADING_FS.includes('vec2 q = (vScreen - 0.5) * vec2(uAspect / minA, 1.0 / minA);'), 'square coordinates keep the circle round at any aspect');
  assert.ok(LOADING_FS.includes('float R = 0.205 + 0.003 * sin(t * 2.6);') && LOADING_FS.includes('float sweep = prog * TAU;') && LOADING_FS.includes('float arcM = smoothstep(halfW + aa, halfW - aa, abs(r - R)) * (1.0 - smoothstep(sweep - cap, sweep + cap, ang));'), 'progress arc sweeps from 12 o\'clock');
  assert.ok(LOADING_FS.includes('vec2 lead = vec2(sin(sweep), cos(sweep)) * R;') && LOADING_FS.includes('float leadGlow ='), 'glowing leading dot riding the arc');
  assert.ok(LOADING_FS.includes('vec3 cA = vec3(0.35, 0.88, 1.0);') && LOADING_FS.includes('vec3 cB = vec3(0.62, 0.55, 1.0);') && LOADING_FS.includes('vec3 cC = vec3(1.0, 0.52, 0.86);'), 'cyan → violet → pink gradient');
  // 7-segment percentage digits + "%" glyph inside the ring
  assert.ok(LOADING_FS.includes('float sdSeg(vec2 p, vec2 a, vec2 b)') && LOADING_FS.includes('int digitMask(int d)') && LOADING_FS.includes('float sdDigit(vec2 p, int d)'));
  assert.ok(LOADING_FS.includes('int pct = int(floor(prog * 100.0 + 0.001));') && LOADING_FS.includes('if (pct >= 100) {') && LOADING_FS.includes('} else if (pct >= 10) {'));
  assert.ok(LOADING_FS.includes('"%" sign to the right of the digits') && LOADING_FS.includes('over(rgb, a, vec3(0.96, 0.98, 1.0), numA);'));
  assert.ok(LOADING_FS.includes('outColor = vec4(rgb, a); // premultiplied alpha'));

  // ---- scene: program + camera-locked pass at the end of renderView ----
  const scene = read('src/scene.js');
  assert.ok(scene.includes('LOADING_VS') && scene.includes('LOADING_FS'), 'shaders imported');
  assert.ok(scene.includes("this.loadingProg = createProgram(gl, LOADING_VS, LOADING_FS, 'loading-ring')"), 'loading HUD program compiled');
  assert.ok(scene.includes('    viewportH,\n    viewportW,') || scene.includes('    viewportH,\r\n    viewportW,'), 'renderView accepts viewportW for the aspect ratio');
  assert.ok(scene.includes('    loading,\n') || scene.includes('    loading,\r\n'), 'renderView accepts loading');
  const passStart = scene.indexOf('if (loading) {');
  assert.ok(passStart > 0, 'loading HUD pass exists');
  const pass = scene.slice(passStart, passStart + 1200);
  assert.ok(pass.includes("lp.u('uProgress')") && pass.includes("lp.u('uAspect')") && pass.includes("lp.u('uTime')"), 'pass uploads progress / aspect / time');
  assert.ok(pass.includes('viewportW / viewportH') && pass.includes('loading.progress ?? 0'), 'progress + aspect wiring');
  assert.ok(pass.includes('gl.disable(gl.DEPTH_TEST)') && pass.includes('gl.depthMask(false)') && pass.includes('gl.bindVertexArray(this.emptyVao)') && pass.includes('gl.drawArrays(gl.TRIANGLES, 0, 3)'), 'full-screen overlay over everything');
  // the pass runs once per view (inside renderView, which the XR loop calls for every eye)
  const renderEnd = scene.indexOf('gl.bindVertexArray(null);\n  }\n\n  // Builds camera-facing additive ribbon quads');
  assert.ok(renderEnd > passStart, 'loading pass sits at the very end of renderView (after the blue filter)');

  // ---- main.js: XR frame feeds the ring while loading, for every eye view ----
  const main = read('src/main.js');
  const xrCall = main.indexOf('renderer.renderView({');
  assert.ok(xrCall > 0, 'XR renderView call');
  const xrBlock = main.slice(xrCall, main.indexOf('updateHud();', xrCall));
  assert.ok(xrBlock.includes('viewportH: vp.height,') && xrBlock.includes('viewportW: vp.width,'), 'XR passes the per-eye viewport size');
  assert.ok(xrBlock.includes('loading: app.loading ? { progress: Math.max(0, Math.min(1, app.loadingShownPct / 100)) } : null,'), 'XR passes the loading progress -> head-locked HUD ring');
  assert.ok(main.includes("beginLoading('xr');"), 'XR session starts the loading gate');
  assert.ok(main.includes('if (updateLoadingOverlay()) {') && main.includes("endLoading('xr');"), 'loading ends at 100 % and hides the ring');
  assert.ok(main.includes('function beginLoading(mode) {') && main.includes('app.loading = true;') && main.includes('app.loadingShownPct = 0;'), 'beginLoading resets progress');
  // the XR loop renders every frame even while loading (the loading branch only gates the simulation)
  const xrFrameStart = main.indexOf('function onXRFrame(');
  assert.ok(xrFrameStart > 0, 'onXRFrame exists');
  const xrFrame = main.slice(xrFrameStart, main.indexOf('async function enterXR()', xrFrameStart));
  assert.ok(xrFrame.includes('if (app.loading) {'), 'XR loading branch');
  assert.ok(xrFrame.indexOf('if (app.loading) {') < xrFrame.indexOf('renderer.renderView({'), 'rendering happens after the loading branch (ring drawn while loading)');
  assert.ok(xrFrame.includes('for (const view of views) {'), 'rendered for every eye view → the ring stays in front of the player in stereo');

  // ---- the XR DOM overlay no longer carries a loading card ----
  const html = read('index.html');
  const xrStart = html.indexOf('id="xr-overlay"');
  const xrEnd = html.indexOf('<!-- Desktop preview HUD -->', xrStart);
  assert.ok(xrStart >= 0 && xrEnd > xrStart);
  const xrOverlay = html.slice(xrStart, xrEnd);
  assert.ok(!xrOverlay.includes('loading'), 'no DOM loading overlay inside #xr-overlay (the GL HUD ring replaces it)');
  assert.ok(!html.includes('id="xr-loading"'), 'xr-loading element removed');
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('LOADING_VS') && shaderCheck.includes('LOADING_FS') && shaderCheck.includes("check('loading-ring'"), 'shader-check compiles loading-ring');
});

test('desktop preview keeps its fixed circular DOM loading overlay (ring + percentage) driven by the same progress', () => {
  const html = read('index.html');
  const css = read('style.css');
  const main = read('src/main.js');
  const deskStart = html.indexOf('id="desktop-hud"');
  const deskLoading = html.indexOf('id="desk-loading"');
  assert.ok(deskStart >= 0 && deskLoading > deskStart, 'desk-loading lives inside the desktop HUD');
  const chunk = html.slice(deskLoading, deskLoading + 800);
  assert.ok(chunk.includes('class="loading-overlay hidden"') && chunk.includes('class="loading-ring"') && /<svg[^>]*viewBox="0 0 120 120"/.test(chunk));
  assert.ok(chunk.includes('class="loading-track"') && chunk.includes('class="loading-fill"') && chunk.includes('class="loading-num"') && chunk.includes('Loading assets'));
  assert.ok(css.includes('.loading-overlay') && css.includes('#desk-loading') && css.includes('.loading-ring svg') && css.includes('.loading-num'));
  // paintLoading updates the desktop overlay ring + number; XR is handled by the GL HUD
  assert.ok(main.includes('const el = ui.deskLoading;') && main.includes("fill.style.strokeDashoffset = offset.toFixed(2);") && main.includes('num.textContent = String(Math.round(clamped));'));
  assert.ok(!main.includes('ui.xrLoading'), 'no XR DOM loading element referenced in main.js');
  assert.ok(main.includes('function showLoadingOverlay(mode, visible) {') && main.includes("ui.deskLoading.classList.toggle('hidden', !(visible && mode === 'desktop'));"), 'overlay shown for desktop mode only');
  assert.ok(main.includes("beginLoading('desktop');") && main.includes("endLoading('desktop');"), 'desktop launch gated by the loading overlay');
  // desktop renderView call also passes the viewport width (keeps the shared signature complete)
  const deskCall = main.indexOf('renderer.renderView({', main.indexOf('function desktopFrame('));
  assert.ok(deskCall > 0);
  const deskBlock = main.slice(deskCall, main.indexOf('},', deskCall));
  assert.ok(deskBlock.includes('viewportW: canvas.width,'), 'desktop passes viewportW');
  assert.ok(!deskBlock.includes('loading:'), 'desktop keeps its DOM overlay (no duplicate GL ring)');
});

console.log(`\n${passed} HUD tests passed.`);
