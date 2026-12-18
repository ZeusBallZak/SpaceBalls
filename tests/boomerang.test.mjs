// Boomerang weapon tests: `node tests/boomerang.test.mjs`
// A painted 3D wooden boomerang that spins fast, loops out along the aim
// direction, curves right, swings back on the left and returns to the thrower
// (caught), hitting planets/spaceships at most once per target along the way.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP, PLANET_SCORE } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { ProjectileSystem } from '../src/projectiles.js';
import { SHIP_SCORE } from '../src/ships.js';
import {
  BOOMERANG_COLOR,
  BOOMERANG_RANGE,
  BOOMERANG_CURVE_RATIO,
  BOOMERANG_FLIGHT_TIME,
  BOOMERANG_HOP,
  BOOMERANG_RADIUS,
  BOOMERANG_SPIN_RATE,
  BOOMERANG_DAMAGE,
  BOOMERANG_MAX,
  boomerangOffset,
  boomerangVelocityDir,
  boomerangProgress,
} from '../src/boomerang.js';
import { buildBoomerang } from '../src/geometry.js';
import { BOOMERANG_VS, BOOMERANG_FS } from '../src/shaders.js';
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
    boom: 0, catches: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    boomerang() { this.boom++; },
    boomerangCatch() { this.catches++; },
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

function addPlanet(game, x, y, z, radius) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  p.bobAmp = 0;
  game.planets.push(p);
  return p;
}

function addShip(game, x, y, z) {
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true);
  const ship = game.ships[game.ships.length - 1];
  ship.startX = x; ship.startY = y; ship.startZ = z;
  ship.x = x; ship.y = y; ship.z = z;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  ship.boundR = 0.34;
  return ship;
}

// World position on a default loop thrown straight along -Z from a fire origin
// (the fire origin is eye + dir*0.32 with y lowered by 0.02).
function loopPoint(origin, t, dir = [0, 0, -1]) {
  // basis for dir -Z: forward = -Z, side (right) = +X, lift = +Y
  const off = boomerangOffset(t, BOOMERANG_RANGE, BOOMERANG_HOP);
  assert.deepEqual(dir, [0, 0, -1]);
  return [origin[0] + off.lateral, origin[1] + off.lift, origin[2] - off.forward];
}
const FIRE_ORIGIN = [HEAD[0], HEAD[1] - 0.02, HEAD[2] - 0.32]; // (0, 1.58, 0.08)

// ---------------------------------------------------------------- weapon ----
test('Boomerang is a 3-ammo turquoise painted-wood weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.boomerang;
  assert.ok(def, 'WEAPONS.boomerang exists');
  assert.equal(def.name, 'Boomerang');
  assert.equal(def.ammo, 3, 'three returning boomerangs per crystal');
  assert.equal(def.cooldown, 0.8);
  assert.equal(def.color.length, 3);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], BOOMERANG_COLOR[i], `crystal colour component ${i}`);
  assert.equal(def.range, BOOMERANG_RANGE);
  assert.equal(def.flightTime, BOOMERANG_FLIGHT_TIME);
  assert.equal(def.hop, BOOMERANG_HOP);
  assert.equal(def.radius, BOOMERANG_RADIUS);
  assert.equal(def.spinRate, BOOMERANG_SPIN_RATE);
  assert.equal(def.damage, BOOMERANG_DAMAGE);
  assert.equal(BOOMERANG_RANGE, 2.4);
  assert.equal(BOOMERANG_FLIGHT_TIME, 2.2);
  assert.equal(BOOMERANG_RADIUS, 0.16);
  assert.equal(BOOMERANG_SPIN_RATE, 16);
  assert.equal(BOOMERANG_DAMAGE, 1);
  assert.ok(BOOMERANG_CURVE_RATIO > 0.4 && BOOMERANG_CURVE_RATIO < 0.7, 'loop half-width ratio');
  assert.ok(BOOMERANG_COLOR[1] > 0.55 && BOOMERANG_COLOR[2] > 0.6 && BOOMERANG_COLOR[0] < 0.2, 'turquoise crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'boomerang') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Boomerang colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('boomerang') > order.indexOf('cupid'), 'Boomerang comes after Cupid');
  assert.ok(order.indexOf('boomerang') < order.indexOf('annihilator'), 'Boomerang comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('boomerang'), 'Boomerang crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  for (let i = 0; i < 5700; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/5700)`);
  assert.ok(Math.abs(picks.boomerang / 5700 - 1 / 155) < 0.02, `Boomerang pick rate ~1/155 (${picks.boomerang}/5700)`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'boomerang' && guard < 150);
  assert.equal(game.weapon.type, 'boomerang', 'cycleWeapon reaches the Boomerang');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'flood', 'next weapon after the Boomerang is Flood');

  assert.equal(VOICE_LINES.boomerang, 'audio/voice/boomerang.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.boomerang)), 'boomerang.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.boomerang, 'function', 'AudioFx.boomerang() exists');
  assert.equal(typeof AudioFx.prototype.boomerangCatch, 'function', 'AudioFx.boomerangCatch() exists');
});

// -------------------------------------------------------------- path math ---
test('boomerang flight path loops out, curves right, turns back on the left and returns to the thrower', () => {
  const curve = BOOMERANG_RANGE * BOOMERANG_CURVE_RATIO;
  const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
  const p0 = boomerangOffset(0);
  assert.ok(near(p0.forward, 0) && near(p0.lateral, 0) && near(p0.lift, 0), 'starts at the throw origin');
  const p25 = boomerangOffset(0.25);
  assert.ok(near(p25.forward, BOOMERANG_RANGE * Math.SQRT1_2), 'quarter loop: forward sin(45°)');
  assert.ok(near(p25.lateral, curve), 'quarter loop: max curve to the RIGHT');
  assert.ok(near(p25.lift, BOOMERANG_HOP * Math.SQRT1_2));
  const p50 = boomerangOffset(0.5);
  assert.ok(near(p50.forward, BOOMERANG_RANGE), 'half loop: farthest forward point');
  assert.ok(near(p50.lateral, 0), 'half loop: crosses back to the centre line');
  assert.ok(near(p50.lift, BOOMERANG_HOP), 'half loop: highest hop');
  const p75 = boomerangOffset(0.75);
  assert.ok(near(p75.forward, BOOMERANG_RANGE * Math.SQRT1_2), 'three-quarter loop: coming back');
  assert.ok(near(p75.lateral, -curve), 'three-quarter loop: max curve to the LEFT');
  assert.ok(near(p75.lift, BOOMERANG_HOP * Math.SQRT1_2));
  const p1 = boomerangOffset(1);
  assert.ok(near(p1.forward, 0, 1e-9) && Math.abs(p1.lateral) < 1e-9 && Math.abs(p1.lift) < 1e-9, 'closes the loop back at the thrower');
  // clamped outside [0, 1]
  assert.ok(near(boomerangOffset(-0.5).forward, 0) && near(boomerangOffset(2).forward, 0));
  // forward rises then falls; lateral is positive (right) outbound and negative (left) inbound
  assert.ok(boomerangOffset(0.1).forward < boomerangOffset(0.4).forward && boomerangOffset(0.9).forward < boomerangOffset(0.6).forward);
  assert.ok(boomerangOffset(0.25).lateral > 0.5 && boomerangOffset(0.75).lateral < -0.5);
  // velocity direction helper is a unit vector and points forward-right at launch, forward-left on return
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const v = boomerangVelocityDir(t);
    assert.ok(Math.abs(Math.hypot(v.forward, v.lateral, v.lift) - 1) < 1e-9, `unit tangent at t=${t}`);
  }
  const v0 = boomerangVelocityDir(0);
  assert.ok(v0.forward > 0 && v0.lateral > 0, 'launch heads forward and curving right');
  const v50 = boomerangVelocityDir(0.5);
  assert.ok(Math.abs(v50.forward) < 1e-9 && v50.lateral < 0, 'at the same-depth far turn the tangent points sideways to the left');
  const v75 = boomerangVelocityDir(0.75);
  assert.ok(v75.forward < 0 && near(v75.lateral, 0, 1e-9) && v75.lift < 0, 'left extreme heads back, level tangent');
  assert.equal(boomerangProgress(0, 2), 0);
  assert.equal(boomerangProgress(1, 2), 0.5);
  assert.equal(boomerangProgress(5, 2), 1);
  assert.equal(boomerangProgress(1, 0), 1);
});

// ------------------------------------------------------- geometry + shader --
test('boomerang is a V-shaped 3D painted wooden model with UV-painted bands and glossy shader', () => {
  const m = buildBoomerang();
  assert.ok(m.count > 1500 && m.count % 3 === 0, `smooth 3D mesh (${m.count / 3} triangles)`);
  assert.equal(m.positions.length, m.count * 3);
  assert.equal(m.normals.length, m.count * 3);
  assert.equal(m.uvs.length, m.count * 2);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let leftUV = 0, rightUV = 0, elbowUV = 0;
  for (let i = 0; i < m.count; i++) {
    const x = m.positions[i * 3], y = m.positions[i * 3 + 1], z = m.positions[i * 3 + 2];
    assert.ok(Number.isFinite(x + y + z));
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    const nl = Math.hypot(m.normals[i * 3], m.normals[i * 3 + 1], m.normals[i * 3 + 2]);
    assert.ok(Math.abs(nl - 1) < 1e-3, `unit normal (${nl})`);
    const u = m.uvs[i * 2], v = m.uvs[i * 2 + 1];
    assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1, 'UVs in 0..1');
    if (u < 0.25) leftUV++;
    else if (u > 0.75) rightUV++;
    if (Math.abs(u - 0.5) < 1e-6) elbowUV++;
  }
  const spanX = maxX - minX, depthZ = maxZ - minZ, thickY = maxY - minY;
  assert.ok(spanX > 1.05 && spanX < 1.3, `wingspan ~1.14 (${spanX.toFixed(3)})`);
  assert.ok(depthZ > 0.5 && depthZ < 0.7, `swept-back V depth ~0.59 (${depthZ.toFixed(3)})`);
  assert.ok(thickY > 0.08 && thickY < 0.14, `airfoil thickness ~0.11 (${thickY.toFixed(3)})`);
  assert.ok(Math.abs(minX + maxX) < 1e-4, 'symmetric left/right wings around x=0');
  assert.ok(minZ < -0.25 && maxZ > 0.25, 'arms sweep back from a rounded elbow');
  assert.ok(leftUV > 200 && rightUV > 200 && elbowUV > 100, 'both arms + elbow-rounded end caps present');

  assert.ok(BOOMERANG_VS.includes('layout(location = 2) in vec2 aUv'), 'UV attribute');
  assert.ok(BOOMERANG_VS.includes('uModel') && BOOMERANG_VS.includes('uViewProj') && BOOMERANG_FS.includes('uniform vec3 uCamPos'));
  assert.ok(BOOMERANG_FS.includes('float armT = abs(vUv.x * 2.0 - 1.0);'), 'paint coordinate: elbow 0 -> tip 1');
  assert.ok(BOOMERANG_FS.includes('float band(float x, float c, float w)') && BOOMERANG_FS.includes('band(armT, 0.235') && BOOMERANG_FS.includes('band(armT, 0.52') && BOOMERANG_FS.includes('band(armT, 0.625'), 'turquoise/ochre/cream/red painted bands');
  assert.ok(BOOMERANG_FS.includes('dots') && BOOMERANG_FS.includes('grain'), 'cream dot rows + wood grain');
  assert.ok(BOOMERANG_FS.includes('spec') && BOOMERANG_FS.includes('fres'), 'glossy varnish specular + fresnel');
});

// ---------------------------------------------------------- projectile ------
test('ProjectileSystem boomerang loops, spins, returns to the thrower (caught), hits each target once, splats on the floor', () => {
  // full closed loop, no targets
  const ps = new ProjectileSystem({ rng: createRng(11) });
  const origin = [0, 1.6, 0.1];
  const b = ps.spawnBoomerang(origin[0], origin[1], origin[2], [0, 0, -1], { spin: 0, spinRate: 16 });
  assert.equal(b.kind, 'boomerang');
  assert.ok(Math.abs(b.sx - 1) < 1e-9 && Math.abs(b.sz) < 1e-9, 'lateral axis is +X (right) for a -Z throw');
  assert.ok(Math.abs(b.uy - 1) < 1e-9, 'hop axis is +Y');
  assert.equal(b.range, BOOMERANG_RANGE);
  assert.equal(b.flightTime, BOOMERANG_FLIGHT_TIME);
  let caught = 0, catchPos = null, prevSpin = b.spin;
  const checkpoints = {};
  for (let i = 1; i <= 264; i++) {
    ps.update(DT, {
      planets: [], powerups: [], ships: [], roomMap: null, floorY: 0,
      onBoomerangCatch: (bo, pos) => { caught++; catchPos = pos; },
    });
    if (i < 264) {
      assert.ok(b.spin > prevSpin, 'spins continuously');
      prevSpin = b.spin;
      assert.ok(Math.abs(b.t - i / 264) < 1e-9, 'normalised loop time progresses');
    }
    if (i === 66 || i === 132 || i === 198) {
      const p = loopPoint(origin, i / 264);
      checkpoints[i] = { x: b.x, y: b.y, z: b.z };
      assert.ok(Math.abs(b.x - p[0]) < 1e-4, `t=${i / 264}: x matches loop`);
      assert.ok(Math.abs(b.y - p[1]) < 1e-4, `t=${i / 264}: y matches hop`);
      assert.ok(Math.abs(b.z - p[2]) < 1e-4, `t=${i / 264}: z matches forward`);
    }
  }
  assert.equal(ps.boomerangs.length, 0, 'boomerang removed after completing the loop');
  assert.equal(caught, 1, 'onBoomerangCatch called exactly once');
  assert.deepEqual(catchPos, origin, 'caught back at the throw origin');
  assert.ok(checkpoints[66].x > 1.3, 'quarter loop swings ~1.3 m to the right');
  assert.ok(checkpoints[198].x < -1.3, 'three-quarter loop swings ~1.3 m to the left');
  assert.ok(checkpoints[132].z < origin[2] - 2.39, 'half loop reaches the far point (~2.4 m forward)');
  assert.ok(checkpoints[132].y > origin[1] + 0.05, 'mid-flight hop lifts it slightly');

  // hits two planets on the outbound and return legs, each only once
  const ps2 = new ProjectileSystem({ rng: createRng(12) });
  const P1 = { id: 1, x: origin[0] + 1.32, y: origin[1] + BOOMERANG_HOP * Math.SQRT1_2, z: origin[2] - BOOMERANG_RANGE * Math.SQRT1_2, boundR: 0.22 };
  const P2 = { id: 2, x: origin[0] - 1.32, y: origin[1] + BOOMERANG_HOP * Math.SQRT1_2, z: origin[2] - BOOMERANG_RANGE * Math.SQRT1_2, boundR: 0.22 };
  const hits = [];
  let caught2 = 0;
  ps2.spawnBoomerang(origin[0], origin[1], origin[2], [0, 0, -1]);
  for (let i = 0; i < 400 && ps2.boomerangs.length > 0; i++) {
    ps2.update(DT, {
      planets: [P1, P2], powerups: [], ships: [], roomMap: null, floorY: 0,
      onBoomerangHit: (bo, target, kind, hp, dir) => hits.push({ target, kind, hp, dir, t: bo.t }),
      onBoomerangCatch: () => { caught2++; },
    });
  }
  assert.equal(ps2.boomerangs.length, 0);
  assert.equal(caught2, 1, 'still returns and is caught after hitting targets');
  assert.equal(hits.length, 2, 'two planets hit in one throw');
  assert.equal(hits[0].target, P1, 'outbound leg hits the right-side planet first');
  assert.equal(hits[0].kind, 'planet');
  assert.ok(hits[0].t > 0.18 && hits[0].t < 0.3, `outbound hit near t=0.25 (${hits[0].t.toFixed(3)})`);
  assert.equal(hits[1].target, P2, 'return leg hits the left-side planet');
  assert.ok(hits[1].t > 0.65 && hits[1].t < 0.82, `return hit near t=0.75 (${hits[1].t.toFixed(3)})`);
  for (const h of hits) {
    assert.ok(Math.abs(Math.hypot(h.dir[0], h.dir[1], h.dir[2]) - 1) < 1e-6, 'impact direction unit vector');
    assert.ok(Array.isArray(h.hp) && h.hp.length === 3);
  }
  assert.ok(hits[0].dir[1] >= 0 && hits[1].dir[1] <= 0.01, 'upward-ish outbound, downward-ish return tangent');

  // ship hit on the outbound leg
  const ps3 = new ProjectileSystem({ rng: createRng(13) });
  const ship = { id: 9, x: P1.x, y: P1.y, z: P1.z, boundR: 0.3 };
  const shipHits = [];
  ps3.spawnBoomerang(origin[0], origin[1], origin[2], [0, 0, -1]);
  for (let i = 0; i < 400 && ps3.boomerangs.length > 0; i++) {
    ps3.update(DT, {
      planets: [], powerups: [], ships: [ship], roomMap: null, floorY: 0,
      onBoomerangHit: (bo, target, kind) => shipHits.push({ target, kind }),
    });
  }
  assert.equal(shipHits.length, 1);
  assert.equal(shipHits[0].target, ship);
  assert.equal(shipHits[0].kind, 'ship');

  // flying into the real floor ends the loop with a floor splat (no catch)
  const ps4 = new ProjectileSystem({ rng: createRng(14) });
  const splats = [];
  let caught4 = 0;
  const dn = [0, -0.75, -0.66];
  const dl = Math.hypot(dn[0], dn[1], dn[2]);
  ps4.spawnBoomerang(0, 0.5, 0.1, [dn[0] / dl, dn[1] / dl, dn[2] / dl]);
  for (let i = 0; i < 400 && ps4.boomerangs.length > 0; i++) {
    ps4.update(DT, {
      planets: [], powerups: [], ships: [], roomMap: null, floorY: 0,
      onBoomerangSplat: (bo, hp, kind) => splats.push({ hp, kind }),
      onBoomerangCatch: () => { caught4++; },
    });
  }
  assert.equal(ps4.boomerangs.length, 0);
  assert.equal(splats.length, 1);
  assert.equal(splats[0].kind, 'floor');
  assert.ok(splats[0].hp[1] >= 0 && splats[0].hp[1] < 0.05, 'floor splat just above the real floor');
  assert.equal(caught4, 0, 'floor hit ends the flight before the catch');

  // pool cap + clear()
  for (let i = 0; i < 12; i++) ps.spawnBoomerang(origin[0], origin[1], origin[2], [0, 0, -1]);
  assert.equal(ps.boomerangs.length, BOOMERANG_MAX, `pool capped at ${BOOMERANG_MAX}`);
  ps.clear();
  assert.equal(ps.boomerangs.length, 0, 'clear() empties boomerangs');
});

// ---------------------------------------------------------- full game -------
test('firing the Boomerang: spins along the loop, damages each planet hit once, destroys ships, returns and is caught; harmless to score unless destroyed', () => {
  const { game, effects, audio, debris, explosions } = makeGame(121);
  game.reset();
  game.setStars([]);
  const p1Pos = loopPoint(FIRE_ORIGIN, 0.25);
  const p2Pos = loopPoint(FIRE_ORIGIN, 0.75);
  const P1 = addPlanet(game, p1Pos[0], p1Pos[1], p1Pos[2], 0.22);
  const P2 = addPlanet(game, p2Pos[0], p2Pos[1], p2Pos[2], 0.22);
  const C = addPlanet(game, 0, 2.0, -3.2, 0.2); // out of the loop
  game.setWeapon('boomerang');
  assert.equal(game.weapon.ammo, 3);
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'boomerang');
  assert.equal(info.name, 'Boomerang');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 3);

  // fire
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'boomerang');
  assert.equal(game.weapon.ammo, 2, 'one boomerang per throw');
  assert.equal(audio.boom, 1, 'boomerang whirr/whoosh plays');
  assert.equal(audio.shoots, 0, 'not the blaster');
  assert.equal(game.projectiles.boomerangs.length, 1, 'one boomerang in flight');
  const b = game.projectiles.boomerangs[0];
  assert.ok(Math.abs(b.ox - FIRE_ORIGIN[0]) < 1e-9 && Math.abs(b.oy - FIRE_ORIGIN[1]) < 1e-9 && Math.abs(b.oz - FIRE_ORIGIN[2]) < 1e-9, 'thrown from in front of the player');
  assert.equal(P1.hp, PLANET_HP);
  assert.equal(P2.hp, PLANET_HP);

  // step the whole loop
  let steps = 0, maxRight = -Infinity, maxLeft = Infinity, maxFwd = 0, minSpin = b.spin, maxSpin = b.spin;
  let hit1At = -1, hit2At = -1;
  const dt = 1 / 120;
  for (let i = 0; i < 400 && game.projectiles.boomerangs.length > 0; i++) {
    game.update(dt, CTX);
    steps++;
    const q = game.projectiles.boomerangs[0];
    if (q) {
      maxRight = Math.max(maxRight, q.x - FIRE_ORIGIN[0]);
      maxLeft = Math.min(maxLeft, q.x - FIRE_ORIGIN[0]);
      maxFwd = Math.max(maxFwd, FIRE_ORIGIN[2] - q.z);
      maxSpin = Math.max(maxSpin, q.spin);
      if (hit1At < 0 && P1.hp < PLANET_HP) hit1At = steps * dt;
      if (hit2At < 0 && P2.hp < PLANET_HP) hit2At = steps * dt;
    }
  }
  assert.equal(game.projectiles.boomerangs.length, 0, 'boomerang returned and was caught');
  assert.ok(Math.abs(steps * dt - BOOMERANG_FLIGHT_TIME) < 0.03, `complete loop took ~${BOOMERANG_FLIGHT_TIME} s (${(steps * dt).toFixed(3)})`);
  assert.ok(maxRight > 1.0, `curved out to the right (${maxRight.toFixed(2)} m)`);
  assert.ok(maxLeft < -1.0, `returned around the left side (${maxLeft.toFixed(2)} m)`);
  assert.ok(maxFwd > 2.2, `reached the far point of the loop (${maxFwd.toFixed(2)} m)`);
  assert.ok(maxSpin > minSpin + 30, 'spins fast throughout the loop');
  assert.equal(hit1At > 0.3 && hit1At < 0.8, true, `right-side planet hit outbound (~${hit1At.toFixed(2)} s)`);
  assert.equal(hit2At > 1.3 && hit2At < 1.85, true, `left-side planet hit on the way back (~${hit2At.toFixed(2)} s)`);
  // each planet took exactly 1 damage (3 -> 2 HP), survived, no score/debris
  assert.equal(P1.hp, PLANET_HP - BOOMERANG_DAMAGE, 'P1 took 1 damage');
  assert.equal(P2.hp, PLANET_HP - BOOMERANG_DAMAGE, 'P2 took 1 damage');
  assert.equal(game.planets.includes(P1), true);
  assert.equal(game.planets.includes(P2), true);
  assert.equal(C.hp, PLANET_HP, 'planet outside the loop untouched');
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(debris.shipCalls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(audio.hits, 2, 'two impact ticks for the two surviving planet hits');
  assert.equal(audio.catches, 1, 'caught on return with a chime');
  assert.ok(effects.particles.length > 0, 'catch sparkle burst spawned');
  assert.equal(game.weapon.type, 'boomerang', 'still holds the boomerang (2 ammo left)');

  // second throw with a nearly-destroyed planet: destroying it awards score + debris, boomerang still returns
  game.reset();
  game.setStars([]);
  const Q1 = addPlanet(game, p1Pos[0], p1Pos[1], p1Pos[2], 0.22);
  const Q2 = addPlanet(game, p2Pos[0], p2Pos[1], p2Pos[2], 0.22);
  Q1.hp = 1; // one hit from destruction
  const catchesBefore = audio.catches;
  game.setWeapon('boomerang');
  game.fire(RAY, 'test');
  for (let i = 0; i < 400 && game.projectiles.boomerangs.length > 0; i++) game.update(dt, CTX);
  assert.equal(game.projectiles.boomerangs.length, 0);
  assert.equal(game.planets.includes(Q1), false, 'Q1 destroyed by the boomerang');
  assert.equal(game.destroyed, 1);
  assert.equal(game.score, PLANET_SCORE, '+100 for the destroyed planet');
  assert.equal(debris.calls.length, 1, 'Voronoi debris spawned');
  assert.equal(audio.explosions, 1, 'explosion sound for the destroyed planet');
  assert.equal(Q2.hp, PLANET_HP - BOOMERANG_DAMAGE, 'Q2 still takes its 1 damage on the return leg');
  assert.equal(audio.catches, catchesBefore + 1, 'boomerang still comes back and is caught');
});

test('Boomerang hits an outbound spaceship, splits on the floor when aimed down, and cycles after 3 throws; reset clears it', () => {
  const { game, audio, debris } = makeGame(123);
  game.reset();
  game.setStars([]);
  const shipPos = loopPoint(FIRE_ORIGIN, 0.25);
  const ship = addShip(game, shipPos[0], shipPos[1], shipPos[2]);
  game.setWeapon('boomerang');
  game.fire(RAY, 'test');
  for (let i = 0; i < 400 && game.projectiles.boomerangs.length > 0; i++) game.update(DT, CTX);
  assert.equal(game.projectiles.boomerangs.length, 0);
  assert.equal(game.ships.includes(ship), false, 'spaceship destroyed by the outbound boomerang');
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, SHIP_SCORE, '+150 for the ship');
  assert.equal(debris.shipCalls.length, 1, 'blocky ship debris');
  assert.ok(audio.explosions >= 1, 'ship explosion sound');
  assert.equal(audio.catches, 1, 'boomerang still returns and is caught after destroying the ship');

  // 3 throws -> back to blaster; another boomerang lands after the fourth
  game.reset();
  game.setStars([]);
  game.setWeapon('boomerang');
  game.fire(RAY, 'test');
  game.fire(RAY, 'test');
  assert.equal(game.weapon.type, 'boomerang');
  assert.equal(game.weapon.ammo, 1);
  game.fire(RAY, 'test');
  assert.equal(game.weapon.type, 'blaster', 'after 3 boomerangs reverts to blaster');
  assert.equal(game.weapon.ammo, Infinity);
  assert.equal(game.projectiles.boomerangs.length, 3, 'three boomerangs in flight');
  assert.equal(audio.boom, 4, 'one extra throw earlier + three just now? (reset does not reset audio counters)');

  // aim down at the floor: ends with a floor clatter, no catch, harmless
  game.reset();
  game.setStars([]);
  const beforeCatch = audio.catches;
  const beforeHits = audio.hits;
  game.setWeapon('boomerang');
  const dn = [0, -0.75, -0.66];
  const dl = Math.hypot(dn[0], dn[1], dn[2]);
  game.fire({ origin: HEAD.slice(), dir: [dn[0] / dl, dn[1] / dl, dn[2] / dl] }, 'test');
  for (let i = 0; i < 400 && game.projectiles.boomerangs.length > 0; i++) game.update(DT, CTX);
  assert.equal(game.projectiles.boomerangs.length, 0, 'boomerang ended on the floor');
  assert.equal(audio.hits, beforeHits + 1, 'wooden floor clatter');
  assert.equal(audio.catches, beforeCatch, 'no catch after a floor splat');
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);

  // reset clears in-flight boomerangs
  game.reset();
  game.setStars([]);
  game.setWeapon('boomerang');
  game.fire(RAY, 'test');
  assert.equal(game.projectiles.boomerangs.length, 1);
  game.reset();
  assert.equal(game.projectiles.boomerangs.length, 0, 'reset clears boomerangs');
  assert.equal(game.weapon.type, 'blaster');
});

// ------------------------------------------------------------- audio --------
test('AudioFx.boomerang (whirring throw) and AudioFx.boomerangCatch (wooden tok + chime) synthesize safely', () => {
  const fx = new AudioFx();
  assert.equal(fx.boomerang(), undefined, 'safe no-op without an audio context');
  assert.equal(fx.boomerangCatch(), undefined, 'safe no-op without an audio context');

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

  fx.boomerang();
  assert.equal(started.filter((k) => k === 'osc').length, 1, 'whirr oscillator');
  assert.equal(started.filter((k) => k === 'noise').length, 1, 'whoosh noise');
  started.length = 0;
  fx.boomerangCatch();
  assert.equal(started.filter((k) => k === 'osc').length, 2, 'wooden tok + chime');
  assert.equal(started.filter((k) => k === 'noise').length, 0);
  started.length = 0;
  fx.muted = true;
  fx.boomerang();
  fx.boomerangCatch();
  assert.equal(started.length, 0, 'muted = silent');
});

// -------------------------------------------------------------- wiring ------
test('scene renders the 3D boomerang with spin/bank; main passes boomerangs in both views; landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildBoomerang'), 'boomerang mesh imported');
  assert.ok(scene.includes('BOOMERANG_VS') && scene.includes('BOOMERANG_FS'), 'boomerang shaders imported');
  assert.ok(scene.includes("createProgram(gl, BOOMERANG_VS, BOOMERANG_FS, 'boomerang')"), 'boomerang program compiled');
  assert.ok(scene.includes('this.boomerangVao') && scene.includes('this.boomerangCount') && scene.includes('boomerangModelMatrix'), 'boomerang VAO + model matrix');
  assert.ok(scene.includes('boomerangs,') && scene.includes('for (const b of boomerangs)') && scene.includes("m4rotY(b.spin || 0)"), 'renderView draws spinning boomerangs');
  assert.ok(scene.includes('m4rotZ(bank)'), 'boomerang banks into the loop');
  const main = read('src/main.js');
  assert.equal(main.split('boomerangs: game.projectiles.boomerangs').length - 1, 2, 'both views receive boomerangs');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'boomerang') return this.fireBoomerang("));
  assert.ok(game.includes('fireBoomerang(') && game.includes('onBoomerangHit') && game.includes('onBoomerangCatch') && game.includes('onBoomerangSplat'));
  const proj = read('src/projectiles.js');
  assert.ok(proj.includes('spawnBoomerang(') && proj.includes('updateBoomerangs(') && proj.includes('this.boomerangs'));
  const audio = read('src/audio.js');
  assert.ok(audio.includes('boomerang()') && audio.includes('boomerangCatch()') && audio.includes("boomerang: 'audio/voice/boomerang.wav'"));
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('BOOMERANG_VS') && shaderCheck.includes('BOOMERANG_FS') && shaderCheck.includes("check('boomerang-spin'"));
  const html = read('index.html');
  assert.ok(/painted wooden boomerang/.test(html) && /returning painted boomerang/.test(html) && /156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page mentions the boomerang + 25 weapons');
  const readme = read('README.md');
  assert.ok(readme.includes('Boomerang'), 'README documents the Boomerang');
  assert.ok(read('package.json').includes('node tests/boomerang.test.mjs'), 'test script runs the Boomerang tests');
});

console.log(`\n${passed} Boomerang tests passed.`);
