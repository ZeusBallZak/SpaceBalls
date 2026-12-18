// Pre-calculates a realistic pump-action shotgun blast sound effect.
//
// Usage: node scripts/generate-shotgun.mjs
// Output: audio/sfx/shotgun-blast.wav (16-bit stereo PCM WAV, 44.1 kHz, 1.15 s)
//
// Synthesized offline from layered shotgun components:
//   * a hard, bright muzzle crack (very fast attack, ~8 ms bright transient),
//   * a huge low-frequency boom: descending boom (118 -> 36 Hz) plus saturated
//     sub-bass pressure wave, giving the chest-thumping "BOOM",
//   * a dense, wide mid-band gas blast with roiling combustion texture,
//   * a long low-passed smoky tail with a couple of short room reflections,
//   * the pump-action "chk-chk": two metallic slide/clack events at ~0.42 s and
//     ~0.58 s (fore-end pulled back, then slammed forward) with barrel-ring
//     resonances, panned slightly right of centre.
// Deterministic (fixed seeds).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const DURATION = 1.15;
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'audio', 'sfx', 'shotgun-blast.wav');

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
const panGains = (pan) => [Math.sqrt(0.5 * (1 - pan)), Math.sqrt(0.5 * (1 + pan))];

// --------------------------------------------------------------- muzzle crack ---
// Hard bright crack from the muzzle / supersonic wad: instant attack, short decay.
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(8100 + ch * 89);
  const hp = new Biquad();
  hp.highpass(1900, 0.75);
  const bp = new Biquad();
  bp.bandpass(3600, 0.8);
  for (let i = 0; i < Math.round(0.2 * SR); i++) {
    const t = i / SR;
    const w = rng() * 2 - 1;
    const s = hp.process(w) * 0.8 + bp.process(w) * 1.0;
    const env = (1 - Math.exp(-t / 0.0003)) * (0.82 * expEnv(t, 0.009) + 0.18 * expEnv(t, 0.036));
    out[i] += s * env * 2.0;
  }
}

// ------------------------------------------------------------------- low boom ---
// The chest-thumping core: two descending low sines + saturated sub pressure.
{
  const rng = mulberry32(8110);
  let p1 = 0;
  let p2 = 0;
  for (let i = 0; i < Math.round(0.95 * SR); i++) {
    const t = i / SR;
    const f1 = 36 + (122 - 36) * Math.exp(-t / 0.045);
    const f2 = 30 + (58 - 30) * Math.exp(-t / 0.11);
    p1 += (2 * Math.PI * f1) / SR;
    p2 += (2 * Math.PI * f2) / SR;
    const env = (1 - Math.exp(-t / 0.0016)) * (0.72 * expEnv(t, 0.1) + 0.28 * expEnv(t, 0.3));
    const raw = Math.sin(p1) * 1.15 + Math.sin(p2) * 0.75 + 0.22 * Math.sin(2 * p1 + 0.4);
    const s = Math.tanh(raw * 1.55) * env * 1.0;
    const jitter = (rng() - 0.5) * 0.05;
    L[i] += s * (1 + jitter);
    R[i] += s * (1 - jitter);
  }
}

// ---------------------------------------------------------------- mid gas blast ---
// Dense wide shotgun blast with roiling combustion texture and a 2-stage decay.
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(8120 + ch * 137);
  const lp1 = new Biquad();
  const lp2 = new Biquad();
  const bp = new Biquad();
  const modRng = mulberry32(8130 + ch * 59);
  let mod = 0;
  let modTarget = 0;
  for (let i = 0; i < Math.round(0.9 * SR); i++) {
    const t = i / SR;
    if ((i & 15) === 0) {
      const fc = 480 + 3900 * Math.exp(-t / 0.11);
      lp1.lowpass(fc, 0.72);
      lp2.lowpass(Math.min(SR * 0.4, fc * 1.15), 0.68);
      bp.bandpass(260 + 520 * Math.exp(-t / 0.16), 0.9);
    }
    if ((i & 255) === 0) modTarget = modRng() * 2 - 1;
    mod += (modTarget - mod) * 0.03;
    const w = rng() * 2 - 1;
    const raw = lp2.process(lp1.process(w)) * 0.9 + bp.process(w) * (0.7 + 0.3 * mod);
    const env =
      (1 - Math.exp(-t / 0.001)) * (0.62 * expEnv(t, 0.07) + 0.28 * expEnv(t, 0.24) + 0.1 * expEnv(t, 0.45)) * (1 + 0.16 * mod);
    out[i] += Math.tanh(raw * env * 1.9) * 0.86;
  }
}

// ---------------------------------------------------- smoky tail + room bounce ---
// Low-passed rolling tail that fades out over ~1 s, with two short reflections
// (early room bounce at 38 ms and a softer one at 71 ms) for depth.
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(8140 + ch * 199);
  const lpA = new Biquad();
  lpA.lowpass(520, 0.7);
  const lpB = new Biquad();
  lpB.lowpass(240, 0.65);
  const dry = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const w = rng() * 2 - 1;
    const s = lpA.process(w) * 0.65 + lpB.process(w) * 0.5;
    const env = (1 - Math.exp(-t / 0.012)) * (0.5 * expEnv(t, 0.26) + 0.5 * expEnv(t, 0.52));
    dry[i] = s * env * 0.42;
  }
  const d1 = Math.round((0.038 + ch * 0.004) * SR);
  const g1 = ch === 0 ? 0.42 : 0.36;
  const d2 = Math.round((0.071 + ch * 0.006) * SR);
  const g2 = ch === 0 ? 0.24 : 0.28;
  for (let i = 0; i < n; i++) {
    let s = dry[i];
    if (i >= d1) s += dry[i - d1] * g1;
    if (i >= d2) s += dry[i - d2] * g2;
    out[i] += s;
  }
}

// -------------------------------------------------- pump-action "chk-chk" ---
// Two metallic rack events after the shot: fore-end pulled back (~0.42 s) then
// slammed forward (~0.58 s). Noise bursts through narrow barrel/action
// resonances plus short bell-like clacks, slightly right of centre.
for (const [ev, startT, strength, pitchMul] of [
  [0, 0.42, 0.62, 1.0], // "chk" - slide back
  [1, 0.58, 0.78, 0.9], // "chk" - slide forward (heavier)
]) {
  const i0 = Math.round(startT * SR);
  const len = Math.round(0.085 * SR);
  const rng = mulberry32(8200 + ev * 17);
  const bp1 = new Biquad();
  bp1.bandpass(2350 * pitchMul, 5.5);
  const bp2 = new Biquad();
  bp2.bandpass(3850 * pitchMul, 6.5);
  const hp = new Biquad();
  hp.highpass(1300, 0.8);
  const [gl, gr] = panGains(0.18);
  for (let j = 0; j < len && i0 + j < n; j++) {
    const t = j / SR;
    const w = rng() * 2 - 1;
    const res = bp1.process(w) * 0.9 + bp2.process(w) * 0.5 + hp.process(w) * 0.22;
    const metal =
      (Math.sin(2 * Math.PI * 1720 * pitchMul * t) * 0.5 + Math.sin(2 * Math.PI * 2890 * pitchMul * t + 0.6) * 0.35) *
      expEnv(t, 0.013);
    // two-phase action: short scrape then a solid clack ~11 ms later
    const scrape = (1 - Math.exp(-t / 0.004)) * expEnv(t, 0.016) * 0.55;
    const tC = Math.max(0, t - 0.012);
    const clack = t > 0.012 ? (1 - Math.exp(-tC / 0.0006)) * expEnv(tC, 0.017) : 0;
    const s = (res * (scrape + clack * 1.1) + metal * clack) * strength * 0.3;
    L[i0 + j] += s * gl;
    R[i0 + j] += s * gr;
  }
}

// -------------------------------------------------------------------- master ---
{
  const drive = 1.35;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    L[i] = Math.tanh(L[i] * drive) / Math.tanh(drive);
    R[i] = Math.tanh(R[i] * drive) / Math.tanh(drive);
    const f = Math.min(1, (n - 1 - i) / (0.07 * SR));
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
console.log(`  wrote ${OUT} (${(buf.length / 1024).toFixed(0)} KB, ${DURATION.toFixed(2)} s)`);
console.log('Done.');
