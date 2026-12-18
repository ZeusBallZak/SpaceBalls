// Protein Bar "weapon" tests: `node tests/proteinbar.test.mjs`
// Not really a weapon: the player eats the held bar in 3 visible bites, then
// the whole display fades into a blue filter, holds for 10 seconds and fades
// back out. Completely harmless (no projectiles, damage or score).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES } from '../src/game.js';
import { Effects } from '../src/effects.js';
import {
  PROTEIN_BAR_COLOR,
  PROTEIN_BAR_BITES,
  PROTEIN_BAR_BITE_TIMES,
  PROTEIN_BAR_EAT_TIME,
  PROTEIN_BAR_CRUMBS_PER_BITE,
  PROTEIN_CRUMB_COLOR,
  PROTEIN_CORE_COLOR,
  PROTEIN_BLUE_FADE_IN,
  PROTEIN_BLUE_HOLD,
  PROTEIN_BLUE_FADE_OUT,
  PROTEIN_BLUE_TOTAL,
  PROTEIN_BLUE_COLOR,
  PROTEIN_BLUE_MAX_ALPHA,
  proteinBarBites,
  proteinBarKick,
  proteinBlueIntensity,
} from '../src/proteinbar.js';
import { buildProteinBar } from '../src/geometry.js';
import { PROTEIN_VS, PROTEIN_FS, BLUEFILTER_VS, BLUEFILTER_FS } from '../src/shaders.js';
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
    chomps: [], shoots: 0, explosions: 0, pickups: 0,
    proteinChomp(kind) { this.chomps.push(kind); },
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
  };
  const debris = { calls: [], clear() { this.calls.length = 0; }, shatter() { this.calls.push(1); }, shatterShip() {} };
  const explosions = { sprites: [], clear() {}, spawn() {} };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

// ---------------------------------------------------------------- weapon ----
test('protein bar is a 1-ammo harmless chocolate-brown "weapon" with equal spawn weight and its own voice line', () => {
  const def = WEAPONS.proteinbar;
  assert.ok(def, 'WEAPONS.proteinbar exists');
  assert.equal(def.name, 'Protein Bar');
  assert.equal(def.ammo, 1, 'one bar per crystal');
  assert.ok(def.cooldown >= 1.5, 'cooldown covers the eating sequence');
  assert.equal(def.bites, PROTEIN_BAR_BITES);
  assert.equal(def.eatTime, PROTEIN_BAR_EAT_TIME);
  assert.equal(def.blueHold, 10);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], PROTEIN_BAR_COLOR[i], `crystal colour component ${i}`);
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'proteinbar') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `protein bar colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('proteinbar') > order.indexOf('beer'), 'protein bar comes after beer');
  assert.ok(order.indexOf('proteinbar') < order.indexOf('annihilator'), 'protein bar comes before annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('proteinbar'), 'protein bar crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);
  assert.equal(POWERUP_TYPES.find((t) => t.type === 'proteinbar').weight, 1);

  const { game } = makeGame(5);
  const picks = {};
  for (let i = 0; i < 5100; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/5100)`);
  // controller "A" cycling includes the protein bar
  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'proteinbar' && guard < 150);
  assert.equal(game.weapon.type, 'proteinbar', 'cycleWeapon reaches the protein bar');
  assert.equal(game.weapon.ammo, 1, 'full ammo on cycling');
  assert.equal(game.cycleWeapon(), 'cupid', 'next weapon after the protein bar is Cupid');

  assert.equal(VOICE_LINES.proteinbar, 'audio/voice/proteinbar.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.proteinbar)), 'proteinbar.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.proteinChomp, 'function', 'AudioFx.proteinChomp() exists');
});

// ------------------------------------------------------------ timing --------
test('three bites appear at 0.3 s / 0.7 s / 1.1 s; blue filter fades in, holds 10 s, fades out', () => {
  assert.equal(PROTEIN_BAR_BITES, 3);
  assert.deepEqual(PROTEIN_BAR_BITE_TIMES, [0.3, 0.7, 1.1]);
  assert.ok(PROTEIN_BAR_EAT_TIME > PROTEIN_BAR_BITE_TIMES[2], 'third bite stays visible before the bar vanishes');
  assert.equal(PROTEIN_BLUE_HOLD, 10, 'full-strength blue filter lasts 10 seconds');
  assert.ok(Math.abs(PROTEIN_BLUE_TOTAL - (0.7 + 10 + 1.4)) < 1e-12);
  assert.ok(PROTEIN_BLUE_COLOR[2] > PROTEIN_BLUE_COLOR[0] && PROTEIN_BLUE_COLOR[2] > PROTEIN_BLUE_COLOR[1], 'cool blue filter colour');
  assert.ok(PROTEIN_BLUE_MAX_ALPHA > 0.3 && PROTEIN_BLUE_MAX_ALPHA < 0.9, 'noticeable but not opaque blue wash');

  assert.equal(proteinBarBites(-0.1), 0);
  assert.equal(proteinBarBites(0), 0);
  assert.equal(proteinBarBites(0.29), 0);
  assert.equal(proteinBarBites(0.3), 1, 'bite 1');
  assert.equal(proteinBarBites(0.69), 1);
  assert.equal(proteinBarBites(0.7), 2, 'bite 2');
  assert.equal(proteinBarBites(1.09), 2);
  assert.equal(proteinBarBites(1.1), 3, 'bite 3');
  assert.equal(proteinBarBites(1.5), 3);
  assert.equal(proteinBarBites(100), 3, 'never more than 3 bites');

  assert.equal(proteinBlueIntensity(-1), 0);
  assert.equal(proteinBlueIntensity(0), 0);
  let prev = 0;
  for (let t = 0.05; t < PROTEIN_BLUE_FADE_IN; t += 0.05) {
    const v = proteinBlueIntensity(t);
    assert.ok(v > prev && v < 1, `blue filter fades in smoothly at ${t.toFixed(2)} s (${v.toFixed(3)})`);
    prev = v;
  }
  assert.equal(proteinBlueIntensity(PROTEIN_BLUE_FADE_IN), 1, 'fully blue after fade-in');
  const holdEnd = PROTEIN_BLUE_FADE_IN + PROTEIN_BLUE_HOLD;
  for (const t of [PROTEIN_BLUE_FADE_IN + 0.01, 2, 5, 8, 10, holdEnd - 0.01, holdEnd]) {
    assert.equal(proteinBlueIntensity(t), 1, `blue filter holds full strength at ${t.toFixed(2)} s`);
  }
  prev = 1;
  for (let t = holdEnd + 0.1; t < PROTEIN_BLUE_TOTAL - 0.05; t += 0.1) {
    const v = proteinBlueIntensity(t);
    assert.ok(v < prev && v > 0, `blue filter fades out smoothly at ${t.toFixed(2)} s (${v.toFixed(3)})`);
    prev = v;
  }
  assert.equal(proteinBlueIntensity(PROTEIN_BLUE_TOTAL), 0, 'fully faded out after fade-out');
  assert.equal(proteinBlueIntensity(PROTEIN_BLUE_TOTAL + 5), 0);

  // bite jolt: a decaying wobble kicks in right after each bite mark appears
  assert.equal(proteinBarKick(0), 0);
  for (const t of PROTEIN_BAR_BITE_TIMES) {
    const before = proteinBarKick(t - 1e-6);
    const after = proteinBarKick(t + 0.05);
    assert.ok(Math.abs(after - before) > 0.2, `bar jolts as bite at ${t} s appears`);
  }
  assert.ok(Math.abs(proteinBarKick(1.15)) > Math.abs(proteinBarKick(1.7)), 'jolt decays after the last bite');
});

// ------------------------------------------------------ geometry + shaders --
test('protein bar box mesh and bite/blue-filter shaders are wired correctly', () => {
  const bar = buildProteinBar();
  assert.equal(bar.count, 36, '6 box faces x 2 triangles');
  assert.equal(bar.positions.length, 36 * 3);
  assert.equal(bar.normals.length, 36 * 3);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < bar.count; i++) {
    const x = bar.positions[i * 3], y = bar.positions[i * 3 + 1], z = bar.positions[i * 3 + 2];
    assert.ok(Number.isFinite(x + y + z));
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    const nx = bar.normals[i * 3], ny = bar.normals[i * 3 + 1], nz = bar.normals[i * 3 + 2];
    const len = Math.hypot(nx, ny, nz);
    assert.ok(Math.abs(len - 1) < 1e-6, 'unit normal');
    assert.ok(Math.abs(nx) + Math.abs(ny) + Math.abs(nz) > 0.999, 'axis-aligned flat face normal');
  }
  assert.ok(Math.abs(minX + 0.5) < 1e-6 && Math.abs(maxX - 0.5) < 1e-6, 'bar length 1.0');
  assert.ok(Math.abs(minY + 0.14) < 1e-6 && Math.abs(maxY - 0.14) < 1e-6, 'bar height 0.28');
  assert.ok(Math.abs(minZ + 0.21) < 1e-6 && Math.abs(maxZ - 0.21) < 1e-6, 'bar thickness 0.42');

  // bite shader: 3 fixed bite spheres on the top/front edge, carved by uBites
  assert.ok(PROTEIN_FS.includes('uniform float uBites'), 'uBites uniform');
  assert.ok(PROTEIN_FS.includes('const vec3 BITES[3]'), '3 bite positions');
  assert.ok(PROTEIN_FS.includes('vec3(-0.24, 0.17, 0.17)') && PROTEIN_FS.includes('vec3(0.01, 0.18, 0.16)') && PROTEIN_FS.includes('vec3(0.26, 0.17, 0.17)'), 'left / middle / right bites');
  assert.ok(PROTEIN_FS.includes('if (float(i) < uBites - 0.001)'), 'bites appear progressively from uBites');
  assert.ok(PROTEIN_FS.includes('if (minBite < 0.0) discard;'), 'bitten volume is carved out');
  assert.ok(PROTEIN_FS.includes('gl_FrontFacing'), 'exposes pale protein core on inner bite walls');
  assert.ok(PROTEIN_FS.includes('vec3 core =') && PROTEIN_FS.includes('vec3 choc ='), 'chocolate coating + protein core');
  assert.ok(PROTEIN_VS.includes('uModel') && PROTEIN_VS.includes('uViewProj') && PROTEIN_VS.includes('aNormal'));

  // blue filter: full-screen premultiplied-alpha wash
  assert.ok(BLUEFILTER_VS.includes('gl_VertexID'), 'fullscreen triangle generated from gl_VertexID');
  assert.ok(BLUEFILTER_FS.includes('uniform float uIntensity') && BLUEFILTER_FS.includes('uniform float uMaxAlpha'), 'intensity + peak alpha uniforms');
  assert.ok(BLUEFILTER_FS.includes('uniform vec3 uColor'), 'filter colour uniform');
  assert.ok(BLUEFILTER_FS.includes('outColor = vec4(col * a, a);'), 'premultiplied alpha output');
});

// ------------------------------------------------------- full sequence ------
test('eating the protein bar in 3 bites then blue filter: exact timeline, bite marks, crumbs, audio, harmless', () => {
  const { game, effects, audio } = makeGame(81);
  game.reset();
  game.setStars([]);
  game.setWeapon('proteinbar');
  assert.equal(game.weapon.ammo, 1, 'one protein bar');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'proteinbar');
  assert.equal(info.name, 'Protein Bar');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 1);

  // before firing there is no bar and no blue filter
  assert.equal(game.proteinBar, null);
  game.update(1 / 120, CTX);
  assert.equal(game.proteinBar, null, 'no effect until the player eats the bar');

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'proteinbar');
  assert.equal(res.eat, true);
  assert.equal(game.weapon.type, 'blaster', 'single bar is consumed immediately');
  assert.equal(game.weapon.ammo, Infinity);
  assert.equal(game.projectiles.beerBottles.length, 0, 'no projectile spawned');
  assert.deepEqual(audio.chomps, [0], 'wrapper rustle starts the sequence');
  assert.equal(audio.shoots, 0, 'not a shooting weapon');
  assert.ok(game.proteinBar, 'eating sequence active');
  assert.equal(game.proteinBar.bites, 0, 'bar starts intact');
  assert.equal(game.proteinBar.barVisible, true, 'bar is shown in first person');
  assert.equal(game.proteinBar.blueIntensity, 0, 'no blue filter while eating');

  const dt = 1 / 120;
  const biteAge = [null, null, null, null];
  let firstBlueAge = null;
  let endAge = null;
  let blueFrames = 0;
  let fullBlueFrames = 0;
  let sawBarAfterBlue = false;
  let maxBlue = 0;
  let age = 0;
  let blueStartTime = null;
  let blueEndTime = null;
  for (let i = 0; i < 2400 && game.proteinBar; i++) {
    game.update(dt, CTX);
    age += dt;
    const st = game.proteinBar;
    if (st) {
      for (let b = 1; b <= 3; b++) {
        if (biteAge[b] === null && st.bites >= b && st.age < PROTEIN_BAR_EAT_TIME) {
          biteAge[b] = age;
          assert.equal(st.barVisible, true, `bar still visible when bite ${b} appears`);
          assert.equal(st.blueIntensity, 0, 'no blue filter while still eating');
        }
      }
      if (st.bites > 0) {
        const expected = proteinBarBites(st.age);
        assert.equal(st.bites, expected, 'bites match the timing table');
      }
      if (st.age < PROTEIN_BAR_EAT_TIME) {
        assert.equal(st.barVisible, true, 'bar visible throughout the 3 bites');
        assert.ok(Math.abs(st.eatProgress - st.age / PROTEIN_BAR_EAT_TIME) < 1e-6, 'eat progress tracks time');
      } else {
        if (st.barVisible) sawBarAfterBlue = true;
        if (blueStartTime === null) { blueStartTime = age; firstBlueAge = st.blueAge; }
        blueFrames++;
        maxBlue = Math.max(maxBlue, st.blueIntensity);
        if (st.blueIntensity >= 0.999) fullBlueFrames++;
        if (st.blueIntensity > 0.5) {
          assert.equal(audio.chomps.length, 5, 'blue whoosh already started');
        }
      }
    } else {
      blueEndTime = age;
      break;
    }
  }
  assert.equal(game.proteinBar, null, 'sequence ends cleanly');
  assert.equal(sawBarAfterBlue, false, 'bar disappears before the blue filter starts');
  // bite timing (one 120 Hz step tolerance)
  for (let b = 1; b <= 3; b++) {
    assert.ok(biteAge[b] !== null, `bite ${b} happened`);
    assert.ok(Math.abs(biteAge[b] - PROTEIN_BAR_BITE_TIMES[b - 1]) < 0.02, `bite ${b} at ${biteAge[b].toFixed(3)} s (~${PROTEIN_BAR_BITE_TIMES[b - 1]} s)`);
  }
  assert.ok(Math.abs(blueStartTime - PROTEIN_BAR_EAT_TIME) < 0.02, `blue filter starts after the bar is eaten (~${blueStartTime.toFixed(3)} s)`);
  assert.ok(Math.abs(blueEndTime - (PROTEIN_BAR_EAT_TIME + PROTEIN_BLUE_TOTAL)) < 0.03, `whole sequence ends after ${(PROTEIN_BAR_EAT_TIME + PROTEIN_BLUE_TOTAL).toFixed(2)} s (${blueEndTime.toFixed(3)} s)`);
  assert.ok(firstBlueAge < 0.02, 'blue starts at age 0 of the filter');
  assert.ok(maxBlue > 0.999, `blue filter reached full strength (${maxBlue})`);
  // 10 s hold at full strength, plus the short shoulders where smoothstep ~0.999
  const fullSeconds = fullBlueFrames * dt;
  assert.ok(fullSeconds >= 10.0 - 0.03 && fullSeconds <= 10.0 + 2 * 0.13, `blue filter holds ~10 s at full strength (${fullSeconds.toFixed(2)} s)`);
  const totalBlue = blueFrames * dt;
  assert.ok(Math.abs(totalBlue - PROTEIN_BLUE_TOTAL) < 0.03, `blue filter lasts fade-in + 10 s + fade-out (${totalBlue.toFixed(2)} s)`);
  assert.deepEqual(audio.chomps, [0, 1, 2, 3, 4], 'wrapper rustle, 3 chomps, blue whoosh — each exactly once');

  // biting scatters chocolate + pale-core crumbs (6 per bite)
  const crumbs = effects.particles.filter((p) => p.gravity === 5.5);
  assert.equal(crumbs.length, PROTEIN_BAR_BITES * PROTEIN_BAR_CRUMBS_PER_BITE, `${PROTEIN_BAR_BITES * PROTEIN_BAR_CRUMBS_PER_BITE} crumb particles`);
  let choc = 0, core = 0;
  for (const p of crumbs) {
    assert.ok(p.life > 0.4 && p.life <= 0.9);
    assert.ok(p.size > 0.01 && p.size < 0.03);
    if (p.r > 0.75) core++; else choc++;
  }
  assert.ok(choc >= 8 && core >= 4, `mix of chocolate + protein core crumbs (${choc} choc, ${core} core)`);
  assert.ok(PROTEIN_CRUMB_COLOR[0] < 0.5 && PROTEIN_CORE_COLOR[0] > 0.8);
  // crumbs are harmless dust: they expire shortly after
  effects.update(2.0);
  assert.equal(effects.particles.filter((p) => p.gravity === 5.5).length, 0, 'crumbs expire');

  // completely harmless: no damage, score, kills, spawns or shots
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(game.planets.length, 0);
  assert.equal(game.ships.length, 0);
  assert.equal(game.shipsDestroyed, 0);
  assert.equal(audio.shoots, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(game.projectiles.beerBottles.length, 0);
});

test('reset clears the eating/blue-filter sequence and a second bar restarts it', () => {
  const { game, audio } = makeGame(83);
  game.reset();
  game.setStars([]);
  game.setWeapon('proteinbar');
  game.fire(RAY, 'test');
  const dt = 1 / 120;
  for (let i = 0; i < 300; i++) game.update(dt, CTX); // 2.5 s: blue filter active
  assert.ok(game.proteinBar && game.proteinBar.age > 2 && game.proteinBar.blueIntensity > 0.99, 'blue filter active');
  assert.ok(audio.chomps.length === 5);
  // a second protein bar picked up during the blue filter restarts the whole sequence
  game.setWeapon('proteinbar');
  game.fire(RAY, 'test');
  assert.equal(game.proteinBar.age, 0, 'sequence restarts');
  assert.equal(game.proteinBar.bites, 0);
  assert.equal(game.proteinBar.barVisible, true);
  assert.equal(game.proteinBar.blueIntensity, 0, 'blue filter switched off while eating the new bar');
  for (let i = 0; i < 280; i++) game.update(dt, CTX); // 2.33 s: fade-in done, back at full blue
  assert.ok(game.proteinBar.blueIntensity > 0.99, 'blue filter returns after the new bar is eaten');
  game.reset();
  assert.equal(game.proteinBar, null, 'reset clears the protein bar sequence + blue filter');
  game.update(dt, CTX);
  assert.equal(game.proteinBar, null, 'stays cleared');
});

test('a single huge time step completes eating + blue filter cleanly (no stuck state)', () => {
  const { game, audio, effects } = makeGame(85);
  game.reset();
  game.setWeapon('proteinbar');
  game.fire(RAY, 'test');
  game.update(20, CTX);
  assert.equal(game.proteinBar, null, 'finished in one step');
  assert.deepEqual(audio.chomps, [0, 1, 2, 3, 4], 'all bites + blue whoosh still fire in order');
  assert.equal(effects.particles.filter((p) => p.gravity === 5.5).length, 18, 'crumbs still spawned for all 3 bites');
});

// ------------------------------------------------------------- audio --------
test('AudioFx.proteinChomp synthesizes wrapper ticks, crunchy bites and the blue whoosh without throwing', () => {
  const fx = new AudioFx();
  assert.equal(fx.proteinChomp(0), undefined, 'safe no-op without an audio context');

  const started = [];
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = (kind) => ({
    kind, type: '', buffer: null, frequency: param(), gain: param(), Q: param(),
    connect() {}, start(...args) { started.push(kind); }, stop() {},
  });
  fx.ctx = {
    currentTime: 1.5,
    createOscillator: () => node('osc'),
    createBufferSource: () => node('noise'),
    createBiquadFilter: () => node('filter'),
    createGain: () => node('gain'),
  };
  fx.master = node('master');
  fx.noiseBuffer = {};
  fx.muted = false;

  fx.proteinChomp(0);
  assert.equal(started.length, 3, 'wrapper = 3 crinkle ticks');
  assert.deepEqual(started, ['noise', 'noise', 'noise']);
  started.length = 0;

  for (const bite of [1, 2, 3]) {
    fx.proteinChomp(bite);
    assert.equal(started.filter((k) => k === 'noise').length, 3, `bite ${bite}: 3 crunchy noise bursts`);
    assert.equal(started.filter((k) => k === 'osc').length, 1, `bite ${bite}: low chomp thump`);
    started.length = 0;
  }
  fx.proteinChomp(4);
  assert.equal(started.filter((k) => k === 'osc').length, 1, 'blue whoosh: sub sweep');
  assert.equal(started.filter((k) => k === 'noise').length, 1, 'blue whoosh: airy noise sweep');
  started.length = 0;

  fx.muted = true;
  fx.proteinChomp(2);
  assert.equal(started.length, 0, 'muted = silent');
});

// -------------------------------------------------------------- wiring ------
test('scene renders the first-person bar + bite shader + blue filter; main passes proteinBar in both views', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildProteinBar'), 'protein bar mesh imported');
  assert.ok(scene.includes('PROTEIN_VS') && scene.includes('PROTEIN_FS') && scene.includes('BLUEFILTER_VS') && scene.includes('BLUEFILTER_FS'), 'shaders imported');
  assert.ok(scene.includes("createProgram(gl, PROTEIN_VS, PROTEIN_FS, 'protein')") && scene.includes("createProgram(gl, BLUEFILTER_VS, BLUEFILTER_FS, 'bluefilter')"), 'protein + filter programs compiled');
  assert.ok(scene.includes('this.barVao') && scene.includes('this.barCount'), 'bar VAO created');
  assert.ok(scene.includes('proteinBar,') && scene.includes('proteinBar.barVisible') && scene.includes('proteinBar.blueIntensity'), 'renderView consumes proteinBar state');
  assert.ok(scene.includes("bp.u('uBites')") && scene.includes("fp.u('uIntensity')") && scene.includes("fp.u('uMaxAlpha')"), 'bite + filter uniforms set');
  assert.ok(scene.includes('firstPersonProteinBarMatrix') && scene.includes('m4rotZ(tilt)'), 'first-person bar matrix helper');
  assert.ok(scene.includes('gl.bindVertexArray(this.emptyVao);\n      gl.drawArrays(gl.TRIANGLES, 0, 3);'), 'full-screen filter triangle drawn');
  const main = read('src/main.js');
  assert.equal(main.split('proteinBar: game.proteinBar').length - 1, 2, 'both views receive proteinBar');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'proteinbar') return this.fireProteinBar("));
  assert.ok(game.includes('fireProteinBar(') && game.includes('updateProteinBar(') && game.includes('spawnProteinCrumbs('));
  const audio = read('src/audio.js');
  assert.ok(audio.includes('proteinChomp(kind = 1)') && audio.includes("proteinbar: 'audio/voice/proteinbar.wav'"));
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('PROTEIN_VS') && shaderCheck.includes('BLUEFILTER_VS') && shaderCheck.includes("check('protein-bar-bites'") && shaderCheck.includes("check('blue-screen-filter'"));
  const html = read('index.html');
  assert.ok(/three-bite protein bar/i.test(html) && /10-second blue filter/i.test(html) && /blue filter/i.test(html), 'landing page mentions the protein bar + blue filter');
  assert.ok(read('README.md').includes('Protein Bar'), 'README documents the Protein Bar');
  const pkg = read('package.json');
  assert.ok(pkg.includes('node tests/proteinbar.test.mjs'), 'test script runs the protein bar tests');
});

console.log(`\n${passed} protein bar tests passed.`);
