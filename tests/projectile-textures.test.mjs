// Per-weapon projectile texture tests for the 104 extended weapons (#53-#156):
// `node tests/projectile-textures.test.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WEAPONS } from '../src/game.js';
import { EXTENDED_KEYS } from '../src/extended_defs.js';
import { CRYSTAL_PATTERNS } from '../src/crystal_textures.js';
import {
  PROJECTILE_STYLES,
  projectilePatternFor,
  projectileSeedFor,
  projectileStyleFor,
} from '../src/projectile_textures.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

let passed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (err) { failures.push(name + ': ' + (err && err.stack || err)); console.log('  ✗ ' + name + '\n    ' + (err && err.message || err)); }
}

test('every extended weapon #53-#156 has an explicit projectile texture family, pattern id and seed', () => {
  assert.equal(EXTENDED_KEYS.length, 104);
  assert.equal(Object.keys(PROJECTILE_STYLES).length, 104);
  for (const key of EXTENDED_KEYS) {
    const family = PROJECTILE_STYLES[key];
    assert.ok(family && CRYSTAL_PATTERNS[family] > 0, key + ': valid projectile family');
    const pattern = projectilePatternFor(key);
    assert.ok(pattern >= 1 && pattern <= 15, key + ': pattern 1..15');
    assert.equal(pattern, CRYSTAL_PATTERNS[family], key + ': pattern matches family');
    const seed = projectileSeedFor(key);
    assert.ok(Number.isFinite(seed) && seed >= 0 && seed < 100, key + ': seed 0..100');
    assert.deepEqual(projectileStyleFor(key), { family, pattern, seed }, key + ': style record');
  }
  // The original 52 weapons keep their existing (unpatterned) sprite shading.
  const original = Object.keys(WEAPONS).filter((k) => !EXTENDED_KEYS.includes(k));
  assert.equal(original.length, 52);
  for (const key of original) {
    assert.equal(projectilePatternFor(key), 0, key + ': original weapon projectile pattern 0');
    assert.equal(projectileSeedFor(key), 0, key + ': original weapon projectile seed 0');
    assert.equal(projectileStyleFor(key).family, 'classic');
  }
  assert.equal(projectilePatternFor('not-a-weapon'), 0);
});

test('fx sprites, projectile updates, renderer and EXT_SPRITE_FS carry per-weapon projectile textures', () => {
  const ext = read('src/extended.js');
  const upd = read('src/extended_update.js');
  const render = read('src/ext_render.js');
  assert.ok(ext.includes("import { projectilePatternFor, projectileSeedFor } from './projectile_textures.js';"), 'extended.js imports projectile texture helpers');
  for (const token of ['const wkey = ext.fxWeapon;', 's.pattern = wkey ? projectilePatternFor(wkey) : 0;', 's.patternSeed = wkey ? projectileSeedFor(wkey) : 0;']) {
    assert.ok(ext.includes(token), 'fx sprite tagging: ' + token);
  }
  assert.ok(upd.includes('ext.fxWeapon = p.key;') && (upd.match(/ext\.fxWeapon = p\.key;/g) || []).length >= 2, 'updateProjectiles + buildProjectileAndWeatherVis set the firing weapon context');
  assert.ok(upd.includes('const prevWeapon = ext.fxWeapon;') && upd.includes('ext.fxWeapon = prevWeapon;'), 'weapon context restored after projectile updates');
  assert.ok(render.includes('const pattern = v.pattern || 0;') && render.includes('const patternSeed = v.patternSeed || 0;') && render.includes('data[o++] = seed; data[o++] = extraParam; data[o++] = pattern; data[o++] = patternSeed;'), 'ext_render writes pattern + seed into aExtra.z / aExtra.w');
  const shaders = read('src/ext_shaders.js');
  const start = shaders.indexOf('export const EXT_SPRITE_FS');
  const end = shaders.indexOf('// ------------------------------------------------------------- 3D plants ----', start);
  const fsBlock = shaders.slice(start, end);
  assert.ok(fsBlock.includes('vec2 projWorley(vec2 p)') && fsBlock.includes('vec4 projectilePat(vec2 p, float id, float seed, float t)'), 'EXT_SPRITE_FS has the projectile pattern toolkit');
  assert.ok(fsBlock.includes('if (vExtra.z > 0.5) {') && fsBlock.includes('projectilePat(vUV * 1.35, vExtra.z, vExtra.w * 0.17 + vExtra.x * 0.7, uTime)'), 'EXT_SPRITE_FS overlays the per-weapon pattern inside the shape mask');
  for (const label of ['wood - warped rings', 'brushed metal', 'hammered - dimpled', 'reptile / fish scales', 'magma - domain-warped', 'frost - crystal cracks', 'water / bubbles', 'confection - candy', 'cosmic - warped nebula', 'circuit - grid traces', 'origami / paper', 'bloom - radial petals', 'fur / feathers', 'gem / prism', 'energy / plasma']) {
    assert.ok(fsBlock.includes(label), 'EXT_SPRITE_FS projectile family: ' + label);
  }
  assert.ok(fsBlock.includes('outColor = vec4(col * a, a);'), 'premultiplied sprite output kept');
  const check = read('tests/shader-check.html');
  assert.ok(check.includes("check('ext-sprite-billboards', EXT_SPRITE_VS, EXT_SPRITE_FS);"), 'shader-check compiles EXT_SPRITE_FS');
  const doc = read('README.md');
  assert.ok(doc.includes('Web research: per-weapon projectile textures (#53-#156)'), 'README documents the projectile texture research');
});

console.log(`\n${passed} projectile texture tests passed.`);
if (failures.length > 0) {
  console.error('\nFAILURES:\n' + failures.join('\n\n'));
  process.exitCode = 1;
}
