// Quad Laser weapon tests: `node tests/quadlaser.test.mjs`
// A laser machine gun with 100 ammo like Dual Lasers: every trigger pull fires
// FOUR parallel purple-white laser bolts at the same time, at the corners of a
// 15 cm × 15 cm square centred on the aim line.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP, PLANET_SCORE } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { SHIP_SCORE } from '../src/ships.js';
import {
  QUAD_LASER_COLOR,
  QUAD_LASER_BOLT_COLOR,
  QUAD_LASER_CORE_COLOR,
  QUAD_LASER_AMMO,
  QUAD_LASER_COOLDOWN,
  QUAD_LASER_BOLTS,
  QUAD_LASER_SPACING,
  QUAD_LASER_HALF_SPACING,
  QUAD_LASER_SPEED,
  QUAD_LASER_LIFE,
  QUAD_LASER_RADIUS,
  QUAD_LASER_TRACER,
  QUAD_LASER_WIDTH,
  QUAD_LASER_CORE_WIDTH,
  QUAD_LASER_MUZZLE_FORWARD,
  quadLaserMuzzles,
} from '../src/quadlaser.js';
import { DUAL_LASERS_CORE_COLOR } from '../src/duallasers.js';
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
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

function makeGame(seed = 1) {
  const rng = createRng(seed);
  const effects = new Effects();
  effects.dustCalls = [];
  const origDust = effects.spawnDust.bind(effects);
  effects.spawnDust = (pos, palette, strength, r) => {
    effects.dustCalls.push({ pos: pos.slice(), palette, strength });
    return origDust(pos, palette, strength, r);
  };
  const audio = {
    quadLaserCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0, miniguns: 0, shotguns: 0, missiles: 0,
    dualLasersCalls: 0,
    quadLaser() { this.quadLaserCalls++; },
    dualLasers() { this.dualLasersCalls++; },
    hit() { this.hits++; },
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
    minigun() { this.miniguns++; },
    shotgun() { this.shotguns++; },
    missile() { this.missiles++; },
  };
  const debris = { calls: [], shipCalls: [], clear() { this.calls.length = 0; this.shipCalls.length = 0; }, shatter(...a) { this.calls.push(a); }, shatterShip(...a) { this.shipCalls.push(a); } };
  const explosions = { calls: [], clear() { this.calls.length = 0; }, spawn(...a) { this.calls.push(a); } };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

function addPlanet(game, x, y, z, radius = 0.26) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  p.bobAmp = 0;
  game.planets.push(p);
  return p;
}

function addShip(game, x = 0, y = 1.6, z = -1.8) {
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true, 'ship spawned');
  const ship = game.ships[game.ships.length - 1];
  ship.startX = x; ship.startY = y; ship.startZ = z;
  ship.x = x; ship.y = y; ship.z = z;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  ship.boundR = 0.3;
  return ship;
}

function step(game, seconds) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) game.update(DT, CTX);
}

// ---------------------------------------------------------------- weapon ----
test('Quad Laser is a 100-ammo laser machine gun firing four parallel purple-white bolts in a 15 cm × 15 cm square, with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.quadlaser;
  assert.ok(def, 'WEAPONS.quadlaser exists');
  assert.equal(def.name, 'Quad Laser');
  assert.equal(def.ammo, 100, '100 ammo per crystal');
  assert.equal(def.cooldown, QUAD_LASER_COOLDOWN, 'laser machine-gun cadence');
  assert.ok(def.cooldown <= 0.08 && def.cooldown < WEAPONS.machinegun.cooldown, 'rapid laser machine-gun fire (0.075 s < 0.085 s)');
  assert.equal(def.bolts, 4, 'four projectiles at the same time');
  assert.equal(def.spacing, 0.15, '15 cm × 15 cm square');
  assert.equal(def.speed, 36);
  assert.equal(def.life, 0.5);
  assert.equal(QUAD_LASER_AMMO, 100);
  assert.equal(QUAD_LASER_SPACING, 0.15);
  assert.equal(QUAD_LASER_HALF_SPACING, 0.075, 'each bolt corner is 7.5 cm from the aim line along right and up');
  assert.equal(QUAD_LASER_BOLTS, 4);
  assert.equal(QUAD_LASER_SPEED, 36);
  assert.equal(QUAD_LASER_LIFE, 0.5);
  assert.equal(QUAD_LASER_RADIUS, 0.02);
  assert.equal(QUAD_LASER_TRACER, 1.1);
  assert.ok(QUAD_LASER_WIDTH > QUAD_LASER_CORE_WIDTH && QUAD_LASER_CORE_WIDTH > 0, 'wide outer purple glow + thin purple-white core');
  assert.equal(QUAD_LASER_MUZZLE_FORWARD, 0.06);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], QUAD_LASER_COLOR[i], `crystal colour component ${i}`);
  assert.ok(QUAD_LASER_COLOR[2] > 0.95 && QUAD_LASER_COLOR[0] > 0.6 && QUAD_LASER_COLOR[1] > 0.35, 'ultraviolet-white crystal');
  assert.ok(QUAD_LASER_BOLT_COLOR[2] > 0.95 && QUAD_LASER_BOLT_COLOR[0] > 0.5 && QUAD_LASER_BOLT_COLOR[1] < 0.4, 'purple outer glow');
  assert.ok(QUAD_LASER_CORE_COLOR.every((c) => c > 0.85) && QUAD_LASER_CORE_COLOR[2] >= QUAD_LASER_CORE_COLOR[0], 'purple-white hot core');
  assert.notDeepEqual(QUAD_LASER_CORE_COLOR, DUAL_LASERS_CORE_COLOR, 'core colour differs from Dual Lasers');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'quadlaser') continue;
    const same = w.color.every((v, i) => Math.abs(v - QUAD_LASER_COLOR[i]) < 1e-9);
    assert.ok(!same, `Quad Laser colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  const iMG = order.indexOf('machinegun');
  const iDL = order.indexOf('duallasers');
  const iQL = order.indexOf('quadlaser');
  const iSW = order.indexOf('sinewavenator');
  const iSP = order.indexOf('starpower');
  const iFan = order.indexOf('fan');
  const iPS = order.indexOf('powerspray');
  const iHom = order.indexOf('homing');
  assert.equal(iDL, iMG + 1, 'Dual Lasers comes right after the Machine Gun');
  assert.equal(iQL, iDL + 1, 'Quad Laser comes right after Dual Lasers');
  assert.equal(iQL + 1, iSW, 'Sinewavenator comes right after Quad Laser');
  assert.equal(iSW + 1, iSP, 'Star Power comes right after Sinewavenator');
  assert.equal(iSP + 1, iFan, 'Fan comes right after Star Power');
  assert.equal(iFan + 1, iPS, 'Power Spray comes right after Fan');
  assert.equal(iPS + 1, iHom, 'Homing Missiles comes right after Power Spray');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('quadlaser'), 'Quad Laser crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  const N = 12900;
  for (let i = 0; i < N; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/${N})`);
  assert.ok(Math.abs(picks.quadlaser / N - 1 / 155) < 0.02, `Quad Laser pick rate ~1/155 (${picks.quadlaser}/${N})`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'quadlaser' && guard < 150);
  assert.equal(game.weapon.type, 'quadlaser', 'cycleWeapon reaches Quad Laser');
  assert.equal(game.weapon.ammo, 100);
  assert.equal(game.cycleWeapon(), 'sinewavenator', 'next weapon after Quad Laser is Sinewavenator');
  assert.equal(game.weapon.ammo, 12);
  assert.equal(game.cycleWeapon(), 'starpower', 'next weapon after Sinewavenator is Star Power');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'fan', 'next weapon after Star Power is Fan');
  assert.equal(game.weapon.ammo, 100);
  assert.equal(game.cycleWeapon(), 'powerspray', 'next weapon after Fan is Power Spray');
  assert.equal(game.weapon.ammo, 100);
  assert.equal(game.cycleWeapon(), 'homing', 'next weapon after Power Spray is Homing Missiles');
  assert.equal(game.cycleWeapon(-1), 'powerspray');
  assert.equal(game.cycleWeapon(-1), 'fan');
  assert.equal(game.cycleWeapon(-1), 'starpower');
  assert.equal(game.cycleWeapon(-1), 'sinewavenator');
  assert.equal(game.cycleWeapon(-1), 'quadlaser');
  assert.equal(game.cycleWeapon(-1), 'duallasers', 'previous weapon before Quad Laser is Dual Lasers');
  assert.equal(game.cycleWeapon(-1), 'machinegun', 'previous weapon before Dual Lasers is the Machine Gun');

  assert.equal(VOICE_LINES.quadlaser, 'audio/voice/quadlaser.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.quadlaser)), 'quadlaser.wav voice line exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"quadlaser"') && script.includes('Quad laser!'), 'voice generation script includes Quad Laser');
});

// -------------------------------------------------------------- geometry ----
test('quadLaserMuzzles: four corners of a 15 cm × 15 cm square (±7.5 cm right/up), centred on the aim line, works in any orientation and custom spacing', () => {
  // Default aim is -Z: right = +X, up = +Y
  const c = [0, 1.6, 0.34];
  const q = quadLaserMuzzles(c, [1, 0, 0], [0, 1, 0]);
  assert.equal(q.length, 4, 'four corners');
  const expectedQ = [
    [-0.075, 1.525, 0.34],
    [0.075, 1.525, 0.34],
    [-0.075, 1.675, 0.34],
    [0.075, 1.675, 0.34],
  ];
  for (let i = 0; i < 4; i++) {
    for (let k = 0; k < 3; k++) assert.ok(near(q[i][k], expectedQ[i][k], 1e-12), `corner ${i} component ${k} = ${expectedQ[i][k]} (got ${q[i][k]})`);
  }
  // side lengths all exactly 15 cm (square 15 cm × 15 cm)
  const sides = [[0, 1], [0, 2], [1, 3], [2, 3]];
  for (const [a, b] of sides) assert.ok(near(dist(q[a], q[b]), 0.15, 1e-12), `square side ${a}-${b} = 15 cm (${dist(q[a], q[b])})`);
  // diagonals 15√2 cm
  assert.ok(near(dist(q[0], q[3]), 0.15 * Math.SQRT2, 1e-12), `diagonal 0-3 = ${dist(q[0], q[3])}`);
  assert.ok(near(dist(q[1], q[2]), 0.15 * Math.SQRT2, 1e-12), `diagonal 1-2 = ${dist(q[1], q[2])}`);
  // centred on the aim line: mean of the four corners = centre
  for (let i = 0; i < 3; i++) {
    const mean = (q[0][i] + q[1][i] + q[2][i] + q[3][i]) / 4;
    assert.ok(near(mean, c[i], 1e-12), `centroid component ${i} = aim line`);
  }
  // square lies in the plane perpendicular to the aim direction (same z for aim -Z)
  for (const p of q) assert.ok(near(p[2], c[2], 1e-12));
  // area 15 cm × 15 cm = 0.0225 m²
  assert.ok(near(dist(q[0], q[1]) * dist(q[0], q[2]), 0.0225, 1e-12), '15 cm × 15 cm area');

  // rotated aim basis (right = +Y, up = −X) keeps an exact square
  const r2 = quadLaserMuzzles([1, 2, 3], [0, 1, 0], [-1, 0, 0]);
  assert.equal(r2.length, 4);
  for (const [a, b] of sides) assert.ok(near(dist(r2[a], r2[b]), 0.15, 1e-12), 'rotated square side 15 cm');
  assert.ok(near(dist(r2[0], r2[3]), 0.15 * Math.SQRT2, 1e-12), 'rotated diagonal');
  for (const p of r2) assert.ok(near(p[2], 3, 1e-12), 'still in the plane perpendicular to ±Z aim');
  for (let i = 0; i < 3; i++) assert.ok(near((r2[0][i] + r2[1][i] + r2[2][i] + r2[3][i]) / 4, [1, 2, 3][i], 1e-12));

  // non-unit right/up vectors are normalised; custom spacing 30 cm
  const big = quadLaserMuzzles([0, 0, 0], [3, 4, 0], [-4, 3, 0], 0.3);
  for (const [a, b] of sides) assert.ok(near(dist(big[a], big[b]), 0.3, 1e-12), 'custom 30 cm spacing');
  assert.ok(near(dist(big[0], big[3]), 0.3 * Math.SQRT2, 1e-12));
  for (let i = 0; i < 3; i++) assert.ok(near((big[0][i] + big[1][i] + big[2][i] + big[3][i]) / 4, 0, 1e-12));

  // degenerate zero vectors fall back to +X right / +Y up: still a 15 cm × 15 cm square
  const zero = quadLaserMuzzles([0, 0, 0], [0, 0, 0], [0, 0, 0]);
  const expectedZero = [[-0.075, -0.075, 0], [0.075, -0.075, 0], [-0.075, 0.075, 0], [0.075, 0.075, 0]];
  for (let i = 0; i < 4; i++) {
    for (let k = 0; k < 3; k++) assert.ok(near(zero[i][k], expectedZero[i][k], 1e-12), `zero-vector fallback corner ${i} component ${k}`);
  }
});

// ----------------------------------------------------------- projectiles ----
test('firing spawns four purple-white laser bolts at the same time at the corners of a 15 cm × 15 cm square, with identical parallel velocity; twin-layer beams render each bolt', () => {
  const { game, effects, audio } = makeGame(21);
  game.reset();
  game.setStars([]);
  game.setWeapon('quadlaser');
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'quadlaser');
  assert.equal(res.bolts, 4, 'four projectiles fired at the same time');
  assert.ok(near(res.spacing, 0.15, 1e-12), 'result reports a 15 cm × 15 cm square');
  assert.equal(game.weapon.type, 'quadlaser');
  assert.equal(game.weapon.ammo, 99, 'one ammo per trigger pull (not per bolt)');
  assert.equal(audio.quadLaserCalls, 1, 'quad laser sound once per trigger pull');
  assert.equal(audio.dualLasersCalls, 0, 'not the Dual Lasers sound');
  assert.equal(audio.shoots, 0, 'generic shoot sound not used');
  assert.equal(audio.miniguns, 0, 'minigun sample not used');
  assert.equal(effects.dustCalls.length, 4, 'a muzzle puff at each of the four corners');

  const bs = game.projectiles.bullets;
  assert.equal(bs.length, 4, 'four laser bolts in flight');
  const center = [HEAD[0], HEAD[1], HEAD[2] - QUAD_LASER_MUZZLE_FORWARD];
  for (const b of bs) {
    assert.equal(b.kind, 'quadlaser');
    assert.equal(b.life, 0.5);
    assert.equal(b.maxLife, 0.5);
    assert.equal(b.radius, QUAD_LASER_RADIUS);
    assert.equal(b.tracer, QUAD_LASER_TRACER);
    assert.equal(b.width, QUAD_LASER_WIDTH);
    assert.ok(near(Math.hypot(b.vx, b.vy, b.vz), 36, 1e-12), 'bolt speed 36 m/s');
    assert.ok(near(b.vx, 0, 1e-12) && near(b.vy, 0, 1e-12) && near(b.vz, -36, 1e-12), 'aimed straight down -Z');
    for (let i = 0; i < 3; i++) assert.ok(near(b.color[i], QUAD_LASER_BOLT_COLOR[i], 1e-12), 'purple outer-glow bolt colour');
    assert.ok(near(b.z, center[2], 1e-12), 'same forward muzzle distance');
  }
  // the four spawn points are exactly the four corners (-x,-y), (+x,-y), (-x,+y), (+x,+y)
  const pts = bs.map((b) => [b.x, b.y, b.z]);
  const expected = [
    [-0.075, 1.525, 0.34],
    [0.075, 1.525, 0.34],
    [-0.075, 1.675, 0.34],
    [0.075, 1.675, 0.34],
  ];
  for (const e of expected) {
    assert.ok(pts.some((p) => near(p[0], e[0], 1e-12) && near(p[1], e[1], 1e-12) && near(p[2], e[2], 1e-12)), `corner (${e[0]}, ${e[1]}) occupied`);
  }
  // pairwise geometry: 4 sides 15 cm, 2 diagonals 15√2 cm
  let sides15 = 0;
  let diags = 0;
  let other = 0;
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      const d = dist(pts[i], pts[j]);
      if (near(d, 0.15, 1e-12)) sides15++;
      else if (near(d, 0.15 * Math.SQRT2, 1e-12)) diags++;
      else other++;
    }
  }
  assert.equal(sides15, 4, 'four 15 cm square sides');
  assert.equal(diags, 2, 'two 15√2 cm diagonals');
  assert.equal(other, 0, 'a perfect 15 cm × 15 cm square');
  // centroid = aim line at the muzzle distance; identical velocity = perfectly parallel
  for (let i = 0; i < 3; i++) assert.ok(near((pts[0][i] + pts[1][i] + pts[2][i] + pts[3][i]) / 4, center[i], 1e-12), 'square centred on the aim line');
  for (let i = 1; i < 4; i++) {
    assert.ok(near(bs[i].vx, bs[0].vx, 1e-12) && near(bs[i].vy, bs[0].vy, 1e-12) && near(bs[i].vz, bs[0].vz, 1e-12), 'perfectly parallel velocity');
  }
  // muzzle puffs at the four corners too
  for (const e of expected) {
    assert.ok(effects.dustCalls.some((c) => near(c.pos[0], e[0], 1e-12) && near(c.pos[1], e[1], 1e-12) && near(c.pos[2], e[2], 1e-12)), 'muzzle puff at each corner');
  }

  // beams: each bolt draws a wide purple glow + a narrow purple-white core (8 beams total)
  const beams = game.projectiles.getBeams();
  assert.equal(beams.length, 8, '2 layers per bolt × 4 bolts');
  const glows = beams.filter((b) => near(b.width, QUAD_LASER_WIDTH, 1e-12));
  const cores = beams.filter((b) => near(b.width, QUAD_LASER_CORE_WIDTH, 1e-12));
  assert.equal(glows.length, 4);
  assert.equal(cores.length, 4);
  for (const g of glows) {
    for (let i = 0; i < 3; i++) assert.ok(near(g.color[i], QUAD_LASER_BOLT_COLOR[i], 1e-12), 'purple outer glow');
    const len = Math.hypot(g.p0[0] - g.p1[0], g.p0[1] - g.p1[1], g.p0[2] - g.p1[2]);
    assert.ok(near(len, QUAD_LASER_TRACER, 1e-9), `laser streak 1.1 m long (${len})`);
  }
  for (const c of cores) {
    for (let i = 0; i < 3; i++) assert.ok(near(c.color[i], QUAD_LASER_CORE_COLOR[i], 1e-12), 'purple-white hot core colour');
  }

  // bolts keep their square formation and parallel velocity in flight, then expire after 0.5 s
  step(game, 0.1);
  const flying = game.projectiles.bullets;
  assert.equal(flying.length, 4, 'all four bolts still alive after 0.1 s');
  for (const b of flying) assert.ok(near(b.z, center[2] - 3.6, 1e-9), 'all four advanced the same 3.6 m in 0.1 s');
  const fpts = flying.map((b) => [b.x, b.y, b.z]);
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      const d = dist(fpts[i], fpts[j]);
      assert.ok(near(d, 0.15, 1e-9) || near(d, 0.15 * Math.SQRT2, 1e-9), 'formation stays a 15 cm × 15 cm square');
    }
  }
  step(game, 0.8);
  assert.equal(game.projectiles.bullets.length, 0, 'missed bolts expire after their 0.5 s life');
  assert.equal(audio.hits, 0);
  assert.equal(audio.explosions, 0);
});

// ----------------------------------------------------------- full game -----
test('four parallel bolts hit planets (one trigger pull destroys a 3 HP planet with three of them while the fourth flies on); ships die in one pull; 100 pulls revert to blaster', () => {
  const { game, audio, debris, explosions } = makeGame(77);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.8, 0.26);
  const B = addPlanet(game, 1.9, 1.7, -2.8, 0.24); // unrelated
  game.setWeapon('quadlaser');

  // one trigger pull: three bolts land on the 3 HP planet → destroyed; the 4th flies on
  let res = game.fire(RAY, 'test');
  assert.equal(res.bolts, 4);
  step(game, 0.2);
  assert.equal(game.planets.includes(A), false, 'planet destroyed by the first pull (3 of the 4 bolts)');
  assert.equal(game.destroyed, 1);
  assert.equal(game.score, PLANET_SCORE, '+100');
  assert.equal(audio.hits, 2, 'two non-lethal impact sounds before the third bolt finishes it');
  assert.ok(audio.explosions >= 1 && explosions.calls.length >= 1, 'explosion plays');
  assert.equal(debris.calls.length, 1, 'one debris shatter');
  assert.equal(game.planets.includes(B), true, 'unrelated planet untouched');
  assert.equal(B.hp, PLANET_HP);
  assert.equal(game.weapon.ammo, 99);
  assert.equal(game.weapon.type, 'quadlaser');
  assert.equal(game.projectiles.bullets.length, 1, 'the fourth parallel bolt passes through the destroyed planet and flies on');
  step(game, 0.4);
  assert.equal(game.projectiles.bullets.length, 0, 'leftover bolt expires after its 0.5 s life');

  // spaceship: a single trigger pull kills (the first bolt finishes the 1 HP ship)
  game.reset();
  game.setStars([]);
  const ship = addShip(game, 0, 1.6, -1.8);
  game.setWeapon('quadlaser');
  game.fire(RAY, 'test');
  step(game, 0.2);
  assert.equal(game.ships.includes(ship), false, 'ship destroyed by one Quad Laser pull');
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, SHIP_SCORE, '+150');
  assert.equal(debris.shipCalls.length, 1, 'blocky ship debris');
  assert.equal(game.projectiles.bullets.length, 3, 'the other three parallel bolts fly on past the destroyed ship');
  step(game, 0.4);
  assert.equal(game.projectiles.bullets.length, 0, 'leftover bolts expire');

  // 100 ammo = 100 trigger pulls = 400 bolts; the 100th pull reverts to the blaster
  game.reset();
  game.setStars([]);
  game.setWeapon('quadlaser');
  assert.equal(game.weapon.ammo, 100);
  const away = { origin: HEAD.slice(), dir: [0, 0.4, -1] };
  const l = Math.hypot(...away.dir);
  away.dir = away.dir.map((v) => v / l);
  let totalBolts = 0;
  for (let i = 1; i <= 100; i++) {
    const r = game.fire(away, 'test');
    assert.equal(r.weapon, 'quadlaser', `pull ${i} uses Quad Laser`);
    assert.equal(r.bolts, 4);
    totalBolts += r.bolts;
    assert.equal(game.projectiles.bullets.length, 4, `pull ${i} adds four bolts`);
    if (i < 100) {
      assert.equal(game.weapon.type, 'quadlaser', `still Quad Laser after pull ${i}`);
      assert.equal(game.weapon.ammo, 100 - i, `ammo after pull ${i}`);
    }
    game.projectiles.clear();
  }
  assert.equal(totalBolts, 400, '100 ammo × 4 bolts = 400 laser bolts');
  assert.equal(game.weapon.type, 'blaster', 'after the 100th trigger pull reverts to the blaster');
  assert.equal(game.weapon.ammo, Infinity);
});

// ------------------------------------------------------------- audio --------
test('AudioFx.quadLaser (four staggered sawtooth/square/triangle laser zaps + high-passed sizzle) synthesizes safely', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.quadLaser(), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const oscTypes = [];
    const filterTypes = [];
    const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
    const ctx = {
      state: 'running',
      resume() { return Promise.resolve(); },
      currentTime: 2.0,
      createOscillator() {
        const info = { type: '' };
        oscTypes.push(info);
        return { get type() { return info.type; }, set type(v) { info.type = v; }, frequency: param(), connect() {}, start() { started.push('osc'); }, stop() {} };
      },
      createBufferSource() {
        return { buffer: null, connect() {}, start() { started.push('noise'); }, stop() {} };
      },
      createBiquadFilter() {
        const info = { type: '' };
        filterTypes.push(info);
        return { get type() { return info.type; }, set type(v) { info.type = v; }, Q: param(), frequency: param(), connect() {} };
      },
      createGain() { return { gain: param(), connect() {} }; },
    };
    const fx = new AudioFx();
    fx.ctx = ctx;
    fx.master = { connect() {} };
    fx.noiseBuffer = withNoise ? {} : null;
    fx.muted = false;
    return { fx, started, oscTypes, filterTypes };
  }

  const s = makeStub(true);
  s.fx.quadLaser();
  assert.equal(s.started.filter((k) => k === 'osc').length, 4, 'four laser-zap oscillators (one per corner/barrel)');
  assert.equal(s.started.filter((k) => k === 'noise').length, 1, 'one short sizzle noise');
  const types = s.oscTypes.map((o) => o.type);
  for (const t of ['sawtooth', 'square', 'triangle']) assert.ok(types.includes(t), `includes ${t} laser voice`);
  assert.ok(s.filterTypes.some((f) => f.type === 'highpass'), 'high-passed sizzle');

  const s2 = makeStub(false);
  s2.fx.quadLaser();
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no noise voice without a noise buffer');
  assert.equal(s2.started.filter((k) => k === 'osc').length, 4);

  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.quadLaser();
  assert.equal(s3.started.length, 0, 'muted = silent');

  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.quadLaser(), undefined, 'errors swallowed');
});

// -------------------------------------------------------------- wiring ------
test('wiring: weapon/powerup/voice registration, purple-white laser beam layers, audio synth, landing page and README documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const game = read('src/game.js');
  assert.ok(game.includes("from './quadlaser.js'"), 'imports quadlaser module');
  assert.ok(game.includes("if (wtype === 'quadlaser') return this.fireQuadLaser(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('fireQuadLaser(o, d, p0, def, sourceId) {') && game.includes('quadLaserMuzzles(center, [rx, ry, rz], [ux, uy, uz], def.spacing)'), 'Quad Laser firing method');
  assert.ok(game.includes("kind: 'quadlaser'"), 'spawns quadlaser bolts');
  assert.ok(game.includes("if (typeof this.audio.quadLaser === 'function') this.audio.quadLaser();"), 'calls audio.quadLaser');
  assert.ok(/quadlaser:\s*\{\s*name: 'Quad Laser'/.test(game) && /ammo: QUAD_LASER_AMMO/.test(game) && /spacing: QUAD_LASER_SPACING/.test(game) && /bolts: QUAD_LASER_BOLTS/.test(game), 'weapon definition');
  assert.ok(game.includes("{ type: 'quadlaser', weight: 1 }"), 'powerup entry');

  const proj = read('src/projectiles.js');
  assert.ok(proj.includes("if (b.kind === 'laser' || b.kind === 'quadlaser')") && proj.includes('QUAD_LASER_CORE_WIDTH') && proj.includes('QUAD_LASER_CORE_COLOR'), 'two-layer purple-white laser beams');
  assert.ok(proj.includes('DUAL_LASERS_CORE_WIDTH'), 'Dual Lasers laser beams still handled');

  const audio = read('src/audio.js');
  assert.ok(audio.includes("quadlaser: 'audio/voice/quadlaser.wav'") && audio.includes('quadLaser() {'), 'voice line + audio synth');

  const loader = read('tests/loader.test.mjs');
  assert.ok(loader.includes('171 pre-calculated') && loader.includes('files.length, 171') && loader.includes('voiceBuffers.size, 156'), 'loader counts updated to 171 assets / 156 voice lines');

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 45 powerups');
  assert.ok(html.includes('a Quad Laser that fires four purple-white laser bolts in a square formation'), 'landing copy describes Quad Laser');
  assert.ok(html.includes('Dual Lasers that fire two parallel laser bolts side by side with 100 ammo'), 'landing lede still describes Dual Lasers');
  const landing = html.slice(html.indexOf('id="landing"'), html.indexOf('id="xr-overlay"'));
  assert.ok(!/\bcm\b|centimet/i.test(landing), 'no cm / centimetre text on the landing page');

  const readme = read('README.md');
  assert.ok(readme.includes('**Quad Laser**') && readme.includes('QUAD_LASER_SPACING = 0.15') && readme.includes('15 cm × 15 cm') && readme.includes('100 ammo') && readme.includes('purple-white'), 'README documents Quad Laser + 15 cm × 15 cm square + 100 ammo + purple-white bolts');
  assert.ok(/156 weapons/.test(readme) && /155 crystals|155 crystal/.test(readme) && /1\/155/.test(readme), 'README counts updated');
  assert.ok(read('package.json').includes('node tests/quadlaser.test.mjs'), 'test script runs the Quad Laser tests');
});

console.log(`\n${passed} Quad Laser tests passed.`);
