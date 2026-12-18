// Cube World weapon tests: `node tests/cubeworld.test.mjs`
// A harmless world makeover: firing Cube World morphs every planet (current
// and future) from a sphere into a flat-shaded cube using uCubeMorph in
// PLANET_VS, while each planet keeps its own surface shader/palette.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP } from '../src/game.js';
import { Effects } from '../src/effects.js';
import {
  CUBE_COLOR,
  CUBE_MORPH_TIME,
  CUBE_MORPH_STAGGER,
  CUBE_HALF_EXTENT,
  CUBE_WORLD_MAX_PLANETS,
  cubeMorphAt,
  createCubeState,
} from '../src/cubeworld.js';
import { PLANET_VS } from '../src/shaders.js';
import { VOICE_LINES, AudioFx } from '../src/audio.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEAD = [0, 1.6, 0.4];
const RAY = { origin: HEAD.slice(), dir: [0, 0, -1] };
const PLACEMENT = {
  floorY: 0,
  roomMap: null,
  hitCandidates: [],
  bounds: { minX: -1.5, maxX: 1.5, minY: 0.9, maxY: 2.1, minZ: -3.4, maxZ: -1.5 },
  samplePoint: (r) => [r.range(-1.5, 1.5), r.range(0.9, 2.1), r.range(-3.4, -1.5)],
};
const CTX = { headPos: HEAD, floorY: 0, aimRays: [RAY], placement: PLACEMENT, allowSpawn: false };
const DT = 1 / 120;
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

function makeGame(seed = 1) {
  const rng = createRng(seed);
  const effects = new Effects();
  const audio = {
    cubeWorldCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    cubeWorld() { this.cubeWorldCalls++; },
    hit() { this.hits++; },
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
  };
  const debris = { calls: [], shipCalls: [], clear() { this.calls.length = 0; this.shipCalls.length = 0; }, shatter(...a) { this.calls.push(a); }, shatterShip(...a) { this.shipCalls.push(a); } };
  const explosions = { calls: [], clear() { this.calls.length = 0; }, spawn(...a) { this.calls.push(a); } };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

function addPlanet(game, x, y, z, radius = 0.22) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  p.bobAmp = 0;
  game.planets.push(p);
  return p;
}

// ---------------------------------------------------------------- weapon ----
test('Cube World is a 1-ammo blocky-tangerine makeover weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.cubeworld;
  assert.ok(def, 'WEAPONS.cubeworld exists');
  assert.equal(def.name, 'Cube World');
  assert.equal(def.ammo, 1, 'one world makeover per crystal');
  assert.equal(def.cooldown, 2.0);
  assert.equal(def.morphTime, CUBE_MORPH_TIME);
  assert.equal(def.stagger, CUBE_MORPH_STAGGER);
  assert.equal(def.maxPlanets, CUBE_WORLD_MAX_PLANETS);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], CUBE_COLOR[i], `crystal colour component ${i}`);
  assert.equal(CUBE_MORPH_TIME, 0.45);
  assert.equal(CUBE_MORPH_STAGGER, 0.16);
  assert.equal(CUBE_HALF_EXTENT, 0.84);
  assert.equal(CUBE_WORLD_MAX_PLANETS, 4, 'Cube World cubes at most 4 planets, then regular spheres');
  assert.ok(CUBE_COLOR[0] > 0.9 && CUBE_COLOR[1] > 0.4 && CUBE_COLOR[1] < 0.6 && CUBE_COLOR[2] < 0.12, 'blocky tangerine crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'cubeworld') continue;
    const same = w.color.every((v, i) => Math.abs(v - CUBE_COLOR[i]) < 1e-9);
    assert.ok(!same, `Cube World colour differs from ${k}`);
  }

  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('cubeworld') > order.indexOf('roboto'), 'Cube World comes after Roboto');
  assert.ok(order.indexOf('cubeworld') < order.indexOf('abundance'), 'Cube World comes before Abundance');
  assert.ok(order.indexOf('cubeworld') < order.indexOf('annihilator'), 'Cube World comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('cubeworld'), 'Cube World crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  const N = 12000;
  for (let i = 0; i < N; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/${N})`);
  assert.ok(Math.abs(picks.cubeworld / N - 1 / 155) < 0.02, `Cube World pick rate ~1/155 (${picks.cubeworld}/${N})`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'cubeworld' && guard < 150);
  assert.equal(game.weapon.type, 'cubeworld', 'cycleWeapon reaches Cube World');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'abundance', 'next weapon after Cube World is Abundance');
  assert.equal(game.cycleWeapon(-1), 'cubeworld');

  assert.equal(VOICE_LINES.cubeworld, 'audio/voice/cubeworld.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.cubeworld)), 'cubeworld.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.cubeWorld, 'function', 'AudioFx.cubeWorld() exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"cubeworld"') && script.includes('Cube World!'), 'voice generation script includes Cube World');
});

// -------------------------------------------------------------- helpers -----
test('Cube World helpers + PLANET_VS cubify morph (uCubeMorph 0 = sphere, 1 = flat-shaded cube)', () => {
  assert.equal(cubeMorphAt(0), 0);
  assert.equal(cubeMorphAt(0, 0.2), 0, 'still a sphere during the stagger delay');
  assert.equal(cubeMorphAt(0.2, 0.2), 0);
  assert.ok(cubeMorphAt(0.2 + CUBE_MORPH_TIME * 0.5, 0.2) > 0.45 && cubeMorphAt(0.2 + CUBE_MORPH_TIME * 0.5, 0.2) < 0.55);
  assert.equal(cubeMorphAt(0.2 + CUBE_MORPH_TIME, 0.2), 1);
  assert.equal(cubeMorphAt(5, 0), 1);
  let prev = -1;
  for (let t = 0; t <= 1; t += 0.05) {
    const m = cubeMorphAt(t * CUBE_MORPH_TIME, 0);
    assert.ok(m >= prev - 1e-12 && m >= 0 && m <= 1, 'smoothstep morph is monotonic');
    prev = m;
  }
  const init = createCubeState(42, 0.05, false);
  assert.equal(init.seed, 42);
  assert.equal(init.delay, 0.05);
  assert.equal(init.age, 0);
  assert.equal(init.morph, 0);
  const inst = createCubeState(7, 0, true);
  assert.equal(inst.morph, 1, 'planets spawned after activation start as cubes');
  assert.ok(inst.age >= CUBE_MORPH_TIME);
  assert.equal(inst.seed, 7);

  assert.ok(PLANET_VS.includes('uniform float uCubeMorph;'), 'PLANET_VS has a cube-morph uniform');
  assert.ok(PLANET_VS.includes('float cm = max(max(abs(spherePos.x), abs(spherePos.y)), abs(spherePos.z));'), 'max-abs cube projection');
  assert.ok(PLANET_VS.includes('vec3 cubePos = spherePos / max(cm, 1e-5) * 0.84;'), 'cube half-extent 0.84');
  assert.ok(PLANET_VS.includes('vec3 cubeN = abs(spherePos.x) >= abs(spherePos.y) && abs(spherePos.x) >= abs(spherePos.z)'), 'flat cube face normals');
  assert.ok(PLANET_VS.includes('vec3 objPos = mix(spherePos, cubePos, morph);') && PLANET_VS.includes('vec3 objNormal = normalize(mix(aNormal, cubeN, morph));'), 'sphere → cube position + normal blend');
  assert.ok(PLANET_VS.includes('vObjPos = spherePos;') && PLANET_VS.includes('vec4 wp = uModel * vec4(objPos, 1.0);'), 'surface mapping kept, geometry cubified');
});

// ------------------------------------------------------------- audio --------
test('AudioFx.cubeWorld (rising morph whirr + two square cube-lock blips + whoosh) synthesizes safely', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.cubeWorld(), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const oscInfo = [];
    const filterInfo = [];
    const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
    const ctx = {
      currentTime: 4.0,
      createOscillator() {
        const info = { type: '' };
        oscInfo.push(info);
        return {
          get type() { return info.type; },
          set type(v) { info.type = v; },
          frequency: param(),
          connect() {},
          start() { started.push('osc'); },
          stop() {},
        };
      },
      createBufferSource() {
        return { buffer: null, connect() {}, start() { started.push('noise'); }, stop() {} };
      },
      createBiquadFilter() {
        const info = { type: '' };
        filterInfo.push(info);
        return {
          get type() { return info.type; },
          set type(v) { info.type = v; },
          Q: param(),
          frequency: param(),
          connect() {},
        };
      },
      createGain() { return { gain: param(), connect() {} }; },
    };
    const fx = new AudioFx();
    fx.ctx = ctx;
    fx.master = { connect() {} };
    fx.noiseBuffer = withNoise ? {} : null;
    fx.muted = false;
    return { fx, started, oscInfo, filterInfo };
  }

  const s = makeStub(true);
  s.fx.cubeWorld();
  assert.equal(s.started.filter((k) => k === 'osc').length, 3, 'one morph oscillator + two cube-lock blips');
  assert.equal(s.started.filter((k) => k === 'noise').length, 1, 'one geometric whoosh');
  assert.equal(s.oscInfo[0].type, 'triangle', 'morph whirr is triangle');
  assert.ok(s.oscInfo.slice(1).every((o) => o.type === 'square'), 'cube-lock blips are square');
  assert.ok(s.filterInfo.some((f) => f.type === 'bandpass'), 'band-passed whoosh');

  const s2 = makeStub(false);
  s2.fx.cubeWorld();
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no noise voices without a noise buffer');
  assert.equal(s2.started.filter((k) => k === 'osc').length, 3);

  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.cubeWorld();
  assert.equal(s3.started.length, 0, 'muted = silent');

  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.cubeWorld(), undefined);
});

// --------------------------------------------------------- full game --------
test('firing Cube World morphs every planet into a cube (staggered sphere → cube animation), future planets spawn as cubes, harmless and persistent until reset', () => {
  const { game, effects, audio, debris, explosions } = makeGame(911);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.9, 0.24);
  const B = addPlanet(game, 1.5, 1.7, -2.5, 0.2);
  B.ringed = true;
  const particlesBefore = effects.particles.length;
  game.update(DT, CTX);
  game.setWeapon('cubeworld');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'cubeworld');
  assert.equal(info.name, 'Cube World');
  assert.equal(info.ammo, 1);

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'cubeworld');
  assert.equal(res.planets, 2);
  assert.equal(res.changed, 2);
  assert.equal(audio.cubeWorldCalls, 1, 'Cube World morph sound');
  assert.equal(audio.shoots, 0);
  assert.equal(game.weapon.type, 'blaster', 'one-shot weapon reverts to the blaster');
  assert.equal(game.cubeWorldActive, true);
  for (const p of [A, B]) {
    assert.ok(p.cubeWorld, 'planet got a cube-world morph state');
    assert.equal(p.cubeWorld.age, 0);
    assert.equal(p.cubeWorld.morph, 0);
    assert.ok(p.cubeWorld.delay >= 0 && p.cubeWorld.delay <= CUBE_MORPH_STAGGER);
    assert.equal(p.cubeWorld.seed, p.seed);
    assert.equal(p.hp, PLANET_HP, 'harmless: full HP kept');
  }
  assert.ok(effects.particles.length > particlesBefore, 'cube-colour bursts on morph start');
  assert.equal(game.score, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);

  // morphing is animated over ~0.45 s (+ stagger), not instant
  for (let i = 0; i < 30; i++) game.update(DT, CTX); // 0.25 s
  for (const p of [A, B]) {
    assert.ok(p.cubeWorld.morph > 0 && p.cubeWorld.morph < 1, `planet ${p.id} is mid-morph (${p.cubeWorld.morph.toFixed(2)})`);
    assert.equal(p.hp, PLANET_HP);
  }
  const midA = A.cubeWorld.morph;
  for (let i = 0; i < 50; i++) game.update(DT, CTX); // total ~0.667 s > stagger + morph time
  for (const p of [A, B]) {
    assert.equal(p.cubeWorld.morph, 1, 'planet finished morphing into a cube');
    assert.ok(p.cubeWorld.age >= p.cubeWorld.delay + CUBE_MORPH_TIME - 1e-9);
    assert.equal(p.hp, PLANET_HP);
  }
  assert.ok(A.cubeWorld.morph > midA, 'morph advances monotonically to 1');
  assert.equal(game.score, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);

  // firing again does not restart existing cube morphs; future planets spawn as cubes
  game.setWeapon('cubeworld');
  const again = game.fire(RAY, 'test');
  assert.equal(again.weapon, 'cubeworld');
  assert.equal(again.changed, 0, 'already cubed planets are left untouched');
  assert.equal(again.planets, 2);
  assert.equal(A.cubeWorld.morph, 1);
  game.pendingSpawns = 1;
  assert.equal(game.spawnPlanet(CTX), true, 'new planet spawned after Cube World');
  const C = game.planets[game.planets.length - 1];
  assert.ok(C.cubeWorld, 'future planets get cube-world state automatically');
  assert.equal(C.cubeWorld.morph, 1, 'future planets spawn already cubed');
  assert.equal(C.hp, PLANET_HP);
  game.update(DT, CTX);
  assert.equal(C.cubeWorld.morph, 1);

  // cubed planets can still be shot and damaged normally (visual makeover only)
  game.damagePlanet(A, 1, [A.x, A.y, A.z], [0, 0, -1]);
  assert.equal(A.hp, PLANET_HP - 1);
  assert.ok(A.cubeWorld, 'cube state stays after taking damage');
  assert.equal(game.cubeWorldActive, true);

  // empty-room firing activates the world makeover for future planets
  game.reset();
  game.setStars([]);
  game.setWeapon('cubeworld');
  const empty = game.fire(RAY, 'test');
  assert.equal(empty.weapon, 'cubeworld');
  assert.equal(empty.planets, 0);
  assert.equal(empty.changed, 0);
  assert.equal(game.cubeWorldActive, true);
  game.pendingSpawns = 1;
  assert.equal(game.spawnPlanet(CTX), true);
  const D = game.planets[0];
  assert.equal(D.cubeWorld.morph, 1, 'first planet after empty-room Cube World is already a cube');

  // reset turns Cube World off and fresh planets are normal spheres
  game.reset();
  game.setStars([]);
  assert.equal(game.cubeWorldActive, false, 'reset switches Cube World off');
  game.pendingSpawns = 1;
  assert.equal(game.spawnPlanet(CTX), true);
  assert.equal(game.planets[0].cubeWorld, null, 'planets spawn as spheres again after reset');
});

// --------------------------------------------------------- 4-planet cap -----
test('Cube World caps at four cubed planets: after 4 cube planets, new planets spawn as regular spheres again', () => {
  const { game } = makeGame(919);
  // (a) five planets already in play: only the first four become cubes; 5th stays a sphere
  game.reset();
  game.setStars([]);
  const many = [
    addPlanet(game, -1.2, 1.25, -1.8, 0.2),
    addPlanet(game, -0.5, 1.9, -2.4, 0.2),
    addPlanet(game, 0.2, 1.3, -1.7, 0.2),
    addPlanet(game, 0.9, 1.85, -2.5, 0.2),
    addPlanet(game, 1.5, 1.2, -1.9, 0.2),
  ];
  game.setWeapon('cubeworld');
  const res = game.fire(RAY, 'test');
  assert.equal(res.changed, 4, 'at most 4 planets cubed from those in play');
  assert.equal(res.cubed, 4);
  assert.equal(res.planets, 5);
  for (let i = 0; i < 4; i++) {
    assert.ok(many[i].cubeWorld, `planet ${i + 1} cubed`);
    assert.equal(many[i].cubeWorld.morph, 0);
  }
  assert.equal(many[4].cubeWorld, null, '5th planet in play stays a regular sphere');
  assert.equal(game.cubeWorldCubed, 4);
  assert.equal(game.cubeWorldActive, false, 'Cube World stops spawning cubes after 4 cubed planets');

  // (b) empty-room fire: the next 4 spawned planets are cubes, the 5th is a regular sphere
  game.reset();
  game.setStars([]);
  game.setWeapon('cubeworld');
  const empty = game.fire(RAY, 'test');
  assert.equal(empty.cubed, 0);
  assert.equal(game.cubeWorldActive, true, 'active while fewer than 4 planets cubed');
  assert.equal(game.cubeWorldCubed, 0);
  const bigCtx = {
    ...CTX,
    placement: {
      ...PLACEMENT,
      bounds: { minX: -4, maxX: 4, minY: 0.4, maxY: 2.6, minZ: -5, maxZ: 3 },
      samplePoint: (r) => [r.range(-4, 4), r.range(0.5, 2.5), r.range(-5, 3)],
    },
  };
  const spawned = [];
  for (let k = 0; k < 5; k++) {
    game.pendingSpawns = 1;
    let p = null;
    for (let tries = 0; tries < 120 && !p; tries++) {
      if (game.spawnPlanet(bigCtx)) p = game.planets[game.planets.length - 1];
    }
    assert.ok(p, `spawned planet ${k + 1}`);
    spawned.push(p);
    if (k < 4) {
      assert.ok(p.cubeWorld, `spawned planet ${k + 1} is cubed`);
      assert.equal(p.cubeWorld.morph, 1, 'spawned cube starts fully morphed');
      assert.equal(game.cubeWorldCubed, k + 1);
      assert.equal(game.cubeWorldActive, k + 1 < 4, k + 1 < 4 ? 'still active before the cap' : 'cap reached on the 4th cube');
    } else {
      assert.equal(p.cubeWorld, null, '5th spawned planet is a regular sphere');
      assert.equal(game.cubeWorldCubed, 4);
      assert.equal(game.cubeWorldActive, false);
    }
  }
  // firing Cube World again when 4 cubed planets already exist does not add a 5th cube
  game.setWeapon('cubeworld');
  const again = game.fire(RAY, 'test');
  assert.equal(again.changed, 0, 'no new planet is cubed once 4 are already cubes');
  assert.equal(again.cubed, 4);
  assert.equal(again.planets, 5);
  assert.equal(spawned[4].cubeWorld, null, 'the 5th planet remains a sphere');
  assert.equal(game.cubeWorldActive, false);
  // reset clears the cubed counter
  game.reset();
  assert.equal(game.cubeWorldCubed, 0);
  assert.equal(game.cubeWorldActive, false);
});

// -------------------------------------------------------------- wiring ------
test('wiring: scene renders cubed planets with uCubeMorph (Cube World beats other makeovers, rings hidden), main/audio/landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('const asCube = !!planet.cubeWorld;'), 'Cube World precedence flag');
  assert.ok(scene.includes('const asDisco = !asCube && !!(planet.disco && this.discoProg && this.envTex);') && scene.includes('const asGlitch = !asCube && !asDisco && !!(planet.glitch && this.glitchProg);') && scene.includes('const asKitty = !asCube && !asDisco && !asGlitch && !!(planet.kitty && this.kittyProg && this.envTex);'), 'Cube World beats Disco / Glitch / Kitty in the normal pass');
  assert.ok(scene.includes("gl.uniform1f(p.u('uCubeMorph'), planet.cubeWorld ? planet.cubeWorld.morph || 0 : 0);"), 'per-planet uCubeMorph uploaded');
  assert.ok(scene.includes('if (planet.cubeWorld) continue; // Cube World beats Kitty') && scene.includes('if (planet.cubeWorld) continue; // Cube World beats Disco') && scene.includes('if (planet.cubeWorld) continue; // Cube World beats Glitch'), 'Kitty/Disco/Glitch passes skip cubed planets');
  assert.ok(scene.includes("gl.uniform1f(p.u('uCubeMorph'), 0);"), 'debris chunks stay uncubified');
  assert.ok(scene.includes('if (planet.ringed && !planet.cubeWorld)') && scene.includes('if (!planet.ringed || planet.cubeWorld) continue;'), 'rings hidden on cubed planets');

  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'cubeworld') return this.fireCubeWorld(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('fireCubeWorld(o, d, p0, def, sourceId) {') && game.includes('updateCubeWorld(dt) {'), 'Cube World methods');
  assert.ok(game.includes('this.updateCubeWorld(dt);') && game.includes('this.cubeWorldActive = false;') && game.includes('this.cubeWorldCubed = 0;'), 'update + reset + activation');
  assert.ok(game.includes('planet.cubeWorld = createCubeState(planet.seed, 0, true);') && game.includes('planet.cubeWorld = createCubeState('), 'spawn + existing planets cubed');
  assert.ok(game.includes('CUBE_WORLD_MAX_PLANETS') && game.includes('this.cubeWorldActive = cubed < CUBE_WORLD_MAX_PLANETS;') && game.includes('if (this.cubeWorldCubed >= CUBE_WORLD_MAX_PLANETS) this.cubeWorldActive = false;'), '4-planet cube cap wired into firing + spawning');
  assert.ok(game.includes('maxPlanets: CUBE_WORLD_MAX_PLANETS'), 'weapon definition carries the 4-planet cap');
  assert.ok(game.includes("cubeworld: {\n    name: 'Cube World',") || /cubeworld:\s*\{\s*name: 'Cube World'/.test(game), 'weapon definition');
  assert.ok(game.includes("{ type: 'cubeworld', weight: 1 }"), 'powerup entry');
  assert.ok(game.includes('cubeWorld: null,'), 'planet carries a cubeWorld field');

  const audio = read('src/audio.js');
  assert.ok(audio.includes("cubeworld: 'audio/voice/cubeworld.wav'"), 'voice line mapping');
  assert.ok(audio.includes('cubeWorld() {'), 'synth method');
  const shaders = read('src/shaders.js');
  assert.ok(shaders.includes('uniform float uCubeMorph;') && shaders.includes('vec3 cubePos = spherePos / max(cm, 1e-5) * 0.84;'), 'PLANET_VS cube morph');

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 41 powerups');
  assert.ok(html.includes('a Cube World makeover that morphs planets into cubes'), 'landing copy describes Cube World');
  assert.ok(html.includes('a Cube World makeover where planets morph into cubes'), 'feature card mentions Cube World');

  const readme = read('README.md');
  assert.ok(readme.includes('**Cube World**') && readme.includes('CUBE_COLOR') && readme.includes('CUBE_MORPH_TIME') && readme.includes('CUBE_MORPH_STAGGER') && readme.includes('CUBE_WORLD_MAX_PLANETS = 4') && readme.includes('uCubeMorph') && readme.includes('cubeMorphAt'), 'README documents Cube World (incl. 4-planet cap)');
  assert.ok(read('package.json').includes('node tests/cubeworld.test.mjs'), 'test script runs the Cube World tests');
});

console.log(`\n${passed} Cube World tests passed.`);
