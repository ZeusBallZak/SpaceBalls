// Abundance weapon tests: `node tests/abundance.test.mjs`
// A 5-second golden coin shower: gold coins with environment-map reflections
// fall from the sky, bounce off the floor and planets, collide with each other
// and pile up under gravity, then linger/fade away.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP } from '../src/game.js';
import { Effects } from '../src/effects.js';
import {
  ABUNDANCE_COLOR,
  ABUNDANCE_DURATION,
  ABUNDANCE_LINGER,
  ABUNDANCE_TOTAL,
  ABUNDANCE_FADE_TIME,
  ABUNDANCE_SPAWN_RATE,
  ABUNDANCE_MAX_COINS,
  ABUNDANCE_SKY_HEIGHT,
  ABUNDANCE_SKY_JITTER,
  ABUNDANCE_AREA_HALF_X,
  ABUNDANCE_AREA_MIN_Z,
  ABUNDANCE_AREA_MAX_Z,
  ABUNDANCE_COIN_RADIUS,
  ABUNDANCE_COIN_THICKNESS,
  ABUNDANCE_COIN_HALF_THICKNESS,
  ABUNDANCE_COIN_COLLIDER,
  ABUNDANCE_GRAVITY,
  ABUNDANCE_FLOOR_RESTITUTION,
  ABUNDANCE_PLANET_RESTITUTION,
  ABUNDANCE_COIN_RESTITUTION,
  ABUNDANCE_WALL_MIN_X,
  ABUNDANCE_WALL_MAX_X,
  ABUNDANCE_WALL_MIN_Z,
  ABUNDANCE_WALL_MAX_Z,
  abundanceAlphaAt,
  createAbundanceCoin,
  abundanceCoinModelMatrix,
} from '../src/abundance.js';
import { buildGoldCoin } from '../src/geometry.js';
import { COIN_VS, COIN_FS } from '../src/shaders.js';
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
const DT = 1 / 60;
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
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
    abundanceCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    abundance() { this.abundanceCalls++; },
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

function manualCoin(cx, cy, cz, overrides = {}) {
  const c = createAbundanceCoin(createRng(1), 0);
  Object.assign(c, {
    x: cx, y: cy, z: cz,
    vx: 0, vy: 0, vz: 0,
    rx: 0, ry: 0, rz: 0,
    wx: 0, wy: 0, wz: 0,
    ...overrides,
  });
  return c;
}

// ---------------------------------------------------------------- weapon ----
test('Abundance is a 1-ammo gold coin-shower weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.abundance;
  assert.ok(def, 'WEAPONS.abundance exists');
  assert.equal(def.name, 'Abundance');
  assert.equal(def.ammo, 1, 'one coin shower per crystal');
  assert.equal(def.cooldown, 3.0);
  assert.equal(def.duration, ABUNDANCE_DURATION);
  assert.equal(def.spawnRate, ABUNDANCE_SPAWN_RATE);
  assert.equal(def.maxCoins, ABUNDANCE_MAX_COINS);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], ABUNDANCE_COLOR[i], `crystal colour component ${i}`);
  assert.equal(ABUNDANCE_DURATION, 5.0, 'coins fall from the sky for 5 seconds');
  assert.equal(ABUNDANCE_LINGER, 4.0);
  assert.equal(ABUNDANCE_TOTAL, 9.0);
  assert.equal(ABUNDANCE_FADE_TIME, 1.0);
  assert.equal(ABUNDANCE_SPAWN_RATE, 22);
  assert.equal(ABUNDANCE_MAX_COINS, 120);
  assert.equal(ABUNDANCE_COIN_RADIUS, 0.065);
  assert.equal(ABUNDANCE_COIN_THICKNESS, 0.22);
  assert.ok(near(ABUNDANCE_COIN_HALF_THICKNESS, 0.00715, 1e-9));
  assert.equal(ABUNDANCE_COIN_COLLIDER, 0.045);
  assert.ok(ABUNDANCE_GRAVITY > 0 && ABUNDANCE_FLOOR_RESTITUTION > 0 && ABUNDANCE_PLANET_RESTITUTION > 0 && ABUNDANCE_COIN_RESTITUTION > 0);
  assert.ok(ABUNDANCE_COLOR[0] > 0.95 && ABUNDANCE_COLOR[1] > 0.6 && ABUNDANCE_COLOR[1] < 0.85 && ABUNDANCE_COLOR[2] < 0.25, 'gold crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'abundance') continue;
    const same = w.color.every((v, i) => Math.abs(v - ABUNDANCE_COLOR[i]) < 1e-9);
    assert.ok(!same, `Abundance colour differs from ${k}`);
  }

  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('abundance') > order.indexOf('cubeworld'), 'Abundance comes after Cube World');
  assert.ok(order.indexOf('abundance') < order.indexOf('annihilator'), 'Abundance comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('abundance'), 'Abundance crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');

  const { game } = makeGame(7);
  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'abundance' && guard < 150);
  assert.equal(game.weapon.type, 'abundance', 'cycleWeapon reaches Abundance');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'ooocolors', 'next weapon after Abundance is Ooo the colors');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'slowmotion', 'next weapon after Ooo the colors is Slow Motion');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'annihilator', 'next weapon after Slow Motion is the annihilator');
  assert.equal(game.cycleWeapon(-1), 'slowmotion');
  assert.equal(game.cycleWeapon(-1), 'ooocolors');
  assert.equal(game.cycleWeapon(-1), 'abundance');

  assert.equal(VOICE_LINES.abundance, 'audio/voice/abundance.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.abundance)), 'abundance.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.abundance, 'function', 'AudioFx.abundance() exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"abundance"') && script.includes('Abundance!'), 'voice generation script includes Abundance');
});

// -------------------------------------------------------------- helpers -----
test('Abundance helpers: fade alpha, deterministic coin spawns, coin model matrix, buildGoldCoin mesh and COIN_VS/FS env-mapped gold shader', () => {
  assert.equal(abundanceAlphaAt(0), 1);
  assert.equal(abundanceAlphaAt(ABUNDANCE_TOTAL - ABUNDANCE_FADE_TIME), 1);
  const mid = abundanceAlphaAt(ABUNDANCE_TOTAL - ABUNDANCE_FADE_TIME * 0.5);
  assert.ok(mid > 0 && mid < 1, 'fades during the last second');
  assert.equal(abundanceAlphaAt(ABUNDANCE_TOTAL), 0);
  assert.equal(abundanceAlphaAt(99), 0);
  assert.ok(abundanceAlphaAt(ABUNDANCE_TOTAL - 0.2) < mid, 'fade decreases monotonically');
  assert.equal(ABUNDANCE_DURATION, 5, 'the falling-from-the-sky phase lasts 5 seconds');

  const rngA = createRng(321);
  const rngB = createRng(321);
  const cA = createAbundanceCoin(rngA, 0);
  const cB = createAbundanceCoin(rngB, 0);
  assert.deepEqual(
    [cA.x, cA.y, cA.z, cA.vx, cA.vy, cA.vz, cA.rx, cA.ry, cA.rz, cA.wx, cA.wy, cA.wz, cA.seed],
    [cB.x, cB.y, cB.z, cB.vx, cB.vy, cB.vz, cB.rx, cB.ry, cB.rz, cB.wx, cB.wy, cB.wz, cB.seed],
    'deterministic from the RNG'
  );
  assert.ok(cA.x >= -ABUNDANCE_AREA_HALF_X && cA.x <= ABUNDANCE_AREA_HALF_X);
  assert.ok(cA.z >= ABUNDANCE_AREA_MIN_Z && cA.z <= ABUNDANCE_AREA_MAX_Z);
  assert.ok(cA.y >= ABUNDANCE_SKY_HEIGHT && cA.y <= ABUNDANCE_SKY_HEIGHT + ABUNDANCE_SKY_JITTER, 'spawns above the room (from the sky)');
  assert.ok(cA.y > 2.7, 'spawns above the ceiling');
  assert.ok(cA.vy < 0, 'initially moving downward');
  assert.ok(Math.abs(cA.wx) + Math.abs(cA.wy) + Math.abs(cA.wz) > 0, 'spawns tumbling');
  assert.equal(cA.radius, ABUNDANCE_COIN_RADIUS);
  assert.equal(cA.colliderR, ABUNDANCE_COIN_COLLIDER);
  assert.ok(near(cA.halfThickness, ABUNDANCE_COIN_HALF_THICKNESS, 1e-12));
  // varied spawns
  const wideRng = createRng(999);
  const many = Array.from({ length: 20 }, () => createAbundanceCoin(wideRng, 0));
  assert.ok(new Set(many.map((c) => c.x.toFixed(2))).size > 10, 'coins fall over a wide area');
  assert.ok(many.some((c) => c.z < -2) && many.some((c) => c.z > 0), 'coins cover the whole room footprint');

  const mat = abundanceCoinModelMatrix({ x: 1, y: 2, z: 3, ry: 0, rx: 0, rz: 0, radius: 0.065 });
  const origin = applyM4(mat, [0, 0, 0]);
  assert.ok(near(origin[0], 1, 1e-6) && near(origin[1], 2, 1e-6) && near(origin[2], 3, 1e-6));
  const unit = applyM4(mat, [1, 0, 0]);
  assert.ok(near(Math.hypot(unit[0] - 1, unit[1] - 2, unit[2] - 3), 0.065, 1e-6), 'unit coin radius scaled by radius');
  const up = applyM4(mat, [0, 1, 0]);
  assert.ok(near(Math.hypot(up[0] - 1, up[1] - 2, up[2] - 3), 0.065, 1e-6));

  const coin = buildGoldCoin();
  assert.equal(coin.count, 480, '20-segment beveled coin = 480 vertices');
  assert.equal(coin.positions.length, coin.count * 3);
  assert.equal(coin.normals.length, coin.count * 3);
  let minY = Infinity, maxY = -Infinity, maxXZ = 0, topN = 0, botN = 0, rimN = 0;
  for (let i = 0; i < coin.count; i++) {
    const x = coin.positions[i * 3], y = coin.positions[i * 3 + 1], z = coin.positions[i * 3 + 2];
    const nx = coin.normals[i * 3], ny = coin.normals[i * 3 + 1], nz = coin.normals[i * 3 + 2];
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    maxXZ = Math.max(maxXZ, Math.hypot(x, z));
    assert.ok(near(Math.hypot(nx, ny, nz), 1, 1e-5), 'unit normal');
    if (ny > 0.99) topN++;
    if (ny < -0.99) botN++;
    if (Math.abs(ny) < 0.01) rimN++;
  }
  assert.ok(near(minY, -0.11, 1e-6) && near(maxY, 0.11, 1e-6), 'coin thickness ±0.11 local units');
  assert.ok(near(maxXZ, 1, 1e-6), 'unit radius');
  assert.ok(topN > 40 && botN > 40 && rimN > 60, 'flat faces + radial rim/bevels');
  assert.deepEqual(buildGoldCoin(), coin, 'deterministic gold coin mesh');

  assert.ok(COIN_VS.includes('layout(location = 0) in vec3 aPosition;') && COIN_VS.includes('layout(location = 1) in vec3 aNormal;'));
  assert.ok(COIN_VS.includes('uniform mat4 uModel;') && COIN_VS.includes('uniform mat4 uViewProj;'));
  assert.ok(COIN_FS.includes('uniform vec3 uCamPos;') && COIN_FS.includes('uniform sampler2D uEnvMap;') && COIN_FS.includes('uniform float uTime;') && COIN_FS.includes('uniform float uAlpha;') && COIN_FS.includes('uniform float uSeed;'));
  assert.ok(COIN_FS.includes('vec2 dirToEquirect(vec3 d)') && COIN_FS.includes('vec3 R = reflect(-V, Np);') && COIN_FS.includes('vec3 env = texture(uEnvMap, dirToEquirect(R)).rgb;'), 'environment-map reflection');
  assert.ok(COIN_FS.includes('float rim = smoothstep(0.82, 0.86, r)') && COIN_FS.includes('float starR = 0.40 + 0.13 * cos(5.0 * ang);') && COIN_FS.includes('vec3 gold = vec3(1.0, 0.72, 0.18);'), 'embossed gold coin relief');
  assert.ok(COIN_FS.includes('outColor = vec4(col, uAlpha);'));
  const shaderCheck = fs.readFileSync(path.join(root, 'tests/shader-check.html'), 'utf8');
  assert.ok(shaderCheck.includes('COIN_VS') && shaderCheck.includes('COIN_FS') && shaderCheck.includes("check('abundance-coin'"), 'shader-check compiles abundance-coin');
});

// ------------------------------------------------------------- audio --------
test('AudioFx.abundance (six sparkling coin-clink triangle notes + band-passed coin-rain shimmer) synthesizes safely', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.abundance(), undefined, 'safe no-op without an audio context');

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
  s.fx.abundance();
  assert.equal(s.started.filter((k) => k === 'osc').length, 6, 'six bright coin-clink notes');
  assert.equal(s.started.filter((k) => k === 'noise').length, 1, 'one coin-rain shimmer');
  assert.ok(s.oscInfo.every((o) => o.type === 'triangle'), 'glassy triangle clinks');
  assert.ok(s.filterInfo.some((f) => f.type === 'bandpass'), 'band-passed shimmer');

  const s2 = makeStub(false);
  s2.fx.abundance();
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no noise voices without a noise buffer');
  assert.equal(s2.started.filter((k) => k === 'osc').length, 6);

  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.abundance();
  assert.equal(s3.started.length, 0, 'muted = silent');

  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.abundance(), undefined);
});

// ------------------------------------------------------ full coin shower ----
test('firing Abundance: gold coins rain from the sky for 5 seconds, bounce off the floor, pile up and settle, then fade away; harmless and capped', () => {
  const { game, audio, debris, explosions } = makeGame(911);
  game.reset();
  game.setStars([]);
  game.update(DT, CTX);
  game.setWeapon('abundance');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'abundance');
  assert.equal(info.name, 'Abundance');
  assert.equal(info.ammo, 1);
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'abundance');
  assert.equal(audio.abundanceCalls, 1, 'coin shower sound');
  assert.equal(audio.shoots, 0);
  assert.equal(game.weapon.type, 'blaster', 'one-shot weapon reverts to the blaster');
  const a = game.abundance;
  assert.ok(a, 'abundance event created');
  assert.equal(a.age, 0);
  assert.equal(a.floorY, 0);
  assert.equal(a.duration, 5);
  assert.equal(a.spawnRate, 22);
  assert.equal(a.maxCoins, 120);
  assert.equal(a.coins.length, 0);
  assert.equal(a.alpha, 1);

  // run through the 5-second shower in 1/60 s frames
  let t = 0;
  let maxCount = 0;
  let spawnedAt5 = -1;
  let coinsAt5 = -1;
  let maxSpawnedAfter5 = 0;
  const halfT = ABUNDANCE_COIN_HALF_THICKNESS;
  let sawAirCoin = false;
  let sawFloorCoin = false;
  let spawnedFloorCount = 0;
  while (t < 5.0) {
    game.update(DT, CTX);
    t += DT;
    const st = game.abundance;
    assert.ok(st, 'shower is active during the first 5 seconds');
    maxCount = Math.max(maxCount, st.coins.length);
    assert.ok(st.coins.length <= ABUNDANCE_MAX_COINS, 'coin cap is respected');
    for (const c of st.coins) {
      assert.ok(Number.isFinite(c.x + c.y + c.z + c.vx + c.vy + c.vz + c.rx + c.ry + c.rz), 'finite coin state');
      assert.ok(c.y >= halfT - 1e-6, `no coin sinks through the floor (y=${c.y})`);
      if (c.y > 0.6) sawAirCoin = true;
      if (c.y <= halfT + 1e-5) sawFloorCoin = true;
    }
  }
  const st5 = game.abundance;
  spawnedAt5 = st5.spawned;
  coinsAt5 = st5.coins.length;
  assert.ok(spawnedAt5 >= 100 && spawnedAt5 <= ABUNDANCE_MAX_COINS, `coins spawned for 5 s at ~22/s (${spawnedAt5})`);
  assert.equal(coinsAt5, spawnedAt5, 'all spawned coins live under the cap');
  assert.ok(maxCount <= 120);
  assert.equal(sawAirCoin, true, 'coins fall from above');
  assert.equal(sawFloorCoin, true, 'coins land on the floor');

  // just after 5 s: no more coins spawn, but existing coins keep falling/piling
  for (let i = 0; i < 30; i++) { game.update(DT, CTX); t += DT; }
  assert.ok(game.abundance, 'event lingers after the 5 s shower');
  assert.equal(game.abundance.spawned, spawnedAt5, 'spawning stops after 5 seconds');
  assert.ok(game.abundance.age > 5.4 && game.abundance.age < 5.6);
  maxSpawnedAfter5 = game.abundance.spawned;

  // by ~6.5 s most coins have landed and some are still settling in a pile
  while (t < 6.5) {
    game.update(DT, CTX);
    t += DT;
    assert.equal(game.abundance.spawned, spawnedAt5, 'still no spawning after 5 s');
    for (const c of game.abundance.coins) assert.ok(c.y >= halfT - 1e-6, 'never below the floor');
  }
  assert.equal(maxCount, coinsAt5);
  assert.equal(maxSpawnedAfter5, spawnedAt5);
  const coins65 = game.abundance.coins;
  spawnedFloorCount = coins65.filter((c) => c.y <= halfT + 0.03).length;
  assert.ok(spawnedFloorCount >= 55, `most coins landed on the floor by 6.5 s (${spawnedFloorCount}/${coins65.length})`);
  const stackedOrBouncing = coins65.filter((c) => c.y > halfT + 0.02).length;
  assert.ok(stackedOrBouncing >= 1, 'some coins are still in the air or stacked on others');
  let minPairDist = Infinity;
  for (let i = 0; i < coins65.length; i++) {
    for (let j = i + 1; j < coins65.length; j++) {
      const d = Math.hypot(coins65[i].x - coins65[j].x, coins65[i].y - coins65[j].y, coins65[i].z - coins65[j].z);
      if (d < minPairDist) minPairDist = d;
    }
  }
  assert.ok(minPairDist > ABUNDANCE_COIN_COLLIDER, `coins do not collapse onto the same point (min pair dist ${minPairDist.toFixed(3)} m)`);

  // fade-out during the final second, then the event ends cleanly
  while (t < ABUNDANCE_TOTAL - ABUNDANCE_FADE_TIME * 0.5) { game.update(DT, CTX); t += DT; }
  assert.ok(game.abundance, 'still active mid-fade');
  assert.ok(game.abundance.alpha > 0.2 && game.abundance.alpha < 0.8, `pile fades out at the end (alpha ${game.abundance.alpha.toFixed(2)})`);
  while (t < ABUNDANCE_TOTAL + 0.1) { game.update(DT, CTX); t += DT; }
  assert.equal(game.abundance, null, 'event removed after the linger/fade');
  assert.equal(game.score, 0, 'harmless: no score');
  assert.equal(game.destroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(audio.abundanceCalls, 1);
});

// ------------------------------------------------- floor/planet physics ----
test('coin physics: floor bounce + settling, planet bounce without damage, coin-on-coin collision (piling)', () => {
  const { game, audio } = makeGame(512);
  game.reset();
  game.setStars([]);
  game.update(DT, CTX);

  // --- floor bounce and settle (no planets) ---
  game.setWeapon('abundance');
  game.fire(RAY, 'test');
  let a = game.abundance;
  assert.equal(ABUNDANCE_FLOOR_RESTITUTION > 0, true);
  a.spawnRate = 0; // stop automatic spawning so only our test coin moves
  a.coins = [manualCoin(0, 1.0, 0)];
  const c = a.coins[0];
  let bounced = false;
  let minY = Infinity;
  let hitFloor = false;
  for (let i = 0; i < 180; i++) {
    game.update(DT, CTX);
    minY = Math.min(minY, c.y);
    if (c.y <= ABUNDANCE_COIN_HALF_THICKNESS + 1e-4) hitFloor = true;
    if (hitFloor && c.vy > 0.2) bounced = true;
    if (a.coins.length === 0) break;
    if (!game.abundance) break;
  }
  assert.equal(hitFloor, true, 'coin reached the floor');
  assert.equal(bounced, true, 'coin bounced off the floor (positive vy after impact)');
  assert.ok(minY >= ABUNDANCE_COIN_HALF_THICKNESS - 1e-6, 'never sinks through the floor');
  assert.ok(near(c.y, ABUNDANCE_COIN_HALF_THICKNESS, 1e-4), `coin settles flat on the floor (y=${c.y.toFixed(4)})`);
  assert.ok(Math.abs(c.vy) < 1e-6, 'vertical velocity settles to zero');
  assert.ok(Math.abs(c.vx) < 1e-6 && Math.abs(c.vz) < 1e-6, 'horizontal velocity settles to zero');
  assert.ok(near(c.rx / Math.PI, Math.round(c.rx / Math.PI), 1e-3) && near(c.rz / Math.PI, Math.round(c.rz / Math.PI), 1e-3), 'landed coin lies flat (tilt settles to a multiple of π)');
  assert.equal(a.coins.length, 1);
  assert.equal(game.score, 0);

  // --- bounce off a planet (no damage) ---
  game.reset();
  game.setStars([]);
  const P = addPlanet(game, 0, 1.2, -2.0, 0.25);
  game.update(DT, CTX);
  game.setWeapon('abundance');
  game.fire(RAY, 'test');
  a = game.abundance;
  a.spawnRate = 0;
  const pc = manualCoin(0, 2.2, -2.0);
  a.coins = [pc];
  let planetBounce = false;
  let minPlanetDist = Infinity;
  let everNearPlanet = false;
  const minAllowed = 0.25 + ABUNDANCE_COIN_COLLIDER;
  for (let i = 0; i < 100; i++) {
    game.update(DT, CTX);
    if (!game.abundance) break;
    const d = Math.hypot(pc.x - P.x, pc.y - P.y, pc.z - P.z);
    minPlanetDist = Math.min(minPlanetDist, d);
    if (pc.y < 1.65) everNearPlanet = true;
    if (everNearPlanet && pc.vy > 0.25) planetBounce = true;
    assert.ok(d >= minAllowed - 0.025, `coin never penetrates the planet (dist ${d.toFixed(3)} m, min ${minAllowed.toFixed(3)})`);
  }
  assert.equal(everNearPlanet, true, 'coin fell down to the planet');
  assert.equal(planetBounce, true, 'coin bounced upward off the planet');
  assert.ok(minPlanetDist >= minAllowed - 0.025);
  assert.equal(P.hp, PLANET_HP, 'planet takes no damage from coins');
  assert.equal(P.cubeWorld, null);
  assert.equal(game.planets.includes(P), true);
  assert.equal(game.score, 0);
  assert.equal(audio.explosions, 0);

  // --- coin-on-coin collision: a falling coin does not pass through a landed one ---
  game.reset();
  game.setStars([]);
  game.update(DT, CTX);
  game.setWeapon('abundance');
  game.fire(RAY, 'test');
  a = game.abundance;
  a.spawnRate = 0;
  const lower = manualCoin(0.2, ABUNDANCE_COIN_HALF_THICKNESS, 0.1);
  const upper = manualCoin(0.2, 0.34, 0.1);
  a.coins = [lower, upper];
  let minCoinDist = Infinity;
  for (let i = 0; i < 120; i++) {
    game.update(DT, CTX);
    if (!game.abundance) break;
    const d = Math.hypot(upper.x - lower.x, upper.y - lower.y, upper.z - lower.z);
    minCoinDist = Math.min(minCoinDist, d);
    assert.ok(lower.y >= ABUNDANCE_COIN_HALF_THICKNESS - 1e-6, 'lower coin stays on/above the floor');
    assert.ok(upper.y >= ABUNDANCE_COIN_HALF_THICKNESS - 1e-6, 'upper coin stays above the floor');
  }
  assert.ok(minCoinDist >= 2 * ABUNDANCE_COIN_COLLIDER - 0.03, `coins collide instead of passing through each other (min dist ${minCoinDist.toFixed(3)} m)`);
  const finalDist = Math.hypot(upper.x - lower.x, upper.y - lower.y, upper.z - lower.z);
  assert.ok(finalDist >= 2 * ABUNDANCE_COIN_COLLIDER - 0.02, `coins remain separated (${finalDist.toFixed(3)} m)`);
  assert.ok(ABUNDANCE_COIN_RESTITUTION > 0 && ABUNDANCE_PLANET_RESTITUTION > ABUNDANCE_COIN_RESTITUTION);
  assert.ok(ABUNDANCE_WALL_MIN_X < -2 && ABUNDANCE_WALL_MAX_X > 2 && ABUNDANCE_WALL_MIN_Z < -3 && ABUNDANCE_WALL_MAX_Z > 2, 'room walls bound the coin pile');
});

// -------------------------------------------------------------- wiring ------
test('wiring: scene builds the env-mapped gold coin mesh + draw pass, main passes abundance to both views, landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildGoldCoin') && scene.includes('this.coinMesh = makeIceMesh(buildGoldCoin());'), 'coin mesh built');
  assert.ok(scene.includes("createProgram(gl, COIN_VS, COIN_FS, 'abundance-coin')") && scene.includes('this.coinProg'), 'coin program compiled');
  assert.ok(scene.includes('abundanceCoinModelMatrix(c)') && scene.includes("cp.u('uModel')") && scene.includes("cp.u('uSeed')") && scene.includes("cp.u('uAlpha')") && scene.includes("cp.u('uTime')"), 'coin draw pass uses model matrix + uniforms');
  assert.ok(scene.includes('this.envTex') && scene.includes("gl.uniform1i(cp.u('uEnvMap'), 0)") && scene.includes("cp.u('uEnvMap')"), 'environment map bound for gold reflections');
  assert.ok(scene.includes('abundance,') && scene.includes('abundance && abundance.coins && abundance.coins.length > 0 && this.coinMesh'), 'renderView accepts abundance and draws coins');

  const main = read('src/main.js');
  assert.equal((main.match(/abundance: game\.abundance/g) || []).length, 2, 'both render views receive game.abundance');

  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'abundance') return this.fireAbundance(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('fireAbundance(o, d, p0, def, sourceId) {') && game.includes('updateAbundance(dt, ctx) {'), 'Abundance methods');
  assert.ok(game.includes('this.updateAbundance(dt, ctx);') && game.includes('this.abundance = null;'), 'update + reset');
  assert.ok(game.includes('c.spawned++') && game.includes('if (a.age <= a.duration && a.coins.length < a.maxCoins)'), 'spawns only during the 5 s window under the cap');
  assert.ok(game.includes('ABUNDANCE_PLANET_RESTITUTION') && game.includes('ABUNDANCE_COIN_RESTITUTION') && game.includes('ABUNDANCE_WALL_RESTITUTION'), 'planet/coin/wall collisions wired');
  assert.ok(game.includes("abundance: {\n    name: 'Abundance',") || /abundance:\s*\{\s*name: 'Abundance'/.test(game), 'weapon definition');
  assert.ok(game.includes("{ type: 'abundance', weight: 1 }"), 'powerup entry');

  const audio = read('src/audio.js');
  assert.ok(audio.includes("abundance: 'audio/voice/abundance.wav'"), 'voice line mapping');
  assert.ok(audio.includes('abundance() {'), 'synth method');
  const shaders = read('src/shaders.js');
  assert.ok(shaders.includes('export const COIN_VS') && shaders.includes('export const COIN_FS') && shaders.includes('uniform sampler2D uEnvMap;'));

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 41 powerups');
  assert.ok(html.includes('an Abundance shower of gold coins with environment-map reflections that rain from the sky for 5 seconds, bounce off planets and pile up on the floor'), 'landing copy describes Abundance');
  assert.ok(html.includes('an Abundance gold-coin shower that piles up on the floor and bounces off planets'), 'feature card mentions Abundance');

  const readme = read('README.md');
  assert.ok(readme.includes('**Abundance**') && readme.includes('ABUNDANCE_DURATION = 5.0') && readme.includes('ABUNDANCE_SPAWN_RATE') && readme.includes('ABUNDANCE_MAX_COINS') && readme.includes('ABUNDANCE_LINGER') && readme.includes('buildGoldCoin') && readme.includes('COIN_VS') && readme.includes('COIN_FS') && readme.includes('uEnvMap'), 'README documents Abundance');
  assert.ok(read('package.json').includes('node tests/abundance.test.mjs'), 'test script runs the Abundance tests');
});

console.log(`\n${passed} Abundance tests passed.`);
