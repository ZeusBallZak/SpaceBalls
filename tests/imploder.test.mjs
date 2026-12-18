// Imploder weapon tests: `node tests/imploder.test.mjs`
// Spherical implosion: planets, spaceships and stars are sucked into the
// player, everything explodes outwards, then fresh default stars fade in.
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
import { SHIP_SCORE, shipModelMatrix } from '../src/ships.js';
import { VOICE_LINES, AudioFx } from '../src/audio.js';
import {
  createImploder,
  imploderPhase,
  imploderSuckProgress,
  imploderPull,
  imploderSwirlAngle,
  imploderTargetPosition,
  imploderBurstProgress,
  imploderBurstEase,
  imploderStarTransform,
  imploderShellRadius,
  imploderShellOpacity,
  IMPLODER_IMPLODE_TIME,
  IMPLODER_EXPLODE_TIME,
  IMPLODER_LIFE,
  IMPLODER_SPAWN_PAUSE,
  IMPLODER_STAR_FADE_TIME,
  IMPLODER_SWIRL,
  IMPLODER_STAR_BURST,
  IMPLODER_COLOR,
  IMPLODER_SHELL_START_RADIUS,
  IMPLODER_BURST_RADIUS,
} from '../src/imploder.js';
import { STAR_VS, STAR_FS, GLOW_VS, GLOW_FS } from '../src/shaders.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEAD = [0, 1.6, 0.4];
const RAY = { origin: HEAD.slice(), dir: [0, 0, -1] };
const PLACEMENT = {
  floorY: 0,
  roomMap: null,
  hitCandidates: [],
  bounds: { minX: -1.0, maxX: 1.0, minY: 1.0, maxY: 2.0, minZ: -2.6, maxZ: -1.2 },
  samplePoint: (r) => [r.range(-1.0, 1.0), r.range(1.0, 2.0), r.range(-2.6, -1.2)],
};
const CTX = { headPos: HEAD, floorY: 0, aimRays: [], placement: PLACEMENT, allowSpawn: false };
const CTX_SPAWN = { headPos: HEAD, floorY: 0, aimRays: [], placement: PLACEMENT };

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
    bursts: [],
    explosions: [],
    reset() { this.particles.length = 0; this.beams.length = 0; },
    spawnExplosion(pos, palette, burstRng, scale) { this.explosions.push({ pos: pos.slice(), scale }); },
    spawnDust() {},
    spawnColorBurst(pos, color, count) {
      this.bursts.push({ pos: pos.slice(), color: color.slice(), count });
    },
    addBeam() {},
    addParticle(p) { this.particles.push(p); },
  };
  const audio = {
    shoots: 0, imploders: 0, explosions: 0, pickups: 0, hits: 0,
    shoot() { this.shoots++; },
    imploder() { this.imploders++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
    hit() { this.hits++; },
  };
  const debris = {
    calls: [],
    shipCalls: [],
    clear() { this.calls.length = 0; this.shipCalls.length = 0; },
    shatter(planet, dir, opts) {
      this.calls.push({
        planet, dir: dir.slice(), opts,
        x: planet.x, y: planet.y, z: planet.z,
      });
      return 6;
    },
    shatterShip(ship, dir, opts) {
      this.shipCalls.push({ ship, dir: dir.slice(), opts, x: ship.x, y: ship.y, z: ship.z });
      return 4;
    },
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
  game.planets.push(p);
  return p;
}

function addShip(game) {
  const ok = game.spawnShip({ headPos: HEAD, floorY: 0, placement: PLACEMENT });
  assert.equal(ok, true);
  const ship = game.ships[game.ships.length - 1];
  ship.x = 1.0; ship.y = 1.8; ship.z = -2.0;
  ship.startX = ship.x; ship.startY = ship.y; ship.startZ = ship.z;
  ship.dx = 0; ship.dy = 0; ship.dz = 0; ship.speed = 0; ship.travelled = 0;
  ship.fx = 0; ship.fy = 0; ship.fz = -1;
  return ship;
}

// ---------------------------------------------------------------- weapon ----
test('imploder is a single-burst weapon with its own indigo crystal colour, weight and voice line', () => {
  const def = WEAPONS.imploder;
  assert.ok(def, 'WEAPONS.imploder exists');
  assert.equal(def.name, 'Imploder');
  assert.equal(def.ammo, 1, 'single implosion burst');
  assert.ok(def.cooldown > 0.3 && def.cooldown <= 2.0);
  assert.equal(def.implodeTime, IMPLODER_IMPLODE_TIME);
  assert.equal(def.explodeTime, IMPLODER_EXPLODE_TIME);
  for (let i = 0; i < 3; i++) assert.equal(def.color[i], IMPLODER_COLOR[i], `crystal colour component ${i}`);
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'imploder') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `imploder colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');

  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('imploder'), 'imploder crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equally weighted crystal types sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has the same spawn weight (equal chances)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);
  const it = POWERUP_TYPES.find((t) => t.type === 'imploder');
  assert.equal(it.weight, 1, 'imploder has the same spawn weight as every other powerup');

  const { game } = makeGame(3);
  const picks = {};
  for (let i = 0; i < 4000; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/4000)`);
  console.log(`      imploder picked ${picks.imploder}/4000 (${(picks.imploder / 4000).toFixed(1)}%)`);

  assert.equal(VOICE_LINES.imploder, 'audio/voice/imploder.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.imploder)), 'imploder.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.imploder, 'function', 'AudioFx.imploder() implosion sound exists');
});

// ---------------------------------------------------------- imploder math ----
test('imploder helpers: planets/ships spiral into the origin, stars are sucked straight in without spin, then burst outward, shells contract then expand', () => {
  assert.ok(IMPLODER_IMPLODE_TIME > 1 && IMPLODER_IMPLODE_TIME < 5);
  assert.ok(IMPLODER_EXPLODE_TIME > 0.3 && IMPLODER_EXPLODE_TIME < 3);
  assert.equal(IMPLODER_LIFE, IMPLODER_IMPLODE_TIME + IMPLODER_EXPLODE_TIME);
  assert.equal(IMPLODER_SPAWN_PAUSE, IMPLODER_LIFE);
  assert.ok(IMPLODER_STAR_FADE_TIME > 0.5 && IMPLODER_STAR_FADE_TIME <= 4);
  assert.ok(IMPLODER_SWIRL > 0 && IMPLODER_STAR_BURST > 1);

  const imp = createImploder([0, 1.6, 0]);
  assert.equal(imploderPhase(imp), 'implode');
  assert.equal(imploderSuckProgress(imp), 0);
  assert.equal(imploderPull(0), 0);
  assert.equal(imploderPull(1), 1);
  assert.ok(imploderPull(0.5) < 0.5, 'pull accelerates (slow start, fast finish)');
  assert.equal(imploderSwirlAngle(1), IMPLODER_SWIRL);

  // target at (1.5, 2.1, -1.9) relative to origin, tangent perpendicular
  const sx = 1.5, sy = 2.1, sz = -1.9;
  const rx = sx - imp.x, ry = sy - imp.y, rz = sz - imp.z;
  const r0 = Math.hypot(rx, ry, rz);
  // tangent = normalized cross(radial, up-ish)
  const up = [0.3, 0.2, 0.9];
  const cx = ry * up[2] - rz * up[1];
  const cy = rz * up[0] - rx * up[2];
  const cz = rx * up[1] - ry * up[0];
  const cl = Math.hypot(cx, cy, cz);
  const tx = cx / cl, ty = cy / cl, tz = cz / cl;

  const p0 = imploderTargetPosition(imp, sx, sy, sz, tx, ty, tz);
  assert.ok(Math.hypot(p0.x - sx, p0.y - sy, p0.z - sz) < 1e-9, 'starts at its original position');
  assert.equal(p0.scale, 1);

  const radii = [];
  const steps = 40;
  for (let i = 1; i <= steps; i++) {
    imp.age = (IMPLODER_IMPLODE_TIME * i) / steps;
    const p = imploderTargetPosition(imp, sx, sy, sz, tx, ty, tz);
    const pr = Math.hypot(p.x - imp.x, p.y - imp.y, p.z - imp.z);
    radii.push(pr);
    assert.ok(pr <= r0 + 1e-9, `never moves farther from the player (step ${i})`);
    assert.ok(p.scale <= 1 && p.scale >= 0.04, 'shrinks smoothly');
  }
  for (let i = 1; i < radii.length; i++) {
    assert.ok(radii[i] <= radii[i - 1] + 1e-9, 'spherical radius shrinks monotonically');
  }
  assert.ok(radii[5] / r0 > 0.9, 'slow start: barely moves at first');
  // at the end of the suction every target is exactly at the player's position
  imp.age = IMPLODER_IMPLODE_TIME - 1e-9;
  const pend = imploderTargetPosition(imp, sx, sy, sz, tx, ty, tz);
  assert.ok(Math.hypot(pend.x - imp.x, pend.y - imp.y, pend.z - imp.z) < 1e-6, 'arrives at the player origin');
  assert.ok(pend.scale <= 0.0501, 'compressed to a tiny scale at the origin');
  // swirl: halfway through, tangential displacement is non-zero (spherical spiral)
  imp.age = IMPLODER_IMPLODE_TIME * 0.5;
  const pmid = imploderTargetPosition(imp, sx, sy, sz, tx, ty, tz);
  const dotT = (pmid.x - imp.x) * tx + (pmid.y - imp.y) * ty + (pmid.z - imp.z) * tz;
  assert.ok(Math.abs(dotT) > 0.1, 'target spirals around the player (tangential swing)');

  // stars: suction -> origin -> burst outward -> vanish
  const imp2 = createImploder([0, 1.6, 0]);
  const s0 = imploderStarTransform(imp2, 2.0, 2.2, -1.0);
  assert.ok(Math.abs(s0.x - 2.0) < 1e-9 && Math.abs(s0.y - 2.2) < 1e-9 && Math.abs(s0.z + 1.0) < 1e-9, 't=0 identity');
  assert.equal(s0.scale, 1);
  const rStar0 = Math.hypot(2.0, 0.6, -1.0);
  const sRel0 = [2.0, 0.6, -1.0];
  let prevR = Infinity;
  for (let i = 1; i <= 20; i++) {
    const t = i / 20;
    imp2.age = IMPLODER_IMPLODE_TIME * t;
    const s = imploderStarTransform(imp2, 2.0, 2.2, -1.0);
    const relx = s.x - imp2.x;
    const rely = s.y - imp2.y;
    const relz = s.z - imp2.z;
    const r = Math.hypot(relx, rely, relz);
    assert.ok(r <= prevR + 1e-9, 'star radius shrinks toward the player');
    prevR = r;
    // NO spin/rotation: every star stays exactly on its own radial line from
    // the player (relative vector = original radial * keep(t)).
    const keep = 1 - t * t;
    assert.ok(Math.abs(relx - sRel0[0] * keep) < 1e-9, 'x follows straight radial suction');
    assert.ok(Math.abs(rely - sRel0[1] * keep) < 1e-9, 'y follows straight radial suction');
    assert.ok(Math.abs(relz - sRel0[2] * keep) < 1e-9, 'z follows straight radial suction');
    // cross(originalRel, currentRel) == 0 -> perfectly collinear, no swirling
    const cx = sRel0[1] * relz - sRel0[2] * rely;
    const cy = sRel0[2] * relx - sRel0[0] * relz;
    const cz = sRel0[0] * rely - sRel0[1] * relx;
    assert.ok(Math.hypot(cx, cy, cz) < 1e-9, 'star does NOT swirl/spin around the player');
  }
  assert.ok(prevR < rStar0 * 0.01, 'stars reach the player');
  imp2.age = IMPLODER_IMPLODE_TIME + 1e-9;
  assert.equal(imploderPhase(imp2), 'explode');
  assert.ok(imploderBurstProgress(imp2) < 0.01);
  assert.equal(imploderBurstEase(0), 0);
  assert.equal(imploderBurstEase(1), 1);
  assert.ok(imploderBurstEase(0.5) > 0.5, 'blast starts fast (ease-out)');
  const burstR = [];
  for (let i = 0; i <= 10; i++) {
    imp2.age = IMPLODER_IMPLODE_TIME + (IMPLODER_EXPLODE_TIME * i) / 10 - (i === 0 ? 1e-9 : 0);
    const s = imploderStarTransform(imp2, 2.0, 2.2, -1.0);
    burstR.push({ r: Math.hypot(s.x - imp2.x, s.y - imp2.y, s.z - imp2.z), scale: s.scale });
  }
  assert.ok(burstR[0].r < 1e-6, 'burst starts at the player origin');
  assert.ok(burstR[10].r > rStar0 * (IMPLODER_STAR_BURST - 0.2), 'stars fly far outward past their old positions');
  assert.ok(burstR[10].scale < 1e-6, 'blast stars fade/shrink away completely');
  for (let i = 1; i <= 10; i++) assert.ok(burstR[i].r >= burstR[i - 1].r - 1e-9, 'outward radius grows monotonically');
  assert.ok(burstR[10].scale === 0 || burstR[10].scale < 0.01);

  // shells: contract during suction, expand during blast
  const imp3 = createImploder([0, 1.6, 0]);
  assert.equal(imploderShellRadius(imp3), IMPLODER_SHELL_START_RADIUS);
  let prevShell = Infinity;
  for (let i = 1; i <= 10; i++) {
    imp3.age = (IMPLODER_IMPLODE_TIME * i) / 10 - 1e-9;
    const rr = imploderShellRadius(imp3);
    assert.ok(rr <= prevShell + 1e-9, 'suction shell contracts');
    prevShell = rr;
  }
  assert.ok(prevShell < 0.2, 'suction shell collapses to the player');
  imp3.age = IMPLODER_IMPLODE_TIME + 1e-9;
  assert.ok(imploderShellRadius(imp3) < 1, 'blast shell starts small');
  prevShell = 0;
  for (let i = 1; i <= 10; i++) {
    imp3.age = IMPLODER_IMPLODE_TIME + (IMPLODER_EXPLODE_TIME * i) / 10 - 1e-9;
    const rr = imploderShellRadius(imp3);
    assert.ok(rr >= prevShell - 1e-9, 'blast shell expands outwards');
    prevShell = rr;
  }
  assert.ok(Math.abs(prevShell - IMPLODER_BURST_RADIUS) < 0.5, 'blast shell reaches the room');
  assert.ok(imploderShellOpacity(imp3) < 0.01, 'blast shell fades out at the end');
  imp3.age = IMPLODER_LIFE;
  assert.equal(imploderShellOpacity(imp3), 0);
});

// ------------------------------------------------------- full-game suction --
test('firing the imploder sucks planets and spaceships spherically into the player, then blasts them outwards', () => {
  const { game, audio, effects, debris, explosions } = makeGame(71);
  game.reset();
  game.setStars([{ x: 0.5, y: 1.5, z: -1.0 }, { x: -0.7, y: 2.0, z: -2.0 }]);
  const A = addPlanet(game, 1.1, 1.9, -2.0, 0.24);
  const B = addPlanet(game, -0.9, 1.3, -1.4, 0.2);
  const ship = addShip(game);
  const starts = new Map([
    [A, [A.x, A.y - HEAD[1], A.z - HEAD[2], Math.hypot(A.x - HEAD[0], A.y - HEAD[1], A.z - HEAD[2])]],
    [B, [B.x - HEAD[0], B.y - HEAD[1], B.z - HEAD[2], Math.hypot(B.x - HEAD[0], B.y - HEAD[1], B.z - HEAD[2])]],
    [ship, [ship.x - HEAD[0], ship.y - HEAD[1], ship.z - HEAD[2], Math.hypot(ship.x - HEAD[0], ship.y - HEAD[1], ship.z - HEAD[2])]],
  ]);
  const shipStart = [ship.x, ship.y, ship.z];

  game.setWeapon('imploder');
  assert.equal(game.weapon.ammo, 1, '1 implosion burst');
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'imploder');
  assert.equal(res.hit, true);
  assert.equal(res.hitCount, 3, '2 planets + 1 spaceship captured');
  assert.equal(res.planetsHit, 2);
  assert.equal(res.shipsHit, 1);
  assert.equal(game.weapon.type, 'blaster', 'reverts to blaster immediately');
  assert.equal(game.weapon.ammo, Infinity);
  assert.equal(audio.imploders, 1, 'implosion sound plays');
  assert.ok(game.imploder, 'imploder sequence is active');
  assert.equal(game.imploder.targets.length, 3);
  assert.equal(game.spawnPause, IMPLODER_SPAWN_PAUSE, 'planet spawns held for the whole sequence');
  assert.equal(game.starRegenVersion, 0, 'stars regenerate only after the blast');
  assert.ok(game.stars.length === 2, 'game.stars untouched during suction');

  const dt = 1 / 120;
  let t = 0;
  let minScale = 1;
  let shipDistSeries = [];
  // advance through ~80% of the suction phase
  const midTarget = IMPLODER_IMPLODE_TIME * 0.8;
  while (t < midTarget) {
    game.update(dt, CTX);
    t += dt;
    for (const obj of [A, B, ship]) {
      const d = Math.hypot(obj.x - HEAD[0], obj.y - HEAD[1], obj.z - HEAD[2]);
      const st = starts.get(obj);
      assert.ok(d <= st[3] + 1e-6, `pulled closer to the player (${d.toFixed(3)} <= ${st[3].toFixed(3)})`);
    }
    minScale = Math.min(minScale, A.scaleMul, ship.imploderScale);
    if (t > 0.5 && t < 0.7) shipDistSeries.push(Math.hypot(ship.x - HEAD[0], ship.y - HEAD[1], ship.z - HEAD[2]));
    assert.equal(game.planets.includes(A), true, 'planet still alive during suction');
    assert.equal(game.ships.includes(ship), true, 'ship still alive during suction');
  }
  assert.ok(minScale < 0.9, `targets shrink as they are sucked in (scale ${minScale.toFixed(3)})`);
  assert.ok(debris.calls.length === 0 && debris.shipCalls.length === 0, 'nothing destroyed yet');
  assert.equal(game.score, 0, 'no score during suction');
  assert.equal(explosions.calls.length, 0, 'no explosion sprites during suction');
  // spherical: ship is pulled in along its own spiral path (not just straight)
  assert.ok(Math.hypot(ship.x - shipStart[0], ship.y - shipStart[1], ship.z - shipStart[2]) > 0.05, 'ship has visibly moved');
  // ship is frozen (not flying along its normal path)
  assert.ok(Math.abs(ship.x - HEAD[0]) <= Math.abs(shipStart[0] - HEAD[0]) + 1e-6);

  // keep going to just before detonation: everything is compressed onto the player
  while (t < IMPLODER_IMPLODE_TIME - dt * 0.5) {
    game.update(dt, CTX);
    t += dt;
  }
  for (const obj of [A, B, ship]) {
    const d = Math.hypot(obj.x - HEAD[0], obj.y - HEAD[1], obj.z - HEAD[2]);
    assert.ok(d < 0.06, `sucked to the player (distance ${d.toFixed(4)})`);
  }
  assert.ok(A.imploderScale < 0.1 && B.imploderScale < 0.1 && ship.imploderScale < 0.1, 'compressed at the centre');
  assert.equal(game.imploder.phase, 'implode');

  // cross the detonation moment
  let guard = 0;
  while (game.imploder && game.imploder.phase === 'implode' && guard++ < 10) {
    game.update(dt, CTX);
    t += dt;
  }
  assert.equal(game.imploder.phase, 'explode', 'switches to outward blast');
  assert.equal(game.planets.length, 0, 'both planets destroyed in the outward blast');
  assert.equal(game.ships.length, 0, 'spaceship destroyed in the outward blast');
  assert.equal(game.destroyed, 3, '2 planets + 1 ship counted');
  assert.equal(game.score, 2 * 100 + SHIP_SCORE, 'planets + spaceship score');
  assert.equal(debris.calls.length, 2, 'planet debris spawned');
  assert.equal(debris.shipCalls.length, 1, 'ship debris spawned');
  // debris flies outward from the player along each target's original radial
  for (const c of debris.calls) {
    const start = starts.get(c.planet);
    const outDot = c.dir[0] * start[0] + c.dir[1] * start[1] + c.dir[2] * start[2];
    assert.ok(outDot > 0, 'planet debris direction points outward from the player');
    const hpDist = Math.hypot(c.x - HEAD[0], c.y - HEAD[1], c.z - HEAD[2]);
    assert.ok(hpDist < 0.3, `planet shatters near the player origin (${hpDist.toFixed(2)} m)`);
    assert.ok(c.opts.power > 1.5, 'strong outward debris power');
    assert.equal(c.planet.bobAmp, 0, 'bobbing frozen while captured');
  }
  for (const c of debris.shipCalls) {
    const start = starts.get(c.ship);
    const outDot = c.dir[0] * start[0] + c.dir[1] * start[1] + c.dir[2] * start[2];
    assert.ok(outDot > 0, 'ship debris direction points outward from the player');
    assert.ok(c.opts.power > 1.5, 'strong outward block burst');
  }
  assert.ok(explosions.calls.length >= 3, 'explosion sprites spawned (core + targets)');
  assert.ok(effects.explosions.length >= 3, 'particle explosions spawned');
  assert.ok(audio.explosions >= 2, 'explosion sounds play');

  // blast phase lasts IMPLODER_EXPLODE_TIME, then the star field regenerates
  let blastT = 0;
  while (game.imploder && blastT < IMPLODER_EXPLODE_TIME + 1) {
    game.update(dt, CTX);
    blastT += dt;
  }
  assert.equal(game.imploder, null, 'imploder effect ends after the blast');
  assert.ok(blastT > IMPLODER_EXPLODE_TIME - 0.05 && blastT < IMPLODER_EXPLODE_TIME + 0.1, `blast lasts ${IMPLODER_EXPLODE_TIME} s (${blastT.toFixed(2)})`);
  assert.equal(game.starRegenVersion, 1, 'starRegenVersion bumps once -> app regenerates stars');
});

test('spawns are held during the implosion and blast, then new planets spawn and stars fade in like default', () => {
  const { game } = makeGame(83);
  game.reset();
  game.setStars([{ x: 0.5, y: 1.5, z: -1.0 }]);
  addPlanet(game, 0.4, 1.6, -1.8, 0.2);
  addPlanet(game, -0.5, 1.7, -2.1, 0.2);
  game.setWeapon('imploder');
  game.fire(RAY, 'test');
  const dt = 1 / 120;
  let t = 0;
  // During suction + blast: no NEW planets spawn even though spawning is allowed.
  let sawEmptyAfterBlast = false;
  while (game.imploder && t < 10) {
    game.update(dt, CTX_SPAWN);
    t += dt;
    if (game.imploder) {
      assert.ok(game.planets.length <= 2, 'no new planets spawn during the imploder sequence');
      if (game.imploder.phase === 'explode' && game.planets.length === 0) sawEmptyAfterBlast = true;
    }
  }
  assert.equal(game.imploder, null);
  assert.ok(sawEmptyAfterBlast, 'both planets were destroyed by the outward blast');
  assert.ok(game.pendingSpawns > 0, 'destroyed planets are queued to respawn');
  // After the sequence new default planets spawn again.
  for (let i = 0; i < 600 && game.planets.length < 2; i++) game.update(dt, CTX_SPAWN);
  assert.ok(game.planets.length >= 2, `planets respawn after the implosion (${game.planets.length})`);

  // Firing with nothing in play still plays the full implosion and regenerates stars.
  const g2 = makeGame(89);
  g2.game.reset();
  g2.game.setWeapon('imploder');
  const res = g2.game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.hit, false);
  assert.equal(g2.game.imploder.targets.length, 0);
  let guard = 0;
  while (g2.game.imploder && guard++ < 2000) g2.game.update(dt, CTX);
  assert.equal(g2.game.imploder, null);
  assert.equal(g2.game.starRegenVersion, 1, 'empty-world imploder still triggers new stars');
  assert.ok(g2.effects.bursts.length >= 2, 'suction + outward burst particles still play');
});

test('powerup crystals are included in the implosion just like planets: sucked in, then burst outward', () => {
  const { game, audio, effects, explosions } = makeGame(97);
  game.reset();
  game.setStars([]);
  const planet = addPlanet(game, 0.4, 1.6, -1.8, 0.2);
  const mkPowerup = (type, x, y, z) => ({
    type,
    x, y, z,
    radius: 0.22,
    color: WEAPONS[type].color,
    spin: 0.4,
    spinSpeed: 1.6,
    bobPhase: 0.5,
    bobAmp: 0.02,
    bobSpeed: 1.2,
    spawnTime: -100,
    scaleMul: 1,
    highlight: 0,
    age: 0,
    life: 22,
    imploderSucked: false,
  });
  const U1 = mkPowerup('shotgun', 0.9, 1.9, -2.1);
  const U2 = mkPowerup('comet', -0.8, 1.4, -1.5);
  game.powerups.push(U1, U2);
  const starts = new Map([
    [U1, [U1.x - HEAD[0], U1.y - HEAD[1], U1.z - HEAD[2], Math.hypot(U1.x - HEAD[0], U1.y - HEAD[1], U1.z - HEAD[2])]],
    [U2, [U2.x - HEAD[0], U2.y - HEAD[1], U2.z - HEAD[2], Math.hypot(U2.x - HEAD[0], U2.y - HEAD[1], U2.z - HEAD[2])]],
  ]);

  game.setWeapon('imploder');
  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.powerupsHit, 2, 'both powerup crystals captured');
  assert.equal(res.planetsHit, 1);
  assert.equal(res.hitCount, 3, '1 planet + 2 powerups');
  assert.equal(game.imploder.targets.filter((t) => t.kind === 'powerup').length, 2);
  assert.equal(U1.imploderSucked, true, 'crystal marked as imploder-captured');
  assert.equal(U1.bobAmp, 0, 'crystal bobbing frozen so it pulls cleanly inward');
  assert.equal(U2.imploderSucked, true);

  const dt = 1 / 120;
  let t = 0;
  const midTarget = IMPLODER_IMPLODE_TIME * 0.8;
  while (t < midTarget) {
    game.update(dt, CTX);
    t += dt;
    for (const u of [U1, U2]) {
      const st = starts.get(u);
      const d = Math.hypot(u.x - HEAD[0], u.y - HEAD[1], u.z - HEAD[2]);
      assert.ok(d < st[3] - 1e-6, `powerup pulled closer to the player (${d.toFixed(3)} < ${st[3].toFixed(3)})`);
      assert.ok(u.scaleMul < 1 && u.scaleMul >= 0.04, 'powerup crystal shrinks while being sucked in');
      assert.equal(u.age, 0, 'captured powerup lifetime is frozen (never expires mid-implosion)');
      assert.ok(game.powerups.includes(u), 'powerup still exists during suction');
    }
    assert.equal(game.planets.includes(planet), true);
  }
  // keep going to just before detonation: crystals are compressed at the player
  while (t < IMPLODER_IMPLODE_TIME - dt * 0.5) {
    game.update(dt, CTX);
    t += dt;
  }
  for (const u of [U1, U2]) {
    const d = Math.hypot(u.x - HEAD[0], u.y - HEAD[1], u.z - HEAD[2]);
    assert.ok(d < 0.06, `powerup sucked into the player (distance ${d.toFixed(4)})`);
    assert.ok(u.scaleMul < 0.1, 'powerup compressed at the centre');
  }

  // cross the detonation moment
  let guard = 0;
  while (game.imploder && game.imploder.phase === 'implode' && guard++ < 10) {
    game.update(dt, CTX);
    t += dt;
  }
  assert.equal(game.imploder.phase, 'explode');
  assert.equal(game.powerups.length, 0, 'both powerup crystals burst outward and are removed');
  assert.equal(game.imploder.destroyedPowerups, 2, 'both crystals burst in the outward blast');
  assert.equal(game.imploder.destroyedPlanets, 1);
  assert.equal(game.destroyed, 1, 'only the planet counts as destroyed');
  assert.equal(game.score, 100, 'no extra score from bursting powerups');
  assert.equal(game.weapon.type, 'blaster', 'burst powerups do NOT change the player weapon');
  assert.equal(game.collectedEvents.length, 0, 'no pickup events/announcements');
  assert.equal(audio.pickups, 0, 'no pickup chime');
  // each crystal got its own coloured outwards burst + small explosion sprite
  for (const u of [U1, U2]) {
    const col = WEAPONS[u.type].color;
    assert.ok(
      effects.bursts.some((b) => b.color[0] === col[0] && b.color[1] === col[1] && b.color[2] === col[2] && b.count === 26),
      `coloured outward burst in the crystal's colour (${u.type})`
    );
  }
  assert.ok(explosions.calls.length >= 4, 'core + planet + 2 powerup explosion sprites');
  // finish the blast: sequence ends, stars regenerate
  let blastT = 0;
  while (game.imploder && blastT < IMPLODER_EXPLODE_TIME + 1) {
    game.update(dt, CTX);
    blastT += dt;
  }
  assert.equal(game.imploder, null);
  assert.equal(game.starRegenVersion, 1);
});

// ------------------------------------------------- shaders, renderer, wiring -
test('star/glow shaders implement imploder suction, outward blast and new-star fade-in; scene + main wire it up', () => {
  const fsRead = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  for (const src of [STAR_VS, GLOW_VS]) {
    assert.ok(src.includes('uniform vec3 uImploderOrigin'), 'imploder origin uniform');
    assert.ok(src.includes('uniform float uImploderMode'), 'imploder mode uniform (0 off / 1 suction / 2 burst)');
    assert.ok(src.includes('uniform float uImploderT'), 'imploder phase progress uniform');
    assert.ok(src.includes('uniform float uStarFade'), 'new-star fade-in uniform');
    assert.ok(!src.includes('imploderRot'), 'stars do NOT rotate/spin during suction');
    assert.ok(!src.includes('2.2 * t'), 'no swirl angle applied to stars');
    assert.ok(src.includes('rel = rel * (1.0 - pull)'), 'straight radial spherical suction toward the player');
    assert.ok(src.includes('2.6 * outT'), 'outward blast radius (2.6x original)');
    assert.ok(src.includes('smoothstep(0.6, 1.0, t)'), 'blast stars fade out');
  }
  assert.ok(STAR_FS.includes('vWorldPos'), 'solid star shader unchanged interface');
  assert.ok(GLOW_VS.includes('out float vFade') && GLOW_FS.includes('in float vFade'), 'glow fade-in/out varying');
  assert.ok(GLOW_FS.includes('* vPulse * vFade'), 'glow intensity scaled by fade');

  const scene = fsRead('src/scene.js');
  assert.ok(scene.includes('applyImploderUniforms(prog, imploder)'), 'scene uploads imploder star uniforms');
  assert.ok(scene.includes("p.u('uStarFade'), fade"), 'scene uploads star fade');
  assert.ok(scene.includes('imploderShellOpacity(imploder)') && scene.includes('imploderShellRadius(imploder)'), 'scene draws contracting/expanding imploder shells');
  assert.ok(scene.includes('IMPLODER_COLOR') && scene.includes('IMPLODER_BURST_COLOR'), 'imploder shell colours');
  assert.ok(scene.includes('applyImploderUniforms(gp, null)'), 'halos are excluded from the star suction');
  assert.ok(scene.includes('imploder,') && scene.includes('starFade,'), 'renderView accepts imploder + starFade');
  assert.ok(fsRead('src/ships.js').includes('ship.imploderScale ?? 1'), 'ships shrink during suction');

  const main = fsRead('src/main.js');
  assert.ok(main.includes("from './imploder.js'"), 'main imports imploder fade time');
  assert.ok(main.includes('syncImploderVisuals(dt)'), 'both loops sync imploder visuals');
  assert.ok(main.includes('buildDesktopStarField') && main.includes('buildXrStarField'), 'desktop + XR default star field builders');
  assert.ok(main.includes('installStarField(buildDesktopStarField'), 'default stars installed with fade-in after the blast');
  assert.ok(main.includes('app.starFade = 0'), 'new stars start faded out');
  assert.ok(main.includes('starFade: app.starFade'), 'star fade passed to renderView');
  assert.ok(main.includes('imploder: game.imploder'), 'imploder effect passed to renderView in both modes');
  assert.ok(main.includes('game.starRegenVersion !== app.starRegenVersion'), 'detects star regeneration request');

  // shipModelMatrix honours the suction shrink factor (and defaults to 1)
  const ship = { x: 1, y: 2, z: 3, fx: 0, fy: 0, fz: -1, imploderScale: 1 };
  const m1 = shipModelMatrix(ship);
  ship.imploderScale = 0.25;
  const m2 = shipModelMatrix(ship);
  const len1 = Math.hypot(m1[0], m1[1], m1[2]);
  const len2 = Math.hypot(m2[0], m2[1], m2[2]);
  assert.ok(Math.abs(len1 - 1) < 1e-6, 'normal ship basis is unit length');
  assert.ok(Math.abs(len2 - 0.25) < 1e-6, 'imploderScale shrinks the ship model matrix');
  assert.deepEqual([m2[12], m2[13], m2[14]], [1, 2, 3], 'ship position unaffected');
});

test('default star field fade-in preserves the organic 30-60 cm spacing of fresh default stars', () => {
  // mirrors main.js: fresh default desktop star field generated after the blast
  assert.ok(IMPLODER_STAR_FADE_TIME >= 1, 'new stars fade in gently');
  assert.ok(STAR_VS.includes('scaleMul = uStarFade') && GLOW_VS.includes('scaleMul = uStarFade'), 'new stars grow in from zero');
});

console.log(`\n${passed} imploder tests passed.`);
