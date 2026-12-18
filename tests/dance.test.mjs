// Dance weapon tests: `node tests/dance.test.mjs`
// Harmless party weapon: plays a little synth drum & bass melody and makes
// every planet in the room bounce up and down (with a playful rock) to the
// beat for 8 s at 174 BPM.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { SHIP_SCORE } from '../src/ships.js';
import {
  DANCE_COLOR,
  DANCE_BPM,
  DANCE_BEAT,
  DANCE_DURATION,
  DANCE_FADE_IN,
  DANCE_FADE_OUT,
  DANCE_HOP_HEIGHT,
  DANCE_SWAY,
  danceIntensityAt,
  danceBeatPhase,
  danceHop,
  danceHopOffset,
  danceRollAngle,
} from '../src/dance.js';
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
    danceCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    dance() { this.danceCalls++; },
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
  ship.x = x; ship.y = y; ship.z = z;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.fx = 0; ship.fy = 0; ship.fz = -1;
  ship.speed = 0; ship.travelled = 0;
  return ship;
}

// ---------------------------------------------------------------- weapon ----
test('Dance is a 1-ammo club-magenta party weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.dance;
  assert.ok(def, 'WEAPONS.dance exists');
  assert.equal(def.name, 'Dance');
  assert.equal(def.ammo, 1, 'one dance party per crystal');
  assert.equal(def.cooldown, 1.5);
  assert.equal(def.duration, DANCE_DURATION);
  assert.equal(def.bpm, DANCE_BPM);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], DANCE_COLOR[i], `crystal colour component ${i}`);
  assert.equal(DANCE_BPM, 174);
  assert.ok(near(DANCE_BEAT, 60 / 174, 1e-12), 'beat = 60 / 174 s');
  assert.equal(DANCE_DURATION, 8);
  assert.equal(DANCE_FADE_IN, 0.6);
  assert.equal(DANCE_FADE_OUT, 1.2);
  assert.equal(DANCE_HOP_HEIGHT, 0.16);
  assert.equal(DANCE_SWAY, 0.16);
  assert.ok(DANCE_COLOR[0] > 0.9 && DANCE_COLOR[1] < 0.2 && DANCE_COLOR[2] > 0.7, 'club-magenta crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'dance') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Dance colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('dance') > order.indexOf('spin'), 'Dance comes after Spin');
  assert.ok(order.indexOf('dance') < order.indexOf('ascension'), 'Dance comes before Ascension');
  assert.ok(order.indexOf('ascension') < order.indexOf('annihilator'), 'Ascension comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('dance'), 'Dance crystal can spawn');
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
  assert.ok(Math.abs(picks.dance / 9000 - 1 / 155) < 0.02, `Dance pick rate ~1/155 (${picks.dance}/9000)`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'dance' && guard < 150);
  assert.equal(game.weapon.type, 'dance', 'cycleWeapon reaches Dance');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'ascension', 'next weapon after Dance is Ascension');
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

  assert.equal(VOICE_LINES.dance, 'audio/voice/dance.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.dance)), 'dance.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.dance, 'function', 'AudioFx.dance() exists');
});

// ------------------------------------------------------- timing helpers -----
test('dance timing: intensity fade in/hold/out, 174 BPM beat phase, parabolic hop 0→1→0 and rocking sway', () => {
  // intensity: 0 at start, ramps in over 0.6 s, holds at 1, ramps out over last 1.2 s
  assert.equal(danceIntensityAt(0), 0);
  assert.equal(danceIntensityAt(-1), 0);
  assert.equal(danceIntensityAt(0.3), 0.5, 'half-way through the fade-in');
  assert.equal(danceIntensityAt(DANCE_FADE_IN), 1);
  assert.equal(danceIntensityAt(1), 1);
  assert.equal(danceIntensityAt(4), 1);
  assert.equal(danceIntensityAt(DANCE_DURATION - DANCE_FADE_OUT), 1);
  assert.ok(near(danceIntensityAt(DANCE_DURATION - DANCE_FADE_OUT / 2), 0.5, 1e-9), 'half-way through the fade-out');
  assert.equal(danceIntensityAt(DANCE_DURATION), 0);
  assert.equal(danceIntensityAt(DANCE_DURATION + 1), 0);
  let prevI = 0;
  for (let t = 0.02; t <= DANCE_FADE_IN; t += 0.02) { const v = danceIntensityAt(t); assert.ok(v >= prevI, 'monotonic fade-in'); prevI = v; }
  prevI = 1;
  for (let t = DANCE_DURATION - DANCE_FADE_OUT; t <= DANCE_DURATION; t += 0.02) { const v = danceIntensityAt(t); assert.ok(v <= prevI + 1e-12, 'monotonic fade-out'); prevI = v; }

  // beat phase: 0 right on the beat, 0.5 half a beat later, wraps every beat
  assert.ok(near(danceBeatPhase(0), 0, 1e-12));
  assert.ok(near(danceBeatPhase(DANCE_BEAT * 0.5), 0.5, 1e-12));
  assert.ok(near(danceBeatPhase(DANCE_BEAT * 0.999), 0.999, 1e-9));
  assert.ok(near(danceBeatPhase(DANCE_BEAT), 0, 1e-9), 'wraps on the next beat');
  assert.ok(near(danceBeatPhase(DANCE_BEAT * 3.25), 0.25, 1e-9));
  // 8 s at 174 BPM = 23.2 beats
  assert.ok(near(DANCE_DURATION / DANCE_BEAT, 23.2, 1e-9));

  // hop: parabolic 4p(1-p), zero on the beat and one at the top mid-beat
  assert.equal(danceHop(-1), 0);
  assert.equal(danceHop(0), 0);
  assert.equal(danceHop(0.25), 0.75);
  assert.equal(danceHop(0.5), 1, 'top of the bounce half-way between beats');
  assert.equal(danceHop(0.75), 0.75);
  assert.equal(danceHop(1), 0);
  assert.equal(danceHop(2), 0);
  for (let p = 0; p <= 1.0001; p += 0.1) assert.ok(danceHop(p) >= 0 && danceHop(p) <= 1);
  // hop offset: amplitude × 0.16 m × intensity
  assert.equal(danceHopOffset(0, 1), 0);
  const peakAge = DANCE_BEAT * 0.5;
  assert.ok(near(danceHopOffset(peakAge, 1), DANCE_HOP_HEIGHT * danceIntensityAt(peakAge), 1e-12), 'peak hop = 0.16 m × intensity');
  assert.ok(near(danceHopOffset(peakAge, 0.5), 0.5 * danceHopOffset(peakAge, 1), 1e-12), 'scales with planet amplitude');
  assert.equal(danceHopOffset(DANCE_DURATION + 1, 1), 0, 'no hop after the party ends');
  // roll: one way on the way up, the other on the way down
  assert.equal(danceRollAngle(0, DANCE_SWAY), 0);
  assert.ok(danceRollAngle(DANCE_BEAT * 0.25, DANCE_SWAY) > 0, 'leans positive a quarter beat in');
  assert.ok(near(danceRollAngle(DANCE_BEAT * 0.25, DANCE_SWAY), DANCE_SWAY * danceIntensityAt(DANCE_BEAT * 0.25), 1e-12));
  assert.ok(near(danceRollAngle(DANCE_BEAT * 0.5, DANCE_SWAY), 0, 1e-12), 'upright at the top of the hop');
  assert.ok(danceRollAngle(DANCE_BEAT * 0.75, DANCE_SWAY) < 0, 'leans the other way on the way down');
  assert.equal(danceRollAngle(DANCE_DURATION + 1, DANCE_SWAY), 0, 'no roll after the party ends');
});

// ---------------------------------------------------------- full game -------
test('firing Dance plays the DnB melody and every planet bounces up and down on the beat (harmless; ships unaffected; new planets join in)', () => {
  const { game, effects, audio, debris, explosions } = makeGame(411);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.4, -1.9, 0.22);
  const B = addPlanet(game, 1.3, 1.7, -2.5, 0.25);
  const C = addPlanet(game, -1.3, 1.2, -2.4, 0.2);
  const ship = addShip(game, 0.2, 2.0, -3.0);
  const before = [A, B, C].map((p) => ({ x: p.x, y: p.y, z: p.z, hp: p.hp }));
  game.update(DT, CTX);
  game.setWeapon('dance');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'dance');
  assert.equal(info.name, 'Dance');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 1);
  const shipBefore = { x: ship.x, y: ship.y, z: ship.z, scores: SHIP_SCORE };

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'dance');
  assert.equal(audio.danceCalls, 1, 'the synth drum & bass melody starts');
  assert.equal(audio.shoots, 0);
  assert.equal(game.weapon.type, 'blaster', 'single dance party reverts to the blaster immediately');
  const d = game.dance;
  assert.ok(d, 'dance state created');
  assert.equal(d.age, 0);
  assert.equal(d.duration, DANCE_DURATION);
  assert.equal(d.bpm, 174);
  assert.ok(near(d.beat, 60 / 174, 1e-12));
  assert.equal(d.hopHeight, DANCE_HOP_HEIGHT);
  assert.equal(d.intensity, 0);
  assert.equal(d.beatIndex, 0);
  assert.ok(d.seed >= 0 && d.seed < 10);
  assert.ok(effects.particles.length > 0, 'magenta burst when the party starts');
  assert.equal(game.score, 0);

  // ---- first 2.6 s frame by frame ----
  let prevY = { A: 0, B: 0, C: 0 };
  let prevDelta = 0, hopPeaks = [], lastPeakT = -1;
  let maxY = 0, minY = Infinity, sawRollPos = false, sawRollNeg = false, sawFadeIn = false, maxAmpDiff = 0;
  let peakFrameRatio = 0;
  let restFrames = 0;
  const frames = Math.round(2.6 / DT);
  let frame = 0;
  for (; frame < frames; frame++) {
    game.update(DT, CTX);
    const q = game.dance;
    assert.ok(q, 'dance still active at ' + (frame * DT).toFixed(2) + ' s');
    const t = q.age;
    const inten = danceIntensityAt(t);
    assert.ok(near(q.intensity, inten, 1e-12), 'intensity follows danceIntensityAt');
    if (inten < 1) sawFadeIn = true;
    const phase = danceBeatPhase(t, q.beat);
    const hop = danceHop(phase);
    const expectedRatio = hop * inten; // = danceY / (DANCE_HOP_HEIGHT * planet.danceAmp)
    const ratios = [];
    for (const p of [A, B, C]) {
      assert.ok(near(p.danceY, DANCE_HOP_HEIGHT * p.danceAmp * expectedRatio, 1e-9), 'danceY follows hop × height × amp × intensity');
      assert.ok(near(p.danceRoll, Math.sin(phase * Math.PI * 2) * p.danceTilt * inten, 1e-9), 'danceRoll follows the rocking sway');
      assert.ok(p.danceY >= 0, 'bounce only goes up from the resting height');
      ratios.push(p.danceY / (DANCE_HOP_HEIGHT * p.danceAmp));
      // the world-space position / hp are never touched: the dance is visual only
      const b = before[[A, B, C].indexOf(p)];
      assert.ok(p.x === b.x && p.y === b.y && p.z === b.z, 'planet world position unchanged');
      assert.equal(p.hp, PLANET_HP, 'no damage');
      if (p.danceRoll > 0.01) sawRollPos = true;
      if (p.danceRoll < -0.01) sawRollNeg = true;
    }
    // every planet bounces in perfect sync (same normalised hop) → "to the beat"
    maxAmpDiff = Math.max(maxAmpDiff, Math.abs(ratios[0] - ratios[1]), Math.abs(ratios[0] - ratios[2]));
    // A's hop peak tracking
    const delta = A.danceY - prevY.A;
    if (delta > prevDelta && prevDelta > 0) peakFrameRatio = 1;
    if (delta <= 0 && prevDelta > 0 && t > DANCE_FADE_IN) {
      // a hop peak just passed
      hopPeaks.push(t);
    }
    prevDelta = delta;
    prevY = { A: A.danceY, B: B.danceY, C: C.danceY };
    for (const p of [A, B, C]) { maxY = Math.max(maxY, p.danceY); minY = Math.min(minY, p.danceY); }
  }
  assert.ok(sawFadeIn, 'intensity ramps up at the start');
  assert.ok(sawRollPos && sawRollNeg, 'planets rock both ways during each hop');
  assert.ok(maxAmpDiff < 1e-9, 'all planets bounce in perfect sync');
  assert.ok(maxY > 0.12 && maxY <= DANCE_HOP_HEIGHT * 1.15 + 1e-9, `hop reaches a visible height (${maxY.toFixed(3)} m) but never above 0.16 m × max amp`);
  assert.ok(minY >= 0 && minY < 0.02, 'planets land back at rest between hops');
  assert.equal(restFrames, 0);
  // hop peaks occur every beat (174 BPM ≈ 0.345 s): count peaks after the fade-in
  const latePeaks = hopPeaks.filter((t) => t > DANCE_FADE_IN + 0.05);
  assert.ok(latePeaks.length >= 4 && latePeaks.length <= 6, `about one hop per beat over ~2 s (${latePeaks.length} peaks)`);
  for (let i = 1; i < latePeaks.length; i++) {
    const gap = latePeaks[i] - latePeaks[i - 1];
    assert.ok(Math.abs(gap - DANCE_BEAT) < 1.2 * DT, `hops are spaced one beat apart (${gap.toFixed(3)} s vs ${DANCE_BEAT.toFixed(3)} s)`);
  }
  // planets are not targeted / blown up / scored
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  // the spaceship does not dance (no dance offsets; it is not flagged)
  assert.equal(ship.danceY, undefined, 'ships do not dance');
  assert.equal(ship.danceRoll, undefined, 'ships do not rock');
  assert.equal(game.ships.includes(ship), true, 'ship still in play');

  // ---- a planet spawned while the dance is playing joins in on the next update ----
  const D = addPlanet(game, -0.4, 2.0, -2.2, 0.18);
  game.update(DT, CTX);
  const q = game.dance;
  const phase = danceBeatPhase(q.age, q.beat);
  assert.ok(near(D.danceY, danceHop(phase) * DANCE_HOP_HEIGHT * D.danceAmp * q.intensity, 1e-9), 'new planet dances too');

  // ---- keep going until the routine ends at 8 s ----
  let endedAt = null;
  let sawFadeOut = false;
  for (let i = 0; i < 1200; i++) {
    game.update(DT, CTX);
    if (!game.dance) { endedAt = (frame + i + 2) * DT; break; }
    if (game.dance.intensity < 1) sawFadeOut = true;
    if (game.dance.age >= DANCE_DURATION) assert.fail('dance should have ended at 8 s');
  }
  assert.ok(endedAt !== null, 'dance ended');
  assert.ok(Math.abs(endedAt - DANCE_DURATION) < 0.03, `party lasts ~8 s (${endedAt.toFixed(3)} s)`);
  assert.ok(sawFadeOut, 'bounce eases out at the end');
  for (const p of [A, B, C, D]) {
    assert.equal(p.danceY, 0, 'planets settle back to rest');
    assert.equal(p.danceRoll, 0, 'rock reset');
    assert.equal(p.hp, PLANET_HP);
  }
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  // stays settled and silent afterwards
  for (let i = 0; i < 40; i++) game.update(DT, CTX);
  assert.equal(game.dance, null);
  for (const p of [A, B, C, D]) assert.equal(p.danceY, 0);
  assert.equal(game.score, 0);
});

test('Dance restart resets the routine to the start of the beat, and reset clears the party and all offsets', () => {
  const { game, audio } = makeGame(413);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.4, -1.9, 0.22);
  game.update(DT, CTX);
  game.setWeapon('dance');
  game.fire(RAY, 'test');
  // run to full intensity and mid-beat
  for (let i = 0; i < 180; i++) game.update(DT, CTX);
  assert.equal(game.dance.intensity, 1);
  assert.ok(A.danceY > 0);
  assert.equal(audio.danceCalls, 1);
  // firing again restarts the routine from age 0 and the fade-in
  game.setWeapon('dance');
  const r2 = game.fire(RAY, 'test');
  assert.equal(r2.fired, true);
  assert.equal(audio.danceCalls, 2);
  assert.equal(game.dance.age, 0, 'restarted');
  assert.equal(game.dance.intensity, 0, 'fades back in from 0');
  game.update(DT, CTX);
  assert.ok(near(game.dance.age, DT, 1e-12));
  assert.ok(near(game.dance.intensity, danceIntensityAt(DT), 1e-12), 'fade-in restarted');
  assert.ok(near(A.danceY, danceHopOffset(DT, A.danceAmp), 1e-9));
  // reset mid-dance clears the state; new planets start with zero offsets
  game.reset();
  assert.equal(game.dance, null, 'reset clears the dance');
  game.setStars([]);
  const B = addPlanet(game, 0, 1.4, -1.9, 0.22);
  assert.equal(B.danceY, 0);
  assert.equal(B.danceRoll, 0);
  game.setWeapon('dance');
  game.fire(RAY, 'test');
  for (let i = 0; i < 100; i++) game.update(DT, CTX);
  assert.ok(game.dance && B.danceY >= 0);
  game.reset();
  assert.equal(game.dance, null);
  assert.equal(game.planets.length, 0);
  // firing with no planets still plays the melody and ends cleanly after 8 s
  game.setStars([]);
  const before = audio.danceCalls;
  game.setWeapon('dance');
  const r3 = game.fire(RAY, 'test');
  assert.equal(r3.fired, true);
  assert.equal(audio.danceCalls, before + 1, 'melody plays even with no planets');
  assert.ok(game.dance);
  for (let i = 0; i < 1000 && game.dance; i++) game.update(DT, CTX);
  assert.equal(game.dance, null, 'empty dance still ends after 8 s');
});

// ------------------------------------------------------------- audio --------
test('AudioFx.dance synthesizes a drum & bass melody (kick, snare, hats, bass, lead) for the full 8 s and respects mute', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.dance(), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const startTimes = [];
    const oscInfo = [];
    const noiseInfo = [];
    const param = (log) => ({
      value: 0,
      setValueAtTime(v, t) { if (log) log.push(['set', v, t]); },
      exponentialRampToValueAtTime(v, t) { if (log) log.push(['ramp', v, t]); },
    });
    const ctx = {
      currentTime: 5.0,
      createOscillator() {
        const info = { type: '', freqOps: [] };
        oscInfo.push(info);
        return {
          get type() { return info.type; },
          set type(v) { info.type = v; },
          frequency: param(info.freqOps),
          connect() {},
          start(t) { started.push('osc'); startTimes.push(t); },
          stop() {},
        };
      },
      createBufferSource() {
        return {
          buffer: null, connect() {},
          start(t) { started.push('noise'); startTimes.push(t); noiseInfo.push(t); },
          stop() {},
        };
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
    return { fx, started, startTimes, oscInfo, noiseInfo };
  }

  const s = makeStub(true);
  s.fx.dance();
  const oscStarts = s.started.filter((k) => k === 'osc').length;
  const noiseStarts = s.started.filter((k) => k === 'noise').length;
  assert.ok(oscStarts >= 100 && oscStarts <= 140, `many synth voices scheduled (${oscStarts} oscillators)`);
  assert.ok(noiseStarts >= 50 && noiseStarts <= 80, `snare + hi-hat noise voices (${noiseStarts})`);
  // everything is scheduled ahead across the 8 s routine at 174 BPM
  const minT = Math.min(...s.startTimes);
  const maxT = Math.max(...s.startTimes);
  assert.ok(minT >= 5.0 && minT < 5.2, 'starts right away');
  assert.ok(maxT > 5.0 + 7.6 && maxT < 5.0 + 8.4, `last notes land near the end of the 8 s routine (${(maxT - 5).toFixed(2)} s)`);
  // voices: sine kick, triangle snare body, sawtooth/square bass, square lead
  const types = new Set(s.oscInfo.map((o) => o.type));
  for (const ty of ['sine', 'triangle', 'sawtooth', 'square']) assert.ok(types.has(ty), `uses ${ty} oscillators`);
  const setValues = s.oscInfo.flatMap((o) => o.freqOps.filter((op) => op[0] === 'set').map((op) => op[1]));
  for (const f of [150, 73.42, 293.66, 440.0]) assert.ok(setValues.some((v) => Math.abs(v - f) < 1e-9), `schedules ${f} Hz`);
  const kick = s.oscInfo.find((o) => o.freqOps.some((op) => op[0] === 'set' && op[1] === 150));
  assert.ok(kick && kick.type === 'sine', 'sine kick drum');
  assert.ok(kick.freqOps.some((op) => op[0] === 'ramp' && op[1] === 42), 'kick pitch drops 150 → 42 Hz');
  const lead = s.oscInfo.find((o) => o.freqOps.some((op) => op[0] === 'set' && op[1] === 293.66));
  assert.ok(lead && lead.type === 'square', 'square-wave lead melody (D4 = 293.66 Hz)');
  const bass = s.oscInfo.find((o) => o.freqOps.some((op) => op[0] === 'set' && op[1] === 73.42));
  assert.ok(bass && bass.type === 'sawtooth', 'sawtooth sub-bass riff (D2 = 73.42 Hz)');

  // without a noise buffer the noise voices are skipped safely (oscillators still play)
  const s2 = makeStub(false);
  s2.fx.dance();
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no noise voices without a noise buffer');
  assert.equal(s2.started.filter((k) => k === 'osc').length, oscStarts, 'all oscillator voices still scheduled');

  // muted: nothing is created / started
  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.dance();
  assert.equal(s3.started.length, 0, 'muted = silent');

  // a throwing context never escapes
  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.dance(), undefined, 'errors are swallowed');
});

// -------------------------------------------------------------- wiring ------
test('scene applies danceY + danceRoll to planetModel, main passes dance to both views; landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('const danceY = planet.danceY || 0;') && scene.includes('const danceRoll = planet.danceRoll || 0;'), 'planetModel reads dance offsets');
  assert.ok(scene.includes('m4translation(planet.x, planet.y + bobY + danceY, planet.z)') && scene.includes('m4rotZ(danceRoll)'), 'planetModel applies the beat-synced bounce and rock');
  assert.ok(scene.includes('    dance,\n') || scene.includes('    dance,\r\n'), 'renderView accepts dance');
  const main = read('src/main.js');
  assert.equal(main.split('dance: game.dance').length - 1, 2, 'both views receive dance');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'dance') return this.fireDance("), 'fire dispatch');
  assert.ok(game.includes('fireDance(') && game.includes('updateDance(') && game.includes('clearDance('), 'game methods');
  assert.ok(game.includes('this.updateDance(dt)') && game.includes('this.dance = null;'), 'per-frame update + reset');
  assert.ok(game.includes("planet.danceAmp = 0.82 + 0.33 * (ampFrac - Math.floor(ampFrac))") && game.includes('planet.danceTilt =') && game.includes('danceY: 0,') && game.includes('danceRoll: 0,'), 'planet dance fields (derived from seed, no extra RNG draws)');
  assert.ok(game.includes('this.audio.dance()') && game.includes("weapon: 'dance'"), 'audio + fire result');
  const audio = read('src/audio.js');
  assert.ok(audio.includes('dance() {') && audio.includes("dance: 'audio/voice/dance.wav'") && audio.includes("from './dance.js'"), 'audio synth + voice line');
  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('a Dance that drops a synth drum and bass beat and gets every planet bouncing to it'), 'landing copy describes Dance');
  assert.ok(html.includes('a beat-dropping Dance'), 'feature card mentions Dance');
  const readme = read('README.md');
  assert.ok(readme.includes('**Dance**') && readme.includes('DANCE_BPM') && readme.includes('drum & bass') && readme.includes('bounce'), 'README documents Dance');
  assert.ok(read('package.json').includes('node tests/dance.test.mjs'), 'test script runs the Dance tests');
});

console.log(`\n${passed} Dance tests passed.`);
