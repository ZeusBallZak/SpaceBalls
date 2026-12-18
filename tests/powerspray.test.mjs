// Power Spray weapon tests: `node tests/powerspray.test.mjs`
// A high-pressure water spray gun: water droplets wash objects' textures clean
// — planets lose their stripes/patterns, spaceships lose all their rust.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP, POWERUP_RADIUS, POWERUP_BOUND_RADIUS, POWERUP_LIFETIME } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { PLANET_FS, PLANET_PROGRAMS, SHIP_FS } from '../src/shaders.js';
import {
  POWER_SPRAY_COLOR,
  POWER_SPRAY_WATER_COLOR,
  POWER_SPRAY_SPLASH_COLOR,
  POWER_SPRAY_AMMO,
  POWER_SPRAY_COOLDOWN,
  POWER_SPRAY_DROPLETS,
  POWER_SPRAY_SPREAD,
  POWER_SPRAY_SPEED,
  POWER_SPRAY_LIFE,
  POWER_SPRAY_RADIUS,
  POWER_SPRAY_DRAG,
  POWER_SPRAY_GRAVITY,
  POWER_SPRAY_CLEAN_PER_HIT,
  POWER_SPRAY_PAINT_REMOVED,
  POWER_SPRAY_MIST_PARTICLES,
  powerSprayCleanAfter,
  powerSprayPaintAfter,
} from '../src/powerspray.js';
import { VOICE_LINES, AudioFx } from '../src/audio.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEAD = [0, 1.6, 0.4];
const RAY = { origin: HEAD.slice(), dir: [0, 0, -1] };
const UP = { origin: HEAD.slice(), dir: [0, 1, 0] };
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
  const audio = {
    powerSprayCalls: 0, shoots: 0, hits: 0, explosions: 0, pickups: 0, airbrushCalls: 0,
    powerSpray() { this.powerSprayCalls++; },
    airbrush() { this.airbrushCalls++; },
    shoot() { this.shoots++; },
    hit() { this.hits++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
  };
  const debris = { chunks: [], calls: [], shipCalls: [], clear() { this.calls.length = 0; this.shipCalls.length = 0; }, shatter(...a) { this.calls.push(a); }, shatterShip(...a) { this.shipCalls.push(a); } };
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

function addShip(game, x = 0, y = 1.6, z = -1.0) {
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true, 'ship spawned');
  const ship = game.ships[game.ships.length - 1];
  ship.startX = x; ship.startY = y; ship.startZ = z;
  ship.x = x; ship.y = y; ship.z = z;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.length = 999;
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
test('Power Spray is a 100-tick high-pressure water spray gun weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.powerspray;
  assert.ok(def, 'WEAPONS.powerspray exists');
  assert.equal(def.name, 'Power Spray');
  assert.equal(def.ammo, 100, '100 spray ticks per crystal');
  assert.equal(def.cooldown, 0.06);
  assert.equal(def.droplets, 3, 'three water droplets per spray tick');
  assert.equal(def.spread, 0.09);
  assert.equal(def.speed, 12);
  assert.equal(def.life, 0.4);
  assert.equal(def.radius, 0.1);
  assert.equal(def.drag, 1.4);
  assert.equal(def.gravity, 0.9);
  assert.equal(def.cleanPerHit, 0.12);
  assert.equal(def.paintRemoved, 0.25);
  assert.equal(POWER_SPRAY_AMMO, 100);
  assert.equal(POWER_SPRAY_COOLDOWN, 0.06);
  assert.equal(POWER_SPRAY_DROPLETS, 3);
  assert.equal(POWER_SPRAY_SPREAD, 0.09);
  assert.equal(POWER_SPRAY_SPEED, 12.0);
  assert.equal(POWER_SPRAY_LIFE, 0.4);
  assert.equal(POWER_SPRAY_RADIUS, 0.1);
  assert.equal(POWER_SPRAY_DRAG, 1.4);
  assert.equal(POWER_SPRAY_GRAVITY, 0.9);
  assert.equal(POWER_SPRAY_CLEAN_PER_HIT, 0.12);
  assert.equal(POWER_SPRAY_PAINT_REMOVED, 0.25);
  assert.equal(POWER_SPRAY_MIST_PARTICLES, 4);
  assert.deepEqual(POWER_SPRAY_WATER_COLOR, [0.55, 0.85, 1.0]);
  assert.deepEqual(POWER_SPRAY_SPLASH_COLOR, [0.78, 0.95, 1.0]);
  // clean / paint helpers
  assert.ok(near(powerSprayCleanAfter(0, 1), 0.12, 1e-12));
  assert.ok(near(powerSprayCleanAfter(0.5, 1), 0.62, 1e-12));
  assert.equal(powerSprayCleanAfter(0.95, 1), 1, 'clean caps at 1');
  assert.equal(powerSprayCleanAfter(1, 5), 1, 'stays spotless');
  assert.equal(powerSprayCleanAfter(0, 9), 1, '9 hits = spotless (9 × 0.12 = 1.08 → 1)');
  assert.ok(near(powerSprayCleanAfter(0, 2, 0.2), 0.4, 1e-12), 'custom per-hit amount');
  assert.ok(near(powerSprayPaintAfter(0.8, 1), 0.55, 1e-12));
  assert.equal(powerSprayPaintAfter(0.2, 1), 0, 'paint floors at 0');
  assert.equal(powerSprayPaintAfter(0, 3), 0);
  assert.ok(near(powerSprayPaintAfter(0.9, 2), 0.4, 1e-12));

  for (let i = 0; i < 3; i++) assert.equal(def.color[i], POWER_SPRAY_COLOR[i], `crystal colour component ${i}`);
  assert.ok(POWER_SPRAY_COLOR[1] > 0.55 && POWER_SPRAY_COLOR[2] > 0.8 && POWER_SPRAY_COLOR[0] < 0.3, 'pressure-wash blue crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'powerspray') continue;
    const same = w.color.every((v, i) => Math.abs(v - POWER_SPRAY_COLOR[i]) < 1e-9);
    assert.ok(!same, `Power Spray colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  const iFan = order.indexOf('fan');
  const iPS = order.indexOf('powerspray');
  const iHom = order.indexOf('homing');
  assert.equal(iPS, iFan + 1, 'Power Spray comes right after Fan');
  assert.equal(iPS + 1, iHom, 'Homing Missiles comes right after Power Spray');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('powerspray'), 'Power Spray crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  const N = 14400;
  for (let i = 0; i < N; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/${N})`);
  assert.ok(Math.abs(picks.powerspray / N - 1 / 155) < 0.02, `Power Spray pick rate ~1/155 (${picks.powerspray}/${N})`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'powerspray' && guard < 150);
  assert.equal(game.weapon.type, 'powerspray', 'cycleWeapon reaches Power Spray');
  assert.equal(game.weapon.ammo, 100);
  assert.equal(game.cycleWeapon(), 'homing', 'next weapon after Power Spray is Homing Missiles');
  assert.equal(game.cycleWeapon(-1), 'powerspray');
  assert.equal(game.cycleWeapon(-1), 'fan', 'previous weapon before Power Spray is Fan');
  assert.equal(game.cycleWeapon(-1), 'starpower', 'previous weapon before Fan is Star Power');

  assert.equal(VOICE_LINES.powerspray, 'audio/voice/powerspray.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.powerspray)), 'powerspray.wav voice line exists');
  const script = fs.readFileSync(path.join(root, 'scripts/generate-voice.ps1'), 'utf8');
  assert.ok(script.includes('"powerspray"') && script.includes('Power spray!'), 'voice generation script includes Power Spray');
});

// ------------------------------------------------------- droplets & mist ----
test('one trigger tick sprays 3 fast water droplets in a tight cone plus fine water mist; droplets fly, drag, fall lightly, expire and emit no beams', () => {
  const { game, effects, audio } = makeGame(33);
  game.reset();
  game.setStars([]);
  game.setWeapon('powerspray');
  const before = effects.particles.length;
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'powerspray');
  assert.equal(res.droplets, 3);
  assert.equal(game.weapon.type, 'powerspray');
  assert.equal(game.weapon.ammo, 99, 'one ammo per spray tick');
  assert.equal(audio.powerSprayCalls, 1, 'high-pressure spray sound once per tick');
  assert.equal(audio.shoots, 0, 'generic shoot sound not used');
  assert.equal(audio.airbrushCalls, 0, 'airbrush sound not used');

  const bs = game.projectiles.bullets;
  assert.equal(bs.length, 3, '3 water droplets in flight');
  for (const b of bs) {
    assert.equal(b.kind, 'waterdrop');
    assert.equal(b.radius, 0.1);
    assert.equal(b.drag, 1.4);
    assert.equal(b.buoyancy, -0.9, 'light downward pull (negative buoyancy)');
    assert.equal(b.tracer, 0, 'no beam');
    assert.equal(b.width, 0);
    assert.equal(b.cleanAmount, 0.12);
    for (let i = 0; i < 3; i++) assert.ok(near(b.color[i], POWER_SPRAY_WATER_COLOR[i], 1e-12), 'water-blue droplet');
    assert.ok(b.life >= 0.4 * 0.85 - 1e-9 && b.life <= 0.4 * 1.12 + 1e-9, '0.4 s life ±');
    const l = Math.hypot(b.vx, b.vy, b.vz);
    assert.ok(l >= 12 * 0.88 - 1e-9 && l <= 12 * 1.12 + 1e-9, '12 m/s high-pressure jet speed ±');
    assert.ok(near(b.x, 0, 1e-12) && near(b.y, 1.6, 1e-12) && near(b.z, 0.4 - 0.12, 1e-12), 'droplets spawn 12 cm ahead at the spray gun nozzle');
    const ang = Math.acos(Math.max(-1, Math.min(1, -b.vz / l)));
    assert.ok(ang <= 0.09 + 1e-6, `droplet inside the 0.09 rad spray cone (${ang})`);
  }
  assert.equal(game.projectiles.getBeams().length, 0, 'water droplets are not drawn as beams');

  // fine water mist puffs from the nozzle
  const mist = effects.particles.slice(before);
  assert.ok(mist.length >= POWER_SPRAY_MIST_PARTICLES, 'water mist puffs emitted');
  assert.ok(mist.every((p) => p.b >= p.r && p.a > 0 && p.vz < 0 && p.life > 0), 'pale-blue forward mist puffs');

  // flight: droplets move forward, slow by drag and are pulled lightly down
  const z0 = bs[0].z, speed0 = Math.hypot(bs[0].vx, bs[0].vy, bs[0].vz);
  step(game, 0.1);
  const flying = game.projectiles.bullets;
  assert.ok(flying.length >= 1, 'droplets still flying after 0.1 s');
  const b0 = flying[0];
  assert.ok(b0.z < z0 - 0.8, 'droplets travel forward fast');
  assert.ok(Math.hypot(b0.vx, b0.vy, b0.vz) < speed0, 'air drag slows the spray');
  assert.ok(b0.vy < 0, 'droplets arc gently downward');
  step(game, 0.6);
  assert.equal(game.projectiles.bullets.length, 0, 'all droplets expire after their ~0.4 s life');
  assert.equal(audio.hits, 0);
  assert.equal(audio.explosions, 0);
});

// ------------------------------------------------------- cleaning planets ---
test('spraying a planet washes its texture clean: clean climbs 0 → 1 (stripes washed away) as droplets hit, paint + makeovers rinse off, harmless, stops at 1', () => {
  const { game, effects, audio, debris, explosions } = makeGame(51);
  game.reset();
  game.setStars([]);
  const P = addPlanet(game, 0, 1.6, -1.0, 0.28);
  // a striped gas giant with purple airbrush paint and layered makeovers
  P.type = 1;
  P.pattern = 10;
  P.paint = 0.8;
  P.kitty = { age: 1, seed: 3 };
  P.disco = { age: 1, seed: 4 };
  P.glitch = { age: 1, seed: 5, hits: 1, axis: 'x', sign: 1, turn: Math.PI / 2 };
  const hp0 = P.hp;
  assert.equal(P.clean, undefined, 'planets start unclean (no clean field yet)');
  game.setWeapon('powerspray');

  const pBefore = effects.particles.length;
  game.fire(RAY, 'test');
  step(game, 0.25);
  assert.equal(game.projectiles.bullets.length, 0, 'all droplets landed or expired');
  const hits1 = Math.round((P.clean || 0) / POWER_SPRAY_CLEAN_PER_HIT);
  assert.ok(hits1 >= 1 && hits1 <= 3, `at least one droplet cleaned the planet (clean ${P.clean})`);
  assert.ok(near(P.clean, hits1 * POWER_SPRAY_CLEAN_PER_HIT, 1e-12), 'each droplet adds exactly 0.12 clean');
  assert.equal(P.clean < 1 || hits1 === 3, true);
  assert.equal(P.hp, hp0, 'spraying deals NO damage');
  assert.equal(PLANET_HP, 3);
  assert.equal(game.destroyed, 0);
  assert.equal(game.score, 0);
  assert.equal(debris.calls.length, 0, 'no debris');
  assert.equal(explosions.calls.length, 0, 'no explosion');
  assert.equal(audio.hits, 0, 'no damage hit sound');
  assert.equal(audio.explosions, 0);
  assert.ok(P.paint < 0.8, `airbrush paint starts washing off (${P.paint})`);
  assert.equal(P.kitty, null, 'Kitty makeover rinsed off');
  assert.equal(P.disco, null, 'Disco makeover rinsed off');
  assert.equal(P.glitch, null, 'Glitch filter rinsed off');
  assert.ok(effects.particles.length > pBefore, 'clean-water splash burst spawned');
  const splashes = effects.particles.filter((p) => near(p.r, POWER_SPRAY_SPLASH_COLOR[0], 1e-9) && near(p.g, POWER_SPRAY_SPLASH_COLOR[1], 1e-9) && near(p.b, POWER_SPRAY_SPLASH_COLOR[2], 1e-9));
  assert.ok(splashes.length > 0, 'water-splash particles use POWER_SPRAY_SPLASH_COLOR');

  // keep spraying until the planet is completely spotless
  let prevClean = P.clean;
  let ticks = 1;
  while (P.clean < 1 && ticks < 12) {
    game.fire(RAY, 'test');
    step(game, 0.25);
    ticks++;
    assert.ok(P.clean >= prevClean, 'clean never decreases');
    assert.ok(P.clean <= 1, 'clean never exceeds 1');
    assert.equal(P.hp, hp0, 'still completely harmless');
    assert.equal(P.paint, 0, 'airbrush paint completely washed off');
    prevClean = P.clean;
  }
  assert.equal(P.clean, 1, 'planet becomes spotless (clean = 1)');
  assert.ok(ticks >= 3 && ticks <= 9, `took a few ticks of spray to clean (${ticks} ticks)`);
  assert.equal(game.planets.includes(P), true, 'planet still alive and spotless');
  assert.equal(game.weapon.ammo, 100 - ticks);
  // extra water on an already spotless planet keeps it at 1 and harmless
  game.fire(RAY, 'test');
  step(game, 0.25);
  assert.equal(P.clean, 1);
  assert.equal(P.hp, hp0);
  assert.equal(game.score, 0);
});

// ------------------------------------------------------- cleaning ships -----
test('spraying a spaceship washes all the rust away: ship.clean climbs 0 → 1 and paint rinses off, harmless, still flying', () => {
  const { game, audio, debris, explosions } = makeGame(61);
  game.reset();
  game.setStars([]);
  const ship = addShip(game, 0, 1.6, -1.0);
  ship.paint = 0.75;
  assert.equal(ship.clean, undefined, 'ships start rusty (no clean field yet)');
  game.setWeapon('powerspray');
  game.fire(RAY, 'test');
  step(game, 0.25);
  assert.ok((ship.clean || 0) >= POWER_SPRAY_CLEAN_PER_HIT - 1e-9, `first spray tick cleans the hull (clean ${ship.clean})`);
  assert.ok(ship.paint < 0.75, `hull paint washes off (${ship.paint})`);
  assert.equal(game.ships.includes(ship), true, 'spaceship does not explode from water');
  assert.equal(game.shipsDestroyed, 0);
  assert.equal(game.score, 0);
  assert.equal(debris.shipCalls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);

  let prev = ship.clean;
  let ticks = 1;
  while (ship.clean < 1 && ticks < 12) {
    game.fire(RAY, 'test');
    step(game, 0.25);
    ticks++;
    assert.ok(ship.clean >= prev && ship.clean <= 1, 'ship clean climbs monotonically to 1');
    assert.equal(game.ships.includes(ship), true, 'ship still flying');
    assert.equal(ship.paint, 0, 'airbrush paint fully rinsed off the hull');
    prev = ship.clean;
  }
  assert.equal(ship.clean, 1, 'spaceship is completely rust-free (clean = 1)');
  assert.ok(ticks >= 3 && ticks <= 9, `took a few ticks to clean the ship (${ticks} ticks)`);
  assert.equal(game.shipsDestroyed, 0);
  assert.equal(game.score, 0);
  // spraying again keeps it spotless and harmless
  game.fire(RAY, 'test');
  step(game, 0.25);
  assert.equal(ship.clean, 1);
  assert.equal(game.ships.includes(ship), true);
});

// ------------------------------------------------------ ammo & pickup -------
test('100 ammo = 100 spray ticks then reverts to blaster; water also collects a powerup crystal it hits', () => {
  {
    const { game, audio } = makeGame(71);
    game.reset();
    game.setStars([]);
    addPowerup(game, 'shotgun', 0, 1.6, -1.0);
    game.setWeapon('powerspray');
    game.fire(RAY, 'test');
    step(game, 0.25);
    assert.equal(game.powerups.length, 0, 'water droplet collected the powerup crystal');
    assert.equal(game.weapon.type, 'shotgun');
    assert.deepEqual(game.drainCollected(), ['shotgun']);
    assert.equal(audio.pickups, 1);
  }
  {
    const { game, audio } = makeGame(72);
    game.reset();
    game.setStars([]);
    game.setWeapon('powerspray');
    for (let i = 1; i <= 100; i++) {
      const r = game.fire(UP, 'test');
      assert.equal(r.weapon, 'powerspray', `tick ${i} uses Power Spray`);
      assert.equal(r.droplets, 3);
      if (i < 100) {
        assert.equal(game.weapon.type, 'powerspray', `still Power Spray after tick ${i}`);
        assert.equal(game.weapon.ammo, 100 - i);
      }
      game.projectiles.clear();
    }
    assert.equal(audio.powerSprayCalls, 100, '100 spray ticks');
    assert.equal(game.weapon.type, 'blaster', 'after 100 spray ticks reverts to the blaster');
    assert.equal(game.weapon.ammo, Infinity);
  }
});

// -------------------------------------------------------- shader logic ------
test('cleaning shaders: planet uClean washes every pattern away into a polished palette surface; ship uClean removes all rust/grime/chips; scene feeds clean values', () => {
  assert.ok(PLANET_FS.includes('uniform float uClean;'), 'planet shader declares uClean');
  assert.ok(PLANET_FS.includes('float cleanK=clamp(uClean,0.0,1.0);') && PLANET_FS.includes('col=mix(col,cleanCol,cleanK);'), 'planet clean blend');
  assert.ok(PLANET_FS.includes('vec3 cleanCol=clean*(0.20+0.92*diff+0.34*wrap)'), 'clean planet is smooth two-tone palette');
  assert.ok(PLANET_PROGRAMS.length >= 5 && PLANET_PROGRAMS.every((prog) => prog.source.includes('uniform float uClean;') && prog.source.includes('col=mix(col,cleanCol,cleanK);')), 'every planet shader program supports cleaning');
  assert.ok(SHIP_FS.includes('uniform float uClean;'), 'ship shader declares uClean');
  assert.ok(SHIP_FS.includes('float cleanK = clamp(uClean, 0.0, 1.0);') && SHIP_FS.includes('vec3 fresh = vColor * 1.06;') && SHIP_FS.includes('col = mix(col, cleanCol, cleanK);'), 'ship clean blend substitutes spotless fresh paint');
  assert.ok(SHIP_FS.includes('if (cleanK > 0.001 && vGlow <= 0.5)'), 'glowing engines stay self-lit');
  const scene = fs.readFileSync(path.join(root, 'src/scene.js'), 'utf8');
  assert.ok(scene.includes("gl.uniform1f(p.u('uClean'), planet.clean || 0);"), 'planet pass sends planet.clean');
  assert.ok(scene.includes("gl.uniform1f(sp.u('uClean'), ship.clean || 0);"), 'ship pass sends ship.clean');
  assert.equal((scene.match(/gl\.uniform1f\(p\.u\('uClean'\), 0\);/g) || []).length, 1, 'planet debris pass resets uClean to 0');
  assert.equal((scene.match(/gl\.uniform1f\(prog\.u\('uClean'\), 0\);/g) || []).length, 2, 'watermelon + basketball passes reset uClean to 0');
  assert.equal((scene.match(/gl\.uniform1f\(sp\.u\('uClean'\), 0\);/g) || []).length, 1, 'ship debris resets uClean to 0');
});

// ------------------------------------------------------------- audio --------
test('AudioFx.powerSpray synthesizes a high-pressure water-jet hiss + pressure-pump throb, respects mute, works without noise buffer and swallows errors', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.powerSpray(), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const oscTypes = [];
    const tracks = [];
    const filterTypes = [];
    const gains = [];
    const param = (track = null) => ({
      value: 0,
      setValueAtTime(v) { if (track) track.start.push(v); },
      exponentialRampToValueAtTime(v) { if (track) track.ramps.push(v); },
    });
    const ctx = {
      state: 'running',
      resume() { return Promise.resolve(); },
      currentTime: 3.0,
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
      createGain() {
        const track = { start: [], ramps: [] };
        gains.push(track);
        return { gain: param(track), connect() {} };
      },
    };
    const fx = new AudioFx();
    fx.ctx = ctx;
    fx.master = { connect() {} };
    fx.noiseBuffer = withNoise ? {} : null;
    fx.muted = false;
    return { fx, started, oscTypes, tracks, filterTypes, gains };
  }

  const s = makeStub(true);
  s.fx.powerSpray();
  assert.equal(s.started.filter((k) => k === 'osc').length, 1, 'one pressure-pump throb oscillator');
  assert.equal(s.started.filter((k) => k === 'noise').length, 1, 'one water-jet hiss noise');
  assert.deepEqual(s.oscTypes.map((o) => o.type), ['triangle']);
  assert.ok(s.tracks[0].start[0] >= 118 && s.tracks[0].start[0] < 128, `pump starts ~118 Hz (${s.tracks[0].start[0]})`);
  assert.deepEqual(s.tracks[0].ramps, [92], 'pump drops to 92 Hz');
  const ftypes = s.filterTypes.map((f) => f.type);
  assert.ok(ftypes.includes('bandpass') && ftypes.includes('highpass'), 'band-pass + high-pass bright water hiss');
  assert.ok(s.gains.length >= 2, 'separate hiss + pump gains');

  const s2 = makeStub(false);
  s2.fx.powerSpray();
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no hiss noise without a noise buffer');
  assert.equal(s2.started.filter((k) => k === 'osc').length, 1, 'pump still runs');

  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.powerSpray();
  assert.equal(s3.started.length, 0, 'muted = silent');

  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.powerSpray(), undefined, 'errors swallowed');
});

// -------------------------------------------------------------- wiring ------
test('wiring: Power Spray registration, water droplets, clean callbacks, planet/ship shaders, audio synth, landing page and README documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const game = read('src/game.js');
  assert.ok(game.includes("from './powerspray.js'"), 'imports powerspray module');
  assert.ok(game.includes("if (wtype === 'powerspray') return this.firePowerSpray(o, d, p0, def, sourceId);"), 'fire dispatch');
  assert.ok(game.includes('firePowerSpray(o, d, p0, def, sourceId) {') && game.includes("kind: 'waterdrop'"), 'Power Spray firing method');
  assert.ok(game.includes('cleanPlanet(planet, hitPoint, amount = POWER_SPRAY_CLEAN_PER_HIT) {') && game.includes('cleanShip(ship, hitPoint, amount = POWER_SPRAY_CLEAN_PER_HIT) {') && game.includes('cleanSplash(pos) {'), 'planet/ship cleaning methods');
  assert.ok(game.includes("if (proj.kind === 'waterdrop') {") && game.includes('this.cleanPlanet(planet, hitPoint, proj.cleanAmount ?? POWER_SPRAY_CLEAN_PER_HIT);') && game.includes('this.cleanShip(ship, hitPoint, proj.cleanAmount ?? POWER_SPRAY_CLEAN_PER_HIT);'), 'waterdrop hit callbacks clean instead of damaging');
  assert.ok(game.includes("if (typeof this.audio.powerSpray === 'function') this.audio.powerSpray();"), 'calls audio.powerSpray');
  assert.ok(/powerspray:\s*\{\s*name: 'Power Spray'/.test(game) && /ammo: POWER_SPRAY_AMMO/.test(game) && /cleanPerHit: POWER_SPRAY_CLEAN_PER_HIT/.test(game) && /paintRemoved: POWER_SPRAY_PAINT_REMOVED/.test(game), 'weapon definition');
  assert.ok(game.includes("{ type: 'powerspray', weight: 1 }"), 'powerup entry');

  const proj = read('src/projectiles.js');
  assert.ok(proj.includes('cleanAmount: opts.cleanAmount ?? 0,'), 'bullets carry cleanAmount');

  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('SHIP_VS') && shaderCheck.includes('SHIP_FS') && shaderCheck.includes("check('ship-hull-weathering', SHIP_VS, SHIP_FS)"), 'shader-check compiles the ship hull shader');

  const audio = read('src/audio.js');
  assert.ok(audio.includes("powerspray: 'audio/voice/powerspray.wav'") && audio.includes('powerSpray() {'), 'voice line + audio synth');

  const loader = read('tests/loader.test.mjs');
  assert.ok(loader.includes('171 pre-calculated') && loader.includes('files.length, 171') && loader.includes('voiceBuffers.size, 156'), 'loader counts updated to 171 assets / 156 voice lines');

  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('Hunt crystals for 155 powerups'), 'landing page shows 155 powerups');
  assert.ok(html.includes('a Power Spray high-pressure water gun that washes planets clean of their stripes and spaceships clean of their rust'), 'landing copy describes Power Spray cleaning stripes + rust');
  const landing = html.slice(html.indexOf('id="landing"'), html.indexOf('id="xr-overlay"'));
  assert.ok(!/\bcm\b|centimet/i.test(landing), 'no cm / centimetre text on the landing page');

  const readme = read('README.md');
  assert.ok(readme.includes('**Power Spray**') && readme.includes('high-pressure water') && readme.includes('POWER_SPRAY_CLEAN_PER_HIT = 0.12') && readme.includes('rust') && readme.includes('stripes') && readme.includes('uClean'), 'README documents Power Spray cleaning stripes + rust via uClean');
  assert.ok(/156 weapons/.test(readme) && /155 crystals|155 crystal/.test(readme) && /1\/155/.test(readme), 'README counts updated');
  assert.ok(read('package.json').includes('node tests/powerspray.test.mjs'), 'test script runs the Power Spray tests');
});

console.log(`\n${passed} Power Spray tests passed.`);
