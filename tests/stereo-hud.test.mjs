// Stereo HUD / full-screen filter rendering checks (XR left/right eyes):
// - every WebXR view renders with its own layer viewport and view pose (eyes
//   are never assumed/swapped by array order),
// - full-screen HUD/filter passes re-apply the current eye viewport + scissor,
// - depth clears for HUD-style held items (Protein Bar, Fan) are scissored to
//   the current eye so one eye's clear cannot wipe the other eye's depth.
// `tests/stereo-hud-check.html` is the matching headless WebGL render test
// (world stereo parallax direction + Vaporwave filter present in both eyes).
// `node tests/stereo-hud.test.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

let passed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (err) { failures.push(name + ': ' + (err && err.stack || err)); console.log('  ✗ ' + name + '\n    ' + (err && err.message || err)); }
}

test('XR view loop renders each eye into its own layer viewport with its own view pose (no eye swap)', () => {
  const main = read('src/main.js');
  const loopStart = main.indexOf('for (const view of views)');
  assert.ok(loopStart > 0, 'XR per-view loop exists');
  const loopEnd = main.indexOf('updateHud();', loopStart);
  const loop = main.slice(loopStart, loopEnd);
  for (const token of [
    'const vp = layer.getViewport(view);',
    'gl.viewport(vp.x, vp.y, vp.width, vp.height);',
    'const viewMatrix = view.transform.inverse.matrix;',
    'view.transform.position.x,',
    'view.transform.position.y,',
    'view.transform.position.z,',
    'const viewProj = m4mul(view.projectionMatrix, viewMatrix);',
    'eye: view.eye || \'none\',',
    'viewportX: vp.x,',
    'viewportY: vp.y,',
    'viewportH: vp.height,',
    'viewportW: vp.width,',
    'gl.enable(gl.SCISSOR_TEST);',
    'gl.scissor(vp.x, vp.y, vp.width, vp.height);',
    'gl.disable(gl.SCISSOR_TEST);',
  ]) assert.ok(loop.includes(token), 'XR view loop has ' + token);
  // The viewport/scissor must be applied AFTER the depth pre-pass (which
  // disables scissor) and cleared for each view.
  assert.ok(loop.indexOf('depth.renderOcclusion(entry, view)') < loop.indexOf('gl.enable(gl.SCISSOR_TEST);'), 'eye scissor enabled after depth pre-pass');
  assert.ok(loop.indexOf('gl.scissor(vp.x, vp.y, vp.width, vp.height);') < loop.indexOf('renderer.renderView({'), 'viewport + scissor set before renderView');
  assert.ok(!loop.includes('views.reverse') && !loop.includes('views[0] ===') && !loop.includes('view.eye === \'left\' ? views'), 'views are not reordered/swapped by the render loop');
  // Desktop path also passes a full-canvas viewport guard.
  assert.ok(main.includes('viewportX: 0,') && main.includes('viewportY: 0,'), 'desktop path passes viewportX/Y 0');
});

test('renderView guards the eye viewport and scissor-clips every full-screen HUD/filter + held-item depth clear', () => {
  const scene = read('src/scene.js');
  assert.ok(scene.includes('export class SceneRenderer'), 'scene source');
  const start = scene.indexOf('  renderView({');
  const end = scene.indexOf('// Builds camera-facing additive ribbon quads', start);
  const body = scene.slice(start, end);
  for (const token of [
    'viewportX = 0,',
    'viewportY = 0,',
    'eye = \'none\',',
    'const eyeX = Number.isFinite(viewportX) ? viewportX : 0;',
    'const eyeY = Number.isFinite(viewportY) ? viewportY : 0;',
    'const hasEyeViewport = viewportW > 0 && viewportH > 0;',
    'gl.viewport(eyeX, eyeY, viewportW, viewportH);',
    'gl.scissor(eyeX, eyeY, viewportW, viewportH);',
    'const bindFullscreenPass = () => {',
    'const clearDepthInEye = () => {',
    'bindFullscreenPass();',
    'clearDepthInEye();',
    'viewportX: eyeX,',
    'viewportY: eyeY,',
    'gl.disable(gl.SCISSOR_TEST);',
  ]) assert.ok(body.includes(token), 'renderView has ' + token);
  // Full-screen HUD/filter passes all call bindFullscreenPass (nuke flash, blue
  // filter / protein bar, ooo colors).
  assert.ok((body.match(/bindFullscreenPass\(\);/g) || []).length >= 3, 'all full-screen filter passes bind the eye viewport');
  // Protein Bar and Fan clears use clearDepthInEye (scissored), not raw clear.
  assert.ok((body.match(/clearDepthInEye\(\);/g) || []).length >= 2, 'Protein Bar and Fan depth clears are eye-scissored');
  assert.ok(!/gl\.clear\(gl\.DEPTH_BUFFER_BIT\);\n\s+gl\.enable\(gl\.DEPTH_TEST\);/m.test(body), 'no unscissored depth clear remains for held items');
  // Nuke flash, blue filter and ooo-colors blocks each call bindFullscreenPass before drawing.
  for (const marker of ['nuclear detonation flash', 'blue screen filter (protein bar)', 'Ooo the colors hue filter']) {
    const i = body.indexOf(marker);
    assert.ok(i > 0, 'scene pass present: ' + marker);
    const chunk = body.slice(i, i + 900);
    assert.ok(chunk.includes('bindFullscreenPass();'), marker + ' re-binds the eye viewport');
  }
});

test('extended full-screen filter pass re-binds the current eye viewport/scissor before drawing', () => {
  const ext = read('src/ext_render.js');
  assert.ok(ext.includes('// ---- 3) full-screen overlays'), 'ext filter section');
  const start = ext.indexOf('const f = ext.filter;');
  const end = ext.indexOf('gl.bindVertexArray(null);', start);
  const block = ext.slice(start, end);
  for (const token of [
    'const vx = Number.isFinite(params.viewportX) ? params.viewportX : 0;',
    'const vy = Number.isFinite(params.viewportY) ? params.viewportY : 0;',
    'const hasVp = params.viewportW > 0 && params.viewportH > 0;',
    'gl.viewport(vx, vy, params.viewportW, params.viewportH);',
    'gl.scissor(vx, vy, params.viewportW, params.viewportH);',
    "gl.uniform1f(fp.u('uAspect'), hasVp ? params.viewportW / params.viewportH : 1.6);",
    'gl.bindVertexArray(R.emptyVao);',
    'gl.drawArrays(gl.TRIANGLES, 0, 3);',
  ]) assert.ok(block.includes(token), 'ext filter pass has ' + token);
  const extShaders = read('src/ext_shaders.js');
  for (const label of ['VAPORWAVE', 'COMIC PANEL', 'KALEIDOSCOPE', 'PAUSE', 'BRAIN FREEZE']) {
    assert.ok(extShaders.includes(label), 'filter kind present in EXT_FILTER_FS: ' + label);
  }
  const filterVs = extShaders.slice(extShaders.indexOf('export const EXT_FILTER_VS'), extShaders.indexOf('export const EXT_FILTER_FS'));
  assert.ok(filterVs.includes('vScreen = p;') && filterVs.includes('gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);'), 'filter VS is a viewport-local full-screen triangle (identical in both eyes)');
});

test('extended billboard sprites billboard around each eye camera basis (per-eye uCamRight/uCamUp)', () => {
  const shaders = read('src/ext_shaders.js');
  const vs = shaders.slice(shaders.indexOf('export const EXT_SPRITE_VS'), shaders.indexOf('export const EXT_SPRITE_FS'));
  for (const token of [
    'uniform mat4 uViewProj;',
    'uniform vec3 uCamRight; // per-eye camera right (world space)',
    'uniform vec3 uCamUp;    // per-eye camera up (world space)',
    'vec3 right = normalize(uCamRight);',
    'vec3 up = normalize(uCamUp);',
    'vec3 world = aPos + right * rp.x * aParams.x + up * rp.y * aParams.x * max(0.05, aParams.w);',
    'gl_Position = uViewProj * vec4(world, 1.0);',
  ]) assert.ok(vs.includes(token), 'EXT_SPRITE_VS has ' + token);
  assert.ok(!vs.includes('uView[') && !vs.includes('uniform mat4 uView;'), 'sprite billboards no longer index a view matrix (explicit per-eye basis)');
  const ext = read('src/ext_render.js');
  for (const token of [
    "gl.uniform3f(sp.u('uCamRight'), viewMatrix[0], viewMatrix[4], viewMatrix[8]);",
    "gl.uniform3f(sp.u('uCamUp'), viewMatrix[1], viewMatrix[5], viewMatrix[9]);",
  ]) assert.ok(ext.includes(token), 'ext_render uploads per-eye sprite camera basis: ' + token);
  // Upload happens every renderView call (per eye), not behind the sprite upload cache.
  const start = ext.indexOf('// ---- 2) billboard sprites');
  const end = ext.indexOf('// ---- 3) full-screen overlays', start);
  const sprites = ext.slice(start, end);
  assert.ok(sprites.indexOf("sp.u('uViewProj')") < sprites.indexOf("sp.u('uCamRight')"));
  assert.ok(sprites.indexOf("sp.u('uCamRight')") > sprites.indexOf('sp.use();') && sprites.indexOf("sp.u('uCamRight')") < sprites.indexOf('if (uploaded) {'), 'camera basis uploaded unconditionally for every eye (outside the cached VBO upload block)');
});

test('stereo HUD headless check page and docs exist', () => {
  const page = read('tests/stereo-hud-check.html');
  for (const token of [
    'new SceneRenderer(gl)',
    'viewportX: vw.vx, viewportY: 0, viewportW: W, viewportH: H',
    "ext.filter = { kind: 0, kindCode: 0, age: 1, duration: 10, intensity: 1 }",
    'ext.vis.push({ x: 0.25, y: 1.6, z: -1.0, size: 0.28, color: [1, 0, 0], alpha: 1, shape: 5, rot: 0, stretch: 1, param: 0 });',
    'beaconL > beaconR + 1',
    'spriteL > spriteR + 1',
    'world stereo eye order is inverted/swapped',
    'extended sprite stereo eye order is inverted/swapped',
    'left/right filter images differ between eyes',
    "STEREO-OK '",
    "STEREO-FAIL '",
  ]) assert.ok(page.includes(token), 'stereo check page has ' + token);
  const doc = read('README.md');
  assert.ok(doc.includes('Stereo HUD / full-screen filter eye isolation'), 'README documents the stereo HUD check');
  assert.ok(doc.includes('tests/stereo-hud-check.html'), 'README references the stereo check page');
});

console.log(`\n${passed} stereo HUD tests passed.`);
if (failures.length > 0) {
  console.error('\nFAILURES:\n' + failures.join('\n\n'));
  process.exitCode = 1;
}
