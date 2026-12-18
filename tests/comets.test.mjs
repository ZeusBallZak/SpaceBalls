// Ambient flying comets tests: `node tests/comets.test.mjs`
import assert from 'node:assert/strict';
import { createRng } from '../src/rng.js';
import {
  CometSystem,
  COMET_FIRST_DELAY,
  COMET_INTERVAL_MIN,
  COMET_INTERVAL_MAX,
  MAX_COMETS,
  COMET_SPEED_MIN,
  COMET_SPEED_MAX,
  COMET_TRAIL_LIFE,
  COMET_TRAIL_WIDTH,
  COMET_HALF_PATH,
  COMET_HEAD_CLEARANCE,
  COMET_MAP_CLEARANCE,
  COMET_COLORS,
} from '../src/comets.js';
import { Game, WEAPONS } from '../src/game.js';
import { SHIP_TYPES, SHIP_TRAIL_LIFE, shipLocalToWorld } from '../src/ships.js';
import { RoomMap } from '../src/room-map.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

const HEAD = [0, 1.6, 0.4];
const VIEW_BOUNDS = { minX: -1.3, maxX: 1.3, minY: 0.8, maxY: 2.1, minZ: -2.55, maxZ: -1.15 };

function pointLineDistance(p, o, d) {
  const v = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
  const t = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
  return Math.hypot(v[0] - d[0] * t, v[1] - d[1] * t, v[2] - d[2] * t);
}

// ------------------------------------------------------------ spawning ------

test('comets spawn on a timer, fly a straight crossing path through the region and despawn after it', () => {
  const cs = new CometSystem({ rng: createRng(1234) });
  const ctx = { headPos: HEAD, floorY: 0, roomMap: null, bounds: VIEW_BOUNDS };
  const dt = 1 / 60;

  // nothing before the first delay
  for (let t = 0; t < COMET_FIRST_DELAY - 0.05; t += dt) cs.update(dt, ctx);
  assert.equal(cs.comets.length, 0, 'no comet before COMET_FIRST_DELAY');
  for (let i = 0; i < 6; i++) cs.update(dt, ctx);
  assert.equal(cs.comets.length, 1, 'first comet appears after the delay');
  assert.equal(cs.spawned, 1);

  const c = cs.comets[0];
  // crossing point lies inside the requested region
  assert.ok(c.targetX >= VIEW_BOUNDS.minX && c.targetX <= VIEW_BOUNDS.maxX);
  assert.ok(c.targetY >= VIEW_BOUNDS.minY && c.targetY <= VIEW_BOUNDS.maxY);
  assert.ok(c.targetZ >= VIEW_BOUNDS.minZ && c.targetZ <= VIEW_BOUNDS.maxZ);
  // unit direction, speed and velocity agree
  assert.ok(Math.abs(Math.hypot(c.dx, c.dy, c.dz) - 1) < 1e-9);
  assert.ok(c.speed >= COMET_SPEED_MIN && c.speed <= COMET_SPEED_MAX);
  assert.ok(Math.abs(c.vx - c.dx * c.speed) < 1e-9 && Math.abs(c.vy - c.dy * c.speed) < 1e-9 && Math.abs(c.vz - c.dz * c.speed) < 1e-9);
  // starts half a path before the crossing point and lives for the full crossing
  const half = c.totalLen / 2;
  assert.ok(half >= COMET_HALF_PATH * 0.85 - 1e-9 && half <= COMET_HALF_PATH * 1.2 + 1e-9, `half path ${half}`);
  // the oldest trail point is where it spawned: half a path before the crossing point
  const startPt = c.trail[c.trail.length - 1];
  assert.ok(Math.abs(startPt.x - (c.targetX - c.dx * half)) < 1e-9, 'spawn x');
  assert.ok(Math.abs(startPt.y - (c.targetY - c.dy * half)) < 1e-9, 'spawn y');
  assert.ok(Math.abs(startPt.z - (c.targetZ - c.dz * half)) < 1e-9, 'spawn z');
  assert.ok(Math.abs(c.life - c.totalLen / c.speed) < 1e-9);
  // styling fields
  assert.ok(COMET_COLORS.some((col) => col[0] === c.color[0] && col[1] === c.color[1] && col[2] === c.color[2]), 'colour from palette');
  assert.ok(c.width >= COMET_TRAIL_WIDTH * 0.85 - 1e-9 && c.width <= COMET_TRAIL_WIDTH * 1.25 + 1e-9);
  assert.ok(c.trail.length >= 1 && Math.abs(c.trail[0].x - c.x) < 1e-9 && c.trail[0].age === 0);
  assert.equal(c.seed >= 0 && c.seed <= 50, true);

  // watch it cross: it moves exactly along its velocity and is culled once
  // it has travelled its full crossing length (~life seconds)
  const firstId = c.id;
  const remaining = c.life - c.age; // it has already been flying a few frames
  let elapsed = 0;
  let maxSeenTravelled = 0;
  while (cs.comets.some((x) => x.id === firstId) && elapsed < 12) {
    cs.update(dt, ctx);
    elapsed += dt;
    const cur = cs.comets.find((x) => x.id === firstId);
    if (cur) maxSeenTravelled = Math.max(maxSeenTravelled, cur.travelled);
  }
  assert.ok(!cs.comets.some((x) => x.id === firstId), 'comet removed after crossing');
  assert.ok(Math.abs(elapsed - remaining) < 3 * dt, `remaining lifetime ${elapsed.toFixed(2)} s vs ${remaining.toFixed(2)} s`);
  assert.ok(maxSeenTravelled <= c.totalLen + 1e-6);

  // long run: at most MAX_COMETS active and spawns are spaced by the interval
  const cs2 = new CometSystem({ rng: createRng(4321) });
  const seen = new Map();
  const spawnTimes = [];
  let maxActive = 0;
  let t = 0;
  let prevIds = new Set();
  while (t < 60) {
    cs2.update(dt, ctx);
    t += dt;
    maxActive = Math.max(maxActive, cs2.comets.length);
    for (const x of cs2.comets) {
      if (!prevIds.has(x.id)) {
        seen.set(x.id, t);
        spawnTimes.push(t);
      }
    }
    prevIds = new Set(cs2.comets.map((x) => x.id));
  }
  assert.ok(maxActive <= MAX_COMETS, `at most ${MAX_COMETS} comets at once (saw ${maxActive})`);
  assert.ok(maxActive >= 1, 'comets keep appearing');
  assert.ok(spawnTimes.length >= 5, `several comets in a minute (${spawnTimes.length})`);
  // hard cap: two active comets block a third spawn until one leaves
  const csCap = new CometSystem({ rng: createRng(11) });
  assert.equal(csCap.spawn(ctx), true);
  assert.equal(csCap.spawn(ctx), true);
  assert.equal(csCap.comets.length, MAX_COMETS);
  assert.equal(csCap.spawn(ctx), false, 'no third comet while the cap is reached');
  csCap.spawnTimer = 0;
  csCap.update(dt, ctx);
  assert.equal(csCap.comets.length, MAX_COMETS, 'timer cannot exceed the cap');
  for (let i = 1; i < spawnTimes.length; i++) {
    const gap = spawnTimes[i] - spawnTimes[i - 1];
    assert.ok(gap >= COMET_INTERVAL_MIN - 2 * dt, `spawn gap ${gap.toFixed(2)} s < ${COMET_INTERVAL_MIN} s`);
    assert.ok(gap <= COMET_INTERVAL_MAX + 1.5, `spawn gap ${gap.toFixed(2)} s too long`);
  }
  console.log(`      ${spawnTimes.length} comets in 60 s, max active ${maxActive}, gaps ${(spawnTimes[1] - spawnTimes[0]).toFixed(1)}–${Math.max(...spawnTimes.slice(1).map((v, i) => v - spawnTimes[i])).toFixed(1)} s`);
});

test('comets never fly through the viewer and prefer observed free air in mapped rooms', () => {
  // --- never closer than COMET_HEAD_CLEARANCE to the viewer
  let checked = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const cs = new CometSystem({ rng: createRng(seed * 131) });
    for (let k = 0; k < 2; k++) {
      const ok = cs.spawn({ headPos: HEAD, floorY: 0, roomMap: null, bounds: VIEW_BOUNDS });
      if (!ok) continue;
      const c = cs.comets[cs.comets.length - 1];
      const d = pointLineDistance(HEAD, [c.targetX, c.targetY, c.targetZ], [c.dx, c.dy, c.dz]);
      assert.ok(d >= COMET_HEAD_CLEARANCE - 1e-9, `comet path passes ${d.toFixed(2)} m from the viewer`);
      checked++;
    }
  }
  assert.ok(checked > 40, `checked ${checked} comet paths`);

  // --- mapped room: crossing point must be observed free air when possible
  const room = new RoomMap({ floorY: 0 });
  const v = room.voxel;
  // observed free air covering the requested crossing region (so the comet's
  // crossing point can satisfy the clearance test anywhere in the middle)
  const x0 = VIEW_BOUNDS.minX - 0.12, x1 = VIEW_BOUNDS.maxX + 0.12;
  const y0 = VIEW_BOUNDS.minY - 0.12, y1 = VIEW_BOUNDS.maxY + 0.12;
  const z0 = VIEW_BOUNDS.minZ - 0.12, z1 = VIEW_BOUNDS.maxZ + 0.12;
  for (let iz = Math.floor((z0 - room.oz) / v); iz <= Math.floor((z1 - room.oz) / v); iz++) {
    for (let iy = Math.floor((y0 - room.oy) / v); iy <= Math.floor((y1 - room.oy) / v); iy++) {
      for (let ix = Math.floor((x0 - room.ox) / v); ix <= Math.floor((x1 - room.ox) / v); ix++) {
        const idx = ix + room.nx * (iy + room.ny * iz);
        if (room.state[idx] === 0) {
          room.state[idx] = 1;
          room.freeCount++;
        }
      }
    }
  }
  assert.ok(room.freeCount > 60);
  const cs = new CometSystem({ rng: createRng(9001) });
  const ok = cs.spawn({ headPos: HEAD, floorY: 0, roomMap: room, bounds: VIEW_BOUNDS });
  assert.equal(ok, true);
  const c = cs.comets[0];
  assert.equal(room.isFree(c.targetX, c.targetY, c.targetZ, COMET_MAP_CLEARANCE), true, 'crossing point is observed free air');
  assert.ok(c.targetX >= x0 && c.targetX <= x1 && c.targetY >= y0 && c.targetY <= y1 && c.targetZ >= z0 && c.targetZ <= z1);
  // when the mapped room has no free air in the region, spawning still falls
  // back to the bounds (no comets in an empty/failed scan)
  const empty = new RoomMap({ floorY: 0 });
  const csEmpty = new CometSystem({ rng: createRng(9002) });
  assert.equal(csEmpty.spawn({ headPos: HEAD, floorY: 0, roomMap: empty, bounds: VIEW_BOUNDS }), true, 'fallback to bounds when room map is empty');

  // default bounds around the viewer work when no explicit box is passed
  const cs2 = new CometSystem({ rng: createRng(55) });
  assert.equal(cs2.spawn({ headPos: HEAD, floorY: 0 }), true);
  const d2 = cs2.comets[0];
  assert.ok(d2.targetY > 0.7 && d2.targetY < 2.15);
});

test('reset clears comets and restarts the spawn timer', () => {
  const cs = new CometSystem({ rng: createRng(77) });
  const ctx = { headPos: HEAD, floorY: 0, roomMap: null, bounds: VIEW_BOUNDS };
  cs.spawnTimer = 0;
  cs.update(1 / 60, ctx);
  assert.equal(cs.comets.length, 1);
  cs.reset();
  assert.equal(cs.comets.length, 0);
  assert.equal(cs.spawnTimer, COMET_FIRST_DELAY);
  assert.equal(cs.spawned, 0);
});

// ------------------------------------------------------------- visuals ------

test('comet tails record ageing history points and shed glowing sparkles along the tail', () => {
  const cs = new CometSystem({ rng: createRng(2024) });
  const effects = { particles: [], addParticle(p) { this.particles.push(p); } };
  const ctx = { headPos: HEAD, floorY: 0, roomMap: null, bounds: VIEW_BOUNDS, effects };
  cs.spawnTimer = 0;
  cs.update(1 / 60, ctx);
  assert.equal(cs.comets.length, 1);
  const c = cs.comets[0];
  const sx = c.x, sy = c.y, sz = c.z;

  const dt = 1 / 60;
  for (let i = 0; i < 30; i++) cs.update(dt, ctx); // 0.5 s
  // head point follows the comet exactly
  assert.ok(Math.abs(c.trail[0].x - c.x) < 1e-9 && Math.abs(c.trail[0].y - c.y) < 1e-9 && Math.abs(c.trail[0].z - c.z) < 1e-9);
  assert.equal(c.trail[0].age, 0);
  assert.ok(c.trail.length >= 25, `trail history has ${c.trail.length} points`);
  // ages increase from newest to oldest and nothing is older than trailLife
  for (let i = 1; i < c.trail.length; i++) {
    assert.ok(c.trail[i].age > c.trail[i - 1].age, 'history ages increase');
  }
  assert.ok(c.trail[c.trail.length - 1].age <= c.trailLife + 1e-9);
  assert.ok(c.trailLife === COMET_TRAIL_LIFE);
  // the tail extends behind the comet along its direction of travel
  const move = Math.hypot(c.x - sx, c.y - sy, c.z - sz);
  assert.ok(Math.abs(move - c.speed * 0.5) < 1e-6, `comet moved ${move.toFixed(3)} m in 0.5 s`);
  const tail = c.trail[c.trail.length - 1];
  const behind = (tail.x - c.x) * c.dx + (tail.y - c.y) * c.dy + (tail.z - c.z) * c.dz;
  assert.ok(behind < -0.05, `oldest tail point lies behind the comet (${behind.toFixed(3)} m)`);

  // sparkles emitted along the tail with valid glowing-particle fields
  assert.ok(effects.particles.length >= 8, `shed ${effects.particles.length} sparkles in 0.5 s`);
  const tailLen = c.speed * c.trailLife;
  for (const p of effects.particles) {
    assert.ok(Number.isFinite(p.x + p.y + p.z + p.vx + p.vy + p.vz + p.life + p.maxLife + p.size));
    assert.ok(p.life > 0 && p.life <= 0.85 && p.maxLife === p.life);
    assert.ok(p.a > 0.5 && p.a <= 1);
    assert.ok(p.r >= 0 && p.r <= 1 && p.g >= 0 && p.g <= 1 && p.b >= 0 && p.b <= 1);
    assert.ok(p.size > 0.005 && p.size < 0.06);
    // sparkles are shed within / just behind the tail
    const back = (p.x - c.x) * c.dx + (p.y - c.y) * c.dy + (p.z - c.z) * c.dz;
    assert.ok(back <= 0.1 && back > -(tailLen + 1.0), `sparkle position along tail ${back.toFixed(2)} m`);
  }

  // history keeps pruning: after another second every point is within trailLife
  for (let i = 0; i < 60; i++) cs.update(dt, ctx);
  assert.ok(c.trail.length <= 160);
  assert.ok(c.trail[c.trail.length - 1].age <= c.trailLife + 1e-9);
  assert.ok(c.trail.length < 80, `old samples pruned (${c.trail.length} points)`);
});

// ----------------------------------------------------- cannot be shot ------

function makeGame(seed = 1) {
  const rng = createRng(seed);
  const effects = {
    particles: [],
    beams: [],
    bursts: 0,
    reset() { this.particles.length = 0; this.beams.length = 0; },
    spawnExplosion() {},
    spawnDust() {},
    spawnColorBurst() { this.bursts++; },
    addBeam() {},
    addParticle(p) { this.particles.push(p); },
    update() {},
  };
  const audio = {
    shots: 0, explosions: 0, pickups: 0, missiles: 0, hits: 0, miniguns: 0, shotguns: 0,
    shoot() { this.shots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
    missile() { this.missiles++; },
    hit() { this.hits++; },
    minigun() { this.miniguns++; },
    shotgun() { this.shotguns++; },
  };
  const debris = { chunks: [], calls: [], clear() { this.calls.length = 0; }, shatter(p, d, o) { this.calls.push({ p, d, o }); }, shatterShip() {} };
  const explosions = { sprites: [], calls: [], clear() { this.calls.length = 0; }, spawn(pos, opts) { this.calls.push({ pos, opts }); } };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

const placement = {
  floorY: 0,
  roomMap: null,
  hitCandidates: [],
  bounds: { minX: -1.2, maxX: 1.2, minY: 0.9, maxY: 2.1, minZ: -3.4, maxZ: -1.5 },
  samplePoint: (r) => [r.range(-1.2, 1.2), r.range(0.9, 2.1), r.range(-3.4, -1.5)],
};
const RAY_FORWARD = { origin: HEAD.slice(), dir: [0, 0, -1] };

function addPlanet(game, x, y, z) {
  const p = game.createPlanet([x, y, z]);
  p.spawnTime = -100;
  p.scaleMul = 1;
  game.planets.push(p);
  return p;
}

test('comets are pure scenery: blaster, shotgun, machine gun, homing missiles and annihilator cannot shoot or destroy them', () => {
  const { game, effects, explosions } = makeGame(321);
  game.reset();
  game.setStars([]);
  game.powerupTimer = 1e9;
  game.shipTimer = 1e9;
  game.planets.length = 0;
  game.pendingSpawns = 0;
  game.maxPlanets = 0;

  // a comet whose crossing point sits right on the aim line 1.8 m ahead
  const cs = new CometSystem({ rng: createRng(808) });
  const onLine = { minX: 0, maxX: 0, minY: 1.6, maxY: 1.6, minZ: -1.8, maxZ: -1.8 };
  assert.equal(cs.spawn({ headPos: HEAD, floorY: 0, roomMap: null, bounds: onLine }), true);
  const comet = cs.comets[0];
  assert.ok(Math.abs(comet.targetX) < 1e-9 && Math.abs(comet.targetY - 1.6) < 1e-9 && Math.abs(comet.targetZ + 1.8) < 1e-9);
  const ctx = { headPos: HEAD, floorY: 0, roomMap: null, bounds: onLine, effects };
  const stepAll = (seconds) => {
    const dt = 1 / 60;
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      game.update(dt, { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: false });
      cs.update(dt, ctx);
      effects.update(dt);
    }
  };

  // raycasts / homing target selection do not see comets
  assert.equal(game.raycast(HEAD, [0, 0, -1]), null, 'blaster raycast ignores comets');
  assert.equal(game.raycastPowerup(HEAD, [0, 0, -1]), null);
  assert.equal(game.raycastShip(HEAD, [0, 0, -1]), null);
  assert.equal(game.pickHomingTarget(HEAD, [0, 0, -1]), null, 'homing targeting ignores comets');

  // blaster aimed straight through the comet passes through it
  const r0 = game.fire(RAY_FORWARD, 'test');
  assert.equal(r0.hit, false);
  assert.equal(game.score, 0);
  stepAll(0.2);
  assert.ok(cs.comets.includes(comet), 'comet survives a blaster shot through its position');

  // every powerup weapon: comet survives being fired at / flown through,
  // nothing is scored or destroyed on its account
  for (const type of ['shotgun', 'machinegun', 'homing', 'annihilator']) {
    game.setWeapon(type);
    const res = game.fire(RAY_FORWARD, 'test');
    assert.equal(res.weapon, type);
    if (type === 'shotgun') assert.equal(res.hit, undefined, 'shotgun pellets do not report hitting the comet');
    if (type === 'homing') assert.equal(res.hasTarget, false, 'homing missile finds no target in the comet');
    if (type === 'annihilator') {
      assert.equal(res.hitCount, 0, 'annihilator burst hits nothing (the comet is not a target)');
      assert.equal(res.planetsHit, 0);
      assert.equal(res.shipsHit, 0);
    }
    stepAll(0.35);
    assert.ok(cs.comets.includes(comet), `comet survives the ${type}`);
    assert.equal(game.destroyed, 0, `${type} destroys nothing since the comet is not a target`);
    assert.equal(game.score, 0);
    // (the annihilator always spawns its own shock burst at 0.9 m ahead, so
    // only the other weapons are expected to spawn no explosions at all)
    if (type !== 'annihilator') {
      assert.equal(explosions.calls.length, 0, `${type} triggers no explosion on the comet`);
    } else {
      assert.ok(
        explosions.calls.every((c) => Math.hypot(c.pos[0], c.pos[1] - 1.6, c.pos[2] - (0.4 - 0.9)) < 1e-6),
        'only the annihilator shock burst at 0.9 m ahead, nothing at the comet'
      );
    }
  }
  assert.equal(WEAPONS.annihilator.ammo, 1, 'annihilator still consumed by firing (it ignores comets)');

  // homing missile aimed at a planet behind the comet: the missile destroys
  // the planet while the comet passes by untouched
  game.reset();
  game.setStars([]);
  game.powerupTimer = 1e9;
  game.shipTimer = 1e9;
  const planet = addPlanet(game, 0, 1.6, -2.8);
  game.setWeapon('homing');
  const rH = game.fire(RAY_FORWARD, 'test');
  assert.equal(rH.hasTarget, true);
  assert.equal(game.projectiles.missiles[0].target, planet, 'missile locks the planet, never the comet');
  stepAll(2.2);
  assert.equal(game.destroyed, 1, 'planet behind the comet is destroyed');
  assert.equal(game.score, 100);
  assert.ok(cs.comets.includes(comet), 'comet is untouched by the missile flying through its area');
});

// --------------------------------------------------------- ship trails ------
test('spaceships keep a glowing thruster trail at every engine nozzle', () => {
  assert.ok(SHIP_TRAIL_LIFE >= 0.5 && SHIP_TRAIL_LIFE <= 1.0);
  for (const def of SHIP_TYPES) {
    assert.ok(def.thrusterWidth >= 0.06 && def.thrusterWidth <= 0.18, `${def.id} thruster width ${def.thrusterWidth}`);
  }
  const { game, effects } = makeGame(451);
  game.reset();
  game.setStars([]);
  game.powerupTimer = 1e9;
  game.shipTimer = 1e9;
  const ctxSpawn = { headPos: HEAD, floorY: 0, placement };
  assert.ok(game.spawnShip(ctxSpawn));
  const s = game.ships[game.ships.length - 1];
  s.type = 1; // Bulwark Cruiser: 3 engine nozzles
  s.def = SHIP_TYPES[1];
  s.boundR = s.def.boundR;
  s.trails = s.def.exhaust.map(() => []); // trails are created from the ship type at spawn
  s.startX = s.x = 0;
  s.startY = s.y = 1.6;
  s.startZ = s.z = -1.6;
  s.dx = s.fx = 1;
  s.dy = s.fy = 0;
  s.dz = s.fz = 0;
  s.speed = 0.5;
  s.travelled = 0;
  s.length = 100;
  s.roll = 0;
  s.wobbleAmp = 0;
  s.spawnTime = -100;
  assert.equal(s.trails.length, s.def.exhaust.length, 'one trail per engine nozzle');
  assert.equal(s.trailLife, SHIP_TRAIL_LIFE);

  const dt = 1 / 60;
  for (let i = 0; i < 36; i++) {
    game.update(dt, { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: false });
  }
  assert.equal(game.ships.length, 1);
  for (let e = 0; e < s.trails.length; e++) {
    const trail = s.trails[e];
    assert.ok(trail.length >= 25, `nozzle ${e} recorded ${trail.length} trail points in 0.6 s`);
    // newest point is the current nozzle world position, at age 0
    const np = shipLocalToWorld(s, s.def.exhaust[e][0], s.def.exhaust[e][1], s.def.exhaust[e][2]);
    assert.ok(Math.hypot(trail[0].x - np[0], trail[0].y - np[1], trail[0].z - np[2]) < 1e-6, 'trail head at the nozzle');
    assert.equal(trail[0].age, 0);
    // ages increase, and the tail belongs to where the nozzle was earlier
    for (let k = 1; k < trail.length; k++) assert.ok(trail[k].age > trail[k - 1].age);
    assert.ok(trail[trail.length - 1].age <= SHIP_TRAIL_LIFE + 1e-9, 'history pruned to trailLife');
    const tail = trail[trail.length - 1];
    assert.ok(tail.x < trail[0].x - 0.1, 'trail streams behind the moving ship');
    assert.ok(Math.abs(tail.y - np[1]) < 0.12 && Math.abs(tail.z - np[2]) < 0.12);
  }
  // glowing ember particles are still emitted around the engines
  assert.ok(effects.particles.length > 0, 'engine sparkles emitted');

  // after flying on for > trailLife, no sample is older than trailLife
  for (let i = 0; i < 60; i++) {
    game.update(dt, { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: false });
  }
  for (const trail of s.trails) {
    assert.ok(trail[trail.length - 1].age <= SHIP_TRAIL_LIFE + 1e-9);
    assert.ok(trail.length <= 96);
  }
});

console.log(`\n${passed} comet tests passed.`);
