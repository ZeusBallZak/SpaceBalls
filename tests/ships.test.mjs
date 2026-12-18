// Spaceship enemy class tests: `node tests/ships.test.mjs`
import assert from 'node:assert/strict';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, ANNIHILATOR_SPAWN_PAUSE } from '../src/game.js';
import {
  SHIP_TYPES,
  SHIP_SCORE,
  SHIP_HP,
  SHIP_FIREBALL_SIZE,
  SHIP_EXPLOSION_SCALE,
  SHIP_FIRST_DELAY,
  SHIP_INTERVAL_MIN,
  SHIP_INTERVAL_MAX,
  MAX_SHIPS,
  SHIP_PATH_HALF,
  SHIP_AVOID_RADIUS,
  SHIP_LATERAL_SPEED,
  SHIP_LATERAL_ACCEL,
  SHIP_TURN_RATE,
  SHIP_BANK_MAX,
  shipBasis,
  shipModelMatrix,
  shipLocalToWorld,
} from '../src/ships.js';
import { SHIP_BUILDERS } from '../src/ship-geometry.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

const HEAD = [0, 1.6, 0.4];
const placement = {
  floorY: 0,
  roomMap: null,
  hitCandidates: [],
  bounds: { minX: -1.2, maxX: 1.2, minY: 0.9, maxY: 2.1, minZ: -3.4, maxZ: -1.5 },
  samplePoint: (r) => [r.range(-1.2, 1.2), r.range(0.9, 2.1), r.range(-3.4, -1.5)],
};
const RAY_FORWARD = { origin: HEAD.slice(), dir: [0, 0, -1] };

function makeGame(seed = 1) {
  const rng = createRng(seed);
  const effects = {
    particles: [],
    explosions: [],
    reset() { this.particles.length = 0; },
    spawnExplosion(center, palette, r, scale = 1) { this.explosions.push({ center, palette, scale }); },
    spawnDust() {},
    spawnColorBurst() {},
    addBeam() {},
    addParticle(p) { this.particles.push(p); },
  };
  const audio = { shots: 0, explosions: 0, shoot() { this.shots++; }, explode() { this.explosions++; }, pickup() {}, missile() {}, hit() {} };
  const debris = {
    chunks: [],
    calls: [],
    shipCalls: [],
    clear() {
      this.calls.length = 0;
      this.shipCalls.length = 0;
    },
    shatter(p, d, o) {
      this.calls.push({ p, d, o });
    },
    shatterShip(s, d, o) {
      this.shipCalls.push({ s, d, o });
    },
  };
  const explosions = { sprites: [], calls: [], clear() { this.calls.length = 0; }, spawn(pos, opts) { this.calls.push({ pos, opts }); } };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

function step(game, seconds, opts = {}) {
  const dt = 1 / 60;
  const n = Math.round(seconds / dt);
  const after = opts.after;
  for (let i = 0; i < n; i++) {
    game.update(dt, {
      headPos: HEAD,
      floorY: 0,
      aimRays: opts.aimRays || [],
      placement,
      allowSpawn: opts.allowSpawn !== false,
    });
    if (after) after(i);
  }
}

function addPlanet(game, x, y, z) {
  const p = game.createPlanet([x, y, z]);
  p.spawnTime = -100;
  p.scaleMul = 1;
  game.planets.push(p);
  return p;
}

function addPowerup(game, type, x, y, z) {
  const u = {
    id: ++game.powerupSeq,
    type: type || 'shotgun',
    color: [1.0, 0.58, 0.18],
    x, y, z,
    radius: 0.22,
    boundR: 0.28,
    spin: 0,
    spinSpeed: 1,
    bobPhase: 0,
    bobAmp: 0,
    bobSpeed: 1,
    spawnTime: -100,
    scaleMul: 1,
    highlight: 0,
    age: 0,
    life: 1e9,
  };
  game.powerups.push(u);
  return u;
}

// Spawn a ship through the normal path, then pin it to a known position/heading.
function placeShip(game, type, x, y, z, dir = [1, 0, 0], speed = 0.4) {
  const ctx = { headPos: HEAD, floorY: 0, placement };
  assert.ok(game.spawnShip(ctx));
  const s = game.ships[game.ships.length - 1];
  s.type = type;
  s.def = SHIP_TYPES[type];
  s.boundR = s.def.boundR;
  s.startX = x;
  s.startY = y;
  s.startZ = z;
  s.x = x;
  s.y = y;
  s.z = z;
  const l = Math.hypot(...dir) || 1;
  s.dx = dir[0] / l;
  s.dy = dir[1] / l;
  s.dz = dir[2] / l;
  // keep the tweened heading in sync with the pinned path direction
  s.fx = s.dx;
  s.fy = s.dy;
  s.fz = s.dz;
  s.speed = speed;
  s.travelled = 0;
  s.length = 100;
  s.roll = 0;
  s.wobbleAmp = 0;
  return s;
}

// ----------------------------------------------------------- ship meshes ---
test('three differently shaped spaceship meshes are valid and distinct', () => {
  assert.equal(SHIP_TYPES.length, 3);
  assert.deepEqual(SHIP_TYPES.map((t) => t.id), ['dart', 'cruiser', 'saucer']);
  assert.equal(SHIP_BUILDERS.length, 3);
  const bboxes = [];
  const counts = [];
  for (const build of SHIP_BUILDERS) {
    const g = build();
    assert.ok(g.count > 100, 'mesh should have a decent triangle count');
    assert.equal(g.positions.length, g.count * 3);
    assert.equal(g.normals.length, g.count * 3);
    assert.equal(g.colors.length, g.count * 3);
    assert.equal(g.glows.length, g.count);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    let glowVerts = 0;
    for (let i = 0; i < g.count; i++) {
      const x = g.positions[i * 3], y = g.positions[i * 3 + 1], z = g.positions[i * 3 + 2];
      const nx = g.normals[i * 3], ny = g.normals[i * 3 + 1], nz = g.normals[i * 3 + 2];
      const cr = g.colors[i * 3], cg = g.colors[i * 3 + 1], cb = g.colors[i * 3 + 2];
      assert.ok(Number.isFinite(x + y + z + nx + ny + nz + cr + cg + cb));
      assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-4, 'unit normal');
      assert.ok(cr >= 0 && cr <= 1 && cg >= 0 && cg <= 1 && cb >= 0 && cb <= 1, 'colour range');
      assert.ok(g.glows[i] === 0 || g.glows[i] === 1);
      if (g.glows[i] === 1) glowVerts++;
      min[0] = Math.min(min[0], x); min[1] = Math.min(min[1], y); min[2] = Math.min(min[2], z);
      max[0] = Math.max(max[0], x); max[1] = Math.max(max[1], y); max[2] = Math.max(max[2], z);
    }
    assert.ok(glowVerts > 0, 'engines / lights should be emissive');
    const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    // ships are roughly 0.5 - 0.75 m across and nose points toward -Z
    assert.ok(size[0] > 0.4 && size[0] < 0.85, `width ${size[0]}`);
    assert.ok(size[1] > 0.12 && size[1] < 0.45, `height ${size[1]}`);
    assert.ok(size[2] > 0.4 && size[2] < 0.9, `length ${size[2]}`);
    assert.ok(min[2] < -0.25, 'nose extends toward -Z');
    bboxes.push(size);
    counts.push(g.count);
  }
  // the three silhouettes differ measurably in dimensions and tessellation
  assert.equal(new Set(counts).size, 3, 'different vertex counts');
  for (let i = 0; i < 3; i++) {
    for (let j = i + 1; j < 3; j++) {
      const d = Math.max(
        Math.abs(bboxes[i][0] - bboxes[j][0]),
        Math.abs(bboxes[i][1] - bboxes[j][1]),
        Math.abs(bboxes[i][2] - bboxes[j][2])
      );
      assert.ok(d > 0.02, `ship shapes ${i} and ${j} should differ in size/aspect`);
    }
  }
  // saucer is a wide flat disc; dart is a slim dart
  const saucer = bboxes[2];
  const dart = bboxes[0];
  assert.ok(saucer[0] > 0.6 && saucer[1] < 0.28, 'saucer is wide and flat');
  assert.ok(dart[2] / dart[1] > 2.5, 'dart is long compared to its height');
  const cruiser = bboxes[1];
  assert.ok(cruiser[1] > dart[1], 'cruiser is taller/bulkier than the dart');
});

// --------------------------------------------------------- flight & timing ---
test('ship flight helpers map local nose (-Z) to the flight direction', () => {
  const ship = { dx: 0, dy: 0, dz: -1, roll: 0, x: 1, y: 2, z: 3 };
  const b = shipBasis(ship);
  // right = +X, up = +Y, back = +Z for flight toward -Z
  assert.ok(Math.abs(b.rx - 1) < 1e-6 && Math.abs(b.uy - 1) < 1e-6 && Math.abs(b.bz - 1) < 1e-6);
  const m = shipModelMatrix(ship);
  // local (0,0,-1) -> world flight dir (0,0,-1)
  const wx = m[0] * 0 + m[4] * 0 + m[8] * -1;
  const wy = m[1] * 0 + m[5] * 0 + m[9] * -1;
  const wz = m[2] * 0 + m[6] * 0 + m[10] * -1;
  assert.ok(Math.abs(wx) < 1e-6 && Math.abs(wy) < 1e-6 && Math.abs(wz + 1) < 1e-6);
  const p = shipLocalToWorld(ship, 0, 0, 0.25);
  assert.ok(Math.abs(p[0] - 1) < 1e-6 && Math.abs(p[1] - 2) < 1e-6 && Math.abs(p[2] - 3.25) < 1e-6, 'exhaust sits behind');
});

test('ships slowly enter, cross and exit the room; spawns are spaced 11-16 s with at most 2 active', () => {
  const { game } = makeGame(71);
  game.reset();
  game.setStars([]);
  const spawnTimes = [];
  let lastSpawned = 0;
  let maxActive = 0;
  const firstShips = [];
  const dt = 1 / 30;
  let t = 0;
  const typeOrder = [];
  while (t < 48) {
    game.update(dt, { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: true });
    t += dt;
    maxActive = Math.max(maxActive, game.ships.length);
    if (game.shipsSpawned > lastSpawned) {
      spawnTimes.push(t);
      lastSpawned = game.shipsSpawned;
      const s = game.ships[game.ships.length - 1];
      typeOrder.push(s.type);
      if (firstShips.length < 2) firstShips.push({ id: s.id, speed: s.speed, length: s.length, type: s.type });
    }
  }
  assert.ok(spawnTimes.length >= 3, `expected at least 3 ships, got ${spawnTimes.length}`);
  assert.ok(Math.abs(spawnTimes[0] - SHIP_FIRST_DELAY) < 0.1, `first ship at ${spawnTimes[0]}s`);
  for (let i = 1; i < spawnTimes.length; i++) {
    const gap = spawnTimes[i] - spawnTimes[i - 1];
    assert.ok(gap >= SHIP_INTERVAL_MIN - 1e-6, `gap too short: ${gap}`);
    assert.ok(gap <= SHIP_INTERVAL_MAX + 0.1, `gap too long: ${gap}`);
  }
  assert.ok(maxActive <= MAX_SHIPS, `never more than ${MAX_SHIPS} ships at once (max ${maxActive})`);
  assert.ok(maxActive >= 1);
  // the three ship designs cycle: dart, cruiser, saucer
  assert.deepEqual(typeOrder.slice(0, 3), [0, 1, 2]);

  // Flight: all ships move slowly (<= 0.72 m/s) and leave after crossing the path.
  for (const s of firstShips) {
    assert.ok(s.speed >= 0.3 && s.speed <= 0.72, `slow speed, got ${s.speed}`);
    assert.ok(s.length === SHIP_PATH_HALF * 2, 'path is 6.4 m across the room');
  }
  // no points are awarded for ships simply flying out
  assert.equal(game.shipsDestroyed, 0);
  assert.equal(game.score, 0);
});

test('a ship moves along its path with a small wobble, then flies out and is removed', () => {
  const { game, effects } = makeGame(73);
  game.reset();
  game.setStars([]);
  const s = placeShip(game, 0, 0, 1.6, -2.2, [1, 0, 0], 0.5);
  s.length = 2.0; // shorten the path for the test
  const startX = s.x;
  // watch it fly for 1 s (half a metre)
  step(game, 1.0, { allowSpawn: false });
  assert.ok(game.ships.length === 1);
  const moved = s.x - startX;
  assert.ok(Math.abs(moved - 0.5) < 0.02, `expected ~0.5 m travelled, got ${moved}`);
  assert.ok(effects.particles.length > 0, 'engine exhaust particles emitted');
  // let it finish its 2 m path (4 s total) and exit
  step(game, 3.2, { allowSpawn: false });
  assert.equal(game.ships.length, 0, 'ship exits and is removed');
  assert.equal(game.score, 0);
  assert.equal(game.shipsDestroyed, 0);
});

test('spaceships curve smoothly around a planet in their trajectory, then return to their line', () => {
  const { game } = makeGame(101);
  game.reset();
  game.setStars([]);
  const planet = addPlanet(game, 0, 1.6, -2.0);
  const s = placeShip(game, 0, -2.4, 1.6, -2.0, [1, 0, 0], 0.6);
  s.length = 6.4;
  s.wobbleAmp = 0;
  s.rollAmp = 0;
  s.spawnTime = -100;
  planet.spawnTime = -100;

  const dt = 1 / 60;
  let minDistAlongside = Infinity;
  let minDistOverall = Infinity;
  let maxAbsOffset = 0;
  let maxStepPerFrame = 0;
  let prevHeading = null;
  let maxHeading = 0;
  let offsetAtEnd = null;
  let firstHeading = null;
  let passed = false;
  let samples = 0;
  for (let i = 0; i < 60 * 16 && game.ships.length > 0; i++) {
    game.update(dt, { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: false });
    const cur = game.ships[0];
    if (!cur) break;
    samples++;
    const d = Math.hypot(cur.x - planet.x, cur.y - planet.y, cur.z - planet.z);
    minDistOverall = Math.min(minDistOverall, d);
    if (Math.abs(cur.x - planet.x) < 0.2) minDistAlongside = Math.min(minDistAlongside, d);
    if (cur.x > planet.x + 0.1) passed = true;
    maxAbsOffset = Math.max(maxAbsOffset, Math.abs(cur.offset));
    const heading = Math.atan2(cur.fx, cur.fz);
    if (firstHeading === null) firstHeading = heading;
    maxHeading = Math.max(maxHeading, Math.abs(heading - firstHeading));
    if (prevHeading !== null) maxStepPerFrame = Math.max(maxStepPerFrame, Math.abs(heading - prevHeading));
    prevHeading = heading;
    // once well past the planet + return distance, the ship should be back on the line
    if (cur.travelled > 4.8 && offsetAtEnd === null) offsetAtEnd = Math.abs(cur.offset);
  }
  assert.ok(passed, 'ship flew past the planet');
  assert.ok(samples > 100);
  assert.ok(maxAbsOffset >= 0.8, `ship steered sideways around the planet (max offset ${maxAbsOffset.toFixed(3)} m)`);
  assert.ok(minDistAlongside >= 0.75, `cleared the planet alongside by ${minDistAlongside.toFixed(3)} m (avoid radius ${SHIP_AVOID_RADIUS})`);
  assert.ok(minDistOverall >= 0.75, `never came closer than ${minDistOverall.toFixed(3)} m to the planet`);
  assert.ok(maxHeading > 0.1, `heading curved while steering (${maxHeading.toFixed(3)} rad)`);
  assert.ok(maxStepPerFrame < 0.12, `path is a smooth curve (max heading step/frame ${maxStepPerFrame.toFixed(4)} rad)`);
  assert.ok(offsetAtEnd !== null && offsetAtEnd < 0.25, `returned to the base line after passing (offset ${offsetAtEnd})`);
  assert.equal(planet.hp, 3, 'planet untouched');
  console.log(`      max lateral offset ${maxAbsOffset.toFixed(2)} m, closest alongside ${minDistAlongside.toFixed(2)} m, returned to ${offsetAtEnd.toFixed(3)} m`);
});

test('spaceships steer smoothly around weapon powerup crystals with the same avoidance', () => {
  const { game } = makeGame(301);
  game.reset();
  game.setStars([]);
  game.powerupTimer = 1e9;
  const u = addPowerup(game, 'shotgun', 0, 1.6, -2.0);
  const s = placeShip(game, 0, -2.4, 1.6, -2.0, [1, 0, 0], 0.6);
  s.length = 6.4;
  s.wobbleAmp = 0;
  s.rollAmp = 0;
  s.spawnTime = -100;
  const dt = 1 / 60;
  let minDistAlongside = Infinity;
  let minDistOverall = Infinity;
  let maxAbsOffset = 0;
  let maxHeading = 0;
  let maxStepPerFrame = 0;
  let prevHeading = null;
  let firstHeading = null;
  let offsetAtEnd = null;
  let passed = false;
  for (let i = 0; i < 60 * 16 && game.ships.length > 0; i++) {
    game.update(dt, { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: false });
    const cur = game.ships[0];
    if (!cur) break;
    const d = Math.hypot(cur.x - u.x, cur.y - u.y, cur.z - u.z);
    minDistOverall = Math.min(minDistOverall, d);
    if (Math.abs(cur.x - u.x) < 0.2) minDistAlongside = Math.min(minDistAlongside, d);
    if (cur.x > u.x + 0.1) passed = true;
    maxAbsOffset = Math.max(maxAbsOffset, Math.abs(cur.offset));
    const heading = Math.atan2(cur.fx, cur.fz);
    if (firstHeading === null) firstHeading = heading;
    maxHeading = Math.max(maxHeading, Math.abs(heading - firstHeading));
    if (prevHeading !== null) maxStepPerFrame = Math.max(maxStepPerFrame, Math.abs(heading - prevHeading));
    prevHeading = heading;
    if (cur.travelled > 4.8 && offsetAtEnd === null) offsetAtEnd = Math.abs(cur.offset);
  }
  assert.ok(passed, 'ship flew past the powerup');
  assert.ok(maxAbsOffset >= 0.8, `ship steered sideways around the powerup (max offset ${maxAbsOffset.toFixed(3)} m)`);
  assert.ok(minDistAlongside >= 0.75, `cleared the powerup alongside by ${minDistAlongside.toFixed(3)} m`);
  assert.ok(minDistOverall >= 0.75, `never came closer than ${minDistOverall.toFixed(3)} m to the powerup`);
  assert.ok(maxHeading > 0.1, `heading curved while steering (${maxHeading.toFixed(3)} rad)`);
  assert.ok(maxStepPerFrame < 0.12, `path is a smooth curve (max heading step/frame ${maxStepPerFrame.toFixed(4)} rad)`);
  assert.ok(offsetAtEnd !== null && offsetAtEnd < 0.25, `returned to the base line after passing (offset ${offsetAtEnd})`);
  // the crystal is untouched: ships neither collect nor destroy powerups
  assert.equal(game.powerups.length, 1, 'powerup still on the field');
  assert.equal(game.powerups[0], u);
  assert.equal(game.score, 0);
  console.log(`      powerup avoidance: max offset ${maxAbsOffset.toFixed(2)} m, closest alongside ${minDistAlongside.toFixed(2)} m, returned to ${offsetAtEnd.toFixed(3)} m`);
});

test('spaceships ignore powerups far above or below their flight path', () => {
  const { game } = makeGame(303);
  game.reset();
  game.setStars([]);
  game.powerupTimer = 1e9;
  addPowerup(game, 'homing', 0, 1.6 + 1.8, -2.0); // 1.8 m above the flight path
  const s = placeShip(game, 0, -2.4, 1.6, -2.0, [1, 0, 0], 0.6);
  s.length = 5.0;
  s.wobbleAmp = 0;
  let maxAbsOffset = 0;
  for (let i = 0; i < 60 * 9 && game.ships.length > 0; i++) {
    game.update(1 / 60, { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: false });
    if (game.ships[0]) maxAbsOffset = Math.max(maxAbsOffset, Math.abs(game.ships[0].offset));
  }
  assert.ok(maxAbsOffset < 1e-6, `no sideways steering for a high powerup (offset ${maxAbsOffset})`);
});

test('spaceships avoid a powerup and a planet in sequence on the same path (colliding numeric ids stay distinct)', () => {
  const { game } = makeGame(305);
  game.reset();
  game.setStars([]);
  game.powerupTimer = 1e9;
  // both objects get id 1 from their separate counters: the hysteresis key
  // must tell them apart so the avoidance side is chosen fresh per object
  const u = addPowerup(game, 'shotgun', 0, 1.6, -2.0);
  const p = addPlanet(game, 2.8, 1.6, -2.0);
  assert.equal(u.id, p.id, 'planet and powerup share the same numeric id in this test');
  const s = placeShip(game, 0, -2.4, 1.6, -2.0, [1, 0, 0], 0.6);
  s.length = 100;
  s.wobbleAmp = 0;
  s.rollAmp = 0;
  const dt = 1 / 60;
  let passU = Infinity;
  let passP = Infinity;
  let minU = Infinity;
  let minP = Infinity;
  let maxStep = 0;
  let prevHeading = Math.atan2(s.fx, s.fz);
  for (let i = 0; i < 60 * 15 && game.ships.length > 0; i++) {
    game.update(dt, { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: false });
    const c = game.ships[0];
    if (!c) break;
    const dU = Math.hypot(c.x - u.x, c.y - u.y, c.z - u.z);
    const dP = Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z);
    minU = Math.min(minU, dU);
    minP = Math.min(minP, dP);
    if (Math.abs(c.x - u.x) < 0.15) passU = Math.min(passU, dU);
    if (Math.abs(c.x - p.x) < 0.15) passP = Math.min(passP, dP);
    const heading = Math.atan2(c.fx, c.fz);
    maxStep = Math.max(maxStep, Math.abs(heading - prevHeading));
    prevHeading = heading;
  }
  assert.ok(passU >= 0.75 && minU >= 0.75, `cleared the powerup (alongside ${passU.toFixed(2)} m, overall ${minU.toFixed(2)} m)`);
  assert.ok(passP >= 0.75 && minP >= 0.75, `cleared the planet (alongside ${passP.toFixed(2)} m, overall ${minP.toFixed(2)} m)`);
  assert.ok(maxStep <= SHIP_TURN_RATE * dt + 1e-3, `smooth heading through both turns (max ${maxStep.toFixed(4)} rad/frame)`);
  assert.ok(Math.abs(s.offset) < 0.25, `returned to the base line after both (offset ${s.offset.toFixed(3)} m)`);
  assert.equal(game.powerups.length, 1, 'powerup survived the fly-by');
  assert.equal(game.planets.length, 1, 'planet survived the fly-by');
  console.log(`      powerup + planet: passes at ${passU.toFixed(2)} m / ${passP.toFixed(2)} m, final offset ${s.offset.toFixed(3)} m`);
});

test('spaceship steering is tweened: acceleration-limited sideways speed, smooth heading turns and eased banking', () => {
  const { game } = makeGame(211);
  game.reset();
  game.setStars([]);
  const s = placeShip(game, 0, 0, 1.6, -2.0, [1, 0, 0], 0.6);
  s.length = 100;
  s.wobbleAmp = 0;
  s.rollAmp = 0; // pure turn banking (no idle sway)
  const dt = 1 / 60;
  // fly straight for 0.8 s: no planets -> no steering at all
  for (let i = 0; i < 48; i++) {
    game.update(dt, { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: false });
  }
  assert.equal(game.ships.length, 1);
  assert.ok(Math.abs(s.offset) < 1e-9 && Math.abs(s.latVel) < 1e-9, 'no steering before a planet appears');
  assert.ok(Math.abs(s.roll) < 1e-9, 'level flight while going straight');

  // a planet pops in directly in the ship's corridor: the turn is tweened in
  const planet = addPlanet(game, s.x + 0.95, 1.6, -2.0);
  planet.spawnTime = -100;
  let prevHeading = Math.atan2(s.fx, s.fz);
  let prevLatVel = s.latVel;
  let prevRoll = s.roll;
  let maxHeadingStep = 0;
  let maxLatVelStep = 0;
  let maxRollStep = 0;
  let maxHeadingTurn = 0;
  let maxAbsBank = 0;
  let bankSignMismatch = 0;
  let easedSamples = 0;
  let sawBankInto = false;
  for (let i = 0; i < 60 * 7 && game.ships.length > 0; i++) {
    game.update(dt, { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: false });
    const c = game.ships[0];
    if (!c) break;
    // base heading for +X travel is atan2(1, 0) = pi/2
    const heading = Math.atan2(c.fx, c.fz);
    maxHeadingStep = Math.max(maxHeadingStep, Math.abs(heading - prevHeading));
    maxHeadingTurn = Math.max(maxHeadingTurn, Math.abs(heading - Math.PI / 2));
    prevHeading = heading;
    maxLatVelStep = Math.max(maxLatVelStep, Math.abs(c.latVel - prevLatVel));
    prevLatVel = c.latVel;
    if (Math.abs(c.latVel) > 0.04 && Math.abs(c.latVel) < SHIP_LATERAL_SPEED - 0.04) easedSamples++;
    maxRollStep = Math.max(maxRollStep, Math.abs(c.roll - prevRoll));
    prevRoll = c.roll;
    maxAbsBank = Math.max(maxAbsBank, Math.abs(c.roll));
    if (Math.abs(c.latVel) > 0.32) {
      // banking into the turn: sideways speed to the ship's right (+latVel)
      // rolls the right wing down (negative roll)
      if (c.roll * c.latVel >= 0) bankSignMismatch++;
      if (Math.abs(c.roll) > 0.1) sawBankInto = true;
    }
  }
  assert.ok(maxHeadingTurn > 0.25, `ship visibly turns around the planet (${maxHeadingTurn.toFixed(3)} rad)`);
  assert.ok(
    maxHeadingStep <= SHIP_TURN_RATE * dt + 1e-3,
    `heading turns smoothly at a limited rate (max ${maxHeadingStep.toFixed(4)} rad/frame <= ${(SHIP_TURN_RATE * dt).toFixed(4)})`
  );
  assert.ok(
    maxLatVelStep <= SHIP_LATERAL_ACCEL * dt + 1e-6,
    `sideways speed is acceleration-limited (max ${maxLatVelStep.toFixed(4)} m/s per frame <= ${(SHIP_LATERAL_ACCEL * dt).toFixed(4)})`
  );
  assert.ok(easedSamples > 30, `sideways speed passes through intermediate eased values (${easedSamples} samples)`);
  assert.ok(maxRollStep < 0.05, `bank eases smoothly (max roll step ${maxRollStep.toFixed(4)} rad/frame)`);
  assert.ok(sawBankInto, 'ship banks into the turn while steering');
  assert.equal(bankSignMismatch, 0, 'bank always leans into the turn');
  assert.ok(maxAbsBank <= SHIP_BANK_MAX + 1e-6, `bank stays within SHIP_BANK_MAX (${maxAbsBank.toFixed(3)} rad)`);
  assert.ok(Math.abs(s.latVel) < 0.02, `sideways speed eases back to zero (${s.latVel.toFixed(4)})`);
  assert.ok(Math.abs(s.roll) < 0.05, `bank eases back to level (${s.roll.toFixed(4)})`);
  console.log(
    `      tweened turn: max heading ${maxHeadingTurn.toFixed(2)} rad, max heading step ${maxHeadingStep.toFixed(4)} rad/frame, max bank ${maxAbsBank.toFixed(2)} rad, ${easedSamples} eased sideways-speed samples`
  );
});

test('ships ignore planets far above or below their flight path', () => {
  const { game } = makeGame(103);
  game.reset();
  game.setStars([]);
  addPlanet(game, 0, 1.6 + 1.8, -2.0); // 1.6 m above the flight path
  const s = placeShip(game, 0, -2.4, 1.6, -2.0, [1, 0, 0], 0.6);
  s.length = 5.0;
  s.wobbleAmp = 0;
  let maxAbsOffset = 0;
  for (let i = 0; i < 60 * 9 && game.ships.length > 0; i++) {
    game.update(1 / 60, { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: false });
    if (game.ships[0]) maxAbsOffset = Math.max(maxAbsOffset, Math.abs(game.ships[0].offset));
  }
  assert.ok(maxAbsOffset < 1e-6, `no sideways steering for a high planet (offset ${maxAbsOffset})`);
});

test('ships do not spawn while allowSpawn is false', () => {
  const { game } = makeGame(79);
  game.reset();
  game.setStars([]);
  step(game, 12, { allowSpawn: false });
  assert.equal(game.ships.length, 0);
  assert.equal(game.shipsSpawned, 0);
});

// ------------------------------------------------------------ shooting ---
test('a single blaster shot destroys a ship: +150, half-size fireball sprites, blocky ship debris (no Voronoi planet chunks)', () => {
  const { game, effects, explosions, debris, audio } = makeGame(83);
  game.reset();
  game.setStars([]);
  const s = placeShip(game, 1, 0, 1.6, -1.8, [1, 0, 0], 0.4);

  // aiming at the ship highlights it
  game.update(1 / 60, { headPos: HEAD, floorY: 0, aimRays: [RAY_FORWARD], placement, allowSpawn: false });
  assert.equal(s.highlight, 1, 'ship highlights when aimed at');
  // ... and the ship's own update moved it; re-place for deterministic shot
  s.x = 0; s.y = 1.6; s.z = -1.8; s.startX = 0; s.startY = 1.6; s.startZ = -1.8; s.travelled = 0; s.roll = 0;

  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.hit, true);
  assert.equal(res.ship, true);
  assert.equal(res.destroyed, true);
  assert.equal(game.ships.length, 0, 'ship destroyed in one hit');
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.destroyed, 1);
  assert.equal(game.score, SHIP_SCORE);
  assert.equal(SHIP_SCORE, 150);
  assert.equal(SHIP_HP, 1);

  // same animated fireball sprite, exactly half the standard planet size
  const planetSize = 0.85 + 0.15 * 1.4; // regular 30 cm planet explosion fireball width
  assert.ok(Math.abs(SHIP_FIREBALL_SIZE - planetSize * 0.5) < 1e-9, 'ship fireball is half the planet fireball');
  assert.equal(SHIP_EXPLOSION_SCALE, 0.5);
  assert.equal(explosions.calls.length, 1);
  assert.ok(Math.abs(explosions.calls[0].opts.size - (0.85 + 0.15 * 1.4) * 0.5) < 1e-6);
  assert.equal(explosions.calls[0].opts.life, 0.9, 'same fireball animation lifetime');
  // fireball spawns at the blaster's impact point on the ship's hull sphere
  assert.ok(Math.abs(explosions.calls[0].pos[0]) < 1e-6 && Math.abs(explosions.calls[0].pos[1] - 1.6) < 1e-6);
  assert.ok(explosions.calls[0].pos[2] > -1.8 && explosions.calls[0].pos[2] < -1.35);

  // particle burst scaled to 0.5x; ships break into blocky debris via
  // shatterShip (never the Voronoi planet fracture shatter)
  assert.equal(effects.explosions.length, 1);
  assert.equal(effects.explosions[0].scale, 0.5);
  assert.equal(debris.calls.length, 0, 'ships never use the Voronoi planet fracture');
  assert.equal(debris.shipCalls.length, 1, 'ship breaks into blocky rigid-body debris');
  assert.equal(debris.shipCalls[0].s, s, 'debris pattern comes from the destroyed ship');
  assert.deepEqual(debris.shipCalls[0].d, [0, 0, -1], 'shot direction drives the debris burst');
  assert.equal(debris.shipCalls[0].o.power, 1);
  assert.ok(audio.explosions >= 1);
});

test('machine-gun bullets can shoot ships too', () => {
  const { game, explosions, audio, debris } = makeGame(89);
  game.reset();
  game.setStars([]);
  const s = placeShip(game, 2, 0, 1.6, -1.6, [1, 0, 0], 0.0001);
  game.setWeapon('machinegun');
  game.fire(RAY_FORWARD, 'test');
  step(game, 0.2, { allowSpawn: false });
  assert.equal(game.ships.length, 0, 'bullet hit destroyed the ship');
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, SHIP_SCORE);
  assert.equal(explosions.calls.length, 1);
  assert.ok(Math.abs(explosions.calls[0].opts.size - SHIP_FIREBALL_SIZE) < 1e-9);
  assert.equal(debris.shipCalls.length, 1, 'bullet kill also produces blocky ship debris');
  assert.equal(debris.calls.length, 0);
  assert.ok(audio.explosions >= 1);
  void s;
});

// ---------------------------------------------------- homing missiles vs ships ---
test('homing missiles target spaceships: an aimed ship is locked over an off-axis planet, circled and destroyed with blocky debris', () => {
  const { game, debris, explosions, audio } = makeGame(131);
  game.reset();
  game.setStars([]);
  // off-axis planet vs a spaceship sitting on the aim line
  addPlanet(game, -1.5, 2.0, -2.8);
  const s = placeShip(game, 0, 0.0, 1.6, -2.0, [1, 0, 0], 0.0001);
  game.setWeapon('homing');
  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.weapon, 'homing');
  assert.equal(res.hasTarget, true);
  const m0 = game.projectiles.missiles[0];
  assert.equal(m0.target, s, 'aimed spaceship is locked instead of the off-axis planet');
  assert.equal(m0.target, game.ships[0]);
  const orbitN = [m0.nx, m0.ny, m0.nz];
  // ship orbit is wider than a planet orbit (ship boundR 0.3)
  assert.ok(m0.spiralEntry > 0.3 + 0.68 && m0.spiralEntry < 0.3 + 0.92, `ship orbit entry radius ${m0.spiralEntry}`);

  const path = [];
  const cx = 0.0, cy = 1.6, cz = -2.0; // ship stays pinned here
  const dt = 1 / 120;
  let t = 0;
  while (game.projectiles.missiles.length > 0 && t < 4) {
    game.update(dt, { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: false });
    t += dt;
    const cur = game.projectiles.missiles[0];
    if (cur) path.push({ x: cur.x, y: cur.y, z: cur.z, d: Math.hypot(cur.x - cx, cur.y - cy, cur.z - cz) });
  }
  assert.equal(game.ships.length, 0, 'spaceship destroyed by the homing missile');
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, SHIP_SCORE);
  assert.equal(game.planets.length, 1, 'the off-axis planet was not touched');
  assert.equal(debris.shipCalls.length, 1, 'ship broke into blocky physics debris');
  assert.equal(debris.shipCalls[0].s, s);
  assert.equal(debris.shipCalls[0].o.power, 1.2, 'missile impact gets the 1.2x blast power');
  assert.equal(debris.calls.length, 0, 'no Voronoi planet fracture');
  assert.ok(explosions.calls.length >= 1 && audio.explosions >= 1);
  assert.ok(t > 0.5 && t < 2.5, `flight time ${t.toFixed(2)} s`);

  // loops around the ship: sweep angle in the orbit plane
  const n = orbitN;
  const e1 = [1, 0, 0];
  const d1 = e1[0] * n[0] + e1[1] * n[1] + e1[2] * n[2];
  e1[0] -= n[0] * d1; e1[1] -= n[1] * d1; e1[2] -= n[2] * d1;
  const l1 = Math.hypot(...e1) || 1;
  e1[0] /= l1; e1[1] /= l1; e1[2] /= l1;
  const e2 = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]];
  let turns = 0;
  let angPrev = null;
  for (const p of path) {
    const r = [p.x - cx, p.y - cy, p.z - cz];
    const out = r[0] * n[0] + r[1] * n[1] + r[2] * n[2];
    const q = [r[0] - n[0] * out, r[1] - n[1] * out, r[2] - n[2] * out];
    const a = Math.atan2(q[0] * e2[0] + q[1] * e2[1] + q[2] * e2[2], q[0] * e1[0] + q[1] * e1[1] + q[2] * e1[2]);
    if (angPrev !== null) {
      let da = a - angPrev;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      turns += da;
    }
    angPrev = a;
  }
  assert.ok(Math.abs(turns) > Math.PI * 0.8, `spirals around the ship (${(Math.abs(turns) / (2 * Math.PI)).toFixed(2)} turns)`);
  console.log(`      ship flight ${t.toFixed(2)} s, ${(Math.abs(turns) / (2 * Math.PI)).toFixed(2)} turns around the hull`);
});

test('homing missiles re-acquire a spaceship when their planet target vanishes or a ship appears mid-flight', () => {
  // --- target disappears mid-flight -> re-acquires the ship
  const { game, debris, explosions } = makeGame(137);
  game.reset();
  game.setStars([]);
  const p1 = addPlanet(game, 0.3, 1.6, -2.0);
  const s = placeShip(game, 1, -0.8, 1.6, -2.3, [1, 0, 0], 0.0001);
  game.setWeapon('homing');
  game.fire(RAY_FORWARD, 'test');
  const m = game.projectiles.missiles[0];
  assert.equal(m.target, p1, 'planet on the aim line locked first');
  game.removePlanet(p1); // e.g. destroyed by another shot
  step(game, 0.1, { allowSpawn: false });
  assert.equal(game.projectiles.missiles[0].target, s, 'missile re-acquires the spaceship as its new target');
  const nAfterRetarget = [game.projectiles.missiles[0].nx, game.projectiles.missiles[0].ny, game.projectiles.missiles[0].nz];
  assert.ok(Math.abs(Math.hypot(...nAfterRetarget) - 1) < 1e-6, 'new orbit initialized for the new target');
  step(game, 2.5, { allowSpawn: false });
  assert.equal(game.projectiles.missiles.length, 0);
  assert.equal(game.ships.length, 0, 'ship destroyed after re-acquisition');
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, SHIP_SCORE);
  assert.equal(debris.shipCalls.length, 1);
  assert.ok(explosions.calls.length >= 1);

  // --- no target at launch -> acquires a spaceship that appears while in flight
  game.reset();
  game.setStars([]);
  game.setWeapon('homing');
  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.hasTarget, false, 'nothing to lock at launch');
  assert.equal(game.projectiles.missiles[0].target, null);
  const s2 = placeShip(game, 2, 0.0, 1.6, -1.9, [1, 0, 0], 0.0001);
  step(game, 0.05, { allowSpawn: false });
  assert.equal(game.projectiles.missiles[0].target, s2, 'missile locks onto the spaceship that appeared in flight');
  step(game, 2.5, { allowSpawn: false });
  assert.equal(game.ships.length, 0, 'newly acquired spaceship destroyed');
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, SHIP_SCORE);
  // game.reset() cleared the previous kill's debris records: this kill added one
  assert.equal(debris.shipCalls.length, 1, 'the acquired spaceship kill produced blocky debris');
  assert.equal(debris.calls.length, 0, 'no planet Voronoi fracture for the ship kill');
  void s2;
});

test('annihilator burst also destroys ships currently in play', () => {
  const { game, explosions, debris } = makeGame(97);
  game.reset();
  game.setStars([]);
  const p = addPlanet(game, 0, 1.6, -1.8);
  const s = placeShip(game, 0, 0.5, 1.5, -2.2, [0, 0, -1], 0.4);
  game.setWeapon('annihilator');
  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.hitCount, 2);
  assert.equal(res.planetsHit, 1);
  assert.equal(res.shipsHit, 1);
  assert.equal(game.planets.length, 0);
  assert.equal(game.ships.length, 0);
  assert.equal(game.score, 100 + SHIP_SCORE);
  assert.equal(game.destroyed, 2);
  assert.equal(game.shipsDestroyed, 1);
  assert.ok(Math.abs(game.spawnPause - ANNIHILATOR_SPAWN_PAUSE) < 1e-9);
  // 1 planet fireball (1.45) + 1 shock burst (1.5) + 1 half-size ship fireball (0.53)
  assert.equal(explosions.calls.length, 3);
  assert.ok(explosions.calls.some((c) => Math.abs(c.opts.size - SHIP_FIREBALL_SIZE) < 1e-9));
  // the planet used the Voronoi fracture; the ship used blocky ship debris
  // (both with the annihilator's extra 1.45x blast power)
  assert.equal(debris.calls.length, 1);
  assert.equal(debris.calls[0].o.power, 1.45);
  assert.equal(debris.shipCalls.length, 1);
  assert.equal(debris.shipCalls[0].o.power, 1.45);
  assert.equal(WEAPONS.annihilator.ammo, 1);
  void p;
  void s;
});

console.log(`\n${passed} spaceship tests passed.`);
