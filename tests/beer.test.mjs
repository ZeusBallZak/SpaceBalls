// Beer Bottle weapon tests: `node tests/beer.test.mjs`
// Thrown amber glass bottle with a cream "Beer" label. On hitting a planet,
// spaceship or the real room floor it shatters into flying glass shards and an
// explosion of golden beer liquid / foam particles.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { SHIP_SCORE } from '../src/ships.js';
import { ProjectileSystem } from '../src/projectiles.js';
import {
  BEER_COLOR,
  BEER_LIQUID_COLOR,
  BEER_FOAM_COLOR,
  BEER_DAMAGE,
  BEER_SHARD_COUNT,
  BEER_LIQUID_COUNT,
  BEER_FOAM_COUNT,
  BEER_LABEL_WIDTH,
  BEER_LABEL_HEIGHT,
  BEER_LABEL_COLOR,
  BEER_TEXT_COLOR,
  createBeerLabelTexture,
} from '../src/beer.js';
import { buildBeerBottle, buildGlassShard } from '../src/geometry.js';
import { BOTTLE_VS, BOTTLE_FS, GLASS_VS, GLASS_FS } from '../src/shaders.js';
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
const CTX = { headPos: HEAD, floorY: 0, aimRays: [], placement: PLACEMENT, allowSpawn: false };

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
    throws: 0, shatters: [], explosions: 0, shoots: 0, hits: 0, pickups: 0,
    beerThrow() { this.throws++; },
    beerShatter(kind) { this.shatters.push(kind); },
    explode() { this.explosions++; },
    shoot() { this.shoots++; },
    hit() { this.hits++; },
    pickup() { this.pickups++; },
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
  p.bobAmp = 0;
  game.planets.push(p);
  return p;
}

function addShip(game, x = 0, y = 1.6, z = -1.6) {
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
test('beer bottle is a 3-ammo amber-glass weapon with equal spawn weight and its own voice line', () => {
  const def = WEAPONS.beer;
  assert.ok(def, 'WEAPONS.beer exists');
  assert.equal(def.name, 'Beer Bottle');
  assert.equal(def.ammo, 3, '3 bottles per crystal');
  assert.ok(def.cooldown > 0.3 && def.cooldown < 1.2);
  assert.ok(def.speed > 2 && def.radius > 0 && def.gravity > 0 && def.spinRate > 0 && def.life > 0);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], BEER_COLOR[i], `crystal colour component ${i}`);
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'beer') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `beer colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('beer'), 'beer crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);
  const bt = POWERUP_TYPES.find((t) => t.type === 'beer');
  assert.equal(bt.weight, 1);

  const { game } = makeGame(5);
  const picks = {};
  for (let i = 0; i < 4800; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/4800)`);

  assert.equal(VOICE_LINES.beer, 'audio/voice/beer.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.beer)), 'beer.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.beerThrow, 'function', 'AudioFx.beerThrow() exists');
  assert.equal(typeof AudioFx.prototype.beerShatter, 'function', 'AudioFx.beerShatter() exists');
});

// ---------------------------------------------------------- Beer label ------
test('procedural "Beer" label texture is cream paper with dark maroon lettering and borders', () => {
  assert.equal(BEER_LABEL_WIDTH, 256);
  assert.equal(BEER_LABEL_HEIGHT, 128);
  const label = createBeerLabelTexture();
  assert.equal(label.width, 256);
  assert.equal(label.height, 128);
  assert.equal(label.data.length, 256 * 128 * 4);
  const px = (x, y) => {
    const o = (y * 256 + x) * 4;
    return [label.data[o], label.data[o + 1], label.data[o + 2], label.data[o + 3]];
  };
  // alpha fully opaque
  for (let i = 3; i < label.data.length; i += 4) assert.equal(label.data[i], 255);
  // cream paper background sample (between border and text)
  const cream = px(20, 20);
  assert.ok(cream[0] > 200 && cream[1] > 180 && cream[2] > 130 && cream[2] < 200, `cream paper pixel rgb ${cream.slice(0, 3)}`);
  // dark border corner pixel
  const border = px(6, 6);
  assert.ok(border[0] < 120 && border[1] < 70 && border[2] < 70, `dark maroon border pixel rgb ${border.slice(0, 3)}`);
  // count dark maroon text pixels in the central word area (where "Beer" is drawn)
  let dark = 0;
  const darkCols = new Set();
  for (let y = 30; y < 98; y++) {
    for (let x = 20; x < 236; x++) {
      const p = px(x, y);
      if (p[0] < 130 && p[1] < 70 && p[2] < 70) {
        dark++;
        darkCols.add(x);
      }
    }
  }
  assert.ok(dark > 2500, `"Beer" lettering + inner rules contain plenty of ink pixels (${dark})`);
  assert.ok(darkCols.size > 100, `word spans wide horizontal area (${darkCols.size} columns)`);
  // text colour constants roughly match ink sampled from the word
  assert.ok(BEER_TEXT_COLOR[0] > BEER_TEXT_COLOR[1] && BEER_LABEL_COLOR[0] > 0.85);
  // 4 glyphs: check a vertical stroke exists in the B region and thinner lowercase columns
  const colDark = (x) => {
    let c = 0;
    for (let y = 32; y < 96; y++) {
      const p = px(x, y);
      if (p[0] < 130 && p[1] < 70 && p[2] < 70) c++;
    }
    return c;
  };
  let maxCol = 0;
  for (let x = 20; x < 236; x++) maxCol = Math.max(maxCol, colDark(x));
  assert.ok(maxCol >= 30, `glyph strokes are bold (${maxCol} px tall)`);
  // shader wraps the label twice around the bottle and paints a golden cap + amber glass
  assert.ok(BOTTLE_FS.includes('uniform sampler2D uLabel') && BOTTLE_FS.includes('texture(uLabel'), 'label texture sampled');
  assert.ok(BOTTLE_FS.includes('fract((1.0 - vUv.x) * 2.0)'), 'label repeated twice around the bottle and readable left-to-right');
  assert.ok(BOTTLE_FS.includes('y > 0.14 && y < 0.46'), 'label band on the bottle body');
  assert.ok(BOTTLE_FS.includes('y > 0.862'), 'golden crown cap');
  assert.ok(BOTTLE_FS.includes('vec3 glass = vec3(0.33, 0.14, 0.045)'), 'amber-brown glass');
});

// ---------------------------------------------------------- geometry --------
test('beer bottle lathe mesh + glass shard mesh have valid geometry and normals', () => {
  const bottle = buildBeerBottle();
  assert.ok(bottle.count > 900, `bottle triangles ${bottle.count / 3}`);
  assert.equal(bottle.positions.length, bottle.count * 3);
  assert.equal(bottle.normals.length, bottle.count * 3);
  assert.equal(bottle.uvs.length, bottle.count * 2);
  let minY = Infinity, maxY = -Infinity, maxR = 0;
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  for (let i = 0; i < bottle.count; i++) {
    const x = bottle.positions[i * 3], y = bottle.positions[i * 3 + 1], z = bottle.positions[i * 3 + 2];
    assert.ok(Number.isFinite(x + y + z));
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
    maxR = Math.max(maxR, Math.hypot(x, z));
    const n = Math.hypot(bottle.normals[i * 3], bottle.normals[i * 3 + 1], bottle.normals[i * 3 + 2]);
    assert.ok(Math.abs(n - 1) < 1e-3, `unit normal (${n})`);
    const u = bottle.uvs[i * 2], v = bottle.uvs[i * 2 + 1];
    minU = Math.min(minU, u); maxU = Math.max(maxU, u);
    minV = Math.min(minV, v); maxV = Math.max(maxV, v);
  }
  assert.ok(Math.abs(minY) < 0.001 && Math.abs(maxY - 0.9) < 1e-6, `bottle height 0..0.9 (${minY}..${maxY})`);
  assert.ok(maxR > 0.2 && maxR < 0.23, `bottle body radius ${maxR.toFixed(3)}`);
  assert.ok(minU >= 0 && maxU <= 1.000001 && minV >= 0 && maxV <= 1.000001, 'UVs in 0..1');

  const shard = buildGlassShard();
  assert.ok(shard.count >= 12 && shard.count % 3 === 0, 'shard mesh has triangular faces');
  assert.equal(shard.positions.length, shard.count * 3);
  assert.equal(shard.normals.length, shard.count * 3);
  for (let i = 0; i < shard.count; i++) {
    const n = Math.hypot(shard.normals[i * 3], shard.normals[i * 3 + 1], shard.normals[i * 3 + 2]);
    assert.ok(Math.abs(n - 1) < 1e-3, 'unit shard normal');
    assert.ok(Number.isFinite(shard.positions[i * 3] + shard.positions[i * 3 + 1] + shard.positions[i * 3 + 2]));
  }
  assert.ok(BOTTLE_VS.includes('layout(location = 2) in vec2 aUv'), 'bottle UV attribute');
  assert.ok(GLASS_FS.includes('fres') && GLASS_FS.includes('spec') && GLASS_FS.includes('uColor'), 'glossy glass shader');
});

// -------------------------------------------------------- projectile --------
test('ProjectileSystem beer bottle falls under gravity, tumbles, and shatters on planets, ships and floor', () => {
  const ps = new ProjectileSystem({ rng: createRng(5) });
  const b = ps.spawnBeerBottle(0, 1.6, 0, [0, 0, -1]);
  assert.equal(b.kind, 'beer');
  assert.ok(Math.abs(b.vz + 7) < 1e-9 && Math.abs(b.vx) < 1e-9, 'flies along throw direction at 7 m/s');
  const vy0 = b.vy;
  ps.update(1 / 60, { planets: [], powerups: [], ships: [], roomMap: null, floorY: 0 });
  assert.ok(Math.abs(b.vy - (vy0 - b.gravity / 60)) < 1e-9, 'gravity applied');
  assert.ok(b.spin > 0 && b.tumble > 0, 'spins and tumbles in flight');

  // planet collision
  const ps2 = new ProjectileSystem({ rng: createRng(6) });
  const P = { x: 0, y: 1.6, z: -1.5, boundR: 0.22, hp: 3 };
  const ev = [];
  ps2.spawnBeerBottle(0, 1.6, 0, [0, 0, -1], { speed: 8, gravity: 0, radius: 0.16 });
  for (let i = 0; i < 240 && ev.length === 0; i++) {
    ps2.update(1 / 120, {
      planets: [P], powerups: [], ships: [], roomMap: null, floorY: 0,
      onBeerShatter: (btl, hp, kind, normal, target, dir) => ev.push({ btl, hp, kind, normal, target, dir }),
    });
  }
  assert.equal(ev.length, 1);
  assert.equal(ev[0].kind, 'planet');
  assert.equal(ev[0].target, P);
  assert.ok(ev[0].normal[2] > 0.9, 'surface normal points toward thrower');
  assert.equal(ps2.beerBottles.length, 0, 'bottle consumed on impact');

  // ship collision
  const ps3 = new ProjectileSystem({ rng: createRng(7) });
  const ship = { x: 0, y: 1.6, z: -1.5, boundR: 0.3, hp: 1 };
  const ev3 = [];
  ps3.spawnBeerBottle(0, 1.6, 0, [0, 0, -1], { speed: 8, gravity: 0, radius: 0.16 });
  for (let i = 0; i < 240 && ev3.length === 0; i++) {
    ps3.update(1 / 120, {
      planets: [], powerups: [], ships: [ship], roomMap: null, floorY: 0,
      onBeerShatter: (btl, hp, kind, normal, target) => ev3.push({ kind, normal, target }),
    });
  }
  assert.equal(ev3.length, 1);
  assert.equal(ev3[0].kind, 'ship');
  assert.equal(ev3[0].target, ship);
  assert.equal(ps3.beerBottles.length, 0);

  // floor collision
  const ps4 = new ProjectileSystem({ rng: createRng(8) });
  const ev4 = [];
  ps4.spawnBeerBottle(0, 1.2, 0, [0, -0.4, -1], { speed: 4, gravity: 8, radius: 0.16 });
  for (let i = 0; i < 400 && ev4.length === 0; i++) {
    ps4.update(1 / 120, {
      planets: [], powerups: [], ships: [], roomMap: null, floorY: 0,
      onBeerShatter: (btl, hp, kind, normal) => ev4.push({ kind, hp, normal }),
    });
  }
  assert.equal(ev4.length, 1, 'bottle hit the floor');
  assert.equal(ev4[0].kind, 'floor');
  assert.deepEqual(ev4[0].normal, [0, 1, 0]);
  assert.ok(ev4[0].hp[1] >= 0 && ev4[0].hp[1] < 0.08, 'floor impact point right above floor');
  assert.equal(ps4.beerBottles.length, 0);
});

// -------------------------------------------------------- full game ---------
test('hitting a planet shatters the bottle: glass shards explode, liquid particles explode, planet takes 1 damage', () => {
  const { game, audio, effects, debris, explosions } = makeGame(61);
  game.reset();
  game.setStars([]);
  const planet = addPlanet(game, 0, 1.6, -1.6, 0.22);
  game.setWeapon('beer');
  assert.equal(game.weapon.ammo, 3, '3 beer bottles');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'beer');
  assert.equal(info.name, 'Beer Bottle');
  assert.equal(info.active, true);
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'beer');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(audio.throws, 1, 'throw clink/whoosh plays');
  assert.equal(audio.shoots, 0);
  assert.equal(game.projectiles.beerBottles.length, 1, 'bottle in flight');
  const dt = 1 / 120;
  let t = 0;
  while (game.projectiles.beerBottles.length > 0 && t < 2) {
    game.update(dt, CTX);
    t += dt;
  }
  assert.equal(game.projectiles.beerBottles.length, 0, 'bottle shattered on the planet');
  assert.equal(audio.shatters.length, 1);
  assert.equal(audio.shatters[0], 'planet');
  assert.equal(planet.hp, PLANET_HP - BEER_DAMAGE, 'planet took 1 damage');
  assert.equal(game.planets.includes(planet), true, 'planet survives 1 hit');
  assert.equal(game.destroyed, 0);
  assert.equal(game.score, 0);
  assert.equal(debris.calls.length, 0, 'no planet debris from one bottle');

  // glass shards exploded out of the bottle
  assert.equal(game.glassShards.length, BEER_SHARD_COUNT, `${BEER_SHARD_COUNT} glass shards spawned`);
  let amber = 0, cream = 0;
  for (const s of game.glassShards) {
    assert.ok(s.life > 1.5 && s.life <= 3.0, 'shard lifetime');
    assert.equal(s.maxLife, s.life);
    assert.ok(s.size > 0.02 && s.size < 0.1, 'shard size');
    assert.ok(Math.hypot(s.vx, s.vy, s.vz) > 0.8, 'shard flies outward with speed');
    assert.ok(s.wx !== 0 && s.wy !== 0 && s.wz !== 0, 'shard tumbles');
    assert.ok(Array.isArray(s.color) && s.color.length === 3);
    if (s.color[1] > 0.6) cream++; else amber++;
  }
  assert.ok(amber >= 5 && cream >= 1, `mix of amber glass + torn cream label shards (${amber} amber, ${cream} cream)`);

  // golden beer liquid particles + pale foam exploded outward
  const liquid = effects.particles.filter((p) => p.gravity === 6.0 && p.life <= 1.05);
  const foam = effects.particles.filter((p) => p.gravity === 2.2 && p.life <= 0.85 && p.life >= 0.35);
  assert.equal(liquid.length, BEER_LIQUID_COUNT, `${BEER_LIQUID_COUNT} golden liquid particles`);
  assert.equal(foam.length, BEER_FOAM_COUNT, `${BEER_FOAM_COUNT} pale foam particles`);
  let liquidSpeedSum = 0;
  for (const p of liquid) {
    assert.ok(p.r > 0.85 && p.g > 0.55 && p.g < 0.95 && p.b < 0.4, 'golden beer droplet colour');
    const sp = Math.hypot(p.vx, p.vy, p.vz);
    assert.ok(sp > 0.1, `liquid particle explodes outward (speed ${sp.toFixed(2)})`);
    liquidSpeedSum += sp;
    assert.ok(p.size > 0.01 && p.size < 0.05);
  }
  assert.ok(liquidSpeedSum / liquid.length > 1.0, `liquid burst has real outward speed (avg ${(liquidSpeedSum / liquid.length).toFixed(2)} m/s)`);
  for (const p of foam) {
    assert.ok(p.r > 0.9 && p.g > 0.8 && p.b > 0.6, 'pale foam colour');
  }
  assert.ok(BEER_LIQUID_COLOR[0] > 0.85 && BEER_FOAM_COLOR[2] > 0.7);

  // shards fall under gravity, bounce on the real floor eventually and clean up
  const lifeBefore = game.glassShards.map((s) => s.life);
  game.update(0.2, CTX);
  for (let i = 0; i < game.glassShards.length; i++) {
    assert.ok(game.glassShards[i].life < lifeBefore[game.glassShards.length - 1] + 1, 'shard life counts down');
  }
  for (let i = 0; i < 400; i++) game.update(dt, CTX); // ~3.3 s
  assert.equal(game.glassShards.length, 0, 'glass shards fade/expire after falling');
  effects.update(2.0); // the app calls effects.update separately each frame
  const liquidLeft = effects.particles.filter((p) => p.gravity === 6.0 && p.life <= 1.05).length;
  assert.equal(liquidLeft, 0, 'liquid particles expire');
});

test('floor hit and spaceship hit shatter the bottle harmlessly on floor / destroy the ship with glass + liquid burst', () => {
  // ---- floor ----
  const g1 = makeGame(67);
  g1.game.reset();
  g1.game.setStars([]);
  g1.game.setWeapon('beer');
  const down = { origin: HEAD.slice(), dir: [0, -1, 0] };
  g1.game.fire(down, 'test');
  const dt = 1 / 120;
  let t = 0;
  while (g1.game.projectiles.beerBottles.length > 0 && t < 3) {
    g1.game.update(dt, CTX);
    t += dt;
  }
  assert.equal(g1.game.projectiles.beerBottles.length, 0, 'bottle shattered on the floor');
  assert.deepEqual(g1.audio.shatters, ['floor'], 'floor shatter event');
  assert.equal(g1.game.glassShards.length, BEER_SHARD_COUNT, 'glass shards exploded on floor impact');
  assert.equal(g1.effects.particles.filter((p) => p.gravity === 6.0 && p.life <= 1.05).length, BEER_LIQUID_COUNT, 'beer liquid exploded on floor impact');
  assert.equal(g1.game.score, 0);
  assert.equal(g1.game.destroyed, 0);
  // shards bounce on the floor (at least some bounces)
  let bounced = false;
  for (let i = 0; i < 360 && g1.game.glassShards.length > 0; i++) {
    g1.game.update(dt, CTX);
    if (g1.game.glassShards.some((s) => s.bounces > 0)) bounced = true;
  }
  assert.ok(bounced, 'glass shards bounce on the real floor');
  assert.equal(g1.game.glassShards.length, 0, 'shards eventually vanish');

  // ---- spaceship ----
  const g2 = makeGame(71);
  g2.game.reset();
  g2.game.setStars([]);
  const ship = addShip(g2.game, 0, 1.6, -1.6);
  g2.game.setWeapon('beer');
  g2.game.fire(RAY, 'test');
  t = 0;
  while (g2.game.projectiles.beerBottles.length > 0 && t < 2) {
    g2.game.update(dt, CTX);
    t += dt;
  }
  assert.equal(g2.game.projectiles.beerBottles.length, 0);
  assert.deepEqual(g2.audio.shatters, ['ship']);
  assert.equal(g2.game.ships.includes(ship), false, 'spaceship destroyed by the bottle impact');
  assert.equal(g2.game.shipsDestroyed, 1);
  assert.equal(g2.game.score, SHIP_SCORE, '+150 for the destroyed ship');
  assert.equal(g2.debris.shipCalls.length, 1, 'blocky ship debris spawned');
  assert.equal(g2.game.glassShards.length, BEER_SHARD_COUNT, 'glass shards exploded on ship impact');
  assert.equal(g2.effects.particles.filter((p) => p.gravity === 6.0 && p.life <= 1.05).length, BEER_LIQUID_COUNT, 'liquid particles exploded on ship impact');
  assert.ok(g2.audio.explosions >= 1, 'ship explosion sound');

  // 3 throws -> back to blaster; reset clears shards
  const g3 = makeGame(73);
  g3.game.reset();
  g3.game.setStars([]);
  g3.game.setWeapon('beer');
  const up = { origin: HEAD.slice(), dir: [0, 1, 0] };
  g3.game.fire(up, 'test');
  g3.game.fire(up, 'test');
  g3.game.fire(up, 'test');
  assert.equal(g3.game.weapon.type, 'blaster', 'after 3 beer bottles reverts to blaster');
  g3.game.setWeapon('beer');
  g3.game.fire({ origin: HEAD.slice(), dir: [0, -1, 0] }, 'test');
  for (let i = 0; i < 400; i++) g3.game.update(dt, CTX);
  assert.ok(g3.game.glassShards.length > 0, 'shards active after floor shatter');
  g3.game.reset();
  assert.equal(g3.game.glassShards.length, 0, 'reset clears glass shards');
});

// -------------------------------------------------------- wiring checks -----
test('scene renders the Beer-labeled bottle and glass shards; main passes them in both views', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildBeerBottle') && scene.includes('buildGlassShard') && scene.includes('createBeerLabelTexture'), 'geometry + label helpers imported');
  assert.ok(scene.includes("createProgram(gl, BOTTLE_VS, BOTTLE_FS, 'bottle')") && scene.includes("createProgram(gl, GLASS_VS, GLASS_FS, 'glass')"), 'bottle + glass programs compiled');
  assert.ok(scene.includes('this.bottleVao') && scene.includes('this.glassVao') && scene.includes('beerLabelTex'), 'bottle/shard VAOs + label texture uploaded');
  assert.ok(scene.includes('beerBottles') && scene.includes('glassShards') && scene.includes("bp.u('uLabel')"), 'renderView draws bottles + shards');
  const main = read('src/main.js');
  assert.equal(main.split('beerBottles: game.projectiles.beerBottles').length - 1, 2, 'both views receive beerBottles');
  assert.equal(main.split('glassShards: game.glassShards').length - 1, 2, 'both views receive glassShards');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'beer') return this.fireBeerBottle("));
  assert.ok(game.includes('spawnBeerShatter(') && game.includes('updateGlassShards(') && game.includes('onBeerShatter'));
  const audio = read('src/audio.js');
  assert.ok(audio.includes('beerThrow()') && audio.includes('beerShatter()') && audio.includes("beer: 'audio/voice/beer.wav'"));
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('BOTTLE_VS') && shaderCheck.includes('GLASS_VS') && shaderCheck.includes("check('beer-bottle-label'") && shaderCheck.includes("check('glass-shards'"));
  const html = read('index.html');
  assert.ok(/beer bottle/i.test(html) && /beer bottles/i.test(html), 'landing page mentions the beer bottle');
  assert.ok(read('README.md').includes('Beer Bottle'), 'README documents the Beer Bottle');
});

console.log(`\n${passed} beer bottle tests passed.`);
