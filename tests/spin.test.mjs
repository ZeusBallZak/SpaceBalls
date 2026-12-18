// Spin weapon tests: `node tests/spin.test.mjs`
// Fires a mint-jade vortex bolt that latches onto a planet or spaceship and
// makes it spin on its vertical axis faster and faster while flattening it
// into a disc by squashing its vertical scale; then it goes "pop" with a
// short sound and a burst of particles only, is deleted, and never explodes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP, PLANET_SCORE } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { ProjectileSystem } from '../src/projectiles.js';
import { SHIP_SCORE, shipModelMatrix } from '../src/ships.js';
import { m4scale } from '../src/math.js';
import {
  SPIN_COLOR,
  SPIN_SPEED,
  SPIN_RADIUS,
  SPIN_RANGE,
  SPIN_BOLT_MAX,
  SPIN_BOLT_SPIN,
  SPIN_BOLT_SIZE,
  SPIN_START_RATE,
  SPIN_MAX_RATE,
  SPIN_FLATTEN_TIME,
  SPIN_DISK_SCALE,
  SPIN_AURA_SIZE,
  SPIN_AURA_PAD,
  spinRateAt,
  spinAngleAt,
  spinFlattenEase,
  spinSquashAt,
  spinAuraAlpha,
} from '../src/spin.js';
import { SPIN_VS, SPIN_FS } from '../src/shaders.js';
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
    spinCalls: 0, popCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    spin() { this.spinCalls++; },
    spinPop() { this.popCalls++; },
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
  ship.boundR = 0.3;
  return ship;
}

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

// ---------------------------------------------------------------- weapon ----
test('Spin is a 3-ammo mint-jade flattening weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.spin;
  assert.ok(def, 'WEAPONS.spin exists');
  assert.equal(def.name, 'Spin');
  assert.equal(def.ammo, 3, 'three vortex bolts per crystal');
  assert.equal(def.cooldown, 1.4);
  assert.equal(def.speed, SPIN_SPEED);
  assert.equal(def.radius, SPIN_RADIUS);
  assert.equal(def.range, SPIN_RANGE);
  assert.equal(def.flattenTime, SPIN_FLATTEN_TIME);
  assert.equal(def.startRate, SPIN_START_RATE);
  assert.equal(def.maxRate, SPIN_MAX_RATE);
  assert.equal(def.diskScale, SPIN_DISK_SCALE);
  assert.equal(SPIN_SPEED, 14);
  assert.equal(SPIN_RADIUS, 0.18);
  assert.equal(SPIN_RANGE, 3.8);
  assert.equal(SPIN_BOLT_MAX, 6);
  assert.equal(SPIN_BOLT_SPIN, 26);
  assert.equal(SPIN_BOLT_SIZE, 0.22);
  assert.equal(SPIN_START_RATE, 4);
  assert.equal(SPIN_MAX_RATE, 64);
  assert.equal(SPIN_FLATTEN_TIME, 1.6);
  assert.equal(SPIN_DISK_SCALE, 0.04);
  assert.equal(SPIN_AURA_SIZE, 2.3);
  assert.equal(SPIN_AURA_PAD, 0.18);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], SPIN_COLOR[i], `crystal colour component ${i}`);
  assert.ok(SPIN_COLOR[1] > 0.8 && SPIN_COLOR[1] > SPIN_COLOR[0] && SPIN_COLOR[2] > SPIN_COLOR[0] && SPIN_COLOR[0] < 0.4, 'bright mint-jade crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'spin') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Spin colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('spin') > order.indexOf('rift'), 'Spin comes after Rift');
  assert.ok(order.indexOf('spin') < order.indexOf('annihilator'), 'Spin comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('spin'), 'Spin crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  for (let i = 0; i < 8400; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/8400)`);
  assert.ok(Math.abs(picks.spin / 8400 - 1 / 155) < 0.02, `Spin pick rate ~1/155 (${picks.spin}/8400)`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'spin' && guard < 150);
  assert.equal(game.weapon.type, 'spin', 'cycleWeapon reaches Spin');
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

  assert.equal(VOICE_LINES.spin, 'audio/voice/spin.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.spin)), 'spin.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.spin, 'function', 'AudioFx.spin() exists');
  assert.equal(typeof AudioFx.prototype.spinPop, 'function', 'AudioFx.spinPop() exists');
});

// ---------------------------------------------------- timing + shader -------
test('spin timing (rate accelerates linearly, squash eases 1 → 0.04 disc, aura fades) and vortex shader', () => {
  // angular speed: starts slow, accelerates linearly ("faster and faster")
  assert.equal(spinRateAt(-1), SPIN_START_RATE);
  assert.equal(spinRateAt(0), SPIN_START_RATE);
  assert.equal(spinRateAt(0.5), (SPIN_START_RATE + SPIN_MAX_RATE) / 2);
  assert.equal(spinRateAt(1), SPIN_MAX_RATE);
  assert.equal(spinRateAt(2), SPIN_MAX_RATE);
  let prev = -1;
  for (let u = 0; u <= 1.0001; u += 0.05) {
    const r = spinRateAt(u);
    assert.ok(r > prev, 'spin rate increases monotonically');
    prev = r;
  }
  // angle: analytic integral, accelerating per-step deltas, 54.4 rad total (½·(4+64)·1.6)
  assert.equal(spinAngleAt(-1), 0);
  assert.equal(spinAngleAt(0), 0);
  assert.ok(near(spinAngleAt(1), 54.4, 1e-9), 'total rotation 54.4 rad before the pop');
  assert.ok(near(spinAngleAt(0.5), 0.5 * (4 + (4 + 60 * 0.5)) * 0.8, 1e-9), 'analytic integral (average of 4 and 34 rad/s over 0.8 s = 15.2 rad)');
  assert.equal(spinAngleAt(2), spinAngleAt(1));
  let prevD = 0, prevAng = 0;
  for (let i = 1; i <= 100; i++) {
    const ang = spinAngleAt(i / 100);
    const d = ang - prevAng;
    assert.ok(d > prevD, 'each equal time step rotates further (faster and faster)');
    prevD = d;
    prevAng = ang;
  }
  // flattening: ease-in quadratic squash from 1 to SPIN_DISK_SCALE
  assert.equal(spinFlattenEase(-1), 0);
  assert.equal(spinFlattenEase(0), 0);
  assert.equal(spinFlattenEase(0.5), 0.25);
  assert.equal(spinFlattenEase(1), 1);
  assert.equal(spinSquashAt(-1), 1);
  assert.equal(spinSquashAt(0), 1, 'starts at full thickness');
  assert.ok(near(spinSquashAt(0.5), 1 - 0.96 * 0.25, 1e-12), 'still plump at half-way (0.76)');
  assert.equal(spinSquashAt(1), SPIN_DISK_SCALE, 'flattened into a thin disc at the end');
  assert.equal(spinSquashAt(2), SPIN_DISK_SCALE);
  let prevS = 1;
  for (let u = 0; u <= 1.0001; u += 0.05) {
    const s = spinSquashAt(u);
    assert.ok(s <= prevS + 1e-12 && s >= SPIN_DISK_SCALE - 1e-12, 'squash decreases monotonically to the disc scale');
    prevS = s;
  }
  assert.ok(spinSquashAt(0.7) > 0.5 && spinSquashAt(0.8) < 0.4, 'stays thick at first then flattens rapidly (ease-in)');
  // vortex aura alpha fades in over the first 8% and out over the last 15%
  assert.equal(spinAuraAlpha(-1), 0);
  assert.equal(spinAuraAlpha(0), 0);
  assert.ok(near(spinAuraAlpha(0.04), 0.5, 1e-9));
  assert.equal(spinAuraAlpha(0.08), 1);
  assert.equal(spinAuraAlpha(0.5), 1);
  assert.equal(spinAuraAlpha(0.85), 1);
  assert.ok(near(spinAuraAlpha(0.925), 0.5, 1e-9));
  assert.equal(spinAuraAlpha(1), 0);
  assert.equal(spinAuraAlpha(2), 0);

  // SPIN_VS: camera-facing billboard quad with vertical squash uniform
  assert.ok(SPIN_VS.includes('layout(location = 0) in vec2 aPosition') && SPIN_VS.includes('layout(location = 1) in vec2 aUv'));
  assert.ok(SPIN_VS.includes('uniform mat4 uViewProj') && SPIN_VS.includes('uniform vec3 uCenter') && SPIN_VS.includes('uniform vec3 uRight') && SPIN_VS.includes('uniform vec3 uUp') && SPIN_VS.includes('uniform float uSize') && SPIN_VS.includes('uniform float uSquash'));
  assert.ok(SPIN_VS.includes('vec3 wp = uCenter + uRight * (aPosition.x * uSize) + uUp * (aPosition.y * uSize * uSquash);'), 'squashable billboard');

  // SPIN_FS: rotating spiral vortex with hot core, ring, speed streaks
  assert.ok(SPIN_FS.includes('uniform float uTime') && SPIN_FS.includes('uniform float uAngle') && SPIN_FS.includes('uniform float uAlpha') && SPIN_FS.includes('uniform float uSeed') && SPIN_FS.includes('uniform vec3 uColor'));
  assert.ok(SPIN_FS.includes('float ang = atan(p.y, p.x);') && SPIN_FS.includes('if (r > 1.0) discard;'));
  assert.ok(SPIN_FS.includes('float swirl = ang * 2.0 + r * 7.0 - uAngle + uSeed;') && SPIN_FS.includes('float arms = 0.5 + 0.5 * sin(swirl * 1.5);'), 'spiral arms rotate with uAngle');
  assert.ok(SPIN_FS.includes('float streaks = pow(0.5 + 0.5 * sin(streakPhase), 12.0)'), 'radial speed streaks');
  assert.ok(SPIN_FS.includes('float core = exp(-r * r * 22.0);') && SPIN_FS.includes('float ring =') && SPIN_FS.includes('float glow = exp(-r * 3.2) * 0.45;'), 'hot core + ring + glow');
  assert.ok(SPIN_FS.includes('vec3 col = uColor * (spiral * 1.15 + ring * 0.9 + glow)'), 'coloured by uColor');
  assert.ok(SPIN_FS.includes('float alpha = clamp((spiral * 0.85 + streaks * 0.8 + core * 1.0 + ring * 0.35 + glow * 0.5) * edge * flicker * uAlpha, 0.0, 1.0);'));
  assert.ok(SPIN_FS.includes('outColor = vec4(col * alpha, alpha);'), 'premultiplied alpha');
});

// ---------------------------------------------------------- projectile ------
test('ProjectileSystem spin-bolts hit planets/ships, skip already-spinning or rift-sucked targets, fizzle on floor/range, pool cap + clear', () => {
  const ps = new ProjectileSystem({ rng: createRng(41) });
  const bolt = ps.spawnSpinBolt(0, 1.6, 0.1, [0, 0, -1], { speed: 14 });
  assert.equal(bolt.kind, 'spin');
  assert.ok(near(bolt.vx, 0) && near(bolt.vy, 0) && near(bolt.vz, -14), 'flies at 14 m/s along aim');
  assert.ok(bolt.seed >= 0 && bolt.seed < 10);
  assert.equal(bolt.angle, 0);
  ps.update(DT, { planets: [], powerups: [], ships: [], roomMap: null, floorY: 0 });
  assert.ok(near(bolt.z, 0.1 - 14 * DT, 1e-9), 'moves straight');
  assert.ok(near(bolt.angle, SPIN_BOLT_SPIN * DT, 1e-9), 'vortex billboard spins at 26 rad/s');
  assert.equal(ps.spinBolts.length, 1);

  // planet hit → onSpinBoltHit('planet'), consumed
  const ps2 = new ProjectileSystem({ rng: createRng(42) });
  const P = { x: 0, y: 1.6, z: -1.5, boundR: 0.25, radius: 0.25 };
  const hits = [];
  ps2.spawnSpinBolt(0, 1.6, 0.1, [0, 0, -1], { speed: 14 });
  for (let i = 0; i < 100 && ps2.spinBolts.length > 0; i++) {
    ps2.update(DT, {
      planets: [P], powerups: [], ships: [], roomMap: null, floorY: 0,
      onSpinBoltHit: (b, target, kind, hp) => hits.push({ target, kind, hp }),
    });
  }
  assert.equal(hits.length, 1);
  assert.equal(hits[0].target, P);
  assert.equal(hits[0].kind, 'planet');
  assert.ok(hits[0].hp[2] > -1.2 && hits[0].hp[2] < -1.05, 'impact near planet surface facing player');
  assert.equal(ps2.spinBolts.length, 0, 'bolt consumed');

  // ship hit → onSpinBoltHit('ship')
  const ps3 = new ProjectileSystem({ rng: createRng(43) });
  const ship = { x: 0, y: 1.6, z: -1.5, boundR: 0.3 };
  const hit3 = [];
  ps3.spawnSpinBolt(0, 1.6, 0.1, [0, 0, -1]);
  for (let i = 0; i < 100 && ps3.spinBolts.length > 0; i++) {
    ps3.update(DT, {
      planets: [], powerups: [], ships: [ship], roomMap: null, floorY: 0,
      onSpinBoltHit: (b, target, kind) => hit3.push({ target, kind }),
    });
  }
  assert.equal(hit3.length, 1);
  assert.equal(hit3[0].target, ship);
  assert.equal(hit3[0].kind, 'ship');

  // skips targets already being spun or swallowed by a rift (planet and ship)
  const ps4 = new ProjectileSystem({ rng: createRng(44) });
  const skipped = [];
  const P4 = { x: 0, y: 1.6, z: -1.2, boundR: 0.3, spinActive: true };
  const P4b = { x: 0, y: 1.6, z: -1.2, boundR: 0.3, riftSucking: true };
  const S4 = { x: 0, y: 1.6, z: -1.2, boundR: 0.3, spinActive: true };
  ps4.spawnSpinBolt(0, 1.6, 0.1, [0, 0, -1], { speed: 14, maxRange: 2.0 });
  for (let i = 0; i < 100 && ps4.spinBolts.length > 0; i++) {
    ps4.update(DT, {
      planets: [P4, P4b], powerups: [], ships: [S4], roomMap: null, floorY: 0,
      onSpinBoltHit: () => skipped.push('hit'),
    });
  }
  assert.deepEqual(skipped, [], 'never hits a target that is already spinning or rift-sucked');
  assert.equal(ps4.spinBolts.length, 0, 'bolt fizzles out at max range');

  // miss: range ends at 3.8 m → silently removed, no hit callback
  const ps5 = new ProjectileSystem({ rng: createRng(45) });
  let missHits = 0;
  ps5.spawnSpinBolt(0, 1.6, 0.1, [0, 0, -1], { speed: 14, maxRange: 3.8 });
  const b5 = ps5.spinBolts[0];
  for (let i = 0; i < 200 && ps5.spinBolts.length > 0; i++) {
    ps5.update(DT, { planets: [], powerups: [], ships: [], roomMap: null, floorY: 0, onSpinBoltHit: () => missHits++ });
  }
  assert.equal(missHits, 0);
  assert.equal(ps5.spinBolts.length, 0, 'missed bolt fizzles out');
  assert.ok(near(b5.distance, 3.8, 1e-9));

  // floor: fizzles harmlessly
  const ps6 = new ProjectileSystem({ rng: createRng(46) });
  let floorHits = 0;
  ps6.spawnSpinBolt(0, 1.2, 0, [0, -1, 0], { speed: 14 });
  for (let i = 0; i < 100 && ps6.spinBolts.length > 0; i++) {
    ps6.update(DT, { planets: [], powerups: [], ships: [], roomMap: null, floorY: 0, onSpinBoltHit: () => floorHits++ });
  }
  assert.equal(floorHits, 0, 'no hit on the floor');
  assert.equal(ps6.spinBolts.length, 0, 'floor removes the bolt');

  // pool cap and clear
  for (let i = 0; i < 12; i++) ps.spawnSpinBolt(0, 1.6, 0.1, [0, 0, -1]);
  assert.equal(ps.spinBolts.length, SPIN_BOLT_MAX, `pool capped at ${SPIN_BOLT_MAX}`);
  ps.clear();
  assert.equal(ps.spinBolts.length, 0, 'clear() empties spin bolts');
});

// ---------------------------------------------------------- full game -------
test('hitting a planet with Spin: it spins faster and faster, squashes flat into a disc, then pops with a sound + particles only and is deleted (+100, no explosion)', () => {
  const { game, effects, audio, debris, explosions } = makeGame(311);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.9, 0.22);
  const B = addPlanet(game, 1.9, 1.7, -2.6, 0.2); // unrelated planet
  const ship = addShip(game, -1.7, 1.75, -2.8); // unrelated ship
  // pre-existing states must be overridden by the spin
  A.cupid = { partnerId: B.id, state: 'moving', arrived: false, heartSelf: 0, heartPartner: 0, dirX: 1, dirY: 0, dirZ: 0 };
  A.roodookenPushes = [{ dx: 1, dy: 0, dz: 0, distance: 0.5, applied: 0.5, elapsed: 0, duration: 5 }];
  A.vx = 2; A.vy = 0.5; A.vz = -1;
  const bBefore = { x: B.x, y: B.y, z: B.z, hp: B.hp };
  game.update(DT, CTX);
  game.setWeapon('spin');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'spin');
  assert.equal(info.name, 'Spin');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 3);

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'spin');
  assert.equal(audio.spinCalls, 1, 'spinning vortex launch sound');
  assert.equal(audio.shoots, 0);
  assert.equal(game.weapon.type, 'spin', 'two more vortex bolts left after the first');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.projectiles.spinBolts.length, 1, 'vortex bolt in flight');
  const bolt = game.projectiles.spinBolts[0];
  assert.equal(bolt.kind, 'spin');
  assert.ok(near(bolt.ox, 0) && near(bolt.oy, 1.6) && near(bolt.oz, 0.4 - 0.34), 'bolt spawns 34 cm ahead');
  assert.equal(game.spin, null, 'no spin effect yet');
  assert.equal(A.hp, PLANET_HP);
  const particlesBeforeHit = effects.particles.length;

  // step until the bolt hits A and starts the spin
  let hitFrame = -1;
  for (let i = 0; i < 100; i++) {
    game.update(DT, CTX);
    if (game.spin) { hitFrame = i + 1; break; }
  }
  assert.ok(hitFrame > 0, 'spin effect started');
  assert.equal(game.projectiles.spinBolts.length, 0, 'bolt consumed on impact');
  const s = game.spin;
  assert.ok(s.seed >= 0 && s.seed < 10);
  assert.equal(s.age, 0, 'spin just started');
  assert.equal(s.progress, 0);
  assert.equal(s.duration, SPIN_FLATTEN_TIME);
  assert.equal(s.target, A, 'planet targeted by the vortex');
  assert.equal(s.targetKind, 'planet');
  assert.equal(s.radius, 0.22);
  assert.ok(near(s.x, A.x, 1e-9) && near(s.y, A.y, 1e-9) && near(s.z, A.z, 1e-9), 'aura centred on the target');
  assert.ok(A.x > 0.005, 'Cupid drift had already nudged it slightly before the bolt hit');
  assert.equal(A.spinActive, true, 'planet is being spun');
  assert.equal(A.spinAngle, 0);
  assert.equal(A.spinSquash, 1, 'starts at full thickness');
  assert.equal(A.cupid, null, 'spin overrides Cupid love');
  assert.equal(A.roodookenPushes.length, 0, 'spin clears Roodooken pushes');
  assert.equal(A.vx, 0); assert.equal(A.vy, 0); assert.equal(A.vz, 0);
  assert.equal(game.planets.includes(A), true, 'still present while spinning');
  assert.equal(A.hp, PLANET_HP, 'no HP damage is dealt');
  assert.equal(game.score, 0);
  assert.equal(audio.popCalls, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.ok(effects.particles.length - particlesBeforeHit >= 12, 'mint burst when the spin latches on');

  // spin animation: rotation speed increases, Y squash decreases toward the disc
  let prevSpeed = s.speed, prevAngle = A.spinAngle, prevSquash = A.spinSquash, prevDelta = 0;
  let midSpeed = 0, midSquash = 0, lateSquash = 0, lateSeen = false, midSeen = false;
  let popFrame = -1, particlesBeforePop = 0, midAngle = 0;
  for (let i = 1; i <= 600; i++) {
    const particlesNow = effects.particles.length;
    game.update(DT, CTX);
    if (!game.spin) {
      popFrame = i;
      particlesBeforePop = particlesNow;
      break;
    }
    const q = game.spin;
    assert.equal(q.target, A);
    const u = q.progress;
    assert.ok(q.speed > prevSpeed, 'spin speed increases every frame (faster and faster)');
    assert.ok(Math.abs(q.speed - spinRateAt(u)) < 1e-9, 'speed follows spinRateAt');
    const delta = A.spinAngle - prevAngle;
    assert.ok(delta > 0 && delta >= prevDelta - 1e-12, 'per-frame rotation angle grows (accelerating spin)');
    assert.ok(Math.abs(A.spinAngle - prevAngle - q.speed * DT) < 1e-9, 'angle integrates the current speed');
    assert.ok(A.spinSquash <= prevSquash + 1e-12, 'vertical scale shrinks monotonically');
    assert.ok(Math.abs(A.spinSquash - spinSquashAt(u)) < 1e-9, 'squash follows spinSquashAt');
    assert.ok(A.spinSquash >= SPIN_DISK_SCALE - 1e-12 && A.spinSquash <= 1);
    if (!midSeen && u >= 0.5) {
      midSeen = true;
      midSpeed = q.speed;
      midSquash = A.spinSquash;
      midAngle = A.spinAngle;
      assert.ok(Math.abs(midSpeed - 34) < 0.5, `half-way speed ~34 rad/s (${midSpeed.toFixed(2)})`);
      assert.ok(Math.abs(midSquash - 0.76) < 0.02, `half-way thickness ~0.76 (${midSquash.toFixed(3)})`);
    }
    if (!lateSeen && u >= 0.9) {
      lateSeen = true;
      lateSquash = A.spinSquash;
      assert.ok(lateSquash <= 0.25 && lateSquash > SPIN_DISK_SCALE, `nearly flat disc near the end (${lateSquash.toFixed(3)})`);
    }
    // still frozen + untargetable/undamageable while spinning
    assert.equal(A.vx, 0); assert.equal(A.vy, 0); assert.equal(A.vz, 0);
    assert.equal(A.hp, PLANET_HP);
    if (i === 20) {
      const blasterRay = { origin: HEAD.slice(), dir: [0, 0.01, -1] };
      assert.equal(game.raycast(blasterRay.origin, blasterRay.dir), null, 'spinning planet is not targetable while it flattens');
      assert.equal(game.damagePlanet(A, 3, [A.x, A.y, A.z], [0, 0, -1]), false, 'spinning planet cannot be exploded by damage');
      assert.equal(game.ignitePlanet(A, [A.x, A.y, A.z], [0, 0, -1]), false, 'spinning planet cannot be ignited mid-spin');
      assert.equal(game.planets.includes(A), true, 'still present at the sample frame');
    }
    prevSpeed = q.speed;
    prevAngle = A.spinAngle;
    prevSquash = A.spinSquash;
    prevDelta = delta;
  }
  assert.ok(midSeen && lateSeen, 'captured mid and late samples');
  assert.ok(popFrame > 0, 'spin finished with a pop');
  // the hit frame already ran one updateSpin step, so (popFrame + 1) frames elapsed
  const spinFrames = popFrame + 1;
  assert.ok(Math.abs(spinFrames * DT - SPIN_FLATTEN_TIME) < 0.035, `flatten sequence took ~1.6 s (${(spinFrames * DT).toFixed(3)} s, ${spinFrames} frames)`);
  assert.ok(midAngle > 0 && midAngle < 20, 'mid-way rotation still modest');
  assert.ok(A.spinAngle > 45, 'lots of rotation by the end');
  // popped: planet deleted, flattened state left at the disc scale
  assert.equal(game.spin, null, 'effect ended with the pop');
  assert.equal(A.spinActive, false);
  assert.equal(A.spinSquash, SPIN_DISK_SCALE, 'ended flattened into the disc scale');
  assert.equal(game.planets.includes(A), false, 'planet deleted after popping');
  assert.equal(game.score, PLANET_SCORE, '+100 for the flattened planet');
  assert.equal(game.destroyed, 1);
  assert.equal(game.shipsDestroyed, 0);
  assert.equal(debris.calls.length, 0, 'NO planet debris — it popped, it did not explode');
  assert.equal(debris.shipCalls.length, 0);
  assert.equal(explosions.calls.length, 0, 'NO fireball — it popped, it did not explode');
  assert.equal(audio.explosions, 0, 'NO explosion sound');
  assert.equal(audio.hits, 0);
  assert.equal(audio.popCalls, 1, 'pop sound plays exactly once');
  // "just particles": a big burst of particles is spawned on the pop
  const poppedParticles = effects.particles.length - particlesBeforePop;
  assert.ok(poppedParticles >= 44, `pop emits particles only (${poppedParticles} particles, incl. 26 mint + 18 target-colour + flash)`);
  assert.equal(game.planets.includes(B), true, 'unrelated planet untouched');
  assert.equal(B.hp, PLANET_HP);
  assert.ok(near(B.x, bBefore.x, 1e-9) && near(B.z, bBefore.z, 1e-9) && B.y === bBefore.y);
  assert.equal(game.ships.includes(ship), true, 'unrelated ship untouched');
  assert.equal(game.shipsDestroyed, 0);
  // nothing further happens after the pop
  for (let i = 0; i < 40; i++) game.update(DT, CTX);
  assert.equal(game.spin, null, 'stays gone');
  assert.equal(audio.popCalls, 1);
  assert.equal(game.score, PLANET_SCORE, 'no extra score after the pop');
  assert.equal(game.destroyed, 1);
  assert.equal(audio.explosions, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  // reset clears an active spin
  game.reset();
  game.setStars([]);
  const C = addPlanet(game, 0, 1.6, -1.9, 0.22);
  game.setWeapon('spin');
  game.fire(RAY, 'test');
  for (let i = 0; i < 60 && !game.spin; i++) game.update(DT, CTX);
  assert.ok(game.spin, 'spin active before reset');
  game.reset();
  assert.equal(game.spin, null, 'reset clears the spin effect');
  assert.equal(game.projectiles.spinBolts.length, 0, 'reset clears spin bolts');
  assert.ok(C);

  // three vortex bolts per crystal: ammo 3 → 2 → 1 → third shot reverts to blaster
  game.reset();
  game.setStars([]);
  game.setWeapon('spin');
  assert.equal(game.weapon.ammo, 3, 'three vortex bolts');
  assert.equal(game.fire(RAY, 'test').weapon, 'spin');
  assert.equal(game.weapon.type, 'spin');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.fire(RAY, 'test').weapon, 'spin');
  assert.equal(game.weapon.type, 'spin');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.fire(RAY, 'test').weapon, 'spin');
  assert.equal(game.weapon.type, 'blaster', 'after 3 spin bolts reverts to blaster');
  assert.equal(game.weapon.ammo, Infinity);
  assert.equal(game.projectiles.spinBolts.length, 3, 'three vortex bolts in flight');
});

test('Spin flattens spaceships too (spin around the up axis + vertical squash in shipModelMatrix, held in place, +150, no debris/explosion); misses fizzle', () => {
  const { game, effects, audio, debris, explosions } = makeGame(313);
  game.reset();
  game.setStars([]);
  const ship = addShip(game, 0, 1.6, -1.5);
  game.setWeapon('spin');
  game.fire(RAY, 'test');
  assert.ok(game.projectiles.spinBolts.length === 1);
  // bolt hits the ship → spin starts targeting it
  for (let i = 0; i < 60 && !game.spin; i++) game.update(DT, CTX);
  assert.ok(game.spin && game.spin.target === ship && game.spin.targetKind === 'ship', 'spaceship targeted by the vortex');
  assert.equal(ship.spinActive, true);
  assert.ok(!ship.riftSucking);
  assert.equal(ship.spinAngle, 0);
  assert.equal(ship.spinSquash, 1);
  const startShip = { x: ship.x, y: ship.y, z: ship.z };
  // reference basis matrix without spin (same ship, angle 0 + squash 1)
  const baseMat = shipModelMatrix({ ...ship, spinAngle: 0, spinSquash: 1 });
  const baseScale = Math.hypot(baseMat[0], baseMat[1], baseMat[2]);
  let prevAngle = 0, prevSquash = 1, prevSpeed = game.spin.speed, prevSquashM = 1, prevAngleM = 0;
  let matrixChecked = false, holdChecked = false, minSquash = 1, gone = false;
  for (let i = 0; i < 400; i++) {
    game.update(DT, CTX);
    if (!game.ships.includes(ship)) { gone = true; break; }
    if (game.spin && game.spin.target === ship) {
      // held in place while spinning
      assert.ok(near(ship.x, startShip.x, 1e-9) && near(ship.y, startShip.y, 1e-9) && near(ship.z, startShip.z, 1e-9), 'spinning ship stays in place');
      holdChecked = true;
      assert.ok(game.spin.speed > prevSpeed, 'ship spin speed increases');
      assert.ok(ship.spinAngle > prevAngle, 'ship rotates around its vertical axis');
      assert.ok(ship.spinSquash < prevSquash, 'ship vertical scale shrinks');
      assert.ok(Math.abs(ship.spinSquash - spinSquashAt(game.spin.progress)) < 1e-9);
      minSquash = Math.min(minSquash, ship.spinSquash);
      const m = shipModelMatrix(ship);
      const c = Math.cos(ship.spinAngle), sn = Math.sin(ship.spinAngle);
      // the right / back basis vectors are rotated around the up axis by spinAngle, full length
      for (let k = 0; k < 3; k++) {
        const rExp = (baseMat[k] * c - baseMat[8 + k] * sn);
        const bExp = (baseMat[8 + k] * c + baseMat[k] * sn);
        assert.ok(Math.abs(m[k] - rExp) < 1e-5, `right basis rotated by spinAngle (${k})`);
        assert.ok(Math.abs(m[8 + k] - bExp) < 1e-5, `back basis rotated by spinAngle (${k})`);
        // up basis is squashed vertically (no rotation of the up axis)
        assert.ok(Math.abs(m[4 + k] - baseMat[4 + k] * ship.spinSquash) < 1e-5, `up basis squashed by spinSquash (${k})`);
      }
      assert.ok(near(Math.hypot(m[0], m[1], m[2]), baseScale, 1e-5), 'horizontal size unchanged');
      assert.ok(near(Math.hypot(m[4], m[5], m[6]), baseScale * ship.spinSquash, 1e-5), 'vertical size scaled by spinSquash');
      // orthogonality of the rotated/squashed basis
      assert.ok(Math.abs(m[0] * m[4] + m[1] * m[5] + m[2] * m[6]) < 1e-5, 'basis stays orthogonal');
      if (!matrixChecked && ship.spinSquash < 0.7 && ship.spinAngle > 0.5) matrixChecked = true;
      prevSpeed = game.spin.speed;
      prevAngle = ship.spinAngle;
      prevSquash = ship.spinSquash;
      prevSquashM = ship.spinSquash;
      prevAngleM = ship.spinAngle;
    }
  }
  assert.equal(matrixChecked, true, 'checked the squashing, spinning render matrix mid-effect');
  assert.equal(holdChecked, true);
  assert.ok(minSquash <= 0.25, 'ship was squashed nearly flat before popping');
  assert.equal(gone, true, 'ship deleted after the pop');
  assert.equal(game.ships.includes(ship), false);
  assert.equal(game.spin, null);
  assert.equal(ship.spinActive, false);
  assert.equal(ship.spinSquash, SPIN_DISK_SCALE, 'ship ended flattened into a disc');
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, SHIP_SCORE, '+150 for the flattened ship');
  assert.equal(game.destroyed, 1);
  assert.equal(debris.shipCalls.length, 0, 'NO blocky ship debris — it popped, it did not explode');
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0, 'no fireball');
  assert.equal(audio.explosions, 0, 'no explosion sound');
  assert.equal(audio.popCalls, 1, 'pop sound');
  assert.ok(prevSquashM < 0.25 && prevAngleM > 20);

  // miss (no target on the line): bolt fizzles out at max range — no spin, no pop
  const popBeforeMiss = audio.popCalls;
  const spinLaunchBefore = audio.spinCalls;
  game.reset();
  game.setStars([]);
  const far = addPlanet(game, 2.3, 1.9, -2.0, 0.2);
  game.setWeapon('spin');
  game.fire(RAY, 'test');
  const bolt = game.projectiles.spinBolts[0];
  assert.ok(bolt);
  let sawSpin = false;
  for (let i = 0; i < 100; i++) {
    game.update(DT, CTX);
    if (game.spin) sawSpin = true;
  }
  assert.equal(sawSpin, false, 'a miss never starts spinning anything');
  assert.equal(game.spin, null);
  assert.equal(game.projectiles.spinBolts.length, 0, 'missed bolt fizzles out');
  assert.ok(near(bolt.distance, SPIN_RANGE, 1e-9), 'fizzled at max range 3.8 m');
  assert.equal(audio.spinCalls, spinLaunchBefore + 1, 'launch sound still plays on the miss');
  assert.equal(audio.popCalls, popBeforeMiss, 'no pop sound for a miss');
  assert.equal(far.hp, PLANET_HP, 'off-line planet untouched');
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);

  // floor shot: fizzles harmlessly, no spin, no pop
  game.reset();
  game.setStars([]);
  game.setWeapon('spin');
  game.fire({ origin: HEAD.slice(), dir: [0, -1, 0] }, 'test');
  for (let i = 0; i < 80; i++) game.update(DT, CTX);
  assert.equal(game.spin, null, 'floor shot never starts a spin');
  assert.equal(game.projectiles.spinBolts.length, 0);
  assert.equal(audio.popCalls, popBeforeMiss, 'no pop sound for a floor shot');
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);

  // reset mid-spin clears the effect silently (no pop, no score)
  game.reset();
  game.setStars([]);
  const D = addPlanet(game, 0, 1.6, -1.9, 0.22);
  game.setWeapon('spin');
  game.fire(RAY, 'test');
  for (let i = 0; i < 120 && !(game.spin && game.spin.target); i++) game.update(DT, CTX);
  for (let i = 0; i < 20; i++) game.update(DT, CTX);
  assert.ok(D.spinSquash < 1 && D.spinSquash > 0, 'planet mid-squash before reset');
  assert.ok(D.spinAngle > 0);
  game.reset();
  assert.equal(game.spin, null, 'reset clears the active spin');
  assert.equal(game.planets.length, 0);
  assert.equal(audio.popCalls, popBeforeMiss, 'reset mid-spin plays no pop');
});

test('if a target vanishes mid-spin the effect stops quietly (no pop/score); a new Spin releases the old target with its shape restored', () => {
  const { game, audio, debris, explosions } = makeGame(317);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.9, 0.22);
  game.setWeapon('spin');
  game.fire(RAY, 'test');
  for (let i = 0; i < 120 && !(game.spin && game.spin.target); i++) game.update(DT, CTX);
  assert.ok(game.spin && game.spin.target === A);
  for (let i = 0; i < 20; i++) game.update(DT, CTX);
  assert.ok(A.spinSquash < 1, 'spin in progress');
  // something else removes the planet mid-spin
  game.removePlanet(A);
  game.update(DT, CTX);
  assert.equal(game.spin, null, 'spin effect dropped when the target vanished');
  assert.equal(game.score, 0, 'no score for a target removed elsewhere');
  assert.equal(game.destroyed, 0);
  assert.equal(audio.popCalls, 0, 'no pop for a vanished target');
  assert.equal(audio.explosions, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);

  // replacing a spin releases the old target (shape + rotation restored) so only the new target pops
  game.reset();
  game.setStars([]);
  const P1 = addPlanet(game, 0, 1.6, -1.9, 0.22);
  const P2 = addPlanet(game, 1.4, 1.6, -1.9, 0.2);
  game.setWeapon('spin');
  game.fire(RAY, 'test');
  for (let i = 0; i < 120 && !(game.spin && game.spin.target); i++) game.update(DT, CTX);
  for (let i = 0; i < 24; i++) game.update(DT, CTX);
  const partial = P1.spinSquash;
  const partialAngle = P1.spinAngle;
  assert.ok(partial < 1 && partial > 0, 'first planet partially squashed');
  assert.ok(partialAngle > 0, 'first planet rotating');
  const before = { x: P1.x, y: P1.y, z: P1.z };
  // latch a second Spin onto P2 while P1 is still flattening
  const s2 = game.startSpin(P2, 'planet', { seed: 3.3 });
  assert.equal(game.spin, s2, 'new spin active');
  assert.equal(P1.spinActive, false, 'old target released');
  assert.equal(P1.spinSquash, 1, 'old target thickness restored');
  assert.equal(P1.spinAngle, 0, 'old target rotation reset');
  assert.ok(near(P1.x, before.x, 1e-9) && near(P1.z, before.z, 1e-9));
  assert.equal(game.planets.includes(P1), true);
  assert.equal(P2.spinActive, true, 'new target grabbed');
  assert.equal(game.ignitePlanet(P2, [P2.x, P2.y, P2.z], [0, 0, -1]), false, 'cannot be ignited while spinning');
  for (let i = 0; i < 400 && game.spin; i++) game.update(DT, CTX);
  assert.equal(game.spin, null, 'second spin finished');
  assert.equal(game.planets.includes(P2), false, 'second target popped');
  assert.equal(game.planets.includes(P1), true, 'released target survives');
  assert.equal(P1.hp, PLANET_HP);
  assert.equal(P1.spinActive, false);
  assert.equal(P1.spinSquash, 1);
  assert.equal(game.score, PLANET_SCORE, 'only the popped planet scored');
  assert.equal(game.destroyed, 1);
  assert.equal(audio.popCalls, 1);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
});

// ------------------------------------------------------------- audio --------
test('AudioFx.spin (accelerating whine + whoosh) and AudioFx.spinPop (bubble pop + click) synthesize safely', () => {
  const fx = new AudioFx();
  assert.equal(fx.spin(), undefined, 'safe no-op without an audio context');
  assert.equal(fx.spinPop(), undefined, 'safe no-op without an audio context');

  const started = [];
  const oscTypes = [];
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = (kind) => ({
    kind, type: '', buffer: null, frequency: param(), gain: param(), Q: param(),
    connect() {},
    start(...args) { started.push(kind); },
    stop() {},
  });
  fx.ctx = {
    currentTime: 2.0,
    createOscillator: () => { const n = node('osc'); const origType = Object.getOwnPropertyDescriptor(n, 'type'); Object.defineProperty(n, 'type', { get() { return origType.value; }, set(v) { origType.value = v; oscTypes.push(v); } }); return n; },
    createBufferSource: () => node('noise'),
    createBiquadFilter: () => node('filter'),
    createGain: () => node('gain'),
  };
  fx.master = node('master');
  fx.noiseBuffer = {};
  fx.muted = false;

  fx.spin();
  assert.equal(started.filter((k) => k === 'osc').length, 1, 'accelerating whine oscillator');
  assert.equal(started.filter((k) => k === 'noise').length, 1, 'spinning whoosh noise');
  assert.equal(oscTypes[oscTypes.length - 1], 'sawtooth', 'sawtooth whine');
  started.length = 0;
  fx.spinPop();
  assert.equal(started.filter((k) => k === 'osc').length, 1, 'bubble pop oscillator');
  assert.equal(started.filter((k) => k === 'noise').length, 1, 'pop click noise');
  assert.equal(oscTypes[oscTypes.length - 1], 'sine', 'sine pop');
  started.length = 0;
  fx.muted = true;
  fx.spin();
  fx.spinPop();
  assert.equal(started.length, 0, 'muted = silent');
});

// -------------------------------------------------------------- wiring ------
test('scene draws spin vortex bolts + squashing auras and squashes planets/ships, main passes both; landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('SPIN_COLOR') && scene.includes('SPIN_BOLT_SIZE') && scene.includes('SPIN_AURA_SIZE') && scene.includes('SPIN_AURA_PAD') && scene.includes('spinAuraAlpha'), 'spin constants imported');
  assert.ok(scene.includes('SPIN_VS') && scene.includes('SPIN_FS'), 'spin shaders imported');
  assert.ok(scene.includes("createProgram(gl, SPIN_VS, SPIN_FS, 'spin-vortex')"), 'spin program compiled');
  assert.ok(scene.includes('this.spinProg') && scene.includes('this.billboardQuadVao') && scene.includes('this.riftQuadVao = this.billboardQuadVao'), 'vortex program + shared billboard quad');
  assert.ok(scene.includes('    spin,\n    spinBolts,') || scene.includes('spin,\r\n    spinBolts,'), 'renderView params');
  assert.ok(scene.includes("sp.u('uCenter')") && scene.includes("sp.u('uRight')") && scene.includes("sp.u('uUp')") && scene.includes("sp.u('uSize')") && scene.includes("sp.u('uSquash')") && scene.includes("sp.u('uAngle')") && scene.includes("sp.u('uAlpha')") && scene.includes("sp.u('uSeed')") && scene.includes("sp.u('uColor')"), 'vortex uniforms');
  assert.ok(scene.includes('spinBolts && spinBolts.length > 0') && scene.includes('if (spin && spin.target)'), 'draws flying bolts + target aura');
  assert.ok(scene.includes('const squash = planet.spinSquash ?? 1;') && scene.includes('const extraSpin = planet.spinAngle ?? 0;') && scene.includes('m4scale(1, squash, 1)') && scene.includes('m4rotY(extraSpin)'), 'planetModel applies world-vertical spin + vertical squash');
  const shipsSrc = read('src/ships.js');
  assert.ok(shipsSrc.includes('ship.spinAngle ?? 0') && shipsSrc.includes('ship.spinSquash ?? 1'), 'shipModelMatrix applies spin + squash');
  assert.ok(shipsSrc.includes('b.rx * c - b.bx * sn') && shipsSrc.includes('b.ux * us, b.uy * us, b.uz * us'), 'ships rotate about up and squash vertically');
  const mathSrc = read('src/math.js');
  assert.ok(mathSrc.includes('export function m4scale(sx, sy = sx, sz = sx)'), 'm4scale supports per-axis scales');
  // m4scale sanity
  const ms = m4scale(2, 0.5, 3);
  assert.ok(near(ms[0], 2) && near(ms[5], 0.5) && near(ms[10], 3) && near(ms[15], 1));
  const defaultScale = m4scale(2);
  assert.ok(near(defaultScale[0], 2) && near(defaultScale[5], 2) && near(defaultScale[10], 2));
  const main = read('src/main.js');
  assert.equal(main.split('spin: game.spin').length - 1, 2, 'both views receive spin');
  assert.equal(main.split('spinBolts: game.projectiles.spinBolts').length - 1, 2, 'both views receive spinBolts');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'spin') return this.fireSpin("), 'fire dispatch');
  assert.ok(game.includes('fireSpin(') && game.includes('startSpin(') && game.includes('releaseSpinTarget(') && game.includes('updateSpin('), 'game methods');
  assert.ok(game.includes('onSpinBoltHit') && game.includes('this.updateSpin(dt)'), 'callback + per-frame update wired');
  assert.ok(game.includes('if (planet.riftSucking || planet.spinActive || planet.ascending) return false;') && game.includes('if (p.riftSucking || p.spinActive || p.ascending) continue;') && game.includes('if (s.riftSucking || s.spinActive) continue;'), 'spinning targets cannot be exploded/targeted by blasters');
  assert.ok(game.includes('if (!s.riftSucking && !s.spinActive) this.updateShipPosition(s, dt);'), 'spinning ships freeze in place');
  assert.ok(game.includes('this.removePlanet(t);') && !game.includes('destroyPlanet(t,') && !game.includes('destroyShip(t,'), 'spin deletes without destroyPlanet/destroyShip (no explosion)');
  assert.ok(game.includes('audio.spinPop') && game.includes('audio.spin') && game.includes('spawnColorBurst(pos, SPIN_COLOR, 26'), 'pop sound + particle-only bursts');
  const proj = read('src/projectiles.js');
  assert.ok(proj.includes('spawnSpinBolt(') && proj.includes('updateSpinBolts(') && proj.includes('this.spinBolts') && proj.includes('SPIN_BOLT_SPIN'), 'projectile system');
  const audio = read('src/audio.js');
  assert.ok(audio.includes('spin()') && audio.includes('spinPop()') && audio.includes("spin: 'audio/voice/spin.wav'"));
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('SPIN_VS') && shaderCheck.includes('SPIN_FS') && shaderCheck.includes("check('spin-vortex'"), 'shader-check covers spin-vortex');
  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(/a Spin that spins a planet or spaceship faster and faster until it flattens into a disc and pops into particles/.test(html), 'landing copy describes Spin');
  assert.ok(/a space-flattening Spin/.test(html), 'feature card mentions Spin');
  const readme = read('README.md');
  assert.ok(readme.includes('**Spin**') && readme.includes('SPIN_VS') && readme.includes('flattens into a disc') && readme.includes('faster and faster'), 'README documents Spin');
  assert.ok(read('package.json').includes('node tests/spin.test.mjs'), 'test script runs the Spin tests');
});

console.log(`\n${passed} Spin tests passed.`);
