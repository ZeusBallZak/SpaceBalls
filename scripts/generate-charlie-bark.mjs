// Pre-calculates Charlie the bulldog's bark as a 4-second WAV file.
//
// Usage: node scripts/generate-charlie-bark.mjs
// Output: audio/sfx/charlie-bark.wav (16-bit stereo PCM, 44.1 kHz, exactly 4.0 s)
//
// Synthesized offline (no samples, no dependencies) as a gruff English bulldog
// vocalisation:
//   * a double "woof-woof!" bark at the start (two short chesty growls with
//     falling pitch, band-pass formants and breath noise),
//   * a low rumbling growl tail, and
//   * soft panting breaths that fade to silence over the 4-second sample.
// Deterministic (fixed seeds). Played by AudioFx.bark()/charlie() whenever the
// WAV has loaded; the old synthesized bark stays as a load fallback.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const DURATION = 4.0;
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'audio', 'sfx', 'charlie-bark.wav');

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
const n = Math.round(DURATION * SR);
const L = new Float32Array(n);
const R = new Float32Array(n);

// ------------------------------------------------------------- woof barks ---
// A short, chesty bulldog woof: falling pitch sawtooth with sub-harmonic
// roughness through body + bark + breath formants, soft-clipped for grit.
function addWoof(t0, pitch, gain, seed) {
  const dur = 0.34;
  const len = Math.round(dur * SR);
  const i0 = Math.round(t0 * SR);
  for (let ch = 0; ch < 2; ch++) {
    const out = ch === 0 ? L : R;
    const rng = mulberry32(seed + ch * 101);
    const body = new Biquad();
    body.bandpass(430, 0.85);
    const bark = new Biquad();
    bark.bandpass(1180, 1.05);
    const air = new Biquad();
    air.bandpass(2350, 0.8);
    const delay = ch === 1 ? 11 : 0; // ~0.25 ms stereo offset
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const f = pitch * (68 + 98 * Math.exp(-t * 11));
      phase += f / SR;
      phase -= Math.floor(phase);
      const saw = 2 * phase - 1;
      const sub = Math.sin(2 * Math.PI * phase * 0.5) * 0.32;
      const throat = saw + sub;
      const noise = rng() * 2 - 1;
      const barkEnv = (1 - Math.exp(-t / 0.007)) * Math.exp(-t / 0.105);
      const airEnv = (1 - Math.exp(-t / 0.004)) * Math.exp(-t / 0.07);
      const b1 = body.process(throat * 1.8 + noise * 0.22) * 0.95;
      const b2 = bark.process(throat * 1.1 + noise * 0.38) * 0.62;
      const b3 = air.process(noise) * 0.48;
      const s = Math.tanh((b1 + b2) * 1.55) * barkEnv + b3 * airEnv * 0.55;
      const idx = i0 + i + delay;
      if (idx >= 0 && idx < n) out[idx] += s * gain * (ch === 0 ? 0.96 : 0.90);
    }
  }
}

// Double "woof-woof!" right at the start of the sample + a gruffer third rasp.
addWoof(0.02, 1.0, 1.0, 9001);
addWoof(0.24, 0.93, 0.9, 9151);
addWoof(0.55, 0.82, 0.42, 9301);

// ------------------------------------------------------------- low growl ----
// Rumbling chest growl underneath/after the barks (56–64 Hz saw + 26 Hz
// amplitude flutter), low-passed and fading out over ~1.5 s.
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(7400 + ch * 53);
  const lp = new Biquad();
  lp.lowpass(340, 0.9);
  const hp = new Biquad();
  hp.highpass(38, 0.7);
  const t0 = 0.42;
  const dur = 1.9;
  const i0 = Math.round(t0 * SR);
  const len = Math.round(dur * SR);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = 62 - 8 * Math.min(1, t / dur);
    phase += f / SR;
    phase -= Math.floor(phase);
    const saw = 2 * phase - 1;
    const flutter = 0.62 + 0.38 * Math.sin(2 * Math.PI * 26 * t + ch * 0.6);
    const env = (1 - Math.exp(-t / 0.09)) * Math.exp(-t / 0.62);
    const raw = saw * flutter * 0.55 + (rng() * 2 - 1) * 0.14;
    const s = hp.process(lp.process(raw)) * env * 0.30;
    const idx = i0 + i + (ch === 1 ? 7 : 0);
    if (idx >= 0 && idx < n) out[idx] += s;
  }
}

// ---------------------------------------------------------- panting breaths --
// Soft open-mouth panting after the bark (band-passed breath noise gated by a
// ~4.1 Hz panting envelope), slowly dying away so the 4-second tail ends
// quietly.
for (let ch = 0; ch < 2; ch++) {
  const out = ch === 0 ? L : R;
  const rng = mulberry32(8800 + ch * 77);
  const bp = new Biquad();
  bp.bandpass(980, 0.75);
  const lp = new Biquad();
  lp.lowpass(2400, 0.7);
  const t0 = 0.95;
  const dur = 2.95;
  const i0 = Math.round(t0 * SR);
  const len = Math.round(dur * SR);
  const rate = 4.15 + ch * 0.05;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const pulse = Math.pow(Math.max(0, Math.sin(2 * Math.PI * rate * t + 0.4)), 2.2);
    const env = Math.exp(-t / 1.45) * (1 - Math.exp(-t / 0.08));
    const noise = rng() * 2 - 1;
    const s = lp.process(bp.process(noise)) * pulse * env * 0.26;
    const idx = i0 + i + (ch === 1 ? 9 : 0);
    if (idx >= 0 && idx < n) out[idx] += s;
  }
}

// ------------------------------------------------------------- master chain --
{
  const drive = 1.25;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    L[i] = Math.tanh(L[i] * drive) / Math.tanh(drive);
    R[i] = Math.tanh(R[i] * drive) / Math.tanh(drive);
    // fade in the first 2 ms to avoid a click, fade the tail out by 3.95 s
    const fadeIn = Math.min(1, i / (0.002 * SR));
    const t = i / SR;
    const fadeOut = t < 3.55 ? 1 : Math.max(0, 1 - (t - 3.55) / 0.40);
    L[i] *= fadeIn * fadeOut;
    R[i] *= fadeIn * fadeOut;
    if (Math.abs(L[i]) > peak) peak = Math.abs(L[i]);
    if (Math.abs(R[i]) > peak) peak = Math.abs(R[i]);
  }
  // Guarantee exact silence at the very end of the 4-second file.
  const endSilence = Math.round(0.04 * SR);
  for (let i = n - endSilence; i < n; i++) {
    L[i] = 0;
    R[i] = 0;
  }
  const g = peak > 0 ? 0.88 / peak : 1;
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
