// HUD tests: `node tests/hud.test.mjs`
// Covers two UI changes:
//  1) All weapon-name billboards (the on-screen `weapon-announce` callout
//     banners in both the XR DOM overlay and the desktop HUD) are gone —
//     collecting / cycling weapons only plays the pre-recorded voice line and
//     updates the regular weapon chip.
//  2) The "Loading assets" bar/ring overlay is deleted from the DOM, CSS and
//     WebGL HUD; the asset loading gate still holds gameplay until assets load.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WEAPONS } from '../src/game.js';
import { VOICE_LINES } from '../src/audio.js';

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

test('loading assets bar/ring overlay is deleted (DOM + WebGL), while the asset gate still holds gameplay', () => {
  const html = read('index.html');
  const css = read('style.css');
  const main = read('src/main.js');
  const scene = read('src/scene.js');
  const shaders = read('src/shaders.js');

  // DOM overlay ("Loading assets..." circular bar) removed from index.html
  for (const gone of ['desk-loading', 'loading-overlay', 'loading-card', 'loading-ring', 'loading-track', 'loading-fill', 'loading-pct', 'loading-num', 'loading-sign', 'loading-label', 'Loading assets', 'xr-loading']) {
    assert.ok(!html.includes(gone), 'index.html no longer contains ' + gone);
  }
  // CSS styles for the overlay removed
  for (const gone of ['.loading-overlay', '#desk-loading', '.loading-card', '.loading-ring', '.loading-track', '.loading-fill', '.loading-pct', '.loading-num', '.loading-sign', '.loading-label']) {
    assert.ok(!css.includes(gone), 'style.css no longer contains ' + gone);
  }
  // main.js overlay painter/visibility/progress code removed
  for (const gone of ['deskLoading', 'paintLoading', 'showLoadingOverlay', 'updateLoadingOverlay', 'loadingShownPct', 'loadingSince', 'LOADING_MIN_MS', 'LOADING_RING_CIRCUMFERENCE']) {
    assert.ok(!main.includes(gone), 'main.js no longer contains ' + gone);
  }
  // WebGL camera-locked loading HUD ring removed
  assert.ok(!shaders.includes('LOADING_VS') && !shaders.includes('LOADING_FS') && !shaders.includes('loading HUD ring'), 'loading-ring shaders removed');
  for (const gone of ['LOADING_VS', 'LOADING_FS', 'loadingProg', 'camera-locked loading HUD']) {
    assert.ok(!scene.includes(gone), 'scene.js no longer contains ' + gone);
  }
  assert.ok(!main.includes('loading: app.loading'), 'main.js no longer passes loading progress to renderView');
  // The asset gate itself still holds desktop and XR gameplay until assets.finished
  assert.ok(main.includes('function beginLoading() {') && main.includes('app.loading = true;') && main.includes('function endLoading() {') && main.includes('app.loading = false;'), 'beginLoading/endLoading gate kept without any UI');
  const xrFrame = main.slice(main.indexOf('function onXRFrame('), main.indexOf('async function enterXR()'));
  assert.ok(xrFrame.includes('if (app.loading) {') && xrFrame.includes('if (assets.finished) {') && xrFrame.includes('endLoading();'), 'XR gameplay starts once assets.finished');
  const deskFrame = main.slice(main.indexOf('function desktopFrame('));
  assert.ok(deskFrame.includes('if (app.loading) {') && deskFrame.includes('if (assets.finished) {') && deskFrame.includes('endLoading();'), 'desktop gameplay starts once assets.finished');
});

console.log(`\n${passed} HUD tests passed.`);
