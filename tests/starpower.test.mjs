// Star Power weapon tests: `node tests/starpower.test.mjs`
// Fires an 80 cm diameter Sun (radius 0.4 m) that makes whatever it hits
// explode instantly. Three Sun types cycle in order: Yellow, Green, Red.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP, PLANET_SCORE, POWERUP_RADIUS, POWERUP_BOUND_RADIUS, POWERUP_LIFETIME } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { SHIP_SCORE } from '../src/ships.js';
import {
  STAR_POWER_COLOR,
  STAR_POWER_AMMO,
  STAR_POWER_COOLDOWN,
  STAR_POWER_DIAMETER,
  STAR_POWER_RADIUS,
  STAR_POWER_SPEED,
  STAR_POWER_LIFE,
  STAR_POWER_RANGE,
  STAR_POWER_MUZZLE_FORWARD,
  STAR_POWER_ROT_SPEED,
  STAR_POWER_SUNS,
  STAR_POWER_SUN_COUNT,
  starPowerSunForIndex,
  nextStarPowerSunIndex,
} from '../src/starpower.js';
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
  const audio = {
    starPowerCalls: 0, starPowerTypes: [], shoots: 0, hits: 0, explosions: 0, pickups: 0, shotguns: 0,
    starPower(typeIndex) { this.starPowerCalls++; this.starPowerTypes.push(typeIndex); },
    shoot() { this.shoots++; },
    hit() { this.hits++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
    shotgun() { this.shotguns++; },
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

function addShip(game, x = 0, y = 1.6, z = -1.2) {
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

function addPowerup(game, type, x, y, z) {
  const u = {
    id: ++game.powerupSeq, type, color: WEAPONS[type].color, x, y, z,
    radius: POWERUP_RADIUS, boundR: POWERUP_BOUND_RADIUS, spin: 0, spinSpeed: 1,
    bobPhase: 0, bobAmp: 0, bobSpeed: 1, spawnTime: -100, scaleMul: 1, highlight: 0,
    age: 1, life: POWERUP_LIFETIME,
  };
  game.powerups.push(u);
  return u;
}

function step(game, seconds) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) game.update(DT, CTX);
}

// ---------------------------------------------------------------- weapon ----
test('Star Power is a 3-ammo weapon firing 80 cm Suns in three types (Yellow, Green, Red), with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.starpower;
  assert.ok(def, 'WEAPONS.starpower exists');
  assert.equal(def.name, 'Star Power');
  assert.equal(def.ammo, 3, 'three Suns per crystal (one of each type)');
  assert.equal(def.cooldown, 0.95);
  assert.equal(def.suns, 3, 'three Sun types');
  assert.equal(def.diameter, 0.8, '80 cm diameter Sun');
  assert.equal(def.radius, 0.4, '0.4 m radius = 80 cm diameter');
  assert.equal(def.speed, 8);
  assert.equal(def.life, 1.1);
  assert.equal(STAR_POWER_AMMO, 3);
  assert.equal(STAR_POWER_COOLDOWN, 0.95);
  assert.equal(STAR_POWER_DIAMETER, 0.8, 'exactly 80 cm diameter');
  assert.equal(STAR_POWER_RADIUS, 0.4, '0.4 m radius');
  assert.ok(near(STAR_POWER_RADIUS * 2, 0.8, 1e-12), 'diameter = 2 × radius = 80 cm');
  assert.equal(STAR_POWER_SPEED, 8.0);
  assert.equal(STAR_POWER_LIFE, 1.1);
  assert.ok(near(STAR_POWER_RANGE, 8.8, 1e-12));
  assert.equal(STAR_POWER_MUZZLE_FORWARD, 0.55);
  assert.equal(STAR_POWER_ROT_SPEED, 0.9);
  // three Sun types: yellow, green and red
  assert.equal(STAR_POWER_SUN_COUNT, 3);
  assert.equal(STAR_POWER_SUNS.length, 3);
  assert.deepEqual(STAR_POWER_SUNS.map((s) => s.id), ['yellow', 'green', 'red']);
  assert.deepEqual(STAR_POWER_SUNS.map((s) => s.name), ['Yellow Sun', 'Green Sun', 'Red Sun']);
  const [y, g, r] = STAR_POWER_SUNS;
  assert.ok(y.color[0] > 0.9 && y.color[1] > 0.7 && y.color[2] < 0.3, 'Yellow Sun is yellow');
  assert.ok(g.color[1] > 0.9 && g.color[1] > g.color[0] + 0.4 && g.color[1] > g.color[2] + 0.4, 'Green Sun is green');
  assert.ok(r.color[0] > 0.9 && r.color[1] < 0.4 && r.color[2] < 0.3, 'Red Sun is red');
  for (let i = 0; i < 3; i++) {
    for (const s of STAR_POWER_SUNS) assert.ok(Number.isFinite(s.color[i]) && s.color[i] >= 0 && s.color[i] <= 1 && s.color[i] === s.color[i], 'valid sun colour');
  }
  assert.notDeepEqual(y.color, g.color);
  assert.notDeepEqual(g.color, r.color);
  assert.notDeepEqual(y.color, r.color);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], STAR_POWER_COLOR[i], `crystal colour component ${i}`);
  assert.ok(STAR_POWER_COLOR[0] > 0.95 && STAR_POWER_COLOR[1] > 0.7 && STAR_POWER_COLOR[2] > 0.3 && STAR_POWER_COLOR[2] < 0.5, 'solar-amber crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'starpower') continue;
    const same = w.color.every((v, i) => Math.abs(v - STAR_POWER_COLOR[i]) < 1e-9);
    assert.ok(!same, `Star Power colour differs from ${k}`);
  }
  // Sun selection helpers
  assert.equal(starPowerSunForIndex(0).id, 'yellow');
  assert.equal(starPowerSunForIndex(1).id, 'green');
  assert.equal(starPowerSunForIndex(2).id, 'red');
  assert.equal(starPowerSunForIndex(3).id, 'yellow', 'wraps around');
  assert.equal(starPowerSunForIndex(-1).id, 'red', 'negative index wraps');
  assert.equal(nextStarPowerSunIndex(0), 1);
  assert.equal(nextStarPowerSunIndex(1), 2);
  assert.equal(nextStarPowerSunIndex(2), 0);
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  const iSW = order.indexOf('sinewavenator');
  const iSP = order.indexOf('starpower');
  const iFan = order.indexOf('fan');
  const iPS = order.indexOf('powerspray');
  const iHom = order.indexOf('homing');
  assert.equal(iSP, iSW + 1, 'Star Power comes right after Sinewavenator');
  assert.equal(iSP + 1, iFan, 'Fan comes right after Star Power');
  assert.equal(iFan + 1, iPS, 'Power Spray comes right after Fan');
  assert.equal(iPS + 1, iHom, 'Homing Missiles comes right after Power Spray');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('starpower'), 'Star Power crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  const N = 13800;
  for (let i = 0; i < N; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/${N})`);
  assert.ok(Math.abs(picks.starpower / N - 1 / 155) < 0.02, `Star Power pick rate ~1/155 (${picks.starpower}/${N})`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'starpower' && guard < 150);
  assert.equal(game.weapon.type, 'starpower', 'cycleWeapon reaches Star Power');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'fan', 'next weapon after Star Power is Fan');
  assert.equal(game.weapon.ammo, 100);
  assert.equal(game.cycleWeapon(), 'powerspray', 'next weapon after Fan is Power Spray');
  assert.equal(game.weapon.ammo, 100);
  assert.equal(game.cycleWeapon(), 'homing', 'next weapon after Power Spray is Homing Missiles');
  assert.equal(game.cycleWeapon(-1), 'powerspray');
  assert.equal(game.cycleWeapon(-1), 'fan');
  assert.equal(game.cycleWeapon(-1), 'starpower');
  assert.equal(game.cycleWeapon(-1), 'sinewavenator', 'previous weapon before Star Power is Sinewavenator');
  assert.equal(game.cycleWeapon(-1), 'quadlaser', 'previous weapon before Sinewavenator is Quad Laser');

  assert.equal(VOICE_LINES.starpower, 'audio/voice/starpower.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.starpower)), 'starpower.wav voice line exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"starpower"') && script.includes('Star power!'), 'voice generation script includes Star Power');
});

// ------------------------------------------------------ firing & sun cycle ---
test('firing launches one 80 cm Sun per ammo: Yellow → Green → Red in order, each with its own colours, then reverts to the blaster', () => {
  const { game, effects, audio } = makeGame(41);
  game.reset();
  game.setStars([]);
  game.setWeapon('starpower');
  assert.equal(game.weapon.ammo, 3);

  const results = [];
  for (let shot = 0; shot < 3; shot++) {
    const before = effects.particles.length;
    const res = game.fire(RAY, 'test');
    results.push(res);
    const type = STAR_POWER_SUNS[shot];
    assert.equal(res.fired, true);
    assert.equal(res.weapon, 'starpower');
    assert.equal(res.sunType, type.id, `shot ${shot + 1} is a ${type.name}`);
    assert.equal(res.sunName, type.name);
    assert.equal(res.sunTypeIndex, shot);
    assert.equal(res.diameter, 0.8, '80 cm diameter Sun');
    assert.equal(res.radius, 0.4);
    assert.ok(effects.particles.length > before, 'sun-coloured burst emitted on launch');
    assert.equal(audio.starPowerCalls, shot + 1, 'radiant launch sound once per shot');
    assert.equal(audio.starPowerTypes[shot], shot, 'sound pitched to the Sun type');
    assert.equal(audio.shoots, 0, 'generic shoot sound not used');

    const suns = game.projectiles.suns;
    assert.equal(suns.length, 1, 'one Sun in flight');
    const sun = suns[0];
    assert.equal(sun.kind, 'sun');
    assert.equal(sun.type, type.id);
    assert.equal(sun.name, type.name);
    assert.equal(sun.typeIndex, shot);
    assert.equal(sun.radius, 0.4, '40 cm radius');
    assert.equal(sun.diameter, 0.8, '80 cm diameter');
    assert.equal(sun.speed, 8);
    assert.equal(sun.life, 1.1);
    assert.equal(sun.maxLife, 1.1);
    assert.ok(near(sun.x, 0, 1e-12) && near(sun.y, 1.6, 12e-12) && near(sun.z, 0.4 - 0.55, 1e-12), 'Sun spawns 55 cm ahead at [0,1.6,-0.15]');
    assert.ok(near(sun.vx, 0, 1e-12) && near(sun.vy, 0, 1e-12) && near(sun.vz, -8, 1e-12), 'flies straight along the aim at 8 m/s');
    for (let i = 0; i < 3; i++) {
      assert.equal(sun.colors[i], type.color[i], 'photosphere colour matches the Sun type');
      assert.equal(sun.coreColor[i], type.core[i], 'core colour matches the Sun type');
      assert.equal(sun.glowColor[i], type.glow[i], 'corona colour matches the Sun type');
      assert.equal(res.sunColor[i], type.color[i]);
    }
    if (shot < 2) {
      assert.equal(game.weapon.type, 'starpower', `still Star Power after shot ${shot + 1}`);
      assert.equal(game.weapon.ammo, 2 - shot, `ammo after shot ${shot + 1}`);
    }
    game.projectiles.suns.length = 0; // clear the in-flight Sun for the next shot
  }
  assert.deepEqual(results.map((r) => r.sunType), ['yellow', 'green', 'red'], 'one Yellow, one Green and one Red Sun per crystal');
  assert.equal(game.weapon.type, 'blaster', 'after the third Sun (3 ammo) reverts to the blaster');
  assert.equal(game.weapon.ammo, Infinity);

  // a fresh crystal always starts again at the Yellow Sun
  game.setWeapon('starpower');
  assert.equal(game.starPowerSunIndex, 0);
  assert.equal(game.fire(RAY, 'test').sunType, 'yellow');
  assert.equal(game.projectiles.suns.length, 1);
  game.reset();
  assert.equal(game.starPowerSunIndex, 0, 'reset restores the Yellow Sun');
});

// ------------------------------------------------------ flight / expiry ------
test('Sun flies straight at 8 m/s for 1.1 s (8.8 m range), then fizzles with a coloured burst; misses do no damage', () => {
  const { game, effects, audio, debris, explosions } = makeGame(51);
  game.reset();
  game.setStars([]);
  game.setWeapon('starpower');
  game.fire(RAY, 'test');
  const sun = game.projectiles.suns[0];
  // advance 0.05 s = 6 frames at 1/120 s → 0.4 m forward
  for (let i = 0; i < 6; i++) game.update(DT, CTX);
  assert.equal(game.projectiles.suns.length, 1);
  assert.ok(near(sun.x, 0, 1e-12) && near(sun.y, 1.6, 1e-12) && near(sun.z, -0.15 - 0.4, 1e-9), 'moved 0.4 m in 0.05 s (8 m/s)');
  assert.ok(sun.spin > 0, 'Sun slowly rotates');
  // advance to 1.05 s: still flying
  step(game, 1.0);
  assert.equal(game.projectiles.suns.length, 1, 'still flying at 1.05 s');
  assert.ok(near(sun.z, -0.15 - 8 * 1.05, 1e-6), 'straight-line travel at 8 m/s');
  const beforeExpire = effects.particles.length;
  step(game, 0.1); // 1.15 s > 1.1 s lifetime
  assert.equal(game.projectiles.suns.length, 0, 'expires after 1.1 s');
  assert.ok(effects.particles.length > beforeExpire, 'coloured fizzle burst on expiry');
  assert.equal(game.destroyed, 0);
  assert.equal(game.score, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0, 'harmless expiry does not explode anything');
  assert.equal(audio.explosions, 0);
  assert.equal(audio.hits, 0);
});

// ------------------------------------------------- instant explosion --------
test('any collision makes the object explode instantly: a full 3 HP planet dies in one Sun hit (+100), a ship dies (+150), all three Sun colours work, and the huge 0.4 m radius decides hits', () => {
  // full-HP planet destroyed instantly by one Yellow Sun
  {
    const { game, audio, debris, explosions, effects } = makeGame(77);
    game.reset();
    game.setStars([]);
    const A = addPlanet(game, 0, 1.6, -1.2, 0.26);
    const B = addPlanet(game, 1.9, 1.7, -2.8, 0.24); // unrelated
    assert.equal(A.hp, PLANET_HP);
    game.setWeapon('starpower');
    const res = game.fire(RAY, 'test');
    assert.equal(res.sunType, 'yellow');
    const pBefore = effects.particles.length;
    step(game, 0.25);
    assert.equal(game.projectiles.suns.length, 0, 'Sun consumed on collision');
    assert.equal(game.planets.includes(A), false, 'full-HP planet exploded instantly from ONE Sun hit');
    assert.equal(game.destroyed, 1);
    assert.equal(game.score, PLANET_SCORE, '+100');
    assert.equal(debris.calls.length, 1, 'planet debris shatter');
    assert.ok(explosions.calls.length >= 1, 'fireball explosion spawned');
    assert.ok(audio.explosions >= 1, 'explosion sound plays');
    assert.equal(audio.hits, 0, 'no non-lethal hit pings — it exploded outright');
    assert.ok(effects.particles.length > pBefore, 'yellow Sun burst particles added');
    assert.ok(effects.particles.some((p) => p.r === 1.0 && p.g === 0.84 && p.b === 0.18), 'Yellow Sun colour burst');
    assert.equal(game.planets.includes(B), true, 'unrelated planet untouched');
    assert.equal(B.hp, PLANET_HP);
    assert.equal(game.weapon.ammo, 2);
    assert.equal(game.weapon.type, 'starpower');
  }

  // every Sun type (Yellow, Green, Red) explodes a fresh full-HP planet instantly
  for (let typeIndex = 0; typeIndex < 3; typeIndex++) {
    const { game, audio, debris, explosions } = makeGame(90 + typeIndex);
    game.reset();
    game.setStars([]);
    game.setWeapon('starpower');
    const expected = STAR_POWER_SUNS[typeIndex];
    // burn earlier Sun types into empty space so the next shot is the wanted type
    for (let k = 0; k < typeIndex; k++) {
      const r = game.fire(RAY, 'test');
      assert.equal(r.sunType, STAR_POWER_SUNS[k].id);
      game.projectiles.suns.length = 0;
    }
    const A = addPlanet(game, 0, 1.6, -1.2, 0.26);
    const res = game.fire(RAY, 'test');
    assert.equal(res.sunType, expected.id);
    step(game, 0.25);
    assert.equal(game.planets.includes(A), false, `${expected.name} explodes a full 3 HP planet instantly`);
    assert.equal(game.destroyed, 1);
    assert.equal(game.score, PLANET_SCORE, `${expected.name}: +100`);
    assert.equal(debris.calls.length, 1);
    assert.ok(explosions.calls.length >= 1 && audio.explosions >= 1);
    assert.equal(audio.hits, 0);
    assert.equal(game.projectiles.suns.length, 0);
  }

  // spaceship destroyed instantly in one Sun hit (+150, blocky debris)
  {
    const { game, audio, debris } = makeGame(303);
    game.reset();
    game.setStars([]);
    const ship = addShip(game, 0, 1.6, -1.2);
    game.setWeapon('starpower');
    game.fire(RAY, 'test');
    step(game, 0.25);
    assert.equal(game.ships.includes(ship), false, 'ship exploded instantly from one Sun hit');
    assert.equal(game.shipsDestroyed, 1);
    assert.equal(game.score, SHIP_SCORE, '+150');
    assert.equal(debris.shipCalls.length, 1, 'blocky ship debris');
    assert.ok(audio.explosions >= 1);
    assert.equal(game.projectiles.suns.length, 0);
  }

  // 80 cm diameter collision radius: 0.4 m Sun + 0.2 m planet = 0.6 m hit reach
  {
    const { game, debris } = makeGame(404);
    game.reset();
    game.setStars([]);
    const A = addPlanet(game, 0.5, 1.6, -1.2, 0.2); // centre 0.5 m from the Sun path → hit (0.5 < 0.4 + 0.2)
    const B = addPlanet(game, -0.5, 1.6, -1.2, 0.2);
    game.setWeapon('starpower');
    game.fire(RAY, 'test');
    step(game, 0.25);
    assert.equal(game.destroyed, 1, 'planet 0.5 m off-axis is hit by the 0.4 m radius Sun');
    assert.equal(game.planets.includes(B), true, 'only one planet can be hit by one Sun');
  }
  {
    const { game } = makeGame(405);
    game.reset();
    game.setStars([]);
    const C = addPlanet(game, -0.7, 1.6, -1.2, 0.2); // centre 0.7 m off-axis → miss (0.7 > 0.4 + 0.2)
    game.setWeapon('starpower');
    game.fire(RAY, 'test');
    step(game, 0.35);
    assert.equal(game.planets.includes(C), true, 'planet 0.7 m off-axis survives — Sun radius is 0.4 m (80 cm diameter), not larger');
    assert.equal(C.hp, PLANET_HP);
    assert.equal(game.destroyed, 0);
    assert.equal(game.score, 0);
  }
});

// ------------------------------------------------- powerup pickup ------------
test('a Sun touching a powerup crystal collects it and is consumed', () => {
  const { game, audio } = makeGame(505);
  game.reset();
  game.setStars([]);
  addPowerup(game, 'shotgun', 0, 1.6, -1.2);
  game.setWeapon('starpower');
  game.fire(RAY, 'test');
  step(game, 0.25);
  assert.equal(game.powerups.length, 0, 'powerup collected by the Sun');
  assert.equal(game.weapon.type, 'shotgun');
  assert.equal(game.weapon.ammo, WEAPONS.shotgun.ammo);
  assert.deepEqual(game.drainCollected(), ['shotgun']);
  assert.equal(audio.pickups, 1);
  assert.equal(game.projectiles.suns.length, 0, 'Sun consumed on pickup');
});

// ------------------------------------------------------------- audio --------
test('AudioFx.starPower synthesizes a deep solar thump + per-type three-note triangle chord and band-passed shimmer safely', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.starPower(0), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const oscTypes = [];
    const tracks = [];
    const filterTypes = [];
    const param = (track = null) => ({
      value: 0,
      setValueAtTime(v) { if (track) track.start.push(v); },
      exponentialRampToValueAtTime(v) { if (track) track.ramps.push(v); },
    });
    const ctx = {
      state: 'running',
      resume() { return Promise.resolve(); },
      currentTime: 2.0,
      createOscillator() {
        const info = { type: '' };
        const track = { start: [], ramps: [] };
        oscTypes.push(info);
        tracks.push(track);
        return {
          get type() { return info.type; }, set type(v) { info.type = v; },
          frequency: param(track), connect() {},
          start() { started.push('osc'); }, stop() {},
        };
      },
      createBufferSource() {
        return { buffer: null, connect() {}, start() { started.push('noise'); }, stop() {} };
      },
      createBiquadFilter() {
        const info = { type: '' };
        filterTypes.push(info);
        return { get type() { return info.type; }, set type(v) { info.type = v; }, Q: param(), frequency: param(), connect() {} };
      },
      createGain() { return { gain: param(), connect() {} }; },
    };
    const fx = new AudioFx();
    fx.ctx = ctx;
    fx.master = { connect() {} };
    fx.noiseBuffer = withNoise ? {} : null;
    fx.muted = false;
    return { fx, started, oscTypes, tracks, filterTypes };
  }

  const s = makeStub(true);
  s.fx.starPower(0);
  assert.equal(s.started.filter((k) => k === 'osc').length, 4, 'one deep sine + three triangle chord oscillators');
  assert.equal(s.started.filter((k) => k === 'noise').length, 1, 'one band-passed shimmer noise');
  assert.deepEqual(s.oscTypes.map((o) => o.type), ['sine', 'triangle', 'triangle', 'triangle']);
  assert.deepEqual(s.tracks[0].start, [140], 'deep solar thump starts at 140 Hz');
  assert.deepEqual(s.tracks[0].ramps, [46], 'thump drops to 46 Hz');
  assert.deepEqual(s.tracks.slice(1).map((t) => t.start[0]), [523.25, 659.25, 783.99], 'Yellow Sun chord: C5 / E5 / G5');
  assert.ok(near(s.tracks[1].ramps[0], 523.25 * 1.5, 1e-9) && near(s.tracks[2].ramps[0], 659.25 * 1.5, 1e-9) && near(s.tracks[3].ramps[0], 783.99 * 1.5, 1e-9), 'each chord note rises 1.5×');
  assert.ok(s.filterTypes.some((f) => f.type === 'bandpass'), 'band-passed shimmer');

  const sGreen = makeStub(true);
  sGreen.fx.starPower(1);
  assert.deepEqual(sGreen.tracks.slice(1).map((t) => t.start[0]), [440.0, 554.37, 659.25], 'Green Sun chord: A4 / C#5 / E5');
  const sRed = makeStub(true);
  sRed.fx.starPower(2);
  assert.deepEqual(sRed.tracks.slice(1).map((t) => t.start[0]), [392.0, 493.88, 587.33], 'Red Sun chord: G4 / B4 / D5');

  const s2 = makeStub(false);
  s2.fx.starPower(0);
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no noise voice without a noise buffer');
  assert.equal(s2.started.filter((k) => k === 'osc').length, 4);

  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.starPower(0);
  assert.equal(s3.started.length, 0, 'muted = silent');

  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.starPower(0), undefined, 'errors swallowed');
});

// -------------------------------------------------------------- wiring ------
test('wiring: Star Power registration, 80 cm sun projectiles, sun shader + render pass + main wiring, audio synth, landing page and README documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const game = read('src/game.js');
  assert.ok(game.includes("from './starpower.js'"), 'imports starpower module');
  assert.ok(game.includes("if (wtype === 'starpower') return this.fireStarPower(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('fireStarPower(o, d, p0, def, sourceId) {') && game.includes('this.projectiles.spawnSun('), 'Star Power firing method');
  assert.ok(game.includes("if (typeof this.audio.starPower === 'function') this.audio.starPower(typeIndex);"), 'calls audio.starPower with the Sun type index');
  assert.ok(game.includes('onSunHitPlanet: (sun, planet, hitPoint, dir) => {') && game.includes('this.damagePlanet(planet, PLANET_HP, hitPoint, dir, {'), 'Sun instantly explodes planets (full PLANET_HP damage)');
  assert.ok(game.includes('onSunHitShip: (sun, ship, hitPoint, dir) => {') && game.includes('onSunHitPowerup: (sun, powerup, hitPoint) => {') && game.includes('onSunExpire: (sun, pos) => {'), 'Sun hit/expiry callbacks wired');
  assert.ok(/starpower:\s*\{\s*name: 'Star Power'/.test(game) && /ammo: STAR_POWER_AMMO/.test(game) && /diameter: STAR_POWER_DIAMETER/.test(game) && /radius: STAR_POWER_RADIUS/.test(game), 'weapon definition with 80 cm diameter / 0.4 m radius');
  assert.ok(game.includes("{ type: 'starpower', weight: 1 }"), 'powerup entry');

  const proj = read('src/projectiles.js');
  assert.ok(proj.includes('spawnSun(x, y, z, dir, opts = {}) {') && proj.includes('this.suns.push(sun)') && proj.includes('this.suns.length = 0'), 'ProjectileSystem suns pool + spawn');
  assert.ok(proj.includes('updateSuns(dt, ctx, planets, powerups = [], ships = []) {') && proj.includes('this.updateSuns(dt, ctx, planets, powerups, ships);'), 'Suns updated every frame');
  assert.ok(proj.includes('segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + s.radius)'), 'swept collision uses the 0.4 m Sun radius');

  const shaders = read('src/shaders.js');
  assert.ok(shaders.includes('export const STAR_POWER_VS') && shaders.includes('export const STAR_POWER_FS') && shaders.includes('uniform float uHalo;'), 'Star Power sun shader pair');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('STAR_POWER_VS') && scene.includes('STAR_POWER_FS') && scene.includes("createProgram(gl, STAR_POWER_VS, STAR_POWER_FS, 'star-power-sun')"), 'sun shader program compiled');
  assert.ok(scene.includes('if (suns && suns.length > 0) {') && scene.includes('for (const sun of suns) {') && scene.includes('m4scale(radius)') && scene.includes('m4scale(radius * 1.24 * pulse)'), 'suns drawn as photosphere + additive corona');
  const main = read('src/main.js');
  assert.equal((main.match(/suns: game\.projectiles\.suns/g) || []).length, 2, 'main passes suns to renderView in both XR and desktop');
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes("check('star-power-sun', STAR_POWER_VS, STAR_POWER_FS)"), 'shader-check includes star-power-sun');

  const audio = read('src/audio.js');
  assert.ok(audio.includes("starpower: 'audio/voice/starpower.wav'") && audio.includes('starPower(typeIndex = 0) {'), 'voice line + audio synth');

  const loader = read('tests/loader.test.mjs');
  assert.ok(loader.includes('171 pre-calculated') && loader.includes('files.length, 171') && loader.includes('voiceBuffers.size, 156'), 'loader counts updated to 171 assets / 156 voice lines');

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 46 powerups');
  assert.ok(html.includes('a Star Power that fires a giant glowing yellow, green or red sun that makes anything it hits explode instantly'), 'landing copy describes Star Power (yellow, green, red suns, instant explosion)');
  const landing = html.slice(html.indexOf('id="landing"'), html.indexOf('id="xr-overlay"'));
  assert.ok(!/\bcm\b|centimet/i.test(landing), 'no cm / centimetre text on the landing page');

  const readme = read('README.md');
  assert.ok(readme.includes('**Star Power**') && readme.includes('STAR_POWER_DIAMETER = 0.8') && readme.includes('STAR_POWER_RADIUS = 0.4') && readme.includes('80 cm') && readme.includes('Yellow Sun') && readme.includes('Green Sun') && readme.includes('Red Sun') && readme.includes('instantly'), 'README documents Star Power (80 cm suns, Yellow/Green/Red, instant explosions)');
  assert.ok(/156 weapons/.test(readme) && /155 crystals|155 crystal/.test(readme) && /1\/155/.test(readme), 'README counts updated');
  assert.ok(read('package.json').includes('node tests/starpower.test.mjs'), 'test script runs the Star Power tests');
});

console.log(`\n${passed} Star Power tests passed.`);
