// Pre-calculates five distinct, realistically modelled comedic fart sounds as
// WAV files.
//
// Output: audio/sfx/fart1.wav ... fart5.wav
//         16-bit stereo PCM WAV, 44.1 kHz, peak normalized to 0.89.
//
// Synthesis is loosely based on the acoustics of real flatulence:
//   * a flaccid sphincter behaves like a reed / balloon-neck valve: escaping gas
//     drives a low-frequency oscillation (roughly 50-200 Hz, tighter muscle ->
//     higher pitch) with a flapping flutter around 15-45 Hz that varies in rate
//     and strength from cycle to cycle;
//   * turbulence around the opening adds broadband, band-limited noise that
//     pulses with each flap (the "brrrt" sputter) plus airy hiss for looser
//     openings;
//   * the rectal / anal canal acts as a resonant cavity (observed peak around
//     270-340 Hz) coloured by a brighter resonance around 500-1200 Hz, with
//     harmonics + noise reaching a few kHz and soft roll-off above;
//   * wet farts add short decaying resonant "bubbles" / gloop blips, and long
//     rippers sputter and drop flaps as pressure runs out.
//
// Zero dependencies: run with `node scripts/generate-farts.mjs`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const OUT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'audio', 'sfx');
const TAU = Math.PI * 2;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const frac = (x) => x - Math.floor(x);

// 2-pole state-variable filter (lowpass / bandpass / highpass outputs). Models
// the soft-tissue formants of the cavity and the final high-frequency roll-off.
class SVF {
  constructor() {
    this.lp = 0;
    this.bp = 0;
  }
  process(x, freq, q = 0.4) {
    const fc = clamp(freq, 20, SR * 0.42);
    const f = 2 * Math.sin((Math.PI * fc) / SR);
    this.lp += f * this.bp;
    const hp = x - this.lp - q * this.bp;
    this.bp += f * hp;
    return { lp: this.lp, bp: this.bp, hp };
  }
}

function makeSlowNoise(n, seed, cutoffHz) {
  const rng = mulberry32(seed);
  const arr = new Float32Array(n);
  let y = 0;
  const a = 1 - Math.exp((-TAU * cutoffHz) / SR);
  for (let i = 0; i < n; i++) {
    y += a * (rng() * 2 - 1 - y);
    arr[i] = y;
  }
  return arr;
}

// Short damped resonant blips ("bubbles" / gloop) scattered through wet farts.
function makeBubbles(n, seed, cfg) {
  const events = new Float32Array(n);
  if (!cfg.bubbles) return events;
  const rng = mulberry32(seed);
  for (let k = 0; k < cfg.bubbles; k++) {
    const u = rng();
    const bt = cfg.bubbleStart + (cfg.bubbleEnd - cfg.bubbleStart) * Math.pow(u, 0.85);
    const bf = cfg.bubbleFMin + (cfg.bubbleFMax - cfg.bubbleFMin) * Math.pow(rng(), 1.45);
    const decay = cfg.bubbleDecayMin + (cfg.bubbleDecayMax - cfg.bubbleDecayMin) * rng();
    const amp = 0.28 + 0.6 * rng();
    const chirp = (rng() * 2 - 1) * 190; // quick resonant pitch slide (Hz/s)
    const i0 = Math.floor(bt * SR);
    const len = Math.min(n - i0, Math.ceil(decay * 7 * SR));
    for (let j = 0; j < len; j++) {
      const dt = j / SR;
      const env = Math.exp(-dt / decay) * Math.min(1, dt / 0.0012);
      events[i0 + j] += amp * env * Math.sin(TAU * (bf * dt + 0.5 * chirp * dt * dt));
    }
  }
  return events;
}

// Physically-inspired flatus voice: pressure-driven flapping reed + pulsed
// turbulence/hiss noise (noise bypasses the low body cavity so it stays airy),
// shaped by two body-cavity resonances, soft saturation and optional wet
// bubble events.
function renderFart(cfg, seed) {
  const dur = cfg.dur;
  const n = Math.round(dur * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);

  const pitchNoise = makeSlowNoise(n, seed + 11, 5.5);
  const flutNoise = makeSlowNoise(n, seed + 17, 9);
  const sputterNoise = makeSlowNoise(n, seed + 23, 46);
  const ampNoise = makeSlowNoise(n, seed + 53, 3.4);
  const bubble = makeBubbles(n, seed + 31, cfg);
  const ctrlRng = mulberry32(seed + 41);
  const rngL = mulberry32(seed + 101);
  const rngR = mulberry32(seed + 202);

  const mkChannel = () => ({
    turb: new SVF(),
    air: new SVF(),
    cavity: new SVF(),
    canal: new SVF(),
    tone: new SVF(),
    rumble: new SVF(),
  });
  const chL = mkChannel();
  const chR = mkChannel();

  let phReed = 0;
  let phFlut = 0;
  let cycleIdx = -1;
  let cycleGain = 1;

  const attack = cfg.attack ?? 0.015;
  const release = cfg.release ?? 0.12;
  const f0Curve = cfg.f0Curve ?? 1;
  const frCurve = cfg.frCurve ?? 1;
  const flutJitter = cfg.flutJitter ?? 0.12;
  const cycleJitter = cfg.cycleJitter ?? 0.3;
  const flutterShape = cfg.flutterShape ?? 0.75;
  const gateDepth = cfg.gateDepth ?? 0.68;
  const fmDepth = cfg.fmDepth ?? 0.12;
  const pitchWobble = cfg.pitchWobble ?? 0.035;
  const vibHz = cfg.vibHz ?? 5.5;
  const vibDepth = cfg.vibDepth ?? 0.025;
  const pulseMix = cfg.pulseMix ?? 0.28;
  const pulseWidth = cfg.pulseWidth ?? 0.36;
  const reedMix = cfg.reedMix ?? 1.0;
  const noiseMix = cfg.noiseMix ?? 0.6;
  const hissMix = cfg.hissMix ?? 0.28;
  const airMix = cfg.airMix ?? 0.06;
  const noiseHz = cfg.noiseHz ?? 950;
  const airHz = cfg.airHz ?? 2600;
  const cavityHz = cfg.cavityHz ?? 285;
  const canalHz = cfg.canalHz ?? 760;
  const canalMix = cfg.canalMix ?? 1.0;
  const lowpassHz = cfg.lowpassHz ?? 5200;
  const lowpassEnd = cfg.lowpassEnd ?? 3000;
  const pressureDecay = cfg.pressureDecay ?? 0.9;
  const onset = cfg.onset ?? 0.9;
  const sputter = cfg.sputter ?? 0;
  const bubbleMix = cfg.bubbleMix ?? 1.0;
  const bubbleDirect = cfg.bubbleDirect ?? 0;
  const ampWobble = cfg.ampWobble ?? 0.12;
  const drive = cfg.drive ?? 1.05;

  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const u = clamp(t / dur, 0, 1);

    // ---- reed / sphincter flap control (shared centre channel) -------------
    const f0Base = cfg.f0Start * Math.pow(cfg.f0End / cfg.f0Start, Math.pow(u, f0Curve));
    const vib = Math.sin(TAU * vibHz * t + 0.8 * Math.sin(TAU * 1.7 * t)) * vibDepth;
    const fr =
      (cfg.frStart + (cfg.frEnd - cfg.frStart) * Math.pow(u, frCurve)) *
      (1 + flutJitter * 2 * flutNoise[i]);
    phFlut += (TAU * Math.max(5, fr)) / SR;
    const ci = Math.floor(phFlut / TAU);
    if (ci !== cycleIdx) {
      cycleIdx = ci;
      // each flap of the sphincter is slightly different (amplitude + timing)
      cycleGain = 1 - cycleJitter * ctrlRng();
    }
    const flapRaw = Math.pow(Math.max(0, 0.5 + 0.5 * Math.sin(phFlut)), flutterShape);
    const flap = clamp(flapRaw * cycleGain, 0, 1.15);

    const f0 = f0Base * (1 + vib + pitchWobble * 2 * pitchNoise[i] + fmDepth * (flap - 0.5));
    phReed += Math.max(20, f0) / SR;
    const r = frac(phReed);
    const saw = r * 2 - 1;
    const pulse = r < pulseWidth ? 0.85 : -0.85;
    const reedOsc = (saw * (1 - pulseMix) + pulse * pulseMix) * reedMix;

    const env =
      smooth(0, attack, t) *
      (1 - smooth(dur - release, dur, t)) *
      (0.3 + 0.7 * Math.exp(-u * pressureDecay)) *
      (1 + onset * Math.exp(-t / 0.028));

    // tail sputter / dropped flaps as pressure runs low
    let sput = 1;
    if (sputter > 0) {
      const sn = 0.5 + 0.5 * sputterNoise[i] * 2.2;
      const drop = smooth(0.32, 0.78, sn) * (0.3 + 0.7 * Math.pow(u, 1.6));
      sput = 1 - sputter * drop;
    }

    const gate = (1 - gateDepth) + gateDepth * flap;
    const ampWander = 1 + ampWobble * 2 * ampNoise[i];
    const reed = reedOsc * gate * env * sput * ampWander;
    const bubbles = bubble[i] * bubbleMix * env * sput;
    const noiseGate = (0.22 + 0.78 * flap) * env * sput * ampWander;

    // ---- per-channel turbulence + body cavity filtering --------------------
    const process = (ch, rngF) => {
      const white = rngF() * 2 - 1;
      const turb = ch.turb.process(white, noiseHz * (1 + 0.18 * (flap - 0.5)), 0.35);
      const air = ch.air.process(white, airHz, 0.45);
      const noiseSig = (turb.bp * noiseMix + air.bp * hissMix + air.hp * airMix) * noiseGate;

      // main rectal / cavity resonance (~270-340 Hz peak) with slight flap wobble
      const cav = ch.cavity.process(reed + bubbles * 0.5, cavityHz * (1 + 0.05 * (flap * cycleGain - 0.5)), 0.42);
      const body = cav.lp * 0.85 + cav.bp * 0.6;
      // brighter anal-canal resonance
      const can = ch.canal.process(reed + bubbles * 0.75, canalHz * (1 - 0.12 * u), 0.48);
      const voiced = body + can.bp * canalMix + noiseSig + bubbles * bubbleDirect;
      // soften the very top, closing a little as pressure drops
      const tone = ch.tone.process(voiced, lowpassHz + (lowpassEnd - lowpassHz) * u, 0.58);
      // remove sub-rumble / DC below ~38 Hz
      const clean = ch.rumble.process(tone.lp, 38, 0.75).hp;
      return Math.tanh(clean * drive);
    };

    L[i] = process(chL, rngL) * 0.97;
    R[i] = process(chR, rngR);
  }
  return { L, R };
}

function writeWav(file, L, R, peakTarget = 0.89) {
  const n = Math.min(L.length, R.length);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const edge = Math.min(1, i / (SR * 0.004), (n - 1 - i) / (SR * 0.025));
    L[i] *= edge;
    R[i] *= edge;
    if (Math.abs(L[i]) > peak) peak = Math.abs(L[i]);
    if (Math.abs(R[i]) > peak) peak = Math.abs(R[i]);
  }
  const gain = peak > 0 ? peakTarget / peak : 1;
  const dataSize = n * 4;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // stereo
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28); // byte rate
  buf.writeUInt16LE(4, 32); // block align
  buf.writeUInt16LE(16, 34); // bits
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);
  let o = 44;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const l = clamp(L[i] * gain, -1, 1);
    const r = clamp(R[i] * gain, -1, 1);
    sumSq += l * l + r * r;
    buf.writeInt16LE(Math.round(l * 32767), o);
    buf.writeInt16LE(Math.round(r * 32767), o + 2);
    o += 4;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  const rms = Math.sqrt(sumSq / (2 * n));
  console.log(`  wrote ${path.basename(file)} (${(buf.length / 1024).toFixed(0)} KB, ${(n / SR).toFixed(2)} s, peak ${peakTarget}, rms ${rms.toFixed(3)})`);
}

// Five characterful presets ---------------------------------------------------
const variants = [
  {
    // 1) Classic hanging "brrrrrrt": floppy low reed with strong regular flutter.
    name: 'fart1',
    seed: 1101,
    dur: 0.92,
    f0Start: 112,
    f0End: 74,
    f0Curve: 1.15,
    frStart: 29,
    frEnd: 21,
    frCurve: 1.2,
    flutJitter: 0.1,
    cycleJitter: 0.28,
    flutterShape: 0.72,
    gateDepth: 0.72,
    fmDepth: 0.16,
    pitchWobble: 0.035,
    vibDepth: 0.02,
    pulseMix: 0.25,
    pulseWidth: 0.36,
    noiseMix: 0.55,
    hissMix: 0.28,
    airMix: 0.06,
    noiseHz: 950,
    cavityHz: 286,
    canalHz: 760,
    canalMix: 1.0,
    lowpassHz: 5200,
    lowpassEnd: 3000,
    pressureDecay: 0.85,
    onset: 1.1,
    sputter: 0.15,
    drive: 1.05,
  },
  {
    // 2) Short airy "pfft": mostly turbulent breath noise with a soft low puff.
    name: 'fart2',
    seed: 2202,
    dur: 0.38,
    f0Start: 94,
    f0End: 68,
    frStart: 36,
    frEnd: 25,
    flutJitter: 0.16,
    cycleJitter: 0.38,
    flutterShape: 0.55,
    gateDepth: 0.55,
    fmDepth: 0.1,
    pitchWobble: 0.03,
    vibDepth: 0.015,
    pulseMix: 0.22,
    reedMix: 0.65,
    noiseMix: 0.45,
    hissMix: 0.15,
    airMix: 0.04,
    noiseHz: 620,
    cavityHz: 300,
    canalHz: 850,
    canalMix: 0.9,
    lowpassHz: 3800,
    lowpassEnd: 2200,
    pressureDecay: 1.5,
    attack: 0.008,
    release: 0.13,
    onset: 0.8,
    sputter: 0.2,
    drive: 1.0,
  },
  {
    // 3) Tight squeaky toot: tense sphincter => high pitched pulsing reed.
    name: 'fart3',
    seed: 3303,
    dur: 0.55,
    f0Start: 320,
    f0End: 210,
    f0Curve: 1.25,
    frStart: 42,
    frEnd: 30,
    frCurve: 1.2,
    flutJitter: 0.08,
    cycleJitter: 0.22,
    flutterShape: 1.1,
    gateDepth: 0.52,
    fmDepth: 0.12,
    pitchWobble: 0.028,
    vibHz: 9,
    vibDepth: 0.04,
    pulseMix: 0.55,
    pulseWidth: 0.3,
    noiseMix: 0.4,
    hissMix: 0.25,
    airMix: 0.05,
    noiseHz: 1500,
    cavityHz: 360,
    canalHz: 1250,
    canalMix: 1.15,
    lowpassHz: 6000,
    lowpassEnd: 3600,
    pressureDecay: 0.9,
    attack: 0.014,
    release: 0.13,
    onset: 0.9,
    sputter: 0.08,
    drive: 1.1,
  },
  {
    // 4) Wet bubbly gurgle: lower pressure reed + gurgling cavity bubbles.
    name: 'fart4',
    seed: 4404,
    dur: 0.94,
    f0Start: 96,
    f0End: 66,
    f0Curve: 0.9,
    frStart: 17,
    frEnd: 23,
    frCurve: 0.9,
    flutJitter: 0.34,
    cycleJitter: 0.45,
    flutterShape: 0.6,
    gateDepth: 0.5,
    fmDepth: 0.2,
    pitchWobble: 0.055,
    vibHz: 7.2,
    vibDepth: 0.04,
    pulseMix: 0.32,
    pulseWidth: 0.42,
    noiseMix: 0.65,
    hissMix: 0.22,
    airMix: 0.05,
    noiseHz: 850,
    cavityHz: 255,
    canalHz: 620,
    canalMix: 0.9,
    lowpassHz: 4800,
    lowpassEnd: 2600,
    pressureDecay: 0.7,
    attack: 0.02,
    release: 0.16,
    onset: 0.6,
    sputter: 0.22,
    bubbles: 28,
    bubbleStart: 0.06,
    bubbleEnd: 0.86,
    bubbleFMin: 150,
    bubbleFMax: 620,
    bubbleDecayMin: 0.012,
    bubbleDecayMax: 0.035,
    bubbleMix: 1.1,
    bubbleDirect: 0.45,
    drive: 1.0,
  },
  {
    // 5) Long descending ripper: starts firm, falls in pitch and sputters out.
    name: 'fart5',
    seed: 5505,
    dur: 1.24,
    f0Start: 132,
    f0End: 50,
    f0Curve: 0.85,
    frStart: 21,
    frEnd: 35,
    frCurve: 1.1,
    flutJitter: 0.22,
    cycleJitter: 0.4,
    flutterShape: 0.65,
    gateDepth: 0.74,
    fmDepth: 0.18,
    pitchWobble: 0.045,
    vibHz: 5,
    vibDepth: 0.03,
    pulseMix: 0.3,
    pulseWidth: 0.34,
    noiseMix: 0.6,
    hissMix: 0.3,
    airMix: 0.07,
    noiseHz: 900,
    cavityHz: 268,
    canalHz: 700,
    canalMix: 1.0,
    lowpassHz: 5000,
    lowpassEnd: 2600,
    pressureDecay: 0.75,
    attack: 0.018,
    release: 0.24,
    onset: 1.2,
    sputter: 0.55,
    bubbles: 6,
    bubbleStart: 0.12,
    bubbleEnd: 0.9,
    bubbleFMin: 120,
    bubbleFMax: 300,
    bubbleDecayMin: 0.016,
    bubbleDecayMax: 0.03,
    bubbleMix: 0.35,
    bubbleDirect: 0.3,
    drive: 1.05,
  },
];

console.log('Generating 5 physically-inspired realistic fart sounds (44.1 kHz 16-bit stereo PCM)...');
for (const cfg of variants) {
  const { L, R } = renderFart(cfg, cfg.seed);
  writeWav(path.join(OUT_DIR, `${cfg.name}.wav`), L, R);
}
console.log('Done.');
