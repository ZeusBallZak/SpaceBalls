// Ooo the colors weapon tests: `node tests/ooocolors.test.mjs`
// A harmless 10-second full-screen animated filter: its hue cycles across
// every colour (red → orange → yellow → green → cyan → blue → violet → red)
// with a soft spatial spectrum and moving rainbow bands over the whole view.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP } from '../src/game.js';
import { Effects } from '../src/effects.js';
import {
  OOO_COLORS_COLOR,
  OOO_COLORS_DURATION,
  OOO_COLORS_FADE_IN,
  OOO_COLORS_FADE_OUT,
  OOO_COLORS_TOTAL,
  OOO_COLORS_HUE_RATE,
  OOO_COLORS_MAX_ALPHA,
  oooColorsHueAt,
  oooColorsIntensityAt,
} from '../src/ooocolors.js';
import { OOOCOLORS_VS, OOOCOLORS_FS } from '../src/shaders.js';
import { VOICE_LINES, AudioFx } from '../src/audio.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEAD = [0, 1.6, 0.4];
const RAY = { origin: HEAD.slice(), dir: [0, 0, -1] };
const PLACEMENT = {
  floorY: 0,
  roomMap: null,
  hitCandidates: [],
  bounds: { minX: -1.5, maxX: 1.5, minY: 0.9, maxY: 2.1, minZ: -3.4, maxZ: -1.5 },
  samplePoint: (r) => [r.range(-1.5, 1.5), r.range(0.9, 2.1), r.range(-3.4, -1.5)],
};
const CTX = { headPos: HEAD, floorY: 0, aimRays: [RAY], placement: PLACEMENT, allowSpawn: false };
const DT = 1 / 60;
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

function makeGame(seed = 1) {
  const rng = createRng(seed);
  const effects = new Effects();
  const audio = {
    oooColorsCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    oooColors() { this.oooColorsCalls++; },
    hit() { this.hits++; },
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
  };
  const debris = { calls: [], shipCalls: [], clear() { this.calls.length = 0; this.shipCalls.length = 0; }, shatter(...a) { this.calls.push(a); }, shatterShip(...a) { this.shipCalls.push(a); } };
  const explosions = { calls: [], clear() { this.calls.length = 0; }, spawn(...a) { this.calls.push(a); } };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

function addPlanet(game, x, y, z, radius = 0.22) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  p.bobAmp = 0;
  game.planets.push(p);
  return p;
}

// ---------------------------------------------------------------- weapon ----
test('Ooo the colors is a 1-ammo prism-orchid 10-second filter weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.ooocolors;
  assert.ok(def, 'WEAPONS.ooocolors exists');
  assert.equal(def.name, 'Ooo the colors');
  assert.equal(def.ammo, 1, 'one 10 s filter per crystal');
  assert.equal(def.cooldown, 2.0);
  assert.equal(def.duration, OOO_COLORS_DURATION);
  assert.equal(def.hueRate, OOO_COLORS_HUE_RATE);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], OOO_COLORS_COLOR[i], `crystal colour component ${i}`);
  assert.equal(OOO_COLORS_DURATION, 10.0, 'the animated filter lasts 10 seconds');
  assert.equal(OOO_COLORS_TOTAL, 10.0);
  assert.equal(OOO_COLORS_FADE_IN, 0.35);
  assert.equal(OOO_COLORS_FADE_OUT, 0.65);
  assert.equal(OOO_COLORS_HUE_RATE, 0.5);
  assert.equal(OOO_COLORS_MAX_ALPHA, 0.48);
  assert.ok(OOO_COLORS_COLOR[0] > 0.85 && OOO_COLORS_COLOR[2] > 0.9 && OOO_COLORS_COLOR[1] > 0.45 && OOO_COLORS_COLOR[1] < 0.7, 'prism-orchid crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'ooocolors') continue;
    const same = w.color.every((v, i) => Math.abs(v - OOO_COLORS_COLOR[i]) < 1e-9);
    assert.ok(!same, `Ooo the colors colour differs from ${k}`);
  }

  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('ooocolors') > order.indexOf('abundance'), 'Ooo the colors comes after Abundance');
  assert.ok(order.indexOf('ooocolors') < order.indexOf('annihilator'), 'Ooo the colors comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('ooocolors'), 'Ooo the colors crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  const N = 12000;
  for (let i = 0; i < N; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/${N})`);
  assert.ok(Math.abs(picks.ooocolors / N - 1 / 155) < 0.02, `Ooo the colors pick rate ~1/155 (${picks.ooocolors}/${N})`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'ooocolors' && guard < 150);
  assert.equal(game.weapon.type, 'ooocolors', 'cycleWeapon reaches Ooo the colors');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'slowmotion', 'next weapon after Ooo the colors is Slow Motion');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'annihilator', 'next weapon after Slow Motion is the annihilator');
  assert.equal(game.cycleWeapon(-1), 'slowmotion');
  assert.equal(game.cycleWeapon(-1), 'ooocolors');

  assert.equal(VOICE_LINES.ooocolors, 'audio/voice/ooocolors.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.ooocolors)), 'ooocolors.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.oooColors, 'function', 'AudioFx.oooColors() exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"ooocolors"') && script.includes('Ooo the colors!'), 'voice generation script includes Ooo the colors');
});

// -------------------------------------------------------------- helpers -----
test('Ooo the colors helpers: hue cycles through all colors at 0.5 turns/s, 10 s intensity envelope with quick fade-in/out', () => {
  assert.equal(oooColorsHueAt(0), 0);
  assert.equal(oooColorsHueAt(-2), 0);
  assert.ok(near(oooColorsHueAt(0.5), 0.25, 1e-12), 'quarter colour wheel after 0.5 s');
  assert.ok(near(oooColorsHueAt(1.0), 0.5, 1e-12));
  assert.ok(near(oooColorsHueAt(1.5), 0.75, 1e-12));
  assert.ok(near(oooColorsHueAt(2.0), 0, 1e-12), 'one full colour cycle every 2 s');
  assert.ok(near(oooColorsHueAt(3.0), 0.5, 1e-12));
  assert.ok(near(oooColorsHueAt(10.0), 0, 1e-12), 'five full colour cycles over the 10 s filter');
  // over one colour cycle the hue sweeps every colour bin from red to violet
  const bins = new Set();
  let prev = -1;
  let wraps = 0;
  for (let t = 0; t <= 2.5; t += 0.01) {
    const h = oooColorsHueAt(t);
    assert.ok(h >= 0 && h < 1, 'hue stays in 0..1 turns');
    bins.add(Math.min(9, Math.floor(h * 10)));
    if (prev >= 0 && h < prev - 0.5) wraps++;
    prev = h;
  }
  assert.equal(bins.size, 10, 'hue animates across all 10 colour bands');
  assert.ok(wraps >= 1, 'hue wraps continuously back to red');

  assert.equal(oooColorsIntensityAt(0), 0);
  assert.equal(oooColorsIntensityAt(-1), 0);
  assert.ok(oooColorsIntensityAt(0.1) > 0 && oooColorsIntensityAt(0.1) < 1);
  assert.equal(oooColorsIntensityAt(OOO_COLORS_FADE_IN), 1, 'full strength after the quick fade-in');
  const holdEnd = OOO_COLORS_TOTAL - OOO_COLORS_FADE_OUT;
  for (const t of [0.35, 1, 5, 9, holdEnd]) {
    assert.equal(oooColorsIntensityAt(t), 1, `full strength at ${t} s`);
  }
  assert.ok(oooColorsIntensityAt(holdEnd + 0.25) > 0.5 && oooColorsIntensityAt(holdEnd + 0.25) < 1, 'smoothly fades out at the end');
  assert.ok(oooColorsIntensityAt(9.9) > 0 && oooColorsIntensityAt(9.9) < 0.2);
  assert.equal(oooColorsIntensityAt(OOO_COLORS_TOTAL), 0, 'off at exactly 10 s');
  assert.equal(oooColorsIntensityAt(12), 0);
  let prevI = -1;
  for (let t = 0; t <= OOO_COLORS_FADE_IN; t += 0.025) {
    const v = oooColorsIntensityAt(t);
    assert.ok(v >= prevI - 1e-12, 'fade-in is monotonic');
    prevI = v;
  }
  prevI = 2;
  for (let t = holdEnd; t <= OOO_COLORS_TOTAL; t += 0.025) {
    const v = oooColorsIntensityAt(t);
    assert.ok(v <= prevI + 1e-12, 'fade-out is monotonic');
    prevI = v;
  }

  // shader: fullscreen triangle + hsv2rgb rainbow hue wash
  assert.ok(OOOCOLORS_VS.includes('gl_VertexID') && OOOCOLORS_VS.includes('gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);'), 'fullscreen triangle from gl_VertexID');
  assert.ok(OOOCOLORS_FS.includes('uniform float uHue;') && OOOCOLORS_FS.includes('uniform float uIntensity;') && OOOCOLORS_FS.includes('uniform float uMaxAlpha;') && OOOCOLORS_FS.includes('uniform float uTime;'));
  assert.ok(OOOCOLORS_FS.includes('vec3 hsv2rgb(vec3 c)') && OOOCOLORS_FS.includes('abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0)'), 'hue → RGB rainbow conversion');
  assert.ok(OOOCOLORS_FS.includes('float h = fract(') && OOOCOLORS_FS.includes('uHue') && OOOCOLORS_FS.includes('vScreen.x * 0.30') && OOOCOLORS_FS.includes('sin(vScreen.y * 9.0 - uTime * 2.6)'), 'cycling hue + spatial spectrum + moving hue ripple');
  assert.ok(OOOCOLORS_FS.includes('float bands = 0.88 + 0.12 * sin((vScreen.x + vScreen.y) * 10.0 - uTime * 3.2);'), 'moving rainbow bands');
  assert.ok(OOOCOLORS_FS.includes('vec3 col = hsv2rgb(vec3(h, 0.92, 1.0));') && OOOCOLORS_FS.includes('float a = clamp(uIntensity * uMaxAlpha * vig * bands, 0.0, 1.0);') && OOOCOLORS_FS.includes('outColor = vec4(col * a, a);'), 'premultiplied alpha filter wash');
  const shaderCheck = fs.readFileSync(path.join(root, 'tests/shader-check.html'), 'utf8');
  assert.ok(shaderCheck.includes('OOOCOLORS_VS') && shaderCheck.includes('OOOCOLORS_FS') && shaderCheck.includes("check('ooo-colors-filter'"), 'shader-check compiles ooo-colors-filter');
});

// ------------------------------------------------------------- audio --------
test('AudioFx.oooColors (seven ascending bright colour-wheel triangle notes + band-passed shimmer) synthesizes safely', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.oooColors(), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const oscInfo = [];
    const filterInfo = [];
    const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
    const ctx = {
      currentTime: 4.0,
      createOscillator() {
        const info = { type: '' };
        oscInfo.push(info);
        return {
          get type() { return info.type; },
          set type(v) { info.type = v; },
          frequency: param(),
          connect() {},
          start() { started.push('osc'); },
          stop() {},
        };
      },
      createBufferSource() {
        return { buffer: null, connect() {}, start() { started.push('noise'); }, stop() {} };
      },
      createBiquadFilter() {
        const info = { type: '' };
        filterInfo.push(info);
        return {
          get type() { return info.type; },
          set type(v) { info.type = v; },
          Q: param(),
          frequency: param(),
          connect() {},
        };
      },
      createGain() { return { gain: param(), connect() {} }; },
    };
    const fx = new AudioFx();
    fx.ctx = ctx;
    fx.master = { connect() {} };
    fx.noiseBuffer = withNoise ? {} : null;
    fx.muted = false;
    return { fx, started, oscInfo, filterInfo };
  }

  const s = makeStub(true);
  s.fx.oooColors();
  assert.equal(s.started.filter((k) => k === 'osc').length, 7, 'seven ascending colour-wheel notes');
  assert.equal(s.started.filter((k) => k === 'noise').length, 1, 'one rising shimmer');
  assert.ok(s.oscInfo.every((o) => o.type === 'triangle'), 'bright triangle notes');
  assert.ok(s.filterInfo.some((f) => f.type === 'bandpass'), 'band-passed shimmer');

  const s2 = makeStub(false);
  s2.fx.oooColors();
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no noise voices without a noise buffer');
  assert.equal(s2.started.filter((k) => k === 'osc').length, 7);

  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.oooColors();
  assert.equal(s3.started.length, 0, 'muted = silent');

  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.oooColors(), undefined);
});

// --------------------------------------------------------- full game --------
test('firing Ooo the colors runs a harmless 10-second animated hue filter across all colors, then removes itself; firing again restarts it and reset clears it', () => {
  const { game, audio, debris, explosions } = makeGame(911);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.9, 0.24);
  game.update(DT, CTX);
  game.setWeapon('ooocolors');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'ooocolors');
  assert.equal(info.name, 'Ooo the colors');
  assert.equal(info.ammo, 1);
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'ooocolors');
  assert.equal(audio.oooColorsCalls, 1, 'rainbow arpeggio launch sound');
  assert.equal(audio.shoots, 0);
  assert.equal(game.weapon.type, 'blaster', 'one-shot effect reverts to the blaster');
  const st = game.oooColors;
  assert.ok(st, 'filter state created');
  assert.equal(st.age, 0);
  assert.equal(st.hue, 0);
  assert.equal(st.intensity, 0);
  assert.equal(st.duration, 10);

  // run through the full 10 seconds at 1/60 s frames
  let t = 0;
  let maxIntensity = 0;
  let fullStrengthFrames = 0;
  const hueBins = new Set();
  let sawFadeIn = false;
  let sawFadeOut = false;
  let removedAt = -1;
  const hues = [];
  while (t < 10.2) {
    game.update(DT, CTX);
    t += DT;
    if (!game.oooColors) {
      if (removedAt < 0) removedAt = t;
      break;
    }
    const s = game.oooColors;
    maxIntensity = Math.max(maxIntensity, s.intensity);
    if (s.intensity >= 0.999) fullStrengthFrames++;
    if (s.intensity > 0 && s.intensity < 0.999 && s.age < 0.4) sawFadeIn = true;
    if (s.intensity > 0 && s.intensity < 0.999 && s.age > 9.3) sawFadeOut = true;
    hueBins.add(Math.min(9, Math.floor(s.hue * 10)));
    hues.push(s.hue);
    // harmless: no world changes
    assert.equal(A.hp, PLANET_HP);
    assert.equal(game.score, 0);
  }
  assert.ok(removedAt > 9.98 && removedAt < 10.03, `filter removed after exactly 10 s (${removedAt.toFixed(3)} s)`);
  assert.equal(game.oooColors, null, 'filter state cleared after 10 s');
  assert.ok(maxIntensity >= 0.999, 'reaches full strength');
  assert.ok(fullStrengthFrames > 500, `holds full strength for most of the 10 s (${fullStrengthFrames} frames)`);
  assert.equal(sawFadeIn, true, 'quick fade-in');
  assert.equal(sawFadeOut, true, 'quick fade-out at the end');
  assert.equal(hueBins.size, 10, 'hue animation visited all 10 colour bands during the 10 s filter');
  let hueChanges = 0;
  for (let i = 1; i < hues.length; i++) if (Math.abs(hues[i] - hues[i - 1]) > 1e-5) hueChanges++;
  assert.ok(hueChanges > 500, `hue keeps animating every frame (${hueChanges} changes)`);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(A.hp, PLANET_HP, 'harmless: planet untouched');
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(audio.oooColorsCalls, 1);

  // firing again while active restarts the 10 s timer from hue 0 / age 0
  game.setWeapon('ooocolors');
  game.fire(RAY, 'test');
  for (let i = 0; i < 300; i++) game.update(DT, CTX); // 5 s in
  assert.ok(game.oooColors && game.oooColors.age > 4.9 && game.oooColors.age < 5.1);
  assert.ok(near(game.oooColors.hue, 0.5, 0.01), 'half-way through the restart (cyan-ish hue)');
  assert.equal(game.oooColors.intensity, 1);
  game.setWeapon('ooocolors');
  const again = game.fire(RAY, 'test');
  assert.equal(again.weapon, 'ooocolors');
  assert.equal(audio.oooColorsCalls, 3);
  assert.equal(game.oooColors.age, 0, 'filter restarts from age 0');
  assert.equal(game.oooColors.hue, 0, 'hue restarts from red');
  assert.equal(game.oooColors.intensity, 0);
  for (let i = 0; i < 60 * 10 + 4 && game.oooColors; i++) game.update(DT, CTX);
  assert.equal(game.oooColors, null, 'restarted filter also ends after 10 s');

  // reset clears an active filter
  game.setWeapon('ooocolors');
  game.fire(RAY, 'test');
  for (let i = 0; i < 60; i++) game.update(DT, CTX);
  assert.ok(game.oooColors);
  game.reset();
  assert.equal(game.oooColors, null, 'reset clears the hue filter');
  assert.equal(game.score, 0);
});

// -------------------------------------------------------------- wiring ------
test('wiring: scene draws the full-screen ooo-colors-filter pass (hue/intensity/max alpha/time), main passes oooColors to both views, landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('OOOCOLORS_VS') && scene.includes('OOOCOLORS_FS') && scene.includes('OOO_COLORS_MAX_ALPHA'), 'filter shaders + max alpha imported');
  assert.ok(scene.includes("createProgram(gl, OOOCOLORS_VS, OOOCOLORS_FS, 'ooo-colors-filter')") && scene.includes('this.oooColorsProg'), 'ooo-colors-filter program compiled');
  assert.ok(scene.includes('oooColors,') && scene.includes('if (oooColors && oooColors.intensity > 0.004)'), 'renderView consumes oooColors state');
  assert.ok(scene.includes("op.u('uHue')") && scene.includes("op.u('uIntensity')") && scene.includes("op.u('uMaxAlpha')") && scene.includes("op.u('uTime')") && scene.includes('this.emptyVao'), 'filter uniforms + fullscreen triangle');
  const filterPos = scene.indexOf('Ooo the colors hue filter');
  const loadingPos = scene.indexOf('camera-locked loading HUD ring', filterPos);
  assert.ok(filterPos > 0 && loadingPos > filterPos, 'filter drawn before the loading HUD ring');
  assert.ok(scene.includes('OOOCOLORS_VS') && scene.includes('OOOCOLORS_FS'));

  const main = read('src/main.js');
  assert.equal((main.match(/oooColors: game\.oooColors/g) || []).length, 2, 'both render views receive game.oooColors');

  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'ooocolors') return this.fireOooColors(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('fireOooColors(o, d, p0, def, sourceId) {') && game.includes('updateOooColors(dt) {'), 'Ooo the colors methods');
  assert.ok(game.includes('this.updateOooColors(dt);') && game.includes('this.oooColors = null;'), 'per-frame update + reset');
  assert.ok(game.includes('this.oooColors = {\n      age: 0,\n      hue: 0,\n      intensity: 0,') || /this\.oooColors = \{[\s\S]*age: 0,[\s\S]*hue: 0,[\s\S]*intensity: 0,/.test(game), 'filter state starts at age/hue/intensity 0');
  assert.ok(game.includes('st.hue = oooColorsHueAt(st.age);') && game.includes('st.intensity = oooColorsIntensityAt(st.age);'), 'hue + intensity helpers wired');
  assert.ok(game.includes("ooocolors: {\n    name: 'Ooo the colors',") || /ooocolors:\s*\{\s*name: 'Ooo the colors'/.test(game), 'weapon definition');
  assert.ok(game.includes("{ type: 'ooocolors', weight: 1 }"), 'powerup entry');

  const audio = read('src/audio.js');
  assert.ok(audio.includes("ooocolors: 'audio/voice/ooocolors.wav'"), 'voice line mapping');
  assert.ok(audio.includes('oooColors() {'), 'synth method');
  const shaders = read('src/shaders.js');
  assert.ok(shaders.includes('export const OOOCOLORS_VS') && shaders.includes('export const OOOCOLORS_FS') && shaders.includes('vec3 hsv2rgb(vec3 c)'));

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 41 powerups');
  assert.ok(html.includes('an Ooo the colors filter that washes the whole view in a 10-second animated rainbow hue cycle'), 'landing copy describes Ooo the colors');
  assert.ok(html.includes('an Ooo the colors 10-second rainbow hue filter'), 'feature card mentions Ooo the colors');

  const readme = read('README.md');
  assert.ok(readme.includes('**Ooo the colors**') && readme.includes('OOO_COLORS_DURATION = 10.0') && readme.includes('OOO_COLORS_HUE_RATE') && readme.includes('OOO_COLORS_MAX_ALPHA') && readme.includes('OOOCOLORS_VS') && readme.includes('OOOCOLORS_FS') && readme.includes('hsv2rgb'), 'README documents Ooo the colors');
  assert.ok(read('package.json').includes('node tests/ooocolors.test.mjs'), 'test script runs the Ooo the colors tests');
});

console.log(`\n${passed} Ooo the colors tests passed.`);
