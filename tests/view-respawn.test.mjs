// Field-of-view planet respawn tests: `node tests/view-respawn.test.mjs`
// Rule: whenever no planet is inside the player's field of view, unspawn up to
// 3 planets from behind the player and respawn them inside the field of view.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import {
  Game,
  POWERUP_PLANET_CLEARANCE,
  PLANET_HISTORY_CLEARANCE,
  PLANET_SEPARATION,
  PLANET_RADIUS_MIN,
  PLANET_RADIUS_MAX,
  VIEW_HALF_FOV_H,
  VIEW_HALF_FOV_V,
  VIEW_RELOCATE_COUNT,
  VIEW_RELOCATE_COOLDOWN,
} from '../src/game.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DT = 1 / 60;
const HEAD = [0, 1.6, 0.4];
const DESKTOP_BOUNDS = { minX: -1.15, maxX: 1.15, minY: 1.05, maxY: 1.95, minZ: -3.1, maxZ: -1.5 };

let passed = 0;
const failures = [];
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ✓ ' + name);
  } catch (err) {
    failures.push(name + ': ' + (err && err.stack || err));
    console.log('  ✗ ' + name + '\n    ' + (err && err.message || err));
  }
}

function makeHarness(seed = 7) {
  const rng = createRng(seed);
  const calls = { explosions: 0, debris: 0, explode: 0, hit: 0, pickup: 0 };
  const effects = { particles: [], beams: [], reset() { this.particles.length = 0; this.beams.length = 0; }, addParticle() {}, addBeam() {}, spawnExplosion() {}, spawnDust() {}, spawnColorBurst() {} };
  const audio = { shoot() {}, explode() { calls.explode++; }, pickup() { calls.pickup++; }, hit() { calls.hit++; } };
  const debris = { chunks: [], clear() {}, shatter() { calls.debris++; }, shatterShip() {} };
  const explosions = { sprites: [], clear() {}, spawn() { calls.explosions++; } };
  const smoke = { puffs: [], clear() {}, spawn() {}, update() {} };
  const game = new Game({ rng, effects, audio, debris, explosions, smoke });
  game.reset();
  game.planets.length = 0;
  game.planetSpawnHistory.length = 0;
  return { game, calls, rng };
}
function addPlanet(game, x, y, z, radius = 0.2) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -10;
  p.scaleMul = 1;
  game.planets.push(p);
  return p;
}
function makeCtx(dir, extra = {}) {
  return {
    headPos: HEAD.slice(),
    floorY: 0,
    aimRays: dir ? [{ origin: HEAD.slice(), dir: dir.slice() }] : [],
    viewDir: dir ? dir.slice() : undefined,
    placement: { bounds: { ...DESKTOP_BOUNDS }, roomMap: null, hitCandidates: [] },
    allowSpawn: true,
    ...extra,
  };
}
// Independent FOV check (same angular geometry as the game rule) used to
// assert that respawned planets are truly inside the player's view cone.
function viewAngles(planet, ctx = null, dir = null, head = HEAD) {
  const d = dir || ctx.viewDir;
  const h = head || (ctx && ctx.headPos) || HEAD;
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  const f = [d[0] / l, d[1] / l, d[2] / l];
  let r = [-f[2], 0, f[0]];
  const rl = Math.hypot(r[0], r[1], r[2]);
  if (rl < 1e-4) r = [1, 0, 0]; else r = [r[0] / rl, 0, r[2] / rl];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const rel = [planet.x - h[0], planet.y - h[1], planet.z - h[2]];
  const fwd = rel[0] * f[0] + rel[1] * f[1] + rel[2] * f[2];
  const rightOff = rel[0] * r[0] + rel[1] * r[1] + rel[2] * r[2];
  const upOff = rel[0] * u[0] + rel[1] * u[1] + rel[2] * u[2];
  const dist = Math.hypot(rel[0], rel[1], rel[2]);
  return {
    fwd, rightOff, upOff, dist,
    az: Math.atan2(rightOff, fwd),
    el: Math.atan2(upOff, Math.hypot(fwd, rightOff)),
    angularRadius: Math.atan2(planet.radius, Math.max(dist, 1e-6)),
  };
}
function inViewCone(planet, dir, { margin = 0 } = {}) {
  const a = viewAngles(planet, null, dir);
  if (a.fwd <= 0.02) return false;
  return Math.abs(a.az) <= VIEW_HALF_FOV_H + margin + a.angularRadius && Math.abs(a.el) <= VIEW_HALF_FOV_V + margin + a.angularRadius;
}
function strictlyInView(planet, ctx) {
  const dir = ctx.viewDir || (ctx.aimRays && ctx.aimRays[0] && ctx.aimRays[0].dir);
  const a = viewAngles(planet, { headPos: ctx.headPos }, dir);
  return a.fwd > 0.02 && Math.abs(a.az) <= VIEW_HALF_FOV_H && Math.abs(a.el) <= VIEW_HALF_FOV_V;
}
// Three planets behind a player looking along +Z (default seed field for the
// "view is empty" scenarios): viewDir [0, 0, 1] with planets at negative Z.
function seedBehind(game, viewDir = [0, 0, 1]) {
  // Place 3 well-separated planets 1.6–2.4 m behind the head opposite viewDir.
  const l = Math.hypot(viewDir[0], viewDir[1], viewDir[2]) || 1;
  const f = [viewDir[0] / l, viewDir[1] / l, viewDir[2] / l];
  let r = [-f[2], 0, f[0]];
  const rl = Math.hypot(r[0], r[1], r[2]);
  if (rl < 1e-4) r = [1, 0, 0]; else r = [r[0] / rl, 0, r[2] / rl];
  const behind = [
    { back: 1.7, side: 0.0, y: 1.5 },
    { back: 2.5, side: 0.75, y: 1.85 },
    { back: 2.4, side: -0.75, y: 1.25 },
  ];
  return behind.map((b) => addPlanet(game,
    HEAD[0] - f[0] * b.back + r[0] * b.side,
    b.y,
    HEAD[2] - f[2] * b.back + r[2] * b.side,
    0.2));
}

// ============================================================== the rule ====
test('when no planet is in the field of view, 3 planets are unspawned from behind and respawned inside the view', () => {
  const h = makeHarness(7);
  const old = seedBehind(h.game, [0, 0, 1]);
  const ctx = makeCtx([0, 0, 1]);
  assert.equal(h.game.maxPlanets, 3);
  h.game.fill();
  assert.equal(h.game.pendingSpawns, 0, 'field already full: no pending spawns');
  assert.ok(old.every((p) => !inViewCone(p, [0, 0, 1])), 'all 3 planets start behind the player (outside view)');
  assert.ok(old.every((p) => viewAngles(p, ctx).fwd < 0), 'all 3 planets are behind the view plane');
  const score0 = h.game.score, destroyed0 = h.game.destroyed;

  h.game.update(DT, ctx);

  assert.equal(h.game.planets.length, 3, 'planet count stays 3 (3 unspawned, 3 respawned)');
  assert.equal(h.game.viewRelocated, 3, 'exactly 3 planets relocated');
  assert.equal(h.game.pendingSpawns, 0, 'pendingSpawns untouched by relocation');
  assert.equal(h.game.score, score0, 'unspawning/respawning is silent: no score change');
  assert.equal(h.game.destroyed, destroyed0, 'no destroyed count change');
  assert.equal(h.calls.explosions, 0, 'no explosion spawned when unspawning');
  assert.equal(h.calls.debris, 0, 'no debris shattered when unspawning');
  assert.equal(h.calls.explode, 0, 'no explosion sound when unspawning');
  for (const o of old) assert.ok(!h.game.planets.includes(o), 'old behind planet unspawned');
  for (const p of h.game.planets) {
    assert.ok(!old.includes(p), 'respawned planet is a fresh planet object');
    assert.ok(strictlyInView(p, ctx), 'new planet lies inside the field of view (strict cone)');
    assert.ok(inViewCone(p, [0, 0, 1], { margin: 0 }), 'independent cone check passes');
    const a = viewAngles(p, ctx);
    assert.ok(a.dist >= 0.8 && a.dist <= 4.3, `respawn distance in the spawning band (${a.dist.toFixed(2)} m)`);
    assert.ok(Math.abs(a.az) + a.angularRadius <= VIEW_HALF_FOV_H * 0.95 + 1e-9, 'whole planet disc fits comfortably inside the horizontal FOV');
    assert.ok(Math.abs(a.el) + a.angularRadius <= VIEW_HALF_FOV_V * 0.95 + 1e-9, 'whole planet disc fits comfortably inside the vertical FOV');
    assert.ok(p.y >= p.radius + 0.07 && p.y <= 2.8, 'respawn stays above the floor and below the ceiling');
    assert.ok(p.radius >= PLANET_RADIUS_MIN - 1e-9 && p.radius <= PLANET_RADIUS_MAX + 1e-9, 'valid planet radius');
    assert.ok(Math.abs(p.scaleMul - 0.01) < 1e-9, 'fresh planet uses the normal pop-in spawn animation');
    assert.equal(p.spawnTime, h.game.time, 'spawnTime stamped with the current game time');
    assert.ok(p.id > old[2].id, 'new planet id issued');
  }
  // no overlap between the three respawned planets
  for (let i = 0; i < h.game.planets.length; i++) {
    for (let j = i + 1; j < h.game.planets.length; j++) {
      const a = h.game.planets[i], b = h.game.planets[j];
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) >= PLANET_SEPARATION - 1e-9, 'respawned planets keep PLANET_SEPARATION');
    }
  }
  // spawn history records the three new positions (last 3 of the 4-entry history)
  const hist = h.game.planetSpawnHistory;
  assert.equal(hist.length, 3, 'spawn history holds the 3 new spawns');
  for (const p of h.game.planets) {
    assert.ok(hist.some((hp) => Math.abs(hp.x - p.x) < 1e-9 && Math.abs(hp.y - p.y) < 1e-9 && Math.abs(hp.z - p.z) < 1e-9), 'new spawn position recorded in planetSpawnHistory');
  }
});

test('no relocation happens while at least one planet is already in the field of view', () => {
  const h = makeHarness(11);
  const inView = addPlanet(h.game, 0.3, 1.5, -1.6, 0.2);
  const behindA = addPlanet(h.game, 0.5, 1.5, 2.0, 0.2);
  const behindB = addPlanet(h.game, -0.5, 1.8, 2.2, 0.2);
  const ctx = makeCtx([0, 0, -1]);
  assert.ok(inViewCone(inView, [0, 0, -1]), 'one planet is visible');
  const snap = h.game.planets.map((p) => ({ p, x: p.x, y: p.y, z: p.z }));
  h.game.update(DT, ctx);
  assert.equal(h.game.viewRelocated, 0, 'nothing relocated');
  assert.equal(h.game.planets.length, 3);
  for (const s of snap) {
    assert.ok(h.game.planets.includes(s.p), 'planet objects unchanged');
    assert.equal(s.p.x, s.x); assert.equal(s.p.y, s.y); assert.equal(s.p.z, s.z);
  }
  assert.equal(h.game.viewRelocateCooldown, 0, 'no cooldown set when the view already has a planet');
});

test('with 5 planets only 3 are relocated, choosing the ones behind the player before off-view planets to the sides', () => {
  const h = makeHarness(13);
  const ctx = makeCtx([0, 0, -1]); // looking toward -Z
  const behind1 = addPlanet(h.game, 0.3, 1.4, 1.8, 0.2);   // fwd < 0
  const behind2 = addPlanet(h.game, -0.4, 1.8, 2.0, 0.2);  // fwd < 0
  const side1 = addPlanet(h.game, 2.2, 1.6, -0.9, 0.2);    // fwd > 0 but az > 0.78 (outside view)
  const side2 = addPlanet(h.game, -2.3, 1.5, -0.9, 0.2);   // fwd > 0 but az < -0.78 (outside view)
  const side3 = addPlanet(h.game, 0.5, 2.78, -0.9, 0.2);   // fwd > 0 but el > 0.55 (outside view)
  for (const p of [behind1, behind2, side1, side2, side3]) {
    assert.ok(!inViewCone(p, [0, 0, -1]), 'seeded planet is outside the view');
  }
  assert.ok(viewAngles(behind1, ctx).fwd < 0 && viewAngles(behind2, ctx).fwd < 0, 'two planets are behind the player');
  h.game.update(DT, ctx);
  assert.equal(h.game.viewRelocated, 3, 'only 3 planets relocated');
  assert.equal(h.game.planets.length, 5, 'planet count stays 5');
  assert.ok(!h.game.planets.includes(behind1) && !h.game.planets.includes(behind2), 'both planets behind the player were unspawned first');
  const removedSides = [side1, side2, side3].filter((p) => !h.game.planets.includes(p));
  assert.equal(removedSides.length, 1, 'exactly one off-view side planet filled the third slot');
  const keptSides = [side1, side2, side3].filter((p) => h.game.planets.includes(p));
  assert.equal(keptSides.length, 2, 'the other two side planets stay where they were');
  for (const p of keptSides) assert.equal(p.spawnTime, -10, 'kept planets are untouched');
  const fresh = h.game.planets.filter((p) => !keptSides.includes(p));
  assert.equal(fresh.length, 3, '3 fresh planets in view');
  for (const p of fresh) assert.ok(strictlyInView(p, ctx), 'all three fresh planets are inside the field of view');
});

test('planets busy with other weapon effects (frozen, rift-sucked, spinning, ascending, lime) are not unspawned', () => {
  // 2 relocatable + 1 frozen behind the player -> only the 2 normal ones move, count stays 3.
  {
    const h = makeHarness(17);
    const ctx = makeCtx([0, 0, 1]);
    const frozen = addPlanet(h.game, 0, 1.5, -1.5, 0.2);
    frozen.frozen = true;
    const b = addPlanet(h.game, 0.75, 1.75, -1.3, 0.2);
    const c = addPlanet(h.game, -0.75, 1.3, -1.4, 0.2);
    h.game.update(DT, ctx);
    assert.ok(h.game.planets.includes(frozen), 'frozen planet stays in place');
    assert.equal(frozen.x, 0); assert.equal(frozen.y, 1.5); assert.equal(frozen.z, -1.5);
    assert.ok(!h.game.planets.includes(b) && !h.game.planets.includes(c), 'normal planets behind are relocated');
    assert.equal(h.game.planets.length, 3, 'planet count never drops');
    assert.equal(h.game.viewRelocated, 2, '2 planets relocated (frozen target skipped)');
    const fresh = h.game.planets.filter((p) => p !== frozen);
    for (const p of fresh) assert.ok(strictlyInView(p, ctx), 'replacements land in view');
  }
  // all 3 behind are busy -> nothing moves
  {
    const h = makeHarness(19);
    const ctx = makeCtx([0, 0, 1]);
    const a = addPlanet(h.game, 0, 1.5, -1.5, 0.2); a.riftSucking = true;
    const b = addPlanet(h.game, 0.75, 1.75, -1.3, 0.2); b.spinActive = true;
    const c = addPlanet(h.game, -0.75, 1.3, -1.4, 0.2); c.ascending = true;
    h.game.update(DT, ctx);
    assert.equal(h.game.viewRelocated, 0, 'busy planets are not relocated');
    assert.deepEqual(h.game.planets.map((p) => p.id), [a.id, b.id, c.id], 'all busy planets kept');
  }
});

test('relocation is paused while planet spawning is held (Nuke / wave / imploder / spawnPause) and when allowSpawn is false', () => {
  const h = makeHarness(23);
  const ctx = makeCtx([0, 0, 1]);
  const old = seedBehind(h.game, [0, 0, 1]);
  // allowSpawn: false
  h.game.update(DT, { ...ctx, allowSpawn: false });
  assert.equal(h.game.viewRelocated, 0, 'no relocation when allowSpawn is false');
  assert.deepEqual(h.game.planets.map((p) => p.id), old.map((p) => p.id));
  // spawnPause (Nuke / Imploder / Annihilator aftermath)
  h.game.spawnPause = 0.5;
  h.game.update(DT, ctx);
  assert.equal(h.game.viewRelocated, 0, 'no relocation while spawnPause > 0');
  assert.deepEqual(h.game.planets.map((p) => p.id), old.map((p) => p.id));
  // direct guard checks (avoid running the full imploder/wave simulations)
  h.game.spawnPause = 0.5;
  assert.equal(h.game.maybeRelocatePlanetsToView(ctx, DT), 0, 'spawnPause blocks maybeRelocatePlanetsToView directly');
  h.game.spawnPause = 0;
  h.game.imploder = {};
  assert.equal(h.game.maybeRelocatePlanetsToView(ctx, DT), 0, 'imploder blocks relocation');
  h.game.imploder = null;
  h.game.wave = { age: 0, life: 0.6 };
  h.game.update(DT, ctx);
  assert.equal(h.game.viewRelocated, 0, 'annihilator wave blocks relocation');
  assert.deepEqual(h.game.planets.map((p) => p.id), old.map((p) => p.id), 'no planet replaced during the wave');
  // after the wave expires the rule works again (it fires on the frame the wave clears)
  for (let i = 0; i < 60 && h.game.wave; i++) h.game.update(DT, ctx);
  assert.equal(h.game.wave, null, 'wave expired');
  assert.equal(h.game.viewRelocated, 3, 'relocation resumes after the wave/pause');
  assert.ok(h.game.planets.every((p) => strictlyInView(p, ctx)), 'all 3 planets now in view');
});

test('falls back to the primary aim ray when viewDir is missing, and does nothing when no view direction exists', () => {
  // fallback: aimRays[0].dir used as view direction
  {
    const h = makeHarness(29);
    const old = seedBehind(h.game, [0, 0, 1]);
    const ctx = makeCtx([0, 0, 1]);
    delete ctx.viewDir;
    h.game.update(DT, ctx);
    assert.equal(h.game.viewRelocated, 3, 'aim ray used as view direction');
    assert.ok(h.game.planets.every((p) => strictlyInView(p, ctx)), 'respawned planets in front of the aim ray');
    assert.ok(old.every((p) => !h.game.planets.includes(p)));
  }
  // no viewDir and no aimRays: legacy behaviour, nothing relocated
  {
    const h = makeHarness(31);
    const old = seedBehind(h.game, [0, 0, 1]);
    const ctx = makeCtx([0, 0, 1]);
    delete ctx.viewDir;
    ctx.aimRays = [];
    h.game.update(DT, ctx);
    assert.equal(h.game.viewRelocated, 0, 'no view direction -> no relocation');
    assert.deepEqual(h.game.planets.map((p) => p.id), old.map((p) => p.id), 'planets unchanged');
    assert.equal(h.game.viewBasis(ctx), null, 'viewBasis returns null without a view direction');
    const zero = makeCtx([0, 0, 0]);
    assert.equal(h.game.viewBasis(zero), null, 'zero-length view direction is ignored');
  }
});

test('view detection follows the horizontal/vertical FOV limits, counts edge overlap via angular radius, and ignores planets behind', () => {
  const h = makeHarness(37);
  const ctx = makeCtx([0, 0, -1]);
  const view = h.game.viewBasis(ctx);
  assert.ok(view, 'basis built');
  const ahead = addPlanet(h.game, 0, 1.6, -1.6, 0.2);
  assert.equal(h.game.planetInView(ahead, ctx, view), true, 'straight ahead is in view');
  const behind = addPlanet(h.game, 0, 1.6, 1.6, 0.2);
  assert.equal(h.game.planetInView(behind, ctx, view), false, 'directly behind is not in view');
  // at 2 m ahead, an azimuth of 0.70 rad is inside the horizontal half-angle (0.74)
  assert.ok(VIEW_HALF_FOV_H > 0.70 && VIEW_HALF_FOV_H < 0.95);
  const insideAz = addPlanet(h.game, HEAD[0] + Math.sin(0.70) * 2, 1.6, HEAD[2] - Math.cos(0.70) * 2, 0.2);
  assert.equal(h.game.planetInView(insideAz, ctx, view), true, 'azimuth 0.70 rad inside the horizontal half-FOV');
  // azimuth 0.95 rad is outside the half-angle + angular radius (~0.10)
  const outsideAz = addPlanet(h.game, HEAD[0] + Math.sin(0.95) * 2, 1.6, HEAD[2] - Math.cos(0.95) * 2, 0.2);
  assert.equal(h.game.planetInView(outsideAz, ctx, view), false, 'azimuth 0.95 rad outside horizontal FOV');
  // centre just outside the half-angle but close enough for its angular radius to overlap the edge
  const angR = Math.atan2(0.2, 2);
  const edgeAngle = VIEW_HALF_FOV_H + angR * 0.5;
  const edgeAz = addPlanet(h.game, HEAD[0] + Math.sin(edgeAngle) * 2, 1.6, HEAD[2] - Math.cos(edgeAngle) * 2, 0.2);
  assert.ok(edgeAngle > VIEW_HALF_FOV_H && edgeAngle <= VIEW_HALF_FOV_H + angR, 'edge case is mathematically just outside the centre cone');
  assert.equal(h.game.planetInView(edgeAz, ctx, view), true, 'angular radius lets an edge-overlapping planet count as in view');
  // vertical: elevation 0.45 rad is inside the half-angle (0.52), 0.8 rad is outside
  assert.ok(VIEW_HALF_FOV_V > 0.45 && VIEW_HALF_FOV_V < 0.8);
  const insideEl = addPlanet(h.game, 0, HEAD[1] + Math.sin(0.45) * 2, HEAD[2] - Math.cos(0.45) * 2, 0.2);
  assert.equal(h.game.planetInView(insideEl, ctx, view), true, 'elevation 0.45 rad inside vertical half-FOV');
  const outsideEl = addPlanet(h.game, 0, HEAD[1] + Math.sin(0.8) * 2, HEAD[2] - Math.cos(0.8) * 2, 0.2);
  assert.equal(h.game.planetInView(outsideEl, ctx, view), false, 'elevation 0.8 rad outside vertical FOV');
  // looking straight up/down still yields a valid basis (no NaN)
  const up = h.game.viewBasis(makeCtx([0, 1, 0]));
  const down = h.game.viewBasis(makeCtx([0, -1, 0]));
  for (const b of [up, down]) {
    assert.ok(b && b.forward.every(Number.isFinite) && b.right.every(Number.isFinite) && b.up.every(Number.isFinite), 'valid basis for vertical view');
  }
});

test('works for every view direction (turned around, left, right, diagonal) and keeps respawns inside that view cone', () => {
  const dirs = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0.7071, 0, 0.7071], [-0.6, 0, 0.8]];
  for (const dir of dirs) {
    const h = makeHarness(41);
    const old = seedBehind(h.game, dir);
    assert.ok(old.every((p) => !inViewCone(p, dir)), `seeded planets outside view for dir ${dir}`);
    const ctx = makeCtx(dir);
    h.game.update(DT, ctx);
    assert.equal(h.game.viewRelocated, 3, `3 relocated for dir ${dir}`);
    assert.equal(h.game.planets.length, 3);
    for (const p of h.game.planets) {
      assert.ok(strictlyInView(p, ctx), `respawned planet inside the view cone for dir ${dir}`);
      const a = viewAngles(p, ctx);
      assert.ok(a.fwd > 0.5, `respawn is in front of the player for dir ${dir}`);
      assert.ok(a.az >= -VIEW_HALF_FOV_H && a.az <= VIEW_HALF_FOV_H, 'azimuth inside horizontal FOV');
      assert.ok(a.el >= -VIEW_HALF_FOV_V && a.el <= VIEW_HALF_FOV_V, 'elevation inside vertical FOV');
    }
    for (const o of old) assert.ok(!h.game.planets.includes(o), 'behind planets removed');
  }
});

test('cooldown throttles a rapid second turn, then the rule fires again once the cooldown expires', () => {
  const h = makeHarness(43);
  seedBehind(h.game, [0, 0, 1]);
  const ctx = makeCtx([0, 0, 1]);
  h.game.update(DT, ctx);
  assert.equal(h.game.viewRelocated, 3, 'first relocation');
  assert.ok(Math.abs(h.game.viewRelocateCooldown - VIEW_RELOCATE_COOLDOWN) < 1e-9, 'cooldown armed after relocation');
  // turn around: the 3 new planets (+Z) are now behind the player looking -Z
  ctx.viewDir = [0, 0, -1];
  ctx.aimRays[0].dir = [0, 0, -1];
  h.game.update(DT, ctx);
  assert.equal(h.game.viewRelocated, 3, 'no relocation during the cooldown window');
  for (let i = 0; i < 19; i++) h.game.update(DT, ctx); // 20 frames total after the first relocation (< 0.35 s)
  assert.equal(h.game.viewRelocated, 3, 'still throttled before 0.35 s');
  assert.ok(h.game.planets.every((p) => viewAngles(p, ctx).fwd < 0), 'all 3 planets are still behind while throttled');
  // 0.35 s ≈ 21 frames at 1/60 s (allow ±1 frame for floating-point rounding of the timer)
  let extraFrames = 0;
  while (h.game.viewRelocated === 3 && extraFrames < 40) { h.game.update(DT, ctx); extraFrames++; }
  const totalFrames = 1 + 19 + extraFrames;
  assert.equal(h.game.viewRelocated, 6, 'second relocation after the cooldown expired');
  assert.ok(totalFrames >= 21 && totalFrames <= 23, `cooldown waited about 0.35 s (${totalFrames} frames)`);
  assert.ok(h.game.planets.every((p) => strictlyInView(p, ctx)), 'turned-around view now has 3 planets in view');
});

test('when no in-view spot is free, the unspawned planets are put back, the planet count is kept and a later attempt succeeds', () => {
  const h = makeHarness(47);
  const old = seedBehind(h.game, [0, 0, 1]);
  const ctx = makeCtx([0, 0, 1]);
  ctx.placement = { bounds: null, hitCandidates: [], roomMap: { isFree: () => false } };
  h.game.update(DT, ctx);
  assert.equal(h.game.viewRelocated, 0, 'blocked room: nothing relocated');
  assert.equal(h.game.planets.length, 3, 'no planet lost when placement fails');
  assert.deepEqual(h.game.planets.map((p) => p.id), old.map((p) => p.id), 'the original planets are restored untouched');
  assert.ok(Math.abs(h.game.viewRelocateCooldown - VIEW_RELOCATE_COOLDOWN) < 1e-9, 'failed attempt arms the retry cooldown');
  // free the room (desktop-style placement) and wait for the cooldown to expire
  ctx.placement = { bounds: { ...DESKTOP_BOUNDS }, hitCandidates: [], roomMap: null };
  let frames = 0;
  while (h.game.viewRelocated === 0 && frames < 40) { h.game.update(DT, ctx); frames++; }
  assert.ok(frames >= 20 && frames <= 24, `retry waited the ~0.35 s cooldown (${frames} frames)`);
  assert.equal(h.game.viewRelocated, 3, 'retry after cooldown relocates the 3 planets');
  assert.ok(h.game.planets.every((p) => strictlyInView(p, ctx)), 'planets respawned in view after retry');
  assert.ok(old.every((p) => !h.game.planets.includes(p)));
});

test('in-view spots respect separation, spawn-history clearance, stars, powerup clearance and mapped-room free space', () => {
  const h = makeHarness(53);
  seedBehind(h.game, [0, 0, 1]);
  const ctx = makeCtx([0, 0, 1]);
  // Place a star and a powerup crystal right in the middle of the expected +Z view.
  h.game.stars = [{ x: 0, y: 1.6, z: 1.6 }];
  h.game.powerups.push({ id: 1, type: 'shotgun', color: [1, 0, 0], x: 0.2, y: 1.5, z: 1.9, radius: 0.22, boundR: 0.28, spin: 0, spinSpeed: 1, bobPhase: 0, bobAmp: 0, bobSpeed: 1, spawnTime: -10, scaleMul: 1, highlight: 0, age: 0, life: 30 });
  // Record an extra historical spawn point in the +Z view.
  h.game.planetSpawnHistory.push({ x: -0.4, y: 1.7, z: 1.8 });
  const roomFree = [];
  ctx.placement = {
    bounds: null,
    hitCandidates: [],
    roomMap: { isFree: (x, y, z, r) => { roomFree.push([x, y, z, r]); return Math.abs(x) < 2.4 && z > -3 && z < 3.2; } },
  };
  h.game.update(DT, ctx);
  assert.equal(h.game.viewRelocated, 3, '3 planets relocated in the mapped room');
  assert.ok(roomFree.length >= 3, 'roomMap.isFree consulted for every candidate');
  for (const p of h.game.planets) {
    assert.ok(strictlyInView(p, ctx), 'inside view');
    assert.ok(Math.abs(p.x) < 2.4 && p.z > -3 && p.z < 3.2, 'inside roomMap free-space bounds');
    assert.ok(Math.hypot(p.x - 0, p.y - 1.6, p.z - 1.6) >= 0.24, 'not placed on the star');
    const pu = h.game.powerups[0];
    assert.ok(Math.hypot(p.x - pu.x, p.y - pu.y, p.z - pu.z) >= POWERUP_PLANET_CLEARANCE - 1e-9, 'not placed within powerup clearance');
    const hist = h.game.planetSpawnHistory;
    // every new planet must be clear of the recorded historical point (-0.4, 1.7, 1.8)
    assert.ok(Math.hypot(p.x + 0.4, p.y - 1.7, p.z - 1.8) >= PLANET_HISTORY_CLEARANCE - 1e-9, 'clear of pre-existing spawn history');
  }
  // New planets are recorded in history (so history grew to its 4-entry cap).
  assert.equal(h.game.planetSpawnHistory.length, 4);
});

test('relocated planets inherit active makeovers (e.g. Dumpling / Kitty) and fresh spawn pop-in', () => {
  const h = makeHarness(59);
  seedBehind(h.game, [0, 0, 1]);
  const ctx = makeCtx([0, 0, 1]);
  h.game.dumplingActive = true;
  h.game.dumpling = { age: 0, duration: 20 };
  h.game.kittyActive = true;
  h.game.kitty = { age: 0, duration: 20 };
  h.game.kittyNextColor = 0;
  h.game.discoActive = true;
  h.game.update(DT, ctx);
  assert.equal(h.game.viewRelocated, 3);
  assert.equal(h.game.planets.length, 3);
  for (const p of h.game.planets) {
    assert.ok(p.dumpling && typeof p.dumpling.seed === 'number', 'respawned during Dumpling is a dumpling');
    assert.ok(p.kitty && Array.isArray(p.kitty.color), 'respawned during Kitty gets a kitty style');
    assert.ok(p.disco && typeof p.disco.seed === 'number', 'respawned during Disco becomes a mirror ball');
    assert.ok(p.scaleMul < 0.2, 'fresh spawn pop-in scale');
  }
  // distinct kitty colours for the three simultaneous respawns
  const cols = new Set(h.game.planets.map((p) => p.kitty.color.join(',')));
  assert.equal(cols.size, 3, 'each respawned planet gets its own kitty colour slot');
});

test('pendingSpawns is untouched by relocatePlanetsIntoView and existing normal spawning still fills after it', () => {
  const h = makeHarness(61);
  seedBehind(h.game, [0, 0, 1]);
  h.game.maxPlanets = 5;
  h.game.pendingSpawns = 2;
  const ctx = makeCtx([0, 0, 1]);
  const moved = h.game.relocatePlanetsIntoView(ctx);
  assert.equal(moved, 3, 'direct relocate moves 3 planets into view');
  assert.equal(h.game.pendingSpawns, 2, 'pendingSpawns is not consumed or changed by relocation');
  assert.equal(h.game.planets.length, 3, 'planet count unchanged after direct relocation');
  assert.ok(h.game.planets.every((p) => strictlyInView(p, ctx)), 'all in view');
  // now let the normal spawn timer fill the two pending planets (they spawn through findSpot in the desktop box)
  for (let i = 0; i < 120 && h.game.pendingSpawns > 0; i++) h.game.update(DT, ctx);
  assert.equal(h.game.pendingSpawns, 0, 'pending spawns filled normally');
  assert.equal(h.game.planets.length, 5, 'field back to 5 planets');
});

test('legacy contexts without a view direction keep their original spawn behaviour (allowSpawn false or no rays)', () => {
  const h = makeHarness(67);
  const old = seedBehind(h.game, [0, 0, 1]);
  // typical unit-test context: no viewDir, aimRays: [], allowSpawn: false
  const ctx = { headPos: HEAD.slice(), floorY: 0, aimRays: [], placement: { bounds: { ...DESKTOP_BOUNDS }, roomMap: null, hitCandidates: [] }, allowSpawn: false };
  for (let i = 0; i < 10; i++) h.game.update(DT, ctx);
  assert.deepEqual(h.game.planets.map((p) => p.id), old.map((p) => p.id), 'no relocation in legacy ctx');
  assert.equal(h.game.viewRelocated, 0);
  assert.equal(h.game.planets.length, 3);
});

test('wiring: main.js passes the desktop camera forward / XR head gaze as viewDir, and the rule is documented', () => {
  const main = fs.readFileSync(path.join(root, 'src/main.js'), 'utf8');
  assert.ok(main.includes('viewDir: ctrl.headDir,'), 'XR passes the head gaze direction');
  assert.ok(main.includes('viewDir: dir,'), 'desktop passes the camera forward direction');
  const desktop = main.slice(main.indexOf('function desktopFrame'));
  assert.ok(desktop.includes('game.update(dt, {') && desktop.includes('viewDir: dir,'), 'desktop game.update ctx carries viewDir');
  const xrFrame = main.slice(main.indexOf('function onXRFrame'));
  assert.ok(xrFrame.includes('viewDir: ctrl.headDir,'), 'XR game.update ctx carries viewDir');
  const gameSrc = fs.readFileSync(path.join(root, 'src/game.js'), 'utf8');
  assert.ok(gameSrc.includes('this.maybeRelocatePlanetsToView(ctx, dt);'), 'update() calls the view respawn rule');
  assert.ok(gameSrc.includes('relocatePlanetsIntoView(ctx, view = this.viewBasis(ctx))'), 'relocation method exists');
  assert.ok(gameSrc.includes('spawnPlanetAt(pos, radius)'), 'shared spawn-at helper exists');
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const flat = readme.replace(/\*\*/g, '').replace(/\s+/g, ' ');
  assert.ok(flat.includes('Field-of-view planet respawns') && flat.includes('unspawns up to 3 planets from behind the player'), 'README documents the FOV respawn rule');
  assert.ok(readme.includes('VIEW_HALF_FOV_H') && readme.includes('VIEW_RELOCATE_COUNT'), 'README lists the new constants');
});

console.log('\n' + '='.repeat(60));
if (failures.length) {
  console.log(`${failures.length} field-of-view respawn tests FAILED (${passed} passed):`);
  for (const f of failures) console.log('\n--- ' + f);
  process.exit(1);
} else {
  console.log(`All ${passed} field-of-view respawn tests passed.`);
}
