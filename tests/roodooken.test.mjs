// Roodooken weapon tests: `node tests/roodooken.test.mjs`
// A Street-Fighter-style energy fireball: a white 20 cm core ball inside a
// transparent electric-blue animated sphere. Each planet hit shoves it exactly
// 50 cm away from the player (smooth ease-out) and deals 1 damage, so three
// hits (a full 3-ammo crystal) explode a fresh planet.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { ProjectileSystem } from '../src/projectiles.js';
import {
  ROODOUKEN_COLOR,
  ROODOUKEN_CORE_RADIUS,
  ROODOUKEN_AURA_RADIUS,
  ROODOUKEN_AURA_COLOR,
  ROODOUKEN_SPEED,
  ROODOUKEN_RADIUS,
  ROODOUKEN_LIFE,
  ROODOUKEN_SPIN_RATE,
  ROODOUKEN_PUSH_DISTANCE,
  ROODOUKEN_PUSH_TIME,
  ROODOUKEN_DAMAGE,
  ROODOUKEN_HITS_TO_EXPLODE,
  ROODOUKEN_MAX,
  roodookenPushEase,
} from '../src/roodooken.js';
import { ROODOUKEN_VS, ROODOUKEN_FS } from '../src/shaders.js';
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
    roodookenCalls: 0, roodHits: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    roodooken() { this.roodookenCalls++; },
    roodookenHit() { this.roodHits++; },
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

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

// ---------------------------------------------------------------- weapon ----
test('Roodooken is a 3-ammo electric-blue fireball weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.roodooken;
  assert.ok(def, 'WEAPONS.roodooken exists');
  assert.equal(def.name, 'Roodooken');
  assert.equal(def.ammo, 3, 'three fireballs per crystal');
  assert.equal(def.cooldown, 0.7);
  assert.equal(def.speed, ROODOUKEN_SPEED);
  assert.equal(def.radius, ROODOUKEN_RADIUS);
  assert.equal(def.life, ROODOUKEN_LIFE);
  assert.equal(def.spinRate, ROODOUKEN_SPIN_RATE);
  assert.equal(def.pushDistance, ROODOUKEN_PUSH_DISTANCE);
  assert.equal(def.damage, ROODOUKEN_DAMAGE);
  assert.equal(def.hitsToExplode, ROODOUKEN_HITS_TO_EXPLODE);
  assert.equal(ROODOUKEN_SPEED, 8.5);
  assert.equal(ROODOUKEN_RADIUS, 0.18);
  assert.equal(ROODOUKEN_LIFE, 3.0);
  assert.equal(ROODOUKEN_SPIN_RATE, 5.0);
  assert.equal(ROODOUKEN_PUSH_DISTANCE, 0.5, 'push distance is exactly 50 cm per hit');
  assert.equal(ROODOUKEN_DAMAGE, 1, 'each hit deals 1 damage');
  assert.equal(ROODOUKEN_HITS_TO_EXPLODE, 3, 'three hits explode a fresh planet');
  assert.equal(ROODOUKEN_HITS_TO_EXPLODE, PLANET_HP, '3 hits matches the planet 3 HP');
  assert.equal(ROODOUKEN_HITS_TO_EXPLODE, def.ammo, 'one 3-ammo crystal = 3 hits = an explosion');
  assert.equal(ROODOUKEN_CORE_RADIUS, 0.1, 'white core radius 0.10 m = 20 cm diameter');
  assert.ok(near(ROODOUKEN_CORE_RADIUS * 2, 0.2), 'white ball is 20 cm across');
  assert.ok(ROODOUKEN_AURA_RADIUS > ROODOUKEN_CORE_RADIUS * 1.8, 'transparent electric-blue sphere wraps around the core');
  assert.ok(ROODOUKEN_AURA_COLOR[2] > 0.9 && ROODOUKEN_AURA_COLOR[1] > 0.45 && ROODOUKEN_AURA_COLOR[0] < 0.3, 'electric blue aura');
  assert.ok(ROODOUKEN_PUSH_TIME > 0.1 && ROODOUKEN_PUSH_TIME < 0.6, 'smooth quick shove');
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], ROODOUKEN_COLOR[i], `crystal colour component ${i}`);
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'roodooken') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Roodooken colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('roodooken') > order.indexOf('kitty'), 'Roodooken comes after Kitty');
  assert.ok(order.indexOf('roodooken') < order.indexOf('annihilator'), 'Roodooken comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('roodooken'), 'Roodooken crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  for (let i = 0; i < 7200; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/7200)`);
  assert.ok(Math.abs(picks.roodooken / 7200 - 1 / 155) < 0.02, `Roodooken pick rate ~1/155 (${picks.roodooken}/7200)`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'roodooken' && guard < 150);
  assert.equal(game.weapon.type, 'roodooken', 'cycleWeapon reaches Roodooken');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'comeoverhere', 'next weapon after Roodooken is Come Over Here');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'wind', 'next is Wind');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'rift', 'next is Rift');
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

  assert.equal(VOICE_LINES.roodooken, 'audio/voice/roodooken.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.roodooken)), 'roodooken.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.roodooken, 'function', 'AudioFx.roodooken() exists');
  assert.equal(typeof AudioFx.prototype.roodookenHit, 'function', 'AudioFx.roodookenHit() exists');
});

// --------------------------------------------------------- push math --------
test('push ease: smooth monotonic ease-out reaching exactly 100% (50 cm) at the end', () => {
  assert.equal(roodookenPushEase(-1), 0);
  assert.equal(roodookenPushEase(0), 0);
  assert.equal(roodookenPushEase(1), 1);
  assert.equal(roodookenPushEase(2), 1);
  assert.ok(near(roodookenPushEase(0.5), 1 - 0.5 * 0.5 * 0.5, 1e-12), 'cubic ease-out formula');
  assert.ok(roodookenPushEase(0.25) > 0.5, 'fast initial shove (snappy ease-out)');
  let prev = 0;
  for (let t = 0.02; t <= 1.0001; t += 0.02) {
    const e = roodookenPushEase(t);
    assert.ok(e >= prev - 1e-12 && e <= 1, 'monotonic 0..1');
    prev = e;
  }
  // stepping 100 equal slices sums to exactly 50 cm
  let applied = 0;
  for (let i = 1; i <= 100; i++) {
    const target = ROODOUKEN_PUSH_DISTANCE * roodookenPushEase(i / 100);
    applied += target - (ROODOUKEN_PUSH_DISTANCE * roodookenPushEase((i - 1) / 100));
  }
  assert.ok(near(applied, 0.5, 1e-12), 'total shove is 50 cm');
});

// ------------------------------------------------------ shader checks -------
test('ROODOUKEN_VS/FS: opaque white core ball, transparent electric-blue animated sphere, premultiplied aura', () => {
  assert.ok(ROODOUKEN_VS.includes('layout(location = 0) in vec3 aPosition') && ROODOUKEN_VS.includes('layout(location = 1) in vec3 aNormal'));
  assert.ok(ROODOUKEN_VS.includes('uniform mat4 uModel') && ROODOUKEN_VS.includes('uniform mat4 uViewProj'));
  assert.ok(ROODOUKEN_VS.includes('vObjPos = aPosition;') && ROODOUKEN_VS.includes('vWorldPos = wp.xyz;') && ROODOUKEN_VS.includes('vWorldNormal = mat3(uModel) * aNormal;'));

  assert.ok(ROODOUKEN_FS.includes('uniform float uCore') && ROODOUKEN_FS.includes('uniform float uTime') && ROODOUKEN_FS.includes('uniform float uSeed'));
  assert.ok(ROODOUKEN_FS.includes('uniform vec3 uCamPos') && ROODOUKEN_FS.includes('uniform vec3 uColor'));
  // white opaque core branch
  assert.ok(ROODOUKEN_FS.includes('if (uCore > 0.5) {'));
  assert.ok(ROODOUKEN_FS.includes('vec3 col = vec3(1.0, 0.99, 0.98);'), 'white-hot core ball');
  assert.ok(ROODOUKEN_FS.includes('outColor = vec4(col, 1.0);') && ROODOUKEN_FS.includes('return;'), 'core is opaque');
  // animated electric-blue transparent aura
  assert.ok(ROODOUKEN_FS.includes('float hash31(vec3 p)') && ROODOUKEN_FS.includes('float noise3(vec3 p)') && ROODOUKEN_FS.includes('float fbm(vec3 p)'), 'procedural animated texture noise');
  assert.ok(ROODOUKEN_FS.includes('vec3(t * 0.55, -t * 0.4, t * 0.3)') && ROODOUKEN_FS.includes('t * 3.6') && ROODOUKEN_FS.includes('n.y * 15.0 - t * 6.0'), 'plasma + arcs + streaks animated by uTime');
  assert.ok(ROODOUKEN_FS.includes('float arcs = pow(abs(swirl), 7.0);') && ROODOUKEN_FS.includes('float streaks'), 'electric arcs and rising energy streaks');
  assert.ok(ROODOUKEN_FS.includes('vec3 mid = vec3(0.12, 0.55, 1.0);') && ROODOUKEN_FS.includes('vec3 bright = vec3(0.62, 0.92, 1.0);'), 'electric blue / cyan-white palette');
  assert.ok(ROODOUKEN_FS.includes('float alpha = 0.09 + 0.52 * fres'), 'clearer centre + bright fresnel rim (transparent sphere)');
  assert.ok(ROODOUKEN_FS.includes('outColor = vec4(col * alpha, alpha);'), 'premultiplied transparent output');
  assert.ok(ROODOUKEN_FS.includes('alpha = clamp(alpha * (0.78 + 0.22 * sin(t * 7.0 + uSeed)), 0.0, 0.92);'), 'pulsing opacity');
});

// ---------------------------------------------------------- projectile ------
test('ProjectileSystem Roodooken flies straight with no gravity, spins, hits planets/ships/floor and expires', () => {
  const ps = new ProjectileSystem({ rng: createRng(11) });
  const r = ps.spawnRoodooken(0, 1.6, 0, [0, 0, -1], { origin: [0, 1.6, 0.4], spin: 0 });
  assert.equal(r.kind, 'roodooken');
  assert.ok(Math.abs(r.vx) < 1e-9 && Math.abs(r.vy) < 1e-9 && Math.abs(r.vz + 8.5) < 1e-9, 'straight at 8.5 m/s');
  assert.equal(r.ox, 0); assert.equal(r.oy, 1.6); assert.equal(r.oz, 0.4, 'remembers the thrower origin for the push direction');
  assert.equal(r.radius, ROODOUKEN_RADIUS);
  assert.equal(r.life, ROODOUKEN_LIFE);
  assert.ok(r.seed >= 0 && r.seed < 100);
  ps.update(DT, { planets: [], powerups: [], ships: [], roomMap: null, floorY: 0 });
  assert.equal(r.vy, 0, 'no gravity — flies straight');
  assert.ok(r.spin > 0, 'spins for the animated fireball');
  assert.ok(r.z < 0 && near(r.z, -8.5 * DT, 1e-9), 'moves along the aim direction');

  // swept planet impact → onRoodookenHitPlanet, consumed
  const ps2 = new ProjectileSystem({ rng: createRng(12) });
  const P = { x: 0, y: 1.6, z: -1.5, boundR: 0.25, radius: 0.25 };
  const ev = [];
  ps2.spawnRoodooken(0, 1.6, 0, [0, 0, -1], { origin: [0, 1.6, 0.4] });
  for (let i = 0; i < 200 && ev.length === 0; i++) {
    ps2.update(DT, {
      planets: [P], powerups: [], ships: [], roomMap: null, floorY: 0,
      onRoodookenHitPlanet: (a, planet, hp, dir) => ev.push({ kind: 'planet', a, planet, hp, dir }),
      onRoodookenSplat: (a, hp, kind) => ev.push({ kind, hp }),
    });
  }
  assert.equal(ev.length, 1);
  assert.equal(ev[0].kind, 'planet');
  assert.equal(ev[0].planet, P);
  assert.ok(ev[0].hp[2] > -1.2 && ev[0].hp[2] < -1.0, 'impact on the near surface');
  assert.ok(Math.abs(ev[0].a.ox) < 1e-9 && Math.abs(ev[0].a.oz - 0.4) < 1e-9, 'callback projectile keeps the player origin');
  assert.equal(ps2.roodookens.length, 0, 'fireball consumed on impact');

  // ship splash → harmless onRoodookenSplat('ship')
  const ps3 = new ProjectileSystem({ rng: createRng(13) });
  const ship = { x: 0, y: 1.6, z: -1.5, boundR: 0.3 };
  const ev3 = [];
  ps3.spawnRoodooken(0, 1.6, 0, [0, 0, -1], { origin: [0, 1.6, 0.4] });
  for (let i = 0; i < 200 && ev3.length === 0; i++) {
    ps3.update(DT, {
      planets: [], powerups: [], ships: [ship], roomMap: null, floorY: 0,
      onRoodookenHitPlanet: () => ev3.push({ kind: 'planet' }),
      onRoodookenSplat: (a, hp, kind, target) => ev3.push({ kind, target, hp }),
    });
  }
  assert.equal(ev3.length, 1);
  assert.equal(ev3[0].kind, 'ship');
  assert.equal(ev3[0].target, ship);
  assert.equal(ps3.roodookens.length, 0);

  // floor splash
  const ps4 = new ProjectileSystem({ rng: createRng(14) });
  const ev4 = [];
  ps4.spawnRoodooken(0, 1.2, 0, [0, -1, 0], { origin: [0, 1.2, 0] });
  for (let i = 0; i < 200 && ev4.length === 0; i++) {
    ps4.update(DT, {
      planets: [], powerups: [], ships: [], roomMap: null, floorY: 0,
      onRoodookenHitPlanet: () => ev4.push({ kind: 'planet' }),
      onRoodookenSplat: (a, hp, kind) => ev4.push({ kind, hp }),
    });
  }
  assert.equal(ev4.length, 1);
  assert.equal(ev4[0].kind, 'floor');
  assert.ok(ev4[0].hp[1] >= 0 && ev4[0].hp[1] < 0.05);
  assert.equal(ps4.roodookens.length, 0);

  // expiry
  const ps5 = new ProjectileSystem({ rng: createRng(15) });
  const exp = [];
  ps5.spawnRoodooken(0, 1.6, 0, [0, 0, -1], { speed: 2, life: 0.15 });
  for (let i = 0; i < 60 && exp.length === 0; i++) {
    ps5.update(DT, {
      planets: [], powerups: [], ships: [], roomMap: null, floorY: 0,
      onRoodookenHitPlanet: () => exp.push('planet'),
      onRoodookenSplat: (a, hp, kind) => exp.push(kind),
    });
  }
  assert.deepEqual(exp, ['expire']);
  assert.equal(ps5.roodookens.length, 0);

  // pool cap + clear
  for (let i = 0; i < 12; i++) ps.spawnRoodooken(0, 1.6, 0, [0, 0, -1]);
  assert.equal(ps.roodookens.length, ROODOUKEN_MAX, `pool capped at ${ROODOUKEN_MAX}`);
  ps.clear();
  assert.equal(ps.roodookens.length, 0, 'clear() empties fireballs');
});

// ---------------------------------------------------------- full game -------
test('hitting a planet pushes it exactly 50 cm away per hit and deals 1 damage — three hits explode the planet (3 ammo, harmless to ships)', () => {
  const { game, effects, audio, debris, explosions } = makeGame(181);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.9, 0.22);
  A.ringed = false;
  const ship = addShip(game, -1.6, 1.8, -2.6);
  game.setWeapon('roodooken');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'roodooken');
  assert.equal(info.name, 'Roodooken');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 3);

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'roodooken');
  assert.equal(game.weapon.ammo, 2, 'one fireball per throw');
  assert.equal(audio.roodookenCalls, 1, 'energy blast launch sound');
  assert.equal(audio.shoots, 0);
  assert.equal(game.projectiles.roodookens.length, 1, 'fireball in flight');
  const fb = game.projectiles.roodookens[0];
  assert.ok(near(fb.ox, HEAD[0]) && near(fb.oy, HEAD[1]) && near(fb.oz, HEAD[2]), 'thrower origin stored');
  assert.ok(A.kitty === null && A.hp === PLANET_HP);
  const startPos = { x: A.x, y: A.y, z: A.z };

  // fly until the hit; check energy spark trail particles appear on the way
  let hitFrame = -1, sawBlueTrail = false, sawWhiteTrail = false;
  for (let i = 0; i < 300; i++) {
    game.update(DT, CTX);
    for (const p of effects.particles) {
      if (p.b === 1.0 && p.r > 0.85 && p.g > 0.9) sawWhiteTrail = true;
      if (p.b === 1.0 && p.r < 0.3 && p.g > 0.45) sawBlueTrail = true;
    }
    if (A.roodookenPushes.length > 0) { hitFrame = i; break; }
  }
  assert.ok(hitFrame > 0, 'fireball hit the planet');
  assert.ok(sawBlueTrail && sawWhiteTrail, 'electric-blue + white energy trail particles spawned in flight');
  assert.equal(game.projectiles.roodookens.length, 0, 'fireball consumed on impact');
  assert.equal(A.hp, PLANET_HP - ROODOUKEN_DAMAGE, 'first hit deals 1 damage');
  assert.equal(A.hp, 2, 'planet has 2 HP left after the first hit');
  assert.equal(A.hitFlash, 1, 'damage hit flash triggers');
  assert.equal(audio.roodHits, 1, 'Roodooken impact sound plays');
  assert.equal(audio.hits, 1, 'generic damage hit tick plays (non-lethal)');
  assert.equal(audio.explosions, 0);
  assert.equal(A.roodookenPushes.length, 1, 'one shove queued');
  const push = A.roodookenPushes[0];
  assert.equal(push.distance, 0.5, '50 cm push');
  assert.ok(near(push.distance, ROODOUKEN_PUSH_DISTANCE));
  assert.ok(near(push.dx, 0, 1e-9) && near(push.dy, 0, 1e-9) && near(push.dz, -1, 1e-9), 'push vector points away from the player along -Z');
  assert.equal(push.applied, 0);
  assert.ok(A.x === startPos.x && A.y === startPos.y && A.z === startPos.z, 'planet has not moved yet at the exact hit frame');

  // smooth ease-out shove: monotonic, snappy start, tiny tail, exactly 50 cm at the end
  let prevZ = A.z, movedSteps = 0, maxStep = 0, firstStep = 0;
  for (let i = 0; i < 100 && A.roodookenPushes.length > 0; i++) {
    game.update(DT, CTX);
    const step = prevZ - A.z;
    if (movedSteps === 0) firstStep = step;
    assert.ok(step >= -1e-12, 'never moves back toward the player');
    maxStep = Math.max(maxStep, step);
    prevZ = A.z;
    movedSteps++;
    assert.ok(A.x === startPos.x && A.y === startPos.y, 'only moves along the push direction');
  }
  assert.equal(A.roodookenPushes.length, 0, 'shove finished');
  assert.ok(movedSteps >= Math.floor(ROODOUKEN_PUSH_TIME / DT) && movedSteps <= Math.ceil(ROODOUKEN_PUSH_TIME / DT) + 1, `took ~${ROODOUKEN_PUSH_TIME} s (${movedSteps} frames)`);
  assert.ok(near(startPos.z - A.z, 0.5, 1e-6), `planet pushed exactly 50 cm away (${(startPos.z - A.z).toFixed(4)} m)`);
  assert.ok(near(A.z, -2.4, 1e-6), 'planet moved from z=-1.9 to z=-2.4');
  assert.ok(firstStep > 0.035 && firstStep < 0.05, `snappy ease-out first step ${firstStep.toFixed(4)} m`);
  assert.ok(maxStep <= firstStep + 1e-9, 'ease-out: first step is the largest');
  // first hit is non-lethal: planet alive with 2 HP, no score/debris/explosions, ship untouched
  assert.equal(A.hp, 2);
  assert.equal(game.planets.includes(A), true);
  assert.equal(game.ships.includes(ship), true);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(debris.shipCalls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);

  // second throw pushes it another 50 cm (to z=-2.9) and drops it to 1 HP
  game.fire(RAY, 'test');
  assert.equal(game.weapon.ammo, 1);
  for (let i = 0; i < 300 && (game.projectiles.roodookens.length > 0 || A.roodookenPushes.length > 0); i++) game.update(DT, CTX);
  assert.ok(near(A.z, startPos.z - 1.0, 1e-6), 'second hit pushes another 50 cm');
  assert.equal(A.hp, 1, 'second hit deals another 1 damage');
  assert.equal(game.planets.includes(A), true, 'planet survives two hits');
  assert.equal(audio.roodHits, 2);
  assert.equal(audio.hits, 2);
  assert.equal(audio.explosions, 0);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);

  // third throw consumes the last fireball, reverts to blaster and — on the third hit — explodes the planet
  const third = game.fire(RAY, 'test');
  assert.equal(third.weapon, 'roodooken');
  assert.equal(game.weapon.type, 'blaster', 'after 3 Roodookens reverts to blaster');
  assert.equal(game.weapon.ammo, Infinity);
  for (let i = 0; i < 300 && game.projectiles.roodookens.length > 0; i++) game.update(DT, CTX);
  assert.equal(game.projectiles.roodookens.length, 0, 'third fireball consumed on impact');
  assert.equal(game.planets.includes(A), false, 'planet exploded on the third hit');
  assert.ok(A.hp <= 0, 'third hit drops HP to 0');
  assert.equal(game.score, 100, 'exploding the planet awards 100 points');
  assert.equal(game.destroyed, 1, 'one planet destroyed');
  assert.equal(debris.calls.length, 1, 'planet shattered into Voronoi debris');
  assert.equal(explosions.calls.length, 1, 'explosion spawned');
  assert.equal(audio.explosions, 1, 'explosion sound plays on the lethal hit');
  assert.equal(audio.roodHits, 3, 'Roodooken impact sound on every hit');
  assert.equal(audio.hits, 2, 'no generic hit tick on the lethal hit');
  assert.equal(game.ships.includes(ship), true, 'spaceship untouched');
  assert.equal(debris.shipCalls.length, 0);
  assert.equal(A.roodookenPushes.length, 0, 'lethal hit explodes instead of queueing a shove');

  // stacked hits: two fireballs fired together queue two 50 cm shoves → 100 cm total, 2 damage (1 HP left)
  game.reset();
  game.setStars([]);
  const B = addPlanet(game, 0, 1.6, -2.0, 0.22);
  game.setWeapon('roodooken');
  game.fire(RAY, 'test');
  game.fire(RAY, 'test');
  assert.equal(game.projectiles.roodookens.length, 2);
  for (let i = 0; i < 400 && (game.projectiles.roodookens.length > 0 || B.roodookenPushes.length > 0); i++) game.update(DT, CTX);
  assert.ok(near(B.z, -3.0, 1e-6), `two simultaneous hits push 100 cm (z=${B.z.toFixed(3)})`);
  assert.equal(B.hp, 1, 'two simultaneous hits deal 2 damage');
  assert.equal(game.planets.includes(B), true, 'planet survives two hits');
  assert.equal(B.roodookenPushes.length, 0);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(debris.calls.length, 0);
  // the third fireball from the same crystal finishes it off
  game.fire(RAY, 'test');
  assert.equal(game.weapon.type, 'blaster');
  for (let i = 0; i < 400 && (game.projectiles.roodookens.length > 0 || game.planets.includes(B)); i++) game.update(DT, CTX);
  assert.equal(game.planets.includes(B), false, 'third hit explodes the planet');
  assert.equal(game.score, 100, '100 points for the exploded planet');
  assert.equal(game.destroyed, 1);
  assert.equal(debris.calls.length, 1);
  assert.equal(explosions.calls.length, 1);
  // reset clears in-flight fireballs and pending pushes
  game.reset();
  game.setStars([]);
  const D = addPlanet(game, 0, 1.6, -2.0, 0.22);
  game.setWeapon('roodooken');
  game.fire(RAY, 'test');
  assert.equal(game.projectiles.roodookens.length, 1);
  game.reset();
  assert.equal(game.projectiles.roodookens.length, 0, 'reset clears fireballs');
});

test('off-axis hit pushes radially away from the player; ships, floor and expiry are harmless puffs', () => {
  const { game, effects, audio, debris, explosions } = makeGame(191);
  game.reset();
  game.setStars([]);
  const P = addPlanet(game, 0.9, 1.35, -2.1, 0.2);
  const toP = [P.x - HEAD[0], P.y - HEAD[1], P.z - HEAD[2]];
  const len = Math.hypot(...toP);
  const dir = toP.map((v) => v / len);
  const start = { x: P.x, y: P.y, z: P.z };
  const startDist = len;
  game.setWeapon('roodooken');
  game.fire({ origin: HEAD.slice(), dir }, 'test');
  for (let i = 0; i < 400 && (game.projectiles.roodookens.length > 0 || P.roodookenPushes.length > 0); i++) game.update(DT, CTX);
  assert.equal(P.roodookenPushes.length, 0);
  const disp = [P.x - start.x, P.y - start.y, P.z - start.z];
  assert.ok(near(Math.hypot(...disp), 0.5, 1e-6), 'displaced exactly 50 cm');
  const dot = (disp[0] * dir[0] + disp[1] * dir[1] + disp[2] * dir[2]) / 0.5;
  assert.ok(dot > 0.999999, 'pushed directly along the player → planet direction');
  const endDist = Math.hypot(P.x - HEAD[0], P.y - HEAD[1], P.z - HEAD[2]);
  assert.ok(near(endDist - startDist, 0.5, 1e-6), 'distance from the player increased by exactly 50 cm');
  assert.equal(P.hp, PLANET_HP - ROODOUKEN_DAMAGE, 'off-axis hit also deals 1 damage');
  assert.equal(P.hp, 2);
  assert.equal(game.planets.includes(P), true, 'planet survives one off-axis hit');
  assert.equal(game.score, 0);
  assert.equal(audio.explosions, 0);

  // spaceship hit: harmless electric splash, ship survives
  game.reset();
  game.setStars([]);
  const ship = addShip(game, 0, 1.6, -1.5);
  const roodHitsBeforeShip = audio.roodHits;
  const hitsBeforeShip = audio.hits;
  game.setWeapon('roodooken');
  game.fire(RAY, 'test');
  for (let i = 0; i < 300 && game.projectiles.roodookens.length > 0; i++) game.update(DT, CTX);
  assert.equal(game.projectiles.roodookens.length, 0);
  assert.equal(game.ships.includes(ship), true, 'spaceship not destroyed');
  assert.equal(game.shipsDestroyed, 0);
  assert.equal(game.score, 0);
  assert.equal(audio.roodHits, roodHitsBeforeShip, 'no planet-push impact sound for ship splash');
  assert.equal(audio.hits, hitsBeforeShip + 1, 'generic splash tick');
  assert.ok(effects.particles.length > 0, 'electric splash burst particles');
  assert.equal(debris.shipCalls.length, 0);

  // floor hit: harmless splash, no planet push
  game.reset();
  game.setStars([]);
  const beforeHits = audio.hits;
  const roodHitsBeforeFloor = audio.roodHits;
  game.setWeapon('roodooken');
  game.fire({ origin: HEAD.slice(), dir: [0, -1, 0] }, 'test');
  for (let i = 0; i < 300 && game.projectiles.roodookens.length > 0; i++) game.update(DT, CTX);
  assert.equal(game.projectiles.roodookens.length, 0);
  assert.equal(audio.hits, beforeHits + 1, 'floor splash tick');
  assert.equal(audio.roodHits, roodHitsBeforeFloor);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);

  // expiry: shot straight up fizzles after 3 s
  game.reset();
  game.setStars([]);
  const beforeHits2 = audio.hits;
  const roodHitsBeforeExpire = audio.roodHits;
  game.setWeapon('roodooken');
  game.fire({ origin: HEAD.slice(), dir: [0, 1, 0] }, 'test');
  for (let i = 0; i < 60 * 3.3 && game.projectiles.roodookens.length > 0; i++) game.update(1 / 60, CTX);
  assert.equal(game.projectiles.roodookens.length, 0, 'fireball expired after 3 s');
  assert.equal(audio.hits, beforeHits2 + 1, 'expiry puff tick');
  assert.equal(audio.roodHits, roodHitsBeforeExpire);
  assert.equal(game.score, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
});

// ------------------------------------------------------------- audio --------
test('AudioFx.roodooken (energy launch) and AudioFx.roodookenHit (shove whoomp + crackle) synthesize safely', () => {
  const fx = new AudioFx();
  assert.equal(fx.roodooken(), undefined, 'safe no-op without an audio context');
  assert.equal(fx.roodookenHit(), undefined, 'safe no-op without an audio context');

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

  fx.roodooken();
  assert.equal(started.filter((k) => k === 'osc').length, 2, 'energy surge + electric whine oscillators');
  assert.equal(started.filter((k) => k === 'noise').length, 1, 'blast whoosh noise');
  started.length = 0;
  fx.roodookenHit();
  assert.equal(started.filter((k) => k === 'osc').length, 1, 'shove whomp oscillator');
  assert.equal(started.filter((k) => k === 'noise').length, 1, 'electric crackle noise');
  started.length = 0;
  fx.muted = true;
  fx.roodooken();
  fx.roodookenHit();
  assert.equal(started.length, 0, 'muted = silent');
});

// -------------------------------------------------------------- wiring ------
test('scene renders Roodooken core + aura with the fireball shader; main passes roodookens in both views; landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('ROODOUKEN_CORE_RADIUS') && scene.includes('ROODOUKEN_AURA_RADIUS') && scene.includes('ROODOUKEN_COLOR'), 'Roodooken constants imported');
  assert.ok(scene.includes('ROODOUKEN_VS') && scene.includes('ROODOUKEN_FS'), 'fireball shaders imported');
  assert.ok(scene.includes("createProgram(gl, ROODOUKEN_VS, ROODOUKEN_FS, 'roodooken')"), 'fireball program compiled');
  assert.ok(scene.includes('this.roodookenProg') && scene.includes('roodookens,') && scene.includes('for (const a of roodookens)'), 'renderView draws roodookens');
  assert.ok(scene.includes('this.sphereVao') && scene.includes("rp.u('uCore'), 1.0") && scene.includes("rp.u('uCore'), 0.0"), 'draws opaque core sphere then transparent aura sphere');
  assert.ok(scene.includes('m4scale(ROODOUKEN_CORE_RADIUS)') && scene.includes('m4scale(ROODOUKEN_AURA_RADIUS * pulse)'), '20 cm core + pulsing outer sphere');
  const main = read('src/main.js');
  assert.equal(main.split('roodookens: game.projectiles.roodookens').length - 1, 2, 'both views receive roodookens');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'roodooken') return this.fireRoodooken("), 'fire dispatch');
  assert.ok(game.includes('fireRoodooken(') && game.includes('pushPlanetFromPlayer(') && game.includes('updateRoodookenPushes(') && game.includes('emitRoodookenTrails('), 'game methods');
  assert.ok(game.includes('onRoodookenHitPlanet') && game.includes('onRoodookenSplat') && game.includes('this.emitRoodookenTrails(dt)') && game.includes('this.updateRoodookenPushes(dt)'), 'wired callbacks + per-frame updates');
  assert.ok(game.includes('roodookenPushes: []'), 'planets track pending shoves');
  assert.ok(game.includes('ROODOUKEN_DAMAGE') && game.includes('ROODOUKEN_HITS_TO_EXPLODE') && game.includes('this.damagePlanet(planet, ROODOUKEN_DAMAGE, hitPoint, dir'), 'planet hits deal ROODOUKEN_DAMAGE through the HP system');
  assert.ok(game.includes('if (!destroyed) this.pushPlanetFromPlayer(planet, [a.ox, a.oy, a.oz], dir);') && game.includes("if (destroyed && typeof this.audio.explode === 'function') this.audio.explode();"), 'non-lethal hits push 50 cm; lethal third hit explodes + plays explosion');
  assert.ok(game.includes('damage: ROODOUKEN_DAMAGE') && game.includes('hitsToExplode: ROODOUKEN_HITS_TO_EXPLODE'), 'weapon definition carries damage + hitsToExplode');
  const proj = read('src/projectiles.js');
  assert.ok(proj.includes('spawnRoodooken(') && proj.includes('updateRoodookens(') && proj.includes('this.roodookens'), 'projectile system');
  const audio = read('src/audio.js');
  assert.ok(audio.includes('roodooken()') && audio.includes('roodookenHit()') && audio.includes("roodooken: 'audio/voice/roodooken.wav'"));
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('ROODOUKEN_VS') && shaderCheck.includes('ROODOUKEN_FS') && shaderCheck.includes("check('roodooken-fireball'"));
  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(/Roodooken electric fireball/.test(html) && /knocks planets back on every hit and explodes them after 3 hits/.test(html), 'landing copy describes the Roodooken push + 3-hit explosion');
  assert.ok(/planet-shoving Roodooken fireball that explodes a planet after 3 hits/.test(html), 'feature card mentions Roodooken push + 3-hit explosion');
  const readme = read('README.md');
  assert.ok(readme.includes('**Roodooken**') && readme.includes('ROODOUKEN_DAMAGE = 1') && readme.includes('ROODOUKEN_HITS_TO_EXPLODE = 3') && readme.includes('50 cm') && readme.includes('three hits explode'), 'README documents the 50 cm push + 3-hit explosion');
  assert.ok(read('package.json').includes('node tests/roodooken.test.mjs'), 'test script runs the Roodooken tests');
});

console.log(`\n${passed} Roodooken tests passed.`);
