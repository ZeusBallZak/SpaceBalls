// Glitch weapon tests: `node tests/glitch.test.mjs`
// Fires a fast corrupted-data dart that hits a planet, turns it 90 degrees on
// a random axis (X, Y or Z) and switches on a persistent glitching video
// filter (GLITCH_VS/FS): tearing bands, RGB split, corrupt pixel blocks,
// scanlines, rolling bar and static. Purely visual — no damage or score.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { ProjectileSystem } from '../src/projectiles.js';
import { m4rotX, m4rotY, m4rotZ, m4mulChain } from '../src/math.js';
import {
  GLITCH_COLOR,
  GLITCH_BOLT_SPEED,
  GLITCH_BOLT_RADIUS,
  GLITCH_RANGE,
  GLITCH_BOLT_MAX,
  GLITCH_BOLT_SIZE,
  GLITCH_TURN_ANGLE,
  GLITCH_AXES,
  GLITCH_BASE_INTENSITY,
  GLITCH_BURST_INTENSITY,
  GLITCH_BURST_DECAY,
  glitchIntensityAt,
  applyGlitchHit,
} from '../src/glitch.js';
import { GLITCH_VS, GLITCH_FS, GLITCH_BOLT_VS, GLITCH_BOLT_FS } from '../src/shaders.js';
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
const HALF_PI = Math.PI / 2;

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
    glitchCalls: 0, glitchHitCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    glitch() { this.glitchCalls++; },
    glitchHit() { this.glitchHitCalls++; },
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

function addShip(game, x = 0, y = 1.6, z = -0.8) {
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true);
  const ship = game.ships[game.ships.length - 1];
  ship.startX = x; ship.startY = y; ship.startZ = z;
  ship.x = x; ship.y = y; ship.z = z;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  ship.boundR = 0.3;
  return ship;
}

// ---------------------------------------------------------------- weapon ----
test('Glitch is a 2-ammo electric-teal dart weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.glitch;
  assert.ok(def, 'WEAPONS.glitch exists');
  assert.equal(def.name, 'Glitch');
  assert.equal(def.ammo, 2, 'two darts per crystal');
  assert.equal(def.cooldown, 0.8);
  assert.equal(def.speed, GLITCH_BOLT_SPEED);
  assert.equal(def.radius, GLITCH_BOLT_RADIUS);
  assert.equal(def.range, GLITCH_RANGE);
  assert.equal(def.turnAngle, GLITCH_TURN_ANGLE);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], GLITCH_COLOR[i], `crystal colour component ${i}`);
  assert.equal(GLITCH_BOLT_SPEED, 22);
  assert.equal(GLITCH_BOLT_RADIUS, 0.14);
  assert.equal(GLITCH_RANGE, 5.5);
  assert.equal(GLITCH_BOLT_MAX, 6);
  assert.equal(GLITCH_BOLT_SIZE, 0.2);
  assert.ok(near(GLITCH_TURN_ANGLE, Math.PI / 2, 1e-12), '90 degrees per hit');
  assert.deepEqual(GLITCH_AXES, ['x', 'y', 'z']);
  assert.ok(GLITCH_COLOR[1] > 0.9 && GLITCH_COLOR[2] > 0.8 && GLITCH_COLOR[0] < 0.1, 'electric glitch teal crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'glitch') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Glitch colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('glitch') > order.indexOf('disco'), 'Glitch comes after Disco');
  assert.ok(order.indexOf('glitch') < order.indexOf('annihilator'), 'Glitch comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('glitch'), 'Glitch crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  for (let i = 0; i < 11700; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/12000)`);
  assert.ok(Math.abs(picks.glitch / 12000 - 1 / 155) < 0.02, `Glitch pick rate ~1/155 (${picks.glitch}/12000)`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'glitch' && guard < 150);
  assert.equal(game.weapon.type, 'glitch', 'cycleWeapon reaches Glitch');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.cycleWeapon(), 'misterfreeze', 'next weapon after Glitch is Mister Freeze');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'buzzswarm', 'next weapon after Mister Freeze is Buzz Swarm');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'roboto', 'next weapon after Buzz Swarm is Roboto');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'cubeworld', 'next weapon after Roboto is Cube World');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'abundance', 'next weapon after Cube World is Abundance');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'ooocolors', 'next weapon after Abundance is Ooo the colors');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'slowmotion', 'next weapon after Ooo the colors is Slow Motion');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'annihilator', 'next weapon after Slow Motion is the annihilator');
  assert.equal(game.cycleWeapon(-1), 'slowmotion');
  assert.equal(game.cycleWeapon(-1), 'ooocolors');
  assert.equal(game.cycleWeapon(-1), 'abundance');
  assert.equal(game.cycleWeapon(-1), 'cubeworld');
  assert.equal(game.cycleWeapon(-1), 'roboto');
  assert.equal(game.cycleWeapon(-1), 'buzzswarm');
  assert.equal(game.cycleWeapon(-1), 'misterfreeze');
  assert.equal(game.cycleWeapon(-1), 'glitch');

  assert.equal(VOICE_LINES.glitch, 'audio/voice/glitch.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.glitch)), 'glitch.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.glitch, 'function', 'AudioFx.glitch() exists');
  assert.equal(typeof AudioFx.prototype.glitchHit, 'function', 'AudioFx.glitchHit() exists');
});

// ---------------------------------------------- 90° turns + video filter ----
test('applyGlitchHit turns a planet exactly 90° on a random X / Y / Z axis (accumulating per axis) and starts/refreshes the video-filter state', () => {
  assert.equal(GLITCH_BASE_INTENSITY, 0.7);
  assert.equal(GLITCH_BURST_INTENSITY, 0.5);
  assert.equal(GLITCH_BURST_DECAY, 0.7);
  assert.ok(near(glitchIntensityAt(0), GLITCH_BASE_INTENSITY + GLITCH_BURST_INTENSITY, 1e-12), 'burst at age 0');
  assert.ok(near(glitchIntensityAt(GLITCH_BURST_DECAY), GLITCH_BASE_INTENSITY + GLITCH_BURST_INTENSITY * Math.exp(-1), 1e-12));
  assert.ok(near(glitchIntensityAt(20), GLITCH_BASE_INTENSITY, 1e-3), 'settles to the persistent base filter strength');
  assert.equal(glitchIntensityAt(-5), glitchIntensityAt(0));
  let prevI = Infinity;
  for (let t = 0; t <= 3; t += 0.1) {
    const v = glitchIntensityAt(t);
    assert.ok(v <= prevI + 1e-12 && v >= GLITCH_BASE_INTENSITY - 1e-12, 'burst decays monotonically to the base');
    prevI = v;
  }

  // deterministic stub rng: first next() picks the axis (0, 1, 2 → x, y, z), second picks the sign (< 0.5 → -1)
  const stubRng = (vals, seed = 42) => {
    let i = 0;
    return { next: () => vals[i++ % vals.length], range: (a, b) => seed };
  };
  const p1 = { glitch: null, glitchRotX: 0, glitchRotY: 0, glitchRotZ: 0 };
  const g1 = applyGlitchHit(p1, stubRng([0.01, 0.2], 12.5));
  assert.equal(g1.axis, 'x');
  assert.equal(g1.sign, -1);
  assert.ok(near(g1.turn, -HALF_PI, 1e-12), 'exactly -90°');
  assert.ok(near(p1.glitchRotX, -HALF_PI, 1e-12) && p1.glitchRotY === 0 && p1.glitchRotZ === 0, 'only the X rotation changes');
  assert.equal(g1.seed, 12.5);
  assert.equal(g1.age, 0);
  assert.equal(g1.hits, 1);
  const p2 = { glitch: null, glitchRotX: 0, glitchRotY: 0, glitchRotZ: 0 };
  const g2 = applyGlitchHit(p2, stubRng([0.5, 0.9]));
  assert.equal(g2.axis, 'y');
  assert.equal(g2.sign, 1);
  assert.ok(near(p2.glitchRotY, HALF_PI, 1e-12) && p2.glitchRotX === 0 && p2.glitchRotZ === 0, 'only the Y rotation changes');
  const p3 = { glitch: null, glitchRotX: 0, glitchRotY: 0, glitchRotZ: 0 };
  const g3 = applyGlitchHit(p3, stubRng([0.9, 0.1]));
  assert.equal(g3.axis, 'z');
  assert.equal(g3.sign, -1);
  assert.ok(near(p3.glitchRotZ, -HALF_PI, 1e-12) && p3.glitchRotX === 0 && p3.glitchRotY === 0, 'only the Z rotation changes');

  // second hit accumulates on the axis it picks and refreshes age / burst / seed
  const before = { x: p1.glitchRotX, y: p1.glitchRotY, z: p1.glitchRotZ };
  const g1b = applyGlitchHit(p1, stubRng([0.01, 0.9], 99));
  assert.equal(g1b.axis, 'x');
  assert.equal(g1b.sign, 1);
  assert.equal(g1b.hits, 2);
  assert.ok(near(p1.glitchRotX, before.x + HALF_PI, 1e-12), 'X rotation accumulates (+90° then -90° = 0 here)');
  assert.ok(near(p1.glitchRotX, 0, 1e-12), 'two opposite quarter turns cancel out');
  assert.equal(g1b.seed, 12.5, 'the video-filter seed stays the same for a planet');
  assert.equal(g1b.age, 0, 'burst age refreshed');

  // distribution: every axis and both signs appear, turns are always ±90°
  const rng = createRng(12345);
  const planet = { glitch: null, glitchRotX: 0, glitchRotY: 0, glitchRotZ: 0 };
  const axisCount = { x: 0, y: 0, z: 0 };
  let plus = 0, minus = 0;
  for (let i = 0; i < 400; i++) {
    const g = applyGlitchHit(planet, rng);
    assert.ok(GLITCH_AXES.includes(g.axis));
    assert.ok(Math.abs(g.turn) - HALF_PI < 1e-12, 'every hit turns exactly 90 degrees');
    assert.ok(g.sign === 1 || g.sign === -1);
    if (g.sign > 0) plus++; else minus++;
    axisCount[g.axis]++;
    assert.equal(g.hits, i + 1);
  }
  for (const ax of GLITCH_AXES) assert.ok(axisCount[ax] > 80, `axis ${ax} is chosen randomly (${axisCount[ax]}/400)`);
  assert.ok(plus > 120 && minus > 120, `both turn directions occur (${plus}+ / ${minus}-)`);
  for (const ax of GLITCH_AXES) {
    const steps = planet[`glitchRot${ax.toUpperCase()}`] / HALF_PI;
    assert.ok(Math.abs(steps - Math.round(steps)) < 1e-9, `axis ${ax} rotation is a whole number of quarter turns`);
  }
  const totalTurns = (Math.abs(planet.glitchRotX) + Math.abs(planet.glitchRotY) + Math.abs(planet.glitchRotZ)) / HALF_PI;
  assert.ok(totalTurns <= 400 && totalTurns >= 0);

  // a 90° world-axis turn really is a quarter rotation: the chosen axis stays put, the other two swap
  const rot = (rx, ry, rz) => m4mulChain(m4rotX(rx), m4rotY(ry), m4rotZ(rz));
  const apply = (m, v) => [
    m[0] * v[0] + m[4] * v[1] + m[8] * v[2],
    m[1] * v[0] + m[5] * v[1] + m[9] * v[2],
    m[2] * v[0] + m[6] * v[1] + m[10] * v[2],
  ];
  const mx = apply(rot(HALF_PI, 0, 0), [0, 1, 0]);
  assert.ok(near(mx[0], 0, 1e-6) && near(mx[1], 0, 1e-6) && Math.abs(Math.abs(mx[2]) - 1) < 1e-6, 'X-axis 90° turn maps up → ±forward');
  const my = apply(rot(0, HALF_PI, 0), [1, 0, 0]);
  assert.ok(near(my[1], 0, 1e-6) && Math.abs(Math.abs(my[2]) - 1) < 1e-6, 'Y-axis 90° turn spins right → ±forward');
  const mz = apply(rot(0, 0, HALF_PI), [0, 1, 0]);
  assert.ok(near(mz[2], 0, 1e-6) && Math.abs(Math.abs(mz[0]) - 1) < 1e-6, 'Z-axis 90° turn rolls up → ±right');
});

test('GLITCH_VS/FS is a corrupted-video planet filter (tearing, RGB split, corrupt blocks, scanlines, rolling bar, static) + glitch dart billboard shader', () => {
  assert.ok(GLITCH_VS.includes('layout(location = 0) in vec3 aPosition;') && GLITCH_VS.includes('layout(location = 1) in vec3 aNormal;'));
  assert.ok(GLITCH_VS.includes('uniform mat4 uModel;') && GLITCH_VS.includes('uniform mat4 uViewProj;') && GLITCH_VS.includes('vObjPos = aPosition;'));
  assert.ok(GLITCH_FS.includes('uniform vec3 uCamPos;') && GLITCH_FS.includes('uniform vec3 uCol0;') && GLITCH_FS.includes('uniform vec3 uCol1;') && GLITCH_FS.includes('uniform vec3 uCol2;') && GLITCH_FS.includes('uniform vec3 uCol3;'));
  assert.ok(GLITCH_FS.includes('uniform float uSeed;') && GLITCH_FS.includes('uniform float uTime;') && GLITCH_FS.includes('uniform float uGlitch;') && GLITCH_FS.includes('uniform float uHit;') && GLITCH_FS.includes('uniform float uHighlight;'));
  // integer-safe hash (fract(p * 1031) would collapse to 0 for integer pixel cells)
  assert.ok(GLITCH_FS.includes('float hash31(vec3 p3) {\n  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));'), 'integer-safe hash for pixel cells');
  assert.ok(GLITCH_FS.includes('float noise3(vec3 p)') && GLITCH_FS.includes('float fbm(vec3 p)') && GLITCH_FS.includes('vec3 surface(float lon, float lat, float seed)'), 'palette planet surface');
  assert.ok(GLITCH_FS.includes('vec3 col = mix(uCol1, uCol0, bands);') && GLITCH_FS.includes('col = mix(col, uCol2, land * 0.85);'), 'uses the planet palette');
  assert.ok(GLITCH_FS.includes('float row = floor(fc.y / 11.0);') && GLITCH_FS.includes('float tearSel = hash31(vec3(row, stepT, uSeed));'), 'horizontal tearing bands');
  assert.ok(GLITCH_FS.includes('vec3 col = vec3(cR.r, cG.g, cB.b);'), 'RGB channel split');
  assert.ok(GLITCH_FS.includes('vec2 blockSize = vec2(7.0 + 3.0 * sin(t * 3.0), 7.0);') && GLITCH_FS.includes('float corrupt = step(1.0 - 0.09 * g, blockRnd);'), 'flickering corrupt pixel blocks');
  assert.ok(GLITCH_FS.includes('vec3 ccol = mix(vec3(0.1, 1.0, 0.85), vec3(1.0, 0.15, 0.85), step(0.33, cHue));') && GLITCH_FS.includes('step(0.66, cHue)'), 'magenta/cyan/lime corrupt block colours');
  assert.ok(GLITCH_FS.includes('float scan = 0.82 + 0.18 * sin(fc.y * 2.1 + t * 24.0);') && GLITCH_FS.includes('float roll =') && GLITCH_FS.includes('float staticN = hash31(vec3(fc * 0.7, floor(t * 30.0) * 5.3 + uSeed));'), 'scanlines + rolling bar + static');
  assert.ok(GLITCH_FS.includes('clamp(uHit, 0.0, 1.0) * 0.45') && GLITCH_FS.includes('clamp(uHighlight, 0.0, 1.0)'), 'hit flash + highlight preserved');
  assert.ok(GLITCH_FS.includes('outColor = vec4(col, 1.0);'));

  // dart billboard shader
  assert.ok(GLITCH_BOLT_VS.includes('layout(location = 0) in vec2 aPosition;') && GLITCH_BOLT_VS.includes('layout(location = 1) in vec2 aUv;'));
  assert.ok(GLITCH_BOLT_VS.includes('uniform mat4 uViewProj;') && GLITCH_BOLT_VS.includes('uniform vec3 uCenter;') && GLITCH_BOLT_VS.includes('uniform vec3 uRight;') && GLITCH_BOLT_VS.includes('uniform vec3 uUp;') && GLITCH_BOLT_VS.includes('uniform float uSize;'));
  assert.ok(GLITCH_BOLT_FS.includes('uniform float uTime;') && GLITCH_BOLT_FS.includes('uniform float uSeed;') && GLITCH_BOLT_FS.includes('float hash21(vec2 p)'));
  assert.ok(GLITCH_BOLT_FS.includes('float stepT = floor(t * 24.0 + uSeed);') && GLITCH_BOLT_FS.includes('float bar = smoothstep(1.0, 0.2, abs(p.y))') && GLITCH_BOLT_FS.includes('vec3 col = mix(vec3(0.0, 0.95, 0.85), vec3(1.0), hot);'), 'flickering glitch-teal dart bar');
  assert.ok(GLITCH_BOLT_FS.includes('col.r += 0.35 * exp(-abs(px - 0.35) * 4.0) * bar;') && GLITCH_BOLT_FS.includes('float speck = step(0.82,'), 'RGB ghosts + pixel specks');
  assert.ok(GLITCH_BOLT_FS.includes('outColor = vec4(col * a, a); // premultiplied alpha'));
});

// ---------------------------------------------------------- projectiles -----
test('ProjectileSystem glitch darts: 22 m/s straight flight, hit planets only (ships ignored), fizzle on floor/range, pool cap + clear', () => {
  const ps = new ProjectileSystem({ rng: createRng(51) });
  const bolt = ps.spawnGlitchBolt(0, 1.6, 0.1, [0, 0, -1], { speed: 22 });
  assert.equal(bolt.kind, 'glitch');
  assert.ok(near(bolt.vx, 0) && near(bolt.vy, 0) && near(bolt.vz, -22), 'flies at 22 m/s along aim');
  assert.ok(bolt.seed >= 0 && bolt.seed < 10);
  ps.update(DT, { planets: [], powerups: [], ships: [], roomMap: null, floorY: 0 });
  assert.ok(near(bolt.z, 0.1 - 22 * DT, 1e-9), 'moves straight');
  assert.equal(ps.glitchBolts.length, 1);

  // planet hit → callback + consumed
  const ps2 = new ProjectileSystem({ rng: createRng(52) });
  const P = { x: 0, y: 1.6, z: -1.5, boundR: 0.25, radius: 0.25 };
  const hits = [];
  ps2.spawnGlitchBolt(0, 1.6, 0.1, [0, 0, -1]);
  for (let i = 0; i < 100 && ps2.glitchBolts.length > 0; i++) {
    ps2.update(DT, {
      planets: [P], powerups: [], ships: [], roomMap: null, floorY: 0,
      onGlitchBoltHit: (b, target, hp) => hits.push({ target, hp }),
    });
  }
  assert.equal(hits.length, 1);
  assert.equal(hits[0].target, P);
  assert.ok(hits[0].hp[2] > -1.2 && hits[0].hp[2] < -1.05, 'impact near the planet surface facing the player');
  assert.equal(ps2.glitchBolts.length, 0, 'dart consumed');

  // ships are ignored: the dart passes straight through a ship and hits the planet behind it
  const ps3 = new ProjectileSystem({ rng: createRng(53) });
  const ship = { x: 0, y: 1.6, z: -0.9, boundR: 0.35 };
  const P3 = { x: 0, y: 1.6, z: -1.7, boundR: 0.25 };
  const hits3 = [];
  ps3.spawnGlitchBolt(0, 1.6, 0.1, [0, 0, -1]);
  let passedShipZ = false;
  for (let i = 0; i < 100 && ps3.glitchBolts.length > 0; i++) {
    ps3.update(DT, {
      planets: [P3], powerups: [], ships: [ship], roomMap: null, floorY: 0,
      onGlitchBoltHit: (b, target) => hits3.push(target),
    });
    const b = ps3.glitchBolts[0];
    if (b && b.z < ship.z - 0.1) passedShipZ = true;
  }
  assert.equal(passedShipZ, true, 'dart flew past the ship');
  assert.equal(hits3.length, 1);
  assert.equal(hits3[0], P3, 'and glitched the planet behind it');
  assert.equal(ship.glitch, undefined, 'ships are never glitched');

  // miss: range 5.5 m fizzle with no callback
  const ps4 = new ProjectileSystem({ rng: createRng(54) });
  let missHits = 0;
  ps4.spawnGlitchBolt(0, 1.6, 0.1, [0, 0, -1], { maxRange: 5.5 });
  const b4 = ps4.glitchBolts[0];
  for (let i = 0; i < 300 && ps4.glitchBolts.length > 0; i++) {
    ps4.update(DT, { planets: [], powerups: [], ships: [], roomMap: null, floorY: 0, onGlitchBoltHit: () => missHits++ });
  }
  assert.equal(missHits, 0);
  assert.equal(ps4.glitchBolts.length, 0, 'missed dart fizzles out at max range');
  assert.ok(near(b4.distance, 5.5, 1e-9));

  // floor: fizzles harmlessly
  const ps5 = new ProjectileSystem({ rng: createRng(55) });
  let floorHits = 0;
  ps5.spawnGlitchBolt(0, 1.2, 0, [0, -1, 0]);
  for (let i = 0; i < 100 && ps5.glitchBolts.length > 0; i++) {
    ps5.update(DT, { planets: [0, 0.01, 0].map((v, k) => ({ x: 50, y: 50, z: 50, boundR: 0.1 })), powerups: [], ships: [], roomMap: null, floorY: 0, onGlitchBoltHit: () => floorHits++ });
  }
  assert.equal(floorHits, 0, 'no hit on the floor');
  assert.equal(ps5.glitchBolts.length, 0, 'floor removes the dart');

  // pool cap and clear
  for (let i = 0; i < 12; i++) ps.spawnGlitchBolt(0, 1.6, 0.1, [0, 0, -1]);
  assert.equal(ps.glitchBolts.length, GLITCH_BOLT_MAX, `pool capped at ${GLITCH_BOLT_MAX}`);
  ps.clear();
  assert.equal(ps.glitchBolts.length, 0, 'clear() empties glitch darts');
});

// ---------------------------------------------------------- full game -------
test('hitting a planet with Glitch: it turns 90° on a random axis, gets the persistent glitching video filter (burst decays), ignores ships and does no damage; two hits use the crystal up', () => {
  const { game, effects, audio, debris, explosions } = makeGame(911);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.9, 0.24);
  const B = addPlanet(game, 1.5, 1.7, -2.5, 0.2);
  const ship = addShip(game, 0, 1.6, -0.85); // right in front of A on the aim line
  game.update(DT, CTX);
  const startA = { x: A.x, y: A.y, z: A.z };
  game.setWeapon('glitch');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'glitch');
  assert.equal(info.name, 'Glitch');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 2);
  const particlesBefore = effects.particles.length;

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'glitch');
  assert.equal(audio.glitchCalls, 1, 'digital glitch dart launch sound');
  assert.equal(audio.shoots, 0);
  assert.equal(game.weapon.type, 'glitch', 'one dart left');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.projectiles.glitchBolts.length, 1, 'dart in flight');
  const bolt = game.projectiles.glitchBolts[0];
  assert.equal(bolt.kind, 'glitch');
  assert.ok(near(bolt.ox, 0) && near(bolt.oy, 1.6) && near(bolt.oz, 0.4 - 0.34), 'dart spawns 34 cm ahead');
  assert.equal(A.glitch, null, 'no glitch yet');
  assert.equal(A.glitchRotX + A.glitchRotY + A.glitchRotZ, 0);

  // step until the dart hits A (passing straight through the ship in front of it)
  let hitFrame = -1;
  for (let i = 0; i < 120; i++) {
    game.update(DT, CTX);
    if (A.glitch) { hitFrame = i + 1; break; }
  }
  assert.ok(hitFrame > 0, 'dart hit the planet');
  assert.equal(game.projectiles.glitchBolts.length, 0, 'dart consumed');
  const g = A.glitch;
  assert.ok(g, 'glitching video filter state created');
  assert.ok(g.seed >= 0 && g.seed < 100);
  assert.equal(g.age, 0, 'burst starts at age 0');
  assert.equal(g.hits, 1);
  assert.ok(GLITCH_AXES.includes(g.axis), 'random axis is x, y or z');
  assert.ok(g.sign === 1 || g.sign === -1);
  assert.ok(near(Math.abs(g.turn), HALF_PI, 1e-12), 'turned exactly 90 degrees');
  // exactly one of the three world-axis rotations is ±90°, the others are 0
  const rots = { x: A.glitchRotX, y: A.glitchRotY, z: A.glitchRotZ };
  assert.ok(near(Math.abs(rots[g.axis]), HALF_PI, 1e-12), 'the chosen axis rotation is ±90°');
  for (const ax of GLITCH_AXES) if (ax !== g.axis) assert.equal(rots[ax], 0, `axis ${ax} untouched`);
  assert.ok(near(g.turn, rots[g.axis], 1e-12));
  // harmless: no movement, no HP loss, no score / debris / explosion
  assert.ok(near(A.x, startA.x, 1e-9) && near(A.y, startA.y, 1e-9) && near(A.z, startA.z, 1e-9), 'planet stays in place');
  assert.equal(A.hp, PLANET_HP, 'no HP damage');
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(debris.shipCalls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(audio.glitchHitCalls, 1, 'glitch hit sound once');
  assert.ok(effects.particles.length - particlesBefore >= 16, 'teal glitch burst particles');
  // the ship in front was ignored and is not glitched
  assert.equal(ship.glitch, undefined, 'ship flies through unharmed');
  assert.equal(game.ships.includes(ship), true);
  // unrelated planet untouched
  assert.equal(B.glitch, null);
  assert.equal(B.glitchRotX + B.glitchRotY + B.glitchRotZ, 0);
  assert.equal(B.hp, PLANET_HP);
  // the chosen rotation is a true quarter turn: apply it to unit axes
  const rx = A.glitchRotX, ry = A.glitchRotY, rz = A.glitchRotZ;
  const m = m4mulChain(m4rotX(rx), m4rotY(ry), m4rotZ(rz));
  const axisVec = g.axis === 'x' ? [1, 0, 0] : g.axis === 'y' ? [0, 1, 0] : [0, 0, 1];
  const av = [
    m[0] * axisVec[0] + m[4] * axisVec[1] + m[8] * axisVec[2],
    m[1] * axisVec[0] + m[5] * axisVec[1] + m[9] * axisVec[2],
    m[2] * axisVec[0] + m[6] * axisVec[1] + m[10] * axisVec[2],
  ];
  assert.ok(near(av[0], axisVec[0], 1e-9) && near(av[1], axisVec[1], 1e-9) && near(av[2], axisVec[2], 1e-9), 'the rotation axis itself stays fixed');
  const pick = g.axis === 'x' ? [0, 1, 0] : g.axis === 'y' ? [1, 0, 0] : [0, 1, 0];
  const pv = [
    m[0] * pick[0] + m[4] * pick[1] + m[8] * pick[2],
    m[1] * pick[0] + m[5] * pick[1] + m[9] * pick[2],
    m[2] * pick[0] + m[6] * pick[1] + m[10] * pick[2],
  ];
  const dotv = pv[0] * pick[0] + pv[1] * pick[1] + pv[2] * pick[2];
  assert.ok(near(dotv, 0, 1e-9), 'perpendicular vectors are turned 90° onto each other (dot = 0)');
  assert.ok(near(Math.hypot(...pv), 1, 1e-9), 'rotation preserves length');

  // video filter: persistent base + decaying burst, age keeps advancing
  assert.equal(game.weapon.type, 'glitch');
  for (let i = 0; i < 24; i++) game.update(DT, CTX);
  assert.ok(g.age > 0.18 && g.age < 0.22, 'glitch age advances each frame');
  assert.ok(glitchIntensityAt(g.age) < glitchIntensityAt(0) && glitchIntensityAt(g.age) > GLITCH_BASE_INTENSITY, 'burst decays toward the base filter strength');
  assert.ok(near(g.age, 0.2, 1e-9));
  for (let i = 0; i < 60; i++) game.update(DT, CTX);
  assert.ok(g.age > 0.68, 'filter persists on the planet');
  assert.equal(A.glitch, g, 'same glitch state stays attached');

  // second dart (last ammo): another 90° turn (accumulating), burst resets, then the blaster returns
  const beforeRots = { x: A.glitchRotX, y: A.glitchRotY, z: A.glitchRotZ };
  const ageBefore = g.age;
  const res2 = game.fire(RAY, 'test');
  assert.equal(res2.fired, true);
  assert.equal(game.weapon.type, 'blaster', 'two darts empty the crystal → blaster returns');
  for (let i = 0; i < 120 && A.glitch.hits < 2; i++) game.update(DT, CTX);
  assert.equal(A.glitch.hits, 2, 'second hit registered');
  assert.ok(A.glitch.age < ageBefore, 'burst age reset by the second hit');
  assert.ok(A.glitch.age < 0.05);
  const d2 = { x: A.glitchRotX - beforeRots.x, y: A.glitchRotY - beforeRots.y, z: A.glitchRotZ - beforeRots.z };
  const chosen2 = A.glitch.axis;
  assert.ok(near(Math.abs(d2[chosen2]), HALF_PI, 1e-12), 'second hit added another 90° turn on its chosen axis');
  for (const ax of GLITCH_AXES) if (ax !== chosen2) assert.equal(d2[ax], 0);
  assert.ok(near(Math.abs(A.glitchRotX) + Math.abs(A.glitchRotY) + Math.abs(A.glitchRotZ), Math.PI, 1e-9), 'two quarter turns accumulated in total');
  assert.equal(A.glitch.seed, g.seed, 'same video-filter seed');
  assert.equal(audio.glitchCalls, 2, 'launch sound per dart');
  assert.equal(audio.glitchHitCalls, 2, 'hit sound per hit');
  assert.equal(game.score, 0, 'still harmless');
  assert.equal(A.hp, PLANET_HP);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);

  // reset gives fresh planets with no glitch rotation / filter
  game.reset();
  game.setStars([]);
  const C = addPlanet(game, 0, 1.6, -1.9, 0.22);
  assert.equal(C.glitch, null);
  assert.equal(C.glitchRotX + C.glitchRotY + C.glitchRotZ, 0);

  // firing with no planets: the dart fizzles out harmlessly at max range
  game.removePlanet(C);
  game.setWeapon('glitch');
  const r3 = game.fire(RAY, 'test');
  assert.equal(r3.weapon, 'glitch');
  let fizzled = false;
  for (let i = 0; i < 120; i++) {
    game.update(DT, CTX);
    if (game.projectiles.glitchBolts.length === 0) { fizzled = true; break; }
  }
  assert.equal(fizzled, true, 'missed dart fizzled out');
  assert.equal(audio.glitchHitCalls, 2, 'no hit sound for a miss');
  assert.equal(game.score, 0);
});

// ------------------------------------------------------------- audio --------
test('AudioFx.glitch (stuttering bit-crushed square chirps + static) and AudioFx.glitchHit (falling square blips + hiss burst) synthesize safely', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.glitch(), undefined, 'safe no-op without an audio context');
  assert.equal(noCtx.glitchHit(), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const startTimes = [];
    const oscInfo = [];
    const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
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
          start(t) { started.push('osc'); startTimes.push(t); },
          stop() {},
        };
      },
      createBufferSource() {
        return { buffer: null, connect() {}, start(t) { started.push('noise'); startTimes.push(t); }, stop() {} };
      },
      createBiquadFilter() {
        return { type: '', Q: param(), frequency: param(), connect() {} };
      },
      createGain() {
        return { gain: param(), connect() {} };
      },
    };
    const fx = new AudioFx();
    fx.ctx = ctx;
    fx.master = { connect() {} };
    fx.noiseBuffer = withNoise ? {} : null;
    fx.muted = false;
    return { fx, started, startTimes, oscInfo };
  }

  const s = makeStub(true);
  s.fx.glitch();
  assert.equal(s.started.filter((k) => k === 'osc').length, 10, 'ten stuttering square chirps');
  assert.equal(s.started.filter((k) => k === 'noise').length, 3, 'three static bursts');
  assert.ok(s.oscInfo.every((o) => o.type === 'square'), 'all chirps are square waves (bit-crushed)');
  const oscTimes = s.startTimes.slice().sort((a, b) => a - b);
  assert.ok(oscTimes[0] >= 4.0 && oscTimes[0] < 4.05, 'starts right away');
  assert.ok(near(oscTimes[oscTimes.length - 1] - oscTimes[0], 9 * 0.042, 1e-9), 'rapid-fire stutter every 42 ms');
  const before = s.started.length;
  s.fx.glitchHit();
  const hitOsc = s.started.slice(before).filter((k) => k === 'osc').length;
  const hitNoise = s.started.slice(before).filter((k) => k === 'noise').length;
  assert.equal(hitOsc, 3, 'three falling bit-crunch blips');
  assert.equal(hitNoise, 1, 'one static hiss burst');
  assert.ok(s.oscInfo.slice(-3).every((o) => o.type === 'square'));

  // without a noise buffer the noise layers are skipped safely
  const s2 = makeStub(false);
  s2.fx.glitch();
  s2.fx.glitchHit();
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no noise voices without a noise buffer');
  assert.equal(s2.started.filter((k) => k === 'osc').length, 13, 'all oscillator voices still scheduled');

  // muted: nothing starts
  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.glitch();
  s3.fx.glitchHit();
  assert.equal(s3.started.length, 0, 'muted = silent');

  // a throwing context never escapes
  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.glitch(), undefined);
  assert.equal(s4.fx.glitchHit(), undefined);
});

// -------------------------------------------------------------- wiring ------
test('scene renders glitch-filter planets + glitch darts and rotates planets (planetModel), main passes glitchBolts to both views; landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('glitchIntensityAt') && scene.includes('GLITCH_BOLT_SIZE') && scene.includes("from './glitch.js'"), 'glitch helpers imported');
  assert.ok(scene.includes('GLITCH_VS') && scene.includes('GLITCH_FS') && scene.includes('GLITCH_BOLT_VS') && scene.includes('GLITCH_BOLT_FS'), 'glitch shaders imported');
  assert.ok(scene.includes("createProgram(gl, GLITCH_VS, GLITCH_FS, 'glitch-planet')") && scene.includes("createProgram(gl, GLITCH_BOLT_VS, GLITCH_BOLT_FS, 'glitch-bolt')"), 'glitch programs compiled');
  assert.ok(scene.includes('this.glitchProg') && scene.includes('this.glitchBoltProg'), 'programs stored');
  // planetModel: cumulative world-axis glitch rotations
  const pmStart = scene.indexOf('planetModel(planet, time) {');
  const pmEnd = scene.indexOf('// Desktop-only background', pmStart);
  const pm = scene.slice(pmStart, pmEnd);
  assert.ok(pm.includes('const glitchRX = planet.glitchRotX || 0;') && pm.includes('const glitchRY = planet.glitchRotY || 0;') && pm.includes('const glitchRZ = planet.glitchRotZ || 0;'), 'reads glitch rotations');
  assert.ok(pm.includes('m4rotX(glitchRX),') && pm.includes('m4rotY(glitchRY),') && pm.includes('m4rotZ(glitchRZ),'), 'planetModel turns the planet around world X / Y / Z');
  assert.ok(pm.indexOf('m4rotX(glitchRX),') > pm.indexOf('m4translation('), 'glitch turns apply after translation');
  // planet pass skip + precedence
  assert.ok(scene.includes('const asCube = !!planet.cubeWorld;') && scene.includes('const asDisco = !asCube && !!(planet.disco && this.discoProg && this.envTex);') && scene.includes('const asGlitch = !asCube && !asDisco && !!(planet.glitch && this.glitchProg);') && scene.includes('const asKitty = !asCube && !asDisco && !asGlitch && !!(planet.kitty && this.kittyProg && this.envTex);'));
  // the extended arsenal appends `|| asExtLook` for its own makeover planets (#53-#156)
  assert.ok(scene.includes('const asExtLook = !asCube && !asDisco && !asGlitch && !asKitty && !!(planet.extLook && EXT_LOOK_KINDS[planet.extLook.kind] !== undefined);'), 'extended makeover flag added after the original precedence flags');
  assert.ok(scene.includes('if (asDisco || asGlitch || asKitty || asExtLook) continue;'), 'normal planet pass skips glitched planets (and extended makeovers)');
  assert.ok(scene.includes('if (planet.glitch && this.glitchProg) continue;'), 'Kitty pass skips glitched planets');
  // glitch planet pass
  const gStart = scene.indexOf('// ------------------------------------- Glitch video-filter planets ---');
  const gEnd = scene.indexOf('// ------------------------------------------- planet debris (3D chunks)', gStart);
  const gp = scene.slice(gStart, gEnd);
  assert.ok(gStart > 0 && gEnd > gStart, 'glitch planet pass exists');
  assert.ok(gp.includes('if (!planet.glitch) continue;') && gp.includes('if (planet.disco && this.discoProg && this.envTex) continue;'), 'draws every glitched planet except Disco ones');
  assert.ok(gp.includes('this.sphereVao') && gp.includes('this.planetModel(planet, time)') && gp.includes("gp.u('uModel')"), 'sphere + planet model matrix');
  for (const u of ['uViewProj', 'uCamPos', 'uTime', 'uCol0', 'uCol1', 'uCol2', 'uCol3', 'uSeed', 'uGlitch', 'uHit', 'uHighlight']) {
    assert.ok(gp.includes(`gp.u('${u}')`), `glitch planet uniform ${u}`);
  }
  assert.ok(gp.includes('glitchIntensityAt(planet.glitch.age ?? 0)'), 'video filter strength = glitchIntensityAt(age)');
  // glitch dart billboards
  const bStart = scene.indexOf('// ------------------------------------------------------ Glitch darts ---');
  const bEnd = scene.indexOf('// ------------------------------------------- Cupid love-heart billboards', bStart);
  const bp = scene.slice(bStart, bEnd);
  assert.ok(bStart > 0 && bEnd > bStart, 'glitch dart pass exists');
  assert.ok(bp.includes('glitchBolts && glitchBolts.length > 0 && this.billboardQuadVao') && bp.includes('this.glitchBoltProg') && bp.includes("gp.u('uCenter')") && bp.includes('GLITCH_BOLT_SIZE') && bp.includes("gp.u('uSeed')"), 'dart billboards drawn');
  assert.ok(scene.includes('    glitchBolts,\n') || scene.includes('    glitchBolts,\r\n'), 'renderView accepts glitchBolts');
  const main = read('src/main.js');
  assert.equal(main.split('glitchBolts: game.projectiles.glitchBolts').length - 1, 2, 'both views receive glitchBolts');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'glitch') return this.fireGlitch("), 'fire dispatch');
  assert.ok(game.includes('fireGlitch(') && game.includes('glitchPlanet(') && game.includes('updateGlitch('), 'game methods');
  assert.ok(game.includes('onGlitchBoltHit') && game.includes('this.updateGlitch(dt)'), 'callback + per-frame update wired');
  assert.ok(game.includes('applyGlitchHit(planet, this.rng)'), 'applies the 90° turn helper');
  assert.ok(game.includes('glitch: null,') && game.includes('glitchRotX: 0,') && game.includes('glitchRotY: 0,') && game.includes('glitchRotZ: 0,'), 'planet glitch fields');
  assert.ok(game.includes("name: 'Glitch'") && game.includes("{ type: 'glitch', weight: 1 }"), 'weapon + powerup entry');
  const proj = read('src/projectiles.js');
  assert.ok(proj.includes('spawnGlitchBolt(') && proj.includes('updateGlitchBolts(') && proj.includes('this.glitchBolts') && proj.includes('onGlitchBoltHit'), 'projectile system');
  const audio = read('src/audio.js');
  assert.ok(audio.includes('glitch() {') && audio.includes('glitchHit() {') && audio.includes("glitch: 'audio/voice/glitch.wav'"), 'audio synths + voice line');
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('GLITCH_VS') && shaderCheck.includes('GLITCH_FS') && shaderCheck.includes('GLITCH_BOLT_VS') && shaderCheck.includes('GLITCH_BOLT_FS') && shaderCheck.includes("check('glitch-planet'") && shaderCheck.includes("check('glitch-bolt'"), 'shader-check covers glitch-planet + glitch-bolt');
  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('a Glitch dart that turns a planet 90 degrees on a random axis and corrupts it with a glitching video filter'), 'landing copy describes Glitch');
  assert.ok(html.includes('a glitch-filter Glitch'), 'feature card mentions Glitch');
  const readme = read('README.md');
  assert.ok(readme.includes('**Glitch**') && readme.includes('GLITCH_VS') && readme.includes('90 degrees') && readme.includes('video filter'), 'README documents Glitch');
  assert.ok(read('package.json').includes('node tests/glitch.test.mjs'), 'test script runs the Glitch tests');
});

console.log(`\n${passed} Glitch tests passed.`);
