// Fan weapon tests: `node tests/fan.test.mjs`
// The player holds a handheld fan. As its blades spin faster (while the trigger
// is held) the wind pushes planets, spaceships and other objects back.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, POWERUP_RADIUS, POWERUP_BOUND_RADIUS, POWERUP_LIFETIME } from '../src/game.js';
import { Effects } from '../src/effects.js';
import {
  FAN_COLOR,
  FAN_AMMO,
  FAN_COOLDOWN,
  FAN_SPIN_IDLE,
  FAN_SPIN_MAX,
  FAN_SPIN_ACCEL,
  FAN_SPIN_DECAY_DELAY,
  FAN_SPIN_DECAY,
  FAN_RANGE,
  FAN_CONE_HALF_ANGLE,
  FAN_CONE_COS,
  FAN_PUSH_MIN,
  FAN_PUSH_MAX,
  FAN_PUSH_ACCEL,
  FAN_SHIP_PUSH_SCALE,
  FAN_POWERUP_PUSH_SCALE,
  FAN_SUN_PUSH_SCALE,
  FAN_SUN_PUSH_FACTOR,
  FAN_DEBRIS_PUSH_SCALE,
  FAN_OBJECT_DAMP,
  FAN_MUZZLE_FORWARD,
  FAN_WIND_STREAK_COUNT,
  FAN_WIND_STREAK_COLOR,
  FAN_WIND_STREAK_LIFE,
  fanSpinNorm,
  fanPushStrength,
  fanSpinStep,
  fanSpinDecay,
  fanWindHit,
} from '../src/fan.js';
import { VOICE_LINES, AudioFx } from '../src/audio.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEAD = [0, 1.6, 0.4];
const RAY = { origin: HEAD.slice(), dir: [0, 0, -1] };
const UP = { origin: HEAD.slice(), dir: [0, 1, 0] };
const PLACEMENT = {
  floorY: 0,
  roomMap: null,
  hitCandidates: [],
  bounds: { minX: -1.5, maxX: 1.5, minY: 0.9, maxY: 2.1, minZ: -3.4, maxZ: -1.5 },
  samplePoint: (r) => [r.range(-1.5, 1.5), r.range(0.9, 2.1), r.range(-3.4, -1.5)],
};
const CTX = { headPos: HEAD, floorY: 0, aimRays: [RAY], placement: PLACEMENT, allowSpawn: false };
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
  const effects = new Effects();
  const audio = {
    fanCalls: 0, fanArgs: [], shoots: 0, hits: 0, explosions: 0, pickups: 0,
    fan(spinNorm, strength) { this.fanCalls++; this.fanArgs.push([spinNorm, strength]); },
    shoot() { this.shoots++; },
    hit() { this.hits++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
  };
  const debris = { chunks: [], calls: [], shipCalls: [], clear() { this.calls.length = 0; this.shipCalls.length = 0; }, shatter(...a) { this.calls.push(a); }, shatterShip(...a) { this.shipCalls.push(a); } };
  const explosions = { calls: [], clear() { this.calls.length = 0; }, spawn(...a) { this.calls.push(a); } };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

function addPlanet(game, x, y, z, radius = 0.25) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  p.bobAmp = 0;
  game.planets.push(p);
  return p;
}

function addShip(game, x = 0, y = 1.6, z = -1.2) {
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true, 'ship spawned');
  const ship = game.ships[game.ships.length - 1];
  ship.startX = x; ship.startY = y; ship.startZ = z;
  ship.x = x; ship.y = y; ship.z = z;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.length = 999; // don't exit the room during the test
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  ship.boundR = 0.3;
  return ship;
}

function addPowerup(game, type, x, y, z) {
  const u = {
    id: ++game.powerupSeq, type, color: WEAPONS[type].color, x, y, z,
    radius: POWERUP_RADIUS, boundR: POWERUP_BOUND_RADIUS, spin: 0, spinSpeed: 1,
    bobPhase: 0, bobAmp: 0, bobSpeed: 1, spawnTime: -100, scaleMul: 1, highlight: 0,
    age: 1, life: POWERUP_LIFETIME,
  };
  game.powerups.push(u);
  return u;
}

function step(game, seconds) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) game.update(DT, CTX);
}

// ---------------------------------------------------------------- weapon ----
test('Fan is a 100-ammo handheld fan weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.fan;
  assert.ok(def, 'WEAPONS.fan exists');
  assert.equal(def.name, 'Fan');
  assert.equal(def.ammo, 100, '100 wind ticks per crystal');
  assert.equal(def.cooldown, 0.055);
  assert.equal(def.idleSpin, 5.0);
  assert.equal(def.maxSpin, 72.0);
  assert.equal(def.spinAccel, 55.0);
  assert.equal(def.range, 4.6);
  assert.equal(def.coneAngle, 0.52);
  assert.equal(def.pushMin, 0.35);
  assert.equal(def.pushMax, 1.0);
  assert.equal(FAN_AMMO, 100);
  assert.equal(FAN_COOLDOWN, 0.055);
  assert.equal(FAN_SPIN_IDLE, 5.0);
  assert.equal(FAN_SPIN_MAX, 72.0);
  assert.equal(FAN_SPIN_ACCEL, 55.0);
  assert.ok(near(FAN_SPIN_DECAY_DELAY, 0.18) && near(FAN_SPIN_DECAY, 48.0));
  assert.equal(FAN_RANGE, 4.6);
  assert.equal(FAN_CONE_HALF_ANGLE, 0.52);
  assert.ok(near(FAN_CONE_COS, Math.cos(0.52), 1e-12));
  assert.equal(FAN_PUSH_MIN, 0.35);
  assert.equal(FAN_PUSH_MAX, 1.0);
  assert.equal(FAN_PUSH_ACCEL, 9.5);
  assert.equal(FAN_SHIP_PUSH_SCALE, 0.9);
  assert.equal(FAN_POWERUP_PUSH_SCALE, 1.15);
  assert.equal(FAN_SUN_PUSH_SCALE, 1.4);
  assert.equal(FAN_SUN_PUSH_FACTOR, 0.18);
  assert.equal(FAN_DEBRIS_PUSH_SCALE, 1.2);
  assert.equal(FAN_OBJECT_DAMP, 1.8);
  assert.equal(FAN_MUZZLE_FORWARD, 0.45);
  assert.equal(FAN_WIND_STREAK_COUNT, 3);
  assert.equal(FAN_WIND_STREAK_LIFE, 0.28);
  assert.deepEqual(FAN_WIND_STREAK_COLOR, [0.72, 0.94, 1.0]);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], FAN_COLOR[i], `crystal colour component ${i}`);
  assert.ok(FAN_COLOR[2] > 0.9 && FAN_COLOR[1] > 0.7 && FAN_COLOR[0] > 0.2 && FAN_COLOR[0] < 0.45, 'breeze-blue crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'fan') continue;
    const same = w.color.every((v, i) => Math.abs(v - FAN_COLOR[i]) < 1e-9);
    assert.ok(!same, `Fan colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  const iSP = order.indexOf('starpower');
  const iFan = order.indexOf('fan');
  const iPS = order.indexOf('powerspray');
  const iHom = order.indexOf('homing');
  assert.equal(iFan, iSP + 1, 'Fan comes right after Star Power');
  assert.equal(iFan + 1, iPS, 'Power Spray comes right after Fan');
  assert.equal(iPS + 1, iHom, 'Homing Missiles comes right after Power Spray');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('fan'), 'Fan crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  const N = 14100;
  for (let i = 0; i < N; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/${N})`);
  assert.ok(Math.abs(picks.fan / N - 1 / 155) < 0.02, `Fan pick rate ~1/155 (${picks.fan}/${N})`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'fan' && guard < 150);
  assert.equal(game.weapon.type, 'fan', 'cycleWeapon reaches Fan');
  assert.equal(game.weapon.ammo, 100);
  assert.equal(game.cycleWeapon(), 'powerspray', 'next weapon after Fan is Power Spray');
  assert.equal(game.weapon.ammo, 100);
  assert.equal(game.cycleWeapon(), 'homing', 'next weapon after Power Spray is Homing Missiles');
  assert.equal(game.cycleWeapon(-1), 'powerspray');
  assert.equal(game.cycleWeapon(-1), 'fan');
  assert.equal(game.cycleWeapon(-1), 'starpower', 'previous weapon before Fan is Star Power');
  assert.equal(game.cycleWeapon(-1), 'sinewavenator', 'previous weapon before Star Power is Sinewavenator');

  assert.equal(VOICE_LINES.fan, 'audio/voice/fan.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.fan)), 'fan.wav voice line exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"fan"') && script.includes('Fan!'), 'voice generation script includes Fan');
});

// -------------------------------------------------------------- helpers -----
test('fan helpers: spin norm / push strength scale with spin, spin-up and decay are clamped, wind cone hits only objects in front within range', () => {
  // spin norm 0..1
  assert.equal(fanSpinNorm(FAN_SPIN_IDLE), 0);
  assert.equal(fanSpinNorm(0), 0);
  assert.equal(fanSpinNorm(FAN_SPIN_MAX), 1);
  assert.equal(fanSpinNorm(100), 1);
  assert.ok(near(fanSpinNorm((FAN_SPIN_IDLE + FAN_SPIN_MAX) / 2), 0.5, 1e-12), 'mid spin = 0.5');
  // push strength grows linearly with spin: 0.35 idle → 1.0 max
  assert.ok(near(fanPushStrength(FAN_SPIN_IDLE), FAN_PUSH_MIN, 1e-12));
  assert.ok(near(fanPushStrength(FAN_SPIN_MAX), FAN_PUSH_MAX, 1e-12));
  assert.ok(near(fanPushStrength((FAN_SPIN_IDLE + FAN_SPIN_MAX) / 2), (FAN_PUSH_MIN + FAN_PUSH_MAX) / 2, 1e-12));
  assert.ok(fanPushStrength(40) > fanPushStrength(15), 'faster spin pushes harder');
  // one tick spins up by FAN_SPIN_ACCEL × FAN_COOLDOWN and never exceeds max
  const one = fanSpinStep(FAN_SPIN_IDLE);
  assert.ok(near(one, FAN_SPIN_IDLE + FAN_SPIN_ACCEL * FAN_COOLDOWN, 1e-12));
  assert.equal(fanSpinStep(FAN_SPIN_MAX), FAN_SPIN_MAX);
  assert.equal(fanSpinStep(0), FAN_SPIN_IDLE + FAN_SPIN_ACCEL * FAN_COOLDOWN, 'never below idle');
  let spin = FAN_SPIN_IDLE;
  let ticksToMax = 0;
  while (spin < FAN_SPIN_MAX && ticksToMax < 100) { spin = fanSpinStep(spin); ticksToMax++; }
  assert.equal(spin, FAN_SPIN_MAX, 'reaches max spin');
  assert.ok(ticksToMax >= 20 && ticksToMax <= 25, `takes ~1.2-1.4 s of held ticks to reach max (${ticksToMax} ticks)`);
  // decay: 48 rad/s², never below idle
  assert.ok(near(fanSpinDecay(FAN_SPIN_MAX, 1 / 60, FAN_SPIN_IDLE), FAN_SPIN_MAX - FAN_SPIN_DECAY / 60, 1e-12));
  assert.equal(fanSpinDecay(FAN_SPIN_IDLE, 1, FAN_SPIN_IDLE), FAN_SPIN_IDLE, 'idle spin is the floor while held');
  assert.equal(fanSpinDecay(10, 1, 0), 0, 'decays to 0 when the fan is lowered');

  // wind cone: origin = player + 0.45 m forward = [0,1.6,-0.05], aiming -Z
  const origin = [0, 1.6, 0.4 - FAN_MUZZLE_FORWARD];
  const dir = [0, 0, -1];
  const direct = fanWindHit(origin, dir, 0, 1.6, -1.2);
  assert.ok(direct, 'directly ahead inside range is hit');
  assert.ok(near(direct.distance, 1.15, 1e-12));
  assert.ok(near(direct.cosine, 1, 1e-12));
  assert.ok(near(direct.falloff, 1 - 0.45 * (1.15 / FAN_RANGE), 1e-12), 'distance falloff');
  assert.ok(near(direct.dir[0], 0, 1e-12) && near(direct.dir[2], -1, 1e-12), 'directly ahead is pushed straight forward');
  const side = fanWindHit(origin, dir, 0.5, 1.6, -1.2);
  assert.ok(side, '0.5 m off-axis at 1.15 m ahead is inside the ~30° half-angle cone');
  assert.ok(side.dir[0] > 0.12 && side.dir[2] < -0.9, 'off-axis objects are pushed forward and outwards (away from the player)');
  assert.equal(fanWindHit(origin, dir, 2.2, 1.6, -1.2), null, 'far off-axis object is outside the wind cone');
  assert.equal(fanWindHit(origin, dir, 0, 1.6, 1.2), null, 'object behind the player is not blown');
  assert.equal(fanWindHit(origin, dir, 0, 1.6, -5.0), null, 'object beyond the 4.6 m wind range is not blown');
  const edge = fanWindHit(origin, dir, 0, 1.6, origin[2] - (FAN_RANGE - 0.01));
  assert.ok(edge, 'near the range limit still hits');
  assert.equal(fanWindHit(origin, dir, 0, 1.6, origin[2] - (FAN_RANGE + 0.01)), null, 'just past the range limit misses');
});

// ------------------------------------------------------- spin up / decay ----
test('holding the trigger spins the held fan faster and faster (push strength rises) while firing, then it spins down; 100 ammo reverts to blaster', () => {
  const { game, effects, audio } = makeGame(21);
  game.reset();
  game.setStars([]);
  game.setWeapon('fan');
  assert.equal(game.fan.held, true, 'fan is held when selected');
  assert.equal(game.fan.spin, FAN_SPIN_IDLE, 'starts at idle spin');
  assert.equal(game.fan.spinNorm, 0);
  // held idle: raise animation goes up, spin stays at idle
  game.update(0.1, CTX);
  assert.ok(near(game.fan.raise, 0.5, 1e-9), 'fan rises into view (half way at 0.1 s)');
  game.update(0.1, CTX);
  assert.ok(near(game.fan.raise, 1, 1e-9), 'fan fully raised while held');
  assert.equal(game.fan.spin, FAN_SPIN_IDLE, 'idle spin does not speed up on its own');

  // first trigger hold tick: spin jumps by FAN_SPIN_ACCEL × FAN_COOLDOWN, pushes & blows wind streaks
  const pBefore = effects.particles.length;
  const r1 = game.fire(RAY, 'test');
  assert.equal(r1.fired, true);
  assert.equal(r1.weapon, 'fan');
  const spin1 = FAN_SPIN_IDLE + FAN_SPIN_ACCEL * FAN_COOLDOWN;
  assert.ok(near(r1.spin, spin1, 1e-12), 'first tick spins up');
  assert.ok(near(r1.spinNorm, (spin1 - FAN_SPIN_IDLE) / (FAN_SPIN_MAX - FAN_SPIN_IDLE), 1e-12));
  assert.ok(near(r1.strength, FAN_PUSH_MIN + (FAN_PUSH_MAX - FAN_PUSH_MIN) * r1.spinNorm, 1e-12), 'strength follows spin');
  assert.ok(r1.strength > FAN_PUSH_MIN, 'first burst already pushes a little');
  assert.equal(game.weapon.type, 'fan');
  assert.equal(game.weapon.ammo, 99, 'one wind tick consumes one ammo');
  assert.equal(audio.fanCalls, 1, 'fan whir sound once per tick');
  assert.ok(near(audio.fanArgs[0][0], r1.spinNorm, 1e-12) && near(audio.fanArgs[0][1], r1.strength, 1e-12), 'sound is pitched by spin / strength');
  assert.equal(audio.shoots, 0, 'generic shoot sound not used');
  assert.ok(effects.particles.length - pBefore >= FAN_WIND_STREAK_COUNT, 'wind streak particles blow out from the fan');
  const streaks = effects.particles.slice(pBefore).filter((p) => p.r === FAN_WIND_STREAK_COLOR[0] && p.g === FAN_WIND_STREAK_COLOR[1] && p.b === FAN_WIND_STREAK_COLOR[2]);
  assert.ok(streaks.length >= FAN_WIND_STREAK_COUNT, 'pale-blue wind streaks');
  for (const p of streaks) {
    assert.ok(p.vz < -1.0, 'streaks blow forward with the wind');
    assert.ok(p.life > 0 && p.life <= FAN_WIND_STREAK_LIFE);
    assert.ok(p.drag > 0 && p.gravity === 0);
  }

  // keep holding: spin climbs monotonically, push strength climbs with it, up to FAN_SPIN_MAX
  let prevSpin = r1.spin, prevStrength = r1.strength;
  let lastTick = null;
  for (let i = 0; i < 30; i++) {
    game.fan.sinceFire = 0;
    lastTick = game.fire(RAY, 'test');
    assert.ok(lastTick.spin >= prevSpin, 'spin never decreases while firing');
    assert.ok(lastTick.strength >= prevStrength, 'push strength never decreases while firing');
    assert.ok(lastTick.spin <= FAN_SPIN_MAX + 1e-12);
    assert.ok(lastTick.strength <= FAN_PUSH_MAX + 1e-12);
    prevSpin = lastTick.spin;
    prevStrength = lastTick.strength;
  }
  assert.equal(lastTick.spin, FAN_SPIN_MAX, 'reaches maximum blade spin');
  assert.equal(lastTick.spinNorm, 1);
  assert.equal(lastTick.strength, FAN_PUSH_MAX, 'max spin = full push strength');
  assert.ok(lastTick.strength > r1.strength * 2.5, 'full spin pushes ~2.6× harder than the first tick');
  assert.equal(game.weapon.ammo, 69, '31 wind ticks used 31 ammo');

  // not firing for longer than FAN_SPIN_DECAY_DELAY spins the fan down while still held
  game.update(0.05, CTX); // sinceFire = 0.05 < 0.18 → no decay yet
  assert.equal(game.fan.spin, FAN_SPIN_MAX, 'brief pause keeps spin');
  const angle0 = game.fan.angle;
  game.update(0.2, CTX); // sinceFire = 0.25 > 0.18 → decay 48 × 0.2 = 9.6
  assert.ok(near(game.fan.spin, FAN_SPIN_MAX - FAN_SPIN_DECAY * 0.2, 1e-9), 'spin decays after the trigger is released');
  assert.ok(game.fan.spinNorm < 1 && game.fan.pushStrength < 1, 'push strength falls with spin');
  assert.ok(game.fan.angle !== angle0, 'blades keep turning while spinning down');
  for (let i = 0; i < 40; i++) game.update(0.05, CTX);
  assert.equal(game.fan.spin, FAN_SPIN_IDLE, 'spin decays back to idle while the fan is still held');
  assert.equal(game.fan.spinNorm, 0);

  // switching away lowers the fan and spins it fully down to 0
  game.setWeapon('blaster');
  assert.equal(game.fan.held, false);
  game.update(0.1, CTX);
  assert.ok(near(game.fan.raise, 0.5, 1e-9), 'fan lowers when switching to another weapon');
  for (let i = 0; i < 20; i++) game.update(0.05, CTX);
  assert.equal(game.fan.raise, 0, 'fan fully lowered');
  assert.equal(game.fan.spin, 0, 'spin stops when not held');
  assert.equal(game.fan.spinNorm, 0);

  // 100 ammo = 100 held wind ticks, then reverts to the blaster and drops the fan
  game.reset();
  game.setStars([]);
  game.setWeapon('fan');
  for (let i = 1; i <= 100; i++) {
    const r = game.fire(UP, 'test');
    assert.equal(r.weapon, 'fan', `tick ${i} uses Fan`);
    if (i < 100) {
      assert.equal(game.weapon.type, 'fan', `still Fan after tick ${i}`);
      assert.equal(game.weapon.ammo, 100 - i);
    }
  }
  assert.equal(game.weapon.type, 'blaster', 'after 100 wind ticks (100 ammo) reverts to the blaster');
  assert.equal(game.weapon.ammo, Infinity);
  assert.equal(game.fan.held, false, 'fan is lowered when ammo runs out');
});

// --------------------------------------------------------- pushing planets --
test('wind pushes planets back: only objects in the cone are moved, push grows with spin, and continuous blowing shoves them further away', () => {
  const { game } = makeGame(51);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.2, 0.25); // directly ahead → pushed
  const B = addPlanet(game, 0, 1.6, 1.2, 0.25); // behind player → untouched
  const C = addPlanet(game, 2.2, 1.6, -1.2, 0.2); // far off-axis → outside cone
  const D = addPlanet(game, 0, 1.6, -4.9, 0.2); // beyond 4.6 m range → untouched
  game.setWeapon('fan');
  const z0 = A.z;
  const r1 = game.fire(RAY, 'test');
  assert.equal(r1.pushed, 1, 'only the planet directly in the wind cone is pushed');
  assert.ok(near(A.vx, 0, 1e-12), 'directly-ahead planet is pushed straight back (no sideways drift)');
  assert.ok(A.vz < 0, 'planet gets velocity away from the player (-Z)');
  assert.ok(A.vy <= 0, 'no upward launch (wind pushes forward/down)');
  assert.equal(B.vz, 0, 'planet behind is untouched');
  assert.equal(C.vz, 0, 'planet outside the cone is untouched');
  assert.equal(D.vz, 0, 'planet beyond wind range is untouched');
  // let physics move the planet: it slides backward
  step(game, 0.25);
  assert.ok(A.z < z0 - 0.02, `wind shoved the planet back (${z0.toFixed(3)} → ${A.z.toFixed(3)})`);
  assert.equal(B.z, 1.2);
  assert.equal(C.z, -1.2);
  assert.equal(D.z, -4.9);

  // faster spin pushes harder: same planet, one tick at max spin vs one tick at first spin
  const low = makeGame(77);
  low.game.reset(); low.game.setStars([]);
  const pLow = addPlanet(low.game, 0, 1.6, -1.2, 0.25);
  low.game.setWeapon('fan');
  const lowRes = low.game.fire(RAY, 'test');
  const high = makeGame(77);
  high.game.reset(); high.game.setStars([]);
  high.game.setWeapon('fan');
  for (let i = 0; i < 30; i++) { high.game.fan.sinceFire = 0; high.game.fire(UP, 'test'); }
  assert.equal(high.game.fan.spin, FAN_SPIN_MAX, 'pre-spun to max');
  const pHigh = addPlanet(high.game, 0, 1.6, -1.2, 0.25);
  const highRes = high.game.fire(RAY, 'test');
  assert.ok(Math.abs(pHigh.vz) > Math.abs(pLow.vz) * 2.5, `max-spin wind pushes ${(Math.abs(pHigh.vz) / Math.abs(pLow.vz)).toFixed(2)}× harder than the first tick`);
  assert.ok(near(Math.abs(pHigh.vz / pLow.vz), highRes.strength / lowRes.strength, 1e-9), 'velocity exactly proportional to push strength');
  step(high.game, 0.5); step(low.game, 0.5);
  assert.ok(pHigh.z < pLow.z - 0.05, `fast-spinning fan pushes the planet noticeably further back (${pLow.z.toFixed(3)} vs ${pHigh.z.toFixed(3)})`);

  // continuous blowing: hold for 0.5 s at max spin; planet keeps accelerating backwards and moves further
  const cont = makeGame(88);
  cont.game.reset(); cont.game.setStars([]);
  cont.game.setWeapon('fan');
  for (let i = 0; i < 30; i++) { cont.game.fan.sinceFire = 0; cont.game.fire(UP, 'test'); }
  const P = addPlanet(cont.game, 0, 1.6, -1.4, 0.25);
  const startZ = P.z;
  let lastZ = P.z;
  for (let i = 0; i < 9; i++) {
    cont.game.fan.sinceFire = 0;
    cont.game.fire(RAY, 'test');
    cont.game.update(DT, CTX);
    assert.ok(P.z <= lastZ + 1e-9, 'planet keeps being pushed back every tick');
    lastZ = P.z;
  }
  assert.ok(P.z < startZ - 0.25, `continuous wind shoves the planet far back (${startZ.toFixed(2)} → ${P.z.toFixed(2)})`);
  assert.ok(P.vz < -1.5, 'planet builds up backward velocity while the fan keeps blowing');

  // frozen planets are skipped by the wind
  const frozen = makeGame(99);
  frozen.game.reset(); frozen.game.setStars([]);
  const Fp = addPlanet(frozen.game, 0, 1.6, -1.2, 0.25);
  Fp.frozen = true;
  frozen.game.setWeapon('fan');
  const fr = frozen.game.fire(RAY, 'test');
  assert.equal(fr.pushed, 0, 'frozen planet is not pushed');
  assert.equal(Fp.vz, 0);
});

// -------------------------------------------------- ships & other objects ---
test('wind also pushes spaceships, powerup crystals, Star Power suns and loose debris chunks back away from the player', () => {
  // spaceships
  {
    const { game, audio, debris } = makeGame(201);
    game.reset();
    game.setStars([]);
    const ship = addShip(game, 0, 1.6, -1.2);
    const behind = addShip(game, 0, 1.6, 1.4);
    game.setWeapon('fan');
    const z0 = ship.z, b0 = behind.z;
    for (let i = 0; i < 9; i++) {
      game.fan.sinceFire = 0;
      const r = game.fire(RAY, 'test');
      assert.ok(r.pushed >= 1, 'ship in the cone is pushed');
      game.update(DT, CTX);
    }
    assert.ok(ship.z < z0 - 0.08, `spaceship pushed back by the fan wind (${z0.toFixed(2)} → ${ship.z.toFixed(2)})`);
    assert.ok((ship.fanOffZ || 0) < -0.08, 'fan displacement applied to the ship flight position');
    assert.ok(Math.abs(ship.x) < 1e-9, 'centred ship pushed straight back');
    assert.equal(behind.z, b0, 'ship behind the player is untouched');
    assert.equal(game.score, 0, 'wind is harmless — no damage/score');
    assert.equal(debris.shipCalls.length, 0);
    assert.equal(audio.explosions, 0);
  }

  // powerup crystals
  {
    const { game } = makeGame(202);
    game.reset();
    game.setStars([]);
    const u = addPowerup(game, 'shotgun', 0, 1.6, -1.2);
    const uBehind = addPowerup(game, 'fan', 0, 1.6, 1.4);
    const z0 = u.z, b0 = uBehind.z;
    game.setWeapon('fan');
    for (let i = 0; i < 9; i++) {
      game.fan.sinceFire = 0;
      game.fire(RAY, 'test');
      game.update(DT, CTX);
    }
    assert.equal(game.powerups.includes(u), true, 'pushed crystal is still there (not collected by wind)');
    assert.ok(u.z < z0 - 0.08, `powerup crystal blown back (${z0.toFixed(2)} → ${u.z.toFixed(2)})`);
    assert.equal(uBehind.z, b0, 'powerup behind the player is untouched');
  }

  // Star Power suns
  {
    const { game } = makeGame(203);
    game.reset();
    game.setStars([]);
    const sun = game.projectiles.spawnSun(0, 1.6, -1.2, [0, 0, -1], { typeIndex: 0 });
    const z0 = sun.z, x0 = sun.x;
    game.setWeapon('fan');
    const r = game.fire(RAY, 'test');
    assert.ok(r.pushed >= 1, 'sun inside the cone is pushed');
    assert.ok(sun.z < z0, `Star Power sun pushed back (${z0.toFixed(3)} → ${sun.z.toFixed(6)})`);
    assert.ok(sun.x >= x0, 'radial push starts from the sun centre');
  }

  // loose debris chunks
  {
    const { game, debris } = makeGame(204);
    game.reset();
    game.setStars([]);
    debris.chunks = [
      { x: 0, y: 1.6, z: -1.2, vx: 0, vy: 0, vz: 0 },
      { x: 0, y: 1.6, z: 1.4, vx: 0, vy: 0, vz: 0 },
    ];
    game.setWeapon('fan');
    const r = game.fire(RAY, 'test');
    assert.equal(r.pushed, 1, 'only the debris chunk in the cone is pushed');
    assert.ok(debris.chunks[0].vz < 0, 'debris chunk is blown away from the player');
    assert.equal(debris.chunks[1].vz, 0, 'debris behind is untouched');
  }
});

// ------------------------------------------------------------- audio --------
test('AudioFx.fan synthesizes a spin-scaled whoosh + triangle fan hum, respects mute, works without noise buffer and swallows errors', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.fan(0.5, 0.6), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const oscTypes = [];
    const oscFreq = [];
    const filterTypes = [];
    const gains = [];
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
        oscFreq.push(track);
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
      createGain() {
        const track = { start: [], ramps: [] };
        const g = { gain: param(track), connect() {} };
        gains.push(track);
        return g;
      },
    };
    const fx = new AudioFx();
    fx.ctx = ctx;
    fx.master = { connect() {} };
    fx.noiseBuffer = withNoise ? {} : null;
    fx.muted = false;
    return { fx, started, oscTypes, oscFreq, filterTypes, gains };
  }

  const low = makeStub(true);
  low.fx.fan(0, 0.35);
  assert.equal(low.started.filter((k) => k === 'osc').length, 1, 'one triangle motor hum');
  assert.equal(low.started.filter((k) => k === 'noise').length, 1, 'one band-passed whoosh');
  assert.deepEqual(low.oscTypes.map((o) => o.type), ['triangle']);
  assert.deepEqual(low.oscFreq[0].start, [68], 'idle hum starts at 68 Hz');
  assert.deepEqual(low.oscFreq[0].ramps, [82], 'idle hum rises to 82 Hz');
  assert.ok(low.filterTypes.some((f) => f.type === 'bandpass'), 'band-passed whoosh filter');

  const high = makeStub(true);
  high.fx.fan(1, 1);
  assert.deepEqual(high.oscFreq[0].start, [218], 'full spin hum starts at 218 Hz');
  assert.deepEqual(high.oscFreq[0].ramps, [257], 'full spin hum rises to 257 Hz');
  assert.ok(high.gains[0].ramps[0] > low.gains[0].ramps[0], 'full spin hum is louder');
  assert.ok(high.gains[1].ramps[0] > low.gains[1].ramps[0], 'full spin whoosh is louder');

  const s2 = makeStub(false);
  s2.fx.fan(0.5, 0.6);
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no noise whoosh without a noise buffer');
  assert.equal(s2.started.filter((k) => k === 'osc').length, 1);

  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.fan(0.5, 0.6);
  assert.equal(s3.started.length, 0, 'muted = silent');

  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.fan(0.5, 0.6), undefined, 'errors swallowed');
});

// -------------------------------------------------------------- wiring ------
test('wiring: Fan registration, handheld fan geometry + first-person shader, spin/push game code, audio synth, landing page and README documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const game = read('src/game.js');
  assert.ok(game.includes("from './fan.js'"), 'imports fan module');
  assert.ok(game.includes("if (wtype === 'fan') return this.fireFan(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('fireFan(o, d, p0, def, sourceId) {') && game.includes('pushWithFanWind(origin, d, fan.pushStrength, dt)'), 'Fan firing + wind push');
  assert.ok(game.includes('pushWithFanWind(origin, d, strength, dt) {') && game.includes('updateFan(dt) {') && game.includes('this.updateFan(dt);'), 'wind push + per-frame fan update wired into update');
  assert.ok(game.includes('ship.fanOffX || 0') && game.includes('ship.x = baseX + sx * lateral + (ship.fanOffX || 0);'), 'ship fan displacement applied in updateShipPosition');
  assert.ok(game.includes("if (typeof this.audio.fan === 'function') this.audio.fan(fan.spinNorm, fan.pushStrength);"), 'calls audio.fan with spin/strength');
  assert.ok(/fan:\s*\{\s*name: 'Fan'/.test(game) && /ammo: FAN_AMMO/.test(game) && /idleSpin: FAN_SPIN_IDLE/.test(game) && /maxSpin: FAN_SPIN_MAX/.test(game) && /pushMin: FAN_PUSH_MIN/.test(game), 'weapon definition');
  assert.ok(game.includes("{ type: 'fan', weight: 1 }"), 'powerup entry');
  assert.ok(game.includes('p.vx += hit.dir[0] * a;') && game.includes('s.fanVx = (s.fanVx || 0) + hit.dir[0] * a;') && game.includes('u.fanVx = (u.fanVx || 0) + hit.dir[0] * a;'), 'planets, ships and powerups are pushed');

  const geom = read('src/geometry.js');
  assert.ok(geom.includes('export function buildFan() {') && geom.includes('parts.push(part, part, part);') && geom.includes('cylinderZ(0, 0, 0.08, 0.17, 0.06, 16, STEEL, 1);'), 'procedural handheld fan mesh with spinning blade part');
  const shaders = read('src/shaders.js');
  assert.ok(shaders.includes('export const FAN_VS') && shaders.includes('export const FAN_FS') && shaders.includes('if (aPart > 0.5 && aPart < 1.5)') && shaders.includes('uniform float uSpin;'), 'fan vertex/fragment shader with blade spin');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildFan') && scene.includes('FAN_VS') && scene.includes('FAN_FS') && scene.includes("createProgram(gl, FAN_VS, FAN_FS, 'fan')"), 'fan shader compiled');
  assert.ok(scene.includes('function firstPersonFanMatrix(viewMatrix, camPos, fan, time)') && scene.includes('if (fan && fan.raise > 0.02 && this.fanVao)') && scene.includes("fp.u('uSpin'), fan.angle || 0") && scene.includes("fp.u('uSpinNorm'), fan.spinNorm || 0"), 'first-person held fan drawn with spin + spin norm');
  const main = read('src/main.js');
  assert.equal((main.match(/fan: game\.fan/g) || []).length, 2, 'main passes the fan state to renderView in both XR and desktop');
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes("check('handheld-fan', FAN_VS, FAN_FS)"), 'shader-check includes handheld-fan');

  const audio = read('src/audio.js');
  assert.ok(audio.includes("fan: 'audio/voice/fan.wav'") && audio.includes('fan(spinNorm = 0, strength = 0.35) {'), 'voice line + audio synth');

  const loader = read('tests/loader.test.mjs');
  assert.ok(loader.includes('171 pre-calculated') && loader.includes('files.length, 171') && loader.includes('voiceBuffers.size, 156'), 'loader counts updated to 171 assets / 156 voice lines');

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 47 powerups');
  assert.ok(html.includes('a Fan that you hold'), 'landing copy describes the held Fan');
  const landing = html.slice(html.indexOf('id="landing"'), html.indexOf('id="xr-overlay"'));
  assert.ok(!/\bcm\b|centimet/i.test(landing), 'no cm / centimetre text on the landing page');

  const readme = read('README.md');
  assert.ok(readme.includes('**Fan**') && readme.includes('held fan') && readme.includes('FAN_SPIN_MAX = 72') && readme.includes('FAN_PUSH_ACCEL = 9.5') && readme.includes('pushed back') && readme.includes('spaceships'), 'README documents the held Fan and its wind push');
  assert.ok(/156 weapons/.test(readme) && /155 crystals|155 crystal/.test(readme) && /1\/155/.test(readme), 'README counts updated');
  assert.ok(read('package.json').includes('node tests/fan.test.mjs'), 'test script runs the Fan tests');
});

console.log(`\n${passed} Fan tests passed.`);
