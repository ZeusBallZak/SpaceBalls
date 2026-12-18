// Mushroom weapon tests: `node tests/mushroom.test.mjs`
// Thrown red-and-white toadstool that sticks to a planet and grows a colony of
// mushrooms spreading outward all around the planet from the original mushroom.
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
  MUSHROOM_SPORE_COLOR,
  MUSHROOM_SPOT_COLOR,
  MUSHROOM_COLONY_COUNT,
  MUSHROOM_SPREAD_TIME,
  MUSHROOM_GROW_TIME,
  MUSHROOM_GOLDEN_ANGLE,
  MUSHROOM_MAX_COLONIES,
  MUSHROOM_MAX_PER_PLANET,
} from '../src/game.js';
import { ProjectileSystem } from '../src/projectiles.js';
import { buildMushroom } from '../src/geometry.js';
import { MUSHROOM_VS, MUSHROOM_FS } from '../src/shaders.js';
import { VOICE_LINES, AudioFx } from '../src/audio.js';
import { mushroomOnPlanetMatrix, SceneRenderer } from '../src/scene.js';
import { planetOrientationMatrix } from '../src/planet-orientation.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEAD = [0, 1.6, 0.4];
const RAY = { origin: HEAD.slice(), dir: [0, 0, -1] };
const PLACEMENT = {
  floorY: 0,
  roomMap: null,
  hitCandidates: [],
  bounds: { minX: -1.2, maxX: 1.2, minY: 0.9, maxY: 2.1, minZ: -3.4, maxZ: -1.5 },
  samplePoint: (r) => [r.range(-1.2, 1.2), r.range(0.9, 2.1), r.range(-3.4, -1.5)],
};
const CTX = { headPos: HEAD, floorY: 0, aimRays: [], placement: PLACEMENT, allowSpawn: false };

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

function makeGame(seed = 1) {
  const rng = createRng(seed);
  const effects = {
    particles: [], beams: [], bursts: [], explosions: [],
    reset() { this.particles.length = 0; this.beams.length = 0; },
    spawnExplosion(pos, palette, burstRng, scale) { this.explosions.push({ pos: pos.slice(), scale }); },
    spawnDust() {},
    spawnColorBurst(pos, color, count) { this.bursts.push({ pos: pos.slice(), color: color.slice(), count }); },
    addBeam() {},
    addParticle(p) { this.particles.push(p); },
  };
  const audio = {
    shoots: 0, explosions: 0, pickups: 0, hits: 0, mushroomCalls: [],
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
    hit() { this.hits++; },
    mushroom(kind) { this.mushroomCalls.push(kind); },
  };
  const debris = {
    calls: [], shipCalls: [],
    clear() { this.calls.length = 0; this.shipCalls.length = 0; },
    shatter(planet, dir, opts) { this.calls.push({ planet, dir, opts }); },
    shatterShip(ship, dir, opts) { this.shipCalls.push({ ship, dir, opts }); },
  };
  const explosions = {
    calls: [],
    clear() { this.calls.length = 0; },
    spawn(pos, opts) { this.calls.push({ pos, opts }); },
  };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

function addPlanet(game, x, y, z, radius = 0.22) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  p.bobAmp = 0; // deterministic hit point for tests
  // deterministic planet orientation for the growth/coverage tests; the
  // dedicated spin test below exercises arbitrary tilt/spin/glitch/dance states
  p.tiltX = 0;
  p.tiltZ = 0;
  p.spin = 0;
  p.spinSpeed = 0;
  game.planets.push(p);
  return p;
}

// ---------------------------------------------------------------- weapon ----
test('mushroom is a 3-ammo red toadstool weapon with equal spawn weight and its own voice line', () => {
  const def = WEAPONS.mushroom;
  assert.ok(def, 'WEAPONS.mushroom exists');
  assert.equal(def.name, 'Mushroom');
  assert.equal(def.ammo, 3, '3 mushrooms per crystal');
  assert.ok(def.cooldown > 0.3 && def.cooldown < 1.2);
  assert.ok(def.speed > 2 && def.radius > 0 && def.gravity > 0 && def.spinRate > 0 && def.life > 0);
  assert.equal(def.colonyCount, MUSHROOM_COLONY_COUNT);
  assert.equal(def.spreadTime, MUSHROOM_SPREAD_TIME);
  assert.equal(def.growTime, MUSHROOM_GROW_TIME);
  assert.equal(def.colonyCount, 28);
  assert.ok(MUSHROOM_SPREAD_TIME > 1 && MUSHROOM_SPREAD_TIME < 5);
  assert.ok(MUSHROOM_GROW_TIME > 0.1 && MUSHROOM_GROW_TIME < 1.5);
  assert.ok(MUSHROOM_GOLDEN_ANGLE > 2 && MUSHROOM_GOLDEN_ANGLE < 3);
  assert.ok(MUSHROOM_MAX_COLONIES >= 1 && MUSHROOM_MAX_PER_PLANET >= MUSHROOM_COLONY_COUNT);

  // red cap with white spots colours
  assert.ok(MUSHROOM_SPORE_COLOR[0] > 0.85 && MUSHROOM_SPORE_COLOR[1] < 0.25 && MUSHROOM_SPORE_COLOR[2] < 0.25, 'cap colour is red');
  for (const v of MUSHROOM_SPOT_COLOR) assert.ok(v > 0.85, 'spot colour is white');
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], MUSHROOM_SPORE_COLOR[i], `crystal colour component ${i} is toadstool red`);
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'mushroom') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `mushroom colour differs from ${k}`);
  }

  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('mushroom'), 'mushroom crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);
  const mt = POWERUP_TYPES.find((t) => t.type === 'mushroom');
  assert.equal(mt.weight, 1, 'mushroom has the same spawn weight as every other powerup');

  const { game } = makeGame(5);
  const picks = {};
  for (let i = 0; i < 4000; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/4000)`);

  assert.equal(VOICE_LINES.mushroom, 'audio/voice/mushroom.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.mushroom)), 'mushroom.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.mushroom, 'function', 'AudioFx.mushroom() throw/pop sound exists');
});

// -------------------------------------------------------------- geometry ----
test('procedural mushroom mesh has stem, domed red cap and gills, and the shader paints red with white spots', () => {
  const mesh = buildMushroom();
  assert.ok(mesh.count > 300, `triangles ${mesh.count / 3}`);
  assert.equal(mesh.positions.length, mesh.count * 3);
  assert.equal(mesh.normals.length, mesh.count * 3);
  assert.equal(mesh.parts.length, mesh.count);
  let minY = Infinity, maxY = -Infinity, maxR = 0;
  const partsSeen = new Set();
  for (let i = 0; i < mesh.count; i++) {
    const x = mesh.positions[i * 3], y = mesh.positions[i * 3 + 1], z = mesh.positions[i * 3 + 2];
    assert.ok(Number.isFinite(x + y + z), 'finite position');
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
    maxR = Math.max(maxR, Math.hypot(x, z));
    const nx = mesh.normals[i * 3], ny = mesh.normals[i * 3 + 1], nz = mesh.normals[i * 3 + 2];
    const nl = Math.hypot(nx, ny, nz);
    assert.ok(Math.abs(nl - 1) < 1e-3, `unit normal (${nl})`);
    partsSeen.add(mesh.parts[i]);
  }
  assert.ok(Math.abs(minY) < 0.03, `stem base at ground (minY ${minY.toFixed(3)})`);
  assert.ok(maxY > 0.78 && maxY < 0.86, `dome top height (${maxY.toFixed(3)})`);
  assert.ok(maxR > 0.42 && maxR < 0.5, `cap radius (${maxR.toFixed(3)})`);
  assert.ok(partsSeen.has(0) && partsSeen.has(1) && partsSeen.has(2), 'stem (0), cap (1) and gill underside (2) parts present');

  assert.ok(MUSHROOM_VS.includes('layout(location = 2) in float aPart') && MUSHROOM_VS.includes('vPart'), 'part attribute passed to fragment shader');
  assert.ok(MUSHROOM_FS.includes('mushroomSpots') && MUSHROOM_FS.includes('mHash3'), 'procedural white spot pattern');
  assert.ok(MUSHROOM_FS.includes('vec3(0.97, 0.13, 0.09)'), 'red mushroom cap colour');
  assert.ok(MUSHROOM_FS.includes('vec3(0.98, 0.96, 0.9)'), 'white spot colour');
  assert.ok(/vec3\s+white\s*=\s*vec3\(0\.98, 0\.96, 0\.9\)/.test(MUSHROOM_FS), 'white spot material');
  assert.ok(MUSHROOM_FS.includes('mix(red, white, spots)'), 'red cap blended with white spots');
  assert.ok(MUSHROOM_FS.includes('vec3 stem = vec3(0.94, 0.89, 0.77)'), 'cream stem');
  assert.ok(MUSHROOM_FS.includes('ridges') && MUSHROOM_FS.includes('atan'), 'radial gill ridges');
});

// ------------------------------------------------------------ projectiles ---
test('ProjectileSystem mushroom flies under gravity, sticks to planets, and splats harmlessly on ships/floor/expiry', () => {
  const ps = new ProjectileSystem({ rng: createRng(5) });
  const m = ps.spawnMushroom(0, 1.6, 0, [0, 0, -1]);
  assert.equal(m.kind, 'mushroom');
  assert.ok(Math.abs(m.vz + 7) < 1e-9 && Math.abs(m.vx) < 1e-9, 'flies along throw direction at 7 m/s');
  const vy0 = m.vy;
  ps.update(1 / 60, { planets: [], powerups: [], ships: [], roomMap: null, floorY: 0 });
  assert.ok(Math.abs(m.vy - (vy0 - m.gravity / 60)) < 1e-9, 'gentle gravity applied');
  assert.ok(m.spin > 0, 'spins in flight');
  assert.ok(m.z < -0.1, 'advances forward');

  // planet hit -> onMushroomHitPlanet (sticks), consumed
  const ps2 = new ProjectileSystem({ rng: createRng(6) });
  const P = { x: 0, y: 1.6, z: -1.5, boundR: 0.22, hp: 3 };
  const events = [];
  const m2 = ps2.spawnMushroom(0, 1.6, 0, [0, 0, -1], { speed: 8, gravity: 0, radius: 0.15 });
  for (let i = 0; i < 240 && events.length === 0; i++) {
    ps2.update(1 / 120, {
      planets: [P], powerups: [], ships: [], roomMap: null, floorY: 0,
      onMushroomHitPlanet: (proj, planet, hp, dir) => events.push({ proj, planet, hp, dir }),
    });
  }
  assert.equal(events.length, 1, 'mushroom hit the planet');
  assert.equal(events[0].proj, m2);
  assert.equal(events[0].planet, P);
  assert.ok(Math.abs(events[0].hp[2] - (P.z + P.boundR + 0.15)) < 0.03, 'impact point on planet surface');
  assert.equal(ps2.mushrooms.length, 0, 'projectile consumed on planet impact');

  // ship hit -> splat callback, consumed, ship untouched
  const ps3 = new ProjectileSystem({ rng: createRng(7) });
  const ship = { x: 0, y: 1.6, z: -1.5, boundR: 0.3, hp: 1 };
  const splats = [];
  ps3.spawnMushroom(0, 1.6, 0, [0, 0, -1], { speed: 8, gravity: 0, radius: 0.15 });
  for (let i = 0; i < 240 && splats.length === 0; i++) {
    ps3.update(1 / 120, {
      planets: [], powerups: [], ships: [ship], roomMap: null, floorY: 0,
      onMushroomSplat: (m, pos, dir, target) => splats.push({ m, pos, target }),
    });
  }
  assert.equal(splats.length, 1, 'mushroom splatted on the spaceship');
  assert.equal(splats[0].target, ship);
  assert.equal(ship.hp, 1);
  assert.equal(ps3.mushrooms.length, 0);

  // floor splat
  const ps4 = new ProjectileSystem({ rng: createRng(8) });
  const floorSplats = [];
  ps4.spawnMushroom(0, 1.0, 0, [0, -1, 0], { speed: 4, gravity: 4, radius: 0.15 });
  for (let i = 0; i < 240 && floorSplats.length === 0; i++) {
    ps4.update(1 / 120, {
      planets: [], powerups: [], ships: [], roomMap: null, floorY: 0,
      onMushroomSplat: (m, pos) => floorSplats.push({ pos }),
    });
  }
  assert.equal(floorSplats.length, 1, 'mushroom splats on the floor');
  assert.ok(floorSplats[0].pos[1] <= 0.06, 'floor splat rests on the floor');
  assert.equal(ps4.mushrooms.length, 0);

  // expiry splat
  const ps5 = new ProjectileSystem({ rng: createRng(9) });
  let expired = 0;
  ps5.spawnMushroom(0, 1.6, 0, [0, 0, -1], { life: 0.08, gravity: 0 });
  for (let i = 0; i < 30 && expired === 0; i++) {
    ps5.update(1 / 120, { planets: [], powerups: [], ships: [], roomMap: null, floorY: 0, onMushroomSplat: () => expired++ });
  }
  assert.equal(expired, 1, 'expired mushroom splats harmlessly');
  assert.equal(ps5.mushrooms.length, 0);
});

// ------------------------------------------------------------ full game -----
test('throwing a mushroom at a planet grows red-and-white mushrooms all around it, spreading outward from the hit point', () => {
  const { game, audio, effects, explosions, debris } = makeGame(61);
  game.reset();
  game.setStars([]);
  const planet = addPlanet(game, 0, 1.6, -1.6, 0.24);
  assert.deepEqual(planet.mushrooms, [], 'planets start without mushrooms');
  assert.deepEqual(planet.mushroomColonies, []);
  game.setWeapon('mushroom');
  assert.equal(game.weapon.ammo, 3, '3 mushrooms');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'mushroom');
  assert.equal(info.name, 'Mushroom');
  assert.equal(info.active, true);

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'mushroom');
  assert.equal(game.weapon.ammo, 2, 'one ammo consumed');
  assert.equal(audio.mushroomCalls[0], 'throw', 'throw sound plays');
  assert.equal(audio.shoots, 0, 'not the blaster');
  assert.equal(game.projectiles.mushrooms.length, 1, 'a thrown mushroom is in flight');

  const dt = 1 / 120;
  let t = 0;
  let impact = null;
  while (t < 2 && !impact) {
    const beforeCount = planet.mushrooms.length;
    game.update(dt, CTX);
    t += dt;
    if (planet.mushrooms.length > beforeCount) impact = t;
  }
  assert.ok(impact !== null && impact < 0.6, `mushroom reached the planet quickly (${impact})`);
  assert.equal(game.projectiles.mushrooms.length, 0, 'thrown mushroom stuck to the planet');
  assert.equal(planet.mushroomColonies.length, 1, 'one mushroom colony started');
  assert.equal(planet.mushrooms.length, 1, 'the original mushroom appears immediately at the hit point');
  assert.equal(audio.mushroomCalls.filter((k) => k === 'pop').length, 1, 'squishy pop plays on planet hit');
  const colony = planet.mushroomColonies[0];
  assert.equal(colony.pending.length, MUSHROOM_COLONY_COUNT);
  // original mushroom direction = surface normal at hit point (near the player-facing side)
  const orig = planet.mushrooms[0];
  assert.ok(Math.abs(Math.hypot(orig.nx, orig.ny, orig.nz) - 1) < 1e-6, 'mushroom direction is a unit surface normal');
  assert.ok(orig.nz > 0.9, 'original mushroom sits on the impact side of the planet (toward the thrower)');
  assert.ok(Math.abs(orig.theta) < 1e-9, 'original mushroom is the spread origin (theta 0)');
  // red + white spore bursts at the impact point
  assert.ok(effects.bursts.some((b) => b.color[0] === MUSHROOM_SPORE_COLOR[0] && b.color[1] === MUSHROOM_SPORE_COLOR[1]), 'red spore burst');
  assert.ok(effects.bursts.some((b) => b.color[0] === MUSHROOM_SPOT_COLOR[0] && b.color[1] === MUSHROOM_SPOT_COLOR[1]), 'white spore burst');

  // As time passes the colony spreads outward across the planet: never shrinks,
  // and the newly spawned mushrooms sit farther from the original mushroom.
  const samples = [];
  let prevCount = planet.mushrooms.length;
  for (let step = 0; step < 480; step++) {
    game.update(dt, CTX);
    t += dt;
    assert.ok(planet.mushrooms.length >= prevCount - 1e-9, 'colony only grows');
    prevCount = planet.mushrooms.length;
    if (step === 24 || step === 90 || step === 180 || step === 300) {
      samples.push({
        t,
        count: planet.mushrooms.length,
        maxTheta: Math.max(...planet.mushrooms.map((m) => m.theta)),
        meanTheta: planet.mushrooms.reduce((a, m) => a + m.theta, 0) / planet.mushrooms.length,
      });
    }
  }
  // monotonic outward spreading: both count and farthest/mean angular distance grow over time
  for (let i = 1; i < samples.length; i++) {
    assert.ok(samples[i].count >= samples[i - 1].count, 'more mushrooms appear over time');
    assert.ok(samples[i].maxTheta >= samples[i - 1].maxTheta - 1e-9, 'spread radius moves outward');
    assert.ok(samples[i].meanTheta >= samples[i - 1].meanTheta - 1e-6, 'colony spreads away from the original mushroom');
  }
  // after the full spread time (~2.6 s + margin) the whole sphere is covered
  assert.ok(t > MUSHROOM_SPREAD_TIME);
  assert.equal(planet.mushrooms.length, MUSHROOM_COLONY_COUNT, 'all colony mushrooms have grown in');
  const dirs = planet.mushrooms.map((m) => [m.nx, m.ny, m.nz]);
  for (const d of dirs) assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-6, 'every mushroom sits on the planet sphere');
  const dotsWithOrigin = dirs.map((d) => d[0] * orig.nx + d[1] * orig.ny + d[2] * orig.nz);
  assert.ok(Math.max(...dotsWithOrigin) > 0.99, 'original mushroom direction present');
  assert.ok(Math.min(...dotsWithOrigin) < -0.8, 'mushrooms grow on the far side of the planet (all around it)');
  // coverage in all directions (both sides of origin normal, around full azimuth)
  let front = 0, back = 0, px = 0, nx = 0, py = 0, ny = 0;
  for (const d of dirs) {
    if (d[2] >= 0) front++; else back++;
    if (d[0] >= 0) px++; else nx++;
    if (d[1] >= 0) py++; else ny++;
  }
  assert.ok(front >= 6 && back >= 6, `mushrooms cover the front and back of the planet (${front}/${back})`);
  assert.ok(px >= 4 && nx >= 4 && py >= 4 && ny >= 4, 'mushrooms surround the planet in every direction');
  // pop-in growth: after full spread every mushroom has grown to full age
  const late = samples[samples.length - 1];
  assert.ok(late.count > 10, `colony grew over time (${late.count} at t=${late.t.toFixed(2)}s)`);
  for (const m of planet.mushrooms) assert.ok(m.age >= m.growTime, 'all mushrooms finished sprouting');
  // harmless: planet keeps full HP, no score/destruction/debris/explosions
  assert.equal(planet.hp, PLANET_HP, 'planet takes no damage');
  assert.equal(game.score, 0, 'no score');
  assert.equal(game.destroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0, 'mushroom growth is not an explosion');
  assert.equal(audio.pickups, 0);

  // second and third throws add colonies; cap at MUSHROOM_MAX_COLONIES
  for (let k = 0; k < 4; k++) {
    game.setWeapon('mushroom');
    game.fire(RAY, 'test');
    for (let i = 0; i < 300; i++) game.update(dt, CTX);
  }
  assert.equal(planet.mushroomColonies.length, MUSHROOM_MAX_COLONIES, 'colony count capped per planet');
  assert.ok(planet.mushrooms.length <= MUSHROOM_MAX_PER_PLANET, 'mushroom count capped per planet');
  assert.ok(planet.mushrooms.length > MUSHROOM_COLONY_COUNT, 'extra throws grow more mushrooms');
  // ammo reverts to blaster after 3 throws
  game.weapon = { type: 'mushroom', ammo: 1 };
  game.fire(RAY, 'test');
  assert.equal(game.weapon.type, 'blaster', 'out of ammo -> blaster');
});

test('mushroom hitting a spaceship splats harmlessly; reset clears mushrooms', () => {
  const { game, audio, effects } = makeGame(67);
  game.reset();
  game.setStars([]);
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true);
  const ship = game.ships[0];
  ship.startX = 0; ship.startY = 1.6; ship.startZ = -1.6;
  ship.x = 0; ship.y = 1.6; ship.z = -1.6;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  game.setWeapon('mushroom');
  game.fire(RAY, 'test');
  const dt = 1 / 120;
  let t = 0;
  while (t < 1 && game.projectiles.mushrooms.length > 0) { game.update(dt, CTX); t += dt; }
  assert.equal(game.projectiles.mushrooms.length, 0, 'mushroom splatted on the ship');
  assert.equal(game.ships.includes(ship), true, 'ship not destroyed');
  assert.equal(ship.hp, 1);
  assert.equal(game.score, 0);
  assert.ok(effects.bursts.some((b) => b.color[0] === MUSHROOM_SPORE_COLOR[0] && b.count === 10), 'red splat burst on ship');
  assert.equal(audio.mushroomCalls.filter((k) => k === 'pop').length, 0, 'no planet pop on ship splat');

  // reset clears a planet's mushrooms with the planet
  const planet = addPlanet(game, 0.2, 1.6, -1.8, 0.22);
  game.plantMushroom(planet, [planet.x, planet.y, planet.z + planet.radius], [0, 0, -1]);
  assert.ok(planet.mushrooms.length > 0);
  game.reset();
  assert.equal(game.planets.length, 0);
});

// ---------------------------------------------- attached to surface + spin ---
test('mushrooms are anchored in the planet object space and spin with the planet as it spins, tilts, glitches, dances and squashes', () => {
  const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const point = (M, v) => [
    M[0] * v[0] + M[4] * v[1] + M[8] * v[2] + M[12],
    M[1] * v[0] + M[5] * v[1] + M[9] * v[2] + M[13],
    M[2] * v[0] + M[6] * v[1] + M[10] * v[2] + M[14],
  ];
  const dir = (M, v) => norm([
    M[0] * v[0] + M[4] * v[1] + M[8] * v[2],
    M[1] * v[0] + M[5] * v[1] + M[9] * v[2],
    M[2] * v[0] + M[6] * v[1] + M[10] * v[2],
  ]);

  const basePlanet = {
    x: 0.3, y: 1.4, z: -1.8, radius: 0.3, scaleMul: 1, suckScale: 1,
    bobAmp: 0.02, bobSpeed: 1.1, bobPhase: 0.4,
    tiltX: 0.35, tiltZ: -0.22, spin: 1.1,
    glitchRotX: 0, glitchRotY: 0, glitchRotZ: 0,
    danceRoll: 0, danceY: 0, spinAngle: 0, spinSquash: 1,
    frozen: false, freezeBobY: 0,
  };
  const n = norm([0.4, 0.55, 0.75]);
  const m = { nx: n[0], ny: n[1], nz: n[2], age: 10, growTime: 0.5, size: 1, rot: 0.7 };
  const time = 2.5;
  const OFF = 0.94;

  // The mushroom matrix is the planet's full model matrix applied to the local
  // surface anchor + tangent basis, so the base and outward axis match the
  // exact same transformed point/normal the planet sphere rotates with.
  function checkAttached(planet, mul = 1, label = '') {
    const M = mushroomOnPlanetMatrix(planet, m, time);
    const P = SceneRenderer.prototype.planetModel.call(null, planet, time);
    const expBase = point(P, [n[0] * OFF, n[1] * OFF, n[2] * OFF]);
    assert.ok(near(M[12], expBase[0], 1e-5) && near(M[13], expBase[1], 1e-5) && near(M[14], expBase[2], 1e-5), `${label}base sits on the rotated surface anchor`);
    const colY = norm([M[4], M[5], M[6]]);
    const expAxis = dir(P, n);
    assert.ok(dot(colY, expAxis) > 1 - 1e-9, `${label}local +Y points along the rotated surface normal`);
    // local X/Z columns are transformed by the same orientation: for pure
    // rotations they stay perpendicular to the transformed surface normal
    // (the Spin squash is a non-uniform scale, so skip that check there).
    const colX = norm([M[0], M[1], M[2]]);
    const colZ = norm([M[8], M[9], M[10]]);
    if ((planet.spinSquash ?? 1) === 1) {
      assert.ok(Math.abs(dot(colX, expAxis)) < 1e-5 && Math.abs(dot(colZ, expAxis)) < 1e-5, `${label}tangent basis is perpendicular to the rotated normal`);
      assert.ok(dot(colX, colZ) < 1e-4, `${label}tangent basis stays orthogonal`);
    }
    // base radius from the planet's transformed centre is 0.94 * radius (the
    // Spin squash flattens the anchor ellipsoid, so skip the radius check there)
    if ((planet.spinSquash ?? 1) === 1) {
      const baseOffset = Math.hypot(expBase[0] - planet.x, expBase[1] - P[13], expBase[2] - planet.z);
      assert.ok(near(baseOffset, OFF * planet.radius * mul, 1e-4), `${label}mushroom base stays on the surface`);
    }
    return { M, P, base: [M[12], M[13], M[14]], axis: colY };
  }

  const r0 = checkAttached(basePlanet, 1, 'idle: ');
  // Advance the planet's own spin: the mushroom anchor rotates around with the
  // surface (position and outward axis both change), matching planetModel.
  const spun = { ...basePlanet, spin: basePlanet.spin + 0.8 };
  const r1 = checkAttached(spun, 1, 'spun: ');
  assert.ok(Math.hypot(r1.base[0] - r0.base[0], r1.base[1] - r0.base[1], r1.base[2] - r0.base[2]) > 0.05, 'mushroom moves around the planet as the planet spins');
  assert.ok(dot(r0.axis, r1.axis) < 0.99, 'mushroom orientation rotates with the spin');
  // Its local offset relative to the planet is unchanged (rigidly attached).
  const localOf = (planet, base) => {
    const inv = planetOrientationMatrix(planet); // orthonormal when no squash
    const v = [base[0] - planet.x, base[1] - planet.y, base[2] - planet.z];
    // transpose = inverse for the pure rotation part
    return [
      inv[0] * v[0] + inv[1] * v[1] + inv[2] * v[2],
      inv[4] * v[0] + inv[5] * v[1] + inv[6] * v[2],
      inv[8] * v[0] + inv[9] * v[1] + inv[10] * v[2],
    ];
  };
  const l0 = localOf({ ...basePlanet, bobAmp: 0 }, r0.base);
  const l1 = localOf({ ...spun, bobAmp: 0 }, r1.base);
  assert.ok(Math.hypot(l0[0] - l1[0], l0[1] - l1[1], l0[2] - l1[2]) < 2e-4, 'mushroom keeps the same local anchor as the planet spins');

  // Glitch turns, dance rock, Spin extra spin + vertical squash and frozen bob
  // are all included in the attachment transform.
  checkAttached({ ...basePlanet, glitchRotY: Math.PI / 2, glitchRotZ: 0.3 }, 1, 'glitch: ');
  checkAttached({ ...basePlanet, danceRoll: 0.3, danceY: 0.07 }, 1, 'dance: ');
  checkAttached({ ...basePlanet, spinAngle: 0.7, spinSquash: 0.55 }, 1, 'spin squash: ');
  checkAttached({ ...basePlanet, frozen: true, freezeBobY: 0.13 }, 1, 'frozen: ');
  // Imploder/Rift shrink factor is honoured too.
  checkAttached({ ...basePlanet, suckScale: 0.6 }, 0.6, 'shrunk: ');

  // Growth: sprouts start at zero size and scale up; grown mushrooms are
  // clearly visible and rotate with the planet.
  const M0 = mushroomOnPlanetMatrix(basePlanet, { ...m, age: 0 }, time);
  assert.ok(Math.hypot(M0[4], M0[5], M0[6]) < 1e-9, 'age 0 sprout has zero height');
  const MGrowing = mushroomOnPlanetMatrix(basePlanet, { ...m, age: 0.15, growTime: 0.5 }, time);
  const MFull = mushroomOnPlanetMatrix(basePlanet, { ...m, age: 0.5, growTime: 0.5 }, time);
  assert.ok(Math.hypot(MGrowing[4], MGrowing[5], MGrowing[6]) > 0 && Math.hypot(MGrowing[4], MGrowing[5], MGrowing[6]) < Math.hypot(MFull[4], MFull[5], MFull[6]), 'mushroom grows with age');
  const MFullAfter = mushroomOnPlanetMatrix(basePlanet, { ...m, age: 2, growTime: 0.5 }, time);
  assert.ok(Math.hypot(MFullAfter[4] - MFull[4], MFullAfter[5] - MFull[5], MFullAfter[6] - MFull[6]) < 1e-9, 'grown mushroom keeps its full size');

  // Gameplay: plantMushroom converts the world-space hit normal into planet
  // object space using the inverse current orientation, so the original
  // mushroom sits exactly at the world impact direction at landing and then
  // spins with the surface when the planet's spin advances.
  const { game } = makeGame(71);
  game.reset();
  game.setStars([]);
  const P = addPlanet(game, 0, 1.6, -1.6, 0.24);
  P.tiltX = 0.4; P.tiltZ = -0.3; P.spin = 1.2; P.glitchRotY = 0.7; P.glitchRotZ = -0.2; P.danceRoll = 0.15;
  const hitPoint = [P.x, P.y, P.z + P.radius]; // world +Z side toward the thrower
  game.plantMushroom(P, hitPoint, [0, 0, -1]);
  const orig = P.mushrooms[0];
  assert.ok(Math.abs(Math.hypot(orig.nx, orig.ny, orig.nz) - 1) < 1e-6, 'stored anchor is a unit object-space normal');
  const R = planetOrientationMatrix(P);
  const worldAtPlant = norm([R[0] * orig.nx + R[4] * orig.ny + R[8] * orig.nz, R[1] * orig.nx + R[5] * orig.ny + R[9] * orig.nz, R[2] * orig.nx + R[6] * orig.ny + R[10] * orig.nz]);
  assert.ok(worldAtPlant[2] > 0.999, 'hit normal maps back to the +Z impact side through the planet orientation');
  // spin the planet forward: same local anchor, new world direction + position
  P.spin += Math.PI * 0.5;
  const MNow = mushroomOnPlanetMatrix(P, orig, 0);
  const worldNow = norm([MNow[12] - P.x, MNow[13] - P.y, MNow[14] - P.z]);
  assert.ok(dot(worldNow, worldAtPlant) < 0.95, 'planted mushroom rotates away with the spinning planet');
  const R2 = planetOrientationMatrix(P);
  const expNow = norm([R2[0] * orig.nx + R2[4] * orig.ny + R2[8] * orig.nz, R2[1] * orig.nx + R2[5] * orig.ny + R2[9] * orig.nz, R2[2] * orig.nx + R2[6] * orig.ny + R2[10] * orig.nz]);
  assert.ok(dot(worldNow, expNow) > 1 - 1e-6, 'rendered mushroom follows the planet orientation after spinning');
  assert.ok(near(Math.hypot(MNow[12] - P.x, MNow[13] - P.y, MNow[14] - P.z), 0.94 * P.radius, 1e-4), 'rotated mushroom base still sits on the surface');
});

// ----------------------------------------------------- shaders/scene/wiring -
test('scene renders planet mushrooms and flying toadstools with the red-spot shader; main passes mushrooms in both views', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildMushroom') && scene.includes('MUSHROOM_VS') && scene.includes('MUSHROOM_FS'), 'mushroom mesh + shader wired in scene');
  assert.ok(scene.includes("this.mushroomProg = createProgram(gl, MUSHROOM_VS, MUSHROOM_FS, 'mushroom')"));
  assert.ok(scene.includes('mushroomOnPlanetMatrix') && scene.includes('hasPlanetMushrooms'), 'planet-attached mushroom drawing');
  assert.ok(scene.includes("import { planetOrientationMatrix } from './planet-orientation.js'") && scene.includes('export function mushroomOnPlanetMatrix'), 'mushroom matrix exported + uses shared planet orientation');
  assert.ok(scene.includes('planetOrientationMatrix(planet)') && scene.includes('m4scale(orbR)') && scene.includes('m4translation(planet.x, planet.y + bobY + danceY, planet.z)'), 'mushroom matrix is composed with the planet model (translation, orientation, scale) so it spins with the planet');
  assert.ok(scene.includes('hasFlyingMushrooms') && scene.includes('mushrooms.length > 0'), 'flying mushroom drawing receives projectile list');
  assert.ok(scene.includes('p.mushrooms') && scene.includes('mushroomCount'), 'draws each planet mushroom');
  assert.ok(scene.includes('MUSHROOM_PLANET_SCALE') && scene.includes('MUSHROOM_PROJECTILE_SCALE'));
  const main = read('src/main.js');
  assert.equal(main.split('mushrooms: game.projectiles.mushrooms').length - 1, 2, 'both XR and desktop views receive mushrooms');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'mushroom') return this.fireMushroom("));
  assert.ok(game.includes('plantMushroom(') && game.includes('updatePlanetMushrooms(dt)'));
  assert.ok(game.includes("onMushroomHitPlanet") && game.includes('spawnMushroom('));
  assert.ok(game.includes('MUSHROOM_SPORE_COLOR') && game.includes('MUSHROOM_SPOT_COLOR'));
  assert.ok(game.includes("import { planetOrientationMatrix } from './planet-orientation.js'") && game.includes('m4invert(orient)') && game.includes('const lx = inv[0] * nx + inv[4] * ny + inv[8] * nz;'), 'plantMushroom converts the world hit normal into planet object space');
  const orientSrc = read('src/planet-orientation.js');
  assert.ok(orientSrc.includes('export function planetOrientationMatrix(planet)') && orientSrc.includes('m4rotY(spin)') && orientSrc.includes('m4rotX(glitchRX)') && orientSrc.includes('m4rotZ(danceRoll)') && orientSrc.includes('m4scale(1, squash, 1)') && orientSrc.includes('m4rotY(extraSpin)'), 'shared orientation matches planetModel (spin, tilt, glitch, dance, Spin squash)');
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('MUSHROOM_VS') && shaderCheck.includes('MUSHROOM_FS') && shaderCheck.includes("check('mushroom-red-spots'"), 'shader-check compiles the mushroom shader');
  const html = read('index.html');
  assert.ok(/mushroom/i.test(html), 'landing page mentions the mushroom');
  const readme = read('README.md');
  assert.ok(readme.includes('Mushroom') && readme.includes('object space') && readme.includes('spin with the planet'), 'README documents the mushroom attachment + spinning with the planet');
});

console.log(`\n${passed} mushroom tests passed.`);
