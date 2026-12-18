// Weapon powerup + projectile tests: `node tests/weapons.test.mjs`
import assert from 'node:assert/strict';
import { createRng } from '../src/rng.js';
import {
  Game,
  WEAPONS,
  POWERUP_INTERVAL,
  POWERUP_LIFETIME,
  POWERUP_RADIUS,
  POWERUP_BOUND_RADIUS,
  POWERUP_PLANET_CLEARANCE,
  ANNIHILATOR_SPAWN_PAUSE,
  PLANET_HP,
  MISSILE_DAMAGE,
} from '../src/game.js';
import { ProjectileSystem, segmentSphereT } from '../src/projectiles.js';
import { WAVE_LIFE } from '../src/wave.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

const HEAD = [0, 1.6, 0.4];
const placement = {
  floorY: 0,
  roomMap: null,
  hitCandidates: [],
  bounds: { minX: -1.2, maxX: 1.2, minY: 0.9, maxY: 2.1, minZ: -3.4, maxZ: -1.5 },
  samplePoint: (r) => [r.range(-1.2, 1.2), r.range(0.9, 2.1), r.range(-3.4, -1.5)],
};

function makeGame(seed = 1) {
  const rng = createRng(seed);
  const effects = {
    particles: [],
    beams: [],
    bursts: 0,
    reset() { this.particles.length = 0; this.beams.length = 0; },
    spawnExplosion() {},
    spawnDust() {},
    spawnColorBurst() { this.bursts++; },
    addBeam() {},
    addParticle() {},
  };
  const audio = {
    shots: 0, explosions: 0, pickups: 0, missiles: 0, hits: 0, miniguns: 0, shotguns: 0, nuclears: 0,
    shoot() { this.shots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
    missile() { this.missiles++; },
    hit() { this.hits++; },
    minigun() { this.miniguns++; },
    shotgun() { this.shotguns++; },
    nuclear() { this.nuclears++; },
  };
  const debris = {
    chunks: [],
    calls: [],
    clear() { this.calls.length = 0; },
    shatter(planet, dir, opts) { this.calls.push({ planet, dir, opts }); },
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

function step(game, seconds, opts = {}) {
  const dt = 1 / 60;
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) {
    game.update(dt, {
      headPos: HEAD,
      floorY: 0,
      aimRays: [],
      placement,
      allowSpawn: opts.allowSpawn !== false,
    });
  }
}

function addPowerup(game, type, x, y, z) {
  const u = {
    id: ++game.powerupSeq,
    type,
    color: WEAPONS[type].color,
    x, y, z,
    radius: POWERUP_RADIUS,
    boundR: POWERUP_BOUND_RADIUS,
    spin: 0,
    spinSpeed: 1,
    bobPhase: 0,
    bobAmp: 0,
    bobSpeed: 1,
    spawnTime: -100,
    scaleMul: 1,
    highlight: 0,
    age: 1,
    life: POWERUP_LIFETIME,
  };
  game.powerups.push(u);
  return u;
}

function addPlanet(game, x, y, z) {
  const p = game.createPlanet([x, y, z]);
  p.spawnTime = -100;
  p.scaleMul = 1;
  game.planets.push(p);
  return p;
}

function rayToward(from, to) {
  const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const l = Math.hypot(...d) || 1;
  return { origin: from.slice(), dir: d.map((v) => v / l) };
}

const RAY_FORWARD = { origin: HEAD.slice(), dir: [0, 0, -1] };

// ------------------------------------------------------------ projectiles ---
test('segmentSphereT detects direct hits and misses (swept collision)', () => {
  // Segment along x from 0 to 1, sphere at (0.5, 0, 0) radius 0.1 -> enters at t = 0.4
  const t = segmentSphereT([0, 0, 0], [1, 0, 0], 0.5, 0, 0, 0.1);
  assert.ok(Math.abs(t - 0.4) < 1e-6, `t=${t}`);
  // miss
  assert.equal(segmentSphereT([0, 0, 0], [1, 0, 0], 0.5, 0.5, 0, 0.1), -1);
  // sphere behind the start point
  assert.equal(segmentSphereT([0, 0, 0], [1, 0, 0], -0.5, 0, 0, 0.1), -1);
  // sphere beyond the end point
  assert.equal(segmentSphereT([0, 0, 0], [1, 0, 0], 2.0, 0, 0, 0.1), -1);
});

// ---------------------------------------------------------------- powerups ---
test('weapon powerups spawn once every 5 seconds', () => {
  const { game } = makeGame(7);
  game.reset();
  game.setStars([]);
  const spawnTimes = [];
  let lastCount = 0;
  let t = 0;
  const dt = 1 / 60;
  // Run 30 s; as soon as a powerup appears record its time and collect it so
  // the field stays clear and every interval is measured cleanly.
  while (t < 30 && spawnTimes.length < 5) {
    game.update(dt, { headPos: HEAD, floorY: 0, aimRays: [], placement });
    t += dt;
    if (game.powerupsSpawned > lastCount) {
      spawnTimes.push(t);
      lastCount = game.powerupsSpawned;
      for (const u of game.powerups.slice()) game.collectPowerup(u);
    }
  }
  assert.ok(spawnTimes.length >= 4, `expected at least 4 powerups, got ${spawnTimes.length}`);
  assert.ok(Math.abs(spawnTimes[0] - POWERUP_INTERVAL) < 0.06, `first powerup at ${spawnTimes[0]}s (expected ~5s)`);
  for (let i = 1; i < spawnTimes.length; i++) {
    const gap = spawnTimes[i] - spawnTimes[i - 1];
    assert.ok(gap >= POWERUP_INTERVAL - 1e-6, `gap ${i} too short: ${gap}s`);
    assert.ok(gap <= POWERUP_INTERVAL + 0.09, `gap ${i} too long: ${gap}s`);
  }
  const types = new Set();
  for (let i = 0; i < 4000; i++) types.add(game.pickPowerupType());
  for (const t2 of ['shotgun', 'supershotgun', 'machinegun', 'duallasers', 'quadlaser', 'sinewavenator', 'starpower', 'fan', 'powerspray', 'homing', 'annihilator']) {
    assert.ok(types.has(t2), `pickPowerupType should produce ${t2}`);
  }
});

test('uncollected powerups expire and never exceed the 3-powerup field cap', () => {
  const { game } = makeGame(11);
  game.reset();
  game.setStars([]);
  game.powerupTimer = 0.01;
  // spawn immediately and then hold the field full
  step(game, 0.2);
  assert.equal(game.powerups.length, 1);
  const firstId = game.powerups[0].id;
  game.powerups[0].life = 0.5; // let the first one expire soon
  game.powerupTimer = 0.01;
  step(game, 0.2);
  assert.equal(game.powerups.length, 2, 'second powerup spawns');
  step(game, 0.4);
  assert.ok(!game.powerups.some((u) => u.id === firstId), 'expired powerup is removed');
  assert.equal(game.powerups.length, 1);

  // fill the field to the cap (3) and check that a due spawn is skipped for 5 s
  game.powerupTimer = 0.01;
  step(game, 0.05);
  assert.equal(game.powerups.length, 2, 'second powerup spawned');
  game.powerupTimer = 0.01;
  step(game, 0.05);
  assert.equal(game.powerups.length, 3, 'third powerup spawned');
  game.powerupTimer = 0.01; // pretend another 5 s elapsed while the field is full
  step(game, 0.05);
  assert.equal(game.powerups.length, 3, 'field cap prevents a fourth powerup');
  assert.ok(game.powerupTimer > 4.5, 'blocked tick waits for the next 5 s interval');
});

test('shooting a powerup collects it, activates the weapon and reverts when ammo runs out', () => {
  const { game, effects, audio } = makeGame(3);
  game.reset();
  game.setStars([]);
  addPowerup(game, 'shotgun', 0, 1.6, -1.5);
  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.collected, 'shotgun');
  assert.equal(game.weapon.type, 'shotgun');
  assert.equal(game.weapon.ammo, WEAPONS.shotgun.ammo);
  assert.equal(game.powerups.length, 0);
  assert.equal(audio.pickups, 1);
  assert.equal(effects.bursts, 1);
  assert.equal(game.getWeaponInfo().active, true);
  assert.equal(game.getFireInterval(), WEAPONS.shotgun.cooldown);
  // pickup is queued exactly once for UI/voice announcements, and draining is destructive
  assert.deepEqual(game.drainCollected(), ['shotgun']);
  assert.deepEqual(game.drainCollected(), []);

  // Blast away all shells (aim at empty space) -> back to the blaster
  const away = { origin: HEAD.slice(), dir: [0, 0.3, -1] };
  const l = Math.hypot(...away.dir);
  away.dir = away.dir.map((v) => v / l);
  for (let i = 0; i < WEAPONS.shotgun.ammo; i++) {
    assert.equal(game.weapon.type, 'shotgun');
    game.fire(away, 'test');
    game.projectiles.clear();
  }
  assert.equal(game.weapon.type, 'blaster');
  assert.equal(game.getWeaponInfo().active, false);
  assert.equal(game.getFireInterval(), WEAPONS.blaster.cooldown);
});

// ----------------------------------------------------------------- shotgun ---
test('shotgun sprays a cone of pellets that hit and destroy planets', () => {
  const { game, audio, debris, explosions } = makeGame(5);
  game.reset();
  game.setStars([]);
  addPlanet(game, 0, 1.6, -1.55);
  game.setWeapon('shotgun');
  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.weapon, 'shotgun');
  assert.equal(res.pellets, WEAPONS.shotgun.pellets);
  assert.equal(game.weapon.ammo, WEAPONS.shotgun.ammo - 1);
  assert.equal(game.projectiles.bullets.length, WEAPONS.shotgun.pellets);

  // spray check: pellet directions deviate from the aim direction within the cone
  let maxAngle = 0;
  for (const b of game.projectiles.bullets) {
    const l = Math.hypot(b.vx, b.vy, b.vz);
    const cos = -b.vz / l; // aim is -Z
    const ang = Math.acos(Math.max(-1, Math.min(1, cos)));
    maxAngle = Math.max(maxAngle, ang);
    assert.ok(ang <= WEAPONS.shotgun.spread + 1e-6, `pellet angle ${ang}`);
    assert.ok(Math.hypot(b.vx, b.vy, b.vz) > 15, 'pellet speed');
  }
  assert.ok(maxAngle > 0.03, `pellets should fan out (max angle ${maxAngle})`);

  step(game, 1.0, { allowSpawn: false });
  assert.ok(game.destroyed >= 1, 'at least one pellet should destroy the planet');
  assert.equal(game.planets.length, 0);
  assert.equal(game.projectiles.bullets.length, 0, 'pellets are removed after their lifetime');
  assert.ok(debris.calls.length >= 1 && explosions.calls.length >= 1);
  assert.equal(audio.shotguns, 1, 'shotgun blast sound played once');
  assert.equal(audio.shots, 0, 'generic shoot sound not used by the shotgun');
  assert.ok(audio.explosions >= 1);
});

// ------------------------------------------------------------- machine gun ---
test('blaster takes 3 shots to destroy a planet (damage cracks, hit flash, 3rd shot kills)', () => {
  const { game, audio, debris, explosions } = makeGame(41);
  game.reset();
  game.setStars([]);
  const p = addPlanet(game, 0, 1.6, -1.8);
  assert.equal(PLANET_HP, 3);
  assert.equal(p.hp, PLANET_HP);
  assert.equal(p.maxHp, PLANET_HP);

  // shot 1: damaged, not destroyed
  let res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.hit, true);
  assert.equal(res.destroyed, false);
  assert.equal(res.hp, 2);
  assert.equal(game.planets.length, 1);
  assert.equal(game.destroyed, 0);
  assert.equal(p.hitFlash, 1, 'impact flash starts at full strength');
  assert.equal(debris.calls.length, 0, 'no debris before the planet dies');
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.hits, 1);
  assert.equal(audio.explosions, 0);
  step(game, 0.1, { allowSpawn: false });
  assert.ok(p.hitFlash < 1 && p.hitFlash > 0, 'hit flash decays');

  // shot 2: still alive at 1 HP
  res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.destroyed, false);
  assert.equal(res.hp, 1);
  assert.equal(game.planets.length, 1);
  assert.equal(game.destroyed, 0);

  // shot 3: destroyed with the full explosion payload
  res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.hit, true);
  assert.equal(res.destroyed, true);
  assert.equal(game.planets.length, 0);
  assert.equal(game.destroyed, 1);
  assert.equal(game.score, 100);
  assert.equal(debris.calls.length, 1);
  assert.ok(explosions.calls.length >= 1);
  assert.equal(audio.hits, 2);
  assert.ok(audio.explosions >= 1);
});

test('machine gun fires one fast bullet per trigger pull at a high fire rate; 3 rounds destroy a planet', () => {
  const { game, audio, debris } = makeGame(9);
  game.reset();
  game.setStars([]);
  const p = addPlanet(game, 0, 1.6, -1.8);
  game.setWeapon('machinegun');
  assert.ok(game.getFireInterval() < 0.1, 'machine gun fire interval should be fast');
  game.fire(RAY_FORWARD, 'test');
  assert.equal(game.weapon.ammo, WEAPONS.machinegun.ammo - 1);
  assert.equal(game.projectiles.bullets.length, 1);
  const b = game.projectiles.bullets[0];
  assert.ok(Math.hypot(b.vx, b.vy, b.vz) > 25, 'bullet speed');
  assert.ok(b.life <= 0.55, 'bullet lifetime');

  // round 1
  step(game, 0.4, { allowSpawn: false });
  assert.equal(game.destroyed, 0, 'one round must not destroy a 3 HP planet');
  assert.equal(game.planets.length, 1);
  assert.equal(p.hp, 2);
  assert.ok(p.hitFlash > 0);
  assert.equal(game.projectiles.bullets.length, 0);
  assert.equal(audio.hits, 1);
  assert.equal(audio.miniguns, 1, 'minigun round sound plays once per machine-gun shot');
  assert.equal(audio.shots, 0, 'generic shoot sound not used by the machine gun');
  assert.equal(debris.calls.length, 0);

  // round 2
  game.fire(RAY_FORWARD, 'test');
  step(game, 0.4, { allowSpawn: false });
  assert.equal(game.planets.length, 1);
  assert.equal(p.hp, 1);
  assert.equal(game.destroyed, 0);
  assert.equal(game.weapon.ammo, WEAPONS.machinegun.ammo - 2);
  assert.equal(audio.miniguns, 2);

  // round 3 kills
  game.fire(RAY_FORWARD, 'test');
  step(game, 0.4, { allowSpawn: false });
  assert.equal(audio.miniguns, 3);
  assert.equal(game.destroyed, 1);
  assert.equal(game.planets.length, 0);
  assert.equal(game.projectiles.bullets.length, 0);
  assert.ok(audio.explosions >= 1);
  assert.equal(debris.calls.length, 1);
  assert.equal(game.weapon.ammo, WEAPONS.machinegun.ammo - 3);

  // burn through the remaining ammo -> reverts to blaster
  const away = { origin: HEAD.slice(), dir: [0, 0.4, -1] };
  const l = Math.hypot(...away.dir);
  away.dir = away.dir.map((v) => v / l);
  for (let i = 0; i < WEAPONS.machinegun.ammo; i++) {
    if (game.weapon.type !== 'machinegun') break;
    game.fire(away, 'test');
    game.projectiles.clear();
  }
  assert.equal(game.weapon.type, 'blaster');
});

test('missile damage is 3 (one-hit kill) and shotgun pellets deal 1 each', () => {
  assert.equal(MISSILE_DAMAGE, 3);
  const { game } = makeGame(43);
  game.reset();
  game.setStars([]);
  const p = addPlanet(game, 0, 1.6, -1.8);
  // a single pellet-type projectile hit removes exactly one hit point
  game.projectiles.spawnBullet(0, 1.6, -1.2, [0, 0, -1], 20, { kind: 'pellet', radius: 0.03, life: 0.4 });
  step(game, 0.2, { allowSpawn: false });
  assert.equal(game.planets.length, 1);
  assert.equal(p.hp, 2);
  // a homing missile destroys the remaining 2 HP in one hit
  game.setWeapon('homing');
  game.fire(RAY_FORWARD, 'test');
  step(game, 1.5, { allowSpawn: false });
  assert.equal(game.destroyed, 1);
  assert.equal(game.planets.length, 0);
});

test('projectiles can also collect powerups', () => {
  const { game } = makeGame(4);
  game.reset();
  game.setStars([]);
  addPowerup(game, 'homing', 0, 1.6, -1.8);
  game.setWeapon('machinegun');
  game.fire(RAY_FORWARD, 'test');
  assert.deepEqual(game.drainCollected(), [], 'no pickup event until the bullet actually hits');
  step(game, 0.3, { allowSpawn: false });
  assert.equal(game.powerups.length, 0);
  assert.equal(game.weapon.type, 'homing');
  assert.equal(game.weapon.ammo, WEAPONS.homing.ammo);
  // projectile pickups also queue an announcement event (previously missed)
  assert.deepEqual(game.drainCollected(), ['homing']);
  assert.deepEqual(game.drainCollected(), []);
});

// ------------------------------------------------------------ homing missile ---
test('homing missiles steer toward a planet that is off the aim line and destroy it', () => {
  const { game, audio, debris, explosions } = makeGame(13);
  game.reset();
  game.setStars([]);
  // planet off-axis: aimed straight ahead the missile has to turn ~13 degrees
  addPlanet(game, 0.62, 1.66, -2.2);
  game.setWeapon('homing');
  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.weapon, 'homing');
  assert.equal(res.hasTarget, true);
  assert.equal(game.projectiles.missiles.length, 1);
  assert.equal(game.projectiles.missiles[0].target, game.planets[0]);
  assert.equal(game.weapon.ammo, WEAPONS.homing.ammo - 1);

  // it must curve: initial velocity is straight -Z, later vx becomes positive
  let maxVx = -Infinity;
  const dt = 1 / 60;
  for (let i = 0; i < 120 && game.planets.length > 0; i++) {
    game.update(dt, { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: false });
    const m = game.projectiles.missiles[0];
    if (m) maxVx = Math.max(maxVx, m.vx);
  }
  assert.ok(maxVx > 1.0, `missile should steer toward the planet (max vx ${maxVx})`);
  assert.equal(game.destroyed, 1);
  assert.equal(game.planets.length, 0);
  assert.equal(game.projectiles.missiles.length, 0);
  assert.ok(debris.calls.length === 1 && explosions.calls.length >= 1);
  assert.ok(audio.missiles === 1 && audio.explosions >= 1);
});

test('homing missiles fly a round, spiralling (3D helical) path around the target before diving in', () => {
  const { game } = makeGame(13);
  game.reset();
  game.setStars([]);
  const planet = addPlanet(game, 0.62, 1.66, -2.2);
  game.setWeapon('homing');
  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.hasTarget, true);
  const m0 = game.projectiles.missiles[0];
  assert.ok(m0 && m0.target === planet);
  const orbitN = [m0.nx, m0.ny, m0.nz];
  assert.ok(Math.abs(Math.hypot(...orbitN) - 1) < 1e-6, 'unit orbit normal');
  assert.ok(Math.abs(orbitN[1]) > 0.05, `orbit plane is tilted in 3D (ny ${orbitN[1]})`);
  assert.ok(m0.spiralEntry > 0.7 && m0.spiralEntry < 1.2, `orbit entry radius ${m0.spiralEntry}`);
  assert.ok(m0.spiralInward >= 0.1 && m0.spiralInward <= 0.25, `spiral inward ${m0.spiralInward}`);
  assert.ok(m0.orbitSpeed >= 4 && m0.orbitSpeed <= 6, `orbit speed ${m0.orbitSpeed}`);
  assert.ok(Math.abs(m0.orbitSign) === 1);

  const path = [];
  const dt = 1 / 120;
  let t = 0;
  while (game.projectiles.missiles.length > 0 && t < 4) {
    game.update(dt, { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: false });
    t += dt;
    const m = game.projectiles.missiles[0];
    if (m) {
      path.push({ x: m.x, y: m.y, z: m.z, d: Math.hypot(m.x - planet.x, m.y - planet.y, m.z - planet.z), speed: m.speed });
    }
  }
  assert.equal(game.destroyed, 1, 'still destroys the planet');
  assert.equal(game.planets.length, 0);
  assert.ok(t > 0.6 && t < 2.0, `flight time ${t.toFixed(2)} s`);
  assert.ok(path.length > 80, `sampled ${path.length} points`);

  // the path is much longer than a straight shot
  const straight = Math.hypot(planet.x - HEAD[0], planet.y - HEAD[1], planet.z - HEAD[2]);
  let pathLen = 0;
  for (let i = 1; i < path.length; i++) {
    pathLen += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y, path[i].z - path[i - 1].z);
  }
  assert.ok(pathLen > straight * 1.8, `curved path ${pathLen.toFixed(2)} m vs straight ${straight.toFixed(2)} m`);

  // total angle swept around the target in the orbit plane + out-of-plane bob
  const n = orbitN;
  const e1 = [1, 0, 0];
  const d1 = e1[0] * n[0] + e1[1] * n[1] + e1[2] * n[2];
  e1[0] -= n[0] * d1; e1[1] -= n[1] * d1; e1[2] -= n[2] * d1;
  const l1 = Math.hypot(...e1) || 1;
  e1[0] /= l1; e1[1] /= l1; e1[2] /= l1;
  const e2 = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]];
  let turns = 0;
  let angPrev = null;
  let outMin = Infinity;
  let outMax = -Infinity;
  for (const p of path) {
    const r = [p.x - planet.x, p.y - planet.y, p.z - planet.z];
    const out = r[0] * n[0] + r[1] * n[1] + r[2] * n[2];
    outMin = Math.min(outMin, out);
    outMax = Math.max(outMax, out);
    const q = [r[0] - n[0] * out, r[1] - n[1] * out, r[2] - n[2] * out];
    const a = Math.atan2(q[0] * e2[0] + q[1] * e2[1] + q[2] * e2[2], q[0] * e1[0] + q[1] * e1[1] + q[2] * e1[2]);
    if (angPrev !== null) {
      let da = a - angPrev;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      turns += da;
    }
    angPrev = a;
  }
  const absTurns = Math.abs(turns) / (2 * Math.PI);
  assert.ok(absTurns > 0.9, `more than a full loop around the planet (${absTurns.toFixed(2)} turns)`);
  assert.ok(outMax - outMin > 0.15, `helical bob along the orbit normal (${(outMax - outMin).toFixed(2)} m out-of-plane spread)`);

  // spiral: once it enters the orbit band it circles at a tight radius that
  // shrinks steadily all the way in to the dive
  let loopStart = -1;
  for (let i = 0; i < path.length; i++) {
    if (path[i].d < m0.spiralEntry + 0.2) {
      loopStart = i;
      break;
    }
  }
  assert.ok(loopStart > 0 && loopStart < path.length - 10, 'orbit phase exists');
  const loopPts = path.slice(loopStart);
  let loopLen = 0;
  for (let i = 1; i < loopPts.length; i++) {
    loopLen += Math.hypot(loopPts[i].x - loopPts[i - 1].x, loopPts[i].y - loopPts[i - 1].y, loopPts[i].z - loopPts[i - 1].z);
  }
  const loopMinD = Math.min(...loopPts.map((p) => p.d));
  const loopMaxD = Math.max(...loopPts.map((p) => p.d));
  const entryD = path[loopStart].d;
  const impactD = path[path.length - 1].d;
  assert.ok(entryD - impactD > 0.5, `radius shrinks from orbit entry to impact (${entryD.toFixed(2)} -> ${impactD.toFixed(2)} m)`);
  assert.ok(loopLen > 2.5, `spirals over ${loopLen.toFixed(2)} m around the target`);
  assert.ok(loopMaxD < m0.spiralEntry + 0.4, `stays in a tight orbit band around the target (max ${loopMaxD.toFixed(2)} m at entry ${m0.spiralEntry.toFixed(2)} m)`);
  assert.ok(loopMinD < 0.32, `spirals all the way in (min ${loopMinD.toFixed(2)} m)`);
  // slows to orbit speed while circling (below the 11.5 m/s top speed)
  const loopMaxSpeed = Math.max(...loopPts.map((p) => p.speed));
  assert.ok(loopMaxSpeed < 7.5, `orbit speed capped (${loopMaxSpeed.toFixed(2)} m/s)`);
  console.log(
    `      flight ${t.toFixed(2)} s, path ${pathLen.toFixed(2)} m (${(pathLen / straight).toFixed(1)}x straight), ${absTurns.toFixed(2)} turns, orbit radius ${entryD.toFixed(2)} -> ${impactD.toFixed(2)} m, helical spread ${(outMax - outMin).toFixed(2)} m`
  );
});

test('each homing missile picks its own orbit plane, handedness and spiral parameters', () => {
  const signs = new Set();
  const normals = [];
  for (let i = 0; i < 24; i++) {
    const ps = new ProjectileSystem({ rng: createRng(200 + i) });
    ps.spawnMissile(0, 1.6, 0.4, [0, 0, -1], { x: 0.3, y: 1.6, z: -2.0, boundR: 0.15 });
    const m = ps.missiles[0];
    signs.add(m.orbitSign);
    normals.push([m.nx, m.ny, m.nz]);
    assert.ok(Math.abs(Math.hypot(m.nx, m.ny, m.nz) - 1) < 1e-6, 'unit orbit normal');
    assert.ok(Math.abs(m.nx * m.dx + m.ny * m.dy + m.nz * m.dz) < 0.6, 'orbit normal roughly perpendicular to the launch heading (tilted plane)');
    assert.ok(m.spiralEntry > 0.8 && m.spiralEntry < 1.1);
    assert.ok(m.orbitSpeed >= 4.2 && m.orbitSpeed <= 4.8);
    assert.ok(m.helixAmp >= 0.2 && m.helixAmp <= 0.4);
  }
  assert.equal(signs.size, 2, 'both clockwise and counter-clockwise loops occur');
  let varied = 0;
  for (let i = 1; i < normals.length; i++) {
    const d = Math.hypot(normals[i][0] - normals[0][0], normals[i][1] - normals[0][1], normals[i][2] - normals[0][2]);
    if (d > 0.2) varied++;
  }
  assert.ok(varied > 15, `orbit planes vary between missiles (${varied}/23 differ from the first)`);
});

test('homing missiles acquire a new target and expire cleanly when none exist', () => {
  const { game, explosions } = makeGame(17);
  game.reset();
  game.setStars([]);
  game.setWeapon('homing');
  // no planets at all: fires straight, expires after its lifetime, pops harmlessly
  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.hasTarget, false);
  assert.equal(game.projectiles.missiles.length, 1);
  step(game, 6.2, { allowSpawn: false });
  assert.equal(game.projectiles.missiles.length, 0);
  assert.equal(game.destroyed, 0);
  assert.equal(explosions.calls.length, 1, 'expired missile bursts harmlessly');

  // retargeting: target disappears mid-flight -> missile picks the other planet
  game.reset();
  game.setStars([]);
  const p1 = addPlanet(game, 0.3, 1.6, -2.0);
  const p2 = addPlanet(game, -0.9, 1.6, -2.6);
  game.setWeapon('homing');
  game.fire(RAY_FORWARD, 'test');
  const m = game.projectiles.missiles[0];
  assert.equal(m.target, p1);
  game.removePlanet(p1); // e.g. destroyed by another shot
  step(game, 0.1, { allowSpawn: false });
  assert.equal(game.projectiles.missiles[0].target, p2, 'missile re-acquires the remaining planet');
  step(game, 2.0, { allowSpawn: false });
  assert.equal(game.projectiles.missiles.length, 0);
  assert.equal(game.planets.length, 0);
  assert.equal(game.destroyed, 1);
  void p2;
});

// ------------------------------------------------------------- annihilator ---
test('annihilator destroys every planet currently in play with one burst, then reverts to blaster', () => {
  const { game, debris, explosions, audio, effects } = makeGame(23);
  game.reset();
  game.setStars([]);
  addPlanet(game, -0.8, 1.5, -2.0);
  addPlanet(game, 0.7, 1.7, -2.3);
  addPlanet(game, 0.1, 1.2, -1.8);
  addPlanet(game, -0.3, 1.9, -2.8);
  const bystander = addPowerup(game, 'shotgun', 0.9, 1.2, -1.6);
  game.setWeapon('annihilator');
  assert.equal(game.weapon.ammo, 1);
  let beamCalls = 0;
  effects.addBeam = (p0, p1, color, width, life) => {
    beamCalls++;
    assert.equal(p0.length, 3);
    assert.equal(p1.length, 3);
    assert.ok(width > 0 && life > 0 && color.length === 4);
  };

  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.weapon, 'annihilator');
  assert.equal(res.hitCount, 4);
  assert.equal(res.hit, true);
  assert.equal(game.planets.length, 0, 'all spawned planets are destroyed instantly');
  assert.equal(game.destroyed, 4);
  assert.equal(game.score, 400);
  assert.equal(game.weapon.type, 'blaster', 'single burst consumed -> reverts to blaster');
  assert.equal(game.getWeaponInfo().active, false);
  // debris / explosions for each planet + one extra burst sprite
  assert.equal(debris.calls.length, 4);
  for (const c of debris.calls) {
    assert.equal(c.opts.power, 1.45, 'annihilator debris gets extra blast power');
  }
  assert.equal(explosions.calls.length, 5);
  assert.ok(explosions.calls.some((c) => c.opts && c.opts.size === 1.45));
  // 2 beams per planet + 2 main beams added to the effects system
  assert.equal(beamCalls, 4 * 2 + 2);
  assert.ok(audio.shots >= 1);
  // the Annihilator plays its unique nuclear explosion instead of the generic
  // explosion sample
  assert.equal(audio.nuclears, 1, 'unique nuclear explosion sound plays once when the annihilator fires');
  assert.equal(audio.explosions, 0, 'generic explosion sample not used by the annihilator');
  // powerups are not destroyed by the annihilator
  assert.equal(game.powerups.length, 1);
  assert.equal(game.powerups[0], bystander);
});

test('annihilator pauses planet spawns until the spacetime wave has completely stopped moving', () => {
  const { game } = makeGame(31);
  game.reset();
  game.setStars([]);
  // let the initial three planets appear
  step(game, 0.7);
  assert.equal(game.planets.length, 3, 'initial planets spawned');
  game.setWeapon('annihilator');
  game.fire(RAY_FORWARD, 'test');
  assert.equal(game.planets.length, 0, 'annihilator cleared the field');
  assert.ok(Math.abs(game.spawnPause - ANNIHILATOR_SPAWN_PAUSE) < 1e-9, `spawnPause=${game.spawnPause}`);
  // the pause lasts the full spacetime wave lifetime (9 s), not a fixed 3 s
  assert.equal(ANNIHILATOR_SPAWN_PAUSE, 9.0);
  assert.equal(ANNIHILATOR_SPAWN_PAUSE, WAVE_LIFE);
  assert.equal(game.pendingSpawns, 3, 'the 3 destroyed planets are queued to respawn');

  step(game, 2.8);
  assert.equal(game.planets.length, 0, 'no planets may spawn during the wave');
  assert.ok(game.wave, 'wave still moving after 2.8 s');
  assert.ok(game.spawnPause > 6 && game.spawnPause < 6.3, `pause still most of the wave left: ${game.spawnPause}`);

  step(game, 1.0); // 3.8 s: the old 3 s pause would have ended, but the wave is still going
  assert.equal(game.planets.length, 0, 'planets still blocked past the old 3 s pause while the wave keeps moving');
  assert.ok(game.wave, 'wave still rippling at 3.8 s');

  step(game, 4.7); // 8.5 s: wave nearly over, still no spawns
  assert.equal(game.planets.length, 0, 'no planets just before the wave stops');
  assert.ok(game.wave, 'wave still alive at 8.5 s');
  assert.ok(game.spawnPause > 0 && game.spawnPause <= 0.5 + 1e-9, `pause should nearly be over: ${game.spawnPause}`);

  step(game, 0.45); // 8.95 s: STILL inside the wave lifetime -> still paused
  assert.ok(game.wave, 'wave still alive at 8.95 s');
  assert.equal(game.planets.length, 0, 'no planets while the wave is still (just barely) moving');

  step(game, 0.3); // 9.25 s -> wave has expired, planets start respawning
  assert.equal(game.wave, null, 'wave has stopped and expired');
  assert.ok(game.planets.length >= 1, 'planets start spawning again only after the wave has stopped moving');
  assert.equal(game.spawnPause, 0);

  step(game, 1.5);
  assert.equal(game.planets.length, 3, 'the whole field is restored');
});

test('powerup crystals are twice their previous size', () => {
  assert.equal(POWERUP_RADIUS, 0.22, 'crystal radius doubled from 0.11');
  assert.equal(POWERUP_BOUND_RADIUS, 0.28, 'shootable radius doubled from 0.14');
  const { game } = makeGame(37);
  game.reset();
  game.setStars([]);
  game.powerupTimer = 0.01;
  step(game, 0.1);
  assert.equal(game.powerups.length, 1);
  const u = game.powerups[0];
  assert.equal(u.radius, POWERUP_RADIUS);
  assert.equal(u.boundR, POWERUP_BOUND_RADIUS);
  assert.equal(u.radius, 0.22);
  assert.equal(u.boundR, 0.28);
});

test('powerups keep a 1 m exclusion radius around planets (and new planets around powerups)', () => {
  assert.equal(POWERUP_PLANET_CLEARANCE, 1.0);
  const { game } = makeGame(61);
  game.reset();
  game.setStars([]);
  addPlanet(game, 0, 1.6, -1.8);
  const ctxAny = { headPos: HEAD, floorY: 0, placement: { roomMap: null } };
  // powerup candidates around the planet
  assert.equal(game.validPowerupSpot([0.8, 1.6, -1.8], 0, ctxAny), false, '0.8 m from planet rejected');
  assert.equal(game.validPowerupSpot([0.99, 1.6, -1.8], 0, ctxAny), false, '0.99 m from planet rejected');
  assert.equal(game.validPowerupSpot([0, 1.6, -2.7], 0, ctxAny), false, '0.9 m from planet rejected');
  assert.equal(game.validPowerupSpot([0.2, 2.5, -1.8], 0, ctxAny), false, 'closer than 1 m in 3D rejected');
  assert.equal(game.validPowerupSpot([1.05, 1.6, -1.8], 0, ctxAny), true, 'just beyond 1 m accepted');
  assert.equal(game.validPowerupSpot([0, 2.7, -1.8], 0, ctxAny), true, '1.1 m above the planet accepted');

  // symmetric: a planet may not spawn within 1 m of an existing powerup either
  game.planets.length = 0;
  addPowerup(game, 'shotgun', 0, 1.6, -1.8);
  assert.equal(game.validSpot([0.7, 1.6, -1.8], 0, ctxAny), false, 'planet within 0.7 m of a powerup rejected');
  assert.equal(game.validSpot([0, 1.6, -2.75], 0, ctxAny), false, 'planet within 0.95 m rejected');
  assert.equal(game.validSpot([1.05, 1.6, -1.8], 0, ctxAny), true, 'planet just beyond 1 m accepted');
});

test('spawned powerups stay at least 1 m away from every planet in play', () => {
  const { game } = makeGame(67);
  game.reset();
  game.setStars([]);
  addPlanet(game, -0.3, 1.5, -2.0);
  addPlanet(game, 0.5, 1.8, -2.4);
  addPlanet(game, 0.0, 1.2, -2.9);
  const ctxSpawn = { headPos: HEAD, floorY: 0, placement };
  let minDist = Infinity;
  let spawned = 0;
  for (let i = 0; i < 120; i++) {
    game.powerups.length = 0;
    if (!game.spawnPowerup(ctxSpawn)) continue;
    spawned++;
    const u = game.powerups[0];
    for (const p of game.planets) {
      const d = Math.hypot(u.x - p.x, u.y - p.y, u.z - p.z);
      minDist = Math.min(minDist, d);
      assert.ok(d >= POWERUP_PLANET_CLEARANCE - 1e-9, `powerup spawned ${d.toFixed(3)} m from a planet`);
    }
  }
  assert.ok(spawned >= 100, `spawn success rate should stay high (${spawned}/120)`);
  assert.ok(minDist >= 1.0 - 1e-9, `closest powerup-planet distance ${minDist.toFixed(3)} m`);
  console.log(`      ${spawned}/120 spawns succeeded, closest powerup-planet distance ${minDist.toFixed(3)} m`);
});

test('planets spawned by the game (initial + annihilator respawns) never appear within 1 m of a powerup', () => {
  const { game } = makeGame(71);
  game.reset();
  game.setStars([]);
  game.powerupTimer = 1e9; // keep only the two pinned powerups on the field
  const u1 = addPowerup(game, 'shotgun', -0.4, 1.5, -2.2);
  const u2 = addPowerup(game, 'homing', 0.5, 1.7, -2.6);
  u1.life = 1e9;
  u2.life = 1e9;

  let minD = Infinity;
  let samples = 0;
  const record = () => {
    for (const p of game.planets) {
      for (const u of game.powerups) {
        const d = Math.hypot(p.x - u.x, p.y - u.y, p.z - u.z);
        minD = Math.min(minD, d);
        samples++;
        assert.ok(d >= POWERUP_PLANET_CLEARANCE - 1e-9, `planet spawned ${d.toFixed(3)} m from a powerup`);
      }
    }
  };
  const dt = 1 / 60;
  const run = (seconds) => {
    const n = Math.round(seconds / dt);
    for (let i = 0; i < n; i++) {
      game.update(dt, { headPos: HEAD, floorY: 0, aimRays: [], placement });
      record();
    }
  };

  // initial three planets spawn around the two pinned powerups
  run(3.0);
  assert.equal(game.planets.length, 3, 'all initial planets spawned despite the 1 m powerup exclusion');
  assert.equal(game.powerups.length, 2);

  // annihilator clears the field; after the spacetime wave has stopped the
  // planets respawn
  game.setWeapon('annihilator');
  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.planetsHit, 3);
  assert.equal(game.planets.length, 0);
  run(10.5); // > WAVE_LIFE (9 s) + respawn stagger
  assert.equal(game.planets.length, 3, 'all planets respawned after the annihilator wave ended');
  assert.equal(game.powerups.length, 2, 'powerups survived');
  assert.ok(samples > 0);
  assert.ok(minD >= POWERUP_PLANET_CLEARANCE - 1e-9, `closest planet-powerup distance was ${minD.toFixed(3)} m`);
  console.log(`      ${samples} planet-powerup checks, closest distance ${minD.toFixed(3)} m`);
});

test('every powerup pickup queues exactly one announcement event (hitscan, projectile, reset)', () => {
  const { game } = makeGame(73);
  game.reset();
  game.setStars([]);
  // hitscan + projectile pickups in the same frame window accumulate in order
  addPowerup(game, 'shotgun', 0, 1.6, -1.5);
  const r1 = game.fire(RAY_FORWARD, 'test');
  assert.equal(r1.collected, 'shotgun');
  // collect a second crystal with a machine-gun bullet before draining
  addPowerup(game, 'homing', 0, 1.6, -1.8);
  game.setWeapon('machinegun');
  game.fire(RAY_FORWARD, 'test');
  step(game, 0.3, { allowSpawn: false });
  assert.equal(game.weapon.type, 'homing');
  assert.deepEqual(game.drainCollected(), ['shotgun', 'homing']);
  assert.deepEqual(game.drainCollected(), [], 'events are drained only once');
  // reset clears any un-drained events
  addPowerup(game, 'annihilator', 0, 1.6, -1.5);
  game.setWeapon('blaster');
  game.fire(RAY_FORWARD, 'test');
  game.reset();
  assert.deepEqual(game.drainCollected(), []);
});

test('ProjectileSystem.getBeams returns tracers for bullets and missiles', () => {
  const rng = createRng(2);
  const ps = new ProjectileSystem({ rng });
  ps.spawnBullet(0, 1, -1, [0, 0, -1], 20, { kind: 'pellet', color: [1, 0.5, 0.2] });
  ps.spawnMissile(0, 1, -1, [0, 0, -1], null);
  const beams = ps.getBeams();
  assert.equal(beams.length, 1 + 2);
  for (const b of beams) {
    assert.equal(b.p0.length, 3);
    assert.equal(b.p1.length, 3);
    assert.ok(b.width > 0 && b.color.length === 4);
  }
  // tracer points backwards along the velocity (-Z) -> p1.z = p0.z + tracer
  assert.ok(Math.abs(beams[0].p1[2] - (beams[0].p0[2] + 0.42)) < 1e-6);
});

console.log(`\n${passed} weapon/powerup tests passed.`);
