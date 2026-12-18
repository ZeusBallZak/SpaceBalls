// Pre-calculated weapon voice lines + announcer playback tests:
// `node tests/voice.test.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AudioFx, VOICE_LINES } from '../src/audio.js';
import { WEAPONS } from '../src/game.js';
import { EXTENDED_KEYS } from '../src/extended_defs.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

// Minimal RIFF/WAVE parser for PCM files.
function parseWav(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF', 'RIFF header');
  assert.equal(buf.toString('ascii', 8, 12), 'WAVE', 'WAVE header');
  let offset = 12;
  let fmt = null;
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
        bitsPerSample: buf.readUInt16LE(body + 14),
      };
    } else if (id === 'data') {
      dataSize = Math.min(size, buf.length - body);
    }
    offset = body + size + (size % 2);
  }
  return { fmt, dataSize };
}

let datas = {};

test('every weapon (all one hundred fifty-six) has its own voice line as a pre-calculated 16-bit mono PCM WAV file', () => {
  const types = ['blaster', 'shotgun', 'supershotgun', 'machinegun', 'duallasers', 'quadlaser', 'sinewavenator', 'starpower', 'fan', 'powerspray', 'homing', 'triplemissile', 'flamethrower', 'banana', 'comet', 'watermelon', 'stickybomb', 'basketball', 'airbrush', 'imploder', 'mushroom', 'lightning', 'fart', 'beer', 'proteinbar', 'cupid', 'boomerang', 'flood', 'snow', 'rain', 'kitty', 'roodooken', 'comeoverhere', 'wind', 'rift', 'spin', 'dance', 'ascension', 'sakura', 'disco', 'glitch', 'misterfreeze', 'buzzswarm', 'roboto', 'cubeworld', 'abundance', 'ooocolors', 'slowmotion', 'annihilator', 'charlie', 'dumpling', 'nuke',
    // Extended arsenal (104 added weapons, concepts #53-#156)
    ...EXTENDED_KEYS];
  assert.deepEqual(types.slice().sort(), Object.keys(WEAPONS).sort(), 'voice line list covers every weapon in WEAPONS');
  assert.equal(types.length, 156, '156 weapon voice lines');
  assert.deepEqual(Object.keys(VOICE_LINES).sort(), types.slice().sort());
  for (const type of types) {
    const url = VOICE_LINES[type];
    assert.equal(url, `audio/voice/${type}.wav`);
    assert.ok(WEAPONS[type], `weapon definition for ${type}`);
    const file = path.join(root, url);
    assert.ok(fs.existsSync(file), `${file} should exist`);
    const buf = fs.readFileSync(file);
    const { fmt, dataSize } = parseWav(buf);
    assert.ok(fmt, `${type}: fmt chunk`);
    assert.equal(fmt.audioFormat, 1, `${type}: PCM`);
    assert.equal(fmt.channels, 1, `${type}: mono`);
    assert.equal(fmt.bitsPerSample, 16, `${type}: 16-bit`);
    assert.ok(fmt.sampleRate >= 16000 && fmt.sampleRate <= 48000, `${type}: sample rate ${fmt.sampleRate}`);
    datas[type] = { buf, fmt, dataSize };
    const seconds = dataSize / fmt.byteRate;
    assert.ok(seconds > 0.45 && seconds < 3.5, `${type}: duration ${seconds.toFixed(2)} s`);
    // speech must actually contain signal (not silence)
    let sumSq = 0;
    let peak = 0;
    let count = 0;
    for (let i = 0; i + 1 < dataSize; i += 2) {
      const s = buf.readInt16LE(buf.length - dataSize + i) / 32768;
      sumSq += s * s;
      if (Math.abs(s) > peak) peak = Math.abs(s);
      count++;
    }
    const rms = Math.sqrt(sumSq / count);
    assert.ok(peak > 0.05, `${type}: audio peak too quiet (${peak})`);
    assert.ok(rms > 0.01, `${type}: audio rms too quiet (${rms})`);
    console.log(`      ${type}: ${seconds.toFixed(2)} s, ${fmt.sampleRate} Hz, peak ${peak.toFixed(2)}, rms ${rms.toFixed(3)}`);
  }
});

test('voice lines are distinct recordings', () => {
  const types = Object.keys(datas);
  for (let i = 0; i < types.length; i++) {
    for (let j = i + 1; j < types.length; j++) {
      const a = datas[types[i]].buf;
      const b = datas[types[j]].buf;
      assert.ok(!a.equals(b), `${types[i]} and ${types[j]} should differ`);
    }
  }
});

test('AudioFx.speakWeapon plays the matching buffer through the voice gain', () => {
  const fx = new AudioFx();
  assert.equal(fx.speakWeapon('shotgun'), undefined, 'no-op without an audio context');

  let started = 0;
  let connectedTo = null;
  const fakeGain = { gain: { value: 1 }, connect() {} };
  fx.ctx = {
    state: 'running',
    resume() { return Promise.resolve(); },
    createBufferSource() {
      const src = {
        buffer: null,
        connect(dest) { connectedTo = dest; },
        start() { started++; },
      };
      return src;
    },
  };
  fx.master = fakeGain;
  fx.voiceGain = fakeGain;
  fx.voiceBuffers.set('shotgun', { duration: 1.2 });
  fx.voiceBuffers.set('annihilator', { duration: 1.1 });
  fx.voiceBuffers.set('blaster', { duration: 1.2 });
  fx.voiceBuffers.set('flamethrower', { duration: 1.3 });
  fx.voiceBuffers.set('banana', { duration: 1.0 });
  fx.voiceBuffers.set('comet', { duration: 1.1 });
  fx.voiceBuffers.set('watermelon', { duration: 1.3 });
  fx.voiceBuffers.set('stickybomb', { duration: 1.4 });
  fx.voiceBuffers.set('basketball', { duration: 1.3 });

  fx.speakWeapon('shotgun');
  assert.equal(started, 1, 'voice line started');
  assert.equal(connectedTo, fakeGain, 'routed through the voice gain');
  // the newer weapons + blaster (reached via gamepad A cycling) all announce too
  for (const type of ['flamethrower', 'banana', 'comet', 'watermelon', 'stickybomb', 'basketball', 'blaster']) {
    const before = started;
    fx.speakWeapon(type);
    assert.equal(started, before + 1, `${type} voice line plays`);
  }
  started = 8; // reset counter for the mute / unknown checks below

  // muted: nothing plays
  fx.muted = true;
  fx.speakWeapon('annihilator');
  assert.equal(started, 8, 'muted playback is silent');
  fx.muted = false;

  // unknown weapon name: ignored safely
  fx.speakWeapon('does-not-exist');
  assert.equal(started, 8);
});

// ---- async: a failed voice-line load is retried on demand when that weapon
// is picked up, without re-fetching lines that already loaded.
{
  const origFetch = globalThis.fetch;
  let fetchCount = 0;
  let failShotgunOnce = true;
  globalThis.fetch = async (url) => {
    fetchCount++;
    if (url.includes('shotgun') && failShotgunOnce) {
      failShotgunOnce = false;
      return { ok: false };
    }
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
  };
  try {
    const fx = new AudioFx();
    let started = 0;
    fx.master = { gain: { value: 0.5 } };
    fx.voiceGain = { gain: { value: 1.5 } };
    fx.ctx = {
      state: 'running',
      resume() { return Promise.resolve(); },
      decodeAudioData: async () => ({ duration: 1.2 }),
      createBufferSource() {
        return { buffer: null, connect() {}, start() { started++; } };
      },
    };
    await fx.loadVoices();
    assert.equal(fetchCount, 156, 'initial load tries all one hundred fifty-six weapon lines');
    assert.ok(!fx.voiceBuffers.has('shotgun'), 'shotgun line failed the first fetch');
    assert.ok(fx.voiceBuffers.has('annihilator'), 'other lines loaded fine');
    assert.equal(fx.voiceLoading, null, 'loading state resets after completion');
    const before = fetchCount;
    fx.speakWeapon('shotgun');
    await new Promise((r) => setTimeout(r, 20));
    assert.ok(fx.voiceBuffers.has('shotgun'), 'missing line is re-fetched on demand');
    assert.equal(fetchCount - before, 1, 'only the missing line is re-fetched');
    assert.equal(started, 1, 'the retried line plays immediately');
    // subsequent speaks reuse the buffer with no extra fetch
    fx.speakWeapon('shotgun');
    assert.equal(fetchCount - before, 1);
    assert.equal(started, 2);
    passed++;
    console.log('  ✓ failed voice-line fetch is retried on demand and then plays (no duplicate fetches)');
  } finally {
    globalThis.fetch = origFetch;
  }
}

console.log(`\n${passed} voice tests passed.`);
