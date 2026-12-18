// Homing-missile smoke trail + annihilator spacetime wave tests:
// `node tests/fx.test.mjs`
import assert from 'node:assert/strict';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, ANNIHILATOR_SPAWN_PAUSE, PLANET_HP, MISSILE_TRAIL_SCALE } from '../src/game.js';
import { createSmokeAtlas, SmokePuffs, SMOKE_OPACITY_BOOST } from '../src/smoke.js';
import { MISSILE_TRAIL_SPACING, MISSILE_TRAIL_MIN_INTERVAL, MISSILE_TRAIL_MAX_INTERVAL } from '../src/projectiles.js';
import {
  createWave,
  waveRadius,
  waveStarEnvelope,
  waveShellOpacity,
  waveStarOffset,
  WAVE_LIFE,
  WAVE_SPEED,
  WAVE_AMP,
  WAVE_SLOWDOWN,
  WAVE_SINE_WAVELENGTH,
  WAVE_SINE_PERIOD,
  WAVE_SINE_K,
  WAVE_SINE_OMEGA,
  WAVE_STAR_ATTACK,
  WAVE_STAR_HOLD_END,
  WAVE_STAR_MIN_DURATION,
} from '../src/wave.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

const HEAD = [0, 1.6, 0.4];
const placement = {
  floorY: 0,
  roomMap: null,
  hitCandidates: [],
  bounds: { minX: -1.2, maxX: 1.2, minY: 0.9, maxY: 2.1, minZ: -3.4, maxZ: -1.5 },
  samplePoint: (r) => [r.range(-1.2, 1.2), r.range(0.9, 2.1), r.range(-3.4, -1.5)],
};
const RAY_FORWARD = { origin: HEAD.slice(), dir: [0, 0, -1] };

function makeGame(seed = 1) {
  const rng = createRng(seed);
  const effects = {
    particles: [],
    reset() { this.particles.length = 0; },
    spawnExplosion() {},
    spawnDust() {},
    spawnColorBurst() {},
    addBeam() {},
    addParticle(p) { this.particles.push(p); },
  };
  const audio = {
    shoot() {}, explode() {}, pickup() {}, missile() {}, hit() {},
  };
  const debris = { chunks: [], calls: [], clear() { this.calls.length = 0; }, shatter(p, d, o) { this.calls.push({ p, d, o }); } };
  const explosions = { sprites: [], calls: [], clear() { this.calls.length = 0; }, spawn(pos, opts) { this.calls.push({ pos, opts }); } };
  const smoke = new SmokePuffs({ rng });
  const game = new Game({ rng, effects, audio, debris, explosions, smoke });
  return { game, rng, smoke, effects };
}

function addPlanet(game, x, y, z) {
  const p = game.createPlanet([x, y, z]);
  p.spawnTime = -100;
  p.scaleMul = 1;
  game.planets.push(p);
  return p;
}

function step(game, smoke, seconds, allowSpawn = false) {
  const dt = 1 / 60;
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) {
    game.update(dt, { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn });
    smoke.update(dt);
  }
}

// ------------------------------------------------------------------ smoke ---
test('smoke atlas is a 2x2 sheet of soft premultiplied grey puffs', () => {
  const atlas = createSmokeAtlas({ frameSize: 64, cols: 2, rows: 2 });
  assert.equal(atlas.width, 128);
  assert.equal(atlas.height, 128);
  assert.equal(atlas.frames, 4);
  assert.equal(atlas.frameSize, 64);
  assert.equal(atlas.data.length, 128 * 128 * 4);
  const fs = 64;
  for (let f = 0; f < 4; f++) {
    const cx = (f % 2) * fs;
    const cy = Math.floor(f / 2) * fs;
    // corners are fully transparent
    for (const [x, y] of [[0, 0], [fs - 1, 0], [0, fs - 1], [fs - 1, fs - 1]]) {
      const o = ((cy + y) * atlas.width + (cx + x)) * 4;
      assert.equal(atlas.data[o + 3], 0, `frame ${f} corner alpha`);
    }
    let sumA = 0, maxA = 0, opaque = 0, premulOk = true;
    for (let y = 0; y < fs; y++) {
      for (let x = 0; x < fs; x++) {
        const o = ((cy + y) * atlas.width + (cx + x)) * 4;
        const r = atlas.data[o], g = atlas.data[o + 1], b = atlas.data[o + 2], a = atlas.data[o + 3];
        sumA += a;
        if (a > maxA) maxA = a;
        if (a > 20) opaque++;
        if (r > a + 1 || g > a + 1 || b > a + 1) premulOk = false;
        // grey neutral (slightly cool): r, g, b close together
        assert.ok(Math.abs(r - g) <= 6 && Math.abs(g - b) <= 16, 'grey smoke');
      }
    }
    assert.ok(premulOk, 'premultiplied alpha (rgb <= alpha)');
    assert.ok(maxA > 120, `frame ${f} should have a dense core, max alpha ${maxA}`);
    assert.ok(opaque > 500, `frame ${f} visible area ${opaque}`);
    assert.ok(sumA > 10000);
  }
});

test('missile smoke opacity is boosted 3x (nearly opaque trail)', () => {
  assert.equal(SMOKE_OPACITY_BOOST, 3);
  const rng = createRng(6);
  const smoke = new SmokePuffs({ rng });
  // base alpha 0.3 -> 0.9 after the 3x boost
  smoke.spawn(0, 1.6, -1, { alpha: 0.3 });
  assert.ok(Math.abs(smoke.puffs[0].alpha0 - 0.9) < 1e-9, `alpha0=${smoke.puffs[0].alpha0}`);
  // base alpha 0.5 -> would be 1.5, clamped just below fully opaque
  smoke.spawn(0, 1.6, -1, { alpha: 0.5 });
  assert.ok(smoke.puffs[1].alpha0 >= 0.97 && smoke.puffs[1].alpha0 <= 1, `clamped alpha0=${smoke.puffs[1].alpha0}`);
  // default range (0.38..0.54) * 3 is clamped to ~0.98
  smoke.spawn(0, 1.6, -1);
  assert.ok(smoke.puffs[2].alpha0 >= 0.97, `default trail puff alpha0=${smoke.puffs[2].alpha0}`);
});

test('SmokePuffs grow, fade, drift and are culled after their lifetime', () => {
  const rng = createRng(8);
  const smoke = new SmokePuffs({ rng, maxPuffs: 12 });
  smoke.spawn(0, 1.6, -1, { size: 0.1, sizeEnd: 0.5, life: 1.0, alpha: 0.6 });
  assert.equal(smoke.puffs.length, 1);
  const p = smoke.puffs[0];
  assert.equal(p.age, 0);
  assert.ok(p.alpha0 > 0.9, 'boosted alpha');
  smoke.update(0.02);
  assert.ok(p.size > 0.1 && p.size < 0.5, 'puff expands');
  assert.ok(p.alpha > 0, 'puff fades in');
  smoke.update(0.4);
  const midSize = p.size;
  const midAlpha = p.alpha;
  assert.ok(midSize > 0.2, `mid size ${midSize}`);
  smoke.update(0.35);
  assert.ok(p.size > midSize, 'keeps growing');
  assert.ok(p.alpha < midAlpha, 'fades out over life');
  smoke.update(0.4);
  assert.equal(smoke.puffs.length, 0, 'culled after life');

  // cap
  for (let i = 0; i < 30; i++) smoke.spawn(i, 1, -1);
  assert.equal(smoke.puffs.length, 12);
  smoke.clear();
  assert.equal(smoke.puffs.length, 0);
});

test('homing missile leaves a continuous smoke trail from launch to impact that lingers afterwards', () => {
  const { game, smoke } = makeGame(51);
  game.reset();
  game.setStars([]);
  const px = 0.62, py = 1.66, pz = -2.2;
  addPlanet(game, px, py, pz);
  game.setWeapon('homing');
  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.hasTarget, true);

  // Trail starts right at the launcher.
  assert.ok(smoke.puffs.length >= 2, 'smoke puffs spawned at launch');
  assert.equal(MISSILE_TRAIL_SCALE, 0.5);
  for (const p of smoke.puffs) {
    const d = Math.hypot(p.x - HEAD[0], p.y - HEAD[1], p.z - HEAD[2]);
    assert.ok(d < 0.25, `launch puff should be at the muzzle, got ${d}`);
    // launch puffs are half the original size: 3 cm -> 11 cm instead of 6 -> 22 cm
    assert.ok(p.size0 <= 0.03 + 1e-9 && p.size1 <= 0.11 + 1e-9, `launch puff size ${p.size0} -> ${p.size1}`);
  }

  // Follow the missile flight and track the trail extent.
  const dt = 1 / 120;
  const launchPuffs = smoke.puffs.length;
  let trailEndReached = false;
  let flightTime = 0;
  let maxCount = 0;
  while (game.projectiles.missiles.length > 0 && flightTime < 3) {
    game.update(dt, { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: false });
    smoke.update(dt);
    flightTime += dt;
    maxCount = Math.max(maxCount, smoke.puffs.length);
    // is there a puff close to the missile's current nose (continuity to the very end)?
    const m = game.projectiles.missiles[0];
    if (m) {
      for (const p of smoke.puffs) {
        const dp = Math.hypot(p.x - m.x, p.y - m.y, p.z - m.z);
        if (dp < 0.35) { trailEndReached = true; break; }
      }
    }
  }
  assert.equal(game.destroyed, 1, 'missile hit and destroyed the planet');
  assert.equal(game.projectiles.missiles.length, 0);
  assert.ok(flightTime > 0.2 && flightTime < 2.5, `flight time ${flightTime.toFixed(2)}s`);
  assert.ok(trailEndReached, 'smoke puffs follow the missile all the way to impact');
  assert.ok(maxCount > launchPuffs * 3, `trail should grow along the path (${launchPuffs} -> ${maxCount})`);

  // Trail spans from start to finish: puffs near the launch point and near the planet.
  let nearStart = false;
  let nearEnd = false;
  for (const p of smoke.puffs) {
    if (Math.hypot(p.x - HEAD[0], p.y - HEAD[1], p.z - HEAD[2]) < 0.6) nearStart = true;
    if (Math.hypot(p.x - px, p.y - py, p.z - pz) < 0.7) nearEnd = true;
    assert.ok(p.alpha > 0 && p.size > 0);
  }
  assert.ok(nearStart, 'trail covers the launch area');
  assert.ok(nearEnd, 'trail reaches the impact point');

  // The trail is 50% smaller: every puff's start size is half of its previous
  // value (in-flight puffs 7.5-10.5 cm -> 3.75-5.25 cm, impact puffs 13 -> 6.5 cm)
  // and its final billow size at most half of 28-40 cm.
  for (const p of smoke.puffs) {
    assert.ok(p.size0 <= 0.065 + 1e-9, `trail puff start size ${p.size0} should be halved`);
    assert.ok(p.size1 <= 0.4 * 0.5 + 1e-9, `trail puff max size ${p.size1} should be halved`);
    assert.ok(p.size <= p.size1 + 1e-9);
    assert.ok(p.alpha0 >= 0.97, 'still nearly opaque (3x opacity boost retained)');
  }

  // Smoke lingers after the missile is gone, then fades away completely.
  assert.ok(smoke.puffs.length > 5, 'trail persists after impact');
  step(game, smoke, 3.2, false);
  assert.equal(smoke.puffs.length, 0, 'all smoke puffs eventually expire');
});

test('homing and triple missiles drop twice as many smoke puffs (doubled trail density)', () => {
  assert.equal(MISSILE_TRAIL_SPACING, 0.035, 'exhaust puff spacing halved (0.07 m -> 0.035 m)');
  assert.equal(MISSILE_TRAIL_MIN_INTERVAL, 0.008, 'interval floor halved (0.016 s -> 0.008 s = ~125 puffs/s)');
  assert.equal(MISSILE_TRAIL_MAX_INTERVAL, 0.05);
  assert.ok(new SmokePuffs({ rng: createRng(60) }).maxPuffs >= 1100, 'smoke pool enlarged for the denser trail');
  const ctx = { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: false };
  // Homing Missile: one missile, ~120 puffs/s at 60 Hz (previously ~60 puffs/s).
  {
    const { game, smoke } = makeGame(61);
    game.reset();
    game.setStars([]);
    game.setWeapon('homing');
    const res = game.fire(RAY_FORWARD, 'test');
    assert.equal(res.hasTarget, false, 'empty room: straight-flying missile');
    const launch = smoke.puffs.length;
    for (let i = 0; i < 60; i++) game.update(1 / 60, ctx);
    const trail = smoke.puffs.length - launch; // smoke.update() not called -> none expired
    assert.ok(trail >= 115 && trail <= 135, `homing trail ~120 puffs/s, got ${trail}`);
    // Puffs are spread along the flight path (not duplicated at one point).
    const unique = new Set(smoke.puffs.slice(launch).map((p) => p.x.toFixed(2) + ',' + p.y.toFixed(2) + ',' + p.z.toFixed(2)));
    assert.ok(unique.size > 60, `puffs spaced along the path (${unique.size} distinct spots)`);
  }
  // Triple Missile: three missiles in the same shared code path -> ~3x the puffs.
  {
    const { game, smoke } = makeGame(62);
    game.reset();
    game.setStars([]);
    game.setWeapon('triplemissile');
    game.fire(RAY_FORWARD, 'test');
    const launch = smoke.puffs.length;
    assert.equal(launch, 6, 'two launcher puffs per tube');
    for (let i = 0; i < 60; i++) game.update(1 / 60, ctx);
    const trail = smoke.puffs.length - launch;
    assert.ok(trail >= 340 && trail <= 400, `triple missile trail ~360 puffs/s, got ${trail}`);
  }
});

test('reset clears smoke puffs and any active wave', () => {
  const { game, smoke } = makeGame(53);
  game.reset();
  game.setStars([]);
  smoke.spawn(0, 1, -1);
  game.wave = createWave([0, 1.6, 0]);
  game.reset();
  assert.equal(smoke.puffs.length, 0);
  assert.equal(game.wave, null);
});

// ------------------------------------------------------------------- wave ---
test('wave helpers: expanding shell, and stars ride outward-travelling sine waves for 3 seconds', () => {
  const wave = createWave([0, 1.6, 0]);
  // 5x slower animation than the original 7.5 m/s / 1.8 s tuning
  assert.equal(WAVE_SLOWDOWN, 5);
  assert.equal(WAVE_SPEED, 7.5 / 5);
  assert.equal(WAVE_LIFE, 1.8 * 5);
  // sine-wave crests travel outward at the same speed as the 3D wave shell
  assert.ok(Math.abs(WAVE_SINE_OMEGA / WAVE_SINE_K - WAVE_SPEED) < 1e-12, 'crest speed = omega / k = WAVE_SPEED');
  assert.ok(Math.abs(WAVE_SINE_WAVELENGTH / WAVE_SINE_PERIOD - WAVE_SPEED) < 1e-12);
  assert.equal(WAVE_SINE_PERIOD, 1.6);
  assert.equal(WAVE_SINE_WAVELENGTH, 2.4);
  // star lift/dip amplitude is half the original 0.22 m: a subtler, less vertical ripple
  assert.equal(WAVE_AMP, 0.11, 'wave amplitude halved from 0.22 m to 0.11 m');
  assert.equal(wave.amp, 0.11);
  assert.equal(wave.x, 0);
  assert.equal(wave.y, 1.6);

  wave.age = 0.5;
  assert.ok(Math.abs(waveRadius(wave) - WAVE_SPEED * 0.5) < 1e-9);
  assert.ok(waveShellOpacity(wave) > 0.3);
  wave.age = 0.01;
  assert.ok(waveShellOpacity(wave) < waveShellOpacity({ ...wave, age: 0.08 }), 'shell fades in');

  // ---- duration: full-strength sine motion now lasts 3 seconds (was 4)
  assert.equal(WAVE_STAR_MIN_DURATION, 3.0, 'full-amplitude duration is 3 s instead of 4 s');
  assert.ok(WAVE_STAR_HOLD_END - WAVE_STAR_ATTACK >= WAVE_STAR_MIN_DURATION - 1e-9,
    `full amplitude held for ${(WAVE_STAR_HOLD_END - WAVE_STAR_ATTACK).toFixed(1)} s`);
  assert.ok(Math.abs(WAVE_STAR_HOLD_END - (WAVE_STAR_ATTACK + 3.0)) < 1e-9, 'hold ends at 3.3 s');
  wave.age = 0;
  assert.equal(waveStarEnvelope(wave), 0);
  wave.age = WAVE_STAR_ATTACK / 2;
  assert.ok(waveStarEnvelope(wave) > 0 && waveStarEnvelope(wave) < 1, 'ramps in smoothly');
  for (let t = WAVE_STAR_ATTACK; t <= WAVE_STAR_ATTACK + WAVE_STAR_MIN_DURATION + 1e-9; t += 0.05) {
    wave.age = t;
    assert.ok(waveStarEnvelope(wave) >= 1 - 1e-9, `full amplitude at ${t.toFixed(2)} s after firing`);
  }
  wave.age = WAVE_STAR_ATTACK + 3.0; // 3.3 s after firing: end of the 3 s hold
  assert.ok(Math.abs(waveStarEnvelope(wave) - 1) < 1e-9, 'still at full strength at the end of the 3 s hold');
  wave.age = 4.3; // 4 s after the annihilator was fired (was full strength before)
  assert.ok(waveStarEnvelope(wave) > 0.8 && waveStarEnvelope(wave) < 1, 'already easing out 4.3 s after firing');
  wave.age = WAVE_STAR_HOLD_END + 0.3;
  assert.ok(waveStarEnvelope(wave) > 0 && waveStarEnvelope(wave) < 1, 'eases out after the hold');
  // stars are still moving (decaying) until the wave expires at WAVE_LIFE
  wave.age = WAVE_LIFE - 0.05;
  assert.ok(waveStarEnvelope(wave) > 0, 'still slightly moving just before the wave ends');
  wave.age = WAVE_LIFE;
  assert.equal(waveStarEnvelope(wave), 0, 'settles to rest at the end');
  wave.age = WAVE_LIFE + 0.5;
  assert.equal(waveStarOffset(wave, 0, 1.6, -2), 0, 'no displacement once the wave has ended');

  // ---- a fixed star oscillates up and down like a sine wave
  const pos = [0, 1.6, -2.0];
  let maxUp = 0;
  let maxDown = 0;
  let prev = 0;
  let maxStep = 0;
  const crossings = [];
  const dt = 1 / 1550;
  for (let t = 0; t <= 5.1; t += dt) {
    wave.age = t;
    const off = waveStarOffset(wave, pos[0], pos[1], pos[2]);
    assert.ok(Math.abs(off) <= WAVE_AMP + 1e-9, 'displacement bounded by amplitude');
    if (t >= WAVE_STAR_ATTACK && t <= WAVE_STAR_HOLD_END) {
      if (off > maxUp) maxUp = off;
      if (off < maxDown) maxDown = off;
    }
    if (t >= 0.4) {
      if (prev < 0 && off >= 0) crossings.push(t);
      maxStep = Math.max(maxStep, Math.abs(off - prev));
    }
    prev = off;
  }
  assert.ok(maxUp > WAVE_AMP * 0.99, `star rises to full amplitude (${maxUp})`);
  assert.ok(maxDown < -WAVE_AMP * 0.99, `star dips to full negative amplitude (${maxDown})`);
  // upward zero crossings are one full sine period apart
  assert.ok(crossings.length >= 2, `expected multiple oscillations, got ${crossings.length} crossings`);
  for (let i = 1; i < crossings.length; i++) {
    const period = crossings[i] - crossings[i - 1];
    assert.ok(Math.abs(period - WAVE_SINE_PERIOD) < 0.02, `oscillation period ${period.toFixed(3)} s ≈ ${WAVE_SINE_PERIOD} s`);
  }
  // smooth frame-to-frame motion (max slope A*omega = 0.864 m/s -> ~0.0018 m per 480 Hz step)
  assert.ok(maxStep < 0.006, `motion must be smooth (max step ${maxStep})`);
  // it is really a sine function of (k r - omega t)
  wave.age = 2.0;
  const expect = WAVE_AMP * Math.sin(WAVE_SINE_K * 2.0 - WAVE_SINE_OMEGA * 2.0);
  assert.ok(Math.abs(waveStarOffset(wave, 0, 1.6, -2.0) - expect) < 1e-9, 'matches A * sin(k r - omega t)');

  // ---- travelling wave: wavelength spacing & outward propagation
  // stars one wavelength apart along the same ray move in sync
  const offA = waveStarOffset(wave, 0, 1.6, -1.0);
  const offB = waveStarOffset(wave, 0, 1.6, -(1.0 + WAVE_SINE_WAVELENGTH));
  assert.ok(Math.abs(offA - offB) < 1e-9, 'one wavelength apart -> identical phase');
  // a crest reaches the farther star later by distance / WAVE_SPEED (outward)
  const peakTime = (r) => {
    let bestT = 0;
    let bestV = -Infinity;
    for (let t = 0.3; t <= WAVE_STAR_HOLD_END; t += 1 / 1000) {
      wave.age = t;
      const v = waveStarOffset(wave, 0, 1.6, -r);
      if (v > bestV) {
        bestV = v;
        bestT = t;
      }
    }
    return bestT;
  };
  const t1 = peakTime(1.0);
  const t2 = peakTime(2.5);
  // Peaks repeat every period, so compare the delay modulo one period: the
  // same crest reaches the farther star exactly distance / WAVE_SPEED later.
  const delay = (((t2 - t1) % WAVE_SINE_PERIOD) + WAVE_SINE_PERIOD) % WAVE_SINE_PERIOD;
  assert.ok(Math.abs(delay - (2.5 - 1.0) / WAVE_SPEED) < 0.03, `crest travels outward at ${WAVE_SPEED} m/s (delay ${delay.toFixed(3)} s)`);
  // and the crest at r=2.5 moves further out over time: follow phase = k r - omega t = pi/2
  wave.age = 1.0;
  const rCrestAt1 = (Math.PI / 2 + WAVE_SINE_OMEGA * 1.0) / WAVE_SINE_K;
  wave.age = 2.0;
  const rCrestAt2 = (Math.PI / 2 + WAVE_SINE_OMEGA * 2.0) / WAVE_SINE_K;
  assert.ok(Math.abs(rCrestAt2 - rCrestAt1 - WAVE_SPEED) < 1e-9, 'crest radius grows by WAVE_SPEED each second');
});

test('annihilator wave: 3 s of full ripple, planets only respawn after the wave has completely stopped', () => {
  const { game, smoke } = makeGame(59);
  game.reset();
  game.setStars([]);
  step(game, smoke, 0.7, true);
  assert.equal(game.planets.length, 3);
  assert.equal(game.wave, null);
  game.setWeapon('annihilator');
  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.hitCount, 3);
  assert.ok(game.wave, 'firing the annihilator creates a wave');
  assert.deepEqual([game.wave.x, game.wave.y, game.wave.z], RAY_FORWARD.origin, 'wave starts at the player');
  assert.equal(game.wave.age, 0);
  assert.equal(game.wave.amp, WAVE_AMP);
  assert.equal(game.wave.speed, WAVE_SPEED);
  // the spawn pause now lasts the whole wave lifetime (no planets while the
  // spacetime wave is still moving), not a fixed 3 s
  assert.equal(ANNIHILATOR_SPAWN_PAUSE, WAVE_LIFE);
  assert.ok(Math.abs(game.spawnPause - ANNIHILATOR_SPAWN_PAUSE) < 1e-9);
  assert.ok(ANNIHILATOR_SPAWN_PAUSE >= 9);

  step(game, smoke, 0.5, true);
  assert.ok(game.wave, 'wave still active at 0.5 s');
  assert.ok(Math.abs(waveRadius(game.wave) - WAVE_SPEED * 0.5) < 0.05, `radius at 0.5 s = ${waveRadius(game.wave)}`);
  assert.equal(game.planets.length, 0, 'planet spawns paused while the wave moves');

  step(game, smoke, 1.4, true); // 1.9 s total: slow wave still expanding
  assert.ok(game.wave, '5x slower wave still active at 1.9 s (old wave lived only 1.8 s)');
  assert.ok(Math.abs(waveRadius(game.wave) - WAVE_SPEED * 1.9) < 0.08);
  assert.equal(game.planets.length, 0, 'no planets while the wave is still rippling');

  step(game, smoke, 1.3, true); // 3.2 s total: still inside the 3 s full-amplitude ripple
  assert.ok(game.wave, 'wave still rippling at 3.2 s');
  assert.equal(waveStarEnvelope(game.wave), 1, 'stars at full ripple amplitude 3 s after firing');
  assert.equal(game.planets.length, 0, 'no planets during the 3 s full-amplitude ripple');

  step(game, smoke, 1.0, true); // 4.2 s total: past the old 3 s pause, but the wave is still moving
  assert.ok(game.wave, 'wave still active at 4.2 s');
  const env42 = waveStarEnvelope(game.wave);
  assert.ok(env42 < 1 && env42 > 0.7, `stars easing out after the 3 s hold (envelope ${env42.toFixed(3)} at 4.2 s)`);
  assert.equal(game.planets.length, 0, 'planets stay paused past 3 s because the wave has not stopped moving');

  step(game, smoke, 4.6, true); // 8.8 s total: wave nearly done, still no spawns
  assert.ok(game.wave, 'wave still alive at 8.8 s');
  assert.ok(game.spawnPause > 0 && game.spawnPause < 0.3, `spawn pause tracks the wave end (${game.spawnPause.toFixed(2)} s left)`);
  assert.equal(game.planets.length, 0, 'still no planets just before the wave stops');
  assert.ok(waveStarEnvelope(game.wave) > 0 && waveStarEnvelope(game.wave) < 0.05, 'stars almost at rest');

  step(game, smoke, 0.4, true); // 9.2 s total > WAVE_LIFE (9 s): the wave has stopped
  assert.equal(game.wave, null, 'slow wave expires after its 9 s lifetime');
  assert.equal(game.planets.length >= 1, true, 'planets start respawning only after the wave has stopped');
  assert.equal(game.spawnPause, 0);

  step(game, smoke, 1.5, true);
  assert.equal(game.planets.length, 3, 'whole field restored after the wave');
  assert.equal(PLANET_HP, 3);
  assert.equal(WEAPONS.blaster.ammo, Infinity);
});

console.log(`\n${passed} smoke/wave FX tests passed.`);
