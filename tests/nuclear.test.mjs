// Unique Annihilator nuclear explosion sound tests: `node tests/nuclear.test.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AudioFx,
  EXPLOSION_FILES,
  NUCLEAR_FILE,
  NUCLEAR_GAIN,
} from '../src/audio.js';
import { createRng } from '../src/rng.js';
import { Game } from '../src/game.js';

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

// Lightweight RMS helper for the regular explosions (for the "distinct" check).
function wavRms(rel, a, b) {
  const buf = fs.readFileSync(path.join(root, rel));
  const { dataOffset } = parseWav(buf);
  const frames = (buf.length - dataOffset) / 4;
  const SR = 44100;
  let s = 0;
  let c = 0;
  for (let i = Math.floor(a * SR); i < Math.min(frames, Math.floor(b * SR)); i++) {
    const l = buf.readInt16LE(dataOffset + i * 4) / 32768;
    const r = buf.readInt16LE(dataOffset + i * 4 + 2) / 32768;
    s += l * l + r * r;
    c += 2;
  }
  return Math.sqrt(s / Math.max(1, c));
}

await test('nuclear explosion WAV exists: 4.6 s 44.1 kHz stereo 16-bit PCM, longer and heavier than the regular explosions', async () => {
  assert.equal(NUCLEAR_FILE, 'audio/sfx/nuclear-explosion.wav');
  assert.equal(NUCLEAR_GAIN, 0.85);
  const file = path.join(root, NUCLEAR_FILE);
  assert.ok(fs.existsSync(file), `${NUCLEAR_FILE} should exist`);
  const buf = fs.readFileSync(file);
  const { fmt, dataOffset, dataSize } = parseWav(buf);
  assert.ok(fmt, 'fmt chunk');
  assert.equal(fmt.audioFormat, 1, 'PCM');
  assert.equal(fmt.channels, 2, 'stereo');
  assert.equal(fmt.bitsPerSample, 16, '16-bit');
  assert.equal(fmt.sampleRate, 44100, '44.1 kHz');
  const frames = dataSize / 4;
  const seconds = frames / fmt.sampleRate;
  assert.ok(seconds > 4.3 && seconds < 5.0, `duration ${seconds.toFixed(2)} s`);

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
  assert.ok(peak > 0.8 && peak <= 0.95, `peak ${peak.toFixed(3)} (loud, unclipped)`);
  assert.ok(rms > 0.18 && rms < 0.4, `rms ${rms.toFixed(3)} (dense, heavy blast)`);
  assert.ok(width > 0.03, `stereo width ${width.toFixed(4)} (rolling thunder panned L/R)`);

  const SR = fmt.sampleRate;
  const segRms = (a, b) => {
    const i0 = Math.max(0, Math.floor(a * SR));
    const i1 = Math.min(frames, Math.floor(b * SR));
    let s = 0;
    for (let i = i0; i < i1; i++) s += L[i] * L[i] + R[i] * R[i];
    return Math.sqrt(s / Math.max(1, (i1 - i0) * 2));
  };
  const onset = segRms(0, 0.1);
  const boom = segRms(0.15, 0.35);
  const roll1 = segRms(1.0, 1.5);
  const roll2 = segRms(1.8, 2.8);
  const roll3 = segRms(3.0, 3.6);
  const late = segRms(4.2, 4.5);
  const end = segRms(4.57, 4.6);
  assert.ok(onset > 0.45, `huge shock-front onset rms ${onset.toFixed(3)}`);
  assert.ok(boom > 0.4, `massive main boom rms ${boom.toFixed(3)}`);
  assert.ok(roll1 > 0.15, `first rolling thunder swell still strong at 1-1.5 s (${roll1.toFixed(3)})`);
  assert.ok(roll2 > 0.07, `deep thunder keeps rolling at 1.8-2.8 s (${roll2.toFixed(3)})`);
  assert.ok(roll3 > 0.025, `long tail still rumbling at 3-3.6 s (${roll3.toFixed(3)})`);
  assert.ok(roll1 < onset && roll2 < roll1 && roll3 < roll2, 'decays through the rolling thunder');
  assert.ok(late < roll3 * 0.6, `fades out at the end (${roll3.toFixed(3)} -> ${late.toFixed(3)})`);
  assert.ok(end < 0.01, `ends silently (${end.toFixed(4)})`);

  // spectrum: powerful sub-bass rumble + sharp shock crack; darkens over time
  const onePole = (fc) => 1 - Math.exp((-2 * Math.PI * fc) / SR);
  const ratioBelow = (fc) => {
    const a = onePole(fc);
    let lp = 0, low = 0, mono = 0;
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
    let lp = 0, hi = 0, mono = 0;
    for (let i = 0; i < frames; i++) {
      const x = L[i];
      mono += x * x;
      lp += a * (x - lp);
      const h = x - lp;
      hi += h * h;
    }
    return hi / (mono + 1e-12);
  };
  const bandBright = (a, b, fc) => {
    const i0 = Math.floor(a * SR), i1 = Math.min(frames, Math.floor(b * SR));
    const alpha = onePole(fc);
    let lp = 0, s = 0, h = 0;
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
  const low = ratioBelow(120);
  const high = ratioAbove(2000);
  assert.ok(low > 0.45, `deep sub-bass pressure wave dominates (${(low * 100).toFixed(1)}% below 120 Hz)`);
  assert.ok(high > 0.015, `bright shock-front crack present (${(high * 100).toFixed(1)}% above 2 kHz)`);
  const brightEarly = bandBright(0, 0.1, 2000);
  const brightLate = bandBright(2.0, 3.0, 2000);
  assert.ok(brightEarly > brightLate * 3, `brighter blast at first, darker rumble later (${brightEarly.toFixed(2)} -> ${brightLate.toFixed(2)})`);

  // distinct from the 4 regular explosion samples: all of them are much shorter
  // and have completely faded out by 3 s, while the nuclear blast is still
  // rolling thunder there
  for (const rel of EXPLOSION_FILES) {
    const eb = fs.readFileSync(path.join(root, rel));
    const { dataOffset: eo, dataSize: es } = parseWav(eb);
    const eSeconds = es / 4 / 44100;
    assert.ok(seconds > eSeconds + 1.5, `nuclear (${seconds.toFixed(1)} s) is far longer than ${rel} (${eSeconds.toFixed(1)} s)`);
    assert.ok(wavRms(rel, 1.8, 2.8) < 0.06, `${rel} has faded by 1.8-2.8 s`);
    assert.ok(wavRms(rel, 3.0, 3.6) < 0.01, `${rel} is silent at 3-3.6 s`);
  }
  assert.ok(roll2 > 0.07 && roll2 > 1.5 * 0.049, 'nuclear tail at 1.8-2.8 s is louder than any regular explosion tail');
  console.log(
    `      ${NUCLEAR_FILE}: ${seconds.toFixed(2)} s, peak ${peak.toFixed(2)}, rms ${rms.toFixed(3)}, low ${(low * 100).toFixed(0)}%, high ${(high * 100).toFixed(1)}%, thunder rms 1.8-2.8 s ${roll2.toFixed(3)}`
  );
});

await test('AudioFx.loadNuclear fetches and decodes the WAV once, retrying after a failed fetch', async () => {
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
    fx.ctx = { decodeAudioData: async () => ({ duration: 4.6, decoded: ++decoded }) };
    await fx.loadNuclear();
    assert.deepEqual(fetched, [NUCLEAR_FILE]);
    assert.equal(fx.nuclearBuffer, null);
    assert.equal(fx.nuclearLoaded, false);
    await fx.loadNuclear(); // retry succeeds
    assert.deepEqual(fetched, [NUCLEAR_FILE, NUCLEAR_FILE]);
    assert.equal(decoded, 1);
    assert.equal(fx.nuclearLoaded, true);
    await fx.loadNuclear(); // cached
    assert.equal(fetched.length, 2);
    assert.equal(decoded, 1);
  } finally {
    globalThis.fetch = origFetch;
  }
});

await test('AudioFx.nuclear plays the nuclear sample with a tiny pitch shift; synth fallback when unloaded; silent when muted', async () => {
  const fx = new AudioFx();
  let started = 0;
  let synthCalls = 0;
  const rates = [];
  const gains = [];
  const buffersUsed = [];
  const dests = [];
  fx.playSynthNuclear = () => {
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
  fx.loadNuclear = () => Promise.resolve();

  fx.nuclear(); // not loaded yet -> synth fallback
  assert.equal(synthCalls, 1, 'fallback used while the WAV is not loaded');
  assert.equal(started, 0);

  const wavBuffer = { duration: 4.6, id: 'nuclear-explosion' };
  fx.nuclearBuffer = wavBuffer;
  fx.nuclearLoaded = true;
  for (let i = 0; i < 24; i++) fx.nuclear();
  assert.equal(started, 24, 'nuclear sample started for every Annihilator shot');
  assert.equal(synthCalls, 1, 'synth fallback no longer used');
  assert.ok(buffersUsed.every((b) => b === wavBuffer), 'only the nuclear buffer is played');
  for (const r of rates) assert.ok(r >= 0.985 && r <= 1.015, `pitch shift in range (${r})`);
  assert.ok(gains.every((g) => g === NUCLEAR_GAIN), 'routed through NUCLEAR_GAIN');
  assert.ok(dests.every((d) => d === master), 'into the master bus');

  const before = started;
  fx.muted = true;
  fx.nuclear();
  assert.equal(started, before, 'muted nuclear sound is silent');
  assert.equal(synthCalls, 1);
});

await test('only the Annihilator plays the nuclear explosion sound (unique to its firing)', async () => {
  const rng = createRng(909);
  const effects = {
    particles: [], beams: [],
    reset() { this.particles.length = 0; this.beams.length = 0; },
    spawnExplosion() {}, spawnDust() {}, spawnColorBurst() {}, addBeam() {}, addParticle() {},
  };
  const audio = {
    shoots: 0, explosions: 0, pickups: 0, missiles: 0, hits: 0, miniguns: 0, shotguns: 0, nuclears: 0,
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
    missile() { this.missiles++; },
    hit() { this.hits++; },
    minigun() { this.miniguns++; },
    shotgun() { this.shotguns++; },
    nuclear() { this.nuclears++; },
  };
  const debris = { chunks: [], clear() {}, shatter() {}, shatterShip() {} };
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
  game.powerupTimer = 1e9;
  game.shipTimer = 1e9;
  game.update(1 / 60, { headPos: ray.origin, floorY: 0, aimRays: [], placement, allowSpawn: false });

  // every other weapon: never plays the nuclear sound
  game.fire(ray, 't'); // blaster
  for (const type of ['shotgun', 'supershotgun', 'machinegun', 'duallasers', 'quadlaser', 'sinewavenator', 'starpower', 'fan', 'powerspray', 'homing']) {
    game.setWeapon(type);
    game.fire(ray, 't');
  }
  assert.equal(audio.nuclears, 0, 'no other weapon plays the nuclear explosion');

  // Annihilator with empty field: still fires its unique nuclear sound once
  game.setWeapon('annihilator');
  const resEmpty = game.fire(ray, 't');
  assert.equal(resEmpty.hitCount, 0);
  assert.equal(audio.nuclears, 1, 'Annihilator plays the nuclear explosion even when nothing is hit');
  assert.equal(audio.explosions, 0, 'generic explosion sound is not used by the Annihilator');

  // Annihilator with planets in play: still exactly one nuclear explosion,
  // never the generic explode() sample
  game.setWeapon('annihilator');
  const debris2 = { chunks: [], clear() {}, shatter() {}, shatterShip() {} };
  const explosions2 = { sprites: [], clear() {}, spawn() {} };
  const audio2 = { ...audio, nuclears: 0, explosions: 0, shoot() {}, explode() { this.explosions++; }, pickup() {}, missile() {}, hit() {}, minigun() {}, shotgun() {}, nuclear() { this.nuclears++; } };
  const game2 = new Game({ rng: createRng(910), effects, audio: audio2, debris: debris2, explosions: explosions2 });
  game2.reset();
  game2.setStars([]);
  game2.powerupTimer = 1e9;
  game2.shipTimer = 1e9;
  for (let i = 0; i < 50; i++) game2.update(1 / 60, { headPos: ray.origin, floorY: 0, aimRays: [], placement });
  for (const p of game2.planets) p.spawnTime = -100;
  assert.ok(game2.planets.length >= 1, 'planets available');
  game2.setWeapon('annihilator');
  const res = game2.fire(ray, 't');
  assert.ok(res.planetsHit >= 1);
  assert.equal(audio2.nuclears, 1, 'one nuclear explosion for the Annihilator burst');
  assert.equal(audio2.explosions, 0, 'no generic explosion sound layered on top');

  // legacy audio stub without nuclear(): falls back to the regular explode()
  const legacyCalls = { explode: 0 };
  const legacy = { shoot() {}, explode() { legacyCalls.explode++; }, pickup() {}, missile() {}, hit() {} };
  const game3 = new Game({ rng: createRng(911), effects, audio: legacy, debris: debris2, explosions: explosions2 });
  game3.reset();
  game3.setStars([]);
  game3.powerupTimer = 1e9;
  game3.shipTimer = 1e9;
  for (let i = 0; i < 50; i++) game3.update(1 / 60, { headPos: ray.origin, floorY: 0, aimRays: [], placement });
  for (const p of game3.planets) p.spawnTime = -100;
  game3.setWeapon('annihilator');
  game3.fire(ray, 't');
  assert.ok(legacyCalls.explode >= 1, 'legacy stub falls back to explode()');
});

console.log(`\n${passed} nuclear explosion sound tests passed.`);
