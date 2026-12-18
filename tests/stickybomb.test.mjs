// Sticky Bomb weapon tests: `node tests/stickybomb.test.mjs`
// Sticks to planets/spaceships, counts down 3 s, detonates with a 2x-size
// explosion; its fragments collide with nearby objects and chain-explode them.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import {
  Game,
  WEAPONS,
  POWERUP_TYPES,
  PLANET_SCORE,
  PLANET_HP,
  STICKY_FUSE_TIME,
  STICKY_CHAIN_RADIUS,
  STICKY_FRAGMENTS_PER_TARGET,
  STICKY_SPRAY_FRAGMENTS,
  STICKY_FRAGMENT_SPEED,
  STICKY_FRAGMENT_RADIUS,
  STICKY_EXPLOSION_SCALE,
  STICKY_BLAST_POWER,
} from '../src/game.js';
import { SHIP_SCORE, SHIP_FIREBALL_SIZE, SHIP_EXPLOSION_SCALE } from '../src/ships.js';
import { ProjectileSystem } from '../src/projectiles.js';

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
    explosionScales: [],
    reset() { this.particles.length = 0; this.beams.length = 0; },
    spawnExplosion(pos, palette, r, scale) { this.explosionScales.push(scale === undefined ? 1 : scale); },
    spawnDust() {},
    spawnColorBurst() { this.bursts++; },
    addBeam() {},
    addParticle(p) { this.particles.push(p); },
  };
  const audio = {
    shots: 0, explosions: 0, pickups: 0, missiles: 0, hits: 0, miniguns: 0, shotguns: 0, nuclears: 0, flames: 0,
    bananas: 0, boings: [], comets: 0, watermelons: 0,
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
    comet() { this.comets++; },
    watermelon() { this.watermelons++; },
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
test('sticky bomb is defined as a 3-ammo weapon with a 3 s fuse and 2x explosion constants', () => {
  const def = WEAPONS.stickybomb;
  assert.ok(def, 'WEAPONS.stickybomb exists');
  assert.equal(def.name, 'Sticky Bomb');
  assert.equal(def.ammo, 3, '3 ammo');
  assert.ok(def.cooldown > 0.3 && def.cooldown < 1.2);
  assert.equal(def.fuse, 3.0, '3 second countdown');
  assert.equal(STICKY_FUSE_TIME, 3.0);
  assert.equal(STICKY_EXPLOSION_SCALE, 2.0, 'sticky-triggered explosions are twice as large');
  assert.equal(STICKY_BLAST_POWER, 2.0, '2x blast/debris power');
  assert.equal(STICKY_CHAIN_RADIUS, 2.5);
  assert.equal(STICKY_FRAGMENTS_PER_TARGET, 2);
  assert.ok(STICKY_SPRAY_FRAGMENTS > 0 && STICKY_FRAGMENT_SPEED > 0 && STICKY_FRAGMENT_RADIUS > 0);
  assert.ok(def.speed > 0 && def.radius > 0 && def.spinRate > 0 && def.life > 0);
  assert.equal(def.color.length, 3);
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'stickybomb') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `stickybomb colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');

  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('stickybomb'), 'sticky bomb crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equally weighted crystal types sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has the same spawn weight (equal chances)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);
  const wt = POWERUP_TYPES.find((t) => t.type === 'stickybomb');
  assert.equal(wt.weight, 1, 'stickybomb has the same spawn weight as every other powerup');

  const { game } = makeGame(3);
  const picks = {};
  for (let i = 0; i < 4000; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of ['shotgun', 'supershotgun', 'machinegun', 'duallasers', 'quadlaser', 'sinewavenator', 'starpower', 'fan', 'powerspray', 'homing', 'flamethrower', 'banana', 'comet', 'watermelon', 'stickybomb', 'annihilator']) {
    assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/4000)`);
  }
  console.log(`      stickybomb picked ${picks.stickybomb}/4000 (${(picks.stickybomb / 4000).toFixed(1)}%)`);
});

// ---------------------------------------------------- sticky projectile -----
test('sticky bomb flies, sticks to a planet, rides it, counts down 3 s, then detonates once', () => {
  const ps = new ProjectileSystem({ rng: createRng(5) });
  // straight flight + expiry when missing
  const miss = ps.spawnStickyBomb(0, 1.6, 0, [0, 0, -1], { spinRate: 12, spin: 0 });
  assert.equal(miss.kind, 'sticky');
  assert.equal(miss.state, 'flying');
  assert.equal(miss.fuseMax, 3.0);
  assert.ok(Math.abs(miss.vz + 9) < 1e-9 && Math.abs(miss.vx) < 1e-9, 'flies straight at 9 m/s');
  ps.update(1 / 60, { planets: [], powerups: [], ships: [], roomMap: null });
  assert.ok(Math.abs(miss.z + 0.15) < 1e-9, 'travels 9 m/s');
  assert.ok(Math.abs(miss.spin - 0.2) < 1e-9, 'spins while flying');
  for (let i = 0; i < 300; i++) ps.update(1 / 60, { planets: [], powerups: [], ships: [], roomMap: null });
  assert.equal(ps.stickies.length, 0, 'missed sticky bomb expires in flight');

  // sticks to a planet, follows it, counts down exactly 3 s
  const ps2 = new ProjectileSystem({ rng: createRng(6) });
  const P = { id: 'P', x: 0, y: 1.6, z: -1.5, boundR: 0.25 };
  const planets = [P];
  const events = [];
  const ctx = {
    planets,
    ships: [],
    onStickyAttach: (s, target, hp) => events.push({ type: 'attach', target, hp: hp.slice(), fuse: s.fuse, ox: s.ox, oy: s.oy, oz: s.oz }),
    onStickyExplode: (s, target, pos) => {
      events.push({ type: 'explode', target, pos: pos.slice() });
      // simulate Game.explodeStickyTarget removing the destroyed planet
      const i = planets.indexOf(target);
      if (i >= 0) planets.splice(i, 1);
    },
  };
  const s = ps2.spawnStickyBomb(0, 1.6, 0.3, [0, 0, -1], { fuse: 3.0, radius: 0.12 });
  const dt = 1 / 240;
  let t = 0;
  let stuckAt = -1;
  while (stuckAt < 0 && t < 1) {
    ps2.update(dt, ctx);
    t += dt;
    if (s.state === 'stuck') stuckAt = t;
  }
  assert.ok(stuckAt > 0, 'sticky bomb hit the planet and stuck');
  assert.equal(events.length, 1);
  assert.equal(events[0].type, 'attach');
  assert.equal(events[0].target, P);
  assert.ok(events[0].fuse > 2.99 && events[0].fuse <= 3.0, `fuse starts at 3 s (${events[0].fuse})`);
  assert.ok(Math.abs(events[0].hp[2] - (-1.5 + 0.25 + 0.12)) < 0.02, 'sticks on the planet surface');
  assert.ok(s.fuse > 2.99, 'fuse counting from 3.0');
  // target moves: the stuck bomb rides along
  const ox = s.ox, oy = s.oy, oz = s.oz;
  P.x += 0.6;
  P.y += 0.25;
  ps2.update(dt, ctx);
  assert.ok(Math.abs(s.x - (P.x + ox)) < 1e-9 && Math.abs(s.y - (P.y + oy)) < 1e-9 && Math.abs(s.z - (P.z + oz)) < 1e-9, 'stuck bomb follows its target');
  // countdown: still attached just before 3 s after sticking
  let sinceStuck = t - stuckAt + dt;
  while (sinceStuck < 2.9) {
    ps2.update(dt, ctx);
    sinceStuck += dt;
  }
  assert.equal(events.length, 1, 'no explosion before 3 seconds');
  assert.ok(s.fuse > 0.05 && s.fuse < 0.15, `fuse counting down (${s.fuse.toFixed(3)} s left at ${sinceStuck.toFixed(2)} s)`);
  assert.equal(ps2.stickies.length, 1);
  let boomAt = -1;
  while (boomAt < 0 && sinceStuck < 3.3) {
    ps2.update(dt, ctx);
    sinceStuck += dt;
    if (events.length > 1) boomAt = sinceStuck;
  }
  assert.ok(boomAt >= 3.0 - 1e-6 && boomAt <= 3.0 + 2.5 * dt, `explodes 3 s after sticking (${boomAt.toFixed(4)} s)`);
  assert.equal(events[1].type, 'explode');
  assert.equal(events[1].target, P);
  assert.equal(events.filter((e) => e.type === 'explode').length, 1, 'detonates exactly once');
  assert.equal(ps2.stickies.length, 0, 'sticky bomb consumed by the explosion');
  console.log(`      sticky bomb stuck in ${stuckAt.toFixed(2)} s, detonated ${boomAt.toFixed(3)} s later`);
});

test('sticky bomb is removed harmlessly if its target is destroyed before the fuse ends', () => {
  const ps = new ProjectileSystem({ rng: createRng(7) });
  const P = { id: 'P', x: 0, y: 1.6, z: -1.5, boundR: 0.25 };
  const planets = [P];
  const events = [];
  const ctx = {
    planets,
    ships: [],
    onStickyAttach: () => events.push('attach'),
    onStickyExplode: () => events.push('explode'),
  };
  const s = ps.spawnStickyBomb(0, 1.6, 0.3, [0, 0, -1]);
  for (let i = 0; i < 120 && s.state !== 'stuck'; i++) ps.update(1 / 240, ctx);
  assert.equal(s.state, 'stuck');
  for (let i = 0; i < 120; i++) ps.update(1 / 240, ctx); // 0.5 s later
  assert.equal(s.fuse > 2 && s.fuse < 2.6, true);
  planets.length = 0; // target destroyed by something else
  ps.update(1 / 240, ctx);
  assert.equal(ps.stickies.length, 0, 'stuck bomb vanishes with its destroyed target');
  assert.ok(!events.includes('explode'), 'no explosion after the target is gone');
});

test('sticky fragments fly, collide with planets/ships, call onStickyShardHit and expire', () => {
  const ps = new ProjectileSystem({ rng: createRng(8) });
  const P = { id: 'P', x: 0, y: 1.6, z: -1.5, boundR: 0.25 };
  const planets = [P];
  const hits = [];
  const ctx = {
    planets,
    ships: [],
    floorY: 0,
    onStickyShardHit: (sh, target, hp) => hits.push({ target, hp: hp.slice(), aimed: sh.aimed }),
  };
  // aimed directly at the planet centre from 1 m in front
  const sh = ps.spawnStickyShard(0, 1.6, -0.5, 0, 0, -STICKY_FRAGMENT_SPEED, { radius: STICKY_FRAGMENT_RADIUS, life: 2, aimed: true });
  assert.equal(sh.kind, 'stickyShard');
  assert.equal(sh.aimed, true);
  for (let i = 0; i < 200 && ps.stickyShards.length > 0; i++) ps.update(1 / 240, ctx);
  assert.equal(hits.length, 1, 'fast fragment swept into the planet');
  assert.equal(hits[0].target, P);
  assert.equal(ps.stickyShards.length, 0, 'fragment consumed on collision');
  // missed fragment expires
  const miss = ps.spawnStickyShard(0, 2.6, 0, 0, 4, 0, { life: 0.2 });
  for (let i = 0; i < 60; i++) ps.update(1 / 240, ctx);
  assert.ok(ps.stickyShards.indexOf(miss) < 0, 'fragment expires');
  // floor removes fragments
  ps.spawnStickyShard(0, 0.3, 0, 0, -4, 0, { life: 5 });
  for (let i = 0; i < 60; i++) ps.update(1 / 240, ctx);
  assert.equal(ps.stickyShards.length, 0, 'floor stops fragments');
  // cap
  for (let i = 0; i < 150; i++) ps.spawnStickyShard(0, 5, 0, 0, 0, 0, { life: 5 });
  assert.ok(ps.stickyShards.length <= ps.maxStickyShards, 'fragment pool capped');
});

// ----------------------------------------- full game: planet chain reaction
test('sticky bomb explodes twice as large after 3 s and its fragments chain-explode nearby planets (not far ones)', () => {
  const { game, audio, debris, explosions, effects } = makeGame(41);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.8, 0.2);
  const B = addPlanet(game, 0.95, 1.6, -1.8, 0.2);
  const C = addPlanet(game, 1.75, 1.6, -1.8, 0.22);
  const far = addPlanet(game, -2.4, 2.2, -3.4, 0.15); // > 2.5 m from A/B/C
  for (const p of [A, B, C, far]) assert.equal(p.hp, PLANET_HP, 'all planets start at full 3 HP');

  game.setWeapon('stickybomb');
  assert.equal(game.weapon.type, 'stickybomb');
  assert.equal(game.weapon.ammo, 3, '3 sticky bombs');
  const info = game.getWeaponInfo();
  assert.equal(info.name, 'Sticky Bomb');
  assert.equal(info.ammo, 3);
  assert.equal(info.active, true);

  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'stickybomb');
  assert.equal(audio.shots, 1, 'throw launch sound');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.projectiles.stickies.length, 1);
  assert.equal(game.projectiles.stickies[0].state, 'flying');
  assert.equal(game.shotBeams.length, 0, 'sticky bomb is an object, not a beam');

  const dt = 1 / 120;
  let t = 0;
  // 1) flies to planet A and sticks
  while (game.projectiles.stickies[0].state !== 'stuck' && t < 1) {
    game.update(dt, CTX);
    t += dt;
  }
  const sticky = game.projectiles.stickies[0];
  assert.ok(sticky && sticky.state === 'stuck', 'sticky bomb stuck to planet A');
  assert.equal(sticky.target, A);
  assert.ok(sticky.fuse > 2.95 && sticky.fuse <= 3.0);
  assert.equal(game.planets.length, 4, 'nothing exploded on impact');
  assert.equal(audio.explosions, 0);
  assert.equal(score0(game), 0);

  // 2) still attached & silent at 2.8 s, then detonates at 3 s
  let sinceStuck = 0;
  while (sinceStuck < 2.8) {
    assert.ok(game.planets.includes(A), 'planet A still intact before the 3 s fuse expires');
    game.update(dt, CTX);
    sinceStuck += dt;
  }
  assert.equal(audio.explosions, 0, 'no explosion before 3 s');
  assert.equal(game.projectiles.stickies.length, 1, 'bomb still ticking at 2.8 s');
  let boomAt = -1;
  while (boomAt < 0 && sinceStuck < 3.2) {
    game.update(dt, CTX);
    sinceStuck += dt;
    if (!game.planets.includes(A)) boomAt = sinceStuck;
  }
  assert.ok(boomAt >= 3.0 - 1e-6 && boomAt <= 3.0 + 2 * dt, `bomb detonated 3 s after sticking (${boomAt.toFixed(3)} s)`);
  assert.equal(game.projectiles.stickies.length, 0, 'sticky bomb consumed by detonation');
  assert.equal(game.score, PLANET_SCORE, '+100 for planet A');
  assert.equal(audio.explosions, 1);
  // 2x explosion size check for planet A
  const normalA = 0.85 + A.radius * 1.4;
  const callA = explosions.calls[explosions.calls.length - 1];
  assert.ok(Math.abs(callA.opts.size - normalA * 2) < 1e-9, `planet A fireball is 2x normal (${callA.opts.size.toFixed(2)} = 2 x ${normalA.toFixed(2)})`);
  const debrisA = debris.calls.find((c) => c.planet === A);
  assert.ok(debrisA, 'planet A shattered');
  assert.ok(Math.abs(debrisA.opts.power - 2.0) < 1e-9, 'sticky explosion debris power is 2x');
  assert.ok(effects.explosionScales.includes(2.0), 'particle explosion scale is 2x');

  // 3) fragments fly out aimed at nearby B and C (2 each) + radial spray
  const shards = game.projectiles.stickyShards;
  assert.ok(shards.length >= 2 * STICKY_FRAGMENTS_PER_TARGET + STICKY_SPRAY_FRAGMENTS - 2, `fragments spawned (${shards.length})`);
  const aimed = shards.filter((s) => s.aimed);
  assert.equal(aimed.length, 2 * STICKY_FRAGMENTS_PER_TARGET, 'two aimed fragments per nearby object (B and C)');
  const origin = [A.x, 1.6, A.z];
  for (const target of [B, C]) {
    const ds = aimed.filter((s) => {
      const dx = target.x - s.x, dy = target.y - s.y, dz = target.z - s.z;
      const l = Math.hypot(dx, dy, dz) || 1;
      const sl = Math.hypot(s.vx, s.vy, s.vz) || 1;
      return (s.vx * dx + s.vy * dy + s.vz * dz) / (l * sl) > 0.995;
    });
    assert.ok(ds.length >= 1, `at least one aimed fragment flies straight at planet ${target === B ? 'B' : 'C'}`);
  }
  assert.ok(aimed.every((s) => Math.hypot(s.vx, s.vy, s.vz) > 5), 'aimed fragments fly fast');

  // 4) fragments collide with B and C -> chained 2x explosions (and further fragments)
  let chainT = 0;
  while ((game.planets.includes(B) || game.planets.includes(C)) && chainT < 2.5) {
    game.update(dt, CTX);
    chainT += dt;
  }
  assert.ok(!game.planets.includes(B) && !game.planets.includes(C), 'fragments chain-exploded planets B and C');
  assert.equal(game.score, 3 * PLANET_SCORE, 'A + B + C destroyed');
  assert.equal(game.destroyed, 3);
  assert.equal(audio.explosions, 3, 'one explosion sound per destroyed planet');
  for (const [target, basePower] of [[B, 0.85 + B.radius * 1.4], [C, 0.85 + C.radius * 1.4]]) {
    const dcall = debris.calls.find((c) => c.planet === target);
    assert.ok(dcall, 'chain-exploded planet shattered');
    assert.ok(Math.abs(dcall.opts.power - 2.0) < 1e-9, 'chained sticky explosion also has 2x blast power');
    const fcall = explosions.calls.find((c) => Math.abs(c.opts.size - basePower * 2) < 1e-9);
    assert.ok(fcall, `chained explosion for radius ${target.radius} is 2x normal size (${(basePower * 2).toFixed(2)})`);
  }
  assert.ok(game.planets.includes(far), 'far planet outside STICKY_CHAIN_RADIUS survives');
  assert.equal(game.planets.length, 1);
  for (let i = 0; i < 600 && game.projectiles.stickyShards.length > 0; i++) game.update(dt, CTX);
  assert.equal(game.projectiles.stickyShards.length, 0, 'fragments expire after the chain');
  console.log(`      chain explosion destroyed A -> B, C in ${(boomAt + chainT).toFixed(2)} s total; far planet untouched`);
});

function score0(game) {
  return game.score;
}

// --------------------------------------- full game: spaceship + chain ------
test('sticky bomb sticks to a spaceship, 2x explosion destroys it, fragments chain to a nearby planet', () => {
  const { game, audio, debris, explosions, effects } = makeGame(43);
  game.reset();
  game.setStars([]);
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true, 'test ship spawned');
  const ship = game.ships[0];
  ship.startX = 0; ship.startY = 1.6; ship.startZ = -1.6;
  ship.x = 0; ship.y = 1.6; ship.z = -1.6;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  const P = addPlanet(game, 0.95, 1.6, -1.8, 0.2);

  game.setWeapon('stickybomb');
  game.fire(RAY_FORWARD, 'test');
  const dt = 1 / 120;
  let t = 0;
  let s = game.projectiles.stickies[0];
  while (s.state !== 'stuck' && t < 1) {
    game.update(dt, CTX);
    t += dt;
  }
  assert.equal(s.state, 'stuck');
  assert.equal(s.target, ship, 'sticky bomb stuck to the spaceship');
  assert.ok(s.fuse > 2.95);
  let since = 0;
  while (game.ships.length > 0 && since < 3.3) {
    game.update(dt, CTX);
    since += dt;
  }
  assert.equal(game.ships.length, 0, 'spaceship destroyed after the 3 s fuse');
  assert.ok(since >= 3.0 - 1e-6 && since <= 3.0 + 4 * dt, `ship explosion at 3 s (${since.toFixed(3)} s)`);
  assert.equal(game.score, SHIP_SCORE, '+150 for the ship');
  assert.equal(audio.explosions, 1, 'ship explosion sound');
  assert.equal(debris.shipCalls.length, 1, 'ship broke into blocky debris');
  assert.ok(Math.abs(debris.shipCalls[0].opts.power - 2.0) < 1e-9, 'ship blast power 2x');
  const shipCall = explosions.calls[explosions.calls.length - 1];
  assert.ok(Math.abs(shipCall.opts.size - SHIP_FIREBALL_SIZE * 2) < 1e-9, `ship fireball 2x normal (${shipCall.opts.size.toFixed(2)})`);
  assert.ok(effects.explosionScales.includes(SHIP_EXPLOSION_SCALE * 2), 'ship particle explosion scale 2x');
  // fragments aimed at the nearby planet P chain-explode it
  assert.ok(game.projectiles.stickyShards.some((sh) => {
    const dx = P.x - sh.x, dy = P.y - sh.y, dz = P.z - sh.z;
    const l = Math.hypot(dx, dy, dz) || 1;
    const sl = Math.hypot(sh.vx, sh.vy, sh.vz) || 1;
    return sh.aimed && (sh.vx * dx + sh.vy * dy + sh.vz * dz) / (l * sl) > 0.995;
  }), 'fragments launched toward the nearby planet');
  let chainT = 0;
  while (game.planets.includes(P) && chainT < 2.5) {
    game.update(dt, CTX);
    chainT += dt;
  }
  assert.ok(!game.planets.includes(P), 'fragment collision chain-exploded the planet');
  assert.equal(game.score, SHIP_SCORE + PLANET_SCORE);
  assert.equal(audio.explosions, 2);
  assert.equal(debris.calls.length, 1);
  assert.ok(Math.abs(debris.calls[0].opts.power - 2.0) < 1e-9);
  const normalP = 0.85 + P.radius * 1.4;
  assert.ok(explosions.calls.some((c) => Math.abs(c.opts.size - normalP * 2) < 1e-9), 'chained planet explosion also 2x normal');
});

// ------------------------------------------------------- early kill + ammo ---
test('a stuck bomb disappears if its planet is destroyed early; ammo runs out after 3 throws and reverts to blaster', () => {
  const { game, audio, debris } = makeGame(47);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.8, 0.2);
  game.setWeapon('stickybomb');
  game.fire(RAY_FORWARD, 'test');
  const dt = 1 / 120;
  let t = 0;
  while (game.projectiles.stickies[0].state !== 'stuck' && t < 1) { game.update(dt, CTX); t += dt; }
  assert.equal(game.projectiles.stickies[0].target, A);
  // destroy A early with the blaster (3 hits)
  game.setWeapon('blaster');
  for (let i = 0; i < 3; i++) game.fire(RAY_FORWARD, 'test');
  assert.ok(!game.planets.includes(A), 'planet destroyed by the blaster before the fuse ended');
  assert.equal(audio.explosions, 1, 'only the blaster-kill explosion');
  game.update(dt, CTX);
  assert.equal(game.projectiles.stickies.length, 0, 'stuck bomb removed when its target is destroyed early');
  assert.equal(game.projectiles.stickyShards.length, 0, 'no sticky fragments spawned');
  for (let i = 0; i < 60; i++) game.update(dt, CTX);
  assert.equal(audio.explosions, 1, 'stuck bomb never detonates after the target is gone');
  assert.equal(debris.calls.length, 1, 'only the blaster planet debris');

  // ammo: 3 sticky bombs then back to blaster
  const g2 = makeGame(49);
  g2.game.reset();
  g2.game.setStars([]);
  g2.game.setWeapon('stickybomb');
  const upRay = { origin: [0, 1.6, 0.4], dir: [0, 1, 0] };
  assert.equal(g2.game.fire(upRay, 'test').weapon, 'stickybomb');
  assert.equal(g2.game.weapon.ammo, 2);
  assert.equal(g2.game.fire(upRay, 'test').weapon, 'stickybomb');
  assert.equal(g2.game.weapon.ammo, 1);
  assert.equal(g2.game.fire(upRay, 'test').weapon, 'stickybomb');
  assert.equal(g2.game.weapon.type, 'blaster', 'after 3 sticky bombs the weapon reverts to blaster');
  assert.equal(g2.game.weapon.ammo, Infinity);
});

// ------------------------------------------------------------ wiring checks
test('sticky bomb wiring: game chain logic, projectiles, scene rendering + halos, main, voice and landing page', () => {
  const gameSrc = fs.readFileSync(path.join(root, 'src', 'game.js'), 'utf8');
  assert.ok(gameSrc.includes('fireStickyBomb(') && gameSrc.includes('this.projectiles.spawnStickyBomb('), 'game launches sticky bombs');
  assert.ok(gameSrc.includes('explodeStickyTarget(') && gameSrc.includes('spawnStickyFragments('), 'chain explosion logic in Game');
  assert.ok(gameSrc.includes('onStickyExplode') && gameSrc.includes('onStickyShardHit'), 'projectile callbacks wired');
  assert.ok(gameSrc.includes('baseSize * STICKY_EXPLOSION_SCALE') && gameSrc.includes('SHIP_FIREBALL_SIZE * STICKY_EXPLOSION_SCALE'), 'explosion fireball size doubled for planets and ships');
  assert.ok(gameSrc.includes('power: STICKY_BLAST_POWER') && gameSrc.includes('explosionScale: STICKY_EXPLOSION_SCALE'), '2x blast power + particle explosion scale');
  const projSrc = fs.readFileSync(path.join(root, 'src', 'projectiles.js'), 'utf8');
  for (const fn of ['spawnStickyBomb(', 'updateStickies(', 'spawnStickyShard(', 'updateStickyShards(']) {
    assert.ok(projSrc.includes(fn), `ProjectileSystem.${fn}`);
  }
  assert.ok(projSrc.includes("s.state === 'stuck'") && projSrc.includes('s.fuse -= dt'), 'stuck state + countdown');
  const sceneSrc = fs.readFileSync(path.join(root, 'src', 'scene.js'), 'utf8');
  assert.ok(sceneSrc.includes('stickies,') && sceneSrc.includes('stickyShards,'), 'renderView receives stickies + shards');
  assert.ok(sceneSrc.includes('sticky bombs + fragments') && sceneSrc.includes('for (const s of stickies)') && sceneSrc.includes('for (const sh of stickyShards)'), 'scene draws sticky bombs and fragments');
  assert.ok(sceneSrc.includes('blinks faster and hotter as the countdown nears zero'), 'fuse countdown blink rendering');
  assert.ok(sceneSrc.includes('pulsing red/orange halo around each sticky bomb'), 'sticky bomb halo pass');
  const mainSrc = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  assert.equal(mainSrc.split('stickies: game.projectiles.stickies').length - 1, 2, 'both views receive sticky bombs');
  assert.equal(mainSrc.split('stickyShards: game.projectiles.stickyShards').length - 1, 2, 'both views receive sticky fragments');
  assert.ok(fs.existsSync(path.join(root, 'audio', 'voice', 'stickybomb.wav')), 'sticky bomb voice line exists');
  const audioSrc = fs.readFileSync(path.join(root, 'src', 'audio.js'), 'utf8');
  assert.ok(audioSrc.includes("stickybomb: 'audio/voice/stickybomb.wav'"), 'sticky bomb voice line registered');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('sticky bomb'), 'landing page mentions the sticky bomb');
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.ok(readme.includes('Sticky Bomb') || readme.includes('sticky bomb'), 'README documents the sticky bomb');
});

console.log(`\n${passed} sticky bomb tests passed.`);
