// Wind weapon tests: `node tests/wind.test.mjs`
// Not really a weapon: autumn leaves drift over the whole room, pushed slowly
// by a wind blowing from ONE random direction that stays exactly the same for
// 20 seconds, then fades away.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP } from '../src/game.js';
import { Effects } from '../src/effects.js';
import {
  WIND_COLOR,
  WIND_DURATION,
  WIND_FADE_IN,
  WIND_FADE_OUT,
  WIND_EMIT_END,
  WIND_LEAVES_MAX,
  WIND_SPAWN_RATE,
  WIND_PREWARM,
  WIND_SPEED,
  WIND_FOLLOW_MIN,
  WIND_FOLLOW_MAX,
  WIND_FALL_SPEED_MIN,
  WIND_FALL_SPEED_MAX,
  WIND_SWAY_MIN,
  WIND_SWAY_MAX,
  WIND_SIZE_MIN,
  WIND_SIZE_MAX,
  WIND_LIFE_MIN,
  WIND_LIFE_MAX,
  WIND_LEAF_COLORS,
  windDirectionForAngle,
  windIntensityAt,
} from '../src/wind.js';
import { WEATHER_ROOM_MIN_X, WEATHER_ROOM_MAX_X, WEATHER_ROOM_MIN_Z, WEATHER_ROOM_MAX_Z, WEATHER_ROOM_TOP } from '../src/weather.js';
import { LEAF_VS, LEAF_FS } from '../src/shaders.js';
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
    windCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    wind() { this.windCalls++; },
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

function isLeafColor(c) {
  return WIND_LEAF_COLORS.some((k) => Math.abs(k[0] - c[0]) < 1e-9 && Math.abs(k[1] - c[1]) < 1e-9 && Math.abs(k[2] - c[2]) < 1e-9);
}

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

// ---------------------------------------------------------------- weapon ----
test('Wind is a 1-ammo autumn-leaf orange weather weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.wind;
  assert.ok(def, 'WEAPONS.wind exists');
  assert.equal(def.name, 'Wind');
  assert.equal(def.ammo, 1, 'one 20-second wind storm per crystal');
  assert.equal(def.cooldown, 1.0);
  assert.equal(def.duration, WIND_DURATION);
  assert.equal(def.leavesMax, WIND_LEAVES_MAX);
  assert.equal(WIND_DURATION, 20, 'wind lasts 20 seconds');
  assert.equal(WIND_SPEED, 0.55, 'slow wind push');
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], WIND_COLOR[i], `crystal colour component ${i}`);
  assert.ok(WIND_COLOR[0] > 0.8 && WIND_COLOR[1] > 0.3 && WIND_COLOR[1] < 0.55 && WIND_COLOR[2] < 0.25, 'autumn-leaf orange crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'wind') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Wind colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('wind') > order.indexOf('comeoverhere'), 'Wind comes after Come Over Here');
  assert.ok(order.indexOf('wind') < order.indexOf('annihilator'), 'Wind comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('wind'), 'Wind crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  for (let i = 0; i < 7800; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/7800)`);
  assert.ok(Math.abs(picks.wind / 7800 - 1 / 155) < 0.02, `Wind pick rate ~1/155 (${picks.wind}/7800)`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'wind' && guard < 150);
  assert.equal(game.weapon.type, 'wind', 'cycleWeapon reaches Wind');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'rift', 'next weapon after Wind is Rift');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'spin', 'next weapon after Rift is Spin');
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
  assert.equal(game.cycleWeapon(), 'annihilator', 'next weapon after Slow Motion is the annihilator');

  assert.equal(VOICE_LINES.wind, 'audio/voice/wind.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.wind)), 'wind.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.wind, 'function', 'AudioFx.wind() exists');

  // autumn leaf palette: >= 5 distinct orange/amber/crimson/brown/gold colours
  assert.ok(WIND_LEAF_COLORS.length >= 5, 'several autumn leaf colours');
  const seen = [];
  for (const c of WIND_LEAF_COLORS) {
    assert.equal(c.length, 3);
    for (const v of c) assert.ok(v >= 0 && v <= 1);
    assert.ok(c[0] > c[1] && c[1] > c[2], `autumn colour with red > green > blue (${c.join(', ')})`);
    assert.ok(c[0] > 0.55, 'warm autumn leaf colour');
    assert.ok(!seen.some((s) => s.every((v, i) => Math.abs(v - c[i]) < 1e-9)), 'no duplicate leaf colour');
    seen.push(c);
  }
  assert.ok(WIND_FALL_SPEED_MAX < 0.5, 'leaves fall slowly');
  assert.ok(WIND_FOLLOW_MAX <= 1.0 && WIND_SPEED <= 0.6, 'wind pushes slowly');
  assert.ok(WIND_SWAY_MAX < 0.3 && WIND_SIZE_MAX < 0.2 && WIND_LIFE_MIN < WIND_LIFE_MAX);
});

// ------------------------------------------------------------ wind math -----
test('wind helpers: unit direction from any random angle, storm strength fades in/out over 20 s, autumn maple leaf shader', () => {
  const d0 = windDirectionForAngle(0);
  assert.ok(near(d0.dx, 1) && near(d0.dz, 0));
  const d90 = windDirectionForAngle(Math.PI / 2);
  assert.ok(near(d90.dx, 0) && near(d90.dz, 1));
  const d180 = windDirectionForAngle(Math.PI);
  assert.ok(near(d180.dx, -1, 1e-12) && near(d180.dz, 0, 1e-12));
  for (let a = 0; a < Math.PI * 2; a += 0.37) {
    const d = windDirectionForAngle(a);
    assert.ok(near(Math.hypot(d.dx, d.dz), 1, 1e-12), 'unit horizontal direction');
    assert.equal(d.y, undefined, 'wind only blows horizontally');
  }

  assert.equal(windIntensityAt(0), 0);
  assert.equal(windIntensityAt(-1), 0);
  const midIn = windIntensityAt(WIND_FADE_IN / 2);
  assert.ok(midIn > 0.4 && midIn < 0.6, `fade-in midpoint ~0.5 (${midIn})`);
  for (const t of [WIND_FADE_IN, 1, 5, 10, 15, 18.5]) assert.equal(windIntensityAt(t), 1, `full strength at ${t}s`);
  const midOut = windIntensityAt(WIND_DURATION - WIND_FADE_OUT / 2);
  assert.ok(midOut > 0.4 && midOut < 0.6, `fade-out midpoint ~0.5 (${midOut})`);
  assert.equal(windIntensityAt(WIND_DURATION), 0, 'off at exactly 20 s');
  assert.equal(windIntensityAt(25), 0);
  assert.ok(WIND_EMIT_END < WIND_DURATION && WIND_EMIT_END > WIND_DURATION - 2);

  // leaf shader
  assert.ok(LEAF_VS.includes('layout(location = 0) in vec3 aPosition') && LEAF_VS.includes('layout(location = 1) in vec2 aUv') && LEAF_VS.includes('layout(location = 2) in vec4 aColor'));
  assert.ok(LEAF_VS.includes('uniform mat4 uViewProj') && LEAF_VS.includes('vUv = aUv;') && LEAF_VS.includes('vColor = aColor;'));
  assert.ok(LEAF_FS.includes('float leafRadius(float ang)') && LEAF_FS.includes('cos(ang * 5.0)') && LEAF_FS.includes('cos(ang * 10.0)'), 'five-lobed maple-like leaf');
  assert.ok(LEAF_FS.includes('bottomCut') && LEAF_FS.includes('float fill = 1.0 - smoothstep(R - edge, R + edge, r);'));
  assert.ok(LEAF_FS.includes('stemMask') && LEAF_FS.includes('vein') && LEAF_FS.includes('lobeAlign'), 'stem + radial veins');
  assert.ok(LEAF_FS.includes('vec4(col * a, a)'), 'premultiplied alpha leaf');
});

// ---------------------------------------------------------- full game -------
test('Wind fills the room with autumn leaves pushed slowly from ONE random direction for exactly 20 seconds; harmless', () => {
  const { game, audio, debris, explosions } = makeGame(211);
  game.reset();
  game.setStars([]);
  const planet = addPlanet(game, 0, 1.5, -1.9, 0.22);
  const ship = addShip(game, 1.4, 1.8, -2.5);
  game.update(DT, CTX);
  game.setWeapon('wind');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'wind');
  assert.equal(info.name, 'Wind');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 1);
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'wind');
  assert.equal(game.weapon.type, 'blaster', 'single wind storm reverts to the blaster immediately');
  assert.equal(audio.windCalls, 1, 'soft gusting wind sound plays');
  assert.equal(audio.shoots, 0);
  assert.ok(game.wind, 'wind storm active');
  assert.equal(game.wind.age, 0);
  assert.equal(game.wind.floorY, 0);
  assert.equal(game.wind.intensity, 0);
  assert.equal(game.wind.speed, WIND_SPEED);
  assert.ok(game.wind.angle >= 0 && game.wind.angle < Math.PI * 2, 'random angle in 0..2π');
  assert.ok(near(Math.hypot(game.wind.dx, game.wind.dz), 1, 1e-12), 'unit wind direction');
  assert.ok(near(game.wind.dx, Math.cos(game.wind.angle), 1e-12) && near(game.wind.dz, Math.sin(game.wind.angle), 1e-12));
  assert.ok(Array.isArray(res.direction) && res.direction.length === 3 && res.direction[1] === 0, 'fire result reports the horizontal wind direction');
  assert.ok(near(res.direction[0], game.wind.dx, 1e-12) && near(res.direction[2], game.wind.dz, 1e-12));
  // prewarmed leaves already drifting through the whole room
  assert.equal(game.wind.leaves.length, WIND_PREWARM);
  for (const f of game.wind.leaves) {
    assert.ok(f.x >= WEATHER_ROOM_MIN_X && f.x <= WEATHER_ROOM_MAX_X, 'leaf within room x bounds');
    assert.ok(f.z >= WEATHER_ROOM_MIN_Z && f.z <= WEATHER_ROOM_MAX_Z, 'leaf within room z bounds');
    assert.ok(f.y >= 0.25 && f.y <= WEATHER_ROOM_TOP + 1e-9, 'prewarm leaf inside the room volume');
    assert.ok(isLeafColor(f.color), 'autumn leaf palette colour');
    assert.ok(f.vy < 0 && -f.vy >= WIND_FALL_SPEED_MIN - 1e-9 && -f.vy <= WIND_FALL_SPEED_MAX + 1e-9, 'slow fall speed');
    assert.ok(f.follow >= WIND_FOLLOW_MIN - 1e-9 && f.follow <= WIND_FOLLOW_MAX + 1e-9, 'leaf follows the wind');
    assert.ok(f.sway >= WIND_SWAY_MIN - 1e-9 && f.sway <= WIND_SWAY_MAX + 1e-9);
    assert.ok(f.size >= WIND_SIZE_MIN - 1e-9 && f.size <= WIND_SIZE_MAX + 1e-9);
    assert.ok(f.life >= WIND_LIFE_MIN - 1e-9 && f.life <= WIND_LIFE_MAX + 1e-9);
    assert.ok(f.alpha >= 0.8 && f.alpha <= 1);
  }
  const dir0 = { dx: game.wind.dx, dz: game.wind.dz, angle: game.wind.angle };

  // step to 4 s: intensity 1, leaves everywhere, wind direction still EXACTLY the same
  for (let i = 0; i < 480; i++) game.update(DT, CTX);
  assert.ok(game.wind && game.wind.age > 3.98 && game.wind.age < 4.04);
  assert.equal(game.wind.dx, dir0.dx, 'wind dx never changes during the 20 s');
  assert.equal(game.wind.dz, dir0.dz, 'wind dz never changes during the 20 s');
  assert.equal(game.wind.angle, dir0.angle, 'wind direction angle stays identical');
  assert.ok(near(Math.hypot(game.wind.dx, game.wind.dz), 1, 1e-12));
  assert.ok(near(game.wind.intensity, 1, 1e-9), 'full wind intensity after fade-in');
  const leaves = game.wind.leaves;
  assert.ok(leaves.length > WIND_PREWARM && leaves.length <= WIND_LEAVES_MAX, `autumn leaves actively blowing (${leaves.length}, cap ${WIND_LEAVES_MAX})`);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const f of leaves) {
    minX = Math.min(minX, f.x); maxX = Math.max(maxX, f.x);
    minZ = Math.min(minZ, f.z); maxZ = Math.max(maxZ, f.z);
    minY = Math.min(minY, f.y); maxY = Math.max(maxY, f.y);
    assert.ok(isLeafColor(f.color), 'every leaf is an autumn colour');
    assert.ok(f.x > WEATHER_ROOM_MIN_X - 3.2 && f.x < WEATHER_ROOM_MAX_X + 3.2 && f.z > WEATHER_ROOM_MIN_Z - 3.2 && f.z < WEATHER_ROOM_MAX_Z + 3.2, 'leaves stay within the room + drift margin');
    assert.ok(f.y >= 0.02 - 1e-9, 'leaves vanish when they land on the floor');
    assert.ok(-f.vy >= WIND_FALL_SPEED_MIN - 1e-9 && -f.vy <= WIND_FALL_SPEED_MAX + 1e-9);
  }
  assert.ok(maxX - minX > 4.5 && maxX > 2.0 && minX < -2.0, `leaves over the whole room width (${minX.toFixed(2)}..${maxX.toFixed(2)})`);
  assert.ok(maxZ - minZ > 5.0 && maxZ > 1.5 && minZ < -3.0, `leaves over the whole room depth (${minZ.toFixed(2)}..${maxZ.toFixed(2)})`);
  assert.ok(minY < 0.8 && maxY > 2.6, 'leaves at all heights from near the floor to the room top');

  // leaf motion over a short sample: every leaf is pushed along the fixed wind direction (+ flutter/sway), never against it
  const dirX = dir0.dx, dirZ = dir0.dz;
  const perpX = -dirZ, perpZ = dirX;
  const snap = leaves.map((f) => ({ f, x: f.x, y: f.y, z: f.z, rot: f.rot }));
  const sampleFrames = 8;
  for (let i = 0; i < sampleFrames; i++) game.update(DT, CTX);
  const sampleDt = sampleFrames * DT;
  let alongMin = Infinity, alongMax = -Infinity, alongSum = 0, perpAbsSum = 0, n = 0, vertMin = Infinity, vertMax = -Infinity, rotChanged = 0;
  for (const s of snap) {
    if (!leaves.includes(s.f)) continue;
    const dx = s.f.x - s.x, dy = s.f.y - s.y, dz = s.f.z - s.z;
    const alongV = (dx * dirX + dz * dirZ) / sampleDt;
    const perpV = (dx * perpX + dz * perpZ) / sampleDt;
    const vertV = dy / sampleDt;
    alongMin = Math.min(alongMin, alongV);
    alongMax = Math.max(alongMax, alongV);
    alongSum += alongV;
    perpAbsSum += Math.abs(perpV);
    vertMin = Math.min(vertMin, vertV);
    vertMax = Math.max(vertMax, vertV);
    n++;
    if (s.f.rot !== s.rot) rotChanged++;
  }
  assert.ok(n > 80, `tracked plenty of leaves (${n})`);
  assert.ok(alongMin > 0.2, `every leaf is pushed along the wind (min ${alongMin.toFixed(3)} m/s)`);
  assert.ok(alongMax < WIND_SPEED * WIND_FOLLOW_MAX * 1.13 + 0.02, `never faster than the slow wind (max ${alongMax.toFixed(3)} m/s)`);
  const meanAlong = alongSum / n;
  assert.ok(meanAlong > 0.28 && meanAlong < WIND_SPEED + 0.02, `slow average wind push ${meanAlong.toFixed(3)} m/s`);
  assert.ok(perpAbsSum / n < WIND_SWAY_MAX + 0.01, `sideways flutter stays small (${(perpAbsSum / n).toFixed(3)} m/s)`);
  assert.ok(vertMin < 0 && vertMax < 0, `leaves keep falling slowly (vy ${vertMin.toFixed(3)}..${vertMax.toFixed(3)} m/s)`);
  assert.ok(vertMin > -0.45 && vertMax < -0.1, 'slow autumn leaf fall');
  assert.ok(rotChanged > n * 0.3, 'leaves tumble/rotate');

  // mean drift over 1 s strongly follows the wind direction, with ~zero mean cross-wind drift
  const snap2 = leaves.map((f) => ({ f, x: f.x, z: f.z }));
  for (let i = 0; i < 120; i++) game.update(DT, CTX);
  let alongSum2 = 0, perpSum2 = 0, n2 = 0;
  for (const s of snap2) {
    if (!leaves.includes(s.f)) continue;
    const dx = s.f.x - s.x, dz = s.f.z - s.z;
    alongSum2 += dx * dirX + dz * dirZ;
    perpSum2 += dx * perpX + dz * perpZ;
    n2++;
  }
  assert.ok(n2 > 60);
  const meanAlong1s = alongSum2 / n2;
  const meanPerp1s = perpSum2 / n2;
  assert.ok(meanAlong1s > 0.28 && meanAlong1s < 0.56, `in 1 s leaves drift ~0.3-0.55 m along the wind (${meanAlong1s.toFixed(3)} m)`);
  assert.ok(Math.abs(meanPerp1s) < 0.05, `net cross-wind drift ~0 (${meanPerp1s.toFixed(4)} m)`);

  // direction still unchanged after 5+ seconds
  assert.equal(game.wind.dx, dir0.dx);
  assert.equal(game.wind.dz, dir0.dz);
  assert.equal(game.wind.angle, dir0.angle);

  // to 19.0 s: leaves stop being emitted; intensity fades; storm still active
  while (game.wind && game.wind.age < 19.0) game.update(DT, CTX);
  assert.ok(game.wind, 'wind still active at 19 s');
  assert.ok(game.wind.age >= 19.0 && game.wind.age < 19.05);
  assert.ok(game.wind.age > WIND_EMIT_END, 'emission has stopped');
  assert.ok(game.wind.intensity < 1 && game.wind.intensity > 0.4, 'wind/leaves fading toward the end');
  const countBefore = game.wind.leaves.length;
  for (let i = 0; i < 24; i++) game.update(DT, CTX);
  assert.ok(game.wind.leaves.length <= countBefore, 'no new leaves after emission ends (only falling/leaving)');
  assert.ok(game.wind.leaves.length <= WIND_LEAVES_MAX);
  // finish the 20 seconds
  let nullAt = null, elapsed = game.wind.age;
  for (let i = 0; i < 400 && game.wind; i++) {
    game.update(DT, CTX);
    elapsed += DT;
    if (!game.wind) { nullAt = elapsed; break; }
  }
  assert.equal(game.wind, null, 'wind storm ends after 20 s');
  assert.ok(nullAt !== null && Math.abs(nullAt - 20) < 0.04, `wind lasted ~20 s (${nullAt.toFixed(2)} s)`);
  game.update(DT, CTX);
  assert.equal(game.wind, null, 'does not restart on its own');

  // harmless
  assert.equal(planet.hp, PLANET_HP);
  assert.equal(game.planets.includes(planet), true);
  assert.equal(game.ships.includes(ship), true);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(game.shipsDestroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.hits, 0);
  assert.equal(audio.explosions, 0);

  // restarting resets the storm; reset clears it
  game.setWeapon('wind');
  const res2 = game.fire(RAY, 'test');
  assert.ok(game.wind && game.wind.age === 0);
  assert.equal(game.wind.leaves.length, WIND_PREWARM);
  assert.ok(near(Math.hypot(res2.direction[0], res2.direction[2]), 1, 1e-12));
  game.reset();
  assert.equal(game.wind, null, 'reset clears wind');
});

test('Wind direction is random per firing (many different directions), stays fixed for the whole storm, and has unit length', () => {
  const angles = [];
  for (let s = 0; s < 16; s++) {
    const { game } = makeGame(301 + s * 17);
    game.reset();
    game.setStars([]);
    game.update(DT, CTX);
    game.setWeapon('wind');
    const r = game.fire({ origin: HEAD.slice(), dir: [0, 0, -1] }, 'test');
    angles.push(Math.atan2(game.wind.dz, game.wind.dx));
    assert.ok(near(Math.hypot(game.wind.dx, game.wind.dz), 1, 1e-12));
    assert.ok(game.wind.dx >= -1 && game.wind.dx <= 1 && game.wind.dz >= -1 && game.wind.dz <= 1);
    const dx0 = game.wind.dx, dz0 = game.wind.dz;
    // run 3 seconds and confirm the direction never wanders
    for (let i = 0; i < 360; i++) game.update(DT, CTX);
    assert.equal(game.wind.dx, dx0);
    assert.equal(game.wind.dz, dz0);
  }
  const distinct = new Set(angles.map((a) => a.toFixed(4)));
  assert.ok(distinct.size >= 8, `random wind direction differs across firings (${distinct.size}/16 distinct)`);
  // not just cardinal axes: angles spread around the circle
  const quadrants = new Set(angles.map((a) => (a < -Math.PI / 2 ? 0 : a < 0 ? 3 : a < Math.PI / 2 ? 1 : 2)));
  assert.ok(quadrants.size >= 3, 'wind comes from many directions around the room');
});

// ------------------------------------------------------------- audio --------
test('AudioFx.wind synthesizes a soft gusty breeze + whistling tone safely', () => {
  const fx = new AudioFx();
  assert.equal(fx.wind(), undefined, 'safe no-op without an audio context');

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

  fx.wind();
  assert.equal(started.filter((k) => k === 'osc').length, 1, 'soft whistling tone');
  assert.equal(started.filter((k) => k === 'noise').length, 2, 'gust swell + rustling leaves noise layers');
  started.length = 0;
  fx.muted = true;
  fx.wind();
  assert.equal(started.length, 0, 'muted = silent');
});

// -------------------------------------------------------------- wiring ------
test('scene renders autumn leaf billboards; main passes wind in both views; landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('LEAF_VS') && scene.includes('LEAF_FS'), 'leaf shaders imported');
  assert.ok(scene.includes("createProgram(gl, LEAF_VS, LEAF_FS, 'autumn-leaf')"), 'leaf program compiled');
  assert.ok(scene.includes('this.leafBatch') && scene.includes('MAX_WIND_LEAVES') && scene.includes('buildLeafQuads(wind, viewMatrix)'), 'leaf quad batch built per frame');
  assert.ok(scene.includes('for (const f of leaves)') && scene.includes('wind,') && scene.includes('this.leafBatch.vbo'), 'renderView consumes wind leaves');
  const main = read('src/main.js');
  assert.equal(main.split('wind: game.wind').length - 1, 2, 'both views receive wind');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'wind') return this.fireWind("), 'fire dispatch');
  assert.ok(game.includes('fireWind(') && game.includes('updateWind(') && game.includes('spawnWindLeaf(') && game.includes('this.updateWind(dt)'), 'game methods wired');
  assert.ok(game.includes('windDirectionForAngle(') && game.includes('WIND_LEAF_COLORS') && game.includes('w.dx') && game.includes('w.dz'), 'fixed random wind direction + autumn leaf colours');
  assert.ok(game.includes('this.wind = null;'), 'wind state reset');
  const audio = read('src/audio.js');
  assert.ok(audio.includes('wind()') && audio.includes("wind: 'audio/voice/wind.wav'"));
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('LEAF_VS') && shaderCheck.includes('LEAF_FS') && shaderCheck.includes("check('autumn-leaf'"));
  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(/autumn Wind that blows leaves across the room from one direction for 20 seconds/.test(html), 'landing copy describes Wind');
  assert.ok(/autumn Wind leaves/.test(html), 'feature card mentions autumn Wind leaves');
  const readme = read('README.md');
  assert.ok(readme.includes('**Wind**') && readme.includes('WIND_LEAF_COLORS') && readme.includes('autumn leaves'), 'README documents Wind');
  assert.ok(read('package.json').includes('node tests/wind.test.mjs'), 'test script runs the Wind tests');
});

console.log(`\n${passed} Wind tests passed.`);
