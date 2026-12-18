// Realistic missile launch sound effect tests (homing-missile weapon only):
// `node tests/missile.test.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AudioFx, MISSILE_FILE, MISSILE_GAIN } from '../src/audio.js';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS } from '../src/game.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log('  ✓ ' + name);
}

function parseWav(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF', 'RIFF header');
  assert.equal(buf.toString('ascii', 8, 12), 'WAVE', 'WAVE header');
  let offset = 12;
  let fmt = null;
  let dataOffset = -1;
  let dataSize = 0;
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === 'fmt ') {
      fmt = {
        audioFormat: buf.readUInt16LE(body),
        channels: buf.readUInt16LE(body + 2),
        sampleRate: buf.readUInt32LE(body + 4),
        byteRate: buf.readUInt32LE(body + 8),
        blockAlign: buf.readUInt16LE(body + 12),
        bitsPerSample: buf.readUInt16LE(body + 14),
      };
    } else if (id === 'data') {
      dataOffset = body;
      dataSize = Math.min(size, buf.length - body);
    }
    offset = body + size + (size % 2);
  }
  return { fmt, dataOffset, dataSize };
}

await test('pre-calculated missile launch WAV exists (44.1 kHz stereo 16-bit PCM, ~1.8 s)', async () => {
  assert.equal(MISSILE_FILE, 'audio/sfx/missile-launch.wav');
  const file = path.join(root, MISSILE_FILE);
  assert.ok(fs.existsSync(file), `${MISSILE_FILE} should exist`);
  const buf = fs.readFileSync(file);
  const { fmt, dataOffset, dataSize } = parseWav(buf);
  assert.ok(fmt, 'fmt chunk');
  assert.equal(fmt.audioFormat, 1, 'PCM');
  assert.equal(fmt.channels, 2, 'stereo');
  assert.equal(fmt.bitsPerSample, 16, '16-bit');
  assert.equal(fmt.sampleRate, 44100, '44.1 kHz');
  assert.equal(fmt.blockAlign, 4);
  const frames = dataSize / 4;
  const seconds = frames / fmt.sampleRate;
  assert.ok(seconds > 1.5 && seconds < 2.1, `duration ${seconds.toFixed(2)} s`);

  const L = new Float32Array(frames);
  const R = new Float32Array(frames);
  let peak = 0;
  let sumSq = 0;
  let diffSq = 0;
  for (let i = 0; i < frames; i++) {
    const l = buf.readInt16LE(dataOffset + i * 4) / 32768;
    const r = buf.readInt16LE(dataOffset + i * 4 + 2) / 32768;
    L[i] = l;
    R[i] = r;
    const a = Math.max(Math.abs(l), Math.abs(r));
    if (a > peak) peak = a;
    sumSq += l * l + r * r;
    diffSq += (l - r) * (l - r);
  }
  const rms = Math.sqrt(sumSq / (frames * 2));
  const stereoWidth = Math.sqrt(diffSq / (frames * 2));
  assert.ok(peak > 0.8 && peak <= 0.95, `peak ${peak.toFixed(3)} (loud, not clipped)`);
  assert.ok(rms > 0.08 && rms < 0.4, `rms ${rms.toFixed(3)}`);
  assert.ok(stereoWidth > 0.005, `stereo width ${stereoWidth.toFixed(4)}`);

  const segRms = (from, to) => {
    const a = Math.floor(from * fmt.sampleRate);
    const b = Math.min(frames, Math.floor(to * fmt.sampleRate));
    let s = 0;
    for (let i = a; i < b; i++) s += L[i] * L[i] + R[i] * R[i];
    return Math.sqrt(s / Math.max(1, (b - a) * 2));
  };
  // Launch profile: sharp ignition transient, sustained motor roar, fade-out.
  const head = segRms(0, 0.1);
  const early = segRms(0.1, 0.3);
  const mid = segRms(0.6, 0.9);
  const late = segRms(1.2, 1.5);
  const end = segRms(seconds - 0.04, seconds);
  assert.ok(head > 0.25, `strong launch onset rms ${head.toFixed(3)}`);
  assert.ok(early < head, `decays after ignition (${head.toFixed(2)} -> ${early.toFixed(2)})`);
  assert.ok(mid > 0.04, `motor roar still audible mid-flight (${mid.toFixed(3)})`);
  assert.ok(late < mid && late > 0.008, `receding exhaust fades gradually (${mid.toFixed(3)} -> ${late.toFixed(3)})`);
  assert.ok(end < 0.01, `ends silently (${end.toFixed(4)})`);

  // Realistic broadband rocket motor: energy in the low thump (<150 Hz), the
  // mid roar, and the high exhaust hiss (>2 kHz) - not a single-tone beep.
  const onePole = (fc) => 1 - Math.exp((-2 * Math.PI * fc) / fmt.sampleRate);
  const aLow = onePole(150);
  let lp = 0;
  let lpSq = 0;
  const aHigh = onePole(2000);
  let hpLp = 0;
  let hpSq = 0;
  for (let i = 0; i < frames; i++) {
    const x = L[i];
    lp += aLow * (x - lp);
    lpSq += lp * lp;
    // high-pass = signal - lowpass(2000)
    hpLp += aHigh * (x - hpLp);
    const hp = x - hpLp;
    hpSq += hp * hp;
  }
  let mono = 0;
  for (let i = 0; i < frames; i++) mono += L[i] * L[i];
  const lowRatio = lpSq / (mono + 1e-12);
  const highRatio = hpSq / (mono + 1e-12);
  assert.ok(lowRatio > 0.08, `low-end ignition boom present (${(lowRatio * 100).toFixed(1)}%)`);
  assert.ok(highRatio > 0.15, `bright exhaust hiss / crackle present (${(highRatio * 100).toFixed(1)}%)`);
  assert.ok(lowRatio + highRatio < 0.95, 'substantial mid-band rocket roar present');

  // Time-varying spectrum (doppler-ish fade): early part is brighter than the tail.
  const bandRatio = (from, to) => {
    const a = Math.floor(from * fmt.sampleRate);
    const b = Math.min(frames, Math.floor(to * fmt.sampleRate));
    let s = 0;
    let lpState = 0;
    let h = 0;
    for (let i = a; i < b; i++) {
      const x = L[i];
      s += x * x;
      lpState += aHigh * (x - lpState);
      const hp = x - lpState;
      h += hp * hp;
    }
    return h / (s + 1e-12);
  };
  const earlyBright = bandRatio(0.05, 0.35);
  const lateBright = bandRatio(1.2, 1.6);
  assert.ok(earlyBright > lateBright, `hiss brightens ignition and darkens as missile departs (${earlyBright.toFixed(2)} -> ${lateBright.toFixed(2)})`);

  console.log(
    `      ${MISSILE_FILE}: ${seconds.toFixed(2)} s, peak ${peak.toFixed(2)}, rms ${rms.toFixed(3)}, low ${(lowRatio * 100).toFixed(0)}%, high ${(highRatio * 100).toFixed(0)}%`
  );
});

await test('AudioFx.loadMissile fetches and decodes the WAV once, retrying after a failed fetch', async () => {
  const origFetch = globalThis.fetch;
  const fetched = [];
  let failNext = true;
  globalThis.fetch = async (url) => {
    fetched.push(url);
    if (failNext) {
      failNext = false;
      return { ok: false };
    }
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
  };
  try {
    const fx = new AudioFx();
    let decoded = 0;
    fx.ctx = {
      decodeAudioData: async () => {
        decoded++;
        return { duration: 1.8 };
      },
    };
    await fx.loadMissile();
    assert.deepEqual(fetched, [MISSILE_FILE]);
    assert.equal(decoded, 0);
    assert.equal(fx.missileBuffer, null);
    assert.equal(fx.missileLoaded, false);

    await fx.loadMissile(); // retry succeeds
    assert.deepEqual(fetched, [MISSILE_FILE, MISSILE_FILE]);
    assert.equal(decoded, 1);
    assert.equal(fx.missileBuffer.duration, 1.8);
    assert.equal(fx.missileLoaded, true);

    await fx.loadMissile(); // cached, no further fetch
    assert.equal(fetched.length, 2);
    assert.equal(decoded, 1);
  } finally {
    globalThis.fetch = origFetch;
  }
});

await test('AudioFx.missile plays the launch sample with slight pitch variation; synth fallback when unloaded; silent when muted', async () => {
  const fx = new AudioFx();
  let started = 0;
  let synthCalls = 0;
  const rates = [];
  const buffersUsed = [];
  const gainValues = [];
  const gainDests = [];
  fx.playSynthMissile = () => {
    synthCalls++;
  };
  const master = { name: 'master', gain: { value: 0.5 } };
  fx.master = master;
  fx.ctx = {
    state: 'running',
    resume() { return Promise.resolve(); },
    createBufferSource() {
      return {
        buffer: null,
        playbackRate: { value: 1 },
        connect() {},
        start() {
          started++;
          buffersUsed.push(this.buffer);
          rates.push(this.playbackRate.value);
        },
      };
    },
    createGain() {
      return { gain: { value: 1 }, connect(dest) { gainValues.push(this.gain.value); gainDests.push(dest); } };
    },
  };
  fx.loadMissile = () => Promise.resolve(); // offline: don't hit fetch

  // no sample loaded yet -> synthesized launch fallback
  fx.missile();
  assert.equal(synthCalls, 1, 'fallback used while the WAV is not loaded');
  assert.equal(started, 0);

  // load the sample -> the pre-calculated launch effect plays on every launch
  const wavBuffer = { duration: 1.8, id: 'missile-launch' };
  fx.missileBuffer = wavBuffer;
  fx.missileLoaded = true;
  for (let i = 0; i < 30; i++) fx.missile();
  assert.equal(started, 30, 'missile launch sample started every time');
  assert.equal(synthCalls, 1, 'synth fallback no longer used');
  assert.ok(buffersUsed.every((b) => b === wavBuffer), 'only the missile-launch buffer is played');
  for (const r of rates) assert.ok(r >= 0.97 && r <= 1.03, `pitch variation in range (${r})`);
  assert.ok(new Set(rates).size > 3, 'slight random pitch shift gives variety across launches');
  assert.ok(gainValues.every((g) => g === MISSILE_GAIN), 'routed through the missile gain');
  assert.ok(gainDests.every((d) => d === master), 'into the master bus');
  assert.equal(MISSILE_GAIN, 1.0);

  // muted -> nothing plays
  const before = started;
  fx.muted = true;
  fx.missile();
  assert.equal(started, before, 'muted missile launch is silent');
  assert.equal(synthCalls, 1);
});

await test('only the homing missile weapon triggers the missile launch sound', async () => {
  const rng = createRng(505);
  const effects = {
    particles: [], beams: [],
    reset() { this.particles.length = 0; this.beams.length = 0; },
    spawnExplosion() {}, spawnDust() {}, spawnColorBurst() {}, addBeam() {}, addParticle() {},
  };
  const audio = {
    shoots: 0, explosions: 0, pickups: 0, missiles: 0, hits: 0,
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
    missile() { this.missiles++; },
    hit() { this.hits++; },
  };
  const debris = { chunks: [], clear() {}, shatter() {} };
  const explosions = { sprites: [], clear() {}, spawn() {} };
  const game = new Game({ rng, effects, audio, debris, explosions });
  const placement = {
    floorY: 0, roomMap: null, hitCandidates: [],
    bounds: { minX: -1.2, maxX: 1.2, minY: 0.9, maxY: 2.1, minZ: -3.4, maxZ: -1.5 },
    samplePoint: (r) => [r.range(-1.2, 1.2), r.range(0.9, 2.1), r.range(-3.4, -1.5)],
  };
  const ray = { origin: [0, 1.6, 0.4], dir: [0, 0, -1] };

  game.reset();
  game.setStars([]);
  game.update(1 / 60, { headPos: [0, 1.6, 0.4], floorY: 0, aimRays: [], placement, allowSpawn: false });

  // blaster (default weapon) never plays the missile launch sound
  game.fire(ray, 't');
  assert.equal(audio.missiles, 0, 'blaster is silent for missile launch');

  // each powerup weapon fires: only homing increments the missile counter
  for (const type of ['shotgun', 'supershotgun', 'machinegun', 'annihilator']) {
    game.setWeapon(type);
    const before = audio.missiles;
    const res = game.fire(ray, 't');
    assert.equal(res.weapon, type);
    assert.equal(audio.missiles, before, `${type} must not play the missile launch sound`);
  }
  game.setWeapon('homing');
  const before = audio.missiles;
  const res = game.fire(ray, 't');
  assert.equal(res.weapon, 'homing');
  assert.equal(audio.missiles, before + 1, 'homing missile launch plays the missile sound once');
  assert.ok(WEAPONS.homing.ammo > 1);
  game.fire(ray, 't');
  assert.equal(audio.missiles, before + 2, 'every homing missile launch plays it');
});

console.log(`\n${passed} missile sound tests passed.`);
