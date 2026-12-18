// Sinewavenator weapon tests: `node tests/sinewavenator.test.mjs`
// Fires a green projectile that weaves along a sine wave (amplitude 0.28 m,
// wavelength 1.1 m) and leaves a trail of green circle point-sprites.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP, PLANET_SCORE } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { SHIP_SCORE } from '../src/ships.js';
import {
  SINEWAVENATOR_COLOR,
  SINEWAVENATOR_CIRCLE_COLOR,
  SINEWAVENATOR_AMMO,
  SINEWAVENATOR_COOLDOWN,
  SINEWAVENATOR_SPEED,
  SINEWAVENATOR_LIFE,
  SINEWAVENATOR_RANGE,
  SINEWAVENATOR_RADIUS,
  SINEWAVENATOR_DAMAGE,
  SINEWAVENATOR_AMPLITUDE,
  SINEWAVENATOR_WAVELENGTH,
  SINEWAVENATOR_WAVENUMBER,
  SINEWAVENATOR_MUZZLE_FORWARD,
  SINEWAVENATOR_SIDE_OFFSET,
  SINEWAVENATOR_TRAIL_SPACING,
  SINEWAVENATOR_TRAIL_SIZE,
  SINEWAVENATOR_HEAD_SIZE,
  SINEWAVENATOR_TRAIL_LIFE,
  sinewavenatorOffset,
  sinewavenatorLateralVelocity,
  sinewavenatorPoint,
  sinewavenatorVelocity,
} from '../src/sinewavenator.js';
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
    sinewavenatorCalls: 0, shoots: 0, hits: 0, explosions: 0, pickups: 0, shotguns: 0,
    sinewavenator() { this.sinewavenatorCalls++; },
    shoot() { this.shoots++; },
    hit() { this.hits++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
    shotgun() { this.shotguns++; },
  };
  const debris = { calls: [], shipCalls: [], clear() { this.calls.length = 0; this.shipCalls.length = 0; }, shatter(...a) { this.calls.push(a); }, shatterShip(...a) { this.shipCalls.push(a); } };
  const explosions = { calls: [], clear() { this.calls.length = 0; }, spawn(...a) { this.calls.push(a); } };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

function addPlanet(game, x, y, z, radius = 0.3) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  p.bobAmp = 0;
  game.planets.push(p);
  return p;
}

function addShip(game, x = 0, y = 1.6, z = -0.8) {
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
test('Sinewavenator is a 12-ammo wave-green weapon whose projectiles weave in a sine wave and leave green circle sprites, with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.sinewavenator;
  assert.ok(def, 'WEAPONS.sinewavenator exists');
  assert.equal(def.name, 'Sinewavenator');
  assert.equal(def.ammo, 12, '12 projectiles per crystal');
  assert.equal(def.cooldown, 0.36);
  assert.equal(def.amplitude, 0.28, '±28 cm sine amplitude');
  assert.equal(def.wavelength, 1.1, '1.1 m sine wavelength');
  assert.equal(def.speed, 9, '9 m/s forward speed');
  assert.equal(def.life, 0.65);
  assert.equal(def.radius, 0.14);
  assert.equal(def.damage, 1);
  assert.equal(SINEWAVENATOR_AMMO, 12);
  assert.equal(SINEWAVENATOR_COOLDOWN, 0.36);
  assert.equal(SINEWAVENATOR_SPEED, 9.0);
  assert.equal(SINEWAVENATOR_LIFE, 0.65);
  assert.ok(near(SINEWAVENATOR_RANGE, 5.85, 1e-12), '5.85 m forward range');
  assert.equal(SINEWAVENATOR_AMPLITUDE, 0.28);
  assert.equal(SINEWAVENATOR_WAVELENGTH, 1.1);
  assert.ok(near(SINEWAVENATOR_WAVENUMBER, (Math.PI * 2) / 1.1, 1e-12));
  assert.equal(SINEWAVENATOR_RADIUS, 0.14);
  assert.equal(SINEWAVENATOR_DAMAGE, 1);
  assert.equal(SINEWAVENATOR_MUZZLE_FORWARD, 0.34);
  assert.equal(SINEWAVENATOR_SIDE_OFFSET, 0.22, 'wave plane shifted 22 cm right so the sine curve is visible from the player');
  assert.equal(SINEWAVENATOR_TRAIL_SPACING, 0.085);
  assert.equal(SINEWAVENATOR_TRAIL_SIZE, 0.06);
  assert.equal(SINEWAVENATOR_HEAD_SIZE, 0.095);
  assert.equal(SINEWAVENATOR_TRAIL_LIFE, 0.8);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], SINEWAVENATOR_COLOR[i], `crystal colour component ${i}`);
  assert.ok(SINEWAVENATOR_COLOR[1] > 0.7 && SINEWAVENATOR_COLOR[0] < 0.25 && SINEWAVENATOR_COLOR[2] < 0.7, 'wave-green crystal');
  assert.ok(SINEWAVENATOR_CIRCLE_COLOR[1] > 0.85 && SINEWAVENATOR_CIRCLE_COLOR[0] < 0.3 && SINEWAVENATOR_CIRCLE_COLOR[2] < 0.55, 'green circle sprite colour');
  assert.ok(SINEWAVENATOR_CIRCLE_COLOR[1] > SINEWAVENATOR_CIRCLE_COLOR[0] + 0.5 && SINEWAVENATOR_CIRCLE_COLOR[1] > SINEWAVENATOR_CIRCLE_COLOR[2] + 0.3, 'green dominant circles');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'sinewavenator') continue;
    const same = w.color.every((v, i) => Math.abs(v - SINEWAVENATOR_COLOR[i]) < 1e-9);
    assert.ok(!same, `Sinewavenator colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  const iQL = order.indexOf('quadlaser');
  const iSW = order.indexOf('sinewavenator');
  const iSP = order.indexOf('starpower');
  const iFan = order.indexOf('fan');
  const iPS = order.indexOf('powerspray');
  const iHom = order.indexOf('homing');
  assert.equal(iSW, iQL + 1, 'Sinewavenator comes right after Quad Laser');
  assert.equal(iSW + 1, iSP, 'Star Power comes right after Sinewavenator');
  assert.equal(iSP + 1, iFan, 'Fan comes right after Star Power');
  assert.equal(iFan + 1, iPS, 'Power Spray comes right after Fan');
  assert.equal(iPS + 1, iHom, 'Homing Missiles comes right after Power Spray');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('sinewavenator'), 'Sinewavenator crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  const N = 13500;
  for (let i = 0; i < N; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/${N})`);
  assert.ok(Math.abs(picks.sinewavenator / N - 1 / 155) < 0.02, `Sinewavenator pick rate ~1/155 (${picks.sinewavenator}/${N})`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'sinewavenator' && guard < 150);
  assert.equal(game.weapon.type, 'sinewavenator', 'cycleWeapon reaches Sinewavenator');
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
  assert.equal(game.cycleWeapon(-1), 'quadlaser', 'previous weapon before Sinewavenator is Quad Laser');
  assert.equal(game.cycleWeapon(-1), 'duallasers', 'previous weapon before Quad Laser is Dual Lasers');

  assert.equal(VOICE_LINES.sinewavenator, 'audio/voice/sinewavenator.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.sinewavenator)), 'sinewavenator.wav voice line exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"sinewavenator"') && script.includes('Sinewavenator!'), 'voice generation script includes Sinewavenator');
});

// -------------------------------------------------------------- helpers -----
test('sine-wave helpers: offset, velocity, point and full velocity follow amplitude × sin(2π·distance/wavelength + phase)', () => {
  const A = 0.28, L = 1.1, W = 2 * Math.PI / L, v = 9;
  assert.ok(near(sinewavenatorOffset(0), 0, 1e-12));
  assert.ok(near(sinewavenatorOffset(L / 4), A, 1e-12), 'quarter wavelength = +amplitude');
  assert.ok(near(sinewavenatorOffset(L / 2), 0, 1e-12), 'half wavelength = 0');
  assert.ok(near(sinewavenatorOffset((3 * L) / 4), -A, 1e-12), 'three-quarter wavelength = −amplitude');
  assert.ok(near(sinewavenatorOffset(L), 0, 1e-12), 'one full wavelength = 0 again');
  assert.ok(near(sinewavenatorOffset(L / 4, Math.PI), -A, 1e-12), 'phase π flips the wave');
  assert.ok(near(sinewavenatorOffset(0.3, 0, 0.5, 2.0), 0.5 * Math.sin((2 * Math.PI * 0.3) / 2.0), 1e-12), 'custom amplitude/wavelength');
  assert.ok(near(sinewavenatorOffset(0.2, 0.7), A * Math.sin(W * 0.2 + 0.7), 1e-12), 'arbitrary phase');

  assert.ok(near(sinewavenatorLateralVelocity(0, v), A * W * v, 1e-12), 'max lateral speed at zero crossing');
  assert.ok(near(sinewavenatorLateralVelocity(L / 4, v), 0, 1e-12), 'zero lateral speed at crest');
  assert.ok(near(sinewavenatorLateralVelocity(L / 2, v), -A * W * v, 1e-12), 'opposite lateral speed at half wavelength');

  const origin = [0, 1.6, 0.06];
  const dir = [0, 0, -1];
  const up = [0, 1, 0];
  const p0 = sinewavenatorPoint(origin, dir, up, 0, 0);
  assert.ok(near(p0[0], 0, 1e-12) && near(p0[1], 1.6, 1e-12) && near(p0[2], 0.06, 1e-12), 'point at distance 0 is the centre');
  const pCrest = sinewavenatorPoint(origin, dir, up, L / 4, 0);
  assert.ok(near(pCrest[0], 0, 1e-12) && near(pCrest[1], 1.6 + A, 1e-12) && near(pCrest[2], 0.06 - L / 4, 1e-12), 'point at quarter wavelength is laterally +amplitude');
  const pTrough = sinewavenatorPoint(origin, dir, up, (3 * L) / 4, 0);
  assert.ok(near(pTrough[1], 1.6 - A, 1e-12) && near(pTrough[2], 0.06 - (3 * L) / 4, 1e-12), 'point at three-quarter wavelength is laterally −amplitude');

  const v0 = sinewavenatorVelocity(dir, up, 0, v);
  assert.ok(near(v0[0], 0, 1e-12) && near(v0[1], A * W * v, 1e-12) && near(v0[2], -v, 1e-12), 'full velocity = forward + lateral');
  const vCrest = sinewavenatorVelocity(dir, up, L / 4, v);
  assert.ok(near(vCrest[0], 0, 1e-12) && near(vCrest[1], 0, 1e-12) && near(vCrest[2], -v, 1e-12), 'at crest velocity is pure forward');
});

// ----------------------------------------------------------- movement/trail -
test('firing spawns one weaving green projectile (no straight beam): it follows the sine curve exactly and leaves green circle point-sprites along the curve, alternating phase each shot', () => {
  const { game, effects, audio } = makeGame(31);
  game.reset();
  game.setStars([]);
  game.setWeapon('sinewavenator');
  const before = effects.particles.length;
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'sinewavenator');
  assert.ok(near(res.phase, 0, 1e-12), 'first shot starts at phase 0');
  assert.equal(res.amplitude, 0.28);
  assert.equal(res.wavelength, 1.1);
  assert.equal(res.speed, 9);
  assert.equal(res.sideOffset, SINEWAVENATOR_SIDE_OFFSET);
  assert.equal(game.weapon.type, 'sinewavenator');
  assert.equal(game.weapon.ammo, 11, 'one ammo per shot');
  assert.equal(audio.sinewavenatorCalls, 1, 'wobbling sine sweep sound');
  assert.equal(audio.shoots, 0, 'generic shoot sound not used');
  assert.equal(effects.dustCalls.length, 1, 'one muzzle puff');
  assert.ok(effects.particles.length > before, 'green head circle sprite emitted on fire');

  const bs = game.projectiles.bullets;
  assert.equal(bs.length, 1, 'one sine-wave projectile in flight');
  const b = bs[0];
  assert.equal(b.kind, 'sinewavenator');
  assert.equal(b.speed, 9);
  assert.equal(b.life, 0.65);
  assert.equal(b.radius, 0.14);
  assert.equal(b.damage, 1);
  assert.equal(b.amplitude, 0.28);
  assert.equal(b.wavelength, 1.1);
  assert.equal(b.phase, 0);
  assert.equal(b.tracer, 0, 'no straight beam');
  assert.equal(b.width, 0);
  assert.ok(near(b.ox, 0.22, 1e-12) && near(b.oy, 1.6, 1e-12) && near(b.oz, 0.06, 1e-12), 'wave origin 34 cm ahead and 22 cm right at [0.22,1.6,0.06]');
  assert.ok(near(b.x, 0.22, 1e-12) && near(b.y, 1.6, 1e-12) && near(b.z, 0.06, 1e-12), 'starts at the shifted wave centre');
  for (let i = 0; i < 3; i++) assert.ok(near(b.color[i], SINEWAVENATOR_CIRCLE_COLOR[i], 1e-12), 'green projectile colour');
  assert.equal(game.projectiles.getBeams().length, 0, 'projectile is not drawn as a straight beam');
  game.shotBeams = game.projectiles.getBeams();
  assert.equal(game.shotBeams.length, 0);

  // sample every 1/120 s frame: position and velocity follow the sine wave exactly
  const W = (Math.PI * 2) / 1.1;
  let minLat = Infinity, maxLat = -Infinity, maxForward = 0, samples = 0;
  for (let i = 0; i < 72; i++) { // 0.6 s
    game.update(DT, CTX);
    const cur = game.projectiles.bullets.find((x) => x.kind === 'sinewavenator');
    if (!cur) break;
    const forward = 0.06 - cur.z;
    const lateral = cur.y - 1.6;
    const expected = 0.28 * Math.sin(W * forward + 0);
    assert.ok(near(forward, cur.dist, 1e-9), 'forward progress = dist');
    assert.ok(near(lateral, expected, 1e-9), `wave y follows sine at forward ${forward.toFixed(3)} (${lateral} vs ${expected})`);
    assert.ok(near(cur.x, 0.22, 1e-12), 'weave stays in the side-offset aim/up plane');
    assert.ok(near(cur.vz, -9, 1e-9), 'constant forward velocity');
    assert.ok(near(cur.vx, 0, 1e-12));
    assert.ok(near(cur.vy, 0.28 * W * 9 * Math.cos(W * forward), 1e-9), 'velocity follows the wave derivative');
    minLat = Math.min(minLat, lateral);
    maxLat = Math.max(maxLat, lateral);
    maxForward = Math.max(maxForward, forward);
    samples++;
  }
  assert.ok(samples >= 68, `sampled ${samples} frames of the flight`);
  assert.ok(maxLat > 0.279, `reaches the +28 cm crest (${maxLat})`);
  assert.ok(minLat < -0.279, `reaches the −28 cm trough (${minLat})`);
  assert.ok(maxForward > 5.3, `travels over 5.3 m in 0.6 s (${maxForward})`);
  assert.equal(game.shotBeams.length, 0, 'still no straight beam while flying');

  // finish the flight: expires at 0.65 s (5.85 m range)
  step(game, 0.12);
  assert.equal(game.projectiles.bullets.length, 0, 'missed wave expires after its 0.65 s life');
  assert.equal(audio.hits, 0);
  assert.equal(audio.explosions, 0);

  // green circle point-sprites along the exact sine curve
  const col = SINEWAVENATOR_CIRCLE_COLOR;
  const isGreen = (p) => p.r === col[0] && p.g === col[1] && p.b === col[2];
  const trail = effects.particles.filter((p) => p.size === SINEWAVENATOR_TRAIL_SIZE && isGreen(p));
  assert.ok(trail.length >= 60, `many green circle sprites left along the wave (${trail.length})`);
  for (const p of trail) {
    assert.ok(p.a > 1 && p.life > 0 && p.life <= SINEWAVENATOR_TRAIL_LIFE, 'circle sprite alive and visible');
    assert.equal(p.vx, 0); assert.equal(p.vy, 0); assert.equal(p.vz, 0);
    assert.equal(p.drag, 0); assert.equal(p.gravity, 0);
    assert.ok(p.g > 0.9 && p.g > p.r && p.g > p.b, 'green circle sprite texture colour');
    const forward = 0.06 - p.z;
    const expected = 0.28 * Math.sin(W * forward);
    assert.ok(near(p.y - 1.6, expected, 1e-9), 'circle lies exactly on the sine curve');
    assert.ok(near(p.x, 0.22, 1e-12), 'circle lies in the side-offset wave plane');
    const idx = Math.round(forward / SINEWAVENATOR_TRAIL_SPACING);
    assert.ok(near(forward, idx * SINEWAVENATOR_TRAIL_SPACING, 1e-9), `circle is at a multiple of the trail spacing (${forward})`);
    assert.ok(idx >= 0 && idx <= Math.floor(5.85 / SINEWAVENATOR_TRAIL_SPACING) + 1, 'within the wave range');
  }
  // both signs of the wave are decorated with green circles (a real sinewave shape)
  assert.ok(trail.some((p) => p.y - 1.6 > 0.25), 'green circles on a crest');
  assert.ok(trail.some((p) => p.y - 1.6 < -0.25), 'green circles in a trough');
  // forward positions are strictly monotonic along the path (ordered trail)
  const zs = [...new Set(trail.map((p) => +p.z.toFixed(9)))].sort((a, b) => b - a);
  assert.ok(zs.length >= 60, 'distinct circle positions');
  for (let i = 1; i < zs.length; i++) assert.ok(near((zs[i - 1] - zs[i]) / SINEWAVENATOR_TRAIL_SPACING, Math.round((zs[i - 1] - zs[i]) / SINEWAVENATOR_TRAIL_SPACING), 1e-6), 'evenly spaced circles');
  // bigger, brighter head circles also in green
  const heads = effects.particles.filter((p) => p.size === SINEWAVENATOR_HEAD_SIZE && p.g > 0.95 && p.g > p.r && p.g > p.b);
  assert.ok(heads.length > 0, 'green head circle sprite present');
  assert.ok(heads.every((p) => p.life <= 0.1 + 1e-12));

  // second shot alternates phase by π (weaves opposite ways)
  game.setWeapon('sinewavenator');
  const res2 = game.fire(RAY, 'test');
  assert.ok(near(res2.phase, Math.PI, 1e-12), 'second shot phase = π');
  const b2 = game.projectiles.bullets[0];
  assert.equal(b2.phase, res2.phase);
  // at the same forward distance the lateral offset is negated
  for (const d of [0.2, 0.275, 0.5, 0.8]) {
    assert.ok(near(sinewavenatorOffset(d, b2.phase), -sinewavenatorOffset(d, 0), 1e-12), 'phase π weaves the opposite way');
  }
  game.reset();
  assert.equal(game.sineWavePhase, 0, 'reset restores the wave phase');
});

// ----------------------------------------------------------- full game -----
test('three weaving shots destroy a 3 HP planet (+100), one shot kills a ship (+150), off-axis crests hit targets, and 12 ammo then reverts to blaster', () => {
  const { game, effects, audio, debris, explosions } = makeGame(77);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -0.8, 0.3);
  const B = addPlanet(game, 1.9, 1.7, -2.8, 0.24);
  game.setWeapon('sinewavenator');
  assert.equal(game.weapon.ammo, 12);

  // shots 1 and 2: 1 damage each (planet 3 → 1 HP)
  for (let shot = 1; shot <= 2; shot++) {
    const res = game.fire(RAY, 'test');
    assert.equal(res.weapon, 'sinewavenator');
    step(game, 0.2);
    assert.equal(game.planets.includes(A), true, `planet survives shot ${shot}`);
    assert.equal(A.hp, PLANET_HP - shot, `HP after shot ${shot}`);
    assert.equal(audio.hits, shot, 'one impact sound per projectile');
    assert.equal(game.destroyed, 0);
    assert.equal(game.weapon.ammo, 12 - shot);
    assert.equal(game.weapon.type, 'sinewavenator');
    assert.equal(game.projectiles.bullets.length, 0, 'projectile consumed on impact');
  }
  // shot 3 destroys it
  game.fire(RAY, 'test');
  step(game, 0.2);
  assert.equal(game.planets.includes(A), false, 'third hit destroys the planet');
  assert.equal(game.destroyed, 1);
  assert.equal(game.score, PLANET_SCORE, '+100');
  assert.equal(debris.calls.length, 1, 'one debris shatter');
  assert.ok(audio.explosions >= 1 && explosions.calls.length >= 1, 'explosion plays');
  assert.equal(game.planets.includes(B), true, 'unrelated planet untouched');
  assert.equal(B.hp, PLANET_HP);
  assert.equal(game.weapon.ammo, 9);

  // off-axis hit: a target sitting on the wave crest at forward 0.275 m gets hit even though it is 28 cm above the aim line
  game.reset();
  game.setStars([]);
  const crestZ = 0.06 - 0.275;
  const C = addPlanet(game, 0.22, 1.6 + 0.28, crestZ, 0.15);
  game.setWeapon('sinewavenator');
  game.fire(RAY, 'test');
  step(game, 0.2);
  assert.equal(game.planets.includes(C), true);
  assert.equal(C.hp, PLANET_HP - 1, 'weaving projectile hits the off-axis crest planet');
  assert.equal(game.projectiles.bullets.length, 0);

  // spaceship: one weaving shot kills (+150)
  game.reset();
  game.setStars([]);
  const ship = addShip(game, 0, 1.6, -0.8);
  game.setWeapon('sinewavenator');
  game.fire(RAY, 'test');
  step(game, 0.2);
  assert.equal(game.ships.includes(ship), false, 'ship destroyed by one Sinewavenator shot');
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, SHIP_SCORE, '+150');
  assert.equal(debris.shipCalls.length, 1, 'blocky ship debris');
  assert.equal(game.projectiles.bullets.length, 0);

  // 12 ammo = 12 shots, then reverts to the blaster
  game.reset();
  game.setStars([]);
  game.setWeapon('sinewavenator');
  const away = { origin: HEAD.slice(), dir: [0, 0.4, -1] };
  const l = Math.hypot(...away.dir);
  away.dir = away.dir.map((v) => v / l);
  for (let i = 1; i <= 12; i++) {
    const r = game.fire(away, 'test');
    assert.equal(r.weapon, 'sinewavenator', `shot ${i} uses Sinewavenator`);
    assert.equal(game.projectiles.bullets.length, 1);
    if (i < 12) {
      assert.equal(game.weapon.type, 'sinewavenator', `still Sinewavenator after shot ${i}`);
      assert.equal(game.weapon.ammo, 12 - i, `ammo after shot ${i}`);
    }
    game.projectiles.clear();
  }
  assert.equal(game.weapon.type, 'blaster', 'after the 12th trigger pull reverts to the blaster');
  assert.equal(game.weapon.ammo, Infinity);
  assert.ok(effects.particles.length > 0, 'green circle sprites were emitted');
});

// ------------------------------------------------------------- audio --------
test('AudioFx.sinewavenator (wobbling sine + triangle oscillators over a band-passed shimmer) synthesizes safely', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.sinewavenator(), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const oscTypes = [];
    const ramps = [];
    const filterTypes = [];
    const param = (track = null) => ({
      value: 0,
      setValueAtTime(v) { if (track) track.start.push(v); },
      exponentialRampToValueAtTime(v) { if (track) track.ramps.push(v); },
    });
    const ctx = {
      state: 'running',
      resume() { return Promise.resolve(); },
      currentTime: 2.0,
      createOscillator() {
        const info = { type: '' };
        const track = { start: [], ramps: [] };
        oscTypes.push(info);
        ramps.push(track);
        return {
          get type() { return info.type; }, set type(v) { info.type = v; },
          frequency: param(track), connect() {},
          start() { started.push('osc'); }, stop() {},
        };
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
    return { fx, started, oscTypes, ramps, filterTypes };
  }

  const s = makeStub(true);
  s.fx.sinewavenator();
  assert.equal(s.started.filter((k) => k === 'osc').length, 2, 'two wave oscillators');
  assert.equal(s.started.filter((k) => k === 'noise').length, 1, 'one band-passed shimmer noise');
  const types = s.oscTypes.map((o) => o.type);
  assert.ok(types.includes('sine') && types.includes('triangle'), 'sine + triangle wave voices');
  assert.deepEqual(s.ramps[0].ramps, [660, 440, 660, 440, 660], 'sine oscillator wobbles 440 ↔ 660 Hz');
  assert.deepEqual(s.ramps[1].ramps, [330, 220, 330, 220, 330], 'triangle oscillator wobbles 220 ↔ 330 Hz');
  assert.deepEqual(s.ramps[0].start, [440]);
  assert.deepEqual(s.ramps[1].start, [220]);
  assert.ok(s.filterTypes.some((f) => f.type === 'bandpass'), 'band-passed shimmer');

  const s2 = makeStub(false);
  s2.fx.sinewavenator();
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no noise voice without a noise buffer');
  assert.equal(s2.started.filter((k) => k === 'osc').length, 2);

  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.sinewavenator();
  assert.equal(s3.started.length, 0, 'muted = silent');

  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.sinewavenator(), undefined, 'errors swallowed');
});

// -------------------------------------------------------------- wiring ------
test('wiring: Sinewavenator registration, sine-wave projectile + green circle trail, audio synth, landing page and README documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const game = read('src/game.js');
  assert.ok(game.includes("from './sinewavenator.js'"), 'imports sinewavenator module');
  assert.ok(game.includes("if (wtype === 'sinewavenator') return this.fireSinewavenator(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('fireSinewavenator(o, d, p0, def, sourceId) {') && game.includes('this.projectiles.spawnSinewavenator('), 'Sinewavenator firing method');
  assert.ok(game.includes('emitSinewavenatorTrails() {') && game.includes('this.emitSinewavenatorTrails();'), 'green circle trail emitter wired into update');
  assert.ok(game.includes('SINEWAVENATOR_SIDE_OFFSET') && game.includes('const waveOrigin = ['), 'wave plane shifted sideways so the sine curve is visible from the player');
  assert.ok(game.includes("if (typeof this.audio.sinewavenator === 'function') this.audio.sinewavenator();"), 'calls audio.sinewavenator');
  assert.ok(/sinewavenator:\s*\{\s*name: 'Sinewavenator'/.test(game) && /amplitude: SINEWAVENATOR_AMPLITUDE/.test(game) && /wavelength: SINEWAVENATOR_WAVELENGTH/.test(game), 'weapon definition');
  assert.ok(game.includes("{ type: 'sinewavenator', weight: 1 }"), 'powerup entry');

  const proj = read('src/projectiles.js');
  assert.ok(proj.includes('spawnSinewavenator(x, y, z, dir, up, opts = {}) {'), 'ProjectileSystem spawn method');
  assert.ok(proj.includes("if (b.kind === 'sinewavenator')") && proj.includes('sinewavenatorOffset(b.dist, b.phase, b.amplitude, b.wavelength)'), 'sine-wave motion in updateBullets');
  assert.ok(proj.includes('sinewavenatorLateralVelocity(b.dist, b.speed'), 'wave velocity used for impacts');

  const audio = read('src/audio.js');
  assert.ok(audio.includes("sinewavenator: 'audio/voice/sinewavenator.wav'") && audio.includes('sinewavenator() {'), 'voice line + audio synth');

  const loader = read('tests/loader.test.mjs');
  assert.ok(loader.includes('171 pre-calculated') && loader.includes('files.length, 171') && loader.includes('voiceBuffers.size, 156'), 'loader counts updated to 171 assets / 156 voice lines');

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 45 powerups');
  assert.ok(html.includes('a Sinewavenator whose projectiles weave in a sine wave and leave green circles'), 'landing copy describes Sinewavenator');
  assert.ok(html.includes('a Super Shotgun that fires 4 shotgun shots for a single ammo'), 'landing copy describes Super Shotgun');
  const landing = html.slice(html.indexOf('id="landing"'), html.indexOf('id="xr-overlay"'));
  assert.ok(!/\bcm\b|centimet/i.test(landing), 'no cm / centimetre text on the landing page');

  const readme = read('README.md');
  assert.ok(readme.includes('**Sinewavenator**') && readme.includes('SINEWAVENATOR_AMPLITUDE = 0.28') && readme.includes('SINEWAVENATOR_WAVELENGTH = 1.1') && readme.includes('green circle') && readme.includes('12 ammo'), 'README documents Sinewavenator (sine wave + green circles + 12 ammo)');
  assert.ok(/156 weapons/.test(readme) && /155 crystals|155 crystal/.test(readme) && /1\/155/.test(readme), 'README counts updated');
  assert.ok(read('package.json').includes('node tests/sinewavenator.test.mjs'), 'test script runs the Sinewavenator tests');
});

console.log(`\n${passed} Sinewavenator tests passed.`);
