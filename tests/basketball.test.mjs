// Basketball weapon tests: `node tests/basketball.test.mjs`
// Harmless bouncy basketball: never destroys/damages/scores; knocks planets
// away so they fly, bounce off each other, the room and the REAL floor.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import {
  Game,
  WEAPONS,
  POWERUP_TYPES,
  PLANET_HP,
  BASKETBALL_TYPE,
  BASKETBALL_PATTERN,
  BASKETBALL_GLOW,
  BASKETBALL_PALETTE,
  BASKETBALL_PLANET_PUSH,
  BASKETBALL_PLANET_POP,
  BASKETBALL_FLOOR_RESTITUTION,
  BASKETBALL_TARGET_RESTITUTION,
  PLANET_GRAVITY,
  PLANET_FLOOR_RESTITUTION,
  PLANET_PLANET_RESTITUTION,
} from '../src/game.js';
import { SHIP_SCORE } from '../src/ships.js';
import { ProjectileSystem } from '../src/projectiles.js';
import { PLANET_PROGRAMS, PLANET_SCI_GROUPS, planetProgramIndex } from '../src/shaders.js';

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
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

function makeGame(seed = 1) {
  const rng = createRng(seed);
  const effects = {
    particles: [],
    beams: [],
    dusts: 0,
    reset() { this.particles.length = 0; this.beams.length = 0; },
    spawnExplosion() {},
    spawnDust() { this.dusts++; },
    spawnColorBurst() {},
    addBeam() {},
    addParticle(p) { this.particles.push(p); },
  };
  const audio = {
    shots: 0, explosions: 0, pickups: 0, missiles: 0, hits: 0, miniguns: 0, shotguns: 0, nuclears: 0, flames: 0,
    bananas: 0, boings: [], comets: 0, watermelons: 0, basketballs: [],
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
    basketball(kind, impact) { this.basketballs.push({ kind, impact }); },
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

// ---------------------------------------------------------------- weapon ----
test('basketball is a 3-ammo harmless bouncy weapon with pebbled orange leather look constants', () => {
  const def = WEAPONS.basketball;
  assert.ok(def, 'WEAPONS.basketball exists');
  assert.equal(def.name, 'Basketball');
  assert.equal(def.ammo, 3, '3 ammo');
  assert.ok(def.cooldown > 0.2 && def.cooldown <= 1.0);
  assert.ok(def.speed > 0 && def.radius > 0 && def.gravity > 0 && def.life > 0);
  assert.equal(def.radius, 0.16);
  assert.equal(def.gravity, 6.0);
  assert.equal(def.life, 12.0);
  assert.equal(BASKETBALL_TYPE, 101);
  assert.equal(BASKETBALL_PATTERN, 15);
  assert.ok(BASKETBALL_GLOW > 0 && BASKETBALL_GLOW < 1);
  assert.ok(BASKETBALL_PLANET_PUSH > 0 && BASKETBALL_PLANET_POP > 0);
  assert.ok(BASKETBALL_FLOOR_RESTITUTION > 0.5 && BASKETBALL_FLOOR_RESTITUTION < 1);
  assert.ok(BASKETBALL_TARGET_RESTITUTION > 0.5 && BASKETBALL_TARGET_RESTITUTION < 1);
  assert.ok(PLANET_GRAVITY > 0 && PLANET_FLOOR_RESTITUTION > 0 && PLANET_PLANET_RESTITUTION > 0);
  // palette: orange leather, black seams, highlight, dark pebble
  assert.equal(BASKETBALL_PALETTE.length, 4);
  const [leather, seam, hl, dark] = BASKETBALL_PALETTE;
  assert.ok(leather[0] > leather[1] && leather[1] > leather[2], 'leather is orange (R > G > B)');
  assert.ok(hl[0] > hl[1] && hl[0] > 0.9, 'worn highlight is bright orange');
  assert.ok(dark[0] < leather[0] && dark[0] > 0.5, 'pebble grain is darker orange');
  for (const v of seam) assert.ok(v < 0.1, 'seams are black');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'basketball') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `basketball colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');

  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('basketball'), 'basketball crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equally weighted crystal types sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has the same spawn weight (equal chances)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);
  const bt = POWERUP_TYPES.find((t) => t.type === 'basketball');
  assert.equal(bt.weight, 1, 'basketball has the same spawn weight as every other powerup');

  const { game } = makeGame(3);
  const picks = {};
  for (let i = 0; i < 4000; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of ['shotgun', 'supershotgun', 'machinegun', 'duallasers', 'quadlaser', 'sinewavenator', 'starpower', 'fan', 'powerspray', 'homing', 'flamethrower', 'banana', 'comet', 'watermelon', 'stickybomb', 'basketball', 'annihilator']) {
    assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/4000)`);
  }
  console.log(`      basketball picked ${picks.basketball}/4000 (${(picks.basketball / 4000).toFixed(1)}%)`);
});

test('planet shader has the basketball leather + seam branch (pattern 15, pseudo type 101)', () => {
  const groups = PLANET_SCI_GROUPS.filter((g) => g.patterns.includes(BASKETBALL_PATTERN));
  assert.equal(groups.length, 1, 'pattern 15 lives in exactly one sci-fi shader group');
  const idx = planetProgramIndex(BASKETBALL_TYPE, BASKETBALL_PATTERN);
  assert.ok(idx >= 1 && idx <= 4, 'pseudo type 101 + pattern 15 maps to a sci-fi program');
  assert.equal(PLANET_PROGRAMS[idx].patterns, groups[0].patterns);
  const src = PLANET_PROGRAMS[idx].source;
  assert.ok(src.length < 12000, `program stays compact (${src.length} chars)`);
  assert.ok(src.includes('if (pat == 15)'), 'basketball pattern branch');
  assert.ok(src.includes('BASKETBALL') && src.includes('pebble') && src.includes('seam'), 'pebbled leather + seam code');
  assert.ok(src.includes('atan') || src.includes('abs(p.y)'), 'seam geometry present');
  assert.ok(src.includes('mix(leather, uCol1, seam * 0.95)'), 'black seams over orange leather');
});

// ---------------------------------------------------- basketball physics ----
test('ProjectileSystem basketball: gravity, floor bounce, planet knockback (no damage) and expiry', () => {
  const ps = new ProjectileSystem({ rng: createRng(5) });
  // gravity + floor bounce
  const bounces = [];
  const b = ps.spawnBasketball(0, 1.0, 0, [0, 0, 0], { speed: 0 });
  b.vx = 0;
  b.vy = 0;
  b.vz = 0;
  const ctx = { planets: [], ships: [], floorY: 0, onBasketballBounce: (ball, kind, target, impact) => bounces.push({ kind, impact, y: ball.y, vy: ball.vy }) };
  let minY = Infinity;
  for (let i = 0; i < 240; i++) {
    ps.update(1 / 120, ctx);
    if (ps.basketballs.includes(b)) minY = Math.min(minY, b.y);
  }
  const floorBounces = bounces.filter((x) => x.kind === 'floor');
  assert.ok(floorBounces.length >= 2, `ball bounces repeatedly on the floor (${floorBounces.length} bounces)`);
  assert.ok(minY >= b.radius - 1e-6, `ball never sinks below the floor (minY ${minY.toFixed(3)} >= radius ${b.radius})`);
  assert.ok(floorBounces[0].vy > 0, 'vertical velocity reverses upward after the floor bounce');
  assert.ok(floorBounces[0].vy < floorBounces[0].impact, 'bounce is damped by restitution');
  assert.ok(Math.abs(floorBounces[0].vy / floorBounces[0].impact - BASKETBALL_FLOOR_RESTITUTION) < 1e-6, 'floor restitution 0.72');
  // rotation rolls as it moves
  const bRoll = ps.spawnBasketball(0, 1.6, 0, [0, 0, -1], { speed: 6, gravity: 0 });
  ps.update(1 / 60, { planets: [], ships: [], floorY: 0 });
  assert.ok(Math.abs(bRoll.rotX) > 0.1, 'ball rolls/tumbles based on its velocity');
  // expiry
  const bExp = ps.spawnBasketball(0, 1.6, 0, [0, 0, -1], { life: 0.15 });
  for (let i = 0; i < 30; i++) ps.update(1 / 120, { planets: [], ships: [], floorY: 0 });
  assert.ok(!ps.basketballs.includes(bExp), 'basketball expires after its lifetime');

  // collision with a planet: ball rebounds, planet gets knocked back, nothing is harmed
  const ps2 = new ProjectileSystem({ rng: createRng(6) });
  const P = { id: 'P', x: 0, y: 1.6, z: -1.5, boundR: 0.2, vx: 0, vy: 0, vz: 0, hp: 3 };
  const ev = [];
  const ctx2 = {
    planets: [P],
    ships: [],
    floorY: 0,
    onBasketballBounce: (ball, kind, target, impact) => ev.push({ kind, target, impact }),
  };
  const ball = ps2.spawnBasketball(0, 1.6, -0.5, [0, 0, -1], { speed: 7.5, gravity: 0, push: BASKETBALL_PLANET_PUSH, pop: BASKETBALL_PLANET_POP });
  let grew = 0;
  let hitBall = null;
  for (let i = 0; i < 240 && ev.length === 0; i++) {
    ps2.update(1 / 240, ctx2);
    grew++;
  }
  assert.equal(ev.length, 1, 'ball hit the planet');
  assert.equal(ev[0].kind, 'planet');
  assert.equal(ev[0].target, P);
  assert.ok(ball.vz > 0, 'basketball bounces BACK off the planet (velocity reflected)');
  assert.ok(ball.vz < 7.5, 'bounce is damped by restitution');
  assert.ok(P.vz < -1, `planet is knocked away along the shot direction (vz=${P.vz.toFixed(2)})`);
  assert.ok(Math.abs(P.vz - -BASKETBALL_PLANET_PUSH * ev[0].impact) < 1e-6, 'knockback = push * impact speed');
  assert.ok(Math.abs(P.vy - BASKETBALL_PLANET_POP) < 1e-6, 'planet gets a small upward hop');
  assert.equal(P.hp, 3, 'planet takes NO damage');
  assert.equal(ev[0].kind !== 'destroy', true);

  // ship collision: ball bounces off, ship untouched
  const ps3 = new ProjectileSystem({ rng: createRng(7) });
  const ship = { id: 'S', x: 0, y: 1.6, z: -1.5, boundR: 0.3, hp: 1, vx: 0, vy: 0, vz: 0 };
  const ev3 = [];
  const ctx3 = {
    planets: [],
    ships: [ship],
    floorY: 0,
    onBasketballBounce: (ball, kind, target, impact) => ev3.push({ kind, target, impact }),
  };
  const b3 = ps3.spawnBasketball(0, 1.6, -0.5, [0, 0, -1], { speed: 7.5, gravity: 0 });
  for (let i = 0; i < 240 && ev3.length === 0; i++) ps3.update(1 / 240, ctx3);
  assert.equal(ev3.length, 1);
  assert.equal(ev3[0].kind, 'ship');
  assert.ok(b3.vz > 0, 'ball bounces off the ship');
  assert.equal(ship.hp, 1);
  assert.equal(ship.vx + ship.vz, 0, 'ship is not moved or destroyed');
});

// ------------------------------------------ full game: harmless knockback ---
test('basketball never destroys anything: it knocks planets around and they bounce on each other and the real floor', () => {
  const { game, audio, debris, explosions } = makeGame(41);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.6, -1.6, 0.22);
  const B = addPlanet(game, 0, 1.6, -2.35, 0.2);
  assert.equal(A.vx, 0);
  assert.equal(A.vy, 0);
  assert.equal(A.vz, 0);
  for (const p of [A, B]) assert.equal(p.hp, PLANET_HP);

  game.setWeapon('basketball');
  assert.equal(game.weapon.type, 'basketball');
  assert.equal(game.weapon.ammo, 3, '3 basketballs');
  const info = game.getWeaponInfo();
  assert.equal(info.name, 'Basketball');
  assert.equal(info.ammo, 3);
  assert.equal(info.active, true);

  const res = game.fire(RAY_FORWARD, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'basketball');
  assert.equal(audio.shots, 1, 'throw sound');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.projectiles.basketballs.length, 1);
  assert.equal(game.projectiles.basketballs[0].radius, 0.16);
  assert.equal(game.shotBeams.length, 0, 'basketball is a 3D ball, not a beam');

  const dt = 1 / 120;
  let t = 0;
  let hitA = false;
  let minAy = Infinity;
  let aTouchedFloor = false;
  let aBouncedOffFloor = false;
  let aMoved = 0;
  let bMoved = 0;
  let planetBounceSeen = false;
  let aMaxY = -Infinity;
  const aStart = [A.x, A.y, A.z];
  const bStart = [B.x, B.y, B.z];
  let bStartMoving = false;
  let everKilled = false;

  while (t < 4.0) {
    game.update(dt, CTX);
    t += dt;
    assert.equal(game.score, 0, 'basketball NEVER scores');
    assert.equal(game.destroyed, 0, 'basketball NEVER destroys planets');
    assert.equal(audio.explosions, 0, 'no explosions');
    assert.equal(debris.calls.length, 0, 'no debris shatter');
    assert.equal(explosions.calls.length, 0, 'no fireballs');
    assert.equal(game.planets.length, 2, 'both planets stay in play');
    assert.equal(A.hp, PLANET_HP);
    assert.equal(B.hp, PLANET_HP);
    if (!hitA && audio.basketballs.some((e) => e.kind === 'planet')) hitA = true;
    if (hitA) {
      aMoved = Math.max(aMoved, Math.hypot(A.x - aStart[0], A.y - aStart[1], A.z - aStart[2]));
      bMoved = Math.max(bMoved, Math.hypot(B.x - bStart[0], B.y - bStart[1], B.z - bStart[2]));
      minAy = Math.min(minAy, A.y);
      aMaxY = Math.max(aMaxY, A.y);
      if (A.y <= A.radius + 0.03) aTouchedFloor = true;
      if (aTouchedFloor && A.vy > 0.2) aBouncedOffFloor = true;
      // planet-planet collision: B starts moving after A bumps into it
      if (!bStartMoving && Math.hypot(B.vx, B.vy, B.vz) > 0.2) bStartMoving = true;
      if (A.vx !== 0 || A.vy !== 0 || A.vz !== 0 || B.vx !== 0 || B.vy !== 0 || B.vz !== 0) planetBounceSeen = true;
      if (Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z) < A.radius + B.radius + 0.02) planetBounceSeen = true;
    }
    if (hitA && aBouncedOffFloor && bStartMoving && audio.basketballs.some((e) => e.kind === 'floor')) break;
  }
  assert.ok(hitA, 'basketball hit planet A and made the rubber-bounce sound');
  assert.ok(aMoved > 0.35, `planet A was knocked a good distance (${aMoved.toFixed(2)} m)`);
  assert.ok(bMoved > 0.05, `planet B got bumped by planet A (moved ${bMoved.toFixed(2)} m)`);
  assert.ok(bStartMoving, 'planet-planet bounce: B gained velocity when A collided with it');
  assert.ok(aTouchedFloor, 'planet A fell to the real floor');
  assert.ok(aBouncedOffFloor, 'planet A bounced back UP off the real floor');
  assert.ok(minAy >= A.radius - 1e-4, `planet never sinks through the floor (min y ${minAy.toFixed(3)} >= radius ${A.radius})`);
  assert.ok(audio.basketballs.some((e) => e.kind === 'planet'), 'planet-hit bounce sound played');
  assert.ok(audio.basketballs.some((e) => e.kind === 'floor'), 'basketball floor bounce sound played');
  assert.equal(audio.explosions, 0, 'still no destruction/explosions after the whole knockback sequence');
  assert.equal(game.score, 0);
  console.log(`      planet A knocked ${aMoved.toFixed(2)} m, bounced off the floor (min y ${minAy.toFixed(2)} m), bumped B ${bMoved.toFixed(2)} m; 0 damage dealt`);
});

test('basketball bounces off spaceships harmlessly and ammo reverts to blaster after 3 throws', () => {
  const { game, audio, debris, explosions } = makeGame(47);
  game.reset();
  game.setStars([]);
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true);
  const ship = game.ships[0];
  ship.startX = 0; ship.startY = 1.6; ship.startZ = -1.6;
  ship.x = 0; ship.y = 1.6; ship.z = -1.6;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  game.setWeapon('basketball');
  game.fire(RAY_FORWARD, 'test');
  const ball = game.projectiles.basketballs[0];
  const dt = 1 / 120;
  let t = 0;
  while (t < 1 && !audio.basketballs.some((e) => e.kind === 'ship')) { game.update(dt, CTX); t += dt; }
  assert.ok(audio.basketballs.some((e) => e.kind === 'ship'), 'ball bounced off the ship');
  assert.ok(ball.vz > 0, 'ball reflected back toward the thrower');
  assert.ok(game.ships.includes(ship), 'ship NOT destroyed by the basketball');
  assert.equal(game.shipsDestroyed, 0);
  assert.equal(game.score, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(debris.shipCalls.length, 0);
  assert.equal(explosions.calls.length, 0);

  // 3 throws -> back to blaster
  const g2 = makeGame(49);
  g2.game.reset();
  g2.game.setStars([]);
  g2.game.setWeapon('basketball');
  const upRay = { origin: [0, 1.6, 0.4], dir: [0, 1, 0] };
  assert.equal(g2.game.fire(upRay, 'test').weapon, 'basketball');
  assert.equal(g2.game.weapon.ammo, 2);
  assert.equal(g2.game.fire(upRay, 'test').weapon, 'basketball');
  assert.equal(g2.game.fire(upRay, 'test').weapon, 'basketball');
  assert.equal(g2.game.weapon.type, 'blaster', 'after 3 basketballs the weapon reverts to blaster');
  assert.equal(g2.game.weapon.ammo, Infinity);
});

// ------------------------------------------------------------ wiring checks
test('basketball wiring: game physics + callbacks, projectiles, shader look, scene, main, audio, voice and landing page', () => {
  const gameSrc = fs.readFileSync(path.join(root, 'src', 'game.js'), 'utf8');
  assert.ok(gameSrc.includes('fireBasketball(') && gameSrc.includes('this.projectiles.spawnBasketball('), 'game launches basketballs');
  assert.ok(gameSrc.includes('updatePlanetPhysics(') && gameSrc.includes('PLANET_FLOOR_RESTITUTION') && gameSrc.includes('PLANET_PLANET_RESTITUTION'), 'knocked planet bounce physics present');
  assert.ok(gameSrc.includes('onBasketballBounce') && gameSrc.includes('this.audio.basketball(kind, impactSpeed)'), 'bounce callback plays rubber bounce sound');
  assert.ok(gameSrc.includes('BASKETBALL_TYPE = 101') && gameSrc.includes('BASKETBALL_PATTERN = 15'));
  const projSrc = fs.readFileSync(path.join(root, 'src', 'projectiles.js'), 'utf8');
  assert.ok(projSrc.includes('spawnBasketball(') && projSrc.includes('updateBasketballs('), 'ProjectileSystem handles basketballs');
  assert.ok(projSrc.includes('p.vx -= nx * push') && projSrc.includes('p.vy += b.pop'), 'planet knockback applied from basketball hits');
  const ballFn = projSrc.slice(projSrc.indexOf('updateBasketballs(dt, ctx, planets, ships) {'), projSrc.indexOf('updateStickies(dt, ctx, planets, ships) {'));
  assert.ok(!ballFn.includes('onHitPlanet') && !ballFn.includes('onHitShip'), 'basketball collisions never destroy/damage targets');
  assert.ok(ballFn.includes("onBasketballBounce(b, 'planet'") && ballFn.includes("onBasketballBounce(b, 'floor'") && ballFn.includes("onBasketballBounce(b, 'ship'"), 'bounce callbacks for planet/floor/ship');
  const shSrc = fs.readFileSync(path.join(root, 'src', 'shaders.js'), 'utf8');
  assert.ok(shSrc.includes('15: `if (pat == 15)') && shSrc.includes('BASKETBALL'), 'shader basketball branch');
  const sceneSrc = fs.readFileSync(path.join(root, 'src', 'scene.js'), 'utf8');
  assert.ok(sceneSrc.includes('BASKETBALL_TYPE') && sceneSrc.includes('BASKETBALL_PATTERN'), 'renderer imports basketball look constants');
  assert.ok(sceneSrc.includes('if (basketballs && basketballs.length > 0)') && sceneSrc.includes('this.planetProgFor(BASKETBALL_TYPE, BASKETBALL_PATTERN)'), 'renderer draws basketballs with the planet basketball shader');
  assert.ok(sceneSrc.includes('m4rotX(b.rotX || 0)') && sceneSrc.includes('m4rotZ(b.rotZ || 0)'), 'basketballs roll/tumble');
  const mainSrc = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  assert.equal(mainSrc.split('basketballs: game.projectiles.basketballs').length - 1, 2, 'both views receive the basketballs');
  const audioSrc = fs.readFileSync(path.join(root, 'src', 'audio.js'), 'utf8');
  assert.ok(audioSrc.includes('basketball(kind = \'floor\', impact = 4) {'), 'AudioFx has a synthesized rubber bounce sound');
  assert.ok(audioSrc.includes("basketball: 'audio/voice/basketball.wav'"), 'basketball voice line registered');
  assert.ok(fs.existsSync(path.join(root, 'audio', 'voice', 'basketball.wav')), 'basketball.wav voice line exists');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('basketball'), 'landing page mentions the basketball');
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.ok(readme.includes('Basketball') || readme.includes('basketball'), 'README documents the basketball');
});

console.log(`\n${passed} basketball tests passed.`);
