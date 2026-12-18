// Pre-calculated fireball explosion sound tests: `node tests/sfx.test.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AudioFx, EXPLOSION_FILES, EXPLOSION_GAIN, MASTER_GAIN } from '../src/audio.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log('  ✓ ' + name);
}

// Minimal RIFF/WAVE parser for PCM files.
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

const loaded = [];

await test('4 pre-calculated fireball explosion WAV files exist (44.1 kHz stereo 16-bit PCM)', async () => {
  assert.equal(EXPLOSION_FILES.length, 4);
  for (let k = 0; k < 4; k++) {
    const rel = EXPLOSION_FILES[k];
    assert.equal(rel, `audio/sfx/explosion${k + 1}.wav`);
    const file = path.join(root, rel);
    assert.ok(fs.existsSync(file), `${rel} should exist`);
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
    assert.ok(seconds > 1.5 && seconds < 2.6, `${rel}: duration ${seconds.toFixed(2)} s`);

    // Decode to float samples and measure levels / envelope.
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
    assert.ok(peak > 0.7 && peak <= 0.95, `${rel}: peak ${peak.toFixed(3)} (loud, not clipped)`);
    assert.ok(rms > 0.12, `${rel}: rms ${rms.toFixed(3)}`);
    assert.ok(stereoWidth > 0.005, `${rel}: stereo width ${stereoWidth.toFixed(4)} (independent L/R noise)`);

    // Explosion envelope: loud onset, decays over time, silent tail.
    const segRms = (from, to) => {
      const a = Math.floor(from * frames);
      const b = Math.floor(to * frames);
      let s = 0;
      for (let i = a; i < b; i++) s += L[i] * L[i] + R[i] * R[i];
      return Math.sqrt(s / Math.max(1, (b - a) * 2));
    };
    const head = segRms(0, 0.15);
    const mid = segRms(0.45, 0.6);
    const tail = segRms(0.92, 1.0);
    assert.ok(head > 0.2, `${rel}: strong onset rms ${head.toFixed(3)}`);
    assert.ok(mid < head, `${rel}: decays after onset (${head.toFixed(2)} -> ${mid.toFixed(2)})`);
    assert.ok(tail < head * 0.35, `${rel}: tail decays (${tail.toFixed(3)} vs head ${head.toFixed(3)})`);
    assert.ok(segRms(0.985, 1.0) < 0.02, `${rel}: ends silently`);

    // Low-end punch: a big share of the energy is below ~150 Hz (boom).
    let lpState = 0;
    let lpSq = 0;
    const alpha = 1 - Math.exp((-2 * Math.PI * 150) / fmt.sampleRate);
    for (let i = 0; i < frames; i++) {
      lpState += alpha * (L[i] - lpState);
      lpSq += lpState * lpState;
    }
    const bassRatio = lpSq / (frames * rms * rms + 1e-12);
    assert.ok(bassRatio > 0.12, `${rel}: bass energy ratio ${bassRatio.toFixed(2)} (deep boom present)`);

    loaded.push({ buf, L, R, seconds, peak, rms });
    console.log(`      ${path.basename(rel)}: ${seconds.toFixed(2)} s, peak ${peak.toFixed(2)}, rms ${rms.toFixed(3)}, bass ${(bassRatio * 100).toFixed(0)}%`);
  }
});

await test('the 4 explosion effects are distinct sounds', async () => {
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      const a = loaded[i];
      const b = loaded[j];
      assert.notEqual(a.seconds, b.seconds === a.seconds ? -1 : b.seconds);
      // compare the first 0.5 s sample-by-sample: different seeds -> different waveform
      let diff = 0;
      const n = Math.min(a.L.length, b.L.length, 22050);
      for (let k = 0; k < n; k++) diff += Math.abs(a.L[k] - b.L[k]);
      assert.ok(diff / n > 0.02, `explosion${i + 1} and explosion${j + 1} should differ (mean abs diff ${(diff / n).toFixed(3)})`);
    }
  }
});

await test('AudioFx.loadExplosions fetches and decodes all 4 files', async () => {
  const origFetch = globalThis.fetch;
  const fetched = [];
  globalThis.fetch = async (url) => {
    fetched.push(url);
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
  };
  try {
    const fx = new AudioFx();
    let decoded = 0;
    fx.ctx = {
      decodeAudioData: async () => {
        decoded++;
        return { duration: 2 };
      },
    };
    await fx.loadExplosions();
    assert.deepEqual(fetched, EXPLOSION_FILES);
    assert.equal(decoded, 4);
    assert.equal(fx.explosionBuffers.length, 4);
  } finally {
    globalThis.fetch = origFetch;
  }
});

await test('global audio volume (master gain) is 50% and every sound bus routes through it', async () => {
  assert.equal(MASTER_GAIN, 0.5, 'global master gain is 50% (0.5), not 100%');
  const origWindow = globalThis.window;
  const origFetch = globalThis.fetch;
  const gains = [];
  const master = { name: 'master', gain: { value: 1 }, connects: [], connect(dest) { this.connects.push(dest); } };
  const destination = { name: 'destination' };
  const fakeCtx = {
    state: 'running',
    sampleRate: 44100,
    destination,
    resume: async () => {},
    createGain() {
      gains.push(master);
      if (gains.length === 1) return master;
      return { name: 'bus' + gains.length, gain: { value: 1 }, connects: [], connect(dest) { this.connects.push(dest); } };
    },
    createBuffer(ch, len) {
      return { getChannelData: () => new Float32Array(len) };
    },
  };
  globalThis.window = { AudioContext: function FakeAC() { return fakeCtx; } };
  globalThis.fetch = async () => ({ ok: false }); // keep sample loaders quiet
  try {
    const fx = new AudioFx();
    fx.unlock();
    assert.ok(fx.ctx === fakeCtx);
    assert.ok(fx.master === master, 'unlock creates the master bus first');
    assert.equal(fx.master.gain.value, 0.5, 'master gain set to 0.5 (50%)');
    assert.equal(fx.master.connects[0], destination, 'master connects to the audio destination');
    // voice + explosion sub-buses feed the master bus
    assert.ok(fx.voiceGain && fx.voiceGain.connects[0] === master, 'voice bus routes into the master');
    assert.ok(fx.explosionGain && fx.explosionGain.connects[0] === master, 'explosion bus routes into the master');
    assert.equal(fx.explosionGain.gain.value, EXPLOSION_GAIN);
  } finally {
    globalThis.window = origWindow;
    globalThis.fetch = origFetch;
  }
});

await test('explosion bus gain is halved (50% quieter than before)', async () => {
  assert.ok(Math.abs(EXPLOSION_GAIN - 1.35 * 0.5) < 1e-12, `explosion gain ${EXPLOSION_GAIN} should be half of 1.35`);
  assert.equal(EXPLOSION_GAIN, 0.675);
});

await test('AudioFx.explode plays a random pre-calculated sample with slight pitch variation; falls back to synth', async () => {
  const fx = new AudioFx();
  let started = 0;
  const used = new Set();
  const rates = [];
  let synthCalls = 0;
  fx.playSynthExplosion = () => {
    synthCalls++;
  };
  const master = { name: 'master', gain: { value: 0.5 } };
  const explosionGain = { name: 'explosionGain', gain: { value: 1.35 } };
  fx.master = master;
  fx.explosionGain = explosionGain;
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
          used.add(this.buffer);
          rates.push(this.playbackRate.value);
        },
      };
    },
    createGain() {
      return { gain: { value: 1 }, connect(dest) { this.dest = dest; } };
    },
  };

  // No buffers loaded yet -> synthesized fallback
  fx.explode();
  assert.equal(synthCalls, 1, 'fallback used while samples are not loaded');
  assert.equal(started, 0);

  // With 4 pre-calculated buffers loaded -> plays samples only
  const buffers = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];
  fx.explosionBuffers.push(...buffers);
  for (let i = 0; i < 40; i++) fx.explode();
  assert.equal(started, 40, 'pre-calculated samples played');
  assert.equal(synthCalls, 1, 'synth fallback no longer used');
  assert.equal(used.size, 4, 'all 4 explosion variants get picked across many explosions');
  for (const b of used) assert.ok(buffers.includes(b), 'only pre-calculated buffers are played');
  for (const r of rates) assert.ok(r >= 0.94 && r <= 1.06, `pitch variation in range (${r})`);
  assert.ok(new Set(rates).size > 4, 'slight random pitch shift gives further variety');

  // muted -> nothing plays
  const before = started;
  fx.muted = true;
  fx.explode();
  assert.equal(started, before, 'muted explosion is silent');
});

console.log(`\n${passed} explosion SFX tests passed.`);
