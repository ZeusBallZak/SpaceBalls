// Pre-calculates a realistic minigun / rotary machine-gun round sound effect.
//
// Usage: node scripts/generate-minigun.mjs
// Output: audio/sfx/minigun-shot.wav (16-bit stereo PCM WAV, 44.1 kHz, 0.3 s)
//
// This is ONE round of a multi-barrel rotary cannon (the machine gun fires a
// round every 0.085 s, so overlapping copies of this sample with slight random
// pitch and timing make the classic continuous "brrrt"). Synthesized offline:
//   * a tiny firing-pin / bolt click and metallic barrel clack at ignition,
//   * a sharp supersonic muzzle crack (high-passed noise burst, ~11 ms decay),
//   * a punchy, saturated mid muzzle blast (~24 ms decay),
//   * a chesty low-pressure thump (165 -> 52 Hz) for weight,
//   * a short rotary-action whine: narrow resonant bands at ~1.25 / 1.9 kHz
//     modulated at ~72 Hz (the spinning barrel cluster + drive motor),
//   * a short low-passed exhaust tail.
// Deterministic (fixed seeds).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const DURATION = 0.3;
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'audio', 'sfx', 'minigun-shot.wav');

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

// ------------------------------------------------------------ mechanical click ---
// Firing pin / bolt tick + short metallic barrel "clack" right at ignition.
{
  const rng = mulberry32(7101);
  const hp = new Biquad();
  hp.highpass(4200, 0.8);
  for (let i = 0; i < Math.round(0.03 * SR); i++) {
    const t = i / SR;
    const w = rng() * 2 - 1;
    const tick = hp.process(w) * (1 - Math.exp(-t / 0.00015)) * expEnv(t, 0.0016) * 0.85;
    // metallic resonance of the barrel / receiver
    const clack =
      (Math.sin(2 * Math.PI * 2150 * t) * 0.6 + Math.sin(2 * Math.PI * 3470 * t + 0.7) * 0.4) *
      expEnv(t, 0.007) *
      0.22;
    const s = tick + clack;
    L[i] += s;
    R[i] += s;
  }
}

// ------------------------------------------------------------- supersonic crack ---
// Very fast, bright muzzle crack (the "pop" that cuts through the mix).
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(7110 + ch * 97);
  const hp = new Biquad();
  hp.highpass(2400, 0.75);
  const bp = new Biquad();
  bp.bandpass(4100, 0.85);
  const att = 0.00035;
  for (let i = 0; i < Math.round(0.12 * SR); i++) {
    const t = i / SR;
    const w = rng() * 2 - 1;
    const s = hp.process(w) * 0.75 + bp.process(w) * 1.05;
    const env = (1 - Math.exp(-t / att)) * expEnv(t, 0.0125);
    out[i] += s * env * 1.42;
  }
}

// ----------------------------------------------------------------- muzzle blast ---
// Punchy mid-band gas blast, tanh-saturated for density; mostly wide stereo.
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(7120 + ch * 151);
  const lp = new Biquad();
  lp.lowpass(2100, 0.75);
  const bp = new Biquad();
  bp.bandpass(880, 0.8);
  const att = 0.0008;
  for (let i = 0; i < Math.round(0.22 * SR); i++) {
    const t = i / SR;
    if ((i & 15) === 0) bp.bandpass(880 - 260 * Math.min(1, t / 0.06), 0.85);
    const w = rng() * 2 - 1;
    const raw = lp.process(w) * 0.8 + bp.process(w) * 0.9;
    const env = (1 - Math.exp(-t / att)) * (0.78 * expEnv(t, 0.024) + 0.22 * expEnv(t, 0.075));
    out[i] += Math.tanh(raw * env * 2.1) * 0.82;
  }
}

// ------------------------------------------------------------------ low thump ---
// Heavy low-pressure detonation: descending sine + a little 2nd harmonic.
{
  const rng = mulberry32(7130);
  let phase = 0;
  let phase2 = 0;
  for (let i = 0; i < Math.round(0.2 * SR); i++) {
    const t = i / SR;
    const f = 52 + (168 - 52) * Math.exp(-t / 0.026);
    phase += (2 * Math.PI * f) / SR;
    phase2 += (2 * Math.PI * f * 2.02) / SR;
    const env = (1 - Math.exp(-t / 0.0012)) * expEnv(t, 0.034);
    const s = Math.tanh((Math.sin(phase) * 1.25 + 0.32 * Math.sin(phase2)) * 1.7) * env * 0.76;
    const jitter = (rng() - 0.5) * 0.04; // tiny width in the boom
    L[i] += s * (1 + jitter);
    R[i] += s * (1 - jitter);
  }
}

// ------------------------------------------------------- rotary-action whine ---
// Spinning barrel cluster + electric drive motor: narrow resonant noise bands
// chopped by the barrel rotation rate (~72 Hz), fading fast after the round.
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(7140 + ch * 211);
  const bp1 = new Biquad();
  bp1.bandpass(1260, 6.5);
  const bp2 = new Biquad();
  bp2.bandpass(1930, 5.0);
  const motorRng = mulberry32(7150);
  let wobble = 0;
  let wobbleTarget = 0;
  for (let i = 0; i < Math.round(0.26 * SR); i++) {
    const t = i / SR;
    const w = rng() * 2 - 1;
    const res = bp1.process(w) * 0.75 + bp2.process(w) * 0.45;
    // barrel rotation: fast ~72 Hz whirr whose rate decays slightly over time
    const rot = 0.5 + 0.5 * Math.sin(2 * Math.PI * (72 * t + 9 * t * t) + ch * 0.9);
    if ((i & 127) === 0) wobbleTarget = motorRng() * 2 - 1;
    wobble += (wobbleTarget - wobble) * 0.02;
    const env = (1 - Math.exp(-t / 0.0035)) * expEnv(t, 0.07);
    const s = res * (0.35 + 0.65 * rot) * (1 + 0.25 * wobble) * env * 0.3;
    out[i] += s;
  }
}

// ------------------------------------------------------------------ exhaust tail ---
// Short low-passed gas tail + faint airy hiss.
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(7160 + ch * 173);
  const lp = new Biquad();
  lp.lowpass(620, 0.7);
  const bp = new Biquad();
  bp.bandpass(2300, 1.1);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const w = rng() * 2 - 1;
    const s = lp.process(w) * 0.7 + bp.process(w) * 0.16;
    const env = (1 - Math.exp(-t / 0.01)) * (0.7 * expEnv(t, 0.085) + 0.3 * expEnv(t, 0.17));
    out[i] += s * env * 0.42;
  }
}

// -------------------------------------------------------------------- master ---
{
  const drive = 1.45;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    L[i] = Math.tanh(L[i] * drive) / Math.tanh(drive);
    R[i] = Math.tanh(R[i] * drive) / Math.tanh(drive);
    const f = Math.min(1, (n - 1 - i) / (0.035 * SR));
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
