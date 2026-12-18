// Nuke weapon tests: `node tests/nuke.test.mjs`
// One 1-ammo firing detonates a nuclear mushroom cloud at ground zero,
// destroying every planet and spaceship in the blast radius and animating a
// procedural mushroom cloud: flash → fireball → rising stem + toroidal vortex
// cap + ground surge + Wilson condensation ring → cooling smoke → drift/fade.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP, PLANET_SCORE } from '../src/game.js';
import { SHIP_SCORE } from '../src/ships.js';
import { NUKE_VS, NUKE_FS } from '../src/shaders.js';
import {
  NUKE_COLOR,
  NUKE_AMMO,
  NUKE_COOLDOWN,
  NUKE_DURATION,
  NUKE_BLAST_RADIUS,
  NUKE_SPAWN_PAUSE,
  NUKE_FORWARD,
  NUKE_MAX_ACTIVE,
  NUKE_CAP_RADIUS,
  NUKE_INITIAL_HEIGHT,
  NUKE_RISE_HEIGHT,
  NUKE_STEM_RADIUS,
  NUKE_BASE_RADIUS,
  NUKE_RING_RADIUS,
  NUKE_FIRE_COLOR,
  NUKE_ION_COLOR,
  NUKE_FLASH_COLOR,
  NUKE_SMOKE_COLOR,
  NUKE_STEAM_COLOR,
  NUKE_PHASES,
  nukePhaseAt,
  nukeFlashAt,
  nukeHeatAt,
  nukeIonAt,
  nukeCapScaleAt,
  nukeCapSquashAt,
  nukeCapHeightAt,
  nukeStemHeightAt,
  nukeStemWidthAt,
  nukeBaseRadiusAt,
  nukeBaseAlphaAt,
  nukeCondensationAt,
  nukeCondensationScaleAt,
  nukeCondensationHeightAt,
  nukeSmokeAt,
  nukeSteamAt,
  nukeCloudAlphaAt,
} from '../src/nuke.js';
import {
  buildNukeCap,
  buildNukeStem,
  buildNukeBaseSurge,
  buildNukeCondensationRing,
} from '../src/geometry.js';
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
  const effects = {
    particles: [],
    bursts: [],
    explosions: [],
    reset() { this.particles.length = 0; this.bursts.length = 0; this.explosions.length = 0; },
    spawnColorBurst(pos, color, count, r) { this.bursts.push({ pos: pos.slice(), color: color && color.slice(), count, r }); },
    spawnDust() {},
    spawnExplosion(pos, palette, r, scale) { this.explosions.push({ pos: pos.slice(), scale }); },
    addBeam() {},
    addParticle(p) { this.particles.push(p); },
  };
  const audio = {
    nukeCalls: 0, nuclearCalls: 0, shoots: 0, explosions: 0, pickups: 0, hits: 0,
    nuke() { this.nukeCalls++; },
    nuclear() { this.nuclearCalls++; },
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
    hit() { this.hits++; },
  };
  const debris = {
    chunks: [], calls: [], shipCalls: [],
    clear() { this.calls.length = 0; this.shipCalls.length = 0; },
    shatter(...a) { this.calls.push(a); },
    shatterShip(...a) { this.shipCalls.push(a); },
  };
  const explosions = { calls: [], clear() { this.calls.length = 0; }, spawn(pos, opts) { this.calls.push({ pos, opts }); } };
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

function addShip(game, x = 0, y = 1.6, z = -1.0) {
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true, 'ship spawned');
  const ship = game.ships[game.ships.length - 1];
  ship.startX = x; ship.startY = y; ship.startZ = z;
  ship.x = x; ship.y = y; ship.z = z;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0; ship.length = 999;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  return ship;
}

function step(game, seconds, ctx = CTX, dt = DT) {
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) game.update(dt, ctx);
}

// ---------------------------------------------------------------- weapon ----
test('Nuke is a 1-ammo nuclear-crimson weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.nuke;
  assert.ok(def, 'WEAPONS.nuke exists');
  assert.equal(def.name, 'Nuke');
  assert.equal(def.ammo, 1, 'one mushroom cloud per crystal');
  assert.equal(def.cooldown, 3.0);
  assert.equal(def.duration, NUKE_DURATION);
  assert.equal(def.radius, NUKE_BLAST_RADIUS);
  assert.equal(def.spawnPause, NUKE_SPAWN_PAUSE);
  assert.equal(NUKE_AMMO, 1);
  assert.equal(NUKE_COOLDOWN, 3.0);
  assert.equal(NUKE_DURATION, 14.0);
  assert.equal(NUKE_BLAST_RADIUS, 5.0);
  assert.equal(NUKE_SPAWN_PAUSE, 4.0);
  assert.equal(NUKE_FORWARD, 2.4);
  assert.equal(NUKE_MAX_ACTIVE, 3);
  assert.ok(NUKE_CAP_RADIUS > 0.6 && NUKE_CAP_RADIUS < 1);
  assert.ok(NUKE_RISE_HEIGHT > 1 && NUKE_RISE_HEIGHT < 2.5);
  assert.ok(NUKE_STEM_RADIUS > 0.1 && NUKE_STEM_RADIUS < 0.5);
  assert.ok(NUKE_BASE_RADIUS > 0.5 && NUKE_BASE_RADIUS < 1.5);
  assert.ok(NUKE_RING_RADIUS > 0.3 && NUKE_RING_RADIUS < 1);
  assert.deepEqual(NUKE_FIRE_COLOR, [1.0, 0.44, 0.10]);
  assert.deepEqual(NUKE_ION_COLOR, [0.34, 0.30, 1.0]);
  assert.deepEqual(NUKE_FLASH_COLOR, [1.0, 0.96, 0.86]);
  assert.equal(NUKE_SMOKE_COLOR.length, 3);
  assert.equal(NUKE_STEAM_COLOR.length, 3);
  assert.deepEqual(NUKE_PHASES, ['flash', 'fireball', 'rise', 'mushroom', 'drift', 'done']);

  assert.deepEqual(def.color, NUKE_COLOR);
  assert.ok(NUKE_COLOR[0] > NUKE_COLOR[1] && NUKE_COLOR[1] > NUKE_COLOR[2], 'warm nuclear crimson (R > G > B)');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'nuke') continue;
    const same = w.color.every((v, i) => Math.abs(v - NUKE_COLOR[i]) < 1e-9);
    assert.ok(!same, `Nuke colour differs from ${k}`);
  }

  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  const iSlow = order.indexOf('slowmotion');
  const iAnn = order.indexOf('annihilator');
  const iCh = order.indexOf('charlie');
  const iDu = order.indexOf('dumpling');
  const iNu = order.indexOf('nuke');
  assert.equal(iAnn, iSlow + 1);
  assert.equal(iCh, iAnn + 1);
  assert.equal(iDu, iCh + 1);
  assert.equal(iNu, iDu + 1, 'Nuke comes right after Dumpling');
  assert.equal(order[iNu + 1], 'echoblaster', 'the extended arsenal (#53 Echo Blaster onward) follows Nuke');
  assert.equal(order[order.length - 1], 'meteorstrike', 'Meteor Strike (#156) is the last weapon before wrapping to the blaster');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('nuke'), 'Nuke crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  const N = 15300;
  for (let i = 0; i < N; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/${N})`);
  assert.ok(Math.abs(picks.nuke / N - 1 / 155) < 0.02, `Nuke pick rate ~1/155 (${picks.nuke}/${N})`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'nuke' && guard < 170);
  assert.equal(game.weapon.type, 'nuke', 'cycleWeapon reaches Nuke');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.getWeaponInfo().name, 'Nuke');
  assert.equal(game.cycleWeapon(), 'echoblaster', 'next weapon after Nuke is Echo Blaster (extended arsenal #53)');
  // the 104 appended weapons sit between Nuke and the wrap back to the blaster
  for (let i = 0; i < 104; i++) game.cycleWeapon();
  assert.equal(game.weapon.type, 'blaster', 'after the extended arsenal the cycle wraps to the blaster');
  assert.equal(game.cycleWeapon(-1), 'meteorstrike', 'previous weapon before the blaster is Meteor Strike (#156)');
  for (let i = 0; i < 104; i++) game.cycleWeapon(-1);
  assert.equal(game.weapon.type, 'nuke', 'previous weapon before Echo Blaster is Nuke');
  assert.equal(game.cycleWeapon(-1), 'dumpling', 'previous weapon before Nuke is Dumpling');
  assert.equal(game.cycleWeapon(-1), 'charlie', 'previous weapon before Dumpling is Charlie');

  assert.equal(VOICE_LINES.nuke, 'audio/voice/nuke.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.nuke)), 'nuke.wav voice line exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"nuke"') && script.includes('Nuke!'), 'voice generation script includes Nuke');
  assert.equal(Object.keys(VOICE_LINES).length, 156, '156 weapon voice lines');
});

// ---------------------------------------------------- animation profiles ----
test('mushroom cloud animation profiles follow the researched stages: flash → fireball → rise (toroidal cap + stem + base surge + Wilson ring) → stabilised mushroom → drift/fade', () => {
  assert.equal(nukePhaseAt(-1), 'done');
  assert.equal(nukePhaseAt(0.05), 'flash');
  assert.equal(nukePhaseAt(0.5), 'fireball');
  assert.equal(nukePhaseAt(2.0), 'rise');
  assert.equal(nukePhaseAt(6.0), 'mushroom');
  assert.equal(nukePhaseAt(10.0), 'drift');
  assert.equal(nukePhaseAt(14.0), 'done');
  // full-screen flash: quick attack to 1, fast exponential decay, gone by 1.2 s
  assert.equal(nukeFlashAt(-1), 0);
  assert.equal(nukeFlashAt(0), 0);
  assert.ok(near(nukeFlashAt(0.05), 1, 1e-9), 'flash peaks at 0.05 s');
  assert.ok(nukeFlashAt(0.3) < 0.3 && nukeFlashAt(0.3) > 0.05, 'flash decays fast');
  assert.ok(nukeFlashAt(0.8) < 0.02);
  assert.equal(nukeFlashAt(1.2), 0);
  // incandescence: white-hot → yellow → orange → dark red → no visible glow
  assert.equal(nukeHeatAt(-1), 0);
  assert.ok(near(nukeHeatAt(0), 1, 1e-9), 'white-hot at detonation');
  let prevHeat = 1;
  for (const a of [0.2, 0.5, 1.0, 2.0, 3.0, 4.5]) {
    const h = nukeHeatAt(a);
    assert.ok(h < prevHeat && h > 0, `heat cools at ${a} s (${h.toFixed(3)})`);
    prevHeat = h;
  }
  assert.equal(nukeHeatAt(5.5), 0, 'no visible incandescence after 5.5 s');
  assert.equal(nukeHeatAt(9), 0);
  // blue-violet ionized-air glow early, gone by 2.9 s
  assert.equal(nukeIonAt(0), 1);
  assert.ok(nukeIonAt(0.5) < 1 && nukeIonAt(0.5) > 0.2);
  assert.ok(nukeIonAt(1.5) > 0 && nukeIonAt(1.5) < nukeIonAt(0.5));
  assert.equal(nukeIonAt(2.9), 0);
  // cap scale: small hot fireball → expands into the vortex roll → spreads laterally
  assert.ok(nukeCapScaleAt(0) > 0.15 && nukeCapScaleAt(0) < 0.3);
  assert.ok(nukeCapScaleAt(0.5) > nukeCapScaleAt(0));
  assert.ok(nukeCapScaleAt(2.2) > 0.7 && nukeCapScaleAt(2.2) < 0.85);
  assert.ok(nukeCapScaleAt(9) > nukeCapScaleAt(2.2), 'cap spreads out during stabilisation');
  assert.ok(nukeCapScaleAt(9) * 1.12 < 1.25, 'cap outer radius stays inside the room (~1.07 m)');
  assert.equal(nukeCapScaleAt(-1), 0);
  // cap squash: nearly spherical fireball flattens into the mushroom dome
  assert.ok(near(nukeCapSquashAt(0), 1.15, 1e-9));
  assert.ok(nukeCapSquashAt(2.0) < 1.15 && nukeCapSquashAt(2.0) > 0.68);
  assert.ok(near(nukeCapSquashAt(6), 0.68, 1e-9), 'flattened dome by ~4.5 s');
  // cap height: rises like a hot-air balloon then drifts slightly higher
  assert.ok(near(nukeCapHeightAt(0), NUKE_INITIAL_HEIGHT, 1e-9));
  let prevY = 0;
  for (const a of [0.5, 1.5, 3.0, 5.2]) {
    const y = nukeCapHeightAt(a);
    assert.ok(y > prevY, `cap rises at ${a} s (${y.toFixed(3)} m)`);
    prevY = y;
  }
  assert.ok(nukeCapHeightAt(5.2) > 1.8 && nukeCapHeightAt(5.2) < 2.0);
  assert.ok(nukeCapHeightAt(10) > nukeCapHeightAt(5.2));
  assert.ok(nukeCapHeightAt(10) < 2.15, 'stabilised cap stays below the ceiling');
  // stem stretches with the cap and widens as afterwinds pull the column up
  assert.equal(nukeStemHeightAt(-1), 0.05);
  assert.ok(nukeStemHeightAt(0) > 0.1);
  assert.ok(nukeStemHeightAt(5.2) > nukeStemHeightAt(1.0));
  assert.ok(nukeStemHeightAt(5.2) < nukeCapHeightAt(5.2), 'stem ends just below the cap centre');
  assert.ok(nukeStemWidthAt(0) < nukeStemWidthAt(1.0) && nukeStemWidthAt(1.0) < nukeStemWidthAt(5));
  assert.ok(near(nukeStemWidthAt(5), NUKE_STEM_RADIUS, 1e-6));
  // ground surge ring blasts outward then fades (3–7.5 s)
  assert.ok(nukeBaseRadiusAt(0) < nukeBaseRadiusAt(1.0) && nukeBaseRadiusAt(1.0) < nukeBaseRadiusAt(6));
  assert.ok(nukeBaseRadiusAt(6) * 1.08 < 1.5, 'ground surge stays in the room (~1.36 m radius)');
  assert.equal(nukeBaseAlphaAt(-0.1), 0);
  assert.ok(nukeBaseAlphaAt(0.5) > 0.8);
  assert.ok(nukeBaseAlphaAt(5) > 0 && nukeBaseAlphaAt(5) < nukeBaseAlphaAt(2));
  assert.equal(nukeBaseAlphaAt(7.5), 0);
  // Wilson condensation ring: blooms ~0.15 s, peaks around 1.5 s, gone by 2.9 s
  assert.equal(nukeCondensationAt(0.15), 0);
  assert.ok(nukeCondensationAt(0.5) > 0.4);
  let peak = 0;
  let peakA = 0;
  for (let a = 0.2; a < 2.9; a += 0.05) {
    const v = nukeCondensationAt(a);
    if (v > peak) { peak = v; peakA = a; }
  }
  assert.ok(peak > 0.95 && peakA > 1.0 && peakA < 1.9, `Wilson ring peaks mid-rise (${peak.toFixed(2)} at ${peakA.toFixed(2)} s)`);
  assert.equal(nukeCondensationAt(2.9), 0);
  assert.ok(nukeCondensationScaleAt(2.5) > nukeCondensationScaleAt(0.3), 'condensation ring expands outward');
  assert.ok(nukeCondensationHeightAt(2.0) > nukeCondensationHeightAt(0.3), 'condensation ring rises with the fireball');
  // dust/smoke and steam evolution
  assert.equal(nukeSmokeAt(0.2), 0);
  assert.ok(nukeSmokeAt(2.0) > 0.2 && nukeSmokeAt(4.5) === 1);
  assert.ok(nukeSteamAt(0.5) < nukeSteamAt(2.0));
  assert.ok(nukeSteamAt(2.0) > 0.8);
  assert.ok(nukeSteamAt(7.0) > 0 && nukeSteamAt(7.0) < nukeSteamAt(2.0));
  assert.equal(nukeSteamAt(9.0), 0);
  // cloud alpha: appears with the flash, holds, disperses between 8.5 and 14 s
  assert.equal(nukeCloudAlphaAt(-1), 0);
  assert.equal(nukeCloudAlphaAt(0), 0);
  assert.ok(nukeCloudAlphaAt(0.05) > 0.4 && near(nukeCloudAlphaAt(1), 1, 1e-9));
  assert.ok(near(nukeCloudAlphaAt(8.5), 1, 1e-9));
  assert.ok(nukeCloudAlphaAt(11) > 0 && nukeCloudAlphaAt(11) < 1);
  assert.equal(nukeCloudAlphaAt(14), 0);
  assert.equal(nukeCloudAlphaAt(20), 0);
});

// --------------------------------------------------------------- firing -----
test('firing Nuke at a planet detonates under it: destroys planets + spaceships inside the 5 m blast radius, leaves far targets, plays its own nuke sound, pauses spawns and starts the cloud', () => {
  const { game, effects, audio, debris, explosions } = makeGame(21);
  game.reset();
  game.setStars([]);
  const target = addPlanet(game, 0, 1.6, -1.6, 0.22); // aimed planet: ground zero (0, 0, -1.6)
  const nearP = addPlanet(game, 0.5, 1.6, -1.2, 0.2); // ~2.06 m from ground zero → destroyed
  const farP = addPlanet(game, -2.7, 1.6, 2.45, 0.2); // ~5.12 m → survives
  const nearS = addShip(game, 0.8, 1.6, -2.0); // ~0.92 m → destroyed
  const farS = addShip(game, -2.6, 1.6, 2.4); // ~5.04 m → survives
  game.setWeapon('nuke');
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'nuke');
  assert.equal(res.targetKind, 'planet');
  assert.equal(res.x, 0, 'ground zero under the aimed planet (x)');
  assert.equal(res.y, 0, 'ground zero on the real floor');
  assert.equal(res.z, -1.6, 'ground zero under the aimed planet (z)');
  assert.equal(res.radius, 5.0);
  assert.equal(res.planetsHit, 2, 'aimed planet + near planet destroyed');
  assert.equal(res.shipsHit, 1, 'near spaceship destroyed');
  assert.equal(res.hitCount, 3);
  assert.equal(game.weapon.type, 'blaster', '1-ammo Nuke reverts to the blaster immediately');
  assert.equal(game.weapon.ammo, Infinity);
  assert.equal(audio.nukeCalls, 1, 'own synthesized nuke detonation sound once');
  assert.equal(audio.nuclearCalls, 0, 'never uses the Annihilator nuclear sample');
  assert.equal(audio.shoots, 0);
  assert.equal(audio.explosions, 1, 'the destroyed spaceship plays its usual explosion sound');
  // cloud state
  assert.equal(game.nukes.length, 1);
  const cloud = game.nukes[0];
  assert.equal(res.nuke, cloud);
  assert.equal(cloud.x, 0); assert.equal(cloud.y, 0); assert.equal(cloud.z, -1.6);
  assert.equal(cloud.age, 0);
  assert.equal(cloud.duration, 14);
  assert.equal(cloud.radius, 5);
  assert.ok(Number.isFinite(cloud.seed));
  assert.equal(cloud.destroyed, 3, 'cloud tracks 3 destroyed targets');
  // destruction results
  assert.ok(!game.planets.includes(target), 'aimed planet destroyed');
  assert.ok(!game.planets.includes(nearP), 'near planet destroyed');
  assert.ok(game.planets.includes(farP), 'planet beyond 5 m survives');
  assert.equal(farP.hp, PLANET_HP);
  assert.ok(!game.ships.includes(nearS), 'near spaceship destroyed');
  assert.ok(game.ships.includes(farS), 'spaceship beyond 5 m survives');
  assert.equal(game.destroyed, 3);
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, 2 * PLANET_SCORE + SHIP_SCORE, 'normal destruction score (+100 each planet, +150 ship)');
  assert.equal(debris.calls.length, 2, 'Voronoi debris for both planets');
  assert.equal(debris.shipCalls.length, 1, 'blocky debris for the ship');
  assert.ok(debris.calls.every((c) => c[2].power === 1.8), 'oversized blast power 1.8');
  assert.ok(debris.shipCalls.every((c) => c[2].power === 1.8));
  assert.equal(effects.explosions.length, 3, '2 planet + 1 ship blast bursts');
  assert.equal(effects.explosions.filter((e) => e.scale === 1.45).length, 2, 'planets use explosionScale 1.45');
  assert.equal(effects.explosions.filter((e) => e.scale === 1.2).length, 1, 'spaceship uses explosionScale 1.2');
  assert.ok(explosions.calls.length >= 4, 'detonation fireball + 2 planet + ship explosions');
  assert.equal(explosions.calls[0].opts.size, 2.1, 'big 2.1 m detonation fireball');
  assert.equal(game.spawnPause, NUKE_SPAWN_PAUSE, 'planet spawns pause for 4 s while the cloud rises');
  // detonation particles: floor-hugging dust surge + rising embers
  const dust = effects.particles.filter((p) => p.drag === 1.7 && p.gravity === 0.3);
  const embers = effects.particles.filter((p) => p.gravity === -0.6 && p.r === 1.0);
  assert.equal(dust.length, 26, '26 radial floor dust/fire puffs');
  assert.equal(embers.length, 18, '18 rising embers');
  assert.ok(dust.every((p) => p.life > 0 && p.maxLife === p.life));
  assert.ok(dust.some((p) => p.r === NUKE_FIRE_COLOR[0] && p.g === NUKE_FIRE_COLOR[1]) && dust.some((p) => p.r === NUKE_SMOKE_COLOR[0] && p.g === NUKE_SMOKE_COLOR[1]), 'dust mixes fire and smoke colours');
  assert.ok(effects.bursts.length >= 2, 'white-hot + fire colour bursts at detonation');

  // aiming at a spaceship puts ground zero under the ship
  const g2 = makeGame(22);
  g2.game.reset();
  g2.game.setStars([]);
  const ship = addShip(g2.game, 0.15, 1.6, -1.2);
  g2.game.setWeapon('nuke');
  const r2 = g2.game.fire(RAY, 'test');
  assert.equal(r2.targetKind, 'ship');
  assert.equal(r2.x, 0.15); assert.equal(r2.z, -1.2);
  assert.equal(r2.shipsHit, 1);
  assert.ok(!g2.game.ships.includes(ship));

  // no target: ground zero 2.4 m ahead along the aim, clamped inside the room
  const g3 = makeGame(23);
  g3.game.reset();
  g3.game.setStars([]);
  g3.game.setWeapon('nuke');
  const r3 = g3.game.fire(RAY, 'test');
  assert.equal(r3.targetKind, null);
  assert.ok(near(r3.x, 0, 1e-12));
  assert.ok(near(r3.z, HEAD[2] - NUKE_FORWARD, 1e-12), '2.4 m ahead (-Z)');
  assert.equal(r3.hitCount, 0);
  assert.equal(g3.audio.nukeCalls, 1, 'nuke sound plays even with an empty room');
  assert.equal(g3.explosions.calls.length, 1, 'detonation fireball still spawns');
  assert.equal(g3.game.nukes.length, 1);
  const diag = [Math.SQRT1_2, 0, Math.SQRT1_2];
  g3.game.setWeapon('nuke');
  const r4 = g3.game.fire({ origin: [2.5, 1.6, 2.0], dir: diag }, 'test');
  assert.ok(near(r4.x, 2.8 - 0.25, 1e-9) && near(r4.z, 2.5 - 0.25, 1e-9), 'ground zero clamped inside the room bounds');
  assert.equal(r4.y, 0);

  // legacy audio stub without nuke(): shoot + explode fallback, never nuclear
  const g4 = makeGame(24);
  g4.game.reset();
  g4.game.setStars([]);
  g4.game.audio.nuke = undefined;
  addPlanet(g4.game, 0, 1.6, -1.6);
  g4.game.setWeapon('nuke');
  g4.game.fire(RAY, 'test');
  assert.equal(g4.audio.shoots, 1, 'legacy fallback plays shoot()');
  assert.equal(g4.audio.explosions, 1, 'legacy fallback plays explode() when targets are hit');
  assert.equal(g4.audio.nuclearCalls, 0, 'still never uses the nuclear sample');
  const g5 = makeGame(25);
  g5.game.reset();
  g5.game.setStars([]);
  g5.game.audio.nuke = undefined;
  g5.game.setWeapon('nuke');
  g5.game.fire(RAY, 'test');
  assert.equal(g5.audio.shoots, 1);
  assert.equal(g5.audio.explosions, 0, 'empty-room legacy fallback only plays shoot()');

  // at most 3 active clouds; oldest shifted out;
  const g6 = makeGame(26);
  g6.game.reset();
  g6.game.setStars([]);
  for (let i = 0; i < 4; i++) {
    g6.game.setWeapon('nuke');
    g6.game.fire(RAY, 'test');
  }
  assert.equal(g6.game.nukes.length, NUKE_MAX_ACTIVE, '3 active clouds max');
  assert.deepEqual(g6.game.nukes.map((n) => n.id), [2, 3, 4], 'oldest cloud shifted out');
});

// --------------------------------------------------- cloud lifecycle --------
test('mushroom clouds age over 14 s (Slow Motion slows them), expire and are cleared on reset', () => {
  const { game } = makeGame(31);
  game.reset();
  game.setStars([]);
  game.setWeapon('nuke');
  game.fire(RAY, 'test');
  const cloud = game.nukes[0];
  step(game, 1.0, CTX);
  assert.ok(cloud.age > 0.99 && cloud.age < 1.01, 'cloud age advances with world dt');
  assert.equal(game.nukes.length, 1);
  step(game, 12.8, CTX);
  assert.equal(game.nukes.length, 1, 'still present just before 14 s');
  assert.ok(cloud.age > 13.75 && cloud.age < 13.85);
  step(game, 0.25, CTX);
  assert.equal(game.nukes.length, 0, 'cloud expires at 14 s');
  assert.equal(game.nukes[0], undefined);

  // multiple clouds age independently; reset clears them
  const g2 = makeGame(32);
  g2.game.reset();
  g2.game.setStars([]);
  g2.game.setWeapon('nuke');
  g2.game.fire(RAY, 'test');
  step(g2.game, 3.0, CTX);
  g2.game.setWeapon('nuke');
  g2.game.fire(RAY, 'test');
  assert.equal(g2.game.nukes.length, 2);
  const ages = g2.game.nukes.map((n) => n.age);
  assert.ok(ages[0] > 2.9 && ages[1] < 0.01, 'second cloud starts at age 0');
  g2.game.reset();
  assert.equal(g2.game.nukes.length, 0);
  assert.equal(g2.game.nukeNextId, 1);
  assert.equal(g2.game.spawnPause, 0);

  // Slow Motion (timeScale 0.1) slows the cloud animation to world time
  const g3 = makeGame(33);
  g3.game.reset();
  g3.game.setStars([]);
  g3.game.timeScale = 0.1;
  g3.game.setWeapon('nuke');
  g3.game.fire(RAY, 'test');
  step(g3.game, 1.0, CTX);
  assert.ok(g3.game.nukes[0].age > 0.08 && g3.game.nukes[0].age < 0.12, '1 real second ages the cloud 0.1 s in Slow Motion');
});

// ------------------------------------------------------ geometry + shader ---
test('Nuke geometry + shaders: toroidal cap, billowing stem, ground surge and Wilson ring meshes; NUKE_VS billows + NUKE_FS runs fire → smoke with additive glow mode', () => {
  const cap = buildNukeCap();
  const stem = buildNukeStem();
  const base = buildNukeBaseSurge();
  const ring = buildNukeCondensationRing();
  assert.equal(cap.count, 48 * 28 * 6, 'cap torus 48 × 28 grid');
  assert.equal(stem.count, 18 * 30 * 6, 'stem lathe 18 × 30 grid');
  assert.equal(base.count, 40 * 20 * 6, 'base surge 40 × 20 grid');
  assert.equal(ring.count, 44 * 12 * 6, 'condensation ring 44 × 12 grid');
  for (const [name, m] of [['cap', cap], ['stem', stem], ['base', base], ['ring', ring]]) {
    assert.equal(m.positions.length, m.count * 3, `${name} positions`);
    assert.equal(m.normals.length, m.count * 3, `${name} normals`);
    assert.equal(m.uvs.length, m.count * 2, `${name} uvs`);
    assert.ok(m.positions.every(Number.isFinite) && m.normals.every(Number.isFinite) && m.uvs.every(Number.isFinite), `${name} data finite`);
    for (let i = 0; i < m.normals.length; i += 3) {
      const l = Math.hypot(m.normals[i], m.normals[i + 1], m.normals[i + 2]);
      assert.ok(Math.abs(l - 1) < 1e-4, `${name} unit normals`);
    }
    assert.ok(m.uvs.every((v) => v >= 0 && v <= 1 + 1e-9), `${name} uv 0..1`);
  }
  // cap torus: outer radius 1.12, tube ±0.50, small central dimple 0.12
  let capR = 0, capY = 0, capInner = Infinity;
  for (let i = 0; i < cap.count; i++) {
    const x = cap.positions[i * 3], y = cap.positions[i * 3 + 1], z = cap.positions[i * 3 + 2];
    const r = Math.hypot(x, z);
    capR = Math.max(capR, r);
    capY = Math.max(capY, Math.abs(y));
    capInner = Math.min(capInner, r);
  }
  assert.ok(near(capR, 1.12, 1e-6), `cap outer radius 1.12 (${capR})`);
  assert.ok(near(capY, 0.50, 1e-6), `cap tube radius 0.50 (${capY})`);
  assert.ok(near(capInner, 0.12, 1e-6), `cap dimple radius 0.12 (${capInner})`);
  // stem lathe: y 0..1, base radius 1.25, waist 0.47, flared top 1.05
  let stemMinY = Infinity, stemMaxY = -Infinity, stemBaseR = 0, stemTopR = 0, stemMinR = Infinity;
  for (let i = 0; i < stem.count; i++) {
    const x = stem.positions[i * 3], y = stem.positions[i * 3 + 1], z = stem.positions[i * 3 + 2];
    const r = Math.hypot(x, z);
    stemMinY = Math.min(stemMinY, y); stemMaxY = Math.max(stemMaxY, y);
    if (y < 1e-6) stemBaseR = Math.max(stemBaseR, r);
    if (y > 1 - 1e-6) stemTopR = Math.max(stemTopR, r);
    if (y > 0.3 && y < 0.6) stemMinR = Math.min(stemMinR, r);
  }
  assert.ok(near(stemMinY, 0, 1e-6) && near(stemMaxY, 1, 1e-6), 'stem spans y 0..1');
  assert.ok(near(stemBaseR, 1.25, 1e-6), `stem base radius 1.25 (${stemBaseR})`);
  assert.ok(near(stemMinR, 0.47, 0.01), `stem waist ~0.47 (${stemMinR})`);
  assert.ok(near(stemTopR, 1.05, 1e-6), `stem top flare 1.05 (${stemTopR})`);
  // base surge and ring dimensions
  let baseR = 0, baseY = 0, ringR = 0, ringY = 0;
  for (let i = 0; i < base.count; i++) {
    baseR = Math.max(baseR, Math.hypot(base.positions[i * 3], base.positions[i * 3 + 2]));
    baseY = Math.max(baseY, Math.abs(base.positions[i * 3 + 1]));
  }
  for (let i = 0; i < ring.count; i++) {
    ringR = Math.max(ringR, Math.hypot(ring.positions[i * 3], ring.positions[i * 3 + 2]));
    ringY = Math.max(ringY, Math.abs(ring.positions[i * 3 + 1]));
  }
  assert.ok(near(baseR, 1.08, 1e-6) && near(baseY, 0.34, 1e-6), 'base surge torus 1.08 outer / 0.34 tube');
  assert.ok(near(ringR, 1.10, 1e-6) && near(ringY, 0.10, 1e-6), 'Wilson ring torus 1.10 outer / 0.10 tube');

  // shaders
  assert.ok(NUKE_VS.startsWith('#version 300 es'), 'NUKE_VS GLSL ES 3.00');
  assert.ok(NUKE_VS.includes('layout(location = 0) in vec3 aPosition;') && NUKE_VS.includes('layout(location = 1) in vec3 aNormal;') && NUKE_VS.includes('layout(location = 2) in vec2 aUv;'), 'pos3 + normal3 + uv2 attributes');
  for (const u of ['uniform mat4 uModel;', 'uniform mat4 uViewProj;', 'uniform float uTime;', 'uniform float uAge;', 'uniform float uPart;', 'uniform float uBillow;', 'uniform float uSeed;']) {
    assert.ok(NUKE_VS.includes(u), `NUKE_VS declares ${u}`);
  }
  assert.ok(NUKE_VS.includes('if (uPart < 0.5)') && NUKE_VS.includes('p.xz = vec2(cs * p.x - sn * p.z, sn * p.x + cs * p.z);'), 'cap swirls/rolls');
  assert.ok(NUKE_VS.includes('} else if (uPart < 1.5)') && NUKE_VS.includes('p.x += sin(v * 4.5 + t * 0.8 + uSeed) * 0.055 * v * v;'), 'stem boils upward with chimney sway');
  assert.ok(NUKE_VS.includes('} else if (uPart < 2.5)') && NUKE_VS.includes('p.y = max(p.y, 0.02);'), 'base surge ripples along the floor');
  assert.ok(NUKE_FS.startsWith('#version 300 es') && NUKE_FS.includes('out vec4 outColor;'), 'NUKE_FS GLSL ES 3.00');
  for (const u of ['uniform vec3 uCamPos;', 'uniform float uTime;', 'uniform float uAge;', 'uniform float uHeat;', 'uniform float uSteam;', 'uniform float uSmoke;', 'uniform float uAlpha;', 'uniform float uSeed;', 'uniform float uPart;', 'uniform float uMode;', 'uniform vec3 uGlowColor;', 'uniform float uGlowStrength;']) {
    assert.ok(NUKE_FS.includes(u), `NUKE_FS declares ${u}`);
  }
  assert.ok(NUKE_FS.includes('if (uMode > 0.5)') && NUKE_FS.includes('outColor = vec4(uGlowColor * uGlowStrength * glow, 1.0);'), 'additive fireball/ionized-air glow pass');
  assert.ok(NUKE_FS.includes('if (part > 2.5)') && NUKE_FS.includes('mix(vec3(0.70, 0.79, 0.89), vec3(0.98, 0.99, 1.0), billow)'), 'Wilson condensation ring is pale blue-white vapour');
  assert.ok(NUKE_FS.includes('float nFbm(vec3 p)') && NUKE_FS.includes('float billow = clamp(f1 * 0.65 + f2 * 0.35, 0.0, 1.0);'), 'billowing fbm density');
  assert.ok(NUKE_FS.includes('vec3 fireRed = vec3(0.62, 0.08, 0.015);') && NUKE_FS.includes('vec3 fireWhite = vec3(1.0, 0.97, 0.88);'), 'incandescent red → white fire ramp');
  assert.ok(NUKE_FS.includes('vec3 fireCol = mix(fireRed, fireOrange') && NUKE_FS.includes('fireCol = mix(fireCol, fireYellow') && NUKE_FS.includes('fireCol = mix(fireCol, fireWhite'), 'white-hot → yellow → orange → dark red');
  assert.ok(NUKE_FS.includes('vec3 ash = mix(vec3(0.15, 0.12, 0.10)') && NUKE_FS.includes('vec3 dust = mix(vec3(0.30, 0.24, 0.19)') && NUKE_FS.includes('vec3 steam = mix(vec3(0.62, 0.66, 0.70)'), 'ash / dust / steam albedos');
  assert.ok(NUKE_FS.includes('smokeCol += fireOrange * heat * under * 0.50'), 'warm fireball underglow on the smoke');
  assert.ok(NUKE_FS.includes('vec3 col = mix(smokeCol, fireCol * 1.45 + smokeCol * 0.22, clamp(inc * 0.92, 0.0, 1.0));'), 'fire → cooling smoke blend');
  assert.ok(NUKE_FS.includes('outColor = vec4(col, uAlpha);'), 'alpha fade output');
});

// ---------------------------------------------------------------- audio -----
test('AudioFx.nuke synthesizes a huge nuclear blast (flash crack, sub drop 105→26 Hz, triangle body, rolling thunder), respects mute, no-noise and errors', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.nuke(), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const oscTypes = [];
    const tracks = [];
    const filterInfo = [];
    const gains = [];
    const param = (track = null, sink = null) => ({
      value: 0,
      setValueAtTime(v) { if (track) track.start.push(v); if (sink) sink.start.push(v); },
      exponentialRampToValueAtTime(v) { if (track) track.ramps.push(v); if (sink) sink.ramps.push(v); },
    });
    const ctx = {
      state: 'running',
      resume() { return Promise.resolve(); },
      currentTime: 4.0,
      createOscillator() {
        const info = { type: '' };
        const track = { start: [], ramps: [] };
        oscTypes.push(info);
        tracks.push(track);
        return {
          get type() { return info.type; }, set type(v) { info.type = v; },
          frequency: param(track), connect() {},
          start(t) { started.push(['osc', t]); }, stop(t) { started.push(['stop', t]); },
        };
      },
      createBufferSource() {
        return { buffer: null, connect() {}, start(t) { started.push(['noise', t]); }, stop() {} };
      },
      createBiquadFilter() {
        const info = { type: '', Q: { value: 0 }, freq: { start: [], ramps: [] } };
        filterInfo.push(info);
        return {
          get type() { return info.type; }, set type(v) { info.type = v; },
          Q: info.Q, frequency: param(null, info.freq), connect() {},
        };
      },
      createGain() {
        const track = { start: [], ramps: [] };
        gains.push(track);
        return { gain: param(track), connect() {} };
      },
    };
    const fx = new AudioFx();
    fx.ctx = ctx;
    fx.master = { connect() {} };
    fx.noiseBuffer = withNoise ? {} : null;
    fx.muted = false;
    return { fx, started, oscTypes, tracks, filterInfo, gains };
  }

  const s = makeStub(true);
  s.fx.nuke();
  assert.equal(s.started.filter((e) => e[0] === 'osc').length, 2, 'sub-bass + blast-body oscillators');
  assert.deepEqual(s.oscTypes.map((o) => o.type), ['sine', 'triangle']);
  assert.ok(near(s.tracks[0].start[0], 105, 1e-9) && near(s.tracks[0].ramps[0], 26, 1e-9), 'sub-bass pressure drop 105 → 26 Hz');
  assert.ok(near(s.tracks[1].start[0], 72, 1e-9) && near(s.tracks[1].ramps[0], 34, 1e-9), 'triangle blast body 72 → 34 Hz');
  assert.ok(s.gains.some((g) => g.ramps.includes(0.52)), 'sub envelope peaks at 0.52');
  assert.ok(s.gains.some((g) => g.ramps.includes(0.22)), 'body envelope peaks at 0.22');
  assert.equal(s.started.filter((e) => e[0] === 'noise').length, 2, 'flash crack + rolling thunder noise');
  const hp = s.filterInfo.find((f) => f.type === 'highpass');
  assert.ok(hp && near(hp.freq.start[0], 1800, 1e-9), 'high-pass blinding flash crack at 1800 Hz');
  const lp = s.filterInfo.find((f) => f.type === 'lowpass');
  assert.ok(lp && near(lp.freq.start[0], 880, 1e-9) && near(lp.freq.ramps[0], 95, 1e-9), 'rolling thunder low-pass sweeps 880 → 95 Hz');
  assert.ok(s.gains.some((g) => g.ramps.includes(0.34)), 'flash crack peak 0.34');
  assert.ok(s.gains.some((g) => g.ramps.includes(0.46) && g.ramps.includes(0.16)), 'rumble envelope 0.46 → 0.16 → fade');

  const s2 = makeStub(false);
  s2.fx.nuke();
  assert.equal(s2.started.filter((e) => e[0] === 'noise').length, 0, 'no noise without a noise buffer');
  assert.equal(s2.started.filter((e) => e[0] === 'osc').length, 2, 'oscillators still run');

  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.nuke();
  assert.equal(s3.started.length, 0, 'muted = silent');

  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.nuke(), undefined, 'errors swallowed');
});

// -------------------------------------------------------------- wiring ------
test('wiring: Nuke registration, blast + cloud methods, geometry + shaders + scene passes + flash, shader-check, audio, voice, loader, landing page, README and test chain', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const game = read('src/game.js');
  assert.ok(game.includes("from './nuke.js'"), 'imports nuke module');
  assert.ok(game.includes("if (wtype === 'nuke') return this.fireNuke(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('fireNuke(o, d, p0, def, sourceId) {') && game.includes('updateNukes(dt) {'), 'Nuke methods');
  assert.ok(game.includes('this.updateNukes(dt);'), 'update loop ages the clouds');
  assert.ok(game.includes('this.nukes = [];') && game.includes('this.nukeNextId = 1;') && game.includes('this.nukes.length = 0;'), 'constructor + reset state');
  assert.ok(/nuke:\s*\{\s*name: 'Nuke'/.test(game) && /ammo: NUKE_AMMO/.test(game) && /duration: NUKE_DURATION/.test(game) && /radius: NUKE_BLAST_RADIUS/.test(game), 'weapon definition');
  assert.ok(game.includes("{ type: 'nuke', weight: 1 }"), 'powerup entry');
  assert.ok(game.includes("if (typeof this.audio.nuke === 'function') this.audio.nuke();"), 'calls audio.nuke');
  const fireNukeSrc = game.slice(game.indexOf('fireNuke(o, d, p0, def, sourceId) {'), game.indexOf('updateNukes(dt) {'));
  assert.ok(fireNukeSrc.length > 200 && !fireNukeSrc.includes('audio.nuclear') && !fireNukeSrc.includes('.nuclear('), 'Nuke never calls the Annihilator nuclear sound');
  assert.ok(game.includes('NUKE_BLAST_RADIUS') && game.includes('NUKE_SPAWN_PAUSE') && game.includes('NUKE_FORWARD'), 'blast constants used');

  const geometry = read('src/geometry.js');
  for (const fn of ['buildNukeCap', 'buildNukeStem', 'buildNukeBaseSurge', 'buildNukeCondensationRing']) {
    assert.ok(geometry.includes(`export function ${fn}()`), `geometry ${fn}`);
  }
  const shaders = read('src/shaders.js');
  assert.ok(shaders.includes('export const NUKE_VS =') && shaders.includes('export const NUKE_FS ='), 'Nuke shaders');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildNukeCap') && scene.includes('buildNukeStem') && scene.includes('buildNukeBaseSurge') && scene.includes('buildNukeCondensationRing'), 'scene imports all cloud meshes');
  assert.ok(scene.includes("createProgram(gl, NUKE_VS, NUKE_FS, 'nuke-mushroom')") && scene.includes('this.nukeProg'), 'compiles nuke program');
  assert.ok(scene.includes('this.nukeCapMesh = makeNukeMesh(buildNukeCap());') && scene.includes('this.nukeStemMesh = makeNukeMesh(buildNukeStem());') && scene.includes('this.nukeBaseMesh = makeNukeMesh(buildNukeBaseSurge());') && scene.includes('this.nukeRingMesh = makeNukeMesh(buildNukeCondensationRing());'), 'builds four cloud VAOs');
  assert.ok(scene.includes('if (nukes && nukes.length > 0 && this.nukeProg)') && scene.includes('Nuke clouds'), 'cloud draw pass');
  assert.ok(scene.includes('nukeCloudAlphaAt(age)') && scene.includes('nukeCapHeightAt(age)') && scene.includes('nukeCapScaleAt(age)') && scene.includes('nukeStemHeightAt(age)') && scene.includes('nukeBaseRadiusAt(age)') && scene.includes('nukeCondensationAt(age)'), 'draws every animation profile');
  assert.ok(scene.includes("gl.uniform1f(np.u('uMode'), 1)") && scene.includes('NUKE_ION_COLOR') && scene.includes('NUKE_FIRE_COLOR'), 'additive fireball + ionized-air glow passes');
  assert.ok(scene.includes('nuclear detonation flash') && scene.includes('nukeFlashAt(n.age)') && scene.includes('NUKE_FLASH_COLOR'), 'full-screen detonation flash');
  const main = read('src/main.js');
  assert.equal((main.match(/nukes: game\.nukes,/g) || []).length, 2, 'main passes game.nukes to both render paths');
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('NUKE_VS') && shaderCheck.includes('NUKE_FS') && shaderCheck.includes("check('nuke-mushroom', NUKE_VS, NUKE_FS)"), 'shader-check compiles the nuke shader');

  const audio = read('src/audio.js');
  assert.ok(audio.includes("nuke: 'audio/voice/nuke.wav'") && audio.includes('nuke() {'), 'voice line + nuke synth');
  assert.ok(audio.includes('nuke() {') && audio.includes('sub.frequency.setValueAtTime(105, now);'), 'nuke synth is synthesized separately from nuclear sample');
  const loader = read('tests/loader.test.mjs');
  assert.ok(loader.includes('171 pre-calculated') && loader.includes('files.length, 171') && loader.includes('voiceBuffers.size, 156'), 'loader counts updated to 171 assets / 156 voice lines');

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 155 powerups');
  assert.ok(html.includes('a Nuke that sets off a full nuclear mushroom cloud with a blinding flash, fireball, rising stem and rolling cap'), 'landing copy describes the Nuke mushroom cloud');
  const landing = html.slice(html.indexOf('id="landing"'), html.indexOf('id="xr-overlay"'));
  assert.ok(!/\bcm\b|centimet/i.test(landing), 'no cm / centimetre text on the landing page');

  const readme = read('README.md');
  assert.ok(readme.includes('**Nuke**') && readme.includes('nuclear mushroom cloud') && readme.includes('NUKE_BLAST_RADIUS = 5.0') && readme.includes('NUKE_DURATION = 14') && readme.includes('nuke.wav') && readme.includes('NUKE_VS/FS') && readme.includes('Wilson') && readme.includes('toroidal') && readme.includes('AudioFx.nuke()'), 'README documents Nuke + animation research');
  assert.ok(/156 weapons/.test(readme) && /155 crystals|155 crystal/.test(readme) && /1\/155/.test(readme), 'README counts updated');
  assert.ok(read('package.json').includes('node tests/nuke.test.mjs'), 'test script runs the Nuke tests');
});

console.log(`\n${passed} Nuke tests passed.`);
