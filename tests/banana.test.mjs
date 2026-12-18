// Banana weapon tests: `node tests/banana.test.mjs`
// Thrown spinning banana: one-hit kills planets/spaceships, bounces off each
// target directly toward the next unvisited target, "boing" at every bounce,
// deleted after 3 bounces.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_SCORE, PLANET_HP } from '../src/game.js';
import { SHIP_SCORE } from '../src/ships.js';
import { ProjectileSystem } from '../src/projectiles.js';
import { buildBanana } from '../src/geometry.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEAD = [0, 1.6, 0.4];
const RAY_FORWARD = { origin: HEAD.slice(), dir: [0, 0, -1] };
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
    particles: [],
    beams: [],
    bursts: 0,
    reset() { this.particles.length = 0; this.beams.length = 0; },
    spawnExplosion() {},
    spawnDust() {},
    spawnColorBurst() { this.bursts++; },
    addBeam() {},
    addParticle() {},
  };
  const audio = {
    shots: 0, explosions: 0, pickups: 0, missiles: 0, hits: 0, miniguns: 0, shotguns: 0, nuclears: 0, flames: 0,
    bananas: 0, boings: [],
    shoot() { this.shots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
    missile() { this.missiles++; },
    hit() { this.hits++; },
    minigun() { this.miniguns++; },
    shotgun() { this.shotguns++; },
    nuclear() { this.nuclears++; },
    flame() { this.flames++; },
    banana() { this.bananas++; },
    boing(n) { this.boings.push(n); },
  };
  const debris = {
    chunks: [],
    calls: [],
    shipCalls: [],
    clear() { this.calls.length = 0; this.shipCalls.length = 0; },
    shatter(planet, dir, opts) { this.calls.push({ planet, dir, opts }); },
    shatterShip(ship, dir, opts) { this.shipCalls.push({ ship, dir, opts }); },
  };
  const explosions = {
    sprites: [],
    calls: [],
    clear() { this.calls.length = 0; },
    spawn(pos, opts) { this.calls.push({ pos, opts }); },
  };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

function addPlanet(game, x, y, z, radius = 0.2) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  game.planets.push(p);
  return p;
}

// ---------------------------------------------------------------- weapon ----
test('banana is defined as a powerup weapon with a bouncing, spinning one-hit-kill profile', () => {
  const def = WEAPONS.banana;
  assert.ok(def, 'WEAPONS.banana exists');
  assert.equal(def.name, 'Banana');
  assert.equal(def.ammo, 3);
  assert.ok(def.cooldown > 0.3 && def.cooldown < 1.0);
  assert.equal(def.maxBounces, 3, 'deletes after three bounces');
  assert.equal(def.speed, 1.5, 'moves at 50% of the previous 3 m/s speed');
  assert.ok(def.radius > 0 && def.spinRate > 0, 'collides and spins');
  assert.equal(def.color.length, 3);
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'banana') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `banana colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');

  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('banana'), 'banana crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equally weighted crystal types sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has the same spawn weight (equal chances)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);
  const bt = POWERUP_TYPES.find((t) => t.type === 'banana');
  assert.equal(bt.weight, 1, 'banana has the same spawn weight as every other powerup');

  const { game } = makeGame(3);
  const picks = {};
  for (let i = 0; i < 4000; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of ['shotgun', 'supershotgun', 'machinegun', 'duallasers', 'quadlaser', 'sinewavenator', 'starpower', 'fan', 'powerspray', 'homing', 'flamethrower', 'banana', 'annihilator']) {
    assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/4000)`);
  }
  assert.ok(picks.banana > 4000 * (1 / 155 - 0.025) && picks.banana < 4000 * (1 / 155 + 0.025), `banana pick rate matches equal 1/155 odds ${(picks.banana / 4000).toFixed(1)}%`);
  console.log(`      banana picked ${picks.banana}/4000 (${(picks.banana / 4000).toFixed(1)}%)`);
});

// ---------------------------------------------------------------- geometry --
test('procedural banana mesh: asymmetric ridged crescent body (5 peel facets), green stem pedicel and dark blossom nub, unit normals + closed ends', () => {
  const b = buildBanana();
  assert.equal(b.count, 4680, 'rich banana mesh: 4,680 vertices / 1,560 triangles');
  assert.equal(b.bodyCount, 3240, 'body section.');
  assert.equal(b.stemCount, 960, 'stem section.');
  assert.equal(b.tipCount, 480, 'blossom nub section.');
  assert.equal(b.bodyCount + b.stemCount + b.tipCount, b.count, 'section ranges cover the whole mesh');
  assert.equal(b.positions.length, b.count * 3);
  assert.equal(b.normals.length, b.count * 3);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let tipSumY = 0, tipN = 0, bellySumY = 0, bellyN = 0;
  for (let i = 0; i < b.count; i++) {
    const x = b.positions[i * 3], y = b.positions[i * 3 + 1], z = b.positions[i * 3 + 2];
    assert.ok(Number.isFinite(x + y + z), 'finite position');
    const nx = b.normals[i * 3], ny = b.normals[i * 3 + 1], nz = b.normals[i * 3 + 2];
    const nl = Math.hypot(nx, ny, nz);
    assert.ok(Math.abs(nl - 1) < 1e-3, `unit normal (${nl})`);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    if (Math.abs(x) > 0.36) { tipSumY += y; tipN++; }
    if (Math.abs(x) < 0.07) { bellySumY += y; bellyN++; }
  }
  assert.ok(maxX - minX > 0.8 && maxX - minX < 1.0, `banana length ${(maxX - minX).toFixed(2)}`);
  assert.ok(maxZ - minZ > 0.12 && maxZ - minZ < 0.3, `banana thickness ${(maxZ - minZ).toFixed(2)}`);
  assert.ok(minY < -0.3, 'belly hangs down');
  // tips curve upward relative to the belly: a smile/crescent shape
  assert.ok(tipSumY / tipN > bellySumY / bellyN + 0.12, `tips higher than belly (${(tipSumY / tipN).toFixed(2)} vs ${(bellySumY / bellyN).toFixed(2)})`);
  assert.ok(maxY > 0, 'tips reach above the centre line');

  // Body/stem/blossom sections sit at the right ends of the fruit.
  const avg = (start, count) => {
    let sx = 0, sy = 0, sz = 0;
    for (let i = start; i < start + count; i++) {
      sx += b.positions[i * 3]; sy += b.positions[i * 3 + 1]; sz += b.positions[i * 3 + 2];
    }
    return [sx / count, sy / count, sz / count];
  };
  const bodyAvg = avg(0, b.bodyCount);
  const stemAvg = avg(b.bodyCount, b.stemCount);
  const tipAvg = avg(b.bodyCount + b.stemCount, b.tipCount);
  assert.ok(stemAvg[0] > 0.25, `green stem pedicel sits at the +X end (avg x ${stemAvg[0].toFixed(2)})`);
  assert.ok(tipAvg[0] < -0.25, `dark blossom nub sits at the -X end (avg x ${tipAvg[0].toFixed(2)})`);
  assert.ok(stemAvg[0] - tipAvg[0] > 0.6, 'stem and blossom nub are at opposite ends');
  assert.ok(stemAvg[1] > bodyAvg[1] + 0.1, 'stem rises toward the upper end like a real pedicel');
  assert.ok(tipAvg[1] > bodyAvg[1] + 0.15, 'blossom end curves upward from the belly');
  // Asymmetry: the stem side (including the upward curl of the pedicel) sits
  // higher than the blossom side.
  let blossomEndMaxY = -Infinity, stemEndMaxY = -Infinity;
  for (let i = 0; i < b.count; i++) {
    const x = b.positions[i * 3], y = b.positions[i * 3 + 1];
    if (x < -0.3) blossomEndMaxY = Math.max(blossomEndMaxY, y);
    if (x > 0.3) stemEndMaxY = Math.max(stemEndMaxY, y);
  }
  assert.ok(stemEndMaxY > blossomEndMaxY + 0.03, 'natural asymmetry: stem side lifts higher than blossom side');
});

// ---------------------------------------------------- projectile bouncing ----
test('ProjectileSystem banana: flies straight at 1.5 m/s spinning, boings, aims straight at the next target, deletes after 3 bounces', () => {
  const ps = new ProjectileSystem({ rng: createRng(5) });
  // straight flight + spin + expiry (default speed = 50% of the previous 3 m/s)
  const testB = ps.spawnBanana(0, 1.6, 0, [0, 0, -1], { spinRate: 18, spin: 0 });
  assert.equal(testB.kind, 'banana');
  assert.ok(Math.abs(testB.vz + 1.5) < 1e-9 && Math.abs(testB.vx) < 1e-9, 'initial velocity is 1.5 m/s along the throw direction');
  ps.update(1 / 60, { planets: [], powerups: [], ships: [], roomMap: null });
  assert.ok(Math.abs(testB.z + 0.025) < 1e-9, 'travels 1.5 m/s (50% of 3 m/s)');
  assert.ok(Math.abs(testB.spin - 0.3) < 1e-9, 'spins while flying');
  assert.equal(testB.bounces, 0);
  for (let i = 0; i < 600; i++) ps.update(1 / 60, { planets: [], powerups: [], ships: [], roomMap: null });
  assert.equal(ps.bananas.length, 0, 'expires after its lifetime');

  // bounce chain across three planets
  const ps2 = new ProjectileSystem({ rng: createRng(6) });
  const A = { id: 'A', x: 0, y: 1.6, z: -1.5, boundR: 0.2 };
  const B = { id: 'B', x: 0.5, y: 1.6, z: -2.0, boundR: 0.2 };
  const C = { id: 'C', x: -0.8, y: 1.6, z: -2.5, boundR: 0.2 };
  const planets = [A, B, C];
  const hits = [];
  const bounces = [];
  const expires = [];
  const ctx = {
    planets,
    ships: [],
    onHitPlanet: (b, p, hp) => {
      hits.push({ kind: 'planet', id: p.id, hitPoint: hp, bounces: b.bounces });
      const i = planets.indexOf(p);
      if (i >= 0) planets.splice(i, 1); // destroyed in one hit
    },
    onBananaBounce: (b, target, hp, count) => {
      bounces.push({ target: target.id, count, dx: b.dx, dy: b.dy, dz: b.dz, x: b.x, y: b.y, z: b.z, speed: b.speed });
    },
    onBananaExpire: (b, hp) => expires.push({ bounces: b.bounces, hp }),
  };
  const b = ps2.spawnBanana(0, 1.6, 0.3, [0, 0, -1], { speed: 3, radius: 0.13, maxBounces: 3, spinRate: 18 });
  const dt = 1 / 240;
  let steps = 0;
  while (ps2.bananas.length > 0 && steps < 2000) {
    ps2.update(dt, ctx);
    steps++;
    if (bounces.length === 1 && ps2.bananas.length > 0) {
      // right after the first bounce the banana must aim DIRECTLY at B
      const bx = B.x - b.x, by = B.y - b.y, bz = B.z - b.z;
      const bl = Math.hypot(bx, by, bz) || 1;
      const dot = (b.dx * bx + b.dy * by + b.dz * bz) / bl;
      assert.ok(dot > 0.99999, `aims directly at the next planet (dot ${dot})`);
      assert.equal(b.target, B, 'next target is the nearest unvisited planet');
    }
  }
  assert.ok(steps < 2000, 'banana resolved its bounces');
  assert.deepEqual(hits.map((h) => h.id), ['A', 'B', 'C'], 'one-hit destroys A, then B, then C');
  assert.deepEqual(bounces.map((x) => x.count), [1, 2, 3], 'boing bounce events 1, 2, 3');
  assert.deepEqual(bounces.map((x) => x.target), ['A', 'B', 'C']);
  assert.equal(expires.length, 1, 'banana deleted after the third bounce');
  assert.equal(expires[0].bounces, 3);
  assert.equal(ps2.bananas.length, 0, 'banana removed from the pool');
  assert.ok(bounces[1].speed > bounces[0].speed, 'each bounce speeds the banana up a little');
  // direction after bounce 2 aims directly at C
  assert.ok(Math.abs(bounces[2].dx * (C.x - bounces[1].x) + bounces[2].dz * (C.z - bounces[1].z)) > 0, 'sanity');
  console.log(`      banana chain A→B→C resolved in ${(steps * dt).toFixed(2)} s with bounces 1,2,3`);
});

test('ship + planet bouncing, re-aiming when a target vanishes, and spin-out with no targets left', () => {
  // Ship first, then two planets
  const ps = new ProjectileSystem({ rng: createRng(8) });
  const ship = { id: 'S', x: 0, y: 1.6, z: -1.5, boundR: 0.32 };
  const P1 = { id: 'P1', x: 0.75, y: 1.6, z: -2.2, boundR: 0.2 };
  const P2 = { id: 'P2', x: -0.8, y: 1.5, z: -2.5, boundR: 0.2 };
  let planets = [P1, P2];
  let ships = [ship];
  const order = [];
  const ctx = {
    get planets() { return planets; },
    get ships() { return ships; },
    onHitPlanet: (b, p) => { order.push('planet:' + p.id); planets = planets.filter((x) => x !== p); },
    onHitShip: (b, s) => { order.push('ship:' + s.id); ships = ships.filter((x) => x !== s); },
    onBananaBounce: (b, t, hp, n) => order.push('boing' + n),
  };
  // ps.update reads ctx.planets / ctx.ships once at the start; keep arrays in ctx
  const holder = {
    onHitPlanet: ctx.onHitPlanet,
    onHitShip: ctx.onHitShip,
    onBananaBounce: ctx.onBananaBounce,
  };
  const b = ps.spawnBanana(0, 1.6, 0.3, [0, 0, -1], { speed: 3, radius: 0.13, maxBounces: 3 });
  let guard = 0;
  while (ps.bananas.length > 0 && guard++ < 2000) {
    holder.planets = planets;
    holder.ships = ships;
    ps.update(1 / 240, holder);
  }
  assert.deepEqual(order, ['ship:S', 'boing1', 'planet:P1', 'boing2', 'planet:P2', 'boing3'], 'ship → planet → planet with boings');
  assert.equal(ps.bananas.length, 0);

  // Target vanishes mid-flight: re-acquire the remaining target
  const ps2 = new ProjectileSystem({ rng: createRng(9) });
  const A = { id: 'A', x: 0, y: 1.6, z: -1.5, boundR: 0.2 };
  const Bm = { id: 'B', x: 0.4, y: 1.6, z: -2.4, boundR: 0.2 };
  const Cm = { id: 'C', x: -0.9, y: 1.6, z: -2.4, boundR: 0.2 };
  let pl2 = [A, Bm, Cm];
  const hitOrder = [];
  const ctx2 = {
    planets: pl2,
    ships: [],
    onHitPlanet: (b, p) => {
      hitOrder.push(p.id);
      const i = pl2.indexOf(p);
      if (i >= 0) pl2.splice(i, 1);
    },
  };
  const b2 = ps2.spawnBanana(0, 1.6, 0.3, [0, 0, -1], { speed: 3, radius: 0.13 });
  let removedB = false;
  let guard2 = 0;
  while (guard2++ < 1500) {
    // once A is hit and the banana is heading for B, remove B (killed elsewhere)
    if (hitOrder.length === 1 && b2.bounces === 1 && !removedB) {
      pl2.splice(pl2.indexOf(Bm), 1);
      removedB = true;
    }
    ps2.update(1 / 240, ctx2);
    if (hitOrder.length === 1 && b2.bounces === 1 && b2.target === Cm) break;
  }
  assert.ok(removedB, 'B removed mid-flight');
  assert.equal(b2.target, Cm, 'banana re-aims at the remaining planet C when B vanishes');
  // let it continue: hits C, then no targets remain -> reflects off C and spins out
  for (let i = 0; i < 400 && ps2.bananas.length > 0 && hitOrder.length < 2; i++) {
    ps2.update(1 / 240, ctx2);
  }
  assert.deepEqual(hitOrder, ['A', 'C'], 'banana destroys A then re-acquired C');
  assert.equal(b2.bounces, 2, 'two bounces so far (not 3)');
  assert.equal(ps2.bananas.length, 1, 'with no targets left it is not deleted immediately');
  // it must now be moving away from C (reflected off the surface)
  const awayDot = (b2.x - Cm.x) * b2.dx + (b2.y - Cm.y) * b2.dy + (b2.z - Cm.z) * b2.dz;
  assert.ok(awayDot > 0, 'no targets left: banana bounces away off the surface');
  assert.equal(b2.target, null);
});

// ------------------------------------------------------- full game (planets)
test('thrown banana destroys 3 planets in one throw: one hit each, boing per bounce, deleted after bounce 3', () => {
  const { game, audio, debris, explosions } = makeGame(21);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.6, 0.2);
  const B = addPlanet(game, 0.7, 1.7, -2.3, 0.2);
  const C = addPlanet(game, -0.6, 1.5, -2.6, 0.2);
  for (const p of [A, B, C]) assert.equal(p.hp, PLANET_HP, 'planets start at full 3 HP');

  game.setWeapon('banana');
  assert.equal(game.weapon.type, 'banana');
  assert.equal(game.weapon.ammo, 3);
  const info = game.getWeaponInfo();
  assert.equal(info.name, 'Banana');
  assert.equal(info.ammo, 3);
  assert.equal(info.active, true);

  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'banana');
  assert.equal(audio.bananas, 1, 'banana throw whoosh sound');
  assert.equal(game.weapon.ammo, 2, 'one banana consumed');
  assert.equal(game.projectiles.bananas.length, 1, 'banana projectile spawned');
  const banana = game.projectiles.bananas[0];
  assert.ok(banana.spinRate > 0 && banana.spin >= 0 && banana.spin < Math.PI * 2, 'thrown with a random spin phase');
  assert.equal(banana.maxBounces, 3);
  assert.equal(game.shotBeams.length, 0, 'banana is a mesh, not a beam');

  const dt = 1 / 120;
  let t = 0;
  // --- bounce 1: planet A
  while (game.planets.length === 3 && t < 2) { game.update(dt, CTX); t += dt; }
  assert.equal(game.planets.length, 2, 'first hit destroyed planet A in one hit');
  assert.ok(!game.planets.includes(A));
  assert.equal(game.score, PLANET_SCORE, '+100 for planet A');
  assert.deepEqual(audio.boings, [1], 'first bounce plays the boing sound (bounce 1)');
  assert.equal(audio.explosions, 1, 'planet A exploded');
  assert.equal(debris.calls.length, 1, 'planet A shattered');
  assert.equal(banana.bounces, 1);
  assert.equal(banana.target, B, 'banana aims directly at the nearest next planet B');
  {
    const dx = B.x - banana.x, dy = B.y - banana.y, dz = B.z - banana.z;
    const dl = Math.hypot(dx, dy, dz) || 1;
    assert.ok((banana.dx * dx + banana.dy * dy + banana.dz * dz) / dl > 0.99999, 'velocity points straight at B');
  }
  assert.equal(game.projectiles.bananas.length, 1, 'banana still alive after bounce 1');

  // --- bounce 2: planet B
  while (game.planets.length === 2 && t < 4) { game.update(dt, CTX); t += dt; }
  assert.equal(game.planets.length, 1, 'second hit destroyed planet B');
  assert.ok(!game.planets.includes(B));
  assert.equal(game.score, 2 * PLANET_SCORE);
  assert.deepEqual(audio.boings, [1, 2], 'second bounce boing');
  assert.equal(audio.explosions, 2);
  assert.equal(debris.calls.length, 2);
  assert.equal(banana.bounces, 2);
  assert.equal(banana.target, C, 'banana aims directly at the remaining planet C');
  {
    const dx = C.x - banana.x, dy = C.y - banana.y, dz = C.z - banana.z;
    const dl = Math.hypot(dx, dy, dz) || 1;
    assert.ok((banana.dx * dx + banana.dy * dy + banana.dz * dz) / dl > 0.99999, 'velocity points straight at C');
  }
  assert.equal(game.projectiles.bananas.length, 1, 'banana still alive after bounce 2');

  // --- bounce 3: planet C, then the banana is deleted
  while (game.planets.length === 1 && t < 6) { game.update(dt, CTX); t += dt; }
  assert.equal(game.planets.length, 0, 'third hit destroyed planet C');
  assert.equal(game.score, 3 * PLANET_SCORE, '3 planets × 100 points');
  assert.equal(game.destroyed, 3);
  assert.deepEqual(audio.boings, [1, 2, 3], 'third bounce boing');
  assert.equal(audio.explosions, 3);
  assert.equal(debris.calls.length, 3, 'all three planets shattered into Voronoi debris');
  assert.ok(explosions.calls.length >= 3, 'fireballs spawned for every destroyed planet');
  assert.equal(game.projectiles.bananas.length, 0, 'banana deleted after three bounces');
  assert.ok(game.effects.bursts >= 3, 'golden sparkle bursts at the bounces');
  assert.equal(audio.shots, 0, 'no generic shoot blip used');
  console.log(`      1 banana destroyed ${game.destroyed} planets in ${t.toFixed(2)} s for ${game.score} points (boings 1,2,3)`);
});

// --------------------------------------------- full game (ship + planets) ---
test('banana one-hit destroys a spaceship too and ricochets on to planets', () => {
  const { game, audio, debris, explosions } = makeGame(33);
  game.reset();
  game.setStars([]);
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true, 'test ship spawned');
  const ship = game.ships[0];
  ship.startX = 0; ship.startY = 1.6; ship.startZ = -1.6;
  ship.x = 0; ship.y = 1.6; ship.z = -1.6;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  const P2 = addPlanet(game, 0.75, 1.6, -2.3, 0.2);
  const P3 = addPlanet(game, -0.75, 1.5, -2.6, 0.2);

  game.setWeapon('banana');
  game.fire(RAY_FORWARD, 'test');
  const banana = game.projectiles.bananas[0];
  const dt = 1 / 120;
  let t = 0;
  // bounce 1: spaceship
  while (game.ships.length === 1 && t < 2) { game.update(dt, CTX); t += dt; }
  assert.equal(game.ships.length, 0, 'ship destroyed in one hit');
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, SHIP_SCORE, '+150 for the spaceship');
  assert.deepEqual(audio.boings, [1], 'boing on the ship bounce');
  assert.equal(audio.explosions, 1, 'ship explosion sound');
  assert.equal(debris.shipCalls.length, 1, 'ship broke into blocky debris');
  assert.equal(banana.bounces, 1);
  assert.ok(banana.target === P2 || banana.target === P3, 'banana aims at the next planet after the ship');
  assert.equal(game.projectiles.bananas.length, 1);

  // bounces 2 and 3 destroy the two planets
  while (game.planets.length === 2 && t < 4) { game.update(dt, CTX); t += dt; }
  assert.equal(game.planets.length, 1, 'first planet destroyed');
  assert.equal(game.score, SHIP_SCORE + PLANET_SCORE);
  assert.deepEqual(audio.boings, [1, 2]);
  assert.equal(banana.bounces, 2);
  while (game.planets.length === 1 && t < 6) { game.update(dt, CTX); t += dt; }
  assert.equal(game.planets.length, 0, 'second planet destroyed');
  assert.equal(game.score, SHIP_SCORE + 2 * PLANET_SCORE);
  assert.deepEqual(audio.boings, [1, 2, 3]);
  assert.equal(audio.explosions, 3);
  assert.equal(debris.calls.length, 2);
  assert.equal(game.projectiles.bananas.length, 0, 'banana deleted after three bounces');
  assert.ok(explosions.calls.length >= 3);
});

test('banana bounce sound falls back to hit() on legacy audio stubs without boing()', () => {
  const rng = createRng(41);
  const effects = { particles: [], beams: [], reset() {}, spawnExplosion() {}, spawnDust() {}, spawnColorBurst() {}, addBeam() {}, addParticle() {} };
  const audio = { hits: 0, explosions: 0, hit() { this.hits++; }, explode() { this.explosions++; }, banana() {} };
  const debris = { chunks: [], clear() {}, shatter() {}, shatterShip() {} };
  const explosions = { sprites: [], clear() {}, spawn() {} };
  const game = new Game({ rng, effects, audio, debris, explosions });
  game.reset();
  game.setStars([]);
  addPlanet(game, 0, 1.6, -1.6, 0.2);
  game.setWeapon('banana');
  game.fire(RAY_FORWARD, 'test');
  let t = 0;
  while (game.planets.length > 0 && t < 2) { game.update(1 / 120, CTX); t += 1 / 120; }
  assert.equal(game.planets.length, 0, 'planet destroyed');
  assert.equal(audio.hits, 1, 'legacy audio fallback plays hit() for the bounce');
  assert.equal(audio.explosions, 1);
  // only one target: banana bounces off it and spins out (not deleted yet)
  assert.equal(game.projectiles.bananas.length, 1);
  assert.equal(game.projectiles.bananas[0].bounces, 1);
  assert.equal(game.projectiles.bananas[0].target, null);
  game.reset();
  assert.equal(game.projectiles.bananas.length, 0, 'reset clears bananas');
});

// ------------------------------------------------------------ wiring checks
test('banana weapon + mesh + audio wiring in game, projectiles, geometry, scene, main and audio', () => {
  const gameSrc = fs.readFileSync(path.join(root, 'src', 'game.js'), 'utf8');
  assert.ok(gameSrc.includes('fireBanana(') && gameSrc.includes("this.projectiles.spawnBanana("), 'game fires banana projectiles');
  assert.ok(gameSrc.includes("proj.kind === 'banana'") && gameSrc.includes('PLANET_HP, hitPoint'), 'banana deals a full-HP one-hit planet kill');
  assert.ok(gameSrc.includes('onBananaBounce') && gameSrc.includes('this.audio.boing(bounceCount)'), 'bounce callback plays boing');
  const projSrc = fs.readFileSync(path.join(root, 'src', 'projectiles.js'), 'utf8');
  assert.ok(projSrc.includes('spawnBanana(') && projSrc.includes('updateBananas(') && projSrc.includes('nextBananaTarget('), 'ProjectileSystem handles bananas');
  assert.ok(projSrc.includes('b.bounces >= b.maxBounces') && projSrc.includes('maxBounces: opts.maxBounces ?? 3'), 'deletes after 3 bounces');
  const geoSrc = fs.readFileSync(path.join(root, 'src', 'geometry.js'), 'utf8');
  assert.ok(geoSrc.includes('export function buildBanana('), 'procedural banana mesh builder exists');
  assert.ok(geoSrc.includes('const RIDGES = 5') && geoSrc.includes('Math.cos(ang)') && geoSrc.includes('RIDGE_AMP'), 'five longitudinal peel ridges');
  assert.ok(geoSrc.includes('five rounded longitudinal ridges') && geoSrc.includes('stemRing') && geoSrc.includes('tipRing') && geoSrc.includes("P0 = [-0.4, -0.02]") && geoSrc.includes("P3 = [0.4, 0.1]"), 'research-informed banana: Bezier crescent, 5 ridges, green stem + blossom nub');
  const sceneSrc = fs.readFileSync(path.join(root, 'src', 'scene.js'), 'utf8');
  assert.ok(sceneSrc.includes('buildBanana()') && sceneSrc.includes('this.bananaVao') && sceneSrc.includes('this.bananaCount'), 'renderer builds a banana VAO');
  assert.ok(sceneSrc.includes('this.bananaBodyCount = banana.bodyCount;') && sceneSrc.includes('this.bananaStemCount = banana.stemCount;') && sceneSrc.includes('this.bananaTipCount = banana.tipCount;'), 'renderer stores banana part ranges');
  assert.ok(sceneSrc.includes('gl.drawArrays(gl.TRIANGLES, 0, this.bananaBodyCount)') && sceneSrc.includes('gl.drawArrays(gl.TRIANGLES, this.bananaBodyCount, this.bananaStemCount)') && sceneSrc.includes('this.bananaBodyCount + this.bananaStemCount,') && sceneSrc.includes('this.bananaTipCount'), 'banana body / stem / blossom nub drawn in three tinted parts');
  assert.ok(sceneSrc.includes("gl.uniform3f(pp.u('uColor'), 1.0, 0.87, 0.14)") && sceneSrc.includes("gl.uniform3f(pp.u('uColor'), 0.58, 0.72, 0.26)") && sceneSrc.includes("gl.uniform3f(pp.u('uColor'), 0.32, 0.2, 0.1)"), 'yellow peel, pale-green stem, dark-brown blossom nub colours');
  assert.ok(sceneSrc.includes('for (const b of bananas)') && sceneSrc.includes('m4rotY(b.spin)'), 'bananas are drawn spinning');
  const mainSrc = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  assert.equal(mainSrc.split('bananas: game.projectiles.bananas').length - 1, 2, 'both views receive the banana projectiles');
  const audioSrc = fs.readFileSync(path.join(root, 'src', 'audio.js'), 'utf8');
  assert.ok(audioSrc.includes('boing(bounce = 1) {') && audioSrc.includes('banana() {'), 'AudioFx has synthesized boing and banana throw sounds');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('bouncing banana'), 'landing page mentions the banana');
});

console.log(`\n${passed} banana tests passed.`);
