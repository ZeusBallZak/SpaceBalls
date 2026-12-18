// Fart weapon tests: `node tests/fart.test.mjs`
// Joke non-weapon: every trigger pull plays one of 5 pre-generated fart sounds
// at random and spawns green clouds right in front of the player that slowly
// rise and fade out. Completely harmless.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import {
  Game,
  WEAPONS,
  POWERUP_TYPES,
  FART_COLOR,
  FART_CLOUD_COLOR,
  FART_CLOUD_COUNT,
  FART_CLOUD_LIFE_MIN,
  FART_CLOUD_LIFE_MAX,
  FART_CLOUD_RISE,
} from '../src/game.js';
import { Effects } from '../src/effects.js';
import { AudioFx, FART_FILES, FART_GAIN, VOICE_LINES } from '../src/audio.js';
import { PLANET_HP } from '../src/game.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEAD = [0, 1.6, 0.4];
const RAY = { origin: HEAD.slice(), dir: [0, 0, -1] };
const PLACEMENT = {
  floorY: 0,
  roomMap: null,
  hitCandidates: [],
  bounds: { minX: -1.2, maxX: 1.2, minY: 0.9, maxY: 2.1, minZ: -3.4, maxZ: -1.5 },
  samplePoint: (r) => [r.range(-1.2, 1.2), r.range(0.9, 2.1), r.range(-3.4, -1.5)],
};
const CTX = { headPos: HEAD, floorY: 0, aimRays: [], placement: PLACEMENT, allowSpawn: false };

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}
async function testAsync(name, fn) {
  await fn();
  passed++;
  console.log('  ✓ ' + name);
}

function parseWav(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF', 'RIFF header');
  assert.equal(buf.toString('ascii', 8, 12), 'WAVE', 'WAVE header');
  let offset = 12;
  let fmt = null;
  let data = null;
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
      data = buf.subarray(body, body + Math.min(size, buf.length - body));
    }
    offset = body + size + (size % 2);
  }
  return { fmt, data };
}

function makeGame(seed = 1) {
  const rng = createRng(seed);
  const effects = new Effects();
  const audio = {
    farts: 0, shoots: 0, explosions: 0, pickups: 0,
    fart() { this.farts++; },
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
  };
  const debris = {
    calls: [], shipCalls: [],
    clear() { this.calls.length = 0; this.shipCalls.length = 0; },
    shatter(planet, dir, opts) { this.calls.push({ planet, dir, opts }); },
    shatterShip(ship, dir, opts) { this.shipCalls.push({ ship, dir, opts }); },
  };
  const explosions = {
    calls: [],
    clear() { this.calls.length = 0; },
    spawn(pos, opts) { this.calls.push({ pos, opts }); },
  };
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
test('fart is a harmless 13-ammo toxic-green crystal weapon with equal spawn weight and its own voice line', () => {
  const def = WEAPONS.fart;
  assert.ok(def, 'WEAPONS.fart exists');
  assert.equal(def.name, 'Fart');
  assert.equal(def.ammo, 13, '13 trigger pulls');
  assert.ok(def.cooldown > 0.1 && def.cooldown < 1.5);
  assert.equal(def.cloudCount, FART_CLOUD_COUNT);
  assert.equal(FART_CLOUD_COUNT, 14);
  assert.equal(def.cloudLifeMin, FART_CLOUD_LIFE_MIN);
  assert.equal(def.cloudLifeMax, FART_CLOUD_LIFE_MAX);
  assert.ok(FART_CLOUD_LIFE_MIN >= 1 && FART_CLOUD_LIFE_MAX > FART_CLOUD_LIFE_MIN);
  assert.equal(def.cloudRise, FART_CLOUD_RISE);
  assert.ok(FART_CLOUD_RISE > 0 && FART_CLOUD_RISE < 1);
  // toxic green crystal and green gas cloud
  assert.ok(FART_COLOR[1] > FART_COLOR[0] && FART_COLOR[1] > FART_COLOR[2], 'crystal is green');
  assert.ok(FART_CLOUD_COLOR[1] > FART_CLOUD_COLOR[0] && FART_CLOUD_COLOR[1] > FART_CLOUD_COLOR[2], 'cloud is green');
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], FART_COLOR[i], `crystal colour component ${i}`);
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'fart') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `fart colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('fart'), 'fart crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);
  const ft = POWERUP_TYPES.find((t) => t.type === 'fart');
  assert.equal(ft.weight, 1);

  const { game } = makeGame(5);
  const picks = {};
  for (let i = 0; i < 4500; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/4500)`);

  assert.equal(VOICE_LINES.fart, 'audio/voice/fart.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.fart)), 'fart.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.fart, 'function', 'AudioFx.fart() exists');
  assert.equal(typeof AudioFx.prototype.playSynthFart, 'function', 'synthesized fallback exists');
  assert.equal(FART_FILES.length, 5, '5 pre-generated fart sound files');
  assert.equal(new Set(FART_FILES).size, 5, 'all 5 fart files are distinct paths');
  assert.ok(FART_GAIN > 0.5 && FART_GAIN <= 1.2);
  assert.ok(fs.existsSync(path.join(root, 'scripts', 'generate-farts.mjs')), 'offline generator script exists');
});

// ------------------------------------------------------ audio files + API ----
test('5 royalty-free fart WAVs exist: valid PCM WAVs, audible, non-silent and distinct', () => {
  const buffers = [];
  for (let i = 0; i < 5; i++) {
    const url = FART_FILES[i];
    assert.equal(url, `audio/sfx/fart${i + 1}.wav`);
    const file = path.join(root, url);
    assert.ok(fs.existsSync(file), `${file} exists`);
    const buf = fs.readFileSync(file);
    const { fmt, data } = parseWav(buf);
    assert.ok(fmt && data && data.length > 1000, `${url}: fmt + data chunks`);
    assert.ok(fmt.audioFormat === 1 || fmt.audioFormat === 3, `${url}: PCM/float WAV (format ${fmt.audioFormat})`);
    assert.ok([1, 2].includes(fmt.channels), `${url}: mono or stereo`);
    assert.ok([16, 24, 32].includes(fmt.bitsPerSample), `${url}: 16/24/32-bit`);
    assert.ok(fmt.sampleRate >= 8000 && fmt.sampleRate <= 96000, `${url}: sample rate ${fmt.sampleRate}`);
    const bytesPerSample = fmt.bitsPerSample / 8;
    const frameBytes = bytesPerSample * fmt.channels;
    const frames = Math.floor(data.length / frameBytes);
    const seconds = frames / fmt.sampleRate;
    assert.ok(seconds > 0.15 && seconds < 5, `${url}: duration ${seconds.toFixed(2)} s`);
    const readSample = (offset) => {
      if (fmt.audioFormat === 3) return data.readFloatLE(offset);
      if (fmt.bitsPerSample === 16) return data.readInt16LE(offset) / 32768;
      if (fmt.bitsPerSample === 24) return data.readIntLE(offset, 3) / 8388608;
      return data.readInt32LE(offset) / 2147483648;
    };
    let peak = 0, sumSq = 0, count = 0;
    for (let f = 0; f < frames; f++) {
      for (let c = 0; c < fmt.channels; c++) {
        const v = readSample(f * frameBytes + c * bytesPerSample);
        if (!Number.isFinite(v)) continue;
        peak = Math.max(peak, Math.abs(v));
        sumSq += v * v;
        count++;
      }
    }
    const rms = Math.sqrt(sumSq / Math.max(1, count));
    assert.ok(peak > 0.05, `${url}: audible peak ${peak.toFixed(2)}`);
    assert.ok(peak <= 1.0001, `${url}: not clipped beyond full scale (${peak.toFixed(2)})`);
    assert.ok(rms > 0.01, `${url}: non-silent rms ${rms.toFixed(3)}`);
    buffers.push(data);
    console.log(`      fart${i + 1}: ${seconds.toFixed(2)} s, ${fmt.sampleRate} Hz, ${fmt.channels === 1 ? 'mono' : 'stereo'}, ${fmt.bitsPerSample}-bit, peak ${peak.toFixed(2)}, rms ${rms.toFixed(3)}`);
  }
  for (let i = 0; i < 5; i++) {
    for (let j = i + 1; j < 5; j++) {
      assert.ok(!buffers[i].equals(buffers[j]), `fart${i + 1} and fart${j + 1} are different sounds`);
    }
  }
});

await testAsync('AudioFx.loadFarts fetches/decodes all 5 files and fart() randomly plays one of them with pitch/gain jitter', async () => {
  const origFetch = globalThis.fetch;
  const fetched = [];
  globalThis.fetch = async (url) => {
    fetched.push(url);
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
  };
  try {
    const fx = new AudioFx();
    let decodeCount = 0;
    const started = [];
    const makeSource = () => ({
      buffer: null,
      playbackRate: { value: 1 },
      connect() {},
      start() { started.push({ buffer: this.buffer, rate: this.playbackRate.value }); },
    });
    const makeParam = (value = 1) => ({
      value,
      setValueAtTime() {},
      exponentialRampToValueAtTime() {},
      linearRampToValueAtTime() {},
    });
    const makeGain = () => ({ gain: makeParam(1), connect() {} });
    fx.ctx = {
      state: 'running',
      currentTime: 0,
      resume() { return Promise.resolve(); },
      decodeAudioData: async () => ({ id: ++decodeCount }),
      createBufferSource: makeSource,
      createGain: makeGain,
      createOscillator: () => ({ type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} }),
      createBiquadFilter: () => ({ type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, Q: { value: 1 }, connect() {} }),
    };
    fx.master = makeGain();
    await fx.loadFarts();
    assert.deepEqual(fetched.slice().sort(), FART_FILES.slice().sort(), 'all 5 fart WAVs fetched');
    assert.equal(fx.fartBuffers.length, 5, 'all 5 decoded into fartBuffers');
    assert.equal(fx.fartLoadedUrls.size, 5);
    // calling again does not re-fetch
    await fx.loadFarts();
    assert.equal(fetched.length, 5);

    // random selection cycles through all 5 sounds
    const origRandom = Math.random;
    const seen = new Set();
    try {
      for (const r of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        Math.random = () => r;
        fx.fart();
      }
    } finally {
      Math.random = origRandom;
    }
    assert.equal(started.length, 5, '5 farts played');
    for (const s of started) {
      seen.add(fx.fartBuffers.indexOf(s.buffer));
      assert.ok(s.rate >= 0.9 && s.rate <= 1.12, `pitch jitter ${s.rate.toFixed(2)}`);
    }
    assert.deepEqual([...seen].sort((a, b) => a - b), [0, 1, 2, 3, 4], 'random selection can play every one of the 5 sounds');

    // sampleFiles + preloadAll include the 5 fart files
    const files = fx.sampleFiles();
    for (const u of FART_FILES) assert.ok(files.includes(u), `sampleFiles includes ${u}`);

    // muted -> silent
    fx.muted = true;
    fx.fart();
    assert.equal(started.length, 5, 'muted fart plays nothing');
    fx.muted = false;

    // no buffers loaded -> synth fallback & retry fetch (does not throw)
    fetched.length = 0;
    fx.fartBuffers.length = 0;
    fx.fartLoadedUrls.clear();
    let synthStarted = 0;
    fx.ctx.createOscillator = () => ({ type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() { synthStarted++; }, stop() {} });
    fx.ctx.createBiquadFilter = () => ({ type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, Q: { value: 1 }, connect() {} });
    fx.fart();
    assert.ok(synthStarted >= 1, `synth fallback plays a buzz when samples are unavailable (${synthStarted} oscillators started)`);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(fetched.length, 5, 'missing samples are retried on demand');
  } finally {
    globalThis.fetch = origFetch;
  }
});

// ------------------------------------------------------------ game firing ---
test('firing the fart weapon plays a random fart audio, spawns green clouds right in front of the player that rise and fade, and never harms anything', () => {
  const { game, effects, audio, debris, explosions } = makeGame(91);
  game.reset();
  game.setStars([]);
  const planet = addPlanet(game, 0, 1.6, -1.6, 0.22);
  game.setWeapon('fart');
  assert.equal(game.weapon.ammo, 13, '13 farts');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'fart');
  assert.equal(info.name, 'Fart');
  assert.equal(info.active, true);

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'fart');
  assert.equal(game.weapon.ammo, 12, 'one ammo per trigger pull');
  assert.equal(audio.farts, 1, 'fart sound triggered');
  assert.equal(audio.shoots, 0, 'not the blaster');
  assert.equal(effects.particles.length, FART_CLOUD_COUNT, 'one green cloud of 14 puffs spawned');

  const dir = RAY.dir;
  for (const p of effects.particles) {
    // green gas colour
    assert.ok(p.g > p.r * 1.4 && p.g > p.b * 2.0, `green cloud particle (rgb ${p.r.toFixed(2)}, ${p.g.toFixed(2)}, ${p.b.toFixed(2)})`);
    assert.ok(p.g > 0.65 && p.g <= 1.0, 'bright green channel');
    // right in front of the player along the aim direction
    const rx = p.x - HEAD[0], ry = p.y - HEAD[1], rz = p.z - HEAD[2];
    const along = rx * dir[0] + ry * dir[1] + rz * dir[2];
    assert.ok(along > 0.25 && along < 0.9, `cloud puff sits in front of the player (along=${along.toFixed(2)} m)`);
    const side = Math.hypot(rx - dir[0] * along, ry - dir[1] * along, rz - dir[2] * along);
    assert.ok(side < 0.42, `cloud stays close to the front cone (side=${side.toFixed(2)} m)`);
    // slowly rising + fades out
    assert.ok(p.vy > 0.1, `cloud starts rising (vy=${p.vy.toFixed(2)})`);
    assert.ok(p.gravity < 0, 'negative gravity keeps the cloud drifting upward');
    assert.ok(p.drag > 0 && p.drag < 1, 'gentle drag');
    assert.ok(p.life >= FART_CLOUD_LIFE_MIN - 1e-9 && p.life <= FART_CLOUD_LIFE_MAX + 1e-9, `life ${p.life.toFixed(2)} s in [${FART_CLOUD_LIFE_MIN}, ${FART_CLOUD_LIFE_MAX}]`);
    assert.equal(p.maxLife, p.life);
    assert.ok(p.a > 0.2 && p.a <= 0.55, 'soft translucent cloud');
    assert.ok(p.size > 0.05 && p.size < 0.25, 'large soft puff');
  }

  // clouds rise and fade (effects.update + renderer alpha = a * life/maxLife)
  const before = effects.particles.map((p) => ({ y: p.y, life: p.life, maxLife: p.maxLife, a: p.a }));
  effects.update(0.6);
  const after = effects.particles;
  assert.equal(after.length, FART_CLOUD_COUNT, 'cloud puffs still alive after 0.6 s');
  let rose = 0;
  for (let i = 0; i < after.length; i++) {
    if (after[i].y > before[i].y) rose++;
    assert.ok(after[i].life < before[i].life, 'life counts down (renderer fades alpha by life/maxLife)');
    assert.ok(after[i].life / after[i].maxLife < 1, 'fading out over its lifetime');
  }
  assert.ok(rose > FART_CLOUD_COUNT * 0.7, `cloud rises slowly upward (${rose}/${FART_CLOUD_COUNT} puffs higher after 0.6 s)`);
  // fade fully out after max lifetime
  effects.update(FART_CLOUD_LIFE_MAX + 0.2);
  assert.equal(effects.particles.length, 0, 'clouds fade out and disappear');

  // harmless: planet untouched, no score/debris/explosions; fire 3 more farts
  const beforeParticles = effects.particles.length;
  for (let k = 0; k < 3; k++) game.fire(RAY, 'test');
  assert.equal(game.weapon.ammo, 9);
  assert.equal(audio.farts, 4, 'every trigger press triggers a fart sound');
  assert.equal(effects.particles.length, beforeParticles + 3 * FART_CLOUD_COUNT, 'each press spawns its own green cloud');
  assert.equal(game.planets.includes(planet), true, 'planet untouched');
  assert.equal(planet.hp, PLANET_HP, 'no damage');
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(audio.pickups, 0);

  // aiming straight up still puffs a cloud in front (harmless in every direction)
  effects.reset();
  const upRay = { origin: HEAD.slice(), dir: [0, 1, 0] };
  game.fire(upRay, 'test');
  assert.equal(effects.particles.length, FART_CLOUD_COUNT);
  for (const p of effects.particles) {
    assert.ok(p.y - HEAD[1] > 0.25, 'cloud spawns above/in front when aiming upward');
    assert.ok(p.g > p.r * 1.4 && p.g > p.b * 2.0, 'still green');
    assert.ok(p.vy > 0, 'still rises');
  }

  // last fart -> reverts to blaster
  game.weapon = { type: 'fart', ammo: 1 };
  game.fire(RAY, 'test');
  assert.equal(game.weapon.type, 'blaster', 'after last fart reverts to blaster');
  assert.equal(game.weapon.ammo, Infinity);
});

// ----------------------------------------------------------- wiring checks --
test('fart weapon is wired into game, audio loader, landing page and README', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'fart') return this.fireFart("));
  assert.ok(game.includes('fireFart(') && game.includes('spawnFartCloud('));
  assert.ok(game.includes('FART_CLOUD_COLOR') && game.includes('FART_CLOUD_COUNT') && game.includes('gravity: -rise'));
  const audio = read('src/audio.js');
  assert.ok(audio.includes('FART_FILES') && audio.includes('loadFarts()') && audio.includes('fart()'));
  assert.ok(audio.includes('this.loadFarts()') && audio.includes('fartBuffers'));
  assert.ok(audio.includes("fart: 'audio/voice/fart.wav'"));
  assert.ok(read('scripts/generate-voice.ps1').includes('"fart"'));
  const html = read('index.html');
  assert.ok(/fart/i.test(html), 'landing page mentions the fart weapon');
  const readme = read('README.md');
  assert.ok(/Fart/i.test(readme) && readme.includes('fart1.wav'), 'README documents the Fart weapon + sound files');
  assert.ok(fs.existsSync(path.join(root, 'audio', 'voice', 'fart.wav')));
});

console.log(`\n${passed} fart tests passed.`);
