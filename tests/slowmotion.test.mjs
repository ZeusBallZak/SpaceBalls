// Slow Motion weapon tests: `node tests/slowmotion.test.mjs`
// A harmless time-dilation field: firing it sets the global simulation
// `timeScale` variable to 0.1 (10x slower time) for 20 seconds of real time.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP } from '../src/game.js';
import { Effects } from '../src/effects.js';
import {
  SLOW_MOTION_COLOR,
  SLOW_MOTION_DURATION,
  SLOW_MOTION_FACTOR,
  SLOW_MOTION_SCALE,
  slowMotionTimeScaleAt,
} from '../src/slowmotion.js';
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
  const audio = {
    slowMotionCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    slowMotion() { this.slowMotionCalls++; },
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

// ---------------------------------------------------------------- weapon ----
test('Slow Motion is a 1-ammo clockwork-teal 20-second time-scale weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.slowmotion;
  assert.ok(def, 'WEAPONS.slowmotion exists');
  assert.equal(def.name, 'Slow Motion');
  assert.equal(def.ammo, 1, 'one 20 s slow-motion field per crystal');
  assert.equal(def.cooldown, 2.0);
  assert.equal(def.duration, SLOW_MOTION_DURATION);
  assert.equal(def.timeScale, SLOW_MOTION_SCALE);
  assert.equal(def.factor, SLOW_MOTION_FACTOR);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], SLOW_MOTION_COLOR[i], `crystal colour component ${i}`);
  assert.equal(SLOW_MOTION_DURATION, 20.0, 'time is 10x slower for 20 seconds');
  assert.equal(SLOW_MOTION_FACTOR, 10, '10x slower');
  assert.equal(SLOW_MOTION_SCALE, 0.1, 'timeScale variable value is 0.1');
  assert.ok(SLOW_MOTION_COLOR[1] > 0.5 && SLOW_MOTION_COLOR[0] < 0.25 && SLOW_MOTION_COLOR[2] > 0.4, 'clockwork-teal crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'slowmotion') continue;
    const same = w.color.every((v, i) => Math.abs(v - SLOW_MOTION_COLOR[i]) < 1e-9);
    assert.ok(!same, `Slow Motion colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('slowmotion') > order.indexOf('ooocolors'), 'Slow Motion comes after Ooo the colors');
  assert.ok(order.indexOf('slowmotion') < order.indexOf('annihilator'), 'Slow Motion comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('slowmotion'), 'Slow Motion crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  const N = 12300;
  for (let i = 0; i < N; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/${N})`);
  assert.ok(Math.abs(picks.slowmotion / N - 1 / 155) < 0.02, `Slow Motion pick rate ~1/155 (${picks.slowmotion}/${N})`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'slowmotion' && guard < 150);
  assert.equal(game.weapon.type, 'slowmotion', 'cycleWeapon reaches Slow Motion');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'annihilator', 'next weapon after Slow Motion is the annihilator');
  assert.equal(game.cycleWeapon(-1), 'slowmotion');
  assert.equal(game.cycleWeapon(-1), 'ooocolors', 'previous weapon before Slow Motion is Ooo the colors');

  assert.equal(VOICE_LINES.slowmotion, 'audio/voice/slowmotion.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.slowmotion)), 'slowmotion.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.slowMotion, 'function', 'AudioFx.slowMotion() exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"slowmotion"') && script.includes('Slow motion!'), 'voice generation script includes Slow Motion');
});

// -------------------------------------------------------------- helpers -----
test('slowMotionTimeScaleAt: 0.1 while age is inside [0, 20 s), normal scale 1 at/after 20 s', () => {
  assert.equal(slowMotionTimeScaleAt(-1), 1);
  assert.equal(slowMotionTimeScaleAt(0), 0.1);
  assert.equal(slowMotionTimeScaleAt(0.5), 0.1);
  assert.equal(slowMotionTimeScaleAt(10), 0.1);
  assert.ok(near(slowMotionTimeScaleAt(19.999), 0.1, 1e-12));
  assert.equal(slowMotionTimeScaleAt(20), 1, 'back to normal at exactly 20 s');
  assert.equal(slowMotionTimeScaleAt(25), 1);
  assert.equal(slowMotionTimeScaleAt(5, 10, 0.25), 0.25, 'custom duration/scale supported');
  assert.equal(slowMotionTimeScaleAt(10, 10, 0.25), 1);
});

// ------------------------------------------------------------- audio --------
test('AudioFx.slowMotion (descending sawtooth + triangle glides + falling band-passed whoosh) synthesizes safely', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.slowMotion(), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const oscTypes = [];
    const filterTypes = [];
    const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
    const ctx = {
      currentTime: 4.0,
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
  s.fx.slowMotion();
  assert.equal(s.started.filter((k) => k === 'osc').length, 2, 'two descending glide oscillators');
  assert.equal(s.started.filter((k) => k === 'noise').length, 1, 'one falling whoosh noise');
  const types = s.oscTypes.map((o) => o.type);
  assert.ok(types.includes('sawtooth') && types.includes('triangle'), 'sawtooth + triangle time-warp voices');
  assert.ok(s.filterTypes.some((f) => f.type === 'bandpass'), 'band-passed whoosh');

  const s2 = makeStub(false);
  s2.fx.slowMotion();
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no noise voices without a noise buffer');
  assert.equal(s2.started.filter((k) => k === 'osc').length, 2);

  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.slowMotion();
  assert.equal(s3.started.length, 0, 'muted = silent');

  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.slowMotion(), undefined, 'errors swallowed');
});

// --------------------------------------------------------- full game --------
test('firing Slow Motion sets timeScale = 0.1 for 20 real seconds (10x slower world), restarts, expires and resets cleanly', () => {
  const { game, audio, effects, debris, explosions } = makeGame(931);
  game.reset();
  game.setStars([]);
  assert.equal(game.timeScale, 1, 'normal time scale by default');
  assert.equal(game.slowMotion, null);
  const A = addPlanet(game, 0, 1.6, -1.9, 0.24);
  const spinSpeed = A.spinSpeed;
  const particlesBefore = effects.particles.length;
  game.setWeapon('slowmotion');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'slowmotion');
  assert.equal(info.name, 'Slow Motion');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 1);

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'slowmotion');
  assert.equal(res.timeScale, 0.1, 'result reports the 0.1 time scale');
  assert.equal(res.duration, 20, 'result reports the 20 s duration');
  assert.equal(audio.slowMotionCalls, 1, 'time-warp sweep sound plays');
  assert.equal(audio.shoots, 0, 'not the blaster');
  assert.equal(game.weapon.type, 'blaster', 'one-shot weapon reverts to the blaster');
  assert.equal(game.weapon.ammo, Infinity);
  assert.equal(game.timeScale, 0.1, 'GLOBAL timeScale variable set to 0.1');
  assert.ok(game.slowMotion, 'slow-motion state created');
  assert.equal(game.slowMotion.age, 0);
  assert.equal(game.slowMotion.duration, 20);
  assert.equal(game.slowMotion.timeScale, 0.1);
  assert.ok(effects.particles.length > particlesBefore, 'teal time-warp burst');
  // harmless
  assert.equal(A.hp, PLANET_HP);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);

  // 1 real second (120 frames at 1/120 s) → simulation advances only 0.1 s
  const spin0 = A.spin;
  const time0 = game.time;
  for (let i = 0; i < 120; i++) game.update(DT, CTX);
  assert.ok(near(game.time - time0, 0.1, 1e-9), `world time advances 0.1 s per real second (got ${(game.time - time0).toFixed(4)})`);
  assert.ok(near(A.spin - spin0, spinSpeed * 0.1, 1e-9), 'planet spin runs 10x slower');
  assert.ok(game.slowMotion && near(game.slowMotion.age, 1, 1e-9), 'slow-motion timer counts REAL seconds');
  assert.equal(game.timeScale, 0.1);
  assert.equal(game.planets.includes(A), true);

  // run the remaining 19 real seconds: effect ends after ~20 real seconds and timeScale returns to 1
  let frames = 0;
  while (game.slowMotion && frames < 5000) {
    game.update(DT, CTX);
    frames++;
    if (game.slowMotion) assert.equal(game.timeScale, 0.1, 'time stays 10x slower until the 20 s timer ends');
  }
  const endedReal = 1 + frames * DT;
  assert.ok(endedReal >= 20 - 1e-6 && endedReal < 20 + 2 * DT + 1e-9, `effect lasted 20 real seconds (${endedReal.toFixed(4)} s)`);
  assert.equal(game.slowMotion, null, 'slow-motion state cleared at 20 s');
  assert.equal(game.timeScale, 1, 'timeScale restored to 1 at 20 s');
  assert.ok(Math.abs(game.time - time0 - 2.0) < 0.02, `only ~2 s of world time elapsed during 20 real seconds (${(game.time - time0).toFixed(3)} s)`);
  assert.equal(game.planets.includes(A), true, 'planet unharmed after the field ends');
  assert.equal(game.score, 0);

  // normal speed is restored after expiry: 1 real second advances 1 s and full planet spin
  const spin1 = A.spin;
  const time1 = game.time;
  for (let i = 0; i < 120; i++) game.update(DT, CTX);
  assert.ok(near(game.time - time1, 1, 1e-9), 'normal time speed restored');
  assert.ok(near(A.spin - spin1, spinSpeed, 1e-9), 'planet spin back to normal speed');

  // the timeScale variable itself directly controls simulation speed
  game.timeScale = 0.25;
  const timeManual = game.time;
  game.update(1, CTX);
  assert.ok(near(game.time - timeManual, 0.25, 1e-9), 'setting game.timeScale changes simulation dt directly');
  game.timeScale = 1;

  // firing again restarts the full 20 s timer with timeScale 0.1
  game.reset();
  game.setStars([]);
  const B = addPlanet(game, 0, 1.6, -1.9, 0.24);
  game.setWeapon('slowmotion');
  game.fire(RAY, 'test');
  for (let i = 0; i < 120 * 19; i++) game.update(DT, CTX); // 19 real seconds
  assert.ok(game.slowMotion && game.slowMotion.age > 18.99 && game.slowMotion.age < 19.01);
  assert.equal(game.timeScale, 0.1);
  game.setWeapon('slowmotion');
  const r2 = game.fire(RAY, 'test');
  assert.equal(r2.weapon, 'slowmotion');
  assert.equal(r2.timeScale, 0.1);
  assert.equal(game.slowMotion.age, 0, 're-firing restarts the 20 s timer');
  assert.equal(game.timeScale, 0.1);
  for (let i = 0; i < 240; i++) game.update(DT, CTX); // 2 real seconds after restart
  assert.ok(game.slowMotion && Math.abs(game.slowMotion.age - 2) < 1e-9, 'restarted field is still active after 2 s');
  assert.equal(game.timeScale, 0.1);
  assert.equal(game.planets.includes(B), true);
  assert.equal(game.score, 0);

  // reset clears an active Slow Motion field and restores normal time
  game.reset();
  assert.equal(game.slowMotion, null, 'reset clears slow motion');
  assert.equal(game.timeScale, 1, 'reset restores timeScale = 1');
});

// -------------------------------------------------------------- wiring ------
test('wiring: game scales dt by timeScale + real-time 20 s timer, main scales world updates + render clock, landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'slowmotion') return this.fireSlowMotion(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('fireSlowMotion(o, d, p0, def, sourceId) {') && game.includes('updateSlowMotion(realDt) {'), 'Slow Motion methods');
  assert.ok(game.includes('this.updateSlowMotion(realDt);') && game.includes('const dt = realDt * this.timeScale;'), 'update slows simulation dt with the timeScale variable');
  assert.ok(game.includes('this.timeScale = 1; // GLOBAL simulation time scale') && game.includes('this.timeScale = scale;') && game.includes('this.timeScale = 1;'), 'timeScale field + set/reset');
  assert.ok(game.includes("slowmotion: {\n    name: 'Slow Motion',") || /slowmotion:\s*\{\s*name: 'Slow Motion'/.test(game), 'weapon definition');
  assert.ok(game.includes("{ type: 'slowmotion', weight: 1 }"), 'powerup entry');
  assert.ok(game.includes('this.slowMotion = null;'), 'slowMotion state field reset/init');
  assert.ok(game.includes("from './slowmotion.js'") && game.includes('SLOW_MOTION_SCALE') && game.includes('SLOW_MOTION_DURATION'), 'imports slowmotion constants');

  const main = read('src/main.js');
  assert.equal((main.match(/const worldDt = dt \* game\.timeScale;/g) || []).length, 2, 'both XR and desktop loops scale world effects by game.timeScale');
  assert.equal((main.match(/app\.worldTime \+= worldDt;/g) || []).length, 2, 'both loops advance the scaled world clock');
  assert.equal((main.match(/renderTime: app\.worldTime/g) || []).length, 2, 'game.update receives the scaled render time in both views');
  assert.equal((main.match(/time: app\.worldTime/g) || []).length, 2, 'renderView receives the scaled visual clock in both views');
  assert.ok(main.includes('worldTime: 0,') && main.includes('app.worldTime = 0;'), 'world clock field + reset');

  const audio = read('src/audio.js');
  assert.ok(audio.includes('slowMotion() {') && audio.includes("slowmotion: 'audio/voice/slowmotion.wav'"), 'audio synth + voice line');

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 41 powerups');
  assert.ok(html.includes('a Slow Motion field that makes time 10x slower for 20 seconds'), 'landing copy describes Slow Motion');
  assert.ok(html.includes('a Slow Motion field that slows time 10x for 20 seconds'), 'feature card mentions Slow Motion');

  const readme = read('README.md');
  assert.ok(readme.includes('**Slow Motion**') && readme.includes('SLOW_MOTION_SCALE = 0.1') && readme.includes('SLOW_MOTION_DURATION = 20.0') && readme.includes('timeScale') && readme.includes('10x slower'), 'README documents Slow Motion + the timeScale variable');
  assert.ok(read('package.json').includes('node tests/slowmotion.test.mjs'), 'test script runs the Slow Motion tests');
});

console.log(`\n${passed} Slow Motion tests passed.`);
