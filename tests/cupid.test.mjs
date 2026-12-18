// Cupid weapon tests: `node tests/cupid.test.mjs`
// Cupid fires a traditional wooden arrow. When it hits a planet, that planet
// falls in love with its nearest neighbour: it drifts slowly over until the
// two planets are almost touching, and love hearts float up over both.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { ProjectileSystem } from '../src/projectiles.js';
import {
  CUPID_COLOR,
  CUPID_ARROW_SPEED,
  CUPID_ARROW_RADIUS,
  CUPID_ARROW_GRAVITY,
  CUPID_ARROW_LIFE,
  CUPID_LOVE_GAP,
  CUPID_MOVE_SPEED,
  CUPID_HEART_COLORS,
  CUPID_HEART_INTERVAL_MIN,
  CUPID_HEART_INTERVAL_MAX,
  CUPID_HEART_LIFE_MIN,
  CUPID_HEART_LIFE_MAX,
  CUPID_HEART_SIZE_MIN,
  CUPID_HEART_SIZE_MAX,
  CUPID_HIT_HEARTS,
  CUPID_TOGETHER_HEARTS,
  CUPID_SPLAT_HEARTS,
  CUPID_MAX_HEARTS,
  nearestPlanet,
  cupidLoveDistance,
} from '../src/cupid.js';
import { buildCupidArrow } from '../src/geometry.js';
import { ARROW_VS, ARROW_FS, HEART_VS, HEART_FS } from '../src/shaders.js';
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
    bow: 0, love: 0, shoots: 0, explosions: 0, hits: 0, pickups: 0,
    cupid() { this.bow++; },
    cupidLove() { this.love++; },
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

function addPlanet(game, x, y, z, radius) {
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

function isHeartColor(c) {
  return CUPID_HEART_COLORS.some((k) => Math.abs(k[0] - c[0]) < 1e-9 && Math.abs(k[1] - c[1]) < 1e-9 && Math.abs(k[2] - c[2]) < 1e-9);
}

function heartsOver(hearts, planet, maxYExtra = 0.22) {
  const r = planet.radius;
  const top = planet.y + r;
  return hearts.filter((h) => {
    const hr = Math.hypot(h.x - planet.x, h.z - planet.z);
    return hr <= r * 0.7 + 1e-6 && h.y >= top + 0.05 && h.y <= top + maxYExtra;
  });
}

// ---------------------------------------------------------------- weapon ----
test('Cupid is a 1-ammo rose-pink bow weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.cupid;
  assert.ok(def, 'WEAPONS.cupid exists');
  assert.equal(def.name, 'Cupid');
  assert.equal(def.ammo, 1, 'one love arrow per crystal (only 1 ammo)');
  assert.equal(def.cooldown, 0.75);
  assert.equal(def.speed, CUPID_ARROW_SPEED);
  assert.equal(def.radius, CUPID_ARROW_RADIUS);
  assert.equal(def.gravity, CUPID_ARROW_GRAVITY);
  assert.equal(def.life, CUPID_ARROW_LIFE);
  assert.equal(def.loveSpeed, CUPID_MOVE_SPEED);
  assert.equal(CUPID_ARROW_SPEED, 14);
  assert.equal(CUPID_ARROW_RADIUS, 0.11);
  assert.ok(CUPID_ARROW_GRAVITY > 0 && CUPID_ARROW_GRAVITY < 5, 'gentle arrow drop');
  assert.equal(CUPID_ARROW_LIFE, 4);
  assert.equal(CUPID_MOVE_SPEED, 0.2, 'planets drift slowly toward their partner');
  assert.ok(CUPID_LOVE_GAP > 0 && CUPID_LOVE_GAP < 0.03, 'almost touching = tiny positive surface gap');
  assert.equal(CUPID_COLOR[0], 1.0);
  assert.ok(CUPID_COLOR[0] > CUPID_COLOR[2] && CUPID_COLOR[2] > CUPID_COLOR[1], 'rose-pink crystal');
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], CUPID_COLOR[i], `crystal colour component ${i}`);
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'cupid') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Cupid colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('cupid') > order.indexOf('proteinbar'), 'Cupid comes after the protein bar');
  assert.ok(order.indexOf('cupid') < order.indexOf('annihilator'), 'Cupid comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('cupid'), 'Cupid crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  for (let i = 0; i < 5400; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/5400)`);
  assert.ok(Math.abs(picks.cupid / 5400 - 1 / 155) < 0.02, `Cupid pick rate ~1/155 (${picks.cupid}/5400)`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'cupid' && guard < 150);
  assert.equal(game.weapon.type, 'cupid', 'cycleWeapon reaches Cupid');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'boomerang', 'next weapon after Cupid is the boomerang');

  assert.equal(VOICE_LINES.cupid, 'audio/voice/cupid.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.cupid)), 'cupid.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.cupid, 'function', 'AudioFx.cupid() exists');
  assert.equal(typeof AudioFx.prototype.cupidLove, 'function', 'AudioFx.cupidLove() exists');
});

// --------------------------------------------------------------- helpers ----
test('nearestPlanet picks the closest other planet and cupidLoveDistance leaves a tiny surface gap', () => {
  const a = { id: 1, x: 0, y: 0, z: 0, radius: 0.2 };
  const b = { id: 2, x: 1.5, y: 0, z: 0, radius: 0.25 };
  const c = { id: 3, x: 0.8, y: 0, z: 0, radius: 0.18 };
  const d = { id: 4, x: 0, y: 1.2, z: 0, radius: 0.3 };
  assert.equal(nearestPlanet(a, [a, b, c, d]), c, 'closest by centre distance, ignoring itself');
  assert.equal(nearestPlanet(b, [a, b, c, d]), c, 'works from any planet');
  assert.equal(nearestPlanet(a, [a]), null, 'no other planet -> null');
  assert.equal(nearestPlanet(a, []), null);
  assert.equal(nearestPlanet(a, null), null);
  assert.equal(cupidLoveDistance(a, b), 0.2 + 0.25 + CUPID_LOVE_GAP);
  assert.ok(CUPID_LOVE_GAP > 0 && CUPID_LOVE_GAP <= 0.02, 'almost touching, never overlapping');

  // heart timing/size sanity
  assert.ok(CUPID_HEART_INTERVAL_MIN > 0 && CUPID_HEART_INTERVAL_MAX > CUPID_HEART_INTERVAL_MIN);
  assert.ok(CUPID_HEART_LIFE_MIN > 0.8 && CUPID_HEART_LIFE_MAX <= 3);
  assert.ok(CUPID_HEART_SIZE_MIN > 0.04 && CUPID_HEART_SIZE_MAX < 0.25);
  assert.ok(CUPID_HEART_COLORS.length >= 3);
  for (const col of CUPID_HEART_COLORS) assert.ok(col[0] > col[1] && col[0] > 0.9 && col[2] > 0.25, 'rosy heart colours');
});

// ------------------------------------------------------ geometry + shaders --
test('traditional Cupid arrow mesh (wood, steel head, feathers) and arrow/heart shaders', () => {
  const arrow = buildCupidArrow();
  assert.ok(arrow.count >= 120 && arrow.count % 3 === 0, `arrow triangles (${arrow.count / 3})`);
  assert.equal(arrow.positions.length, arrow.count * 3);
  assert.equal(arrow.normals.length, arrow.count * 3);
  assert.equal(arrow.colors.length, arrow.count * 3);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let wood = 0, steel = 0, rose = 0, white = 0, gold = 0;
  for (let i = 0; i < arrow.count; i++) {
    const x = arrow.positions[i * 3], y = arrow.positions[i * 3 + 1], z = arrow.positions[i * 3 + 2];
    assert.ok(Number.isFinite(x + y + z));
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    const nl = Math.hypot(arrow.normals[i * 3], arrow.normals[i * 3 + 1], arrow.normals[i * 3 + 2]);
    assert.ok(Math.abs(nl - 1) < 1e-3, `unit normal (${nl})`);
    const r = arrow.colors[i * 3], g = arrow.colors[i * 3 + 1], b = arrow.colors[i * 3 + 2];
    assert.ok(r >= 0 && r <= 1 && g >= 0 && g <= 1 && b >= 0 && b <= 1, 'colour in 0..1');
    if (b < 0.3 && r > 0.45 && g > 0.25 && g < 0.45) wood++;
    else if (r > 0.9 && g < 0.35 && b > 0.4 && b < 0.52) rose++;
    else if (r > 0.9 && g > 0.85 && b > 0.75) white++;
    else if (b > 0.85 && r > 0.75) steel++;
    else if (r > 0.85 && g > 0.65 && g < 0.8 && b < 0.4) gold++;
  }
  assert.ok(Math.abs(minZ + 0.46) < 1e-6, 'arrow tip at z=-0.46');
  assert.ok(Math.abs(maxZ - 0.345) < 1e-6, 'nock at z=+0.345');
  const radial = Math.max(maxX, -minX, maxY, -minY);
  assert.ok(radial > 0.065 && radial < 0.085, `fletching/head radius ${radial.toFixed(3)}`);
  assert.ok(wood > 30 && steel >= 12 && rose > 12 && white > 12 && gold > 20, `parts present (wood ${wood}, steel ${steel}, rose ${rose}, white ${white}, gold ${gold})`);

  assert.ok(ARROW_VS.includes('layout(location = 2) in vec3 aColor'), 'arrow vertex colours');
  assert.ok(ARROW_VS.includes('aNormal') && ARROW_VS.includes('uModel') && ARROW_VS.includes('uViewProj'));
  assert.ok(ARROW_FS.includes('uniform vec3 uCamPos') && ARROW_FS.includes('uniform float uTime') && ARROW_FS.includes('spec') && ARROW_FS.includes('fres'), 'arrow shaded with specular + rose fresnel');
  assert.ok(ARROW_FS.includes('vColor'), 'arrow uses per-vertex colours');

  assert.ok(HEART_VS.includes('layout(location = 1) in vec2 aUv') && HEART_VS.includes('layout(location = 2) in vec4 aColor'));
  assert.ok(HEART_FS.includes('float heartF(vec2 p)') && HEART_FS.includes('a * a * a - p.x * p.x * p.y * p.y * p.y'), 'implicit heart curve');
  assert.ok(HEART_FS.includes('float heartDist(vec2 p)') && HEART_FS.includes('fwidth(d)'), 'gradient-normalised SDF + anti-aliased edge');
  assert.ok(HEART_FS.includes('smoothstep(-edge, edge, d)') && HEART_FS.includes('exp(-max(d, 0.0)'), 'heart fill + glow halo');
  assert.ok(HEART_FS.includes('outColor = vec4(col * a, a);'), 'premultiplied alpha heart');
});

// -------------------------------------------------------- projectile --------
test('ProjectileSystem Cupid arrow flies under gravity, rolls, hits planets and splats harmlessly on ship/floor/expiry', () => {
  const ps = new ProjectileSystem({ rng: createRng(5) });
  const dir = [0, 0, -1];
  const a = ps.spawnCupidArrow(0, 1.6, 0, dir, { speed: 14, gravity: 2.2, radius: 0.11, life: 2.0, roll: 0, rollRate: 1 });
  assert.equal(a.kind, 'cupid');
  assert.ok(Math.abs(a.vx) < 1e-9 && Math.abs(a.vy) < 1e-9 && Math.abs(a.vz + 14) < 1e-9, 'flies along the throw direction at 14 m/s');
  const vy0 = a.vy;
  ps.update(DT, { planets: [], powerups: [], ships: [], roomMap: null, floorY: 0 });
  assert.ok(Math.abs(a.vy - (vy0 - 2.2 * DT)) < 1e-9, 'gravity applied');
  assert.ok(a.roll > 0, 'arrow rolls in flight');
  assert.ok(a.z < 0, 'moved forward');

  // swept planet impact
  const ps2 = new ProjectileSystem({ rng: createRng(6) });
  const P = { x: 0, y: 1.6, z: -1.5, boundR: 0.22, radius: 0.22 };
  const ev = [];
  ps2.spawnCupidArrow(0, 1.6, 0, dir, { speed: 14, gravity: 0, radius: 0.11 });
  for (let i = 0; i < 240 && ev.length === 0; i++) {
    ps2.update(1 / 120, {
      planets: [P], powerups: [], ships: [], roomMap: null, floorY: 0,
      onCupidHitPlanet: (arrow, planet, hp, d) => ev.push({ kind: 'planet', arrow, planet, hp, d }),
      onCupidSplat: (arrow, hp, kind) => ev.push({ kind, arrow, hp }),
    });
  }
  assert.equal(ev.length, 1);
  assert.equal(ev[0].kind, 'planet');
  assert.equal(ev[0].planet, P);
  assert.ok(ev[0].hp[2] > -1.3 && ev[0].hp[2] < -1.15, 'impact point on the near surface');
  assert.equal(ps2.cupidArrows.length, 0, 'arrow consumed on impact');

  // ship impact -> harmless splat
  const ps3 = new ProjectileSystem({ rng: createRng(7) });
  const ship = { x: 0, y: 1.6, z: -1.5, boundR: 0.3 };
  const ev3 = [];
  ps3.spawnCupidArrow(0, 1.6, 0, dir, { speed: 14, gravity: 0, radius: 0.11 });
  for (let i = 0; i < 240 && ev3.length === 0; i++) {
    ps3.update(1 / 120, {
      planets: [], powerups: [], ships: [ship], roomMap: null, floorY: 0,
      onCupidHitPlanet: () => ev3.push({ kind: 'planet' }),
      onCupidSplat: (arrow, hp, kind, target) => ev3.push({ kind, target }),
    });
  }
  assert.equal(ev3.length, 1);
  assert.equal(ev3[0].kind, 'ship');
  assert.equal(ev3[0].target, ship);
  assert.equal(ps3.cupidArrows.length, 0);

  // floor impact
  const ps4 = new ProjectileSystem({ rng: createRng(8) });
  const ev4 = [];
  ps4.spawnCupidArrow(0, 1.0, 0, [0, -0.4, -1], { speed: 5, gravity: 6, radius: 0.11 });
  for (let i = 0; i < 400 && ev4.length === 0; i++) {
    ps4.update(1 / 120, {
      planets: [], powerups: [], ships: [], roomMap: null, floorY: 0,
      onCupidHitPlanet: () => ev4.push({ kind: 'planet' }),
      onCupidSplat: (arrow, hp, kind) => ev4.push({ kind, hp }),
    });
  }
  assert.equal(ev4.length, 1);
  assert.equal(ev4[0].kind, 'floor');
  assert.ok(ev4[0].hp[1] >= 0 && ev4[0].hp[1] < 0.05, 'floor impact right above the floor');
  assert.equal(ps4.cupidArrows.length, 0);

  // expiry
  const ps5 = new ProjectileSystem({ rng: createRng(9) });
  const exp = [];
  ps5.spawnCupidArrow(0, 1.6, 0, dir, { speed: 3, gravity: 0, life: 0.15 });
  for (let i = 0; i < 60 && exp.length === 0; i++) {
    ps5.update(1 / 120, {
      planets: [], powerups: [], ships: [], roomMap: null, floorY: 0,
      onCupidHitPlanet: () => exp.push('planet'),
      onCupidSplat: (arrow, hp, kind) => exp.push(kind),
    });
  }
  assert.deepEqual(exp, ['expire']);
  assert.equal(ps5.cupidArrows.length, 0);

  // pool cap
  for (let i = 0; i < 12; i++) ps.spawnCupidArrow(0, 1.6, 0, dir);
  assert.equal(ps.cupidArrows.length, 8, 'arrow pool capped at 8');
  ps.clear();
  assert.equal(ps.cupidArrows.length, 0, 'clear() empties arrows');
});

// ---------------------------------------------------------- full game -------
test('Cupid arrow hits a planet: it selects the nearest planet, drifts slowly until almost touching, hearts float over both, harmless', () => {
  const { game, audio, debris, explosions } = makeGame(101);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.8, 0.2);
  const B = addPlanet(game, -0.9, 1.6, -1.8, 0.25); // nearest neighbour (0.9 m away, to the left)
  const C = addPlanet(game, 1.6, 1.7, -2.4, 0.2); // farther away
  const b0 = { x: B.x, y: B.y, z: B.z };
  const c0 = { x: C.x, y: C.y, z: C.z };
  game.setWeapon('cupid');
  assert.equal(game.weapon.ammo, 1);
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'cupid');
  assert.equal(info.name, 'Cupid');
  assert.equal(info.active, true);

  // fire
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'cupid');
  assert.equal(res.arrows, 1);
  assert.equal(game.weapon.type, 'blaster', 'single love arrow reverts to the blaster immediately');
  assert.equal(game.weapon.ammo, Infinity);
  assert.equal(audio.bow, 1, 'bow twang + whoosh plays');
  assert.equal(audio.shoots, 0);
  assert.equal(audio.love, 0, 'no love music until the arrow hits');
  assert.equal(game.projectiles.cupidArrows.length, 1, 'traditional arrow in flight');
  assert.equal(game.projectiles.beerBottles.length, 0);
  assert.equal(A.cupid, null, 'planet not in love yet');
  assert.equal(game.loveHearts.length, 0, 'no hearts yet');

  // step until the arrow hits planet A (nearest to the aim ray)
  let hitStep = -1;
  for (let i = 0; i < 300; i++) {
    game.update(DT, CTX);
    if (A.cupid) { hitStep = i; break; }
  }
  assert.ok(hitStep >= 0, 'arrow hit planet A');
  assert.ok(hitStep * DT > 0.05 && hitStep * DT < 0.3, `arrow flight took ${(hitStep * DT).toFixed(3)} s`);
  assert.equal(game.projectiles.cupidArrows.length, 0, 'arrow consumed');
  assert.ok(A.cupid, 'planet A fell in love');
  assert.equal(A.cupid.partnerId, B.id, 'A selected its nearest neighbour B (not farther C)');
  assert.equal(A.cupid.state, 'moving');
  assert.equal(A.cupid.arrived, false);
  assert.equal(B.cupid, null, 'partner does not move on its own');
  assert.equal(C.cupid, null, 'farther planet not involved');
  assert.equal(audio.love, 1, 'love flourish plays when the pair forms');
  // harmless arrow: no damage, score, debris or explosions
  assert.equal(A.hp, PLANET_HP);
  assert.equal(B.hp, PLANET_HP);
  assert.equal(C.hp, PLANET_HP);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);

  // immediate hearts over BOTH planets (plus a little puff at the impact point)
  const heartsA = heartsOver(game.loveHearts, A);
  const heartsB = heartsOver(game.loveHearts, B);
  assert.ok(heartsA.length >= CUPID_HIT_HEARTS, `${heartsA.length} hearts over the struck planet (>= ${CUPID_HIT_HEARTS})`);
  assert.ok(heartsB.length >= CUPID_HIT_HEARTS, `${heartsB.length} hearts over the partner planet (>= ${CUPID_HIT_HEARTS})`);
  assert.ok(game.loveHearts.length >= CUPID_HIT_HEARTS * 2 + CUPID_SPLAT_HEARTS, 'impact puff hearts too');
  for (const h of game.loveHearts) {
    assert.ok(isHeartColor(h.color), 'heart uses a rose/pink Cupid colour');
    assert.ok(h.life > 0 && h.life <= CUPID_HEART_LIFE_MAX + 1e-9 && h.life === h.maxLife);
    assert.ok(h.size >= CUPID_HEART_SIZE_MIN * 0.99 && h.size <= CUPID_HEART_SIZE_MAX + 1e-9);
    assert.ok(h.vy > 0, 'hearts float upward');
    assert.ok(h.alpha > 0.5);
  }

  // slow drift toward B: each step is <= CUPID_MOVE_SPEED * dt, straight at B
  const targetDist = cupidLoveDistance(A, B); // 0.2 + 0.25 + 0.012 = 0.462
  assert.ok(Math.abs(targetDist - 0.462) < 1e-12);
  let prevX = A.x, prevY = A.y, prevZ = A.z;
  let moved = 0, maxStep = 0, frames = 0;
  let prevDist = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z);
  for (let i = 0; i < 600 && A.cupid && !A.cupid.arrived; i++) {
    game.update(DT, CTX);
    frames++;
    const dx = A.x - prevX, dy = A.y - prevY, dz = A.z - prevZ;
    const step = Math.hypot(dx, dy, dz);
    moved += step;
    maxStep = Math.max(maxStep, step);
    prevX = A.x; prevY = A.y; prevZ = A.z;
    const dist = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z);
    assert.ok(dist <= prevDist + 1e-9, 'always getting closer to its partner');
    prevDist = dist;
  }
  assert.ok(A.cupid && A.cupid.arrived && A.cupid.state === 'together', 'planet arrived beside its partner');
  assert.ok(maxStep <= CUPID_MOVE_SPEED * DT + 1e-6, `never moves faster than ${CUPID_MOVE_SPEED} m/s (max step ${maxStep.toFixed(5)})`);
  assert.ok(maxStep > CUPID_MOVE_SPEED * DT * 0.8, 'moves at the slow Cupid drift speed');
  const moveTime = frames * DT;
  const avgSpeed = moved / moveTime;
  assert.ok(Math.abs(avgSpeed - CUPID_MOVE_SPEED) < 0.02, `average drift speed ~${CUPID_MOVE_SPEED} m/s (${avgSpeed.toFixed(3)})`);
  assert.ok(moveTime > 1.8 && moveTime < 2.6, `took ~2.2 s to drift over (${moveTime.toFixed(2)} s)`);
  // final placement: right next to B, almost touching (surface gap == CUPID_LOVE_GAP)
  const finalDist = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z);
  const gap = finalDist - (A.radius + B.radius);
  assert.ok(Math.abs(finalDist - targetDist) < 1e-3, `centre distance == radii + gap (${finalDist.toFixed(4)})`);
  assert.ok(Math.abs(gap - CUPID_LOVE_GAP) < 1e-3, `surface gap ~${CUPID_LOVE_GAP} m (${gap.toFixed(4)})`);
  assert.ok(gap > 0, 'planets are almost touching but do not overlap');
  assert.ok(Math.abs(A.x - (B.x + targetDist)) < 1e-3, 'approached from the right side');
  assert.ok(Math.abs(A.y - B.y) < 1e-3 && Math.abs(A.z - B.z) < 1e-3, 'lined up level with its partner');
  assert.deepEqual([B.x, B.y, B.z], [b0.x, b0.y, b0.z], 'partner stayed put');
  assert.deepEqual([C.x, C.y, C.z], [c0.x, c0.y, c0.z], 'farther planet untouched');
  assert.equal(B.cupid, null);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(A.hp, PLANET_HP);
  assert.equal(B.hp, PLANET_HP);
  // arrival adds an extra burst of hearts over both
  assert.ok(heartsOver(game.loveHearts, A, 0.3).length > 0 && heartsOver(game.loveHearts, B, 0.3).length > 0, 'hearts on both planets at arrival');

  // once together they stay almost touching, and fresh hearts keep spawning over BOTH planets
  game.loveHearts.length = 0;
  const ax = A.x, az = A.z;
  for (let i = 0; i < 120; i++) game.update(DT, CTX); // 1 s
  assert.ok(Math.abs(A.x - ax) < 1e-6 && Math.abs(A.z - az) < 1e-6, 'pair stays in place once together');
  const freshA = heartsOver(game.loveHearts, A);
  const freshB = heartsOver(game.loveHearts, B);
  assert.ok(freshA.length >= 2, `steady hearts keep rising over planet A (${freshA.length})`);
  assert.ok(freshB.length >= 2, `steady hearts keep rising over planet B (${freshB.length})`);
  // real heart motion: an existing heart floats upward
  const h0 = game.loveHearts[0];
  const y0 = h0.y;
  game.update(DT, CTX);
  assert.ok(game.loveHearts.includes(h0) && h0.y > y0, 'hearts rise over time');
  assert.ok(h0.age > 0 && h0.life < h0.maxLife, 'heart ages');

  // when the loved partner disappears, love ends and existing hearts fade away
  game.removePlanet(B);
  game.update(DT, CTX);
  assert.equal(A.cupid, null, 'love ends when the partner planet is gone');
  for (let i = 0; i < 360; i++) game.update(DT, CTX); // 3 s > max heart lifetime
  assert.equal(game.loveHearts.length, 0, 'all hearts expire once love ends');

  // reset clears hearts + active love + arrows
  game.reset();
  game.setStars([]);
  const P1 = addPlanet(game, 0, 1.6, -1.8, 0.2);
  const P2 = addPlanet(game, -0.75, 1.6, -1.8, 0.2);
  game.setWeapon('cupid');
  game.fire(RAY, 'test');
  for (let i = 0; i < 120; i++) game.update(DT, CTX);
  assert.ok(P1.cupid || P2.cupid, 'a planet is in love before reset');
  assert.ok(game.loveHearts.length > 0);
  game.reset();
  assert.equal(game.loveHearts.length, 0, 'reset clears love hearts');
  assert.equal(game.projectiles.cupidArrows.length, 0, 'reset clears arrows');
  assert.equal(game.planets.length, 0);
  assert.equal(game.weapon.type, 'blaster');
});

test('lonely planet, spaceship, floor and expiry are harmless; the single arrow reverts to the blaster', () => {
  // ---- single planet (no partner): hearts puff, no movement, no love chord ----
  const g1 = makeGame(103);
  g1.game.reset();
  g1.game.setStars([]);
  const lonely = addPlanet(g1.game, 0, 1.6, -1.8, 0.2);
  g1.game.setWeapon('cupid');
  g1.game.fire(RAY, 'test');
  for (let i = 0; i < 240 && g1.game.projectiles.cupidArrows.length > 0; i++) g1.game.update(DT, CTX);
  assert.equal(g1.game.projectiles.cupidArrows.length, 0, 'arrow hit the only planet');
  assert.equal(lonely.cupid, null, 'no other planet to love -> no pairing');
  assert.equal(g1.audio.love, 0, 'no love flourish without a partner');
  assert.equal(lonely.hp, PLANET_HP);
  assert.equal(g1.game.score, 0);
  assert.ok(g1.game.loveHearts.length >= CUPID_SPLAT_HEARTS + 4, 'a few lonely hearts still puff out');
  for (let i = 0; i < 420; i++) g1.game.update(DT, CTX); // 3.5 s
  assert.equal(g1.game.loveHearts.length, 0, 'lonely hearts fade away (no steady spawning)');

  // ---- spaceship: harmless heart puff, ship survives ----
  g1.game.reset();
  g1.game.setStars([]);
  const ship = addShip(g1.game, 0, 1.6, -1.5);
  g1.game.setWeapon('cupid');
  g1.game.fire(RAY, 'test');
  for (let i = 0; i < 240 && g1.game.projectiles.cupidArrows.length > 0; i++) g1.game.update(DT, CTX);
  assert.equal(g1.game.projectiles.cupidArrows.length, 0);
  assert.equal(g1.game.ships.includes(ship), true, 'spaceship is not destroyed');
  assert.equal(g1.game.shipsDestroyed, 0);
  assert.equal(g1.game.score, 0);
  assert.equal(g1.audio.love, 0);
  assert.equal(g1.game.loveHearts.length, CUPID_SPLAT_HEARTS, 'little heart puff on ship hit');
  for (let i = 0; i < 420; i++) g1.game.update(DT, CTX);
  assert.equal(g1.game.loveHearts.length, 0, 'ship puff hearts expire');

  // ---- floor: harmless heart puff ----
  g1.game.reset();
  g1.game.setStars([]);
  g1.game.setWeapon('cupid');
  g1.game.fire({ origin: HEAD.slice(), dir: [0, -1, 0] }, 'test');
  for (let i = 0; i < 300 && g1.game.projectiles.cupidArrows.length > 0; i++) g1.game.update(DT, CTX);
  assert.equal(g1.game.projectiles.cupidArrows.length, 0, 'arrow hit the floor');
  assert.equal(g1.game.loveHearts.length, CUPID_SPLAT_HEARTS, 'heart puff on the floor');
  assert.equal(g1.game.score, 0);
  for (let i = 0; i < 420; i++) g1.game.update(DT, CTX);
  assert.equal(g1.game.loveHearts.length, 0, 'floor puff hearts expire');

  // ---- expiry: arrow shot into the sky fizzles after 4 s ----
  g1.game.reset();
  g1.game.setStars([]);
  g1.game.setWeapon('cupid');
  g1.game.fire({ origin: HEAD.slice(), dir: [0, 1, 0] }, 'test');
  for (let i = 0; i < 60 * 4.3 && g1.game.projectiles.cupidArrows.length > 0; i++) g1.game.update(1 / 60, CTX);
  assert.equal(g1.game.projectiles.cupidArrows.length, 0, 'arrow expired');
  assert.equal(g1.game.loveHearts.length, CUPID_SPLAT_HEARTS, 'expiry leaves a small heart puff');
  assert.equal(g1.game.score, 0);
  for (let i = 0; i < 60 * 3.5; i++) g1.game.update(1 / 60, CTX);
  assert.equal(g1.game.loveHearts.length, 0, 'expiry puff hearts expire');

  // ---- 1 arrow -> blaster ----
  g1.game.reset();
  g1.game.setStars([]);
  g1.game.setWeapon('cupid');
  assert.equal(g1.game.weapon.ammo, 1, 'only 1 ammo');
  g1.game.fire(RAY, 'test');
  assert.equal(g1.game.projectiles.cupidArrows.length, 1, 'the single arrow is in flight');
  assert.equal(g1.game.weapon.type, 'blaster', 'after 1 arrow reverts to blaster');
  assert.equal(g1.game.weapon.ammo, Infinity);
  // a second trigger pull is just the blaster now (no extra Cupid arrow)
  g1.game.fire(RAY, 'test');
  assert.equal(g1.game.projectiles.cupidArrows.length, 1, 'no second love arrow without another Cupid crystal');

  // ---- a basketball-knocked planet still drifts calmly to its partner ----
  const g2 = makeGame(107);
  g2.game.reset();
  g2.game.setStars([]);
  const A = addPlanet(g2.game, 0, 1.6, -1.8, 0.2);
  const B = addPlanet(g2.game, -0.7, 1.6, -1.8, 0.2);
  g2.game.setWeapon('cupid');
  g2.game.fire(RAY, 'test');
  for (let i = 0; i < 240 && !A.cupid; i++) g2.game.update(DT, CTX);
  assert.ok(A.cupid);
  // knockback velocity gets zeroed by love on the next update
  A.vx = 4; A.vy = 3; A.vz = -2;
  g2.game.update(DT, CTX);
  assert.equal(A.vx, 0); assert.equal(A.vy, 0); assert.equal(A.vz, 0);
  for (let i = 0; i < 500 && !A.cupid.arrived; i++) g2.game.update(DT, CTX);
  assert.ok(A.cupid && A.cupid.arrived);
  const gap = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z) - (A.radius + B.radius);
  assert.ok(Math.abs(gap - CUPID_LOVE_GAP) < 1e-3, 'love approach still ends almost touching');
  assert.ok(CUPID_MAX_HEARTS > 100);
});

// ------------------------------------------------------------ audio ---------
test('AudioFx.cupid (bow twang + whoosh) and AudioFx.cupidLove (harp arpeggio) synthesize safely', () => {
  const fx = new AudioFx();
  assert.equal(fx.cupid(), undefined, 'safe no-op without an audio context');
  assert.equal(fx.cupidLove(), undefined, 'safe no-op without an audio context');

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

  fx.cupid();
  assert.equal(started.filter((k) => k === 'osc').length, 2, 'bow twang uses 2 oscillators');
  assert.equal(started.filter((k) => k === 'noise').length, 1, 'arrow whoosh uses filtered noise');
  started.length = 0;

  fx.cupidLove();
  assert.equal(started.filter((k) => k === 'osc').length, 10, '5-note harp arpeggio x 2 partials');
  assert.equal(started.filter((k) => k === 'noise').length, 0);
  started.length = 0;

  fx.muted = true;
  fx.cupid();
  fx.cupidLove();
  assert.equal(started.length, 0, 'muted = silent');
});

// -------------------------------------------------------------- wiring ------
test('scene renders Cupid arrows + heart billboards; main passes both in both views; landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildCupidArrow'), 'arrow mesh imported');
  assert.ok(scene.includes('ARROW_VS') && scene.includes('ARROW_FS') && scene.includes('HEART_VS') && scene.includes('HEART_FS'), 'arrow + heart shaders imported');
  assert.ok(scene.includes("createProgram(gl, ARROW_VS, ARROW_FS, 'cupid-arrow')") && scene.includes("createProgram(gl, HEART_VS, HEART_FS, 'love-heart')"), 'arrow + heart programs compiled');
  assert.ok(scene.includes('this.arrowVao') && scene.includes('this.arrowCount') && scene.includes('cupidArrowModelMatrix'), 'arrow VAO + model matrix');
  assert.ok(scene.includes('this.heartVao') && scene.includes('this.heartVbo') && scene.includes('this.heartData') && scene.includes('MAX_LOVE_HEARTS'), 'heart billboard buffers');
  assert.ok(scene.includes('buildHeartQuads(loveHearts, viewMatrix)') && scene.includes("hp.u('uViewProj')"), 'hearts rendered as camera-facing quads');
  assert.ok(scene.includes('cupidArrows,') && scene.includes('loveHearts,') && scene.includes('for (const a of cupidArrows)'), 'renderView consumes arrows + hearts');
  const main = read('src/main.js');
  assert.equal(main.split('cupidArrows: game.projectiles.cupidArrows').length - 1, 2, 'both views receive cupidArrows');
  assert.equal(main.split('loveHearts: game.loveHearts').length - 1, 2, 'both views receive loveHearts');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'cupid') return this.fireCupidArrow("));
  assert.ok(game.includes('fireCupidArrow(') && game.includes('cupidStrike(') && game.includes('updateCupid(') && game.includes('updateLoveHearts(') && game.includes('spawnHeartAbove(') && game.includes('spawnLoveHeart('));
  assert.ok(game.includes('onCupidHitPlanet') && game.includes('onCupidSplat'));
  const proj = read('src/projectiles.js');
  assert.ok(proj.includes('spawnCupidArrow(') && proj.includes('updateCupidArrows(') && proj.includes('this.cupidArrows'));
  const audio = read('src/audio.js');
  assert.ok(audio.includes('cupid()') && audio.includes('cupidLove()') && audio.includes("cupid: 'audio/voice/cupid.wav'"));
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('ARROW_VS') && shaderCheck.includes('HEART_VS') && shaderCheck.includes("check('cupid-arrow'") && shaderCheck.includes("check('love-heart'"));
  const html = read('index.html');
  assert.ok(/Cupid/.test(html) && /floating hearts/.test(html) && /156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page mentions Cupid + 156 weapons');
  const readme = read('README.md');
  assert.ok(readme.includes('Cupid'), 'README documents Cupid');
  assert.ok(read('package.json').includes('node tests/cupid.test.mjs'), 'test script runs the Cupid tests');
});

console.log(`\n${passed} Cupid tests passed.`);
