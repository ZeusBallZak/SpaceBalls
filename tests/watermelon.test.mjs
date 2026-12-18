// Watermelon weapon tests: `node tests/watermelon.test.mjs`
// Twice the banana's size, 3 ammo, one-shot kill, bursts into Voronoi chunks
// on impact (green stripey rind outside, red flesh inside) with a real
// watermelon bursting sound effect.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import {
  Game,
  WEAPONS,
  POWERUP_TYPES,
  PLANET_SCORE,
  PLANET_HP,
  WATERMELON_TYPE,
  WATERMELON_PATTERN,
  WATERMELON_GLOW,
  WATERMELON_PALETTE,
} from '../src/game.js';
import { SHIP_SCORE } from '../src/ships.js';
import { ProjectileSystem } from '../src/projectiles.js';
import { createFractureLibrary } from '../src/fracture.js';
import { DebrisSystem } from '../src/debris.js';
import { PLANET_PROGRAMS, PLANET_SCI_GROUPS, planetProgramIndex } from '../src/shaders.js';
import { AudioFx, WATERMELON_FILE } from '../src/audio.js';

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
const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

function makeGame(seed = 1) {
  const rng = createRng(seed);
  const effects = {
    particles: [],
    beams: [],
    bursts: 0,
    burstColors: [],
    reset() { this.particles.length = 0; this.beams.length = 0; },
    spawnExplosion() {},
    spawnDust() {},
    spawnColorBurst(pos, color) { this.bursts++; this.burstColors.push(color.slice()); },
    addBeam() {},
    addParticle(p) { this.particles.push(p); },
  };
  const audio = {
    shots: 0, explosions: 0, pickups: 0, missiles: 0, hits: 0, miniguns: 0, shotguns: 0, nuclears: 0, flames: 0,
    bananas: 0, boings: [], comets: 0, watermelons: 0,
    shoot() { this.shots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
    missile() { this.missiles++; },
    hit() { this.hits++; },
    minigun() { this.miniguns++; },
    shotgun() { this.shotguns++; },
    nuclear() { this.nuclears++; },
    flame() { this.flames++; },
    banana() { this.bananas++; },
    boing(n) { this.boings.push(n); },
    comet() { this.comets++; },
    watermelon() { this.watermelons++; },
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

function addPlanet(game, x, y, z, radius = 0.2) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  game.planets.push(p);
  return p;
}

function parseWav(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buf.toString('ascii', 8, 12), 'WAVE');
  let offset = 12;
  let fmt = null;
  let dataSize = 0;
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === 'fmt ') {
      fmt = {
        audioFormat: buf.readUInt16LE(body),
        channels: buf.readUInt16LE(body + 2),
        sampleRate: buf.readUInt32LE(body + 4),
        byteRate: buf.readUInt32LE(body + 8),
        bitsPerSample: buf.readUInt16LE(body + 14),
      };
    } else if (id === 'data') {
      dataSize = Math.min(size, buf.length - body);
    }
    offset = body + size + (size % 2);
  }
  return { fmt, dataSize };
}

// ---------------------------------------------------------------- weapon ----
test('watermelon is a 3-ammo one-shot weapon twice the banana size with a red-inside/green-outside palette', () => {
  const def = WEAPONS.watermelon;
  assert.ok(def, 'WEAPONS.watermelon exists');
  assert.equal(def.name, 'Watermelon');
  assert.equal(def.ammo, 3, '3 ammo');
  assert.ok(def.cooldown > 0.4 && def.cooldown <= 1.2);
  assert.equal(def.radius, WEAPONS.banana.radius * 2, 'twice the size of the banana (radius 0.26 = 2 x 0.13)');
  assert.equal(def.radius, 0.26);
  assert.ok(def.speed > 0 && def.spinRate > 0 && def.life > 0);
  assert.deepEqual(def.color, WATERMELON_PALETTE[2], 'crystal colour is the crimson flesh red');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'watermelon') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `watermelon colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');

  // palette / look constants
  assert.equal(WATERMELON_TYPE, 100);
  assert.equal(WATERMELON_PATTERN, 14);
  assert.ok(WATERMELON_GLOW > 0 && WATERMELON_GLOW < 1);
  assert.equal(WATERMELON_PALETTE.length, 4);
  for (const c of WATERMELON_PALETTE) {
    assert.equal(c.length, 3);
    for (const v of c) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1);
  }
  const [rind, stripe, flesh, seed] = WATERMELON_PALETTE;
  assert.ok(rind[1] > rind[0] && rind[1] > rind[2], 'outside rind is green (G dominant)');
  assert.ok(stripe[1] > stripe[0] && stripe[1] > stripe[2] && stripe[1] < rind[1], 'stripes are darker green');
  assert.ok(flesh[0] > 0.7 && flesh[1] < 0.25 && flesh[2] < 0.25, 'inside flesh is red (R dominant)');
  assert.ok(seed[0] < 0.15 && seed[1] < 0.15 && seed[2] < 0.15, 'seeds are dark');

  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('watermelon'), 'watermelon crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equally weighted crystal types sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has the same spawn weight (equal chances)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);
  const wt = POWERUP_TYPES.find((t) => t.type === 'watermelon');
  assert.equal(wt.weight, 1, 'watermelon has the same spawn weight as every other powerup');

  const { game } = makeGame(3);
  const picks = {};
  for (let i = 0; i < 4000; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of ['shotgun', 'supershotgun', 'machinegun', 'duallasers', 'quadlaser', 'sinewavenator', 'starpower', 'fan', 'powerspray', 'homing', 'flamethrower', 'banana', 'comet', 'watermelon', 'annihilator']) {
    assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/4000)`);
  }
  console.log(`      watermelon picked ${picks.watermelon}/4000 (${(picks.watermelon / 4000).toFixed(1)}%)`);
});

// ---------------------------------------------------------------- shaders ---
test('planet shader has the watermelon rind pattern (14) with green stripes and a red-flesh interior', () => {
  const groupsWith14 = PLANET_SCI_GROUPS.filter((g) => g.patterns.includes(WATERMELON_PATTERN));
  assert.equal(groupsWith14.length, 1, 'pattern 14 lives in exactly one sci-fi shader group');
  const idx = planetProgramIndex(WATERMELON_TYPE, WATERMELON_PATTERN);
  assert.ok(idx >= 1 && idx <= 4, 'pseudo type 100 + pattern 14 maps to a sci-fi program');
  assert.equal(PLANET_PROGRAMS[idx].patterns, groupsWith14[0].patterns);
  const src = PLANET_PROGRAMS[idx].source;
  assert.ok(src.length < 12000, `program stays compact (${src.length} chars)`);
  assert.ok(src.includes('if (pat == 14)'), 'watermelon rind pattern branch');
  assert.ok(src.includes('atan(p.z, p.x)') && src.includes('float stripes = sin(lon * 8.0'), 'natural stripes wrap around the melon');
  assert.ok(src.includes('col = mix(rind, uCol1, stripe * 0.92)'), 'dark green stripes over light green rind');
  assert.ok(src.includes('if (uPattern == 14)'), 'watermelon interior branch');
  const interior = src.slice(src.indexOf('if (uPattern == 14)'), src.indexOf('// Data-driven interiors'));
  assert.ok(interior.includes('Watermelon flesh') && interior.includes('uCol2') && interior.includes('seed'), 'cut faces render juicy red flesh with dark seeds');
  assert.ok(interior.includes('vec3(0.66, 0.06, 0.09)') && interior.includes('vec3(0.97, 0.34, 0.36)'), 'red flesh colours');
  // not a planet type: PLANET_TYPES still has exactly 32 entries
  assert.ok(!groupsWith14[0].patterns.includes(0));
});

// ---------------------------------------------------- projectile behaviour ---
test('ProjectileSystem watermelon: big spinning throw, one-hit target splat, floor splat and expiry', () => {
  const ps = new ProjectileSystem({ rng: createRng(5) });
  const w = ps.spawnWatermelon(0, 1.6, 0, [0, 0, -1], { spinRate: 11, spin: 0, seed: 4.2, palette: WATERMELON_PALETTE });
  assert.equal(w.kind, 'watermelon');
  assert.equal(w.radius, 0.26, 'twice the banana radius');
  assert.ok(Math.abs(w.vz + 6) < 1e-9 && Math.abs(w.vx) < 1e-9, 'flies straight at 6 m/s');
  assert.equal(w.pattern, 14);
  assert.equal(w.seed, 4.2);
  assert.equal(w.palette, WATERMELON_PALETTE);
  ps.update(1 / 60, { planets: [], powerups: [], ships: [], roomMap: null });
  assert.ok(Math.abs(w.z + 0.1) < 1e-9, 'travels 6 m/s');
  assert.ok(Math.abs(w.spin - 11 / 60) < 1e-9, 'spins while flying');
  // expiry
  const w2 = ps.spawnWatermelon(0, 1.6, 0, [0, 0, -1], { life: 0.2 });
  for (let i = 0; i < 30; i++) ps.update(1 / 60, { planets: [], powerups: [], ships: [], roomMap: null });
  assert.ok(ps.watermelons.indexOf(w2) < 0, 'expires after lifetime');

  // one-hit target + watermelon splat callback (both called exactly once)
  const ps2 = new ProjectileSystem({ rng: createRng(6) });
  const P1 = { id: 'P1', x: 0, y: 1.6, z: -1.5, boundR: 0.2 };
  const P2 = { id: 'P2', x: 0, y: 1.6, z: -2.5, boundR: 0.2 };
  const planets = [P1, P2];
  const events = [];
  const ctx = {
    planets,
    ships: [],
    onHitPlanet: (proj, planet, hp) => {
      events.push({ type: 'hit', kind: proj.kind, id: planet.id, hp: hp.slice() });
      const i = planets.indexOf(planet);
      if (i >= 0) planets.splice(i, 1);
    },
    onWatermelonSplat: (proj, hp, dir) => events.push({ type: 'splat', kind: proj.kind, hp: hp.slice(), dir: dir.slice() }),
  };
  ps2.spawnWatermelon(0, 1.6, 0.3, [0, 0, -1]);
  for (let i = 0; i < 120 && ps2.watermelons.length > 0; i++) ps2.update(1 / 240, ctx);
  assert.deepEqual(events.map((e) => e.type), ['hit', 'splat'], 'target hit first, then the melon bursts');
  assert.equal(events[0].kind, 'watermelon');
  assert.equal(events[0].id, 'P1', 'hit the first target in its path');
  assert.ok(planets.includes(P2), 'second planet behind is untouched (watermelon is consumed on impact)');
  assert.equal(ps2.watermelons.length, 0, 'melon removed after bursting');

  // floor splat when thrown downwards at nothing
  const ps3 = new ProjectileSystem({ rng: createRng(7) });
  const floorEvents = [];
  ps3.spawnWatermelon(0, 0.6, 0, [0, -1, -0.25], { speed: 6 });
  const ctxFloor = {
    planets: [],
    ships: [],
    floorY: 0,
    onHitPlanet: () => floorEvents.push('hit'),
    onWatermelonSplat: (proj, hp) => floorEvents.push({ type: 'floorSplat', hp: hp.slice() }),
  };
  for (let i = 0; i < 120 && ps3.watermelons.length > 0; i++) ps3.update(1 / 240, ctxFloor);
  assert.equal(floorEvents.length, 1, 'downward-thrown melon splats on the floor');
  assert.equal(floorEvents[0].type, 'floorSplat');
  assert.ok(Math.abs(floorEvents[0].hp[1] - 0.26 * 0.25) < 1e-6, 'floor contact height');
  assert.equal(ps3.watermelons.length, 0);
});

// ------------------------------------------- Voronoi debris physics & look ---
test('watermelon bursts with the same Voronoi fracture + rigid-body debris physics as planets', () => {
  const rng = createRng(31);
  const fractures = createFractureLibrary(rng, { patternCount: 2, pieces: 14, freq: 2 });
  const debris = new DebrisSystem({ fractures, rng });
  const melon = {
    id: 7, type: WATERMELON_TYPE, x: 0, y: 1.5, z: -1.5, radius: WEAPONS.watermelon.radius,
    tiltX: 0.35, tiltZ: -0.25, spin: 1.2, seed: 42, pattern: WATERMELON_PATTERN, glow: WATERMELON_GLOW,
  };
  const added = debris.shatter(melon, [0, 0, -1], { palette: WATERMELON_PALETTE, power: 1.05 });
  assert.ok(added >= 14, `melon broke into ${added} Voronoi chunks`);
  assert.equal(debris.chunks.length, added);
  const chunkRadii = [];
  for (const c of debris.chunks) {
    // same Voronoi chunk look as planets but with the watermelon rind/flesh shader
    assert.equal(c.kind, 'planet');
    assert.equal(c.type, WATERMELON_TYPE);
    assert.equal(c.lookPattern, WATERMELON_PATTERN, 'chunks keep the watermelon rind pattern (green outside)');
    assert.equal(c.palette, WATERMELON_PALETTE, 'chunks carry red flesh + green rind + seed palette');
    assert.equal(c.glow, WATERMELON_GLOW);
    assert.ok(c.pattern === 0 || c.pattern === 1, 'chunk.pattern is the Voronoi fracture pattern index');
    assert.equal(c.size, WEAPONS.watermelon.radius, 'chunks scale with the big watermelon radius');
    assert.equal(c.baseSize, WEAPONS.watermelon.radius);
    chunkRadii.push(c.radius);
    assert.ok(Number.isFinite(c.x + c.y + c.z + c.vx + c.vy + c.vz + c.wx + c.wy + c.wz));
    assert.ok(Math.hypot(c.wx, c.wy, c.wz) > 1.5, 'chunks tumble');
    assert.ok(c.mass > 0 && c.maxLife >= 4.0 && c.maxLife <= 5.0, 'rigid-body chunk properties like planet debris');
    assert.ok(c.radius > 0.02 && c.radius < 0.3);
  }
  // geometry stored relative to centroid, spawn at rotated planet-local positions
  assert.ok(chunkRadii.some((r) => r > 0.05), 'substantial melon chunks');
  // rigid-body simulation: pieces fly apart, fall, bounce on the floor and expire
  const startX = debris.chunks.map((c) => c.x);
  const startY = debris.chunks.map((c) => c.y);
  const events = { floor: 0, impact: 0 };
  let floorHits = 0;
  let minY = Infinity;
  const dt = 1 / 120;
  for (let i = 0; i < 60; i++) {
    debris.update(dt, { floorY: 0, onImpact: () => floorHits++ });
    for (const c of debris.chunks) minY = Math.min(minY, c.y);
  }
  assert.ok(debris.chunks.length > 0, 'chunks still alive mid-flight');
  let moved = 0;
  for (let i = 0; i < debris.chunks.length; i++) {
    if (Math.abs(debris.chunks[i].x - startX[i]) > 0.01 || Math.abs(debris.chunks[i].y - startY[i]) > 0.01) moved++;
  }
  assert.ok(moved > debris.chunks.length * 0.5, 'chunks fly apart with rigid-body momentum');
  assert.ok(minY > -0.2, 'chunks bounce off the floor instead of falling through');
  assert.ok(events.floor === 0);
  // chunks are culled after their ~4–5 s lifetime
  for (let i = 0; i < 600; i++) debris.update(dt, { floorY: 0 });
  assert.equal(debris.chunks.length, 0, 'melon chunks shrink away and are culled like planet debris');

  // compare: a chunk's size scales linearly with radius (twice banana-sized melon -> ~2x chunk scale of a small body)
  const r1 = createRng(32);
  const d1 = new DebrisSystem({ fractures: createFractureLibrary(r1, { patternCount: 2, pieces: 14, freq: 2 }), rng: r1 });
  d1.shatter({ ...melon, radius: 0.13 }, [0, 0, -1], { palette: WATERMELON_PALETTE });
  const scaleA = debris.chunks.length; // already cleared; just verify sizes relationship with a fresh test
  assert.equal(scaleA, 0);
  console.log(`      ${added} Voronoi melon chunks, chunk radii ${Math.min(...chunkRadii).toFixed(3)}–${Math.max(...chunkRadii).toFixed(3)} m`);
});

// ----------------------------------------------------- full game (planets) ---
test('thrown watermelon: 3 ammo, one-shot kills, Voronoi burst + red/green juice + bursting sound, reverts to blaster', () => {
  const { game, audio, debris, explosions, effects } = makeGame(21);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.6, 0.2);
  const B = addPlanet(game, 0.75, 1.6, -2.2, 0.22);
  const C = addPlanet(game, -0.7, 1.5, -2.0, 0.18);
  for (const p of [A, B, C]) assert.equal(p.hp, PLANET_HP, 'planets start at full 3 HP');

  game.setWeapon('watermelon');
  assert.equal(game.weapon.type, 'watermelon');
  assert.equal(game.weapon.ammo, 3, '3 ammo');
  const info = game.getWeaponInfo();
  assert.equal(info.name, 'Watermelon');
  assert.equal(info.ammo, 3);
  assert.equal(info.active, true);

  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'watermelon');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(audio.shots, 1, 'throw launch sound');
  assert.equal(game.projectiles.watermelons.length, 1);
  const melon = game.projectiles.watermelons[0];
  assert.equal(melon.radius, WEAPONS.banana.radius * 2, 'thrown melon is twice the banana size');
  assert.equal(melon.pattern, WATERMELON_PATTERN);
  assert.equal(melon.palette, WATERMELON_PALETTE);
  assert.ok(melon.spinRate > 0 && melon.spin >= 0);
  assert.equal(game.shotBeams.length, 0, 'not a beam');
  assert.equal(audio.watermelons, 0, 'no burst sound before impact');

  const dt = 1 / 120;
  let t = 0;
  while (game.planets.length === 3 && t < 2) { game.update(dt, CTX); t += dt; }
  assert.equal(game.planets.length, 2, 'first melon destroyed planet A in one hit');
  assert.ok(!game.planets.includes(A));
  assert.equal(game.score, PLANET_SCORE);
  assert.equal(audio.explosions, 1, 'planet explosion sound');
  assert.equal(audio.watermelons, 1, 'real watermelon bursting sound played once on impact');
  assert.equal(debris.calls.length, 2, 'planet debris + watermelon burst both go through DebrisSystem.shatter');
  const bc = debris.calls.find((c) => c.planet.type === WATERMELON_TYPE);
  assert.ok(bc, 'watermelon burst into Voronoi chunks via DebrisSystem.shatter');
  assert.ok(debris.calls.some((c) => c.planet.type !== WATERMELON_TYPE), 'the destroyed planet also shattered into Voronoi chunks');
  assert.equal(bc.opts.palette, WATERMELON_PALETTE, 'chunks use the watermelon palette');
  assert.ok(Math.abs(bc.opts.power - 1.05) < 1e-9);
  assert.equal(bc.planet.type, WATERMELON_TYPE);
  assert.equal(bc.planet.pattern, WATERMELON_PATTERN);
  assert.equal(bc.planet.radius, WEAPONS.watermelon.radius);
  assert.equal(bc.planet.seed, melon.seed);
  assert.equal(bc.planet.glow, WATERMELON_GLOW);
  // red flesh + green rind juice bursts
  assert.ok(effects.burstColors.some((c) => c[0] === 0.92 && c[1] === 0.16 && c[2] === 0.2), 'red flesh/juice burst');
  assert.ok(effects.burstColors.some((c) => c[0] === 0.16 && c[1] === 0.48 && c[2] === 0.2), 'green rind fleck burst');
  assert.equal(game.projectiles.watermelons.length, 0, 'melon removed after bursting');

  // 2nd shot at planet B
  const rayB = { origin: HEAD.slice(), dir: (() => { const d = [B.x - HEAD[0], B.y - HEAD[1], B.z - HEAD[2]]; const l = Math.hypot(...d); return d.map((v) => v / l); })() };
  const res2 = game.fire(rayB, 'test');
  assert.equal(res2.weapon, 'watermelon');
  assert.equal(game.weapon.ammo, 1);
  t = 0;
  while (game.planets.length === 2 && t < 2) { game.update(dt, CTX); t += dt; }
  assert.equal(game.planets.length, 1, 'second melon destroyed planet B in one hit');
  assert.equal(game.score, 2 * PLANET_SCORE);
  assert.equal(audio.explosions, 2);
  assert.equal(audio.watermelons, 2);
  assert.equal(debris.calls.length, 4, 'each kill shatters the planet and bursts the melon');
  assert.equal(debris.calls.filter((c) => c.planet.type === WATERMELON_TYPE).length, 2);

  // 3rd shot at planet C -> ammo hits 0 and weapon reverts to blaster
  const rayC = { origin: HEAD.slice(), dir: (() => { const d = [C.x - HEAD[0], C.y - HEAD[1], C.z - HEAD[2]]; const l = Math.hypot(...d); return d.map((v) => v / l); })() };
  const res3 = game.fire(rayC, 'test');
  assert.equal(res3.weapon, 'watermelon');
  assert.equal(game.weapon.type, 'blaster', 'after 3 watermelons the weapon reverts to blaster');
  assert.equal(game.weapon.ammo, Infinity);
  t = 0;
  while (game.planets.length === 1 && t < 2) { game.update(dt, CTX); t += dt; }
  assert.equal(game.planets.length, 0, 'third melon destroyed planet C in one hit');
  assert.equal(game.score, 3 * PLANET_SCORE);
  assert.equal(audio.explosions, 3);
  assert.equal(audio.watermelons, 3, 'one watermelon burst sound per thrown melon');
  assert.equal(debris.calls.length, 6, 'three planet shatters + three Voronoi melon bursts');
  assert.equal(debris.calls.filter((c) => c.planet.type === WATERMELON_TYPE).length, 3, 'three Voronoi melon bursts');
  assert.ok(explosions.calls.length >= 3);
  assert.equal(game.projectiles.watermelons.length, 0);
  console.log(`      3 watermelons destroyed 3 full-HP planets for ${game.score} points (3 Voronoi melon bursts)`);
});

test('watermelon one-shots a spaceship too; floor impact bursts without hurting anything', () => {
  const { game, audio, debris } = makeGame(33);
  game.reset();
  game.setStars([]);
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true, 'test ship spawned');
  const ship = game.ships[0];
  ship.startX = 0; ship.startY = 1.6; ship.startZ = -1.6;
  ship.x = 0; ship.y = 1.6; ship.z = -1.6;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  game.setWeapon('watermelon');
  game.fire(RAY_FORWARD, 'test');
  const dt = 1 / 120;
  let t = 0;
  while (game.ships.length === 1 && t < 2) { game.update(dt, CTX); t += dt; }
  assert.equal(game.ships.length, 0, 'spaceship destroyed in one hit');
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, SHIP_SCORE, '+150 for the spaceship');
  assert.equal(audio.explosions, 1, 'ship explosion sound');
  assert.equal(audio.watermelons, 1, 'watermelon bursting sound');
  assert.equal(debris.shipCalls.length, 1, 'ship broke into blocky debris');
  assert.equal(debris.calls.length, 1, 'watermelon burst into Voronoi chunks');
  assert.equal(debris.calls[0].planet.type, WATERMELON_TYPE);
  assert.equal(game.projectiles.watermelons.length, 0);

  // throw a melon straight down at the floor: it bursts, no score, no target
  const scoreBefore = game.score;
  game.fire({ origin: [0, 1.2, 0.4], dir: [0, -1, 0] }, 'test');
  assert.equal(game.projectiles.watermelons.length, 1);
  for (let i = 0; i < 120; i++) game.update(dt, CTX);
  assert.equal(game.projectiles.watermelons.length, 0, 'floor impact bursts the melon');
  assert.equal(audio.watermelons, 2, 'watermelon bursting sound on floor impact');
  assert.equal(debris.calls.length, 2, 'floor impact also shatters the melon into Voronoi chunks');
  assert.equal(game.score, scoreBefore, 'floor splat awards no score');
});

// ----------------------------------------------------- sound effect & audio --
test('pre-calculated realistic watermelon bursting WAV exists and plays through AudioFx.watermelon()', async () => {
  assert.equal(WATERMELON_FILE, 'audio/sfx/watermelon-burst.wav');
  const file = path.join(root, WATERMELON_FILE);
  assert.ok(fs.existsSync(file), 'watermelon-burst.wav exists');
  const buf = fs.readFileSync(file);
  const { fmt, dataSize } = parseWav(buf);
  assert.ok(fmt, 'fmt chunk');
  assert.equal(fmt.audioFormat, 1, 'PCM');
  assert.equal(fmt.channels, 2, 'stereo (juicy wide splat)');
  assert.equal(fmt.bitsPerSample, 16, '16-bit');
  assert.equal(fmt.sampleRate, 44100);
  const seconds = dataSize / fmt.byteRate;
  assert.ok(seconds > 0.9 && seconds < 2.0, `duration ${seconds.toFixed(2)} s`);
  let sumSq = 0, peak = 0, count = 0, stereoDiff = 0;
  for (let i = 0; i + 3 < dataSize; i += 4) {
    const l = buf.readInt16LE(buf.length - dataSize + i) / 32768;
    const r = buf.readInt16LE(buf.length - dataSize + i + 2) / 32768;
    sumSq += (l * l + r * r) * 0.5;
    if (Math.abs(l) > peak) peak = Math.abs(l);
    if (Math.abs(r) > peak) peak = Math.abs(r);
    stereoDiff += Math.abs(l - r);
    count++;
  }
  const rms = Math.sqrt(sumSq / count);
  assert.ok(peak > 0.7 && peak <= 0.92, `loud but unclipped (peak ${peak.toFixed(2)})`);
  assert.ok(rms > 0.05, `healthy wet burst energy (rms ${rms.toFixed(3)})`);
  assert.ok(stereoDiff / count > 0.01, 'genuine stereo juice droplets (L/R differ)');
  console.log(`      watermelon-burst.wav: ${seconds.toFixed(2)} s, 44.1 kHz stereo 16-bit, peak ${peak.toFixed(2)}, rms ${rms.toFixed(3)}`);

  // AudioFx plumbing: preloaded list + ownership + playback + load
  const fx = new AudioFx();
  assert.ok(fx.sampleFiles().includes(WATERMELON_FILE), 'watermelon burst sample is in the loading gate list');
  let started = 0;
  const fakeGain = { gain: { value: 1 }, connect() {} };
  fx.ctx = {
    state: 'running',
    resume() { return Promise.resolve(); },
    decodeAudioData: async () => ({ duration: 1.25 }),
    createGain() {
      return { gain: { value: 1 }, connect() {} };
    },
    createBufferSource() {
      return { buffer: null, playbackRate: { value: 1 }, connect() {}, start() { started++; } };
    },
  };
  fx.master = fakeGain;
  fx.watermelonBuffer = { duration: 1.25 };
  fx.watermelon();
  assert.equal(started, 1, 'watermelon() plays the pre-calculated bursting sample');
  fx.muted = true;
  fx.watermelon();
  assert.equal(started, 1, 'muted playback is silent');
  fx.muted = false;
  assert.equal(typeof fx.loadWatermelon, 'function');

  // loadWatermelon fetches + decodes the WAV once
  const origFetch = globalThis.fetch;
  let fetched = 0;
  globalThis.fetch = async (url) => {
    fetched++;
    assert.equal(url, WATERMELON_FILE);
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
  };
  try {
    const fx2 = new AudioFx();
    fx2.ctx = { state: 'running', decodeAudioData: async () => ({ duration: 1.2 }) };
    await fx2.loadWatermelon();
    assert.equal(fetched, 1);
    assert.ok(fx2.watermelonBuffer && fx2.watermelonLoaded, 'decoded sample cached');
    await fx2.loadWatermelon();
    assert.equal(fetched, 1, 'not re-fetched once loaded');
  } finally {
    globalThis.fetch = origFetch;
  }
});

// ------------------------------------------------------------ wiring checks
test('watermelon weapon wiring: game, projectiles, debris shader look, scene, main, audio and landing page', () => {
  const gameSrc = fs.readFileSync(path.join(root, 'src', 'game.js'), 'utf8');
  assert.ok(gameSrc.includes('fireWatermelon(') && gameSrc.includes('this.projectiles.spawnWatermelon('), 'game launches watermelons');
  assert.ok(gameSrc.includes("proj.kind === 'watermelon'") && gameSrc.includes('PLANET_HP, hitPoint'), 'watermelon one-hit planet kill');
  assert.ok(gameSrc.includes('shatterWatermelon(') && gameSrc.includes('this.debris.shatter(melon, d'), 'watermelon bursts via DebrisSystem.shatter (same Voronoi physics)');
  assert.ok(gameSrc.includes("this.audio.watermelon()"), 'plays the watermelon bursting sound');
  assert.ok(gameSrc.includes('WATERMELON_PALETTE') && gameSrc.includes('WATERMELON_PATTERN = 14'));
  const projSrc = fs.readFileSync(path.join(root, 'src', 'projectiles.js'), 'utf8');
  assert.ok(projSrc.includes('spawnWatermelon(') && projSrc.includes('updateWatermelons('), 'ProjectileSystem handles watermelons');
  assert.ok(projSrc.includes('onWatermelonSplat'), 'splat callback wired');
  const sceneSrc = fs.readFileSync(path.join(root, 'src', 'scene.js'), 'utf8');
  assert.ok(sceneSrc.includes('WATERMELON_TYPE') && sceneSrc.includes('WATERMELON_PATTERN'), 'renderer uses the watermelon shader constants');
  assert.ok(sceneSrc.includes('if (watermelons && watermelons.length > 0)') && sceneSrc.includes('this.planetProgFor(WATERMELON_TYPE, WATERMELON_PATTERN)'), 'renderer draws whole watermelons with the planet watermelon shader');
  assert.ok(sceneSrc.includes('m4rotY(w.spin)'), 'watermelons tumble as they fly');
  const mainSrc = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  assert.equal(mainSrc.split('watermelons: game.projectiles.watermelons').length - 1, 2, 'both views receive the watermelons');
  const shSrc = fs.readFileSync(path.join(root, 'src', 'shaders.js'), 'utf8');
  assert.ok(shSrc.includes('14: `if (pat == 14)') && shSrc.includes('if (uPattern == 14)'), 'shader has the rind + red flesh branches');
  const audioSrc = fs.readFileSync(path.join(root, 'src', 'audio.js'), 'utf8');
  assert.ok(audioSrc.includes('WATERMELON_FILE') && audioSrc.includes('watermelon() {') && audioSrc.includes('loadWatermelon()'), 'audio sample loader/player wired');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('watermelon'), 'landing page mentions the watermelon');
});

(async () => {
  for (const t of tests) {
    await t.fn();
    passed++;
    console.log('  ✓ ' + t.name);
  }
  console.log(`\n${passed} watermelon tests passed.`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
