// Flamethrower weapon + animated flame sprites tests: `node tests/flamethrower.test.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import {
  Game,
  WEAPONS,
  POWERUP_TYPES,
  FLAME_BURN_TIME,
  PLANET_HP,
  PLANET_SCORE,
} from '../src/game.js';
import { SHIP_SCORE } from '../src/ships.js';
import {
  FlameSprites,
  createFlameAtlas,
  FLAME_ATLAS_FPS,
  FLAME_MAX_SPRITES,
} from '../src/flames.js';
import { ProjectileSystem } from '../src/projectiles.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEAD = [0, 1.6, 0.4];
const RAY_FORWARD = { origin: HEAD.slice(), dir: [0, 0, -1] };
const PLACEMENT = {
  floorY: 0,
  roomMap: null,
  hitCandidates: [],
  bounds: { minX: -1.2, maxX: 1.2, minY: 0.9, maxY: 2.1, minZ: -3.4, maxZ: -1.5 },
  samplePoint: (r) => [r.range(-1.2, 1.2), r.range(0.9, 2.1), r.range(-3.4, -1.5)],
};
const CTX = { headPos: HEAD, floorY: 0, aimRays: [], placement: PLACEMENT, allowSpawn: false };

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

function makeGame(seed = 1) {
  const rng = createRng(seed);
  const effects = {
    particles: [],
    beams: [],
    bursts: 0,
    reset() { this.particles.length = 0; this.beams.length = 0; },
    spawnExplosion() {},
    spawnDust() {},
    spawnColorBurst() { this.bursts++; },
    addBeam() {},
    addParticle() {},
  };
  const audio = {
    shots: 0, explosions: 0, pickups: 0, missiles: 0, hits: 0, miniguns: 0, shotguns: 0, nuclears: 0, flames: 0,
    shoot() { this.shots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
    missile() { this.missiles++; },
    hit() { this.hits++; },
    minigun() { this.miniguns++; },
    shotgun() { this.shotguns++; },
    nuclear() { this.nuclears++; },
    flame() { this.flames++; },
  };
  const debris = {
    chunks: [],
    calls: [],
    shipCalls: [],
    clear() { this.calls.length = 0; this.shipCalls.length = 0; },
    shatter(planet, dir, opts) { this.calls.push({ planet, dir, opts }); },
    shatterShip(ship, dir, opts) { this.shipCalls.push({ ship, dir, opts }); },
  };
  const explosions = {
    sprites: [],
    calls: [],
    clear() { this.calls.length = 0; },
    spawn(pos, opts) { this.calls.push({ pos, opts }); },
  };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

function step(game, seconds, dt = 1 / 120) {
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) game.update(dt, CTX);
}

function addPlanet(game, x, y, z, radius = 0.2) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  game.planets.push(p);
  return p;
}

// ---------------------------------------------------------------- weapon ----
test('flamethrower is defined as a fifth weapon with a powerup crystal entry', () => {
  const def = WEAPONS.flamethrower;
  assert.ok(def, 'WEAPONS.flamethrower exists');
  assert.equal(def.name, 'Flamethrower');
  assert.equal(def.ammo, 100);
  assert.ok(def.cooldown > 0 && def.cooldown <= 0.06, 'rapid stream cadence');
  assert.ok(def.blobs >= 1 && def.spread > 0 && def.speed > 0 && def.life > 0);
  assert.equal(def.burn, 2.0, 'burning targets explode 2 s after ignition');
  assert.equal(FLAME_BURN_TIME, 2.0);
  assert.equal(def.color.length, 3);
  // crystal colour distinct from every other weapon
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'flamethrower') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `flamethrower colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');

  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('flamethrower'), 'flamethrower crystal can spawn');
  const totalWeight = POWERUP_TYPES.reduce((a, t) => a + t.weight, 0);
  assert.equal(totalWeight, 155, '155 equally weighted crystal types sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has the same spawn weight (equal chances)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);
  const ft = POWERUP_TYPES.find((t) => t.type === 'flamethrower');
  assert.equal(ft.weight, 1, 'flamethrower has the same spawn weight as every other powerup');

  const { game } = makeGame(3);
  const picks = {};
  for (let i = 0; i < 4000; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of ['shotgun', 'supershotgun', 'machinegun', 'duallasers', 'quadlaser', 'sinewavenator', 'starpower', 'fan', 'powerspray', 'homing', 'flamethrower', 'annihilator']) {
    assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/4000)`);
  }
  assert.ok(picks.flamethrower > 4000 * (1 / 155 - 0.025) && picks.flamethrower < 4000 * (1 / 155 + 0.025), `flamethrower pick rate matches equal 1/155 odds ${(picks.flamethrower / 4000).toFixed(1)}%`);
  console.log(`      flamethrower picked ${picks.flamethrower}/4000 (${(picks.flamethrower / 4000).toFixed(1)}%)`);
});

// ------------------------------------------------------------ flame atlas ---
test('procedural flame atlas: 16 looping animated frames of warm premultiplied fire', () => {
  const atlas = createFlameAtlas({ frames: 16, frameSize: 64, cols: 4 });
  assert.equal(atlas.frames, 16);
  assert.equal(atlas.cols, 4);
  assert.equal(atlas.rows, 4);
  assert.equal(atlas.width, 256);
  assert.equal(atlas.height, 256);
  assert.equal(atlas.data.length, 256 * 256 * 4);
  assert.ok(FLAME_ATLAS_FPS >= 12 && FLAME_ATLAS_FPS <= 30, `animation speed ${FLAME_ATLAS_FPS} fps`);
  const frames = [];
  for (let f = 0; f < atlas.frames; f++) {
    const col = f % atlas.cols;
    const row = Math.floor(f / atlas.cols);
    const x0 = col * atlas.frameSize;
    const y0 = row * atlas.frameSize;
    let opaque = 0;
    let sumR = 0, sumG = 0, sumB = 0, sumA = 0;
    for (let py = 0; py < atlas.frameSize; py++) {
      for (let px = 0; px < atlas.frameSize; px++) {
        const o = ((y0 + py) * atlas.width + (x0 + px)) * 4;
        const r = atlas.data[o], g = atlas.data[o + 1], b = atlas.data[o + 2], a = atlas.data[o + 3];
        // premultiplied alpha invariant
        assert.ok(r <= a + 1 && g <= a + 1 && b <= a + 1, `frame ${f}: premultiplied channel exceeds alpha`);
        if (a > 40) {
          opaque++;
          sumR += r; sumG += g; sumB += b; sumA += a;
        }
        // fully transparent border
        if (px === 0 || py === 0 || px === atlas.frameSize - 1 || py === atlas.frameSize - 1) {
          assert.equal(a, 0, `frame ${f}: border pixel (${px},${py}) is transparent`);
        }
      }
    }
    assert.ok(opaque > atlas.frameSize * atlas.frameSize * 0.05, `frame ${f} has visible flame (${opaque} px)`);
    // warm fire colours: red dominant, then green, little blue
    assert.ok(sumR > sumG && sumG > sumB, `frame ${f}: fire is warm (r>g>b)`);
    assert.ok(sumR / sumA > 0.75, `frame ${f}: hot bright flame`);
    frames.push(atlas.data.subarray(y0 * atlas.width * 4, (y0 + atlas.frameSize) * atlas.width * 4));
  }
  // frames are genuinely animated: consecutive frames differ, and the last
  // frame is closer to frame 0 than the midpoint is (seamless-ish loop)
  function frameDiff(fa, fb) {
    const x0 = (fa % atlas.cols) * atlas.frameSize;
    const y0 = Math.floor(fa / atlas.cols) * atlas.frameSize;
    const x1 = (fb % atlas.cols) * atlas.frameSize;
    const y1 = Math.floor(fb / atlas.cols) * atlas.frameSize;
    let diff = 0;
    for (let py = 0; py < atlas.frameSize; py++) {
      for (let px = 0; px < atlas.frameSize; px++) {
        const oa = ((y0 + py) * atlas.width + (x0 + px)) * 4;
        const ob = ((y1 + py) * atlas.width + (x1 + px)) * 4;
        diff += Math.abs(atlas.data[oa + 3] - atlas.data[ob + 3]);
      }
    }
    return diff;
  }
  const d01 = frameDiff(0, 1);
  const d08 = frameDiff(0, 8);
  const d150 = frameDiff(15, 0);
  assert.ok(d01 > 500, `consecutive frames animate (alpha diff ${d01})`);
  assert.ok(d08 > d01, `loop midpoint differs more than neighbours (${d08} > ${d01})`);
  assert.ok(d150 < d08, `loop wraps smoothly (last->first diff ${d150} < midpoint ${d08})`);
  console.log(`      flame atlas 16 frames, frame diffs: +1=${d01}, midpoint=${d08}, wrap=${d150}`);
});

// ----------------------------------------------------------- sprite pool ----
test('FlameSprites pool: motion, rise, fade timers, expiry, cap and clear', () => {
  const rng = createRng(7);
  const pool = new FlameSprites({ rng, maxSprites: 4 });
  assert.equal(FLAME_MAX_SPRITES >= 300, true, 'large enough pool for jets + burning targets');
  const s = pool.spawn(0, 1, 0, { vx: 1, vy: 0, vz: 0, size: 0.2, sizeEnd: 0.4, life: 0.5, rise: 1.0, drag: 1.0 });
  assert.equal(pool.sprites.length, 1);
  assert.equal(s.age, 0);
  assert.ok(s.frameOffset >= 0 && s.frameOffset < 1, 'random animation phase');
  assert.ok(Number.isFinite(s.rot) && Number.isFinite(s.loopRate));
  assert.equal(s.size, 0.2);
  assert.equal(s.sizeEnd, 0.4);
  pool.update(0.1);
  assert.ok(s.x > 0.09 && s.x < 0.1, `drag slows forward travel (x=${s.x.toFixed(4)})`);
  assert.ok(s.y > 0, `buoyancy lifts the flame (y=${s.y.toFixed(4)})`);
  assert.ok(s.age > 0.099 && s.age < 0.101);
  // default sizes: sizeEnd follows size
  const d = pool.spawn(0, 0, 0, { size: 0.3 });
  assert.ok(Math.abs(d.sizeEnd - 0.3 * 1.45) < 1e-9);
  // expiry removes sprites
  pool.update(0.6);
  assert.equal(pool.sprites.length, 0, 'expired flames are culled');
  // cap
  for (let i = 0; i < 10; i++) pool.spawn(i, 0, 0, { life: 5 });
  assert.equal(pool.sprites.length, 4, 'pool capped at maxSprites');
  pool.clear();
  assert.equal(pool.sprites.length, 0);
});

// --------------------------------------------------------- flame projectiles
test('flame blobs slow down with drag, rise, are short-ranged and draw no tracer beams', () => {
  const rng = createRng(11);
  const ps = new ProjectileSystem({ rng });
  ps.spawnBullet(0, 1.6, 0, [0, 0, -1], 7.0, {
    kind: 'flame', life: 0.5, radius: 0.15, color: [1, 0.5, 0.14], tracer: 0, width: 0, drag: 2.2, buoyancy: 1.0,
  });
  const b = ps.bullets[0];
  assert.equal(b.kind, 'flame');
  assert.equal(b.drag, 2.2);
  assert.equal(b.buoyancy, 1.0);
  assert.equal(ps.getBeams().length, 0, 'flames are fire sprites, not beam tracers');
  let minZ = Infinity, maxY = -Infinity, maxSpeed = 0;
  let prevSpeed = Math.hypot(b.vx, b.vy, b.vz);
  for (let i = 0; i < 60; i++) {
    ps.update(1 / 120, { planets: [], powerups: [], ships: [], roomMap: null });
    minZ = Math.min(minZ, b.z);
    maxY = Math.max(maxY, b.y);
    const sp = Math.hypot(b.vx, b.vy, b.vz);
    maxSpeed = Math.max(maxSpeed, sp);
  }
  assert.equal(ps.bullets.length, 0, 'flame blob expires');
  assert.ok(-minZ > 1.7 && -minZ < 2.6, `flame reach ${(-minZ).toFixed(2)} m is short-ranged`);
  assert.ok(maxY > 1.6, `flame rises with buoyancy (max y=${maxY.toFixed(3)})`);
  assert.ok(maxSpeed <= 7.0001, 'drag never speeds the flame up');
  // ordinary bullets are unaffected by the new physics
  const ps2 = new ProjectileSystem({ rng });
  ps2.spawnBullet(0, 1.6, 0, [0, 0, -1], 22, { kind: 'pellet', life: 0.5, tracer: 0.42, width: 0.016 });
  ps2.update(0.1, { planets: [], powerups: [], ships: [], roomMap: null });
  assert.ok(Math.abs(ps2.bullets[0].z + 2.2) < 1e-9, 'regular bullets travel at constant velocity');
  assert.equal(ps2.getBeams().length, 1, 'regular bullets still emit tracer beams');
});

// --------------------------------------------------- planet ignition + boom ---
test('flamethrower sets a planet on fire and it explodes exactly 2 seconds later', () => {
  const { game, audio, debris, explosions } = makeGame(5);
  game.reset();
  game.setStars([]);
  const planet = addPlanet(game, 0, 1.6, -1.6, 0.2);
  const hp0 = planet.hp;
  assert.equal(hp0, PLANET_HP);

  game.setWeapon('flamethrower');
  assert.equal(game.weapon.type, 'flamethrower');
  assert.equal(game.weapon.ammo, 100);
  const info = game.getWeaponInfo();
  assert.equal(info.name, 'Flamethrower');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 100);

  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'flamethrower');
  assert.equal(audio.flames, 1, 'flamethrower plays its own flame sound');
  assert.equal(audio.shots, 0);
  assert.equal(game.weapon.ammo, 99, 'stream tick consumes one fuel unit');
  const flamesInFlight = game.projectiles.bullets.filter((b) => b.kind === 'flame');
  assert.equal(flamesInFlight.length, WEAPONS.flamethrower.blobs, 'sprays the configured flame blobs per tick');
  assert.ok(game.flames.sprites.length > 0, 'muzzle flame sprites spawned');
  assert.equal(game.shotBeams.length, 0, 'no tracer beams for the flame jet');

  // advance until a flame blob reaches the planet and ignites it
  const dt = 1 / 120;
  let elapsed = 0;
  let ignitedAt = -1;
  while (elapsed < 1.0) {
    game.update(dt, CTX);
    elapsed += dt;
    if (planet.burnTimer > 0) {
      ignitedAt = elapsed;
      break;
    }
  }
  assert.ok(ignitedAt > 0, 'flames reach the planet and set it alight');
  assert.ok(planet.burnTimer > 1.9 && planet.burnTimer <= 2.0, `burn timer starts at ~2 s (${planet.burnTimer})`);
  assert.equal(planet.hp, hp0, 'burning does not deal HP damage immediately');
  assert.ok(game.planets.includes(planet), 'planet is still intact after ignition');
  assert.equal(debris.calls.length, 0, 'no debris yet');
  assert.equal(audio.explosions, 0, 'no explosion yet');
  assert.ok(game.flames.sprites.length > 0, 'flames wrap the burning planet');
  assert.equal(audio.flames, 1, 'pending flame blobs hitting the planet do not replay the flame tick');

  // still burning 1.85 s after ignition (with animated fire sprites around it)
  let sawBurnSprites = 0;
  let tSinceIgnite = 0;
  while (tSinceIgnite < 1.85) {
    game.update(dt, CTX);
    tSinceIgnite += dt;
    if (game.flames.sprites.length > 0) sawBurnSprites++;
  }
  assert.ok(sawBurnSprites > 100, 'burning planet is continuously emitting fire sprites');
  assert.ok(game.planets.includes(planet), 'planet has not exploded before 2 s');
  assert.ok(planet.burnTimer > 0.05 && planet.burnTimer < 0.25, `burn timer counts down (${planet.burnTimer.toFixed(3)} s left)`);
  assert.equal(audio.explosions, 0);

  // step past the 2 s mark: planet explodes with the full destruction payload
  let boomAt = -1;
  while (tSinceIgnite < 2.3) {
    game.update(dt, CTX);
    tSinceIgnite += dt;
    if (boomAt < 0 && !game.planets.includes(planet)) {
      boomAt = tSinceIgnite;
      break;
    }
  }
  assert.ok(boomAt > 0, 'planet exploded');
  assert.ok(boomAt >= 2.0 - 1e-6 && boomAt <= 2.0 + 2 * dt, `explosion happens 2 s after ignition (${boomAt.toFixed(3)} s)`);
  assert.equal(audio.explosions, 1, 'burning explosion plays the explosion sound');
  assert.equal(debris.calls.length, 1, 'planet shatters into Voronoi debris');
  assert.equal(debris.calls[0].planet, planet);
  assert.ok(explosions.calls.length >= 1, 'fireball explosion spawned');
  assert.equal(game.score, PLANET_SCORE, 'burning kill awards planet score');
  assert.equal(game.destroyed, 1);
  console.log(`      planet ignited at ${ignitedAt.toFixed(2)} s, exploded ${boomAt.toFixed(3)} s after ignition`);
});

// -------------------------------------------------- spaceship ignition + boom
test('flamethrower sets a spaceship on fire; it keeps flying and explodes 2 seconds later', () => {
  const { game, audio, debris, explosions } = makeGame(9);
  game.reset();
  game.setStars([]);
  // spawn a ship, then park its straight flight path in front of the player
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true, 'test ship spawned');
  const ship = game.ships[0];
  ship.startX = 0;
  ship.startY = 1.6;
  ship.startZ = -1.6;
  ship.x = 0;
  ship.y = 1.6;
  ship.z = -1.6;
  ship.dx = 0;
  ship.dy = 0;
  ship.dz = 0;
  ship.speed = 0;
  ship.fx = 0;
  ship.fy = 0;
  ship.fz = -1;
  ship.travelled = 0;

  game.setWeapon('flamethrower');
  game.fire(RAY_FORWARD, 'test');
  const dt = 1 / 120;
  let elapsed = 0;
  while (elapsed < 1.0 && !(ship.burnTimer > 0)) {
    game.update(dt, CTX);
    elapsed += dt;
  }
  assert.ok(ship.burnTimer > 1.9, `ship is burning (burnTimer=${ship.burnTimer})`);
  assert.ok(game.ships.includes(ship), 'burning ship is still flying');
  assert.equal(game.shipsDestroyed, 0, 'not destroyed instantly');
  assert.equal(audio.explosions, 0);
  assert.equal(ship.hp, ship.def.hp, 'burning replaces instant damage');

  let t = 0;
  let sawBurn = 0;
  while (t < 1.85) {
    game.update(dt, CTX);
    t += dt;
    if (game.flames.sprites.length > 0) sawBurn++;
  }
  assert.ok(sawBurn > 80, 'burning ship emits flame sprites');
  assert.ok(game.ships.includes(ship), 'ship survives until the 2 s burn timer ends');

  let boomAt = -1;
  while (t < 2.3) {
    game.update(dt, CTX);
    t += dt;
    if (boomAt < 0 && !game.ships.includes(ship)) {
      boomAt = t;
      break;
    }
  }
  assert.ok(boomAt >= 2.0 - 1e-6 && boomAt <= 2.0 + 2 * dt, `ship explodes 2 s after ignition (${boomAt.toFixed(3)} s)`);
  assert.equal(game.ships.length, 0);
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, SHIP_SCORE, 'burning ship kill awards ship score');
  assert.equal(debris.shipCalls.length, 1, 'ship breaks into blocky debris');
  assert.ok(explosions.calls.length >= 1, 'fireball spawned');
  assert.equal(audio.explosions, 1);
});

// -------------------------------------------------- stacking / cancel / reset
test('later flame hits do not reset the burn timer; other weapons can still destroy it early; reset clears flames', () => {
  const { game, audio } = makeGame(13);
  game.reset();
  game.setStars([]);
  const planet = addPlanet(game, 0, 1.6, -1.6, 0.2);
  game.setWeapon('flamethrower');
  game.fire(RAY_FORWARD, 'test');
  const dt = 1 / 120;
  let guard = 0;
  while (!(planet.burnTimer > 0) && guard++ < 240) game.update(dt, CTX);
  assert.ok(planet.burnTimer > 1.9);
  step(game, 0.7);
  const remainingBefore = planet.burnTimer;
  assert.ok(remainingBefore < 1.4, `timer running (${remainingBefore.toFixed(2)} s left)`);
  // flame it again: still burning, timer must keep counting down (no reset)
  game.fire(RAY_FORWARD, 'test');
  step(game, 0.25);
  assert.ok(planet.burnTimer > 0 && planet.burnTimer < remainingBefore, `re-ignition does not reset timer (${planet.burnTimer.toFixed(3)} < ${remainingBefore.toFixed(3)})`);
  assert.equal(game.ignitePlanet(planet, [0, 1.6, -1.5], [0, 0, -1]), false, 'ignitePlanet returns false when already burning');
  // blast it with the blaster before the timer runs out: normal 3-hit kill
  game.setWeapon('blaster');
  let hits = 0;
  let destroyed = false;
  while (!destroyed && hits < 4) {
    const r = game.fire(RAY_FORWARD, 'test');
    if (r.hit) hits++;
    destroyed = r.destroyed;
  }
  assert.equal(hits, 3, 'blaster still needs 3 hits on a burning planet');
  assert.equal(destroyed, true);
  assert.ok(!game.planets.includes(planet));
  assert.equal(audio.explosions, 1, 'one explosion for the early blaster kill (burn timer does not fire again)');
  // step well past the old burn deadline: no second explosion
  step(game, 2.5);
  assert.equal(audio.explosions, 1, 'no duplicate burning explosion after early destruction');
  // reset clears flame sprites + flame projectiles
  game.flames.spawn(0, 1.6, -1, { life: 5 });
  assert.ok(game.flames.sprites.length > 0);
  game.reset();
  assert.equal(game.flames.sprites.length, 0, 'reset clears flame sprites');
  assert.equal(game.projectiles.bullets.length, 0, 'reset clears flame projectiles');
  assert.equal(game.weapon.type, 'blaster');
});

test('flamethrower flame sprites are twice as dense (doubled emission counts)', () => {
  assert.ok(FLAME_MAX_SPRITES >= 900, 'flame sprite pool doubled to hold the denser trail');
  const { game } = makeGame(19);
  game.reset();
  game.setStars([]);
  game.setWeapon('flamethrower');
  game.weapon.ammo = 1e9;
  // spray into empty space for 1 s: jet traffic roughly doubles vs the old 0.05 s cadence
  const rayUp = { origin: [0, 1.6, 0.4], dir: [0, 1, 0] };
  const dt = 1 / 120;
  let t = 0;
  let nextShot = 0;
  while (t < 1.0) {
    if (t >= nextShot) {
      game.fire(rayUp, 'test');
      nextShot += WEAPONS.flamethrower.cooldown;
    }
    game.update(dt, CTX);
    t += dt;
  }
  const live = game.flames.sprites.length;
  assert.ok(live > 120, `doubled jet/muzzle sprite density produces a dense flame trail (${live} live sprites, ~2x the old ~70)`);
  assert.ok(live <= FLAME_MAX_SPRITES, 'stays within the raised pool cap');
  console.log(`      ${live} live flamethrower flame sprites after 1 s of stream (2x density)`);
  // source-level cadence checks: every emission interval / count doubled
  const src = fs.readFileSync(path.join(root, 'src', 'game.js'), 'utf8');
  assert.ok(src.includes('b.fxTimer = 0.025;'), 'jet trailing emission interval halved (0.05 s -> 0.025 s)');
  assert.ok(src.includes('nozzle (2x density: 4 per tick)'), 'muzzle sprites doubled to 4 per tick');
  assert.ok(src.includes('this.emitBurnFlames(p, p.radius, dt, 0.014)'), 'burning planet flame emit interval halved (0.028 -> 0.014)');
  assert.ok(src.includes('this.emitBurnFlames(s, s.boundR || 0.3, dt, 0.013)'), 'burning ship flame emit interval halved (0.026 -> 0.013)');
  assert.ok(src.includes('igniteBurst(pos, sizeBase = 0.09, count = 12)'), 'ignition burst doubled (6 -> 12)');
  const scene = fs.readFileSync(path.join(root, 'src', 'scene.js'), 'utf8');
  assert.ok(scene.includes('const MAX_FLAME_SPRITES = 960;'), 'renderer flame buffer doubled too');
});

test('flamethrower fuel runs out and reverts to the blaster', () => {
  const { game } = makeGame(17);
  game.reset();
  game.setStars([]);
  game.setWeapon('flamethrower');
  let shots = 0;
  for (let i = 0; i < 200 && game.weapon.type === 'flamethrower'; i++) {
    const r = game.fire({ origin: [0, 1.6, 0.4], dir: [0, 1, 0] }, 'test');
    assert.equal(r.weapon, 'flamethrower');
    shots++;
  }
  assert.equal(shots, 100, '100 fuel ticks');
  assert.equal(game.weapon.type, 'blaster', 'reverts to blaster when empty');
  assert.equal(game.weapon.ammo, Infinity);
  assert.ok(game.flames.sprites.length > 0, 'flame sprites linger briefly after fuel runs out');
});

// ------------------------------------------------------------ wiring checks
test('flamethrower + flame sprite wiring in scene, shaders, main and audio', () => {
  const scene = fs.readFileSync(path.join(root, 'src', 'scene.js'), 'utf8');
  assert.ok(scene.includes('setFlameAtlas(atlas)') && scene.includes('this.flameAtlasTex'), 'renderer uploads the flame atlas');
  assert.ok(scene.includes('flames && flames.length > 0 && this.flameAtlasTex'), 'renderer has an animated flame sprite pass');
  assert.ok(scene.includes('FLAME_ATLAS_FPS') && scene.includes('this.flameData'), 'flames loop the atlas frames');
  assert.ok(scene.includes('MAX_FLAME_SPRITES'), 'dedicated flame sprite capacity');
  const sh = fs.readFileSync(path.join(root, 'src', 'shaders.js'), 'utf8');
  assert.ok(sh.includes('layout(location = 3) in float iAlpha;') && sh.includes('outColor = texture(uAtlas, uv) * vAlpha;'), 'sprite shader supports per-sprite alpha');
  const main = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  assert.ok(main.includes('createFlameAtlas({ frames: 16, frameSize: 64, cols: 4 })') && main.includes('renderer.setFlameAtlas(flameAtlas)'), 'main builds and uploads the flame atlas');
  assert.equal(main.split('flames: game.flames.sprites').length - 1, 2, 'both XR and desktop views render flame sprites');
  const audio = fs.readFileSync(path.join(root, 'src', 'audio.js'), 'utf8');
  assert.ok(audio.includes('flame() {'), 'AudioFx has a dedicated synthesized flamethrower sound');
  const gameSrc = fs.readFileSync(path.join(root, 'src', 'game.js'), 'utf8');
  assert.ok(gameSrc.includes('fireFlamethrower(') && gameSrc.includes("this.audio.flame()"), 'game plays the flamethrower sound');
  assert.ok(gameSrc.includes('ignitePlanet(') && gameSrc.includes('igniteShip('), 'ignition helpers exist');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('flamethrower'), 'landing page mentions the flamethrower');
  const check = fs.readFileSync(path.join(root, 'tests', 'shader-check.html'), 'utf8');
  assert.ok(check.includes("check('fireball-flame-sprites', FIREBALL_VS, FIREBALL_FS)"), 'shader-check compiles the billboard sprite shader');
});

console.log(`\n${passed} flamethrower tests passed.`);
