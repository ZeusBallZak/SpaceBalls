// Pre-calculates 4 different fireball explosion sound effects as WAV files.
//
// Usage: node scripts/generate-explosions.mjs
// Output: audio/sfx/explosion1.wav ... explosion4.wav
//         (16-bit stereo PCM WAV, 44.1 kHz, 1.6 - 2.4 s)
//
// Each effect is synthesized offline (no samples, no dependencies) from
// layered physical-ish components:
//   * a saturated sub-bass boom with a downward pitch glide,
//   * a broadband blast noise whose low-pass cutoff collapses over time,
//   * a short bright crack / snap transient at onset,
//   * a turbulent low-mid "fireball" roar with random amplitude billow,
//   * sparse crackling debris pops decaying through the tail.
// The same generator is pure JS, so the files are deterministic.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const OUT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'audio', 'sfx');

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// RBJ biquad with transposed direct form II.
class Biquad {
  constructor() {
    this.z1 = 0;
    this.z2 = 0;
    this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0;
  }
  lowpass(fc, q) {
    const f = Math.min(SR * 0.45, Math.max(20, fc));
    const w = (2 * Math.PI * f) / SR;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    this.b0 = ((1 - cos) / 2) / a0;
    this.b1 = (1 - cos) / a0;
    this.b2 = this.b0;
    this.a1 = (-2 * cos) / a0;
    this.a2 = (1 - alpha) / a0;
  }
  highpass(fc, q) {
    const f = Math.min(SR * 0.45, Math.max(20, fc));
    const w = (2 * Math.PI * f) / SR;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    this.b0 = ((1 + cos) / 2) / a0;
    this.b1 = (-(1 + cos)) / a0;
    this.b2 = this.b0;
    this.a1 = (-2 * cos) / a0;
    this.a2 = (1 - alpha) / a0;
  }
  bandpass(fc, q) {
    const f = Math.min(SR * 0.45, Math.max(20, fc));
    const w = (2 * Math.PI * f) / SR;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    this.b0 = alpha / a0;
    this.b1 = 0;
    this.b2 = -alpha / a0;
    this.a1 = (-2 * cos) / a0;
    this.a2 = (1 - alpha) / a0;
  }
  process(x) {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const expEnv = (t, tau) => Math.exp(-t / tau);

// Adds a pitched sub-bass boom with a downward glide and soft saturation.
function addThump(L, R, start, { f0, f1, tauF, attack, decay, amp, drive, pan = 0 }) {
  const n = L.length;
  const i0 = Math.max(0, Math.round(start * SR));
  let phase = 0;
  for (let i = i0; i < n; i++) {
    const t = (i - i0) / SR;
    const f = f1 + (f0 - f1) * Math.exp(-t / tauF);
    phase += (2 * Math.PI * f) / SR;
    const env = (1 - Math.exp(-t / attack)) * expEnv(t, decay);
    // fundamental + a little second harmonic, saturated for punch
    const raw = Math.sin(phase) + 0.35 * Math.sin(2 * phase + 0.3);
    const s = Math.tanh(raw * drive) * env * amp;
    const gl = Math.sqrt(0.5 * (1 - pan));
    const gr = Math.sqrt(0.5 * (1 + pan));
    L[i] += s * gl;
    R[i] += s * gr;
  }
}

// Broadband blast noise with a collapsing low-pass filter and a two-stage
// amplitude decay. Independent noise per channel gives a natural stereo image.
function addBlast(L, R, rng, cfg) {
  const n = L.length;
  const { cutoffStart, cutoffEnd, cutoffTau, attack, decayFast, decaySlow, fastMix, amp, q = 0.7, highpass = 0, delay = 0 } = cfg;
  for (let ch = 0; ch < 2; ch++) {
    const out = ch === 0 ? L : R;
    const lp1 = new Biquad();
    const lp2 = new Biquad();
    const hp = highpass > 0 ? new Biquad() : null;
    if (hp) hp.highpass(highpass, 0.7);
    const i0 = Math.round(delay * SR);
    let noise = 0;
    for (let i = i0; i < n; i++) {
      if (((i - i0) & 15) === 0) {
        const t = (i - i0) / SR;
        const fc = cutoffEnd + (cutoffStart - cutoffEnd) * Math.exp(-t / cutoffTau);
        lp1.lowpass(fc, q);
        lp2.lowpass(fc * 1.15, q * 0.8);
      }
      noise = rng() * 2 - 1;
      let s = lp2.process(lp1.process(noise));
      if (hp) s = hp.process(s);
      const t = (i - i0) / SR;
      const att = 1 - Math.exp(-t / attack);
      const env = att * (fastMix * expEnv(t, decayFast) + (1 - fastMix) * expEnv(t, decaySlow));
      out[i] += s * env * amp;
    }
  }
}

// Short bright snap / crack transient at the very start of the explosion.
function addCrack(L, R, rng, { attack, decay, amp, highpass, bandpass, delay = 0 }) {
  const n = L.length;
  const i0 = Math.round(delay * SR);
  for (let ch = 0; ch < 2; ch++) {
    const out = ch === 0 ? L : R;
    const hp = new Biquad();
    hp.highpass(highpass, 0.8);
    const bp = bandpass ? new Biquad() : null;
    if (bp) bp.bandpass(bandpass, 1.2);
    for (let i = i0; i < n; i++) {
      const t = (i - i0) / SR;
      if (t > 0.4) break;
      const w = rng() * 2 - 1;
      let s = hp.process(w);
      if (bp) s = s * 0.6 + bp.process(w) * 0.7;
      const env = (1 - Math.exp(-t / attack)) * expEnv(t, decay);
      out[i] += s * env * amp;
    }
  }
}

// Low-mid turbulent fireball roar: low-passed noise with slow random billow
// modulation and a sweeping resonant "whoomph".
function addRoar(L, R, rng, cfg) {
  const n = L.length;
  const { cutoff, q = 0.9, attack, decay, amp, modDepth, modRate, sweepFrom, sweepTo, sweepQ = 1.6, sweepDecay, sweepAmp } = cfg;
  for (let ch = 0; ch < 2; ch++) {
    const out = ch === 0 ? L : R;
    const lp = new Biquad();
    const bp = new Biquad();
    const modRng = mulberry32(((ch + 1) * 7919 + 13) >>> 0);
    let modSmooth = 0;
    let modTarget = 1;
    for (let i = 0; i < n; i++) {
      if ((i & 31) === 0) {
        lp.lowpass(cutoff, q);
        const t = i / SR;
        const fc = sweepTo + (sweepFrom - sweepTo) * Math.exp(-t / (decay * 0.6));
        bp.bandpass(fc, sweepQ);
      }
      if ((i & 255) === 0) modTarget = modRng() * 2 - 1;
      modSmooth += (modTarget - modSmooth) * 0.012;
      const w = rng() * 2 - 1;
      const t = i / SR;
      const att = 1 - Math.exp(-t / attack);
      const env = att * expEnv(t, decay);
      const mod = 1 + modDepth * modSmooth * Math.sin(2 * Math.PI * modRate * t + ch);
      let s = lp.process(w) * env * mod * amp;
      s += bp.process(w) * att * expEnv(t, sweepDecay) * sweepAmp;
      out[i] += s;
    }
  }
}

// Sparse crackling debris pops scattered through the tail.
function addCrackle(L, R, rng, { count, start, span, amp, decay, minHz, maxHz }) {
  const n = L.length;
  for (let k = 0; k < count; k++) {
    // bias events toward earlier times
    const u = rng();
    const t0 = start + span * (1 - Math.sqrt(1 - u));
    const i0 = Math.round(t0 * SR);
    if (i0 >= n - 4) continue;
    const freq = minHz + (maxHz - minHz) * rng();
    const tau = 0.0025 + rng() * 0.006;
    const a = amp * (0.35 + 0.65 * rng()) * Math.exp(-(t0 - start) / decay);
    const pan = (rng() - 0.5) * 1.2;
    const gl = Math.sqrt(0.5 * (1 - pan));
    const gr = Math.sqrt(0.5 * (1 + pan));
    const len = Math.min(n - i0, Math.round(tau * 8 * SR));
    const phase0 = rng() * Math.PI * 2;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const s = Math.sin(2 * Math.PI * freq * t + phase0) * Math.exp(-t / tau) * a;
      L[i0 + i] += s * gl;
      R[i0 + i] += s * gr;
    }
  }
}

// Glue: gentle master saturation, tail fade, peak normalisation to -1 dBFS.
function master(L, R, { drive, duration }) {
  const n = L.length;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    L[i] = Math.tanh(L[i] * drive) / Math.tanh(drive);
    R[i] = Math.tanh(R[i] * drive) / Math.tanh(drive);
    const f = Math.min(1, (n - 1 - i) / (0.06 * SR)); // 60 ms fade-out
    L[i] *= f;
    R[i] *= f;
    if (Math.abs(L[i]) > peak) peak = Math.abs(L[i]);
    if (Math.abs(R[i]) > peak) peak = Math.abs(R[i]);
  }
  const g = peak > 0 ? 0.89 / peak : 1;
  for (let i = 0; i < n; i++) {
    L[i] *= g;
    R[i] *= g;
  }
}

const EFFECTS = [
  // 1) Deep planetary boom: heavy sub drop, broad blast, smoky tail.
  {
    name: 'explosion1.wav',
    duration: 2.2,
    seed: 101,
    build(L, R, rng) {
      addThump(L, R, 0.0, { f0: 96, f1: 31, tauF: 0.09, attack: 0.004, decay: 0.55, amp: 1.0, drive: 2.6 });
      addThump(L, R, 0.012, { f0: 58, f1: 24, tauF: 0.14, attack: 0.01, decay: 0.75, amp: 0.5, drive: 1.8 });
      addBlast(L, R, rng, { cutoffStart: 5200, cutoffEnd: 170, cutoffTau: 0.36, attack: 0.006, decayFast: 0.16, decaySlow: 0.62, fastMix: 0.55, amp: 1.55, q: 0.75, highpass: 35 });
      addCrack(L, R, rng, { attack: 0.0012, decay: 0.022, amp: 0.85, highpass: 1400, bandpass: 2400 });
      addRoar(L, R, rng, { cutoff: 420, attack: 0.03, decay: 0.7, amp: 1.3, modDepth: 0.32, modRate: 9, sweepFrom: 420, sweepTo: 95, sweepDecay: 0.45, sweepAmp: 0.85 });
      addCrackle(L, R, rng, { count: 26, start: 0.18, span: 1.7, amp: 0.2, decay: 0.8, minHz: 500, maxHz: 2100 });
      return { drive: 1.5 };
    },
  },
  // 2) Sharp cannon crack: bright snap, tight punchy body, short tail.
  {
    name: 'explosion2.wav',
    duration: 1.6,
    seed: 202,
    build(L, R, rng) {
      addThump(L, R, 0.0, { f0: 128, f1: 44, tauF: 0.055, attack: 0.002, decay: 0.28, amp: 0.9, drive: 2.9 });
      addBlast(L, R, rng, { cutoffStart: 8200, cutoffEnd: 330, cutoffTau: 0.2, attack: 0.0025, decayFast: 0.09, decaySlow: 0.34, fastMix: 0.68, amp: 1.6, q: 0.65, highpass: 70 });
      addCrack(L, R, rng, { attack: 0.0007, decay: 0.013, amp: 1.35, highpass: 2200, bandpass: 3600 });
      addBlast(L, R, rng, { cutoffStart: 2600, cutoffEnd: 700, cutoffTau: 0.08, attack: 0.002, decayFast: 0.05, decaySlow: 0.16, fastMix: 0.5, amp: 0.7, q: 1.4, delay: 0.004 });
      addRoar(L, R, rng, { cutoff: 520, attack: 0.02, decay: 0.32, amp: 0.9, modDepth: 0.22, modRate: 14, sweepFrom: 700, sweepTo: 170, sweepDecay: 0.2, sweepAmp: 0.65 });
      addCrackle(L, R, rng, { count: 12, start: 0.1, span: 1.2, amp: 0.16, decay: 0.5, minHz: 700, maxHz: 2800 });
      return { drive: 1.7 };
    },
  },
  // 3) Fireball roar: long billowing flame whoosh with rolling turbulence.
  {
    name: 'explosion3.wav',
    duration: 2.4,
    seed: 303,
    build(L, R, rng) {
      addThump(L, R, 0.0, { f0: 82, f1: 27, tauF: 0.12, attack: 0.008, decay: 0.62, amp: 0.85, drive: 2.2 });
      addBlast(L, R, rng, { cutoffStart: 3800, cutoffEnd: 140, cutoffTau: 0.55, attack: 0.02, decayFast: 0.26, decaySlow: 0.98, fastMix: 0.35, amp: 1.55, q: 0.85, highpass: 30 });
      addCrack(L, R, rng, { attack: 0.002, decay: 0.03, amp: 0.62, highpass: 900, bandpass: 1800 });
      addRoar(L, R, rng, { cutoff: 320, q: 1.05, attack: 0.06, decay: 1.05, amp: 1.45, modDepth: 0.5, modRate: 6.5, sweepFrom: 560, sweepTo: 105, sweepQ: 1.9, sweepDecay: 0.75, sweepAmp: 0.9 });
      addCrackle(L, R, rng, { count: 38, start: 0.22, span: 1.9, amp: 0.2, decay: 0.95, minHz: 450, maxHz: 2400 });
      return { drive: 1.45 };
    },
  },
  // 4) Double thump + debris rain: first pop then a deeper rolling second boom.
  {
    name: 'explosion4.wav',
    duration: 2.2,
    seed: 404,
    build(L, R, rng) {
      addThump(L, R, 0.0, { f0: 112, f1: 52, tauF: 0.05, attack: 0.002, decay: 0.21, amp: 0.88, drive: 2.5 });
      addThump(L, R, 0.135, { f0: 88, f1: 28, tauF: 0.11, attack: 0.006, decay: 0.66, amp: 1.0, drive: 2.8 });
      addBlast(L, R, rng, { cutoffStart: 6400, cutoffEnd: 150, cutoffTau: 0.3, attack: 0.003, decayFast: 0.12, decaySlow: 0.52, fastMix: 0.6, amp: 1.45, q: 0.7, highpass: 40 });
      addBlast(L, R, rng, { cutoffStart: 4200, cutoffEnd: 200, cutoffTau: 0.4, attack: 0.01, decayFast: 0.16, decaySlow: 0.62, fastMix: 0.4, amp: 1.0, q: 0.8, highpass: 45, delay: 0.135 });
      addCrack(L, R, rng, { attack: 0.001, decay: 0.02, amp: 1.15, highpass: 1600, bandpass: 2800 });
      addCrack(L, R, rng, { attack: 0.0015, decay: 0.03, amp: 0.62, highpass: 700, bandpass: 1100, delay: 0.135 });
      addRoar(L, R, rng, { cutoff: 380, attack: 0.04, decay: 0.72, amp: 1.05, modDepth: 0.36, modRate: 8, sweepFrom: 360, sweepTo: 90, sweepDecay: 0.4, sweepAmp: 0.75, delay: 0 });
      // metallic ping after the first thump
      addCrackle(L, R, rng, { count: 1, start: 0.16, span: 0.01, amp: 0.14, decay: 9, minHz: 780, maxHz: 820 });
      addCrackle(L, R, rng, { count: 46, start: 0.24, span: 1.75, amp: 0.22, decay: 0.85, minHz: 500, maxHz: 2600 });
      return { drive: 1.55 };
    },
  },
];

function writeWav(filePath, L, R) {
  const n = L.length;
  const dataSize = n * 4; // stereo 16-bit
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // stereo
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);
  let o = 44;
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(clamp(L[i], -1, 1) * 32767), o);
    buf.writeInt16LE(Math.round(clamp(R[i], -1, 1) * 32767), o + 2);
    o += 4;
  }
  fs.writeFileSync(filePath, buf);
  return buf.length;
}

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const fx of EFFECTS) {
  const rng = mulberry32(fx.seed);
  const n = Math.round(fx.duration * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const { drive } = fx.build(L, R, rng);
  master(L, R, { drive, duration: fx.duration });
  const out = path.join(OUT_DIR, fx.name);
  const size = writeWav(out, L, R);
  console.log(`  wrote ${out} (${(size / 1024).toFixed(0)} KB, ${fx.duration.toFixed(1)} s)`);
}
console.log('Done.');
