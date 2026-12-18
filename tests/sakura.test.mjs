// Sakura weapon tests: `node tests/sakura.test.mjs`
// Spawns a big cherry blossom tree on the floor in front of the player with
// soft pink petals slowly drifting down from its crown (harmless scenery).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { buildSakuraTree } from '../src/geometry.js';
import {
  SAKURA_COLOR,
  SAKURA_DURATION,
  SAKURA_GROW_TIME,
  SAKURA_FADE_OUT,
  SAKURA_EMIT_END,
  SAKURA_DISTANCE,
  SAKURA_TREE_HEIGHT,
  SAKURA_TRUNK_HEIGHT,
  SAKURA_CANOPY_BASE,
  SAKURA_CANOPY_RADIUS,
  SAKURA_PETAL_FALL_MIN,
  SAKURA_PETAL_FALL_MAX,
  SAKURA_PETAL_RATE,
  SAKURA_PETALS_MAX,
  SAKURA_PREWARM,
  SAKURA_PETAL_COLORS,
  SAKURA_BOUNDS,
  sakuraGrowAt,
  sakuraAlphaAt,
  sakuraTreeSpot,
  sakuraModelMatrix,
} from '../src/sakura.js';
import { SAKURA_VS, SAKURA_FS, SAKURA_PETAL_VS, SAKURA_PETAL_FS } from '../src/shaders.js';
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
    sakuraCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    sakura() { this.sakuraCalls++; },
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

// ---------------------------------------------------------------- weapon ----
test('Sakura is a 1-ammo cherry-blossom-pink tree weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.sakura;
  assert.ok(def, 'WEAPONS.sakura exists');
  assert.equal(def.name, 'Sakura');
  assert.equal(def.ammo, 1, 'one cherry blossom tree per crystal');
  assert.equal(def.cooldown, 2.0);
  assert.equal(def.duration, SAKURA_DURATION);
  assert.equal(def.height, SAKURA_TREE_HEIGHT);
  assert.equal(def.petalRate, SAKURA_PETAL_RATE);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], SAKURA_COLOR[i], `crystal colour component ${i}`);
  assert.equal(SAKURA_DURATION, 20);
  assert.equal(SAKURA_GROW_TIME, 1.4);
  assert.equal(SAKURA_FADE_OUT, 2.0);
  assert.equal(SAKURA_EMIT_END, 18.0);
  assert.equal(SAKURA_DISTANCE, 2.3);
  assert.equal(SAKURA_TREE_HEIGHT, 2.3);
  assert.equal(SAKURA_TRUNK_HEIGHT, 1.05);
  assert.equal(SAKURA_CANOPY_BASE, 1.0);
  assert.equal(SAKURA_CANOPY_RADIUS, 1.15);
  assert.equal(SAKURA_PETAL_FALL_MIN, 0.12);
  assert.equal(SAKURA_PETAL_FALL_MAX, 0.3);
  assert.equal(SAKURA_PETAL_RATE, 16);
  assert.equal(SAKURA_PETALS_MAX, 220);
  assert.equal(SAKURA_PREWARM, 44);
  assert.equal(SAKURA_PETAL_COLORS.length, 4);
  for (const c of SAKURA_PETAL_COLORS) {
    assert.ok(c[0] >= 0.9 && c[1] >= 0.45 && c[1] <= 0.9 && c[2] >= 0.6, 'pastel pink petal colour');
    assert.ok(c[0] > c[1] && c[2] > c[1], 'pink: red & blue dominate green');
  }
  assert.ok(SAKURA_COLOR[0] >= 0.99 && SAKURA_COLOR[1] > 0.6 && SAKURA_COLOR[2] > SAKURA_COLOR[1], 'soft cherry-blossom pink crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'sakura') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Sakura colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('sakura') > order.indexOf('ascension'), 'Sakura comes after Ascension');
  assert.ok(order.indexOf('sakura') < order.indexOf('annihilator'), 'Sakura comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('sakura'), 'Sakura crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  for (let i = 0; i < 9300; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/9300)`);
  assert.ok(Math.abs(picks.sakura / 9300 - 1 / 155) < 0.02, `Sakura pick rate ~1/155 (${picks.sakura}/9300)`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'sakura' && guard < 150);
  assert.equal(game.weapon.type, 'sakura', 'cycleWeapon reaches Sakura');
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

  assert.equal(VOICE_LINES.sakura, 'audio/voice/sakura.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.sakura)), 'sakura.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.sakura, 'function', 'AudioFx.sakura() exists');
});

// ------------------------------------------------- timing + geometry --------
test('sakura helpers (grow ease-out-back, fade alpha, tree spot on the floor + clamped, model matrix) and the big tree mesh', () => {
  // growth: ease-out-back over 1.4 s (pops past 1 slightly then settles exactly on 1)
  assert.equal(sakuraGrowAt(0), 0);
  assert.equal(sakuraGrowAt(-1), 0);
  assert.ok(sakuraGrowAt(0.14) > 0.25 && sakuraGrowAt(0.14) < 0.45, 'grows quickly from the start');
  assert.ok(sakuraGrowAt(SAKURA_GROW_TIME * 0.7) > 1, 'ease-out-back overshoot pop');
  assert.ok(sakuraGrowAt(SAKURA_GROW_TIME * 0.7) < 1.15, 'overshoot is small');
  assert.equal(sakuraGrowAt(SAKURA_GROW_TIME), 1);
  assert.equal(sakuraGrowAt(SAKURA_GROW_TIME + 1), 1);
  assert.equal(sakuraGrowAt(10), 1);

  // alpha: fades in over 0.25 s, holds at 1, fades out over the last 2 s
  assert.equal(sakuraAlphaAt(0), 0);
  assert.equal(sakuraAlphaAt(-1), 0);
  assert.ok(near(sakuraAlphaAt(0.125), 0.5, 1e-12));
  assert.equal(sakuraAlphaAt(0.25), 1);
  assert.equal(sakuraAlphaAt(10), 1);
  assert.equal(sakuraAlphaAt(SAKURA_DURATION - SAKURA_FADE_OUT), 1);
  assert.ok(near(sakuraAlphaAt(SAKURA_DURATION - SAKURA_FADE_OUT / 2), 0.5, 1e-12));
  assert.equal(sakuraAlphaAt(SAKURA_DURATION), 0);
  assert.equal(sakuraAlphaAt(SAKURA_DURATION + 3), 0);

  // tree spot: 2.3 m along the horizontal aim, on the floor, clamped inside the room
  assert.deepEqual(sakuraTreeSpot([0, 1.6, 0.4], [0, 0, -1], 0), [0, 0, -1.9], 'straight ahead lands 2.3 m in front');
  assert.deepEqual(sakuraTreeSpot([0, 1.6, 0.4], [0, 0, -1], 0.5), [0, 0.5, -1.9], 'sits on the real floor');
  assert.deepEqual(sakuraTreeSpot([0, 1.6, 0.4], [1, 0, 0], 0), [2.3, 0, 0.4], 'aiming +X');
  assert.deepEqual(sakuraTreeSpot([0, 1.6, 0.4], [-1, 0, 0], 0), [-2.3, 0, 0.4], 'aiming -X');
  assert.deepEqual(sakuraTreeSpot([0, 1.6, 0.4], [0, -1, 0], 0), [0, 0, -1.9], 'looking straight down falls back to straight ahead (-Z)');
  assert.deepEqual(sakuraTreeSpot([0, 1.6, 0.4], [0, 1, 0], 0), [0, 0, -1.9], 'looking straight up falls back to straight ahead');
  assert.deepEqual(sakuraTreeSpot([0, 1.6, 0.4], [3, 0, -4], 0), [1.38, 0, -1.44], 'diagonal aim is normalised (ignores y)');
  const clamped = sakuraTreeSpot([2.2, 1.6, 1.8], [1, 0, 1], 0);
  assert.equal(clamped[0], SAKURA_BOUNDS.maxX, 'clamped to the room X bound');
  assert.equal(clamped[2], SAKURA_BOUNDS.maxZ, 'clamped to the room Z bound');
  const clamped2 = sakuraTreeSpot([-4, 1.6, -5], [-1, 0, -1], 0);
  assert.equal(clamped2[0], SAKURA_BOUNDS.minX);
  assert.equal(clamped2[2], SAKURA_BOUNDS.minZ);

  // model matrix: T(x,y,z) · Ry(yaw) · S(grow)
  const m = sakuraModelMatrix({ x: 1, y: 2, z: 3, yaw: Math.PI / 2, grow: 0.5 });
  assert.ok(near(m[12], 1) && near(m[13], 2) && near(m[14], 3) && near(m[15], 1), 'translation');
  assert.ok(near(m[0], 0, 1e-6) && near(m[2], -0.5, 1e-6), 'yaw 90° rotates x to -z, scaled 0.5');
  assert.ok(near(m[8], 0.5, 1e-6) && near(m[10], 0, 1e-6), 'yaw 90° rotates z to +x, scaled 0.5');
  assert.ok(near(m[5], 0.5), 'vertical scale = grow');
  // growth scales the tree around its base
  const m0 = sakuraModelMatrix({ x: 0, y: 0, z: 0, yaw: 0, grow: 0 });
  assert.ok(near(m0[5], 0.0001), 'never zero scale');

  // the procedural tree mesh: big trunk + branches + fluffy pink canopy
  const tree = buildSakuraTree();
  // original tree was 13,608 vertices / 4,536 triangles; the detailed rebuild doubles that
  assert.ok(tree.count / 3 >= 2 * 4536, `double the original face count (${tree.count / 3} triangles, ${tree.count} vertices)`);
  assert.equal(tree.count, 27432, 'detailed tree mesh: 27,432 vertices (2.016x original)');
  assert.equal(tree.positions.length, tree.count * 3);
  assert.equal(tree.normals.length, tree.count * 3);
  assert.equal(tree.colors.length, tree.count * 3);
  assert.equal(tree.blossom.length, tree.count);
  let bark = 0, crown = 0;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let cr = 0, cg = 0, cb = 0;
  for (let i = 0; i < tree.count; i++) {
    const x = tree.positions[i * 3], y = tree.positions[i * 3 + 1], z = tree.positions[i * 3 + 2];
    const nx = tree.normals[i * 3], ny = tree.normals[i * 3 + 1], nz = tree.normals[i * 3 + 2];
    assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-4, 'unit normals');
    const r = tree.colors[i * 3], g = tree.colors[i * 3 + 1], b = tree.colors[i * 3 + 2];
    assert.ok(r >= 0 && r <= 1 && g >= 0 && g <= 1 && b >= 0 && b <= 1, 'colours in 0..1');
    const flag = tree.blossom[i];
    assert.ok(flag === 0 || flag === 1, 'blossom flag is 0 or 1');
    if (flag === 1) {
      crown++;
      cr += r; cg += g; cb += b;
      maxX = Math.max(maxX, x); minX = Math.min(minX, x);
      maxY = Math.max(maxY, y); minY = Math.min(minY, y);
      maxZ = Math.max(maxZ, z); minZ = Math.min(minZ, z);
    } else {
      bark++;
      if (y < 0.02) assert.ok(Math.hypot(x, z) < 0.35, 'flared root base near the origin');
    }
  }
  assert.ok(bark > 1800 && crown > 24000, `more detailed bark (${bark}) + blossom crown (${crown}) vertices`);
  assert.ok(crown > bark * 10, 'mostly blossoms');
  cr /= crown; cg /= crown; cb /= crown;
  assert.ok(cr > 0.8 && cr > cg && cb > cg, `canopy averages to a soft pink (${cr.toFixed(2)}, ${cg.toFixed(2)}, ${cb.toFixed(2)})`);
  assert.ok(minX <= -1.0 && maxX >= 1.0 && minZ <= -1.0 && maxZ >= 1.0, `big wide crown (${(maxX - minX).toFixed(2)} m × ${(maxZ - minZ).toFixed(2)} m)`);
  assert.ok(maxY > 2.35 && maxY < 2.8, `tall crown reaching ~2.5 m (${maxY.toFixed(2)})`);
  assert.ok(minY > 0.9 && minY < 1.15, 'canopy hangs down to about 1.0 m');
  assert.ok(maxX - minX < 2.7 && maxZ - minZ < 2.7, 'crown fits inside a 3 m room');
  const tree2 = buildSakuraTree();
  assert.deepEqual(Array.from(tree.positions.slice(0, 300)), Array.from(tree2.positions.slice(0, 300)), 'deterministic geometry');
});

test('sakura shaders: swaying blossom tree (bark vs blossoms) + notched pink petal billboards', () => {
  // tree
  assert.ok(SAKURA_VS.includes('layout(location = 0) in vec3 aPosition;') && SAKURA_VS.includes('layout(location = 1) in vec3 aNormal;') && SAKURA_VS.includes('layout(location = 2) in vec3 aColor;') && SAKURA_VS.includes('layout(location = 3) in float aBlossom;'));
  assert.ok(SAKURA_VS.includes('uniform mat4 uModel;') && SAKURA_VS.includes('uniform mat4 uViewProj;') && SAKURA_VS.includes('uniform float uTime;'));
  assert.ok(SAKURA_VS.includes('if (aBlossom > 0.5) {') && SAKURA_VS.includes('pos.x += sin(uTime * 1.3 + pos.z * 2.1 + pos.y * 1.7) * 0.022 * h;'), 'blossoms sway in the breeze');
  assert.ok(SAKURA_FS.includes('uniform float uAlpha;') && SAKURA_FS.includes('uniform float uTime;'));
  assert.ok(SAKURA_FS.includes('if (vBlossom > 0.5) {') && SAKURA_FS.includes('float light = 0.58 + 0.42 * clamp(ndl * 0.6 + 0.5, 0.0, 1.0);'), 'wrapped blossom lighting');
  assert.ok(SAKURA_FS.includes('float fleck = fract(sin(dot(floor(vObjPos * 95.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);'), 'blossom flecks');
  assert.ok(SAKURA_FS.includes('float streak = 0.86 + 0.14 * sin(vObjPos.y * 46.0'), 'bark streaks');
  assert.ok(SAKURA_FS.includes('outColor = vec4(col, clamp(uAlpha, 0.0, 1.0));'), 'tree alpha fade');

  // petals
  assert.ok(SAKURA_PETAL_VS.includes('layout(location = 0) in vec3 aPosition;') && SAKURA_PETAL_VS.includes('layout(location = 1) in vec2 aUv;') && SAKURA_PETAL_VS.includes('layout(location = 2) in vec4 aColor;'));
  assert.ok(SAKURA_PETAL_VS.includes('uniform mat4 uViewProj;') && SAKURA_PETAL_VS.includes('gl_Position = uViewProj * vec4(aPosition, 1.0);'));
  assert.ok(SAKURA_PETAL_FS.includes('float w = 0.6 * sqrt(max(0.0, 1.0 - p.y * p.y))'), 'teardrop width profile');
  assert.ok(SAKURA_PETAL_FS.includes('float notch = 0.34 - length(vec2(p.x * 0.9, p.y - 1.02));') && SAKURA_PETAL_FS.includes('d = max(d, notch);'), 'notched cherry-petal tip');
  assert.ok(SAKURA_PETAL_FS.includes('float crease = exp(-abs(p.x) * 16.0) * 0.55;') && SAKURA_PETAL_FS.includes('float veins ='), 'central crease + radiating veins');
  assert.ok(SAKURA_PETAL_FS.includes('outColor = vec4(col * a, a); // premultiplied alpha'));
});

// ---------------------------------------------------------- full game -------
test('firing Sakura grows a big tree in front of the player and pink petals slowly drift down to the floor for 20 s (harmless)', () => {
  const { game, effects, audio, debris, explosions } = makeGame(611);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.5, -2.4, 0.22);
  const B = addPlanet(game, 1.4, 1.6, -2.6, 0.2);
  game.update(DT, CTX);
  const before = { A: { x: A.x, y: A.y, z: A.z, hp: A.hp }, B: { x: B.x, y: B.y, z: B.z, hp: B.hp } };
  game.setWeapon('sakura');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'sakura');
  assert.equal(info.name, 'Sakura');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 1);
  const particlesBefore = effects.particles.length;

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'sakura');
  assert.equal(audio.sakuraCalls, 1, 'gentle koto plucks + breeze start');
  assert.equal(audio.shoots, 0);
  assert.equal(game.weapon.type, 'blaster', 'single tree reverts to the blaster immediately');
  const s = game.sakura;
  assert.ok(s, 'sakura state created');
  assert.equal(s.x, 0, 'tree spawns straight ahead (x)');
  assert.equal(s.y, 0, 'tree roots on the real floor');
  assert.equal(s.z, 0.4 - SAKURA_DISTANCE, 'tree spawns 2.3 m straight ahead');
  assert.equal(s.age, 0);
  assert.equal(s.duration, SAKURA_DURATION);
  assert.equal(s.grow, 0);
  assert.equal(s.alpha, 0);
  assert.ok(s.yaw >= 0 && s.yaw < Math.PI * 2);
  assert.ok(s.seed >= 0 && s.seed < 10);
  assert.equal(s.petals.length, SAKURA_PREWARM, 'prewarmed petals already drifting through the crown');
  assert.equal(s.emitted, 0);
  assert.ok(effects.particles.length > particlesBefore, 'pink blossom burst where the tree appears');
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);

  // prewarmed petals: inside the crown volume (or just below it), slowly falling, pink
  for (const p of s.petals) {
    assert.ok(SAKURA_PETAL_COLORS.some((c) => c[0] === p.color[0] && c[1] === p.color[1] && c[2] === p.color[2]), 'petal colour from the pink palette');
    assert.ok(Math.abs(p.vy) >= SAKURA_PETAL_FALL_MIN - 1e-12 && Math.abs(p.vy) <= SAKURA_PETAL_FALL_MAX + 1e-12, 'slow fall speed 0.12–0.30 m/s');
    assert.ok(p.vy < 0, 'falls downward');
    assert.ok(p.y > 0 && p.y <= SAKURA_TREE_HEIGHT + 0.01, 'starts between the floor and the treetop');
    assert.ok(Math.hypot(p.x - s.x, p.z - s.z) <= SAKURA_CANOPY_RADIUS + 1e-9, 'spawns within the canopy footprint');
    assert.ok(p.size >= 0.048 && p.size <= 0.085, 'petal size');
    assert.ok(p.life >= 9 && p.life <= 14);
    assert.equal(p.alpha, 1);
  }

  // ---- step through growth and the bloom ----
  let peakGrow = 0, sawGrowOvershoot = false, prevCount = s.petals.length;
  let maxPetals = 0, petalsAt5 = 0, alphaAt19 = 0, goneAt20 = false;
  let tracked = null, trackY0 = 0, trackVy = 0, trackStartAge = 0;
  let swayMinX = Infinity, swayMaxX = -Infinity, driftOk = true;
  const totalFrames = Math.round(20.5 / DT);
  for (let i = 1; i <= totalFrames; i++) {
    game.update(DT, CTX);
    const age = i * DT;
    const cur = game.sakura;
    if (cur) {
      assert.equal(cur.x, 0); assert.equal(cur.y, 0); assert.equal(cur.z, 0.4 - SAKURA_DISTANCE, 'tree stays rooted');
      assert.ok(near(cur.grow, sakuraGrowAt(age), 1e-12), 'grow follows sakuraGrowAt');
      assert.ok(near(cur.alpha, sakuraAlphaAt(age), 1e-12), 'alpha follows sakuraAlphaAt');
      peakGrow = Math.max(peakGrow, cur.grow);
      if (cur.grow > 1) sawGrowOvershoot = true;
      assert.ok(cur.petals.length <= SAKURA_PETALS_MAX, 'petal count stays under the cap');
      maxPetals = Math.max(maxPetals, cur.petals.length);
      if (age >= 1.5 && cur.petals.length > prevCount) assert.ok(cur.emitted > 0, 'new petals are being shed');
      if (age > 1.6 && age < 10.5) assert.ok(cur.emitted >= Math.floor(age * SAKURA_PETAL_RATE) - 2, `new petals keep being shed at ~16/s (${cur.emitted} at ${age.toFixed(2)} s)`);
      prevCount = cur.petals.length;
      // after 1 s a steady stream of new petals is shed at ~16/s (minus the few that land)
      if (Math.abs(age - 5) < DT * 0.51) petalsAt5 = cur.petals.length;
      if (Math.abs(age - 19) < DT * 0.51) alphaAt19 = cur.alpha;
      // track one petal's slow fall + sway
      if (!tracked && age > 0.6 && cur.petals.length > 0) {
        tracked = cur.petals[Math.floor(cur.petals.length / 2)];
        trackY0 = tracked.y;
        trackVy = tracked.vy;
        trackStartAge = age;
      }
      if (tracked && cur.petals.includes(tracked)) {
        const dtTrack = age - trackStartAge;
        if (dtTrack > 0.02) {
          // vertical: strictly linear slow fall (no vertical sway)
          const yPred = trackY0 + trackVy * dtTrack;
          assert.ok(Math.abs(tracked.y - yPred) < 1e-6, 'petal falls at its constant slow speed');
          const xLin = tracked.x - (tracked.vx * dtTrack);
          swayMinX = Math.min(swayMinX, xLin); swayMaxX = Math.max(swayMaxX, xLin);
        }
      }
      // every petal stays above the floor and in the room neighbourhood, slowly falling
      for (const p of cur.petals) {
        assert.ok(p.y > 0.011, 'petal still above the floor while alive');
        assert.ok(p.alpha >= 0 && p.alpha <= 1);
        if (Math.abs(p.y - 0) > 0.25) { /* settle zone fades alpha */ } else if (p.alpha <= 1) { /* fine */ }
      }
    } else {
      assert.ok(age >= SAKURA_DURATION - 1e-9, 'tree only disappears at the end of its 20 s bloom');
      goneAt20 = true;
    }
  }
  assert.ok(sawGrowOvershoot && peakGrow > 1 && peakGrow < 1.15, `tree grows in with an ease-out-back pop (peak ${peakGrow.toFixed(3)})`);
  assert.ok(maxPetals > SAKURA_PREWARM + 30, `more petals are shed over time (peak ${maxPetals})`);
  assert.ok(maxPetals <= SAKURA_PETALS_MAX, 'never exceeds the petal cap');
  assert.ok(petalsAt5 > SAKURA_PREWARM, `petals drifting down mid-bloom (${petalsAt5} at 5 s)`);
  assert.ok(tracked && near(trackVy, tracked.vy, 1e-9) && trackVy < 0, 'tracked a falling petal');
  assert.ok(swayMaxX - swayMinX > 0.004, `petals sway sideways as they fall (${(swayMaxX - swayMinX).toFixed(4)} m residual)`);
  assert.ok(alphaAt19 > 0.45 && alphaAt19 < 0.55, `tree is half faded at 19 s (${alphaAt19.toFixed(3)})`);
  assert.equal(goneAt20, true, 'tree and petals are gone after 20 s');
  assert.equal(game.sakura, null, 'sakura state cleared at the end');
  // harmless: nothing was damaged, scored or exploded
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(A.hp, PLANET_HP);
  assert.equal(B.hp, PLANET_HP);
  assert.ok(near(A.x, before.A.x, 1e-9) && near(A.y, before.A.y, 1e-9) && near(A.z, before.A.z, 1e-9), 'planet A untouched');
  assert.ok(near(B.x, before.B.x, 1e-9) && near(B.y, before.B.y, 1e-9) && near(B.z, before.B.z, 1e-9), 'planet B untouched');
  assert.equal(audio.explosions, 0);
  assert.equal(audio.hits, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  // stays gone afterwards
  for (let i = 0; i < 30; i++) game.update(DT, CTX);
  assert.equal(game.sakura, null);
  assert.equal(game.score, 0);
});

test('Sakura uses the real floor, aim direction + room clamp; petals settle on the floor; restart and reset clear the old tree', () => {
  const { game, audio, debris, explosions } = makeGame(613);
  game.reset();
  game.setStars([]);
  const ctxUp = { ...CTX, floorY: 0.6 };
  const aim = { origin: [0.2, 1.6, 0.6], dir: [1, 0, 0] };
  game.update(DT, ctxUp);
  assert.equal(game.floorY, 0.6);
  game.setWeapon('sakura');
  game.fire(aim, 'test');
  const s = game.sakura;
  assert.equal(s.y, 0.6, 'tree roots on the raised floor');
  assert.ok(near(s.x, 2.3, 1e-9), 'clamped to the room X bound (0.2 + 2.3 → 2.3)');
  assert.ok(near(s.z, 0.6, 1e-9), 'aiming +X keeps z');
  // petals settle on the raised floor (never sink below it, vanish at it)
  for (let i = 0; i < 900; i++) game.update(DT, ctxUp);
  assert.ok(game.sakura, 'still blooming at 7.5 s');
  for (const p of game.sakura.petals) {
    assert.ok(p.y > 0.6 + 0.011, `petal above the raised floor (y=${p.y.toFixed(3)})`);
    if (p.y < 0.85) assert.ok(p.alpha < 1, 'petals fade as they settle onto the floor');
  }
  // drop a petal just above the floor: it disappears on reaching the floor
  const probe = game.sakura.petals[0];
  probe.y = 0.6 + 0.02;
  probe.vy = -0.3;
  for (let i = 0; i < 10 && game.sakura.petals.includes(probe); i++) game.update(DT, ctxUp);
  assert.equal(game.sakura.petals.includes(probe), false, 'petal removed once it reaches the floor');

  // firing a second time replaces the tree (fresh growth + fresh prewarmed petals)
  const old = game.sakura;
  game.setWeapon('sakura');
  const r2 = game.fire(SAKURA_RAY(), 'test');
  assert.equal(r2.fired, true);
  assert.equal(audio.sakuraCalls, 2);
  assert.notEqual(game.sakura, old, 'new tree state');
  assert.equal(game.sakura.age, 0);
  assert.equal(game.sakura.grow, 0);
  assert.equal(game.sakura.petals.length, SAKURA_PREWARM, 'petals reset to the prewarm set');
  assert.ok(old.petals.length > SAKURA_PREWARM, 'old tree object is no longer the active one');

  // reset mid-bloom clears the tree and petals
  for (let i = 0; i < 240; i++) game.update(DT, ctxUp);
  assert.ok(game.sakura && game.sakura.petals.length > 0);
  game.reset();
  assert.equal(game.sakura, null, 'reset clears the sakura tree');
  // firing with no planets in play still grows the tree harmlessly
  game.setStars([]);
  game.update(DT, CTX);
  game.setWeapon('sakura');
  game.fire(RAY, 'test');
  assert.ok(game.sakura);
  for (let i = 0; i < 600; i++) game.update(DT, CTX);
  assert.ok(game.sakura && game.sakura.grow === 1, 'tree still in bloom at 5 s with no planets');
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
});

function SAKURA_RAY() {
  return { origin: [0, 1.6, 0.4], dir: [0, 0, -1] };
}

// ------------------------------------------------------------- audio --------
test('AudioFx.sakura synthesizes gentle pentatonic koto plucks + a blossoming breeze and respects mute', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.sakura(), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const startTimes = [];
    const oscInfo = [];
    const param = (log) => ({
      value: 0,
      setValueAtTime(v, t) { if (log) log.push(['set', v, t]); },
      exponentialRampToValueAtTime(v, t) { if (log) log.push(['ramp', v, t]); },
    });
    const ctx = {
      currentTime: 2.0,
      createOscillator() {
        const info = { type: '', freqOps: [] };
        oscInfo.push(info);
        return {
          get type() { return info.type; },
          set type(v) { info.type = v; },
          frequency: param(info.freqOps),
          connect() {},
          start(t) { started.push('osc'); startTimes.push(t); },
          stop() {},
        };
      },
      createBufferSource() {
        return { buffer: null, connect() {}, start(t) { started.push('noise'); startTimes.push(t); }, stop() {} };
      },
      createBiquadFilter() {
        return { type: '', Q: param(null), frequency: param(null), connect() {} };
      },
      createGain() {
        return { gain: param(null), connect() {} };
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
  s.fx.sakura();
  assert.equal(s.started.filter((k) => k === 'osc').length, 14, 'seven notes × (triangle + octave sine)');
  assert.equal(s.started.filter((k) => k === 'noise').length, 1, 'breeze noise swell');
  const types = new Set(s.oscInfo.map((o) => o.type));
  assert.ok(types.has('triangle') && types.has('sine'), 'triangle plucks + sine octave sparkle');
  const notes = [440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  const setVals = s.oscInfo.flatMap((o) => o.freqOps.filter((op) => op[0] === 'set').map((op) => op[1]));
  for (const f of notes) {
    assert.ok(setVals.some((v) => Math.abs(v - f) < 1e-9), `plays ${f} Hz (A minor pentatonic)`);
    assert.ok(setVals.some((v) => Math.abs(v - f * 2) < 1e-9), `octave sparkle at ${f * 2} Hz`);
  }
  const tMin = Math.min(...s.startTimes);
  const tMax = Math.max(...s.startTimes);
  assert.ok(tMin >= 2.0 && tMin < 2.05, 'starts right away');
  assert.ok(tMax > 3.0 && tMax < 3.2, `plucks are spread out like a gentle melody (last at +${(tMax - 2).toFixed(2)} s)`);

  // without a noise buffer only the plucks play
  const s2 = makeStub(false);
  s2.fx.sakura();
  assert.equal(s2.started.filter((k) => k === 'osc').length, 14);
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no breeze noise without a noise buffer');

  // muted: nothing starts
  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.sakura();
  assert.equal(s3.started.length, 0, 'muted = silent');

  // a throwing context never escapes
  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.sakura(), undefined, 'errors are swallowed');
});

// -------------------------------------------------------------- wiring ------
test('scene renders the sakura tree mesh + petal billboards, main passes sakura to both views; landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildSakuraTree') && scene.includes('sakuraModelMatrix'), 'geometry + model matrix imported');
  assert.ok(scene.includes('SAKURA_VS') && scene.includes('SAKURA_FS') && scene.includes('SAKURA_PETAL_VS') && scene.includes('SAKURA_PETAL_FS'), 'sakura shaders imported');
  assert.ok(scene.includes("createProgram(gl, SAKURA_VS, SAKURA_FS, 'sakura-tree')") && scene.includes("createProgram(gl, SAKURA_PETAL_VS, SAKURA_PETAL_FS, 'sakura-petal')"), 'sakura programs compiled');
  assert.ok(scene.includes('this.sakuraTreeProg') && scene.includes('this.sakuraPetalProg') && scene.includes('this.sakuraTreeMesh'), 'tree mesh + programs stored');
  assert.ok(scene.includes('this.petalBatch = makeQuadBatch(MAX_SAKURA_PETALS)') && scene.includes('const MAX_SAKURA_PETALS = 240;'), 'petal quad batch');
  assert.ok(scene.includes('buildSakuraPetalQuads(sakura, viewMatrix) {') && scene.includes('const petalQuads = this.buildSakuraPetalQuads(sakura, viewMatrix);'), 'petal quad builder + draw pass');
  assert.ok(scene.includes("tp.u('uModel')") && scene.includes("tp.u('uTime')") && scene.includes("tp.u('uAlpha')") && scene.includes('sakuraModelMatrix(sakura)'), 'tree uniforms');
  assert.ok(scene.includes('gl.bindVertexArray(this.sakuraTreeMesh.vao)') && scene.includes('gl.drawArrays(gl.TRIANGLES, 0, this.sakuraTreeMesh.count)'), 'tree mesh drawn');
  assert.ok(scene.includes('this.petalBatch.vbo') && scene.includes('this.petalBatch.vao') && scene.includes('pp.u(\'uViewProj\')'), 'petal batch uploaded + drawn');
  assert.ok(scene.includes('    sakura,\n') || scene.includes('    sakura,\r\n'), 'renderView accepts sakura');
  const main = read('src/main.js');
  assert.equal(main.split('sakura: game.sakura').length - 1, 2, 'both views receive sakura');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'sakura') return this.fireSakura("), 'fire dispatch');
  assert.ok(game.includes('fireSakura(') && game.includes('spawnSakuraPetal(') && game.includes('updateSakura('), 'game methods');
  assert.ok(game.includes('this.updateSakura(dt, ctx)') && game.includes('this.sakura = null;'), 'per-frame update + reset');
  assert.ok(game.includes('sakura: {') && game.includes("name: 'Sakura'") && game.includes('{ type: \'sakura\', weight: 1 }'), 'weapon + powerup entry');
  const geo = read('src/geometry.js');
  assert.ok(geo.includes('export function buildSakuraTree()') && geo.includes('addTube') && geo.includes('addBlob'), 'procedural tree builder');
  assert.ok(geo.includes('detailBlobs') && geo.includes('twig1') && geo.includes('twig2') && geo.includes('segs = 18, rings = 11'), 'detailed tree: finer blobs, extra detail clusters and secondary twigs');
  const audio = read('src/audio.js');
  assert.ok(audio.includes('sakura() {') && audio.includes("sakura: 'audio/voice/sakura.wav'"), 'audio synth + voice line');
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('SAKURA_VS') && shaderCheck.includes('SAKURA_FS') && shaderCheck.includes('SAKURA_PETAL_VS') && shaderCheck.includes('SAKURA_PETAL_FS') && shaderCheck.includes("check('sakura-tree'") && shaderCheck.includes("check('sakura-petal'"), 'shader-check covers sakura-tree + sakura-petal');
  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('a Sakura that grows a big cherry blossom tree with pink petals slowly drifting down'), 'landing copy describes Sakura');
  assert.ok(html.includes('a petal-drifting Sakura'), 'feature card mentions Sakura');
  const readme = read('README.md');
  assert.ok(readme.includes('**Sakura**') && readme.includes('SAKURA_DURATION') && readme.includes('buildSakuraTree') && readme.includes('cherry blossom tree'), 'README documents Sakura');
  assert.ok(read('package.json').includes('node tests/sakura.test.mjs'), 'test script runs the Sakura tests');
});

console.log(`\n${passed} Sakura tests passed.`);
