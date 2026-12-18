// 32 procedural planet types (sci-fi archetypes) tests: `node tests/planets.test.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { PLANET_TYPES, PLANET_RADIUS_MIN, PLANET_RADIUS_MAX, Game } from '../src/game.js';
import { PLANET_PROGRAMS, PLANET_SCI_GROUPS, planetProgramIndex } from '../src/shaders.js';
import { createFractureLibrary } from '../src/fracture.js';
import { DebrisSystem } from '../src/debris.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

const LEGACY_NAMES = [
  'Terra',
  'Gas Giant',
  'Ice World',
  'Lava World',
  'Ringed Giant',
  'Desert World',
  'Cratered Moon',
  'Toxic Cloud',
];

test('there are 32 planet types with unique names, valid palettes, pattern families and glow strengths', () => {
  assert.equal(PLANET_TYPES.length, 32, '32 different planet types in total');
  const names = new Set();
  const patterns = new Set();
  let ringedCount = 0;
  for (let i = 0; i < PLANET_TYPES.length; i++) {
    const def = PLANET_TYPES[i];
    assert.ok(def.name && typeof def.name === 'string', `type ${i} has a name`);
    assert.ok(!names.has(def.name), `unique name: ${def.name}`);
    names.add(def.name);
    assert.equal(typeof def.ringed, 'boolean', `${def.name} ringed flag`);
    if (def.ringed) ringedCount++;
    // palette: 4 RGB colours in 0..1 (surface base, highlight, dark, glow/cloud)
    assert.equal(def.palette.length, 4, `${def.name}: 4 palette colours`);
    for (const col of def.palette) {
      assert.equal(col.length, 3);
      for (const v of col) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, `${def.name}: colour channel ${v} in 0..1`);
    }
    assert.ok(Number.isInteger(def.pattern) && def.pattern >= 0 && def.pattern <= 13, `${def.name}: pattern ${def.pattern}`);
    assert.ok(Number.isFinite(def.glow) && def.glow >= 0 && def.glow <= 1, `${def.name}: glow ${def.glow}`);
    patterns.add(def.pattern);
  }
  // the original eight worlds keep their names and dedicated shader looks
  for (let i = 0; i < 8; i++) {
    assert.equal(PLANET_TYPES[i].name, LEGACY_NAMES[i], `legacy type ${i}`);
    assert.equal(PLANET_TYPES[i].pattern, 0, `${LEGACY_NAMES[i]} uses the legacy shader branch`);
  }
  assert.equal(PLANET_TYPES[4].ringed, true, 'the original ringed giant still has rings');
  // the 24 new sci-fi worlds use all 13 data-driven pattern families
  const newPatterns = new Set(PLANET_TYPES.slice(8).map((t) => t.pattern));
  assert.deepEqual([...newPatterns].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], 'all 13 pattern families are used');
  // exactly one third of the 24 new sci-fi worlds carry Saturn-like rings
  const newRinged = PLANET_TYPES.slice(8).filter((t) => t.ringed);
  assert.equal(newRinged.length, 8, `one third of the 24 new planets are ringed (got ${newRinged.length}: ${newRinged.map((t) => t.name).join(', ')})`);
  assert.deepEqual(
    newRinged.map((t) => t.name).sort(),
    ['Altair IV Violet', 'Bespin Gas Giant', 'Gallifrey Ember', 'Hoth Ice Moon', 'Oa Emerald', 'Saturnia Ringed Jewel', 'Solaris Ocean', 'Tatooine Wastes'],
    'the eight ringed sci-fi worlds'
  );
  // the legacy worlds keep only the original Ringed Giant with rings
  assert.equal(PLANET_TYPES.slice(0, 8).filter((t) => t.ringed).length, 1);
  assert.equal(ringedCount, 9, '9 ringed worlds in total (original Ringed Giant + 8 new)');
  assert.equal(PLANET_TYPES[31].ringed, true, 'Saturnia ringed jewel has rings');
  // every type has a distinct palette from every other type
  const palKeys = new Set(PLANET_TYPES.map((t) => JSON.stringify(t.palette)));
  assert.equal(palKeys.size, 32, 'all 32 palettes are distinct');
  console.log(`      32 types, 13 pattern families, ${newRinged.length}/24 new worlds ringed (${ringedCount} total)`);
});

test('the new worlds are inspired by classic sci-fi planets from film, TV and literature', () => {
  const all = PLANET_TYPES.map((t) => t.name).join(' | ');
  const expected = [
    'Arrakis', 'Tatooine', 'Hoth', 'Mustafar', 'Naboo', 'Dantooine', 'Alderaan',
    'Pandora', 'Kamino', 'Dagobah', 'Bespin', 'Geonosis', 'Endor', 'Felucia',
    'Exegol', 'Solaris', 'Vulcan', 'Yavin IV', 'Gallifrey', 'Crematoria',
    'LV-426', 'Altair IV', 'Oa', 'Saturnia',
  ];
  for (const name of expected) assert.ok(all.includes(name), `sci-fi archetype "${name}" is present`);
  assert.equal(expected.length, 24, '24 researched archetypes (all organic worlds)');
  // the grid-like machine/city/crystal worlds were replaced by organic biomes
  for (const gone of ['Krypton', 'Cybertron', 'Coruscant', 'Magrathea']) {
    assert.ok(!all.includes(gone), `grid-like world "${gone}" was removed`);
  }
});

test('spawn weights cover all 32 types and createPlanet copies the look (palette, pattern, glow, random 30–60 cm size)', () => {
  const rng = createRng(0x5ba11c);
  const effects = { particles: [], beams: [], reset() {}, spawnExplosion() {}, spawnDust() {}, spawnColorBurst() {}, addBeam() {}, addParticle() {} };
  const audio = { shoot() {}, explode() {}, pickup() {}, missile() {}, hit() {} };
  const debris = { chunks: [], clear() {}, shatter() {}, shatterShip() {} };
  const explosions = { sprites: [], clear() {}, spawn() {} };
  const game = new Game({ rng, effects, audio, debris, explosions });
  const counts = new Array(32).fill(0);
  for (let i = 0; i < 6000; i++) counts[game.pickPlanetType()]++;
  const unseen = counts.map((c, i) => (c === 0 ? i : -1)).filter((i) => i >= 0);
  assert.deepEqual(unseen, [], 'every one of the 32 planet types can spawn');
  const total = counts.reduce((a, b) => a + b, 0);
  assert.equal(total, 6000);
  // roughly balanced: no type dominates (max weight is 6%)
  for (let i = 0; i < 32; i++) assert.ok(counts[i] > 6000 * 0.01 && counts[i] < 6000 * 0.1, `type ${i} count ${counts[i]}`);

  assert.equal(PLANET_RADIUS_MIN, 0.15, 'min radius -> 30 cm diameter');
  assert.equal(PLANET_RADIUS_MAX, 0.30, 'max radius -> 60 cm diameter');
  const seen = new Set();
  let minR = Infinity;
  let maxR = -Infinity;
  let sumR = 0;
  let ringedSeen = 0;
  let ringedMin = Infinity;
  let ringedMax = -Infinity;
  for (let i = 0; i < 600; i++) {
    const p = game.createPlanet([0, 0, 0]);
    const def = PLANET_TYPES[p.type];
    seen.add(p.type);
    assert.equal(p.ringed, def.ringed);
    assert.equal(p.colors, def.palette, 'planet carries its palette for the shader');
    assert.equal(p.pattern, def.pattern, 'planet carries its shader pattern family');
    assert.equal(p.glow, def.glow, 'planet carries its glow strength');
    assert.ok(p.radius >= PLANET_RADIUS_MIN - 1e-12 && p.radius <= PLANET_RADIUS_MAX + 1e-12, `radius ${p.radius} in 0.15..0.30`);
    assert.equal(p.boundR, p.radius, 'collision/aim radius equals the planet radius');
    minR = Math.min(minR, p.radius);
    maxR = Math.max(maxR, p.radius);
    sumR += p.radius;
    if (p.ringed) {
      ringedSeen++;
      ringedMin = Math.min(ringedMin, p.radius);
      ringedMax = Math.max(ringedMax, p.radius);
    }
  }
  assert.ok(seen.size >= 28, `many different types spawn in 600 planets (${seen.size}/32)`);
  // genuine random variance across the full 30–60 cm diameter range
  assert.ok(minR < 0.17, `smallest radius ${minR.toFixed(3)} m (< 34 cm diameter)`);
  assert.ok(maxR > 0.28, `largest radius ${maxR.toFixed(3)} m (> 56 cm diameter)`);
  const meanR = sumR / 600;
  assert.ok(meanR > 0.21 && meanR < 0.24, `mean radius ${meanR.toFixed(3)} m (~45 cm diameter)`);
  // ringed planets get the same random size range (rings simply scale with the sphere)
  assert.ok(ringedSeen > 40, `ringed planets sampled (${ringedSeen})`);
  assert.ok(ringedMin < 0.18 && ringedMax > 0.27, `ringed radii spread ${ringedMin.toFixed(3)}..${ringedMax.toFixed(3)} m`);
  // optional forced radius (used by spawnPlanet so placement clearance matches the size)
  assert.equal(game.createPlanet([0, 0, 0], 0.25).radius, 0.25);
  assert.equal(game.createPlanet([0, 0, 0], 0.25).boundR, 0.25);
  assert.equal(game.createPlanet([0, 0, 0], 0.05).radius, PLANET_RADIUS_MIN, 'clamped to 30 cm minimum');
  assert.equal(game.createPlanet([0, 0, 0], 0.9).radius, PLANET_RADIUS_MAX, 'clamped to 60 cm maximum');
  console.log(`      6000 spawns cover all 32 types; 600 planets used ${seen.size} types; radii ${minR.toFixed(2)}–${maxR.toFixed(2)} m (mean ${meanR.toFixed(2)} m = ${(meanR * 200).toFixed(0)} cm diameter)`);
});

test('aim assist follows each planet\'s size (raycast uses the planet radius)', () => {
  const rng = createRng(99);
  const effects = { particles: [], beams: [], reset() {}, spawnExplosion() {}, spawnDust() {}, spawnColorBurst() {}, addBeam() {}, addParticle() {} };
  const audio = { shoot() {}, explode() {}, pickup() {}, missile() {}, hit() {} };
  const debris = { chunks: [], clear() {}, shatter() {}, shatterShip() {} };
  const explosions = { sprites: [], clear() {}, spawn() {} };
  const game = new Game({ rng, effects, audio, debris, explosions });
  const origin = [0, 1.6, 0.5];
  const dir = [0, 0, -1];
  // sphere centred 0.22 m to the side: a 30 cm planet is missed, a 60 cm planet is hit
  const small = game.createPlanet([0.22, 1.6, -2.0], 0.15);
  game.planets.push(small);
  assert.equal(game.raycast(origin, dir), null, '30 cm planet 0.22 m off-axis is missed');
  game.planets.length = 0;
  const big = game.createPlanet([0.22, 1.6, -2.0], 0.30);
  game.planets.push(big);
  const hit = game.raycast(origin, dir);
  assert.ok(hit && hit.planet === big, '60 cm planet 0.22 m off-axis is hit thanks to its larger radius');
  // and a ray aimed at the centre always hits either size
  game.planets.length = 0;
  game.planets.push(small);
  assert.ok(game.raycast([0.22, 1.6, 0.5], dir), 'centre ray hits the small planet');
});

test('planet debris chunks keep the palette, pattern family and glow of their planet', () => {
  const rng = createRng(77);
  const fractures = createFractureLibrary(rng, { patternCount: 2, pieces: 14, freq: 2 });
  const debris = new DebrisSystem({ fractures, rng });
  const type = 22; // Exegol storm world (pattern 13, glow 0.95)
  const def = PLANET_TYPES[type];
  const planet = {
    id: 1, type, x: 0, y: 1.5, z: -1.5, radius: 0.15, tiltX: 0.3, tiltZ: -0.2, spin: 1.1,
    seed: 42, pattern: def.pattern, glow: def.glow,
  };
  const added = debris.shatter(planet, [0, 0, -1], { palette: def.palette });
  assert.ok(added >= 14);
  for (const c of debris.chunks) {
    assert.equal(c.palette, def.palette, 'chunk keeps the planet palette');
    assert.equal(c.lookPattern, def.pattern, 'chunk keeps the shader pattern family');
    assert.equal(c.glow, def.glow, 'chunk keeps the glow strength');
    assert.equal(c.type, type);
    assert.ok(c.pattern >= 0 && c.pattern < 2, 'chunk.pattern stays the fracture pattern index');
  }
  // legacy planets without pattern/glow fields still default cleanly
  debris.clear();
  debris.shatter({ ...planet, type: 3, pattern: undefined, glow: undefined }, [0, 0, -1], { palette: PLANET_TYPES[3].palette });
  for (const c of debris.chunks) {
    assert.equal(c.lookPattern, 0);
    assert.equal(c.glow, 0.15);
  }
});

test('planet shaders implement the 13 pattern families, palette uniforms and a data-driven interior', () => {
  // The planet look is split into five small programs: legacy types 0..7 plus
  // four sci-fi pattern-family groups (one giant shader froze slow GPU drivers).
  assert.equal(PLANET_PROGRAMS.length, 5, '1 legacy program + 4 sci-fi pattern-group programs');
  assert.equal(PLANET_PROGRAMS[0].key, 'legacy');
  assert.equal(PLANET_SCI_GROUPS.length, 4);
  const all = PLANET_PROGRAMS.map((p) => p.source).join('\n');
  for (const p of PLANET_PROGRAMS) {
    assert.ok(p.source.startsWith('#version 300 es'), `${p.key} is GLSL ES 3.00`);
    assert.ok(p.source.includes('void main()'), `${p.key} has a main`);
    assert.ok(p.source.length < 12000, `${p.key} is a compact shader (${p.source.length} chars)`);
  }
  for (const u of ['uniform vec3 uCol0', 'uniform vec3 uCol1', 'uniform vec3 uCol2', 'uniform vec3 uCol3', 'uniform int uPattern', 'uniform float uGlow']) {
    assert.ok(all.includes(u), `planet shaders declare ${u}`);
  }
  for (const family of ['DUNES', 'ICE', 'MOLTEN', 'MEADOW', 'SAVANNAH', 'ALPINE', 'BIOLUMINESCENT', 'OCEAN', 'SWAMP', 'GAS BANDS', 'ROCKY', 'FOREST', 'STORM']) {
    assert.ok(all.includes(family), `planet shaders have the ${family} family`);
  }
  // the old grid-like geometric looks (crystal lattice, machine panels, city
  // light grid) were removed in favour of organic procedural biomes
  for (const gone of ['CRYSTAL', 'MACHINE', 'CITY']) {
    assert.ok(!all.includes(gone), `grid-like ${gone} shader family removed`);
  }
  assert.ok(!all.includes('float lineW') && !all.includes('float edge = min(min(abs(f.x)') && !all.includes('hash31(cid + 7.0)'), 'no panel-seam / cell-grid / city-light patterns remain in the planet shaders');
  assert.ok(all.includes('// --- MEADOW') && all.includes('// --- SAVANNAH') && all.includes('// --- ALPINE'), 'organic meadow/savannah/alpine families present');
  // each sci-fi program carries exactly its own pattern families
  for (let g = 0; g < PLANET_SCI_GROUPS.length; g++) {
    const group = PLANET_SCI_GROUPS[g];
    const src = PLANET_PROGRAMS[g + 1].source;
    for (let pat = 1; pat <= 13; pat++) {
      if (group.patterns.includes(pat)) assert.ok(src.includes(`if (pat == ${pat})`), `${group.key} has pattern branch ${pat}`);
      else assert.ok(!src.includes(`if (pat == ${pat})`), `${group.key} omits pattern branch ${pat}`);
    }
  }
  // the legacy program keeps the 8 original looks and no sci-fi branch
  const legacy = PLANET_PROGRAMS[0].source;
  for (let t = 0; t <= 7; t++) assert.ok(legacy.includes(`uType == ${t})`), `legacy program has type ${t}`);
  for (let p = 1; p <= 13; p++) assert.ok(!legacy.includes(`pat == ${p})`), `legacy program omits sci-fi pattern ${p}`);
  // data-driven interior lives in the sci-fi programs, legacy has its own
  assert.ok(legacy.includes('vec3 interiorColor(vec3 p, float sd, int type, out vec3 emit)'));
  assert.ok(!legacy.includes('uCol2 * 0.75'), 'legacy program does not carry the data-driven interior');
  for (let g = 1; g < PLANET_PROGRAMS.length; g++) {
    assert.ok(PLANET_PROGRAMS[g].source.includes('uCol2 * 0.75'), `${PLANET_PROGRAMS[g].key} has the data-driven interior`);
    assert.ok(PLANET_PROGRAMS[g].source.includes('uGlow * 0.8'), `${PLANET_PROGRAMS[g].key} interior veins glow with uGlow`);
  }
  assert.ok(all.includes('uType == 24') && all.includes('uType == 27') && all.includes('uType == 31'), 'type-specific sci-fi tweaks present');
  assert.ok(all.includes('uType == 12') && all.includes('uType == 13') && all.includes('uType == 14') && all.includes('uType == 25'), 'new organic worlds (Naboo, Dantooine, Alderaan, Yavin IV) have type-specific tweaks');
  assert.ok(!all.includes('uType == 13) {\n        // Cybertron') && !all.includes('Cybertron') && !all.includes('Krypton') && !all.includes('Coruscant') && !all.includes('Magrathea'), 'old grid-world references removed from the shaders');
  // every planet type maps to the program that implements its pattern family
  for (let t = 0; t < PLANET_TYPES.length; t++) {
    const def = PLANET_TYPES[t];
    const idx = planetProgramIndex(t, def.pattern);
    if (t < 8) assert.equal(idx, 0, `${def.name} uses the legacy program`);
    else {
      assert.ok(idx >= 1 && idx <= 4, `${def.name} maps to a sci-fi program`);
      assert.ok(PLANET_SCI_GROUPS[idx - 1].patterns.includes(def.pattern), `${def.name} (pattern ${def.pattern}) -> ${PLANET_SCI_GROUPS[idx - 1].key}`);
    }
  }
  assert.equal(planetProgramIndex(99, 0), 0, 'unknown pattern falls back to legacy');

  const scene = fs.readFileSync(path.join(root, 'src', 'scene.js'), 'utf8');
  assert.ok(scene.includes("p.u('uCol0')") && scene.includes("p.u('uPattern')") && scene.includes("p.u('uGlow')"), 'renderer sets the palette/pattern/glow uniforms');
  assert.ok(scene.includes('setPlanetLook(planet.colors, planet.pattern, planet.glow'), 'planets pass their look to the shader');
  assert.ok(scene.includes('setPlanetLook(c.palette, c.lookPattern, c.glow'), 'debris chunks pass their look to the shader');
  assert.ok(scene.includes('planetProgFor(planet.type, planet.pattern)') && scene.includes('planetProgFor(c.type, c.lookPattern)'), 'planets and chunks select their pattern-group program');
  assert.ok(scene.includes('createProgramAsync(gl, PLANET_VS'), 'planet programs compile asynchronously (parallel compile)');
  assert.ok(scene.includes('whenPlanetShadersReady'), 'renderer exposes a readiness promise');
  assert.ok(scene.includes('usePlanetProg(prog)'), 'renderer binds the selected planet program');
  const glSrc = fs.readFileSync(path.join(root, 'src', 'gl.js'), 'utf8');
  assert.ok(glSrc.includes('KHR_parallel_shader_compile') && glSrc.includes('COMPLETION_STATUS_KHR'), 'gl.js polls parallel shader completion without blocking');
  const mainSrc = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  assert.ok(mainSrc.includes("assets.add('shaders'") && mainSrc.includes('renderer.whenPlanetShadersReady'), 'loading gate waits for planet shaders');
  const check = fs.readFileSync(path.join(root, 'tests', 'shader-check.html'), 'utf8');
  assert.ok(check.includes("for (const prog of PLANET_PROGRAMS) check('planet-' + prog.key, PLANET_VS, prog.source)"), 'shader-check compiles every planet shader program');
});

console.log(`\n${passed} planet type tests passed.`);
