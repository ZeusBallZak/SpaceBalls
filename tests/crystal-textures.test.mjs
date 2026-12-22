// Powerup crystal tests: exactly 6 smooth environment-mapped metallic crystal
// styles (gold, silver, metallic blue, metallic purple, metallic red, metallic
// green) chosen at random per spawn; each crystal randomly activates one of
// weapons #2-#156 (the 155 POWERUP_TYPES, uniform).
// `node tests/crystal-textures.test.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES } from '../src/game.js';
import {
  CRYSTAL_STYLES,
  POWERUP_CRYSTAL_COUNT,
  crystalStyleForIndex,
  crystalStyleByKey,
  crystalStyleFor,
  randomCrystalStyle,
} from '../src/crystal_textures.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

let passed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (err) { failures.push(name + ': ' + (err && err.stack || err)); console.log('  ✗ ' + name + '\n    ' + (err && err.message || err)); }
}

test('exactly 6 metallic crystal styles: gold, silver, metallic blue/purple/red/green', () => {
  assert.equal(POWERUP_CRYSTAL_COUNT, 6);
  assert.equal(CRYSTAL_STYLES.length, 6);
  assert.deepEqual(CRYSTAL_STYLES.map((s) => s.key), ['gold', 'silver', 'blue', 'purple', 'red', 'green']);
  assert.deepEqual(CRYSTAL_STYLES.map((s) => s.name), ['Gold', 'Silver', 'Metallic Blue', 'Metallic Purple', 'Metallic Red', 'Metallic Green']);
  const seenColours = new Set();
  CRYSTAL_STYLES.forEach((s, i) => {
    assert.equal(s.index, i, s.key + ': index matches order');
    assert.ok(Array.isArray(s.color) && s.color.length === 3, s.key + ': rgb colour');
    for (const c of s.color) assert.ok(Number.isFinite(c) && c >= 0 && c <= 1, s.key + ': colour in [0,1]');
    const k = s.color.join(',');
    assert.ok(!seenColours.has(k), s.key + ': unique metal colour');
    seenColours.add(k);
    assert.equal(crystalStyleByKey(s.key), s, s.key + ': lookup by key');
    assert.equal(crystalStyleByKey(s.name), s, s.key + ': lookup by name');
  });
  // Metals are recognisably gold / silver / blue / purple / red / green.
  const [gold, silver, blue, purple, red, green] = CRYSTAL_STYLES.map((s) => s.color);
  assert.ok(gold[0] > gold[1] && gold[1] > gold[2] && gold[0] > 0.9, 'gold is warm yellow');
  assert.ok(Math.abs(silver[0] - silver[1]) < 0.08 && Math.abs(silver[1] - silver[2]) < 0.08 && silver[0] > 0.8, 'silver is neutral bright grey');
  assert.ok(blue[2] > blue[0] && blue[2] > blue[1], 'metallic blue is blue');
  assert.ok(purple[0] > purple[1] && purple[2] > purple[1], 'metallic purple is blue+red');
  assert.ok(red[0] > red[1] * 3 && red[0] > red[2] * 3, 'metallic red is red');
  assert.ok(green[1] > green[0] * 2 && green[1] > green[2] * 1.5, 'metallic green is green');
  // Indexing wraps around the 6 styles; missing/legacy keys fall back to a valid style.
  assert.equal(crystalStyleForIndex(0), CRYSTAL_STYLES[0]);
  assert.equal(crystalStyleForIndex(6), CRYSTAL_STYLES[0]);
  assert.equal(crystalStyleForIndex(-1), CRYSTAL_STYLES[5]);
  assert.equal(crystalStyleByKey('nope'), null);
  for (const key of ['blaster', 'shotgun', 'volcano', 'slotmachine', 'nonsense', '']) {
    assert.ok(CRYSTAL_STYLES.includes(crystalStyleFor(key)), key + ': fallback maps to one of the 6 crystals');
    assert.equal(crystalStyleFor(key), crystalStyleFor(key), key + ': fallback is deterministic');
  }
  assert.equal(crystalStyleFor('gold'), CRYSTAL_STYLES[0], 'style name resolves directly');
});

test('randomCrystalStyle picks uniformly from the 6 crystals', () => {
  const rng = createRng(123);
  const counts = new Map();
  const N = 6000;
  for (let i = 0; i < N; i++) {
    const s = randomCrystalStyle(rng);
    assert.ok(CRYSTAL_STYLES.includes(s));
    counts.set(s.key, (counts.get(s.key) || 0) + 1);
  }
  assert.equal(counts.size, 6, 'all 6 crystals picked');
  for (const s of CRYSTAL_STYLES) {
    const c = counts.get(s.key);
    assert.ok(c > N / 6 * 0.8 && c < N / 6 * 1.2, s.key + ': roughly 1/6 of picks (' + c + '/' + N + ')');
  }
});

test('155 weapon activations (#2-#156) stay uniform and include every non-blaster weapon', () => {
  assert.equal(POWERUP_TYPES.length, 155, '155 powerup weapons');
  const kinds = POWERUP_TYPES.map((t) => t.type);
  assert.ok(!kinds.includes('blaster'), 'blaster (#1) is never a pickup');
  assert.deepEqual(kinds.slice().sort(), Object.keys(WEAPONS).filter((k) => k !== 'blaster').sort(), 'exactly weapons #2-#156');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'all 155 equally weighted');
  const rng = createRng(7);
  const game = new Game({ rng });
  const picks = new Map();
  for (let i = 0; i < 30000; i++) {
    const t = game.pickPowerupType();
    picks.set(t, (picks.get(t) || 0) + 1);
  }
  assert.equal(picks.size, 155, 'every weapon #2-#156 can be picked at random');
  assert.ok(!picks.has('blaster'));
  for (const k of kinds) assert.ok(picks.get(k) > 0, k + ': picked');
});

test('spawnPowerup randomly picks 1 of the 6 crystals + an independent random weapon #2-#156', () => {
  const rng = createRng(11);
  const game = new Game({ rng });
  game.reset();
  game.setStars([]);
  game.planets.length = 0;
  const ctx = { headPos: [0, 1.5, 0.6], floorY: 0, placement: {} };
  const styleCounts = new Map();
  const types = new Set();
  let n = 0;
  for (let i = 0; i < 2500 && n < 600; i++) {
    game.powerups.length = 0;
    if (!game.spawnPowerup(ctx)) continue;
    const u = game.powerups[0];
    n++;
    const style = crystalStyleByKey(u.crystalStyle);
    assert.ok(style, 'spawned crystal uses one of the 6 styles: ' + u.crystalStyle);
    assert.equal(u.crystalIndex, style.index, 'crystal index matches style');
    assert.deepEqual(u.crystalColor, style.color, 'crystalColor is the metal colour');
    assert.deepEqual(u.color, style.color, 'crystal base colour is the metal colour');
    assert.ok(WEAPONS[u.type] && u.type !== 'blaster', 'weapon in #2-#156: ' + u.type);
    styleCounts.set(u.crystalStyle, (styleCounts.get(u.crystalStyle) || 0) + 1);
    types.add(u.type);
  }
  assert.ok(n >= 200, 'enough spawned crystals to sample (' + n + ')');
  assert.deepEqual([...styleCounts.keys()].sort(), ['blue', 'gold', 'green', 'purple', 'red', 'silver'], 'all 6 crystals spawn');
  for (const [k, c] of styleCounts) assert.ok(c > n * 0.08 && c < n * 0.35, k + ': random ~1/6 crystal distribution (' + c + '/' + n + ')');
  assert.ok(types.size > 60, 'weapons vary independently of the crystal style (' + types.size + ' distinct weapons)');
  assert.ok(!types.has('blaster'));
});

test('renderer + spawn helpers wire the 6 crystal styles; POWERUP_FS is a tiny smooth env-map metal shader', () => {
  const game = read('src/game.js');
  assert.ok(game.includes("import { randomCrystalStyle } from './crystal_textures.js';"), 'game imports randomCrystalStyle');
  for (const field of ['crystalStyle: crystal.key', 'crystalIndex: crystal.index', 'crystalColor: crystal.color', 'color: crystal.color']) {
    assert.ok(game.includes(field), 'spawnPowerup stores ' + field);
  }
  assert.ok(!game.includes('crystalTextureFor') && !game.includes('crystalFamily'), 'old per-weapon crystal fields removed from game.js');
  const ext = read('src/extended.js');
  assert.ok(ext.includes("import { randomCrystalStyle } from './crystal_textures.js';") && ext.includes('crystalStyle: crystal.key') && ext.includes('crystalColor: crystal.color'), 'bonus powerups also use the 6 random crystals');
  const scene = read('src/scene.js');
  assert.ok(scene.includes("import { crystalStyleFor, crystalStyleByKey } from './crystal_textures.js';"), 'scene imports crystal style helpers');
  for (const token of ["pp.u('uColor')", "pp.u('uHighlight')", 'u.crystalColor', 'crystalStyleByKey(u.crystalStyle)', 'crystalStyleFor(u.type', 'u.crystalColor || u.color']) {
    assert.ok(scene.includes(token), 'scene crystal rendering uses ' + token);
  }
  for (const gone of ["pp.u('uPattern')", "pp.u('uSeed')", "pp.u('uAccent')", 'crystalTextureFor', 'crystalPattern', 'crystalAccent']) {
    assert.ok(!scene.includes(gone), 'scene no longer uploads old crystal pattern fields: ' + gone);
  }
  const shaders = read('src/shaders.js');
  const start = shaders.indexOf('export const POWERUP_FS');
  const end = shaders.indexOf('// ---------------------------------------------------- spaceship enemies -----', start);
  assert.ok(start > 0 && end > start, 'POWERUP_FS block found');
  const fs_ = shaders.slice(start, end);
  assert.ok(fs_.length < 4200, 'POWERUP_FS stays tiny for fast startup shader compilation (' + fs_.length + ' chars)');
  for (const token of ['uniform vec3 uCamPos;', 'uniform vec3 uColor;', 'uniform float uTime;', 'uniform float uHighlight;', 'uniform sampler2D uEnvMap;', 'vec2 dirToEquirect(vec3 d)', 'vec3 sampleEnv(vec3 d, float lod)', 'textureLod(uEnvMap', 'vec3 N = normalize(vWorldNormal);', 'vec3 R = reflect(-V, N);', 'vec3 F0 = mix(vec3(0.04), base, 0.94);', 'pow(1.0 - ndv, 5.0)', 'sampleEnv(R, 0.0)', 'sampleEnv(R, 2.4)', 'sampleEnv(R, 1.2)', 'uHighlight', 'outColor = vec4(col, 1.0);']) {
    assert.ok(fs_.includes(token), 'POWERUP_FS has ' + token);
  }
  for (const banned of ['uPattern', 'uSeed', 'uAccent', 'vObjNormal', 'dFdx', 'dFdy', 'fwidth', 'pat2', 'triPattern', 'worley2', 'fbm2', 'vnoise', 'hash31', 'normalize(vObjNormal)', 'texture(uNormal', 'normalMap']) {
    assert.ok(!fs_.includes(banned), 'POWERUP_FS has no pattern/bump/normal-map token: ' + banned);
  }
  const vs = shaders.slice(shaders.indexOf('export const POWERUP_VS'), start);
  assert.ok(vs.includes('out vec3 vWorldPos;') && vs.includes('out vec3 vWorldNormal;') && !vs.includes('vObjNormal'), 'POWERUP_VS passes only the smooth geometric world normal');
  const check = read('tests/shader-check.html');
  assert.ok(check.includes('POWERUP_VS') && check.includes('POWERUP_FS') && check.includes("check('powerup', POWERUP_VS, POWERUP_FS)"), 'shader-check compiles the powerup shader');
  const doc = read('README.md');
  assert.ok(doc.includes('6 metallic powerup crystal styles') || doc.includes('6 metallic crystal'), 'README documents the 6 crystal styles');
});

console.log(`\n${passed} crystal texture tests passed.`);
if (failures.length > 0) {
  console.error('\nFAILURES:\n' + failures.join('\n\n'));
  process.exitCode = 1;
}
