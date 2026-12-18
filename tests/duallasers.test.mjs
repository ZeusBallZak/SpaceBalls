// Dual Lasers weapon tests: `node tests/duallasers.test.mjs`
// A laser machine gun with 100 ammo: every trigger pull fires TWO parallel
// laser bolts at the same time, exactly 12 cm apart.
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
  DUAL_LASERS_COLOR,
  DUAL_LASERS_CORE_COLOR,
  DUAL_LASERS_AMMO,
  DUAL_LASERS_COOLDOWN,
  DUAL_LASERS_BOLTS,
  DUAL_LASERS_SPACING,
  DUAL_LASERS_HALF_SPACING,
  DUAL_LASERS_SPEED,
  DUAL_LASERS_LIFE,
  DUAL_LASERS_RADIUS,
  DUAL_LASERS_TRACER,
  DUAL_LASERS_WIDTH,
  DUAL_LASERS_CORE_WIDTH,
  DUAL_LASERS_MUZZLE_FORWARD,
  dualLaserMuzzles,
} from '../src/duallasers.js';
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
    dualLasersCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0, miniguns: 0, shotguns: 0, missiles: 0,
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
test('Dual Lasers is a 100-ammo laser machine gun firing two parallel bolts 12 cm apart, with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.duallasers;
  assert.ok(def, 'WEAPONS.duallasers exists');
  assert.equal(def.name, 'Dual Lasers');
  assert.equal(def.ammo, 100, '100 ammo per crystal');
  assert.equal(def.cooldown, DUAL_LASERS_COOLDOWN, 'laser machine-gun cadence');
  assert.ok(def.cooldown < WEAPONS.machinegun.cooldown, 'fires faster than the Machine Gun (0.075 s vs 0.085 s)');
  assert.ok(def.cooldown <= 0.08, 'rapid fire');
  assert.equal(def.bolts, 2, 'two projectiles at the same time');
  assert.equal(def.spacing, 0.12, '12 cm apart');
  assert.equal(def.speed, 36);
  assert.equal(def.life, 0.5);
  assert.equal(DUAL_LASERS_AMMO, 100);
  assert.equal(DUAL_LASERS_SPACING, 0.12);
  assert.equal(DUAL_LASERS_HALF_SPACING, 0.06, 'each bolt is 6 cm from the aim line');
  assert.equal(DUAL_LASERS_BOLTS, 2);
  assert.equal(DUAL_LASERS_SPEED, 36);
  assert.equal(DUAL_LASERS_LIFE, 0.5);
  assert.equal(DUAL_LASERS_RADIUS, 0.02);
  assert.equal(DUAL_LASERS_TRACER, 1.1);
  assert.ok(DUAL_LASERS_WIDTH > DUAL_LASERS_CORE_WIDTH && DUAL_LASERS_CORE_WIDTH > 0, 'wide outer glow + thin core');
  assert.equal(DUAL_LASERS_MUZZLE_FORWARD, 0.06);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], DUAL_LASERS_COLOR[i], `crystal colour component ${i}`);
  assert.ok(DUAL_LASERS_COLOR[0] > 0.95 && DUAL_LASERS_COLOR[1] < 0.2 && DUAL_LASERS_COLOR[2] < 0.4, 'laser-red crystal');
  assert.ok(DUAL_LASERS_CORE_COLOR.every((c) => c > 0.9), 'white-hot core');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'duallasers') continue;
    const same = w.color.every((v, i) => Math.abs(v - DUAL_LASERS_COLOR[i]) < 1e-9);
    assert.ok(!same, `Dual Lasers colour differs from ${k}`);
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
  assert.equal(iDL + 1, iQL, 'Quad Laser comes right after Dual Lasers');
  assert.equal(iQL + 1, iSW, 'Sinewavenator comes right after Quad Laser');
  assert.equal(iSW + 1, iSP, 'Star Power comes right after Sinewavenator');
  assert.equal(iSP + 1, iFan, 'Fan comes right after Star Power');
  assert.equal(iFan + 1, iPS, 'Power Spray comes right after Fan');
  assert.equal(iPS + 1, iHom, 'Homing Missiles comes right after Power Spray');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('duallasers'), 'Dual Lasers crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  const N = 12600;
  for (let i = 0; i < N; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/${N})`);
  assert.ok(Math.abs(picks.duallasers / N - 1 / 155) < 0.02, `Dual Lasers pick rate ~1/155 (${picks.duallasers}/${N})`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'duallasers' && guard < 150);
  assert.equal(game.weapon.type, 'duallasers', 'cycleWeapon reaches Dual Lasers');
  assert.equal(game.weapon.ammo, 100);
  assert.equal(game.cycleWeapon(), 'quadlaser', 'next weapon after Dual Lasers is Quad Laser');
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
  assert.equal(game.cycleWeapon(-1), 'duallasers');
  assert.equal(game.cycleWeapon(-1), 'machinegun', 'previous weapon before Dual Lasers is the Machine Gun');

  assert.equal(VOICE_LINES.duallasers, 'audio/voice/duallasers.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.duallasers)), 'duallasers.wav voice line exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"duallasers"') && script.includes('Dual lasers!'), 'voice generation script includes Dual Lasers');
});

// -------------------------------------------------------------- geometry ----
test('dualLaserMuzzles: exactly 12 cm apart (±6 cm), symmetric around the aim line, works for any aim direction and custom spacing', () => {
  const dflt = dualLaserMuzzles([1, 2, 3], [0, 1, 0]);
  assert.equal(dflt.length, 2);
  assert.ok(near(dist(dflt[0], dflt[1]), 0.12, 1e-12), `default spacing 12 cm (${dist(dflt[0], dflt[1])})`);
  assert.deepEqual(dflt[0], [1, 1.94, 3]);
  assert.deepEqual(dflt[1], [1, 2.06, 3]);
  // midpoint is the aim-line centre
  for (let i = 0; i < 3; i++) assert.ok(near((dflt[0][i] + dflt[1][i]) / 2, [1, 2, 3][i], 1e-12));

  // non-unit right vector gets normalised, so the spacing is still exactly 12 cm
  const scaled = dualLaserMuzzles([0, 0, 0], [3, 4, 0], 0.2);
  assert.ok(near(dist(scaled[0], scaled[1]), 0.2, 1e-12), 'custom 20 cm spacing');
  assert.deepEqual(scaled[0].map((v) => +v.toFixed(6)), [-0.06, -0.08, 0]);
  assert.deepEqual(scaled[1].map((v) => +v.toFixed(6)), [0.06, 0.08, 0]);
  // offsets are perpendicular to the aim and symmetric
  assert.ok(near(scaled[0][0], -scaled[1][0], 1e-12) && near(scaled[0][1], -scaled[1][1], 1e-12));

  // degenerate zero vector falls back to +X so the bolts are still 12 cm apart
  const zero = dualLaserMuzzles([0, 0, 0], [0, 0, 0]);
  assert.ok(near(dist(zero[0], zero[1]), 0.12, 1e-12));
  assert.deepEqual(zero[0], [-0.06, 0, 0]);
  assert.deepEqual(zero[1], [0.06, 0, 0]);
});

// ----------------------------------------------------------- projectiles ----
test('firing spawns two laser bolts at the same time, 12 cm apart, with identical parallel velocity; twin-layer beams render each bolt', () => {
  const { game, effects, audio } = makeGame(21);
  game.reset();
  game.setStars([]);
  game.setWeapon('duallasers');
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'duallasers');
  assert.equal(res.bolts, 2, 'two projectiles fired at the same time');
  assert.ok(near(res.spacing, 0.12, 1e-12), 'result reports 12 cm spacing');
  assert.equal(game.weapon.type, 'duallasers');
  assert.equal(game.weapon.ammo, 99, 'one ammo per trigger pull (not per bolt)');
  assert.equal(audio.dualLasersCalls, 1, 'twin laser sound once per trigger pull');
  assert.equal(audio.shoots, 0, 'generic shoot sound not used');
  assert.equal(audio.miniguns, 0, 'minigun sample not used');
  assert.equal(effects.dustCalls.length, 2, 'a muzzle puff at each of the two muzzles');

  const bs = game.projectiles.bullets;
  assert.equal(bs.length, 2, 'two laser bolts in flight');
  const [b0, b1] = bs;
  for (const b of bs) {
    assert.equal(b.kind, 'laser');
    assert.equal(b.life, 0.5);
    assert.equal(b.maxLife, 0.5);
    assert.equal(b.radius, DUAL_LASERS_RADIUS);
    assert.equal(b.tracer, DUAL_LASERS_TRACER);
    assert.equal(b.width, DUAL_LASERS_WIDTH);
    assert.ok(near(Math.hypot(b.vx, b.vy, b.vz), 36, 1e-12), 'bolt speed 36 m/s');
    assert.ok(near(b.vx, 0, 1e-12) && near(b.vy, 0, 1e-12) && near(b.vz, -36, 1e-12), 'aimed straight down -Z');
    for (let i = 0; i < 3; i++) assert.ok(near(b.color[i], DUAL_LASERS_COLOR[i], 1e-12), 'laser-red bolt');
  }
  // same time, same forward muzzle distance, 12 cm apart left/right of the aim line
  assert.ok(near(b0.z, b1.z, 1e-12) && near(b0.z, HEAD[2] - DUAL_LASERS_MUZZLE_FORWARD, 1e-12));
  assert.ok(near(b0.y, b1.y, 1e-12) && near(b0.y, HEAD[1], 1e-12));
  assert.ok(near(b0.x, -0.06, 1e-12) && near(b1.x, 0.06, 1e-12), 'bolts at -6 cm and +6 cm');
  assert.ok(near(dist([b0.x, b0.y, b0.z], [b1.x, b1.y, b1.z]), 0.12, 1e-12), 'exactly 12 cm apart');
  // identical velocity = parallel
  assert.ok(near(b0.vx, b1.vx, 1e-12) && near(b0.vy, b1.vy, 1e-12) && near(b0.vz, b1.vz, 1e-12), 'perfectly parallel velocity');

  // both muzzle puffs sit at the two bolt spawn points
  assert.ok(near(effects.dustCalls[0].pos[0], -0.06, 1e-12) && near(effects.dustCalls[1].pos[0], 0.06, 1e-12));

  // beams: each laser bolt draws a wide red glow + a narrow white-hot core
  const beams = game.projectiles.getBeams();
  assert.equal(beams.length, 4, '2 layers per bolt × 2 bolts');
  const glows = beams.filter((b) => near(b.width, DUAL_LASERS_WIDTH, 1e-12));
  const cores = beams.filter((b) => near(b.width, DUAL_LASERS_CORE_WIDTH, 1e-12));
  assert.equal(glows.length, 2);
  assert.equal(cores.length, 2);
  for (const g of glows) {
    for (let i = 0; i < 3; i++) assert.ok(near(g.color[i], DUAL_LASERS_COLOR[i], 1e-12));
    const len = Math.hypot(g.p0[0] - g.p1[0], g.p0[1] - g.p1[1], g.p0[2] - g.p1[2]);
    assert.ok(near(len, DUAL_LASERS_TRACER, 1e-9), `laser streak 1.1 m long (${len})`);
  }
  for (const c of cores) {
    for (let i = 0; i < 3; i++) assert.ok(near(c.color[i], DUAL_LASERS_CORE_COLOR[i], 1e-12), 'white-hot core colour');
  }

  // bolts stay 12 cm apart and parallel as they fly, then expire after 0.5 s
  step(game, 0.1);
  const flying = game.projectiles.bullets;
  assert.ok(flying.length === 2 || flying.length === 0, 'bolts alive or expired');
  if (flying.length === 2) {
    assert.ok(near(flying[0].x, -0.06, 1e-9) && near(flying[1].x, 0.06, 1e-9), 'no spread: still 12 cm apart');
    assert.ok(near(flying[0].z, flying[1].z, 1e-9), 'same forward position (parallel)');
    assert.ok(near(flying[0].vz, flying[1].vz, 1e-12));
  }
  step(game, 0.8);
  assert.equal(game.projectiles.bullets.length, 0, 'missed bolts expire after their 0.5 s life');
  assert.equal(audio.hits, 0);
  assert.equal(audio.explosions, 0);
});

// ----------------------------------------------------------- full game -----
test('both parallel bolts damage planets (two hits per trigger pull): 1st pull 3→1 HP, 2nd pull destroys (+100); ships die in one pull; 100 pulls revert to blaster', () => {
  const { game, audio, debris, explosions } = makeGame(77);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.8, 0.26);
  const B = addPlanet(game, 1.9, 1.7, -2.8, 0.24); // unrelated
  game.setWeapon('duallasers');

  // trigger pull 1: both bolts hit the planet in the same frame → 2 damage
  let res = game.fire(RAY, 'test');
  assert.equal(res.bolts, 2);
  step(game, 0.2);
  assert.equal(game.projectiles.bullets.length, 0, 'both bolts consumed on impact');
  assert.equal(game.planets.includes(A), true, 'planet survives one trigger pull');
  assert.equal(A.hp, 1, 'two parallel bolts deal 1 damage each → 3 HP becomes 1 HP');
  assert.equal(audio.hits, 2, 'two impact sounds');
  assert.equal(game.destroyed, 0);
  assert.equal(game.score, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(B.hp, PLANET_HP, 'unrelated planet untouched');
  assert.equal(game.weapon.ammo, 99);
  assert.equal(game.weapon.type, 'duallasers');

  // trigger pull 2: the first bolt finishes the 1 HP planet; the second flies on
  res = game.fire(RAY, 'test');
  assert.equal(res.bolts, 2);
  step(game, 0.2);
  assert.equal(game.planets.includes(A), false, 'planet destroyed by the next pull');
  assert.equal(game.destroyed, 1);
  assert.equal(game.score, PLANET_SCORE, '+100');
  assert.equal(game.planets.includes(B), true, 'unrelated planet untouched');
  assert.equal(B.hp, PLANET_HP);
  assert.equal(debris.calls.length, 1, 'one debris shatter');
  assert.ok(audio.explosions >= 1 && explosions.calls.length >= 1, 'explosion plays');
  assert.equal(game.weapon.ammo, 98);
  assert.equal(game.projectiles.bullets.length, 1, 'the second parallel bolt passes through the destroyed planet and flies on');
  step(game, 0.4);
  assert.equal(game.projectiles.bullets.length, 0, 'leftover parallel bolt expires after its 0.5 s life');

  // spaceship: a single trigger pull kills (one bolt finishes the 1 HP ship)
  game.reset();
  game.setStars([]);
  const ship = addShip(game, 0, 1.6, -1.8);
  game.setWeapon('duallasers');
  game.fire(RAY, 'test');
  step(game, 0.2);
  assert.equal(game.ships.includes(ship), false, 'ship destroyed by one Dual Lasers pull');
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, SHIP_SCORE, '+150');
  assert.equal(debris.shipCalls.length, 1, 'blocky ship debris');
  assert.equal(game.projectiles.bullets.length, 1, 'the second parallel bolt flies on past the destroyed ship');
  step(game, 0.4);
  assert.equal(game.projectiles.bullets.length, 0, 'leftover bolt expires');

  // 100 ammo = 100 trigger pulls = 200 bolts; the 100th pull reverts to the blaster
  game.reset();
  game.setStars([]);
  game.setWeapon('duallasers');
  assert.equal(game.weapon.ammo, 100);
  const away = { origin: HEAD.slice(), dir: [0, 0.4, -1] };
  const l = Math.hypot(...away.dir);
  away.dir = away.dir.map((v) => v / l);
  let totalBolts = 0;
  for (let i = 1; i <= 100; i++) {
    const r = game.fire(away, 'test');
    assert.equal(r.weapon, 'duallasers', `pull ${i} uses Dual Lasers`);
    assert.equal(r.bolts, 2);
    totalBolts += r.bolts;
    assert.equal(game.projectiles.bullets.length, 2, `pull ${i} adds two bolts`);
    if (i < 100) {
      assert.equal(game.weapon.type, 'duallasers', `still Dual Lasers after pull ${i}`);
      assert.equal(game.weapon.ammo, 100 - i, `ammo after pull ${i}`);
    }
    game.projectiles.clear();
  }
  assert.equal(totalBolts, 200, '100 ammo × 2 bolts = 200 laser bolts');
  assert.equal(game.weapon.type, 'blaster', 'after the 100th trigger pull reverts to the blaster');
  assert.equal(game.weapon.ammo, Infinity);
});

// ------------------------------------------------------------- audio --------
test('AudioFx.dualLasers (sawtooth + square twin laser zaps + high-passed sizzle) synthesizes safely', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.dualLasers(), undefined, 'safe no-op without an audio context');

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
  s.fx.dualLasers();
  assert.equal(s.started.filter((k) => k === 'osc').length, 2, 'two laser-zap oscillators (one per barrel)');
  assert.equal(s.started.filter((k) => k === 'noise').length, 1, 'one short sizzle noise');
  const types = s.oscTypes.map((o) => o.type);
  assert.ok(types.includes('sawtooth') && types.includes('square'), 'sawtooth + square laser voices');
  assert.ok(s.filterTypes.some((f) => f.type === 'highpass'), 'high-passed sizzle');

  const s2 = makeStub(false);
  s2.fx.dualLasers();
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no noise voice without a noise buffer');
  assert.equal(s2.started.filter((k) => k === 'osc').length, 2);

  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.dualLasers();
  assert.equal(s3.started.length, 0, 'muted = silent');

  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.dualLasers(), undefined, 'errors swallowed');
});

// -------------------------------------------------------------- wiring ------
test('wiring: weapon/powerup/voice registration, laser beam layers, audio synth, landing page and README documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const game = read('src/game.js');
  assert.ok(game.includes("from './duallasers.js'"), 'imports duallasers module');
  assert.ok(game.includes("if (wtype === 'duallasers') return this.fireDualLasers(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('fireDualLasers(o, d, p0, def, sourceId) {') && game.includes('dualLaserMuzzles(center, [rx, ry, rz], def.spacing)'), 'Dual Lasers firing method');
  assert.ok(game.includes("kind: 'laser'"), 'spawns laser bolts');
  assert.ok(game.includes("if (typeof this.audio.dualLasers === 'function') this.audio.dualLasers();"), 'calls audio.dualLasers');
  assert.ok(/duallasers:\s*\{\s*name: 'Dual Lasers'/.test(game) && /ammo: DUAL_LASERS_AMMO/.test(game) && /spacing: DUAL_LASERS_SPACING/.test(game), 'weapon definition');
  assert.ok(game.includes("{ type: 'duallasers', weight: 1 }"), 'powerup entry');

  const proj = read('src/projectiles.js');
  assert.ok(proj.includes("b.kind === 'laser' || b.kind === 'quadlaser'") && proj.includes('DUAL_LASERS_CORE_WIDTH'), 'two-layer laser beams');

  const audio = read('src/audio.js');
  assert.ok(audio.includes("duallasers: 'audio/voice/duallasers.wav'") && audio.includes('dualLasers() {'), 'voice line + audio synth');

  const loader = read('tests/loader.test.mjs');
  assert.ok(loader.includes('171 pre-calculated') && loader.includes('files.length, 171') && loader.includes('voiceBuffers.size, 156'), 'loader counts updated to 171 assets / 156 voice lines');

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 45 powerups');
  assert.ok(html.includes('Dual Lasers that fire two parallel laser bolts side by side with 100 ammo'), 'landing lede describes Dual Lasers');
  assert.ok(html.includes('a 100-ammo Dual Lasers that fires two parallel laser bolts side by side'), 'feature card mentions Dual Lasers');
  const landing = html.slice(html.indexOf('id="landing"'), html.indexOf('id="xr-overlay"'));
  assert.ok(!/\bcm\b|centimet/i.test(landing), 'no cm / centimetre text on the landing page');

  const readme = read('README.md');
  assert.ok(readme.includes('**Dual Lasers**') && readme.includes('DUAL_LASERS_SPACING = 0.12') && readme.includes('12 cm apart') && readme.includes('100 ammo'), 'README documents Dual Lasers + 12 cm spacing + 100 ammo');
  assert.ok(/156 weapons/.test(readme) && /155 crystals|155 crystal/.test(readme) && /1\/155/.test(readme), 'README counts updated');
  assert.ok(read('package.json').includes('node tests/duallasers.test.mjs'), 'test script runs the Dual Lasers tests');
});

console.log(`\n${passed} Dual Lasers tests passed.`);
