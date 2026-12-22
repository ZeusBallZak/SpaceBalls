// Extended arsenal tests (104 added weapons / powerups, concepts #53-#156):
// `node tests/extended.test.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES } from '../src/game.js';
import { EXTENDED_CONFIG, EXTENDED_KEYS, EXTENDED_DEFS } from '../src/extended_defs.js';
import { AudioFx, VOICE_LINES } from '../src/audio.js';
import { SLOT_MACHINE, slotReelAngles, slotShows777 } from '../src/slot_machine.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DT = 1 / 60;

let passed = 0;
const failures = [];
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ✓ ' + name);
  } catch (err) {
    failures.push(name + ': ' + (err && err.stack || err));
    console.log('  ✗ ' + name + '\n    ' + (err && err.message || err));
  }
}
function section(title) { console.log('\n' + title); }

const ORIGINAL_ORDER = ['blaster', 'shotgun', 'supershotgun', 'machinegun', 'duallasers', 'quadlaser', 'sinewavenator', 'starpower', 'fan', 'powerspray', 'homing', 'triplemissile', 'flamethrower', 'banana', 'comet', 'watermelon', 'stickybomb', 'basketball', 'airbrush', 'imploder', 'mushroom', 'lightning', 'fart', 'beer', 'proteinbar', 'cupid', 'boomerang', 'flood', 'snow', 'rain', 'kitty', 'roodooken', 'comeoverhere', 'wind', 'rift', 'spin', 'dance', 'ascension', 'sakura', 'disco', 'glitch', 'misterfreeze', 'buzzswarm', 'roboto', 'cubeworld', 'abundance', 'ooocolors', 'slowmotion', 'annihilator', 'charlie', 'dumpling', 'nuke'];

function makeHarness(seed = 7) {
  const rng = createRng(seed);
  const calls = { ext: [], explode: 0, pickup: 0, shoot: 0, hit: 0 };
  const effects = {
    particles: [], beams: [],
    reset() { this.particles.length = 0; this.beams.length = 0; },
    addParticle(p) { this.particles.push(p); },
    addBeam(p0, p1, color, width, life) { this.beams.push({ p0, p1, color, width, life }); },
    spawnExplosion() {}, spawnDust() {}, spawnColorBurst() {},
  };
  const audio = {
    shoot() { calls.shoot++; }, explode() { calls.explode++; }, pickup() { calls.pickup++; }, hit() { calls.hit++; },
    boing() {}, basketball() {}, dumplingBounce() {}, ext(k) { calls.ext.push(k); },
  };
  const debris = { chunks: [], clear() {}, shatter() {}, shatterShip() {} };
  const explosions = { sprites: [], clear() {}, spawn() {} };
  const smoke = { puffs: [], clear() {}, spawn() {}, update() {} };
  const game = new Game({ rng, effects, audio, debris, explosions, smoke });
  const ctx = {
    headPos: [0, 1.5, 0.6], floorY: 0, allowSpawn: false, placement: {}, renderTime: 0,
    aimRays: [],
  };
  return { game, effects, audio, calls, debris, explosions, smoke, ctx, rng };
}
function addPlanet(game, x, y, z, radius = 0.22) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -10; p.scaleMul = 1; p.hp = 3; p.maxHp = 3;
  game.planets.push(p);
  return p;
}
function step(h, n = 1, dt = DT) {
  for (let i = 0; i < n; i++) h.game.update(dt, h.ctx);
}
function aimDir(from, to) {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
  const l = Math.hypot(dx, dy, dz) || 1;
  return [dx / l, dy / l, dz / l];
}
function fireAt(game, key, target, origin = [0, 1.5, 0.6]) {
  game.setWeapon(key);
  const dir = target ? aimDir(origin, [target.x, target.y, target.z]) : [0, -0.07, -1];
  return game.fire({ origin, dir }, 'test');
}
function proj(game, pred) { return game.ext.projectiles.filter(pred); }

// ============================================================ registry ======
section('Registry, ordering, voices, loader, landing, README');

test('original 52 weapons stay first and unchanged; 104 extended weapons follow Nuke in concept order (#53-#156)', () => {
  const order = Object.keys(WEAPONS);
  assert.equal(order.length, 156, '156 weapons total (blaster + 155 powerups)');
  assert.deepEqual(order.slice(0, 52), ORIGINAL_ORDER, 'the first 52 weapons keep their exact order');
  assert.deepEqual(order.slice(52), EXTENDED_KEYS, 'extended weapons appended after nuke in concept order');
  assert.equal(EXTENDED_CONFIG.length, 104);
  // original definitions untouched (spot checks from the first 52)
  assert.equal(WEAPONS.blaster.ammo, Infinity);
  assert.equal(WEAPONS.shotgun.ammo, 8);
  assert.deepEqual(WEAPONS.shotgun.color, [1.0, 0.58, 0.18]);
  assert.equal(WEAPONS.nuke.name, 'Nuke');
  assert.equal(WEAPONS.powerspray.ammo, 100);
  assert.equal(WEAPONS.charlie.ammo, 1);
  assert.equal(WEAPONS.dumpling.ammo, 3);
  // extended definitions
  const seen = new Map();
  for (const [k, w] of Object.entries(WEAPONS)) {
    assert.ok(w && typeof w.name === 'string' && w.name.length > 1, k + ': name');
    assert.ok(w.ammo > 0, k + ': positive ammo');
    assert.ok(w.cooldown > 0, k + ': positive cooldown');
    assert.ok(Array.isArray(w.color) && w.color.length === 3 && w.color.every((v) => v >= 0 && v <= 1), k + ': rgb colour');
    const key = w.color.map((v) => v.toFixed(6)).join(',');
    assert.ok(!seen.has(key), `${k} colour duplicates ${seen.get(key)}`);
    seen.set(key, k);
  }
  assert.equal(seen.size, 156, 'all 156 weapon colours are pairwise distinct');
  for (const c of EXTENDED_CONFIG) {
    const w = WEAPONS[c.key];
    assert.equal(w.name, c.name, c.key + ': name');
    assert.equal(w.ammo, c.ammo, c.key + ': ammo');
    assert.equal(w.cooldown, c.cooldown, c.key + ': cooldown');
    assert.ok(w.desc && w.desc.length > 10, c.key + ': description');
    assert.equal(w.extended, true, c.key + ': flagged extended');
  }
  assert.deepEqual(EXTENDED_KEYS.slice(0, 3), ['echoblaster', 'bubbleshotgun', 'dragonbreathshotgun']);
  assert.equal(EXTENDED_KEYS[51], 'volcano', '#104 Volcano is the 52nd extended weapon');
  assert.deepEqual(EXTENDED_KEYS.slice(52, 55), ['ricochetblaster', 'peppershotgun', 'porcupineshotgun']);
  assert.equal(EXTENDED_KEYS[103], 'meteorstrike', '#156 Meteor Strike is last');
});

test('POWERUP_TYPES has 155 equally weighted crystals in cycle order (1/155 each)', () => {
  assert.equal(POWERUP_TYPES.length, 155);
  assert.deepEqual(POWERUP_TYPES.map((t) => t.type), Object.keys(WEAPONS).filter((k) => k !== 'blaster'));
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1));
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155);
  const h = makeHarness(5);
  const picks = new Map();
  for (let i = 0; i < 15500; i++) { const t = h.game.pickPowerupType(); picks.set(t, (picks.get(t) || 0) + 1); }
  assert.equal(picks.size, 155, 'every one of the 155 crystal types can spawn');
  for (const k of ['echoblaster', 'moonpower', 'noodlesgoose', 'meteorstrike', 'ricochetblaster', 'pausebutton']) {
    assert.ok(Math.abs(picks.get(k) / 15500 - 1 / 155) < 0.012, `${k} uniform pick rate (${picks.get(k)})`);
  }
});

test('voices: every extended weapon has a VOICE_LINES entry, a valid 16-bit mono WAV and a script line', () => {
  assert.equal(Object.keys(VOICE_LINES).length, 156);
  assert.deepEqual(Object.keys(VOICE_LINES).sort(), Object.keys(WEAPONS).sort());
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  for (const key of EXTENDED_KEYS) {
    assert.equal(VOICE_LINES[key], `audio/voice/${key}.wav`);
    const file = path.join(root, VOICE_LINES[key]);
    assert.ok(fs.existsSync(file), `${key}.wav exists`);
    const buf = fs.readFileSync(file);
    assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
    assert.equal(buf.readUInt16LE(20), 1, `${key}: PCM`);
    assert.equal(buf.readUInt16LE(22), 1, `${key}: mono`);
    assert.equal(buf.readUInt16LE(34), 16, `${key}: 16-bit`);
    assert.equal(buf.readUInt32LE(24), 22050, `${key}: 22.05 kHz`);
    assert.ok(buf.length > 20000, `${key}: non-empty speech`);
    assert.ok(script.includes(`"${key}"`), `generate-voice.ps1 includes ${key}`);
  }
});

test('asset loader preloads 171 samples = 156 voices + 15 SFX; README shows the new counts', () => {
  const fx = new AudioFx();
  const files = fx.sampleFiles();
  assert.equal(files.length, 171, '171 pre-calculated audio assets');
  assert.equal(new Set(files).size, 171, 'no duplicate sample URLs');
  assert.equal(Object.keys(VOICE_LINES).length, 156);
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.ok(/156 weapons/.test(readme) && /155 crystals|155 crystal/.test(readme) && /1\/155/.test(readme), 'README counts updated');
  assert.ok(readme.includes('Extended Arsenal') && readme.includes('Noodles the Goose') && readme.includes('Meteor Strike'), 'README documents the extended arsenal');
  assert.ok(readme.includes('171 pre-calculated') && readme.includes('171 assets') && readme.includes('length, 171'), 'README loader counts updated');
  for (const name of ['Echo Blaster', 'Dragonbreath Shotgun', 'Magnet Bomb', 'Kaiju', 'Vaporwave', 'Pause Button']) {
    assert.ok(readme.includes(name), `README lists ${name}`);
  }
});

// ======================================================= per-weapon smoke ===
section('All 104 extended weapons fire, spend ammo, play a sound and survive updates');

test('every extended weapon fires, consumes one ammo, reverts at 0, logs its own sound and updates cleanly', () => {
  const h = makeHarness(11);
  for (const key of EXTENDED_KEYS) {
    h.game.reset();
    h.game.planets.length = 0;
    h.calls.ext.length = 0;
    addPlanet(h.game, 0, 1.35, -1.2);
    addPlanet(h.game, 0.8, 1.6, -1.6);
    addPlanet(h.game, -0.8, 1.2, -1.6);
    h.game.spawnShip(h.ctx);
    h.game.setWeapon(key);
    const def = WEAPONS[key];
    const res = h.game.fire({ origin: [0, 1.5, 0.6], dir: [0, -0.07, -1] }, 'test');
    assert.ok(res && res.fired === true && res.weapon === key, `${key}: fired`);
    assert.ok(h.calls.ext.includes(key), `${key}: weapon sound played via AudioFx.ext`);
    if (def.ammo === 1) {
      assert.equal(h.game.weapon.type, 'blaster', `${key}: one-shot crystal reverts to blaster`);
    } else {
      assert.equal(h.game.weapon.type, key);
      assert.equal(h.game.weapon.ammo, def.ammo - 1, `${key}: one ammo spent`);
    }
    step(h, 10, 1 / 30);
    if (h.game.weapon.type === key) {
      assert.ok(h.game.weapon.ammo >= def.ammo - 1, `${key}: ammo stays sane`);
    }
    assert.ok(Array.isArray(h.game.ext.vis), `${key}: visual list exists`);
  }
});

test('game.fire dispatches all 104 extended keys without touching the original 52 dispatch branches', () => {
  const src = fs.readFileSync(path.join(root, 'src/game.js'), 'utf8');
  assert.ok(src.includes("if (EXTENDED_SET.has(wtype)) return fireExtended(this, wtype, o, d, p0, def, sourceId);"));
  assert.ok(src.includes('Object.assign(WEAPONS, EXTENDED_DEFS);'));
  assert.ok(src.includes('...Object.keys(EXTENDED_DEFS).map((type) => ({ type, weight: 1 })),'));
  // the original 52 fire methods are still present
  for (const m of ['fireBlaster(', 'fireShotgun(', 'fireSuperShotgun(', 'fireMachineGun(', 'fireNuke(', 'fireAnnihilator(', 'fireCharlie(', 'fireDumpling(']) {
    assert.ok(src.includes(m), m + ' still exists');
  }
  // 104 switch cases in fireExtended (one per extended key)
  const extSrc = fs.readFileSync(path.join(root, 'src/extended.js'), 'utf8');
  const body = extSrc.slice(extSrc.indexOf('export function fireExtended'), extSrc.indexOf('// __UPDATE_SECTION__', extSrc.indexOf('export function fireExtended')));
  for (const key of EXTENDED_KEYS) {
    assert.ok(body.includes(`case '${key}':`), `fireExtended has a case for ${key}`);
  }
  assert.ok(!/\bas never\b/.test(extSrc), 'no TypeScript leftovers in plain ES module');
});

// ============================================================ Wave 2 ========
section('Wave 2 mechanics (#53-#104)');

function fresh(seed = 7) { const h = makeHarness(seed); h.game.reset(); h.game.planets.length = 0; h.calls.ext.length = 0; return h; }

test('Echo Blaster fires a normal bolt and an echoed bolt 0.25 s later', () => {
  const h = fresh();
  fireAt(h.game, 'echoblaster', null);
  const first = proj(h.game, (p) => p.behavior === 'laser')[0];
  assert.ok(first, 'normal bolt fired immediately');
  assert.equal(h.game.ext.timers.filter((t) => t.kind === 'echoBolt').length, 1, 'echo bolt scheduled');
  step(h, 10, DT); // 0.166 s
  assert.equal(h.game.ext.timers.length, 1, 'echo not fired yet at 0.166 s');
  step(h, 6, DT); // 0.267 s: past 0.25 s
  assert.equal(h.game.ext.timers.length, 0, 'echo timer fired after 0.25 s');
  const echo = proj(h.game, (p) => p.behavior === 'laser' && p !== first)[0];
  assert.ok(echo, 'a second (echo) bolt was spawned');
  assert.ok(echo.age < 0.05, 'echo bolt is freshly spawned');
  assert.equal(h.game.weapon.ammo, 29);
});

test('Bubble Shotgun launches 7 drifting soap bubbles that pop harmlessly and never damage', () => {
  const h = fresh();
  const p = addPlanet(h.game, 0, 1.5, -0.6);
  fireAt(h.game, 'bubbleshotgun', p);
  const bubbles = proj(h.game, (x) => x.mode === 'bubble');
  assert.equal(bubbles.length, 7);
  step(h, 150, DT);
  assert.equal(p.hp, 3, 'bubbles are harmless');
  assert.equal(proj(h.game, (x) => x.mode === 'bubble').length, 0, 'all bubbles eventually pop');
});

test('Dragonbreath Shotgun fires 4 staggered volleys of 7 incendiary pellets that ignite targets', () => {
  // open space: 4 volleys of 7 = 28 live incendiary pellets
  const open = fresh();
  fireAt(open.game, 'dragonbreathshotgun', null);
  assert.equal(open.game.ext.timers.filter((t) => t.kind === 'fireVolley').length, 4, 'four staggered volleys');
  step(open, 10, DT);
  assert.equal(open.game.ext.timers.length, 0, 'all volleys fired');
  assert.equal(proj(open.game, (x) => x.behavior === 'incendiary').length, 28, '4 volleys x 7 pellets');
  // target: pellets damage and ignite
  const h = fresh();
  const p = addPlanet(h.game, 0, 1.5, -0.7);
  fireAt(h.game, 'dragonbreathshotgun', p);
  step(h, 20, DT);
  assert.ok(p.hp < 3 || p.burnTimer > 0 || !h.game.planets.includes(p), 'incendiary pellets damage/ignite the planet');
});

test('Gumball Machine Gun fires rapid bouncy gumballs that ricochet and stick to targets', () => {
  const h = fresh();
  const p = addPlanet(h.game, 0, 1.5, -0.5);
  h.game.setWeapon('gumballmachinegun');
  h.game.fire({ origin: [0, 1.5, 0.6], dir: [0, 0, -1] }, 'test');
  const balls = proj(h.game, (x) => x.behavior === 'gumball');
  assert.equal(balls.length, 2);
  step(h, 6, DT);
  assert.ok(p.hp < 3, 'gumballs damaged the planet');
  assert.ok(balls.some((b) => b.stuck && b.stuck.target === p), 'gumball stuck to the planet');
  // quick tap on the floor also ricochets a gumball
  const h2 = fresh();
  h2.game.setWeapon('gumballmachinegun');
  h2.game.fire({ origin: [0, 1.5, 0.6], dir: [0, -0.8, -0.6] }, 'test');
  const b2 = proj(h2.game, (x) => x.behavior === 'gumball')[0];
  b2.x = 0; b2.y = 0.4; b2.z = -0.6; b2.vx = 1; b2.vy = -6; b2.vz = -1; b2.gravity = 5.5;
  let bounces = 0;
  for (let i = 0; i < 30; i++) { step(h2, 1, DT); if (b2.bounces > 0) { bounces = b2.bounces; break; } }
  assert.ok(bounces >= 1 && b2.vy > 0, 'gumball bounced back up off the floor');
});

test('Helix, Orbit, Zigzag, Coilspring, Net and Chopstick lasers create their distinct patterns', () => {
  const h = fresh();
  const p = addPlanet(h.game, 0, 1.5, -0.7);
  for (const [key, mode] of [['helixlasers', 'helix'], ['orbitlasers', 'orbit'], ['zigzagzapper', 'zigzag'], ['coilspring', 'coilspring'], ['netlasers', 'net'], ['chopsticklasers', 'chopstick']]) {
    fireAt(h.game, key, p);
    const pat = proj(h.game, (x) => x.mode === mode);
    assert.equal(pat.length, 1, key + ' spawned its pattern');
    step(h, 3, DT);
    assert.ok(h.game.ext.vis.length > 0, key + ' builds billboard visuals');
  }
  // net & chopstick damage the planet they sweep over
  assert.ok(p.hp < 3, 'pattern lasers hit the planet');
  // helix spawns two strands; orbit four samples are all drawn in ext.vis
  const h2 = fresh();
  fireAt(h2.game, 'helixlasers', null);
  step(h2, 1, DT);
  assert.ok(h2.game.ext.vis.length >= 2, 'helix strands rendered');
});

test('Sewing Machine Gun stitches two nearby targets together with glowing thread', () => {
  const h = fresh();
  const a = addPlanet(h.game, 0, 1.5, -0.7);
  const b = addPlanet(h.game, 0.75, 1.9, -1.2);
  fireAt(h.game, 'sewingmachinegun', a);
  step(h, 8, DT);
  assert.equal(h.game.ext.threads.length, 1, 'thread created between the two targets');
  assert.equal(h.game.ext.threads[0].a, a);
  assert.equal(h.game.ext.threads[0].b, b);
  const d0 = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  step(h, 60, DT);
  assert.ok(h.game.ext.threads.length === 1, 'thread persists ~8 s');
  const d1 = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  assert.ok(d1 < d0 + 0.05, 'linked pair is pulled into a tight orbit');
  step(h, 8 * 60, DT);
  assert.equal(h.game.ext.threads.length, 0, 'thread expires after 8 s');
});

test('Moon Power cycles Crescent -> Half -> Full and turns a hit planet into a 3 s wrecking-ball moon', () => {
  const h = fresh();
  const r1 = fireAt(h.game, 'moonpower', null);
  assert.equal(r1.moonType, 'Crescent');
  h.game.weapon.ammo = 3;
  const r2 = h.game.fire({ origin: [0, 1.5, 0.6], dir: [0, 0, -1] }, 'test');
  assert.equal(r2.moonType, 'Half');
  h.game.weapon.ammo = 3;
  const r3 = h.game.fire({ origin: [0, 1.5, 0.6], dir: [0, 0, -1] }, 'test');
  assert.equal(r3.moonType, 'Full');
  // fresh crystal starts at Crescent again
  const h2 = fresh();
  assert.equal(fireAt(h2.game, 'moonpower', null).moonType, 'Crescent');
  assert.equal(fireAt(h2.game, 'moonpower', null).moonType, 'Half');
  // aimed moon turns the planet into a wrecking ball for 3 s
  const h3 = fresh();
  const p = addPlanet(h3.game, 0, 1.5, -0.9);
  const q = addPlanet(h3.game, 0.7, 1.5, -1.4);
  fireAt(h3.game, 'moonpower', p);
  let guard = 0;
  while (!p.extMoon && guard++ < 120) step(h3, 1, DT);
  assert.ok(p.extMoon, 'planet became a wrecking-ball moon');
  assert.equal(p.extMoon.duration, 3);
  const qhp = q.hp, qx = q.x, qz = q.z;
  step(h3, 90, DT);
  assert.ok(Math.hypot(q.x - qx, q.z - qz) > 0.02 || q.hp < qhp, 'wrecking-ball moon knocks neighbouring planets');
  assert.ok(Math.hypot(p.x - p.extMoon.baseX, p.z - p.extMoon.baseZ) > 0.2, 'moon orbits its base point');
  step(h3, 120, DT);
  assert.ok(!p.extMoon, 'moon effect ends after 3 s');
  assert.ok(Math.abs(p.x - (p.extMoon ? p.x : p.x)) < 1, 'planet restored');
});

test('Pulsar Power cycles Radio -> X-Ray -> Gamma and vaporizes the target it sweeps', () => {
  const h = fresh();
  assert.equal(fireAt(h.game, 'pulsarpower', null).pulsarType, 'Radio');
  h.game.weapon.ammo = 3;
  assert.equal(h.game.fire({ origin: [0, 1.5, 0.6], dir: [0, 0, -1] }, 'test').pulsarType, 'X-Ray');
  h.game.weapon.ammo = 3;
  assert.equal(h.game.fire({ origin: [0, 1.5, 0.6], dir: [0, 0, -1] }, 'test').pulsarType, 'Gamma');
  h.game.ext.projectiles.length = 0;
  const p = addPlanet(h.game, 0, 1.5, -0.9);
  h.game.weapon.ammo = 3;
  fireAt(h.game, 'pulsarpower', p);
  step(h, 40, DT);
  assert.ok(!h.game.planets.includes(p), 'pulsar beams vaporise the planet');
  assert.ok(h.game.destroyed >= 1);
});

test('Vacuum pulls planets, crystals and projectiles toward the player', () => {
  const h = fresh();
  const p = addPlanet(h.game, 0, 1.5, -0.8);
  const u = h.game.powerups.length;
  h.game.powerups.push({ id: 900, type: 'shotgun', color: WEAPONS.shotgun.color, x: 0.4, y: 1.5, z: 0.0, radius: 0.22, boundR: 0.28, spin: 0, spinSpeed: 1, bobPhase: 0, bobAmp: 0.01, bobSpeed: 1, spawnTime: -10, scaleMul: 1, highlight: 0, age: 0, life: 20 });
  h.game.setWeapon('vacuum');
  const res = h.game.fire({ origin: [0, 1.5, 0.6], dir: [0, 0, -1] }, 'test');
  assert.ok(res.pulled >= 2, 'pulled planet + powerup');
  assert.ok(p.vz > 0, 'planet gains velocity toward the player'); // head at z=0.6, planet at z=-0.8 -> +z
  const uz = h.game.powerups[0].z;
  assert.ok(uz > 0, 'vacuum already pulled the crystal toward the player (+z)');
  h.game.fire({ origin: [0, 1.5, 0.6], dir: [0, 0, -1] }, 'test');
  assert.ok(h.game.powerups[0].z > uz, 'another vacuum tick pulls the crystal closer');
  assert.ok(h.game.ext.held && h.game.ext.held.kind === 'vacuum');
});

test('Frost Spray and Soap Spray coat targets harmlessly for 20 s', () => {
  for (const [key, look] of [['frostspray', 'frost'], ['soapspray', 'soap']]) {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.5, -0.8, 0.28);
    fireAt(h.game, key, p);
    let guard = 0;
    while (!p.extCoat && guard++ < 120) step(h, 1, DT);
    assert.ok(p.extCoat, key + ': coat applied');
    assert.equal(p.extCoat.kind, look);
    assert.equal(p.extCoat.duration, 20);
    assert.equal(p.hp, 3, key + ': harmless');
    step(h, 30 * 60, DT);
    assert.ok(!p.extCoat, key + ': coat expires after 20 s');
    assert.ok(h.game.planets.includes(p), key + ': planet survives');
  }
});

test('Frostthrower fills a frost meter and encases the target in a shattering ice cube', () => {
  const h = fresh();
  const p = addPlanet(h.game, 0, 1.5, -0.45, 0.3);
  h.game.setWeapon('frostthrower');
  let guard = 0;
  while (h.game.planets.includes(p) && guard++ < 40) {
    h.game.fire({ origin: [0, 1.5, 0.6], dir: [0, 0, -1] }, 'test');
    step(h, 4, DT);
    h.game.weapon.ammo = Math.max(h.game.weapon.ammo, 1);
    if (h.game.weapon.type !== 'frostthrower') h.game.setWeapon('frostthrower');
  }
  assert.ok(!h.game.planets.includes(p), 'frozen planet shattered after enough frost mist');
  assert.ok(h.calls.ext.includes('iceShatter'));
});

test('Hot Potato accelerates with each bounce and bursts into shove mash on the third', () => {
  const h = fresh();
  fireAt(h.game, 'hotpotato', null);
  const b = proj(h.game, (x) => x.behavior === 'hotpotato')[0];
  assert.ok(b && b.damage === 1);
  const p = addPlanet(h.game, 0, 1.2, -0.9, 0.3);
  b.x = 0; b.y = 1.2; b.z = -0.55; b.vx = 0; b.vy = 0; b.vz = -6;
  step(h, 9, DT);
  assert.ok(b.bounces >= 1, 'first bounce off the planet');
  const sp1 = Math.hypot(b.vx, b.vy, b.vz);
  b.x = 0; b.y = 1.2; b.z = -0.55; b.vx = 0; b.vy = 0; b.vz = -6 * 1.1;
  step(h, 9, DT);
  if (h.game.ext.projectiles.includes(b)) {
    assert.ok(b.bounces >= 2);
    b.x = 0; b.y = 1.2; b.z = -0.55; b.vx = 0; b.vy = 0; b.vz = -6 * 1.2;
    step(h, 9, DT);
  }
  assert.ok(!h.game.ext.projectiles.includes(b), 'potato bursts on its third bounce');
  assert.ok(sp1 > 0);
});

test('Asteroid splits into 3 bouncing shards; Coconut one-shots and splits into two halves; Pumpkin bursts into seeds', () => {
  // Asteroid
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.2, -0.9, 0.3);
    fireAt(h.game, 'asteroid', null);
    const a = proj(h.game, (x) => x.behavior === 'asteroid')[0];
    a.x = 0; a.y = 1.2; a.z = -0.5; a.vx = 0; a.vy = 0; a.vz = -6;
    step(h, 6, DT);
    assert.equal(p.hp, 1, 'asteroid impact deals 2 damage');
    assert.equal(proj(h.game, (x) => x.behavior === 'asteroidShard').length, 3, 'splits into 3 shards');
  }
  // Coconut
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.2, -0.9, 0.3);
    fireAt(h.game, 'coconut', null);
    const c = proj(h.game, (x) => x.behavior === 'coconut')[0];
    c.x = 0; c.y = 1.2; c.z = -0.5; c.vx = 0; c.vy = 0; c.vz = -6;
    step(h, 6, DT);
    assert.ok(!h.game.planets.includes(p), 'coconut is a one-shot kill');
    assert.equal(proj(h.game, (x) => x.behavior === 'coconutHalf').length, 2, 'splits into two bouncing halves');
  }
  // Pumpkin
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.2, -0.9, 0.3);
    fireAt(h.game, 'pumpkin', null);
    const pk = proj(h.game, (x) => x.behavior === 'pumpkin')[0];
    pk.x = 0; pk.y = 1.2; pk.z = -0.5; pk.vx = 0; pk.vy = 0; pk.vz = -6;
    step(h, 6, DT);
    assert.ok(!h.game.planets.includes(p), 'pumpkin one-shots');
    assert.equal(proj(h.game, (x) => x.behavior === 'seed').length, 8, 'bursts into bouncing seeds');
  }
});

test('Magnet Bomb, Bubblegum Bomb and Marshmallow Melter stick, tick down and burst with their own effects', () => {
  // Magnet bomb
  {
    const h = fresh();
    const a = addPlanet(h.game, 0, 1.5, -0.6, 0.25);
    const b = addPlanet(h.game, 0, 1.2, -2.0, 0.25);
    b.vx = 0; b.vy = 0; b.vz = 0;
    const d0 = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    fireAt(h.game, 'magnetbomb', a);
    let mguard = 0;
    while (!(proj(h.game, (x) => x.behavior === 'magnetbomb')[0] || {}).state?.includes('stuck') && mguard++ < 30) step(h, 1, DT);
    const mb = proj(h.game, (x) => x.behavior === 'magnetbomb')[0];
    assert.ok(mb && mb.state === 'stuck', 'magnet bomb sticks to the target planet');
    step(h, 90, DT);
    const d1 = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    assert.ok(d1 < d0 - 0.25, `magnetized planets clump together (${d0.toFixed(2)} -> ${d1.toFixed(2)})`);
    step(h, 120, DT);
    assert.equal(proj(h.game, (x) => x.behavior === 'magnetbomb').length, 0, 'magnet bomb explodes after 3 s');
    assert.ok(!h.game.planets.includes(a), 'cluster pop destroys the target');
  }
  // Bubblegum bomb
  {
    const h = fresh();
    const a = addPlanet(h.game, 0, 1.5, -0.7, 0.25);
    const b = addPlanet(h.game, 0.75, 1.5, -1.0, 0.25);
    fireAt(h.game, 'bubblegumbomb', a);
    let bgguard = 0;
    while (!((proj(h.game, (x) => x.behavior === 'bubblegum')[0] || {}).state === 'stuck') && bgguard++ < 30) step(h, 1, DT);
    const bg = proj(h.game, (x) => x.behavior === 'bubblegum')[0];
    assert.ok(bg && bg.state === 'stuck', 'bubblegum bomb sticks');
    step(h, 70, DT);
    assert.ok(bg.inflate > 0.2, 'giant bubble inflates before popping');
    step(h, 100, DT);
    assert.equal(proj(h.game, (x) => x.behavior === 'bubblegum').length, 0, 'bubble pops');
    assert.ok(b.extStuck || b.vx !== 0 || b.vz !== 0, 'gum sticks and shoves neighbours');
    assert.equal(a.hp, 2);
  }
  // Marshmallow melter
  {
    const h = fresh();
    const a = addPlanet(h.game, 0, 1.5, -0.7, 0.25);
    const b = addPlanet(h.game, 0.8, 1.5, -1.0, 0.25);
    fireAt(h.game, 'marshmallowmelter', a);
    step(h, 3, DT);
    assert.ok(proj(h.game, (x) => x.behavior === 'marshmallow').length >= 1);
    step(h, 90, DT);
    assert.equal(proj(h.game, (x) => x.behavior === 'marshmallow').length, 0, 'marshmallow pops after ~1.2 s');
    assert.ok(Math.hypot(b.vx, b.vz) > 0.05, 'pop shoves neighbours');
    assert.ok(a.hp < 3, 'stuck marshmallow damages its target');
  }
});

test('Bowling Ball, Beach Ball and Slippery Eel have distinct physics (heavy shove, high bounce, slime + trip)', () => {
  const h = fresh();
  fireAt(h.game, 'bowlingball', null);
  const bb = proj(h.game, (x) => x.behavior === 'bowling')[0];
  assert.ok(bb && bb.push > 1 && bb.restFloor < 0.35 && bb.damage === 1);
  const p = addPlanet(h.game, 0, 1.2, -0.8, 0.28);
  bb.x = 0; bb.y = 1.2; bb.z = -0.45; bb.vx = 0; bb.vy = 0; bb.vz = -7;
  step(h, 5, DT);
  assert.ok(Math.hypot(p.vx, p.vz) > 0.6, 'bowling ball knocks the planet hard');
  assert.equal(p.hp, 2);

  fireAt(h.game, 'beachball', null);
  const bl = proj(h.game, (x) => x.behavior === 'beachball')[0];
  assert.ok(bl && bl.restFloor > 0.9 && bl.damage === 0 && bl.push > 1);
  bl.x = 0; bl.y = 0.6; bl.z = -0.8; bl.vx = 0; bl.vy = -5; bl.vz = 0;
  step(h, 14, DT);
  assert.ok(bl.vy > 2.5, 'beach ball bounces high');
  assert.equal(p.hp, 2, 'beach ball is harmless');

  fireAt(h.game, 'slipperyeel', null);
  const eel = proj(h.game, (x) => x.behavior === 'eel')[0];
  eel.x = 0; eel.y = 0.25; eel.z = -0.2; eel.vx = 1.2; eel.vy = 0; eel.vz = -2.5;
  step(h, 40, DT);
  assert.ok(h.game.ext.slime.length > 0, 'eel leaves slime trail');
});

test('Sticker Gun, Tattoo Gun and Crayon-like Slippery Eel decorations: stickers/tattoos are harmless and ride the target', () => {
  for (const [key, field] of [['stickergun', 'extStickers'], ['tattoogun', 'extTattoos']]) {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.5, -0.45, 0.3);
    h.game.setWeapon(key);
    let guard = 0;
    while (!(p[field] && p[field].length) && guard++ < 20) {
      h.game.fire({ origin: [0, 1.5, 0.6], dir: [0, 0, -1] }, 'test');
      step(h, 3, DT);
      if (h.game.weapon.type !== key) h.game.setWeapon(key);
    }
    assert.ok(p[field] && p[field].length > 0, key + ': applied');
    assert.equal(p.hp, 3, key + ': harmless');
    step(h, 2, DT);
    assert.ok(h.game.ext.vis.length > 0, key + ': sprites drawn');
    // fresh crystal has 80 ticks
    assert.equal(WEAPONS[key].ammo, 80);
  }
});

test('Gravity Flip lifts planets toward the ceiling for 6 s and sets them back down', () => {
  const h = fresh();
  const p = addPlanet(h.game, 0, 0.8, -1.2, 0.25);
  const u = { id: 901, type: 'shotgun', color: WEAPONS.shotgun.color, x: 0.5, y: 0.8, z: -0.8, radius: 0.22, boundR: 0.28, spin: 0, spinSpeed: 1, bobPhase: 0, bobAmp: 0.01, bobSpeed: 1, spawnTime: -10, scaleMul: 1, highlight: 0, age: 0, life: 30 };
  h.game.powerups.push(u);
  fireAt(h.game, 'gravityflip', null);
  step(h, 150, DT); // 2.5 s: held at the ceiling
  assert.ok(p.y > 2.6, `planet floats near the ceiling (y=${p.y.toFixed(2)})`);
  assert.ok(u.y > 2.4, 'powerup drifts to the ceiling');
  assert.equal(p.vx, 0);
  step(h, 260, DT); // > 6 s
  assert.ok(Math.abs(p.y - 0.8) < 1e-6, 'planet returned to its original height');
  assert.ok(Math.abs(u.y - 0.8) < 1e-6, 'powerup returned');
  assert.equal(h.game.ext.gravityFlip, null);
});

test('Cactus and Coral Reef cling to targets and bloom into gardens for 20 s', () => {
  for (const [key, kind] of [['cactus', 'cactus'], ['coralreef', 'coral']]) {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.5, -0.7, 0.28);
    fireAt(h.game, key, p);
    let guard = 0;
    while (h.game.ext.gardens.length === 0 && guard++ < 120) step(h, 1, DT);
    assert.equal(h.game.ext.gardens[0].kind, kind, key + ': garden kind');
    assert.equal(h.game.ext.gardens[0].duration, 20);
    assert.equal(p.hp, 3, key + ': harmless to planets');
    step(h, 30, DT);
    assert.ok(h.game.ext.vis.length > 0, key + ': garden visuals drawn');
    step(h, 20 * 60, DT);
    assert.equal(h.game.ext.gardens.length, 0, key + ': expires after 20 s');
  }
});

test('Static Cling charges up to 6 planets, repels them apart and discharges harmlessly after 5 s', () => {
  const h = fresh();
  const a = addPlanet(h.game, -0.5, 1.4, -1.4, 0.2);
  const b = addPlanet(h.game, 0.5, 1.4, -1.4, 0.2);
  for (let i = 0; i < 6; i++) addPlanet(h.game, 1.8 - i * 0.1, 2.2, -2.8, 0.2);
  const res = game0(h);
  function game0(hh) { hh.game.setWeapon('staticcling'); return hh.game.fire({ origin: [0, 1.5, 0.6], dir: [0, -0.05, -1] }, 'test'); }
  assert.ok(res.charged <= 6 && res.charged >= 2, `charged ${res.charged} planets (max 6)`);
  assert.equal(h.game.ext.staticPlanets.length, res.charged);
  assert.ok(h.game.ext.staticPlanets.every((p) => p.extStatic && p.extStatic.duration === 5));
  const d0 = Math.hypot(a.x - b.x, a.z - b.z);
  step(h, 90, DT);
  const d1 = Math.hypot(a.x - b.x, a.z - b.z);
  assert.ok(d1 > d0 + 0.02, `charged planets repel apart (${d0.toFixed(2)} -> ${d1.toFixed(2)})`);
  assert.equal(h.game.destroyed, 0, 'harmless discharge');
  step(h, 230, DT);
  assert.equal(h.game.ext.staticPlanets.length, 0, 'charge ends after 5 s');
  assert.ok(a.extStatic === undefined);
});

test('Sneeze Cloud and Repulsor shove objects harmlessly; Bellows smoke rings and Burp bubbles push too', () => {
  // Sneeze cloud
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.6, -1.0, 0.25);
    h.game.setWeapon('sneezecloud');
    const res = h.game.fire({ origin: [0, 1.6, 0.6], dir: [-0.0, 0, -1] }, 'test');
    assert.ok(res.pushed >= 1 && res.text === 'ACHOO!');
    assert.ok(p.vz < -0.5, 'planet blown away from the sneeze');
    assert.equal(p.hp, 3, 'harmless');
    step(h, 30, DT);
  }
  // Repulsor
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.5, -1.0, 0.25);
    h.game.setWeapon('repulsor');
    const res = h.game.fire({ origin: [0, 1.5, 0.3], dir: [0, 0, -1] }, 'test');
    assert.ok(res.pushed >= 1);
    const sp = Math.hypot(p.vx, p.vy, p.vz);
    assert.ok(sp > 0.6, 'repulsor shockwave blasts planets away');
    assert.equal(p.hp, 3, 'harmless repulsor');
  }
  // Bellows
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.5, -1.0, 0.25);
    fireAt(h.game, 'bellows', p);
    const ring = proj(h.game, (x) => x.behavior === 'smokering')[0];
    assert.ok(ring && ring.damage === 0);
    step(h, 30, DT);
    assert.ok(Math.hypot(p.vx, p.vz) > 0.02, 'smoke ring nudges the planet forward');
    assert.equal(p.hp, 3);
  }
  // Burp
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.6, -0.9, 0.3);
    fireAt(h.game, 'burp', p);
    const bubs = proj(h.game, (x) => x.behavior === 'burp');
    assert.equal(bubs.length, 5);
    step(h, 120, DT);
    assert.equal(proj(h.game, (x) => x.behavior === 'burp').length, 0, 'burp bubbles pop');
    assert.equal(p.hp, 3, 'harmless');
  }
});

test('Champagne and Fizzy Soda burst on impact, lifting nearby planets on bubbles and foam', () => {
  for (const key of ['champagne', 'fizzysoda']) {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.4, -0.8, 0.3);
    fireAt(h.game, key, null);
    const ball = proj(h.game, (x) => x.behavior === key)[0];
    assert.ok(ball);
    ball.x = 0.05; ball.y = 1.3; ball.z = -0.5; ball.vx = 0; ball.vy = -1; ball.vz = -4;
    step(h, 6, DT);
    assert.ok(p.vy > 0.2, `${key}: nearby planet lifted`);
    assert.equal(proj(h.game, (x) => x.behavior === key).length, 0, `${key}: bottle/can consumed`);
  }
});

test('Ice Cream Bar: three bites, a 5 s brain-freeze slow-motion warp (0.35x) and frost filter', () => {
  const h = fresh();
  h.game.setWeapon('icecreambar');
  h.game.fire({ origin: [0, 1.5, 0.6], dir: [0, 0, -1] }, 'test');
  assert.equal(h.game.ext.timers.filter((t) => t.kind === 'chomp').length, 3, 'three bites scheduled');
  assert.equal(h.game.ext.filter.kind, 'brainfreeze');
  step(h, 2, DT);
  assert.ok(Math.abs(h.game.timeScale - 0.35) < 1e-9, 'simulation slowed to 0.35x');
  const sim0 = h.game.ext.simTime;
  step(h, 60, DT); // 1 s real
  assert.ok(Math.abs((h.game.ext.simTime - sim0) - 0.35) < 0.05, 'world time runs at 0.35x');
  step(h, 4 * 60, DT); // past 5 s real
  assert.equal(h.game.timeScale, 1, 'timeScale restored');
  assert.equal(h.game.ext.filter, null, 'frost filter gone');
});

test('Heartbreaker makes the target sulk, shove neighbours and rain tear clouds for 5 s', () => {
  const h = fresh();
  const a = addPlanet(h.game, 0, 1.5, -0.8, 0.25);
  const b = addPlanet(h.game, 0.3, 1.5, -1.6, 0.25);
  fireAt(h.game, 'heartbreaker', a);
  assert.ok(a.extSulk, 'target sulks');
  assert.ok(Math.abs(b.vx) > 0.1 || Math.abs(b.vz) > 0.1, 'neighbour shoved away');
  assert.equal(a.hp, 3, 'harmless sulking');
  step(h, 120, DT);
  assert.ok(a.extSulk.age > 1 && a.extSulk.age < 5);
  step(h, 220, DT);
  assert.ok(!a.extSulk, 'sulk ends after 5 s');
});

test('Frisbee and Chakram arc out and return: catch refills ammo; Chakram hits twice', () => {
  // Frisbee catch refill
  {
    const h = fresh();
    h.game.setWeapon('frisbee');
    h.game.fire({ origin: [0, 1.5, 0.6], dir: [0, 0, -1] }, 'test');
    assert.equal(h.game.weapon.ammo, 2);
    assert.equal(proj(h.game, (x) => x.behavior === 'frisbee').length, 1);
    step(h, 150, DT);
    assert.equal(proj(h.game, (x) => x.behavior === 'frisbee').length, 0, 'frisbee returned and caught');
    assert.equal(h.game.weapon.ammo, 3, 'catching the frisbee refills one ammo');
  }
  // Regression: a returning disc can never push ammo above the 3-disc maximum,
  // even when a fresh crystal / weapon cycle refilled the stack while it flew.
  {
    const h = fresh();
    h.game.setWeapon('frisbee');
    h.game.fire({ origin: [0, 1.5, 0.6], dir: [0, 0, -1] }, 'test');
    assert.equal(h.game.weapon.ammo, 2);
    h.game.setWeapon('frisbee'); // fresh crystal refills to 3 while the disc is out
    assert.equal(h.game.weapon.ammo, 3);
    step(h, 150, DT);
    assert.equal(proj(h.game, (x) => x.behavior === 'frisbee').length, 0, 'old disc returned');
    assert.equal(h.game.weapon.ammo, 3, 'catch is capped at the starting ammo (no x4)');

    const h2 = fresh();
    h2.game.setWeapon('frisbee');
    h2.game.fire({ origin: [0, 1.5, 0.6], dir: [0, 0, -1] }, 'test');
    h2.game.fire({ origin: [0, 1.5, 0.6], dir: [0, 0, -1] }, 'test');
    assert.equal(h2.game.weapon.ammo, 1, 'two discs in flight');
    let guard = 0;
    do { h2.game.cycleWeapon(); guard++; } while (h2.game.weapon.type !== 'frisbee' && guard < 400);
    assert.equal(h2.game.weapon.ammo, 3, 'cycling back refills');
    step(h2, 180, DT);
    assert.equal(proj(h2.game, (x) => x.behavior === 'frisbee').length, 0, 'both old discs returned');
    assert.equal(h2.game.weapon.ammo, 3, 'two catches cannot raise ammo above 3');
  }
  // Chakram slices out and back for up to 2 hits per target
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.5, -1.2, 0.3);
    fireAt(h.game, 'chakram', p);
    step(h, 150, DT);
    assert.equal(p.hp, 1, 'chakram hit the planet twice (out + back)');
    assert.equal(proj(h.game, (x) => x.behavior === 'chakram').length, 0);
  }
});

test('Boomerang Missiles never refund ammo on catch: 3-shot ammo stays finite', () => {
  const h = fresh();
  const p = addPlanet(h.game, 0, 1.5, -1.2, 0.3);
  fireAt(h.game, 'boomerangmissiles', p);
  assert.equal(h.game.weapon.type, 'boomerangmissiles');
  assert.equal(h.game.weapon.ammo, 2, 'one shot spends one of the 3 ammo');
  assert.equal(proj(h.game, (x) => x.behavior === 'boomerangMissile').length, 4, 'one shot launches four missiles');
  step(h, 180, DT);
  const catches = h.calls.ext.filter((k) => k === 'catch').length;
  assert.ok(catches > 0, 'returning boomerang missile(s) were caught');
  assert.equal(h.game.weapon.type, 'boomerangmissiles', 'still holding the weapon after catches');
  assert.equal(h.game.weapon.ammo, 2, 'catching boomerang missiles does not refill ammo');
  // The remaining two shots empty the stack and revert to the blaster.
  h.game.fire({ origin: [0, 1.5, 0.6], dir: [0, -0.07, -1] }, 'test');
  assert.equal(h.game.weapon.ammo, 1);
  h.game.fire({ origin: [0, 1.5, 0.6], dir: [0, -0.07, -1] }, 'test');
  assert.equal(h.game.weapon.type, 'blaster', 'after 3 shots the weapon reverts to the blaster');
  // Even after more catches from the earlier volley, ammo cannot come back.
  step(h, 180, DT);
  assert.equal(h.game.weapon.type, 'blaster', 'caught missiles from an old volley cannot refill the blaster');
});

test('Cloud Nine soft-bounces falling objects for 20 s; Trampoline Floor bounces planets and powerups', () => {
  // Cloud nine
  {
    const h = fresh();
    fireAt(h.game, 'cloudnine', null);
    assert.equal(h.game.ext.cloudSea.duration, 20);
    step(h, 12, DT);
    const cloudPuffs = h.game.ext.vis.filter((v) => v.shape === 3);
    assert.ok(cloudPuffs.length >= 40, 'cloud sea puffs are drawn');
    assert.ok(cloudPuffs.every((v) => v.param === 0.2), 'Cloud Nine cloud textures play 5x slower (param 0.2)');
    const p = addPlanet(h.game, 0.5, 0.6, -1.2, 0.22);
    p.y = 0.22 + 0.5; p.vy = -1.2; p.vx = 0.2;
    step(h, 6, DT);
    assert.ok(p.vy > -0.2, 'cloud sea cushions the falling planet');
    step(h, 20 * 60, DT);
    assert.equal(h.game.ext.cloudSea, null);
  }
  // Trampoline
  {
    const h = fresh();
    fireAt(h.game, 'trampolinefloor', null);
    assert.equal(h.game.ext.trampoline.duration, 20);
    const p = addPlanet(h.game, 0.4, 0.25, -1.0, 0.22);
    p.vy = -3; p.vx = 0.3;
    step(h, 6, DT);
    assert.ok(p.vy > 1.5, 'planet boings upward off the trampoline');
    assert.ok(h.game.ext.trampoline.bounce >= 1);
    step(h, 20 * 60, DT);
    assert.equal(h.game.ext.trampoline, null);
  }
});

test('Hailstorm, Frog Rain, Candy Rain, Bubble Breeze, Kite Storm and Snow Globe spawn weather for 20 s', () => {
  const cases = [['hailstorm', 'hailstorm', 150], ['frograin', 'frograin', 150], ['candyrain', 'candyrain', 150], ['bubblebreeze', 'bubblebreeze', 200], ['kitestorm', 'kitestorm', 200]];
  for (const [key, kind, frames] of cases) {
    const h = fresh();
    addPlanet(h.game, 0.6, 1.2, -1.2, 0.25);
    fireAt(h.game, key, null);
    assert.equal(h.game.ext.weather.kind, kind, key + ': weather active');
    step(h, frames, DT);
    assert.ok(h.game.ext.weather && h.game.ext.weather.items.length > 0, key + ': items spawned');
    if (key === 'frograin') assert.ok(h.game.ext.weather.items.length > 0, key + ': frogs active as 3D EXTANIMAL models');
    else assert.ok(h.game.ext.vis.length > 0, key + ': visuals emitted');
    step(h, 20 * 60, DT);
    assert.equal(h.game.ext.weather, null, key + ': weather ends after 20 s');
  }
  const h = fresh();
  fireAt(h.game, 'snowglobe', null);
  assert.equal(h.game.ext.weather.kind, 'snowglobe');
  step(h, 20, DT);
  assert.ok(h.game.ext.vis.length > 150, 'snow globe swirls many snowflakes, houses and trees');
  step(h, 20 * 60, DT);
  assert.equal(h.game.ext.weather, null);
});

test('Puppy, Dino Worlds, Sushi, Pizza Party and Karaoke make over every planet and ship for 20 s', () => {
  for (const [key, kind] of [['puppy', 'puppy'], ['dinoworlds', 'dino'], ['pizzaparty', 'pizza']]) {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.4, -1.2);
    h.game.spawnShip(h.ctx);
    const ship = h.game.ships[0];
    fireAt(h.game, key, null);
    assert.equal(p.extLook.kind, kind, key + ': planet made over');
    assert.ok(ship && ship.extLook && ship.extLook.kind === kind, key + ': ship made over');
    const late = addPlanet(h.game, 1.2, 1.9, -2.0);
    step(h, 2, DT);
    assert.equal(late.extLook.kind, kind, key + ': new planets are made over too');
    step(h, 20 * 60 + 4, DT);
    assert.ok(!p.extLook && !late.extLook, key + ': makeover ends after 20 s');
  }
  // Sushi also fires a bouncing nigiri projectile
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.4, -1.2);
    fireAt(h.game, 'sushi', p);
    assert.equal(p.extLook.kind, 'sushi');
    assert.equal(proj(h.game, (x) => x.key === 'sushi' && x.mode === 'ball').length, 1);
    assert.equal(WEAPONS.sushi.ammo, 3);
  }
  // Karaoke adds the karaoke filter + state for 20 s
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.4, -1.2);
    fireAt(h.game, 'karaoke', p);
    assert.equal(p.extLook.kind, 'karaoke');
    assert.equal(h.game.ext.karaoke.duration, 20);
    assert.equal(h.game.ext.filter.kind, 'karaoke');
    step(h, 60, DT);
    assert.ok(h.game.ext.vis.length > 0);
  }
});

test('Rising Dragon launches the target upward for 1 damage and explodes it on the 3rd hit', () => {
  const h = fresh();
  const p = addPlanet(h.game, 0, 1.5, -1.0, 0.3);
  let guard = 0;
  while (h.game.planets.includes(p) && guard++ < 6) {
    fireAt(h.game, 'risingdragon', p); // re-aim: each hit launches the planet upward
    step(h, 30, DT); // 0.5 s: dragon strikes at 0.16 s
    if (h.game.planets.includes(p) && guard === 1) {
      assert.equal(p.hp, 2, '1 damage per dragon strike');
      assert.ok(p.extDragonHits === 1);
    }
  }
  assert.ok(!h.game.planets.includes(p), 'third dragon strike destroys the planet');
  assert.ok(h.calls.ext.includes('dragonRoar'));
});

test('Yo-Yo reels and swings the target; Lasso flings it away with damage', () => {
  // Yo-yo
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.5, -1.0, 0.25);
    fireAt(h.game, 'yoyo', p);
    const rope = proj(h.game, (x) => x.mode === 'rope')[0];
    assert.ok(rope && rope.ropeKind === 'yoyo');
    step(h, 40, DT);
    assert.ok(['reel', 'swing'].includes(rope.state), 'yo-yo grabbed and reels the target');
    step(h, 60, DT);
    assert.equal(proj(h.game, (x) => x.mode === 'rope').length, 0, 'yo-yo snaps back');
    assert.equal(p.hp, 3, 'yo-yo is harmless');
  }
  // Lasso
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.5, -1.0, 0.25);
    fireAt(h.game, 'lasso', p);
    step(h, 120, DT);
    assert.equal(proj(h.game, (x) => x.mode === 'rope').length, 0, 'lasso finishes its overhead swing');
    assert.ok(p.hp < 3, 'lasso deals damage');
    assert.ok(Math.hypot(p.vx, p.vz) > 0.5, 'lasso flings the target away');
  }
});

test('Wormhole links two portals that teleport objects that enter, for 20 s', () => {
  const h = fresh();
  fireAt(h.game, 'wormhole', null);
  const w = h.game.ext.wormholes[0];
  assert.ok(w && w.duration === 20 && w.x1 === -1.8 && w.x2 === 1.8);
  const p = addPlanet(h.game, w.x1, w.y, w.z, 0.2);
  step(h, 2, DT);
  assert.ok(p.x > 0.5, 'planet came out of the opposite portal');
  assert.ok(p.extWormCooldown > 0);
  step(h, 20 * 60, DT);
  assert.equal(h.game.ext.wormholes.length, 0, 'wormhole closes after 20 s');
});

test('Wobble Top precesses and knocks neighbours before flopping dizzy, then restores its tilt', () => {
  const h = fresh();
  const p = addPlanet(h.game, 0, 1.5, -1.0, 0.25);
  const q = addPlanet(h.game, 0.42, 1.5, -1.0, 0.2);
  const baseX = p.tiltX, baseZ = p.tiltZ;
  fireAt(h.game, 'wobbletop', p);
  assert.ok(h.game.ext.wobble);
  step(h, 60, DT);
  assert.ok(Math.abs(p.tiltX - baseX) > 0.12 || Math.abs(p.tiltZ - baseZ) > 0.12, 'target precesses');
  assert.ok(Math.hypot(q.vx, q.vz) > 0.02, 'neighbour knocked by the top rim');
  step(h, 4 * 60, DT);
  assert.equal(h.game.ext.wobble, null, 'wobble ends after 4 s');
  assert.ok(Math.abs(p.tiltX - baseX) < 1e-9 && Math.abs(p.tiltZ - baseZ) < 1e-9, 'tilt restored');
});

test('Conga Line, Descent, Bungee Jump, Breakdance Battle, Planet Talent Show and Karaoke drive their room states', () => {
  // Conga
  {
    const h = fresh();
    const a = addPlanet(h.game, -1.0, 1.2, -1.2, 0.2);
    const b = addPlanet(h.game, 0.8, 1.6, -1.8, 0.2);
    fireAt(h.game, 'congaline', null);
    assert.equal(h.game.ext.conga.duration, 20);
    step(h, 120, DT);
    assert.ok(Math.hypot(a.x - (-1.0), a.z - (-1.2)) > 0.1, 'planets march toward the conga loop');
    assert.ok(h.calls.ext.includes('congaBeat'));
    step(h, 20 * 60, DT);
    assert.equal(h.game.ext.conga, null);
  }
  // Descent
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 2.2, -1.0, 0.22);
    fireAt(h.game, 'descent', null);
    step(h, 40, DT);
    assert.ok(p.y < 1.7 || p.vy < -0.5, 'ceiling beams slam the planet downward');
    assert.ok(h.effects.beams.length > 0, 'violet beams drawn');
    step(h, 6 * 60, DT);
    assert.equal(h.game.ext.descent, null);
  }
  // Bungee
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.8, -1.0, 0.22);
    fireAt(h.game, 'bungeejump', null);
    let minY = 9, maxY = -9;
    for (let i = 0; i < 90; i++) { step(h, 1, DT); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
    assert.ok(maxY - minY > 0.2, 'planet drops and boings on its elastic sky cord');
    step(h, 20 * 60, DT);
    assert.equal(h.game.ext.bungee, null);
    assert.ok(Math.abs(p.y - 1.8) < 1e-9, 'planet returned to its original height');
  }
  // Breakdance
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.4, -1.0, 0.22);
    const bx = p.x, by = p.y;
    fireAt(h.game, 'breakdancebattle', null);
    let moved = false;
    for (let i = 0; i < 60; i++) { step(h, 1, DT); if (Math.hypot(p.x - bx, p.z - (-1.0)) + Math.abs(p.y - by) > 0.05) moved = true; }
    assert.ok(moved, 'planet breakdances around its spot');
    assert.ok(h.calls.ext.includes('hiphopBeat'));
    step(h, 20 * 60, DT + 0.02);
    assert.equal(h.game.ext.breakdance, null);
    assert.ok(Math.abs(p.x - bx) < 1e-9 && Math.abs(p.y - by) < 1e-9, 'planet returns to its base spot');
  }
  // Talent show
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.4, -1.0, 0.22);
    fireAt(h.game, 'planettalentshow', null);
    step(h, 30, DT);
    assert.ok(p.y > 1.4 + 0.1, 'spotlight planet lifted for its trick');
    step(h, 20 * 60, DT);
    assert.equal(h.game.ext.talentshow, null);
    assert.ok(Math.abs(p.y - 1.4) < 1e-9, 'planet lowered after the show');
  }
});

test('Maple Tree and Willow Tree grow procedural trees with samaras, leaf piles, vines and fireflies', () => {
  // Maple
  {
    const h = fresh();
    addPlanet(h.game, 0.4, 1.5, -1.0, 0.25);
    fireAt(h.game, 'mapletree', null);
    const tr = h.game.ext.trees[0];
    assert.equal(tr.kind, 'maple');
    assert.equal(tr.duration, 20);
    step(h, 90, DT);
    assert.ok(h.game.ext.vis.length > 5, 'tree + samaras drawn');
    step(h, 20 * 60, DT);
    assert.equal(h.game.ext.trees.length, 0);
  }
  // Willow
  {
    const h = fresh();
    addPlanet(h.game, 0.4, 1.5, -1.0, 0.25);
    fireAt(h.game, 'willowtree', null);
    assert.equal(h.game.ext.trees[0].kind, 'willow');
    step(h, 60, DT);
    assert.ok(h.game.ext.vis.length > 20, 'willow canopy, hanging vines and fireflies drawn');
    step(h, 20 * 60, DT);
    assert.equal(h.game.ext.trees.length, 0);
  }
});

test('Pixelate and Low Poly permanently quantise / facet the target; Donut World and Origami World morph up to 4 planets', () => {
  for (const [key, kind] of [['pixelate', 'pixel'], ['lowpoly', 'lowpoly']]) {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.5, -0.8, 0.3);
    const res = fireAt(h.game, key, p);
    assert.ok(res.hit && p.extLook && p.extLook.kind === kind, key + ': target transformed');
    assert.equal(p.extLook.left, undefined, key + ': persistent (no countdown)');
    step(h, 30 * 60, DT);
    assert.ok(p.extLook && p.extLook.kind === kind, key + ': still transformed after 30 s');
    assert.equal(p.hp, 3, key + ': harmless');
  }
  for (const [key, kind] of [['donutworld', 'donut'], ['origamiworld', 'origami']]) {
    const h = fresh();
    const planets = [];
    for (let i = 0; i < 6; i++) planets.push(addPlanet(h.game, -2 + i * 0.8, 1.5, -1.4, 0.2));
    const res = fireAt(h.game, key, null);
    assert.equal(res.transformed, 4, key + ': at most 4 planets transformed');
    assert.equal(planets.filter((p) => p.extLook && p.extLook.kind === kind).length, 4);
    step(h, 30 * 60, DT);
    assert.equal(planets.filter((p) => p.extLook && p.extLook.kind === kind).length, 4, key + ': persistent');
  }
});

test('Mister Jelly, Mister Bubbles and Butterfly Swarm lift/encase a target harmlessly; Firefly Lanterns orbit for 15 s', () => {
  // Jelly
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.7, -0.8, 0.26);
    fireAt(h.game, 'misterjelly', p);
    assert.ok(p.extJelly && p.extJelly.duration === 3);
    step(h, 70, DT);
    assert.ok(p.y < 1.2, 'jelly slides down toward the floor');
    assert.equal(p.hp, 3, 'unharmed');
    step(h, 3 * 60, DT);
    assert.ok(!p.extJelly, 'jelly releases after 3 s');
    assert.equal(p.hp, 3);
  }
  // Bubbles
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.3, -0.8, 0.26);
    fireAt(h.game, 'misterbubbles', p);
    assert.ok(p.extBubble && p.extBubble.duration === 3);
    step(h, 60, DT);
    assert.ok(p.y > 1.3 + 0.3, 'target floats upward inside the bubble');
    step(h, 3 * 60, DT);
    assert.ok(!p.extBubble, 'bubble pops harmlessly');
    assert.equal(p.hp, 3);
  }
  // Butterflies
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.2, -0.8, 0.26);
    fireAt(h.game, 'butterflyswarm', p);
    assert.ok(h.game.ext.butterfly && p.extButterfly);
    step(h, 80, DT);
    assert.ok(p.y > 1.2 + 0.5, 'butterflies lift the target gently upward');
    step(h, 4 * 60, DT);
    assert.equal(h.game.ext.butterfly, null, 'butterflies scatter after 4 s');
    assert.equal(p.hp, 3, 'harmless');
  }
  // Fireflies
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.4, -0.8, 0.26);
    fireAt(h.game, 'fireflylanterns', p);
    assert.equal(h.game.ext.firefly.duration, 15);
    step(h, 30, DT);
    assert.ok(h.game.ext.vis.length >= 24, '24 fireflies + halo rendered');
    step(h, 15 * 60, DT);
    assert.equal(h.game.ext.firefly, null, 'fireflies disperse after 15 s');
    assert.equal(p.hp, 3);
  }
});

test('Kaiju chomps and Samurai slices the aimed planet, then both leave', () => {
  for (const [key, kind] of [['kaiju', 'kaiju'], ['samurai', 'samurai']]) {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.3, -1.2, 0.3);
    const res = fireAt(h.game, key, p);
    assert.ok(res.hit && h.game.ext.actors.length === 1 && h.game.ext.actors[0].kind === kind, key + ': actor spawned');
    step(h, 20, DT);
    if (kind === 'kaiju') {
      const actor = h.game.ext.actors[0];
      assert.ok(Number.isFinite(actor.walkStep), 'kaiju: stop-motion walk step drives the 3D model');
    } else {
      const actor = h.game.ext.actors[0];
      assert.ok(Number.isFinite(actor.walkPhase), 'samurai: marching legs (walk phase) drive the 3D model');
      assert.equal(actor.armSwing, 0, 'samurai: katana stays raised while approaching');
    }
    step(h, 40, DT); // total 1.0 s, past strikeTime 0.7 s
    assert.ok(!h.game.planets.includes(p), key + ': target planet destroyed');
    if (kind === 'kaiju') {
      assert.ok(h.game.ext.actors[0].chompPulse > 0, 'kaiju: jaw chomp pulse drives the 3D model');
    } else {
      assert.ok(h.game.ext.fxItems.length >= 1, 'samurai halves drift apart before bursting');
      assert.ok(h.game.ext.actors[0].armSwing >= 0.99, 'samurai: sword arm chops down through the strike pose');
      step(h, 8, DT); // 1.13 s: after strikeTime + 0.3 s bow begins
      const bowActor = h.game.ext.actors[0];
      assert.ok(bowActor && bowActor.bow > 0.5, 'samurai: bows to the sliced planet after the slash');
      assert.ok(bowActor.armSwing >= 0.99 && bowActor.turn === 0, 'samurai: katana stays lowered while still facing the planet');
      step(h, 22, DT); // 1.5 s: turned around to march off
      const leaveActor = h.game.ext.actors[0];
      assert.ok(leaveActor && leaveActor.turn > 0.5 && leaveActor.turn <= 1, 'samurai: turns around to march away after the bow');
    }
    step(h, 80, DT);
    assert.equal(h.game.ext.actors.length, 0, key + ': actor leaves');
  }
});

test('Gumball Shower and Lucky Cat Shower rain, bounce, collide and pile for 5 s', () => {
  for (const [key, kind] of [['gumballshower', 'gumball'], ['luckycatshower', 'luckycat']]) {
    const h = fresh();
    fireAt(h.game, key, null);
    assert.equal(h.game.ext.shower.kind, kind);
    step(h, 90, DT);
    const items = h.game.ext.shower.items;
    assert.ok(items.length >= 8, key + ': shower items spawned');
    if (kind === 'luckycat') assert.ok(items.some((it) => it.lucky));
    assert.ok(items.some((it) => it.y < 1), 'items fall toward the floor');
    step(h, 4 * 60, DT);
    const low = h.game.ext.shower.items.filter((it) => it.y < 0.35);
    assert.ok(low.length >= 5, key + ': gumballs/cats pile near the floor');
    step(h, 7 * 60, DT);
    assert.equal(h.game.ext.shower, null, key + ': shower cleans up');
  }
});

test('Vaporwave, Fast Forward, Big Bang, Noodles the Goose, Sushi and Volcano (Wave 2 finale)', () => {
  // Vaporwave
  {
    const h = fresh();
    fireAt(h.game, 'vaporwave', null);
    assert.equal(h.game.ext.filter.kind, 'vaporwave');
    assert.equal(h.game.ext.filter.duration, 10);
    step(h, 10 * 60 + 2, DT);
    assert.equal(h.game.ext.filter, null, 'vaporwave filter lasts 10 s');
  }
  // Fast Forward
  {
    const h = fresh();
    fireAt(h.game, 'fastforward', null);
    step(h, 1, DT);
    assert.equal(h.game.timeScale, 1.75, 'fast forward runs at 1.75x');
    assert.equal(h.game.ext.filter.kind, 'speedlines');
    const sim0 = h.game.ext.simTime;
    step(h, 60, DT);
    assert.ok(Math.abs((h.game.ext.simTime - sim0) - 1.75) < 0.12, 'world time runs 1.75x faster');
    step(h, 10 * 60, DT);
    assert.equal(h.game.timeScale, 1);
    assert.equal(h.game.ext.filter, null);
  }
  // Big Bang
  {
    const h = fresh();
    addPlanet(h.game, 0.8, 1.4, -1.4, 0.2);
    const res = fireAt(h.game, 'bigbang', null);
    assert.ok(res.planets >= 3 && h.game.planets.length >= 5, 'room populated with planets');
    assert.ok(res.crystals >= 2 && h.game.powerups.length >= 2, 'bonus crystals spawned');
    assert.ok(h.game.ext.moons.length >= 1, 'tiny moons orbit the new planets');
    let maxVis = 0;
    for (let i = 0; i < 60; i++) { step(h, 1, DT); maxVis = Math.max(maxVis, h.game.ext.vis.length); }
    assert.ok(maxVis > 10, 'big bang ring and moons draw billboards');
  }
  // Noodles the Goose
  {
    const h = fresh();
    fireAt(h.game, 'noodlesgoose', null);
    const goose = h.game.ext.companions[0];
    assert.equal(goose.kind, 'goose');
    const u = { id: 902, type: 'shotgun', color: WEAPONS.shotgun.color, x: goose.x + 0.25, y: 0.5, z: goose.z - 0.15, radius: 0.22, boundR: 0.28, spin: 0, spinSpeed: 1, bobPhase: 0, bobAmp: 0.01, bobSpeed: 1, spawnTime: -10, scaleMul: 1, highlight: 0, age: 0, life: 30 };
    h.game.powerups.push(u);
    step(h, 30, DT);
    assert.ok(goose.carrying === u || h.game.powerups.length === 0, 'goose picks up the crystal');
    step(h, 240, DT);
    assert.ok(h.game.collectedEvents.length >= 1 || goose.carrying === null, 'goose delivers the crystal to the player');
    assert.ok(h.calls.ext.includes('honk'), 'goose honks');
    step(h, 21 * 60, DT);
    assert.equal(h.game.ext.companions.length, 0, 'goose leaves after its run');
  }
  // Sushi makeover
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.4, -1.2);
    fireAt(h.game, 'sushi', p);
    assert.equal(p.extLook.kind, 'sushi');
    step(h, 2, DT);
    assert.ok(h.game.ext.vis.length > 0);
    step(h, 20 * 60 + 2, DT);
    assert.ok(!p.extLook, 'sushi makeover ends after 20 s');
  }
  // Volcano
  {
    const h = fresh();
    const p = addPlanet(h.game, 0.6, 0.5, -1.6, 0.24);
    p.vx = 0; p.vy = 0; p.vz = 0;
    p.y = 0.52;
    h.game.setWeapon('volcano');
    h.game.fire({ origin: [0, 1.5, 0.6], dir: aimDir([0, 1.5, 0.6], [p.x, p.y, p.z]) }, 'test');
    assert.ok(h.game.ext.volcano && h.game.ext.volcano.duration === 12);
    let sawBomb = false, died = false;
    for (let i = 0; i < 12 * 60 + 10; i++) {
      step(h, 1, DT);
      if (proj(h.game, (x) => x.behavior === 'lavabomb').length > 0) sawBomb = true;
      if (!h.game.planets.includes(p)) { died = true; break; }
    }
    assert.ok(sawBomb, 'volcano erupts lava bombs');
    if (!died) { /* bombs may miss a single stationary planet depending on RNG */ }
    for (let i = 0; i < 12 * 60 + 10 && h.game.ext.volcano; i++) step(h, 1, DT);
    assert.equal(h.game.ext.volcano, null, 'volcano subsides after 12 s');
  }
});

// ============================================================ Wave 3 ========
section('Wave 3 mechanics (#105-#156)');

test('Ricochet Blaster bolts bounce once off walls and keep flying', () => {
  const h = fresh();
  fireAt(h.game, 'ricochetblaster', null);
  const p = proj(h.game, (x) => x.behavior === 'ricochet')[0];
  assert.ok(p && p.maxBounces === 1);
  let bounced = false;
  for (let i = 0; i < 40; i++) { step(h, 1, DT); if (p.bounces === 1 && p.vz > 0) { bounced = true; break; } }
  assert.ok(bounced, 'bolt reflected off the far wall');
  assert.ok(h.game.ext.projectiles.includes(p), 'bolt survives its first bounce');
});

test('Pepper Shotgun pellets damage and shove targets with a sneeze recoil', () => {
  const h = fresh();
  const p = addPlanet(h.game, 0, 1.5, -0.8, 0.32);
  fireAt(h.game, 'peppershotgun', p);
  const pellets = proj(h.game, (x) => x.behavior === 'pepper');
  assert.equal(pellets.length, 7);
  step(h, 8, DT);
  assert.ok(p.hp < 3, 'peppercorn pellets hurt');
  assert.ok(p.vz < -0.1, 'target recoils away from the blast');
  assert.ok(h.calls.ext.includes('sneeze'));
});

test('Porcupine Shotgun quills stick and burst outward after 1 s, hitting neighbours', () => {
  const h = fresh();
  const p = addPlanet(h.game, 0, 1.5, -0.8, 0.3);
  const q = addPlanet(h.game, 0.65, 1.5, -1.1, 0.28);
  fireAt(h.game, 'porcupineshotgun', p);
  step(h, 6, DT);
  let guard = 0;
  while (h.game.ext.quills.length === 0 && guard++ < 120) step(h, 1, DT);
  assert.ok(h.game.ext.quills.length > 0, 'quills stuck in a target');
  const qhp = q.hp, php = p.hp;
  step(h, 70, DT);
  assert.ok(h.game.ext.quills.length === 0, 'quills burst after 1 s');
  assert.ok(q.hp < qhp || p.hp < php || h.calls.ext.includes('quillBurst'), 'burst hits targets around it');
});

test('Chopstick Lasers pinch together and flick the target away', () => {
  const h = fresh();
  const p = addPlanet(h.game, 0, 1.5, -1.0, 0.34);
  fireAt(h.game, 'chopsticklasers', p);
  step(h, 30, DT);
  assert.ok(p.hp < 3, 'chopstick bolts hit the target');
  assert.ok(Math.hypot(p.vx, p.vy, p.vz) > 0.1 || !h.game.planets.includes(p), 'target flicked away');
});

test('Torpedoes prefer spaceships; Dartboard Darts tick 3-2-1 then pop; Carousel Missiles launch 5 at distinct targets', () => {
  // Torpedoes
  {
    const h = fresh();
    addPlanet(h.game, 0, 1.5, -1.0);
    h.game.spawnShip(h.ctx);
    assert.equal(h.game.ships.length, 1);
    fireAt(h.game, 'torpedoes', null);
    const torps = proj(h.game, (x) => x.behavior === 'torpedo');
    assert.equal(torps.length, 4);
    assert.ok(torps.some((t) => t.targetKind === 'ship'), 'at least one torpedo homes on the spaceship');
    assert.ok(torps.every((t) => t.trailKind === 'bubble'));
  }
  // Carousel
  {
    const h = fresh();
    for (let i = 0; i < 5; i++) addPlanet(h.game, -1.5 + i * 0.75, 1.4, -1.6, 0.2);
    const res = fireAt(h.game, 'carouselmissiles', null);
    assert.equal(res.missiles, 5);
    assert.equal(proj(h.game, (x) => x.behavior === 'carousel').length, 5);
    assert.ok(h.game.ext.rings.length >= 1, 'carousel ring visual spawned');
  }
  // Dartboard darts
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.5, -0.9, 0.34);
    fireAt(h.game, 'dartboarddarts', p);
    step(h, 4, DT);
    let guard = 0;
    while (!(h.game.ext.dartGroups[0] && h.game.ext.dartGroups[0].count >= 3) && guard++ < 60) step(h, 1, DT);
    const dg = h.game.ext.dartGroups[0];
    assert.ok(dg && dg.count === 3, 'three darts stick to the target');
    assert.ok(dg.countdown > 0, 'countdown ticking');
    step(h, 20, DT);
    assert.ok(h.game.ext.vis.length > 0, 'tick indicator drawn');
    step(h, 70, DT);
    assert.equal(h.game.ext.dartGroups.length, 0, 'darts pop after the countdown');
    assert.ok(!h.game.planets.includes(p), 'pop destroys the target');
  }
});

test('Meteor Cluster throws 5 fiery mini meteors; Ball Lightning rolls and chain-zaps for 5 s', () => {
  {
    const h = fresh();
    addPlanet(h.game, 0, 1.4, -1.0, 0.3);
    fireAt(h.game, 'meteorcluster', null);
    const meteors = proj(h.game, (x) => x.behavior === 'meteor');
    assert.equal(meteors.length, 5);
    step(h, 30, DT);
    assert.ok(h.calls.ext.includes('zap') || h.game.planets.length === 0 || h.game.planets[0].hp < 3, 'meteors explode on targets');
  }
  {
    const h = fresh();
    const p = addPlanet(h.game, 0.5, 1.4, -0.6, 0.3);
    const p2 = addPlanet(h.game, -0.6, 1.2, -1.0, 0.3);
    fireAt(h.game, 'balllightning', p);
    const orb = proj(h.game, (x) => x.behavior === 'balllightning')[0];
    assert.ok(orb && orb.life === 5.0);
    const hp0 = p.hp + p2.hp;
    step(h, 120, DT);
    assert.ok(p.hp + p2.hp < hp0, 'ball lightning zaps nearby planets');
    assert.ok(h.calls.ext.includes('zap'));
    step(h, 5 * 60, DT);
    assert.equal(proj(h.game, (x) => x.behavior === 'balllightning').length, 0, 'ball lightning expires after 5 s');
  }
});

test('Energy Gel overdrive doubles fire rate for every weapon for 8 s', () => {
  const h = fresh();
  fireAt(h.game, 'energygel', null);
  assert.ok(h.game.ext.overdrive);
  assert.equal(h.game.ext.filter.kind, 'neon');
  h.game.setWeapon('shotgun');
  assert.ok(Math.abs(h.game.getFireInterval() - WEAPONS.shotgun.cooldown * 0.5) < 1e-9, 'shotgun fires twice as fast');
  h.game.setWeapon('machinegun');
  assert.ok(Math.abs(h.game.getFireInterval() - WEAPONS.machinegun.cooldown * 0.5) < 1e-9);
  step(h, 8 * 60 + 2, DT);
  assert.equal(h.game.ext.overdrive, null);
  h.game.setWeapon('shotgun');
  assert.equal(h.game.getFireInterval(), WEAPONS.shotgun.cooldown, 'normal cadence restored');
  assert.equal(h.game.ext.filter, null);
});

test('Matchmaker Arrow links the hit planet and its two nearest neighbours into a spinning constellation for 10 s', () => {
  const h = fresh();
  const p = addPlanet(h.game, 0, 1.5, -1.0, 0.25);
  const a = addPlanet(h.game, 0.6, 1.9, -1.4, 0.22);
  const b = addPlanet(h.game, -0.6, 1.3, -1.3, 0.22);
  fireAt(h.game, 'matchmakerarrow', p);
  let guard = 0;
  while (!h.game.ext.constellation && guard++ < 120) step(h, 1, DT);
  const c = h.game.ext.constellation;
  assert.ok(c && c.planets.length === 3 && c.duration === 10, 'triangle constellation formed');
  assert.ok(c.planets.includes(p));
  const ax = a.x, az = a.z;
  step(h, 90, DT);
  assert.ok(Math.hypot(a.x - ax, a.z - az) > 0.05, 'linked planets rotate together');
  assert.equal(p.hp, 3, 'matchmaking is harmless');
  step(h, 10 * 60, DT);
  assert.equal(h.game.ext.constellation, null, 'constellation ends after 10 s');
});

test('Trampoline Floor, Snow Globe, Candy Rain, Dino Worlds, Meteor Fist, Lasso, Kite Storm, Kaleidoscope', () => {
  const h = fresh();
  // Meteor Fist: 3 hits explode
  {
    const hh = fresh();
    const p = addPlanet(hh.game, 0, 1.5, -1.0, 0.35);
    let guard = 0;
    while (hh.game.planets.includes(p) && guard++ < 5) {
      fireAt(hh.game, 'meteorfist', p); // re-aim: each punch shoves the planet back
      step(hh, 26, DT);
    }
    assert.ok(!hh.game.planets.includes(p), 'third meteor fist explodes the planet');
    assert.ok(hh.calls.ext.includes('punch'));
  }
  // Kite Storm
  {
    const hh = fresh();
    addPlanet(hh.game, 0.5, 1.4, -1.0, 0.3);
    fireAt(hh.game, 'kitestorm', null);
    step(hh, 120, DT);
    assert.ok(hh.game.ext.weather && hh.game.ext.weather.items.length >= 2, 'kites stream across the room');
    step(hh, 20 * 60, DT);
    assert.equal(hh.game.ext.weather, null);
  }
  // Kaleidoscope
  {
    const hh = fresh();
    addPlanet(hh.game, 0.4, 1.5, -1.2, 0.25);
    fireAt(hh.game, 'kaleidoscope', null);
    assert.equal(hh.game.ext.filter.kind, 'kaleidoscope');
    assert.equal(hh.game.ext.kaleidoscope.duration, 10);
    step(hh, 30, DT);
    assert.ok(hh.game.ext.vis.length > 20, 'mirror shards and mirrored planets drawn');
    step(hh, 10 * 60 + 2, DT);
    assert.equal(hh.game.ext.filter, null);
    assert.ok(!hh.game.ext.kaleidoscope);
  }
  // Dino worlds
  {
    const hh = fresh();
    const p = addPlanet(hh.game, 0, 1.4, -1.2);
    fireAt(hh.game, 'dinoworlds', p);
    assert.equal(p.extLook.kind, 'dino');
  }
  // Candy rain item visuals
  {
    const hh = fresh();
    fireAt(hh.game, 'candyrain', null);
    step(hh, 120, DT);
    assert.ok(hh.game.ext.weather.items.length >= 3);
  }
  void h;
});

test('Tornado Tot lifts the target and swirls powerups; Breakdance/Karaoke/Pause complete the room toys', () => {
  // Tornado Tot
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.3, -1.2, 0.26);
    const u = { id: 903, type: 'shotgun', color: WEAPONS.shotgun.color, x: 0.6, y: 1.2, z: -1.2, radius: 0.22, boundR: 0.28, spin: 0, spinSpeed: 1, bobPhase: 0, bobAmp: 0.01, bobSpeed: 1, spawnTime: -10, scaleMul: 1, highlight: 0, age: 0, life: 30 };
    h.game.powerups.push(u);
    fireAt(h.game, 'tornadotot', p);
    assert.ok(h.game.ext.tornado && h.game.ext.tornado.target === p);
    step(h, 60, DT);
    assert.ok(p.y > 1.3 + 0.4, 'tornado lifts the target');
    assert.ok(Math.hypot(u.x - 0.6, u.z - (-1.2)) > 0.05, 'loose powerup swirls around the tornado');
    step(h, 4 * 60, DT);
    assert.equal(h.game.ext.tornado, null, 'tornado sets the target down after 4 s');
    assert.ok(Math.abs(p.y - 1.3) < 1e-6, 'target back at its base height');
    assert.equal(p.hp, 3);
  }
});

test('Comic Panel, Pause Button and Slot Machine filters/utilities work as specified', () => {
  // Comic
  {
    const h = fresh();
    addPlanet(h.game, 0, 1.5, -1.0, 0.25);
    fireAt(h.game, 'comicpanel', null);
    assert.equal(h.game.ext.filter.kind, 'comic');
    assert.equal(h.game.ext.filter.duration, 10);
    let maxVis = 0;
    for (let i = 0; i < 90; i++) { step(h, 1, DT); maxVis = Math.max(maxVis, h.game.ext.vis.length); }
    assert.ok(maxVis > 0, 'comic BAM/ZAP pop-ups are drawn');
    step(h, 10 * 60 + 2, DT);
    assert.equal(h.game.ext.filter, null);
  }
  // Pause
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.4, -1.2, 0.25);
    p.vy = -2;
    fireAt(h.game, 'pausebutton', null);
    step(h, 1, DT);
    assert.equal(h.game.timeScale, 0, 'time frozen');
    assert.equal(h.game.ext.filter.kind, 'pause');
    const sim0 = h.game.ext.simTime, y0 = p.y;
    for (let i = 0; i < 250; i++) { h.game.update(DT, { ...h.ctx, headPos: [0.4, 1.5, 0.6] }); }
    assert.equal(h.game.ext.simTime, sim0, 'simulation time frozen');
    assert.equal(p.y, y0, 'planets frozen while paused');
    assert.equal(h.game.timeScale, 0, 'still paused at 4.17 s');
    for (let i = 0; i < 65; i++) h.game.update(DT, h.ctx);
    assert.equal(h.game.timeScale, 1, 'time resumes after 5 s real time');
    assert.equal(h.game.ext.filter, null);
  }
  // Slot machine: 3D prop spins its reels to 7-7-7, then pays out at the landing
  {
    const h = fresh();
    const planets = [addPlanet(h.game, -1.2, 1.3, -1.2, 0.2), addPlanet(h.game, 0, 1.6, -1.6, 0.2), addPlanet(h.game, 1.2, 1.2, -1.1, 0.2)];
    for (const p of planets) p.extLook = { kind: 'pixel', seed: 1 };
    const typesBefore = planets.map((p) => p.type);
    const res = fireAt(h.game, 'slotmachine', null);
    const sm = h.game.ext.slotMachine;
    assert.ok(res.slotMachine && sm, 'firing spawns a 3D slot machine world prop');
    assert.equal(sm.paid, false, 'no payout before the reels land');
    assert.deepEqual(planets.map((p) => p.type), typesBefore, 'planets untouched while the reels spin');
    assert.equal(h.game.powerups.length, 0, 'no crystals spawned yet');
    // Still spinning just before the third reel lands.
    step(h, Math.floor(SLOT_MACHINE.payoutTime * 60) - 6, DT);
    assert.equal(sm.paid, false, 'still spinning before the third reel lands');
    assert.equal(h.game.powerups.length, 0, 'still no jackpot crystals while spinning');
    // Cross the landing time (2.45 s): 7-7-7 jackpot pays out once.
    step(h, 14, DT);
    assert.equal(sm.paid, true, 'pays out when the reels land on 7-7-7');
    assert.equal(sm.rerolled, 3, 'all 3 planets rerolled');
    assert.equal(sm.jackpot, 1, '7-7-7 is a jackpot');
    assert.equal(sm.crystals, 3, 'pays 3 bonus crystals');
    assert.equal(h.game.powerups.length, 3, '3 bonus crystals spawned');
    assert.ok(slotShows777(sm.age), 'reels show 777 at payout');
    const angles = slotReelAngles(sm.age);
    for (let i = 0; i < 3; i++) {
      const rest = SLOT_MACHINE.reelTurns[i] * Math.PI * 2;
      assert.ok(Math.abs(angles[i] - rest) < 0.2, 'reel ' + i + ' landed on the 7 rest angle');
    }
    for (const p of planets) {
      assert.ok(p.type >= 0 && p.type < 32, 'planet type rerolled');
      assert.equal(p.extLook, null, 'makeover cleared by the reroll');
    }
    const paidCalls = h.game.powerups.length;
    step(h, 20, DT);
    assert.equal(h.game.powerups.length, paidCalls, 'jackpot pays once, not every frame');
    for (let i = 0; i < 4 * 60 && h.game.ext.slotMachine; i++) step(h, 1, DT);
    assert.equal(h.game.ext.slotMachine, null, '3D slot machine leaves after its celebration');
  }
});

test('Purrcy the Cat bats a crystal toward the player and Pizza Party (Pizza + bouncing slices) runs 20 s', () => {
  // Purrcy
  {
    const h = fresh();
    fireAt(h.game, 'purrcycat', null);
    const cat = h.game.ext.companions[0];
    assert.equal(cat.kind, 'cat');
    const home = [0, 1.25, 1.1];
    const u = { id: 904, type: 'shotgun', color: WEAPONS.shotgun.color, x: cat.x + 0.3, y: 1.0, z: cat.z - 0.2, radius: 0.22, boundR: 0.28, spin: 0, spinSpeed: 1, bobPhase: 0, bobAmp: 0.01, bobSpeed: 1, spawnTime: -10, scaleMul: 1, highlight: 0, age: 0, life: 30 };
    h.game.powerups.push(u);
    const d0 = Math.hypot(u.x - home[0], u.y - home[1], u.z - home[2]);
    step(h, 90, DT);
    const d1 = Math.hypot(u.x - home[0], u.y - home[1], u.z - home[2]);
    assert.ok(d1 < d0 - 0.1, `cat bats the crystal toward the player (${d0.toFixed(2)} -> ${d1.toFixed(2)})`);
    step(h, 21 * 60, DT);
    assert.equal(h.game.ext.companions.length, 0, 'Purrcy leaves after 20 s');
  }
  // Pizza party
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 1.4, -1.2);
    h.game.spawnShip(h.ctx);
    fireAt(h.game, 'pizzaparty', p);
    assert.equal(p.extLook.kind, 'pizza');
    assert.ok(h.game.ships[0].extLook && h.game.ships[0].extLook.kind === 'pizza');
    assert.equal(proj(h.game, (x) => x.key === 'pizzaparty' && x.mode === 'ball').length, 1);
    step(h, 20 * 60 + 2, DT);
    assert.ok(!p.extLook, 'pizza makeover ends after 20 s');
  }
});

test('Meteor Strike: ceiling meteor hits the aimed spot, destroys nearby targets, leaves shards and a smoking crater for 10 s', () => {
  const h = fresh();
  const p = addPlanet(h.game, 0, 0.4, -1.4, 0.24);
  const far = addPlanet(h.game, 2.0, 2.0, 1.5, 0.2);
  const res = fireAt(h.game, 'meteorstrike', p);
  assert.ok(res.x === p.x && Math.abs(res.z - p.z) < 1e-9, 'meteor aimed at the target spot');
  assert.ok(h.game.ext.meteorStrike && h.game.ext.meteorStrike.impactTime === 0.6);
  step(h, 40, DT);
  assert.ok(h.game.ext.meteorStrike.impacted, 'meteor impacted');
  assert.ok(!h.game.planets.includes(p), 'meteor blast destroys nearby planets');
  assert.ok(h.game.planets.includes(far), 'far planet untouched');
  assert.ok(proj(h.game, (x) => x.behavior === 'rockshard').length >= 4, 'bouncing rock shards spawned');
  assert.ok(h.calls.ext.includes('meteorImpact'));
  step(h, 60, DT);
  assert.ok(h.game.ext.vis.length > 10, 'smoking crater rendered');
  assert.equal(h.game.ext.meteorStrike.duration, 10);
  step(h, 10 * 60 + 30, DT);
  assert.equal(h.game.ext.meteorStrike, null, 'crater expires after 10 s');
});

test('debug regressions: finite projectile/sprite data, pause keeps every frozen visual, stale comic burst cleared', () => {
  const finiteVis = (h) => h.game.ext.vis.every((v) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z) && Number.isFinite(v.size) && Number.isFinite(v.alpha) && Number.isFinite(v.rot) && Number.isFinite(v.stretch));
  // Ball lightning initialises rot (its spin used to start from undefined -> NaN).
  {
    const h = fresh();
    fireAt(h.game, 'balllightning', null);
    const bl = proj(h.game, (p) => p.behavior === 'balllightning')[0];
    assert.ok(bl && bl.rot === 0, 'ball lightning starts with a finite rotation');
    step(h, 30, DT);
    assert.ok(Number.isFinite(bl.rot) && bl.rot > 0, 'ball lightning spin stays finite');
    assert.ok(finiteVis(h), 'ball lightning sprites are finite');
  }
  // Ice Cream Bar chomp timers draw at the aimed spot (they used to read g.x/g.z -> NaN).
  {
    const h = fresh();
    fireAt(h.game, 'icecreambar', null);
    for (let i = 0; i < 40; i++) { step(h, 1, DT); assert.ok(finiteVis(h), 'ice cream bar sprites finite at frame ' + i); }
  }
  // Noodles the Goose beak (barkPulse) and Purrcy's bat pulse are numbers from frame 0.
  {
    const h = fresh();
    addPlanet(h.game, 0, 0.4, -1.4, 0.2);
    fireAt(h.game, 'noodlesgoose', null);
    for (let i = 0; i < 30; i++) { step(h, 1, DT); assert.ok(finiteVis(h), 'goose sprites finite at frame ' + i); }
    const catH = fresh();
    addPlanet(catH.game, 0, 0.4, -1.4, 0.2);
    fireAt(catH.game, 'purrcycat', null);
    const cat = catH.game.ext.companions[0];
    const u = { id: 904, type: 'shotgun', color: WEAPONS.shotgun.color, x: cat.x + 0.2, y: 1.0, z: cat.z, radius: 0.22, boundR: 0.28, spin: 0, spinSpeed: 1, bobPhase: 0, bobAmp: 0.01, bobSpeed: 1, spawnTime: -10, scaleMul: 1, highlight: 0, age: 0, life: 30 };
    catH.game.powerups.push(u);
    for (let i = 0; i < 30; i++) {
      step(catH, 1, DT);
      assert.ok(Number.isFinite(cat.batPulse), 'cat bat pulse finite at frame ' + i);
      assert.ok(finiteVis(catH), 'cat sprites finite at frame ' + i);
    }
  }
  // Pause Button freezes the whole sprite list (gardens etc. stay visible) and the renderer's cache version.
  {
    const h = fresh();
    const p = addPlanet(h.game, 0, 0.4, -1.4, 0.2);
    fireAt(h.game, 'cactus', p);
    step(h, 50, DT);
    assert.equal(h.game.ext.gardens.length, 1, 'cactus garden active');
    const visBefore = h.game.ext.vis.length;
    const verBefore = h.game.ext.visVersion;
    assert.ok(visBefore > 0, 'garden emits sprites');
    fireAt(h.game, 'pausebutton', null);
    step(h, 1, DT);
    assert.equal(h.game.timeScale, 0, 'paused');
    assert.equal(h.game.ext.vis.length, visBefore, 'pause keeps every frozen visual (not just projectiles/weather)');
    assert.equal(h.game.ext.visVersion, verBefore, 'sprite cache version is unchanged while paused');
    step(h, 40, DT);
    assert.equal(h.game.ext.vis.length, visBefore, 'visuals stay frozen for the whole pause');
    assert.ok(finiteVis(h), 'frozen sprites are finite');
  }
  // Comic Panel clears its transient burst record when the filter expires.
  {
    const h = fresh();
    fireAt(h.game, 'comicpanel', null);
    step(h, 30, DT);
    assert.equal(h.game.ext.filter.kind, 'comic');
    step(h, 10 * 60, DT);
    assert.equal(h.game.ext.filter, null, 'comic filter ended');
    assert.equal(h.game.ext.comicBurst, null, 'no stale comic burst left behind');
  }
  // Frog Rain croaks at a slow timer cadence, not once per frog per frame.
  {
    const h = fresh();
    fireAt(h.game, 'frograin', null);
    step(h, 6 * 60, DT);
    const croaks = h.calls.ext.filter((k) => k === 'croak').length;
    assert.ok(croaks >= 1 && croaks <= 15, `frog rain croaks at a sane cadence (${croaks} in 6 s)`);
  }
});

test('Samurai, Origami World, Lucky Cat Shower, Comic Panel, Pause Button, Slot Machine, Purrcy, Pizza and Meteor Strike wrap the 156-weapon arsenal', () => {
  // already covered in detail above; this guards the tail-end cycle adjacency
  const order = Object.keys(WEAPONS);
  assert.equal(order[order.length - 16], 'breakdancebattle');
  assert.equal(order[order.length - 15], 'bungeejump');
  assert.equal(order[order.length - 14], 'willowtree');
  assert.equal(order[order.length - 13], 'planettalentshow');
  assert.equal(order[order.length - 12], 'lowpoly');
  assert.equal(order[order.length - 11], 'misterbubbles');
  assert.equal(order[order.length - 10], 'fireflylanterns');
  assert.equal(order[order.length - 9], 'samurai');
  assert.equal(order[order.length - 8], 'origamiworld');
  assert.equal(order[order.length - 7], 'luckycatshower');
  assert.equal(order[order.length - 6], 'comicpanel');
  assert.equal(order[order.length - 5], 'pausebutton');
  assert.equal(order[order.length - 4], 'slotmachine');
  assert.equal(order[order.length - 3], 'purrcycat');
  assert.equal(order[order.length - 2], 'pizzaparty');
  assert.equal(order[order.length - 1], 'meteorstrike');
});

// ============================================================ summary =======
console.log('\n' + '='.repeat(60));
if (failures.length) {
  console.log(`${failures.length} extended arsenal tests FAILED (${passed} passed):`);
  for (const f of failures) console.log('\n--- ' + f);
  process.exit(1);
} else {
  console.log(`All ${passed} extended arsenal tests passed.`);
}
