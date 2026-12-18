// Super Shotgun weapon tests: `node tests/supershotgun.test.mjs`
// Just like the regular Shotgun except ONE ammo fires FOUR shotgun shots
// (4 × 7 = 28 pellets) in a single trigger pull.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP, PLANET_SCORE } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { SHIP_SCORE } from '../src/ships.js';
import {
  SUPER_SHOTGUN_COLOR,
  SUPER_SHOTGUN_AMMO,
  SUPER_SHOTGUN_COOLDOWN,
  SUPER_SHOTGUN_SHOTS,
  SUPER_SHOTGUN_PELLETS,
  SUPER_SHOTGUN_TOTAL_PELLETS,
  SUPER_SHOTGUN_SPREAD,
  SUPER_SHOTGUN_SPEED,
  SUPER_SHOTGUN_LIFE,
} from '../src/supershotgun.js';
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
const DT = 1 / 120;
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
  effects.dustCalls = [];
  const origDust = effects.spawnDust.bind(effects);
  effects.spawnDust = (pos, palette, strength, r) => {
    effects.dustCalls.push({ pos: pos.slice(), palette, strength });
    return origDust(pos, palette, strength, r);
  };
  const audio = {
    superShotgunCalls: 0, shotgunCalls: 0, shoots: 0, hits: 0, explosions: 0, pickups: 0,
    superShotgun() { this.superShotgunCalls++; },
    shotgun() { this.shotgunCalls++; },
    shoot() { this.shoots++; },
    hit() { this.hits++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
  };
  const debris = { calls: [], shipCalls: [], clear() { this.calls.length = 0; this.shipCalls.length = 0; }, shatter(...a) { this.calls.push(a); }, shatterShip(...a) { this.shipCalls.push(a); } };
  const explosions = { calls: [], clear() { this.calls.length = 0; }, spawn(...a) { this.calls.push(a); } };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

function addPlanet(game, x, y, z, radius = 0.26) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  p.bobAmp = 0;
  game.planets.push(p);
  return p;
}

function addShip(game, x = 0, y = 1.6, z = -0.8) {
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true, 'ship spawned');
  const ship = game.ships[game.ships.length - 1];
  ship.startX = x; ship.startY = y; ship.startZ = z;
  ship.x = x; ship.y = y; ship.z = z;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  ship.boundR = 0.3;
  return ship;
}

function step(game, seconds) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) game.update(DT, CTX);
}

// ---------------------------------------------------------------- weapon ----
test('Super Shotgun is a 100%-Shotgun-like weapon where 1 ammo fires 4 shots (28 pellets), with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.supershotgun;
  const reg = WEAPONS.shotgun;
  assert.ok(def, 'WEAPONS.supershotgun exists');
  assert.equal(def.name, 'Super Shotgun');
  assert.equal(def.ammo, 8, 'same 8 ammo as the regular Shotgun');
  assert.equal(def.cooldown, 0.5, 'same 0.5 s cadence as the regular Shotgun');
  assert.equal(def.shots, 4, 'ONE ammo fires FOUR shots');
  assert.equal(def.pellets, 7, '7 pellets per shot, like the regular Shotgun');
  assert.equal(def.spread, reg.spread, 'same spread cone as the regular Shotgun');
  assert.equal(def.speed, reg.speed, 'same pellet speed as the regular Shotgun');
  assert.equal(def.life, reg.life, 'same pellet life as the regular Shotgun');
  assert.equal(def.cooldown, reg.cooldown);
  assert.equal(def.ammo, reg.ammo);
  assert.equal(SUPER_SHOTGUN_AMMO, 8);
  assert.equal(SUPER_SHOTGUN_COOLDOWN, 0.5);
  assert.equal(SUPER_SHOTGUN_SHOTS, 4);
  assert.equal(SUPER_SHOTGUN_PELLETS, 7);
  assert.equal(SUPER_SHOTGUN_TOTAL_PELLETS, 28, '4 shots × 7 pellets = 28 pellets per ammo');
  assert.equal(SUPER_SHOTGUN_SPREAD, 0.115);
  assert.equal(SUPER_SHOTGUN_SPEED, 22);
  assert.equal(SUPER_SHOTGUN_LIFE, 0.55);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], SUPER_SHOTGUN_COLOR[i], `crystal colour component ${i}`);
  assert.ok(SUPER_SHOTGUN_COLOR[0] > 0.9 && SUPER_SHOTGUN_COLOR[1] < 0.4 && SUPER_SHOTGUN_COLOR[2] > 0.4, 'super-rose crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'supershotgun') continue;
    const same = w.color.every((v, i) => Math.abs(v - SUPER_SHOTGUN_COLOR[i]) < 1e-9);
    assert.ok(!same, `Super Shotgun colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  const iS = order.indexOf('shotgun');
  const iSS = order.indexOf('supershotgun');
  const iMG = order.indexOf('machinegun');
  assert.equal(iSS, iS + 1, 'Super Shotgun comes right after the Shotgun');
  assert.equal(iSS + 1, iMG, 'Machine Gun comes right after Super Shotgun');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('supershotgun'), 'Super Shotgun crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  const N = 13500;
  for (let i = 0; i < N; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/${N})`);
  assert.ok(Math.abs(picks.supershotgun / N - 1 / 155) < 0.02, `Super Shotgun pick rate ~1/155 (${picks.supershotgun}/${N})`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'supershotgun' && guard < 150);
  assert.equal(game.weapon.type, 'supershotgun', 'cycleWeapon reaches Super Shotgun');
  assert.equal(game.weapon.ammo, 8);
  assert.equal(game.cycleWeapon(), 'machinegun', 'next weapon after Super Shotgun is the Machine Gun');
  assert.equal(game.cycleWeapon(-1), 'supershotgun');
  assert.equal(game.cycleWeapon(-1), 'shotgun', 'previous weapon before Super Shotgun is the Shotgun');

  assert.equal(VOICE_LINES.supershotgun, 'audio/voice/supershotgun.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.supershotgun)), 'supershotgun.wav voice line exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"supershotgun"') && script.includes('Super shotgun!'), 'voice generation script includes Super Shotgun');
});

// ----------------------------------------------------------- firing 4x ------
test('one trigger pull / one ammo fires four full Shotgun shots: 28 pellet bullets, first shot identical to the regular Shotgun, 4 muzzle puffs and one super-shotgun sound', () => {
  // Same seed: the regular Shotgun's 7 pellets must equal the Super Shotgun's first 7 pellets.
  const a = makeGame(1234);
  a.game.reset();
  a.game.setStars([]);
  a.game.setWeapon('shotgun');
  a.game.fire(RAY, 'test');
  const regBullets = a.game.projectiles.bullets.map((b) => ({ ...b }));

  const { game, effects, audio } = makeGame(1234);
  game.reset();
  game.setStars([]);
  game.setWeapon('supershotgun');
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'supershotgun');
  assert.equal(res.shots, 4, 'four shots fired');
  assert.equal(res.pellets, 7, 'each shot is a 7-pellet shotgun blast');
  assert.equal(res.totalPellets, 28, '28 pellets total');
  assert.equal(game.weapon.type, 'supershotgun', 'still Super Shotgun after one trigger pull');
  assert.equal(game.weapon.ammo, 7, 'one ammo consumed for all four shots');
  assert.equal(audio.superShotgunCalls, 1, 'super shotgun sound once per trigger pull');
  assert.equal(audio.shotgunCalls, 0, 'regular shotgun sound not used');
  assert.equal(audio.shoots, 0, 'generic shoot sound not used');
  assert.equal(effects.dustCalls.length, 4, 'four shotgun muzzle puffs (one per shot)');

  const bs = game.projectiles.bullets;
  assert.equal(bs.length, 28, '4 shots × 7 pellets = 28 bullets in flight');
  const reg = regBullets[0];
  for (let i = 0; i < 28; i++) {
    const b = bs[i];
    assert.equal(b.kind, 'pellet', 'ordinary shotgun pellets');
    assert.equal(b.radius, 0.03);
    assert.equal(b.tracer, 0.42);
    assert.equal(b.width, 0.016);
    assert.ok(b.color[0] > 0.95 && b.color[1] > 0.6 && b.color[2] < 0.35, 'orange shotgun tracer');
    assert.ok(b.life >= 0.55 * 0.9 - 1e-9 && b.life <= 0.55 * 1.1 + 1e-9, 'same pellet life range as Shotgun');
    const l = Math.hypot(b.vx, b.vy, b.vz);
    assert.ok(l >= 22 * 0.86 - 1e-9 && l <= 22 * 1.14 + 1e-9, 'same pellet speed range as Shotgun');
    // every pellet stays inside the regular Shotgun's 0.115 rad half-angle cone around -Z
    const ang = Math.acos(Math.max(-1, Math.min(1, -b.vz / l)));
    assert.ok(ang <= WEAPONS.shotgun.spread + 1e-6, `pellet ${i} inside the Shotgun cone (${ang})`);
  }
  // first shot identical to the regular Shotgun (same RNG draw order and stats)
  for (let i = 0; i < 7; i++) {
    assert.ok(near(bs[i].vx, regBullets[i].vx, 1e-12) && near(bs[i].vy, regBullets[i].vy, 1e-12) && near(bs[i].vz, regBullets[i].vz, 1e-12), `shot 1 pellet ${i} velocity matches regular Shotgun`);
    assert.ok(near(bs[i].life, regBullets[i].life, 1e-12), `shot 1 pellet ${i} life matches regular Shotgun`);
  }
  // shots 2–4 are three more independent shotgun patterns (not copies of shot 1)
  for (let shot = 1; shot < 4; shot++) {
    let differs = 0;
    for (let i = 0; i < 7; i++) {
      const x = bs[shot * 7 + i];
      const r = regBullets[i];
      if (!near(x.vx, r.vx, 1e-9) || !near(x.vy, r.vy, 1e-9) || !near(x.vz, r.vz, 1e-9) || !near(x.life, r.life, 1e-9)) differs++;
    }
    assert.ok(differs >= 5, `shot ${shot + 1} is its own independent shotgun blast (${differs}/7 pellets differ)`);
  }
  // each 7-pellet shot fans out within the cone (max angle spread per shot > 0.03)
  for (let shot = 0; shot < 4; shot++) {
    let maxAng = 0;
    for (let i = 0; i < 7; i++) {
      const b = bs[shot * 7 + i];
      const l = Math.hypot(b.vx, b.vy, b.vz);
      maxAng = Math.max(maxAng, Math.acos(Math.max(-1, Math.min(1, -b.vz / l))));
    }
    assert.ok(maxAng > 0.03, `shot ${shot + 1} fans out (max angle ${maxAng})`);
    assert.ok(maxAng <= 0.115 + 1e-6);
  }
});

// ----------------------------------------------------------- full game -----
test('Super Shotgun destroys a planet in one pull (many pellets × 1 damage), kills a ship, and 8 trigger pulls use 8 ammo (32 shots, 224 pellets) then revert to blaster', () => {
  const { game, audio, debris, explosions } = makeGame(77);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -0.8, 0.3);
  const B = addPlanet(game, 1.9, 1.7, -2.8, 0.24);
  game.setWeapon('supershotgun');
  game.fire(RAY, 'test');
  assert.equal(game.weapon.ammo, 7);
  step(game, 0.2);
  assert.equal(game.planets.includes(A), false, 'close planet destroyed by one Super Shotgun pull');
  assert.equal(game.destroyed, 1);
  assert.equal(game.score, PLANET_SCORE, '+100 once');
  assert.equal(audio.hits, 2, 'two non-lethal pellet impacts before the lethal third');
  assert.ok(audio.explosions >= 1 && explosions.calls.length >= 1);
  assert.equal(debris.calls.length, 1, 'one planet debris shatter');
  assert.equal(game.planets.includes(B), true, 'unrelated planet untouched');
  assert.equal(B.hp, PLANET_HP);
  assert.equal(game.weapon.ammo, 7, 'still 7 ammo');
  assert.equal(game.weapon.type, 'supershotgun');
  assert.ok(game.projectiles.bullets.length > 0, 'remaining pellets still in flight');
  step(game, 0.6);
  assert.equal(game.projectiles.bullets.length, 0, 'all pellets expire by 0.8 s');

  // spaceship: one pull kills (+150) with blocky debris
  game.reset();
  game.setStars([]);
  const ship = addShip(game, 0, 1.6, -0.8);
  game.setWeapon('supershotgun');
  game.fire(RAY, 'test');
  step(game, 0.2);
  assert.equal(game.ships.includes(ship), false, 'ship destroyed by one Super Shotgun pull');
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, SHIP_SCORE, '+150');
  assert.equal(debris.shipCalls.length, 1, 'blocky ship debris');
  step(game, 0.6);
  assert.equal(game.projectiles.bullets.length, 0);

  // 8 ammo = 8 trigger pulls × 4 shots = 32 shotgun shots = 224 pellets
  game.reset();
  game.setStars([]);
  game.setWeapon('supershotgun');
  assert.equal(game.weapon.ammo, 8);
  const away = { origin: HEAD.slice(), dir: [0, 0.4, -1] };
  const l = Math.hypot(...away.dir);
  away.dir = away.dir.map((v) => v / l);
  let totalShots = 0;
  let totalPellets = 0;
  for (let pull = 1; pull <= 8; pull++) {
    const r = game.fire(away, 'test');
    assert.equal(r.weapon, 'supershotgun', `pull ${pull} uses Super Shotgun`);
    assert.equal(r.shots, 4, '4 shots per ammo');
    assert.equal(r.totalPellets, 28, '28 pellets per ammo');
    totalShots += r.shots;
    totalPellets += r.totalPellets;
    assert.equal(game.projectiles.bullets.length, 28, `pull ${pull} adds 28 pellets`);
    if (pull < 8) {
      assert.equal(game.weapon.type, 'supershotgun', `still Super Shotgun after pull ${pull}`);
      assert.equal(game.weapon.ammo, 8 - pull, `ammo after pull ${pull}`);
    }
    game.projectiles.clear();
  }
  assert.equal(totalShots, 32, '8 ammo × 4 shots = 32 shotgun shots');
  assert.equal(totalPellets, 224, '8 ammo × 28 pellets = 224 pellets');
  assert.equal(game.weapon.type, 'blaster', 'after the 8th trigger pull reverts to the blaster');
  assert.equal(game.weapon.ammo, Infinity);
});

// ------------------------------------------------------------- audio --------
test('AudioFx.superShotgun layers four staggered shotgun blasts (sample or synth fallback), respects mute and swallows errors', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.superShotgun(), undefined, 'safe no-op without an audio context');

  function makeStub(withBuffer = true) {
    const started = [];
    const gains = [];
    const rates = [];
    const ctx = {
      state: 'running',
      resume() { return Promise.resolve(); },
      currentTime: 5.0,
      createBufferSource() {
        return {
          buffer: null,
          playbackRate: { set value(v) { rates.push(v); }, get value() { return 1; } },
          connect() {},
          start(t) { started.push({ buffer: this.buffer, when: t }); },
        };
      },
      createGain() {
        return { gain: { set value(v) { gains.push(v); }, get value() { return 0; } }, connect() {} };
      },
    };
    const fx = new AudioFx();
    fx.ctx = ctx;
    fx.master = { name: 'master', gain: { value: 0.5 } };
    fx.shotgunBuffer = withBuffer ? { name: 'shotgun-buffer' } : null;
    fx.shotgunLoaded = withBuffer;
    fx.muted = false;
    return { fx, started, gains, rates };
  }

  // with the shotgun sample loaded: four staggered buffer starts
  const s = makeStub(true);
  s.fx.superShotgun();
  assert.equal(s.started.length, 4, 'four shotgun blasts from one trigger pull');
  for (const st of s.started) assert.equal(st.buffer, s.fx.shotgunBuffer, 'uses the pre-calculated shotgun sample');
  for (let i = 0; i < 4; i++) assert.ok(near(s.started[i].when, 5.0 + [0, 0.045, 0.09, 0.135][i], 1e-12), `blast ${i + 1} staggered by ${[0, 45, 90, 135][i]} ms`);
  assert.equal(s.gains.length, 4);
  for (const g of s.gains) assert.ok(g > 0.4 && g < 0.9, `gain within range (${g})`);
  assert.equal(s.rates.length, 4);
  for (const r of s.rates) assert.ok(r > 0.8 && r < 1.2, `pitch lift within range (${r})`);
  assert.ok(Math.max(...s.rates) > Math.min(...s.rates), 'later blasts pitch up slightly');

  // muted: nothing starts
  s.fx.muted = true;
  s.fx.superShotgun();
  assert.equal(s.started.length, 4, 'muted super shotgun is silent');

  // fallback when the sample is not loaded yet: four staggered synth booms
  const s2 = makeStub(false);
  let loads = 0;
  const synthOffsets = [];
  s2.fx.loadShotgun = () => { loads++; return Promise.resolve(); };
  s2.fx.playSynthShotgun = (off = 0) => { synthOffsets.push(off); };
  s2.fx.superShotgun();
  assert.equal(loads, 1, 'retries loading the shotgun sample');
  assert.deepEqual(synthOffsets, [0, 0.045, 0.09, 0.135], 'four staggered synthesized shotgun booms');
  assert.equal(s2.started.length, 0);

  // a Web Audio error while playing the sample falls back to the synth booms
  const s3 = makeStub(true);
  let loads3 = 0;
  const synth3 = [];
  s3.fx.loadShotgun = () => { loads3++; return Promise.resolve(); };
  s3.fx.playSynthShotgun = (off = 0) => { synth3.push(off); };
  s3.fx.ctx.createBufferSource = () => { throw new Error('boom'); };
  assert.equal(s3.fx.superShotgun(), undefined, 'errors are swallowed');
  assert.equal(loads3, 1);
  assert.deepEqual(synth3, [0, 0.045, 0.09, 0.135]);
});

// -------------------------------------------------------------- wiring ------
test('wiring: Super Shotgun registration, dispatch, audio, counts, landing page and README documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const game = read('src/game.js');
  assert.ok(game.includes("from './supershotgun.js'"), 'imports supershotgun module');
  assert.ok(game.includes("if (wtype === 'supershotgun') return this.fireSuperShotgun(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('fireSuperShotgun(o, d, p0, def, sourceId) {'), 'Super Shotgun firing method');
  assert.ok(/supershotgun:\s*\{\s*name: 'Super Shotgun'/.test(game) && /shots: SUPER_SHOTGUN_SHOTS/.test(game) && /pellets: SUPER_SHOTGUN_PELLETS/.test(game), 'weapon definition');
  assert.ok(game.includes("{ type: 'supershotgun', weight: 1 }"), 'powerup entry');
  assert.ok(game.includes("if (typeof this.audio.superShotgun === 'function') this.audio.superShotgun();") && game.includes("else if (typeof this.audio.shotgun === 'function') this.audio.shotgun();"), 'audio fallback chain');

  const audio = read('src/audio.js');
  assert.ok(audio.includes("supershotgun: 'audio/voice/supershotgun.wav'") && audio.includes('superShotgun() {') && audio.includes('playSynthShotgun(offset = 0)'), 'voice line + layered audio synth');

  const loader = read('tests/loader.test.mjs');
  assert.ok(loader.includes('171 pre-calculated') && loader.includes('files.length, 171') && loader.includes('voiceBuffers.size, 156'), 'loader counts updated to 171 assets / 156 voice lines');

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 45 powerups');
  assert.ok(html.includes('a Super Shotgun that fires 4 shotgun shots for a single ammo'), 'landing copy describes Super Shotgun');
  assert.ok(html.includes('a Sinewavenator whose projectiles weave in a sine wave and leave green circles'), 'landing copy describes Sinewavenator');
  const landing = html.slice(html.indexOf('id="landing"'), html.indexOf('id="xr-overlay"'));
  assert.ok(!/\bcm\b|centimet/i.test(landing), 'no cm / centimetre text on the landing page');

  const readme = read('README.md');
  assert.ok(readme.includes('**Super Shotgun**') && readme.includes('SUPER_SHOTGUN_SHOTS = 4') && readme.includes('28 pellets') && readme.includes('1 of the crystal\'s 8 ammo'), 'README documents Super Shotgun (4 shots / 28 pellets per ammo)');
  assert.ok(/156 weapons/.test(readme) && /155 crystals|155 crystal/.test(readme) && /1\/155/.test(readme), 'README counts updated');
  assert.ok(read('package.json').includes('node tests/supershotgun.test.mjs'), 'test script runs the Super Shotgun tests');
});

console.log(`\n${passed} Super Shotgun tests passed.`);
