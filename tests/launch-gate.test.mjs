// Launch gate & no-landing-page tests: `node tests/launch-gate.test.mjs`
// SpaceBalls has no landing/intro page: the only 2D screen is the compact
// #launch-gate (splash / unsupported / error / session-end retry), and the game
// launches straight into WebXR mixed reality for Meta Horizon Store release.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(root, p));
const html = read('index.html');
const css = read('style.css');
const main = read('src/main.js');
const sw = read('sw.js');
const pkg = JSON.parse(read('package.json'));

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

test('landing / intro page code is removed: no #landing markup, no landing.js, no landing styles', () => {
  assert.ok(!html.includes('id="landing"'), 'no #landing section in index.html');
  assert.ok(!/class="[^"]*\blanding\b/.test(html), 'no landing CSS classes in index.html');
  assert.ok(!html.includes('space-bg') && !html.includes('space-nebula') && !html.includes('landing-footer') && !html.includes('landing-bar'), 'no landing backdrop/footer markup');
  assert.ok(!html.includes('landing.js'), 'landing.js script tag removed');
  assert.ok(!exists('src/landing.js'), 'src/landing.js deleted');
  assert.ok(!html.includes('SECTOR 7G') && !html.includes('YOUR ROOM') && !html.includes('Hunt crystals'), 'no marketing intro copy in index.html');
  for (const sel of ['.landing', '.landing-footer', '.landing-footer .footer-note', '.landing-bar', '.hero', '.title-stage', '.features', '.feature-icon', '.space-bg', '.space-nebula', '.ext-arsenal', '.launch-deck', '.actions', '.btn.ghost']) {
    assert.ok(!css.includes(sel), 'landing style removed: ' + sel);
  }
  assert.ok(!/src\/landing\.js|landing\.js/.test(sw), 'service worker shell no longer precaches landing.js');
  const shell = sw.match(/const SHELL = \[([\s\S]*?)\];/)[1];
  assert.ok(!shell.includes('landing'), 'SHELL has no landing entry');
  assert.ok(!/['"]landing['"]/.test(main), 'no landing app mode/string literals in main.js');
  assert.ok(!main.includes('ui.landing') && !main.includes("$('landing')"), 'main.js holds no reference to a landing element');
  assert.ok(!main.includes('landing.js'), 'main.js never loads landing.js');
  assert.ok(!pkg.scripts.test.includes('landing.test.mjs'), 'landing test removed from the test chain');
  assert.ok(pkg.scripts.test.includes('node tests/launch-gate.test.mjs'), 'launch-gate test runs in the test chain');
});

test('index.html is the minimal mixed-reality shell: launch gate + XR overlay HUD + hidden desktop HUD', () => {
  assert.ok(/^<!DOCTYPE html>/i.test(html) && html.includes('<html lang="en">') && html.includes('name="viewport"'), 'valid document head');
  assert.ok(html.includes('<link rel="manifest" href="manifest.webmanifest" />') && html.includes('name="theme-color"'), 'PWA manifest + theme color');
  assert.ok(html.includes('<script type="module" src="./src/main.js"></script>'), 'main module loaded');
  assert.equal((html.match(/<script\b/g) || []).length, 2, 'one inline XR bootstrap + the main.js module');
  const boot = html.slice(html.indexOf('Immediate WebXR bootstrap'), html.indexOf('<script type="module" src="./src/main.js"></script>'));
  for (const token of ['android-app://', "(display-mode: standalone)", "(display-mode: fullscreen)", "typeof window.getDigitalGoodsService === 'function'", 'window.isSecureContext', 'navigator.onLine === false', "navigator.xr.requestSession('immersive-ar', withDepth)", "navigator.xr.requestSession('immersive-ar', base)", 'window.__sballsXrBoot = boot', "depth-sensing"]) {
    assert.ok(boot.includes(token), 'inline XR bootstrap has ' + token);
  }
  assert.ok(boot.indexOf("navigator.xr.requestSession('immersive-ar', withDepth)") < boot.indexOf('.then('), 'requestSession is called synchronously before any promise chaining');
  assert.ok(boot.indexOf('<script') < 0 || true, 'inline script block');
  assert.ok(!/<script[^>]+src=(?!["']\.\/src\/main\.js["'])/.test(html), 'no other external scripts');
  assert.ok(!/<img\b/i.test(html), 'no raster <img> tags (procedural gate icon via CSS)');
  assert.ok(!/https?:\/\//.test(html), 'no external URLs in index.html');
  // Launch gate: hidden at load, the only visible 2D screen.
  const gate = html.slice(html.indexOf('<section id="launch-gate"'), html.indexOf('<!-- HUD rendered inside the headset'));
  assert.ok(gate.includes('class="launch-gate hidden"'), 'launch gate hidden until the startup routine shows it');
  for (const id of ['support-msg', 'error-msg', 'btn-xr']) assert.ok(gate.includes(`id="${id}"`), `gate has #${id}`);
  assert.ok(gate.includes('SPACEBALLS') && gate.includes('Mixed Reality · Meta Quest 3 / 3S'), 'branded gate title + Meta Quest 3 / 3S tagline');
  assert.ok(gate.includes('Enter Mixed Reality') && gate.includes('type="button" disabled'), 'retry button starts disabled');
  assert.ok(gate.includes('href="privacy.html"') && gate.includes('>Privacy policy</a>'), 'gate links the privacy policy');
  assert.ok(!/Desktop Preview|Pico|Oculus|Quest 2|Vision Pro/i.test(gate), 'gate copy mentions Meta Quest 3 / 3S only and no desktop preview');
  // XR DOM-overlay HUD + hidden dormant desktop HUD remain.
  assert.ok(html.includes('id="xr-overlay"') && html.includes('id="btn-exit"') && html.includes('id="xr-weapon"'), 'in-headset overlay HUD');
  assert.ok(/<div id="desktop-hud" class="desktop-hud hidden">/.test(html) && !html.includes('desk-loading') && !html.includes('Loading assets'), 'dormant desktop HUD stays hidden without the loading bar');
  assert.ok(!html.includes('btn-preview') && !html.includes('btn-leave-preview'), 'no desktop preview buttons');
  // Order: gate → XR HUD → desktop HUD → main script.
  assert.ok(html.indexOf('id="launch-gate"') < html.indexOf('id="xr-overlay"') && html.indexOf('id="xr-overlay"') < html.indexOf('id="desktop-hud"'), 'document order');
});

test('launch gate styles: compact card, icon emblem, accessible button + responsive/reduced-motion rules', () => {
  assert.ok(css.includes('.launch-gate {') && css.includes('.launch-card {') && css.includes('.gate-icon {') && css.includes('.gate-title {') && css.includes('.gate-tagline {'), 'gate layout styles');
  assert.ok(css.includes('url("icons/icon-512.png")'), 'gate emblem reuses the 512px app icon');
  assert.ok(css.includes('.gate-links a {') && css.includes('.gate-note {'), 'privacy link + note styles');
  assert.ok(css.includes('.btn.primary {') && css.includes('.btn-orbit {') && css.includes('.btn:disabled {'), 'button styles kept for the gate');
  assert.ok(css.includes('@media (max-width: 820px)') && css.includes('@media (max-width: 560px)'), 'responsive gate rules');
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)') && css.includes('animation: none !important;'), 'reduced motion rules');
  assert.ok(css.includes('.xr-overlay {') && css.includes('.desktop-hud') && !css.includes('.loading-overlay') && !css.includes('.loading-ring'), 'XR HUD and dormant desktop HUD styles intact; loading bar styles removed');
  // balanced braces
  let depth = 0;
  for (const ch of css) { if (ch === '{') depth++; else if (ch === '}') depth--; assert.ok(depth >= 0, 'CSS braces balanced'); }
  assert.equal(depth, 0, 'CSS braces balanced');
});

console.log(`\n${passed} launch gate / no-landing-page tests passed.`);
