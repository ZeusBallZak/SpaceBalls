// Ambient algorithmic music tests: `node tests/music.test.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import {
  AmbientComposer,
  AmbientMusic,
  midiToFreq,
  MUSIC_TEMPO_BPM,
  MUSIC_BEAT,
  MUSIC_MODES,
  MUSIC_ROOTS,
  MUSIC_VOICE_RANGES,
  MUSIC_GAIN,
  MUSIC_LOOKAHEAD,
  MUSIC_CHORD_BEATS_MIN,
  MUSIC_CHORD_BEATS_MAX,
  MUSIC_CHIME_MIN_DECAY,
  MUSIC_CHIME_MAX_DECAY,
} from '../src/music.js';
import { AudioFx } from '../src/audio.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let passed = 0;
const tests = [];
function test(name, fn) {
  tests.push([name, fn]);
}

// -------------------------------------------------- fake Web Audio graph -----

function makeFakeAudio() {
  const nodes = [];
  class FakeParam {
    constructor(v = 0) {
      this.value = v;
      this.events = [];
    }
    setValueAtTime(v, t) { this.value = v; this.events.push({ type: 'set', v, t }); }
    linearRampToValueAtTime(v, t) { this.value = v; this.events.push({ type: 'linear', v, t }); }
    exponentialRampToValueAtTime(v, t) { this.value = v; this.events.push({ type: 'exp', v, t }); }
    setTargetAtTime(v, t, tc) { this.value = v; this.events.push({ type: 'target', v, t, tc }); }
    cancelScheduledValues(t) { this.events.push({ type: 'cancel', t }); }
  }
  const connectable = (n) => {
    n.outs = [];
    n.connect = (d) => { n.outs.push(d); return d; };
    n.disconnect = () => {};
    return n;
  };
  const ctx = {
    currentTime: 0,
    destination: { name: 'destination' },
    createGain() {
      const n = connectable({ kind: 'gain', gain: new FakeParam(1) });
      nodes.push(n);
      return n;
    },
    createOscillator() {
      const n = connectable({
        kind: 'osc', type: 'sine', frequency: new FakeParam(440), detune: new FakeParam(0),
        started: [], stopped: [],
        start(t) { this.started.push(t); },
        stop(t) { this.stopped.push(t); this.stopTime = t; },
      });
      nodes.push(n);
      return n;
    },
    createBiquadFilter() {
      const n = connectable({ kind: 'filter', type: 'lowpass', frequency: new FakeParam(350), Q: new FakeParam(1), detune: new FakeParam(0) });
      nodes.push(n);
      return n;
    },
    createStereoPanner() {
      const n = connectable({ kind: 'pan', pan: new FakeParam(0) });
      nodes.push(n);
      return n;
    },
  };
  return { ctx, nodes, FakeParam };
}

// --------------------------------------------------------------- composer ----

test('composer writes slow, long pad chords with smooth voice-leading and chimes', () => {
  assert.ok(MUSIC_TEMPO_BPM <= 60, `slow tempo (${MUSIC_TEMPO_BPM} BPM)`);
  assert.equal(MUSIC_TEMPO_BPM, 48);
  assert.ok(Math.abs(MUSIC_BEAT - 1.25) < 1e-9);
  const comp = new AmbientComposer({ rng: createRng(0x6d757369) });
  let prev = null;
  let totalTime = 0;
  for (let i = 0; i < 40; i++) {
    const ch = comp.nextChord();
    // chord duration: 6–10 beats at 48 BPM = 7.5–12.5 s (long pads)
    assert.ok(ch.beats >= MUSIC_CHORD_BEATS_MIN && ch.beats <= MUSIC_CHORD_BEATS_MAX, `beats ${ch.beats}`);
    assert.ok(Math.abs(ch.duration - ch.beats * MUSIC_BEAT) < 1e-9);
    assert.ok(ch.duration >= 7.5 && ch.duration <= 12.5, `chord duration ${ch.duration} s`);
    totalTime += ch.duration;
    // harmony
    assert.ok(MUSIC_MODES.some((m) => m.name === ch.mode), `mode ${ch.mode}`);
    assert.ok(MUSIC_ROOTS.includes(ch.rootMidi) || (ch.rootMidi >= 33 && ch.rootMidi <= 45), `root ${ch.rootMidi}`);
    assert.ok(ch.degree >= 0 && ch.degree <= 6);
    const sel = MUSIC_MODES.find((m) => m.name === ch.mode).intervals;
    const scalePcs = sel.map((s) => (((ch.rootMidi % 12) + 12) % 12 + s) % 12);
    assert.ok(ch.tones.length >= 2 && ch.tones.length <= 5, `chord tone count ${ch.tones.length}`);
    for (const pc of ch.tones) assert.ok(scalePcs.includes(pc), `tone pc ${pc} in scale`);
    // four long pad voices inside their register windows, frequencies exact
    assert.equal(ch.notes.length, MUSIC_VOICE_RANGES.length);
    for (let v = 0; v < ch.notes.length; v++) {
      const n = ch.notes[v];
      const [lo, hi] = MUSIC_VOICE_RANGES[v];
      assert.ok(n.midi >= lo && n.midi <= hi, `voice ${v} midi ${n.midi} in [${lo}, ${hi}]`);
      assert.ok(scalePcs.includes(((n.midi % 12) + 12) % 12), `voice ${v} in scale`);
      assert.ok(Math.abs(n.freq - midiToFreq(n.midi)) < 1e-9);
      assert.ok(n.level > 0.1 && n.level < 0.22);
      assert.ok(n.pan >= -0.9 && n.pan <= 0.9);
    }
    // smooth voice-leading: each voice slides to a nearby chord tone
    if (prev) {
      for (let v = 0; v < ch.notes.length; v++) {
        const leap = Math.abs(ch.notes[v].midi - prev[v]);
        assert.ok(leap <= 12, `voice ${v} leap ${leap} semitones should stay small`);
      }
    }
    prev = ch.notes.map((n) => n.midi);
    // sub drone = chord root
    assert.ok(Math.abs(ch.sub.freq - midiToFreq(ch.sub.midi)) < 1e-9);
    assert.ok(ch.sub.midi % 12 === ch.tones[0] || ch.sub.midi === ch.rootMidi + sel[ch.degree]);
    // long pad envelope + slow filter LFO parameters
    assert.ok(ch.attack >= 2.2 && ch.attack <= 3.6, `attack ${ch.attack}`);
    assert.ok(ch.release >= 3.6 && ch.release <= 5.6, `release ${ch.release}`);
    assert.ok(ch.filterCutoff > 300 && ch.filterCutoff < 2200, `cutoff ${ch.filterCutoff}`);
    assert.ok(ch.lfoRate > 0.02 && ch.lfoRate < 0.12, 'slow filter sweep');
    assert.ok(ch.lfoDepth > 80 && ch.lfoDepth < 400);
    // chimes: sparse, high, decaying, placed inside the chord
    for (const c of ch.chimes) {
      assert.ok(c.midi >= 72 && c.midi <= 91, `chime midi ${c.midi}`);
      assert.ok(ch.tones.includes(c.midi % 12), 'chime is a chord tone');
      assert.ok(c.dt >= 0.4 && c.dt <= ch.duration, `chime offset ${c.dt}`);
      assert.ok(c.decay >= MUSIC_CHIME_MIN_DECAY && c.decay <= MUSIC_CHIME_MAX_DECAY);
      assert.ok(c.level > 0.03 && c.level < 0.12);
    }
  }
  console.log(`      40 chords = ${(totalTime / 60).toFixed(1)} min of slow pads at ${MUSIC_TEMPO_BPM} BPM`);
});

test('the music evolves over time (mode, key, voicings, brightness, chimes)', () => {
  const comp = new AmbientComposer({ rng: createRng(0x6d757369) });
  const modes = new Set();
  const roots = new Set();
  const degrees = new Set();
  const voicings = new Set();
  const brights = [];
  const cutoffs = [];
  const saws = [];
  const lfos = [];
  let chimes = 0;
  let maxLeap = 0;
  let prev = null;
  for (let i = 0; i < 80; i++) {
    const ch = comp.nextChord();
    modes.add(ch.mode);
    roots.add(ch.rootMidi);
    degrees.add(ch.degree);
    voicings.add(ch.notes.map((n) => n.midi).join(','));
    brights.push(ch.brightness);
    cutoffs.push(ch.filterCutoff);
    saws.push(ch.sawMix);
    lfos.push(ch.lfoRate);
    chimes += ch.chimes.length;
    if (prev) for (let v = 0; v < ch.notes.length; v++) maxLeap = Math.max(maxLeap, Math.abs(ch.notes[v].midi - prev[v]));
    prev = ch.notes.map((n) => n.midi);
  }
  assert.ok(modes.size >= 3, `several modes over time (${[...modes].join(', ')})`);
  assert.ok(roots.size >= 4, `key drifts between roots (${[...roots].sort((a, b) => a - b).join(', ')})`);
  assert.ok(degrees.size >= 5, `chord roots move through the scale (${degrees.size} degrees)`);
  assert.ok(voicings.size >= 30, `voicings keep changing (${voicings.size} unique of 80)`);
  const brightnessRange = Math.max(...brights) - Math.min(...brights);
  const cutoffRange = Math.max(...cutoffs) - Math.min(...cutoffs);
  const sawRange = Math.max(...saws) - Math.min(...saws);
  const lfoRange = Math.max(...lfos) - Math.min(...lfos);
  assert.ok(brightnessRange > 0.4, `brightness evolves (range ${brightnessRange.toFixed(2)})`);
  assert.ok(cutoffRange > 500, `filter cutoff evolves (${cutoffRange.toFixed(0)} Hz range)`);
  assert.ok(sawRange > 0.3, `oscillator mix evolves (saw mix range ${sawRange.toFixed(2)})`);
  assert.ok(lfoRange > 0.02, `filter LFO rate varies (${lfoRange.toFixed(3)} Hz range)`);
  assert.ok(chimes >= 40, `sparse chimes keep appearing (${chimes} in 80 chords)`);
  assert.ok(maxLeap <= 12, `voice-leading stays smooth (max leap ${maxLeap} semitones)`);

  // deterministic for the same seed, different for another seed
  const a = new AmbientComposer({ rng: createRng(42) });
  const b = new AmbientComposer({ rng: createRng(42) });
  const c = new AmbientComposer({ rng: createRng(43) });
  let same = true;
  let differs = false;
  for (let i = 0; i < 20; i++) {
    const ca = JSON.stringify(a.nextChord());
    const cb = JSON.stringify(b.nextChord());
    const cc = JSON.stringify(c.nextChord());
    if (ca !== cb) same = false;
    if (ca !== cc) differs = true;
  }
  assert.ok(same, 'same seed -> identical evolving sequence');
  assert.ok(differs, 'different seed -> different music');
  console.log(`      modes ${modes.size}, roots ${roots.size}, voicings ${voicings.size}/80, chimes ${chimes}, brightness range ${brightnessRange.toFixed(2)}, cutoff range ${cutoffRange.toFixed(0)} Hz`);
});

// ----------------------------------------------------------- real-time player ---

test('AmbientMusic schedules long evolving pad voices + chimes in real time with look-ahead', () => {
  const { ctx, nodes } = makeFakeAudio();
  const destination = { name: 'master' };
  const music = new AmbientMusic({ rng: createRng(7), autoTick: false });
  assert.equal(music.running, false);
  assert.equal(music.start(ctx, destination), true);
  assert.equal(music.running, true);
  // music bus: gain node connected into the master destination at MUSIC_GAIN
  const bus = music.bus;
  assert.ok(bus && bus.kind === 'gain');
  assert.ok(bus.outs.includes(destination), 'music bus routes into the master bus');
  assert.ok(bus.gain.events.some((e) => e.type === 'target' && Math.abs(e.v - MUSIC_GAIN) < 1e-9), 'music bed fades in to MUSIC_GAIN');

  // first chord was scheduled immediately at currentTime + 0.12
  assert.equal(music.chordCount, 1);
  const first = music.scheduled[0];
  assert.ok(Math.abs(first.time - 0.12) < 1e-9);
  assert.ok(first.duration >= 7.5 && first.duration <= 12.5, `first pad chord lasts ${first.duration} s`);

  const oscs = nodes.filter((n) => n.kind === 'osc');
  const filters = nodes.filter((n) => n.kind === 'filter');
  const panners = nodes.filter((n) => n.kind === 'pan');
  // 4 pad voices x (2 detuned oscillators + 1 filter LFO) + 1 sub + chimes x 3
  assert.ok(oscs.length >= 4 * 3 + 1, `oscillators created (${oscs.length})`);
  assert.equal(filters.length >= 4, true, `a low-pass filter per pad voice (${filters.length})`);
  assert.ok(filters.every((f) => f.type === 'lowpass'));
  assert.ok(panners.length >= 4, 'each pad voice is stereo panned');
  assert.ok(oscs.every((o) => o.started.length === 1 && o.stopped.length >= 1), 'every oscillator started and scheduled to stop');
  assert.ok(oscs.every((o) => o.started[0] >= 0.11 && o.started[0] <= 0.12 + first.duration + 0.01), 'voices start at their chord time');
  // long pad tails: pad oscillators ring until chord end + long release
  const padStops = oscs.filter((o) => o.type === 'triangle').map((o) => o.stopped[0]);
  assert.ok(Math.max(...padStops) >= 0.12 + first.duration + 3.5, `long release tail (${Math.max(...padStops).toFixed(1)} s)`);
  // slow attack / long release gain envelope on a pad voice
  const padGains = nodes.filter((n) => n.kind === 'gain' && n !== bus && n.gain.events.some((e) => e.type === 'linear'));
  assert.ok(padGains.length >= 4, 'pad voices have envelope gains');
  const env = padGains[0].gain.events;
  const attackRamp = env.find((e) => e.type === 'linear' && e.v > 0.05);
  const releaseRamp = env[env.length - 1];
  assert.ok(attackRamp.t - 0.12 >= 2.2 - 1e-9, `slow pad attack (${(attackRamp.t - 0.12).toFixed(2)} s)`);
  assert.ok(releaseRamp.type === 'linear' && releaseRamp.v === 0.0001);
  assert.ok(releaseRamp.t >= 0.12 + first.duration + 3.5, `long pad release (ends ${releaseRamp.t.toFixed(1)} s)`);
  // detuned oscillator pairs: two oscillators at the same frequency with opposite detune
  const tri = oscs.find((o) => o.type === 'triangle');
  const pair = oscs.find((o) => o.type === 'sawtooth' && Math.abs(o.frequency.value - tri.frequency.value) < 1e-9);
  assert.ok(pair, 'each pad voice is a detuned triangle + sawtooth pair');
  assert.ok(tri.detune.value !== pair.detune.value, 'pair is detuned for chorus');
  // slow filter LFOs (sub-0.2 Hz sine oscillators modulating filter frequency)
  const lfos = oscs.filter((o) => o.type === 'sine' && o.frequency.value < 0.2);
  assert.ok(lfos.length >= 4, `slow filter LFOs present (${lfos.length})`);
  assert.ok(lfos.some((l) => l.outs.some((n) => n.kind === 'gain' && n.outs.some((d) => filters.some((f) => f.frequency === d)))), 'LFO modulates filter frequency');
  // chime partials: high sine/triangle oscillators with exponential decay envelopes
  const expGains = nodes.filter((n) => n.kind === 'gain' && n.gain.events.some((e) => e.type === 'exp'));
  assert.ok(expGains.length >= 1, 'chime bells use exponential decay');

  // --- real-time evolution: as the audio clock advances, new chords keep being
  // scheduled within the look-ahead window and the music changes over time
  const scheduledModes = new Set([first.mode]);
  const scheduledTimes = [first.time];
  for (let t = 2; t <= 75; t += 2) {
    ctx.currentTime = t;
    music.tick();
    assert.ok(music.scheduled[music.scheduled.length - 1].time <= ctx.currentTime + MUSIC_LOOKAHEAD + 1e-9, 'look-ahead respected');
  }
  assert.ok(music.chordCount >= 8, `keeps composing over time (${music.chordCount} chords in 75 s)`);
  for (let i = 1; i < music.scheduled.length; i++) {
    const gap = music.scheduled[i].time - music.scheduled[i - 1].time;
    assert.ok(gap >= 7.5 - 1e-9 && gap <= 12.5 + 1e-9, `chord spacing ${gap.toFixed(2)} s`);
    assert.ok(music.scheduled[i].time > scheduledTimes[0]);
    scheduledModes.add(music.scheduled[i].mode);
  }
  assert.ok(scheduledModes.size >= 2, `music evolves through modes while playing (${[...scheduledModes].join(', ')})`);
  // the newest chord starts well in the future: real-time generated, not pre-rendered
  const allOscs = nodes.filter((n) => n.kind === 'osc');
  const latestStart = Math.max(...allOscs.map((o) => o.started[0]));
  assert.ok(latestStart >= 50, `voices scheduled far into the future as time passes (${latestStart.toFixed(1)} s)`);
  music.stop();
});

test('AmbientMusic respects mute, stops cleanly and is optional when audio is unavailable', () => {
  const { ctx, nodes } = makeFakeAudio();
  const music = new AmbientMusic({ rng: createRng(11), autoTick: false });
  assert.equal(music.start(null, { name: 'master' }), false, 'no AudioContext -> not started');
  assert.equal(music.running, false);

  assert.equal(music.start(ctx, { name: 'master' }), true);
  const bus = music.bus;
  music.setMuted(true);
  assert.equal(music.muted, true);
  assert.ok(bus.gain.events[bus.gain.events.length - 1].v <= 0.0001, 'muted -> music bus gain fades to silence');
  music.setMuted(false);
  assert.ok(Math.abs(bus.gain.events[bus.gain.events.length - 1].v - MUSIC_GAIN) < 1e-9, 'unmuted -> music back to MUSIC_GAIN');

  // repeated start is idempotent
  const before = music.chordCount;
  assert.equal(music.start(ctx, { name: 'master' }), true);
  assert.equal(music.chordCount, before, 'start() while running does not reschedule');

  // stop(): scheduler stops, sources are told to stop, bus fades out
  const oscs = nodes.filter((n) => n.kind === 'osc');
  music.stop();
  assert.equal(music.running, false);
  assert.ok(bus.gain.events[bus.gain.events.length - 1].v <= 0.0001, 'music bus fades out on stop');
  for (const o of oscs) assert.ok(o.stopped.length >= 1, 'every oscillator has a stop time');
  const after = music.chordCount;
  ctx.currentTime = 5;
  music.tick();
  assert.equal(music.chordCount, after, 'tick() does nothing after stop()');

  // autoTick uses an interval timer and stop clears it
  const music2 = new AmbientMusic({ rng: createRng(12) });
  assert.equal(music2.start(ctx, { name: 'master' }), true);
  assert.ok(music2.timer !== null, 'interval scheduler running');
  music2.stop();
  assert.equal(music2.timer, null, 'timer cleared on stop');
});

test('crackle guards: late ticks never schedule in the past, finished sources are pruned, quick stop/restart is clean', () => {
  const { ctx, nodes } = makeFakeAudio();
  const music = new AmbientMusic({ rng: createRng(21), autoTick: false });
  assert.equal(music.start(ctx, { name: 'master' }), true);
  assert.ok(MUSIC_LOOKAHEAD >= 6, `long look-ahead (${MUSIC_LOOKAHEAD} s) tolerates timer stalls`);
  assert.ok(Math.abs(music.scheduled[0].time - 0.12) < 1e-9, 'first chord still starts smoothly at now + 0.12 s');

  // --- late tick (e.g. timer throttled / main thread stalled): chord due at 8.0
  // while the clock is already at 12.0 must be moved into the future, never
  // scheduled with AudioParam events in the past.
  ctx.currentTime = 12.0;
  music.nextChordTime = 8.0;
  const countBefore = music.chordCount;
  const scheduledBefore = music.scheduled.length;
  music.tick();
  assert.equal(music.chordCount, countBefore + 1, 'the missed chord is still composed');
  assert.equal(music.scheduled.length, scheduledBefore + 1);
  const late = music.scheduled[music.scheduled.length - 1];
  assert.ok(late.time >= ctx.currentTime + 0.05 - 1e-9, `late chord shifted into the future (${late.time.toFixed(3)} >= ${ctx.currentTime + 0.05})`);
  assert.ok(late.time < ctx.currentTime + 0.06, 'starts as soon as safely possible');
  assert.ok(music.nextChordTime > late.time + 7, 'next chord time re-anchored from the shifted start');
  // the automation events of the newly scheduled chord are all >= its start time
  const newOscs = nodes.filter((n) => n.kind === 'osc' && n.started.some((t) => Math.abs(t - late.time) < 1e-9));
  assert.ok(newOscs.length >= 4 * 3 + 1, 'late chord voices scheduled at the shifted future time');
  assert.ok(newOscs.every((o) => o.started.every((t) => t >= late.time - 1e-9)), 'no oscillator starts in the past');

  // --- finished sources are pruned from the tracking Set (no unbounded growth)
  ctx.currentTime = 500.0;
  music.nextChordTime = 1e9; // don't compose while checking pruning
  const trackedBefore = music.sources.size;
  assert.ok(trackedBefore > 0, 'sources were being tracked');
  music.tick();
  assert.equal(music.sources.size, 0, 'all long-finished sources pruned from the tracking Set');

  // --- stop() then quick restart: old fading sources are hard-stopped at the
  // restart instant (while the bus is still near zero) so they cannot pop back
  ctx.currentTime = 520.0;
  music.nextChordTime = 520.12;
  music.tick();
  ctx.currentTime = 521.0;
  music.stop();
  assert.ok(music.sources.size === 0, 'stop clears active source tracking');
  assert.ok(music._stopping.length > 0, 'fading sources remembered for a possible quick restart');
  assert.ok(Math.abs(music.bus.gain.events[music.bus.gain.events.length - 1].v - 0.0001) < 1e-9, 'bus fades to silence');
  const lastStopTarget = music.bus.gain.events[music.bus.gain.events.length - 1];
  assert.ok(lastStopTarget.tc <= 0.1, `fast stop fade (time constant ${lastStopTarget.tc} s)`);
  const stopping = music._stopping.slice();
  ctx.currentTime = 521.1;
  assert.equal(music.start(ctx, { name: 'master' }), true);
  assert.equal(music._stopping.length, 0, 'stopping list cleared on restart');
  for (const src of stopping) {
    const last = src.stopped[src.stopped.length - 1];
    assert.ok(last <= 521.1 + 1e-9, 'old fading source hard-stopped at restart time');
  }
  const restarted = music.scheduled[music.scheduled.length - 1];
  assert.ok(Math.abs(restarted.time - (521.1 + 0.12)) < 1e-9, 'new session starts at now + 0.12 s');
  music.stop();
});

// ---------------------------------------------------- game wiring & mute -----

test('AudioFx mute propagates to the attached music and main.js starts/stops music with gameplay', () => {
  const fx = new AudioFx();
  const calls1 = [];
  const m1 = { setMuted(v) { calls1.push(v); } };
  fx.attachMusic(m1);
  assert.equal(calls1[0], false, 'current mute state applied on attach');
  fx.setMuted(true);
  assert.deepEqual(calls1, [false, true]);
  fx.setMuted(false);
  assert.deepEqual(calls1, [false, true, false]);
  // attaching while muted immediately mutes the new music
  fx.setMuted(true);
  const calls2 = [];
  const m2 = { setMuted(v) { calls2.push(v); } };
  fx.attachMusic(m2);
  assert.deepEqual(calls2, [true]);

  const src = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  assert.ok(src.includes("import { AmbientMusic } from './music.js'"), 'music imported');
  assert.ok(src.includes('new AmbientMusic('), 'music generator created');
  assert.ok(src.includes('audio.attachMusic(music)'), 'music follows the mute flag');
  assert.ok(src.includes('function startAmbientMusic()'), 'music starter helper');
  assert.ok(src.includes('music.start(audio.ctx, audio.master)'), 'music bus routed into the 50% master');
  // desktop: music starts after the loading gate and stops when leaving preview
  const deskFrame = src.slice(src.indexOf('function desktopFrame'));
  const endDesk = deskFrame.indexOf("endLoading('desktop')");
  assert.ok(endDesk > 0 && deskFrame.indexOf('startAmbientMusic()', endDesk) > endDesk, 'desktop music starts when gameplay launches');
  const exitDesk = src.slice(src.indexOf('function exitDesktop'), src.indexOf('function desktopFrame'));
  assert.ok(exitDesk.includes('music.stop()'), 'desktop music stops on exit');
  // XR: music starts after the XR loading gate and stops on cleanup / failure
  const xrFrame = src.slice(src.indexOf('function onXRFrame'));
  const endXr = xrFrame.indexOf("endLoading('xr')");
  assert.ok(endXr > 0 && xrFrame.indexOf('startAmbientMusic()', endXr) > endXr, 'XR music starts when gameplay launches');
  const cleanup = src.slice(src.indexOf('function cleanupXR'), src.indexOf('// ----------------------------------------------------------- desktop preview'));
  assert.ok(cleanup.includes('music.stop()'), 'XR music stops on cleanup');
  // the music source file exposes everything needed
  const musicSrc = fs.readFileSync(path.join(root, 'src', 'music.js'), 'utf8');
  assert.ok(musicSrc.includes('export class AmbientComposer') && musicSrc.includes('export class AmbientMusic'));
  assert.ok(musicSrc.includes('setMuted(') && musicSrc.includes('setInterval(') && musicSrc.includes('MUSIC_LOOKAHEAD'));
});

for (const [name, fn] of tests) {
  await fn();
  passed++;
  console.log('  ✓ ' + name);
}

console.log(`\n${passed} ambient music tests passed.`);
