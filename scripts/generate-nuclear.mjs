// Pre-calculates a unique nuclear explosion sound effect for the Annihilator.
//
// Usage: node scripts/generate-nuclear.mjs
// Output: audio/sfx/nuclear-explosion.wav (16-bit stereo PCM WAV, 44.1 kHz, 4.6 s)
//
// This is ONLY played when the Annihilator weapon fires. It is synthesized
// offline (no samples, no dependencies) as a large-yield nuclear air burst,
// distinct from the short explosion1..4 fireball effects:
//   * t = 0: a razor-sharp double shock-front crack (bright high-passed snap +
//     dense mid blast burst),
//   * the huge sub-bass pressure wave: two saturated descending sine sweeps
//     (~88 -> 21 Hz and 34 -> 17 Hz) with a long, chest-thumping decay,
//   * the main blast roar: broadband noise whose low-pass cutoff closes from
//     ~5.5 kHz to ~160 Hz over three seconds, with slow billowing turbulence
//     and a ~35 Hz rumble flutter, decaying over ~3.5 s,
//   * rolling thunder echoes: four delayed low-passed rumble layers (0.32 s,
//     0.72 s, 1.2 s, 1.85 s) panned alternately left/right so the thunder
//     rolls around the listener, each with a slow swell and long decay,
//   * sparse after-crackle sparks of debris / ionisation in the tail.
// Deterministic (fixed seeds).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const DURATION = 4.6;
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'audio', 'sfx', 'nuclear-explosion.wav');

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
  _set(b0, b1, b2, a0, a1, a2) {
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0;
    this.a1 = a1 / a0; this.a2 = a2 / a0;
  }
  lowpass(fc, q) {
    const f = Math.min(SR * 0.45, Math.max(20, fc));
    const w = (2 * Math.PI * f) / SR;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    this._set((1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + alpha, -2 * cos, 1 - alpha);
  }
  highpass(fc, q) {
    const f = Math.min(SR * 0.45, Math.max(20, fc));
    const w = (2 * Math.PI * f) / SR;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    this._set((1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha);
  }
  bandpass(fc, q) {
    const f = Math.min(SR * 0.45, Math.max(20, fc));
    const w = (2 * Math.PI * f) / SR;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    this._set(alpha, 0, -alpha, 1 + alpha, -2 * cos, 1 - alpha);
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

// ------------------------------------------------------- shock-front crack ---
// Super-bright double snap of the shock front hitting the listener: a very
// fast high-passed crack plus a tight mid-band blast burst.
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(91003 + ch * 71);
  const hp = new Biquad();
  hp.highpass(2200, 0.8);
  const bp = new Biquad();
  bp.bandpass(4800, 0.8);
  const lp = new Biquad();
  lp.lowpass(900, 0.7);
  const rngMid = mulberry32(91004 + ch * 113);
  for (let i = 0; i < Math.round(0.5 * SR); i++) {
    const t = i / SR;
    const w = rng() * 2 - 1;
    const crack = (hp.process(w) * 0.8 + bp.process(w) * 1.0) * (1 - Math.exp(-t / 0.00025)) * expEnv(t, 0.011) * 1.9;
    const wm = rngMid() * 2 - 1;
    const blast = lp.process(wm) * (1 - Math.exp(-t / 0.0006)) * (0.75 * expEnv(t, 0.045) + 0.25 * expEnv(t, 0.18)) * 1.7;
    out[i] += crack + blast;
  }
}

// ------------------------------------------- sub-bass pressure wave (boom) ---
// Two huge descending sub sweeps, tanh-saturated for density and weight.
{
  const rng = mulberry32(91110);
  let p1 = 0;
  let p2 = 0;
  let p3 = 0;
  for (let i = 0; i < Math.round(4.2 * SR); i++) {
    const t = i / SR;
    const f1 = 21 + (88 - 21) * Math.exp(-t / 0.11);
    const f2 = 17 + (34 - 17) * Math.exp(-t / 0.55);
    const f3 = 14 + (26 - 14) * Math.exp(-t / 1.4);
    p1 += (2 * Math.PI * f1) / SR;
    p2 += (2 * Math.PI * f2) / SR;
    p3 += (2 * Math.PI * f3) / SR;
    const att = 1 - Math.exp(-t / 0.0035);
    const env = att * (0.6 * expEnv(t, 0.42) + 0.4 * expEnv(t, 1.45));
    const raw =
      Math.sin(p1) * 1.25 +
      Math.sin(p2) * 0.85 * (1 - Math.exp(-t / 0.06)) +
      Math.sin(p3) * 0.55 * (1 - Math.exp(-t / 0.18)) +
      0.2 * Math.sin(2 * p1 + 0.5);
    const swell = 1 + 0.12 * Math.sin(2 * Math.PI * 1.1 * t + 0.6);
    const s = Math.tanh(raw * 1.5) * env * swell * 1.1;
    const jitter = (rng() - 0.5) * 0.04;
    L[i] += s * (1 + jitter);
    R[i] += s * (1 - jitter);
  }
}

// ------------------------------------------------------- main blast roar ---
// Broadband blast noise whose low-pass cutoff closes over time, with slow
// billowing turbulence and a ~35 Hz rumble flutter.
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(91220 + ch * 131);
  const lp1 = new Biquad();
  const lp2 = new Biquad();
  const bp = new Biquad();
  const billowRng = mulberry32(91230 + ch * 53);
  const flutterRng = mulberry32(91240 + ch * 97);
  let billow = 0;
  let billowTarget = 0;
  let flutter = 0;
  let flutterTarget = 0;
  for (let i = 0; i < Math.round(4.4 * SR); i++) {
    const t = i / SR;
    if ((i & 31) === 0) {
      const fc = 160 + 5400 * Math.exp(-t / 0.62);
      lp1.lowpass(fc, 0.72);
      lp2.lowpass(Math.min(SR * 0.4, fc * 1.2), 0.68);
      bp.bandpass(110 + 420 * Math.exp(-t / 0.9), 0.9);
    }
    if ((i & 1023) === 0) billowTarget = billowRng() * 2 - 1;
    billow += (billowTarget - billow) * 0.004;
    if ((i & 63) === 0) flutterTarget = flutterRng() * 2 - 1;
    flutter += (flutterTarget - flutter) * 0.09;
    const w = rng() * 2 - 1;
    const raw = lp2.process(lp1.process(w)) * 0.95 + bp.process(w) * (0.55 + 0.35 * billow);
    const att = 1 - Math.exp(-t / 0.006);
    const env = att * (0.42 * expEnv(t, 0.5) + 0.4 * expEnv(t, 1.35) + 0.18 * expEnv(t, 2.5)) * (1 + 0.22 * billow);
    const flut = 1 + 0.16 * flutter + 0.12 * Math.sin(2 * Math.PI * 35 * t + 2.0 * billow);
    out[i] += Math.tanh(raw * env * 1.7) * flut * 0.98;
  }
}

// ---------------------------------------------------- rolling thunder echoes ---
// Delayed low rumble layers with slow swells and long decays, alternately
// panned left / right so the thunder rolls around the listener.
for (const [k, startT, dur, fcStart, fcEnd, tau, pan, gain] of [
  [0, 0.30, 2.6, 520, 140, 0.55, -0.55, 0.72],
  [1, 0.68, 2.9, 430, 110, 0.72, 0.6, 0.62],
  [2, 1.15, 3.1, 340, 90, 0.9, -0.4, 0.5],
  [3, 1.8, 2.7, 260, 70, 1.05, 0.45, 0.4],
]) {
  const i0 = Math.round(startT * SR);
  const len = Math.min(n - i0, Math.round(dur * SR));
  const rng = mulberry32(91300 + k * 37);
  const lpA = new Biquad();
  const lpB = new Biquad();
  const gl = Math.sqrt(0.5 * (1 - pan));
  const gr = Math.sqrt(0.5 * (1 + pan));
  const swellLfo = 0.55 + 0.45 * Math.sin(k * 1.9);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    if ((i & 63) === 0) {
      const fc = fcEnd + (fcStart - fcEnd) * Math.exp(-t / 0.5);
      lpA.lowpass(fc, 0.7);
      lpB.lowpass(Math.max(40, fc * 0.55), 0.65);
    }
    const w = rng() * 2 - 1;
    const s = lpA.process(w) * 0.75 + lpB.process(w) * 0.55;
    const att = 1 - Math.exp(-t / 0.045);
    const env = att * (0.55 * expEnv(t, tau) + 0.45 * expEnv(t, tau * 2.1)) * (1 + 0.25 * Math.sin(2 * Math.PI * (0.7 + 0.23 * k) * t + swellLfo));
    const v = s * env * gain * 0.85;
    L[i0 + i] += v * gl * 1.2;
    R[i0 + i] += v * gr * 1.2;
  }
}

// ------------------------------------------------------ after-crackle sparks ---
// Sparse bright ticks of debris / ionisation in the tail.
{
  const rng = mulberry32(91450);
  for (let k = 0; k < 70; k++) {
    const t0 = 0.22 + 3.2 * Math.pow(rng(), 1.35);
    const i0 = Math.round(t0 * SR);
    if (i0 >= n - 100) continue;
    const freq = 1400 + rng() * 3400;
    const tau = 0.0018 + rng() * 0.004;
    const a = (0.1 + 0.14 * rng()) * Math.exp(-t0 / 1.7);
    const pan = (rng() - 0.5) * 1.5;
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
  const drive = 1.35;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    L[i] = Math.tanh(L[i] * drive) / Math.tanh(drive);
    R[i] = Math.tanh(R[i] * drive) / Math.tanh(drive);
    const f = Math.min(1, (n - 1 - i) / (0.45 * SR));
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
