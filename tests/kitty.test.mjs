// Kitty weapon tests: `node tests/kitty.test.mjs`
// Kitty is not really a weapon: a harmless magical makeover that turns every
// planet into a differently coloured mirror-metallic planet wrapped in glossy
// anime cat heads (environment-mapped, KITTY_VS/FS). The makeover lasts
// KITTY_DURATION = 20 seconds and its cat-head tiles repeat 3x less than the
// original 4 x 2 grid (3x larger faces); firing again restarts the timer.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP } from '../src/game.js';
import { Effects } from '../src/effects.js';
import {
  KITTY_COLOR,
  KITTY_COLORS,
  KITTY_DURATION,
  KITTY_TILE_REDUCTION,
  KITTY_TILES_X,
  KITTY_TILES_Y,
  kittyColorIndex,
  kittyColorFor,
  createKittyStyle,
} from '../src/kitty.js';
import { KITTY_VS, KITTY_FS } from '../src/shaders.js';
import { VOICE_LINES, AudioFx } from '../src/audio.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEAD = [0, 1.6, 0.4];
const RAY = { origin: HEAD.slice(), dir: [0, 0, -1] };
const PLACEMENT = {
  floorY: 0,
  roomMap: null,
  hitCandidates: [],
  bounds: { minX: -1.5, maxX: 1.5, minY: 0.9, maxY: 2.1, minZ: -3.4, maxZ: -1.5 },
  samplePoint: (r) => [r.range(-1.4, 1.4), r.range(0.95, 2.0), r.range(-3.3, -1.6)],
};
const CTX = { headPos: HEAD, floorY: 0, aimRays: [RAY], placement: PLACEMENT, allowSpawn: false };
const DT = 1 / 120;
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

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
    kittyCalls: 0, shoots: 0, explosions: 0, hits: 0, pickups: 0,
    kitty() { this.kittyCalls++; },
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    hit() { this.hits++; },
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

function addShip(game, x = 0, y = 1.6, z = -1.5) {
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true);
  const ship = game.ships[game.ships.length - 1];
  ship.startX = x; ship.startY = y; ship.startZ = z;
  ship.x = x; ship.y = y; ship.z = z;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  return ship;
}

// ---------------------------------------------------------------- weapon ----
test('Kitty is a 1-ammo harmless bubblegum-pink makeover weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.kitty;
  assert.ok(def, 'WEAPONS.kitty exists');
  assert.equal(def.name, 'Kitty');
  assert.equal(def.ammo, 1, 'one makeover per crystal');
  assert.equal(def.cooldown, 1.2);
  assert.equal(def.paletteSize, KITTY_COLORS.length);
  assert.equal(def.duration, KITTY_DURATION);
  assert.equal(KITTY_DURATION, 20, 'the kitty makeover lasts 20 seconds');
  assert.equal(KITTY_TILE_REDUCTION, 3, 'cat-head tiles repeat 3x less than before');
  assert.ok(near(KITTY_TILES_X, 4.0 / 3.0, 1e-12), 'longitude tiles 4/3 (was 4.0)');
  assert.ok(near(KITTY_TILES_Y, 2.0 / 3.0, 1e-12), 'latitude tiles 2/3 (was 2.0)');
  assert.ok(near(KITTY_TILES_X * KITTY_TILE_REDUCTION, 4.0, 1e-12) && near(KITTY_TILES_Y * KITTY_TILE_REDUCTION, 2.0, 1e-12), 'exactly 3x less tiling than the original 4 x 2 grid');
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], KITTY_COLOR[i], `crystal colour component ${i}`);
  assert.ok(KITTY_COLOR[0] > 0.9 && KITTY_COLOR[1] > 0.4 && KITTY_COLOR[2] > 0.7, 'bubblegum pink crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'kitty') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Kitty colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('kitty') > order.indexOf('rain'), 'Kitty comes after Rain');
  assert.ok(order.indexOf('kitty') < order.indexOf('annihilator'), 'Kitty comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('kitty'), 'Kitty crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  for (let i = 0; i < 6900; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/6900)`);
  assert.ok(Math.abs(picks.kitty / 6900 - 1 / 155) < 0.02, `Kitty pick rate ~1/155 (${picks.kitty}/6900)`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'kitty' && guard < 150);
  assert.equal(game.weapon.type, 'kitty', 'cycleWeapon reaches Kitty');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'roodooken', 'next weapon after Kitty is the Roodooken');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'comeoverhere', 'next is Come Over Here');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'wind', 'next is Wind');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'rift', 'next is Rift');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'spin', 'next is Spin');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'dance', 'next weapon after Spin is Dance');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'ascension', 'next weapon after Dance is Ascension');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'sakura', 'next weapon after Ascension is Sakura');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'disco', 'next weapon after Sakura is Disco');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'glitch', 'next weapon after Disco is Glitch');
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

  assert.equal(VOICE_LINES.kitty, 'audio/voice/kitty.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.kitty)), 'kitty.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.kitty, 'function', 'AudioFx.kitty() exists');
});

// --------------------------------------------------------------- palette ----
test('Kitty palette: many vivid pairwise-distinct metallic colours, wrapping indices and copied styles', () => {
  assert.ok(KITTY_COLORS.length >= 8, `enough colours for every planet (${KITTY_COLORS.length})`);
  const seen = [];
  for (const c of KITTY_COLORS) {
    assert.equal(c.length, 3);
    for (const v of c) assert.ok(v >= 0 && v <= 1, 'colour component in 0..1');
    const hi = Math.max(...c), lo = Math.min(...c);
    assert.ok(hi - lo > 0.35 || lo > 0.8, `vivid saturated or pearl metallic colour (${c.join(', ')})`);
    assert.ok(!seen.some((s) => s.every((v, i) => Math.abs(v - c[i]) < 1e-9)), 'no duplicate palette colour');
    seen.push(c);
  }
  assert.equal(kittyColorIndex(0), 0);
  assert.equal(kittyColorIndex(3), 3);
  assert.equal(kittyColorIndex(KITTY_COLORS.length), 0, 'wraps around');
  assert.equal(kittyColorIndex(KITTY_COLORS.length + 4), 4);
  assert.equal(kittyColorIndex(-1), KITTY_COLORS.length - 1, 'negative wraps too');
  const c5 = kittyColorFor(5);
  assert.deepEqual(c5, KITTY_COLORS[5]);
  assert.notEqual(c5, KITTY_COLORS[5], 'returns a copy, not the palette array itself');
  c5[0] = 999;
  assert.notEqual(KITTY_COLORS[5][0], 999, 'mutating a result never corrupts the palette');

  const s1 = createKittyStyle(2, 42.5);
  assert.equal(s1.colorIndex, 2);
  assert.deepEqual(s1.color, KITTY_COLORS[2]);
  assert.notEqual(s1.color, KITTY_COLORS[2], 'style colour is a fresh copy');
  assert.equal(s1.seed, 42.5);
  const s2 = createKittyStyle(KITTY_COLORS.length + 2, 7);
  assert.equal(s2.colorIndex, 2, 'style indices wrap');
  assert.equal(s2.seed, 7);
  // all planets that can be in play (max 5) get different colours
  const firstFive = Array.from({ length: 5 }, (_, i) => createKittyStyle(i, 0).color.join(','));
  assert.equal(new Set(firstFive).size, 5, 'first 5 planets all get different colours');
});

// --------------------------------------------------------- shader checks ----
test('KITTY_VS/FS: metallic car-paint with env mapping and wrap-around glossy anime cat heads', () => {
  assert.ok(KITTY_VS.includes('layout(location = 0) in vec3 aPosition') && KITTY_VS.includes('layout(location = 1) in vec3 aNormal'));
  assert.ok(KITTY_VS.includes('uniform mat4 uModel') && KITTY_VS.includes('uniform mat4 uViewProj'));
  assert.ok(KITTY_VS.includes('vObjPos = aPosition;') && KITTY_VS.includes('vWorldPos = wp.xyz;') && KITTY_VS.includes('vWorldNormal = mat3(uModel) * aNormal;'));

  // metallic environment-mapped material
  assert.ok(KITTY_FS.includes('uniform sampler2D uEnvMap') && KITTY_FS.includes('dirToEquirect') && KITTY_FS.includes('textureLod(uEnvMap'));
  assert.ok(KITTY_FS.includes('vec3 R = reflect(-V, N);'), 'reflection vector');
  assert.ok(KITTY_FS.includes('envSoft') && KITTY_FS.includes('envSharp'), 'soft + sharp clearcoat env reflections');
  assert.ok(KITTY_FS.includes('uniform vec3 uColor') && KITTY_FS.includes('vec3 metal = uColor *'), 'per-planet metallic paint colour');
  assert.ok(KITTY_FS.includes('uniform float uKittySeed') && KITTY_FS.includes('flake') && KITTY_FS.includes('fres'), 'metallic flakes + fresnel rim');
  assert.ok(KITTY_FS.includes('uniform float uHit') && KITTY_FS.includes('uniform float uHighlight'), 'hit flash + aim highlight preserved');
  assert.ok(KITTY_FS.includes('uniform float uTime') && KITTY_FS.includes('sin(uTime * 3.0 + uKittySeed)'), 'animated shimmer');

  // anime cat-head pattern repeated around the sphere in object space
  assert.ok(KITTY_FS.includes('vec3 n0 = normalize(vObjPos);'), 'pattern anchored to the spinning planet object space');
  assert.ok(KITTY_FS.includes('float lon = atan(n0.z, n0.x);') && KITTY_FS.includes('float lat = asin(clamp(n0.y, -1.0, 1.0));'));
  assert.ok(KITTY_FS.includes('vec2 g = cuv * vec2(4.0 / 3.0, 2.0 / 3.0);'), 'cat-head tiling reduced 3x: vec2(4/3, 2/3) instead of vec2(4, 2)');
  assert.ok(!KITTY_FS.includes('vec2 g = cuv * vec2(4.0, 2.0);'), 'old 4 x 2 tiling is gone');
  assert.ok(KITTY_FS.includes('3x fewer / 3x larger tiles'), 'shader comment documents the 3x larger cats');
  assert.ok(KITTY_FS.includes('float sdTriangle(vec2 p, vec2 p0, vec2 p1, vec2 p2)'), 'triangle ears');
  assert.ok(KITTY_FS.includes('float dHead = length((q - vec2(0.0, -0.03)) * vec2(1.0, 0.92)) - 0.29;'), 'round cat head');
  assert.ok(KITTY_FS.includes('float dEar = sdTriangle') && KITTY_FS.includes('float dInner = sdTriangle') && KITTY_FS.includes('earPink'), 'ears + pink inner ears');
  assert.ok(KITTY_FS.includes('vec2 e = m - vec2(0.125, -0.025);') && KITTY_FS.includes('float dEye') && KITTY_FS.includes('vec3 irisCol'), 'big anime eyes');
  assert.ok(KITTY_FS.includes('dIris') && KITTY_FS.includes('dPupil') && KITTY_FS.includes('dHi1') && KITTY_FS.includes('highlights'), 'iris, pupil and white eye sparkles');
  assert.ok(KITTY_FS.includes('float dNose') && KITTY_FS.includes('mouthArc') && KITTY_FS.includes('semicircle arcs'), 'pink nose + w mouth');
  assert.ok(KITTY_FS.includes('float wY1') && KITTY_FS.includes('float wY2') && KITTY_FS.includes('whiskMask'), 'whiskers');
  assert.ok(KITTY_FS.includes('float dBlush') && KITTY_FS.includes('vec2 m = vec2(abs(q.x), q.y)'), 'blush cheeks + mirrored left/right');
  assert.ok(KITTY_FS.includes('vec3 col = mix(metal, catCol, coverage);'), 'cat decals over the metallic surface');
  assert.ok(KITTY_FS.includes('outColor = vec4(col, 1.0);'));
});

// ---------------------------------------------------------- full game -------
test('firing Kitty makes every planet metallic anime-cat styled with a different colour; harmless and future planets keep it', () => {
  const { game, audio, debris, explosions } = makeGame(161);
  game.reset();
  game.setStars([]);
  const P1 = addPlanet(game, -1.2, 1.25, -1.8, 0.2);
  const P2 = addPlanet(game, 0.0, 1.55, -2.2, 0.26);
  const P3 = addPlanet(game, 1.25, 1.75, -2.5, 0.22);
  P2.ringed = true; // ringed planets stay ringed and still get the kitty material
  const ship = addShip(game, 1.8, 1.7, -2.4);
  const before = [P1, P2, P3].map((p) => ({ x: p.x, y: p.y, z: p.z, type: p.type, colors: p.colors, hp: p.hp }));
  assert.equal(P1.kitty, null); assert.equal(P2.kitty, null); assert.equal(P3.kitty, null);
  assert.equal(game.kittyActive, false);
  assert.equal(game.kittyNextColor, 0);

  game.setWeapon('kitty');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'kitty');
  assert.equal(info.name, 'Kitty');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 1);
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'kitty');
  assert.equal(res.planets, 3, 'all 3 planets in play transformed');
  assert.equal(game.weapon.type, 'blaster', 'single makeover per crystal');
  assert.equal(game.weapon.ammo, Infinity);
  assert.equal(audio.kittyCalls, 1, 'cute mew + sparkle chimes play');
  assert.equal(audio.shoots, 0, 'not a shooting weapon');
  assert.equal(game.kittyActive, true);
  assert.ok(game.kitty && game.kitty.age === 0 && game.kitty.duration === KITTY_DURATION, '20 s kitty timer starts at age 0');
  assert.equal(game.kittyNextColor, 3);
  // no projectiles of any kind
  assert.equal(game.projectiles.boomerangs.length, 0);
  assert.equal(game.projectiles.cupidArrows.length, 0);
  assert.equal(game.projectiles.beerBottles.length, 0);
  assert.equal(game.projectiles.bullets.length, 0);

  const planets = [P1, P2, P3];
  const idxs = [];
  for (let i = 0; i < 3; i++) {
    const p = planets[i];
    assert.ok(p.kitty, `planet ${i + 1} has a kitty style`);
    assert.equal(p.kitty.colorIndex, i, `planet ${i + 1} gets palette colour ${i}`);
    assert.equal(p.kitty.colorIndex, kittyColorIndex(p.kitty.colorIndex));
    assert.deepEqual(p.kitty.color, KITTY_COLORS[i], 'metallic colour matches the palette');
    assert.notEqual(p.kitty.color, KITTY_COLORS[i], 'style colour is copied');
    assert.ok(Number.isFinite(p.kitty.seed) && p.kitty.seed >= 0 && p.kitty.seed <= 100, 'per-planet cat pattern seed');
    idxs.push(p.kitty.colorIndex);
    // planet itself is untouched: same place, type, palette, HP, still present
    assert.equal(p.x, before[i].x);
    assert.equal(p.y, before[i].y);
    assert.equal(p.z, before[i].z);
    assert.equal(p.type, before[i].type);
    assert.equal(p.colors, before[i].colors, 'original planet look data untouched (kitty is a separate style record)');
    assert.equal(p.hp, before[i].hp);
    assert.equal(game.planets.includes(p), true);
  }
  assert.equal(new Set(idxs).size, 3, 'all three planets got different colours');
  assert.deepEqual([...new Set(idxs)].sort((a, b) => a - b), [0, 1, 2]);
  assert.equal(P2.ringed, true, 'ringed planet stays ringed (rings still drawn by the normal ring pass)');

  // harmless: no damage, score, debris, explosions, kills or ship loss
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(game.ships.includes(ship), true);
  assert.equal(game.shipsDestroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(debris.shipCalls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(audio.hits, 0);
  for (const p of planets) assert.equal(p.hp, PLANET_HP);

  // fire Kitty again: every planet gets a new colour, still all different
  game.setWeapon('kitty');
  const res2 = game.fire(RAY, 'test');
  assert.equal(res2.planets, 3);
  assert.equal(audio.kittyCalls, 2);
  assert.equal(game.kittyNextColor, 6);
  const idxs2 = planets.map((p) => p.kitty.colorIndex);
  assert.deepEqual(idxs2, [3, 4, 5], 'second makeover hands out the next palette colours');
  assert.equal(new Set(planets.map((p) => p.kitty.color.join(','))).size, 3, 'still all different colours');
  assert.equal(game.score, 0);

  // game.update keeps working normally (planets still simulate, hp unchanged, styles persist)
  for (let i = 0; i < 30; i++) game.update(DT, CTX);
  for (const p of planets) {
    assert.ok(p.kitty && p.kitty.colorIndex >= 3);
    assert.equal(p.hp, PLANET_HP);
  }
  assert.equal(game.score, 0);

  // a kitty planet can still be shot / destroyed normally and other kitty styles persist
  const victimStyle = P1.kitty;
  game.destroyPlanet(P1, [P1.x, P1.y, P1.z], [0, 0, 1]);
  assert.equal(game.planets.includes(P1), false);
  assert.equal(game.score, 100, 'normal planet scoring still works on kitty planets');
  assert.ok(P2.kitty && P3.kitty, 'other kitty planets keep their makeover');
  assert.equal(P2.kitty.colorIndex, 4);
  assert.ok(victimStyle);
});

test('planets spawned after Kitty also get their own kitty colours; reset turns the makeover off', () => {
  const { game } = makeGame(167);
  game.reset();
  game.setStars([]);
  game.setWeapon('kitty');
  // no planets yet: makes kitty mode active for everything that spawns later
  const res = game.fire(RAY, 'test');
  assert.equal(res.planets, 0);
  assert.equal(game.kittyActive, true);
  assert.ok(game.kitty && game.kitty.age === 0 && game.kitty.duration === KITTY_DURATION);
  assert.equal(game.kittyNextColor, 0);
  game.pendingSpawns = 2;
  assert.equal(game.spawnPlanet(CTX), true, 'first planet spawned');
  assert.equal(game.spawnPlanet(CTX), true, 'second planet spawned');
  const spawned = game.planets.slice(-2);
  assert.equal(spawned.length, 2);
  assert.ok(spawned[0].kitty && spawned[1].kitty, 'spawned planets receive kitty styles automatically');
  assert.equal(spawned[0].kitty.colorIndex, 0);
  assert.equal(spawned[1].kitty.colorIndex, 1);
  assert.notDeepEqual(spawned[0].kitty.color, spawned[1].kitty.color, 'new planets get different colours');
  assert.equal(game.kittyNextColor, 2);
  // third planet born later gets the third colour
  game.pendingSpawns = 1;
  assert.equal(game.spawnPlanet(CTX), true);
  assert.equal(game.planets[game.planets.length - 1].kitty.colorIndex, 2);
  assert.equal(game.kittyNextColor, 3);

  // reset switches the makeover off and restarts the palette
  game.reset();
  game.setStars([]);
  assert.equal(game.kittyActive, false, 'reset switches kitty mode off');
  assert.equal(game.kitty, null, 'reset clears the kitty timer');
  assert.equal(game.kittyNextColor, 0, 'palette index resets');
  assert.equal(game.planets.length, 0);
  game.pendingSpawns = 1;
  assert.equal(game.spawnPlanet(CTX), true);
  assert.equal(game.planets[0].kitty, null, 'planets spawn normal again after reset');
  // firing Kitty now restarts at palette colour 0 for existing planets
  game.setWeapon('kitty');
  game.fire(RAY, 'test');
  assert.equal(game.planets[0].kitty.colorIndex, 0);
  assert.equal(game.kittyActive, true);

  // max 5 planets in play all receive unique colours
  game.reset();
  game.setStars([]);
  const many = [];
  for (let i = 0; i < 5; i++) many.push(addPlanet(game, -2.0 + i * 0.95, 1.2 + (i % 2) * 0.5, -2.2 - i * 0.2, 0.2));
  game.setWeapon('kitty');
  const r = game.fire(RAY, 'test');
  assert.equal(r.planets, 5);
  const cs = many.map((p) => p.kitty.colorIndex);
  assert.deepEqual(cs, [0, 1, 2, 3, 4]);
  assert.equal(new Set(many.map((p) => p.kitty.color.join(','))).size, 5, '5 different metallic colours');
  // 6th (unlikely in normal play) wraps to a previously used palette colour cleanly
  const sixth = createKittyStyle(5, 1);
  assert.equal(sixth.colorIndex, 5);
});

test('a long Kitty makeover run stays harmless: shots still work, planet HP/damage, no weather/score side effects', () => {
  const { game, audio, debris } = makeGame(173);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.5, 0.22);
  const B = addPlanet(game, -1.0, 1.4, -2.0, 0.2);
  game.setWeapon('kitty');
  game.fire(RAY, 'test');
  assert.ok(A.kitty && B.kitty);
  assert.equal(A.kitty.colorIndex, 0);
  assert.equal(B.kitty.colorIndex, 1);
  // normal blaster hit still damages the kitty planet (2 HP left, no kill)
  game.setWeapon('blaster');
  const hit = game.fire(RAY, 'test');
  assert.equal(hit.hit, true);
  assert.equal(A.hp, PLANET_HP - 1, 'kitty planet still takes blaster damage');
  assert.ok(A.kitty, 'kitty style survives damage');
  assert.equal(A.kitty.colorIndex, 0);
  assert.equal(audio.hits, 1, 'normal hit tick');
  assert.equal(audio.kittyCalls, 1);
  for (let i = 0; i < 120; i++) game.update(DT, CTX);
  assert.ok(A.kitty && B.kitty, 'styles persist across updates');
  assert.equal(game.flood, null);
  assert.equal(game.snow, null);
  assert.equal(game.rain, null);
  assert.equal(debris.calls.length, 0);
  // shooting a kitty planet down gives normal score + debris
  A.hp = 1;
  const kill = game.fire(RAY, 'test');
  assert.equal(kill.destroyed, true);
  assert.equal(game.score, 100);
  assert.equal(game.destroyed, 1);
  assert.equal(debris.calls.length, 1);
  assert.equal(game.planets.includes(A), false);
  assert.ok(B.kitty, 'other kitty planet unaffected by the kill');
});

test('Kitty makeover lasts exactly 20 seconds: planets return to normal, spawns are normal again, palette resets and firing again restarts the timer', () => {
  const { game, audio, debris, explosions } = makeGame(179);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -2.0, 0.22);
  const B = addPlanet(game, 1.2, 1.5, -2.4, 0.2);
  const C = addPlanet(game, -1.2, 1.5, -2.4, 0.2);
  const FPS = Math.round(1 / DT); // 120 frames per second
  game.setWeapon('kitty');
  game.fire(RAY, 'test');
  assert.ok(game.kitty, 'kitty timer state created');
  assert.equal(game.kitty.age, 0);
  assert.equal(game.kitty.duration, KITTY_DURATION);
  assert.equal(KITTY_DURATION, 20, 'kitty makeover lasts 20 seconds');
  assert.equal(game.kittyActive, true);
  assert.ok(A.kitty && B.kitty && C.kitty);

  // still active after 10 s
  for (let i = 0; i < FPS * 10; i++) game.update(DT, CTX);
  assert.ok(game.kitty && near(game.kitty.age, 10, 1e-9), 'still active at 10 s');
  assert.ok(A.kitty && B.kitty && C.kitty, 'planets still kitty at 10 s');

  // a planet spawned during the makeover also becomes a kitty planet
  game.pendingSpawns = 1;
  assert.equal(game.spawnPlanet(CTX), true);
  const late = game.planets[game.planets.length - 1];
  assert.ok(late.kitty, 'planet spawned mid-Kitty becomes a kitty planet');
  assert.equal(game.kittyActive, true);

  // just before 20 s the effect is still active on every planet
  for (let i = 0; i < Math.round((KITTY_DURATION - 10 - 0.05) / DT); i++) game.update(DT, CTX);
  assert.ok(game.kitty && game.kitty.age < KITTY_DURATION && game.kitty.age > KITTY_DURATION - 0.1);
  assert.ok(A.kitty && B.kitty && C.kitty && late.kitty, 'styles still present just before 20 s');

  // crossing 20 s ends the makeover cleanly
  let ended = false;
  for (let i = 0; i < 60 && !ended; i++) {
    game.update(DT, CTX);
    if (!game.kitty) ended = true;
  }
  assert.equal(ended, true, 'kitty effect ended');
  assert.equal(game.kitty, null, 'timer cleared at 20 s');
  assert.equal(game.kittyActive, false, 'kitty mode off at 20 s');
  assert.equal(game.kittyNextColor, 0, 'palette index resets when the makeover ends');
  assert.equal(A.kitty, null, 'planet A back to normal');
  assert.equal(B.kitty, null, 'planet B back to normal');
  assert.equal(C.kitty, null, 'planet C back to normal');
  assert.equal(late.kitty, null, 'planets spawned during the makeover also return to normal');
  assert.equal(game.kitty, null);
  // harmless and nothing destroyed
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);
  for (const p of [A, B, C, late]) assert.equal(p.hp, PLANET_HP);

  // planets spawned after the 20 s window are normal
  game.pendingSpawns = 1;
  assert.equal(game.spawnPlanet(CTX), true);
  const after = game.planets[game.planets.length - 1];
  assert.equal(after.kitty, null, 'planet spawned after 20 s is normal');
  for (let i = 0; i < 500; i++) game.update(DT, CTX);
  assert.equal(game.kitty, null, 'no kitty state after the effect ended');
  assert.equal(game.kittyActive, false);

  // firing Kitty again starts a fresh 20 s timer from age 0 and palette colour 0
  game.setWeapon('kitty');
  game.fire(RAY, 'test');
  assert.ok(game.kitty);
  assert.equal(game.kitty.age, 0, 'fresh timer starts at 0');
  assert.equal(game.kitty.duration, KITTY_DURATION);
  assert.equal(game.kittyActive, true);
  assert.equal(game.kittyNextColor, 5, 'five planets in play consumed palette colours 0-4');
  assert.equal(A.kitty.colorIndex, 0, 'palette restarted at colour 0');
  assert.equal(after.kitty.colorIndex, 4);

  // re-firing after 10 s restarts the full 20 s timer and hands out fresh colours
  for (let i = 0; i < FPS * 10; i++) game.update(DT, CTX);
  assert.ok(near(game.kitty.age, 10, 1e-9));
  const idxBefore = A.kitty.colorIndex;
  game.setWeapon('kitty');
  game.fire(RAY, 'test');
  assert.equal(game.kitty.age, 0, 're-fire restarts the 20 s timer');
  assert.equal(game.kitty.duration, KITTY_DURATION);
  assert.equal(A.kitty.colorIndex, 5, 're-fire hands out fresh palette colours');
  assert.notEqual(A.kitty.colorIndex, idxBefore);
  for (let i = 0; i < FPS * 15; i++) game.update(DT, CTX);
  assert.ok(game.kitty, 'still active 15 s after the restart');
  for (let i = 0; i < FPS * 5 + 4 && game.kitty; i++) game.update(DT, CTX);
  assert.equal(game.kitty, null, 'restarted makeover ends 20 s after the restart');
  assert.equal(game.kittyActive, false);
  assert.equal(A.kitty, null);

  // reset clears an active Kitty timer immediately
  game.setWeapon('kitty');
  game.fire(RAY, 'test');
  for (let i = 0; i < 60; i++) game.update(DT, CTX);
  assert.ok(game.kitty);
  game.reset();
  assert.equal(game.kitty, null, 'reset clears the kitty timer');
  assert.equal(game.kittyActive, false, 'reset turns kitty mode off');
  assert.equal(game.kittyNextColor, 0, 'reset restarts the palette');
});

// ------------------------------------------------------------- audio --------
test('AudioFx.kitty synthesizes a cute pitch-gliding mew + three makeover sparkle chimes safely', () => {
  const fx = new AudioFx();
  assert.equal(fx.kitty(), undefined, 'safe no-op without an audio context');

  const started = [];
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = (kind) => ({
    kind, type: '', buffer: null, frequency: param(), gain: param(), Q: param(),
    connect() {}, start(...args) { started.push(kind); }, stop() {},
  });
  fx.ctx = {
    currentTime: 2.0,
    createOscillator: () => node('osc'),
    createBufferSource: () => node('noise'),
    createBiquadFilter: () => node('filter'),
    createGain: () => node('gain'),
  };
  fx.master = node('master');
  fx.noiseBuffer = {};
  fx.muted = false;

  fx.kitty();
  assert.equal(started.filter((k) => k === 'osc').length, 5, '2 mew oscillators + 3 sparkle chimes');
  assert.equal(started.filter((k) => k === 'noise').length, 0);
  started.length = 0;
  fx.muted = true;
  fx.kitty();
  assert.equal(started.length, 0, 'muted = silent');
});

// -------------------------------------------------------------- wiring ------
test('scene renders kitty planets with the env-mapped anime cat shader; game/audio/landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('KITTY_VS') && scene.includes('KITTY_FS'), 'kitty shaders imported');
  assert.ok(scene.includes("createProgram(gl, KITTY_VS, KITTY_FS, 'kitty-planet')"), 'kitty planet program compiled');
  assert.ok(scene.includes('this.kittyProg') && scene.includes('planet.kitty && this.kittyProg && this.envTex'), 'normal draw skipped for kitty planets when env map is ready');
  assert.ok(scene.includes('for (const planet of planets) {') && scene.includes('if (!planet.kitty) continue;'), 'dedicated kitty planet draw pass');
  assert.ok(scene.includes("kp.u('uEnvMap')") && scene.includes('gl.bindTexture(gl.TEXTURE_2D, this.envTex)'), 'environment map bound for metallic reflections');
  assert.ok(scene.includes("kp.u('uColor')") && scene.includes("kp.u('uKittySeed')") && scene.includes("kp.u('uHit')") && scene.includes("kp.u('uHighlight')"), 'per-planet colour + seed + hit flash + highlight uniforms');
  assert.ok(scene.includes('this.planetModel(planet, time)') && scene.includes('this.sphereVao'), 'kitty planets reuse the sphere VAO + planet model matrix');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'kitty') return this.fireKitty("), 'fire dispatch');
  assert.ok(game.includes('fireKitty(') && game.includes('createKittyStyle(') && game.includes('KITTY_COLORS') && game.includes('kittyActive') && game.includes('kittyNextColor'));
  assert.ok(game.includes('if (this.kittyActive) {') && game.includes('every planet spawned during the 20 s Kitty makeover gets a kitty style'), 'new planets keep the makeover during the 20 s window');
  assert.ok(game.includes('kitty: null,') && game.includes('this.kittyActive = false;') && game.includes('this.kitty = null;'), 'planet field + timer field + reset state');
  assert.ok(game.includes('updateKitty(dt)') && game.includes('KITTY_DURATION') && game.includes('if (k.age >= KITTY_DURATION)') && game.includes('for (const p of this.planets) p.kitty = null;'), '20 s kitty lifetime + makeover cleanup');
  assert.ok(game.includes('this.kitty = { age: 0, duration: KITTY_DURATION };') && game.includes('duration: KITTY_DURATION,'), 'timer + weapon definition carry the 20 s duration');
  const audio = read('src/audio.js');
  assert.ok(audio.includes('kitty()') && audio.includes("kitty: 'audio/voice/kitty.wav'"));
  const kittySrc = read('src/kitty.js');
  assert.ok(kittySrc.includes('export const KITTY_COLORS') && kittySrc.includes('export function createKittyStyle'));
  assert.ok(kittySrc.includes('export const KITTY_DURATION = 20.0') && kittySrc.includes('export const KITTY_TILE_REDUCTION = 3') && kittySrc.includes('export const KITTY_TILES_X = 4.0 / KITTY_TILE_REDUCTION') && kittySrc.includes('export const KITTY_TILES_Y = 2.0 / KITTY_TILE_REDUCTION'), 'kitty constants: 20 s duration + 3x less tiling');
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('KITTY_VS') && shaderCheck.includes('KITTY_FS') && shaderCheck.includes("check('kitty-planet'"));
  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(/20-second Kitty makeover/.test(html) && /differently colored metallic anime cat-head world/.test(html), 'landing copy describes the 20-second Kitty makeover');
  assert.ok(/20-second metallic anime-cat Kitty makeover/.test(html), 'feature card mentions the 20-second Kitty');
  const readme = read('README.md');
  assert.ok(readme.includes('**Kitty**') && readme.includes('KITTY_DURATION = 20.0') && readme.includes('KITTY_TILE_REDUCTION = 3') && readme.includes('vec2(4.0 / 3.0, 2.0 / 3.0)') && readme.includes('KITTY_VS') && readme.includes('anime cat'), 'README documents the 20 s Kitty + 3x larger cat tiles');
  assert.ok(read('package.json').includes('node tests/kitty.test.mjs'), 'test script runs the Kitty tests');
});

console.log(`\n${passed} Kitty tests passed.`);
