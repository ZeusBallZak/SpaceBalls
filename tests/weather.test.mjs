// Flood / Snow / Rain "weather weapons" tests: `node tests/weather.test.mjs`
// None of these are real weapons: Flood fills the bottom half of the room with
// animated 3D ocean water that later subsides into the floor; Snow slowly
// falls over the whole room for 20 seconds; Rain falls from the sky for 20 s.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP } from '../src/game.js';
import { Effects } from '../src/effects.js';
import {
  FLOOD_COLOR,
  FLOOD_DEPTH,
  FLOOD_START_DEPTH,
  FLOOD_RISE_TIME,
  FLOOD_HOLD_TIME,
  FLOOD_FALL_TIME,
  FLOOD_TOTAL,
  FLOOD_FADE_IN,
  FLOOD_PEAK_ALPHA,
  FLOOD_PLANE_WIDTH,
  FLOOD_PLANE_DEPTH,
  FLOOD_PLANE_CENTER_Z,
  FLOOD_GRID_X,
  FLOOD_GRID_Z,
  floodDepthAt,
  floodAlphaAt,
  floodPhaseAt,
  SNOW_COLOR,
  SNOW_DURATION,
  SNOW_EMIT_END,
  SNOW_FLAKES_MAX,
  SNOW_SPAWN_RATE,
  SNOW_PREWARM,
  SNOW_FALL_SPEED_MIN,
  SNOW_FALL_SPEED_MAX,
  SNOW_SIZE_MIN,
  SNOW_SIZE_MAX,
  SNOW_LIFE_MIN,
  SNOW_LIFE_MAX,
  RAIN_COLOR,
  RAIN_DURATION,
  RAIN_EMIT_END,
  RAIN_DROPS_MAX,
  RAIN_SPAWN_RATE,
  RAIN_PREWARM,
  RAIN_SPEED_MIN,
  RAIN_SPEED_MAX,
  RAIN_LENGTH_MIN,
  RAIN_LENGTH_MAX,
  RAIN_WIDTH_MIN,
  RAIN_WIDTH_MAX,
  RAIN_LIFE_MIN,
  RAIN_LIFE_MAX,
  WEATHER_ROOM_MIN_X,
  WEATHER_ROOM_MAX_X,
  WEATHER_ROOM_MIN_Z,
  WEATHER_ROOM_MAX_Z,
  WEATHER_ROOM_TOP,
  STORM_DURATION,
  STORM_FADE_IN,
  STORM_FADE_OUT,
  stormIntensity,
} from '../src/weather.js';
import { buildWaterSurface } from '../src/geometry.js';
import { WATER_VS, WATER_FS, SNOW_VS, SNOW_FS, RAIN_VS, RAIN_FS } from '../src/shaders.js';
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
    floodSound: 0, snowSound: 0, rainSound: 0, shoots: 0, explosions: 0, hits: 0, pickups: 0,
    flood() { this.floodSound++; },
    snow() { this.snowSound++; },
    rain() { this.rainSound++; },
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    hit() { this.hits++; },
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

function addShip(game, x = 0, y = 1.6, z = -1.5) {
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true);
  const ship = game.ships[game.ships.length - 1];
  ship.startX = x; ship.startY = y; ship.startZ = z;
  ship.x = x; ship.y = y; ship.z = z;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  return ship;
}

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

// ---------------------------------------------------------------- weapons ---
test('Flood, Snow and Rain are 1-ammo harmless weather weapons with equal spawn weight, cycle slots and their own voice lines', () => {
  for (const [key, name, cooldown, color] of [
    ['flood', 'Flood', 1.5, FLOOD_COLOR],
    ['snow', 'Snow', 1.0, SNOW_COLOR],
    ['rain', 'Rain', 1.0, RAIN_COLOR],
  ]) {
    const def = WEAPONS[key];
    assert.ok(def, `WEAPONS.${key} exists`);
    assert.equal(def.name, name);
    assert.equal(def.ammo, 1, `${name}: one crystal = one weather event`);
    assert.equal(def.cooldown, cooldown);
    for (let i = 0; i < 3; i++) assert.equal(def.color[i], color[i], `${name} crystal colour ${i}`);
    for (const [k, w] of Object.entries(WEAPONS)) {
      if (k === key) continue;
      const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
      assert.ok(!same, `${name} colour differs from ${k}`);
    }
    assert.equal(VOICE_LINES[key], `audio/voice/${key}.wav`);
    assert.ok(fs.existsSync(path.join(root, VOICE_LINES[key])), `${key}.wav voice line exists`);
    assert.equal(typeof AudioFx.prototype[key], 'function', `AudioFx.${key}() exists`);
  }
  assert.equal(WEAPONS.flood.riseTime, FLOOD_RISE_TIME);
  assert.equal(WEAPONS.flood.holdTime, FLOOD_HOLD_TIME);
  assert.equal(WEAPONS.flood.fallTime, FLOOD_FALL_TIME);
  assert.equal(WEAPONS.flood.depth, FLOOD_DEPTH);
  assert.equal(WEAPONS.snow.duration, 20);
  assert.equal(WEAPONS.rain.duration, 20);
  assert.equal(WEAPONS.snow.flakesMax, SNOW_FLAKES_MAX);
  assert.equal(WEAPONS.rain.dropsMax, RAIN_DROPS_MAX);
  // distinct weather palettes: deep ocean blue, frost white, slate storm blue
  assert.ok(FLOOD_COLOR[2] > FLOOD_COLOR[0] * 4 && FLOOD_COLOR[1] < 0.4, 'Flood crystal is deep ocean blue');
  assert.ok(SNOW_COLOR[0] > 0.9 && SNOW_COLOR[2] >= SNOW_COLOR[0], 'Snow crystal is frost white');
  assert.ok(RAIN_COLOR[2] > RAIN_COLOR[1] && RAIN_COLOR[1] > RAIN_COLOR[0] && RAIN_COLOR[0] > 0.2, 'Rain crystal is slate blue');

  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('flood') > order.indexOf('boomerang'), 'Flood after Boomerang');
  assert.ok(order.indexOf('snow') === order.indexOf('flood') + 1, 'Snow after Flood');
  assert.ok(order.indexOf('rain') === order.indexOf('snow') + 1, 'Rain after Snow');
  assert.ok(order.indexOf('rain') < order.indexOf('annihilator'), 'weather weapons before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  for (const k of ['flood', 'snow', 'rain']) assert.ok(types.includes(k), `${k} crystal can spawn`);
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(9);
  const picks = {};
  for (let i = 0; i < 6600; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/6600)`);
  for (const k of ['flood', 'snow', 'rain']) {
    assert.ok(Math.abs(picks[k] / 6600 - 1 / 155) < 0.02, `${k} pick rate ~1/155 (${picks[k]}/6600)`);
  }
  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'flood' && guard < 150);
  assert.equal(game.weapon.type, 'flood', 'cycleWeapon reaches Flood');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'snow', 'next is Snow');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'rain', 'next is Rain');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'kitty', 'next is Kitty');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'roodooken', 'next is Roodooken');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'comeoverhere', 'next is Come Over Here');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'wind', 'next is Wind');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'rift', 'next is Rift');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'spin', 'next is Spin');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'dance', 'next weapon after Spin is Dance');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'ascension', 'next weapon after Dance is Ascension');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'sakura', 'next weapon after Ascension is Sakura');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'disco', 'next weapon after Sakura is Disco');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'glitch', 'next weapon after Disco is Glitch');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.cycleWeapon(), 'misterfreeze', 'next weapon after Glitch is Mister Freeze');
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
  assert.equal(game.cycleWeapon(), 'annihilator', 'next after Slow Motion is the annihilator');
});

// ------------------------------------------------------------- flood math ---
test('flood timing: rises out of the floor to half the room, holds, then subsides back below the floor and disappears', () => {
  assert.equal(FLOOD_DEPTH, 1.35, 'peak water depth = bottom half of a 2.7 m room');
  assert.ok(FLOOD_START_DEPTH < 0 && FLOOD_START_DEPTH > -0.3, 'starts below the floor');
  assert.equal(FLOOD_RISE_TIME, 2.6);
  assert.equal(FLOOD_HOLD_TIME, 8.0);
  assert.equal(FLOOD_FALL_TIME, 3.0);
  assert.ok(near(FLOOD_TOTAL, 13.6), 'total 13.6 s');
  assert.equal(FLOOD_FADE_IN, 0.6);
  assert.ok(FLOOD_PEAK_ALPHA > 0.55 && FLOOD_PEAK_ALPHA < 0.85, 'semi-transparent peak water alpha');

  assert.equal(floodDepthAt(-1), FLOOD_START_DEPTH);
  assert.equal(floodDepthAt(0), FLOOD_START_DEPTH);
  // smooth ease-in-out rise
  const halfRise = floodDepthAt(FLOOD_RISE_TIME / 2);
  assert.ok(near(halfRise, (FLOOD_START_DEPTH + FLOOD_DEPTH) / 2, 1e-9), 'halfway through the rise = half depth');
  const q = floodDepthAt(FLOOD_RISE_TIME / 4);
  assert.ok(q > FLOOD_START_DEPTH && q < halfRise, 'smoothstep ease-in at quarter rise');
  assert.ok(near(floodDepthAt(FLOOD_RISE_TIME), FLOOD_DEPTH, 1e-9), 'peak depth reached at the end of the rise');
  for (const t of [2.6, 4, 6, 8, 10.6 - 1e-6]) assert.ok(near(floodDepthAt(t), FLOOD_DEPTH, 1e-6), `hold at peak depth at ${t}s`);
  const halfFall = floodDepthAt(FLOOD_RISE_TIME + FLOOD_HOLD_TIME + FLOOD_FALL_TIME / 2);
  assert.ok(near(halfFall, (FLOOD_DEPTH + FLOOD_START_DEPTH) / 2, 1e-6), 'halfway through subsiding = half depth');
  assert.ok(near(floodDepthAt(FLOOD_TOTAL - 1e-6), FLOOD_START_DEPTH, 1e-4), 'back below the floor at the end');
  assert.equal(floodDepthAt(FLOOD_TOTAL), FLOOD_START_DEPTH);
  assert.equal(floodDepthAt(FLOOD_TOTAL + 5), FLOOD_START_DEPTH);
  // monotonic rise -> hold -> fall
  let prev = FLOOD_START_DEPTH;
  for (let t = 0; t <= FLOOD_RISE_TIME + 1e-9; t += 0.05) {
    const d = floodDepthAt(t);
    assert.ok(d >= prev - 1e-9, `rise monotonic at ${t.toFixed(2)}s`);
    prev = d;
  }
  for (let t = FLOOD_RISE_TIME + FLOOD_HOLD_TIME; t <= FLOOD_TOTAL + 1e-9; t += 0.05) {
    const d = floodDepthAt(t);
    assert.ok(d <= prev + 1e-9, `subside monotonic at ${t.toFixed(2)}s`);
    prev = d;
  }

  assert.equal(floodAlphaAt(-1), 0);
  assert.equal(floodAlphaAt(0), 0);
  assert.ok(floodAlphaAt(FLOOD_FADE_IN / 2) > 0.4 && floodAlphaAt(FLOOD_FADE_IN / 2) < 0.6, 'fades in smoothly');
  assert.equal(floodAlphaAt(FLOOD_FADE_IN), 1);
  for (const t of [1, 2.6, 5, 10.6]) assert.equal(floodAlphaAt(t), 1, `full alpha at ${t}s`);
  assert.ok(floodAlphaAt(FLOOD_RISE_TIME + FLOOD_HOLD_TIME + FLOOD_FALL_TIME / 2) > 0.4 && floodAlphaAt(FLOOD_RISE_TIME + FLOOD_HOLD_TIME + FLOOD_FALL_TIME / 2) < 0.6, 'fades out while subsiding');
  assert.equal(floodAlphaAt(FLOOD_TOTAL), 0);
  assert.equal(floodAlphaAt(FLOOD_TOTAL + 3), 0);

  assert.equal(floodPhaseAt(0.5), 'rising');
  assert.equal(floodPhaseAt(FLOOD_RISE_TIME - 0.01), 'rising');
  assert.equal(floodPhaseAt(FLOOD_RISE_TIME), 'holding');
  assert.equal(floodPhaseAt(FLOOD_RISE_TIME + FLOOD_HOLD_TIME), 'holding');
  assert.equal(floodPhaseAt(FLOOD_RISE_TIME + FLOOD_HOLD_TIME + 0.01), 'subsiding');
  assert.equal(floodPhaseAt(FLOOD_TOTAL - 0.01), 'subsiding');
  assert.equal(floodPhaseAt(FLOOD_TOTAL), 'done');
});

// ------------------------------------------------------------- storm math ---
test('Snow and Rain both last exactly 20 seconds with a smooth fade-in and fade-out', () => {
  assert.equal(SNOW_DURATION, 20);
  assert.equal(RAIN_DURATION, 20);
  assert.equal(STORM_DURATION, 20);
  assert.ok(SNOW_EMIT_END < SNOW_DURATION && SNOW_EMIT_END > SNOW_DURATION - 2, 'snow stops emitting just before the 20 s end');
  assert.ok(RAIN_EMIT_END < RAIN_DURATION && RAIN_EMIT_END > RAIN_DURATION - 1.5, 'rain stops emitting just before the 20 s end');
  assert.equal(STORM_FADE_IN, 0.7);
  assert.equal(STORM_FADE_OUT, 1.3);
  assert.equal(stormIntensity(0, 20), 0);
  assert.equal(stormIntensity(-1, 20), 0);
  const halfIn = stormIntensity(STORM_FADE_IN / 2, 20);
  assert.ok(halfIn > 0.4 && halfIn < 0.6, `halfway through fade-in ~0.5 (${halfIn})`);
  for (const t of [0.7, 1, 5, 10, 15, 18.7]) assert.equal(stormIntensity(t, 20), 1, `full strength at ${t}s`);
  const halfOut = stormIntensity(20 - STORM_FADE_OUT / 2, 20);
  assert.ok(halfOut > 0.4 && halfOut < 0.6, `halfway through fade-out ~0.5 (${halfOut})`);
  assert.equal(stormIntensity(20, 20), 0, 'off at exactly 20 s');
  assert.equal(stormIntensity(21, 20), 0);
  assert.equal(stormIntensity(2.5, 5), 1, 'custom duration works too');
  assert.equal(stormIntensity(5, 5), 0);
});

// ------------------------------------------------------ geometry + shaders --
test('flood water grid + animated ocean/snow/rain shaders cover the room with glossy semi-transparent water', () => {
  const w = buildWaterSurface({
    width: FLOOD_PLANE_WIDTH, depth: FLOOD_PLANE_DEPTH,
    segX: FLOOD_GRID_X, segZ: FLOOD_GRID_Z, centerX: 0, centerZ: FLOOD_PLANE_CENTER_Z,
  });
  const cols = FLOOD_GRID_X + 1, rows = FLOOD_GRID_Z + 1;
  assert.equal(w.vertexCount, cols * rows);
  assert.equal(w.positions.length, cols * rows * 3);
  assert.equal(w.indices.length, FLOOD_GRID_X * FLOOD_GRID_Z * 6);
  assert.equal(w.count, w.indices.length);
  assert.ok(cols * rows < 65535, 'fits in 16-bit indices');
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < w.vertexCount; i++) {
    const x = w.positions[i * 3], y = w.positions[i * 3 + 1], z = w.positions[i * 3 + 2];
    assert.equal(y, 0, 'flat source grid; waves are displaced in the vertex shader');
    assert.ok(Number.isFinite(x + z));
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }
  assert.ok(minX <= -3.5 && maxX >= 3.5, `covers the room width (${minX}..${maxX})`);
  assert.ok(minZ <= -4.4 && maxZ >= 3.0, `covers the room depth (${minZ}..${maxZ})`);
  for (const idx of w.indices) assert.ok(idx < w.vertexCount, 'valid index');
  assert.ok(FLOOD_GRID_X >= 64 && FLOOD_GRID_Z >= 64, 'densely tessellated for 3D wave displacement');

  // WATER_VS: travelling wave displacement + derived wave normals + level/time uniforms
  assert.ok(WATER_VS.includes('float waveHeight(vec2 p, float t)') && WATER_VS.includes('sin(dot(p, vec2(3.1, 1.4))'), '3D sine wave trains');
  assert.ok((WATER_VS.match(/sin\(dot\(p,/g) || []).length >= 3, 'multiple wave directions');
  assert.ok(WATER_VS.includes('uniform float uTime') && WATER_VS.includes('uniform float uLevel') && WATER_VS.includes('uViewProj'));
  assert.ok(WATER_VS.includes('vNormal = normalize(vec3(-hx / (2.0 * e), 1.0, -hz / (2.0 * e)))'), 'wave normals from the animated height field');
  assert.ok(WATER_VS.includes('uLevel + h'), 'water level applied to vertices');

  // WATER_FS: semi-transparent, glossy, foam, floor clipping, premultiplied alpha
  assert.ok(WATER_FS.includes('if (vWorldPos.y < uFloorY - 0.002) discard;'), 'sinks into / emerges from the real floor');
  assert.ok(WATER_FS.includes('uniform float uAlpha') && WATER_FS.includes('uniform float uFloorY') && WATER_FS.includes('uniform vec3 uCamPos'));
  assert.ok(WATER_FS.includes('fres = pow(1.0 - ndv, 3.0)') && WATER_FS.includes('skyRefl'), 'sky fresnel reflection');
  assert.ok(WATER_FS.includes('spec = pow(max(dot(N, H), 0.0), 110.0)') && WATER_FS.includes('glint'), 'glossy sun specular + sparkle glints');
  assert.ok(WATER_FS.includes('foam') && WATER_FS.includes('crest'), 'white foam on wave crests');
  assert.ok(WATER_FS.includes('vec4(col * alpha, alpha)'), 'premultiplied semi-transparent output');

  // snow + rain shaders
  assert.ok(SNOW_VS.includes('layout(location = 1) in vec2 aUv') && SNOW_VS.includes('layout(location = 2) in vec4 aColor'));
  assert.ok(SNOW_FS.includes('cos(3.0 * ang)') && SNOW_FS.includes('arms'), 'six-armed snowflake sparkle');
  assert.ok(SNOW_FS.includes('vec4(col * a, a)'), 'premultiplied snow');
  assert.ok(RAIN_VS.includes('uViewProj') && RAIN_VS.includes('aColor'));
  assert.ok(RAIN_FS.includes('vUv.y') && RAIN_FS.includes('across') && RAIN_FS.includes('vec4(col * a, a)'), 'head-to-tail rain streak gradient, premultiplied');
});

// ------------------------------------------------------------ flood game ----
test('Flood fills the bottom half of the room, holds, then subsides into the floor and disappears; harmless and floor-relative', () => {
  const { game, audio, debris, explosions } = makeGame(131);
  game.reset();
  game.setStars([]);
  const planet = addPlanet(game, 0, 1.5, -1.9, 0.25);
  const ship = addShip(game, 1.2, 1.7, -2.2);
  game.update(DT, CTX);
  game.setWeapon('flood');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'flood');
  assert.equal(info.name, 'Flood');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 1);

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'flood');
  assert.equal(game.weapon.type, 'blaster', 'single flood reverts to the blaster immediately');
  assert.equal(audio.floodSound, 1, 'deep water surge sound plays');
  assert.equal(audio.shoots, 0);
  assert.ok(game.flood, 'flood state active');
  assert.equal(game.flood.age, 0);
  assert.equal(game.flood.phase, 'rising');
  assert.equal(game.flood.floorY, 0);
  assert.ok(near(game.flood.level, FLOOD_START_DEPTH, 1e-9), 'starts below the floor');
  assert.ok(near(game.flood.alpha, 0, 1e-9), 'starts transparent');
  assert.equal(game.flood.peakDepth, FLOOD_DEPTH);
  assert.equal(game.projectiles.boomerangs.length + game.projectiles.cupidArrows.length + game.projectiles.beerBottles.length, 0, 'no projectiles');

  // step until just past mid-rise
  while (game.flood && game.flood.age < FLOOD_RISE_TIME / 2) game.update(DT, CTX);
  assert.equal(game.flood.phase, 'rising');
  assert.ok(game.flood.level > 0.3 && game.flood.level < FLOOD_DEPTH, `water rising (${game.flood.level.toFixed(2)} m)`);
  assert.ok(near(game.flood.alpha, FLOOD_PEAK_ALPHA, 1e-6), 'fully faded in mid-rise (peak alpha 0.7)');
  // step to the start of the hold
  while (game.flood && game.flood.age < FLOOD_RISE_TIME) game.update(DT, CTX);
  assert.equal(game.flood.phase, 'holding');
  assert.ok(near(game.flood.level, FLOOD_DEPTH, 1e-6), 'filled to peak depth 1.35 m = bottom half of the room');
  assert.ok(near(game.flood.alpha, FLOOD_PEAK_ALPHA, 1e-6));
  assert.ok(near(game.flood.level - game.flood.floorY, 1.35, 1e-6));
  assert.ok(near((game.flood.level - game.flood.floorY) / 2.7, 0.5, 1e-6), 'half of a typical 2.7 m room');
  // hold depth steady through the hold period, tracking extrema
  let maxDepth = -Infinity, maxAlpha = 0, peakLevel = -Infinity;
  while (game.flood && game.flood.age < FLOOD_RISE_TIME + FLOOD_HOLD_TIME) {
    maxDepth = Math.max(maxDepth, game.flood.depth);
    maxAlpha = Math.max(maxAlpha, game.flood.alpha);
    peakLevel = Math.max(peakLevel, game.flood.level);
    if (game.flood.phase === 'holding') assert.ok(near(game.flood.level, FLOOD_DEPTH, 1e-6), 'level steady during hold');
    game.update(DT, CTX);
  }
  assert.equal(game.flood.phase, 'subsiding');
  assert.ok(maxDepth <= FLOOD_DEPTH + 1e-6 && maxAlpha <= FLOOD_PEAK_ALPHA + 1e-6, 'never exceeds peak depth / alpha');
  assert.ok(peakLevel <= FLOOD_DEPTH + 1e-6);
  // subsiding: level and alpha decrease, then the flood is gone
  let prevLevel = game.flood.level, prevAlpha = game.flood.alpha;
  let nullAt = null, halfFallLevel = null, sawSubsiding = false;
  const startSteps = FLOOD_RISE_TIME + FLOOD_HOLD_TIME;
  let elapsed = startSteps;
  for (let i = 0; i < 1000 && game.flood; i++) {
    game.update(DT, CTX);
    elapsed += DT;
    if (!game.flood) { nullAt = elapsed; break; }
    assert.equal(game.flood.phase, 'subsiding');
    sawSubsiding = true;
    assert.ok(game.flood.level <= prevLevel + 1e-9, 'water level keeps going down');
    assert.ok(game.flood.alpha <= prevAlpha + 1e-9, 'water keeps fading');
    prevLevel = game.flood.level;
    prevAlpha = game.flood.alpha;
    if (halfFallLevel === null && game.flood.level < FLOOD_DEPTH * 0.5) halfFallLevel = game.flood.level;
  }
  assert.ok(sawSubsiding);
  assert.equal(game.flood, null, 'flood disappears after subsiding');
  assert.ok(nullAt !== null && Math.abs(nullAt - FLOOD_TOTAL) < 0.04, `whole flood lasts ~${FLOOD_TOTAL} s (${nullAt.toFixed(2)} s)`);
  assert.ok(halfFallLevel !== null && halfFallLevel > FLOOD_START_DEPTH && halfFallLevel < FLOOD_DEPTH, 'water sank well below half depth');
  assert.equal(game.flood, null, 'stays cleared');
  game.update(DT, CTX);
  assert.equal(game.flood, null);

  // completely harmless: no damage, score, debris, explosions or ship loss
  assert.equal(planet.hp, PLANET_HP);
  assert.ok(near(planet.x, 0, 1e-9) && near(planet.y, 1.5, 1e-9) && near(planet.z, -1.9, 1e-9), 'planet not moved by the flood');
  assert.equal(game.planets.includes(planet), true);
  assert.equal(game.ships.includes(ship), true);
  assert.equal(game.shipsDestroyed, 0);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(debris.shipCalls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(audio.hits, 0);

  // real floor offset (XR local floor below zero): depth is always relative to the floor
  const ctxLow = { ...CTX, floorY: -1.2 };
  const g2 = makeGame(133);
  g2.game.reset();
  g2.game.update(DT, ctxLow);
  g2.game.setWeapon('flood');
  g2.game.fire(RAY, 'test');
  assert.equal(g2.game.flood.floorY, -1.2);
  for (let i = 0; i < 400; i++) g2.game.update(DT, ctxLow);
  assert.equal(g2.game.flood.phase, 'holding');
  assert.ok(near(g2.game.flood.level, -1.2 + FLOOD_DEPTH, 1e-6), 'peak level is floorY + 1.35 m');
  assert.ok(near(g2.game.flood.depth, FLOOD_DEPTH, 1e-6));

  // restarting while active resets the flood; reset clears it
  g2.game.fire(RAY, 'test'); // weapon is blaster now, so set it again first
  g2.game.setWeapon('flood');
  g2.game.fire(RAY, 'test');
  assert.equal(g2.game.flood.age, 0, 'a new flood restarts from below the floor');
  g2.game.reset();
  assert.equal(g2.game.flood, null, 'reset clears the flood');
});

// ------------------------------------------------------------- snow game ----
test('Snow falls slowly over the whole room for exactly 20 seconds, harmless, capped and fading in/out', () => {
  const { game, audio, debris, explosions } = makeGame(141);
  game.reset();
  game.setStars([]);
  const planet = addPlanet(game, 0, 1.4, -1.8, 0.22);
  game.update(DT, CTX);
  game.setWeapon('snow');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'snow');
  assert.equal(info.name, 'Snow');
  assert.equal(info.ammo, 1);
  const res = game.fire(RAY, 'test');
  assert.equal(res.weapon, 'snow');
  assert.equal(game.weapon.type, 'blaster', 'one snowfall per crystal');
  assert.equal(audio.snowSound, 1, 'soft winter whisper + chimes play');
  assert.equal(audio.shoots, 0);
  assert.ok(game.snow, 'snow storm active');
  assert.equal(game.snow.age, 0);
  assert.equal(game.snow.floorY, 0);
  assert.equal(game.snow.intensity, 0);
  assert.equal(game.snow.flakes.length, SNOW_PREWARM, 'prewarmed flakes already drifting through the room');
  const top = WEATHER_ROOM_TOP;
  for (const f of game.snow.flakes) {
    assert.ok(f.x >= WEATHER_ROOM_MIN_X && f.x <= WEATHER_ROOM_MAX_X, 'flake within room x bounds');
    assert.ok(f.z >= WEATHER_ROOM_MIN_Z && f.z <= WEATHER_ROOM_MAX_Z, 'flake within room z bounds');
    assert.ok(f.y >= 0.2 - 1e-9 && f.y <= top + 1e-9, 'prewarm flake already inside the room volume');
    assert.ok(f.vy < 0 && -f.vy >= SNOW_FALL_SPEED_MIN - 1e-9 && -f.vy <= SNOW_FALL_SPEED_MAX + 1e-9, `slow fall speed (${(-f.vy).toFixed(2)} m/s)`);
    assert.ok(f.size >= SNOW_SIZE_MIN - 1e-9 && f.size <= SNOW_SIZE_MAX + 1e-9);
    assert.ok(f.life > 0 && f.life <= SNOW_LIFE_MAX + 1e-9);
    assert.ok(f.alpha > 0.5 && f.color.length === 3 && f.color.every((c) => c > 0.7), 'white/icy flake');
  }

  // step to 4 s: intensity is 1 and flakes fill the whole room
  for (let i = 0; i < 480; i++) game.update(DT, CTX);
  assert.ok(game.snow && game.snow.age > 3.98 && game.snow.age < 4.04);
  assert.ok(near(game.snow.intensity, 1, 1e-9), 'full snow intensity after fade-in');
  const flakes = game.snow.flakes;
  assert.ok(flakes.length > SNOW_PREWARM && flakes.length <= SNOW_FLAKES_MAX, `actively snowing (${flakes.length} flakes, cap ${SNOW_FLAKES_MAX})`);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const f of flakes) {
    minX = Math.min(minX, f.x); maxX = Math.max(maxX, f.x);
    minZ = Math.min(minZ, f.z); maxZ = Math.max(maxZ, f.z);
    minY = Math.min(minY, f.y); maxY = Math.max(maxY, f.y);
    assert.ok(f.y >= -0.041 && f.x > WEATHER_ROOM_MIN_X - 1.5 && f.x < WEATHER_ROOM_MAX_X + 1.5, 'flakes stay in / just around the room');
    assert.ok(-f.vy <= SNOW_FALL_SPEED_MAX + 1e-9 && -f.vy >= SNOW_FALL_SPEED_MIN - 1e-9, 'still falling slowly');
  }
  assert.ok(minX < -2.2 && maxX > 2.2, `spread across the whole room width (${minX.toFixed(2)}..${maxX.toFixed(2)})`);
  assert.ok(minZ < -3.3 && maxZ > 2.0, `spread across the whole room depth (${minZ.toFixed(2)}..${maxZ.toFixed(2)})`);
  assert.ok(minY < 0.6 && maxY > 2.7, 'flakes at all heights (from near the floor to above the room top)');
  // slow falling + gentle flutter: track one flake over a few frames
  const tracked = flakes.find((f) => f.y > 1.2 && f.life > 1);
  assert.ok(tracked, 'a mid-air flake to track');
  const y0 = tracked.y, x0 = tracked.x, life0 = tracked.life;
  let steps = 0;
  while (flakes.includes(tracked) && steps < 10) { game.update(DT, CTX); steps++; }
  if (flakes.includes(tracked)) {
    const dy = y0 - tracked.y, dtSum = steps * DT;
    assert.ok(dy > 0, 'snow falls downward');
    const speed = dy / dtSum;
    assert.ok(speed > SNOW_FALL_SPEED_MIN - 0.05 && speed < SNOW_FALL_SPEED_MAX + 0.05, `slow average fall speed ${speed.toFixed(2)} m/s`);
    assert.ok(Math.abs(tracked.x - x0) < dtSum * 0.5, 'gentle horizontal drift/flutter');
    assert.ok(tracked.life < life0, 'life counts down');
  }

  // continue to 19.0 s: emitting has stopped, intensity is fading, storm still active
  while (game.snow && game.snow.age < 19.0) game.update(DT, CTX);
  assert.ok(game.snow, 'snow still active at 19 s');
  assert.ok(game.snow.age >= 19.0 && game.snow.age < 19.05);
  assert.ok(game.snow.intensity < 1 && game.snow.intensity > 0.4, 'fading out toward the end');
  assert.equal(game.snow.flakes.length <= SNOW_FLAKES_MAX, true);
  // finish the 20 seconds
  let nullAt = null, elapsed = game.snow.age;
  for (let i = 0; i < 400 && game.snow; i++) {
    game.update(DT, CTX);
    elapsed += DT;
    if (!game.snow) { nullAt = elapsed; break; }
  }
  assert.equal(game.snow, null, 'snowfall ends after 20 s');
  assert.ok(nullAt !== null && Math.abs(nullAt - 20) < 0.04, `snow lasted ~20 s (${nullAt.toFixed(2)} s)`);
  game.update(DT, CTX);
  assert.equal(game.snow, null, 'does not restart on its own');
  // harmless
  assert.equal(planet.hp, PLANET_HP);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(audio.hits, 0);
  // restarting + reset
  game.setWeapon('snow');
  game.fire(RAY, 'test');
  assert.ok(game.snow && game.snow.age === 0);
  game.reset();
  assert.equal(game.snow, null, 'reset clears snow');
});

// ------------------------------------------------------------- rain game ----
test('Rain falls fast from the sky over the whole room for exactly 20 seconds, harmless, capped and fading in/out', () => {
  const { game, audio, debris, explosions } = makeGame(151);
  game.reset();
  game.setStars([]);
  const planet = addPlanet(game, 0.4, 1.3, -2.0, 0.2);
  game.update(DT, CTX);
  game.setWeapon('rain');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'rain');
  assert.equal(info.name, 'Rain');
  assert.equal(info.ammo, 1);
  const res = game.fire(RAY, 'test');
  assert.equal(res.weapon, 'rain');
  assert.equal(game.weapon.type, 'blaster', 'one rain shower per crystal');
  assert.equal(audio.rainSound, 1, 'steady rain shower sound plays');
  assert.equal(audio.shoots, 0);
  assert.ok(game.rain, 'rain storm active');
  assert.equal(game.rain.age, 0);
  assert.equal(game.rain.floorY, 0);
  assert.equal(game.rain.intensity, 0);
  assert.equal(game.rain.drops.length, RAIN_PREWARM, 'prewarmed drops already falling');
  for (const d of game.rain.drops) {
    assert.ok(d.x >= WEATHER_ROOM_MIN_X && d.x <= WEATHER_ROOM_MAX_X);
    assert.ok(d.z >= WEATHER_ROOM_MIN_Z && d.z <= WEATHER_ROOM_MAX_Z);
    assert.ok(d.y >= 0.15 - 1e-9 && d.y <= WEATHER_ROOM_TOP + 1e-9);
    assert.ok(d.vy < 0 && -d.vy >= RAIN_SPEED_MIN - 1e-9 && -d.vy <= RAIN_SPEED_MAX + 1e-9, `fast falling drop (${(-d.vy).toFixed(1)} m/s)`);
    assert.ok(-d.vy > SNOW_FALL_SPEED_MAX * 5, 'rain falls much faster than snow');
    assert.ok(d.length >= RAIN_LENGTH_MIN - 1e-9 && d.length <= RAIN_LENGTH_MAX + 1e-9, 'streak length');
    assert.ok(d.width >= RAIN_WIDTH_MIN - 1e-9 && d.width <= RAIN_WIDTH_MAX + 1e-9, 'streak width');
    assert.ok(d.alpha > 0.4 && d.life > 0 && d.life <= RAIN_LIFE_MAX + 1e-9);
  }

  // step to 4 s: full intensity, drops across the whole room
  for (let i = 0; i < 480; i++) game.update(DT, CTX);
  assert.ok(game.rain && game.rain.age > 3.98 && game.rain.age < 4.04);
  assert.ok(near(game.rain.intensity, 1, 1e-9), 'full rain intensity after fade-in');
  const drops = game.rain.drops;
  assert.ok(drops.length > RAIN_PREWARM && drops.length <= RAIN_DROPS_MAX, `raining steadily (${drops.length} drops, cap ${RAIN_DROPS_MAX})`);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const d of drops) {
    minX = Math.min(minX, d.x); maxX = Math.max(maxX, d.x);
    minZ = Math.min(minZ, d.z); maxZ = Math.max(maxZ, d.z);
    minY = Math.min(minY, d.y); maxY = Math.max(maxY, d.y);
    assert.ok(d.y >= 0.009, 'drops expire when they hit the real floor');
    assert.ok(d.vy < -RAIN_SPEED_MIN + 1e-9 && d.vy > -RAIN_SPEED_MAX - 1e-9, 'still falling fast');
  }
  assert.ok(minX < -2.0 && maxX > 2.0, `falling across the whole room width (${minX.toFixed(2)}..${maxX.toFixed(2)})`);
  assert.ok(minZ < -3.3 && maxZ > 2.0, `falling across the whole room depth (${minZ.toFixed(2)}..${maxZ.toFixed(2)})`);
  assert.ok(minY < 1.0 && maxY > 2.8, 'rain spans from high in the sky down toward the floor');
  // drops fall fast: a mid-air drop loses height quickly
  const tracked = drops.find((d) => d.y > 1.0 && d.y < 2.4);
  assert.ok(tracked, 'a mid-air drop to track');
  const beforeY = tracked.y;
  game.update(DT, CTX);
  if (drops.includes(tracked)) {
    const drop = beforeY - tracked.y;
    assert.ok(drop > 0.045 && drop < 0.12, `drop falls fast (${(drop / DT).toFixed(1)} m/s)`);
  }

  // continue to 19.4 s: emitting stopped, intensity fading, still active
  while (game.rain && game.rain.age < 19.4) game.update(DT, CTX);
  assert.ok(game.rain, 'rain still active at 19.4 s');
  assert.ok(game.rain.age >= 19.4 && game.rain.age < 19.45);
  assert.ok(game.rain.intensity < 1 && game.rain.intensity > 0.1, 'rain fades toward the end');
  assert.ok(game.rain.drops.length <= RAIN_DROPS_MAX);
  let nullAt = null, elapsed = game.rain.age;
  for (let i = 0; i < 400 && game.rain; i++) {
    game.update(DT, CTX);
    elapsed += DT;
    if (!game.rain) { nullAt = elapsed; break; }
  }
  assert.equal(game.rain, null, 'rain ends after 20 s');
  assert.ok(nullAt !== null && Math.abs(nullAt - 20) < 0.04, `rain lasted ~20 s (${nullAt.toFixed(2)} s)`);
  game.update(DT, CTX);
  assert.equal(game.rain, null, 'does not restart on its own');
  // harmless
  assert.equal(planet.hp, PLANET_HP);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(audio.hits, 0);
  // restarting + reset, and snow + rain can coexist
  game.setWeapon('rain');
  game.fire(RAY, 'test');
  assert.ok(game.rain && game.rain.age === 0);
  game.setWeapon('snow');
  game.fire(RAY, 'test');
  game.update(DT, CTX);
  assert.ok(game.snow && game.rain, 'snow and rain can fall at the same time');
  game.reset();
  assert.equal(game.snow, null, 'reset clears snow');
  assert.equal(game.rain, null, 'reset clears rain');
  assert.equal(game.flood, null, 'reset clears flood');
});

// ------------------------------------------------------------- audio --------
test('AudioFx.flood (deep surge), AudioFx.snow (whisper + chimes) and AudioFx.rain (two-layer shower) synthesize safely', () => {
  const fx = new AudioFx();
  assert.equal(fx.flood(), undefined, 'flood no-op without context');
  assert.equal(fx.snow(), undefined, 'snow no-op without context');
  assert.equal(fx.rain(), undefined, 'rain no-op without context');

  const started = [];
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = (kind) => ({
    kind, type: '', buffer: null, frequency: param(), gain: param(), Q: param(),
    connect() {}, start(...args) { started.push(kind); }, stop() {},
  });
  fx.ctx = {
    currentTime: 2.0,
    createOscillator: () => node('osc'),
    createBufferSource: () => node('noise'),
    createBiquadFilter: () => node('filter'),
    createGain: () => node('gain'),
  };
  fx.master = node('master');
  fx.noiseBuffer = {};
  fx.muted = false;

  fx.flood();
  assert.equal(started.filter((k) => k === 'osc').length, 1, 'flood sub rumble');
  assert.equal(started.filter((k) => k === 'noise').length, 1, 'flood swell noise');
  started.length = 0;
  fx.snow();
  assert.equal(started.filter((k) => k === 'osc').length, 2, 'two snow chimes');
  assert.equal(started.filter((k) => k === 'noise').length, 1, 'airy snow whisper');
  started.length = 0;
  fx.rain();
  assert.equal(started.filter((k) => k === 'noise').length, 2, 'two-layer rain shower');
  assert.equal(started.filter((k) => k === 'osc').length, 0);
  started.length = 0;
  fx.muted = true;
  fx.flood();
  fx.snow();
  fx.rain();
  assert.equal(started.length, 0, 'muted = silent');
});

// -------------------------------------------------------------- wiring ------
test('scene renders flood water + snow + rain; main passes all three in both views; landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildWaterSurface') && scene.includes('FLOOD_PLANE_WIDTH') && scene.includes('FLOOD_GRID_X'), 'water surface mesh imported/built');
  assert.ok(scene.includes('WATER_VS') && scene.includes('WATER_FS') && scene.includes('SNOW_VS') && scene.includes('SNOW_FS') && scene.includes('RAIN_VS') && scene.includes('RAIN_FS'), 'weather shaders imported');
  for (const p of ["'flood-water'", "'snowflakes'", "'rain-streaks'"]) assert.ok(scene.includes(p), `program ${p} compiled`);
  assert.ok(scene.includes('this.waterVao') && scene.includes('this.waterCount') && scene.includes('this.snowBatch') && scene.includes('this.rainBatch'), 'water VAO + snow/rain quad batches');
  assert.ok(scene.includes('buildSnowQuads(snow, viewMatrix)') && scene.includes('buildRainQuads(rain, camPos, viewMatrix)'), 'snow/rain billboard builders');
  assert.ok(scene.includes('flood && flood.alpha > 0.004') && scene.includes("wp.u('uLevel')") && scene.includes("wp.u('uFloorY')") && scene.includes("wp.u('uAlpha')"), 'water uniforms uploaded');
  assert.ok(scene.includes('flood,') && scene.includes('snow,') && scene.includes('rain,') && scene.includes('gl.drawElements(gl.TRIANGLES, this.waterCount'), 'renderView consumes all three weather states');
  const main = read('src/main.js');
  for (const line of ['flood: game.flood', 'snow: game.snow', 'rain: game.rain']) {
    assert.equal(main.split(line).length - 1, 2, `both views receive ${line}`);
  }
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'flood') return this.fireFlood(") && game.includes("if (wtype === 'snow') return this.fireSnow(") && game.includes("if (wtype === 'rain') return this.fireRain("));
  assert.ok(game.includes('fireFlood(') && game.includes('fireSnow(') && game.includes('fireRain('));
  assert.ok(game.includes('spawnSnowflake(') && game.includes('spawnRainDrop(') && game.includes('updateWeather(') && game.includes('updateFlood(') && game.includes('updateSnow(') && game.includes('updateRain('));
  const audio = read('src/audio.js');
  for (const k of ['flood', 'snow', 'rain']) {
    assert.ok(audio.includes(`${k}()`) && audio.includes(`${k}: 'audio/voice/${k}.wav'`), `audio ${k}`);
  }
  const weatherSrc = read('src/weather.js');
  assert.ok(weatherSrc.includes('export function floodDepthAt') && weatherSrc.includes('export function floodAlphaAt') && weatherSrc.includes('export function stormIntensity'));
  const shaderCheck = read('tests/shader-check.html');
  for (const k of ['flood-water', 'snowflakes', 'rain-streaks']) assert.ok(shaderCheck.includes(`check('${k}'`), `shader-check ${k}`);
  assert.ok(shaderCheck.includes('WATER_VS') && shaderCheck.includes('SNOW_VS') && shaderCheck.includes('RAIN_VS'));
  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(/fills the bottom half of the room/.test(html) && /glossy ocean waves/.test(html) && /20-second snowfall/.test(html) && /20-second rain shower/.test(html), 'landing copy describes flood, snow and rain');
  assert.ok(/room-filling flood/.test(html) && /20-second snowfall and rain showers/.test(html), 'feature card describes weather weapons');
  const readme = read('README.md');
  assert.ok(readme.includes('**Flood**') && readme.includes('**Snow**') && readme.includes('**Rain**'), 'README documents Flood, Snow and Rain');
  assert.ok(read('package.json').includes('node tests/weather.test.mjs'), 'test script runs the weather tests');
});

console.log(`\n${passed} weather weapon tests passed.`);
