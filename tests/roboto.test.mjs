// Roboto weapon tests: `node tests/roboto.test.mjs`
// Spawns a Gundam/Transformers-style humanoid mecha at the player's left or
// right side; it enters from that side, rockets to the target planet, winds up
// and throws a giant punch, and the planet explodes on impact. Then it lifts
// off and fades away. Roboto only targets planets; with no planet targeted the
// ammo is wasted and no robot spawns.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP, PLANET_SCORE } from '../src/game.js';
import { Effects } from '../src/effects.js';
import {
  ROBOTO_COLOR,
  ROBOTO_SCALE,
  ROBOTO_SPAWN_TIME,
  ROBOTO_DASH_TIME,
  ROBOTO_WINDUP_TIME,
  ROBOTO_PUNCH_TIME,
  ROBOTO_RECOVER_TIME,
  ROBOTO_IMPACT_AGE,
  ROBOTO_PUNCH_END,
  ROBOTO_TOTAL_TIME,
  ROBOTO_ENTRY_SIDE_MIN,
  ROBOTO_ENTRY_SIDE_MAX,
  ROBOTO_ENTRY_FORWARD,
  ROBOTO_ENTRY_DROP,
  ROBOTO_PUNCH_STANDOFF,
  ROBOTO_ARM_WINDUP,
  ROBOTO_ARM_EXTEND,
  ROBOTO_RECOVER_LIFT,
  robotoPhaseAt,
  robotoSpawnScaleAt,
  robotoDashEase,
  robotoArmPoseAt,
  robotoRecoverLiftAt,
  robotoAlphaAt,
  robotoModelMatrix,
} from '../src/roboto.js';
import { buildRoboto } from '../src/geometry.js';
import { ROBOTO_VS, ROBOTO_FS } from '../src/shaders.js';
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
const applyM4 = (m, v) => [
  m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12],
  m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13],
  m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14],
];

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
    robotoCalls: 0, robotoPunchCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    roboto() { this.robotoCalls++; },
    robotoPunch() { this.robotoPunchCalls++; },
    hit() { this.hits++; },
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
  };
  const debris = {
    calls: [], shipCalls: [],
    clear() { this.calls.length = 0; this.shipCalls.length = 0; },
    shatter(...a) { this.calls.push(a); },
    shatterShip(...a) { this.shipCalls.push(a); },
  };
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

function addShip(game, x = 0, y = 1.6, z = -0.8) {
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

function stepUntil(game, predicate, maxFrames = 300) {
  let n = 0;
  while (!predicate() && n++ < maxFrames) {
    game.update(DT, CTX);
    game.effects.update(DT);
  }
  return n;
}

// ---------------------------------------------------------------- weapon ----
test('Roboto is a 1-ammo mecha-cobalt robot weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.roboto;
  assert.ok(def, 'WEAPONS.roboto exists');
  assert.equal(def.name, 'Roboto');
  assert.equal(def.ammo, 1, 'one robot punch per crystal');
  assert.equal(def.cooldown, 2.0);
  assert.equal(def.color.length, 3);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], ROBOTO_COLOR[i], `crystal colour component ${i}`);
  assert.equal(def.scale, ROBOTO_SCALE);
  assert.equal(def.spawnTime, ROBOTO_SPAWN_TIME);
  assert.equal(def.dashTime, ROBOTO_DASH_TIME);
  assert.equal(def.punchTime, ROBOTO_PUNCH_TIME);
  assert.equal(def.recoverTime, ROBOTO_RECOVER_TIME);
  assert.equal(ROBOTO_SCALE, 0.45);
  assert.equal(ROBOTO_SPAWN_TIME, 0.3);
  assert.equal(ROBOTO_DASH_TIME, 0.4);
  assert.equal(ROBOTO_WINDUP_TIME, 0.12);
  assert.equal(ROBOTO_PUNCH_TIME, 0.28);
  assert.equal(ROBOTO_RECOVER_TIME, 0.55);
  assert.equal(ROBOTO_ENTRY_SIDE_MIN, 1.0);
  assert.equal(ROBOTO_ENTRY_SIDE_MAX, 1.3);
  assert.equal(ROBOTO_ENTRY_FORWARD, 0.3);
  assert.equal(ROBOTO_ENTRY_DROP, 0.22);
  assert.ok(near(ROBOTO_IMPACT_AGE, 0.82, 1e-12), 'impact at 0.82 s');
  assert.ok(near(ROBOTO_PUNCH_END, 0.98, 1e-12), 'punch ends at 0.98 s');
  assert.ok(near(ROBOTO_TOTAL_TIME, 1.53, 1e-12), 'whole sequence 1.53 s');
  assert.ok(ROBOTO_COLOR[2] > 0.9 && ROBOTO_COLOR[0] < 0.25 && ROBOTO_COLOR[1] > 0.25 && ROBOTO_COLOR[1] < 0.5, 'mecha cobalt crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'roboto') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Roboto colour differs from ${k}`);
  }

  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('roboto') > order.indexOf('buzzswarm'), 'Roboto comes after Buzz Swarm');
  assert.ok(order.indexOf('roboto') < order.indexOf('annihilator'), 'Roboto comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('roboto'), 'Roboto crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  const N = 12000;
  for (let i = 0; i < N; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/${N})`);
  assert.ok(Math.abs(picks.roboto / N - 1 / 155) < 0.02, `Roboto pick rate ~1/155 (${picks.roboto}/${N})`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'roboto' && guard < 150);
  assert.equal(game.weapon.type, 'roboto', 'cycleWeapon reaches Roboto');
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
  assert.equal(game.cycleWeapon(-1), 'slowmotion');
  assert.equal(game.cycleWeapon(-1), 'ooocolors');
  assert.equal(game.cycleWeapon(-1), 'abundance');
  assert.equal(game.cycleWeapon(-1), 'cubeworld');
  assert.equal(game.cycleWeapon(-1), 'roboto');

  assert.equal(VOICE_LINES.roboto, 'audio/voice/roboto.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.roboto)), 'roboto.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.roboto, 'function', 'AudioFx.roboto() exists');
  assert.equal(typeof AudioFx.prototype.robotoPunch, 'function', 'AudioFx.robotoPunch() exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"roboto"') && script.includes('Roboto!'), 'voice generation script includes Roboto');
});

// -------------------------------------------------------------- helpers -----
test('Roboto helpers: phase timeline, spawn pop, dash ease, punch arm wind-up/thrust, lift-off/fade, orientation matrix', () => {
  assert.equal(robotoPhaseAt(0), 'spawn');
  assert.equal(robotoPhaseAt(ROBOTO_SPAWN_TIME - 0.001), 'spawn');
  assert.equal(robotoPhaseAt(ROBOTO_SPAWN_TIME), 'dash');
  assert.equal(robotoPhaseAt(ROBOTO_SPAWN_TIME + ROBOTO_DASH_TIME - 0.001), 'dash');
  assert.equal(robotoPhaseAt(ROBOTO_SPAWN_TIME + ROBOTO_DASH_TIME), 'punch');
  assert.equal(robotoPhaseAt(ROBOTO_IMPACT_AGE), 'punch');
  assert.equal(robotoPhaseAt(ROBOTO_PUNCH_END - 0.001), 'punch');
  assert.equal(robotoPhaseAt(ROBOTO_PUNCH_END), 'recover');
  assert.equal(robotoPhaseAt(ROBOTO_TOTAL_TIME - 0.001), 'recover');
  assert.equal(robotoPhaseAt(ROBOTO_TOTAL_TIME), 'done');
  assert.equal(robotoPhaseAt(5), 'done');

  // spawn pop-in: starts tiny, overshoots once, settles at 1
  assert.equal(robotoSpawnScaleAt(0), 0.01);
  assert.ok(robotoSpawnScaleAt(ROBOTO_SPAWN_TIME * 0.5) > 0.5);
  assert.ok(Math.max(...[0.5, 0.6, 0.7, 0.8, 0.9].map((t) => robotoSpawnScaleAt(t * ROBOTO_SPAWN_TIME))) > 1.02, 'ease-out-back overshoot');
  assert.equal(robotoSpawnScaleAt(ROBOTO_SPAWN_TIME), 1);
  assert.equal(robotoSpawnScaleAt(2), 1);
  assert.equal(robotoDashEase(0), 0);
  assert.equal(robotoDashEase(0.5), 0.5);
  assert.equal(robotoDashEase(1), 1);
  assert.equal(robotoDashEase(-2), 0);

  // arm pose: neutral in spawn, winds back during dash, snaps to +1 at impact,
  // holds through the punch, then retracts to 0 during recovery
  assert.equal(robotoArmPoseAt(0), 0);
  assert.equal(robotoArmPoseAt(ROBOTO_SPAWN_TIME * 0.5), 0);
  assert.ok(robotoArmPoseAt(ROBOTO_SPAWN_TIME + 0.1) < 0, 'arm starts winding back');
  assert.ok(robotoArmPoseAt(ROBOTO_IMPACT_AGE - ROBOTO_WINDUP_TIME) <= ROBOTO_ARM_WINDUP + 1e-9);
  assert.ok(near(robotoArmPoseAt(ROBOTO_IMPACT_AGE - ROBOTO_WINDUP_TIME), ROBOTO_ARM_WINDUP, 1e-9), 'full wind-up before impact');
  assert.ok(robotoArmPoseAt(ROBOTO_IMPACT_AGE - 0.01) > 0.7, 'arm thrusting forward');
  assert.ok(near(robotoArmPoseAt(ROBOTO_IMPACT_AGE), 1, 1e-9), 'arm fully extended at impact');
  assert.ok(near(robotoArmPoseAt(ROBOTO_PUNCH_END - 1e-6), 1, 1e-6), 'punch pose held through the punch phase');
  const midRecover = robotoArmPoseAt(ROBOTO_PUNCH_END + ROBOTO_RECOVER_TIME * 0.5);
  assert.ok(midRecover > 0.2 && midRecover < 0.8, 'arm retracts during recovery');
  assert.ok(near(robotoArmPoseAt(ROBOTO_TOTAL_TIME), 0, 1e-9));
  assert.equal(ROBOTO_ARM_EXTEND, 0.36, 'shader arm thrust distance');

  // lift-off + fade
  assert.equal(robotoRecoverLiftAt(0), 0);
  assert.equal(robotoRecoverLiftAt(ROBOTO_PUNCH_END), 0);
  assert.ok(robotoRecoverLiftAt(ROBOTO_PUNCH_END + ROBOTO_RECOVER_TIME * 0.5) > 0.2);
  assert.ok(near(robotoRecoverLiftAt(ROBOTO_TOTAL_TIME), ROBOTO_RECOVER_LIFT, 1e-9));
  assert.equal(robotoAlphaAt(0), 0);
  assert.equal(robotoAlphaAt(ROBOTO_IMPACT_AGE), 1);
  assert.equal(robotoAlphaAt(ROBOTO_PUNCH_END), 1);
  assert.equal(robotoAlphaAt(ROBOTO_PUNCH_END + ROBOTO_RECOVER_TIME * 0.4), 1, 'holds full visibility through the hover');
  const midFade = robotoAlphaAt(ROBOTO_PUNCH_END + ROBOTO_RECOVER_TIME * 0.75);
  assert.ok(midFade > 0 && midFade < 1, 'fades out while lifting off');
  assert.equal(robotoAlphaAt(ROBOTO_TOTAL_TIME), 0);

  // orientation matrix: local +Z is the robot's facing direction
  const r = { x: 1, y: 2, z: 3, yaw: Math.PI / 2, pitch: 0, roll: 0, scale: 0.45 };
  const m = robotoModelMatrix(r);
  const origin = applyM4(m, [0, 0, 0]);
  assert.ok(near(origin[0], 1, 1e-6) && near(origin[1], 2, 1e-6) && near(origin[2], 3, 1e-6));
  const fwd = applyM4(m, [0, 0, 1]);
  assert.ok(near(fwd[0] - origin[0], 0.45, 1e-6) && near(fwd[2] - origin[2], 0, 1e-6), 'yaw +π/2 turns local +Z toward +X');
  const down = robotoModelMatrix({ x: 0, y: 0, z: 0, yaw: 0, pitch: Math.PI / 2, roll: 0, scale: 0.45 });
  const df = applyM4(down, [0, 0, 1]);
  assert.ok(near(df[1], -0.45, 1e-6), 'pitch +π/2 points the robot (and punch) downward');
});

// ------------------------------------------------------ mesh + shaders ----
test('buildRoboto mecha mesh (armour, V-fin, shield, punching arm, emissive glow) and ROBOTO_VS/FS shaders', () => {
  const mesh = buildRoboto();
  assert.ok(mesh.count > 1000, 'detailed mecha mesh');
  assert.equal(mesh.positions.length, mesh.count * 3);
  assert.equal(mesh.normals.length, mesh.count * 3);
  assert.equal(mesh.colors.length, mesh.count * 3);
  assert.equal(mesh.parts.length, mesh.count);
  let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let armMinZ = Infinity, armMaxZ = -Infinity, armCount = 0, glowCount = 0, bodyCount = 0;
  const colors = new Set();
  const parts = new Set();
  for (let i = 0; i < mesh.count; i++) {
    const x = mesh.positions[i * 3], y = mesh.positions[i * 3 + 1], z = mesh.positions[i * 3 + 2];
    const nx = mesh.normals[i * 3], ny = mesh.normals[i * 3 + 1], nz = mesh.normals[i * 3 + 2];
    const part = mesh.parts[i];
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    parts.add(part);
    if (part === 1) { armCount++; armMinZ = Math.min(armMinZ, z); armMaxZ = Math.max(armMaxZ, z); }
    if (part === 2) glowCount++;
    if (part === 0) bodyCount++;
    colors.add(`${mesh.colors[i * 3].toFixed(2)},${mesh.colors[i * 3 + 1].toFixed(2)},${mesh.colors[i * 3 + 2].toFixed(2)}`);
    assert.ok(near(Math.hypot(nx, ny, nz), 1, 1e-5), 'unit normal');
    assert.ok(Number.isFinite(x + y + z));
  }
  assert.deepEqual([...parts].sort(), [0, 1, 2], 'body (0), punching arm (1) and emissive glow (2) parts');
  assert.ok(bodyCount > 1000 && armCount > 100 && glowCount > 20);
  assert.ok(minY <= -0.98 && maxY >= 1.25, `tall humanoid robot with feet and V-fin (${minY.toFixed(2)}..${maxY.toFixed(2)})`);
  assert.ok(maxX > 0.65 && minX < -0.72, 'wide shoulders and shield');
  assert.ok(armMaxZ > 1.0, 'big right punching arm reaches forward along local +Z');
  assert.ok(minZ < -0.4, 'backpack + wing binders behind the torso');
  assert.ok(colors.size >= 8, `Gundam-style multicolour armour palette (${colors.size} colours)`);
  assert.ok(colors.has('0.90,0.92,0.95') && colors.has('0.10,0.25,0.78') && colors.has('0.82,0.11,0.12') && colors.has('0.98,0.78,0.10') && colors.has('0.25,0.95,1.00'), 'white/blue/red/yellow/cyan colours present');
  assert.deepEqual(buildRoboto(), mesh, 'deterministic mecha mesh');

  assert.ok(ROBOTO_VS.includes('layout(location = 0) in vec3 aPosition;') && ROBOTO_VS.includes('layout(location = 1) in vec3 aNormal;') && ROBOTO_VS.includes('layout(location = 2) in vec3 aColor;') && ROBOTO_VS.includes('layout(location = 3) in float aPart;'));
  assert.ok(ROBOTO_VS.includes('uniform mat4 uModel;') && ROBOTO_VS.includes('uniform mat4 uViewProj;') && ROBOTO_VS.includes('uniform float uArm;'));
  assert.ok(ROBOTO_VS.includes('if (aPart > 0.5 && aPart < 1.5)') && ROBOTO_VS.includes('p.z += uArm * 0.36;'), 'punching arm slides along +Z with uArm');
  assert.ok(ROBOTO_FS.includes('uniform vec3 uCamPos;') && ROBOTO_FS.includes('uniform float uTime;') && ROBOTO_FS.includes('uniform float uAlpha;') && ROBOTO_FS.includes('uniform float uSeed;'));
  assert.ok(ROBOTO_FS.includes('if (vPart > 1.5)') && ROBOTO_FS.includes('float pulse = 0.85 + 0.15 * sin(uTime * 7.0 + uSeed + vObjPos.y * 5.0);'), 'emissive visor/core/thruster pulse');
  assert.ok(ROBOTO_FS.includes('float fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);') && ROBOTO_FS.includes('float spec = pow(max(dot(N, H), 0.0), 42.0);') && ROBOTO_FS.includes('outColor = vec4(col, uAlpha);'), 'glossy armour lighting + alpha');
  const shaderCheck = fs.readFileSync(path.join(root, 'tests/shader-check.html'), 'utf8');
  assert.ok(shaderCheck.includes('ROBOTO_VS') && shaderCheck.includes('ROBOTO_FS') && shaderCheck.includes("check('roboto-mecha'"), 'shader-check compiles roboto-mecha');
});

// ------------------------------------------------------------- audio --------
test('AudioFx.roboto (servo whine + power hum + thruster whoosh) and AudioFx.robotoPunch (boom + metal clangs + crunch) synthesize safely', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.roboto(), undefined, 'safe no-op without an audio context');
  assert.equal(noCtx.robotoPunch(), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const oscInfo = [];
    const filterInfo = [];
    const param = () => ({
      value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {},
    });
    const ctx = {
      currentTime: 4.0,
      createOscillator() {
        const info = { type: '' };
        oscInfo.push(info);
        return {
          get type() { return info.type; },
          set type(v) { info.type = v; },
          frequency: param(),
          connect() {},
          start() { started.push('osc'); },
          stop() {},
        };
      },
      createBufferSource() {
        return { buffer: null, connect() {}, start() { started.push('noise'); }, stop() {} };
      },
      createBiquadFilter() {
        const info = { type: '' };
        filterInfo.push(info);
        return {
          get type() { return info.type; },
          set type(v) { info.type = v; },
          Q: param(),
          frequency: param(),
          connect() {},
        };
      },
      createGain() {
        return { gain: param(), connect() {} };
      },
    };
    const fx = new AudioFx();
    fx.ctx = ctx;
    fx.master = { connect() {} };
    fx.noiseBuffer = withNoise ? {} : null;
    fx.muted = false;
    return { fx, started, oscInfo, filterInfo };
  }

  const s = makeStub(true);
  s.fx.roboto();
  assert.equal(s.started.filter((k) => k === 'osc').length, 2, 'servo whine + power hum');
  assert.equal(s.started.filter((k) => k === 'noise').length, 1, 'one thruster whoosh');
  assert.equal(s.oscInfo[0].type, 'sawtooth', 'servo is sawtooth');
  assert.equal(s.oscInfo[1].type, 'triangle', 'power hum is triangle');
  assert.ok(s.filterInfo.some((f) => f.type === 'bandpass'), 'band-passed servo/whoosh');

  const before = s.started.length;
  s.fx.robotoPunch();
  const pOsc = s.started.slice(before).filter((k) => k === 'osc').length;
  const pNoise = s.started.slice(before).filter((k) => k === 'noise').length;
  assert.equal(pOsc, 3, 'boom + two metallic clang partials');
  assert.equal(pNoise, 1, 'one crunch burst');
  assert.equal(s.oscInfo[s.oscInfo.length - 3].type, 'sine', 'sub-bass boom is sine');
  assert.ok(s.oscInfo.slice(-2).every((o) => o.type === 'triangle'), 'metal clangs are triangle');
  assert.ok(s.filterInfo.some((f) => f.type === 'lowpass'), 'low-passed crunch');

  const s2 = makeStub(false);
  s2.fx.roboto();
  s2.fx.robotoPunch();
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no noise voices without a noise buffer');
  assert.equal(s2.started.filter((k) => k === 'osc').length, 5, 'all oscillator voices still scheduled');

  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.roboto();
  s3.fx.robotoPunch();
  assert.equal(s3.started.length, 0, 'muted = silent');

  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.roboto(), undefined);
  assert.equal(s4.fx.robotoPunch(), undefined);
});

// --------------------------------------------------------- planet punch -----
test('firing at a planet: a Gundam-like robot spawns, dashes in, winds up and punches the planet so it explodes (+100), then lifts off and fades', () => {
  const { game, effects, audio, debris, explosions } = makeGame(911);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.9, 0.24);
  const B = addPlanet(game, 1.5, 1.7, -2.5, 0.2);
  game.update(DT, CTX);
  const particlesBefore = effects.particles.length;
  game.setWeapon('roboto');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'roboto');
  assert.equal(info.name, 'Roboto');
  assert.equal(info.ammo, 1);

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'roboto');
  assert.equal(res.hit, true);
  assert.equal(res.target, A);
  assert.equal(res.targetKind, 'planet');
  assert.equal(audio.robotoCalls, 1, 'mecha spawn / power-up sound');
  assert.equal(audio.shoots, 0);
  assert.equal(game.weapon.type, 'blaster', 'one-shot weapon reverts to the blaster');
  assert.equal(game.robotos.length, 1);
  const robot = res.robot;
  assert.equal(robot.target, A);
  assert.equal(robot.targetKind, 'planet');
  assert.equal(robot.age, 0);
  assert.equal(robot.phase, 'spawn');
  assert.equal(robot.impactDone, false);
  assert.equal(robot.targetHit, false);
  assert.equal(robot.scale, 0.01);
  assert.equal(robot.alpha, 0);
  assert.equal(robot.armPose, 0);
  assert.equal(robot.radius, 0.24);
  // Enters from the player's left or right side (never in front): lateral
  // offset = entrySide * entrySideDistance, slightly ahead and below eye level.
  assert.ok(robot.entrySide === -1 || robot.entrySide === 1, 'enters from the player\'s left (-1) or right (+1) side');
  assert.ok(robot.entrySideDistance >= ROBOTO_ENTRY_SIDE_MIN && robot.entrySideDistance <= ROBOTO_ENTRY_SIDE_MAX, 'side-entry distance in range');
  assert.ok(near(robot.spawnX, HEAD[0] + robot.entrySide * robot.entrySideDistance, 1e-9), 'spawn X is to the player\'s left/right side');
  assert.ok(near(robot.spawnY, HEAD[1] - ROBOTO_ENTRY_DROP, 1e-9), 'spawns at eye level minus the entry drop');
  assert.ok(near(robot.spawnZ, HEAD[2] - ROBOTO_ENTRY_FORWARD, 1e-9), 'spawns slightly ahead of the player');
  assert.ok(Math.abs(robot.spawnX - HEAD[0]) >= ROBOTO_ENTRY_SIDE_MIN - 1e-9, 'well out to the side, not in front of the player');
  const spawnDist = dist([robot.spawnX, robot.spawnY, robot.spawnZ], HEAD);
  assert.ok(spawnDist > 1.0 && spawnDist < 1.6, `robot enters from the side (${spawnDist.toFixed(2)} m from the player)`);
  assert.ok(robot.spawnZ > -1.9, 'spawns between player and target');
  assert.equal(A.hp, PLANET_HP);
  assert.equal(game.score, 0);

  // already punching: firing again does not stack a duplicate robot
  game.setWeapon('roboto');
  const again = game.fire(RAY, 'test');
  assert.equal(again.hit, true);
  assert.equal(again.alreadyPunching, true);
  assert.equal(game.robotos.length, 1);
  assert.equal(game.weapon.type, 'blaster');
  assert.equal(audio.robotoCalls, 2);

  // spawn pop-in
  for (let i = 0; i < 24; i++) { game.update(DT, CTX); effects.update(DT); }
  assert.ok(robot.age > 0.19 && robot.age < 0.21);
  assert.equal(robot.phase, 'spawn');
  assert.ok(robot.scale > ROBOTO_SCALE * 0.8 && robot.scale < ROBOTO_SCALE * 1.25, 'robot pops in with a scale overshoot');
  assert.equal(robot.alpha, 1);
  assert.ok(near(robot.x, robot.spawnX, 1e-9) && near(robot.z, robot.spawnZ, 1e-9), 'stays at the spawn point during the pop-in');

  // dash: moves toward the planet, winding the punch arm back
  while (robot.age < ROBOTO_SPAWN_TIME + ROBOTO_DASH_TIME * 0.5) { game.update(DT, CTX); effects.update(DT); }
  assert.equal(robot.phase, 'dash');
  assert.ok(robot.armPose < -0.05, `punch arm winds back (${robot.armPose.toFixed(2)})`);
  assert.ok(near(robot.scale, ROBOTO_SCALE, 1e-9), 'full robot size after spawn');
  const dToA = dist([robot.x, robot.y, robot.z], [A.x, A.y, A.z]);
  assert.ok(dToA < 2.0, `robot has dashed toward the planet (${dToA.toFixed(2)} m away)`);
  assert.equal(A.hp, PLANET_HP);
  assert.equal(game.score, 0);

  // punch wind-up just before impact: arm is thrusting forward, target still intact
  while (robot.age < ROBOTO_IMPACT_AGE - 0.02) { game.update(DT, CTX); effects.update(DT); }
  assert.equal(robot.phase, 'punch');
  assert.equal(robot.impactDone, false);
  assert.ok(robot.armPose > 0.6 && robot.armPose < 1, `arm thrusting forward (${robot.armPose.toFixed(2)})`);
  assert.equal(game.planets.includes(A), true, 'planet still alive just before impact');
  assert.equal(game.score, 0);
  assert.equal(debris.calls.length, 0);

  // IMPACT: giant punch lands and the planet explodes
  while (!robot.impactDone) { game.update(DT, CTX); effects.update(DT); }
  assert.ok(robot.age >= ROBOTO_IMPACT_AGE && robot.age < ROBOTO_IMPACT_AGE + 0.05);
  assert.equal(robot.impactDone, true);
  assert.equal(robot.targetHit, true);
  assert.equal(robot.phase, 'punch');
  assert.ok(near(robot.armPose, 1, 1e-9), 'punch arm fully extended at impact');
  assert.ok(robot.contact && robot.contact.length === 3, 'impact contact point recorded');
  assert.equal(game.planets.includes(A), false, 'punched planet exploded');
  assert.equal(game.score, PLANET_SCORE, '+100 for the planet');
  assert.equal(game.destroyed, 1);
  assert.equal(debris.calls.length, 1, 'normal planet Voronoi debris spawned');
  assert.equal(explosions.calls.length, 1, 'normal fireball explosion spawned');
  assert.equal(audio.explosions, 1, 'explosion sound played');
  assert.equal(audio.robotoPunchCalls, 1, 'heavy robot punch impact sound played');
  assert.ok(effects.particles.length > particlesBefore + 20, 'gold/blue punch bursts + explosion particles');
  assert.equal(game.robotos.length, 1, 'robot stays for its heroic recover / lift-off');
  assert.equal(B.hp, PLANET_HP, 'other planet untouched');
  assert.equal(game.planets.includes(B), true);

  // recover: holds the punch, then retracts arm and lifts off/fades
  const yAtImpact = robot.y;
  while (robot.age < ROBOTO_PUNCH_END + 0.15) { game.update(DT, CTX); effects.update(DT); }
  assert.equal(robot.phase, 'recover');
  assert.equal(robot.impactDone, true);
  assert.ok(robot.armPose < 1 && robot.armPose > 0, 'arm starts retracting');
  assert.ok(robot.y > yAtImpact + 0.005, 'robot starts lifting off');
  assert.equal(game.score, PLANET_SCORE, 'no extra score during recovery');
  assert.equal(debris.calls.length, 1);
  assert.equal(explosions.calls.length, 1);
  const lateAge = ROBOTO_PUNCH_END + ROBOTO_RECOVER_TIME * 0.8;
  while (robot.age < lateAge) { game.update(DT, CTX); effects.update(DT); }
  assert.ok(robot.alpha > 0 && robot.alpha < 1, `robot fades while lifting off (alpha ${robot.alpha.toFixed(2)})`);
  assert.ok(robot.y > yAtImpact + 0.3, 'lifted well clear');
  assert.equal(game.robotos.length, 1);
  while (game.robotos.length > 0 && robot.age < ROBOTO_TOTAL_TIME + 0.1) { game.update(DT, CTX); effects.update(DT); }
  assert.equal(game.robotos.length, 0, 'robot removed after the full 1.53 s sequence');
  assert.equal(game.score, PLANET_SCORE);
  assert.equal(debris.calls.length, 1);
  assert.equal(explosions.calls.length, 1);
  assert.equal(audio.robotoPunchCalls, 1);

  // a missed shot (no planet targeted) wastes the ammo and spawns no robot
  game.reset();
  game.setStars([]);
  game.setWeapon('roboto');
  const miss = game.fire(RAY, 'test');
  assert.equal(miss.hit, false);
  assert.equal(miss.target, null);
  assert.equal(miss.targetKind, null);
  assert.equal(miss.weapon, 'roboto');
  assert.equal(game.weapon.type, 'blaster', 'wasted ammo: reverts to the blaster');
  assert.equal(game.weapon.ammo, Infinity);
  assert.equal(game.robotos.length, 0, 'no robot spawns without a targeted planet');
  assert.equal(audio.robotoCalls, 3, 'mecha sound on every shot');
  assert.equal(game.score, 0);

  // target destroyed by something else mid-flight: the robot punches empty air
  game.reset();
  game.setStars([]);
  const C = addPlanet(game, 0, 1.6, -1.9, 0.24);
  game.setWeapon('roboto');
  const resC = game.fire(RAY, 'test');
  const robotC = resC.robot;
  game.removePlanet(C); // target vanishes before impact
  while (game.robotos.length > 0 && robotC.age < ROBOTO_TOTAL_TIME + 0.1) { game.update(DT, CTX); effects.update(DT); }
  assert.equal(robotC.impactDone, true);
  assert.equal(robotC.targetHit, false, 'no target destroyed');
  assert.equal(game.score, 0, 'no score for punching empty air');
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(game.robotos.length, 0);
});

// ------------------------------------------------------- planet-only targets --
test('Roboto enters from either the player\'s left or right side; spaceships are not targets and waste the ammo', () => {
  // Fire at a planet across several seeds: both left (-1) and right (+1) entries occur.
  const sides = new Set();
  for (let seed = 1; seed <= 20 && sides.size < 2; seed++) {
    const { game } = makeGame(900 + seed);
    game.reset();
    game.setStars([]);
    addPlanet(game, 0, 1.6, -1.9, 0.24);
    game.setWeapon('roboto');
    const r = game.fire(RAY, 'test');
    assert.equal(r.hit, true);
    assert.ok(r.robot && (r.robot.entrySide === -1 || r.robot.entrySide === 1), 'valid entry side');
    assert.ok(r.robot.spawnX < 0 || r.robot.entrySide === 1, 'left entry has negative X offset');
    assert.ok(r.robot.spawnX > 0 || r.robot.entrySide === -1, 'right entry has positive X offset');
    sides.add(r.robot.entrySide);
  }
  assert.equal(sides.size, 2, 'Roboto can enter from either the player\'s left or right side');

  // Spaceship only on the aim ray: no planet targeted → ammo is wasted, no robot.
  const { game, audio, debris, explosions } = makeGame(912);
  game.reset();
  game.setStars([]);
  const ship = addShip(game, 0, 1.6, -0.8);
  ship.speed = 0.25;
  ship.dx = 0; ship.dy = 0; ship.dz = -1;
  ship.startX = 0; ship.startY = 1.6; ship.startZ = -0.8;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  game.update(DT, CTX);
  game.update(DT, CTX);
  game.setWeapon('roboto');
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.hit, false, 'no planet targeted — spaceship is ignored');
  assert.equal(res.target, null);
  assert.equal(res.targetKind, null);
  assert.equal(res.weapon, 'roboto');
  assert.equal(game.weapon.type, 'blaster', 'the ammo is wasted and the weapon reverts to blaster');
  assert.equal(game.weapon.ammo, Infinity);
  assert.equal(audio.robotoCalls, 1, 'launch sound still plays on the wasted shot');
  assert.equal(audio.shoots, 0);
  assert.equal(game.robotos.length, 0, 'no robot enters the scene without a planet target');
  assert.equal(game.ships.includes(ship), true, 'spaceship is not attacked');
  assert.equal(game.shipsDestroyed, 0);
  assert.equal(ship.hp, 1);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(debris.shipCalls.length, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(audio.robotoPunchCalls, 0, 'no punch without a planet');
  // let the ship keep flying; nothing punches it and no robot ever appears
  for (let i = 0; i < 240; i++) game.update(DT, CTX);
  assert.equal(game.robotos.length, 0, 'still no robot');
  assert.equal(game.ships.includes(ship), true, 'ship survives untouched');
  assert.equal(game.score, 0);
  assert.equal(game.shipsDestroyed, 0);
});

// -------------------------------------------------------------- wiring ------
test('wiring: scene builds the Roboto mecha + draw pass, main passes robotos to both views, landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildRoboto') && scene.includes('const roboto = buildRoboto();') && scene.includes('this.robotoMesh ='), 'Roboto mesh built in the renderer');
  assert.ok(scene.includes("createProgram(gl, ROBOTO_VS, ROBOTO_FS, 'roboto-mecha')") && scene.includes('this.robotoProg'), 'Roboto shader program compiled');
  assert.ok(scene.includes('robotoModelMatrix') && scene.includes("rp.u('uArm')") && scene.includes("rp.u('uAlpha')") && scene.includes("rp.u('uSeed')") && scene.includes("rp.u('uViewProj')") && scene.includes("rp.u('uTime')"), 'robot draw pass uniforms + model matrix');
  assert.ok(scene.includes('robotos,') && scene.includes('robotos && robotos.length > 0 && this.robotoMesh'), 'renderView accepts and draws robotos');

  const main = read('src/main.js');
  assert.equal((main.match(/robotos: game\.robotos/g) || []).length, 2, 'both render views receive game.robotos');

  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'roboto') return this.fireRoboto(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('fireRoboto(o, d, p0, def, sourceId) {') && game.includes('robotoImpact(r, cx, cy, cz, radius, alive) {') && game.includes('updateRobotos(dt) {'), 'Roboto methods exist');
  assert.ok(game.includes('this.updateRobotos(dt);') && game.includes('this.robotos.length = 0;') && game.includes('this.robotos = []'), 'update + fields + reset');
  assert.ok(game.includes('robotoPhaseAt(r.age)') && game.includes('ROBOTO_SCALE * robotoSpawnScaleAt(r.age)') && game.includes('robotoArmPoseAt(r.age)') && game.includes('robotoRecoverLiftAt(r.age)') && game.includes('robotoAlphaAt(r.age)'), 'timeline helpers wired into update');
  assert.ok(game.includes("roboto: {\n    name: 'Roboto',") || /roboto:\s*\{\s*name: 'Roboto'/.test(game), 'weapon definition');
  assert.ok(game.includes("{ type: 'roboto', weight: 1 }"), 'powerup entry');
  assert.ok(game.includes('const dir = [-nx, -ny, -nz];') && game.includes('this.destroyPlanet(target, pos, dir, {') && game.includes('fireballSize: 1.35 + radius * 1.5,'), 'impact destroys the planet with normal explosion payload');
  const robotoSection = game.slice(game.indexOf('fireRoboto(o, d, p0, def, sourceId) {'), game.indexOf('// ----------------------------------------------------------- Cube World ---'));
  assert.ok(!robotoSection.includes('destroyShip') && !robotoSection.includes('raycastShip'), 'Roboto never targets or punches spaceships');
  assert.ok(game.includes('const entrySide = rng.sign();') && game.includes('ROBOTO_ENTRY_SIDE_MIN') && game.includes('ROBOTO_ENTRY_SIDE_MAX') && game.includes('ROBOTO_ENTRY_FORWARD') && game.includes('ROBOTO_ENTRY_DROP') && game.includes('entrySide,'), 'Roboto enters from the player\'s left or right side (random side, stored on the robot)');

  const audio = read('src/audio.js');
  assert.ok(audio.includes("roboto: 'audio/voice/roboto.wav'"), 'voice line mapping');
  assert.ok(audio.includes('roboto() {') && audio.includes('robotoPunch() {'), 'synth methods');
  const shaders = read('src/shaders.js');
  assert.ok(shaders.includes('export const ROBOTO_VS') && shaders.includes('export const ROBOTO_FS'));

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 41 powerups');
  assert.ok(html.includes('a Roboto robot that enters from your left or right side, rockets to the target planet and punches it so it explodes'), 'landing copy describes Roboto entering from the side');
  assert.ok(html.includes('a Roboto mecha that enters from your side and punches a target planet so it explodes'), 'feature card mentions Roboto side entry');

  const readme = read('README.md');
  assert.ok(readme.includes('**Roboto**') && readme.includes('ROBOTO_SPAWN_TIME') && readme.includes('ROBOTO_IMPACT_AGE') && readme.includes('ROBOTO_ARM_EXTEND') && readme.includes('ROBOTO_ENTRY_SIDE_MIN') && readme.includes('buildRoboto') && readme.includes('ROBOTO_VS') && readme.includes('Gundam') && readme.includes('Transformers') && readme.includes('punches') && readme.includes('wasted'), 'README documents Roboto (side entry + planet-only wasted ammo)');
  assert.ok(read('package.json').includes('node tests/roboto.test.mjs'), 'test script runs the Roboto tests');
});

console.log(`\n${passed} Roboto tests passed.`);
