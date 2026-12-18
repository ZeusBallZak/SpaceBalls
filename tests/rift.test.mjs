// Rift weapon tests: `node tests/rift.test.mjs`
// Fires a dark rift-bolt that tears open a jagged black-and-purple hole in
// space (purple dimensional-rift look). Planets/spaceships hit are pulled into
// the tear while their size animates to zero, then deleted WITHOUT exploding.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP, PLANET_SCORE } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { ProjectileSystem } from '../src/projectiles.js';
import { SHIP_SCORE, shipModelMatrix } from '../src/ships.js';
import {
  RIFT_COLOR,
  RIFT_BOLT_SPEED,
  RIFT_BOLT_RADIUS,
  RIFT_BOLT_RANGE,
  RIFT_BOLT_MAX,
  RIFT_SIZE,
  RIFT_OPEN_TIME,
  RIFT_HOLD_TIME,
  RIFT_CLOSE_TIME,
  RIFT_DURATION,
  RIFT_SUCK_TIME,
  RIFT_RIM_OFFSET,
  riftOpenAmount,
  riftSuckEase,
  riftSuckScale,
} from '../src/rift.js';
import { RIFT_VS, RIFT_FS } from '../src/shaders.js';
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
    riftCalls: 0, swallowCalls: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    rift() { this.riftCalls++; },
    riftSwallow() { this.swallowCalls++; },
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

function addShip(game, x = 0, y = 1.6, z = -1.5) {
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

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

// ---------------------------------------------------------------- weapon ----
test('Rift is a 3-ammo deep-violet space-tearing weapon with a twice-as-big tear, equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.rift;
  assert.ok(def, 'WEAPONS.rift exists');
  assert.equal(def.name, 'Rift');
  assert.equal(def.ammo, 3, 'three rift shots per crystal');
  assert.equal(def.cooldown, 1.6);
  assert.equal(def.speed, RIFT_BOLT_SPEED);
  assert.equal(def.radius, RIFT_BOLT_RADIUS);
  assert.equal(def.range, RIFT_BOLT_RANGE);
  assert.equal(def.tearDuration, RIFT_DURATION);
  assert.equal(def.suckTime, RIFT_SUCK_TIME);
  assert.equal(RIFT_BOLT_SPEED, 20);
  assert.equal(RIFT_BOLT_RADIUS, 0.14);
  assert.equal(RIFT_BOLT_RANGE, 3.6);
  assert.equal(RIFT_OPEN_TIME, 0.35);
  assert.equal(RIFT_HOLD_TIME, 2.2);
  assert.equal(RIFT_CLOSE_TIME, 0.6);
  assert.ok(near(RIFT_DURATION, 3.15), 'tear lasts 3.15 s');
  assert.equal(RIFT_SUCK_TIME, 0.95);
  assert.equal(RIFT_SIZE, 1.24, 'tear billboard half-size doubled from 0.62 to 1.24');
  assert.ok(near(RIFT_SIZE, 2 * 0.62), 'rift is twice as big as before');
  assert.ok(RIFT_SIZE >= 1.2 && RIFT_SIZE <= 1.3, 'large ~2.2 m tall tear');
  assert.equal(RIFT_RIM_OFFSET, 0.12);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], RIFT_COLOR[i], `crystal colour component ${i}`);
  assert.ok(RIFT_COLOR[2] > RIFT_COLOR[0] && RIFT_COLOR[0] < 0.6 && RIFT_COLOR[1] < 0.2, 'deep rift violet crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'rift') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Rift colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('rift') > order.indexOf('wind'), 'Rift comes after Wind');
  assert.ok(order.indexOf('rift') < order.indexOf('annihilator'), 'Rift comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('rift'), 'Rift crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  for (let i = 0; i < 8100; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/8100)`);
  assert.ok(Math.abs(picks.rift / 8100 - 1 / 155) < 0.02, `Rift pick rate ~1/155 (${picks.rift}/8100)`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'rift' && guard < 150);
  assert.equal(game.weapon.type, 'rift', 'cycleWeapon reaches Rift');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'spin', 'next weapon after Rift is Spin');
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

  assert.equal(VOICE_LINES.rift, 'audio/voice/rift.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.rift)), 'rift.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.rift, 'function', 'AudioFx.rift() exists');
  assert.equal(typeof AudioFx.prototype.riftSwallow, 'function', 'AudioFx.riftSwallow() exists');
});

// ---------------------------------------------------- timing + shader -------
test('rift timing (rip open, hold, seal; target shrinks 1 → 0) and black-and-purple jagged tear shader', () => {
  // open amount: 0 → ease-out open 0.35 s → 1.0 hold 2.2 s → smooth close 0.6 s → 0
  assert.equal(riftOpenAmount(-1), 0);
  assert.equal(riftOpenAmount(0), 0);
  assert.ok(riftOpenAmount(RIFT_OPEN_TIME * 0.5) > 0.8, 'snappy ease-out rip open');
  assert.equal(riftOpenAmount(RIFT_OPEN_TIME), 1);
  const holdEnd = RIFT_OPEN_TIME + RIFT_HOLD_TIME;
  for (const t of [RIFT_OPEN_TIME, 0.5, 1, 2, holdEnd]) assert.equal(riftOpenAmount(t), 1, `open hold at ${t}s`);
  const midClose = riftOpenAmount(holdEnd + RIFT_CLOSE_TIME / 2);
  assert.ok(midClose > 0.4 && midClose < 0.6, `close midpoint ~0.5 (${midClose})`);
  assert.equal(riftOpenAmount(RIFT_DURATION), 0, 'sealed at 3.15 s');
  assert.equal(riftOpenAmount(RIFT_DURATION + 2), 0);
  let prevOpen = 0;
  for (let t = 0.02; t <= RIFT_OPEN_TIME; t += 0.02) assert.ok(riftOpenAmount(t) >= prevOpen, 'monotonic opening');
  prevOpen = 1;
  for (let t = holdEnd; t <= RIFT_DURATION + 1e-9; t += 0.02) {
    const v = riftOpenAmount(t);
    assert.ok(v <= prevOpen + 1e-12, 'monotonic closing');
    prevOpen = v;
  }
  // suck-in ease and remaining size factor (1 → 0)
  assert.equal(riftSuckEase(-1), 0);
  assert.equal(riftSuckEase(0), 0);
  assert.equal(riftSuckEase(0.5), 0.5);
  assert.equal(riftSuckEase(1), 1);
  assert.equal(riftSuckEase(2), 1);
  assert.ok(riftSuckEase(0.25) < 0.25 && riftSuckEase(0.75) > 0.75, 'smooth ease-in-out suck');
  assert.equal(riftSuckScale(0), 1, 'starts at full size');
  assert.equal(riftSuckScale(0.5), 0.5, 'half size at half-way');
  assert.equal(riftSuckScale(1), 0, 'size animates to zero');
  let prevScale = 1;
  for (let t = 0.02; t <= 1.0001; t += 0.02) {
    const s = riftSuckScale(t);
    assert.ok(s <= prevScale + 1e-12 && s >= 0, 'size shrinks monotonically to zero');
    prevScale = s;
  }

  // RIFT_VS: camera-facing billboard quad positioned by center/right/up/size
  assert.ok(RIFT_VS.includes('layout(location = 0) in vec2 aPosition') && RIFT_VS.includes('layout(location = 1) in vec2 aUv'));
  assert.ok(RIFT_VS.includes('uniform mat4 uViewProj') && RIFT_VS.includes('uniform vec3 uCenter') && RIFT_VS.includes('uniform vec3 uRight') && RIFT_VS.includes('uniform vec3 uUp') && RIFT_VS.includes('uniform float uSize'));
  assert.ok(RIFT_VS.includes('vec3 wp = uCenter + uRight * (aPosition.x * uSize) + uUp * (aPosition.y * uSize);'));

  // RIFT_FS: jagged vertical black-and-purple tear
  assert.ok(RIFT_FS.includes('uniform float uTime') && RIFT_FS.includes('uniform float uOpen') && RIFT_FS.includes('uniform float uSeed'));
  assert.ok(RIFT_FS.includes('float hash31(vec3 p)') && RIFT_FS.includes('float noise3(vec3 p)') && RIFT_FS.includes('float fbm(vec3 p)'), 'procedural noise');
  assert.ok(RIFT_FS.includes('float baseW = 0.30 * pow(env, 0.72);') && RIFT_FS.includes('float jag ='), 'hourglass tear + jagged ripped edges');
  assert.ok(RIFT_FS.includes('float dTear = max(dHoriz, dVert);') && RIFT_FS.includes('float inside = 1.0 - smoothstep(-0.015, 0.015, dTear);'), 'tear interior mask');
  assert.ok(RIFT_FS.includes('vec3 voidCol = mix(vec3(0.004, 0.0, 0.012), vec3(0.1, 0.012, 0.2), wisp * 0.5);') && RIFT_FS.includes('voidCol += vec3(0.72, 0.5, 1.0) * star'), 'pitch-black void with purple wisps + star glints');
  assert.ok(RIFT_FS.includes('vec3 violet = vec3(0.5, 0.14, 1.0);') && RIFT_FS.includes('vec3 magenta = vec3(0.95, 0.3, 1.0);') && RIFT_FS.includes('vec3 hot = vec3(0.97, 0.85, 1.0);'), 'purple/violet/magenta rim palette');
  assert.ok(RIFT_FS.includes('float halo = exp(-dOut * 13.0)') && RIFT_FS.includes('float rimBand =') && RIFT_FS.includes('float arc ='), 'purple halo, bright rim, racing crackles');
  assert.ok(RIFT_FS.includes('float crack1 =') && RIFT_FS.includes('crack1 * 0.75'), 'thin side crack');
  assert.ok(RIFT_FS.includes('float yScale = 0.9 * (0.2 + 0.8 * open);') && RIFT_FS.includes('(0.25 + 0.75 * open)'), 'uOpen animates the tear ripping open / sealing');
  assert.ok(RIFT_FS.includes('outColor = vec4(col * alpha, alpha);'), 'premultiplied alpha');
});

// ---------------------------------------------------------- projectile ------
test('ProjectileSystem rift-bolts hit planets/ships or open a tear at max range / floor; pool cap + clear', () => {
  const ps = new ProjectileSystem({ rng: createRng(31) });
  const bolt = ps.spawnRiftBolt(0, 1.6, 0.1, [0, 0, -1], { speed: 20 });
  assert.equal(bolt.kind, 'rift');
  assert.ok(near(bolt.vx, 0) && near(bolt.vy, 0) && near(bolt.vz, -20), 'flies at 20 m/s along aim');
  assert.ok(bolt.seed >= 0 && bolt.seed < 10);
  ps.update(DT, { planets: [], powerups: [], ships: [], roomMap: null, floorY: 0 });
  assert.ok(bolt.z < 0.1 && near(bolt.z, 0.1 - 20 * DT, 1e-9), 'moves straight');
  assert.equal(ps.riftBolts.length, 1);

  // planet hit → onRiftBoltHit('planet'), consumed
  const ps2 = new ProjectileSystem({ rng: createRng(32) });
  const P = { x: 0, y: 1.6, z: -1.5, boundR: 0.25, radius: 0.25 };
  const hits = [];
  ps2.spawnRiftBolt(0, 1.6, 0.1, [0, 0, -1], { speed: 20 });
  for (let i = 0; i < 100 && ps2.riftBolts.length > 0; i++) {
    ps2.update(DT, {
      planets: [P], powerups: [], ships: [], roomMap: null, floorY: 0,
      onRiftBoltHit: (b, target, kind, hp) => hits.push({ type: 'hit', target, kind, hp }),
      onRiftBoltOpen: (b, pos) => hits.push({ type: 'open', pos }),
    });
  }
  assert.equal(hits.length, 1);
  assert.equal(hits[0].type, 'hit');
  assert.equal(hits[0].target, P);
  assert.equal(hits[0].kind, 'planet');
  assert.ok(hits[0].hp[2] > -1.2 && hits[0].hp[2] < -1.05, 'impact near planet surface facing player');
  assert.equal(ps2.riftBolts.length, 0, 'bolt consumed');

  // ship hit → onRiftBoltHit('ship')
  const ps3 = new ProjectileSystem({ rng: createRng(33) });
  const ship = { x: 0, y: 1.6, z: -1.5, boundR: 0.3 };
  const hit3 = [];
  ps3.spawnRiftBolt(0, 1.6, 0.1, [0, 0, -1]);
  for (let i = 0; i < 100 && ps3.riftBolts.length > 0; i++) {
    ps3.update(DT, {
      planets: [], powerups: [], ships: [ship], roomMap: null, floorY: 0,
      onRiftBoltHit: (b, target, kind) => hit3.push({ target, kind }),
    });
  }
  assert.equal(hit3.length, 1);
  assert.equal(hit3[0].target, ship);
  assert.equal(hit3[0].kind, 'ship');

  // miss: range ends at exactly 3.6 m → onRiftBoltOpen at that point
  const ps4 = new ProjectileSystem({ rng: createRng(34) });
  const opens = [];
  ps4.spawnRiftBolt(0, 1.6, 0.1, [0, 0, -1], { speed: 20, maxRange: 3.6 });
  for (let i = 0; i < 100 && ps4.riftBolts.length > 0; i++) {
    ps4.update(DT, {
      planets: [], powerups: [], ships: [], roomMap: null, floorY: 0,
      onRiftBoltOpen: (b, pos) => opens.push(pos),
    });
  }
  assert.equal(opens.length, 1);
  assert.ok(near(opens[0][0], 0, 1e-9) && near(opens[0][1], 1.6, 1e-9) && near(opens[0][2], 0.1 - 3.6, 1e-5), 'opens at max range 3.6 m');
  assert.equal(ps4.riftBolts.length, 0);

  // floor: tear opens on the real floor
  const ps5 = new ProjectileSystem({ rng: createRng(35) });
  const floorOpens = [];
  ps5.spawnRiftBolt(0, 1.2, 0, [0, -1, 0], { speed: 20 });
  for (let i = 0; i < 100 && ps5.riftBolts.length > 0; i++) {
    ps5.update(DT, {
      planets: [], powerups: [], ships: [], roomMap: null, floorY: 0,
      onRiftBoltOpen: (b, pos) => floorOpens.push(pos),
    });
  }
  assert.equal(floorOpens.length, 1);
  assert.ok(floorOpens[0][1] >= 0.039 && floorOpens[0][1] <= 0.04 + 1e-9, 'tear opens just above the floor');
  assert.equal(ps5.riftBolts.length, 0);

  // planets already being sucked by a rift are skipped by other bolts
  const ps6 = new ProjectileSystem({ rng: createRng(36) });
  const skipped = [];
  const P6 = { x: 0, y: 1.6, z: -1.2, boundR: 0.3, riftSucking: true };
  ps6.spawnRiftBolt(0, 1.6, 0.1, [0, 0, -1], { speed: 20, maxRange: 2.0 });
  for (let i = 0; i < 100 && ps6.riftBolts.length > 0; i++) {
    ps6.update(DT, {
      planets: [P6], powerups: [], ships: [], roomMap: null, floorY: 0,
      onRiftBoltHit: () => skipped.push('hit'),
      onRiftBoltOpen: () => skipped.push('open'),
    });
  }
  assert.deepEqual(skipped, ['open'], 'does not re-hit a target already being swallowed');

  // pool cap and clear
  for (let i = 0; i < 10; i++) ps.spawnRiftBolt(0, 1.6, 0.1, [0, 0, -1]);
  assert.equal(ps.riftBolts.length, RIFT_BOLT_MAX, `pool capped at ${RIFT_BOLT_MAX}`);
  ps.clear();
  assert.equal(ps.riftBolts.length, 0, 'clear() empties rift bolts');
});

// ---------------------------------------------------------- full game -------
test('hitting a planet with Rift: black-and-purple tear opens, planet is sucked in while its size animates to zero, deleted WITHOUT exploding (+100)', () => {
  const { game, effects, audio, debris, explosions } = makeGame(221);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.9, 0.22);
  const B = addPlanet(game, 1.9, 1.7, -2.6, 0.2); // unrelated planet
  const ship = addShip(game, -1.7, 1.75, -2.8); // unrelated ship
  // pre-existing states must be overridden by the rift suction
  A.cupid = { partnerId: B.id, state: 'moving', arrived: false, heartSelf: 0, heartPartner: 0, dirX: 1, dirY: 0, dirZ: 0 };
  A.roodookenPushes = [{ dx: 1, dy: 0, dz: 0, distance: 0.5, applied: 0.5, elapsed: 0, duration: 5 }];
  A.vx = 2; A.vy = 0.5; A.vz = -1;
  const bBefore = { x: B.x, y: B.y, z: B.z, hp: B.hp };
  game.update(DT, CTX);
  game.setWeapon('rift');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'rift');
  assert.equal(info.name, 'Rift');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 3);

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'rift');
  assert.equal(audio.riftCalls, 1, 'space-tearing launch sound');
  assert.equal(audio.shoots, 0);
  assert.equal(game.weapon.type, 'rift', 'two more rift shots left after the first');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.projectiles.riftBolts.length, 1, 'rift-bolt in flight');
  const bolt = game.projectiles.riftBolts[0];
  assert.ok(near(bolt.ox, 0) && near(bolt.oy, 1.6) && near(bolt.oz, 0.4 - 0.34), 'bolt spawns 34 cm ahead');
  assert.equal(game.rift, null, 'no tear yet');
  assert.equal(A.hp, PLANET_HP);

  // step until the bolt hits A and rips open the rift
  let hitFrame = -1;
  for (let i = 0; i < 100; i++) {
    game.update(DT, CTX);
    if (game.rift) { hitFrame = i + 1; break; }
  }
  assert.ok(hitFrame > 0, 'rift opened');
  assert.equal(game.projectiles.riftBolts.length, 0, 'bolt consumed when the tear opens');
  const r = game.rift;
  assert.ok(r.seed >= 0 && r.seed < 10);
  assert.equal(r.age, 0, 'rift just opened');
  assert.equal(r.open, 0, 'starts closed, then rips open');
  assert.equal(r.swallowed, false);
  assert.equal(r.target, A, 'planet targeted by the tear');
  assert.equal(r.targetKind, 'planet');
  assert.ok(r.z > -1.55 && r.z < -1.35, `tear floats just in front of the impact surface (z=${r.z.toFixed(3)})`);
  assert.ok(near(r.x, 0, 1e-9) && near(r.y, 1.6, 1e-9));
  assert.equal(A.riftSucking, true, 'planet is being sucked in');
  assert.equal(A.suckScale, 1, 'starts at full size');
  assert.equal(A.cupid, null, 'rift suction overrides Cupid love');
  assert.equal(A.roodookenPushes.length, 0, 'rift suction clears Roodooken pushes');
  assert.equal(A.vx, 0); assert.equal(A.vy, 0); assert.equal(A.vz, 0);
  assert.equal(game.planets.includes(A), true, 'still present while being sucked in');
  assert.equal(A.hp, PLANET_HP, 'no HP damage is dealt');
  assert.equal(game.score, 0);
  assert.equal(audio.swallowCalls, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.ok(effects.particles.length > 0, 'purple burst when the tear opens');

  // suction animation: planet moves into the tear while suckScale animates 1 → 0
  const startX = r.suckFromX, startY = r.suckFromY, startZ = r.suckFromZ;
  let swallowFrame = -1, prevScale = 1, prevDist = Infinity, sawOpenFull = false, openAtMid = 0, scaleAtMid = 0, midDist = 0;
  let elapsed = 0;
  const hitAgeAtStart = 0;
  for (let i = 1; i <= 600 && game.rift; i++) {
    game.update(DT, CTX);
    elapsed = game.rift ? game.rift.age : elapsed;
    if (game.rift) {
      const q = game.rift;
      if (q.open >= 0.999) sawOpenFull = true;
      // during the suck window: planet still alive, moves toward tear, shrinks monotonically
      if (q.target === A) {
        const dist = Math.hypot(A.x - q.x, A.y - q.y, A.z - q.z);
        assert.ok(dist <= prevDist + 1e-9, 'planet moves monotonically into the tear');
        assert.ok(A.suckScale <= prevScale + 1e-12, 'planet size animates monotonically toward zero');
        assert.ok(A.suckScale >= 0 && A.suckScale <= 1);
        prevScale = A.suckScale;
        prevDist = dist;
        const u = q.suckAge / q.suckTime;
        if (midDist === 0 && u >= 0.5) {
          midDist = dist;
          scaleAtMid = A.suckScale;
          openAtMid = q.open;
          assert.ok(Math.abs(A.suckScale - 0.5) < 0.03, `half size around half of the 0.95 s suck (${A.suckScale.toFixed(3)})`);
          assert.ok(dist < Math.hypot(startX - q.x, startY - q.y, startZ - q.z) * 0.65, 'planet already well inside the tear at half-way');
        }
        // while sucking it cannot be targeted/damaged by blaster fire
        if (i === 20) {
          const blasterRay = { origin: HEAD.slice(), dir: [0, 0.01, -1] };
          assert.equal(game.raycast(blasterRay.origin, blasterRay.dir), null, 'sucked planet is not targetable while inside the tear');
          assert.equal(game.damagePlanet(A, 3, [A.x, A.y, A.z], [0, 0, -1]), false, 'sucked planet cannot be exploded by damage');
        }
      } else if (q.swallowed && swallowFrame < 0) {
        swallowFrame = i;
        break; // stop right at the swallow so the still-open tear can be inspected
      }
    } else {
      break;
    }
  }
  // bolt hit at the end of the first loop; the swallow was recorded at loop index
  // swallowFrame, so ~(swallowFrame + 1) updates elapsed since the tear opened
  // (the opening frame itself already ran one updateRift step).
  assert.ok(sawOpenFull, 'tear opened to full open=1');
  assert.ok(midDist > 0, 'mid-suck sample captured');
  assert.ok(openAtMid >= 0.999, 'tear fully open by mid-suck');
  assert.ok(swallowFrame > 0, 'planet swallowed after the tear opened');
  const suckFrames = swallowFrame + 1;
  assert.ok(Math.abs(suckFrames * DT - RIFT_SUCK_TIME) < 0.035, `suction took ~0.95 s (${(suckFrames * DT).toFixed(3)} s, ${suckFrames} frames)`);
  // planet is gone, deleted silently: no debris, no fireball, no explosion sound
  assert.equal(game.planets.includes(A), false, 'planet deleted after shrinking to zero');
  assert.equal(A.suckScale, 0, 'size ended at zero');
  assert.equal(game.score, PLANET_SCORE, '+100 for the swallowed planet');
  assert.equal(game.destroyed, 1);
  assert.equal(game.shipsDestroyed, 0);
  assert.equal(debris.calls.length, 0, 'NO planet debris — it did not explode');
  assert.equal(debris.shipCalls.length, 0);
  assert.equal(explosions.calls.length, 0, 'NO fireball — it did not explode');
  assert.equal(audio.explosions, 0, 'NO explosion sound');
  assert.equal(audio.hits, 0);
  assert.equal(audio.swallowCalls, 1, 'deep rift swallow sound plays once');
  // tear stays open for its full 3.15 s then seals and disappears
  assert.ok(game.rift, 'tear still open after swallowing the planet');
  assert.equal(game.rift.swallowed, true);
  assert.equal(game.rift.target, null);
  assert.ok(sawOpenFull);
  let riftGoneAt = null;
  for (let i = 0; i < 1000 && game.rift; i++) {
    game.update(DT, CTX);
    if (!game.rift) break;
    if (game.rift.age > RIFT_OPEN_TIME + RIFT_HOLD_TIME + 0.05) {
      assert.ok(game.rift.open < 1, 'tear is sealing shut in its final 0.6 s');
    }
    // never swallows anything else / never explodes anything after the planet
    assert.equal(audio.swallowCalls, 1);
  }
  assert.equal(game.rift, null, 'tear sealed and disappeared');
  // run a few more updates to make sure nothing else happens
  for (let i = 0; i < 30; i++) game.update(DT, CTX);
  assert.equal(game.rift, null, 'stays gone');
  assert.equal(audio.swallowCalls, 1);
  assert.equal(game.score, PLANET_SCORE, 'no extra score after the rift closes');
  assert.equal(game.destroyed, 1);
  assert.equal(audio.explosions, 0);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  // unrelated planet + ship untouched
  assert.equal(game.planets.includes(B), true);
  assert.equal(B.hp, PLANET_HP);
  assert.ok(near(B.x, bBefore.x, 1e-9) && near(B.z, bBefore.z, 1e-9) && B.y === bBefore.y, 'other planet untouched');
  assert.equal(game.ships.includes(ship), true, 'unrelated ship untouched');
  assert.equal(game.shipsDestroyed, 0);
  // reset clears active rifts
  game.reset();
  game.setStars([]);
  const C = addPlanet(game, 0, 1.6, -1.9, 0.22);
  game.setWeapon('rift');
  game.fire(RAY, 'test');
  for (let i = 0; i < 60 && !game.rift; i++) game.update(DT, CTX);
  assert.ok(game.rift, 'rift active before reset');
  game.reset();
  assert.equal(game.rift, null, 'reset clears the rift');
  assert.equal(game.projectiles.riftBolts.length, 0, 'reset clears rift bolts');
  assert.ok(C);

  // three shots per crystal: ammo 3 → 2 → 1 → third shot reverts to blaster
  game.reset();
  game.setStars([]);
  game.setWeapon('rift');
  assert.equal(game.weapon.ammo, 3, 'three rift shots');
  assert.equal(game.fire(RAY, 'test').weapon, 'rift');
  assert.equal(game.weapon.type, 'rift');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.fire(RAY, 'test').weapon, 'rift');
  assert.equal(game.weapon.type, 'rift');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.fire(RAY, 'test').weapon, 'rift');
  assert.equal(game.weapon.type, 'blaster', 'after 3 rift shots reverts to blaster');
  assert.equal(game.weapon.ammo, Infinity);
});

test('Rift swallows spaceships too (shrink-to-zero shipModelMatrix, +150, no debris/explosion); misses still tear space open harmlessly', () => {
  const { game, audio, debris, explosions } = makeGame(223);
  game.reset();
  game.setStars([]);
  const ship = addShip(game, 0, 1.6, -1.5);
  game.setWeapon('rift');
  game.fire(RAY, 'test');
  const bolt = game.projectiles.riftBolts[0];
  assert.ok(bolt);
  // bolt hits the ship → tear opens targeting it
  for (let i = 0; i < 60 && !game.rift; i++) game.update(DT, CTX);
  assert.ok(game.rift && game.rift.target === ship && game.rift.targetKind === 'ship', 'spaceship targeted by the tear');
  assert.equal(ship.riftSucking, true);
  assert.equal(ship.riftScale, 1);
  const startShip = { x: ship.x, y: ship.y, z: ship.z };
  const fullScale = Math.hypot(shipModelMatrix(ship)[0], shipModelMatrix(ship)[1], shipModelMatrix(ship)[2]);
  let minScale = 1, prevScale = 1, prevDist = Infinity, checkMatrix = false, scaleChecked = false;
  let gone = false;
  for (let i = 0; i < 300; i++) {
    game.update(DT, CTX);
    if (!game.ships.includes(ship)) { gone = true; break; }
    if (game.rift && game.rift.target === ship) {
      const sc = ship.riftScale;
      assert.ok(sc <= prevScale + 1e-12 && sc >= 0, 'ship size animates monotonically to zero');
      prevScale = sc;
      minScale = Math.min(minScale, sc);
      const dist = Math.hypot(ship.x - game.rift.x, ship.y - game.rift.y, ship.z - game.rift.z);
      assert.ok(dist <= prevDist + 1e-9, 'ship pulled monotonically into the tear');
      prevDist = dist;
      if (!scaleChecked && sc < 0.85 && sc > 0.1) {
        checkMatrix = true;
        const m = shipModelMatrix(ship);
        const basis = Math.hypot(m[0], m[1], m[2]);
        assert.ok(Math.abs(basis - fullScale * sc) < 1e-5, `shipModelMatrix scales by riftScale (${basis.toFixed(3)} vs ${(fullScale * sc).toFixed(3)})`);
        scaleChecked = true;
      }
    }
  }
  assert.equal(checkMatrix && scaleChecked, true, 'ship render matrix shrinks with riftScale');
  assert.ok(minScale < 0.5, 'ship visibly shrank before vanishing');
  assert.equal(gone, true, 'ship deleted at size zero');
  assert.equal(game.ships.includes(ship), false);
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, SHIP_SCORE, '+150 for the swallowed ship');
  assert.equal(debris.shipCalls.length, 0, 'NO blocky ship debris — it did not explode');
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0, 'no fireball');
  assert.equal(audio.explosions, 0, 'no explosion sound');
  assert.equal(audio.swallowCalls, 1, 'rift swallow sound');
  assert.ok(game.rift && game.rift.swallowed && game.rift.target === null, 'tear remains open after swallowing the ship');
  assert.ok(near(prevDist, 0, 1e-6) || !game.rift.target, 'ship reached the tear center');
  assert.ok(startShip.z < -1.0);
  // let the tear finish
  for (let i = 0; i < 500 && game.rift; i++) game.update(DT, CTX);
  assert.equal(game.rift, null, 'tear sealed after ~3.15 s');

  // miss (no target): still tears a hole in space at max range, harmless
  game.reset();
  game.setStars([]);
  const far = addPlanet(game, 2.3, 1.9, -2.0, 0.2);
  game.setWeapon('rift');
  game.fire(RAY, 'test');
  for (let i = 0; i < 80 && !game.rift; i++) game.update(DT, CTX);
  assert.ok(game.rift, 'missed bolt still opens a rift');
  const r = game.rift;
  assert.equal(r.target, null);
  assert.equal(r.targetKind, null);
  assert.ok(near(r.x, 0, 1e-5) && near(r.y, 1.6, 1e-5) && near(r.z, 0.06 - RIFT_BOLT_RANGE, 1e-4), 'tear opened at max range ahead of the player');
  let maxOpen = 0, t = 0, nullAt = null;
  const startAge = r.age;
  for (let i = 0; i < 600 && game.rift; i++) {
    game.update(DT, CTX);
    t += DT;
    if (game.rift) maxOpen = Math.max(maxOpen, game.rift.open);
    else nullAt = startAge + t;
  }
  assert.equal(game.rift, null, 'missed tear seals and disappears');
  assert.ok(maxOpen > 0.999, 'missed tear opens fully');
  assert.ok(nullAt !== null && Math.abs(nullAt - RIFT_DURATION) < 0.05, `tear lasted ~3.15 s (${nullAt.toFixed(2)} s)`);
  assert.equal(far.hp, PLANET_HP, 'off-line planet untouched');
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(audio.swallowCalls, 1, 'no extra swallow for the missed tear');
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);

  // aimed at the floor: tear opens on the floor, harmless, no target
  game.reset();
  game.setStars([]);
  game.setWeapon('rift');
  game.fire({ origin: HEAD.slice(), dir: [0, -1, 0] }, 'test');
  for (let i = 0; i < 60 && !game.rift; i++) game.update(DT, CTX);
  assert.ok(game.rift, 'floor tear opened');
  assert.equal(game.rift.target, null);
  assert.ok(game.rift.y >= 0.03 && game.rift.y <= 0.08, `tear just above floor (y=${game.rift.y.toFixed(3)})`);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  // reset mid-suck clears the rift and restores nothing lingering
  game.reset();
  game.setStars([]);
  const D = addPlanet(game, 0, 1.6, -1.9, 0.22);
  game.setWeapon('rift');
  game.fire(RAY, 'test');
  for (let i = 0; i < 120 && !(game.rift && game.rift.target); i++) game.update(DT, CTX);
  for (let i = 0; i < 20; i++) game.update(DT, CTX);
  assert.ok(D.suckScale < 1 && D.suckScale > 0, 'planet mid-shrink before reset');
  game.reset();
  assert.equal(game.rift, null, 'reset clears the active rift');
  assert.equal(game.planets.length, 0);
});

test('if a target vanishes mid-suck the tear stays open without swallowing it (no score); a new rift releases an old half-sucked target', () => {
  const { game, audio, debris, explosions } = makeGame(227);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.9, 0.22);
  game.setWeapon('rift');
  game.fire(RAY, 'test');
  for (let i = 0; i < 120 && !(game.rift && game.rift.target); i++) game.update(DT, CTX);
  assert.ok(game.rift && game.rift.target === A);
  for (let i = 0; i < 20; i++) game.update(DT, CTX);
  assert.ok(A.suckScale < 1, 'suck in progress');
  // something else removes the planet mid-suck
  game.removePlanet(A);
  game.update(DT, CTX);
  assert.equal(game.rift.target, null, 'rift drops the missing target');
  assert.equal(game.rift.targetKind, null);
  assert.ok(game.rift, 'tear still open');
  assert.equal(game.score, 0, 'no score for a target that vanished elsewhere');
  assert.equal(game.destroyed, 0);
  assert.equal(audio.swallowCalls, 0, 'no swallow event for the vanished target');
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);

  // replacing a rift releases the old target (scale restored) so only the new target gets swallowed
  game.reset();
  game.setStars([]);
  const P1 = addPlanet(game, 0, 1.6, -1.9, 0.22);
  const P2 = addPlanet(game, 1.4, 1.6, -1.9, 0.2);
  game.setWeapon('rift');
  game.fire(RAY, 'test');
  for (let i = 0; i < 120 && !(game.rift && game.rift.target); i++) game.update(DT, CTX);
  for (let i = 0; i < 24; i++) game.update(DT, CTX);
  const partial = P1.suckScale;
  assert.ok(partial < 1 && partial > 0, 'first planet partially shrunk');
  // open a second rift directly on P2 while P1 is still being sucked
  const before = { x: P1.x, y: P1.y, z: P1.z };
  const r2 = game.openRiftAt([P2.x, P2.y + 0.2, P2.z + 0.16], P2, 'planet', { ox: HEAD[0], oy: HEAD[1], oz: HEAD[2] - 0.34, seed: 3.3 });
  assert.equal(game.rift, r2, 'new rift active');
  assert.equal(P1.riftSucking, false, 'old target released');
  assert.equal(P1.suckScale, 1, 'old target size restored');
  assert.ok(near(P1.x, before.x, 1e-9) && near(P1.z, before.z, 1e-9));
  assert.equal(game.planets.includes(P1), true);
  assert.equal(P2.riftSucking, true, 'new target grabbed');
  // only P2 gets swallowed (+100), P1 survives
  for (let i = 0; i < 200 && game.rift && game.rift.target; i++) game.update(DT, CTX);
  assert.equal(game.planets.includes(P2), false, 'second target swallowed');
  assert.equal(game.planets.includes(P1), true, 'released target survives');
  assert.equal(game.score, PLANET_SCORE, 'only the swallowed planet scored');
  assert.equal(game.destroyed, 1);
  assert.equal(audio.swallowCalls, 1);
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
});

// ------------------------------------------------------------- audio --------
test('AudioFx.rift (fabric-rip launch) and AudioFx.riftSwallow (deep vacuum drop) synthesize safely', () => {
  const fx = new AudioFx();
  assert.equal(fx.rift(), undefined, 'safe no-op without an audio context');
  assert.equal(fx.riftSwallow(), undefined, 'safe no-op without an audio context');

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

  fx.rift();
  assert.equal(started.filter((k) => k === 'osc').length, 2, 'detuned warp oscillators');
  assert.equal(started.filter((k) => k === 'noise').length, 1, 'fabric-rip whoosh noise');
  started.length = 0;
  fx.riftSwallow();
  assert.equal(started.filter((k) => k === 'osc').length, 1, 'deep vacuum sub drop');
  assert.equal(started.filter((k) => k === 'noise').length, 1, 'swirling gulp noise');
  started.length = 0;
  fx.muted = true;
  fx.rift();
  fx.riftSwallow();
  assert.equal(started.length, 0, 'muted = silent');
});

// -------------------------------------------------------------- wiring ------
test('scene draws the camera-facing black-and-purple tear + bolts, shrinks planets/ships, main passes both; landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('RIFT_SIZE') && scene.includes('RIFT_VS') && scene.includes('RIFT_FS'), 'rift constants + shaders imported');
  assert.ok(scene.includes('const size = RIFT_SIZE * (0.72 + 0.28 * rift.open) * pulse;'), 'tear billboard uses the doubled RIFT_SIZE');
  assert.ok(scene.includes("createProgram(gl, RIFT_VS, RIFT_FS, 'rift-tear')"), 'rift program compiled');
  assert.ok(scene.includes('this.riftQuadVao') && scene.includes('this.riftProg') && scene.includes('rift,' ) && scene.includes('riftBolts,'), 'rift quad VAO + renderView params');
  assert.ok(scene.includes("rp.u('uCenter')") && scene.includes("rp.u('uRight')") && scene.includes("rp.u('uUp')") && scene.includes("rp.u('uSize')") && scene.includes("rp.u('uOpen')") && scene.includes("rp.u('uSeed')"), 'rift billboard uniforms');
  assert.ok(scene.includes('(rift.seed || 0)') && scene.includes('riftBolts && riftBolts.length > 0'), 'draws big tear + flying bolt rips');
  assert.ok(scene.includes('planet.suckScale ?? 1'), 'planets shrink with suckScale in planetModel');
  const shipsSrc = read('src/ships.js');
  assert.ok(shipsSrc.includes('ship.riftScale ?? 1'), 'ships shrink with riftScale in shipModelMatrix');
  const main = read('src/main.js');
  assert.equal(main.split('rift: game.rift').length - 1, 2, 'both views receive rift');
  assert.equal(main.split('riftBolts: game.projectiles.riftBolts').length - 1, 2, 'both views receive riftBolts');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'rift') return this.fireRift("), 'fire dispatch');
  assert.ok(game.includes('fireRift(') && game.includes('openRiftAt(') && game.includes('releaseRiftTarget(') && game.includes('updateRift('), 'game methods');
  assert.ok(game.includes('onRiftBoltHit') && game.includes('onRiftBoltOpen') && game.includes('this.updateRift(dt)'), 'callbacks + per-frame update wired');
  assert.ok(game.includes('if (planet.riftSucking || planet.spinActive || planet.ascending) return false;') && game.includes('if (p.riftSucking || p.spinActive || p.ascending) continue;') && game.includes('if (s.riftSucking || s.spinActive) continue;'), 'sucked targets cannot be exploded/targeted with blasters');
  assert.ok(game.includes('this.removePlanet(t);') && !game.includes('destroyPlanet(t,'), 'rift deletes without destroyPlanet (no explosion)');
  const proj = read('src/projectiles.js');
  assert.ok(proj.includes('spawnRiftBolt(') && proj.includes('updateRiftBolts(') && proj.includes('this.riftBolts'), 'projectile system');
  const audio = read('src/audio.js');
  assert.ok(audio.includes('rift()') && audio.includes('riftSwallow()') && audio.includes("rift: 'audio/voice/rift.wav'"));
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('RIFT_VS') && shaderCheck.includes('RIFT_FS') && shaderCheck.includes("check('rift-tear'"));
  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(/Rift that tears a jagged black-and-purple hole in space/.test(html) && /swallows planets and spaceships into its shrinking void/.test(html), 'landing copy describes Rift');
  assert.ok(/space-swallowing Rift/.test(html), 'feature card mentions Rift');
  const readme = read('README.md');
  assert.ok(readme.includes('**Rift**') && readme.includes('RIFT_VS') && readme.includes('black-and-purple') && readme.includes('RIFT_SIZE = 1.24') && readme.includes('twice as big') && readme.includes('3 shots (3 ammo)'), 'README documents the twice-as-big 3-shot Rift');
  assert.ok(read('package.json').includes('node tests/rift.test.mjs'), 'test script runs the Rift tests');
});

console.log(`\n${passed} Rift tests passed.`);
