// Lightning weapon tests: `node tests/lightning.test.mjs`
// Chain-lightning strike: animated bolt extends from the player to the aimed
// planet/spaceship, the target extends its own bolt to its nearest unvisited
// planet, that planet does the same, and after 5 seconds every electrified
// planet (and spaceship) explodes.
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
} from '../src/game.js';
import { SHIP_SCORE } from '../src/ships.js';
import { VOICE_LINES, AudioFx } from '../src/audio.js';
import {
  LIGHTNING_FUSE_TIME,
  LIGHTNING_EXTEND_TIME,
  LIGHTNING_ARC_LIFE,
  LIGHTNING_SEGMENTS,
  LIGHTNING_COLOR,
  LIGHTNING_BOLT_COLOR,
  lightningExtendProgress,
  lightningBoltPoints,
} from '../src/lightning.js';
import { LIGHTNING_VS, LIGHTNING_FS } from '../src/shaders.js';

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
  const effects = {
    particles: [], beams: [], bursts: [], explosions: [],
    reset() { this.particles.length = 0; this.beams.length = 0; },
    spawnExplosion(pos, palette, burstRng, scale) { this.explosions.push({ pos: pos.slice(), scale }); },
    spawnDust() {},
    spawnColorBurst(pos, color, count) { this.bursts.push({ pos: pos.slice(), color: color.slice(), count }); },
    addBeam() {},
    addParticle(p) { this.particles.push(p); },
  };
  const audio = {
    lightningCalls: 0, lightningHits: 0, explosions: 0, shoots: 0, pickups: 0,
    lightning() { this.lightningCalls++; },
    lightningHit() { this.lightningHits++; },
    explode() { this.explosions++; },
    shoot() { this.shoots++; },
    pickup() { this.pickups++; },
  };
  const debris = {
    calls: [], shipCalls: [],
    clear() { this.calls.length = 0; this.shipCalls.length = 0; },
    shatter(planet, dir, opts) { this.calls.push({ planet, dir, opts, t: null }); return 6; },
    shatterShip(ship, dir, opts) { this.shipCalls.push({ ship, dir, opts }); return 4; },
  };
  const explosions = {
    calls: [],
    clear() { this.calls.length = 0; },
    spawn(pos, opts) { this.calls.push({ pos: pos.slice(), opts }); },
  };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

function addPlanet(game, x, y, z, radius = 0.22) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  p.bobAmp = 0; // deterministic positions for chain/timing tests
  game.planets.push(p);
  return p;
}

function stepUntil(game, cond, maxT = 10, dt = 1 / 120, ctx = CTX) {
  let t = 0;
  let guard = 0;
  while (!cond() && t < maxT && guard++ < 5000) {
    game.update(dt, ctx);
    t += dt;
  }
  return t;
}

// ---------------------------------------------------------------- weapon ----
test('lightning is a single-burst chain-lightning weapon with equal spawn weight and its own voice line', () => {
  const def = WEAPONS.lightning;
  assert.ok(def, 'WEAPONS.lightning exists');
  assert.equal(def.name, 'Lightning');
  assert.equal(def.ammo, 1, 'one chain-lightning strike per crystal');
  assert.ok(def.cooldown > 0.4 && def.cooldown <= 2.0);
  assert.equal(def.fuseTime, LIGHTNING_FUSE_TIME);
  assert.equal(def.extendTime, LIGHTNING_EXTEND_TIME);
  assert.equal(LIGHTNING_FUSE_TIME, 5.0, 'each electrified planet explodes after 5 seconds');
  assert.ok(LIGHTNING_EXTEND_TIME > 0.05 && LIGHTNING_EXTEND_TIME < 1.0);
  assert.ok(LIGHTNING_ARC_LIFE > LIGHTNING_FUSE_TIME);
  assert.ok(LIGHTNING_SEGMENTS >= 10);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], LIGHTNING_COLOR[i], `crystal colour component ${i}`);
  // electric white-blue: blue clearly dominant, all channels bright
  assert.ok(LIGHTNING_COLOR[2] > LIGHTNING_COLOR[0] && LIGHTNING_COLOR[0] > 0.7 && LIGHTNING_COLOR[1] > 0.8);
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'lightning') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `lightning colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('lightning'), 'lightning crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);
  const lt = POWERUP_TYPES.find((t) => t.type === 'lightning');
  assert.equal(lt.weight, 1);

  const { game } = makeGame(5);
  const picks = {};
  for (let i = 0; i < 4200; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/4200)`);

  assert.equal(VOICE_LINES.lightning, 'audio/voice/lightning.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.lightning)), 'lightning.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.lightning, 'function', 'AudioFx.lightning() zap exists');
  assert.equal(typeof AudioFx.prototype.lightningHit, 'function', 'AudioFx.lightningHit() crackle exists');
});

// --------------------------------------------------------- bolt geometry ----
test('lightning bolt points extend from source to target, stay jagged and animate over time', () => {
  const arc = {
    x0: 0, y0: 1, z0: 0,
    x1: 2, y1: 1, z1: 0,
    age: 0, extendTime: 0.2, struck: false, seed: 3.7,
  };
  assert.equal(lightningExtendProgress(arc), 0);
  assert.deepEqual(lightningBoltPoints(arc, 0), [], 'zero progress -> no visible bolt yet');

  arc.age = 0.1;
  assert.ok(Math.abs(lightningExtendProgress(arc) - 0.5) < 1e-9, 'halfway extended');
  const half = lightningBoltPoints(arc, 0.03);
  assert.ok(half.length >= 2, 'partial bolt has points');
  assert.ok(Math.abs(half[0][0] - 0) < 1e-9 && Math.abs(half[0][1] - 1) < 1e-9, 'starts exactly at the source');
  const tip = half[half.length - 1];
  assert.ok(Math.abs(tip[0] - 1) < 1e-9 && Math.abs(tip[1] - 1) < 1e-9 && Math.abs(tip[2]) < 1e-9, 'tip is halfway toward the target while extending');

  arc.age = 0.2;
  assert.equal(lightningExtendProgress(arc), 1);
  const full = lightningBoltPoints(arc, 0.03);
  assert.equal(full.length, LIGHTNING_SEGMENTS + 1, 'fully extended bolt has all segments');
  assert.ok(Math.hypot(full[0][0], full[0][1] - 1, full[0][2]) < 1e-9, 'first point = source');
  const lastP = full[full.length - 1];
  assert.ok(Math.hypot(lastP[0] - 2, lastP[1] - 1, lastP[2]) < 1e-9, 'last point = target');
  // intermediate points wander off the straight chord (jagged electricity)
  let maxOff = 0;
  for (const p of full) maxOff = Math.max(maxOff, Math.hypot(p[1] - 1, p[2]));
  assert.ok(maxOff > 0.05, `bolt is visibly jagged (max perpendicular offset ${maxOff.toFixed(3)} m)`);
  // animation: shape reshapes over time
  const later = lightningBoltPoints(arc, 0.31);
  let diff = 0;
  for (let i = 0; i < full.length; i++) diff += Math.hypot(full[i][0] - later[i][0], full[i][1] - later[i][1], full[i][2] - later[i][2]);
  assert.ok(diff > 0.2, 'bolt crackles/reshapes as time advances');

  // struck arcs are always fully extended regardless of age
  const struck = { ...arc, age: 0.01, struck: true };
  assert.equal(lightningExtendProgress(struck), 1);
  assert.equal(lightningBoltPoints(struck, 0.05).length, LIGHTNING_SEGMENTS + 1);

  // degenerate zero-length arc produces no geometry
  assert.deepEqual(lightningBoltPoints({ ...arc, x1: 0, z1: 0 }, 0.1), []);
});

// ------------------------------------------------------- game chain logic ---
test('lightning bolt chains from player -> planet -> nearest planet -> ... and every planet explodes 5 s after being struck', () => {
  const { game, audio, effects, debris, explosions } = makeGame(71);
  game.reset();
  game.setStars([]);
  const P0 = addPlanet(game, 0, 1.6, -1.6, 0.22); // aimed target
  const P1 = addPlanet(game, 0.8, 1.6, -1.9, 0.2); // nearest to P0 (0.854 m)
  const P2 = addPlanet(game, -1.5, 1.6, -2.4, 0.2);
  const P3 = addPlanet(game, -0.5, 1.8, -2.9, 0.2); // nearest to P1 (1.651 m vs P2 2.354 m)
  // nearest chain from P0: P0 -> P1 -> P3 -> P2
  game.setWeapon('lightning');
  assert.equal(game.weapon.ammo, 1, '1 chain-lightning strike');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'lightning');
  assert.equal(info.name, 'Lightning');
  assert.equal(info.active, true);

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'lightning');
  assert.equal(res.hit, true);
  assert.equal(res.target, P0, 'aimed planet is the initial target');
  assert.equal(res.targetKind, 'planet');
  assert.equal(game.weapon.type, 'blaster', 'reverts to blaster immediately');
  assert.equal(audio.lightningCalls, 1, 'electric zap plays on fire');
  assert.equal(audio.shoots, 0, 'not the blaster');
  assert.equal(game.lightningArcs.length, 1, 'one animated bolt in flight');
  const first = game.lightningArcs[0];
  assert.equal(first.from, null, 'first bolt starts at the player');
  assert.equal(first.to, P0);
  assert.ok(Math.abs(first.x0 - HEAD[0]) < 1e-9 && Math.abs(first.y0 - HEAD[1]) < 1e-9 && Math.abs(first.z0 - HEAD[2]) < 1e-9, 'bolt starts at player position');
  assert.ok(Math.abs(first.x1 - P0.x) < 1e-9 && Math.abs(first.y1 - P0.y) < 1e-9 && Math.abs(first.z1 - P0.z) < 1e-9, 'bolt ends at target');
  assert.equal(first.struck, false, 'target not struck until the bolt reaches it');
  assert.equal(P0.lightningTimer, 0, 'no fuse before the bolt arrives');
  assert.equal(game.lightningArcs.length, 1);

  // step until the first bolt reaches P0
  const dt = 1 / 120;
  let t = 0;
  let tP0 = null;
  let guard = 0;
  while (P0.lightningTimer === 0 && t < 2 && guard++ < 1000) {
    game.update(dt, CTX);
    t += dt;
  }
  tP0 = t;
  assert.ok(tP0 >= LIGHTNING_EXTEND_TIME - dt && tP0 <= LIGHTNING_EXTEND_TIME + 2 * dt, `bolt reaches P0 after extend time (${tP0.toFixed(3)} s)`);
  assert.ok(P0.lightningTimer > LIGHTNING_FUSE_TIME - 0.05 && P0.lightningTimer <= LIGHTNING_FUSE_TIME, '5 s fuse starts when struck');
  assert.equal(P0.lightningStruck, true);
  assert.equal(first.struck, true);
  assert.equal(audio.lightningHits, 1, 'hit crackle on strike');
  assert.equal(game.lightningArcs.length, 2, 'P0 immediately extends its own bolt to its nearest unvisited planet');
  const second = game.lightningArcs[1];
  assert.equal(second.from, P0, 'second bolt starts at the struck planet');
  assert.equal(second.to, P1, 'P0 chains to its nearest planet P1');
  assert.equal(res.chain.visited.size, 2);

  // step until all four planets have actually been struck (bolts reached them)
  guard = 0;
  while (![P0, P1, P2, P3].every((p) => p.lightningTimer > 0) && t < 3 && guard++ < 2000) {
    game.update(dt, CTX);
    t += dt;
  }
  assert.equal(res.chain.visited.size, 4, 'all planets joined the chain');
  assert.ok(t < 1.5, `chain propagates quickly (${t.toFixed(2)} s)`);
  assert.equal(game.lightningArcs.length, 4, 'four bolts: player->P0->P1->P3->P2');
  const arcs = game.lightningArcs;
  assert.equal(arcs[0].from, null);
  assert.equal(arcs[0].to, P0);
  assert.equal(arcs[1].from, P0);
  assert.equal(arcs[1].to, P1, 'P0 -> nearest P1');
  assert.equal(arcs[2].from, P1);
  assert.equal(arcs[2].to, P3, 'P1 -> nearest unvisited P3');
  assert.equal(arcs[3].from, P3);
  assert.equal(arcs[3].to, P2, 'P3 -> remaining nearest P2');
  assert.equal(arcs[3].struck, true, 'last bolt reached the last planet');
  for (const p of [P0, P1, P2, P3]) {
    assert.ok(p.lightningTimer > 4.2 && p.lightningTimer <= LIGHTNING_FUSE_TIME, `${p.id}: 5 s fuse ticking (${p.lightningTimer.toFixed(2)} left)`);
    assert.equal(p.hp, PLANET_HP, 'no damage before the 5 s fuse ends');
  }
  // electric strike bursts played for each newly struck target
  assert.ok(effects.bursts.some((b) => b.color[0] === LIGHTNING_BOLT_COLOR[0] && b.color[1] === LIGHTNING_BOLT_COLOR[1]), 'electric bolt colour burst');
  assert.ok(audio.lightningHits >= 4, 'crackle on every strike');

  // Verify nothing explodes before 5 seconds after it was struck.
  const tCheck = tP0 + LIGHTNING_FUSE_TIME - 0.15;
  guard = 0;
  while (t < tCheck && guard++ < 4000) {
    game.update(dt, CTX);
    t += dt;
  }
  assert.equal(game.planets.length, 4, 'all planets still alive just before P0 fuse ends');
  assert.equal(game.score, 0);
  assert.equal(debris.calls.length, 0);

  // Cross P0's 5 s explosion moment.
  guard = 0;
  while (game.planets.includes(P0) && guard++ < 200) {
    game.update(dt, CTX);
    t += dt;
  }
  const tP0Explode = t;
  assert.ok(!game.planets.includes(P0), 'P0 explodes 5 s after being struck');
  assert.ok(Math.abs(tP0Explode - tP0 - LIGHTNING_FUSE_TIME) < 0.05, `P0 exploded ${(tP0Explode - tP0).toFixed(3)} s after its strike (expected 5.0)`);
  assert.ok(game.score >= 100 && game.destroyed >= 1, 'P0 awards score and counts as destroyed');
  assert.ok(debris.calls.some((c) => c.planet === P0), 'P0 shatters into Voronoi debris');
  assert.ok(audio.explosions >= 1, 'explosion sound plays');
  assert.ok(explosions.calls.length >= 1);

  // P1, P3 and P2 explode in chain order shortly after (each 5 s after its own strike).
  const order = [];
  guard = 0;
  while (game.planets.length > 0 && guard++ < 2000) {
    const before = game.planets.slice();
    game.update(dt, CTX);
    t += dt;
    for (const p of before) if (!game.planets.includes(p)) order.push(p);
  }
  assert.deepEqual(order, [P1, P3, P2], 'chained planets explode in strike order');
  assert.equal(game.planets.length, 0, 'all four planets exploded');
  assert.equal(game.destroyed, 4);
  assert.equal(game.score, 400, '100 points per planet');
  assert.equal(debris.calls.length, 4, 'all four shattered into debris');
  assert.equal(game.lightningArcs.length, 0, 'bolts cleaned up after targets explode');
  assert.ok(t > tP0 + LIGHTNING_FUSE_TIME && t < tP0 + LIGHTNING_FUSE_TIME + 2.0, 'last planet explodes within ~1 s after the first');
  assert.equal(game.starRegenVersion, 0, 'lightning does not regenerate stars');
});

test('lightning can strike a spaceship first, which then arcs to its nearest planet and chains on', () => {
  const { game, audio, debris } = makeGame(79);
  game.reset();
  game.setStars([]);
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true);
  const ship = game.ships[0];
  ship.startX = 0; ship.startY = 1.6; ship.startZ = -1.6;
  ship.x = 0; ship.y = 1.6; ship.z = -1.6;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  const P1 = addPlanet(game, 0.9, 1.6, -2.0, 0.2);
  const P2 = addPlanet(game, -0.7, 1.6, -2.6, 0.2);
  game.setWeapon('lightning');
  const res = game.fire(RAY, 'test');
  assert.equal(res.hit, true);
  assert.equal(res.target, ship, 'aimed spaceship is struck first');
  assert.equal(res.targetKind, 'ship');
  assert.equal(game.lightningArcs.length, 1);
  const arc = game.lightningArcs[0];
  assert.equal(arc.to, ship);
  // arc endpoint follows the moving target while the bolt extends
  ship.x += 0.25;
  game.update(1 / 120, CTX);
  assert.ok(Math.abs(arc.x1 - ship.x) < 1e-6, 'bolt endpoint tracks the moving spaceship');
  ship.x = 0;

  const dt = 1 / 120;
  const t = stepUntil(game, () => res.chain.visited.size >= 3, 3, dt);
  assert.ok(t < 2, 'ship -> nearest planet -> next planet chain completes quickly');
  assert.equal(res.chain.visited.size, 3, 'ship + two planets');
  assert.ok(ship.lightningTimer > 0, 'spaceship electrified with a 5 s fuse');
  const arcs = game.lightningArcs;
  assert.equal(arcs.length, 3);
  assert.equal(arcs[0].to, ship);
  assert.equal(arcs[1].from, ship);
  assert.equal(arcs[1].to, P1, 'ship arcs to nearest planet P1');
  assert.equal(arcs[2].from, P1);
  assert.equal(arcs[2].to, P2, 'P1 arcs to remaining planet P2');

  // let the fuses run out: ship and both planets explode after 5 s
  let guard = 0;
  let tt = 0;
  while ((game.ships.length > 0 || game.planets.length > 0) && tt < 8 && guard++ < 3000) {
    game.update(dt, CTX);
    tt += dt;
  }
  assert.equal(game.ships.length, 0, 'spaceship exploded');
  assert.equal(game.planets.length, 0, 'both planets exploded');
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(game.destroyed, 3);
  assert.equal(game.score, SHIP_SCORE + 200, 'ship score + 2 planets');
  assert.equal(debris.shipCalls.length, 1, 'ship breaks into blocky debris');
  assert.ok(audio.explosions >= 3);
  assert.equal(game.lightningArcs.length, 0);
});

test('firing lightning into empty space fizzles harmlessly; reset clears lightning state', () => {
  const { game, audio } = makeGame(83);
  game.reset();
  game.setStars([]);
  addPlanet(game, 1.5, 1.6, -1.8, 0.2); // off to the side, not on the aim ray
  game.setWeapon('lightning');
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.hit, false, 'no target hit');
  assert.equal(res.chain, null);
  assert.equal(game.lightningArcs.length, 0, 'no bolt when nothing is hit');
  assert.equal(audio.lightningCalls, 1, 'zap still plays');
  assert.equal(game.weapon.type, 'blaster', 'ammo consumed on miss too');
  // reset clears arcs
  game.lightningArcs.push({ id: 1, from: null, to: null, x0: 0, y0: 0, z0: 0, x1: 1, y1: 0, z1: 0, age: 0, extendTime: 0.2, life: 5, struck: false, seed: 1 });
  game.reset();
  assert.equal(game.lightningArcs.length, 0, 'reset clears lightning bolts');
});

// --------------------------------------------------- shaders / scene wiring -
test('scene renders animated lightning ribbon bolts + electrified halos and main passes arcs in both views', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  assert.ok(LIGHTNING_VS.includes('layout(location = 0) in vec3 aPos') && LIGHTNING_VS.includes('aUv') && LIGHTNING_VS.includes('aSeed'), 'ribbon vertex layout');
  assert.ok(LIGHTNING_FS.includes('core') && LIGHTNING_FS.includes('glow') && LIGHTNING_FS.includes('flicker') && LIGHTNING_FS.includes('sparks'), 'electric core/glow/flicker shader');
  assert.ok(LIGHTNING_FS.includes('outColor = vec4(col, 0.0)'), 'additive light with untouched alpha');
  const scene = read('src/scene.js');
  assert.ok(scene.includes("createProgram(gl, LIGHTNING_VS, LIGHTNING_FS, 'lightning')"), 'lightning program compiled');
  assert.ok(scene.includes('buildLightning') && scene.includes('lightningBoltPoints'), 'lightning ribbon geometry builder');
  assert.ok(scene.includes('this.lightningVao') && scene.includes('MAX_LIGHTNING_QUADS'), 'lightning dynamic ribbon buffers');
  assert.ok(scene.includes('lightningArcs,') && scene.includes('buildLightning(camPos, lightningArcs, time)'), 'renderView receives arcs');
  assert.ok(scene.includes('p.lightningTimer > 0') && scene.includes('s.lightningTimer > 0'), 'electrified targets get crackling halos');
  const main = read('src/main.js');
  assert.equal(main.split('lightningArcs: game.lightningArcs').length - 1, 2, 'both XR and desktop views receive lightningArcs');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'lightning') return this.fireLightning("));
  assert.ok(game.includes('this.updateLightning(dt)') && game.includes('strikeLightning(') && game.includes('explodeLightningTarget('));
  assert.ok(game.includes('nearestUnvisitedPlanet(') && game.includes('spawnLightningArc('));
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('LIGHTNING_VS') && shaderCheck.includes('LIGHTNING_FS') && shaderCheck.includes("check('lightning-bolt-ribbon'"), 'shader-check compiles lightning shader');
  const html = read('index.html');
  assert.ok(/chain-lightning/i.test(html), 'landing page mentions lightning');
  assert.ok(read('README.md').includes('Lightning'), 'README documents the Lightning weapon');
});

console.log(`\n${passed} lightning tests passed.`);
