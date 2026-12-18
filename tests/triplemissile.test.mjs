// Triple Missile weapon tests: `node tests/triplemissile.test.mjs`
// Uses the exact same homing-missile code/behaviour, except each trigger pull
// spawns THREE homing missiles on a circle perpendicular to the aim direction,
// adjacent missiles 15 cm apart (equilateral triangle, radius 0.15 / √3).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import {
  Game,
  WEAPONS,
  POWERUP_TYPES,
  TRIPLE_MISSILE_COUNT,
  TRIPLE_MISSILE_SPACING,
  TRIPLE_MISSILE_RADIUS,
  PLANET_SCORE,
} from '../src/game.js';
import { MISSILE_DAMAGE } from '../src/game.js';
import { VOICE_LINES, AudioFx } from '../src/audio.js';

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
const DT = 1 / 60;
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

function makeGame(seed = 1) {
  const rng = createRng(seed);
  const effects = {
    particles: [], beams: [], bursts: 0,
    reset() { this.particles.length = 0; this.beams.length = 0; },
    spawnExplosion() {}, spawnDust() {}, spawnColorBurst() { this.bursts++; }, addBeam() {}, addParticle() {},
  };
  const audio = {
    shots: 0, explosions: 0, pickups: 0, missiles: 0, hits: 0,
    shoot() { this.shots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
    missile() { this.missiles++; },
    hit() { this.hits++; },
  };
  const debris = { chunks: [], calls: [], clear() { this.calls.length = 0; }, shatter(planet, dir, opts) { this.calls.push({ planet, dir, opts }); } };
  const explosions = { sprites: [], calls: [], clear() { this.calls.length = 0; }, spawn(pos, opts) { this.calls.push({ pos, opts }); } };
  const smoke = { calls: [], clear() { this.calls.length = 0; }, spawn(x, y, z, opts) { this.calls.push({ x, y, z, opts }); }, update() {} };
  const game = new Game({ rng, effects, audio, debris, explosions, smoke });
  return { game, rng, effects, audio, debris, explosions, smoke };
}

function step(game, seconds, dt = DT) {
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) game.update(dt, CTX);
}

function addPlanet(game, x, y, z, radius = null) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  p.bobAmp = 0;
  game.planets.push(p);
  return p;
}

function rayToward(from, to) {
  const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const l = Math.hypot(...d) || 1;
  return { origin: from.slice(), dir: d.map((v) => v / l) };
}

// ---------------------------------------------------------------- weapon ----
test('Triple Missile is a 3-ammo coral rocket weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.triplemissile;
  assert.ok(def, 'WEAPONS.triplemissile exists');
  assert.equal(def.name, 'Triple Missile');
  assert.equal(def.ammo, 3, 'three volleys per crystal');
  assert.equal(def.cooldown, 0.7);
  assert.equal(def.missiles, 3);
  assert.equal(def.spacing, 0.15);
  assert.ok(near(def.color[0], 1.0) && near(def.color[1], 0.45) && near(def.color[2], 0.3), 'rocket coral crystal');
  assert.equal(TRIPLE_MISSILE_COUNT, 3);
  assert.equal(TRIPLE_MISSILE_SPACING, 0.15, '15 cm between adjacent missiles');
  assert.ok(near(TRIPLE_MISSILE_RADIUS, 0.15 / Math.sqrt(3), 1e-12), 'formation circle radius = 0.15 / √3');
  assert.ok(TRIPLE_MISSILE_RADIUS > 0.08 && TRIPLE_MISSILE_RADIUS < 0.09);
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'triplemissile') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Triple Missile colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.equal(order.indexOf('triplemissile'), order.indexOf('homing') + 1, 'Triple Missile sits right after Homing Missiles');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('triplemissile'), 'Triple Missile crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  for (let i = 0; i < 11700; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/12000)`);
  assert.ok(Math.abs(picks.triplemissile / 12000 - 1 / 155) < 0.02, `Triple Missile pick rate ~1/155 (${picks.triplemissile}/12000)`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'triplemissile' && guard < 150);
  assert.equal(game.weapon.type, 'triplemissile', 'cycleWeapon reaches Triple Missile');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'flamethrower', 'next weapon after Triple Missile is the flamethrower');
  assert.equal(game.cycleWeapon(-1), 'triplemissile');
  assert.equal(game.cycleWeapon(-1), 'homing', 'previous weapon is Homing Missiles');

  assert.equal(VOICE_LINES.triplemissile, 'audio/voice/triplemissile.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.triplemissile)), 'triplemissile.wav voice line exists');
  // reuses the pre-calculated missile launch sound (no new synth needed)
  assert.equal(typeof AudioFx.prototype.missile, 'function');
});

// --------------------------------------------------------- circle formation -
test('each shot spawns 3 missiles in a circle around the aim line: 15 cm apart, same distance from the centre, in the plane perpendicular to aim', () => {
  const { game, audio, smoke } = makeGame(3);
  game.reset();
  game.setStars([]);
  const p = addPlanet(game, 0, 1.6, -1.8, 0.25);
  game.setWeapon('triplemissile');
  const before = game.projectiles.missiles.length;
  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'triplemissile');
  assert.equal(res.hasTarget, true);
  assert.equal(res.missiles, 3);
  const ms = game.projectiles.missiles;
  assert.equal(ms.length - before, 3, 'three missiles spawned by one trigger pull');
  const [a, b, c] = ms.slice(-3);
  const d = [0, 0, -1];
  // launch centre = eye + aim * 0.08 (same muzzle offset as the homing missile)
  const centre = [HEAD[0], HEAD[1], HEAD[2] - 0.08];
  for (const m of [a, b, c]) {
    assert.equal(m.kind, 'missile');
    assert.equal(m.target, p, 'each missile locks the same homing target');
    // identical to a homing missile at launch (same code path / defaults)
    assert.ok(near(m.speed, 4.2) && near(m.accel, 9.5) && near(m.maxSpeed, 11.5), 'same homing launch speed / acceleration');
    assert.equal(m.life, 6.0);
    assert.ok(near(m.radius, 0.055));
    assert.ok(near(m.vx, d[0] * 4.2) && near(m.vy, d[1] * 4.2) && near(m.vz, d[2] * 4.2), 'launched along the aim direction');
    assert.ok(near(Math.hypot(m.x - centre[0], m.y - centre[1], m.z - centre[2]), TRIPLE_MISSILE_RADIUS, 1e-9), 'on the formation circle around the aim line');
    // the offset from the centre lies in the plane perpendicular to the aim direction
    assert.ok(near((m.x - centre[0]) * d[0] + (m.y - centre[1]) * d[1] + (m.z - centre[2]) * d[2], 0, 1e-9), 'offset perpendicular to aim');
    // orbit/spiral state initialised exactly like a homing missile with a target
    assert.ok(m.orbitSign === 1 || m.orbitSign === -1);
    assert.ok(Number.isFinite(m.helixPhase) && Number.isFinite(m.helixRate));
  }
  // pairwise distances: 15 cm between every pair (equilateral triangle)
  const pairs = [[a, b], [b, c], [a, c]];
  for (const [m1, m2] of pairs) {
    const dist = Math.hypot(m1.x - m2.x, m1.y - m2.y, m1.z - m2.z);
    assert.ok(near(dist, TRIPLE_MISSILE_SPACING, 1e-9), `adjacent missiles are 15 cm apart (${dist.toFixed(6)} m)`);
  }
  // for a straight-ahead shot: one at +X, one upper-left, one lower-left; same z
  const offs = [a, b, c].map((m) => [m.x - centre[0], m.y - centre[1], m.z - centre[2]]);
  for (const o of offs) assert.ok(near(o[2], 0, 1e-9), 'all on the same forward plane');
  assert.ok(offs.some((o) => near(o[0], TRIPLE_MISSILE_RADIUS, 1e-9) && near(o[1], 0, 1e-9)), 'one missile at +right');
  assert.ok(offs.some((o) => near(o[0], -TRIPLE_MISSILE_RADIUS / 2, 1e-9) && near(o[1], -TRIPLE_MISSILE_RADIUS * Math.sqrt(3) / 2, 1e-9)), 'one missile upper-left');
  assert.ok(offs.some((o) => near(o[0], -TRIPLE_MISSILE_RADIUS / 2, 1e-9) && near(o[1], TRIPLE_MISSILE_RADIUS * Math.sqrt(3) / 2, 1e-9)), 'one missile lower-right');
  // launcher smoke puffs for each missile tube (2 per missile = 6)
  assert.equal(smoke.calls.length, 6, 'two launch smoke puffs at each of the three tubes');
  assert.equal(audio.missiles, 1, 'one missile launch sound per volley');

  // arbitrary diagonal aim: still an equilateral 15 cm triangle perpendicular to aim
  game.reset();
  game.setStars([]);
  const dir = [0.3, 0.2, -1];
  const dl = Math.hypot(...dir);
  const dn = dir.map((v) => v / dl);
  const origin = [0.2, 1.5, 1.2];
  game.setWeapon('triplemissile');
  const res2 = game.fire({ origin, dir: dn }, 'test');
  assert.equal(res2.missiles, 3);
  const ms2 = game.projectiles.missiles.slice(-3);
  assert.equal(ms2[0].target, null, 'no target in an empty room');
  assert.equal(res2.hasTarget, false);
  const centre2 = [origin[0] + dn[0] * 0.08, origin[1] + dn[1] * 0.08, origin[2] + dn[2] * 0.08];
  for (const m of ms2) {
    const off = [m.x - centre2[0], m.y - centre2[1], m.z - centre2[2]];
    assert.ok(near(Math.hypot(...off), TRIPLE_MISSILE_RADIUS, 1e-9), 'on the formation circle for diagonal aim');
    assert.ok(near(off[0] * dn[0] + off[1] * dn[1] + off[2] * dn[2], 0, 1e-9), 'offset perpendicular to diagonal aim');
    assert.ok(near(m.vx, dn[0] * 4.2, 1e-9) && near(m.vy, dn[1] * 4.2, 1e-9) && near(m.vz, dn[2] * 4.2, 1e-9), 'flies along the diagonal aim');
  }
  for (let i = 0; i < 3; i++) {
    for (let j = i + 1; j < 3; j++) {
      const dist = Math.hypot(ms2[i].x - ms2[j].x, ms2[i].y - ms2[j].y, ms2[i].z - ms2[j].z);
      assert.ok(near(dist, TRIPLE_MISSILE_SPACING, 1e-9), `diagonal aim: pair (${i},${j}) 15 cm apart`);
    }
  }
});

// ------------------------------------------------------- same as homing -----
test('the three missiles use the homing missile guidance: they spiral in, destroy the target, spend one ammo per volley and revert to blaster after 3 volleys', () => {
  const { game, audio, debris, explosions } = makeGame(43);
  game.reset();
  game.setStars([]);
  const p = addPlanet(game, 0, 1.6, -1.8, 0.25);
  game.update(DT, CTX);
  game.setWeapon('triplemissile');
  assert.equal(game.weapon.ammo, 3);
  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.hasTarget, true);
  assert.equal(game.weapon.type, 'triplemissile', 'still has 2 volleys left');
  assert.equal(game.weapon.ammo, 2, 'one volley costs one ammo');
  assert.equal(game.projectiles.missiles.length, 3);
  assert.equal(audio.missiles, 1);
  // every missile steers toward the planet (homing code): let them fly
  let t = 0;
  let sawOrbit = false;
  while (game.projectiles.missiles.length > 0 && t < 7) {
    game.update(DT, CTX);
    t += DT;
    for (const m of game.projectiles.missiles) {
      if (m.orbitSign !== 0 && Math.abs(Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z) - (p.radius + 0.055)) < 1.6) sawOrbit = true;
    }
    if (game.planets.length === 0 && game.projectiles.missiles.length === 0) break;
  }
  assert.equal(game.planets.length, 0, 'the homing missiles destroyed the planet');
  assert.equal(game.destroyed, 1);
  assert.equal(game.score, PLANET_SCORE);
  assert.ok(debris.calls.length >= 1, 'planet debris spawned (normal missile kill)');
  assert.ok(explosions.calls.length >= 1, 'explosion sprites spawned');
  assert.ok(audio.explosions >= 1);
  assert.equal(p.hp <= 0 || game.destroyed === 1, true);
  assert.equal(MISSILE_DAMAGE, 3, 'still the 3-damage homing missiles');
  assert.ok(sawOrbit, 'missiles approached along the homing orbit path');

  // three volleys empty the crystal: 3 → 2 → 1 → blaster
  game.reset();
  game.setStars([]);
  game.setWeapon('triplemissile');
  const n0 = audio.missiles;
  game.fire(RAY_FORWARD, 'test');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.projectiles.missiles.length, 3);
  game.projectiles.clear();
  game.fire(RAY_FORWARD, 'test');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.projectiles.missiles.length, 3);
  game.projectiles.clear();
  const last = game.fire(RAY_FORWARD, 'test');
  assert.equal(last.weapon, 'triplemissile');
  assert.equal(game.weapon.type, 'blaster', 'after the 3rd volley the blaster returns');
  assert.equal(audio.missiles, n0 + 3, 'one launch sound per volley');
  assert.equal(game.projectiles.missiles.length, 3, 'the last volley still launches 3 missiles');
  // no-target volley (empty room): 3 untargeted homing missiles that expire cleanly
  game.projectiles.clear();
  game.setWeapon('triplemissile');
  const empty = game.fire(RAY_FORWARD, 'test');
  assert.equal(empty.hasTarget, false);
  assert.equal(empty.missiles, 3);
  assert.equal(game.projectiles.missiles.length, 3);
  assert.ok(game.projectiles.missiles.every((m) => m.target === null));
  step(game, 7);
  assert.equal(game.projectiles.missiles.length, 0, 'untargeted missiles expire after their 6 s life');
  assert.equal(game.score, 0);
});

// -------------------------------------------------------------- wiring ------
test('wiring: game dispatch + shared homing code, powerup entry, voice line, landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'triplemissile') return this.fireTripleMissile("), 'fire dispatch');
  const fnStart = game.indexOf('fireTripleMissile(o, d, p0, def, sourceId) {');
  assert.ok(fnStart > 0, 'fireTripleMissile exists');
  const fnEnd = game.indexOf('\n  // Flamethrower:', fnStart);
  const fn = game.slice(fnStart, fnEnd);
  assert.ok(fn.includes('this.pickHomingTarget(o, d)'), 'picks the target with the same homing helper');
  assert.ok(fn.includes('this.projectiles.spawnMissile('), 'spawns with the same homing missile spawner');
  assert.ok(fn.includes('for (let k = 0; k < TRIPLE_MISSILE_COUNT; k++)'), 'three missiles loop');
  assert.ok(fn.includes('this.audio.missile()') && fn.includes('this.consumeAmmo()'), 'same launch sound + ammo use');
  assert.ok(fn.includes('MISSILE_TRAIL_SCALE'), 'same launcher smoke trail');
  assert.ok(game.includes('export const TRIPLE_MISSILE_COUNT = 3;') && game.includes('export const TRIPLE_MISSILE_SPACING = 0.15;'), 'formation constants');
  assert.ok(game.includes("triplemissile: {\n    name: 'Triple Missile',") || /triplemissile:\s*\{\s*name: 'Triple Missile'/.test(game));
  assert.ok(game.includes("{ type: 'triplemissile', weight: 1 }"), 'powerup entry');
  const proj = read('src/projectiles.js');
  assert.ok(proj.includes('this.missiles.push(m);\n    return m;'), 'spawnMissile returns the spawned missile');
  const audio = read('src/audio.js');
  assert.ok(audio.includes("triplemissile: 'audio/voice/triplemissile.wav'"), 'voice line mapping');
  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('a Triple Missile volley that launches three homing missiles in a tight circle formation'), 'landing copy describes Triple Missile');
  assert.ok(html.includes('a triple-missile volley'), 'feature card mentions Triple Missile');
  const readme = read('README.md');
  assert.ok(readme.includes('**Triple Missile**') && readme.includes('TRIPLE_MISSILE_SPACING') && readme.includes('15 cm apart'), 'README documents Triple Missile');
  assert.ok(read('package.json').includes('node tests/triplemissile.test.mjs'), 'test script runs the Triple Missile tests');
});

console.log(`\n${passed} Triple Missile tests passed.`);
