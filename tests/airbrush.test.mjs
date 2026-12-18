// Airbrush weapon tests: `node tests/airbrush.test.mjs`
// Harmless purple paint spray: paints planets and spaceships, never damages
// or destroys anything. Also checks the rebalanced comet / banana speeds.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import {
  Game,
  WEAPONS,
  POWERUP_TYPES,
  PLANET_HP,
  AIRBRUSH_PAINT_COLOR,
  AIRBRUSH_PAINT_PER_HIT,
} from '../src/game.js';
import { ProjectileSystem } from '../src/projectiles.js';
import { PLANET_PROGRAMS, SHIP_FS, PLANET_FS } from '../src/shaders.js';
import { VOICE_LINES, AudioFx } from '../src/audio.js';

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
    bursts: [],
    reset() { this.particles.length = 0; this.beams.length = 0; },
    spawnExplosion() {},
    spawnDust() {},
    spawnColorBurst(pos, color, count, burstRng) {
      this.bursts.push({ pos: pos.slice(), color: color.slice(), count });
      // still spawn real particles so the spray mist is visible
      for (let i = 0; i < (count || 0); i++) {
        this.particles.push({ x: pos[0], y: pos[1], z: pos[2], vx: 0, vy: 0, vz: 0, size: 0.02, r: color[0], g: color[1], b: color[2], a: 1, life: 0.4, maxLife: 0.4, drag: 0, gravity: 0 });
      }
    },
    addBeam() {},
    addParticle(p) { this.particles.push(p); },
  };
  const audio = {
    airbrushes: 0,
    shots: 0, explosions: 0, pickups: 0,
    shoot() { this.shots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
    airbrush() { this.airbrushes++; },
  };
  const debris = {
    calls: [], shipCalls: [],
    clear() { this.calls.length = 0; this.shipCalls.length = 0; },
    shatter(planet, dir, opts) { this.calls.push({ planet, dir, opts }); },
    shatterShip(ship, dir, opts) { this.shipCalls.push({ ship, dir, opts }); },
  };
  const explosions = {
    calls: [],
    clear() { this.calls.length = 0; },
    spawn(pos, opts) { this.calls.push({ pos, opts }); },
  };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

function addPlanet(game, x, y, z, radius = 0.22) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  game.planets.push(p);
  return p;
}

// ---------------------------------------------------------------- weapon ----
test('airbrush is a harmless purple paint weapon with 42 weapons and 155 crystal types total', () => {
  const def = WEAPONS.airbrush;
  assert.ok(def, 'WEAPONS.airbrush exists');
  assert.equal(def.name, 'Airbrush');
  assert.ok(def.ammo >= 20, 'enough spray ticks to paint several targets');
  assert.ok(def.cooldown > 0 && def.cooldown <= 0.1, 'rapid continuous spray ticks');
  assert.ok(def.speed > 0 && def.life > 0 && def.radius > 0 && def.spread > 0 && def.droplets >= 1);
  assert.equal(def.paint, AIRBRUSH_PAINT_PER_HIT);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], AIRBRUSH_PAINT_COLOR[i], `crystal colour component ${i} matches the paint colour`);
  // purple: blue and red clearly dominate green
  assert.ok(AIRBRUSH_PAINT_COLOR[0] > 0.5 && AIRBRUSH_PAINT_COLOR[2] > 0.7, 'paint is a bright purple');
  assert.ok(AIRBRUSH_PAINT_COLOR[1] < 0.3, 'purple has very little green');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'airbrush') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `airbrush colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');

  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('airbrush'), 'airbrush crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equally weighted crystal types sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has the same spawn weight (equal chances)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);
  const at = POWERUP_TYPES.find((t) => t.type === 'airbrush');
  assert.equal(at.weight, 1, 'airbrush has the same spawn weight as every other powerup');

  const { game } = makeGame(3);
  const picks = {};
  for (let i = 0; i < 4000; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of ['shotgun', 'supershotgun', 'machinegun', 'duallasers', 'quadlaser', 'sinewavenator', 'starpower', 'fan', 'powerspray', 'homing', 'triplemissile', 'flamethrower', 'banana', 'comet', 'watermelon', 'stickybomb', 'basketball', 'airbrush', 'imploder', 'mushroom', 'lightning', 'fart', 'beer', 'proteinbar', 'cupid', 'boomerang', 'flood', 'snow', 'rain', 'kitty', 'roodooken', 'comeoverhere', 'wind', 'rift', 'spin', 'dance', 'ascension', 'sakura', 'disco', 'glitch', 'misterfreeze', 'buzzswarm', 'roboto', 'cubeworld', 'abundance', 'ooocolors', 'slowmotion', 'annihilator']) {
    assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/4000)`);
  }
  console.log(`      airbrush picked ${picks.airbrush}/4000 (${(picks.airbrush / 4000).toFixed(1)}%)`);
});

test('comet is 25% of its previous 8.5 m/s speed and banana is 50% of its previous 3 m/s speed', () => {
  assert.equal(WEAPONS.comet.speed, 2.125, 'comet: 8.5 * 0.25');
  assert.equal(WEAPONS.banana.speed, 1.5, 'banana: 3.0 * 0.5');
  // ProjectileSystem default speeds follow the same values
  const ps = new ProjectileSystem({ rng: createRng(4) });
  const c = ps.spawnComet(0, 1.6, 0, [0, 0, -1]);
  assert.ok(Math.abs(Math.hypot(c.vx, c.vy, c.vz) - 2.125) < 1e-9, 'spawnComet default speed 2.125 m/s');
  const b = ps.spawnBanana(0, 1.6, 0, [0, 0, -1]);
  assert.ok(Math.abs(Math.hypot(b.vx, b.vy, b.vz) - 1.5) < 1e-9, 'spawnBanana default speed 1.5 m/s');
});

// ------------------------------------------------------- harmless painting ---
test('airbrush spray spawns purple paint droplets, consumes ammo, makes noise and never makes a beam', () => {
  const { game, audio } = makeGame(11);
  game.reset();
  game.setStars([]);
  game.setWeapon('airbrush');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'airbrush');
  assert.equal(info.name, 'Airbrush');
  assert.equal(info.active, true);
  const before = game.weapon.ammo;
  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'airbrush');
  assert.equal(game.weapon.ammo, before - 1, 'one spray tick consumes one ammo');
  assert.equal(audio.airbrushes, 1, 'airbrush hiss plays');
  assert.equal(audio.shots, 0, 'not the blaster shot');
  assert.equal(game.shotBeams.length, 0, 'airbrush is droplets, not a beam');
  const drops = game.projectiles.bullets.filter((b) => b.kind === 'paint');
  assert.ok(drops.length >= WEAPONS.airbrush.droplets, 'spawns paint droplets');
  for (const d of drops) {
    assert.equal(d.tracer, 0, 'droplets are not drawn as tracer bullets');
    assert.equal(d.width, 0);
    assert.equal(d.paintAmount, WEAPONS.airbrush.paint);
    for (let i = 0; i < 3; i++) assert.equal(d.color[i], AIRBRUSH_PAINT_COLOR[i], `droplet colour component ${i} is purple`);
  }
});

test('paint droplets cover a planet purple without damage, score, explosion or debris (even after 40 hits)', () => {
  const { game, audio, debris, explosions } = makeGame(13);
  game.reset();
  game.setStars([]);
  const planet = addPlanet(game, 0, 1.6, -1.6, 0.22);
  assert.equal(planet.paint, 0, 'planets start unpainted');
  assert.equal(planet.hp, PLANET_HP);
  game.setWeapon('airbrush');
  // flood the planet with many spray ticks until fully painted
  let ticks = 0;
  while (planet.paint < 1 && ticks < 60) {
    game.weapon = { type: 'airbrush', ammo: 999 };
    game.fire(RAY_FORWARD, 'test');
    for (let i = 0; i < 30; i++) game.update(1 / 120, CTX);
    ticks++;
  }
  assert.ok(planet.paint >= 1 || planet.paint > 0.9, `planet gets painted purple (paint=${planet.paint.toFixed(2)})`);
  assert.equal(planet.paint, 1, 'paint coverage clamps at 1');
  assert.ok(ticks >= 3, 'needs several spray hits to fully cover');
  // keep spraying a fully painted planet: still harmless
  for (let t = 0; t < 40; t++) {
    game.weapon = { type: 'airbrush', ammo: 999 };
    game.fire(RAY_FORWARD, 'test');
    for (let i = 0; i < 30; i++) game.update(1 / 120, CTX);
  }
  assert.ok(game.planets.includes(planet), 'planet is still alive');
  assert.equal(planet.hp, PLANET_HP, 'planet takes NO damage');
  assert.equal(planet.paint, 1, 'paint stays clamped at 1');
  assert.equal(game.score, 0, 'no score from painting');
  assert.equal(game.destroyed, 0, 'no planets destroyed');
  assert.equal(audio.explosions, 0, 'no explosion sound');
  assert.equal(debris.calls.length, 0, 'no shatter debris');
  assert.equal(explosions.calls.length, 0, 'no explosion sprites');
  assert.ok(game.effects.bursts.some((b) => b.color[0] === AIRBRUSH_PAINT_COLOR[0] && b.color[2] === AIRBRUSH_PAINT_COLOR[2]), 'purple paint splash particles');
});

test('paint droplets cover a spaceship purple without destroying it or scoring', () => {
  const { game, audio, debris, explosions } = makeGame(17);
  game.reset();
  game.setStars([]);
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true);
  const ship = game.ships[0];
  ship.startX = 0; ship.startY = 1.6; ship.startZ = -1.6;
  ship.x = 0; ship.y = 1.6; ship.z = -1.6;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  assert.equal(ship.paint, 0, 'ships start unpainted');
  game.setWeapon('airbrush');
  for (let t = 0; t < 25 && ship.paint < 1; t++) {
    game.weapon = { type: 'airbrush', ammo: 999 };
    game.fire(RAY_FORWARD, 'test');
    for (let i = 0; i < 30; i++) game.update(1 / 120, CTX);
  }
  assert.ok(ship.paint > 0.5, `ship gets painted purple (paint=${ship.paint.toFixed(2)})`);
  assert.ok(game.ships.includes(ship), 'ship is NOT destroyed by paint');
  assert.equal(game.shipsDestroyed, 0);
  assert.equal(game.score, 0, 'no score from painting a ship');
  assert.equal(audio.explosions, 0, 'no explosion sound');
  assert.equal(debris.shipCalls.length, 0, 'no ship debris');
  assert.equal(explosions.calls.length, 0);

  // direct helper: paintShip clamps and ignores ships not in play
  game.paintShip(ship, [ship.x, ship.y, ship.z], 5);
  assert.equal(ship.paint, 1, 'paintShip clamps to 1');
  const stranger = { paint: 0 };
  assert.equal(game.paintShip(stranger, [0, 0, 0], 0.5), 0, 'unknown ship ignored');
  assert.equal(stranger.paint, 0);
});

test('paint droplets expire harmlessly when they miss', () => {
  const ps = new ProjectileSystem({ rng: createRng(5) });
  ps.spawnBullet(0, 1.6, 0, [0, 0, -1], 9, { kind: 'paint', life: 0.1, radius: 0.1, color: AIRBRUSH_PAINT_COLOR, drag: 1.6, paintAmount: 0.12 });
  let hits = 0;
  for (let i = 0; i < 240; i++) {
    ps.update(1 / 120, { planets: [], powerups: [], ships: [], roomMap: null, onHitPlanet: () => hits++ });
  }
  assert.equal(ps.bullets.length, 0, 'missed droplets expire');
  assert.equal(hits, 0);
});

// --------------------------------------------------------- shaders + scene ---
test('planet and ship shaders have a purple paint overlay driven by uPaint; scene uploads planet.paint / ship.paint', () => {
  assert.ok(PLANET_FS.includes('uniform float uPaint'), 'legacy planet program declares uPaint');
  assert.equal(PLANET_PROGRAMS.length, 5, 'legacy + 4 sci-fi planet programs');
  for (const prog of PLANET_PROGRAMS) {
    assert.ok(prog.source.includes('uniform float uPaint'), `${prog.key}: uPaint uniform`);
    assert.ok(prog.source.includes('pcover') && prog.source.includes('uPaint'), `${prog.key}: paint coverage overlay`);
  }
  const legacy = PLANET_PROGRAMS[0].source;
  assert.ok(/mix\(col, paint, pcover/.test(legacy), 'planet paint blends purple over the surface');
  assert.ok(legacy.includes('vec3(0.42, 0.08, 0.74)') && legacy.includes('vec3(0.8, 0.3, 1.0)'), 'paint uses purple tones');
  assert.ok(SHIP_FS.includes('uniform float uPaint'), 'ship shader declares uPaint');
  assert.ok(SHIP_FS.includes('pcover') && SHIP_FS.includes('hullOnly'), 'ship paint overlay paints the hull and skips engine glow');

  const sceneSrc = fs.readFileSync(path.join(root, 'src/scene.js'), 'utf8');
  assert.ok(sceneSrc.includes("p.u('uPaint'), planet.paint || 0"), 'planets upload paint coverage');
  assert.ok(sceneSrc.includes("sp.u('uPaint'), ship.paint || 0"), 'ships upload paint coverage');
});

// --------------------------------------------------------- audio + wiring ----
test('airbrush has its own pre-calculated voice line and synthesized spray hiss', () => {
  assert.equal(VOICE_LINES.airbrush, 'audio/voice/airbrush.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.airbrush)), 'airbrush.wav exists');
  assert.equal(typeof AudioFx.prototype.airbrush, 'function', 'AudioFx.airbrush() spray hiss exists');
  const gameSrc = fs.readFileSync(path.join(root, 'src/game.js'), 'utf8');
  assert.ok(gameSrc.includes("if (wtype === 'airbrush') return this.fireAirbrush("), 'fire() dispatches to fireAirbrush');
  assert.ok(gameSrc.includes('this.audio.airbrush()'), 'firing plays the airbrush hiss');
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.ok(/Airbrush/i.test(readme), 'README documents the Airbrush');
  assert.ok(/2\.125/.test(readme) && /1\.5 m\/s/.test(readme), 'README documents the new comet/banana speeds');
});

console.log(`\n${passed} airbrush tests passed.`);
