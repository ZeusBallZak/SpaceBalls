// Pre-calculates a realistic watermelon bursting sound effect as a WAV file.
//
// Usage: node scripts/generate-watermelon.mjs
// Output: audio/sfx/watermelon-burst.wav (16-bit stereo PCM WAV, 44.1 kHz, 1.25 s)
//
// Synthesized offline (no samples, no dependencies) from layered components
// that mimic a heavy ripe watermelon hitting a target and bursting open:
//   * a crisp rind "crack/smack" transient as the tough green rind splits,
//   * a hollow low body thump (the melon's resonant "thunk"),
//   * a wet, juicy flesh burst: gurgling low-mid pulp + bright splatter band,
//   * an amplitude-modulated squelchy pulp layer,
//   * a spray of ~110 tiny pitched juice droplets ("plips") scattering wide in
//     stereo (dense at first, thinning out as the juice rains down),
//   * a few soft rind-piece clatter ticks and a fading wet tail.
// Deterministic (fixed seeds).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const DURATION = 1.25;
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'audio', 'sfx', 'watermelon-burst.wav');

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
const panGains = (pan) => [Math.sqrt(0.5 * (1 - pan)), Math.sqrt(0.5 * (1 + pan))];
const n = Math.round(DURATION * SR);
const L = new Float32Array(n);
const R = new Float32Array(n);

// ------------------------------------------------------------ rind crack/smack ---
// Crisp, bright, very short transient: the tough green rind splitting open.
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(12100 + ch * 37);
  const hp = new Biquad();
  hp.highpass(1100, 0.8);
  const bp = new Biquad();
  bp.bandpass(2500, 0.85);
  const bp2 = new Biquad();
  bp2.bandpass(5200, 0.7);
  const len = Math.round(0.14 * SR);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const w = rng() * 2 - 1;
    const s = hp.process(w) * 0.5 + bp.process(w) * 0.95 + bp2.process(w) * 0.35;
    const env = (1 - Math.exp(-t / 0.00035)) * (0.78 * expEnv(t, 0.0055) + 0.22 * expEnv(t, 0.03));
    out[i] += s * env * 1.7;
  }
}

// --------------------------------------------------------------- hollow thump ---
// The heavy melon "thunk": two descending low sines, softer than an explosion.
{
  let p1 = 0;
  let p2 = 0;
  const len = Math.round(0.38 * SR);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f1 = 50 + (132 - 50) * Math.exp(-t / 0.035);
    const f2 = 38 + (72 - 38) * Math.exp(-t / 0.09);
    p1 += (2 * Math.PI * f1) / SR;
    p2 += (2 * Math.PI * f2) / SR;
    const env = (1 - Math.exp(-t / 0.0022)) * expEnv(t, 0.085);
    const s = Math.tanh((Math.sin(p1) + 0.28 * Math.sin(2 * p1) + 0.5 * Math.sin(p2)) * 1.55) * env * 0.52;
    L[i] += s;
    R[i] += s;
  }
}

// ------------------------------------------------------------- wet flesh burst ---
// Juicy combined "gloop" (low-mid pulp) + "splat" (mid-high spray) bands.
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(12210 + ch * 53);
  const gloop = new Biquad();
  gloop.bandpass(340, 0.9);
  const gloop2 = new Biquad();
  gloop2.bandpass(680, 1.3);
  const splat = new Biquad();
  splat.bandpass(1650, 0.75);
  const spray = new Biquad();
  spray.highpass(3200, 0.7);
  const len = Math.round(0.62 * SR);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const w = rng() * 2 - 1;
    const wet =
      gloop.process(w) * 0.9 +
      gloop2.process(w) * 0.55 +
      splat.process(w) * 0.75 +
      spray.process(w) * 0.28;
    // fast wet burst + slower spatter tail
    const env = (1 - Math.exp(-t / 0.003)) * (0.62 * expEnv(t, 0.04) + 0.38 * expEnv(t, 0.16));
    out[i] += wet * env * 1.15;
  }
}

// ---------------------------------------------------------- gurgling pulp layer ---
// Low-passed pulp squelch with a slowing bubbly amplitude wobble.
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(12340 + ch * 29);
  const lp = new Biquad();
  lp.lowpass(480, 0.95);
  const lp2 = new Biquad();
  lp2.lowpass(720, 0.8);
  const phase = ch * 1.3;
  const len = Math.round(0.6 * SR);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const w = rng() * 2 - 1;
    const wobbleRate = 32 - 16 * (t / 0.6);
    const wob = 0.45 + 0.55 * Math.sin(2 * Math.PI * wobbleRate * t + phase);
    const s = lp.process(w) * 0.9 + lp2.process(w) * 0.35;
    const env = (1 - Math.exp(-t / 0.006)) * expEnv(t, 0.15);
    out[i] += s * wob * env * 0.95;
  }
}

// ------------------------------------------------------------- juice droplets ---
// Dozens of tiny wet "plip/drip" chirps raining out of the burst, panned wide.
{
  const rng = mulberry32(12400);
  const count = 115;
  for (let k = 0; k < count; k++) {
    const t0 = 0.015 + 0.85 * Math.pow(rng(), 1.5);
    const i0 = Math.round(t0 * SR);
    if (i0 >= n) continue;
    const dur = 0.007 + rng() * 0.022;
    const freq = 520 + rng() * 2600 + (rng() < 0.25 ? 2200 : 0);
    const amp = 0.11 * (0.35 + 0.65 * rng()) * Math.exp(-t0 / 0.36);
    const pan = (rng() - 0.5) * 1.7;
    const [gl, gr] = panGains(pan);
    const ph = rng() * Math.PI * 2;
    const up = rng() < 0.45; // some droplets chirp up (bubbles), some down (drips)
    const len = Math.min(n - i0, Math.round(dur * SR));
    let phase = ph;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const f = freq * (up ? 1 + 0.55 * (t / dur) : 1.35 - 0.45 * (t / dur));
      phase += (2 * Math.PI * f) / SR;
      const env = (1 - Math.exp(-t / 0.0008)) * Math.exp(-t / (dur * 0.28));
      const s = Math.sin(phase) * env * amp;
      L[i0 + i] += s * gl * 1.5;
      R[i0 + i] += s * gr * 1.5;
    }
  }
}

// --------------------------------------------------------- rind pieces + tail ---
// A few soft wet rind-piece clatter ticks and a low wet splatter tail.
{
  const rng = mulberry32(12550);
  for (let k = 0; k < 7; k++) {
    const t0 = 0.06 + rng() * 0.55;
    const i0 = Math.round(t0 * SR);
    if (i0 >= n) continue;
    const tau = 0.004 + rng() * 0.01;
    const pan = (rng() - 0.5) * 1.4;
    const [gl, gr] = panGains(pan);
    const amp = 0.12 * (0.4 + 0.6 * rng()) * Math.exp(-t0 / 0.4);
    const bp = new Biquad();
    bp.bandpass(700 + rng() * 1400, 1.1);
    const len = Math.min(n - i0, Math.round(tau * 9 * SR));
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const s = bp.process(rng() * 2 - 1) * Math.exp(-t / tau) * amp;
      L[i0 + i] += s * gl;
      R[i0 + i] += s * gr;
    }
  }
  // wet tail hiss fading into silence
  for (let ch = 0; ch < 2; ch++) {
    const out = ch === 0 ? L : R;
    const rng2 = mulberry32(12630 + ch * 19);
    const lp = new Biquad();
    lp.lowpass(2600, 0.7);
    const start = Math.round(0.08 * SR);
    for (let i = start; i < n; i++) {
      const t = (i - start) / SR;
      const env = Math.exp(-t / 0.32) * Math.min(1, t / 0.04);
      out[i] += lp.process(rng2() * 2 - 1) * env * 0.1;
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
    const f = Math.min(1, (n - 1 - i) / (0.08 * SR));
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
