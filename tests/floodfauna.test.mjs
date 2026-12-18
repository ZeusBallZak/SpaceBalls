// Flood fish & dolphin tests: `node tests/floodfauna.test.mjs`
// The Flood weapon's water is populated with swimming fish and dolphins. They
// only ever exist below the water surface (never above the water level), spawn
// once the water is deep enough, swim in loops inside the water column, and as
// the flood subsides they sink with the shrinking water to the floor, fade out
// and disappear towards the end.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, PLANET_HP } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { buildFish, buildDolphin } from '../src/geometry.js';
import {
  FLOOD_TOTAL,
  FLOOD_RISE_TIME,
  FLOOD_HOLD_TIME,
  FLOOD_FALL_TIME,
  FLOOD_DEPTH,
  FLOOD_START_DEPTH,
  FLOOD_PLANE_WIDTH,
  FLOOD_PLANE_DEPTH,
  FLOOD_PLANE_CENTER_Z,
  FLOOD_PEAK_ALPHA,
  floodDepthAt,
  FISH_COLORS,
  DOLPHIN_COLORS,
  FISH_COUNT,
  DOLPHIN_COUNT,
  FISH_SPAWN_DEPTH,
  DOLPHIN_SPAWN_DEPTH,
  FISH_CLEARANCE,
  DOLPHIN_CLEARANCE,
  FISH_MIN_HEIGHT,
  DOLPHIN_MIN_HEIGHT,
  FLOOD_FAUNA_FADE_DEPTH,
  FISH_ORBIT,
  DOLPHIN_ORBIT,
  floodFaunaFade,
  floodFaunaYRange,
  floodFaunaMatrix,
} from '../src/weather.js';
import { FAUNA_VS, FAUNA_FS } from '../src/shaders.js';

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
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
const PLANE_MIN_X = -FLOOD_PLANE_WIDTH / 2;
const PLANE_MAX_X = FLOOD_PLANE_WIDTH / 2;
const PLANE_MIN_Z = FLOOD_PLANE_CENTER_Z - FLOOD_PLANE_DEPTH / 2;
const PLANE_MAX_Z = FLOOD_PLANE_CENTER_Z + FLOOD_PLANE_DEPTH / 2;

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
    floodCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    flood() { this.floodCalls++; },
    hit() { this.hits++; },
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
  };
  const debris = { calls: [], clear() { this.calls.length = 0; }, shatter(...a) { this.calls.push(a); } };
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

function paletteHas(palette, color) {
  return palette.some((c) => c[0] === color[0] && c[1] === color[1] && c[2] === color[2]);
}

// -------------------------------------------------- helpers + geometry ------
test('flood fauna helpers (fade by depth, y-range clamped below the surface, model matrix) and the fish / dolphin meshes', () => {
  // fade: 0 once the water is no deeper than clearance + floor margin, 1 at
  // one FLOOD_FAUNA_FADE_DEPTH deeper, linear-ish smooth in between
  assert.equal(FLOOD_FAUNA_FADE_DEPTH, 0.2);
  assert.equal(floodFaunaFade(FISH_CLEARANCE + FISH_MIN_HEIGHT, FISH_CLEARANCE, FISH_MIN_HEIGHT), 0, 'zero when the water barely covers the floor margin');
  assert.equal(floodFaunaFade(0.05, FISH_CLEARANCE, FISH_MIN_HEIGHT), 0, 'zero in very shallow water');
  assert.equal(floodFaunaFade(FISH_CLEARANCE + FISH_MIN_HEIGHT + FLOOD_FAUNA_FADE_DEPTH, FISH_CLEARANCE, FISH_MIN_HEIGHT), 1);
  assert.equal(floodFaunaFade(1.35, FISH_CLEARANCE, FISH_MIN_HEIGHT), 1, 'fully visible in deep water');
  const midFish = floodFaunaFade(FISH_CLEARANCE + FISH_MIN_HEIGHT + FLOOD_FAUNA_FADE_DEPTH / 2, FISH_CLEARANCE, FISH_MIN_HEIGHT);
  assert.ok(near(midFish, 0.5, 1e-9), 'half faded half-way through the fade band');
  const midDolphin = floodFaunaFade(DOLPHIN_CLEARANCE + DOLPHIN_MIN_HEIGHT + FLOOD_FAUNA_FADE_DEPTH / 2, DOLPHIN_CLEARANCE, DOLPHIN_MIN_HEIGHT);
  assert.ok(near(midDolphin, 0.5, 1e-9));
  let prev = 0;
  for (let d = 0; d <= 1.35; d += 0.02) {
    const f = floodFaunaFade(d, FISH_CLEARANCE, FISH_MIN_HEIGHT);
    assert.ok(f >= prev - 1e-12 && f >= 0 && f <= 1, 'fade increases with water depth');
    prev = f;
  }

  // allowed centre heights: always at least `clearance` below the surface level
  const [lo, hi] = floodFaunaYRange(1.35, 0, FISH_CLEARANCE, FISH_MIN_HEIGHT);
  assert.equal(lo, FISH_MIN_HEIGHT);
  assert.equal(hi, 1.35 - FISH_CLEARANCE);
  assert.ok(hi < 1.35, 'top of the allowed range is below the surface');
  const [loD, hiD] = floodFaunaYRange(0.5 + 1.35, 0.5, DOLPHIN_CLEARANCE, DOLPHIN_MIN_HEIGHT);
  assert.equal(loD, 0.5 + DOLPHIN_MIN_HEIGHT);
  assert.equal(hiD, 0.5 + 1.35 - DOLPHIN_CLEARANCE);
  assert.ok(hiD < 0.5 + 1.35, 'dolphins stay below a raised surface too');
  // when the water is too shallow the range collapses at the floor (never above it)
  const [loS, hiS] = floodFaunaYRange(0.02, 0, FISH_CLEARANCE, FISH_MIN_HEIGHT);
  assert.equal(loS, FISH_MIN_HEIGHT);
  assert.equal(hiS, FISH_MIN_HEIGHT, 'a collapsed water column clamps to the floor margin');
  assert.ok(hiS < 0.02 + FISH_CLEARANCE, 'the collapsed floor margin stays within the clearance of the surface');
  const [loT, hiT] = floodFaunaYRange(0.5, 0, FISH_CLEARANCE, FISH_MIN_HEIGHT);
  assert.equal(hiT, 0.5 - FISH_CLEARANCE);
  assert.ok(hiT < 0.5, 'top of the allowed range is strictly below the water level');

  // model matrix: T(x,y,z) · Ry(yaw) · Rx(pitch) · Rz(roll) · S(size)
  const m = floodFaunaMatrix({ x: 1, y: 2, z: 3, yaw: Math.PI / 2, pitch: 0, roll: 0, size: 0.5 });
  assert.ok(near(m[12], 1) && near(m[13], 2) && near(m[14], 3) && near(m[15], 1), 'translation');
  // local +Z (forward) maps to +X when yaw = 90°
  assert.ok(near(m[8], 0.5, 1e-6) && near(m[9], 0) && near(m[10], 0, 1e-6), 'forward +Z rotated to +X, scaled by size');
  assert.ok(near(m[0], 0, 1e-6) && near(m[2], -0.5, 1e-6), 'local +X maps to -Z for yaw 90°');
  assert.ok(near(m[5], 0.5), 'vertical scale = size');
  const m2 = floodFaunaMatrix({ x: 0, y: 0, z: 0, yaw: 0.4, pitch: 0.3, roll: -0.2, size: 0.8 });
  for (const col of [0, 1, 2]) {
    const len = Math.hypot(m2[col * 4], m2[col * 4 + 1], m2[col * 4 + 2]);
    assert.ok(near(len, 0.8, 1e-5), 'orthogonal columns scaled by size');
  }
  for (let a = 0; a < 3; a++) {
    for (let b = a + 1; b < 3; b++) {
      const dot = m2[a * 4] * m2[b * 4] + m2[a * 4 + 1] * m2[b * 4 + 1] + m2[a * 4 + 2] * m2[b * 4 + 2];
      assert.ok(Math.abs(dot) < 1e-5, 'rotations keep the basis orthogonal');
    }
  }

  // fish mesh: +Z forward, unit-ish body length with tail fan behind
  const fish = buildFish();
  assert.ok(fish.count > 600, `detailed little fish (${fish.count} vertices)`);
  assert.equal(fish.positions.length, fish.count * 3);
  assert.equal(fish.normals.length, fish.count * 3);
  assert.equal(fish.pattern.length, fish.count);
  let fMaxZ = -Infinity, fMinZ = Infinity, fMaxX = -Infinity, fMaxY = -Infinity;
  let pigment = 0, belly = 0, fins = 0, eyes = 0;
  for (let i = 0; i < fish.count; i++) {
    const x = fish.positions[i * 3], y = fish.positions[i * 3 + 1], z = fish.positions[i * 3 + 2];
    const nx = fish.normals[i * 3], ny = fish.normals[i * 3 + 1], nz = fish.normals[i * 3 + 2];
    assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-3, 'fish unit normals');
    const pat = fish.pattern[i];
    if (pat > 0.85) pigment++;
    else if (pat >= 0 && pat < 0.15) belly++;
    else if (pat > 0.3 && pat < 0.5) fins++;
    else if (pat < -0.5) eyes++;
    fMaxZ = Math.max(fMaxZ, z); fMinZ = Math.min(fMinZ, z);
    fMaxX = Math.max(fMaxX, Math.abs(x)); fMaxY = Math.max(fMaxY, Math.abs(y));
  }
  assert.ok(pigment > 100 && belly > 50 && fins > 20 && eyes > 20, `fish has pigment (${pigment}), pale belly (${belly}), fins (${fins}) and dark eyes (${eyes})`);
  assert.ok(fMaxZ > 0.45 && fMaxZ < 0.6, 'nose at the front (+Z)');
  assert.ok(fMinZ < -0.7 && fMinZ > -0.85, 'tail fan behind the body (-Z)');
  assert.ok(fMaxX > 0.2 && fMaxX < 0.35 && fMaxY > 0.3 && fMaxY < 0.45, 'compact fish proportions');
  const fish2 = buildFish();
  assert.deepEqual(Array.from(fish.positions.slice(0, 300)), Array.from(fish2.positions.slice(0, 300)), 'deterministic fish mesh');

  // dolphin mesh: bigger, long streamlined body + beak, dorsal fin, flukes
  const dol = buildDolphin();
  assert.ok(dol.count > 1000, `detailed dolphin (${dol.count} vertices)`);
  assert.equal(dol.positions.length, dol.count * 3);
  assert.equal(dol.normals.length, dol.count * 3);
  assert.equal(dol.pattern.length, dol.count);
  let dMaxZ = -Infinity, dMinZ = Infinity, dMaxX = -Infinity, dMaxY = -Infinity, dMinY = Infinity;
  let dPig = 0, dBelly = 0, dFins = 0, dEyes = 0;
  for (let i = 0; i < dol.count; i++) {
    const x = dol.positions[i * 3], y = dol.positions[i * 3 + 1], z = dol.positions[i * 3 + 2];
    const nx = dol.normals[i * 3], ny = dol.normals[i * 3 + 1], nz = dol.normals[i * 3 + 2];
    assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-3, 'dolphin unit normals');
    const pat = dol.pattern[i];
    if (pat > 0.85) dPig++;
    else if (pat >= 0 && pat < 0.15) dBelly++;
    else if (pat > 0.25 && pat < 0.4) dFins++;
    else if (pat < -0.5) dEyes++;
    dMaxZ = Math.max(dMaxZ, z); dMinZ = Math.min(dMinZ, z);
    dMaxX = Math.max(dMaxX, Math.abs(x));
    dMaxY = Math.max(dMaxY, y); dMinY = Math.min(dMinY, y);
  }
  assert.ok(dPig > 150 && dBelly > 100 && dFins > 30 && dEyes > 20, `dolphin has pigment (${dPig}), pale belly (${dBelly}), fins (${dFins}) and dark eyes (${dEyes})`);
  assert.ok(dMaxZ > 0.5 && dMaxZ < 0.62, 'rostrum tip at the front (+Z)');
  assert.ok(dMinZ < -0.7 && dMinZ > -0.85, 'tail flukes behind (-Z)');
  assert.ok(dMaxX > 0.26 && dMaxX < 0.4, 'flukes / flippers span sideways');
  assert.ok(dMaxY > 0.38 && dMaxY < 0.5, 'dorsal fin on top');
  assert.ok(dMinY < -0.18 && dMinY > -0.32, 'belly and flippers underneath');
  const dol2 = buildDolphin();
  assert.deepEqual(Array.from(dol.positions.slice(0, 300)), Array.from(dol2.positions.slice(0, 300)), 'deterministic dolphin mesh');
});

test('FAUNA_VS/FS shader: tail-beat sway, pigment tint + pale belly + dark eyes, wet specular/fresnel sheen, alpha fade', () => {
  assert.ok(FAUNA_VS.includes('layout(location = 0) in vec3 aPosition;') && FAUNA_VS.includes('layout(location = 1) in vec3 aNormal;') && FAUNA_VS.includes('layout(location = 2) in float aPattern;'));
  assert.ok(FAUNA_VS.includes('uniform mat4 uModel;') && FAUNA_VS.includes('uniform mat4 uViewProj;') && FAUNA_VS.includes('uniform float uTime;'));
  assert.ok(FAUNA_VS.includes('uniform float uWiggle;') && FAUNA_VS.includes('uniform float uWiggleAmp;') && FAUNA_VS.includes('uniform float uSeed;'));
  assert.ok(FAUNA_VS.includes('float tail = smoothstep(0.25, -0.5, pos.z);') && FAUNA_VS.includes('pos.x += sin(uTime * uWiggle + uSeed + pos.z * 3.5) * uWiggleAmp * tail;'), 'tail-beat sway strongest at the tail');
  assert.ok(FAUNA_VS.includes('vWorldNormal = mat3(uModel) * aNormal;') && FAUNA_VS.includes('vPattern = aPattern;'));
  assert.ok(FAUNA_FS.includes('uniform vec3 uCamPos;') && FAUNA_FS.includes('uniform vec3 uColor;') && FAUNA_FS.includes('uniform float uAlpha;'));
  assert.ok(FAUNA_FS.includes('vec3 col = mix(vec3(0.96, 0.95, 0.9), uColor, clamp(vPattern, 0.0, 1.0));'), 'pigment colour uColor on the body, pale belly where pattern ≈ 0');
  assert.ok(FAUNA_FS.includes('if (vPattern < -0.5) col = vec3(0.03, 0.03, 0.045); // dark eyes'));
  assert.ok(FAUNA_FS.includes('col *= 0.48 + 0.52 * ndl;'), 'soft directional lighting');
  assert.ok(FAUNA_FS.includes('pow(max(dot(N, H), 0.0), 42.0)'), 'wet glossy specular highlight');
  assert.ok(FAUNA_FS.includes('pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.25;'), 'cool fresnel sheen');
  assert.ok(FAUNA_FS.includes('outColor = vec4(col, clamp(uAlpha, 0.0, 1.0));'));
});

// ---------------------------------------------------------- full flood ------
test('Flood lifecycle: fish and dolphins spawn only under water (never above the water level), swim in loops, then sink with the receding water to the floor, fade out and disappear before the end', () => {
  const { game, audio, debris, explosions } = makeGame(811);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -2.4, 0.22);
  game.update(DT, CTX);
  game.setWeapon('flood');
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'flood');
  const f0 = game.flood;
  assert.deepEqual(f0.fish, [], 'no fish before the water rises');
  assert.deepEqual(f0.dolphins, [], 'no dolphins before the water rises');
  assert.equal(f0.spawnedFish, 0);
  assert.equal(f0.spawnedDolphins, 0);
  assert.equal(audio.floodCalls, 1);

  let maxFish = 0, maxDolphins = 0;
  let firstFishAge = -1, firstDolphinAge = -1, firstFishDepth = 0, firstDolphinDepth = 0;
  let prevSpawnedFish = 0, prevSpawnedDolphins = 0;
  let dolphinsGoneAge = -1, fishGoneAge = -1, floodGoneAge = -1;
  let holdFish = 0, holdDolphins = 0;
  let trackedFish = null, sinkStartY = 0, trackedFishSank = false;
  let maxFishAlphaAfterFade = -1, minCreatureYAtEnd = Infinity, maxYOverSurface = -Infinity;
  let lastFishCount = 0, spawnedDuringFall = 0;
  let fishMoved = 0, yawChanged = 0;
  let prevFishPos = null;
  let prevFishYaw = null;
  let sawZeroFishShallow = false, sawZeroDolphinsShallow = false;

  for (let i = 1; i <= 1700; i++) {
    game.update(DT, CTX);
    const f = game.flood;
    if (!f) { floodGoneAge = (i - 1) * DT; break; }
    const age = f.age;
    assert.ok(near(f.depth, floodDepthAt(age), 1e-12));
    // ---- spawn rules: only while rising/holding and only once deep enough ----
    if (f.spawnedFish > prevSpawnedFish) {
      assert.notEqual(f.phase, 'subsiding', 'no fish spawn while the water subsides');
      assert.ok(f.depth >= FISH_SPAWN_DEPTH - 1e-9, 'fish only spawn once the water is deep enough');
      assert.ok(f.fish.length > 0, 'fish registered');
      const newest = f.fish[f.fish.length - 1];
      assert.ok(newest.y + FISH_CLEARANCE <= f.level + 1e-9, 'new fish spawns strictly below the water surface');
      if (firstFishAge < 0) { firstFishAge = age; firstFishDepth = f.depth; }
    }
    if (f.spawnedDolphins > prevSpawnedDolphins) {
      assert.notEqual(f.phase, 'subsiding', 'no dolphins spawn while the water subsides');
      assert.ok(f.depth >= DOLPHIN_SPAWN_DEPTH - 1e-9, 'dolphins only spawn once the water is deep enough');
      const newest = f.dolphins[f.dolphins.length - 1];
      assert.ok(newest.y + DOLPHIN_CLEARANCE <= f.level + 1e-9, 'new dolphin spawns strictly below the water surface');
      if (firstDolphinAge < 0) { firstDolphinAge = age; firstDolphinDepth = f.depth; }
    }
    if (f.phase === 'subsiding') {
      if (f.spawnedFish !== prevSpawnedFish || f.spawnedDolphins !== prevSpawnedDolphins) spawnedDuringFall++;
    }
    prevSpawnedFish = f.spawnedFish;
    prevSpawnedDolphins = f.spawnedDolphins;

    // ---- every creature, every frame: never above the water level ----
    assert.ok(f.fish.length <= FISH_COUNT);
    assert.ok(f.dolphins.length <= DOLPHIN_COUNT);
    for (const c of f.fish) {
      assert.ok(c.y + FISH_CLEARANCE <= f.level + 1e-9, `fish stays below the water surface (y=${c.y.toFixed(3)}, level=${f.level.toFixed(3)})`);
      assert.ok(c.y < f.level, 'fish centre strictly under the water level');
      assert.ok(c.y >= f.floorY + FISH_MIN_HEIGHT - 1e-9, 'fish never goes below the floor');
      assert.ok(c.alpha >= 0 && c.alpha <= 1, 'fish alpha 0..1');
      assert.ok(paletteHas(FISH_COLORS, c.color), 'fish colour from the palette');
      assert.ok(c.size >= FISH_ORBIT.sizeMin - 1e-9 && c.size <= FISH_ORBIT.sizeMax + 1e-9, 'fish size in range');
      assert.ok(c.x >= PLANE_MIN_X && c.x <= PLANE_MAX_X && c.z >= PLANE_MIN_Z && c.z <= PLANE_MAX_Z, 'fish inside the flood water footprint');
      assert.ok(Number.isFinite(c.yaw) && Number.isFinite(c.pitch) && Number.isFinite(c.roll));
      maxYOverSurface = Math.max(maxYOverSurface, c.y - (f.level - FISH_CLEARANCE));
    }
    for (const c of f.dolphins) {
      assert.ok(c.y + DOLPHIN_CLEARANCE <= f.level + 1e-9, `dolphin stays below the water surface (y=${c.y.toFixed(3)}, level=${f.level.toFixed(3)})`);
      assert.ok(c.y < f.level, 'dolphin centre strictly under the water level');
      assert.ok(c.y >= f.floorY + DOLPHIN_MIN_HEIGHT - 1e-9, 'dolphin never goes below the floor');
      assert.ok(c.alpha >= 0 && c.alpha <= 1);
      assert.ok(paletteHas(DOLPHIN_COLORS, c.color), 'dolphin colour from the palette');
      assert.ok(c.size >= DOLPHIN_ORBIT.sizeMin - 1e-9 && c.size <= DOLPHIN_ORBIT.sizeMax + 1e-9, 'dolphin size in range');
      assert.ok(c.x >= PLANE_MIN_X && c.x <= PLANE_MAX_X && c.z >= PLANE_MIN_Z && c.z <= PLANE_MAX_Z, 'dolphin inside the flood water footprint');
    }
    assert.ok(f.fish.length + f.dolphins.length === 0 || f.depth > 0, 'no creatures when there is no water');

    maxFish = Math.max(maxFish, f.fish.length);
    maxDolphins = Math.max(maxDolphins, f.dolphins.length);

    // ---- swimming: a fish moves around its loop and changes heading ----
    if (f.phase === 'holding' && age > 6 && !prevFishPos && f.fish.length > 0) {
      prevFishPos = { ref: f.fish[0], x: f.fish[0].x, z: f.fish[0].z };
      prevFishYaw = f.fish[0].yaw;
    } else if (prevFishPos && age > 7 && prevFishPos.ref === f.fish[0]) {
      const d = Math.hypot(f.fish[0].x - prevFishPos.x, f.fish[0].z - prevFishPos.z);
      if (d > 0.15) fishMoved = d;
      if (Math.abs(f.fish[0].yaw - prevFishYaw) > 0.1) yawChanged = 1;
      prevFishPos = null;
    }

    // ---- hold phase: all 18 fish & 4 dolphins are in the water ----
    if (near(age, FLOOD_RISE_TIME + FLOOD_HOLD_TIME - 0.5, 0.05) && f.phase === 'holding') {
      holdFish = f.fish.length;
      holdDolphins = f.dolphins.length;
    }

    // ---- subsiding: creatures sink with the receding water & fade out ----
    if (f.phase === 'subsiding') {
      if (f.dolphins.length === 0 && f.spawnedDolphins > 0 && dolphinsGoneAge < 0) dolphinsGoneAge = age;
      if (f.fish.length === 0 && f.spawnedFish > 0 && fishGoneAge < 0) fishGoneAge = age;
      if (!trackedFish && f.fish.length > 0 && f.depth <= 0.8) {
        trackedFish = f.fish[0];
        sinkStartY = trackedFish.y;
      } else if (trackedFish && f.fish.includes(trackedFish)) {
        if (f.depth <= 0.4 && trackedFish.y < sinkStartY - 0.03) trackedFishSank = true;
        minCreatureYAtEnd = Math.min(minCreatureYAtEnd, trackedFish.y);
        if (f.depth <= 0.25) maxFishAlphaAfterFade = Math.max(maxFishAlphaAfterFade, trackedFish.alpha);
      } else if (trackedFish && !f.fish.includes(trackedFish)) {
        // tracked fish disappeared (reached the floor margin) — fine
        if (f.depth <= 0.25 && f.fish.length > 0) maxFishAlphaAfterFade = Math.max(maxFishAlphaAfterFade, f.fish[0].alpha);
      }
      if (f.depth < 0.05) sawZeroFishShallow = f.fish.length === 0;
      if (f.depth < 0.12) sawZeroDolphinsShallow = f.dolphins.length === 0;
      lastFishCount = f.fish.length;
    }
  }

  // spawn thresholds
  assert.ok(firstFishAge > 0.5 && firstFishAge < 1.5, `first fish appears ~1 s into the flood (${firstFishAge.toFixed(2)} s)`);
  assert.ok(firstFishDepth >= FISH_SPAWN_DEPTH && firstFishDepth < 0.65, `fish spawn as soon as the water is deep enough (depth ${firstFishDepth.toFixed(2)} m)`);
  assert.ok(firstDolphinAge > firstFishAge, 'dolphins arrive after the fish');
  assert.ok(firstDolphinDepth >= DOLPHIN_SPAWN_DEPTH && firstDolphinDepth <= FLOOD_DEPTH + 1e-9, `dolphins spawn once the water is deep enough (depth ${firstDolphinDepth.toFixed(2)} m)`);
  assert.equal(spawnedDuringFall, 0, 'nothing spawns while the water subsides');
  // full population during the hold
  assert.equal(holdFish, FISH_COUNT, 'all 18 fish swimming during the hold');
  assert.equal(holdDolphins, DOLPHIN_COUNT, 'all 4 dolphins cruising during the hold');
  assert.equal(maxFish, FISH_COUNT);
  assert.equal(maxDolphins, DOLPHIN_COUNT);
  assert.ok(fishMoved > 0.15 && yawChanged === 1, `fish swim around their loops and turn (moved ${fishMoved.toFixed(2)} m in 1 s)`);
  assert.ok(maxYOverSurface <= 1e-9, 'no creature ever rises above its clearance below the surface');
  // sinking + fading towards the end
  assert.ok(trackedFish && trackedFishSank, 'a tracked fish sank with the receding water');
  assert.ok(minCreatureYAtEnd < 0.2, `fish sink down to the floor (${minCreatureYAtEnd.toFixed(3)} m at the end)`);
  assert.ok(maxFishAlphaAfterFade >= 0 && maxFishAlphaAfterFade < 1, `creatures fade while sinking (alpha ${maxFishAlphaAfterFade.toFixed(2)} once depth ≤ 0.25)`);
  assert.ok(dolphinsGoneAge > 0, 'dolphins disappeared');
  assert.ok(dolphinsGoneAge > FLOOD_TOTAL - FLOOD_FALL_TIME - 0.2, `dolphins vanish towards the end of the flood (${dolphinsGoneAge.toFixed(2)} s)`);
  assert.ok(fishGoneAge > 0, 'fish disappeared');
  assert.ok(fishGoneAge > FLOOD_TOTAL - FLOOD_FALL_TIME - 0.2 && fishGoneAge < FLOOD_TOTAL - 0.05, `fish vanish towards the end, before the water is gone (${fishGoneAge.toFixed(2)} s)`);
  assert.ok(dolphinsGoneAge < fishGoneAge, 'the bigger dolphins disappear first');
  assert.equal(floodGoneAge > 0, true, 'flood ended');
  assert.ok(Math.abs(floodGoneAge - FLOOD_TOTAL) < 0.03, `flood cleared at ~13.6 s (${floodGoneAge.toFixed(2)} s)`);
  assert.equal(lastFishCount, 0, 'no fish left when the water vanishes');
  assert.equal(game.flood, null);
  assert.ok(sawZeroFishShallow || fishGoneAge > 0);
  assert.ok(sawZeroDolphinsShallow || dolphinsGoneAge > 0);
  // harmless
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(A.hp, PLANET_HP);
  assert.equal(audio.explosions, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
});

// ---------------------------------------------- raised floor + restart -----
test('flood creatures follow a raised floor, restart with a new flood, and are cleared by reset', () => {
  const { game, audio } = makeGame(813);
  game.reset();
  game.setStars([]);
  const ctxUp = { ...CTX, floorY: 0.8 };
  game.update(DT, ctxUp);
  game.setWeapon('flood');
  game.fire(RAY, 'test');
  assert.equal(game.flood.floorY, 0.8);
  let maxFishUp = 0, maxDolphinsUp = 0;
  for (let i = 0; i < 1700; i++) {
    game.update(DT, ctxUp);
    const f = game.flood;
    if (!f) break;
    for (const c of [...f.fish, ...f.dolphins]) {
      assert.ok(c.y >= 0.8 + (c.kind === 'dolphin' ? DOLPHIN_MIN_HEIGHT : FISH_MIN_HEIGHT) - 1e-9, 'creatures stay above the raised floor');
      assert.ok(c.y < f.level, 'creatures stay below the raised water surface');
      assert.ok(c.y <= f.level - c.clearance + 1e-9, 'clearance below the surface holds on the raised floor');
    }
    maxFishUp = Math.max(maxFishUp, f.fish.length);
    maxDolphinsUp = Math.max(maxDolphinsUp, f.dolphins.length);
  }
  assert.ok(maxFishUp === FISH_COUNT && maxDolphinsUp === DOLPHIN_COUNT, 'full school on the raised floor');
  assert.equal(game.flood, null, 'flood ends cleanly on the raised floor');

  // restarting the flood replaces the old water + creatures with a fresh school
  game.setWeapon('flood');
  game.fire(RAY, 'test');
  for (let i = 0; i < 480; i++) game.update(DT, ctxUp);
  const old = game.flood;
  assert.ok(old.fish.length > 0 && old.dolphins.length > 0, 'fish and dolphins swimming at 4 s');
  game.setWeapon('flood');
  game.fire(RAY, 'test');
  assert.equal(audio.floodCalls, 3, 'third flood sound (first flood, second flood, restart)');
  assert.notEqual(game.flood, old, 'new flood state');
  assert.deepEqual(game.flood.fish, [], 'fresh flood starts without fish');
  assert.deepEqual(game.flood.dolphins, [], 'fresh flood starts without dolphins');
  assert.equal(game.flood.spawnedFish, 0);
  assert.equal(game.flood.spawnedDolphins, 0);
  for (let i = 0; i < 180; i++) game.update(DT, ctxUp);
  assert.ok(game.flood.fish.length > 0, 'new fish spawn again as the new flood rises');
  // reset clears the flood together with its creatures
  game.reset();
  assert.equal(game.flood, null, 'reset clears flood + creatures');
  for (let i = 0; i < 60; i++) game.update(DT, ctxUp);
  assert.equal(game.flood, null, 'no flood after reset (no creatures either)');
});

// -------------------------------------------------------------- wiring ------
test('wiring: scene draws fish + dolphins before the water (meshes, shader, per-creature matrices), game spawns them under water; landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildFish') && scene.includes('buildDolphin') && scene.includes('buildFish()') && scene.includes('buildDolphin()'), 'fish + dolphin meshes built');
  assert.ok(scene.includes('FAUNA_VS') && scene.includes('FAUNA_FS') && scene.includes("createProgram(gl, FAUNA_VS, FAUNA_FS, 'flood-fauna')"), 'fauna program compiled');
  assert.ok(scene.includes('this.faunaProg') && scene.includes('this.fishMesh') && scene.includes('this.dolphinMesh') && scene.includes('bindAttrib(2, 1, 0, 0)'), 'fauna meshes + pattern attribute');
  assert.ok(scene.includes('floodFaunaMatrix(c)') && scene.includes("fp.u('uWiggle')") && scene.includes("fp.u('uWiggleAmp')") && scene.includes("fp.u('uColor')") && scene.includes("fp.u('uAlpha')"), 'per-creature uniforms');
  assert.ok(scene.includes('drawCreatures(flood.fish, this.fishMesh, 7.5, 0.055)') && scene.includes('drawCreatures(flood.dolphins, this.dolphinMesh, 3.6, 0.04)'), 'fish and dolphins drawn');
  const faunaPos = scene.indexOf('// ------------------------------------------ Flood fish & dolphins ------');
  const waterPos = scene.indexOf('// ------------------------------------------------- Flood ocean surface ---');
  assert.ok(faunaPos > 0 && waterPos > faunaPos, 'creatures drawn before the translucent water surface (so the water tints them)');
  assert.ok(scene.includes('if (flood && ((flood.fish && flood.fish.length > 0) || (flood.dolphins && flood.dolphins.length > 0)))'), 'only drawn when creatures exist');
  assert.ok(scene.includes('import { FLOOD_PLANE_WIDTH, FLOOD_PLANE_DEPTH, FLOOD_PLANE_CENTER_Z, FLOOD_GRID_X, FLOOD_GRID_Z, floodFaunaMatrix } from \'./weather.js\';'));
  const game = read('src/game.js');
  assert.ok(game.includes('fish: [],') && game.includes('dolphins: [],') && game.includes('fishAcc: 0,') && game.includes('dolphinAcc: 0,'), 'flood state carries fish + dolphin pools');
  assert.ok(game.includes('this.updateFloodFauna(f, dt);') && game.includes('updateFloodFauna(f, dt) {') && game.includes('createFloodCreature(f, kind)') && game.includes('swimFloodCreatures(list, f, dt)'), 'fauna update wired into updateFlood');
  assert.ok(game.includes('if (!falling) {') && game.includes('f.depth >= FISH_SPAWN_DEPTH && f.fish.length < FISH_COUNT') && game.includes('f.depth >= DOLPHIN_SPAWN_DEPTH && f.dolphins.length < DOLPHIN_COUNT'), 'spawn gated by depth during rise/hold only');
  assert.ok(game.includes('const [lo, hi] = floodFaunaYRange(f.level, f.floorY, c.clearance, c.minHeight);') && game.includes('c.y = Math.max(lo, Math.min(swimY, hi));'), 'creatures clamped below the surface / above the floor');
  assert.ok(game.includes('const fade = floodFaunaFade(f.depth, c.clearance, c.minHeight);'), 'fade out with the receding water');
  const weather = read('src/weather.js');
  assert.ok(weather.includes('export function floodFaunaFade(') && weather.includes('export function floodFaunaYRange(') && weather.includes('export function floodFaunaMatrix('), 'weather helpers exported');
  assert.ok(WEAPONS.flood && FISH_COUNT === 18 && DOLPHIN_COUNT === 4);
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('FAUNA_VS') && shaderCheck.includes('FAUNA_FS') && shaderCheck.includes("check('flood-fauna'"), 'shader-check compiles flood-fauna');
  const readme = read('README.md');
  assert.ok(readme.includes('buildFish') && readme.includes('buildDolphin') && readme.includes('FISH_COUNT') && readme.includes('DOLPHIN_COUNT') && readme.includes('FAUNA_VS'), 'README documents the flood creatures');
  assert.ok(read('package.json').includes('node tests/floodfauna.test.mjs'), 'test script runs the flood fauna tests');
});

console.log(`\n${passed} Flood fauna tests passed.`);
