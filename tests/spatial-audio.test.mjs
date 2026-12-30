// 3D spatial audio tests: listener synced to the XR camera/head pose, HRTF
// PannerNodes (inverse distance model) for world-positioned sounds, and
// non-spatial routing for voice / weapon shots.
// `node tests/spatial-audio.test.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AudioFx } from '../src/audio.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

let passed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (err) { failures.push(name + ': ' + (err && err.stack || err)); console.log('  ✗ ' + name + '\n    ' + (err && err.message || err)); }
}

function makeParam(v = 0) {
  const p = { value: v };
  for (const fn of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime', 'cancelScheduledValues']) {
    p[fn] = (x) => { p.value = x; return p; };
  }
  return p;
}

function createFakeCtx() {
  const ctx = {
    state: 'running',
    sampleRate: 44100,
    currentTime: 1,
    nodes: [],
    panners: [],
    resume: async () => {},
    listener: {
      positionX: makeParam(), positionY: makeParam(), positionZ: makeParam(),
      forwardX: makeParam(), forwardY: makeParam(), forwardZ: makeParam(),
      upX: makeParam(), upY: makeParam(), upZ: makeParam(),
    },
  };
  const mkNode = (kind, extra = {}) => {
    const n = {
      kind,
      inputs: [],
      connects: [],
      connect(dest) { this.connects.push(dest); if (dest && dest.inputs) dest.inputs.push(this); },
      ...extra,
    };
    ctx.nodes.push(n);
    return n;
  };
  ctx.destination = mkNode('destination');
  ctx.createGain = () => mkNode('gain', { gain: makeParam(1) });
  ctx.createOscillator = () => mkNode('osc', { type: 'sine', frequency: makeParam(440), detune: makeParam(0), start() {}, stop() {} });
  ctx.createBufferSource = () => mkNode('buffer', { buffer: null, playbackRate: makeParam(1), start() {}, stop() {} });
  ctx.createBiquadFilter = () => mkNode('filter', { type: 'lowpass', frequency: makeParam(1000), Q: makeParam(1) });
  ctx.createBuffer = (ch, len) => ({ getChannelData: () => new Float32Array(len) });
  ctx.createPanner = () => {
    const p = mkNode('panner', {
      panningModel: 'equalpower', distanceModel: 'linear', refDistance: 1, maxDistance: 10000, rolloffFactor: 1,
      coneInnerAngle: 360, coneOuterAngle: 180, coneOuterGain: 0,
      positionX: makeParam(), positionY: makeParam(), positionZ: makeParam(), orientationX: makeParam(), orientationY: makeParam(), orientationZ: makeParam(),
    });
    p.setPosition = (x, y, z) => { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; };
    ctx.panners.push(p);
    return p;
  };
  return ctx;
}

function withAudio() {
  const ctx = createFakeCtx();
  const fx = new AudioFx();
  fx.ctx = ctx;
  fx.master = ctx.createGain();
  fx.master.connect(ctx.destination);
  fx.voiceGain = ctx.createGain();
  fx.voiceGain.connect(fx.master);
  fx.explosionGain = ctx.createGain();
  fx.explosionGain.connect(fx.master);
  fx.noiseBuffer = ctx.createBuffer(1, 1024);
  return { fx, ctx };
}

const pannerNodes = (ctx) => ctx.nodes.filter((n) => n.kind === 'panner');

test('AudioFx.updateListener writes listener position/forward/up AudioParams (with legacy fallback)', () => {
  const { fx, ctx } = withAudio();
  fx.updateListener([1.25, 1.6, -0.5], [0, 0, -1], [0, 1, 0]);
  const L = ctx.listener;
  assert.equal(L.positionX.value, 1.25);
  assert.equal(L.positionY.value, 1.6);
  assert.equal(L.positionZ.value, -0.5);
  assert.equal(L.forwardX.value, 0);
  assert.equal(L.forwardY.value, 0);
  assert.equal(L.forwardZ.value, -1);
  assert.equal(L.upX.value, 0);
  assert.equal(L.upY.value, 1);
  assert.equal(L.upZ.value, 0);
  // Directions are normalised; a tilted headset updates forward + up together.
  fx.updateListener([0, 1.7, 0], [3, 4, 0], [0, 0, 2]);
  assert.ok(Math.abs(L.forwardX.value - 0.6) < 1e-9 && Math.abs(L.forwardY.value - 0.8) < 1e-9 && Math.abs(L.forwardZ.value) < 1e-9);
  assert.ok(Math.abs(L.upX.value) < 1e-9 && Math.abs(L.upY.value) < 1e-9 && Math.abs(L.upZ.value - 1) < 1e-9);
  assert.ok(fx.listenerUpdates >= 2, 'listener update counter increments');
  // Invalid values are ignored (previous pose kept).
  fx.updateListener([NaN, 0, 0], [0, 0, 0], null);
  assert.equal(L.positionX.value, 0, 'invalid pose ignored');
  assert.ok(Math.abs(L.forwardX.value - 0.6) < 1e-9, 'previous forward kept');

  // Older browsers: listener.setPosition / setOrientation fallback.
  const legacy = new AudioFx();
  let sp = null, so = null;
  legacy.ctx = { listener: { setPosition(x, y, z) { sp = [x, y, z]; }, setOrientation(...a) { so = a; } } };
  legacy.updateListener([4, 5, 6], [0, 0, 1], [0, 1, 0]);
  assert.deepEqual(sp, [4, 5, 6]);
  assert.deepEqual(so, [0, 0, 1, 0, 1, 0]);

  // Pose stored before the AudioContext exists is applied when it is created.
  const pre = new AudioFx();
  pre.updateListener([7, 8, 9], [1, 0, 0], [0, 1, 0]);
  pre.ctx = { listener: ctx.listener };
  pre._applyListener();
  assert.equal(ctx.listener.positionX.value, 7);
  assert.equal(ctx.listener.positionZ.value, 9);
  assert.equal(ctx.listener.forwardX.value, 1);
  assert.equal(ctx.listener.upY.value, 1);
});

test('world-positioned sounds create HRTF inverse-distance PannerNodes; non-spatial sounds go straight to master', () => {
  const { fx, ctx } = withAudio();
  fx.updateListener([0, 1.6, 0], [0, 0, -1], [0, 1, 0]);

  // pickup(pos) -> HRTF panner at the pickup position connected to master.
  fx.pickup([1.5, 1.2, -2.0]);
  assert.equal(ctx.panners.length, 1, 'pickup(pos) creates one panner');
  let p = ctx.panners[0];
  assert.equal(p.panningModel, 'HRTF', 'HRTF panning model');
  assert.equal(p.distanceModel, 'inverse', 'inverse distance model');
  assert.equal(p.refDistance, fx.spatialRefDistance);
  assert.equal(p.maxDistance, fx.spatialMaxDistance);
  assert.equal(p.rolloffFactor, fx.spatialRolloff);
  assert.equal(p.positionX.value, 1.5);
  assert.equal(p.positionY.value, 1.2);
  assert.equal(p.positionZ.value, -2.0);
  assert.equal(p.connects[0], fx.master, 'panner feeds the master bus');
  assert.ok(p.inputs.length >= 1, 'pickup sound layers feed the panner');

  // pickup() without a position stays non-spatial (direct to master, no panner).
  const before = ctx.panners.length;
  const gainsBefore = ctx.nodes.filter((n) => n.kind === 'gain').length;
  fx.pickup();
  assert.equal(ctx.panners.length, before, 'pickup() without pos creates no panner');
  const newGains = ctx.nodes.filter((n) => n.kind === 'gain').slice(gainsBefore);
  assert.ok(newGains.length > 0 && newGains.every((g) => g.connects.includes(fx.master)), 'non-spatial pickup gains connect straight to master');

  // explode(pos): panner is inserted between the explosion bus and the source
  // (sampled path uses explosionGain; synth fallback uses the same bus).
  fx.explode([2, 0.5, -1]);
  assert.equal(ctx.panners.length, before + 1, 'explode(pos) creates one panner');
  p = ctx.panners[ctx.panners.length - 1];
  assert.equal(p.panningModel, 'HRTF');
  assert.equal(p.distanceModel, 'inverse');
  assert.equal(p.positionX.value, 2);
  assert.equal(p.positionY.value, 0.5);
  assert.equal(p.positionZ.value, -1);
  assert.equal(p.connects[0], fx.explosionGain, 'spatial explosion feeds the explosion bus');
  const countAfterExplodePos = ctx.panners.length;
  fx.explode();
  assert.equal(ctx.panners.length, countAfterExplodePos, 'explode() without pos creates no panner');

  // Sampled explosion path also routes through a panner + explosionGain.
  fx.explosionBuffers = [{ duration: 1 }];
  fx.explode([-1, 1, -2]);
  assert.equal(ctx.panners.length, countAfterExplodePos + 1, 'sampled explosion(pos) creates one panner');
  const samplePanner = ctx.panners[ctx.panners.length - 1];
  assert.equal(samplePanner.positionX.value, -1);
  assert.equal(samplePanner.connects[0], fx.explosionGain);
  fx.explosionBuffers = [];

  // Extended weapon effects / hits / world sound helpers accept a position.
  for (const call of [
    () => fx.ext('meteorImpact', {}, [1, 0.2, -3]),
    () => fx.ext('slotWin', {}, [-2, 0.8, -1]),
    () => fx.hit([0.5, 1, -0.5]),
    () => fx.freezeShatter([1, 1, -1]),
    () => fx.boing(2, [0, 0.3, -1]),
    () => fx.beerShatter('planet', [0, 0.2, -0.6]),
    () => fx.roodookenHit([0, 1, -1]),
    () => fx.boomerangCatch([0.2, 1, -0.4]),
    () => fx.basketball('floor', 4, [0, 0, -1]),
    () => fx.dumplingBounce('planet', 4, [0, 1, -1]),
    () => fx.mushroom('pop', [0, 1, -1]),
    () => fx.comeoverhereGrab([0, 1, -1]),
    () => fx.watermelon([0, 0.5, -1]),
  ]) {
    const n = ctx.panners.length;
    call();
    assert.equal(ctx.panners.length, n + 1, 'positional call creates a panner');
    const pp = ctx.panners[ctx.panners.length - 1];
    assert.equal(pp.panningModel, 'HRTF');
    assert.equal(pp.distanceModel, 'inverse');
  }

  // Voice lines, weapon shots and fire-and-forget sounds stay non-spatial.
  const pCount = ctx.panners.length;
  fx.shoot();
  assert.equal(ctx.panners.length, pCount, 'weapon shot stays non-spatial');
  fx.voiceBuffers.set('shotgun', { duration: 0.5 });
  fx.playVoice('shotgun');
  assert.equal(ctx.panners.length, pCount, 'voice line stays non-spatial');
  assert.ok(fx.voiceGain.inputs.length >= 1, 'voice plays through voiceGain');
  fx.ext('zap', {}); // weapon fire sound at the player (no pos)
  assert.equal(ctx.panners.length, pCount, 'ext fire sound without pos stays non-spatial');
  fx.missile();
  assert.equal(ctx.panners.length, pCount, 'missile launch stays non-spatial');

  // Invalid positions / disabled spatial audio fall back to the direct bus.
  assert.equal(fx._spatialOut([NaN, 0, 0], fx.master), fx.master, 'invalid pos -> direct bus');
  assert.equal(fx._spatialOut(null, fx.master), fx.master, 'missing pos -> direct bus');
  fx.spatialEnabled = false;
  fx.pickup([1, 1, 1]);
  assert.equal(ctx.panners.length, pCount, 'spatialEnabled=false disables new panners');
  fx.spatialEnabled = true;
});

test('XR/desktop frames sync the listener and game/extended gameplay passes world positions', () => {
  const audio = read('src/audio.js');
  for (const token of [
    "panner.panningModel = 'HRTF';",
    "panner.distanceModel = 'inverse';",
    'panner.refDistance = this.spatialRefDistance;',
    'panner.maxDistance = this.spatialMaxDistance;',
    'panner.rolloffFactor = this.spatialRolloff;',
    'panner.positionX.value = p[0];', 'panner.positionY.value = p[1];', 'panner.positionZ.value = p[2];',
    'panner.connect(dest);',
    'L.positionX.value = p[0];', 'L.positionY.value = p[1];', 'L.positionZ.value = p[2];',
    'L.forwardX.value = f[0];', 'L.forwardY.value = f[1];', 'L.forwardZ.value = f[2];',
    'L.upX.value = u[0];', 'L.upY.value = u[1];', 'L.upZ.value = u[2];',
    'L.setPosition(p[0], p[1], p[2]);',
    'this._applyListener();',
    'this._spatialOut(pos, this.master)',
    'this._spatialOut(pos, this.explosionGain || this.master)',
  ]) assert.ok(audio.includes(token), 'audio.js has ' + token);

  // XR camera/head pose drives the listener every animation frame.
  const main = read('src/main.js');
  assert.ok(main.includes('audio.updateListener(ctrl.headPos, ctrl.headDir, ctrl.headUp);'), 'XR frame loop updates the listener from the headset pose');
  assert.ok(main.includes('audio.updateListener(ray.origin, dir, [0, 1, 0]);'), 'desktop render loop updates the listener too');
  const xr = read('src/xr.js');
  assert.ok(xr.includes('this.headUp = [0, 1, 0];') && xr.includes('this.headUp = quatRotate(this.headQuat, [0, 1, 0]);'), 'XRSessionController derives headUp from the viewer quaternion');

  // World-positioned gameplay sounds.
  const game = read('src/game.js');
  for (const token of [
    'this.audio.pickup(pos);',
    'const sp = hitPoint || [ship.x, ship.y, ship.z];',
    'this.audio.freezeShatter(sp);',
    'else this.audio.explode(sp);',
    'this.audio.hit(hitPoint);',
    'this.audio.explode(hp);',
    'this.audio.explode(hitPoint);',
    'this.audio.explode(pos);',
    'this.audio.mushroom(\'pop\', hitPoint);',
    'this.audio.boomerangCatch(pos);',
    'this.audio.boomerangCatch(pos);',
    'this.audio.boing(bounceCount, hitPoint);',
    'this.audio.beerShatter(hitKind, hitPoint);',
    'this.audio.freezeShatter(pos);',
    'this.audio.dumplingBounce(kind, impactSpeed, bp);',
    'this.audio.basketball(kind, impactSpeed, bp);',
  ]) assert.ok(game.includes(token), 'game.js positions world sounds: ' + token);
  // Weapon shots remain non-spatial (shoot() called without a position).
  assert.ok(!game.includes('this.audio.shoot(') || game.includes('this.audio.shoot();'), 'weapon shots stay non-spatial');

  const ext = read('src/extended.js');
  assert.ok(ext.includes('g.audio.explode(hitPoint || [target.x, target.y, target.z]);'), 'extended damageTarget passes the destroyed target position');
  assert.ok(ext.includes('g.audio.ext(key, def);'), 'extended weapon fire sound stays non-spatial at the player');
  const upd = read('src/extended_update.js');
  for (const token of [
    "g.audio.ext('chomp', {}, [cx, 1.1, cz])",
    "g.audio.ext('dragonRoar', {}, pos)",
    "g.audio.ext('punch', {}, point)",
    "g.audio.ext('iceShatter', {}, pos)",
    "g.audio.ext('zap', {}, [q.x, q.y, q.z])",
    "g.audio.ext('magnet', {}, [p.x, p.y, p.z])",
    "g.audio.ext('catch', {}, [p.x, p.y, p.z])",
    "g.audio.ext('zap', {}, point)",
    "g.audio.ext('ropeCatch', {}, [p.x, p.y, p.z])",
    "g.audio.ext('fling', {}, [tx, ty, tz])",
    "g.audio.ext('clack', {}, [s.x, s.y, s.z])",
  ]) assert.ok(upd.includes(token), 'extended_update positions effect: ' + token);
  const world = read('src/extended_world.js');
  for (const token of [
    "g.audio.ext('jellyPop', {}, [t.x, t.y, t.z])",
    "g.audio.ext('bubblePop', {}, [x, y, z])",
    "g.audio.ext('meteorImpact', {}, [m.x, fy + 0.25, m.z])",
    "g.audio.ext('slotWin', {}, [sm.x, sm.y + 0.85, sm.z])",
    "g.audio.ext('congaBeat', {}, [CONGA_CX, cy, CONGA_CZ])",
    "g.audio.ext('hiphopBeat', {}, [0, fy + 0.8, -0.6])",
    "g.audio.ext('honk', {}, [c.x, c.y, c.z])",
    "g.audio.ext('quillBurst', {}, [t.x, t.y, t.z])",
    "g.audio.ext('wormhole', {}, [toX, w.y, w.z])",
  ]) assert.ok(world.includes(token), 'extended_world positions effect: ' + token);

  const doc = read('README.md');
  assert.ok(doc.includes('3D spatial audio'), 'README documents the spatial audio system');
});

console.log(`\n${passed} spatial audio tests passed.`);
if (failures.length > 0) {
  console.error('\nFAILURES:\n' + failures.join('\n\n'));
  process.exitCode = 1;
}
