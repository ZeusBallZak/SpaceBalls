// Buzz Swarm weapon + planet spawn spacing + powerup cadence tests:
// `node tests/buzzswarm.test.mjs`
// Buzz Swarm fires a flock of bees that fly to the aimed planet/spaceship,
// sting it until it turns lime green, then explode it. Also verifies the new
// planet-spawn history spacing (1 m from the last 4 spawns) and the powerup
// cadence (every 5 s, max 3 on the field).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import {
  Game,
  WEAPONS,
  POWERUP_TYPES,
  PLANET_HP,
  PLANET_SCORE,
  PLANET_SEPARATION,
  PLANET_SPAWN_HISTORY,
  PLANET_HISTORY_CLEARANCE,
  POWERUP_INTERVAL,
  POWERUP_LIFETIME,
  MAX_POWERUPS_ON_FIELD,
} from '../src/game.js';
import { SHIP_SCORE } from '../src/ships.js';
import { Effects } from '../src/effects.js';
import {
  BUZZ_COLOR,
  BUZZ_LIME_COLOR,
  BUZZ_LIME_CORE,
  BUZZ_LIME_PALETTE,
  BUZZ_BEE_COUNT,
  BUZZ_FLY_TIME,
  BUZZ_STING_TIME,
  BUZZ_STING_TOTAL,
  BUZZ_STING_INTERVAL,
  BUZZ_LIME_RAMP,
  BUZZ_BEE_SIZE,
  BUZZ_BEE_MIN_SIZE,
  BUZZ_BEE_MAX_SIZE,
  BUZZ_SPAWN_SPREAD,
  BUZZ_ORBIT_CLEARANCE,
  buzzFlyProgress,
  buzzFlyEase,
  buzzSwarmPhaseAt,
  buzzLimeIntensityAt,
  createBuzzBees,
  buzzOrbitOffset,
  beeModelMatrix,
} from '../src/buzzswarm.js';
import { buildBee } from '../src/geometry.js';
import { BEE_VS, BEE_FS, BUZZ_LIME_VS, BUZZ_LIME_FS } from '../src/shaders.js';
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
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const applyM4 = (m, v) => [
  m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12],
  m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13],
  m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14],
];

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
    buzzCalls: 0, buzzStingCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    buzz() { this.buzzCalls++; },
    buzzSting() { this.buzzStingCalls++; },
    hit() { this.hits++; },
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
  };
  const debris = {
    calls: [], shipCalls: [],
    clear() { this.calls.length = 0; this.shipCalls.length = 0; },
    shatter(...a) { this.calls.push(a); },
    shatterShip(...a) { this.shipCalls.push(a); },
  };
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

function addShip(game, x = 0, y = 1.6, z = -0.8) {
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true);
  const ship = game.ships[game.ships.length - 1];
  ship.startX = x; ship.startY = y; ship.startZ = z;
  ship.x = x; ship.y = y; ship.z = z;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  ship.boundR = 0.3;
  return ship;
}

// ---------------------------------------------------------------- weapon ----
test('Buzz Swarm is a 1-ammo lime-green bee-swarm weapon with equal spawn weight, cycle slot and its own voice line; powerup + planet spacing constants updated', () => {
  const def = WEAPONS.buzzswarm;
  assert.ok(def, 'WEAPONS.buzzswarm exists');
  assert.equal(def.name, 'Buzz Swarm');
  assert.equal(def.ammo, 1, 'one swarm per crystal');
  assert.equal(def.cooldown, 1.8);
  assert.equal(def.bees, BUZZ_BEE_COUNT);
  assert.equal(def.flyTime, BUZZ_FLY_TIME);
  assert.equal(def.stingTime, BUZZ_STING_TIME);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], BUZZ_COLOR[i], `crystal colour component ${i}`);
  assert.equal(BUZZ_BEE_COUNT, 24);
  assert.equal(BUZZ_FLY_TIME, 0.85);
  assert.equal(BUZZ_STING_TIME, 1.7);
  assert.ok(near(BUZZ_STING_TOTAL, 2.55, 1e-12));
  assert.equal(BUZZ_STING_INTERVAL, 0.14);
  assert.equal(BUZZ_LIME_RAMP, 0.45);
  assert.ok(BUZZ_COLOR[1] > 0.95 && BUZZ_COLOR[0] > 0.6 && BUZZ_COLOR[0] < 0.8 && BUZZ_COLOR[2] < 0.15, 'lime-green crystal');
  assert.ok(BUZZ_LIME_COLOR[1] > 0.95 && BUZZ_LIME_COLOR[0] > 0.45 && BUZZ_LIME_COLOR[2] < 0.2, 'lime-green target tint');
  assert.equal(BUZZ_LIME_PALETTE.length, 4);
  assert.ok(BUZZ_LIME_PALETTE.every((c) => c.length === 3 && c[1] >= c[0] && c[1] >= c[2]));
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'buzzswarm') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Buzz Swarm colour differs from ${k}`);
  }

  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('buzzswarm') > order.indexOf('misterfreeze'), 'Buzz Swarm comes after Mister Freeze');
  assert.ok(order.indexOf('buzzswarm') < order.indexOf('annihilator'), 'Buzz Swarm comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('buzzswarm'), 'Buzz Swarm crystal can spawn');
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
  assert.ok(Math.abs(picks.buzzswarm / N - 1 / 155) < 0.02, `Buzz Swarm pick rate ~1/155 (${picks.buzzswarm}/${N})`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'buzzswarm' && guard < 150);
  assert.equal(game.weapon.type, 'buzzswarm', 'cycleWeapon reaches Buzz Swarm');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'roboto', 'next weapon after Buzz Swarm is Roboto');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'cubeworld', 'next weapon after Roboto is Cube World');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'abundance', 'next weapon after Cube World is Abundance');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'ooocolors', 'next weapon after Abundance is Ooo the colors');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'slowmotion', 'next weapon after Ooo the colors is Slow Motion');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'annihilator', 'next weapon after Slow Motion is the annihilator');
  assert.equal(game.cycleWeapon(-1), 'slowmotion');
  assert.equal(game.cycleWeapon(-1), 'ooocolors');
  assert.equal(game.cycleWeapon(-1), 'abundance');
  assert.equal(game.cycleWeapon(-1), 'cubeworld');
  assert.equal(game.cycleWeapon(-1), 'roboto');
  assert.equal(game.cycleWeapon(-1), 'buzzswarm');

  assert.equal(VOICE_LINES.buzzswarm, 'audio/voice/buzzswarm.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.buzzswarm)), 'buzzswarm.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.buzz, 'function', 'AudioFx.buzz() exists');
  assert.equal(typeof AudioFx.prototype.buzzSting, 'function', 'AudioFx.buzzSting() exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"buzzswarm"') && script.includes('Buzz Swarm!'), 'voice generation script includes Buzz Swarm');

  // powerup cadence + cap and planet spawn history rules
  assert.equal(POWERUP_INTERVAL, 5, 'powerups spawn every 5 seconds');
  assert.equal(MAX_POWERUPS_ON_FIELD, 3, 'at most 3 powerups on the field at once');
  assert.equal(POWERUP_LIFETIME, 22);
  assert.equal(PLANET_SPAWN_HISTORY, 4, 'remember the last 4 planet spawn positions');
  assert.equal(PLANET_HISTORY_CLEARANCE, 1.0, 'next planet at least 1 m from those spawns');
  assert.equal(PLANET_SEPARATION, 1.0, 'planets in play are at least 1 m apart');
});

// -------------------------------------------------------------- helpers -----
test('Buzz Swarm helpers: flight ease/phase, lime ramp, deterministic flock, orbit shell offset and bee orientation matrix', () => {
  assert.equal(buzzFlyProgress(-1), 0);
  assert.equal(buzzFlyProgress(0), 0);
  assert.equal(buzzFlyProgress(BUZZ_FLY_TIME), 1);
  assert.equal(buzzFlyProgress(9), 1);
  assert.ok(buzzFlyProgress(BUZZ_FLY_TIME / 2) > 0.49 && buzzFlyProgress(BUZZ_FLY_TIME / 2) < 0.51);
  assert.equal(buzzFlyEase(0), 0);
  assert.equal(buzzFlyEase(0.5), 0.5);
  assert.equal(buzzFlyEase(1), 1);
  assert.equal(buzzFlyEase(-4), 0);
  assert.equal(buzzFlyEase(8), 1);
  let prev = -1;
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const e = buzzFlyEase(t);
    assert.ok(e >= prev - 1e-12 && e >= 0 && e <= 1, 'smoothstep flight easing is monotonic 0..1');
    prev = e;
  }

  assert.equal(buzzSwarmPhaseAt(0), 'flying');
  assert.equal(buzzSwarmPhaseAt(BUZZ_FLY_TIME - 0.001), 'flying');
  assert.equal(buzzSwarmPhaseAt(BUZZ_FLY_TIME), 'stinging');
  assert.equal(buzzSwarmPhaseAt(BUZZ_STING_TOTAL - 0.001), 'stinging');
  assert.equal(buzzSwarmPhaseAt(BUZZ_STING_TOTAL), 'done');
  assert.equal(buzzSwarmPhaseAt(99), 'done');

  assert.equal(buzzLimeIntensityAt(0), 0);
  assert.equal(buzzLimeIntensityAt(-3), 0);
  assert.equal(buzzLimeIntensityAt(BUZZ_LIME_RAMP), 1);
  assert.equal(buzzLimeIntensityAt(5), 1);
  assert.ok(buzzLimeIntensityAt(BUZZ_LIME_RAMP * 0.5) > 0.45 && buzzLimeIntensityAt(BUZZ_LIME_RAMP * 0.5) < 0.55);
  let prevLime = -1;
  for (let t = 0; t <= BUZZ_STING_TIME + 0.1; t += 0.05) {
    const v = buzzLimeIntensityAt(t);
    assert.ok(v >= prevLime - 1e-12 && v >= 0 && v <= 1, 'lime tint ramps monotonically to 1');
    prevLime = v;
  }

  const rng = createRng(321);
  const bees = createBuzzBees(rng);
  assert.equal(bees.length, BUZZ_BEE_COUNT);
  assert.ok(BUZZ_SPAWN_SPREAD > 0.15 && BUZZ_ORBIT_CLEARANCE > 0);
  for (const b of bees) {
    assert.ok(Math.hypot(b.sx, b.sy) <= BUZZ_SPAWN_SPREAD + 1e-9, 'spawn offset inside the muzzle spread');
    assert.ok(Math.abs(b.sz) <= 0.12 + 1e-9);
    assert.ok(b.size >= BUZZ_BEE_MIN_SIZE - 1e-9 && b.size <= BUZZ_BEE_MAX_SIZE + 1e-9);
    assert.ok(b.lat >= -0.95 && b.lat <= 0.95);
    assert.ok(b.orbitDir === 1 || b.orbitDir === -1);
    assert.ok(b.orbitSpeed >= 4.2 && b.orbitSpeed <= 8.6);
    assert.ok(b.orbitScale >= 1.03 && b.orbitScale <= 1.24);
    assert.ok(b.seed >= 0 && b.seed < 10);
    // orbit shell stays outside the target surface and within the shell bounds
    let moved = 0;
    const off0 = buzzOrbitOffset(b, 0, 0.3);
    for (let t = 0; t <= BUZZ_STING_TIME; t += 0.1) {
      const o = buzzOrbitOffset(b, t, 0.3);
      const r = Math.hypot(o[0], o[1], o[2]);
      assert.ok(r > 0.3, 'bee stays outside the target surface while orbiting/stinging');
      assert.ok(r <= 0.3 * 1.24 + BUZZ_ORBIT_CLEARANCE + 1e-9, 'bee stays near the orbit shell');
      if (t > 0.2) moved = Math.max(moved, dist(o, off0));
    }
    assert.ok(moved > 0.01, 'bee orbits around the target');
  }
  // random variety and determinism
  assert.ok(bees.some((b) => b.orbitDir > 0) && bees.some((b) => b.orbitDir < 0), 'bees circle in both directions');
  assert.ok(bees.some((b) => b.lat > 0.3) && bees.some((b) => b.lat < -0.3), 'bees spread over the shell');
  assert.ok(Math.abs(bees[0].orbitSpeed - bees[1].orbitSpeed) > 1e-6 || Math.abs(bees[0].lon0 - bees[1].lon0) > 1e-6);
  const bees2 = createBuzzBees(createRng(321));
  assert.deepEqual(bees2.map((b) => [b.sx, b.sy, b.sz, b.lat, b.lon0, b.orbitSpeed, b.size]), bees.map((b) => [b.sx, b.sy, b.sz, b.lat, b.lon0, b.orbitSpeed, b.size]));

  // beeModelMatrix: origin at bee position, local +Z (head) points along heading
  const bee = { x: 1, y: 2, z: 3, yaw: Math.PI / 2, pitch: 0, roll: 0, size: 0.05 };
  const m = beeModelMatrix(bee);
  const origin = applyM4(m, [0, 0, 0]);
  assert.ok(near(origin[0], 1, 1e-6) && near(origin[1], 2, 1e-6) && near(origin[2], 3, 1e-6), 'bee origin maps to its position');
  const head = applyM4(m, [0, 0, 1]);
  const hd = dist(head, origin);
  assert.ok(near(hd, 0.05, 1e-6), 'unit bee length scales by its size');
  assert.ok(near(head[0] - origin[0], 0.05, 1e-6) && near(head[2] - origin[2], 0, 1e-6), 'yaw +π/2 points local +Z along +X');
  const down = beeModelMatrix({ x: 0, y: 0, z: 0, yaw: 0, pitch: Math.PI / 2, roll: 0, size: 0.05 });
  const dh = applyM4(down, [0, 0, 1]);
  assert.ok(near(dh[1], -0.05, 1e-6), 'pitch +π/2 points local +Z downward (diving toward the target)');
});

// ------------------------------------------------------ meshes + shaders ----
test('buildBee mesh (striped body, wings, eyes) and BEE_VS/FS + BUZZ_LIME_VS/FS shaders', () => {
  const bee = buildBee();
  assert.ok(bee.count > 300, 'bee has enough vertices');
  assert.equal(bee.positions.length, bee.count * 3);
  assert.equal(bee.normals.length, bee.count * 3);
  assert.equal(bee.pattern.length, bee.count);
  const pats = new Set();
  let minZ = Infinity, maxZ = -Infinity, maxX = 0, wingMaxX = 0, wingCount = 0, eyeCount = 0;
  for (let i = 0; i < bee.count; i++) {
    const x = bee.positions[i * 3], y = bee.positions[i * 3 + 1], z = bee.positions[i * 3 + 2];
    const nx = bee.normals[i * 3], ny = bee.normals[i * 3 + 1], nz = bee.normals[i * 3 + 2];
    const pat = bee.pattern[i];
    pats.add(pat);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); maxX = Math.max(maxX, Math.abs(x));
    assert.ok(near(Math.hypot(nx, ny, nz), 1, 1e-5), 'unit normal');
    assert.ok(Number.isFinite(x + y + z));
    if (pat === 1) { wingCount++; wingMaxX = Math.max(wingMaxX, Math.abs(x)); }
    if (pat === 2) eyeCount++;
  }
  assert.deepEqual([...pats].sort(), [0, 1, 2], 'body (0), wing (1) and eye (2) vertex patterns');
  assert.ok(near(maxZ, 0.57, 1e-6) && near(minZ, -0.66, 1e-6), 'stinger tail at -Z, head cap at +Z');
  assert.ok(wingMaxX > 0.5 && maxX > 0.5, 'wings spread out to the sides');
  assert.ok(wingCount > 20 && eyeCount > 20, 'four wings and two eyes present');
  assert.deepEqual(buildBee(), bee, 'deterministic bee mesh');

  assert.ok(BEE_VS.includes('layout(location = 0) in vec3 aPosition;') && BEE_VS.includes('layout(location = 1) in vec3 aNormal;') && BEE_VS.includes('layout(location = 2) in float aPattern;'));
  assert.ok(BEE_VS.includes('uniform mat4 uModel;') && BEE_VS.includes('uniform mat4 uViewProj;') && BEE_VS.includes('uniform float uTime;') && BEE_VS.includes('uniform float uSeed;'));
  assert.ok(BEE_VS.includes('if (aPattern > 0.5 && aPattern < 1.5)') && BEE_VS.includes('sin(uTime * 58.0 + uSeed * 6.3 + sign(p.x) * 1.5)'), 'wings flutter in the vertex shader');
  assert.ok(BEE_FS.includes('uniform vec3 uCamPos;') && BEE_FS.includes('uniform float uTime;') && BEE_FS.includes('uniform float uSeed;') && BEE_FS.includes('uniform float uAlpha;'));
  assert.ok(BEE_FS.includes('float band = fract(vObjPos.z * 5.5 + 0.42);') && BEE_FS.includes('vec3 yellow = vec3(0.98, 0.78, 0.06);') && BEE_FS.includes('vec3 black = vec3(0.06, 0.055, 0.045);'), 'yellow/black striped body');
  assert.ok(BEE_FS.includes('alpha *= 0.55;') && BEE_FS.includes('col = vec3(0.025, 0.025, 0.035);'), 'translucent wings + dark eyes');
  assert.ok(BEE_FS.includes('outColor = vec4(col, alpha);'));

  assert.ok(BUZZ_LIME_VS.includes('layout(location = 0) in vec3 aPosition;') && BUZZ_LIME_VS.includes('layout(location = 1) in vec3 aNormal;') && BUZZ_LIME_VS.includes('uniform mat4 uModel;') && BUZZ_LIME_VS.includes('uniform mat4 uViewProj;'));
  assert.ok(BUZZ_LIME_FS.includes('uniform vec3 uCamPos;') && BUZZ_LIME_FS.includes('uniform vec3 uColor;') && BUZZ_LIME_FS.includes('uniform float uTime;') && BUZZ_LIME_FS.includes('uniform float uAlpha;') && BUZZ_LIME_FS.includes('uniform float uSeed;'));
  assert.ok(BUZZ_LIME_FS.includes('float fres = pow(1.0 - max(dot(N, V), 0.0), 1.8);') && BUZZ_LIME_FS.includes('float bubbles =') && BUZZ_LIME_FS.includes('float alpha = clamp(uAlpha * (0.62 + 0.30 * fres + 0.05 * bubbles), 0.0, 0.93);'), 'lime bubbling fresnel shell');
  assert.ok(BUZZ_LIME_FS.includes('outColor = vec4(col, alpha);'));

  const shaderCheck = fs.readFileSync(path.join(root, 'tests/shader-check.html'), 'utf8');
  assert.ok(shaderCheck.includes('BEE_VS') && shaderCheck.includes('BEE_FS') && shaderCheck.includes("check('buzz-bee'"), 'shader-check compiles buzz-bee');
  assert.ok(shaderCheck.includes('BUZZ_LIME_VS') && shaderCheck.includes('BUZZ_LIME_FS') && shaderCheck.includes("check('buzz-lime'"), 'shader-check compiles buzz-lime');
});

// -------------------------------------------------------- planet swarm ------
test('firing at a planet: bees fly to the target, sting it until it turns lime green, then it explodes (+100, normal debris/fireball)', () => {
  const { game, effects, audio, debris, explosions } = makeGame(911);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.9, 0.24);
  const B = addPlanet(game, 1.5, 1.7, -2.5, 0.2);
  game.update(DT, CTX);
  const particlesBefore = effects.particles.length;
  game.setWeapon('buzzswarm');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'buzzswarm');
  assert.equal(info.name, 'Buzz Swarm');
  assert.equal(info.ammo, 1);

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'buzzswarm');
  assert.equal(res.hit, true);
  assert.equal(res.target, A);
  assert.equal(res.targetKind, 'planet');
  assert.equal(audio.buzzCalls, 1, 'buzzing swarm launch sound');
  assert.equal(audio.shoots, 0);
  assert.equal(game.weapon.type, 'blaster', 'one-shot weapon reverts to the blaster');
  assert.equal(game.buzzSwarms.length, 1);
  const swarm = res.swarm;
  assert.equal(swarm.target, A);
  assert.equal(swarm.targetKind, 'planet');
  assert.equal(swarm.phase, 'flying');
  assert.equal(swarm.age, 0);
  assert.equal(swarm.flyTime, BUZZ_FLY_TIME);
  assert.equal(swarm.stingTime, BUZZ_STING_TIME);
  assert.equal(swarm.bees.length, BUZZ_BEE_COUNT, 'a flock of 24 bees');
  assert.equal(swarm.radius, 0.24);
  assert.equal(A.lime, null, 'not lime green during the flight');
  assert.equal(A.hp, PLANET_HP);

  const startAvg = swarm.bees.reduce((s, b) => s + dist([b.x, b.y, b.z], [A.x, A.y, A.z]), 0) / swarm.bees.length;
  assert.ok(startAvg > 1.5, 'bees start back near the player, away from the target');

  // already swarmed: firing again does not stack a duplicate swarm
  game.setWeapon('buzzswarm');
  const again = game.fire(RAY, 'test');
  assert.equal(again.hit, true);
  assert.equal(again.alreadySwarmed, true);
  assert.equal(game.buzzSwarms.length, 1);
  assert.equal(game.weapon.type, 'blaster');
  assert.equal(audio.buzzCalls, 2);

  // flight: after 0.4 s the flock has moved most of the way to the planet
  for (let i = 0; i < 48; i++) game.update(DT, CTX);
  assert.ok(swarm.age > 0.39 && swarm.age < 0.41);
  assert.equal(swarm.phase, 'flying');
  assert.equal(A.lime, null);
  const midAvg = swarm.bees.reduce((s, b) => s + dist([b.x, b.y, b.z], [A.x, A.y, A.z]), 0) / swarm.bees.length;
  assert.ok(midAvg < startAvg - 0.3, `bees fly toward the target (${startAvg.toFixed(2)} m -> ${midAvg.toFixed(2)} m)`);
  assert.equal(A.hp, PLANET_HP);
  assert.equal(game.score, 0);

  // reaches the target: starts stinging and turns lime green
  while (swarm.age < BUZZ_FLY_TIME + 0.05) game.update(DT, CTX);
  assert.equal(swarm.phase, 'stinging');
  assert.ok(A.lime && A.lime.intensity > 0 && A.lime.intensity < 1, `lime tint ramping in (${A.lime && A.lime.intensity})`);
  assert.ok(near(A.lime.age, swarm.age - BUZZ_FLY_TIME, 1e-9));
  for (const b of swarm.bees) {
    const d = dist([b.x, b.y, b.z], [A.x, A.y, A.z]);
    assert.ok(d > 0.24 && d < 0.24 * 1.24 + BUZZ_ORBIT_CLEARANCE + 0.12, `bee orbits outside the planet surface (${d.toFixed(3)} m)`);
    assert.ok(Number.isFinite(b.x + b.y + b.z + b.yaw + b.pitch + b.roll));
  }
  assert.equal(A.hp, PLANET_HP, 'no damage yet, just stings');
  assert.equal(game.planets.includes(A), true);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);

  // stinging builds up: tint reaches full lime, stings + particles + sounds fire
  const particlesAtSting = effects.particles.length;
  while (swarm.age < BUZZ_FLY_TIME + 0.8) game.update(DT, CTX);
  assert.equal(swarm.phase, 'stinging');
  assert.ok(A.lime && A.lime.intensity > 0.99, 'planet is fully lime green');
  assert.ok(swarm.stings >= 4, `multiple stings landed (${swarm.stings})`);
  assert.ok(audio.buzzStingCalls >= 4, `sting buzz sounds (${audio.buzzStingCalls})`);
  assert.ok(effects.particles.length > particlesAtSting, 'lime sting particles emitted');
  assert.equal(game.planets.includes(A), true, 'still alive just before the end');
  assert.equal(A.hp, PLANET_HP, 'stings themselves do not reduce HP');
  assert.equal(audio.explosions, 0);
  assert.equal(game.score, 0);
  assert.equal(B.lime, null, 'other planet untouched');

  // final sting phase finishes → target explodes
  let guard = 0;
  while (game.buzzSwarms.length > 0 && guard++ < 240) game.update(DT, CTX);
  assert.equal(game.buzzSwarms.length, 0, 'swarm removed after exploding the target');
  assert.equal(game.planets.includes(A), false, 'stung planet exploded');
  assert.equal(A.lime, null);
  assert.equal(game.score, PLANET_SCORE, '+100 for the planet');
  assert.equal(game.destroyed, 1);
  assert.equal(debris.calls.length, 1, 'normal planet Voronoi debris spawned');
  assert.equal(explosions.calls.length, 1, 'normal fireball explosion spawned');
  assert.equal(audio.explosions, 1, 'explosion sound played');
  assert.ok(swarm.stings >= 10, `about twelve sting pulses (${swarm.stings})`);
  assert.ok(effects.particles.length > particlesBefore + 30, 'lime explosion bursts');
  assert.equal(swarm.bees.length, BUZZ_BEE_COUNT);
  assert.equal(game.planets.includes(B), true, 'other planet still alive');
  assert.equal(B.hp, PLANET_HP);
  assert.equal(B.lime, null);

  // a missed shot consumes the crystal and creates no swarm
  game.reset();
  game.setStars([]);
  game.setWeapon('buzzswarm');
  const miss = game.fire(RAY, 'test');
  assert.equal(miss.hit, false);
  assert.equal(miss.target, null);
  assert.equal(miss.weapon, 'buzzswarm');
  assert.equal(game.weapon.type, 'blaster');
  assert.equal(game.buzzSwarms.length, 0);
  assert.equal(audio.buzzCalls, 3, 'buzzing launch sound on every shot');
  assert.equal(game.score, 0);
});

// -------------------------------------------------------- spaceship swarm ---
test('firing at a moving spaceship: bees track it, sting it lime green, then it explodes (+150, normal hull debris/fireball)', () => {
  const { game, audio, debris, explosions } = makeGame(912);
  game.reset();
  game.setStars([]);
  const side = addPlanet(game, 1.4, 1.4, -2.6, 0.2);
  const ship = addShip(game, 0, 1.6, -0.8);
  ship.speed = 0.25;
  ship.dx = 0; ship.dy = 0; ship.dz = -1;
  ship.startX = 0; ship.startY = 1.6; ship.startZ = -0.8;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  game.update(DT, CTX);
  game.update(DT, CTX);
  const zAtFire = ship.z;

  game.setWeapon('buzzswarm');
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.hit, true);
  assert.equal(res.target, ship);
  assert.equal(res.targetKind, 'ship');
  assert.equal(audio.buzzCalls, 1);
  assert.equal(game.weapon.type, 'blaster');
  assert.equal(game.buzzSwarms.length, 1);
  const swarm = res.swarm;
  assert.equal(swarm.radius, 0.3);
  assert.equal(swarm.bees.length, BUZZ_BEE_COUNT);
  assert.equal(ship.lime, null);

  // track it while flying: the spaceship keeps moving, the bees follow
  while (swarm.age < BUZZ_FLY_TIME + 0.05) game.update(DT, CTX);
  assert.equal(swarm.phase, 'stinging');
  assert.ok(ship.z < zAtFire - 0.15, 'target spaceship kept flying while being stung');
  assert.ok(ship.lime && ship.lime.intensity > 0, 'spaceship turns lime green');
  const centerD = swarm.bees.reduce((s, b) => s + dist([b.x, b.y, b.z], [ship.x, ship.y, ship.z]), 0) / swarm.bees.length;
  assert.ok(centerD < 0.3 * 1.24 + BUZZ_ORBIT_CLEARANCE + 0.15, `bees swarmed around the moving ship (${centerD.toFixed(3)} m)`);
  assert.equal(game.ships.includes(ship), true);

  while (swarm.age < BUZZ_FLY_TIME + 0.85) game.update(DT, CTX);
  assert.ok(ship.lime && ship.lime.intensity > 0.99, 'spaceship fully lime green before exploding');
  assert.ok(swarm.stings >= 4);
  assert.equal(game.ships.includes(ship), true);
  assert.equal(audio.explosions, 0);

  let guard = 0;
  while (game.buzzSwarms.length > 0 && guard++ < 240) game.update(DT, CTX);
  assert.equal(game.buzzSwarms.length, 0);
  assert.equal(game.ships.includes(ship), false, 'stung spaceship exploded');
  assert.equal(ship.lime, null);
  assert.equal(game.score, SHIP_SCORE, '+150 for the spaceship');
  assert.equal(game.destroyed, 1);
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(debris.shipCalls.length, 1, 'normal blocky hull debris spawned');
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 1, 'normal fireball explosion spawned');
  assert.equal(audio.explosions, 1, 'explosion sound once');
  assert.equal(game.ships.length, 0);
  assert.equal(side.hp, PLANET_HP, 'side planet untouched');
  assert.equal(side.lime, null);
});

// ------------------------------------------------------------- audio --------
test('AudioFx.buzz (detuned sawtooth swarm + wing-beat noise) and AudioFx.buzzSting (two quick stings + flutter) synthesize safely', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.buzz(), undefined, 'safe no-op without an audio context');
  assert.equal(noCtx.buzzSting(), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const oscInfo = [];
    const filterInfo = [];
    const param = () => ({
      value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {},
    });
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
      createGain() {
        return { gain: param(), connect() {} };
      },
    };
    const fx = new AudioFx();
    fx.ctx = ctx;
    fx.master = { connect() {} };
    fx.noiseBuffer = withNoise ? {} : null;
    fx.muted = false;
    return { fx, started, oscInfo, filterInfo };
  }

  const s = makeStub(true);
  s.fx.buzz();
  assert.equal(s.started.filter((k) => k === 'osc').length, 3, 'three detuned buzzy voices');
  assert.equal(s.started.filter((k) => k === 'noise').length, 1, 'one wing-beat noise layer');
  assert.ok(s.oscInfo.every((o) => o.type === 'sawtooth'), 'sawtooth swarm buzz');
  assert.ok(s.filterInfo.some((f) => f.type === 'bandpass'), 'band-passed buzz/flutter');

  const before = s.started.length;
  s.fx.buzzSting();
  const stOsc = s.started.slice(before).filter((k) => k === 'osc').length;
  const stNoise = s.started.slice(before).filter((k) => k === 'noise').length;
  assert.equal(stOsc, 2, 'two quick falling stings');
  assert.equal(stNoise, 1, 'one tiny flutter tick');
  assert.ok(s.oscInfo.slice(-2).every((o) => o.type === 'sawtooth'));
  assert.ok(s.filterInfo.slice(-1).every((f) => f.type === 'bandpass'));

  const s2 = makeStub(false);
  s2.fx.buzz();
  s2.fx.buzzSting();
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no noise voices without a noise buffer');
  assert.equal(s2.started.filter((k) => k === 'osc').length, 5, 'all oscillator voices still scheduled');

  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.buzz();
  s3.fx.buzzSting();
  assert.equal(s3.started.length, 0, 'muted = silent');

  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.buzz(), undefined);
  assert.equal(s4.fx.buzzSting(), undefined);
});

// --------------------------------------------------- planet spawn spacing ---
test('planet spawns keep at least 1 m from the last 4 planet spawn positions, even after planets are destroyed; reset clears the history', () => {
  const { game } = makeGame(455);
  game.reset();
  game.setStars([]);
  const roomy = {
    floorY: 0,
    roomMap: null,
    hitCandidates: [],
    bounds: { minX: -1.8, maxX: 1.8, minY: 0.9, maxY: 2.2, minZ: -3.6, maxZ: -1.4 },
    samplePoint: (r) => [r.range(-1.8, 1.8), r.range(0.9, 2.2), r.range(-3.6, -1.4)],
  };
  const ctx = { headPos: HEAD, floorY: 0, aimRays: [], placement: roomy, allowSpawn: false };
  const positions = [];
  for (let n = 0; n < 8; n++) {
    let p = null;
    for (let attempt = 0; attempt < 40 && !p; attempt++) {
      if (game.spawnPlanet(ctx)) p = game.planets[game.planets.length - 1];
    }
    assert.ok(p, `planet ${n} spawned`);
    positions.push([p.x, p.y, p.z]);
    // destroy/remove the planet immediately: history must still block its spot
    game.removePlanet(p);
    assert.equal(game.planets.length, 0);
    // verify the new spawn is at least 1 m from the previous 4 spawn positions
    for (let j = Math.max(0, n - PLANET_SPAWN_HISTORY); j < n; j++) {
      const d = dist(positions[n], positions[j]);
      assert.ok(d >= PLANET_HISTORY_CLEARANCE - 1e-9, `spawn ${n} is ${d.toFixed(3)} m from spawn ${j} (must be >= 1 m)`);
    }
  }
  // history holds only the last 4 spawn positions
  assert.equal(game.planetSpawnHistory.length, PLANET_SPAWN_HISTORY);
  for (let k = 0; k < PLANET_SPAWN_HISTORY; k++) {
    const h = game.planetSpawnHistory[k];
    const p = positions[positions.length - PLANET_SPAWN_HISTORY + k];
    assert.ok(near(h.x, p[0], 1e-9) && near(h.y, p[1], 1e-9) && near(h.z, p[2], 1e-9), `history[${k}] matches spawn ${positions.length - PLANET_SPAWN_HISTORY + k}`);
  }

  // validSpot rejects a point within 1 m of a history entry even with no planets in play
  game.reset();
  game.setStars([]);
  const ctxAny = { headPos: HEAD, floorY: 0, placement: { roomMap: null } };
  game.planetSpawnHistory = [{ x: 0, y: 1.6, z: -2.0 }];
  assert.equal(game.validSpot([0.9, 1.6, -2.0], 0, ctxAny), false, '0.9 m from a recent spawn position rejected');
  assert.equal(game.validSpot([0, 1.6, -2.95], 0, ctxAny), false, '0.95 m from a recent spawn position rejected');
  assert.equal(game.validSpot([1.05, 1.6, -2.0], 0, ctxAny), true, 'just beyond 1 m accepted');
  // only the last 4 entries survive in history
  game.planetSpawnHistory = [0, 1, 2, 3, 4].map((i) => ({ x: i * 0.1, y: 1.6, z: -2.0 }));
  assert.equal(game.recordPlanetSpawn({ x: 1, y: 1.6, z: -2 }), undefined);
  assert.equal(game.planetSpawnHistory.length, PLANET_SPAWN_HISTORY);
  assert.ok(near(game.planetSpawnHistory[0].x, 0.2, 1e-9) && near(game.planetSpawnHistory[3].x, 1.0, 1e-9));

  // reset clears the history
  game.reset();
  assert.equal(game.planetSpawnHistory.length, 0, 'reset clears the planet spawn history');
  game.setStars([]);
  assert.equal(game.validSpot([0, 1.6, -2.0], 0, ctxAny), true, 'old spawn positions are allowed again after reset');
});

// ----------------------------------------------------- powerup cadence ------
test('powerups spawn every 5 seconds and never more than 3 are on the field at once', () => {
  const { game, audio } = makeGame(571);
  game.reset();
  game.setStars([]);
  game.spawnPause = 1e9; // hold planet spawns so only powerups are measured
  game.shipTimer = 1e9;
  const ctx = { headPos: HEAD, floorY: 0, aimRays: [], placement: PLACEMENT, allowSpawn: true };
  const dt = 1 / 60;
  const spawnTimes = [];
  let lastSpawned = 0;
  let t = 0;
  while (t < 30 && spawnTimes.length < 5) {
    game.update(dt, ctx);
    t += dt;
    if (game.powerupsSpawned > lastSpawned) {
      spawnTimes.push(t);
      lastSpawned = game.powerupsSpawned;
      for (const u of game.powerups.slice()) game.collectPowerup(u);
    }
  }
  assert.ok(spawnTimes.length >= 4, `expected at least 4 powerups, got ${spawnTimes.length}`);
  assert.ok(Math.abs(spawnTimes[0] - 5) < 0.06, `first powerup at ${spawnTimes[0].toFixed(3)}s (expected ~5s)`);
  for (let i = 1; i < spawnTimes.length; i++) {
    const gap = spawnTimes[i] - spawnTimes[i - 1];
    assert.ok(gap >= 5 - 1e-5, `gap ${i} too short: ${gap.toFixed(4)}s`);
    assert.ok(gap <= 5 + 0.09, `gap ${i} too long: ${gap.toFixed(4)}s`);
  }
  assert.equal(audio.pickups, spawnTimes.length);

  // cap test: do not collect; exactly 3 spawn at 5/10/15 s, then no 4th while full
  const g = makeGame(572);
  g.game.reset();
  g.game.setStars([]);
  g.game.spawnPause = 1e9;
  g.game.shipTimer = 1e9;
  let simT = 0;
  let maxCount = 0;
  const run = (seconds) => {
    const n = Math.round(seconds / dt);
    for (let i = 0; i < n; i++) {
      g.game.update(dt, ctx);
      simT += dt;
      maxCount = Math.max(maxCount, g.game.powerups.length);
    }
  };
  run(16.0);
  assert.equal(g.game.powerups.length, 3, 'three powerups spawned in the first 16 s');
  assert.equal(g.game.powerupsSpawned, 3);
  run(4.5); // t = 20.5 s: the 5 s tick at 20 s is skipped because the field is full
  assert.equal(g.game.powerups.length, 3, 'field cap holds at 3 during the next 5 s tick');
  assert.equal(g.game.powerupsSpawned, 3, 'no fourth powerup spawned while 3 are on the field');
  assert.equal(maxCount, 3, 'never more than 3 powerups at once');

  // collect one; the next 5 s tick (at ~25 s) spawns a replacement
  const collected = g.game.collectPowerup(g.game.powerups[0]);
  assert.ok(WEAPONS[collected]);
  assert.equal(g.game.powerups.length, 2);
  run(4.0); // t = 24.5 s: still before the next 5 s tick
  assert.equal(g.game.powerups.length, 2, 'collected slot is not refilled before the next 5 s tick');
  run(0.75); // crosses t = 25.25 s
  assert.equal(g.game.powerups.length, 3, 'a replacement spawns on the next 5 s tick');
  assert.equal(g.game.powerupsSpawned, 4);
  assert.equal(maxCount, 3, 'still never more than 3 powerups at once');
  assert.ok(g.game.powerups.every((u) => u.life <= POWERUP_LIFETIME + 1e-9));
  const ids = new Set(g.game.powerups.map((u) => u.id));
  assert.equal(ids.size, 3, 'three distinct powerups on the field');
});

// -------------------------------------------------------------- wiring ------
test('wiring: scene builds bee mesh + lime shell, main passes buzzSwarms to both views, landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildBee') && scene.includes('this.beeMesh = makeFaunaMesh(buildBee())'), 'bee mesh wired');
  assert.ok(scene.includes("createProgram(gl, BEE_VS, BEE_FS, 'buzz-bee')") && scene.includes("createProgram(gl, BUZZ_LIME_VS, BUZZ_LIME_FS, 'buzz-lime')"), 'bee + lime programs');
  assert.ok(scene.includes('BUZZ_LIME_COLOR') && scene.includes('beeModelMatrix(b)'), 'lime colour + bee matrix helpers imported/used');
  assert.ok(scene.includes('target.lime') || scene.includes('p.lime') && scene.includes('s.lime'), 'lime shell drawn for planets and ships');
  assert.ok(scene.includes("lp.u('uModel')") && scene.includes("lp.u('uAlpha')") && scene.includes("lp.u('uColor')") && scene.includes("lp.u('uSeed')"), 'lime shell uniforms');
  assert.ok(scene.includes("bp.u('uViewProj')") && scene.includes("bp.u('uModel')") && scene.includes("bp.u('uSeed')") && scene.includes("bp.u('uTime')"), 'bee uniforms');
  assert.ok(scene.includes('buzzSwarms,') && scene.includes('buzzSwarms && buzzSwarms.length > 0 && this.beeMesh'), 'renderView accepts buzzSwarms + draws the flock');

  const main = read('src/main.js');
  assert.equal((main.match(/buzzSwarms: game\.buzzSwarms/g) || []).length, 2, 'both render views receive game.buzzSwarms');

  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'buzzswarm') return this.fireBuzzSwarm(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('fireBuzzSwarm(o, d, p0, def, sourceId) {') && game.includes('updateBuzzSwarms(dt) {') && game.includes('explodeBuzzTarget(s) {') && game.includes('buzzTargetCenter(target, kind) {') && game.includes('emitBuzzSting(swarm, center, radius) {'), 'Buzz Swarm methods exist');
  assert.ok(game.includes('this.updateBuzzSwarms(dt);'), 'per-frame update called');
  assert.ok(game.includes('createBuzzBees(this.rng, def.bees ?? BUZZ_BEE_COUNT)'), 'flock created with the shared helper');
  assert.ok(game.includes('s.target.lime = { age: 0, intensity: 0, seed: s.seed };') && game.includes('s.target.lime.intensity = buzzLimeIntensityAt(stingAge);'), 'target turns lime green while stinging');
  assert.ok(game.includes("buzzswarm: {\n    name: 'Buzz Swarm',") || /buzzswarm:\s*\{\s*name: 'Buzz Swarm'/.test(game), 'weapon definition');
  assert.ok(game.includes("{ type: 'buzzswarm', weight: 1 }"), 'powerup entry');
  assert.ok(game.includes('opts.lime ? BUZZ_LIME_PALETTE :'), 'lime explosion palette');
  assert.ok(game.includes('export const POWERUP_INTERVAL = 5;') && game.includes('export const MAX_POWERUPS_ON_FIELD = 3;'), 'powerup cadence + cap constants');
  assert.ok(game.includes('export const PLANET_SPAWN_HISTORY = 4;') && game.includes('export const PLANET_HISTORY_CLEARANCE = 1.0;'), 'planet spawn history constants');
  assert.ok(game.includes('for (const h of this.planetSpawnHistory) {') && game.includes('if (Math.hypot(x - h.x, y - h.y, z - h.z) < PLANET_HISTORY_CLEARANCE) return false;'), 'validSpot enforces the 1 m history clearance');
  assert.ok(game.includes('this.recordPlanetSpawn(planet);') && game.includes('recordPlanetSpawn(planet) {'), 'spawnPlanet records the last 4 spawns');
  assert.ok(game.includes('while (this.planetSpawnHistory.length > PLANET_SPAWN_HISTORY) this.planetSpawnHistory.shift();'), 'history is trimmed to the last 4');
  assert.ok(game.includes('this.planetSpawnHistory.length = 0;'), 'reset clears the history');
  assert.ok(game.includes('else if (this.powerups.length >= MAX_POWERUPS_ON_FIELD) {') && game.includes('this.powerupTimer = POWERUP_INTERVAL; // field full: skip this tick, try again in 5 s'), 'powerup cap + 5 s timer');

  const audio = read('src/audio.js');
  assert.ok(audio.includes("buzzswarm: 'audio/voice/buzzswarm.wav'"), 'voice line mapping');
  assert.ok(audio.includes('buzz() {') && audio.includes('buzzSting() {'), 'synth methods');
  const shaders = read('src/shaders.js');
  assert.ok(shaders.includes('export const BEE_VS') && shaders.includes('export const BEE_FS') && shaders.includes('export const BUZZ_LIME_VS') && shaders.includes('export const BUZZ_LIME_FS'));

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 41 powerups');
  assert.ok(html.includes('a Buzz Swarm whose flock of bees flies to the target planet or spaceship, stings it until it turns lime green and explodes'), 'landing copy describes Buzz Swarm');
  assert.ok(html.includes('a Buzz Swarm of bees that stings a target lime green and explodes'), 'feature card mentions Buzz Swarm');

  const readme = read('README.md');
  assert.ok(readme.includes('**Buzz Swarm**') && readme.includes('BUZZ_BEE_COUNT') && readme.includes('BUZZ_STING_TIME') && readme.includes('BUZZ_FLY_TIME') && readme.includes('BEE_VS') && readme.includes('BUZZ_LIME_VS') && readme.includes('buildBee') && readme.includes('lime green'), 'README documents Buzz Swarm');
  assert.ok(readme.includes('PLANET_SPAWN_HISTORY') && readme.includes('PLANET_HISTORY_CLEARANCE') && readme.includes('last 4'), 'README documents planet spawn history');
  assert.ok(readme.includes('POWERUP_INTERVAL = 5') && readme.includes('MAX_POWERUPS_ON_FIELD = 3'), 'README documents the 5 s / max 3 powerup rule');
  assert.ok(read('package.json').includes('node tests/buzzswarm.test.mjs'), 'test script runs the Buzz Swarm tests');
});

console.log(`\n${passed} Buzz Swarm tests passed.`);
