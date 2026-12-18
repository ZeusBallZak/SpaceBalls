// Realistic minigun (machine gun) and shotgun weapon sound effect tests:
// `node tests/weapon-sfx.test.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AudioFx,
  MINIGUN_FILE,
  MINIGUN_GAIN,
  SHOTGUN_FILE,
  SHOTGUN_GAIN,
} from '../src/audio.js';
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

// Decodes a PCM WAV into float channels + measurement helpers.
function loadWav(rel) {
  const file = path.join(root, rel);
  assert.ok(fs.existsSync(file), `${rel} should exist`);
  const buf = fs.readFileSync(file);
  const { fmt, dataOffset, dataSize } = parseWav(buf);
  assert.ok(fmt, 'fmt chunk');
  assert.equal(fmt.audioFormat, 1, 'PCM');
  assert.equal(fmt.channels, 2, 'stereo');
  assert.equal(fmt.bitsPerSample, 16, '16-bit');
  assert.equal(fmt.sampleRate, 44100, '44.1 kHz');
  const frames = dataSize / 4;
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
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
    sumSq += l * l + r * r;
    diffSq += (l - r) * (l - r);
  }
  const rms = Math.sqrt(sumSq / (frames * 2));
  const width = Math.sqrt(diffSq / (frames * 2));
  const SR = fmt.sampleRate;
  const idx = (t) => Math.max(0, Math.min(frames, Math.round(t * SR)));
  const segRms = (a, b) => {
    const i0 = idx(a);
    const i1 = idx(b);
    let s = 0;
    for (let i = i0; i < i1; i++) s += L[i] * L[i] + R[i] * R[i];
    return Math.sqrt(s / Math.max(1, (i1 - i0) * 2));
  };
  // One-pole band helpers on the left channel.
  const onePole = (fc) => 1 - Math.exp((-2 * Math.PI * fc) / SR);
  const ratioBelow = (fc) => {
    const a = onePole(fc);
    let lp = 0;
    let low = 0;
    let mono = 0;
    for (let i = 0; i < frames; i++) {
      const x = L[i];
      mono += x * x;
      lp += a * (x - lp);
      low += lp * lp;
    }
    return low / (mono + 1e-12);
  };
  const ratioAbove = (fc) => {
    const a = onePole(fc);
    let lp = 0;
    let hi = 0;
    let mono = 0;
    for (let i = 0; i < frames; i++) {
      const x = L[i];
      mono += x * x;
      lp += a * (x - lp);
      const h = x - lp;
      hi += h * h;
    }
    return hi / (mono + 1e-12);
  };
  const bandRatio = (a, b, fc) => {
    const i0 = idx(a);
    const i1 = idx(b);
    const alpha = onePole(fc);
    let lp = 0;
    let s = 0;
    let h = 0;
    for (let i = 0; i < i1; i++) {
      const x = L[i];
      lp += alpha * (x - lp);
      if (i >= i0) {
        s += x * x;
        const hp = x - lp;
        h += hp * hp;
      }
    }
    return h / (s + 1e-12);
  };
  return {
    seconds: frames / SR,
    peak,
    rms,
    width,
    L,
    R,
    segRms,
    ratioBelow,
    ratioAbove,
    bandRatio,
  };
}

// ---------------------------------------------------------------- minigun ---

await test('minigun shot WAV: tight 0.3 s rotary-cannon round (44.1 kHz stereo 16-bit PCM)', async () => {
  assert.equal(MINIGUN_FILE, 'audio/sfx/minigun-shot.wav');
  assert.equal(MINIGUN_GAIN, 0.8);
  const w = loadWav(MINIGUN_FILE);
  assert.ok(w.seconds > 0.25 && w.seconds < 0.36, `duration ${w.seconds.toFixed(2)} s (must overlap at ~12 rounds/s)`);
  assert.ok(w.peak > 0.8 && w.peak <= 0.95, `peak ${w.peak.toFixed(3)} (loud, unclipped)`);
  assert.ok(w.rms > 0.12 && w.rms < 0.32, `rms ${w.rms.toFixed(3)}`);
  assert.ok(w.width > 0.01, `stereo width ${w.width.toFixed(4)}`);

  // Instant ignition transient, very fast decay so rapid fire stays crisp.
  const onset = w.segRms(0, 0.02);
  const body = w.segRms(0.02, 0.06);
  const decay1 = w.segRms(0.1, 0.15);
  const decay2 = w.segRms(0.2, 0.25);
  const end = w.segRms(w.seconds - 0.02, w.seconds);
  assert.ok(onset > 0.35, `sharp onset rms ${onset.toFixed(3)}`);
  assert.ok(body < onset && body > 0.15, `punchy body after the crack (${body.toFixed(3)})`);
  assert.ok(decay1 < body * 0.3, `fast decay (${body.toFixed(3)} -> ${decay1.toFixed(3)})`);
  assert.ok(decay2 < decay1 * 0.5, `tail fades out (${decay1.toFixed(4)} -> ${decay2.toFixed(4)})`);
  assert.ok(end < 0.01, `ends silently (${end.toFixed(4)})`);

  // Realistic gunshot spectrum: low thump + mid blast + bright supersonic crack.
  const low = w.ratioBelow(150);
  const high = w.ratioAbove(2000);
  assert.ok(low > 0.2, `low-end thump present (${(low * 100).toFixed(1)}%)`);
  assert.ok(high > 0.14, `bright muzzle crack present (${(high * 100).toFixed(1)}%)`);
  assert.ok(low + high < 0.85, 'solid mid-band blast present');

  // Rotary-action whine: narrow resonant bands chopped at the barrel rate.
  // Measure the 1.1–2.2 kHz band energy after the initial blast (0.04–0.14 s):
  // the spinning cluster persists as mechanical whirr while the crack is gone.
  const whirrBand = w.bandRatio(0.04, 0.14, 900);
  assert.ok(whirrBand > 0.05, `rotary mechanical band persists after the blast (${whirrBand.toFixed(3)})`);

  console.log(
    `      ${MINIGUN_FILE}: ${w.seconds.toFixed(2)} s, peak ${w.peak.toFixed(2)}, rms ${w.rms.toFixed(3)}, low ${(low * 100).toFixed(0)}%, high ${(high * 100).toFixed(0)}%`
  );
});

await test('minigun load/play: fetches once with retry, plays sample with per-round jitter, falls back to synth, respects mute', async () => {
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
    fx.ctx = { decodeAudioData: async () => ({ duration: 0.3, decoded: ++decoded }) };
    await fx.loadMinigun();
    assert.deepEqual(fetched, [MINIGUN_FILE]);
    assert.equal(fx.minigunBuffer, null);
    assert.equal(fx.minigunLoaded, false);
    await fx.loadMinigun(); // retry succeeds
    assert.deepEqual(fetched, [MINIGUN_FILE, MINIGUN_FILE]);
    assert.equal(decoded, 1);
    assert.equal(fx.minigunLoaded, true);
    await fx.loadMinigun(); // cached
    assert.equal(fetched.length, 2);
    assert.equal(decoded, 1);
  } finally {
    globalThis.fetch = origFetch;
  }

  const fx = new AudioFx();
  let started = 0;
  let synthCalls = 0;
  const rates = [];
  const gains = [];
  const buffersUsed = [];
  const dests = [];
  fx.playSynthMinigun = () => {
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
      return { gain: { value: 1 }, connect(dest) { gains.push(this.gain.value); dests.push(dest); } };
    },
  };
  fx.loadMinigun = () => Promise.resolve();

  fx.minigun(); // not loaded yet -> synth fallback
  assert.equal(synthCalls, 1, 'fallback used while the WAV is not loaded');
  assert.equal(started, 0);

  const wavBuffer = { duration: 0.3, id: 'minigun-shot' };
  fx.minigunBuffer = wavBuffer;
  fx.minigunLoaded = true;
  for (let i = 0; i < 40; i++) fx.minigun();
  assert.equal(started, 40, 'sample started for every round');
  assert.equal(synthCalls, 1, 'synth fallback no longer used');
  assert.ok(buffersUsed.every((b) => b === wavBuffer), 'only the minigun buffer is played');
  for (const r of rates) assert.ok(r >= 0.94 && r <= 1.06, `per-round pitch jitter in range (${r})`);
  assert.ok(new Set(rates).size > 5, 'pitch jitter varies between rounds');
  for (const g of gains) assert.ok(g >= MINIGUN_GAIN * 0.92 - 1e-9 && g <= MINIGUN_GAIN * 1.06 + 1e-9, `round gain jitter (${g})`);
  assert.ok(dests.every((d) => d === master), 'into the master bus');

  const before = started;
  fx.muted = true;
  fx.minigun();
  assert.equal(started, before, 'muted minigun is silent');
});

// ---------------------------------------------------------------- shotgun ---

await test('shotgun blast WAV: 1.15 s pump-action blast with boom, crack, tail and chk-chk (44.1 kHz stereo 16-bit PCM)', async () => {
  assert.equal(SHOTGUN_FILE, 'audio/sfx/shotgun-blast.wav');
  assert.equal(SHOTGUN_GAIN, 1.0);
  const w = loadWav(SHOTGUN_FILE);
  assert.ok(w.seconds > 0.95 && w.seconds < 1.35, `duration ${w.seconds.toFixed(2)} s`);
  assert.ok(w.peak > 0.8 && w.peak <= 0.95, `peak ${w.peak.toFixed(3)} (loud, unclipped)`);
  assert.ok(w.rms > 0.12 && w.rms < 0.32, `rms ${w.rms.toFixed(3)}`);
  assert.ok(w.width > 0.01, `stereo width ${w.width.toFixed(4)}`);

  // Violent onset -> rolling body -> gradually fading tail -> silent ending.
  const onset = w.segRms(0, 0.03);
  const body = w.segRms(0.03, 0.08);
  const mid = w.segRms(0.2, 0.35);
  const late = w.segRms(0.7, 0.85);
  const end = w.segRms(w.seconds - 0.05, w.seconds);
  assert.ok(onset > 0.45, `huge onset rms ${onset.toFixed(3)}`);
  assert.ok(body > 0.3 && body <= onset, `dense blast body (${body.toFixed(3)})`);
  assert.ok(mid < body * 0.5 && mid > 0.05, `blast decays into a long tail (${body.toFixed(2)} -> ${mid.toFixed(2)})`);
  assert.ok(late < mid && late > 0.005, `tail keeps fading (${mid.toFixed(3)} -> ${late.toFixed(3)})`);
  assert.ok(end < 0.012, `ends silently (${end.toFixed(4)})`);

  // Realistic shotgun spectrum: dominated by the deep chest-thumping boom,
  // with a real bright crack on top and early brightness > dark smoky tail.
  const low = w.ratioBelow(150);
  const high = w.ratioAbove(2000);
  assert.ok(low > 0.45, `deep low-end boom dominates (${(low * 100).toFixed(1)}%)`);
  assert.ok(high > 0.04, `bright muzzle crack present (${(high * 100).toFixed(1)}%)`);
  const earlyBright = w.bandRatio(0, 0.05, 2000);
  const lateBright = w.bandRatio(0.75, 1.05, 2000);
  assert.ok(earlyBright > lateBright * 3, `crack bright at the muzzle, dark smoky tail (${earlyBright.toFixed(2)} -> ${lateBright.toFixed(2)})`);

  // Pump-action "chk-chk": two high-frequency metallic clicks after the shot,
  // at ~0.42 s (slide back) and ~0.58 s (slide forward), each a clear HF spike
  // above the quiet gaps between them and after them.
  const hf = (a, b) => w.bandRatio(a, b, 1800) * w.segRms(a, b);
  const gap1 = hf(0.36, 0.4);
  const click1 = hf(0.415, 0.445);
  const gap2 = hf(0.52, 0.56);
  const click2 = hf(0.575, 0.605);
  const gap3 = hf(0.66, 0.72);
  assert.ok(click1 > gap1 * 1.8, `first pump click stands out (${click1.toFixed(4)} vs ${gap1.toFixed(4)})`);
  assert.ok(click2 > gap2 * 2.0, `second pump click stands out (${click2.toFixed(4)} vs ${gap2.toFixed(4)})`);
  assert.ok(click1 > gap3 * 1.8 && click2 > gap3 * 1.8, 'both clicks louder than the later tail');
  assert.ok(click1 > 0.003 && click2 > 0.004, `both clicks have real HF energy (${click1.toFixed(4)} / ${click2.toFixed(4)})`);

  console.log(
    `      ${SHOTGUN_FILE}: ${w.seconds.toFixed(2)} s, peak ${w.peak.toFixed(2)}, rms ${w.rms.toFixed(3)}, low ${(low * 100).toFixed(0)}%, high ${(high * 100).toFixed(0)}%, pump clicks ${click1.toFixed(4)} / ${click2.toFixed(4)}`
  );
});

await test('shotgun load/play: fetches once with retry, plays sample with small pitch/gain shift, falls back to synth, respects mute', async () => {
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
    fx.ctx = { decodeAudioData: async () => ({ duration: 1.15, decoded: ++decoded }) };
    await fx.loadShotgun();
    assert.deepEqual(fetched, [SHOTGUN_FILE]);
    assert.equal(fx.shotgunBuffer, null);
    assert.equal(fx.shotgunLoaded, false);
    await fx.loadShotgun(); // retry succeeds
    assert.deepEqual(fetched, [SHOTGUN_FILE, SHOTGUN_FILE]);
    assert.equal(decoded, 1);
    assert.equal(fx.shotgunLoaded, true);
    await fx.loadShotgun(); // cached
    assert.equal(fetched.length, 2);
    assert.equal(decoded, 1);
  } finally {
    globalThis.fetch = origFetch;
  }

  const fx = new AudioFx();
  let started = 0;
  let synthCalls = 0;
  const rates = [];
  const gains = [];
  const buffersUsed = [];
  const dests = [];
  fx.playSynthShotgun = () => {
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
      return { gain: { value: 1 }, connect(dest) { gains.push(this.gain.value); dests.push(dest); } };
    },
  };
  fx.loadShotgun = () => Promise.resolve();

  fx.shotgun(); // not loaded yet -> synth fallback
  assert.equal(synthCalls, 1, 'fallback used while the WAV is not loaded');
  assert.equal(started, 0);

  const wavBuffer = { duration: 1.15, id: 'shotgun-blast' };
  fx.shotgunBuffer = wavBuffer;
  fx.shotgunLoaded = true;
  for (let i = 0; i < 30; i++) fx.shotgun();
  assert.equal(started, 30, 'sample started for every blast');
  assert.equal(synthCalls, 1, 'synth fallback no longer used');
  assert.ok(buffersUsed.every((b) => b === wavBuffer), 'only the shotgun buffer is played');
  for (const r of rates) assert.ok(r >= 0.95 && r <= 1.05, `pitch shift in range (${r})`);
  assert.ok(new Set(rates).size > 4, 'slight random pitch shift gives variety across blasts');
  for (const g of gains) assert.ok(g >= SHOTGUN_GAIN * 0.95 - 1e-9 && g <= SHOTGUN_GAIN * 1.05 + 1e-9, `blast gain jitter (${g})`);
  assert.ok(dests.every((d) => d === master), 'into the master bus');

  const before = started;
  fx.muted = true;
  fx.shotgun();
  assert.equal(started, before, 'muted shotgun is silent');
});

// --------------------------------------------------------------- game wiring ---

await test('shotgun is the only weapon calling audio.shotgun() and the machine gun is the only weapon calling audio.minigun()', async () => {
  const rng = createRng(707);
  const effects = {
    particles: [], beams: [],
    reset() { this.particles.length = 0; this.beams.length = 0; },
    spawnExplosion() {}, spawnDust() {}, spawnColorBurst() {}, addBeam() {}, addParticle() {},
  };
  const audio = {
    shoots: 0, explosions: 0, pickups: 0, missiles: 0, hits: 0, miniguns: 0, shotguns: 0,
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
    missile() { this.missiles++; },
    hit() { this.hits++; },
    minigun() { this.miniguns++; },
    shotgun() { this.shotguns++; },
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

  // blaster: generic shoot only
  game.fire(ray, 't');
  assert.equal(audio.shoots, 1);
  assert.equal(audio.miniguns, 0);
  assert.equal(audio.shotguns, 0);

  // shotgun -> audio.shotgun() once per shot, never minigun / generic shoot
  game.setWeapon('shotgun');
  const shotsBefore = audio.shoots;
  const resS = game.fire(ray, 't');
  assert.equal(resS.weapon, 'shotgun');
  assert.equal(resS.pellets, WEAPONS.shotgun.pellets);
  assert.equal(audio.shotguns, 1, 'shotgun blast sound played once');
  assert.equal(audio.miniguns, 0);
  assert.equal(audio.shoots, shotsBefore, 'generic shoot sound not used by shotgun');

  // machine gun -> audio.minigun() once per round, never shotgun / generic shoot
  game.setWeapon('machinegun');
  const beforeM = audio.miniguns;
  for (let i = 0; i < 5; i++) {
    const resM = game.fire(ray, 't');
    assert.equal(resM.weapon, 'machinegun');
  }
  assert.equal(audio.miniguns, beforeM + 5, 'one minigun round sound per bullet');
  assert.equal(audio.shotguns, 1);

  // homing + annihilator never trigger minigun or shotgun sounds
  game.setWeapon('homing');
  game.fire(ray, 't');
  game.setWeapon('annihilator');
  game.fire(ray, 't');
  assert.equal(audio.miniguns, beforeM + 5);
  assert.equal(audio.shotguns, 1);

  // legacy audio stub without shotgun()/minigun() falls back to shoot()
  const legacy = { shoots: 0, shoot() { this.shoots++; }, explode() {}, pickup() {}, missile() {}, hit() {} };
  const game2 = new Game({ rng: createRng(708), effects, audio: legacy, debris, explosions });
  game2.reset();
  game2.setStars([]);
  game2.setWeapon('shotgun');
  game2.fire(ray, 't');
  game2.setWeapon('machinegun');
  game2.fire(ray, 't');
  assert.equal(legacy.shoots, 2, 'missing weapon methods fall back to generic shoot()');
});

console.log(`\n${passed} weapon sound tests passed.`);
