// Dumpling weapon tests: `node tests/dumpling.test.mjs`
// Fires harmless bouncy dumplings that behave exactly like Basketballs (same
// physics, knockback, bounces, 3 ammo) and turns EVERY planet and spaceship
// into a dumpling for 20 s (including new spawns during the makeover).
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
  BASKETBALL_PLANET_PUSH,
  BASKETBALL_PLANET_POP,
  BASKETBALL_FLOOR_RESTITUTION,
  BASKETBALL_TARGET_RESTITUTION,
  BASKETBALL_WALL_RESTITUTION,
} from '../src/game.js';
import { ProjectileSystem } from '../src/projectiles.js';
import { DUMPLING_VS, DUMPLING_FS } from '../src/shaders.js';
import {
  DUMPLING_COLOR,
  DUMPLING_AMMO,
  DUMPLING_COOLDOWN,
  DUMPLING_SPEED,
  DUMPLING_RADIUS,
  DUMPLING_GRAVITY,
  DUMPLING_LIFE,
  DUMPLING_DURATION,
  DUMPLING_SHIP_SCALE,
  DUMPLING_DOUGH_COLOR,
  DUMPLING_TOAST_COLOR,
  DUMPLING_STEAM_COLOR,
  DUMPLING_PLANET_PUSH,
  DUMPLING_PLANET_POP,
  DUMPLING_FLOOR_RESTITUTION,
  DUMPLING_TARGET_RESTITUTION,
  DUMPLING_WALL_RESTITUTION,
  createDumplingStyle,
  dumplingModelMatrix,
  dumplingShipModelMatrix,
} from '../src/dumpling.js';
import { buildDumpling } from '../src/geometry.js';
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
const SPAWN_CTX = { headPos: HEAD, floorY: 0, aimRays: [], placement: PLACEMENT, allowSpawn: false };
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
  const effects = {
    particles: [],
    bursts: [],
    reset() { this.particles.length = 0; this.bursts.length = 0; },
    spawnColorBurst(pos, color, count, r) { this.bursts.push({ pos: pos.slice(), color: color && color.slice(), count, r }); },
    spawnDust() {},
    spawnExplosion() {},
    addBeam() {},
    addParticle(p) { this.particles.push(p); },
  };
  const audio = {
    dumplingCalls: 0, dumplingBounceCalls: [], basketballCalls: [],
    shoots: 0, hits: 0, explosions: 0, pickups: 0,
    dumpling() { this.dumplingCalls++; },
    dumplingBounce(kind, impact) { this.dumplingBounceCalls.push({ kind, impact }); },
    basketball(kind, impact) { this.basketballCalls.push({ kind, impact }); },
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
test('Dumpling is a 3-ammo golden-dough weapon with Basketball physics, equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.dumpling;
  assert.ok(def, 'WEAPONS.dumpling exists');
  assert.equal(def.name, 'Dumpling');
  assert.equal(def.ammo, 3, 'three dumplings per crystal (same as Basketball)');
  assert.equal(def.cooldown, 0.5);
  assert.equal(def.speed, 7.5);
  assert.equal(def.radius, 0.16);
  assert.equal(def.gravity, 6.0);
  assert.equal(def.life, 12.0);
  assert.equal(def.duration, 20.0);
  assert.equal(DUMPLING_AMMO, 3);
  assert.equal(DUMPLING_COOLDOWN, 0.5);
  assert.equal(DUMPLING_SPEED, 7.5);
  assert.equal(DUMPLING_RADIUS, 0.16);
  assert.equal(DUMPLING_GRAVITY, 6.0);
  assert.equal(DUMPLING_LIFE, 12.0);
  assert.equal(DUMPLING_DURATION, 20.0);
  assert.ok(DUMPLING_SHIP_SCALE >= 0.9 && DUMPLING_SHIP_SCALE <= 1.2);
  // identical physics to the Basketball weapon
  const bb = WEAPONS.basketball;
  assert.equal(DUMPLING_AMMO, bb.ammo, 'same 3 ammo');
  assert.equal(DUMPLING_COOLDOWN, bb.cooldown, 'same 0.5 s cadence');
  assert.equal(DUMPLING_SPEED, bb.speed, 'same 7.5 m/s throw speed');
  assert.equal(DUMPLING_RADIUS, bb.radius, 'same 0.16 m radius');
  assert.equal(DUMPLING_GRAVITY, bb.gravity, 'same 6 m/s² gravity');
  assert.equal(DUMPLING_LIFE, bb.life, 'same 12 s life');
  assert.equal(DUMPLING_PLANET_PUSH, BASKETBALL_PLANET_PUSH);
  assert.equal(DUMPLING_PLANET_POP, BASKETBALL_PLANET_POP);
  assert.equal(DUMPLING_FLOOR_RESTITUTION, BASKETBALL_FLOOR_RESTITUTION);
  assert.equal(DUMPLING_TARGET_RESTITUTION, BASKETBALL_TARGET_RESTITUTION);
  assert.equal(DUMPLING_WALL_RESTITUTION, BASKETBALL_WALL_RESTITUTION);

  // golden dough crystal, distinct from every other weapon
  assert.deepEqual(def.color, DUMPLING_COLOR);
  assert.ok(DUMPLING_COLOR[0] > 0.9 && DUMPLING_COLOR[1] > 0.65 && DUMPLING_COLOR[2] < 0.5, 'golden dough crystal');
  assert.ok(DUMPLING_COLOR[0] > DUMPLING_COLOR[1] && DUMPLING_COLOR[1] > DUMPLING_COLOR[2], 'warm golden (R > G > B)');
  assert.ok(DUMPLING_DOUGH_COLOR[0] > 0.9 && DUMPLING_DOUGH_COLOR[1] > 0.8 && DUMPLING_DOUGH_COLOR[2] > 0.6, 'pale steamed dough');
  assert.ok(DUMPLING_TOAST_COLOR[0] > DUMPLING_TOAST_COLOR[1] && DUMPLING_TOAST_COLOR[1] > DUMPLING_TOAST_COLOR[2], 'golden toasted bottom');
  assert.equal(DUMPLING_STEAM_COLOR.length, 3);
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'dumpling') continue;
    const same = w.color.every((v, i) => Math.abs(v - DUMPLING_COLOR[i]) < 1e-9);
    assert.ok(!same, `Dumpling colour differs from ${k}`);
  }

  // helpers
  assert.deepEqual(createDumplingStyle(12), { seed: 12 });
  assert.deepEqual(createDumplingStyle(), { seed: 0 });
  assert.deepEqual(createDumplingStyle(NaN), { seed: 0 });
  const b0 = { x: 1, y: 2, z: 3, radius: 0.16, rotY: 0, rotX: 0, rotZ: 0 };
  let p = applyM4(dumplingModelMatrix(b0), [1, 0, 0]);
  assert.ok(near(p[0], 1.16, 1e-6) && near(p[1], 2, 1e-6) && near(p[2], 3, 1e-6), 'projectile matrix T · S(radius)');
  p = applyM4(dumplingModelMatrix(b0), [0, 1, 0]);
  assert.ok(near(p[0], 1, 1e-6) && near(p[1], 2.16, 1e-6) && near(p[2], 3, 1e-6));
  const b90 = { x: 0, y: 0, z: 0, radius: 1, rotY: Math.PI / 2, rotX: 0, rotZ: 0 };
  p = applyM4(dumplingModelMatrix(b90), [0, 0, 1]);
  assert.ok(near(p[0], 1, 1e-6) && near(p[2], 0, 1e-6), 'projectile matrix rotates with the tumble');
  // ship dumpling matrix follows the ship flight basis and scales by boundR
  const ship0 = { x: 1, y: 2, z: 3, dx: 0, dy: 0, dz: -1, fx: 0, fy: 0, fz: -1, roll: 0, boundR: 0.3 };
  const sm = dumplingShipModelMatrix(ship0);
  const k = 0.3 * DUMPLING_SHIP_SCALE;
  p = applyM4(sm, [0, 0, 0]);
  assert.ok(near(p[0], 1, 1e-6) && near(p[1], 2, 1e-6) && near(p[2], 3, 1e-6), 'ship dumpling at ship position');
  p = applyM4(sm, [1, 0, 0]);
  assert.ok(near(p[0], 1 + k, 1e-6) && near(p[1], 2, 1e-6) && near(p[2], 3, 1e-6), 'ship dumpling scaled to boundR');
  p = applyM4(sm, [0, 1, 0]);
  assert.ok(near(p[1], 2 + k, 1e-6), 'ship dumpling upright along ship up axis');
  const smShrunk = dumplingShipModelMatrix({ ...ship0, imploderScale: 0.5 });
  p = applyM4(smShrunk, [1, 0, 0]);
  assert.ok(near(p[0], 1 + k * 0.5, 1e-6), 'imploder shrink preserved');
  const smDefR = dumplingShipModelMatrix({ ...ship0, boundR: undefined });
  p = applyM4(smDefR, [1, 0, 0]);
  assert.ok(near(p[0], 1 + 0.32 * DUMPLING_SHIP_SCALE, 1e-6), 'default boundR fallback');

  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  const iSlow = order.indexOf('slowmotion');
  const iAnn = order.indexOf('annihilator');
  const iCh = order.indexOf('charlie');
  const iDu = order.indexOf('dumpling');
  const iNu = order.indexOf('nuke');
  assert.equal(iAnn, iSlow + 1, 'Annihilator comes right after Slow Motion');
  assert.equal(iCh, iAnn + 1, 'Charlie comes right after the Annihilator');
  assert.equal(iDu, iCh + 1, 'Dumpling comes right after Charlie');
  assert.equal(iNu, iDu + 1, 'Nuke comes right after Dumpling');
  assert.equal(order[iNu + 1], 'echoblaster', 'the extended arsenal (#53 Echo Blaster onward) follows Nuke');
  assert.equal(order[order.length - 1], 'meteorstrike', 'Meteor Strike (#156) is the last weapon before wrapping to the blaster');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('dumpling'), 'Dumpling crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  const N = 15000;
  for (let i = 0; i < N; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/${N})`);
  assert.ok(Math.abs(picks.dumpling / N - 1 / 155) < 0.02, `Dumpling pick rate ~1/155 (${picks.dumpling}/${N})`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'dumpling' && guard < 160);
  assert.equal(game.weapon.type, 'dumpling', 'cycleWeapon reaches Dumpling');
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

  assert.equal(VOICE_LINES.dumpling, 'audio/voice/dumpling.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.dumpling)), 'dumpling.wav voice line exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"dumpling"') && script.includes('Dumpling!'), 'voice generation script includes Dumpling');
  assert.equal(Object.keys(VOICE_LINES).length, 156, '156 weapon voice lines');
});

// --------------------------------------------------------------- firing -----
test('firing shoots a bouncy dumpling, plays the dumpling sound, turns every planet and spaceship into a dumpling and starts the 20 s makeover', () => {
  const { game, audio, effects } = makeGame(21);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -2.0, 0.24);
  const B = addPlanet(game, 0.8, 1.6, -2.6, 0.2);
  const ship = addShip(game, -0.6, 1.6, -1.8);
  A.kitty = { colorIndex: 2, color: [1, 0.5, 0.8], seed: 9 }; // another makeover stays untouched
  game.setWeapon('dumpling');
  assert.equal(game.getWeaponInfo().name, 'Dumpling');
  assert.equal(game.getWeaponInfo().ammo, 3);
  assert.equal(game.getWeaponInfo().active, true);
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'dumpling');
  assert.equal(res.planets, 2, 'reports 2 transformed planets');
  assert.equal(res.ships, 1, 'reports 1 transformed spaceship');
  assert.equal(res.dumpling, game.projectiles.basketballs[0], 'returns the fired dumpling projectile');
  const ball = res.dumpling;
  assert.equal(ball.kind, 'dumpling');
  assert.equal(ball.radius, 0.16);
  assert.equal(ball.gravity, 6.0);
  assert.equal(ball.life, 12.0);
  assert.equal(ball.restFloor, 0.72);
  assert.equal(ball.restTarget, 0.82);
  assert.equal(ball.restWall, 0.7);
  assert.equal(ball.push, BASKETBALL_PLANET_PUSH);
  assert.equal(ball.pop, BASKETBALL_PLANET_POP);
  assert.ok(near(ball.x, 0, 1e-12) && near(ball.y, 1.6, 1e-12) && near(ball.z, HEAD[2] - (0.16 + 0.08), 1e-12), 'dumpling spawns at the muzzle');
  assert.ok(near(Math.hypot(ball.vx, ball.vy, ball.vz), 7.5, 1e-9), '7.5 m/s throw speed');
  assert.ok(near(ball.vx, 0, 1e-9) && near(ball.vy, 0, 1e-9) && near(ball.vz, -7.5, 1e-9), 'thrown along the aim ray');
  assert.equal(ball.bounces, 0);
  assert.equal(game.shotBeams.length, 0, 'dumpling is a 3D mesh, not a beam');
  assert.equal(audio.dumplingCalls, 1, 'dumpling throw sound once');
  assert.equal(audio.shoots, 0, 'generic shoot sound not used');
  assert.equal(game.weapon.type, 'dumpling');
  assert.equal(game.weapon.ammo, 2, 'one of three ammo used');
  assert.equal(game.dumplingActive, true, 'Dumpling makeover active');
  assert.deepEqual(game.dumpling, { age: 0, duration: 20 }, '20 s makeover timer started');
  for (const p of [A, B]) {
    assert.ok(p.dumpling && typeof p.dumpling.seed === 'number', `planet becomes a dumpling (${p.dumpling})`);
    assert.equal(p.hp, PLANET_HP, 'planet takes no damage');
  }
  assert.ok(ship.dumpling && typeof ship.dumpling.seed === 'number', 'spaceship becomes a dumpling');
  assert.ok(A.kitty && A.kitty.colorIndex === 2, 'other makeover fields stay intact underneath');
  const steam = effects.bursts.filter((b) => b.color && b.color[0] === DUMPLING_STEAM_COLOR[0] && b.color[1] === DUMPLING_STEAM_COLOR[1] && b.color[2] === DUMPLING_STEAM_COLOR[2]);
  assert.ok(steam.length >= 3, `flour/steam transformation bursts at every object (${steam.length})`);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(game.shipsDestroyed, 0);

  // audio fallback: no audio.dumpling() -> generic shoot()
  const g2 = makeGame(22);
  g2.game.reset();
  g2.game.setStars([]);
  g2.game.audio.dumpling = undefined;
  g2.game.setWeapon('dumpling');
  g2.game.fire(RAY, 'test');
  assert.equal(g2.audio.shoots, 1, 'falls back to shoot()');
  assert.equal(g2.game.projectiles.basketballs[0].kind, 'dumpling');
});

// ---------------------------------------------- ammo, refresh, lifecycle ----
test('3 dumplings per crystal then blaster; every shot refreshes the 20 s makeover; when it ends every planet + spaceship returns to normal while other makeovers stay', () => {
  const { game, audio } = makeGame(31);
  game.reset();
  game.setStars([]);
  const P = addPlanet(game, 0, 1.6, -2.0, 0.22);
  const ship = addShip(game, 0.6, 1.6, -1.8);
  P.kitty = { colorIndex: 1, color: [1, 0.4, 0.7], seed: 5 };
  game.setWeapon('dumpling');
  const upRay = { origin: [0, 1.6, 0.4], dir: [0, 1, 0] };
  assert.equal(game.fire(upRay, 'test').weapon, 'dumpling');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.fire(upRay, 'test').weapon, 'dumpling');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.fire(upRay, 'test').weapon, 'dumpling');
  assert.equal(game.weapon.type, 'blaster', 'after 3 dumplings the weapon reverts to blaster');
  assert.equal(game.weapon.ammo, Infinity);
  assert.equal(audio.dumplingCalls, 3);
  assert.equal(game.projectiles.basketballs.length, 3, 'three dumplings in flight');
  assert.ok(game.projectiles.basketballs.every((b) => b.kind === 'dumpling'));
  assert.equal(game.dumplingActive, true, 'makeover still active after the crystal runs out');

  // refresh: firing again 12 s later restarts the 20 s timer and restyles everything
  const g2 = makeGame(32);
  g2.game.reset();
  g2.game.setStars([]);
  const P2 = addPlanet(g2.game, 0, 1.6, -2.0, 0.22);
  const ship2 = addShip(g2.game, 0.6, 1.6, -1.8);
  P2.kitty = { colorIndex: 3, color: [1, 0.4, 0.7], seed: 8 };
  P2.disco = { seed: 4, tint: [0.5, 0.5, 1] };
  g2.game.setWeapon('dumpling');
  g2.game.fire(upRay, 'test');
  const prevStyle = P2.dumpling;
  assert.ok(prevStyle);
  step(g2.game, 12.0, CTX);
  assert.ok(g2.game.dumpling.age > 11.9 && g2.game.dumpling.age < 12.1, `timer aged to ~12 s (${g2.game.dumpling.age})`);
  assert.ok(P2.dumpling === prevStyle, 'still the same dumpling style while active');
  g2.game.setWeapon('dumpling');
  g2.game.fire(upRay, 'test');
  assert.ok(g2.game.dumpling.age < 1e-9, 'firing again resets the timer to 0');
  assert.ok(P2.dumpling && P2.dumpling !== prevStyle, 'planets are restyled on refresh');
  assert.ok(ship2.dumpling, 'ships restyled on refresh');
  step(g2.game, 19.8, CTX);
  assert.equal(g2.game.dumplingActive, true, 'still active just before 20 s');
  assert.ok(P2.dumpling, 'planet still a dumpling at 19.8 s');
  step(g2.game, 0.3, CTX);
  assert.equal(g2.game.dumplingActive, false, 'makeover ends at 20 s');
  assert.equal(g2.game.dumpling, null, 'timer cleared');
  assert.equal(P2.dumpling, null, 'planet returns to normal');
  assert.equal(ship2.dumpling, null, 'spaceship returns to normal');
  assert.equal(P2.kitty.colorIndex, 3, 'Kitty makeover underneath is preserved');
  assert.equal(P2.disco.seed, 4, 'Disco makeover underneath is preserved');

  // reset clears the makeover
  g2.game.setWeapon('dumpling');
  g2.game.fire(upRay, 'test');
  assert.equal(g2.game.dumplingActive, true);
  g2.game.reset();
  assert.equal(g2.game.dumplingActive, false);
  assert.equal(g2.game.dumpling, null);
  assert.equal(g2.game.projectiles.basketballs.length, 0);
});

// --------------------------------------- new spawns, reset, slow motion -----
test('planets and spaceships spawned during the makeover are dumplings too; after it ends new spawns are normal; Slow Motion slows the makeover timer', () => {
  const { game } = makeGame(41);
  game.reset();
  game.setStars([]);
  game.setWeapon('dumpling');
  game.fire(RAY, 'test');
  assert.equal(game.dumplingActive, true);
  assert.equal(game.planets.length, 0);
  assert.equal(game.spawnPlanet(SPAWN_CTX), true, 'planet spawned during the makeover');
  const P = game.planets[game.planets.length - 1];
  assert.ok(P.dumpling && typeof P.dumpling.seed === 'number', 'new planet is a dumpling');
  assert.equal(game.spawnShip(SPAWN_CTX), true, 'ship spawned during the makeover');
  const S = game.ships[game.ships.length - 1];
  S.speed = 0; S.travelled = 0; S.length = 999;
  assert.ok(S.dumpling && typeof S.dumpling.seed === 'number', 'new spaceship is a dumpling');
  step(game, 20.1, CTX);
  assert.equal(game.dumplingActive, false);
  assert.equal(P.dumpling, null);
  assert.equal(S.dumpling, null);
  // after the makeover, new spawns are normal
  assert.equal(game.spawnPlanet(SPAWN_CTX), true);
  const P2 = game.planets[game.planets.length - 1];
  assert.ok(!P2.dumpling, 'post-makeover planet is normal');
  assert.equal(game.spawnShip(SPAWN_CTX), true);
  const S2 = game.ships[game.ships.length - 1];
  assert.ok(!S2.dumpling, 'post-makeover spaceship is normal');

  // Slow Motion (timeScale 0.1) slows the makeover timer (world time)
  const g2 = makeGame(42);
  g2.game.reset();
  g2.game.setStars([]);
  g2.game.timeScale = 0.1;
  g2.game.setWeapon('dumpling');
  g2.game.fire(RAY, 'test');
  step(g2.game, 1.0, CTX);
  assert.ok(g2.game.dumpling.age > 0.08 && g2.game.dumpling.age < 0.12, `1 real second ages the timer 0.1 s (${g2.game.dumpling.age.toFixed(3)})`);
  assert.equal(g2.game.dumplingActive, true);
});

// ------------------------------------ basketball-equivalent projectile ------
test('dumplings act exactly like the Basketball weapon: identical flight, floor/planet/ship bounces and planet knockback, harmless, shared 8-ball pool and expiry', () => {
  // two identical games: Basketball in A, Dumpling in B, same seed + planet
  const A = makeGame(77);
  const B = makeGame(77);
  for (const g of [A, B]) {
    g.game.reset();
    g.game.setStars([]);
  }
  const PA = addPlanet(A.game, 0, 1.6, -1.8, 0.22);
  const PB = addPlanet(B.game, 0, 1.6, -1.8, 0.22);
  // keep sizes identical and avoid RNG differences from spawnPlanet type draws
  PB.type = PA.type; PB.radius = PA.radius; PB.boundR = PA.boundR;
  A.game.setWeapon('basketball');
  B.game.setWeapon('dumpling');
  const rA = A.game.fire(RAY, 'test');
  const rB = B.game.fire(RAY, 'test');
  assert.equal(rA.weapon, 'basketball');
  assert.equal(rB.weapon, 'dumpling');
  const bA = A.game.projectiles.basketballs[0];
  const bB = B.game.projectiles.basketballs[0];
  assert.equal(bA.kind, 'basketball');
  assert.equal(bB.kind, 'dumpling');
  // same throw vector/rotation (both first RNG draw after reset)
  assert.ok(near(bA.x, bB.x, 1e-12) && near(bA.y, bB.y, 1e-12) && near(bA.z, bB.z, 1e-12));
  assert.ok(near(bA.vx, bB.vx, 1e-12) && near(bA.vy, bB.vy, 1e-12) && near(bA.vz, bB.vz, 1e-12));
  assert.equal(bA.rotY, bB.rotY);
  let maxPosDiff = 0;
  for (let i = 0; i < 360; i++) {
    A.game.update(DT, CTX);
    B.game.update(DT, CTX);
    assert.ok(near(bA.x, bB.x, 1e-9) && near(bA.y, bB.y, 1e-9) && near(bA.z, bB.z, 1e-9), `identical ball position at frame ${i}`);
    assert.ok(near(bA.vx, bB.vx, 1e-9) && near(bA.vy, bB.vy, 1e-9) && near(bA.vz, bB.vz, 1e-9), `identical ball velocity at frame ${i}`);
    assert.equal(bA.bounces, bB.bounces, `identical bounce count at frame ${i}`);
    assert.ok(near(PA.x, PB.x, 1e-9) && near(PA.y, PB.y, 1e-9) && near(PA.z, PB.z, 1e-9), `identical planet position at frame ${i}`);
    assert.ok(near(PA.vx, PB.vx, 1e-9) && near(PA.vy, PB.vy, 1e-9) && near(PA.vz, PB.vz, 1e-9), `identical planet velocity at frame ${i}`);
    maxPosDiff = Math.max(maxPosDiff, Math.abs(PA.x - PB.x) + Math.abs(PA.y - PB.y) + Math.abs(PA.z - PB.z));
    // harmless every frame
    assert.equal(A.game.score, 0); assert.equal(B.game.score, 0);
    assert.equal(A.game.destroyed, 0); assert.equal(B.game.destroyed, 0);
    assert.equal(PA.hp, PLANET_HP); assert.equal(PB.hp, PLANET_HP);
    assert.equal(A.audio.explosions, 0); assert.equal(B.audio.explosions, 0);
    assert.equal(A.debris.calls.length, 0); assert.equal(B.debris.calls.length, 0);
    assert.equal(A.explosions.calls.length, 0); assert.equal(B.explosions.calls.length, 0);
  }
  assert.equal(maxPosDiff, 0, 'planets follow identical knockback trajectories');
  assert.ok(bB.bounces >= 2, `dumpling bounced (${bB.bounces} times)`);
  assert.ok(PA.vx !== 0 || PA.vy !== 0 || PA.vz !== 0 || Math.hypot(PA.x, PA.z - -1.8) > 0.01, 'planet was knocked away');
  // bounce sound events mirror each other frame for frame
  const kindsA = A.audio.basketballCalls.map((e) => e.kind);
  const kindsB = B.audio.dumplingBounceCalls.map((e) => e.kind);
  assert.ok(kindsA.includes('planet'), 'basketball bounced off the planet');
  assert.ok(kindsB.includes('planet'), 'dumpling bounced off the planet');
  assert.ok(kindsA.includes('floor'), 'basketball bounced off the floor');
  assert.ok(kindsB.includes('floor'), 'dumpling bounced off the floor');
  assert.deepEqual(kindsB, kindsA, 'identical bounce event sequence (planet / floor / wall...)');
  assert.equal(A.audio.dumplingBounceCalls.length, 0);
  assert.equal(B.audio.basketballCalls.length, 0);
  const sumA = A.audio.basketballCalls.reduce((a, e) => a + e.impact, 0);
  const sumB = B.audio.dumplingBounceCalls.reduce((a, e) => a + e.impact, 0);
  assert.ok(Math.abs(sumA - sumB) < 1e-9, 'identical impact speeds reported to the bounce callback');
  assert.equal(B.audio.dumplingCalls, 1, 'dumpling throw sound once');
  assert.equal(B.audio.shoots, 0);
  assert.equal(PA.hp, PLANET_HP, 'planet never takes damage');

  // spaceship bounce is harmless (ship stays untouched, dumpling reflects)
  const g = makeGame(79);
  g.game.reset();
  g.game.setStars([]);
  const ship = addShip(g.game, 0, 1.6, -1.6);
  g.game.setWeapon('dumpling');
  g.game.fire(RAY, 'test');
  const ball = g.game.projectiles.basketballs[0];
  let t = 0;
  while (t < 1 && !g.audio.dumplingBounceCalls.some((e) => e.kind === 'ship')) { g.game.update(DT, CTX); t += DT; }
  assert.ok(g.audio.dumplingBounceCalls.some((e) => e.kind === 'ship'), 'dumpling bounced off the spaceship');
  assert.ok(ball.vz > 0, 'dumpling reflected back toward the thrower');
  assert.ok(g.game.ships.includes(ship), 'spaceship NOT destroyed by the dumpling');
  assert.equal(g.game.shipsDestroyed, 0);
  assert.equal(g.game.score, 0);
  assert.equal(g.audio.explosions, 0);
  assert.equal(g.debris.shipCalls.length, 0);
  assert.equal(g.explosions.calls.length, 0);
  assert.ok(ship.dumpling, 'the bounced-off spaceship is still a dumpling (cosmetic only)');

  // shared ProjectileSystem pool: kind option, render-independent physics, cap 8, expiry
  const ps = new ProjectileSystem({ rng: createRng(5) });
  const db = ps.spawnBasketball(0, 1.0, 0, [0, 0, 0], { kind: 'dumpling', speed: 0, radius: 0.16 });
  assert.equal(db.kind, 'dumpling');
  const defBall = ps.spawnBasketball(0, 2.0, 0, [0, 0, 0], { speed: 0 });
  assert.equal(defBall.kind, 'basketball', 'default kind remains basketball');
  const seenKinds = [];
  const ctx = { planets: [], ships: [], floorY: 0, onBasketballBounce: (ball, kind, target, impact) => seenKinds.push({ ballKind: ball.kind, kind, impact }) };
  for (let i = 0; i < 240; i++) ps.update(1 / 120, ctx);
  const df = seenKinds.filter((e) => e.ballKind === 'dumpling' && e.kind === 'floor');
  assert.ok(df.length >= 2, `dumpling bounces repeatedly on the floor (${df.length})`);
  assert.ok(seenKinds.some((e) => e.ballKind === 'basketball' && e.kind === 'floor'), 'basketballs and dumplings share the bounce callback');
  const psCap = new ProjectileSystem({ rng: createRng(6) });
  const first = psCap.spawnBasketball(0, 1.5, 0, [0, 0, -1], { kind: 'dumpling' });
  for (let i = 0; i < 9; i++) psCap.spawnBasketball(0, 1.5, 0, [0, 0, -1], { kind: i % 2 ? 'dumpling' : 'basketball' });
  assert.equal(psCap.basketballs.length, psCap.maxBasketballs, 'shared cap of 8 bouncy projectiles');
  assert.ok(!psCap.basketballs.includes(first), 'oldest bouncy projectile is shifted out at the cap');
  const exp = psCap.spawnBasketball(0, 1.5, 0, [0, 0, -1], { kind: 'dumpling', life: 0.1 });
  for (let i = 0; i < 20; i++) psCap.update(1 / 120, { planets: [], ships: [], floorY: 0 });
  assert.ok(!psCap.basketballs.includes(exp), 'dumpling expires after its lifetime');
});

// ---------------------------------------------------------- mesh + shaders --
test('dumpling geometry + shaders: plump pleated dumpling mesh (flat base, pinched top knot, 13 pleats) and DUMPLING_VS/FS dough shader', () => {
  const mesh = buildDumpling();
  assert.equal(mesh.count, 4320, '18 × 40 grid × 2 triangles × 3 vertices');
  assert.equal(mesh.positions.length, mesh.count * 3);
  assert.equal(mesh.normals.length, mesh.count * 3);
  assert.ok(mesh.positions.every(Number.isFinite) && mesh.normals.every(Number.isFinite), 'all vertex data finite');
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity, maxR = 0;
  for (let i = 0; i < mesh.count; i++) {
    const x = mesh.positions[i * 3], y = mesh.positions[i * 3 + 1], z = mesh.positions[i * 3 + 2];
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    maxR = Math.max(maxR, Math.hypot(x, z));
  }
  assert.ok(near(minY, -0.68, 0.02), `flat bottom at y ≈ -0.68 (${minY.toFixed(3)})`);
  assert.ok(near(maxY, 1.04, 0.03), `gathered top knot at y ≈ 1.04 (${maxY.toFixed(3)})`);
  assert.ok(maxY - minY > 1.6 && maxY - minY < 1.8, 'plump ~1.7 unit tall bun');
  assert.ok(maxR > 0.95 && maxR < 1.05, `about 1 unit radius belly (${maxR.toFixed(3)})`);
  assert.ok(near(maxX, -minX, 0.01) && near(maxZ, -minZ, 0.01), 'symmetric around the Y axis');
  // floor flatness: the lowest ring forms a flat base disc
  let bottomVerts = 0;
  for (let i = 0; i < mesh.count; i++) if (mesh.positions[i * 3 + 1] <= minY + 1e-4) bottomVerts++;
  assert.ok(bottomVerts >= 100, `flat base vertices (${bottomVerts})`);
  // pinched top: the crown is much narrower than the belly
  let topMaxR = 0;
  let ringMinR = Infinity, ringMaxR = 0, ringVerts = 0;
  for (let i = 0; i < mesh.count; i++) {
    const x = mesh.positions[i * 3], y = mesh.positions[i * 3 + 1], z = mesh.positions[i * 3 + 2];
    const r = Math.hypot(x, z);
    if (y > 0.9) topMaxR = Math.max(topMaxR, r);
    if (Math.abs(y - 0.43) < 0.02) {
      ringMinR = Math.min(ringMinR, r);
      ringMaxR = Math.max(ringMaxR, r);
      ringVerts++;
    }
  }
  assert.ok(topMaxR < 0.3, `top knot is pinched (max r ${topMaxR.toFixed(3)})`);
  assert.ok(ringVerts >= 120, `pleat ring sampled all around the dumpling (${ringVerts})`);
  assert.ok(ringMaxR - ringMinR > 0.04, `pleat ridges scallop the upper circumference (${(ringMaxR - ringMinR).toFixed(3)})`);
  // unit normals
  for (let i = 0; i < mesh.normals.length; i += 3) {
    const l = Math.hypot(mesh.normals[i], mesh.normals[i + 1], mesh.normals[i + 2]);
    assert.ok(Math.abs(l - 1) < 1e-4, 'unit normals');
  }

  assert.ok(DUMPLING_VS.startsWith('#version 300 es') && DUMPLING_VS.includes('layout(location = 0) in vec3 aPosition;') && DUMPLING_VS.includes('layout(location = 1) in vec3 aNormal;'), 'pos3 + normal3 vertex shader');
  assert.ok(DUMPLING_VS.includes('uniform mat4 uModel;') && DUMPLING_VS.includes('uniform mat4 uViewProj;'), 'model/viewProj uniforms');
  assert.ok(DUMPLING_FS.startsWith('#version 300 es') && DUMPLING_FS.includes('out vec4 outColor;'), 'fragment shader');
  for (const u of ['uniform vec3 uCamPos;', 'uniform float uTime;', 'uniform float uSeed;', 'uniform float uHighlight;', 'uniform float uHit;']) {
    assert.ok(DUMPLING_FS.includes(u), `DUMPLING_FS declares ${u}`);
  }
  assert.ok(DUMPLING_FS.includes('vec3 op = vObjPos;'), 'object-space dough shading');
  assert.ok(DUMPLING_FS.includes('float pleat = cos((az + top * top * 0.85) * 13.0);'), '13 spiral pleats matching the mesh');
  assert.ok(DUMPLING_FS.includes('float groove = smoothstep(0.10, 0.85, -pleat) * upper;'), 'dark pleat grooves');
  assert.ok(DUMPLING_FS.includes('vec3 dough = mix(vec3(0.95, 0.85, 0.67), vec3(0.99, 0.92, 0.78)'), 'pale steamed dough');
  assert.ok(DUMPLING_FS.includes('dough = mix(dough, vec3(0.84, 0.63, 0.36), smoothstep(0.42, 0.0, h) * 0.62);'), 'golden toasted bottom');
  assert.ok(DUMPLING_FS.includes('float flour = smoothstep(0.84, 0.97'), 'flour dusting speckles');
  assert.ok(DUMPLING_FS.includes('uHighlight') && DUMPLING_FS.includes('uHit'), 'gameplay highlight + hit flash');
  assert.ok(DUMPLING_FS.includes('outColor = vec4(col, 1.0);'), 'opaque dough output');
});

// ---------------------------------------------------------------- audio -----
test('AudioFx.dumpling / dumplingBounce synthesize a soft doughy throw + lower rounder bounce, with mute, no-noise and error safety', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.dumpling(), undefined, 'safe no-op without an audio context');
  assert.equal(noCtx.dumplingBounce(), undefined, 'safe no-op bounce');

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
      currentTime: 2.0,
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

  // throw sound
  const s = makeStub(true);
  s.fx.dumpling();
  assert.equal(s.started.filter((e) => e[0] === 'osc').length, 1, 'one falling sine "fwoomp"');
  assert.equal(s.started.filter((e) => e[0] === 'noise').length, 1, 'one airy whoosh noise');
  assert.deepEqual(s.oscTypes.map((o) => o.type), ['sine']);
  assert.ok(near(s.tracks[0].start[0], 230, 1e-9) && near(s.tracks[0].ramps[0], 115, 1e-9), 'sine falls 230 → 115 Hz');
  assert.ok(s.gains[0].ramps.includes(0.17), 'round plump envelope peak 0.17');
  const band = s.filterInfo.find((f) => f.type === 'bandpass');
  assert.ok(band && near(band.freq.start[0], 760, 1e-9) && near(band.freq.ramps[0], 360, 1e-9), 'band-pass whoosh sweeps 760 → 360 Hz');
  assert.ok(near(band.Q.value, 0.8, 1e-9));

  // bounce sound: floor / planet / ship bases, strength scaling
  const sf = makeStub(true);
  sf.fx.dumplingBounce('floor', 5);
  assert.deepEqual(sf.oscTypes.map((o) => o.type), ['sine']);
  assert.ok(near(sf.tracks[0].start[0], 66 * 1.9, 1e-9) && near(sf.tracks[0].ramps[0], 66, 1e-9) && near(sf.tracks[0].ramps[1], 66 * 0.68, 1e-9), 'floor bounce falls 125.4 → 66 → 44.9 Hz');
  assert.ok(sf.gains[0].ramps.includes(0.42), 'full-strength bounce peak 0.42');
  const lp = sf.filterInfo.find((f) => f.type === 'lowpass');
  assert.ok(lp && near(lp.freq.start[0], 720, 1e-9) && near(lp.freq.ramps[0], 240, 1e-9), 'low-passed dough puff sweeps 720 → 240 Hz');
  assert.ok(sf.gains.some((g) => g.ramps.includes(0.11)), 'noise puff peak 0.11');
  const sp = makeStub(true);
  sp.fx.dumplingBounce('planet', 2.5);
  assert.ok(near(sp.tracks[0].start[0], 78 * 1.9, 1e-9) && near(sp.tracks[0].ramps[0], 78, 1e-9), 'planet bounce base 78 Hz');
  assert.ok(sp.gains[0].ramps.includes(0.42 * 0.5), 'softer bounce at impact 2.5 (strength 0.5)');
  const ss = makeStub(true);
  ss.fx.dumplingBounce('ship', 4);
  assert.ok(near(ss.tracks[0].start[0], 92 * 1.9, 1e-9) && near(ss.tracks[0].ramps[0], 92, 1e-9), 'ship bounce base 92 Hz');
  const sw = makeStub(true);
  sw.fx.dumplingBounce('wall', 4);
  assert.ok(near(sw.tracks[0].start[0], 66 * 1.9, 1e-9), 'wall uses the floor base 66 Hz');

  // no noise buffer: oscillator only
  const s2 = makeStub(false);
  s2.fx.dumpling();
  s2.fx.dumplingBounce('floor', 4);
  assert.equal(s2.started.filter((e) => e[0] === 'noise').length, 0, 'no noise without a noise buffer');
  assert.equal(s2.started.filter((e) => e[0] === 'osc').length, 2, 'oscillators still run');

  // muted = silent
  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.dumpling();
  s3.fx.dumplingBounce('planet', 5);
  assert.equal(s3.started.length, 0, 'muted = silent');

  // errors swallowed
  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.dumpling(), undefined, 'dumpling errors swallowed');
  assert.equal(s4.fx.dumplingBounce(), undefined, 'bounce errors swallowed');
});

// -------------------------------------------------------------- wiring ------
test('wiring: Dumpling registration, makeover methods, geometry + shaders + scene passes, shader-check, audio, voice, loader, landing page, README and test chain', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const game = read('src/game.js');
  assert.ok(game.includes("from './dumpling.js'"), 'imports dumpling module');
  assert.ok(game.includes("if (wtype === 'dumpling') return this.fireDumpling(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('fireDumpling(o, d, p0, def, sourceId) {') && game.includes('updateDumpling(dt) {'), 'Dumpling methods');
  assert.ok(game.includes('this.updateDumpling(dt);'), 'update loop ages the makeover timer');
  assert.ok(game.includes('this.dumplingActive = false;') && game.includes('this.dumpling = null;'), 'constructor/reset/update makeover state');
  assert.ok(game.includes('planet.dumpling = createDumplingStyle(this.rng.range(0, 100));') && game.includes('ship.dumpling = createDumplingStyle(this.rng.range(0, 100));'), 'new planets + ships spawned during the makeover become dumplings');
  assert.ok(game.includes("kind: 'dumpling',") && game.includes('this.projectiles.spawnBasketball(muzzle[0], muzzle[1], muzzle[2], d, {'), 'fires a dumpling through the shared basketball physics');
  assert.ok(game.includes('p.dumpling = createDumplingStyle(rng.range(0, 100));') && game.includes('s.dumpling = createDumplingStyle(rng.range(0, 100));'), 'makeover applies to every planet and spaceship');
  assert.ok(/dumpling:\s*\{\s*name: 'Dumpling'/.test(game) && /ammo: DUMPLING_AMMO/.test(game) && /duration: DUMPLING_DURATION/.test(game), 'weapon definition');
  assert.ok(game.includes("{ type: 'dumpling', weight: 1 }"), 'powerup entry');
  assert.ok(game.includes("if (ball && ball.kind === 'dumpling')") && game.includes("if (typeof this.audio.dumplingBounce === 'function') this.audio.dumplingBounce(kind, impactSpeed);"), 'dumpling bounce sound branch');
  assert.ok(game.includes("if (typeof this.audio.dumpling === 'function') this.audio.dumpling();"), 'dumpling throw sound');

  const proj = read('src/projectiles.js');
  assert.ok(proj.includes('kind: opts.kind ||') && proj.includes("opts.kind = 'dumpling'"), 'projectiles pool supports dumpling kind');

  const geometry = read('src/geometry.js');
  assert.ok(geometry.includes('export function buildDumpling()'), 'buildDumpling geometry');
  const shaders = read('src/shaders.js');
  assert.ok(shaders.includes('export const DUMPLING_VS =') && shaders.includes('export const DUMPLING_FS ='), 'Dumpling shaders');

  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildDumpling') && scene.includes('dumplingModelMatrix') && scene.includes('dumplingShipModelMatrix'), 'scene imports dumpling mesh + matrices');
  assert.ok(scene.includes("createProgram(gl, DUMPLING_VS, DUMPLING_FS, 'dumpling')") && scene.includes('this.dumplingProg'), 'compiles dumpling program');
  assert.ok(scene.includes('this.dumplingMesh = { vao: dumplingVao, count: dumpling.count };'), 'builds dumpling VAO');
  assert.ok(scene.includes('if (planet.dumpling && this.dumplingProg && this.dumplingMesh) continue;'), 'dumpling planets beat all other makeovers');
  assert.ok(scene.includes('Dumpling makeover planets') && scene.includes('this.planetModel(planet, time)'), 'draws planets as dumplings with the planet model matrix');
  assert.ok(scene.includes('Spaceships turned into dumplings') && scene.includes('dumplingShipModelMatrix(ship)'), 'draws spaceships as dumplings');
  assert.ok(scene.includes('thrown dumplings') && scene.includes('dumplingModelMatrix(b)'), 'draws flying dumpling projectiles');
  assert.ok(scene.includes("if (b.kind === 'dumpling') continue;"), 'basketball sphere pass skips dumplings');
  assert.ok((scene.match(/if \(planet\.dumpling && this\.dumplingProg && this\.dumplingMesh\) continue;/g) || []).length >= 5, 'normal/kitty/disco/glitch/ring/mushroom passes skip dumpling planets');
  const main = read('src/main.js');
  assert.equal((main.match(/basketballs: game\.projectiles\.basketballs,/g) || []).length, 2, 'main passes the shared bouncy projectile pool to both render paths');
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('DUMPLING_VS') && shaderCheck.includes('DUMPLING_FS') && shaderCheck.includes("check('dumpling', DUMPLING_VS, DUMPLING_FS)"), 'shader-check compiles the dumpling shader');

  const audio = read('src/audio.js');
  assert.ok(audio.includes("dumpling: 'audio/voice/dumpling.wav'") && audio.includes('dumpling() {') && audio.includes('dumplingBounce(kind = \'floor\', impact = 4) {'), 'voice line + throw/bounce synths');
  const loader = read('tests/loader.test.mjs');
  assert.ok(loader.includes('171 pre-calculated') && loader.includes('files.length, 171') && loader.includes('voiceBuffers.size, 156'), 'loader counts updated to 171 assets / 156 voice lines');

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 155 powerups');
  assert.ok(html.includes('a Dumpling that turns every planet and spaceship into a dumpling and fires bouncing dumplings that knock planets around like basketballs'), 'landing copy describes the Dumpling makeover + bouncing dumplings');
  const landing = html.slice(html.indexOf('id="landing"'), html.indexOf('id="xr-overlay"'));
  assert.ok(!/\bcm\b|centimet/i.test(landing), 'no cm / centimetre text on the landing page');

  const readme = read('README.md');
  assert.ok(readme.includes('**Dumpling**') && readme.includes('pleated') && readme.includes('DUMPLING_DURATION = 20') && readme.includes('turns every planet and spaceship into a dumpling') && readme.includes('dumpling.wav') && readme.includes('DUMPLING_VS/FS') && readme.includes('dumplingBounce'), 'README documents Dumpling');
  assert.ok(/156 weapons/.test(readme) && /155 crystals|155 crystal/.test(readme) && /1\/155/.test(readme), 'README counts updated');
  assert.ok(read('package.json').includes('node tests/dumpling.test.mjs'), 'test script runs the Dumpling tests');
});

console.log(`\n${passed} Dumpling tests passed.`);
