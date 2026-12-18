// "Come Over Here" weapon tests: `node tests/comeoverhere.test.mjs`
// Scorpion-style spear on a metal chain: shoots out, grabs a planet/spaceship,
// reels it smoothly toward the player and then the grabbed object explodes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP, PLANET_SCORE } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { ProjectileSystem } from '../src/projectiles.js';
import { SHIP_SCORE } from '../src/ships.js';
import {
  COMEOVERHERE_COLOR,
  COMEOVERHERE_SPEED,
  COMEOVERHERE_RETRACT_SPEED,
  COMEOVERHERE_MAX_RANGE,
  COMEOVERHERE_RADIUS,
  COMEOVERHERE_ANCHOR_OFFSET,
  COMEOVERHERE_CAPTURE_DIST,
  COMEOVERHERE_PULL_TIME,
  COMEOVERHERE_MAX,
  COMEOVERHERE_LINK_SPACING,
  comeOverHerePullEase,
} from '../src/comeoverhere.js';
import { buildChainLink, buildSpearHead } from '../src/geometry.js';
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
    cohLaunches: 0, cohGrabs: 0, hits: 0, shoots: 0, explosions: 0, pickups: 0,
    comeoverhere() { this.cohLaunches++; },
    comeoverhereGrab() { this.cohGrabs++; },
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
test('Come Over Here is a 3-ammo Scorpion-yellow spear-chain weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.comeoverhere;
  assert.ok(def, 'WEAPONS.comeoverhere exists');
  assert.equal(def.name, 'Come Over Here');
  assert.equal(def.ammo, 3, 'three spear-chains per crystal');
  assert.equal(def.cooldown, 1.5);
  assert.equal(def.speed, COMEOVERHERE_SPEED);
  assert.equal(def.maxRange, COMEOVERHERE_MAX_RANGE);
  assert.equal(def.radius, COMEOVERHERE_RADIUS);
  assert.equal(def.pullTime, COMEOVERHERE_PULL_TIME);
  assert.equal(COMEOVERHERE_SPEED, 16.0);
  assert.equal(COMEOVERHERE_RETRACT_SPEED, 22.0);
  assert.equal(COMEOVERHERE_MAX_RANGE, 4.2);
  assert.equal(COMEOVERHERE_RADIUS, 0.16);
  assert.equal(COMEOVERHERE_ANCHOR_OFFSET, 0.22);
  assert.equal(COMEOVERHERE_CAPTURE_DIST, 0.55);
  assert.equal(COMEOVERHERE_PULL_TIME, 0.7);
  assert.ok(COMEOVERHERE_LINK_SPACING > 0.03 && COMEOVERHERE_LINK_SPACING < 0.09, 'chain link spacing');
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], COMEOVERHERE_COLOR[i], `crystal colour component ${i}`);
  assert.ok(COMEOVERHERE_COLOR[0] > 0.9 && COMEOVERHERE_COLOR[1] > 0.7 && COMEOVERHERE_COLOR[2] < 0.2, 'Scorpion yellow crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'comeoverhere') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Come Over Here colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('comeoverhere') > order.indexOf('roodooken'), 'Come Over Here comes after Roodooken');
  assert.ok(order.indexOf('comeoverhere') < order.indexOf('wind'), 'Come Over Here comes before Wind');
  assert.ok(order.indexOf('wind') < order.indexOf('annihilator'), 'Wind comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('comeoverhere'), 'Come Over Here crystal can spawn');
  assert.ok(types.includes('wind'), 'Wind crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  for (let i = 0; i < 7800; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/7800)`);
  for (const k of ['comeoverhere', 'wind']) {
    assert.ok(Math.abs(picks[k] / 7800 - 1 / 155) < 0.02, `${k} pick rate ~1/155 (${picks[k]}/7800)`);
  }

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'comeoverhere' && guard < 150);
  assert.equal(game.weapon.type, 'comeoverhere', 'cycleWeapon reaches Come Over Here');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'wind', 'next weapon is Wind');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'rift', 'next weapon after Wind is Rift');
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

  assert.equal(VOICE_LINES.comeoverhere, 'audio/voice/comeoverhere.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.comeoverhere)), 'comeoverhere.wav voice line exists');
  assert.ok(VOICE_LINES.comeoverhere === 'audio/voice/comeoverhere.wav');
  assert.equal(typeof AudioFx.prototype.comeoverhere, 'function', 'AudioFx.comeoverhere() exists');
  assert.equal(typeof AudioFx.prototype.comeoverhereGrab, 'function', 'AudioFx.comeoverhereGrab() exists');
});

// ---------------------------------------------------- pull helper + meshes ---
test('pull ease is a smooth ease-in-out; chain-link and spear-head meshes are valid metallic geometry', () => {
  assert.equal(comeOverHerePullEase(-1), 0);
  assert.equal(comeOverHerePullEase(0), 0);
  assert.equal(comeOverHerePullEase(0.5), 0.5);
  assert.equal(comeOverHerePullEase(1), 1);
  assert.equal(comeOverHerePullEase(2), 1);
  assert.ok(comeOverHerePullEase(0.25) < 0.25, 'eases in slowly');
  assert.ok(comeOverHerePullEase(0.75) > 0.75, 'eases out smoothly');
  let prev = 0;
  for (let t = 0.02; t <= 1.0001; t += 0.02) {
    const e = comeOverHerePullEase(t);
    assert.ok(e >= prev - 1e-12 && e <= 1, 'monotonic');
    prev = e;
  }

  // chain link: oval torus in local XY plane
  const link = buildChainLink();
  assert.ok(link.count > 500 && link.count % 3 === 0, `chain link triangles (${link.count / 3})`);
  assert.equal(link.positions.length, link.count * 3);
  assert.equal(link.normals.length, link.count * 3);
  let lminX = Infinity, lmaxX = -Infinity, lminY = Infinity, lmaxY = -Infinity, lminZ = Infinity, lmaxZ = -Infinity;
  for (let i = 0; i < link.count; i++) {
    const x = link.positions[i * 3], y = link.positions[i * 3 + 1], z = link.positions[i * 3 + 2];
    assert.ok(Number.isFinite(x + y + z));
    lminX = Math.min(lminX, x); lmaxX = Math.max(lmaxX, x);
    lminY = Math.min(lminY, y); lmaxY = Math.max(lmaxY, y);
    lminZ = Math.min(lminZ, z); lmaxZ = Math.max(lmaxZ, z);
    const nl = Math.hypot(link.normals[i * 3], link.normals[i * 3 + 1], link.normals[i * 3 + 2]);
    assert.ok(Math.abs(nl - 1) < 1e-3, `unit chain-link normal (${nl})`);
  }
  assert.ok(lmaxX - lminX > 0.09 && lmaxX - lminX < 0.13, `link outer length ~0.11 (${(lmaxX - lminX).toFixed(3)})`);
  assert.ok(lmaxY - lminY > 0.055 && lmaxY - lminY < 0.085, `link height ~0.07 (${(lmaxY - lminY).toFixed(3)})`);
  assert.ok(lmaxZ - lminZ > 0.01 && lmaxZ - lminZ < 0.03, `tube thickness ~0.018 (${(lmaxZ - lminZ).toFixed(3)})`);

  // spear head: faceted steel blade along -Z with socket collar + side barbs
  const head = buildSpearHead();
  assert.ok(head.count >= 60 && head.count % 3 === 0, `spearhead triangles (${head.count / 3})`);
  assert.equal(head.positions.length, head.count * 3);
  assert.equal(head.normals.length, head.count * 3);
  let hminX = Infinity, hmaxX = -Infinity, hminZ = Infinity, hmaxZ = -Infinity;
  for (let i = 0; i < head.count; i++) {
    const x = head.positions[i * 3], y = head.positions[i * 3 + 1], z = head.positions[i * 3 + 2];
    assert.ok(Number.isFinite(x + y + z));
    hminX = Math.min(hminX, x); hmaxX = Math.max(hmaxX, x);
    hminZ = Math.min(hminZ, z); hmaxZ = Math.max(hmaxZ, z);
    const nl = Math.hypot(head.normals[i * 3], head.normals[i * 3 + 1], head.normals[i * 3 + 2]);
    assert.ok(Math.abs(nl - 1) < 1e-3, `unit spear-head normal (${nl})`);
  }
  assert.ok(near(hminZ, -0.22, 1e-6), 'spear tip at local z=-0.22');
  assert.ok(hmaxZ > 0.06 && hmaxZ < 0.09, 'socket collar ends around z=+0.078');
  assert.ok(hmaxX > 0.08 && hmaxX < 0.1 && near(hminX, -hmaxX, 1e-6), 'barbs extend ±0.088 on both sides');
});

// ---------------------------------------------------------- projectile ------
test('ProjectileSystem chain extends, grabs, reels the target in and reports impact; misses retract; ships grabbed too', () => {
  // 1) miss: extend to max range then retract to the anchor
  const ps = new ProjectileSystem({ rng: createRng(21) });
  const anchor = [0, 1.6, 0.2];
  const s = ps.spawnComeOverHereSpear(anchor[0], anchor[1], anchor[2], [0, 0, -1]);
  assert.equal(s.kind, 'comeoverhere');
  assert.equal(s.phase, 'extending');
  const seenPhases = new Set();
  let maxD = 0, misses = 0, grabs = 0;
  for (let i = 0; i < 200 && ps.comeOverHereSpears.length > 0; i++) {
    ps.update(DT, {
      planets: [], powerups: [], ships: [], roomMap: null, floorY: 0,
      onComeOverHereMiss: () => { misses++; },
      onComeOverHereGrab: () => { grabs++; },
    });
    if (s.phase !== 'pulling') seenPhases.add(s.phase);
    maxD = Math.max(maxD, s.distance);
  }
  assert.equal(misses, 1, 'onComeOverHereMiss once');
  assert.equal(grabs, 0);
  assert.equal(ps.comeOverHereSpears.length, 0, 'retracted chain removed');
  assert.ok(seenPhases.has('extending') && seenPhases.has('retracting'), 'extended then retracted');
  assert.ok(near(maxD, COMEOVERHERE_MAX_RANGE, 1e-6), 'reached max range 4.2 m');
  const expectedMissTime = COMEOVERHERE_MAX_RANGE / COMEOVERHERE_SPEED + COMEOVERHERE_MAX_RANGE / COMEOVERHERE_RETRACT_SPEED;
  assert.ok(expectedMissTime > 0.4 && expectedMissTime < 0.55);

  // 2) grabs a planet, pulls it smoothly to the capture point, then reports impact
  const ps2 = new ProjectileSystem({ rng: createRng(22) });
  const P = { x: 0, y: 1.6, z: -1.8, boundR: 0.22, radius: 0.22, hp: 3 };
  const events = [];
  const s2 = ps2.spawnComeOverHereSpear(anchor[0], anchor[1], anchor[2], [0, 0, -1]);
  let grabAt = -1, impactAt = -1;
  const pullZ = [];
  for (let i = 0; i < 300 && ps2.comeOverHereSpears.length > 0; i++) {
    ps2.update(DT, {
      planets: [P], powerups: [], ships: [], roomMap: null, floorY: 0,
      onComeOverHereGrab: (spear, target, kind, hp) => { events.push({ type: 'grab', spear, target, kind, hp }); grabAt = i; },
      onComeOverHereImpact: (spear, target, kind) => { events.push({ type: 'impact', spear, target, kind }); impactAt = i; },
      onComeOverHereMiss: () => events.push({ type: 'miss' }),
    });
    if (s2.phase === 'pulling' && i < (impactAt < 0 ? Infinity : impactAt)) pullZ.push(P.z);
  }
  assert.equal(events.length, 2, 'grab then impact');
  assert.equal(events[0].type, 'grab');
  assert.equal(events[0].target, P);
  assert.equal(events[0].kind, 'planet');
  assert.ok(events[0].hp[2] > -1.5 && events[0].hp[2] < -1.35, `grab point at near surface (z=${events[0].hp[2].toFixed(3)})`);
  assert.equal(events[1].type, 'impact');
  assert.equal(events[1].target, P);
  assert.equal(events[1].kind, 'planet');
  // pulled toward anchor to capture distance 0.55 along the origin→target line
  const expectedEndZ = anchor[2] - COMEOVERHERE_CAPTURE_DIST;
  assert.ok(near(P.z, expectedEndZ, 1e-5), `planet reeled in to capture point z=${expectedEndZ}`);
  assert.ok(near(P.x, anchor[0], 1e-9) && near(P.y, anchor[1], 1e-9));
  assert.ok(P.z > -1.8, 'moved toward player');
  assert.ok(pullZ.length >= 1, 'pull animation frames recorded');
  // monotonic inward pull and smooth timing (about 0.7 s)
  let prevZ = -1.8;
  for (const z of pullZ) {
    assert.ok(z >= prevZ - 1e-9, 'reeled monotonically toward the player');
    prevZ = z;
  }
  const pullDuration = (impactAt - grabAt) * DT;
  assert.ok(Math.abs(pullDuration - COMEOVERHERE_PULL_TIME) < 0.035, `pull lasted ~0.7 s (${pullDuration.toFixed(3)} s)`);
  assert.equal(ps2.comeOverHereSpears.length, 0, 'chain removed after impact');
  assert.equal(P.hp, 3, 'ProjectileSystem itself does not damage the planet');
  // chain tip pins to the target surface facing the player while pulling
  assert.ok(s2.phase === 'pulling');

  // 3) grabs a spaceship
  const ps3 = new ProjectileSystem({ rng: createRng(23) });
  const ship = { x: 0, y: 1.6, z: -1.5, boundR: 0.3 };
  const ev3 = [];
  ps3.spawnComeOverHereSpear(anchor[0], anchor[1], anchor[2], [0, 0, -1]);
  for (let i = 0; i < 300 && ps3.comeOverHereSpears.length > 0; i++) {
    ps3.update(DT, {
      planets: [], powerups: [], ships: [ship], roomMap: null, floorY: 0,
      onComeOverHereGrab: (spear, target, kind) => ev3.push({ type: 'grab', target, kind }),
      onComeOverHereImpact: (spear, target, kind) => ev3.push({ type: 'impact', target, kind }),
    });
  }
  assert.equal(ev3.length, 2);
  assert.equal(ev3[0].type, 'grab');
  assert.equal(ev3[0].kind, 'ship');
  assert.equal(ev3[0].target, ship);
  assert.equal(ev3[1].type, 'impact');
  assert.equal(ev3[1].kind, 'ship');
  assert.ok(near(ship.z, anchor[2] - COMEOVERHERE_CAPTURE_DIST, 1e-5), 'ship reeled to capture point');
  assert.equal(ps3.comeOverHereSpears.length, 0);

  // 4) target destroyed mid-pull: chain aborts without an impact callback
  const ps4 = new ProjectileSystem({ rng: createRng(24) });
  const P2 = { x: 0, y: 1.6, z: -1.8, boundR: 0.22, radius: 0.22 };
  let aborted = 0;
  ps4.spawnComeOverHereSpear(anchor[0], anchor[1], anchor[2], [0, 0, -1]);
  const planets4 = [P2];
  for (let i = 0; i < 300 && ps4.comeOverHereSpears.length > 0; i++) {
    ps4.update(DT, {
      planets: planets4, powerups: [], ships: [], roomMap: null, floorY: 0,
      onComeOverHereImpact: () => { aborted++; },
    });
    if (ps4.comeOverHereSpears[0] && ps4.comeOverHereSpears[0].phase === 'pulling' && i > 20) planets4.length = 0;
  }
  assert.equal(aborted, 0, 'no impact when target vanished');
  assert.equal(ps4.comeOverHereSpears.length, 0, 'chain aborted and removed');

  // 5) pool cap + clear
  for (let i = 0; i < 10; i++) ps.spawnComeOverHereSpear(anchor[0], anchor[1], anchor[2], [0, 0, -1]);
  assert.equal(ps.comeOverHereSpears.length, COMEOVERHERE_MAX, `pool capped at ${COMEOVERHERE_MAX}`);
  ps.clear();
  assert.equal(ps.comeOverHereSpears.length, 0, 'clear() empties spear-chains');
});

// ---------------------------------------------------------- full game -------
test('firing Come Over Here: chain shoots out, grabs a planet, reels it in to the player over ~0.7 s, then it explodes (+100, debris, fireball)', () => {
  const { game, effects, audio, debris, explosions } = makeGame(201);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.9, 0.22);
  const B = addPlanet(game, 1.9, 1.7, -2.7, 0.22); // not on the chain line
  // pre-existing Cupid love / Roodooken push / knockback must be overridden by the chain
  A.cupid = { partnerId: B.id, state: 'moving', arrived: false, heartSelf: 0, heartPartner: 0, dirX: 1, dirY: 0, dirZ: 0 };
  // (a slow push that has not moved the planet yet — it must be cancelled by the chain grab)
  A.roodookenPushes = [{ dx: 1, dy: 0, dz: 0, distance: 0.5, applied: 0.5, elapsed: 0, duration: 5 }];
  A.vx = 2.5; A.vy = 0.5; A.vz = -1;
  game.setWeapon('comeoverhere');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'comeoverhere');
  assert.equal(info.name, 'Come Over Here');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 3);

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'comeoverhere');
  assert.equal(audio.cohLaunches, 1, 'chain rattle + spear zip sound');
  assert.equal(audio.shoots, 0, 'not the blaster');
  assert.equal(game.weapon.type, 'comeoverhere', 'two more spear-chains left after the first');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.projectiles.comeOverHereSpears.length, 1, 'spear-chain in flight');
  const spear = game.projectiles.comeOverHereSpears[0];
  assert.ok(near(spear.ox, HEAD[0]) && near(spear.oy, HEAD[1]) && near(spear.oz, HEAD[2] - COMEOVERHERE_ANCHOR_OFFSET), 'chain anchor 22 cm ahead of the player');
  assert.equal(spear.phase, 'extending');
  assert.equal(spear.target, null);
  assert.equal(A.hp, PLANET_HP);
  assert.equal(A.cupid.partnerId, B.id, 'still in love before the chain arrives');

  // extend until the spear grabs A
  let extendFrames = 0, sawExtending = false;
  for (let i = 0; i < 100 && spear.phase !== 'pulling'; i++) {
    game.update(DT, CTX);
    extendFrames++;
    if (spear.phase === 'extending') sawExtending = true;
  }
  assert.ok(sawExtending, 'chain extended outward');
  assert.equal(spear.phase, 'pulling', 'spear grabbed the planet');
  assert.equal(spear.target, A);
  assert.equal(spear.targetKind, 'planet');
  assert.ok(extendFrames >= 10 && extendFrames <= 16, `hit in ~0.11 s (${extendFrames} frames)`);
  assert.equal(audio.cohGrabs, 1, 'chain clank grab sound');
  assert.ok(effects.particles.length > 0, 'grab spark burst');
  assert.equal(A.cupid, null, 'chain grab overrides Cupid love');
  assert.equal(A.roodookenPushes.length, 0, 'chain grab clears pending Roodooken pushes');
  assert.equal(A.vx, 0); assert.equal(A.vy, 0); assert.equal(A.vz, 0);
  assert.ok(A.z < -1.8 && A.x < 0.3, 'planet still near its starting position on the grab frame');
  assert.equal(game.planets.includes(A), true);
  assert.equal(game.score, 0);

  // reel-in animation: planet slides smoothly toward the player and explodes at the capture point
  const startZ = A.z;
  const grabPos = [A.x, A.y, A.z];
  const glen = Math.hypot(grabPos[0] - spear.ox, grabPos[1] - spear.oy, grabPos[2] - spear.oz);
  const gdir = [(grabPos[0] - spear.ox) / glen, (grabPos[1] - spear.oy) / glen, (grabPos[2] - spear.oz) / glen];
  const expectedEnd = [spear.ox + gdir[0] * COMEOVERHERE_CAPTURE_DIST, spear.oy + gdir[1] * COMEOVERHERE_CAPTURE_DIST, spear.oz + gdir[2] * COMEOVERHERE_CAPTURE_DIST];
  let pullFrames = 0, prevZ = A.z, maxStep = 0;
  const zTrail = [];
  for (let i = 0; i < 300 && game.projectiles.comeOverHereSpears.length > 0; i++) {
    game.update(DT, CTX);
    pullFrames++;
    const q = game.projectiles.comeOverHereSpears[0];
    if (q) {
      zTrail.push(A.z);
      assert.ok(A.z >= prevZ - 1e-9, 'reeled monotonically toward the player');
      maxStep = Math.max(maxStep, A.z - prevZ);
      prevZ = A.z;
      assert.ok(q.z > A.z - 1e-9, 'chain tip stays pinned to the player-facing surface of the target');
    }
  }
  assert.equal(game.projectiles.comeOverHereSpears.length, 0, 'chain removed after the impact');
  assert.ok(Math.abs(pullFrames * DT - COMEOVERHERE_PULL_TIME) < 0.05, `reel-in took ~0.7 s (${(pullFrames * DT).toFixed(3)} s, ${pullFrames} frames)`);
  assert.ok(zTrail.length > 20, 'many reel-in animation frames');
  assert.ok(maxStep < 0.12, `smooth pull, no teleporting (max step ${maxStep.toFixed(3)} m)`);
  assert.ok(near(A.z, expectedEnd[2], 1e-5), `planet reached the capture point z=${expectedEnd[2].toFixed(3)} (got ${A.z.toFixed(3)})`);
  assert.ok(A.z > startZ + 1.0, 'dragged well over 1 m toward the player');
  // explosion at the capture point near the player
  assert.equal(game.planets.includes(A), false, 'planet exploded at the player');
  assert.equal(game.destroyed, 1);
  assert.equal(game.score, PLANET_SCORE, '+100 for the pulled-in planet');
  assert.equal(debris.calls.length, 1, 'Voronoi planet debris spawned');
  assert.equal(explosions.calls.length, 1, 'fireball spawned');
  const impactPos = explosions.calls[0][0];
  assert.ok(near(impactPos[0], expectedEnd[0], 1e-5) && near(impactPos[1], expectedEnd[1], 1e-5) && near(impactPos[2], expectedEnd[2], 1e-5), 'explosion happened at the reeled-in position');
  assert.equal(audio.explosions, 1, 'explosion sound plays');
  assert.equal(audio.cohGrabs, 1, 'only one grab');
  assert.equal(audio.hits, 0, 'no miss tick');
  // untouched other planet
  assert.equal(game.planets.includes(B), true);
  assert.equal(B.hp, PLANET_HP);
  assert.ok(near(B.x, 1.9, 1e-9) && near(B.z, -2.7, 1e-9), 'other planet unaffected');
  assert.equal(game.planets.length, 1);
  assert.ok(extendFrames > 0);

  // reset clears in-flight spear-chains
  game.reset();
  game.setStars([]);
  game.setWeapon('comeoverhere');
  game.fire(RAY, 'test');
  assert.equal(game.projectiles.comeOverHereSpears.length, 1);
  game.reset();
  assert.equal(game.projectiles.comeOverHereSpears.length, 0, 'reset clears spear-chains');

  // three spear-chains per crystal: ammo 3 → 2 → 1 → third shot reverts to blaster
  game.reset();
  game.setStars([]);
  game.setWeapon('comeoverhere');
  assert.equal(game.weapon.ammo, 3, 'three spear-chains');
  assert.equal(game.fire(RAY, 'test').weapon, 'comeoverhere');
  assert.equal(game.weapon.type, 'comeoverhere');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.fire(RAY, 'test').weapon, 'comeoverhere');
  assert.equal(game.weapon.type, 'comeoverhere');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.fire(RAY, 'test').weapon, 'comeoverhere');
  assert.equal(game.weapon.type, 'blaster', 'after 3 spear-chains reverts to blaster');
  assert.equal(game.weapon.ammo, Infinity);
  assert.equal(game.projectiles.comeOverHereSpears.length, 3, 'three spear-chains in flight');
});

test('Come Over Here grabs spaceships too (reels them in and explodes them) and a miss retracts harmlessly', () => {
  const { game, audio, debris, explosions } = makeGame(205);
  game.reset();
  game.setStars([]);
  const ship = addShip(game, 0, 1.6, -1.5);
  game.setWeapon('comeoverhere');
  game.fire(RAY, 'test');
  const spear = game.projectiles.comeOverHereSpears[0];
  assert.ok(spear);
  // reel the ship in, recording positions
  let grabbed = false, pulledFrames = 0, prevZ = ship.z;
  const shipTrail = [];
  for (let i = 0; i < 400 && game.projectiles.comeOverHereSpears.length > 0; i++) {
    game.update(DT, CTX);
    if (spear.phase === 'pulling') {
      if (!grabbed) { grabbed = true; assert.equal(audio.cohGrabs, 1, 'chain clank on ship grab'); }
      else {
        shipTrail.push(ship.z);
        assert.ok(ship.z >= prevZ - 1e-9, 'ship reeled toward the player');
        prevZ = ship.z;
        pulledFrames++;
      }
    }
  }
  assert.equal(grabbed, true, 'spaceship grabbed');
  assert.ok(pulledFrames > 40, 'ship pull animation ran');
  assert.equal(game.ships.includes(ship), false, 'spaceship exploded at the player');
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.score, SHIP_SCORE, '+150 for the destroyed ship');
  assert.equal(debris.shipCalls.length, 1, 'blocky ship debris spawned');
  assert.ok(audio.explosions >= 1, 'ship explosion sound plays');
  const expectedEndZ = spear.oz - COMEOVERHERE_CAPTURE_DIST;
  assert.ok(shipTrail.length > 0 && near(shipTrail[shipTrail.length - 1], expectedEndZ, 0.05), 'ship pulled to capture point near player');
  assert.equal(game.projectiles.comeOverHereSpears.length, 0);
  assert.equal(audio.hits, 0);

  // miss: no planets or ships on the chain line → extends 4.2 m, retracts, harmless tick
  game.reset();
  game.setStars([]);
  const far = addPlanet(game, 2.2, 1.8, -2.0, 0.2); // off the chain line
  game.setWeapon('comeoverhere');
  game.fire(RAY, 'test');
  const sp = game.projectiles.comeOverHereSpears[0];
  const phases = new Set();
  let maxDist = 0;
  for (let i = 0; i < 300 && game.projectiles.comeOverHereSpears.length > 0; i++) {
    game.update(DT, CTX);
    if (game.projectiles.comeOverHereSpears.length > 0) {
      phases.add(sp.phase);
      maxDist = Math.max(maxDist, sp.distance);
    }
  }
  assert.equal(game.projectiles.comeOverHereSpears.length, 0, 'missed chain retracted and vanished');
  assert.ok(phases.has('extending') && phases.has('retracting'), 'extended then retracted');
  assert.ok(near(maxDist, COMEOVERHERE_MAX_RANGE, 1e-6), 'chain reached 4.2 m');
  assert.equal(audio.cohGrabs, 1, 'no extra grab on the miss');
  assert.equal(audio.hits, 1, 'little metallic retract tick');
  assert.equal(far.hp, PLANET_HP, 'off-line planet untouched');
  assert.equal(game.score, 0, 'miss scores nothing');
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
});

// ------------------------------------------------------------- audio --------
test('AudioFx.comeoverhere (chain zip + rattle) and AudioFx.comeoverhereGrab (chain clank) synthesize safely', () => {
  const fx = new AudioFx();
  assert.equal(fx.comeoverhere(), undefined, 'safe no-op without an audio context');
  assert.equal(fx.comeoverhereGrab(), undefined, 'safe no-op without an audio context');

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

  fx.comeoverhere();
  assert.equal(started.filter((k) => k === 'osc').length, 2, 'metallic twang + thump');
  assert.equal(started.filter((k) => k === 'noise').length, 1, 'chain rattle/whoosh noise');
  started.length = 0;
  fx.comeoverhereGrab();
  assert.equal(started.filter((k) => k === 'osc').length, 2, 'chain clank oscillators');
  assert.equal(started.filter((k) => k === 'noise').length, 1, 'chain clatter noise');
  started.length = 0;
  fx.muted = true;
  fx.comeoverhere();
  fx.comeoverhereGrab();
  assert.equal(started.length, 0, 'muted = silent');
});

// -------------------------------------------------------------- wiring ------
test('scene renders metal chain links + spear head; main passes spears in both views; landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('buildChainLink') && scene.includes('buildSpearHead'), 'chain link + spear head meshes imported');
  assert.ok(scene.includes('COMEOVERHERE_LINK_SPACING'), 'chain link spacing imported');
  assert.ok(scene.includes('this.chainLinkVao') && scene.includes('this.spearHeadVao') && scene.includes('this.chainLinkCount') && scene.includes('this.spearHeadCount'), 'chain + spear VAOs built');
  assert.ok(scene.includes('comeOverHereSpears,') && scene.includes('for (const a of comeOverHereSpears)'), 'renderView draws spear-chains');
  assert.ok(scene.includes('const links = Math.max(1, Math.round(L / COMEOVERHERE_LINK_SPACING))') && scene.includes("(i % 2) * (Math.PI / 2)"), 'alternating rolled chain links along the chain');
  assert.ok(scene.includes("pp.u('uColor'), 0.72, 0.75, 0.8") && scene.includes("pp.u('uColor'), 0.86, 0.88, 0.93"), 'steel colours for chain + spearhead');
  assert.ok(scene.includes('this.powerupProg') && scene.includes('this.envTex'), 'metallic env-mapped material reused for the chain');
  const main = read('src/main.js');
  assert.equal(main.split('comeOverHereSpears: game.projectiles.comeOverHereSpears').length - 1, 2, 'both views receive comeOverHereSpears');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'comeoverhere') return this.fireComeOverHere("), 'fire dispatch');
  assert.ok(game.includes('fireComeOverHere(') && game.includes('onComeOverHereGrab') && game.includes('onComeOverHereImpact') && game.includes('onComeOverHereMiss'), 'game methods + callbacks');
  assert.ok(game.includes('target.cupid = null') && game.includes('target.roodookenPushes.length = 0'), 'chain grab overrides love + pushes');
  assert.ok(game.includes('this.destroyPlanet(target, pos, dir, { fireballSize: 1.35, power: 1.3 })') && game.includes('this.destroyShip(target, pos, dir, { power: 1.3 })'), 'planet/ship explode on impact');
  const proj = read('src/projectiles.js');
  assert.ok(proj.includes('spawnComeOverHereSpear(') && proj.includes('updateComeOverHere(') && proj.includes('this.comeOverHereSpears'), 'projectile system');
  const audio = read('src/audio.js');
  assert.ok(audio.includes('comeoverhere()') && audio.includes('comeoverhereGrab()') && audio.includes("comeoverhere: 'audio/voice/comeoverhere.wav'"));
  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(/Come Over Here spear-chain/.test(html) && /reels planets and spaceships in to explode at your feet/.test(html), 'landing copy describes Come Over Here');
  const readme = read('README.md');
  assert.ok(readme.includes('**Come Over Here**') && readme.includes('COMEOVERHERE'), 'README documents Come Over Here');
  assert.ok(read('package.json').includes('node tests/comeoverhere.test.mjs'), 'test script runs the Come Over Here tests');
});

console.log(`\n${passed} Come Over Here tests passed.`);
