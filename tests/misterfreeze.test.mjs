// Mister Freeze weapon tests: `node tests/misterfreeze.test.mjs`
// One icy freeze ray per crystal: freezes the aimed planet or spaceship's
// animation in place, grows an icy beam from the player to the target, grows
// random icicles downward from the target's middle to its base, then shatters
// the target into tumbling ice shards (no fireball, no planet-chunk debris).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP, PLANET_SCORE } from '../src/game.js';
import { SHIP_SCORE } from '../src/ships.js';
import { Effects } from '../src/effects.js';
import {
  FREEZE_COLOR,
  FREEZE_BEAM_GROW_TIME,
  FREEZE_ICICLE_GROW_TIME,
  FREEZE_DURATION,
  FREEZE_ICICLE_COUNT,
  FREEZE_ICICLE_MIN_LEN,
  FREEZE_ICICLE_MAX_LEN,
  FREEZE_ICICLE_MIN_WIDTH,
  FREEZE_ICICLE_MAX_WIDTH,
  FREEZE_BEAM_WIDTH,
  FREEZE_BEAM_END_WIDTH,
  FREEZE_BEAM_COLOR,
  FREEZE_ICE_PALETTE,
  FREEZE_ICE_CORE,
  FREEZE_PLANET_SHARD_COUNT,
  FREEZE_SHIP_SHARD_COUNT,
  FREEZE_SHARD_GRAVITY,
  FREEZE_SHARD_LIFE_MIN,
  FREEZE_SHARD_LIFE_MAX,
  freezeBeamGrowAt,
  freezeIcicleGrowAt,
  freezeIcicleDelay,
  createFreezeIcicles,
  freezeIcicleAnchor,
  freezeIcicleMatrix,
} from '../src/misterfreeze.js';
import { buildIcicle, buildIceShard } from '../src/geometry.js';
import { ICE_VS, ICE_FS, FREEZE_BEAM_VS, FREEZE_BEAM_FS } from '../src/shaders.js';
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
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const applyM4 = (m, v) => [
  m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12],
  m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13],
  m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14],
];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const nearVec = (a, b, eps = 1e-6) => near(a[0], b[0], eps) && near(a[1], b[1], eps) && near(a[2], b[2], eps);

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
    misterfreezeCalls: 0, freezeShatterCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    misterfreeze() { this.misterfreezeCalls++; },
    freezeShatter() { this.freezeShatterCalls++; },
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
test('Mister Freeze is a 3-ammo glacier-frost freeze-ray weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.misterfreeze;
  assert.ok(def, 'WEAPONS.misterfreeze exists');
  assert.equal(def.name, 'Mister Freeze');
  assert.equal(def.ammo, 3, 'three freeze rays per crystal');
  assert.equal(def.cooldown, 1.6);
  assert.equal(def.beamGrowTime, FREEZE_BEAM_GROW_TIME);
  assert.equal(def.duration, FREEZE_DURATION);
  assert.equal(def.icicleCount, FREEZE_ICICLE_COUNT);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], FREEZE_COLOR[i], `crystal colour component ${i}`);
  assert.equal(FREEZE_BEAM_GROW_TIME, 0.35);
  assert.equal(FREEZE_ICICLE_GROW_TIME, 0.32);
  assert.equal(FREEZE_DURATION, 1.8);
  assert.equal(FREEZE_ICICLE_COUNT, 16);
  assert.equal(FREEZE_BEAM_WIDTH, 0.02);
  assert.equal(FREEZE_BEAM_END_WIDTH, 0.045);
  assert.equal(FREEZE_PLANET_SHARD_COUNT, 28);
  assert.equal(FREEZE_SHIP_SHARD_COUNT, 18);
  assert.equal(FREEZE_BEAM_COLOR.length, 4);
  assert.equal(FREEZE_ICE_PALETTE.length, 4);
  assert.equal(FREEZE_ICE_CORE.length, 3);
  assert.ok(FREEZE_ICE_PALETTE.every((c) => c.length === 3 && c[2] >= c[0]));
  assert.ok(FREEZE_COLOR[2] > 0.9 && FREEZE_COLOR[1] > 0.9 && FREEZE_COLOR[0] > 0.55 && FREEZE_COLOR[0] < 0.8, 'glacier-frost crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'misterfreeze') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Mister Freeze colour differs from ${k}`);
  }

  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('misterfreeze') > order.indexOf('glitch'), 'Mister Freeze comes after Glitch');
  assert.ok(order.indexOf('misterfreeze') < order.indexOf('annihilator'), 'Mister Freeze comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('misterfreeze'), 'Mister Freeze crystal can spawn');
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
  assert.ok(Math.abs(picks.misterfreeze / N - 1 / 155) < 0.02, `Mister Freeze pick rate ~1/155 (${picks.misterfreeze}/${N})`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'misterfreeze' && guard < 150);
  assert.equal(game.weapon.type, 'misterfreeze', 'cycleWeapon reaches Mister Freeze');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'buzzswarm', 'next weapon after Mister Freeze is Buzz Swarm');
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
  assert.equal(game.cycleWeapon(-1), 'misterfreeze');

  assert.equal(VOICE_LINES.misterfreeze, 'audio/voice/misterfreeze.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.misterfreeze)), 'misterfreeze.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.misterfreeze, 'function', 'AudioFx.misterfreeze() exists');
  assert.equal(typeof AudioFx.prototype.freezeShatter, 'function', 'AudioFx.freezeShatter() exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"misterfreeze" = "Mister Freeze!"'), 'voice generation script includes Mister Freeze');
});

// -------------------------------------------------------------- helpers -----
test('freeze helpers: beam growth, icicle growth/delays, random middle-to-base placement and icicle matrices', () => {
  assert.equal(freezeBeamGrowAt(0), 0);
  assert.equal(freezeBeamGrowAt(-1), 0);
  assert.equal(freezeBeamGrowAt(FREEZE_BEAM_GROW_TIME), 1);
  assert.equal(freezeBeamGrowAt(5), 1);
  let prev = -1;
  for (let t = 0; t <= FREEZE_BEAM_GROW_TIME + 0.05; t += 0.025) {
    const g = freezeBeamGrowAt(t);
    assert.ok(g >= prev - 1e-12 && g >= 0 && g <= 1, 'beam grows monotonically 0..1');
    prev = g;
  }
  assert.ok(freezeBeamGrowAt(FREEZE_BEAM_GROW_TIME * 0.5) > 0.5, 'snappy ease-out beam growth');

  assert.equal(freezeIcicleGrowAt(0, 0.2), 0);
  assert.equal(freezeIcicleGrowAt(0.2, 0.2), 0);
  assert.ok(freezeIcicleGrowAt(0.3, 0.2) > 0 && freezeIcicleGrowAt(0.3, 0.2) < 1, 'partial growth');
  assert.equal(freezeIcicleGrowAt(0.2 + FREEZE_ICICLE_GROW_TIME, 0.2), 1);

  // delays increase from the middle (t=0) to the base (t=1) and all finish before the shatter
  let prevD = -1;
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const d = freezeIcicleDelay(t);
    assert.ok(d >= prevD - 1e-12, 'icicle start delays increase toward the base');
    assert.ok(d >= 0 && d + FREEZE_ICICLE_GROW_TIME <= FREEZE_DURATION + 1e-9, 'every icicle finishes before the shatter');
    prevD = d;
  }
  assert.equal(freezeIcicleDelay(-4), freezeIcicleDelay(0));
  assert.equal(freezeIcicleDelay(9), freezeIcicleDelay(1));
  assert.ok(freezeIcicleDelay(1) > freezeIcicleDelay(0), 'middle icicles start first, base icicles last');

  const rng = createRng(321);
  const radius = 0.3;
  const list = createFreezeIcicles(rng, radius, FREEZE_ICICLE_COUNT);
  assert.equal(list.length, FREEZE_ICICLE_COUNT);
  for (let i = 0; i < list.length; i++) {
    const ic = list[i];
    assert.ok(ic.t >= 0 && ic.t <= 1);
    if (i > 0) {
      assert.ok(ic.t >= list[i - 1].t - 1e-12, 'sorted from middle to base');
      assert.ok(ic.delay >= list[i - 1].delay - 1e-12, 'delays follow middle-to-base order');
    }
    // lower hemisphere: equator at t=0 (ny≈0), bottom pole at t=1 (ny=-1)
    assert.ok(ic.ny <= 1e-9, 'icicle anchor is on the lower half / base');
    assert.ok(near(Math.hypot(ic.nx, ic.ny, ic.nz), 1, 1e-9), 'anchor normal is unit length');
    assert.ok(ic.dy < 0, 'icicle points downward');
    assert.ok(Math.abs(ic.dx) < 0.35 && Math.abs(ic.dz) < 0.35, 'downward with only a slight outward lean');
    assert.ok(near(Math.hypot(ic.dx, ic.dy, ic.dz), 1, 1e-9), 'icicle direction is unit length');
    assert.ok(ic.length >= radius * FREEZE_ICICLE_MIN_LEN * 0.75 - 1e-9 && ic.length <= radius * FREEZE_ICICLE_MAX_LEN * 1.1 + 1e-9);
    assert.ok(ic.width >= radius * FREEZE_ICICLE_MIN_WIDTH - 1e-9 && ic.width <= radius * FREEZE_ICICLE_MAX_WIDTH + 1e-9);
    assert.ok(ic.seed >= 0 && ic.seed < 10);
    assert.equal(ic.grow, 0);
    // anchor is on the surface
    const a = freezeIcicleAnchor(1, 2, 3, radius, ic);
    assert.ok(near(len(sub3(a, [1, 2, 3])), radius * 0.92, 1e-9));
    // matrix maps the unit icicle: base at anchor, tip along direction * length * grow
    ic.grow = 1;
    const m = freezeIcicleMatrix(ic, 1, 2, 3, radius);
    assert.ok(nearVec(applyM4(m, [0, 0, 0]), a, 1e-6), 'icicle base sits on the anchor');
    const tip = applyM4(m, [0, -1, 0]);
    assert.ok(nearVec(tip, add(a, mul([ic.dx, ic.dy, ic.dz], ic.length)), 1e-6), 'unit tip maps along direction * length');
    assert.ok(tip[1] < a[1], 'tip hangs below the anchor');
    ic.grow = 0.5;
    const half = applyM4(freezeIcicleMatrix(ic, 1, 2, 3, radius), [0, -1, 0]);
    assert.ok(nearVec(half, add(a, mul([ic.dx, ic.dy, ic.dz], ic.length * 0.5)), 1e-6), 'grow scales the length');
    const side = applyM4(m, [1, 0, 0]);
    assert.ok(near(len(sub3(side, a)), ic.width, 1e-6), 'unit radius maps to the icicle width');
  }
  // random spread reaches from the middle to the base, and same seed is deterministic
  assert.ok(list.some((ic) => ic.t < 0.2) && list.some((ic) => ic.t > 0.8), 'icicles span middle to base');
  assert.ok(list[0].ny > -0.3 && list[list.length - 1].ny < -0.9, 'first near the middle, last near the base');
  assert.ok(list.some((ic) => ic.dx > 0.01 || ic.dz > 0.01), 'random azimuths surround the target');
  const list2 = createFreezeIcicles(createRng(321), radius, FREEZE_ICICLE_COUNT);
  assert.deepEqual(list2.map((ic) => [ic.t, ic.phi, ic.length, ic.width]), list.map((ic) => [ic.t, ic.phi, ic.length, ic.width]));
});

// ------------------------------------------------------ meshes + shaders ----
test('buildIcicle/buildIceShard meshes and ICE_VS/FS + FREEZE_BEAM_VS/FS shaders', () => {
  const ic = buildIcicle();
  assert.ok(ic.count > 80, 'icicle has enough vertices');
  assert.equal(ic.positions.length, ic.count * 3);
  assert.equal(ic.normals.length, ic.count * 3);
  let maxY = -Infinity, minY = Infinity, maxRTop = 0;
  for (let i = 0; i < ic.count; i++) {
    const x = ic.positions[i * 3], y = ic.positions[i * 3 + 1], z = ic.positions[i * 3 + 2];
    const nx = ic.normals[i * 3], ny = ic.normals[i * 3 + 1], nz = ic.normals[i * 3 + 2];
    maxY = Math.max(maxY, y);
    minY = Math.min(minY, y);
    if (near(y, 0, 1e-6)) maxRTop = Math.max(maxRTop, Math.hypot(x, z));
    assert.ok(near(Math.hypot(nx, ny, nz), 1, 1e-6), 'unit normal');
  }
  assert.ok(near(maxY, 0, 1e-6), 'top attach ring at y=0');
  assert.ok(near(minY, -1, 1e-6), 'sharp tip at y=-1');
  assert.ok(near(maxRTop, 1, 1e-6), 'unit radius attach ring');
  assert.ok(ic.count === 8 * 6 * 2 + 8 * 3, 'two side bands + tip cap triangles');
  assert.deepEqual(buildIcicle(), ic, 'deterministic icicle mesh');

  const sh = buildIceShard();
  assert.ok(sh.count > 40, 'shard has enough vertices');
  assert.equal(sh.positions.length, sh.count * 3);
  assert.equal(sh.normals.length, sh.count * 3);
  let syMin = Infinity, syMax = -Infinity, sxMax = 0, szMax = 0;
  const normals = new Set();
  for (let i = 0; i < sh.count; i++) {
    const x = sh.positions[i * 3], y = sh.positions[i * 3 + 1], z = sh.positions[i * 3 + 2];
    const nx = sh.normals[i * 3], ny = sh.normals[i * 3 + 1], nz = sh.normals[i * 3 + 2];
    syMin = Math.min(syMin, y); syMax = Math.max(syMax, y);
    sxMax = Math.max(sxMax, Math.abs(x)); szMax = Math.max(szMax, Math.abs(z));
    assert.ok(near(Math.hypot(nx, ny, nz), 1, 1e-6), 'unit facet normal');
    assert.ok(nx + ny + nz > 0 || nx * -1 + ny * -1 + nz * -1 > 0, 'finite normal');
    normals.add(`${nx.toFixed(3)},${ny.toFixed(3)},${nz.toFixed(3)}`);
  }
  assert.ok(near(syMin, -1, 1e-6) && near(syMax, 1, 1e-6), 'elongated crystal splinter from -1 to +1');
  assert.ok(sxMax < 0.5 && szMax < 0.5, 'narrow splinter');
  assert.ok(normals.size >= 10, 'flat-shaded distinct crystal facets');
  assert.deepEqual(buildIceShard(), sh, 'deterministic shard mesh');

  assert.ok(ICE_VS.includes('layout(location = 0) in vec3 aPosition;') && ICE_VS.includes('layout(location = 1) in vec3 aNormal;'));
  assert.ok(ICE_VS.includes('uniform mat4 uModel;') && ICE_VS.includes('uniform mat4 uViewProj;'));
  assert.ok(ICE_VS.includes('vObjPos = aPosition;') && ICE_VS.includes('vWorldNormal = mat3(uModel) * aNormal;'));
  assert.ok(ICE_FS.includes('uniform vec3 uCamPos;') && ICE_FS.includes('uniform vec3 uColor;'));
  assert.ok(ICE_FS.includes('uniform float uTime;') && ICE_FS.includes('uniform float uAlpha;') && ICE_FS.includes('uniform float uSeed;'));
  assert.ok(ICE_FS.includes('float fres = pow(1.0 - ndv, 2.2);') && ICE_FS.includes('float veins = smoothstep(0.55, 0.92'), 'frosty veins + fresnel rim');
  assert.ok(ICE_FS.includes('float spec = pow(max(dot(N, H), 0.0), 52.0);') && ICE_FS.includes('float alpha = clamp(uAlpha * (0.84 + 0.16 * fres), 0.0, 1.0);'), 'glossy specular + alpha');
  assert.ok(ICE_FS.includes('outColor = vec4(lit, alpha);'));

  assert.ok(FREEZE_BEAM_VS.includes('layout(location = 0) in vec3 aPos;') && FREEZE_BEAM_VS.includes('layout(location = 1) in vec2 aUv;') && FREEZE_BEAM_VS.includes('layout(location = 2) in vec3 aColor;') && FREEZE_BEAM_VS.includes('layout(location = 3) in float aSeed;'));
  assert.ok(FREEZE_BEAM_FS.includes('uniform float uTime;') && FREEZE_BEAM_FS.includes('float core = pow(max(0.0, 1.0 - v), 3.2);') && FREEZE_BEAM_FS.includes('float glow = pow(max(0.0, 1.0 - v), 1.2);'));
  assert.ok(FREEZE_BEAM_FS.includes('float shards = smoothstep(0.42, 0.95'), 'racing crystal facets');
  assert.ok(FREEZE_BEAM_FS.includes('float spark = step(0.93, hash21('), 'frost sparkles');
  assert.ok(FREEZE_BEAM_FS.includes('outColor = vec4(col * 1.05, 0.0);'), 'additive light with untouched alpha');

  const shaderCheck = fs.readFileSync(path.join(root, 'tests/shader-check.html'), 'utf8');
  assert.ok(shaderCheck.includes('ICE_VS') && shaderCheck.includes('ICE_FS') && shaderCheck.includes("check('ice-crystal'"), 'shader-check compiles ice crystal');
  assert.ok(shaderCheck.includes('FREEZE_BEAM_VS') && shaderCheck.includes('FREEZE_BEAM_FS') && shaderCheck.includes("check('freeze-beam'"), 'shader-check compiles freeze beam');
});

// -------------------------------------------------------- planet freeze -----
test('firing at a planet freezes its animation in place, grows the icy beam and random middle-to-base icicles, then shatters it into ice shards (+100, no fireball/chunk debris)', () => {
  const { game, effects, audio, debris, explosions } = makeGame(911);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.9, 0.24);
  A.bobAmp = 0.03;
  A.bobSpeed = 1.7;
  A.bobPhase = 0.4;
  A.bobPhase = 0.4;
  A.spinSpeed = 1.3;
  const B = addPlanet(game, 1.5, 1.7, -2.5, 0.2);
  game.update(DT, CTX);
  const spin0 = A.spin;
  const bob0 = Math.sin(game.renderTime * A.bobSpeed + A.bobPhase) * A.bobAmp;
  const startA = { x: A.x, y: A.y, z: A.z };
  game.setWeapon('misterfreeze');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'misterfreeze');
  assert.equal(info.name, 'Mister Freeze');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 3);
  const particlesBefore = effects.particles.length;

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'misterfreeze');
  assert.equal(res.hit, true);
  assert.equal(res.target, A);
  assert.equal(res.targetKind, 'planet');
  assert.equal(audio.misterfreezeCalls, 1, 'icy freeze beam launch sound');
  assert.equal(audio.shoots, 0);
  assert.equal(game.weapon.type, 'misterfreeze', 'two more freeze rays left after the first');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.freezes.length, 1, 'active freeze ray');
  const f = game.freezes[0];
  assert.equal(f.target, A);
  assert.equal(f.targetKind, 'planet');
  assert.equal(f.age, 0);
  assert.equal(f.duration, FREEZE_DURATION);
  assert.equal(f.beamGrow, 0);
  assert.equal(f.radius, 0.24);
  assert.ok(nearVec([f.x0, f.y0, f.z0], HEAD, 1e-9), 'beam starts at the player');
  assert.ok(nearVec([f.x1, f.y1, f.z1], [A.x, A.y + bob0, A.z], 1e-9), 'beam ends at the target centre');
  assert.equal(f.icicles.length, FREEZE_ICICLE_COUNT, 'random icicles created');
  assert.ok(f.icicles.every((ic) => ic.grow === 0), 'icicles start at zero length');
  assert.equal(A.frozen, true, 'planet animation frozen');
  assert.ok(near(A.freezeBobY, bob0, 1e-12), 'bob offset held where it was');
  assert.equal(A.vx + A.vy + A.vz, 0);
  assert.ok(effects.particles.length - particlesBefore >= 8, 'frost burst on the hit');
  assert.equal(audio.freezeShatterCalls, 0);

  // already frozen: a second ray does not stack another freeze
  game.setWeapon('misterfreeze');
  const again = game.fire(RAY, 'test');
  assert.equal(again.hit, true);
  assert.equal(again.alreadyFrozen, true);
  assert.equal(game.freezes.length, 1);
  assert.equal(game.weapon.type, 'misterfreeze');
  assert.equal(game.weapon.ammo, 2, 'the second shot still consumes 1 of 3 ammo');

  // ice beam grows, middle icicles grow before base icicles, animation stays frozen
  for (let i = 0; i < 24; i++) game.update(DT, CTX);
  assert.ok(f.age > 0.19 && f.age < 0.21);
  assert.ok(f.beamGrow > 0.8 && f.beamGrow < 1.01, 'beam has grown almost all the way');
  assert.ok(near(f.beamGrow, freezeBeamGrowAt(f.age), 1e-12));
  assert.ok(f.icicles[0].grow > 0.15, 'icicle near the middle has started growing');
  assert.equal(f.icicles[f.icicles.length - 1].grow, 0, 'icicle near the base has not started yet');
  for (let i = 1; i < f.icicles.length; i++) {
    assert.ok(f.icicles[i].grow <= f.icicles[i - 1].grow + 1e-12, 'icicles grow from the middle toward the base');
  }
  assert.equal(A.spin, spin0, 'planet spin frozen in place');
  assert.equal(A.freezeBobY, bob0, 'planet bob frozen in place');
  assert.ok(near(A.x, startA.x, 1e-12) && near(A.y, startA.y, 1e-12) && near(A.z, startA.z, 1e-12), 'planet stays put');

  // by 0.6 s the first (middle) icicles are full length while the base ones wait
  while (f.age < 0.6) game.update(DT, CTX);
  assert.ok(f.beamGrow === 1, 'beam fully grown');
  assert.ok(f.icicles[0].grow === 1, 'first icicle fully grown');
  assert.ok(f.icicles[f.icicles.length - 1].grow < 0.05, 'last/base icicle still waiting');
  for (let i = 1; i < f.icicles.length; i++) assert.ok(f.icicles[i].grow <= f.icicles[i - 1].grow + 1e-12);
  assert.equal(A.spin, spin0, 'still no spin while frozen');
  assert.equal(game.planets.includes(A), true, 'planet still frozen, not destroyed yet');

  // before the shatter: all icicles are full length and the planet is still intact
  while (f.age < FREEZE_DURATION - 0.06) game.update(DT, CTX);
  assert.ok(f.icicles.every((ic) => ic.grow === 1), 'every icicle has finished growing');
  assert.equal(game.planets.includes(A), true);
  assert.equal(A.frozen, true);
  assert.equal(game.score, 0);
  assert.equal(audio.freezeShatterCalls, 0);
  assert.equal(game.iceShards.length, 0);

  // crossing the freeze duration: planet explodes into ice shards
  while (game.freezes.length > 0) game.update(DT, CTX);
  assert.equal(game.planets.includes(A), false, 'frozen planet destroyed');
  assert.equal(A.frozen, false);
  assert.equal(game.score, PLANET_SCORE, '+100 for the planet');
  assert.equal(game.destroyed, 1);
  assert.ok(game.pendingSpawns >= 1, 'replacement planet queued');
  assert.equal(game.iceShards.length, FREEZE_PLANET_SHARD_COUNT, `${FREEZE_PLANET_SHARD_COUNT} ice shards spawned`);
  assert.equal(debris.calls.length, 0, 'no planet-chunk Voronoi debris');
  assert.equal(debris.shipCalls.length, 0);
  assert.equal(explosions.calls.length, 0, 'no fireball explosion sprite');
  assert.equal(audio.freezeShatterCalls, 1, 'icy shatter sound once');
  assert.equal(audio.explosions, 0, 'no fireball explosion sound');
  assert.ok(B && game.planets.includes(B), 'other planet untouched');
  assert.equal(B.frozen, false);
  assert.equal(B.hp, PLANET_HP);
  assert.equal(effects.particles.length > particlesBefore + 20, true, 'frost particle burst');
  const shard0 = game.iceShards[0];
  const startShard = { x: shard0.x, y: shard0.y, z: shard0.z, rx: shard0.rx, ry: shard0.ry, rz: shard0.rz };
  assert.ok(shard0.size >= 0.028 && shard0.size <= 0.24 * FREEZE_ICICLE_MAX_LEN, 'shard size scales with target');
  assert.ok(FREEZE_ICE_PALETTE.includes(shard0.color) || nearVec(shard0.color, FREEZE_ICE_CORE, 0.2), 'ice shard colour');
  assert.ok(shard0.maxLife >= FREEZE_SHARD_LIFE_MIN && shard0.maxLife <= FREEZE_SHARD_LIFE_MAX);
  assert.equal(shard0.alpha, 1);
  assert.equal(FREEZE_SHARD_GRAVITY > 0, true);

  // shards fly apart, tumble and fall; they eventually disappear
  for (let i = 0; i < 30; i++) game.update(DT, CTX);
  assert.ok(game.iceShards.length > 0, 'shards still tumbling');
  assert.ok(!near(shard0.x, startShard.x, 1e-9) || !near(shard0.y, startShard.y, 1e-9) || !near(shard0.z, startShard.z, 1e-9), 'shards move outward');
  assert.ok(!near(shard0.rx, startShard.rx, 1e-9) || !near(shard0.ry, startShard.ry, 1e-9) || !near(shard0.rz, startShard.rz, 1e-9), 'shards tumble');
  for (let i = 0; i < 460; i++) game.update(DT, CTX);
  assert.equal(game.iceShards.length, 0, 'all ice shards fade and disappear');

  // a missed ray still consumes the crystal and creates no freeze
  game.reset();
  game.setStars([]);
  game.setWeapon('misterfreeze');
  const miss = game.fire(RAY, 'test');
  assert.equal(miss.hit, false);
  assert.equal(miss.target, null);
  assert.equal(miss.weapon, 'misterfreeze');
  assert.equal(game.weapon.type, 'misterfreeze', 'a miss consumes 1 of 3 ammo');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.freezes.length, 0);
  assert.equal(audio.misterfreezeCalls, 3, 'launch sound on every shot (including hits + miss)');
  assert.equal(game.iceShards.length, 0);
  assert.equal(game.score, 0);

  // three freeze rays per crystal: ammo 3 → 2 → 1 → third shot reverts to blaster
  game.reset();
  game.setStars([]);
  game.setWeapon('misterfreeze');
  assert.equal(game.weapon.ammo, 3, 'three freeze rays');
  assert.equal(game.fire(RAY, 'test').weapon, 'misterfreeze');
  assert.equal(game.weapon.type, 'misterfreeze');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.fire(RAY, 'test').weapon, 'misterfreeze');
  assert.equal(game.weapon.type, 'misterfreeze');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.fire(RAY, 'test').weapon, 'misterfreeze');
  assert.equal(game.weapon.type, 'blaster', 'after 3 freeze rays reverts to blaster');
  assert.equal(game.weapon.ammo, Infinity);
});

// -------------------------------------------------------- ship freeze ------
test('firing at a spaceship freezes its flight/banking/thruster animation in place, grows icicles from its middle to base and shatters it into ice shards (+150, no fireball/hull blocks)', () => {
  const { game, audio, debris, explosions } = makeGame(912);
  game.reset();
  game.setStars([]);
  const ship = addShip(game, 0, 1.6, -0.4);
  // make the ship fly toward the planet so movement/banking/trails are visible
  ship.speed = 0.8;
  ship.dx = 0; ship.dy = 0; ship.dz = -1;
  ship.startX = 0; ship.startY = 1.6; ship.startZ = -0.4;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  ship.rollPhase = 0.5;
  ship.wobblePhase = 0.3;
  const other = addShip(game, 1.2, 1.4, -2.2);
  other.speed = 0;
  game.update(DT, CTX);
  game.update(DT, CTX);
  const before = {
    x: ship.x, y: ship.y, z: ship.z,
    fx: ship.fx, fy: ship.fy, fz: ship.fz,
    roll: ship.roll, travelled: ship.travelled, age: ship.age,
    trails: ship.trails.map((t) => t.length),
  };
  assert.ok(before.trails.some((n) => n > 0), 'flying ship already has thruster trail samples');
  assert.ok(before.travelled > 0);

  game.setWeapon('misterfreeze');
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.hit, true);
  assert.equal(res.target, ship);
  assert.equal(res.targetKind, 'ship');
  assert.equal(audio.misterfreezeCalls, 1);
  assert.equal(game.weapon.type, 'misterfreeze');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.freezes.length, 1);
  const f = game.freezes[0];
  assert.equal(f.target, ship);
  assert.equal(f.targetKind, 'ship');
  assert.equal(f.radius, ship.boundR);
  assert.equal(f.icicles.length, FREEZE_ICICLE_COUNT);
  assert.ok(nearVec([f.x1, f.y1, f.z1], [ship.x, ship.y, ship.z], 1e-9));
  assert.ok(f.icicles[0].ny <= 1e-9 && f.icicles.every((ic) => ic.dy < 0), 'icicles hang from the middle to the base of the ship');
  assert.equal(ship.frozen, true);

  // animation frozen in place for the whole freeze
  for (let i = 0; i < 60; i++) game.update(DT, CTX);
  assert.ok(f.age > 0.49 && f.age < 0.51);
  assert.equal(ship.x, before.x, 'ship does not move');
  assert.equal(ship.y, before.y);
  assert.equal(ship.z, before.z);
  assert.equal(ship.fx, before.fx, 'heading does not change');
  assert.equal(ship.fy, before.fy);
  assert.equal(ship.fz, before.fz);
  assert.equal(ship.roll, before.roll, 'banking does not change');
  assert.equal(ship.travelled, before.travelled, 'flight progress frozen');
  assert.equal(ship.age, before.age, 'ship animation clock frozen');
  assert.deepEqual(ship.trails.map((t) => t.length), before.trails, 'no new thruster trail samples');
  for (let e = 0; e < ship.trails.length; e++) {
    for (let k = 0; k < ship.trails[e].length; k++) {
      assert.ok(ship.trails[e][k].age <= before.age + 1e-9, 'existing trail samples do not age');
    }
  }
  assert.ok(f.icicles[0].grow > 0.5 && f.icicles[f.icicles.length - 1].grow < 0.05, 'icicles grow middle → base on the ship too');
  assert.equal(game.ships.includes(ship), true);

  // then it shatters into ice shards
  while (game.freezes.length > 0) game.update(DT, CTX);
  assert.equal(game.ships.includes(ship), false, 'frozen ship destroyed');
  assert.equal(ship.frozen, false);
  assert.equal(game.score, SHIP_SCORE, '+150 for the spaceship');
  assert.equal(game.destroyed, 1);
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.iceShards.length, FREEZE_SHIP_SHARD_COUNT, `${FREEZE_SHIP_SHARD_COUNT} ice shards spawned`);
  assert.equal(debris.shipCalls.length, 0, 'no blocky hull debris');
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0, 'no fireball explosion sprite');
  assert.equal(audio.freezeShatterCalls, 1, 'icy shatter sound once');
  assert.equal(audio.explosions, 0, 'no fireball explosion sound');
  assert.equal(game.ships.includes(other), true, 'other ship untouched');
  assert.equal(other.frozen, false);
});

// ------------------------------------------------------------- audio --------
test('AudioFx.misterfreeze (glassy swept ray + crystalline partials + hiss) and AudioFx.freezeShatter (crack + tumbling tinkles + thump) synthesize safely', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.misterfreeze(), undefined, 'safe no-op without an audio context');
  assert.equal(noCtx.freezeShatter(), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const oscInfo = [];
    const filterInfo = [];
    const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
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
  s.fx.misterfreeze();
  assert.equal(s.started.filter((k) => k === 'osc').length, 5, 'swept ray + four crystalline partials');
  assert.equal(s.started.filter((k) => k === 'noise').length, 1, 'one high-pass cold hiss');
  assert.equal(s.oscInfo[0].type, 'sine', 'glassy sine sweep');
  assert.ok(s.oscInfo.slice(1).every((o) => o.type === 'triangle'), 'crystalline triangle partials');
  assert.ok(s.filterInfo.some((f) => f.type === 'highpass'), 'high-pass shimmer');

  const before = s.started.length;
  s.fx.freezeShatter();
  const shOsc = s.started.slice(before).filter((k) => k === 'osc').length;
  const shNoise = s.started.slice(before).filter((k) => k === 'noise').length;
  assert.equal(shOsc, 8, 'seven falling glassy tinkles + low icy thump');
  assert.equal(shNoise, 1, 'one bright shatter crack');
  assert.equal(s.oscInfo[s.oscInfo.length - 1].type, 'sine', 'low thump is a sine wave');
  assert.ok(s.oscInfo.slice(-8, -1).every((o) => o.type === 'triangle'), 'tinkles are triangle waves');

  // without a noise buffer the noise layers are skipped safely
  const s2 = makeStub(false);
  s2.fx.misterfreeze();
  s2.fx.freezeShatter();
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no noise voices without a noise buffer');
  assert.equal(s2.started.filter((k) => k === 'osc').length, 13, 'all oscillator voices still scheduled');

  // muted: nothing starts
  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.misterfreeze();
  s3.fx.freezeShatter();
  assert.equal(s3.started.length, 0, 'muted = silent');

  // a throwing context never escapes
  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.misterfreeze(), undefined);
  assert.equal(s4.fx.freezeShatter(), undefined);
});

// -------------------------------------------------------------- wiring ------
test('wiring: scene builds icicles/shards + beams + frozen bob, main passes freezes/iceShards to both views, landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildIcicle()') && scene.includes('buildIceShard()'), 'geometry builders wired');
  assert.ok(scene.includes("createProgram(gl, ICE_VS, ICE_FS, 'ice-crystal')") && scene.includes("createProgram(gl, FREEZE_BEAM_VS, FREEZE_BEAM_FS, 'freeze-beam')"), 'ice + beam programs');
  assert.ok(scene.includes('this.icicleMesh') && scene.includes('this.iceShardMesh') && scene.includes('this.freezeBeamData') && scene.includes('this.freezeBeamVao'), 'ice meshes + freeze beam buffers');
  assert.ok(scene.includes('planet.frozen') && scene.includes('planet.freezeBobY || 0'), 'planetModel holds the frozen bob in place');
  assert.ok(scene.includes('freezeIcicleMatrix(ic, f.cx, f.cy, f.cz, f.radius)') && scene.includes("ip.u('uColor')") && scene.includes("ip.u('uAlpha')") && scene.includes("ip.u('uSeed')"), 'icicle draw uses freezeIcicleMatrix + uniforms');
  assert.ok(scene.includes('m4rotX(s.rx') || scene.includes('m4rotX(s.rx || 0)'), 'ice shard tumble matrix');
  assert.ok(scene.includes("const alpha = s.alpha ?? 1;"), 'ice shards fade with alpha');
  assert.ok(scene.includes('this.buildFreezeBeams(camPos, freezes, time)') && scene.includes('const freezeQuads ='), 'freeze beam pass wired');
  assert.ok(scene.includes("fp.u('uViewProj')") && scene.includes("fp.u('uTime')"), 'freeze beam uniforms');
  assert.ok(scene.includes('if (grow <= 0.001) continue;') && scene.includes('if (alpha <= 0.004) continue;'), 'un-grown icicles / faded shards skipped');
  assert.ok(scene.includes('freezes,') && scene.includes('iceShards,'), 'renderView accepts freezes + iceShards');

  const main = read('src/main.js');
  assert.equal((main.match(/freezes: game\.freezes/g) || []).length, 2, 'both render views receive game.freezes');
  assert.equal((main.match(/iceShards: game\.iceShards/g) || []).length, 2, 'both render views receive game.iceShards');

  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'misterfreeze') return this.fireMisterFreeze(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('fireMisterFreeze(o, d, p0, def, sourceId) {') && game.includes('updateFreezes(dt) {') && game.includes('explodeFreezeTarget(f) {') && game.includes('spawnIceShards(pos, radius, dir, kind = \'planet\') {') && game.includes('updateIceShards(dt, ctx) {'), 'game methods exist');
  assert.ok(game.includes('this.updateFreezes(dt);') && game.includes('this.updateIceShards(dt, ctx);'), 'update called each frame');
  assert.ok(game.includes('const bobY = Math.sin(this.renderTime * target.bobSpeed + target.bobPhase) * target.bobAmp;') && game.includes('target.frozen = true;'), 'hit freezes the planet at its current bob');
  assert.ok(game.includes('if (s.frozen) continue;') && game.includes('target.frozen = true;'), 'frozen ships are skipped by ship updates');
  assert.ok(game.includes('if (p.frozen) continue;') && game.includes('if (p.frozen) {'), 'frozen planets skip animation/physics updates');
  assert.ok(game.includes('const icicles = createFreezeIcicles(this.rng, radius, def.icicleCount ?? FREEZE_ICICLE_COUNT);'), 'random icicles created on hit');
  assert.ok(game.includes("misterfreeze: {\n    name: 'Mister Freeze',") || /misterfreeze:\s*\{\s*name: 'Mister Freeze'/.test(game), 'weapon definition');
  assert.ok(game.includes("{ type: 'misterfreeze', weight: 1 }"), 'powerup entry');
  assert.ok(game.includes("const palette = opts.ice ? FREEZE_ICE_PALETTE : opts.lime ? BUZZ_LIME_PALETTE : PLANET_TYPES[planet.type].palette;") && game.includes('if (this.explosions && !opts.ice)') && game.includes('if (this.debris && !opts.ice)'), 'icy planet destruction skips fireball + chunk debris');
  assert.ok(game.includes("if (opts.ice && typeof this.audio.freezeShatter === 'function') this.audio.freezeShatter();"), 'icy ship destruction uses the shatter sound');

  const audio = read('src/audio.js');
  assert.ok(audio.includes("misterfreeze: 'audio/voice/misterfreeze.wav'"), 'voice line mapping');
  assert.ok(audio.includes('misterfreeze() {') && audio.includes('freezeShatter() {'), 'synth methods');
  const shaders = read('src/shaders.js');
  assert.ok(shaders.includes('export const ICE_VS') && shaders.includes('export const ICE_FS') && shaders.includes('export const FREEZE_BEAM_VS') && shaders.includes('export const FREEZE_BEAM_FS'));

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 41 powerups');
  assert.ok(html.includes('a Mister Freeze icy beam that freezes a planet or spaceship in place, grows icicles downward from its middle to its base and then shatters it into ice shards'), 'landing copy describes Mister Freeze');
  assert.ok(html.includes('a Mister Freeze ray that freezes a target in place under growing icicles and shatters it into ice shards'), 'feature card mentions Mister Freeze');
  const readme = read('README.md');
  assert.ok(readme.includes('**Mister Freeze**') && readme.includes('FREEZE_BEAM_GROW_TIME') && readme.includes('FREEZE_ICICLE_COUNT') && readme.includes('FREEZE_DURATION') && readme.includes('buildIcicle') && readme.includes('buildIceShard') && readme.includes('ICE_VS') && readme.includes('FREEZE_BEAM_VS') && readme.includes('ice shards'), 'README documents Mister Freeze');
  assert.ok(read('package.json').includes('node tests/misterfreeze.test.mjs'), 'test script runs the Mister Freeze tests');
});

console.log(`\n${passed} Mister Freeze tests passed.`);
