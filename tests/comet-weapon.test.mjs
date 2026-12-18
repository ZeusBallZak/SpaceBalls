// Comet weapon tests: `node tests/comet-weapon.test.mjs`
// Launches a projectile that reuses the ambient comet model (glowing halo head
// + ribbon trail + sparkles). One-shot kill on any planet or spaceship; 3 ammo.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_SCORE, PLANET_HP } from '../src/game.js';
import { SHIP_SCORE } from '../src/ships.js';
import { ProjectileSystem } from '../src/projectiles.js';
import { COMET_COLORS, COMET_TRAIL_WIDTH, COMET_TRAIL_LIFE } from '../src/comets.js';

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
    addParticle(p) { this.particles.push(p); },
  };
  const audio = {
    shots: 0, explosions: 0, pickups: 0, missiles: 0, hits: 0, miniguns: 0, shotguns: 0, nuclears: 0, flames: 0,
    bananas: 0, boings: [], comets: 0,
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
test('comet is a 3-ammo one-shot weapon that reuses the ambient comet palette and trail parameters', () => {
  const def = WEAPONS.comet;
  assert.ok(def, 'WEAPONS.comet exists');
  assert.equal(def.name, 'Comet');
  assert.equal(def.ammo, 3, '3 ammo per pickup');
  assert.ok(def.cooldown > 0.4 && def.cooldown <= 1.2);
  assert.equal(def.speed, 2.125, '25% of the previous 8.5 m/s speed');
  assert.ok(def.radius > 0 && def.trailLife > 0);
  assert.deepEqual(def.color, COMET_COLORS[0], 'crystal / comet colour is the ambient icy-blue comet palette');
  assert.ok(Math.abs(def.trailWidth - COMET_TRAIL_WIDTH) < 0.06, 'trail width matches the ambient comet ribbon scale');
  assert.ok(def.trailLife > 0 && def.trailLife <= COMET_TRAIL_LIFE, 'tail history reuses the comet trail model');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'comet') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `comet colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');

  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('comet'), 'comet crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equally weighted crystal types sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has the same spawn weight (equal chances)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);
  const ct = POWERUP_TYPES.find((t) => t.type === 'comet');
  assert.equal(ct.weight, 1, 'comet has the same spawn weight as every other powerup');

  const { game } = makeGame(3);
  const picks = {};
  for (let i = 0; i < 4000; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of ['shotgun', 'supershotgun', 'machinegun', 'duallasers', 'quadlaser', 'sinewavenator', 'starpower', 'fan', 'powerspray', 'homing', 'flamethrower', 'banana', 'comet', 'annihilator']) {
    assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/4000)`);
  }
  assert.ok(picks.comet > 4000 * (1 / 155 - 0.025) && picks.comet < 4000 * (1 / 155 + 0.025), `comet pick rate matches equal 1/155 odds ${(picks.comet / 4000).toFixed(1)}%`);
  console.log(`      comet picked ${picks.comet}/4000 (${(picks.comet / 4000).toFixed(1)}%)`);
});

// ---------------------------------------------------- projectile behaviour ---
test('ProjectileSystem comet: streaking flight, glowing tail history, one-hit consumption and expiry', () => {
  const ps = new ProjectileSystem({ rng: createRng(5) });
  const c = ps.spawnComet(0, 1.6, 0, [0, 0, -1], { speed: 8.5, radius: 0.16, seed: 3.5 });
  assert.equal(c.kind, 'comet');
  assert.ok(Math.abs(c.vz + 8.5) < 1e-9 && Math.abs(c.vx) < 1e-9, 'flies straight along the throw direction');
  assert.ok(Math.abs(c.dx) < 1e-9 && Math.abs(c.dz + 1) < 1e-9);
  assert.deepEqual(c.color, COMET_COLORS[0]);
  assert.equal(c.seed, 3.5);
  assert.ok(Array.isArray(c.trail) && c.trail.length === 1, 'comet trail history starts at the muzzle');
  assert.equal(c.trailLife, 0.45);
  assert.ok(c.width > 0);
  assert.equal(ps.getBeams().length, 0, 'drawn as comet halo + ribbon trail, not as a beam');
  // step 10 frames: trail grows, oldest entries age and get pruned past trailLife
  for (let i = 0; i < 10; i++) ps.update(1 / 60, { planets: [], powerups: [], ships: [], roomMap: null });
  assert.ok(Math.abs(c.z + 8.5 * (10 / 60)) < 1e-9, 'moves at 8.5 m/s');
  assert.ok(c.trail.length >= 4, `tail history grows (${c.trail.length})`);
  assert.ok(Math.abs(c.trail[0].age) < 1e-9, 'newest trail sample at the head (age 0)');
  assert.ok(c.trail[c.trail.length - 1].age <= c.trailLife + 1e-9, 'old tail samples pruned');
  // expiry without hitting anything
  const c2 = ps.spawnComet(0, 1.6, 0, [0, 0, -1], { speed: 8.5, life: 0.2 });
  for (let i = 0; i < 30; i++) ps.update(1 / 60, { planets: [], powerups: [], ships: [], roomMap: null });
  assert.ok(ps.comets.indexOf(c2) < 0, 'comet expires after its lifetime');

  // hit a planet: one callback, consumed on impact (cannot hit a second target)
  const ps2 = new ProjectileSystem({ rng: createRng(6) });
  const P1 = { id: 'P1', x: 0, y: 1.6, z: -1.5, boundR: 0.2 };
  const P2 = { id: 'P2', x: 0, y: 1.6, z: -2.4, boundR: 0.2 };
  const planets = [P1, P2];
  const hits = [];
  const ctx = {
    planets,
    ships: [],
    onHitPlanet: (proj, planet, hp) => {
      hits.push({ kind: proj.kind, id: planet.id, hp: hp.slice() });
      const i = planets.indexOf(planet);
      if (i >= 0) planets.splice(i, 1);
    },
  };
  ps2.spawnComet(0, 1.6, 0.3, [0, 0, -1], { speed: 8.5, radius: 0.16 });
  for (let i = 0; i < 120 && ps2.comets.length > 0; i++) ps2.update(1 / 240, ctx);
  assert.equal(hits.length, 1, 'comet destroyed exactly one target');
  assert.equal(hits[0].kind, 'comet');
  assert.equal(hits[0].id, 'P1', 'hit the first planet in its path');
  assert.ok(planets.includes(P2), 'second planet untouched: comet is consumed on the first impact');
  assert.equal(ps2.comets.length, 0, 'comet removed on impact');
});

// ---------------------------------------------------- full game (planets) ---
test('comet weapon: 3 ammo, one-shot planet kills, tail sparkles, reverts to blaster after 3rd shot', () => {
  const { game, audio, debris, explosions, effects } = makeGame(21);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.6, 0.2);
  const B = addPlanet(game, 0.6, 1.6, -2.2, 0.22);
  const C = addPlanet(game, -0.5, 1.5, -2.0, 0.18);
  for (const p of [A, B, C]) assert.equal(p.hp, PLANET_HP, 'planets start at full 3 HP');

  game.setWeapon('comet');
  assert.equal(game.weapon.type, 'comet');
  assert.equal(game.weapon.ammo, 3, '3 ammo');
  const info = game.getWeaponInfo();
  assert.equal(info.name, 'Comet');
  assert.equal(info.ammo, 3);
  assert.equal(info.active, true);

  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'comet');
  assert.equal(audio.comets, 1, 'comet launch sound');
  assert.equal(audio.shots, 0, 'no generic shoot blip');
  assert.equal(game.weapon.ammo, 2, 'one of three comet shots consumed');
  assert.equal(game.projectiles.comets.length, 1, 'comet projectile spawned');
  const comet = game.projectiles.comets[0];
  assert.deepEqual(comet.color, COMET_COLORS[0]);
  assert.ok(comet.trail.length >= 1, 'comet carries a trail history like the ambient comet model');
  assert.equal(game.shotBeams.length, 0, 'not a beam');

  // fly toward planet A; sparkles are shed along the tail while it flies
  const dt = 1 / 120;
  let t = 0;
  let particlesBefore = effects.particles.length;
  while (game.planets.length === 3 && t < 2) {
    game.update(dt, CTX);
    t += dt;
    if (game.projectiles.comets.length === 1) {
      assert.ok(comet.trail.length >= 2, 'trail history grows every frame');
    }
  }
  assert.equal(game.planets.length, 2, 'first comet shot destroyed planet A in one hit');
  assert.ok(!game.planets.includes(A));
  assert.equal(game.score, PLANET_SCORE);
  assert.equal(audio.explosions, 1, 'planet explosion sound');
  assert.equal(audio.boings.length, 0, 'comet does not boing');
  assert.equal(debris.calls.length, 1, 'planet shattered');
  assert.equal(debris.calls[0].opts.power, 1.35, 'comet blast power');
  assert.equal(game.projectiles.comets.length, 0, 'comet consumed on impact');

  // sparkle particles were added along the comet tail during flight
  const tailSparkles = effects.particles.filter((p) => p.a === 0.9 && p.gravity === 0 && p.b > 0.6 && p.r > 0.5);
  assert.ok(tailSparkles.length >= 3, `comet shed tail sparkles (${tailSparkles.length})`);

  // 2nd shot at planet B
  const rayB = { origin: HEAD.slice(), dir: (() => { const d = [B.x - HEAD[0], B.y - HEAD[1], B.z - HEAD[2]]; const l = Math.hypot(...d); return d.map((v) => v / l); })() };
  const res2 = game.fire(rayB, 'test');
  assert.equal(res2.weapon, 'comet');
  assert.equal(game.weapon.ammo, 1);
  t = 0;
  while (game.planets.length === 2 && t < 2) { game.update(dt, CTX); t += dt; }
  assert.equal(game.planets.length, 1, 'second comet shot destroyed planet B in one hit');
  assert.equal(game.score, 2 * PLANET_SCORE);
  assert.equal(audio.explosions, 2);
  assert.equal(audio.comets, 2);
  assert.equal(game.projectiles.comets.length, 0);

  // 3rd shot at planet C: ammo hits 0 and the weapon reverts to the blaster
  const rayC = { origin: HEAD.slice(), dir: (() => { const d = [C.x - HEAD[0], C.y - HEAD[1], C.z - HEAD[2]]; const l = Math.hypot(...d); return d.map((v) => v / l); })() };
  const res3 = game.fire(rayC, 'test');
  assert.equal(res3.weapon, 'comet');
  assert.equal(game.weapon.type, 'blaster', 'after the 3rd comet the weapon reverts to blaster');
  assert.equal(game.weapon.ammo, Infinity);
  t = 0;
  while (game.planets.length === 1 && t < 2) { game.update(dt, CTX); t += dt; }
  assert.equal(game.planets.length, 0, 'third comet shot destroyed planet C in one hit');
  assert.equal(game.score, 3 * PLANET_SCORE);
  assert.equal(audio.explosions, 3);
  assert.equal(audio.comets, 3);
  assert.equal(debris.calls.length, 3);
  assert.ok(explosions.calls.length >= 3);
  assert.equal(game.projectiles.comets.length, 0);
  console.log(`      3 comet shots destroyed 3 full-HP planets for ${game.score} points`);
});

test('comet weapon one-shots a spaceship too (+150, blocky debris) and misses expire cleanly', () => {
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

  game.setWeapon('comet');
  game.fire(RAY_FORWARD, 'test');
  const dt = 1 / 120;
  let t = 0;
  while (game.ships.length === 1 && t < 2) { game.update(dt, CTX); t += dt; }
  assert.equal(game.ships.length, 0, 'spaceship destroyed in one hit');
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, SHIP_SCORE, '+150 for the spaceship');
  assert.equal(audio.explosions, 1, 'ship explosion sound');
  assert.equal(debris.shipCalls.length, 1, 'blocky ship debris spawned');
  assert.equal(game.projectiles.comets.length, 0, 'comet consumed');
  assert.ok(explosions.calls.length >= 1);

  // fire into empty space: comet expires after its lifetime, no explosion
  game.fire({ origin: [0, 2.6, 0.4], dir: [0, 1, 0] }, 'test');
  assert.equal(game.projectiles.comets.length, 1);
  for (let i = 0; i < 120 * 5; i++) game.update(dt, CTX);
  assert.equal(game.projectiles.comets.length, 0, 'missed comet fizzles out after its lifetime');
  assert.equal(audio.explosions, 1, 'no explosion for a missed comet');
});

// ------------------------------------------------------------ wiring checks
test('comet weapon wiring: same comet model (halo + trail ribbon), audio, scene and main merge', () => {
  const gameSrc = fs.readFileSync(path.join(root, 'src', 'game.js'), 'utf8');
  assert.ok(gameSrc.includes('fireComet(') && gameSrc.includes('this.projectiles.spawnComet('), 'game launches comet projectiles');
  assert.ok(gameSrc.includes("proj.kind === 'comet'") && gameSrc.includes('PLANET_HP, hitPoint'), 'comet deals a full-HP one-hit planet kill');
  assert.ok(gameSrc.includes("this.audio.comet()"), 'game plays the comet launch sound');
  const projSrc = fs.readFileSync(path.join(root, 'src', 'projectiles.js'), 'utf8');
  assert.ok(projSrc.includes('spawnComet(') && projSrc.includes('updateComets('), 'ProjectileSystem handles comet projectiles');
  assert.ok(projSrc.includes('trail: [{ x, y, z, age: 0 }]') && projSrc.includes('trailLife: opts.trailLife ?? 0.45'), 'comet projectile carries the ambient comet trail model');
  assert.ok(projSrc.includes('comets[i] = comets[comets.length - 1]') && projSrc.includes('comets.pop()'), 'comet is consumed on impact');
  const mainSrc = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  assert.equal(mainSrc.split('comets: comets.comets.concat(game.projectiles.comets)').length - 1, 2, 'both views draw ambient + weapon comets through the same comet halo/trail path');
  const sceneSrc = fs.readFileSync(path.join(root, 'src', 'scene.js'), 'utf8');
  assert.ok(sceneSrc.includes('append(c.trail, {') && sceneSrc.includes('width: c.width') && sceneSrc.includes('life: c.trailLife || 0.95'), 'scene renders comet trails from the shared comet trail data');
  assert.ok(sceneSrc.includes('// soft comet halo in the comet colour'), 'scene draws the shared comet head halo');
  const audioSrc = fs.readFileSync(path.join(root, 'src', 'audio.js'), 'utf8');
  assert.ok(audioSrc.includes('comet() {'), 'AudioFx has a synthesized comet launch sound');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('streaking comet'), 'landing page mentions the comet');
});

console.log(`\n${passed} comet weapon tests passed.`);
