// Per-weapon powerup crystal texture tests: `node tests/crystal-textures.test.mjs`
// Verifies that every one of the 156 weapons/powerups has a distinct,
// research-backed procedural crystal material family assignment and that the
// shader / renderer / spawn wiring uses it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WEAPONS } from '../src/game.js';
import {
  CRYSTAL_PATTERNS,
  CRYSTAL_STYLES,
  crystalFamilyFor,
  crystalPatternFor,
  crystalSeedFor,
  crystalAccentFor,
  crystalTextureFor,
} from '../src/crystal_textures.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

let passed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (err) { failures.push(name + ': ' + (err && err.stack || err)); console.log('  ✗ ' + name + '\n    ' + (err && err.message || err)); }
}

test('every weapon/powerup crystal has a valid texture family, pattern id, seed and accent colour', () => {
  const keys = Object.keys(WEAPONS);
  assert.equal(keys.length, 156, '156 weapons');
  assert.equal(Object.keys(CRYSTAL_STYLES).length, 156, '156 explicit per-weapon styles');
  const usedFamilies = new Set();
  for (const key of keys) {
    const family = crystalFamilyFor(key);
    assert.ok(CRYSTAL_STYLES[key] === family, key + ': explicit style mapping');
    assert.ok(CRYSTAL_PATTERNS[family] > 0, key + ': family ' + family + ' maps to a non-zero pattern id');
    usedFamilies.add(family);
    const pattern = crystalPatternFor(key);
    assert.ok(Number.isInteger(pattern) && pattern >= 1 && pattern <= 15, key + ': pattern id 1..15');
    const seed = crystalSeedFor(key);
    assert.ok(Number.isFinite(seed) && seed >= 0 && seed < 100, key + ': deterministic 0..100 seed');
    assert.equal(crystalSeedFor(key), seed, key + ': seed deterministic');
    const color = WEAPONS[key].color;
    const accent = crystalAccentFor(color, pattern, seed);
    assert.ok(Array.isArray(accent) && accent.length === 3 && accent.every((v) => v >= 0 && v <= 1), key + ': accent RGB 0..1');
    const dist = Math.abs(accent[0] - color[0]) + Math.abs(accent[1] - color[1]) + Math.abs(accent[2] - color[2]);
    assert.ok(dist > 0.12, key + ': accent differs from the base crystal colour');
    const tex = crystalTextureFor(key, color);
    assert.deepEqual(tex, { family, pattern, seed, accent }, key + ': crystalTextureFor returns all fields');
  }
  assert.equal(usedFamilies.size, 15, 'all 15 researched procedural families are used across the arsenal');
  assert.ok(usedFamilies.has('wood') && usedFamilies.has('brushed') && usedFamilies.has('hammered') &&
    usedFamilies.has('scale') && usedFamilies.has('magma') && usedFamilies.has('frost') &&
    usedFamilies.has('aqua') && usedFamilies.has('confection') && usedFamilies.has('cosmic') &&
    usedFamilies.has('circuit') && usedFamilies.has('origami') && usedFamilies.has('bloom') &&
    usedFamilies.has('fur') && usedFamilies.has('gem') && usedFamilies.has('energy'), 'pattern family coverage');
  // Seeded weapons in the same family must still vary.
  const seeds = new Set(keys.filter((k) => crystalFamilyFor(k) === 'energy').map((k) => crystalSeedFor(k)));
  assert.ok(seeds.size >= 15, 'weapons sharing a family get different seeds');
});

test('spawnPowerup stores the per-weapon crystal fields and scene uploads uPattern / uSeed / uAccent', () => {
  const game = read('src/game.js');
  assert.ok(game.includes("import { crystalTextureFor } from './crystal_textures.js';"), 'game imports crystalTextureFor');
  for (const field of ['crystalFamily: crystal.family', 'crystalPattern: crystal.pattern', 'crystalSeed: crystal.seed', 'crystalAccent: crystal.accent']) {
    assert.ok(game.includes(field), 'spawnPowerup stores ' + field);
  }
  const scene = read('src/scene.js');
  assert.ok(scene.includes("import { crystalTextureFor } from './crystal_textures.js';"), 'scene fallback import');
  for (const token of ["pp.u('uPattern')", "pp.u('uSeed')", "pp.u('uAccent')", 'crystalTextureFor(u.type', 'crystalPattern ??', 'crystalAccent ||']) {
    assert.ok(scene.includes(token), 'scene crystal material wiring: ' + token);
  }
  // Non-crystal users of POWERUP_FS are reset to classic pattern 0 (chain, stickies, bananas).
  assert.equal((scene.match(/gl\.uniform1f\(pp\.u\('uPattern'\), 0\)/g) || []).length, 3,
    'chain + stickies + bananas reset the pattern uniform to 0');
});

test('POWERUP_FS implements research-backed procedural detail, bump, iridescence and glow; shader-check compiles it', () => {
  const shaders = read('src/shaders.js');
  const start = shaders.indexOf('export const POWERUP_FS');
  const end = shaders.indexOf('// ---------------------------------------------------- spaceship enemies -----', start);
  assert.ok(start > 0 && end > start, 'POWERUP_FS block found');
  const fs_ = shaders.slice(start, end);
  for (const token of ['uniform vec3 uAccent;', 'uniform float uPattern;', 'uniform float uSeed;', 'in vec3 vObjNormal;', 'struct Pat', 'float fbm2(vec2 p)', 'vec2 worley2(vec2 p)', 'Pat pat2(vec2 p, float id, float seed, float t)', 'Pat triPattern(vec3 p, float id, float seed, float t)', 'dFdx(vWorldPos)', 'dFdy(vWorldPos)', 'dFdx(pat.h)', 'dFdy(pat.h)', 'N = normalize(N0 - grad);', 'const float CRYSTAL_BLUR_PX = 3.0;', 'vec3 patPos = vObjPos * 2.6;', 'vec3 patDx = dFdx(patPos) * CRYSTAL_BLUR_PX;', 'vec3 patDy = dFdy(patPos) * CRYSTAL_BLUR_PX;', 'Pat patZero() { return Pat(0.0, 0.0, 0.0, 0.0); }', 'void patAccum(inout Pat acc, Pat s, float w)', 'patAccum(pat, triPattern(patPos, uPattern, uSeed, uTime), 0.25);', 'patAccum(pat, triPattern(patPos + patDx, uPattern, uSeed, uTime), 0.125);', 'patAccum(pat, triPattern(patPos - patDx, uPattern, uSeed, uTime), 0.125);', 'patAccum(pat, triPattern(patPos + patDy, uPattern, uSeed, uTime), 0.125);', 'patAccum(pat, triPattern(patPos - patDy, uPattern, uSeed, uTime), 0.125);', 'patAccum(pat, triPattern(patPos + patDx + patDy, uPattern, uSeed, uTime), 0.0625);', 'patAccum(pat, triPattern(patPos + patDx - patDy, uPattern, uSeed, uTime), 0.0625);', 'patAccum(pat, triPattern(patPos - patDx + patDy, uPattern, uSeed, uTime), 0.0625);', 'patAccum(pat, triPattern(patPos - patDx - patDy, uPattern, uSeed, uTime), 0.0625);', '0.0015 + 0.00625 * patOn', '0.965 + 0.055 * clamp(pat.h, 0.0, 1.0)', 'thin-film iridescence', 'pat.glow', 'glowPulse', 'uAccent', 'classic metallic car-paint micro grain', 'wood - warped growth rings', 'brushed metal', 'hammered metal', 'reptile / fish scales', 'magma / ember rock', 'frost / ice', 'water / bubbles', 'confection / food', 'cosmic - domain-warped nebula', 'circuit board', 'origami / paper', 'floral / botanical', 'fur / feathers', 'gem / prism', 'energy / plasma']) {
    assert.ok(fs_.includes(token), 'POWERUP_FS has ' + token);
  }
  const vs = shaders.slice(shaders.indexOf('export const POWERUP_VS'), start);
  assert.ok(vs.includes('out vec3 vObjNormal;') && vs.includes('vObjNormal = aNormal;'), 'POWERUP_VS passes the object-space normal for triplanar blending');
  const check = read('tests/shader-check.html');
  assert.ok(check.includes('POWERUP_VS') && check.includes('POWERUP_FS') && check.includes("check('powerup', POWERUP_VS, POWERUP_FS)"), 'shader-check compiles the powerup shader');
  const doc = read('README.md');
  assert.ok(doc.includes('Web research: per-weapon & powerup crystal textures'), 'README documents the per-weapon crystal texture research');
  assert.ok(doc.includes('https://www.mysimulator.uk/content/articles/procedural-textures.html') && doc.includes('https://ben3d.ca/blog/bump-maps-need-units') && doc.includes('https://aigamedev.ai/tutorials/visual-readability-in-games'), 'README cites the research sources');
});

console.log(`\n${passed} crystal texture tests passed.`);
if (failures.length > 0) {
  console.error('\nFAILURES:\n' + failures.join('\n\n'));
  process.exitCode = 1;
}
