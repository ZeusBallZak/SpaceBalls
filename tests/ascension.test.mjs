// Ascension weapon tests: `node tests/ascension.test.mjs`
// Light beams from above the ceiling hover over every planet, then lift each
// planet upward (floaty ease-in-out) until it disappears above the ceiling in
// a burst of light — no explosion, no debris, no HP damage.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP, PLANET_SCORE } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { ProjectileSystem } from '../src/projectiles.js';
import {
  ASCENSION_COLOR,
  ASCENSION_CEILING_HEIGHT,
  ASCENSION_EXIT_MARGIN,
  ASCENSION_HOVER_TIME,
  ASCENSION_RISE_TIME,
  ASCENSION_DURATION,
  ASCENSION_BEAM_FADE_IN,
  ASCENSION_BEAM_FADE_OUT,
  ASCENSION_BEAM_TOP,
  ASCENSION_BEAM_WIDTH,
  ASCENSION_BEAM_PAD,
  ascensionBeamAlpha,
  ascensionProgress,
  ascensionRiseEase,
  ascensionPlanetY,
} from '../src/ascension.js';
import { ASCENSION_VS, ASCENSION_FS } from '../src/shaders.js';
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
const CTX_SPAWN = { headPos: HEAD, floorY: 0, aimRays: [RAY], placement: PLACEMENT, allowSpawn: true };
const DT = 1 / 120;
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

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
    ascensionCalls: 0, goneCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    ascension() { this.ascensionCalls++; },
    ascensionGone() { this.goneCalls++; },
    hit() { this.hits++; },
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
  };
  const debris = { calls: [], shipCalls: [], clear() { this.calls.length = 0; this.shipCalls.length = 0; }, shatter(...a) { this.calls.push(a); }, shatterShip(...a) { this.shipCalls.push(a); } };
  const explosions = { calls: [], clear() { this.calls.length = 0; }, spawn(...a) { this.calls.push(a); } };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

function addPlanet(game, x, y, z, radius = 0.22) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  p.bobAmp = 0;
  game.planets.push(p);
  return p;
}

function addShip(game, x = -1.7, y = 1.75, z = -2.8) {
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true);
  const ship = game.ships[game.ships.length - 1];
  ship.startX = x; ship.startY = y; ship.startZ = z;
  ship.x = x; ship.y = y; ship.z = z;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  ship.boundR = 0.3;
  return ship;
}

function aimAt(from, to) {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
  const l = Math.hypot(dx, dy, dz) || 1;
  return [dx / l, dy / l, dz / l];
}

// ---------------------------------------------------------------- weapon ----
test('Ascension is a 1-ammo lavender-white rapture weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.ascension;
  assert.ok(def, 'WEAPONS.ascension exists');
  assert.equal(def.name, 'Ascension');
  assert.equal(def.ammo, 1, 'one rapture per crystal');
  assert.equal(def.cooldown, 2.0);
  assert.equal(def.ceilingHeight, ASCENSION_CEILING_HEIGHT);
  assert.equal(def.exitMargin, ASCENSION_EXIT_MARGIN);
  assert.equal(def.hoverTime, ASCENSION_HOVER_TIME);
  assert.equal(def.riseTime, ASCENSION_RISE_TIME);
  assert.equal(def.duration, ASCENSION_DURATION);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], ASCENSION_COLOR[i], `crystal colour component ${i}`);
  assert.equal(ASCENSION_CEILING_HEIGHT, 3.0);
  assert.equal(ASCENSION_EXIT_MARGIN, 0.45);
  assert.equal(ASCENSION_HOVER_TIME, 0.9);
  assert.equal(ASCENSION_RISE_TIME, 2.4);
  assert.ok(near(ASCENSION_DURATION, 3.3), 'hover + rise = 3.3 s');
  assert.equal(ASCENSION_BEAM_FADE_IN, 0.35);
  assert.equal(ASCENSION_BEAM_FADE_OUT, 0.5);
  assert.equal(ASCENSION_BEAM_TOP, 1.5);
  assert.equal(ASCENSION_BEAM_WIDTH, 2.4);
  assert.equal(ASCENSION_BEAM_PAD, 0.16);
  assert.ok(ASCENSION_COLOR[0] > 0.8 && ASCENSION_COLOR[1] > 0.7 && ASCENSION_COLOR[2] >= 0.99 && ASCENSION_COLOR[0] - ASCENSION_COLOR[1] < 0.15, 'heavenly lavender-white crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'ascension') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Ascension colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('ascension') > order.indexOf('dance'), 'Ascension comes after Dance');
  assert.ok(order.indexOf('ascension') < order.indexOf('annihilator'), 'Ascension comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('ascension'), 'Ascension crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  for (let i = 0; i < 9000; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/9000)`);
  assert.ok(Math.abs(picks.ascension / 9000 - 1 / 155) < 0.02, `Ascension pick rate ~1/155 (${picks.ascension}/9000)`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'ascension' && guard < 150);
  assert.equal(game.weapon.type, 'ascension', 'cycleWeapon reaches Ascension');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'sakura', 'next weapon after Ascension is Sakura');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'disco', 'next weapon after Sakura is Disco');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'glitch', 'next weapon after Disco is Glitch');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.cycleWeapon(), 'misterfreeze', 'next weapon after Glitch is Mister Freeze');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'buzzswarm', 'next weapon after Mister Freeze is Buzz Swarm');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'roboto', 'next weapon after Buzz Swarm is Roboto');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'cubeworld', 'next weapon after Roboto is Cube World');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'abundance', 'next weapon after Cube World is Abundance');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'ooocolors', 'next weapon after Abundance is Ooo the colors');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'slowmotion', 'next weapon after Ooo the colors is Slow Motion');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'annihilator', 'next weapon after Slow Motion is the annihilator');

  assert.equal(VOICE_LINES.ascension, 'audio/voice/ascension.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.ascension)), 'ascension.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.ascension, 'function', 'AudioFx.ascension() exists');
  assert.equal(typeof AudioFx.prototype.ascensionGone, 'function', 'AudioFx.ascensionGone() exists');
});

// ------------------------------------------------------- timing + shader ----
test('ascension timing (hover 0.9 s, smooth rise over 2.4 s to above the ceiling, beam fades) and light-beam shader', () => {
  // beam brightness: fades in over 0.35 s, holds at 1, fades out over the last 0.5 s
  assert.equal(ascensionBeamAlpha(-1), 0);
  assert.equal(ascensionBeamAlpha(0), 0);
  assert.ok(near(ascensionBeamAlpha(ASCENSION_BEAM_FADE_IN / 2), 0.5, 1e-9));
  assert.equal(ascensionBeamAlpha(ASCENSION_BEAM_FADE_IN), 1);
  assert.equal(ascensionBeamAlpha(1.5), 1);
  assert.equal(ascensionBeamAlpha(ASCENSION_DURATION - ASCENSION_BEAM_FADE_OUT), 1);
  assert.ok(near(ascensionBeamAlpha(ASCENSION_DURATION - ASCENSION_BEAM_FADE_OUT / 2), 0.5, 1e-9));
  assert.equal(ascensionBeamAlpha(ASCENSION_DURATION), 0);
  assert.equal(ascensionBeamAlpha(ASCENSION_DURATION + 2), 0);
  let prev = 0;
  for (let t = 0.02; t <= ASCENSION_BEAM_FADE_IN; t += 0.02) { const v = ascensionBeamAlpha(t); assert.ok(v >= prev, 'monotonic beam fade-in'); prev = v; }
  prev = 1;
  for (let t = ASCENSION_DURATION - ASCENSION_BEAM_FADE_OUT; t <= ASCENSION_DURATION; t += 0.02) { const v = ascensionBeamAlpha(t); assert.ok(v <= prev + 1e-12, 'monotonic beam fade-out'); prev = v; }

  // progress: 0 during the hover, linear across the 2.4 s rise, clamped at 1
  assert.equal(ascensionProgress(-1), 0);
  assert.equal(ascensionProgress(0), 0);
  assert.equal(ascensionProgress(ASCENSION_HOVER_TIME * 0.5), 0);
  assert.equal(ascensionProgress(ASCENSION_HOVER_TIME), 0, 'still hovering at 0.9 s');
  assert.ok(near(ascensionProgress(ASCENSION_HOVER_TIME + ASCENSION_RISE_TIME * 0.5), 0.5, 1e-12));
  assert.ok(near(ascensionProgress(ASCENSION_HOVER_TIME + ASCENSION_RISE_TIME * 0.25), 0.25, 1e-12));
  assert.equal(ascensionProgress(ASCENSION_DURATION), 1);
  assert.equal(ascensionProgress(ASCENSION_DURATION + 5), 1);

  // rise ease: smoothstep (slow lift-off, faster mid-way, gentle settle)
  assert.equal(ascensionRiseEase(-1), 0);
  assert.equal(ascensionRiseEase(0), 0);
  assert.equal(ascensionRiseEase(0.25), 0.15625);
  assert.equal(ascensionRiseEase(0.5), 0.5);
  assert.equal(ascensionRiseEase(0.75), 0.84375);
  assert.equal(ascensionRiseEase(1), 1);
  assert.equal(ascensionRiseEase(2), 1);
  let prevE = 0, prevD = 0;
  for (let i = 1; i <= 40; i++) {
    const e = ascensionRiseEase(i / 40);
    const d = e - prevE;
    assert.ok(e >= prevE, 'rise ease monotonic');
    if (i <= 20) assert.ok(d >= prevD - 1e-12, 'accelerating during first half (gentle lift-off)');
    else assert.ok(d <= prevD + 1e-12, 'decelerating during second half (gentle settle)');
    prevD = d;
    prevE = e;
  }

  // planet height: untouched during the hover, monotonic smooth climb to exitY
  const startY = 1.2, exitY = 3.45;
  assert.equal(ascensionPlanetY(0, startY, exitY), startY);
  assert.equal(ascensionPlanetY(ASCENSION_HOVER_TIME, startY, exitY), startY, 'hovers at its spot while beams lock on');
  assert.ok(near(ascensionPlanetY(ASCENSION_HOVER_TIME + ASCENSION_RISE_TIME * 0.5, startY, exitY), (startY + exitY) / 2, 1e-12), 'half-way height at half of the rise');
  assert.ok(near(ascensionPlanetY(ASCENSION_DURATION, startY, exitY), exitY, 1e-12), 'reaches exitY above the ceiling at the end');
  assert.equal(ascensionPlanetY(ASCENSION_DURATION + 3, startY, exitY), exitY);
  // it passes the ceiling (3.0 m) before the end: 3.0 = startY + (exitY - startY)·ease → ease ≈ 0.8 at u ≈ 0.715
  const crossAge = ASCENSION_HOVER_TIME + ASCENSION_RISE_TIME * 0.72;
  assert.ok(ascensionPlanetY(crossAge, startY, exitY) > 3.0, 'above the ceiling before the vanish');
  assert.ok(ascensionPlanetY(ASCENSION_HOVER_TIME + ASCENSION_RISE_TIME * 0.3, startY, exitY) < 3.0, 'still below the ceiling early in the rise');
  let prevY = startY;
  for (let t = 0; t <= ASCENSION_DURATION + 0.01; t += 0.02) {
    const y = ascensionPlanetY(t, startY, exitY);
    assert.ok(y >= prevY - 1e-12 && y <= exitY + 1e-12, 'planet only ever rises, up to exitY');
    prevY = y;
  }
  // rises even faster from lower down: a higher planet and a lower planet both end at exitY
  assert.equal(ascensionPlanetY(ASCENSION_DURATION, 2.6, exitY), exitY);
  assert.equal(ascensionPlanetY(ASCENSION_DURATION, 0.4, exitY), exitY);

  // ASCENSION_VS: world-space quads with pos3 + uv2 + color4, transformed by uViewProj
  assert.ok(ASCENSION_VS.includes('layout(location = 0) in vec3 aPosition;') && ASCENSION_VS.includes('layout(location = 1) in vec2 aUv;') && ASCENSION_VS.includes('layout(location = 2) in vec4 aColor;'));
  assert.ok(ASCENSION_VS.includes('uniform mat4 uViewProj;') && ASCENSION_VS.includes('gl_Position = uViewProj * vec4(aPosition, 1.0);'));
  assert.ok(ASCENSION_VS.includes('vUv = aUv;') && ASCENSION_VS.includes('vColor = aColor;'));

  // ASCENSION_FS: volumetric light pillar — core, glow, streaks, vertical fade, landing flare, drifting motes
  assert.ok(ASCENSION_FS.includes('uniform float uTime;') && ASCENSION_FS.includes('uniform float uSeed;'));
  assert.ok(ASCENSION_FS.includes('float hash21(vec2 p)') && ASCENSION_FS.includes('float x = vUv.x * 2.0 - 1.0;') && ASCENSION_FS.includes('float y = vUv.y;'));
  assert.ok(ASCENSION_FS.includes('float core = exp(-x * x * 34.0);') && ASCENSION_FS.includes('float glow = exp(-x * x * 4.5);'), 'narrow hot core + wide soft glow');
  assert.ok(ASCENSION_FS.includes('float streak = 0.72 + 0.28 * sin(') && ASCENSION_FS.includes('float along = (1.0 - smoothstep(0.55, 1.0, y))'), 'drifting streaks + top fade');
  assert.ok(ASCENSION_FS.includes('float flare = exp(-y * 18.0) * exp(-x * x * 9.0) * 1.1;'), 'landing flare where the beam touches the planet');
  assert.ok(ASCENSION_FS.includes('float motes = smoothstep(0.9, 1.0, mh) * smoothstep(0.3, 0.03, length(mf)) * glow * 1.3;'), 'soft round dust motes');
  assert.ok(ASCENSION_FS.includes('if (a < 0.006) discard;') && ASCENSION_FS.includes('outColor = vec4(col * a, a); // premultiplied alpha'));
});

// ---------------------------------------------------------- full game -------
test('firing Ascension: beams hover over every planet, lift them upward and they vanish above the ceiling in bursts of light (+100 each, no explosion/debris)', () => {
  const { game, effects, audio, debris, explosions } = makeGame(511);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.4, -1.9, 0.22);
  const B = addPlanet(game, 1.3, 2.0, -2.5, 0.25);
  const ship = addShip(game, -1.7, 1.75, -2.8);
  game.update(DT, CTX);
  // pre-existing states must be overridden by the rapture
  A.cupid = { partnerId: B.id, state: 'moving', arrived: false, heartSelf: 0, heartPartner: 0, dirX: 1, dirY: 0, dirZ: 0 };
  A.roodookenPushes = [{ dx: 1, dy: 0, dz: 0, distance: 0.5, applied: 0.5, elapsed: 0, duration: 5 }];
  A.vx = 1; A.vy = 0.4; A.vz = -0.6;
  A.burnTimer = 1.4; A.burnDir = [0, 0.2, 1];
  const startA = { x: A.x, y: A.y, z: A.z };
  const startB = { x: B.x, y: B.y, z: B.z };
  game.setWeapon('ascension');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'ascension');
  assert.equal(info.name, 'Ascension');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 1);
  const particlesBefore = effects.particles.length;

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'ascension');
  assert.equal(audio.ascensionCalls, 1, 'heavenly rising shimmer starts');
  assert.equal(audio.shoots, 0);
  assert.equal(game.weapon.type, 'blaster', 'single rapture reverts to the blaster immediately');
  const a = game.ascension;
  assert.ok(a, 'ascension state created');
  assert.equal(a.age, 0);
  assert.equal(a.duration, ASCENSION_DURATION);
  assert.equal(a.hoverTime, ASCENSION_HOVER_TIME);
  assert.equal(a.riseTime, ASCENSION_RISE_TIME);
  assert.equal(a.ceilingY, 3.0, 'ceiling = floorY + 3.0');
  assert.equal(a.exitY, 3.45, 'vanishes 0.45 m above the ceiling');
  assert.equal(a.beamAlpha, 0);
  assert.equal(a.total, 2);
  assert.equal(a.vanished, 0);
  assert.deepEqual(a.targets, [A, B], 'all planets in play get a light beam');
  assert.ok(a.seed >= 0 && a.seed < 10);
  for (const [p, s] of [[A, startA], [B, startB]]) {
    assert.equal(p.ascending, true, 'planet flagged as ascending');
    assert.equal(p.ascended, false);
    assert.equal(p.ascendFromX, s.x);
    assert.equal(p.ascendFromY, s.y);
    assert.equal(p.ascendFromZ, s.z);
  }
  assert.equal(A.cupid, null, 'rapture overrides Cupid love');
  assert.equal(A.roodookenPushes.length, 0, 'rapture clears Roodooken pushes');
  assert.equal(A.vx, 0); assert.equal(A.vy, 0); assert.equal(A.vz, 0);
  assert.equal(A.burnTimer, 0, 'pending flames are washed away');
  assert.equal(A.burnDir, null);
  assert.equal(game.spawnPause, ASCENSION_DURATION, 'planet spawns pause while the beams are active');
  assert.equal(A.hp, PLANET_HP, 'no HP damage');
  assert.equal(game.score, 0);
  assert.equal(audio.goneCalls, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.ok(effects.particles.length - particlesBefore >= 20, 'light burst over each planet when the beams appear');

  // ---- step through hover + rise ----
  let prevYA = A.y, prevYB = B.y;
  let vanishFrame = -1, particlesBeforeVanish = 0;
  let sawHover = false, sawRising = false, sawBeamFull = false, midRiseChecked = false, crossedCeilingA = -1, crossedCeilingB = -1;
  let guardsChecked = false;
  for (let i = 1; i <= 600; i++) {
    const drawCallsBefore = effects.particles.length;
    game.update(DT, CTX);
    const cur = game.ascension;
    if (!cur) { vanishFrame = i; particlesBeforeVanish = drawCallsBefore; break; }
    const age = cur.age;
    // beams brighten, hold and dim following ascensionBeamAlpha; the ceiling tracks floorY
    assert.ok(near(cur.beamAlpha, ascensionBeamAlpha(age), 1e-12), 'beamAlpha follows ascensionBeamAlpha');
    assert.equal(cur.ceilingY, 3.0);
    assert.equal(cur.exitY, 3.45);
    assert.equal(cur.targets.length, 2, 'both planets stay targeted until they vanish');
    assert.ok(cur.age < ASCENSION_DURATION + 1e-9, 'never outlives its duration');
    if (cur.beamAlpha >= 0.999) sawBeamFull = true;
    if (age < cur.hoverTime) {
      sawHover = true;
      assert.equal(A.y, startA.y, 'A hovers at its spot during the hover');
      assert.equal(B.y, startB.y, 'B hovers at its spot during the hover');
      assert.ok(cur.beamAlpha >= Math.min(1, age / ASCENSION_BEAM_FADE_IN) - 1e-9);
    } else {
      sawRising = true;
      assert.ok(A.y >= prevYA - 1e-12 && B.y >= prevYB - 1e-12, 'planets only move upward');
      assert.ok(near(A.y, ascensionPlanetY(age, startA.y, 3.45), 1e-9), 'A follows ascensionPlanetY');
      assert.ok(near(B.y, ascensionPlanetY(age, startB.y, 3.45), 1e-9), 'B follows ascensionPlanetY');
      assert.equal(A.x, startA.x); assert.equal(A.z, startA.z);
      assert.equal(B.x, startB.x); assert.equal(B.z, startB.z);
      assert.equal(A.vx, 0); assert.equal(A.vy, 0); assert.equal(A.vz, 0);
      if (age > cur.hoverTime + 0.05) assert.ok(A.y > startA.y, 'planet is visibly rising');
      if (crossedCeilingA < 0 && A.y > 3.0) crossedCeilingA = age;
      if (crossedCeilingB < 0 && B.y > 3.0) crossedCeilingB = age;
      if (!midRiseChecked && age >= cur.hoverTime + cur.riseTime * 0.5) {
        midRiseChecked = true;
        // at half of the rise (smoothstep 0.5) both are half-way between start and exit
        assert.ok(near(A.y, (startA.y + 3.45) / 2, 0.02), 'A half-way up at half of the rise');
        assert.ok(near(B.y, (startB.y + 3.45) / 2, 0.02), 'B half-way up at half of the rise');
        assert.ok(A.y < 3.0, 'still below the ceiling mid-rise');
        // still in play, still held/untargetable/undamageable
        assert.equal(game.planets.includes(A), true);
        assert.equal(A.ascending, true);
        assert.equal(game.raycast(HEAD.slice(), aimAt(HEAD, [A.x, A.y, A.z])), null, 'rising planet is not targetable');
        assert.equal(game.damagePlanet(A, 3, [A.x, A.y, A.z], [0, 0, -1]), false, 'rising planet cannot be exploded');
        assert.equal(game.ignitePlanet(A, [A.x, A.y, A.z], [0, 0, -1]), false, 'rising planet cannot be ignited');
      }
      if (!guardsChecked && age >= cur.hoverTime * 0.4) {
        guardsChecked = true;
        assert.equal(game.raycast(HEAD.slice(), aimAt(HEAD, [A.x, A.y, A.z])), null, 'hovering planet is not targetable');
        assert.equal(game.damagePlanet(A, 3, [A.x, A.y, A.z], [0, 0, -1]), false, 'hovering planet cannot be exploded');
        assert.equal(game.ignitePlanet(A, [A.x, A.y, A.z], [0, 0, -1]), false, 'hovering planet cannot be ignited');
        assert.equal(game.planets.includes(A), true);
      }
    }
    prevYA = A.y;
    prevYB = B.y;
  }
  assert.ok(sawHover, 'saw the beam hover phase');
  assert.ok(sawRising, 'saw the ascent');
  assert.ok(sawBeamFull, 'beams reached full brightness');
  assert.ok(midRiseChecked && guardsChecked, 'checked mid-rise and hover samples');
  assert.ok(crossedCeilingA > 0 && crossedCeilingB > 0, 'planets rose past the ceiling before vanishing');
  assert.ok(crossedCeilingA < ASCENSION_DURATION && crossedCeilingB < ASCENSION_DURATION, 'crossed the ceiling before the end');
  assert.ok(crossedCeilingB < crossedCeilingA, 'the higher planet B passes the ceiling before the lower planet A');
  assert.ok(vanishFrame > 0, 'the rapture finished');
  // first frame with age >= 3.3 s → 396 frames at dt = 1/120
  assert.ok(Math.abs(vanishFrame * DT - ASCENSION_DURATION) < 0.03, `finished after ~3.3 s (${(vanishFrame * DT).toFixed(3)} s, ${vanishFrame} frames)`);
  // both planets vanished above the ceiling, in a burst of light only
  assert.equal(game.ascension, null, 'ascension state cleared once all planets vanished');
  assert.equal(game.planets.length, 0, 'both planets disappeared');
  assert.equal(game.planets.includes(A), false);
  assert.equal(game.planets.includes(B), false);
  for (const [p, s] of [[A, startA], [B, startB]]) {
    assert.equal(p.ascended, true, 'planet ascended');
    assert.equal(p.ascending, false, 'no longer ascending');
    assert.ok(p.y >= 3.45 - 1e-9, `vanished at or above exitY 3.45 (y=${p.y.toFixed(3)})`);
    assert.ok(p.y > 3.0, 'above the 3.0 m ceiling');
    assert.ok(near(p.y, 3.45, 1e-6), 'exactly at the exit height');
    assert.ok(near(p.x, s.x, 1e-9) && near(p.z, s.z, 1e-9), 'never drifted sideways');
  }
  assert.equal(game.score, 2 * PLANET_SCORE, '+100 for each ascended planet');
  assert.equal(game.destroyed, 2);
  assert.equal(game.planets.length, 0);
  assert.equal(game.pendingSpawns, 3, 'respawn queue filled back up to maxPlanets (3)');
  assert.equal(audio.goneCalls, 2, 'soft chime once per vanished planet');
  assert.equal(audio.explosions, 0, 'NO explosion sound');
  assert.equal(audio.hits, 0);
  assert.equal(debris.calls.length, 0, 'NO planet debris — they vanished, they did not explode');
  assert.equal(debris.shipCalls.length, 0);
  assert.equal(explosions.calls.length, 0, 'NO fireball');
  const vanishParticles = effects.particles.length - particlesBeforeVanish;
  assert.ok(vanishParticles >= 48, `a burst of light particles only on vanishing (${vanishParticles} for two planets)`);
  // the unrelated ship is untouched by Ascension (no ascending/ascended flags; it stays in play)
  assert.equal(ship.ascending, undefined, 'ships are never lifted by Ascension');
  assert.equal(ship.ascended, undefined);
  assert.equal(game.ships.includes(ship), true, 'ship still in play');

  // nothing else happens while spawning is disabled
  for (let i = 0; i < 60; i++) game.update(DT, CTX);
  assert.equal(game.ascension, null);
  assert.equal(game.planets.length, 0);
  assert.equal(game.score, 2 * PLANET_SCORE);
  assert.equal(game.destroyed, 2);
  assert.equal(audio.goneCalls, 2);
  assert.equal(audio.explosions, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(game.spawnPause, ASCENSION_DURATION, 'spawn pause stays queued while spawning is disabled in this test');

  // with spawning enabled, the pause counts down and the replacement planets appear once it runs out
  let spawned = -1;
  for (let i = 0; i < 600; i++) {
    game.update(DT, CTX_SPAWN);
    if (game.planets.length > 0) { spawned = i + 1; break; }
  }
  assert.ok(spawned > 0, 'new planets spawned after the rapture');
  assert.ok(spawned * DT > 3.0 && spawned * DT < 4.2, `respawn waited for the spawn pause (${(spawned * DT).toFixed(2)} s)`);
});

test('Ascension follows the real floor (ceiling = floorY + 3.0) and fires cleanly with no planets in play', () => {
  const { game, audio, debris, explosions } = makeGame(513);
  game.reset();
  game.setStars([]);
  const ctxUp = { ...CTX, floorY: 0.5 };
  const A = addPlanet(game, 0, 1.9, -1.9, 0.22);
  game.update(DT, ctxUp);
  assert.equal(game.floorY, 0.5, 'game tracks the real floor');
  game.setWeapon('ascension');
  game.fire(RAY, 'test');
  const a = game.ascension;
  assert.equal(a.ceilingY, 3.5, 'ceiling sits 3.0 m above a 0.5 m floor');
  assert.equal(a.exitY, 3.95, 'vanishes 0.45 m above that ceiling');
  assert.equal(A.ascendFromY, 1.9);
  let vanished = false;
  let crossed = -1;
  for (let i = 0; i < 600; i++) {
    game.update(DT, ctxUp);
    if (game.ascension) {
      assert.equal(game.ascension.ceilingY, 3.5);
      if (crossed < 0 && A.y > 3.5) crossed = game.ascension.age;
    } else if (A.ascended) {
      vanished = true;
      break;
    }
  }
  assert.equal(vanished, true, 'planet vanished');
  assert.ok(crossed > 0, 'rose past the raised ceiling first');
  assert.ok(near(A.y, 3.95, 1e-6), `vanished at 3.95 m, above the raised ceiling (y=${A.y.toFixed(3)})`);
  assert.ok(A.y > 3.5);
  assert.equal(game.score, PLANET_SCORE);
  assert.equal(game.destroyed, 1);
  assert.equal(audio.goneCalls, 1);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);

  // firing with no planets in play: the shimmer still plays and the state ends quietly
  game.reset();
  game.setStars([]);
  const callsBefore = audio.ascensionCalls;
  const goneBefore = audio.goneCalls;
  game.setWeapon('ascension');
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(audio.ascensionCalls, callsBefore + 1, 'shimmer plays even with no planets');
  assert.ok(game.ascension, 'state created');
  assert.equal(game.ascension.total, 0);
  assert.equal(game.ascension.targets.length, 0);
  assert.equal(game.spawnPause, 0, 'no spawn pause when nothing ascends');
  assert.equal(game.weapon.type, 'blaster');
  game.update(DT, CTX);
  assert.equal(game.ascension, null, 'empty rapture ends on the first update');
  assert.equal(audio.goneCalls, goneBefore, 'no chime when no planet vanished');
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
});

test('a new Ascension releases the old targets where they are; targets removed mid-rise are dropped quietly; spin/rift bolts skip ascending planets', () => {
  const { game, audio, debris, explosions } = makeGame(517);
  game.reset();
  game.setStars([]);
  const P1 = addPlanet(game, 0, 1.4, -1.9, 0.22);
  const P2 = addPlanet(game, 1.3, 1.8, -2.5, 0.24);
  game.update(DT, CTX);
  game.setWeapon('ascension');
  game.fire(RAY, 'test');
  const first = game.ascension;
  // let them rise for ~1.6 s (0.9 hover + 0.7 of the 2.4 s rise)
  for (let i = 0; i < 192; i++) game.update(DT, CTX);
  assert.ok(first.age > 1.5 && P1.y > 1.4 && P2.y > 1.8, 'both planets partially risen');
  const midY1 = P1.y, midY2 = P2.y;
  // firing a second Ascension while the first is active releases the old targets and starts over from where they are
  game.setWeapon('ascension');
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.notEqual(game.ascension, first, 'new ascension state');
  assert.equal(game.ascension.targets.length, 2);
  assert.equal(game.ascension.targets.includes(P1), true);
  assert.equal(game.ascension.targets.includes(P2), true);
  assert.equal(P1.ascending, true);
  assert.equal(P2.ascending, true);
  assert.equal(P1.ascendFromY, midY1, 'second rapture lifts from the current height');
  assert.equal(P2.ascendFromY, midY2);
  assert.equal(game.ascension.age, 0);
  assert.equal(audio.ascensionCalls, 2);
  // remove P1 mid-rise: it is dropped quietly from the targets, P2 still ascends
  for (let i = 0; i < 150; i++) game.update(DT, CTX);
  assert.ok(P1.ascending && P2.ascending);
  game.removePlanet(P1);
  game.update(DT, CTX);
  assert.equal(P1.ascending, false, 'removed planet no longer flagged ascending');
  assert.equal(game.ascension.targets.includes(P1), false, 'removed planet dropped from the rapture');
  assert.equal(game.ascension.targets.length, 1);
  const goneBefore = audio.goneCalls;
  let ended = false;
  for (let i = 0; i < 400; i++) {
    game.update(DT, CTX);
    if (!game.ascension) { ended = true; break; }
  }
  assert.equal(ended, true, 'rapture ended');
  assert.equal(audio.goneCalls - goneBefore, 1, 'only the remaining planet chimed');
  assert.equal(P2.ascended, true);
  assert.equal(P2.ascending, false);
  assert.ok(near(P2.y, 3.45, 1e-6), 'P2 vanished above the ceiling');
  assert.equal(game.planets.includes(P1), false);
  assert.equal(game.planets.includes(P2), false);
  assert.equal(game.score, PLANET_SCORE, 'only P2 scored through Ascension');
  assert.equal(game.destroyed, 1);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);

  // Spin and Rift bolts skip planets that are ascending
  const ps = new ProjectileSystem({ rng: createRng(77) });
  const ascending = { x: 0, y: 1.6, z: -1.2, boundR: 0.4, ascending: true };
  let spinHits = 0, riftHits = 0;
  ps.spawnSpinBolt(0, 1.6, 0.1, [0, 0, -1], { speed: 14, maxRange: 2.0 });
  ps.spawnRiftBolt(0, 1.6, 0.1, [0, 0, -1], { speed: 20, maxRange: 2.0 });
  for (let i = 0; i < 100 && ps.spinBolts.length + ps.riftBolts.length > 0; i++) {
    ps.update(DT, {
      planets: [ascending], powerups: [], ships: [], roomMap: null, floorY: 0,
      onSpinBoltHit: () => spinHits++,
      onRiftBoltHit: () => riftHits++,
      onRiftBoltOpen: () => {},
    });
  }
  assert.equal(spinHits, 0, 'Spin bolt ignores ascending planets');
  assert.equal(riftHits, 0, 'Rift bolt ignores ascending planets');
  assert.equal(ps.spinBolts.length + ps.riftBolts.length, 0);
});

// ------------------------------------------------------------- audio --------
test('AudioFx.ascension (rising A-major shimmer glide) and AudioFx.ascensionGone (two-note twinkle) synthesize safely', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.ascension(), undefined, 'safe no-op without an audio context');
  assert.equal(noCtx.ascensionGone(), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const oscInfo = [];
    const noiseInfo = [];
    const param = (log) => ({
      value: 0,
      setValueAtTime(v, t) { if (log) log.push(['set', v, t]); },
      exponentialRampToValueAtTime(v, t) { if (log) log.push(['ramp', v, t]); },
    });
    const ctx = {
      currentTime: 1.0,
      createOscillator() {
        const info = { type: '', freqOps: [] };
        oscInfo.push(info);
        return {
          get type() { return info.type; },
          set type(v) { info.type = v; },
          frequency: param(info.freqOps),
          connect() {},
          start() { started.push('osc'); },
          stop() {},
        };
      },
      createBufferSource() {
        return { buffer: null, connect() {}, start() { started.push('noise'); noiseInfo.push(1); }, stop() {} };
      },
      createBiquadFilter() {
        return { type: '', Q: param(null), frequency: param(null), connect() {} };
      },
      createGain() {
        return { gain: param(null), connect() {} };
      },
    };
    const fx = new AudioFx();
    fx.ctx = ctx;
    fx.master = { connect() {} };
    fx.noiseBuffer = withNoise ? {} : null;
    fx.muted = false;
    return { fx, started, oscInfo, noiseInfo };
  }

  const s = makeStub(true);
  s.fx.ascension();
  assert.equal(s.started.filter((k) => k === 'osc').length, 5, 'five chord voices');
  assert.equal(s.started.filter((k) => k === 'noise').length, 1, 'airy sparkle sweep noise');
  const types = new Set(s.oscInfo.map((o) => o.type));
  assert.ok(types.has('sine') && types.has('triangle'), 'sine + triangle chord voices');
  // the voices glide upward (set base frequency, then ramp to 1.5× an octave-and-a-fifth higher)
  const first = s.oscInfo[0];
  assert.ok(first.freqOps.some((op) => op[0] === 'set' && Math.abs(op[1] - 220) < 1e-9), 'first voice starts on A3 = 220 Hz');
  assert.ok(first.freqOps.some((op) => op[0] === 'ramp' && Math.abs(op[1] - 330) < 1e-9), 'glides up to 1.5× = 330 Hz');
  const freqs = s.oscInfo.map((o) => o.freqOps.find((op) => op[0] === 'set')[1]);
  assert.deepEqual(freqs.map((f) => Math.round(f * 100) / 100), [220, 277.18, 329.63, 440, 554.37], 'A-major open chord A3 C#4 E4 A4 C#5');

  // per-planet vanishing twinkle: two sine notes E6 → A6, each call adds 2 oscillators
  const oscBefore = s.oscInfo.length;
  const startedBefore = s.started.length;
  s.fx.ascensionGone();
  assert.equal(s.started.length - startedBefore, 2, 'two chime notes');
  assert.equal(s.oscInfo.length - oscBefore, 2);
  const [n1, n2] = s.oscInfo.slice(oscBefore);
  assert.equal(n1.type, 'sine');
  assert.equal(n2.type, 'sine');
  assert.ok(n1.freqOps.some((op) => op[0] === 'set' && op[1] === 1318.5), 'first chime E6');
  assert.ok(n2.freqOps.some((op) => op[0] === 'set' && op[1] === 1760), 'second chime A6');

  // without a noise buffer the sparkle sweep is skipped safely
  const s2 = makeStub(false);
  s2.fx.ascension();
  assert.equal(s2.started.filter((k) => k === 'osc').length, 5);
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no noise without a noise buffer');
  assert.equal(s2.fx.ascensionGone(), undefined);

  // muted: nothing starts
  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.ascension();
  s3.fx.ascensionGone();
  assert.equal(s3.started.length, 0, 'muted = silent');

  // a throwing context never escapes
  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.ascension(), undefined);
  assert.equal(s4.fx.ascensionGone(), undefined);
});

// -------------------------------------------------------------- wiring ------
test('scene draws camera-facing sky beams (buildAscensionQuads + ASCENSION_VS/FS), main passes dance + ascension to both views; landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('ASCENSION_COLOR') && scene.includes('ASCENSION_BEAM_TOP') && scene.includes('ASCENSION_BEAM_WIDTH') && scene.includes('ASCENSION_BEAM_PAD'), 'ascension constants imported');
  assert.ok(scene.includes('ASCENSION_VS') && scene.includes('ASCENSION_FS'), 'ascension shaders imported');
  assert.ok(scene.includes("createProgram(gl, ASCENSION_VS, ASCENSION_FS, 'ascension-beam')"), 'ascension program compiled');
  assert.ok(scene.includes('this.ascensionProg') && scene.includes('this.ascensionBatch = makeQuadBatch(MAX_ASCENSION_BEAMS)'), 'program + quad batch');
  assert.ok(scene.includes('buildAscensionQuads(ascension, camPos) {') && scene.includes('const ascensionQuads = this.buildAscensionQuads(ascension, camPos);'), 'beam quad builder + draw pass');
  assert.ok(scene.includes("ap.u('uViewProj')") && scene.includes("ap.u('uTime')") && scene.includes("ap.u('uSeed')"), 'beam uniforms');
  assert.ok(scene.includes('this.ascensionBatch.vbo') && scene.includes('this.ascensionBatch.vao'), 'beam batch uploaded + drawn');
  assert.ok(scene.includes('const topY = (ascension.ceilingY ?? 3.0) + ASCENSION_BEAM_TOP;') && scene.includes('const baseY = p.y - radius * 0.35;'), 'beam spans from the planet up past the ceiling');
  assert.ok(scene.includes('    ascension,\n') || scene.includes('    ascension,\r\n'), 'renderView accepts ascension');
  const main = read('src/main.js');
  assert.equal(main.split('ascension: game.ascension').length - 1, 2, 'both views receive ascension');
  assert.equal(main.split('dance: game.dance').length - 1, 2, 'both views receive dance');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'ascension') return this.fireAscension("), 'fire dispatch');
  assert.ok(game.includes('fireAscension(') && game.includes('releaseAscension(') && game.includes('updateAscension('), 'game methods');
  assert.ok(game.includes('this.updateAscension(dt)') && game.includes('this.ascension = null;'), 'per-frame update + reset');
  assert.ok(game.includes('if (planet.riftSucking || planet.spinActive || planet.ascending) return false;'), 'ascending planets cannot be damaged/ignited');
  assert.ok(game.includes('if (p.riftSucking || p.spinActive || p.ascending) continue;'), 'ascending planets are not targetable');
  const ascBlock = game.slice(game.indexOf('updateAscension(dt) {'), game.indexOf('fireSakura(', game.indexOf('updateAscension(dt) {')));
  assert.ok(ascBlock.includes('this.removePlanet(p);') && !ascBlock.includes('destroyPlanet') && !ascBlock.includes('destroyShip'), 'ascension update deletes without destroyPlanet/destroyShip (no explosion)');
  assert.ok(game.includes('this.audio.ascension()') && game.includes('this.audio.ascensionGone()') && game.includes('this.spawnPause = Math.max(this.spawnPause, ASCENSION_DURATION);'), 'audio + spawn pause');
  const proj = read('src/projectiles.js');
  assert.ok((proj.match(/if \(p\.riftSucking \|\| p\.spinActive \|\| p\.ascending\) continue;/g) || []).length === 2, 'spin + rift bolts skip ascending planets');
  const audio = read('src/audio.js');
  assert.ok(audio.includes('ascension() {') && audio.includes('ascensionGone() {') && audio.includes("ascension: 'audio/voice/ascension.wav'"), 'audio synths + voice line');
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('ASCENSION_VS') && shaderCheck.includes('ASCENSION_FS') && shaderCheck.includes("check('ascension-beam'"), 'shader-check covers ascension-beam');
  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('an Ascension where light beams from the sky make every planet float up and vanish above the ceiling'), 'landing copy describes Ascension');
  assert.ok(html.includes('a sky-beam Ascension'), 'feature card mentions Ascension');
  const readme = read('README.md');
  assert.ok(readme.includes('**Ascension**') && readme.includes('ASCENSION_VS') && readme.includes('light beam') && readme.includes('above the ceiling'), 'README documents Ascension');
  assert.ok(read('package.json').includes('node tests/ascension.test.mjs'), 'test script runs the Ascension tests');
});

console.log(`\n${passed} Ascension tests passed.`);
