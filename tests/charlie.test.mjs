// Charlie weapon tests: `node tests/charlie.test.mjs`
// Charlie is a stocky English bulldog that spawns on the real floor in front
// of the player, chases the nearest planet across the floor, barks at it
// ("woof-woof!"), and the planets shake with fear and run away from him.
// Completely harmless: no damage, score, debris or explosions.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP, POWERUP_RADIUS, POWERUP_BOUND_RADIUS, POWERUP_LIFETIME } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { CHARLIE_VS, CHARLIE_FS } from '../src/shaders.js';
import {
  CHARLIE_COLOR,
  CHARLIE_AMMO,
  CHARLIE_COOLDOWN,
  CHARLIE_DURATION,
  CHARLIE_FADE_IN,
  CHARLIE_FADE_OUT,
  CHARLIE_SPAWN_DISTANCE,
  CHARLIE_SCALE,
  CHARLIE_CHASE_SPEED,
  CHARLIE_TURN_RATE,
  CHARLIE_STOP_DISTANCE,
  CHARLIE_BARK_RANGE,
  CHARLIE_BARK_INTERVAL,
  CHARLIE_FIRST_BARK,
  CHARLIE_BARK_PULSE,
  CHARLIE_SCARE_RADIUS,
  CHARLIE_SCARE_SPEED,
  CHARLIE_FEAR_RUN_SPEED,
  CHARLIE_FEAR_DURATION,
  CHARLIE_SCARE_FALLOFF,
  CHARLIE_SHAKE_POS,
  CHARLIE_SHAKE_TILT,
  CHARLIE_ROOM_X,
  CHARLIE_ROOM_Z,
  CHARLIE_MAX_ACTIVE,
  CHARLIE_MOUTH_LOCAL,
  CHARLIE_JAW_DROP,
  charlieScareFactor,
  charlieFearSpeed,
  charlieFearAfter,
  charlieTurnToward,
  charlieShakeOffset,
  charlieAlphaAt,
  charlieBarkOpenAt,
  charlieModelMatrix,
  charlieMouthPosition,
} from '../src/charlie.js';
import { buildCharlie } from '../src/geometry.js';
import { VOICE_LINES, AudioFx, BARK_FILE, BARK_GAIN } from '../src/audio.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEAD = [0, 1.6, 0.4];
const RAY = { origin: HEAD.slice(), dir: [0, 0, -1] };
const CTX = { headPos: HEAD, floorY: 0, aimRays: [RAY], allowSpawn: false };
const DT = 1 / 120;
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
    charlieCalls: 0, barkCalls: 0, barkArgs: [], shoots: 0, hits: 0, explosions: 0, pickups: 0,
    charlie() { this.charlieCalls++; },
    bark(barks, pitch) { this.barkCalls++; this.barkArgs.push([barks, pitch]); },
    shoot() { this.shoots++; },
    hit() { this.hits++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
  };
  const debris = {
    chunks: [], calls: [], shipCalls: [],
    clear() { this.calls.length = 0; this.shipCalls.length = 0; },
    shatter(...a) { this.calls.push(a); },
    shatterShip(...a) { this.shipCalls.push(a); },
  };
  const explosions = { calls: [], clear() { this.calls.length = 0; }, spawn(...a) { this.calls.push(a); } };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

function addPlanet(game, x, y, z, radius = 0.24) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  p.bobAmp = 0;
  game.planets.push(p);
  return p;
}

function addPowerup(game, type, x, y, z) {
  const u = {
    id: ++game.powerupSeq, type, color: WEAPONS[type].color, x, y, z,
    radius: POWERUP_RADIUS, boundR: POWERUP_BOUND_RADIUS, spin: 0, spinSpeed: 1,
    bobPhase: 0, bobAmp: 0, bobSpeed: 1, spawnTime: -100, scaleMul: 1, highlight: 0,
    age: 1, life: POWERUP_LIFETIME,
  };
  game.powerups.push(u);
  return u;
}

function step(game, seconds, ctx = CTX) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) game.update(DT, ctx);
}

// ---------------------------------------------------------------- weapon ----
test('Charlie is a 1-ammo bulldog-fawn weapon that chases, barks at and frightens planets, with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.charlie;
  assert.ok(def, 'WEAPONS.charlie exists');
  assert.equal(def.name, 'Charlie');
  assert.equal(def.ammo, 1, 'one Charlie spawn per crystal');
  assert.equal(def.cooldown, 2.0);
  assert.equal(def.duration, CHARLIE_DURATION);
  assert.equal(def.scale, CHARLIE_SCALE);
  assert.equal(def.chaseSpeed, CHARLIE_CHASE_SPEED);
  assert.equal(def.turnRate, CHARLIE_TURN_RATE);
  assert.equal(def.stopDistance, CHARLIE_STOP_DISTANCE);
  assert.equal(def.barkRange, CHARLIE_BARK_RANGE);
  assert.equal(def.barkInterval, CHARLIE_BARK_INTERVAL);
  assert.equal(def.scareRadius, CHARLIE_SCARE_RADIUS);
  assert.equal(def.scareSpeed, CHARLIE_SCARE_SPEED);
  assert.equal(def.fearRunSpeed, CHARLIE_FEAR_RUN_SPEED);
  assert.equal(def.fearDuration, CHARLIE_FEAR_DURATION);
  assert.equal(CHARLIE_AMMO, 1);
  assert.equal(CHARLIE_COOLDOWN, 2.0);
  assert.equal(CHARLIE_DURATION, 20.0);
  assert.equal(CHARLIE_FADE_IN, 0.25);
  assert.equal(CHARLIE_FADE_OUT, 1.2);
  assert.equal(CHARLIE_SPAWN_DISTANCE, 1.25);
  assert.equal(CHARLIE_SCALE, 0.45);
  assert.equal(CHARLIE_CHASE_SPEED, 0.48);
  assert.equal(CHARLIE_TURN_RATE, 7.0);
  assert.equal(CHARLIE_STOP_DISTANCE, 0.55);
  assert.equal(CHARLIE_BARK_RANGE, 2.6);
  assert.equal(CHARLIE_BARK_INTERVAL, 1.6);
  assert.equal(CHARLIE_FIRST_BARK, 0.3);
  assert.equal(CHARLIE_BARK_PULSE, 0.36);
  assert.equal(CHARLIE_SCARE_RADIUS, 3.2);
  assert.equal(CHARLIE_SCARE_SPEED, 0.22);
  assert.equal(CHARLIE_FEAR_RUN_SPEED, 0.62);
  assert.equal(CHARLIE_FEAR_DURATION, 2.0);
  assert.equal(CHARLIE_SCARE_FALLOFF, 0.35);
  assert.equal(CHARLIE_SHAKE_POS, 0.035);
  assert.equal(CHARLIE_SHAKE_TILT, 0.18);
  assert.equal(CHARLIE_MAX_ACTIVE, 3);
  assert.deepEqual(CHARLIE_ROOM_X, [-2.8, 2.8]);
  assert.deepEqual(CHARLIE_ROOM_Z, [-4.0, 2.5]);
  assert.equal(CHARLIE_MOUTH_LOCAL.length, 3);
  assert.ok(CHARLIE_JAW_DROP > 0);

  // crystal colour: fawn/brindle bulldog brown, distinct from every other weapon
  assert.deepEqual(def.color, CHARLIE_COLOR);
  assert.ok(CHARLIE_COLOR[0] > 0.6 && CHARLIE_COLOR[1] > 0.45 && CHARLIE_COLOR[2] < 0.5 && CHARLIE_COLOR[0] > CHARLIE_COLOR[2], 'bulldog fawn/brindle brown crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'charlie') continue;
    const same = w.color.every((v, i) => Math.abs(v - CHARLIE_COLOR[i]) < 1e-9);
    assert.ok(!same, `Charlie colour differs from ${k}`);
  }

  // helpers
  assert.equal(charlieScareFactor(0), 1, 'full scare speed right at Charlie');
  assert.ok(near(charlieScareFactor(CHARLIE_SCARE_RADIUS / 2), 1 - CHARLIE_SCARE_FALLOFF / 2, 1e-12), 'linear falloff with distance');
  assert.equal(charlieScareFactor(CHARLIE_SCARE_RADIUS), 0, 'no scare at the radius edge');
  assert.equal(charlieScareFactor(CHARLIE_SCARE_RADIUS + 1), 0, 'no scare beyond the radius');
  assert.equal(charlieScareFactor(-1), 0);
  assert.ok(near(charlieAlphaAt(0), 0, 1e-12));
  assert.ok(near(charlieAlphaAt(CHARLIE_FADE_IN / 2), 0.5, 1e-12), 'fades in');
  assert.equal(charlieAlphaAt(1), 1, 'fully visible');
  assert.ok(near(charlieAlphaAt(CHARLIE_DURATION - CHARLIE_FADE_OUT / 2), 0.5, 1e-12), 'fades out');
  assert.equal(charlieAlphaAt(CHARLIE_DURATION), 0, 'gone at the end');
  assert.equal(charlieAlphaAt(-1), 0);
  assert.equal(charlieBarkOpenAt(0), 0, 'mouth shut between barks');
  assert.equal(charlieBarkOpenAt(CHARLIE_BARK_PULSE), 1, 'mouth wide open on a bark');
  assert.ok(near(charlieBarkOpenAt(CHARLIE_BARK_PULSE / 2), 0.5, 1e-12));
  assert.equal(charlieBarkOpenAt(-0.1), 0);

  // fear helpers: speed rises from baseline drift to panicked run with fear
  assert.ok(near(charlieFearSpeed(0, 0), CHARLIE_SCARE_SPEED, 1e-12), 'no fear = baseline scare drift');
  assert.ok(near(charlieFearSpeed(1, 0), CHARLIE_FEAR_RUN_SPEED, 1e-12), 'full fear = panicked run speed');
  assert.ok(near(charlieFearSpeed(0.5, 0), (CHARLIE_SCARE_SPEED + CHARLIE_FEAR_RUN_SPEED) / 2, 1e-12), 'half fear blends the speeds');
  assert.ok(near(charlieFearSpeed(1, CHARLIE_SCARE_RADIUS / 2), CHARLIE_FEAR_RUN_SPEED * (1 - CHARLIE_SCARE_FALLOFF / 2), 1e-12), 'falloff still applies');
  assert.equal(charlieFearSpeed(1, CHARLIE_SCARE_RADIUS), 0);
  assert.ok(charlieFearSpeed(1, 0) > charlieFearSpeed(0, 0) * 2.5, 'fear makes planets run much faster');
  assert.ok(near(charlieFearAfter(1, 0), 1, 1e-12));
  assert.ok(near(charlieFearAfter(1, CHARLIE_FEAR_DURATION / 2), 0.5, 1e-12), 'fear decays linearly');
  assert.equal(charlieFearAfter(1, CHARLIE_FEAR_DURATION), 0);
  assert.equal(charlieFearAfter(0.2, 10), 0, 'floors at 0');
  assert.equal(charlieFearAfter(-1, 0.1), 0);
  // yaw turning helper (shortest path, wraps around ±π)
  assert.ok(near(charlieTurnToward(0, 1, 0.1), 0.1, 1e-12), 'turns toward target at max step');
  assert.equal(charlieTurnToward(0, 0.05, 1), 0.05, 'snaps to target when close enough');
  assert.ok(near(charlieTurnToward(3.0, -3.0, 0.1), 3.1, 1e-12), 'takes the short way across ±π');
  assert.ok(near(charlieTurnToward(0, -1, 0.25), -0.25, 1e-12));
  // fear shake helper: deterministic trembling, zero when fearless, scales with fear
  const sh0 = charlieShakeOffset(0, 1.3, 4.2);
  assert.deepEqual(sh0, { x: 0, y: 0, z: 0, roll: 0 }, 'no fear = no shake');
  const sh1 = charlieShakeOffset(1, 0.10, 4.2);
  assert.ok(Math.abs(sh1.x) <= CHARLIE_SHAKE_POS && Math.abs(sh1.z) <= CHARLIE_SHAKE_POS && Math.abs(sh1.y) <= CHARLIE_SHAKE_POS * 0.6 + 1e-12);
  assert.ok(Math.abs(sh1.roll) <= CHARLIE_SHAKE_TILT);
  const sh2 = charlieShakeOffset(1, 0.13, 4.2);
  assert.ok(sh1.x !== sh2.x || sh1.z !== sh2.z || sh1.roll !== sh2.roll, 'trembles over time');
  const shHalf = charlieShakeOffset(0.5, 0.10, 4.2);
  assert.ok(near(shHalf.x, sh1.x * 0.5, 1e-12) && near(shHalf.roll, sh1.roll * 0.5, 1e-12), 'shake amplitude scales with fear');
  let maxAmp = 0;
  for (let k = 0; k < 200; k++) maxAmp = Math.max(maxAmp, Math.abs(charlieShakeOffset(1, k * 0.005, 4.2).x));
  assert.ok(maxAmp > CHARLIE_SHAKE_POS * 0.6, 'trembles at full amplitude at some phase');

  // model matrix: translation + yaw + uniform scale
  const c0 = { x: 1, y: 0.2, z: -2, yaw: 0, scale: 0.5 };
  let m = charlieModelMatrix(c0);
  let p = applyM4(m, [0, 1, 0]);
  assert.ok(near(p[0], 1, 1e-6) && near(p[1], 0.7, 1e-6) && near(p[2], -2, 1e-6), 'translation + scale');
  const c90 = { x: 0, y: 0, z: 0, yaw: Math.PI / 2, scale: 1 };
  m = charlieModelMatrix(c90);
  p = applyM4(m, [0, 0, 1]);
  assert.ok(near(p[0], 1, 1e-6) && near(p[2], 0, 1e-6), 'yaw rotates local +Z toward +X');
  // mouth position lies in front of Charlie along his facing direction
  const cm = { x: 0, y: 0, z: 0, yaw: 0, scale: 1 };
  const mp = charlieMouthPosition(cm);
  assert.ok(near(mp[0], 0, 1e-12) && near(mp[2], CHARLIE_MOUTH_LOCAL[2], 1e-12));
  cm.barkOpen = 1;
  assert.ok(near(charlieMouthPosition(cm)[1], CHARLIE_MOUTH_LOCAL[1] - CHARLIE_JAW_DROP, 1e-12), 'jaw drop lowers the mouth point');

  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  const iSlow = order.indexOf('slowmotion');
  const iAnn = order.indexOf('annihilator');
  const iCh = order.indexOf('charlie');
  const iDu = order.indexOf('dumpling');
  const iNu = order.indexOf('nuke');
  assert.equal(order[iCh], 'charlie');
  assert.equal(iAnn, iSlow + 1, 'Annihilator comes right after Slow Motion');
  assert.equal(iCh, iAnn + 1, 'Charlie comes right after the Annihilator');
  assert.equal(iDu, iCh + 1, 'Dumpling comes right after Charlie');
  assert.equal(iNu, iDu + 1, 'Nuke comes right after Dumpling');
  assert.equal(order[iNu + 1], 'echoblaster', 'the extended arsenal (#53 Echo Blaster onward) follows Nuke');
  assert.equal(order[order.length - 1], 'meteorstrike', 'Meteor Strike (#156) is the last weapon before wrapping to the blaster');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('charlie'), 'Charlie crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  const N = 14700;
  for (let i = 0; i < N; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/${N})`);
  assert.ok(Math.abs(picks.charlie / N - 1 / 155) < 0.02, `Charlie pick rate ~1/155 (${picks.charlie}/${N})`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'charlie' && guard < 150);
  assert.equal(game.weapon.type, 'charlie', 'cycleWeapon reaches Charlie');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'dumpling', 'next weapon after Charlie is Dumpling');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'nuke', 'next weapon after Dumpling is Nuke');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'echoblaster', 'next weapon after Nuke is Echo Blaster (extended arsenal #53)');
  // the 104 appended weapons sit between Nuke and the wrap back to the blaster
  for (let i = 0; i < 104; i++) game.cycleWeapon();
  assert.equal(game.weapon.type, 'blaster', 'after the extended arsenal the cycle wraps to the blaster');
  assert.equal(game.cycleWeapon(-1), 'meteorstrike', 'previous weapon before the blaster is Meteor Strike (#156)');
  for (let i = 0; i < 104; i++) game.cycleWeapon(-1);
  assert.equal(game.weapon.type, 'nuke', 'previous weapon before Echo Blaster is Nuke');
  assert.equal(game.cycleWeapon(-1), 'dumpling', 'previous weapon before Nuke is Dumpling');
  assert.equal(game.cycleWeapon(-1), 'charlie', 'previous weapon before Dumpling is Charlie');
  assert.equal(game.cycleWeapon(-1), 'annihilator', 'previous weapon before Charlie is the Annihilator');
  assert.equal(game.cycleWeapon(-1), 'slowmotion', 'previous weapon before the Annihilator is Slow Motion');

  assert.equal(VOICE_LINES.charlie, 'audio/voice/charlie.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.charlie)), 'charlie.wav voice line exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"charlie"') && script.includes('Charlie!'), 'voice generation script includes Charlie');
  assert.equal(Object.keys(VOICE_LINES).length, 156, '156 weapon voice lines');
});

// ------------------------------------------------------- spawn behaviour ----
test('firing spawns Charlie on the real floor in front of the player, facing the player, plays his spawn bark, uses 1 ammo and reverts to the blaster', () => {
  const { game, audio } = makeGame(11);
  game.reset();
  game.setStars([]);
  game.setWeapon('charlie');
  const floorY = 0.25;
  const ctx = { ...CTX, floorY };
  game.floorY = floorY;
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'charlie');
  assert.equal(res.charlie, game.charlies[0], 'returns the spawned Charlie');
  assert.equal(game.charlies.length, 1);
  assert.equal(audio.charlieCalls, 1, 'spawn bark played once');
  assert.equal(audio.shoots, 0, 'generic shoot sound not used');
  assert.equal(game.weapon.type, 'blaster', '1-ammo crystal reverts to the blaster immediately');
  assert.equal(game.weapon.ammo, Infinity);

  const c = game.charlies[0];
  assert.ok(near(c.x, 0, 1e-12), 'spawned straight ahead (x)');
  assert.ok(near(c.z, HEAD[2] - CHARLIE_SPAWN_DISTANCE, 1e-12), 'spawned 1.25 m in front of the player (z)');
  assert.ok(near(c.y, floorY, 1e-12), 'stands on the real floor');
  assert.ok(near(c.yaw, 0, 1e-12), 'faces the player (local +Z toward +Z)');
  assert.ok(near(c.scale, CHARLIE_SCALE, 1e-12));
  assert.equal(c.age, 0);
  assert.equal(c.alpha, 0, 'fades in from invisible');
  assert.equal(c.barks, 0, 'first bark comes a moment after spawning');
  assert.ok(near(c.barkTimer, CHARLIE_FIRST_BARK, 1e-12));
  assert.equal(c.barkOpen, 0);
  assert.equal(c.duration, CHARLIE_DURATION);
  assert.equal(c.target, null, 'no target before the first update');
  assert.equal(c.targetId, 0);
  assert.equal(c.chasing, false);
  assert.equal(c.lastBarkTarget, null);
  assert.equal(c.lastBarkTargetId, 0);
  assert.ok(Number.isFinite(c.seed) && Number.isFinite(c.wagPhase));

  // side aim spawns ahead along the horizontal aim direction
  game.setWeapon('charlie');
  const r2 = game.fire({ origin: [0, 1.6, 0], dir: [1, 0, 0] }, 'test');
  const c2 = r2.charlie;
  assert.ok(near(c2.x, CHARLIE_SPAWN_DISTANCE, 1e-12) && near(c2.z, 0, 1e-12), 'spawns 1.25 m along +X when aiming +X');
  assert.ok(near(c2.yaw, Math.atan2(0 - c2.x, 0 - c2.z), 1e-12), 'turns to face the player from the side');
  assert.equal(game.charlies.length, 2);

  // clamping to the room bounds when the player aims from near a wall
  game.setWeapon('charlie');
  const r3 = game.fire({ origin: [2.75, 1.6, 2.45], dir: [1, 0, 1] }, 'test');
  const c3 = r3.charlie;
  assert.ok(c3.x <= CHARLIE_ROOM_X[1] - 0.3 + 1e-9 && c3.z <= CHARLIE_ROOM_Z[1] - 0.3 + 1e-9, 'spawn stays inside the room');
  assert.equal(game.charlies.length, CHARLIE_MAX_ACTIVE, 'at most 3 Charlies at once');
  // a 4th replaces the oldest
  const oldest = game.charlies[0];
  game.setWeapon('charlie');
  game.fire(RAY, 'test');
  assert.equal(game.charlies.length, CHARLIE_MAX_ACTIVE);
  assert.ok(!game.charlies.includes(oldest), 'oldest Charlie is replaced when the cap is reached');

  // audio fallbacks: no charlie() → bark(); no bark() either → shoot()
  const g2 = makeGame(12);
  g2.game.reset();
  g2.game.setStars([]);
  g2.game.audio.charlie = undefined;
  g2.game.setWeapon('charlie');
  g2.game.fire(RAY, 'test');
  assert.equal(g2.audio.barkCalls, 1, 'falls back to bark()');
  assert.deepEqual(g2.audio.barkArgs[0], [2, 1], 'double woof fallback');
  const g3 = makeGame(13);
  g3.game.reset();
  g3.game.setStars([]);
  g3.game.audio.charlie = undefined;
  g3.game.audio.bark = undefined;
  g3.game.setWeapon('charlie');
  g3.game.fire(RAY, 'test');
  assert.equal(g3.audio.shoots, 1, 'falls back to shoot()');

  // reset clears all Charlies
  game.reset();
  assert.equal(game.charlies.length, 0);
  assert.equal(game.charlieNextId, 1);
});

// --------------------------------------------- chasing & barking ------------
test('Charlie chases after the nearest planet, turns to face it and barks at it when close, switching to a closer planet and stopping just short', () => {
  const { game, effects, audio } = makeGame(21);
  game.reset();
  game.setStars([]);
  game.setWeapon('charlie');
  const { charlie: c } = game.fire(RAY, 'test');
  assert.ok(near(c.x, 0, 1e-12) && near(c.z, -0.85, 1e-12), 'spawns at (0, -0.85)');
  // planet ahead-right, 2.80 m away (> barkRange 2.6, inside scareRadius 3.2)
  const P = addPlanet(game, 1.8, 1.6, -3.0, 0.22);
  const startX = c.x, startZ = c.z;
  const startDist = Math.hypot(P.x - startX, P.z - startZ);
  assert.ok(startDist > CHARLIE_BARK_RANGE && startDist < CHARLIE_SCARE_RADIUS, `starts out of bark range (${startDist.toFixed(2)} m)`);
  game.update(DT, CTX);
  assert.equal(c.target, P, 'targets the nearest planet');
  assert.equal(c.targetId, P.id);
  assert.equal(c.chasing, true, 'starts chasing');
  const moved0 = Math.hypot(c.x - startX, c.z - startZ);
  assert.ok(moved0 > 0 && moved0 <= CHARLIE_CHASE_SPEED * DT + 1e-9, `trots toward the planet (${moved0})`);
  const desiredYaw = Math.atan2(P.x - startX, P.z - startZ);
  assert.ok(c.yaw > 0 && c.yaw < desiredYaw, 'turns toward the planet');
  // keep chasing until the planet is within bark range → first bark
  let frames = 1;
  while (c.barks === 0 && frames < 240) { game.update(DT, CTX); frames++; }
  assert.equal(c.barks, 1, 'barks once the planet is in range');
  assert.ok(c.age > 0.3 && c.age < 0.7, `first bark after chasing into range (${c.age.toFixed(3)} s)`);
  assert.equal(c.lastBarkTarget, P, 'bark aimed at the planet');
  assert.equal(c.lastBarkTargetId, P.id);
  assert.equal(audio.barkCalls, 1, 'audio.bark called once');
  assert.deepEqual(audio.barkArgs[0], [2, 1], 'double woof-woof at normal pitch');
  assert.ok(c.barkOpen > 0.85, 'mouth opens wide on the bark');
  assert.equal(P.charlieFear, 1, 'planet hears the bark and is fully afraid');
  assert.equal(P.charlieScared, 1, 'planet flagged as scared');
  assert.equal(c.scared, 1, 'Charlie counts the frightened planet');
  // breath puffs shoot from the mouth toward the planet
  const mouth = charlieMouthPosition(c);
  const tx = P.x - mouth[0], tz = P.z - mouth[2];
  const tl = Math.hypot(tx, tz) || 1;
  const puffs = effects.particles.slice(-5);
  assert.equal(puffs.length, 5, 'five pale bark-breath puffs');
  assert.ok(puffs.every((p) => p.a > 0 && p.life > 0 && p.r > 0.9 && p.g > 0.9 && p.b > 0.8), 'pale breath puffs');
  assert.ok(puffs.every((p) => (p.vx * tx + p.vz * tz) / (Math.hypot(p.vx, p.vz) * tl + 1e-12) > 0.4), 'puffs aimed at the planet');
  // planet runs away fast and Charlie keeps chasing it, facing it
  const before = { x: c.x, z: c.z, px: P.x, pz: P.z, fear: P.charlieFear };
  step(game, 0.35);
  const ran = Math.hypot(P.x - before.px, P.z - before.pz);
  const chased = Math.hypot(c.x - before.x, c.z - before.z);
  assert.ok(ran > 0.11, `frightened planet bolts away (${ran.toFixed(3)} m in 0.35 s)`);
  assert.ok(ran > CHARLIE_SCARE_SPEED * 0.35 * 1.5, 'runs much faster than the baseline scare drift');
  assert.ok(chased > 0.1 && c.chasing, `Charlie keeps chasing after it (${chased.toFixed(3)} m)`);
  assert.ok(P.charlieFear < before.fear && P.charlieFear > 0.5, 'fear decays but stays high right after the bark');
  const yawNow = Math.atan2(P.x - c.x, P.z - c.z);
  const yawErr = Math.abs(Math.atan2(Math.sin(yawNow - c.yaw), Math.cos(yawNow - c.yaw)));
  assert.ok(yawErr < 0.12, `Charlie faces the planet while chasing (${yawErr.toFixed(3)} rad)`);
  // a closer planet becomes the new target
  const Q = addPlanet(game, -1.0, 1.6, -1.0, 0.22);
  game.update(DT, CTX);
  assert.equal(c.target, Q, 'switches to the new nearest planet');
  assert.equal(c.targetId, Q.id);
  // next bark is aimed at Q (every 1.6 s after the first)
  let guard = 0;
  while (c.barks === 1 && guard < 400) { game.update(DT, CTX); guard++; }
  assert.equal(c.barks, 2, 'second bark arrives');
  assert.equal(c.lastBarkTarget, Q, 'second bark aimed at the nearer planet');
  assert.equal(audio.barkCalls, 2);
  assert.equal(Q.charlieFear, 1, 'the new target is frightened');
  // Charlie never moves closer than stopDistance to any planet
  let minDist = Infinity;
  for (let i = 0; i < 120; i++) {
    game.update(DT, CTX);
    assert.ok(c.target, 'still has a target');
    minDist = Math.min(minDist, Math.hypot(c.target.x - c.x, c.target.z - c.z));
  }
  assert.ok(minDist >= CHARLIE_STOP_DISTANCE - 1e-6, `stops just short of the planet (${minDist.toFixed(3)} >= ${CHARLIE_STOP_DISTANCE})`);

  // no planets → no chasing and no barking
  const g2 = makeGame(22);
  g2.game.reset();
  g2.game.setStars([]);
  g2.game.setWeapon('charlie');
  const c2 = g2.game.fire(RAY, 'test').charlie;
  step(g2.game, 1.0, CTX);
  assert.equal(c2.target, null);
  assert.equal(c2.chasing, false);
  assert.equal(c2.barks, 0, 'does not bark with no planets to bark at');
  assert.equal(g2.audio.barkCalls, 0);
  // over the full 20 s lifetime with a planet in range: barks every 1.6 s and disappears
  const g3 = makeGame(23);
  g3.game.reset();
  g3.game.setStars([]);
  addPlanet(g3.game, 0, 1.6, -2.0, 0.24);
  g3.game.setWeapon('charlie');
  const c3 = g3.game.fire(RAY, 'test').charlie;
  step(g3.game, CHARLIE_DURATION - 2 * DT, CTX);
  assert.ok(c3.barks >= 12 && c3.barks <= 13, `barks throughout his 20 s (${c3.barks})`);
  assert.ok(g3.game.charlies.includes(c3), 'still present just before 20 s');
  assert.ok(c3.alpha > 0 && c3.alpha < 0.05, 'fading out near the end');
  const barksBeforeLeave = c3.barks;
  step(g3.game, 6 * DT, CTX);
  assert.equal(g3.game.charlies.length, 0, 'Charlie disappears after 20 s');
  assert.equal(g3.audio.barkCalls, barksBeforeLeave, 'no barks after he leaves');
  // fade-in / fade-out alpha curve
  const g4 = makeGame(24);
  g4.game.reset();
  g4.game.setStars([]);
  addPlanet(g4.game, 0, 1.6, -2.0, 0.24);
  g4.game.setWeapon('charlie');
  const c4 = g4.game.fire(RAY, 'test').charlie;
  g4.game.update(DT, CTX);
  assert.ok(c4.alpha > 0 && c4.alpha < 0.05, 'starts almost invisible');
  step(g4.game, CHARLIE_FADE_IN, CTX);
  assert.equal(c4.alpha, 1, 'fully faded in after 0.25 s');
});

// --------------------------------------------- fear, shaking, running ------
test('barked-at planets shake out of fear and run away: fear 1 → 0 over 2 s drives trembling + panicked fleeing, harmless, wall-clamped, frozen/outside untouched, fades when Charlie leaves', () => {
  const { game, audio, debris, explosions } = makeGame(31);
  game.reset();
  game.setStars([]);
  game.setWeapon('charlie');
  const { charlie: c } = game.fire(RAY, 'test'); // (0, 0, -0.85)
  const nearP = addPlanet(game, 0, 1.6, -2.0, 0.24); // 1.15 m ahead → target, in bark range
  const sideP = addPlanet(game, 1.5, 1.6, -0.85, 0.24); // 1.5 m right, inside scare radius
  const farP = addPlanet(game, 2.2, 1.6, 2.1, 0.22); // 3.68 m away → outside scare radius
  const frozenP = addPlanet(game, 0, 1.6, -1.6, 0.24);
  frozenP.frozen = true;
  const farStart = { x: farP.x, z: farP.z };
  const frozenStart = { x: frozenP.x, z: frozenP.z };
  const frozenFear0 = frozenP.charlieFear || 0;
  // wait for the first bark
  let guard = 0;
  while (c.barks === 0 && guard < 240) { game.update(DT, CTX); guard++; }
  assert.equal(c.barks, 1, 'first bark at ~0.3 s');
  assert.ok(c.age > 0.29 && c.age < 0.4);
  assert.equal(nearP.charlieFear, 1, 'near planet hears the bark: fear = 1');
  assert.equal(sideP.charlieFear, 1, 'every planet in earshot (scare radius) is frightened');
  assert.ok(!farP.charlieFear, 'planet outside the scare radius did not hear the bark');
  assert.equal(frozenP.charlieFear || 0, frozenFear0, 'frozen planet is not frightened');
  assert.equal(frozenP.charlieScared, 0);
  // shaking: charlieShakeOffset gives a visible tremble at fear 1 (scene uses it in planetModel)
  const shake = charlieShakeOffset(nearP.charlieFear, 0.2, nearP.seed);
  assert.ok(Math.hypot(shake.x, shake.y, shake.z) > 0.01 && Math.abs(shake.roll) > 0.01, 'frightened planet trembles in position and roll');
  // panicked run: much faster than baseline drift, straight away from Charlie
  const px0 = nearP.x, pz0 = nearP.z, cx0 = c.x, cz0 = c.z;
  step(game, 0.3, CTX);
  const dx = nearP.x - px0, dz = nearP.z - pz0;
  const ran = Math.hypot(dx, dz);
  const awayX = px0 - cx0, awayZ = pz0 - cz0;
  const awayLen = Math.hypot(awayX, awayZ) || 1;
  assert.ok(ran > 0.12, `frightened planet runs away fast (${ran.toFixed(3)} m in 0.3 s)`);
  assert.ok((dx * awayX + dz * awayZ) / (ran * awayLen + 1e-12) > 0.95, 'runs straight away from Charlie');
  assert.ok(ran / 0.3 > CHARLIE_SCARE_SPEED * 1.6, `panic speed ${(ran / 0.3).toFixed(2)} m/s > baseline`);
  assert.ok(nearP.charlieFear > 0.7 && nearP.charlieFear < 1, 'fear decays over CHARLIE_FEAR_DURATION');
  assert.ok(sideP.x > 1.5 + 0.1, 'side planet flees too');
  // harmless
  assert.equal(nearP.hp, PLANET_HP);
  assert.equal(sideP.hp, PLANET_HP);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.hits, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(game.planets.length, 4);
  assert.equal(farP.x, farStart.x); assert.equal(farP.z, farStart.z);
  assert.equal(frozenP.x, frozenStart.x); assert.equal(frozenP.z, frozenStart.z);
  // next bark refreshes the fear back to 1
  let guard2 = 0;
  while (c.barks === 1 && guard2 < 400) { game.update(DT, CTX); guard2++; }
  assert.equal(c.barks, 2, 'second bark arrives');
  assert.equal(nearP.charlieFear, 1, 'second bark refreshes fear to 1');
  // run to the room wall: clamped inside the bounds, Charlie stops just short
  const g2 = makeGame(32);
  g2.game.reset();
  g2.game.setStars([]);
  g2.game.setWeapon('charlie');
  const c2 = g2.game.fire(RAY, 'test').charlie;
  const wallP = addPlanet(g2.game, 0, 1.6, CHARLIE_ROOM_Z[0] + 0.30, 0.24); // 2.85 m ahead
  step(g2.game, 6.0, CTX);
  assert.ok(wallP.z >= CHARLIE_ROOM_Z[0] + wallP.radius - 1e-9, 'fleeing planet stays inside the room wall');
  assert.ok(wallP.z <= CHARLIE_ROOM_Z[0] + wallP.radius + 0.05, 'ran all the way to the wall');
  assert.ok(near(wallP.x, 0, 1e-9), 'runs straight away along -Z');
  assert.equal(c2.target, wallP, 'Charlie chased the planet to the wall');
  assert.ok(Math.hypot(wallP.x - c2.x, wallP.z - c2.z) >= CHARLIE_STOP_DISTANCE - 1e-6, 'Charlie stops just short of the wall planet');
  assert.ok(wallP.charlieFear > 0, 'planet is still scared while Charlie barks at it');
  // a planet directly above Charlie is pushed sideways (+X) and keeps its height
  const g3 = makeGame(33);
  g3.game.reset();
  g3.game.setStars([]);
  g3.game.setWeapon('charlie');
  g3.game.fire(RAY, 'test');
  const over = addPlanet(g3.game, 0, 3.0, -0.85, 0.24);
  step(g3.game, 0.4, CTX);
  assert.ok(over.x > 0.03, 'planet directly above Charlie is pushed +X');
  assert.equal(over.y, 3.0, 'planets keep their height while fleeing');
  assert.ok(over.charlieFear > 0.8, 'overhead planet is frightened too');
  // fear decays in 2 s and shakes fade once no Charlie is around
  const g4 = makeGame(34);
  g4.game.reset();
  g4.game.setStars([]);
  const lone = addPlanet(g4.game, 0, 1.6, -2.0, 0.24);
  lone.charlieFear = 1;
  const lx0 = lone.x, lz0 = lone.z;
  g4.game.update(DT, CTX);
  assert.ok(near(lone.charlieFear, 1 - DT / CHARLIE_FEAR_DURATION, 1e-9), 'fear starts decaying');
  step(g4.game, 0.9, CTX);
  assert.ok(lone.charlieFear > 0.4 && lone.charlieFear < 0.6, `fear ~0.5 after 1 s (${lone.charlieFear.toFixed(3)})`);
  step(g4.game, 1.2, CTX);
  assert.equal(lone.charlieFear, 0, 'fear gone after 2 s');
  assert.equal(lone.x, lx0); assert.equal(lone.z, lz0, 'fear alone does not move a planet without Charlie');
  assert.deepEqual(charlieShakeOffset(lone.charlieFear, 1.7, lone.seed), { x: 0, y: 0, z: 0, roll: 0 }, 'shaking stops when fear is gone');
  // after Charlie leaves at 20 s the remaining planets stop running and calm down
  const zBeforeLeave = nearP.z;
  step(game, 19.0, CTX);
  assert.equal(game.charlies.length, 0, 'Charlie has left');
  step(game, 0.4, CTX);
  const zGone = nearP.z;
  assert.equal(nearP.charlieScared, 0, 'scared flag cleared when he leaves');
  step(game, 0.6, CTX);
  assert.equal(nearP.z, zGone, 'planets stay put once Charlie is gone');
  step(game, 2.2, CTX);
  assert.equal(nearP.charlieFear, 0, 'fear fully fades after Charlie leaves');
  assert.ok(nearP.z >= CHARLIE_ROOM_Z[0] + nearP.radius - 1e-9, 'planet stayed inside the room the whole time');
});

// --------------------------------------------- collect / multiple / reset ---
test('Charlie spawns harmlessly alongside other weapons: crystals can be collected, firing does not disturb planets until update, and Charlie only scares planets (not ships or powerups)', () => {
  // powerup still collectable while Charlie is active
  const { game, audio } = makeGame(41);
  game.reset();
  game.setStars([]);
  game.setWeapon('charlie');
  game.fire(RAY, 'test');
  step(game, 1.0);
  assert.equal(game.charlies.length, 1, 'Charlie stays active');
  addPowerup(game, 'shotgun', 0, 1.6, -1.6);
  game.setWeapon('shotgun');
  game.fire(RAY, 'test');
  step(game, 0.3);
  assert.equal(game.powerups.length, 0, 'shotgun crystal collected normally');
  assert.deepEqual(game.drainCollected(), ['shotgun']);
  assert.equal(audio.pickups, 1);

  // place a ship and a powerup within the scare radius: Charlie ignores them
  const g2 = makeGame(42);
  g2.game.reset();
  g2.game.setStars([]);
  g2.game.setWeapon('charlie');
  g2.game.fire(RAY, 'test');
  const u = addPowerup(g2.game, 'banana', 0, 1.6, -1.6);
  const ux0 = u.x, uz0 = u.z;
  const ok = g2.game.spawnShip({ headPos: HEAD, floorY: 0, placement: {
    floorY: 0, roomMap: null, hitCandidates: [],
    bounds: { minX: -1.5, maxX: 1.5, minY: 0.9, maxY: 2.1, minZ: -3.4, maxZ: -1.5 },
    samplePoint: (r) => [r.range(-1.5, 1.5), r.range(0.9, 2.1), r.range(-3.4, -1.5)],
  } });
  assert.equal(ok, true);
  const ship = g2.game.ships[g2.game.ships.length - 1];
  ship.startX = 0; ship.startY = 1.6; ship.startZ = -1.6;
  ship.x = 0; ship.y = 1.6; ship.z = -1.6;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  const sx0 = ship.x, sz0 = ship.z;
  step(g2.game, 1.5);
  assert.equal(u.x, ux0); assert.equal(u.z, uz0);
  assert.equal(ship.x, sx0); assert.equal(ship.z, sz0);
  assert.equal(g2.game.charlies[0].scared, 0, 'no planets in range → scared count 0');
  assert.equal(g2.game.charlies[0].target, null, 'Charlie does not chase spaceships or powerups');
  assert.equal(g2.game.charlies[0].chasing, false);
  assert.equal(g2.game.charlies[0].barks, 0, 'no planets to bark at');
  assert.equal(g2.audio.barkCalls, 0);

  // two Charlies both chase and scare planets away from themselves
  const g3 = makeGame(43);
  g3.game.reset();
  g3.game.setStars([]);
  g3.game.setWeapon('charlie');
  g3.game.fire(RAY, 'test'); // (0, 0, -0.85)
  g3.game.setWeapon('charlie');
  g3.game.fire({ origin: [0, 1.6, 1.0], dir: [0, 0, -1] }, 'test'); // (0, 0, -0.25)
  assert.equal(g3.game.charlies.length, 2);
  const p = addPlanet(g3.game, 1.5, 1.6, -0.6, 0.22);
  const x0 = p.x;
  step(g3.game, 1.0);
  assert.ok(p.x > x0 + 0.15, 'multiple Charlies chase and frighten planets away');
  assert.equal(g3.game.charlies.every((c) => c.age > 0), true);
  assert.equal(g3.game.charlies.every((c) => c.target === p), true, 'both Charlies chase the planet');
  assert.ok(g3.audio.barkCalls >= 1, 'both Charlies can bark at the planet');

  // timeScale (Slow Motion) slows Charlie's chasing, barking and planet fear
  const g4 = makeGame(44);
  g4.game.reset();
  g4.game.setStars([]);
  g4.game.timeScale = 0.1;
  g4.game.setWeapon('charlie');
  const cSlow = g4.game.fire(RAY, 'test').charlie;
  const ps = addPlanet(g4.game, 0, 1.6, -2.0, 0.24);
  const z0 = ps.z;
  const cx0 = cSlow.x, cz0 = cSlow.z;
  step(g4.game, 1.0);
  assert.ok(Math.abs(ps.z - z0) < 0.05, 'slow motion scales Charlie and the planet fleeing to world time');
  assert.ok(Math.hypot(cSlow.x - cx0, cSlow.z - cz0) < 0.06, 'Charlie chases in slow motion too');
  assert.ok(cSlow.age < 0.12 && cSlow.barks === 0, 'no bark yet at 0.1 world seconds');
});

// ------------------------------------------------------------ mesh/shader ---
test('Charlie geometry + shaders: stocky quadrilateral bulldog mesh with jaw/tongue/tail/eye/nose/tag parts; CHARLIE_VS hinges the jaw on uBark and wags the tail on uWag; CHARLIE_FS shades fur + glossy nose/eyes + gold tag', () => {
  const mesh = buildCharlie();
  assert.ok(mesh.count > 150, `a detailed bulldog mesh (${mesh.count} vertices)`);
  assert.equal(mesh.positions.length, mesh.count * 3);
  assert.equal(mesh.normals.length, mesh.count * 3);
  assert.equal(mesh.colors.length, mesh.count * 3);
  assert.equal(mesh.parts.length, mesh.count);
  assert.ok(mesh.positions.every(Number.isFinite) && mesh.normals.every(Number.isFinite) && mesh.colors.every(Number.isFinite), 'all vertex data finite');
  // paws rest on y = 0 and the head reaches about 1.1 local units (~0.5 m scaled)
  let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < mesh.positions.length; i += 3) {
    minY = Math.min(minY, mesh.positions[i + 1]); maxY = Math.max(maxY, mesh.positions[i + 1]);
    minX = Math.min(minX, mesh.positions[i]); maxX = Math.max(maxX, mesh.positions[i]);
    minZ = Math.min(minZ, mesh.positions[i + 2]); maxZ = Math.max(maxZ, mesh.positions[i + 2]);
  }
  assert.ok(near(minY, 0, 1e-6), 'paws rest on the floor plane y = 0');
  assert.ok(maxY > 0.95 && maxY < 1.3, `about 1 local unit tall (${maxY})`);
  assert.ok(maxX - minX > 0.5 && maxZ - minZ > 0.9, 'stocky, wide, long bulldog body');
  assert.ok(CHARLIE_SCALE * maxY > 0.4 && CHARLIE_SCALE * maxY < 0.65, '≈ 45–55 cm tall in world units');
  assert.ok(CHARLIE_SCALE * (maxZ - minZ) < 0.8, '≈ 55–70 cm long');
  // all material part ids present
  const parts = new Set(mesh.parts);
  for (const id of [0, 1, 2, 3, 4, 5]) assert.ok(parts.has(id), `mesh has part ${id}`);
  // normals are unit length
  for (let i = 0; i < mesh.normals.length; i += 3) {
    const l = Math.hypot(mesh.normals[i], mesh.normals[i + 1], mesh.normals[i + 2]);
    assert.ok(Math.abs(l - 1) < 1e-4, 'unit normals');
  }
  // jaw part (1) sits forward at the front of the head, tail (3) at the back
  let jawZ = 0, tailZ = 0, jawN = 0, tailN = 0, tongueN = 0;
  for (let i = 0; i < mesh.count; i++) {
    const part = mesh.parts[i];
    const z = mesh.positions[i * 3 + 2];
    if (part === 1) { jawZ += z; jawN++; }
    else if (part === 2) tongueN++;
    else if (part === 3) { tailZ += z; tailN++; }
  }
  assert.ok(jawN > 0 && tongueN > 0 && tailN > 0, 'jaw, tongue and tail vertices exist');
  assert.ok(jawZ / jawN > 0.4, 'underbite jaw is at the front of the head');
  assert.ok(tailZ / tailN < -0.4, 'stubby tail is at the back');

  assert.ok(CHARLIE_VS.startsWith('#version 300 es') && CHARLIE_VS.includes('uniform float uBark;') && CHARLIE_VS.includes('uniform float uWag;'), 'CHARLIE_VS declares uBark + uWag');
  assert.ok(CHARLIE_VS.includes('aPart > 0.5 && aPart < 2.5') && CHARLIE_VS.includes('p.y -= open * 0.12'), 'lower jaw + tongue hinge downward when barking');
  assert.ok(CHARLIE_VS.includes('aPart > 2.5 && aPart < 3.5') && CHARLIE_VS.includes('p.x += uWag * 0.16'), 'stubby tail wags sideways');
  assert.ok(CHARLIE_FS.startsWith('#version 300 es') && CHARLIE_FS.includes('out vec4 outColor;'), 'CHARLIE_FS fragment shader');
  assert.ok(CHARLIE_FS.includes('vPart > 3.5 && vPart < 4.5') && CHARLIE_FS.includes('vPart > 4.5'), 'glossy nose/eyes + gold tag branches');
  assert.ok(CHARLIE_FS.includes('streak') && CHARLIE_FS.includes('charlieHash'), 'short fur streaks + grain');
  assert.ok(CHARLIE_FS.includes('outColor = vec4(col, uAlpha);'), 'alpha fade supported');
});

// ------------------------------------------------------------- audio --------
test('AudioFx.bark / charlie synthesize gruff bulldog woofs (sawtooth growl + band-pass formant + breath noise), pitch/barks args, mute, no-noise and error safety', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.bark(), undefined, 'safe no-op without an audio context');
  assert.equal(noCtx.charlie(), undefined, 'safe no-op charlie()');

  function makeStub(withNoise = true) {
    const started = [];
    const oscTypes = [];
    const oscStarts = [];
    const tracks = [];
    const filterTypes = [];
    const filterFreqs = [];
    const gains = [];
    const param = (track = null, sink = null) => ({
      value: 0,
      setValueAtTime(v) { if (track) track.start.push(v); if (sink) sink.push(v); },
      exponentialRampToValueAtTime(v) { if (track) track.ramps.push(v); if (sink) sink.push(v); },
    });
    const ctx = {
      state: 'running',
      resume() { return Promise.resolve(); },
      currentTime: 5.0,
      createOscillator() {
        const info = { type: '' };
        const track = { start: [], ramps: [] };
        oscTypes.push(info);
        tracks.push(track);
        oscStarts.push(track.start);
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
        const info = { type: '' };
        const freqs = [];
        filterTypes.push(info);
        filterFreqs.push(freqs);
        return {
          get type() { return info.type; }, set type(v) { info.type = v; },
          Q: { value: 0 }, frequency: param(null, freqs), connect() {},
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
    fx.barkBuffer = null; // no 4-second WAV loaded → synthesized fallback path
    fx.loadBark = () => Promise.resolve();
    return { fx, started, oscTypes, oscStarts, tracks, filterTypes, filterFreqs, gains };
  }

  // default: double "woof-woof!"
  const s = makeStub(true);
  s.fx.bark();
  const oscStarted = s.started.filter((e) => e[0] === 'osc');
  assert.equal(oscStarted.length, 2, 'two woofs by default');
  assert.equal(s.started.filter((e) => e[0] === 'noise').length, 2, 'a breath noise burst per woof');
  assert.deepEqual(s.oscTypes.map((o) => o.type), ['sawtooth', 'sawtooth'], 'gruff sawtooth growl oscillators');
  assert.ok(near(s.tracks[0].start[0], 150, 1e-9) && near(s.tracks[0].ramps[0], 150 * 0.46, 1e-9), 'first woof growls 150 → 69 Hz');
  assert.ok(near(s.tracks[1].start[0], 150 * 0.94, 1e-9) && near(s.tracks[1].ramps[0], 150 * 0.46, 1e-9), 'second woof starts slightly lower (141 → 69 Hz)');
  assert.ok(near(oscStarted[1][1] - oscStarted[0][1], 0.215, 1e-9), 'second woof starts 0.215 s later');
  const ftypes = s.filterTypes.map((f) => f.type);
  assert.ok(ftypes.filter((t) => t === 'bandpass').length >= 4, 'band-pass formant + breath noise filters');
  assert.ok(near(s.filterFreqs[0][0], 620, 1e-9) && near(s.filterFreqs[0][1], 320, 1e-9), 'formant sweeps 620 → 320 Hz');
  assert.ok(s.gains.length >= 4, 'separate growl + breath gains');
  // peak gain of each growl envelope
  const peaks = s.gains.map((g) => Math.max(...g.start, ...g.ramps));
  assert.ok(peaks.filter((v) => Math.abs(v - 0.16) < 1e-9).length === 2, 'growl envelope peaks at 0.16');
  assert.ok(peaks.filter((v) => Math.abs(v - 0.09) < 1e-9).length === 2, 'breath noise envelope peaks at 0.09');

  // explicit single bark + pitch scaling
  const s1 = makeStub(true);
  s1.fx.bark(1);
  assert.equal(s1.started.filter((e) => e[0] === 'osc').length, 1, 'barks=1 → one woof');
  const sP = makeStub(true);
  sP.fx.bark(1, 2);
  assert.ok(near(sP.tracks[0].start[0], 300, 1e-9) && near(sP.tracks[0].ramps[0], 300 * 0.46, 1e-9), 'pitch scales the growl');
  const s3 = makeStub(true);
  s3.fx.bark(9);
  assert.equal(s3.started.filter((e) => e[0] === 'osc').length, 3, 'barks clamped to 3');

  // charlie() = double bark at normal pitch
  const sc = makeStub(true);
  sc.fx.charlie();
  assert.equal(sc.started.filter((e) => e[0] === 'osc').length, 2, 'charlie() is a double woof');
  assert.ok(near(sc.tracks[0].start[0], 150, 1e-9));

  // no noise buffer: growl still runs, no breath noise
  const s2 = makeStub(false);
  s2.fx.bark(2);
  assert.equal(s2.started.filter((e) => e[0] === 'noise').length, 0, 'no breath noise without a noise buffer');
  assert.equal(s2.started.filter((e) => e[0] === 'osc').length, 2, 'growl oscillators still run');

  // muted = silent
  const s3m = makeStub(true);
  s3m.fx.muted = true;
  s3m.fx.bark();
  s3m.fx.charlie();
  assert.equal(s3m.started.length, 0, 'muted = silent');

  // errors are swallowed
  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.bark(), undefined, 'errors swallowed');
  assert.equal(s4.fx.charlie(), undefined, 'charlie errors swallowed');
});

// ---------------------------------------------------------- bark WAV file ---
test('Charlie bark WAV: pre-calculated 4.0-second 16-bit stereo 44.1 kHz sample with double woof, low growl and fading panting tail', () => {
  assert.equal(BARK_FILE, 'audio/sfx/charlie-bark.wav');
  assert.equal(BARK_GAIN, 0.85);
  const file = path.join(root, BARK_FILE);
  assert.ok(fs.existsSync(file), 'audio/sfx/charlie-bark.wav exists');
  const buf = fs.readFileSync(file);
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF', 'RIFF header');
  assert.equal(buf.toString('ascii', 8, 12), 'WAVE', 'WAVE header');
  let offset = 12;
  let fmt = null;
  let dataOffset = -1;
  let dataSize = 0;
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === 'fmt ') {
      fmt = {
        audioFormat: buf.readUInt16LE(body),
        channels: buf.readUInt16LE(body + 2),
        sampleRate: buf.readUInt32LE(body + 4),
        byteRate: buf.readUInt32LE(body + 8),
        bitsPerSample: buf.readUInt16LE(body + 14),
      };
    } else if (id === 'data') {
      dataOffset = body;
      dataSize = Math.min(size, buf.length - body);
    }
    offset = body + size + (size % 2);
  }
  assert.ok(fmt, 'fmt chunk present');
  assert.ok(dataOffset >= 0, 'data chunk present');
  assert.equal(fmt.audioFormat, 1, 'PCM');
  assert.equal(fmt.channels, 2, 'stereo');
  assert.equal(fmt.sampleRate, 44100, '44.1 kHz');
  assert.equal(fmt.bitsPerSample, 16, '16-bit');
  const frames = dataSize / 4;
  assert.equal(frames, 176400, '176,400 frames = 44,100 × 4');
  assert.equal(dataSize, 705600, '4 seconds of 16-bit stereo PCM');
  assert.equal(dataSize / fmt.byteRate, 4, 'data chunk is exactly 4.000 seconds');
  assert.equal(buf.length, 44 + dataSize, '44-byte header + 4 s data');
  let peak = 0;
  let sumSq = 0;
  let diffSq = 0;
  for (let i = 0; i < frames; i++) {
    const l = buf.readInt16LE(dataOffset + i * 4) / 32768;
    const r = buf.readInt16LE(dataOffset + i * 4 + 2) / 32768;
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
    sumSq += l * l + r * r;
    diffSq += (l - r) * (l - r);
  }
  const rms = Math.sqrt(sumSq / (frames * 2));
  const width = Math.sqrt(diffSq / (frames * 2));
  assert.ok(peak > 0.75 && peak <= 0.95, `loud, unclipped peak (${peak.toFixed(2)})`);
  assert.ok(rms > 0.05 && rms < 0.2, `healthy overall rms (${rms.toFixed(3)})`);
  assert.ok(width > 0.01, `stereo width present (${width.toFixed(4)})`);
  const segRms = (a, b) => {
    const i0 = Math.round(a * fmt.sampleRate);
    const i1 = Math.round(b * fmt.sampleRate);
    let s = 0;
    for (let i = i0; i < i1; i++) {
      const l = buf.readInt16LE(dataOffset + i * 4) / 32768;
      const r = buf.readInt16LE(dataOffset + i * 4 + 2) / 32768;
      s += l * l + r * r;
    }
    return Math.sqrt(s / Math.max(1, (i1 - i0) * 2));
  };
  const bark = segRms(0.02, 0.5);
  const tail = segRms(3.6, 3.95);
  const end = segRms(3.97, 4);
  assert.ok(bark > 0.12, `double woof bark is energetic at the start (${bark.toFixed(3)})`);
  assert.ok(tail < 0.02, `panting tail fades quietly (${tail.toFixed(4)})`);
  assert.ok(end < 0.001, `ends in silence (${end.toFixed(5)})`);
  assert.ok(bark > tail * 8, 'bark dominates the fading tail');
  const gen = fs.readFileSync(path.join(root, 'scripts/generate-charlie-bark.mjs'), 'utf8');
  assert.ok(gen.includes('const DURATION = 4.0;') && gen.includes("'charlie-bark.wav'") && gen.includes('addWoof('), 'offline generator script builds the 4-second WAV');
});

test('AudioFx.bark()/charlie() play the pre-calculated 4-second bark WAV when loaded (BARK_GAIN, pitch playbackRate, mute, no synth) and retry loadBark when missing', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.bark(), undefined, 'safe no-op without ctx');
  const played = [];
  const gains = [];
  let oscCount = 0;
  let loadCalls = 0;
  const wav = { id: 'wav-4s-bark', duration: 4 };
  const fx = new AudioFx();
  fx.master = { connect() {} };
  fx.muted = false;
  fx.noiseBuffer = null;
  fx.ctx = {
    state: 'running',
    resume() { return Promise.resolve(); },
    currentTime: 7.0,
    createBufferSource() {
      return {
        buffer: null,
        playbackRate: { value: 1 },
        connect() {},
        start(...args) { played.push({ buffer: this.buffer, rate: this.playbackRate.value, args }); },
        stop() {},
      };
    },
    createGain() {
      const g = { gain: { value: 0 }, connect() {} };
      gains.push(g);
      return g;
    },
    createOscillator() { oscCount++; throw new Error('synth must not run when the bark WAV is loaded'); },
    createBiquadFilter() { return { connect() {} }; },
  };
  fx.barkBuffer = wav;
  fx.barkLoaded = true;
  fx.loadBark = () => { loadCalls++; return Promise.resolve(); };
  fx.bark(2, 1);
  assert.equal(played.length, 1, 'one 4-second sample played per bark');
  assert.equal(played[0].buffer, wav, 'plays the pre-calculated charlie-bark.wav buffer');
  assert.equal(played[0].rate, 1, 'default pitch = 1×');
  assert.equal(played[0].args.length, 0, 'plays the whole sample from its start');
  assert.equal(gains[0].gain.value, BARK_GAIN, 'routed through BARK_GAIN');
  assert.equal(oscCount, 0, 'no synthesized oscillators when the WAV is loaded');
  assert.equal(loadCalls, 0, 'no reload once loaded');
  fx.bark(2, 0.8);
  assert.equal(played.length, 2);
  assert.equal(played[1].rate, 0.8, 'pitch scales playbackRate');
  fx.bark(2, 10);
  assert.equal(played[2].rate, 2, 'playbackRate clamped to 2×');
  assert.equal(gains[2].gain.value, BARK_GAIN);
  fx.charlie();
  assert.equal(played.length, 4);
  assert.equal(played[3].buffer, wav, 'charlie() spawn bark also plays the WAV');
  assert.equal(played[3].rate, 1);
  fx.muted = true;
  fx.charlie();
  fx.bark();
  assert.equal(played.length, 4, 'muted = silent');
  fx.muted = false;

  // Missing WAV: triggers a load retry and falls back to the synth.
  const retry = { calls: 0 };
  const fx2 = new AudioFx();
  fx2.master = { connect() {} };
  fx2.muted = false;
  fx2.noiseBuffer = null;
  fx2.barkBuffer = null;
  fx2.loadBark = () => { retry.calls++; return Promise.resolve(); };
  fx2.ctx = {
    state: 'running',
    resume() { return Promise.resolve(); },
    currentTime: 0,
    createOscillator() {
      return {
        type: 'sawtooth',
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {}, start() {}, stop() {},
      };
    },
    createGain() {
      return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
    },
    createBiquadFilter() {
      return { Q: { value: 0 }, frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
    },
    createBufferSource() { return { connect() {}, start() {}, stop() {} }; },
  };
  fx2.bark(2, 1);
  assert.equal(retry.calls, 1, 'missing WAV triggers loadBark retry');
});

// -------------------------------------------------------------- wiring ------
test('wiring: Charlie registration, spawn/bark/scare methods, geometry + shaders + scene render pass + main wiring, shader-check, audio, voice, loader, landing page, README and test chain', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const game = read('src/game.js');
  assert.ok(game.includes("from './charlie.js'"), 'imports charlie module');
  assert.ok(game.includes("if (wtype === 'charlie') return this.fireCharlie(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('fireCharlie(o, d, p0, def, sourceId) {') && game.includes('emitCharlieBark(c, target = null) {') && game.includes('updateCharlie(dt) {'), 'Charlie methods');
  assert.ok(game.includes('this.charlies = [];') && game.includes('this.charlieNextId = 1;') && game.includes('this.charlies.length = 0;'), 'constructor + reset state');
  assert.ok(game.includes('this.updateCharlie(dt);'), 'update loop calls updateCharlie');
  assert.ok(/charlie:\s*\{\s*name: 'Charlie'/.test(game) && /ammo: CHARLIE_AMMO/.test(game) && /chaseSpeed: CHARLIE_CHASE_SPEED/.test(game) && /barkRange: CHARLIE_BARK_RANGE/.test(game) && /scareRadius: CHARLIE_SCARE_RADIUS/.test(game) && /fearRunSpeed: CHARLIE_FEAR_RUN_SPEED/.test(game), 'weapon definition');
  assert.ok(game.includes("{ type: 'charlie', weight: 1 }"), 'powerup entry');
  assert.ok(game.includes("if (typeof this.audio.charlie === 'function') this.audio.charlie();"), 'calls audio.charlie on spawn');
  assert.ok(game.includes("if (this.audio && typeof this.audio.bark === 'function') this.audio.bark(2, 1);"), 'calls audio.bark on each bark');
  assert.ok(game.includes('c.target = target;') && game.includes('c.chasing = step > 0') && game.includes('charlieTurnToward(c.yaw || 0') && game.includes('CHARLIE_CHASE_SPEED * dt'), 'Charlie chases and turns toward the nearest planet');
  assert.ok(game.includes('c.lastBarkTarget = target;') && game.includes('this.emitCharlieBark(c, target);') && game.includes('distNow <= CHARLIE_BARK_RANGE'), 'Charlie barks at the planet once in range');
  assert.ok(game.includes('p.charlieFear = 1;') && game.includes('charlieFearAfter(p.charlieFear || 0, dt)') && game.includes('charlieFearSpeed(p.charlieFear || 0, dist)'), 'bark sets fear; planets shake (fear decays) and run via charlieFearSpeed');
  assert.ok(game.includes('p.charlieScared = 1;'), 'planets flagged as scared');

  const geometry = read('src/geometry.js');
  assert.ok(geometry.includes('export function buildCharlie()'), 'buildCharlie geometry');
  const shaders = read('src/shaders.js');
  assert.ok(shaders.includes('export const CHARLIE_VS =') && shaders.includes('export const CHARLIE_FS ='), 'Charlie shaders');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildCharlie') && scene.includes('charlieModelMatrix'), 'scene imports geometry + matrix');
  assert.ok(scene.includes("createProgram(gl, CHARLIE_VS, CHARLIE_FS, 'charlie-bulldog')") && scene.includes('this.charlieProg'), 'compiles charlie program');
  assert.ok(scene.includes('this.charlieMesh = { vao: charlieVao, count: charlie.count };'), 'builds charlie VAO');
  assert.ok(scene.includes('charlieModelMatrix(c)') && scene.includes("cp.u('uBark')") && scene.includes("cp.u('uWag')") && scene.includes("cp.u('uAlpha')"), 'draws Charlie with bark/wag/alpha uniforms');
  assert.ok(scene.includes('charlieShakeOffset') && scene.includes('charlieShakeOffset(planet.charlieFear || 0, time, planet.seed || 0)') && scene.includes('m4translation(shake.x, shake.y, shake.z)') && scene.includes('m4rotZ(shake.roll)'), 'planetModel applies the fear tremble to frightened planets');
  const main = read('src/main.js');
  assert.equal((main.match(/charlies: game\.charlies,/g) || []).length, 2, 'main passes game.charlies to both render paths');
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('CHARLIE_VS') && shaderCheck.includes('CHARLIE_FS') && shaderCheck.includes("check('charlie-bulldog', CHARLIE_VS, CHARLIE_FS)"), 'shader-check compiles the Charlie shader');

  const audio = read('src/audio.js');
  assert.ok(audio.includes("charlie: 'audio/voice/charlie.wav'") && audio.includes('bark(barks = 2, pitch = 1) {') && audio.includes('charlie() {'), 'voice line + bark method');
  assert.ok(audio.includes("BARK_FILE = 'audio/sfx/charlie-bark.wav'") && audio.includes('BARK_GAIN = 0.85') && audio.includes('loadBark() {') && audio.includes('this.barkBuffer') && audio.includes('{ files: [BARK_FILE], loaded: () => !!this.barkBuffer, run: () => this.loadBark() }'), '4-second bark sample loaded + played');
  const loader = read('tests/loader.test.mjs');
  assert.ok(loader.includes('171 pre-calculated') && loader.includes('files.length, 171') && loader.includes('voiceBuffers.size, 156'), 'loader counts updated to 171 assets / 156 voice lines');

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 155 powerups');
  assert.ok(html.includes('a Charlie the bulldog that chases after planets, barks at them and makes them shake with fear and run away'), 'landing copy describes Charlie chasing, barking and planets shaking with fear + running away');
  const landing = html.slice(html.indexOf('id="landing"'), html.indexOf('id="xr-overlay"'));
  assert.ok(!/\bcm\b|centimet/i.test(landing), 'no cm / centimetre text on the landing page');

  const readme = read('README.md');
  assert.ok(readme.includes('**Charlie**') && readme.includes('English bulldog') && readme.includes('woof-woof') && readme.includes('CHARLIE_CHASE_SPEED = 0.48') && readme.includes('CHARLIE_FEAR_RUN_SPEED = 0.62') && readme.includes('CHARLIE_FEAR_DURATION = 2.0') && readme.includes('charlieShakeOffset') && readme.includes('charlieFearSpeed') && readme.includes('charlie.wav') && readme.includes('uBark'), 'README documents Charlie chase/bark/fear-shake/run-away behavior');
  assert.ok(readme.includes('charlie-bark.wav') && readme.includes('BARK_GAIN = 0.85') && readme.includes('generate-charlie-bark.mjs') && readme.includes('4-second') && readme.includes('loadBark()'), 'README documents the 4-second bark WAV + generator + loader');
  assert.ok(/156 weapons/.test(readme) && /155 crystals|155 crystal/.test(readme) && /1\/155/.test(readme), 'README counts updated');
  assert.ok(read('package.json').includes('node tests/charlie.test.mjs'), 'test script runs the Charlie tests');
});

console.log(`\n${passed} Charlie tests passed.`);
