// Ambient algorithmic music: slow-tempo, long evolving pad sounds generated in
// real time with the Web Audio API (no audio files, no dependencies).
//
// Two pieces:
//   * `AmbientComposer` — the pure generative algorithm (deterministic from a
//     seeded RNG, unit-testable in Node): a slow modal chord progression
//     (48 BPM, one pad chord every 6–10 beats = 7.5–12.5 s) with smooth
//     voice-leading, slowly changing mode / key / register, evolving timbre
//     parameters, and sparse high chimes.
//   * `AmbientMusic` — the real-time player: a look-ahead scheduler that turns
//     the composed chords into long overlapping Web Audio pad voices
//     (detuned oscillator pairs → slowly modulated low-pass filter → slow
//     attack / very long release envelopes → stereo panners → music bus), plus
//     a sub-bass drone and decaying chime bells. The look-ahead timer keeps
//     generating new chords forever, so the piece evolves as it plays.
//
// The music bus routes into the game's AudioFx master bus (global 50 % volume)
// and respects the mute flag via `AudioFx.setMuted()`.

import { createRng } from './rng.js';

export const MUSIC_TEMPO_BPM = 48; // slow tempo
export const MUSIC_BEAT = 60 / MUSIC_TEMPO_BPM; // 1.25 s per beat
export const MUSIC_CHORD_BEATS_MIN = 6; // pad chords last 7.5–12.5 s
export const MUSIC_CHORD_BEATS_MAX = 10;
export const MUSIC_GAIN = 0.22; // ambient bed level into the 50% master bus
// Seconds of music scheduled ahead of the audio clock. Raised to 6 s (from 3 s)
// so browser timer jitter / throttling (background tabs, heavy frames) cannot
// make a chord start late — late AudioParam events are a classic source of
// crackles and pops in Web Audio.
export const MUSIC_LOOKAHEAD = 6.0;
export const MUSIC_TICK_MS = 200; // scheduler interval
export const MUSIC_CHIME_MIN_DECAY = 2.4; // s
export const MUSIC_CHIME_MAX_DECAY = 4.8;

// Modes used for the generative harmony (semitone offsets from the root).
export const MUSIC_MODES = [
  { name: 'Aeolian', intervals: [0, 2, 3, 5, 7, 8, 10] },
  { name: 'Dorian', intervals: [0, 2, 3, 5, 7, 9, 10] },
  { name: 'Mixolydian', intervals: [0, 2, 4, 5, 7, 9, 10] },
  { name: 'Lydian', intervals: [0, 2, 4, 6, 7, 9, 11] },
];

// Base keys (MIDI note numbers, octave 2: C2 … A2) the piece can drift between.
export const MUSIC_ROOTS = [36, 38, 41, 43, 45];

// Register windows for the four pad voices (bass … high shimmer), MIDI notes.
export const MUSIC_VOICE_RANGES = [
  [31, 47],
  [45, 60],
  [55, 69],
  [64, 79],
];

// Scale-degree preferences for the next chord root (tonic-heavy, modal moves).
const DEGREE_WEIGHTS = [3.0, 0.85, 1.9, 1.6, 0.8, 2.2, 1.5];

export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// ------------------------------------------------------------ composer -----

export class AmbientComposer {
  constructor({ rng = createRng(0x6d757369), rootMidi = 38, modeIndex = 0 } = {}) {
    this.rng = rng;
    this.rootMidi = rootMidi;
    this.modeIndex = modeIndex;
    this.degree = 0;
    this.index = 0; // number of chords generated so far
    this.lastNotes = null; // previous pad voicing (MIDI), for smooth voice-leading
    this.modeSpan = rng.int(4, 7); // chords before the mode may change
    this.keySpan = rng.int(7, 12); // chords before the key may drift
    this.evolvePhase = rng.range(0, Math.PI * 2);
  }

  get mode() {
    return MUSIC_MODES[this.modeIndex];
  }

  _pickDegree() {
    const rng = this.rng;
    const weights = DEGREE_WEIGHTS.slice();
    // avoid hammering the same non-tonic degree twice in a row
    if (this.degree !== 0) weights[this.degree] *= 0.3;
    let total = 0;
    for (const w of weights) total += w;
    let r = rng.next() * total;
    for (let d = 0; d < 7; d++) {
      r -= weights[d];
      if (r <= 0) return d;
    }
    return 0;
  }

  // Nearest MIDI note in [lo, hi] whose pitch class is in `pcs` to `target`.
  _nearest(pcs, lo, hi, target) {
    let best = null;
    let bestDist = Infinity;
    for (let m = lo; m <= hi; m++) {
      if (!pcs.includes(((m % 12) + 12) % 12)) continue;
      const d = Math.abs(m - target);
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    }
    return best;
  }

  // Generates the next pad chord + chimes. Pure data (no audio nodes / times
  // beyond musical durations): the player places it on the audio clock.
  nextChord() {
    const rng = this.rng;
    const i = this.index;

    // --- slow evolution: drift mode and key every few chords
    if (i > 0) {
      if (i % this.modeSpan === 0) {
        // move to a different mode (never the same twice in a row)
        const next = (this.modeIndex + rng.int(1, MUSIC_MODES.length - 1)) % MUSIC_MODES.length;
        this.modeIndex = next;
        this.modeSpan = rng.int(4, 7);
      }
      if (i % this.keySpan === 0) {
        const shift = [-5, -3, -2, 2, 3, 5][rng.int(0, 5)];
        let nr = this.rootMidi + shift;
        if (nr < 33 || nr > 45) nr = this.rootMidi - shift;
        this.rootMidi = clamp(nr, 33, 45);
        this.keySpan = rng.int(7, 12);
      }
    }

    const mode = this.mode;
    const scale = mode.intervals;
    const rootPc = ((this.rootMidi % 12) + 12) % 12;
    const scalePcs = scale.map((s) => (rootPc + s) % 12);

    // --- next chord root (scale degree)
    this.degree = this._pickDegree();
    const chordRootMidi = this.rootMidi + scale[this.degree];

    // --- chord tones: root, third, fifth + optional seventh / ninth colour
    const toneDegrees = [this.degree, this.degree + 2, this.degree + 4];
    if (rng.next() < 0.6) toneDegrees.push(this.degree + 6);
    if (rng.next() < 0.4) toneDegrees.push(this.degree + 1);
    const tonePcs = [];
    for (const g of toneDegrees) {
      const pc = (rootPc + scale[((g % 7) + 7) % 7]) % 12;
      if (!tonePcs.includes(pc)) tonePcs.push(pc);
    }

    // --- smooth voice-leading: each pad voice picks the chord tone nearest
    // its previous note (sliding through the chords without big leaps)
    const notes = [];
    for (let v = 0; v < MUSIC_VOICE_RANGES.length; v++) {
      const [lo, hi] = MUSIC_VOICE_RANGES[v];
      const prev = this.lastNotes ? this.lastNotes[v] : null;
      const target = prev !== null ? prev : (lo + hi) * 0.5 + (v === 0 ? -2 : 0);
      let midi = this._nearest(tonePcs, lo, hi, target);
      if (midi === null) midi = this._nearest(scalePcs, lo, hi, target);
      if (midi === null) midi = Math.round(target);
      // occasional gentle octave lift on the top voice for shimmer
      if (v === MUSIC_VOICE_RANGES.length - 1 && midi + 12 <= hi && rng.next() < 0.18) midi += 12;
      notes.push({
        midi,
        freq: midiToFreq(midi),
        pan: clamp((v - 1.5) * 0.28 + rng.range(-0.12, 0.12), -0.85, 0.85),
        detune: rng.range(-3, 3),
        level: rng.range(0.13, 0.19) * (v === 0 ? 1.08 : 1),
      });
    }
    this.lastNotes = notes.map((n) => n.midi);

    // --- evolving timbre: brightness wanders on a slow cycle + jitter
    const wave = Math.sin(i * 0.37 + this.evolvePhase);
    const brightness = clamp(0.52 + 0.27 * wave + rng.range(-0.08, 0.08), 0.1, 0.95);
    const filterCutoff = 360 + brightness * 1500 + rng.range(-60, 60);
    const filterQ = 0.7 + rng.range(0, 0.55);
    const lfoRate = rng.range(0.035, 0.085); // Hz: slow filter sweep
    const lfoDepth = 90 + brightness * 230; // Hz
    const sawMix = clamp(0.36 + 0.26 * Math.sin(i * 0.21 + 1.3 + this.evolvePhase * 0.5) + rng.range(-0.07, 0.07), 0.06, 0.82);
    const detuneCents = rng.range(4, 9); // chorus between the oscillator pair
    const attack = rng.range(2.2, 3.6); // slow pad swell
    const release = rng.range(3.6, 5.6); // very long tail overlapping the next chord
    const beats = rng.int(MUSIC_CHORD_BEATS_MIN, MUSIC_CHORD_BEATS_MAX);
    const duration = beats * MUSIC_BEAT;

    // --- sub-bass drone root (sine, very soft)
    const subMidi = chordRootMidi;
    const sub = {
      midi: subMidi,
      freq: midiToFreq(subMidi),
      level: 0.15 + rng.range(0, 0.05),
      attack: rng.range(1.6, 2.8),
      release: rng.range(3.0, 4.5),
    };

    // --- sparse high chimes drawn from the chord tones (evolving density)
    const chimes = [];
    const chimeChance = 0.45 + 0.35 * (0.5 + 0.5 * Math.sin(i * 0.29 + 2.1 + this.evolvePhase));
    const chimeCount = rng.next() < chimeChance ? rng.int(1, 2) + (brightness > 0.6 ? 1 : 0) : 0;
    for (let c = 0; c < chimeCount; c++) {
      const pc = tonePcs[rng.int(0, tonePcs.length - 1)];
      const cands = [];
      for (let m = 72; m <= 91; m++) if (m % 12 === pc) cands.push(m);
      const midi = cands.length ? cands[rng.int(0, cands.length - 1)] : 79;
      chimes.push({
        dt: rng.range(0.4, Math.max(0.6, duration * 0.92)), // seconds into the chord
        midi,
        freq: midiToFreq(midi),
        pan: rng.range(-0.8, 0.8),
        level: rng.range(0.05, 0.095),
        decay: rng.range(MUSIC_CHIME_MIN_DECAY, MUSIC_CHIME_MAX_DECAY),
      });
    }

    this.index++;
    return {
      index: i,
      mode: mode.name,
      modeIndex: this.modeIndex,
      rootMidi: this.rootMidi,
      degree: this.degree,
      chordRootMidi,
      tones: tonePcs,
      notes,
      sub,
      chimes,
      beats,
      duration,
      brightness,
      filterCutoff,
      filterQ,
      lfoRate,
      lfoDepth,
      sawMix,
      detuneCents,
      attack,
      release,
    };
  }
}

// --------------------------------------------------------------- player -----

export class AmbientMusic {
  constructor({
    rng = createRng(0x6d757369),
    composer = null,
    level = MUSIC_GAIN,
    lookahead = MUSIC_LOOKAHEAD,
    tickMs = MUSIC_TICK_MS,
    autoTick = true,
  } = {}) {
    this.composer = composer || new AmbientComposer({ rng });
    this.level = level;
    this.lookahead = lookahead;
    this.tickMs = tickMs;
    this.autoTick = autoTick;

    this.ctx = null;
    this.destination = null;
    this.bus = null; // music gain node (between voices and the master bus)
    this.running = false;
    this.muted = false;
    this.timer = null;
    this.nextChordTime = 0;
    this.scheduled = []; // { index, time, duration, mode }
    this.sources = new Set(); // active/pending oscillator / LFO nodes (pruned once finished)
    this._stopping = []; // sources still fading out after stop() (hard-stopped on quick restart)
    this.chordCount = 0;
  }

  // Starts the real-time generator on the given AudioContext, routing the
  // music bus into `destination` (the game's master gain). Returns true when
  // started.
  start(ctx, destination) {
    if (!ctx || !destination || typeof ctx.createGain !== 'function') return false;
    if (this.running && this.ctx === ctx) return true;
    this.ctx = ctx;
    this.destination = destination;
    if (!this.bus) {
      this.bus = ctx.createGain();
      this.bus.gain.value = 0.0001;
    }
    try {
      this.bus.connect(destination);
    } catch (_) {
      /* ignore double connects on exotic implementations */
    }
    const now = ctx.currentTime || 0;
    // If a previous stop() is still fading out, silence its leftover sources
    // immediately (while the bus gain is still near zero) so restarting the
    // preview quickly cannot revive old chords or click when they are cut.
    if (this._stopping && this._stopping.length > 0) {
      for (const src of this._stopping) {
        try {
          src.stop(now);
        } catch (_) {
          /* already stopped */
        }
      }
      this._stopping.length = 0;
    }
    // fade the music bed in gently
    this._setBusGain(this.muted ? 0.0001 : this.level, now, 2.2);
    this.running = true;
    this.nextChordTime = now + 0.12;
    this.tick();
    if (this.autoTick && typeof setInterval === 'function') {
      this.timer = setInterval(() => this.tick(), this.tickMs);
    }
    return true;
  }

  stop() {
    this.running = false;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    const now = this.ctx ? this.ctx.currentTime || 0 : 0;
    // Fast fade (time constant 50 ms -> ~-80 dB after 0.35 s) so the bus is
    // effectively silent before the sources are cut.
    if (this.ctx && this.bus) this._setBusGain(0.0001, now, 0.05);
    const fadeStop = now + 0.35;
    if (!this._stopping) this._stopping = [];
    for (const src of Array.from(this.sources)) {
      try {
        if (src.stopTime === undefined || src.stopTime > fadeStop) src.stop(fadeStop);
      } catch (_) {
        /* already stopped */
      }
      src.stopTime = Math.min(src.stopTime === undefined ? fadeStop : src.stopTime, fadeStop);
      this._stopping.push(src);
    }
    this.sources.clear();
  }

  // Drops finished sources from the tracking Set (prevents unbounded growth /
  // memory-pressure glitches during long sessions).
  _pruneSources(now) {
    for (const src of Array.from(this.sources)) {
      if (src.stopTime !== undefined && src.stopTime + 0.25 < now) this.sources.delete(src);
    }
    if (this._stopping && this._stopping.length > 0) {
      this._stopping = this._stopping.filter((src) => src.stopTime === undefined || src.stopTime + 0.15 > now);
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.ctx && this.bus) {
      this._setBusGain(this.muted ? 0.0001 : this.level, this.ctx.currentTime || 0, 0.15);
    }
  }

  _setBusGain(value, t, tau) {
    const g = this.bus && this.bus.gain;
    if (!g) return;
    if (typeof g.cancelScheduledValues === 'function') g.cancelScheduledValues(t);
    if (typeof g.setTargetAtTime === 'function') g.setTargetAtTime(value, t, tau);
    else g.value = value;
  }

  // Schedules every chord that starts within `lookahead` seconds of the audio
  // clock. Called on start and then repeatedly by the interval timer.
  tick() {
    if (!this.running || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime || 0;
    this._pruneSources(now);
    const horizon = now + this.lookahead;
    let guard = 0;
    while (this.nextChordTime < horizon && guard++ < 8) {
      const chord = this.composer.nextChord();
      // Guard against late ticks (main-thread stalls, timer throttling in
      // background tabs): NEVER schedule AudioParam ramps/oscillator starts in
      // the past — a ramp already partway through at its start time makes the
      // gain jump and produces an audible pop/crackle. Start the chord a hair
      // in the future instead (it fades in smoothly from 0.0001).
      let t0 = this.nextChordTime;
      if (t0 < now + 0.05) t0 = now + 0.05;
      this._scheduleChord(chord, t0);
      this.nextChordTime = t0 + chord.duration;
      this.chordCount++;
    }
  }

  _track(src, stopTime) {
    src.stopTime = stopTime;
    this.sources.add(src);
  }

  _scheduleChord(chord, t0) {
    const ctx = this.ctx;
    const end = t0 + chord.duration + chord.release;
    this.scheduled.push({ index: chord.index, time: t0, duration: chord.duration, mode: chord.mode });
    if (this.scheduled.length > 64) this.scheduled.shift();

    const biquad = typeof ctx.createBiquadFilter === 'function';
    const panner = typeof ctx.createStereoPanner === 'function';

    // ---- pad voices: detuned oscillator pair → low-pass filter (slow LFO)
    //      → slow attack / long release envelope → stereo pan → music bus
    for (const n of chord.notes) {
      const amp = ctx.createGain();
      const level = n.level;
      const attack = chord.attack;
      const releaseStart = t0 + chord.duration * 0.92;
      const endTime = t0 + chord.duration + chord.release;
      const g = amp.gain;
      g.setValueAtTime(0.0001, t0);
      g.linearRampToValueAtTime(level, t0 + attack);
      g.setValueAtTime(level, releaseStart);
      // long exponential-ish release (linear in gain keeps scheduled values
      // deterministic and smooth enough over 4–6 seconds)
      g.linearRampToValueAtTime(0.0001, endTime);

      let tail = amp;
      if (panner) {
        const pan = ctx.createStereoPanner();
        pan.pan.value = n.pan;
        tail.connect(pan);
        tail = pan;
      }
      tail.connect(this.bus);

      let filterOut = amp;
      let filterNode = null;
      if (biquad) {
        filterNode = ctx.createBiquadFilter();
        filterNode.type = 'lowpass';
        filterNode.frequency.value = chord.filterCutoff * (0.85 + 0.06 * chord.notes.indexOf(n));
        filterNode.Q.value = chord.filterQ;
        filterNode.connect(amp);
        filterOut = filterNode;

        // slow filter sweep LFO (below / around the cutoff)
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = chord.lfoRate * (0.9 + 0.2 * Math.random());
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = chord.lfoDepth;
        lfo.connect(lfoGain);
        lfoGain.connect(filterNode.frequency);
        lfo.start(t0);
        lfo.stop(endTime + 0.05);
        this._track(lfo, endTime + 0.05);
      }

      // two detuned oscillators per voice: triangle body + sawtooth shimmer
      const oscA = ctx.createOscillator();
      oscA.type = 'triangle';
      oscA.frequency.value = n.freq;
      oscA.detune.value = -chord.detuneCents + n.detune;
      const oscB = ctx.createOscillator();
      oscB.type = 'sawtooth';
      oscB.frequency.value = n.freq;
      oscB.detune.value = chord.detuneCents * 0.6 + n.detune;

      const mixB = ctx.createGain();
      mixB.gain.value = chord.sawMix * 0.55;
      oscA.connect(filterOut);
      oscB.connect(mixB);
      mixB.connect(filterOut);

      for (const osc of [oscA, oscB]) {
        osc.start(t0);
        osc.stop(endTime + 0.05);
        this._track(osc, endTime + 0.05);
      }
    }

    // ---- sub-bass drone (sine root)
    {
      const sub = chord.sub;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = sub.freq;
      const g = ctx.createGain();
      const subEnd = t0 + chord.duration + sub.release;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(sub.level, t0 + sub.attack);
      g.gain.setValueAtTime(sub.level, t0 + chord.duration * 0.9);
      g.gain.linearRampToValueAtTime(0.0001, subEnd);
      osc.connect(g);
      g.connect(this.bus);
      osc.start(t0);
      osc.stop(subEnd + 0.05);
      this._track(osc, subEnd + 0.05);
    }

    // ---- sparse chimes: sine bell partials with exponential decay
    for (const c of chord.chimes) {
      const tc = t0 + c.dt;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, tc);
      g.gain.linearRampToValueAtTime(c.level, tc + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, tc + c.decay);
      let tail = g;
      if (panner) {
        const pan = ctx.createStereoPanner();
        pan.pan.value = c.pan;
        g.connect(pan);
        tail = pan;
      }
      tail.connect(this.bus);
      for (const [type, mult, lvl] of [['sine', 1, 1], ['sine', 2.005, 0.28], ['triangle', 3.01, 0.1]]) {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = c.freq * mult;
        const og = ctx.createGain();
        og.gain.value = lvl;
        osc.connect(og);
        og.connect(g);
        osc.start(tc);
        osc.stop(tc + c.decay + 0.05);
        this._track(osc, tc + c.decay + 0.05);
      }
    }
  }
}
