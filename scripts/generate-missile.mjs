// Pre-calculates a realistic missile launch sound effect as a WAV file.
//
// Usage: node scripts/generate-missile.mjs
// Output: audio/sfx/missile-launch.wav (16-bit stereo PCM WAV, 44.1 kHz, 1.8 s)
//
// Only the homing-missile weapon plays this sound. It is synthesized offline
// (no samples, no dependencies) from layered rocket-launch components:
//   * a sharp ignition snap + low pressure thump,
//   * a fast "fwoosh" of propellant igniting (swept band-pass noise),
//   * the main rocket-motor roar: broadband noise whose low-pass cutoff closes
//     as the missile departs (~4 kHz -> ~700 Hz), with turbulent amplitude
//     flutter (~48 Hz + random billow) and a descending exhaust resonance,
//   * a fading high-frequency exhaust hiss / trail,
//   * sparse propellant crackles early on.
// Deterministic (fixed seeds).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const DURATION = 1.8;
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'audio', 'sfx', 'missile-launch.wav');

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
const n = Math.round(DURATION * SR);
const L = new Float32Array(n);
const R = new Float32Array(n);

// ---------------------------------------------------------------- ignition ---
{
  const rng = mulberry32(9001);
  // low ignition pressure thump (short and tight)
  let phase = 0;
  const start = Math.round(0.004 * SR);
  for (let i = start; i < n; i++) {
    const t = (i - start) / SR;
    if (t > 0.5) break;
    const f = 48 + (150 - 48) * Math.exp(-t / 0.035);
    phase += (2 * Math.PI * f) / SR;
    const env = (1 - Math.exp(-t / 0.002)) * expEnv(t, 0.11);
    const s = Math.tanh((Math.sin(phase) + 0.3 * Math.sin(2 * phase)) * 1.9) * env * 0.62;
    L[i] += s;
    R[i] += s;
  }
  // sharp ignition snap / igniter crack
  for (let ch = 0; ch < 2; ch++) {
    const out = ch === 0 ? L : R;
    const hp = new Biquad();
    hp.highpass(1900, 0.8);
    const bp = new Biquad();
    bp.bandpass(3200, 1.1);
    for (let i = 0; i < Math.round(0.25 * SR); i++) {
      const t = i / SR;
      const w = rng() * 2 - 1;
      const s = hp.process(w) * 0.65 + bp.process(w) * 0.75;
      out[i] += s * (1 - Math.exp(-t / 0.0006)) * expEnv(t, 0.014) * 0.62;
    }
  }
}

// ------------------------------------------------------------ ignition fwoosh ---
// Fast propellant ignition whoosh: band-pass noise sweeping quickly upward.
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(9100 + ch * 131);
  const bp = new Biquad();
  const lp = new Biquad();
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    if (t > 1.0) break;
    if ((i & 15) === 0) {
      const fc = 260 + 1500 * (1 - Math.exp(-t / 0.055)) * Math.exp(-t / 0.55);
      bp.bandpass(fc, 1.3);
      lp.lowpass(3400, 0.7);
    }
    const w = rng() * 2 - 1;
    const env = (1 - Math.exp(-t / 0.022)) * expEnv(t, 0.16);
    out[i] += lp.process(bp.process(w)) * env * 0.8;
  }
}

// -------------------------------------------------------------- rocket motor ---
// Broadband exhaust roar with turbulent flutter, fading as the missile departs.
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(9200 + ch * 577);
  const lp1 = new Biquad();
  const lp2 = new Biquad();
  const bp = new Biquad(); // descending exhaust resonance
  const modRng = mulberry32(9300 + ch * 311);
  let modSmooth = 0;
  let modTarget = 1;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    if ((i & 15) === 0) {
      const fc = 680 + 3600 * Math.exp(-t / 0.5);
      lp1.lowpass(fc, 0.75);
      lp2.lowpass(Math.min(SR * 0.4, fc * 1.25), 0.65);
      const resFc = 380 + 520 * Math.exp(-t / 0.33);
      bp.bandpass(resFc, 1.8);
    }
    if ((i & 255) === 0) modTarget = modRng() * 2 - 1;
    modSmooth += (modTarget - modSmooth) * 0.015;

    const w = rng() * 2 - 1;
    let s = lp2.process(lp1.process(w));
    s += bp.process(w) * 0.55;
    const att = 1 - Math.exp(-t / 0.016);
    // two-stage decay: strong motor burn, then distance fade
    const env = att * (0.78 * expEnv(t, 0.5) + 0.32 * expEnv(t, 1.35));
    const flutter = 1 + 0.2 * Math.sin(2 * Math.PI * 48 * t + ch * 1.7 + 3.0 * modSmooth) + 0.12 * modSmooth;
    out[i] += s * env * flutter * 1.05;
  }
}

// --------------------------------------------------------------- exhaust hiss ---
// High-frequency exhaust trail receding into the distance.
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(9400 + ch * 233);
  const hp = new Biquad();
  const bp = new Biquad();
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    if ((i & 31) === 0) {
      bp.bandpass(2500 * Math.exp(-t / 1.3) + 750, 1.6);
      hp.highpass(1500, 0.7);
    }
    const w = rng() * 2 - 1;
    const s = hp.process(w) * 0.55 + bp.process(w) * 0.5;
    const env = (1 - Math.exp(-t / 0.05)) * expEnv(t, 0.62);
    out[i] += s * env * 0.42;
  }
}

// --------------------------------------------------------- propellant crackles ---
{
  const rng = mulberry32(9500);
  for (let k = 0; k < 26; k++) {
    const t0 = 0.03 + 0.85 * Math.pow(rng(), 1.6);
    const i0 = Math.round(t0 * SR);
    const freq = 900 + rng() * 2300;
    const tau = 0.002 + rng() * 0.004;
    const a = 0.16 * (0.4 + 0.6 * rng()) * Math.exp(-t0 / 0.5);
    const pan = (rng() - 0.5) * 1.2;
    const gl = Math.sqrt(0.5 * (1 - pan));
    const gr = Math.sqrt(0.5 * (1 + pan));
    const len = Math.min(n - i0, Math.round(tau * 8 * SR));
    const ph = rng() * Math.PI * 2;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const s = Math.sin(2 * Math.PI * freq * t + ph) * Math.exp(-t / tau) * a;
      L[i0 + i] += s * gl;
      R[i0 + i] += s * gr;
    }
  }
}

// -------------------------------------------------------------------- master ---
{
  const drive = 1.5;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    L[i] = Math.tanh(L[i] * drive) / Math.tanh(drive);
    R[i] = Math.tanh(R[i] * drive) / Math.tanh(drive);
    const f = Math.min(1, (n - 1 - i) / (0.06 * SR));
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

// -------------------------------------------------------------------- WAV out ---
const dataSize = n * 4;
const buf = Buffer.alloc(44 + dataSize);
buf.write('RIFF', 0, 'ascii');
buf.writeUInt32LE(36 + dataSize, 4);
buf.write('WAVE', 8, 'ascii');
buf.write('fmt ', 12, 'ascii');
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22);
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
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, buf);
console.log(`  wrote ${OUT} (${(buf.length / 1024).toFixed(0)} KB, ${DURATION.toFixed(1)} s)`);
console.log('Done.');
