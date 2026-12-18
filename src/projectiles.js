// Weapon projectiles: fast tracer bullets (shotgun pellets, machine-gun
// rounds, Dual Lasers / Quad Laser laser bolts), the Sinewavenator's
// sine-wave-weaving green projectiles and homing missiles.
//
// Pure simulation (no WebGL / DOM) so it can be unit-tested in Node. Collision
// is swept (segment vs sphere) because bullets travel up to ~30 m/s and would
// otherwise tunnel through 30 cm planets between frames.
//
// Homing missiles:
//   * lock onto planets OR spaceships (the aimed target at launch, then the
//     nearest planet/spaceship if the target disappears mid-flight),
//   * fly an interesting curved interception: as they approach, they swing
//     onto a tilted orbit around the target and spiral in — one to two round,
//     slightly helical loops with a random handedness, plane tilt and bob —
//     before diving straight in for the hit.
//   * while orbiting they slow to a readable orbit speed so the loops stay
//     tight (turn rate 14 rad/s), then accelerate again for the final dive.

import {
  RIFT_BOLT_SPEED,
  RIFT_BOLT_RADIUS,
  RIFT_BOLT_RANGE,
  RIFT_BOLT_MAX,
} from './rift.js';
import {
  SPIN_SPEED,
  SPIN_RADIUS,
  SPIN_RANGE,
  SPIN_BOLT_MAX,
  SPIN_BOLT_SPIN,
} from './spin.js';
import {
  GLITCH_BOLT_SPEED,
  GLITCH_BOLT_RADIUS,
  GLITCH_RANGE,
  GLITCH_BOLT_MAX,
} from './glitch.js';
import { DUAL_LASERS_CORE_COLOR, DUAL_LASERS_CORE_WIDTH } from './duallasers.js';
import { QUAD_LASER_CORE_COLOR, QUAD_LASER_CORE_WIDTH } from './quadlaser.js';
import {
  SINEWAVENATOR_SPEED,
  SINEWAVENATOR_LIFE,
  SINEWAVENATOR_RADIUS,
  SINEWAVENATOR_DAMAGE,
  SINEWAVENATOR_AMPLITUDE,
  SINEWAVENATOR_WAVELENGTH,
  SINEWAVENATOR_CIRCLE_COLOR,
  sinewavenatorOffset,
  sinewavenatorLateralVelocity,
} from './sinewavenator.js';
import {
  STAR_POWER_RADIUS,
  STAR_POWER_SPEED,
  STAR_POWER_LIFE,
  STAR_POWER_ROT_SPEED,
  STAR_POWER_SUNS,
  starPowerSunForIndex,
} from './starpower.js';
import {
  COMEOVERHERE_SPEED,
  COMEOVERHERE_RETRACT_SPEED,
  COMEOVERHERE_MAX_RANGE,
  COMEOVERHERE_RADIUS,
  COMEOVERHERE_CAPTURE_DIST,
  COMEOVERHERE_PULL_TIME,
  COMEOVERHERE_MAX,
  comeOverHerePullEase,
} from './comeoverhere.js';
import {
  ROODOUKEN_SPEED,
  ROODOUKEN_RADIUS,
  ROODOUKEN_LIFE,
  ROODOUKEN_SPIN_RATE,
  ROODOUKEN_MAX,
} from './roodooken.js';
import {
  BOOMERANG_RANGE,
  BOOMERANG_HOP,
  BOOMERANG_FLIGHT_TIME,
  BOOMERANG_RADIUS,
  BOOMERANG_SPIN_RATE,
  BOOMERANG_MAX,
  boomerangOffset,
  boomerangVelocityDir,
  boomerangProgress,
} from './boomerang.js';

// ------------------------------------------------- homing-missile guidance ---
export const MISSILE_TURN_RATE = 20; // rad/s - tight enough to hold ~0.3 m loops
export const MISSILE_ORBIT_SPEED_MIN = 4.2; // m/s while spiralling around the target
export const MISSILE_ORBIT_SPEED_MAX = 4.8;
export const MISSILE_ORBIT_BRAKE = 14; // m/s^2 braking into / out of orbit speed
export const MISSILE_SPIRAL_INWARD_MIN = 0.17; // inward fraction (cos beta) of the spiral
export const MISSILE_SPIRAL_INWARD_MAX = 0.21;
export const MISSILE_ENTRY_MIN = 0.7; // orbit entry radius above the target hit radius (m)
export const MISSILE_ENTRY_MAX = 0.9;
export const MISSILE_BLEND_DISTANCE = 0.9; // curved-approach lead distance before orbit entry (m)
export const MISSILE_DIVE_MARGIN = 0.13; // final dive starts this far above the target hit radius
export const MISSILE_DIVE_BLEND = 0.25; // m over which the spiral eases into the dive
export const MISSILE_HELIX_AMP_MIN = 0.22; // helical bob along the orbit axis
export const MISSILE_HELIX_AMP_MAX = 0.38;
export const MISSILE_HELIX_RATE_MIN = 6.0; // rad/s
export const MISSILE_HELIX_RATE_MAX = 10.0;
// Exhaust smoke trail emission: one puff every MISSILE_TRAIL_SPACING metres of
// travel (halved from 0.07 m -> twice as many smoke sprites) with the interval
// clamped to [MIN, MAX] seconds (the 8 ms floor allows ~120-125 puffs/s per
// missile instead of the previous ~60/s). Homing Missiles and the three
// missiles of each Triple Missile volley share this code path.
export const MISSILE_TRAIL_SPACING = 0.035;
export const MISSILE_TRAIL_MIN_INTERVAL = 0.008;
export const MISSILE_TRAIL_MAX_INTERVAL = 0.05;

export function segmentSphereT(p0, p1, cx, cy, cz, r) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const fx = p0[0] - cx;
  const fy = p0[1] - cy;
  const fz = p0[2] - cz;
  const a = dx * dx + dy * dy + dz * dz;
  if (a < 1e-12) return -1;
  const b = 2 * (fx * dx + fy * dy + fz * dz);
  const c = fx * fx + fy * fy + fz * fz - r * r;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return -1;
  const sq = Math.sqrt(disc);
  let t = (-b - sq) / (2 * a);
  if (t < 0) t = (-b + sq) / (2 * a);
  if (t < 0 || t > 1) return -1;
  return t;
}

// Closest target among planets AND spaceships.
function nearestTarget(x, y, z, planets, ships) {
  let best = null;
  let bestD = Infinity;
  for (const p of planets) {
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) + (p.z - z) * (p.z - z);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (ships) {
    for (const s of ships) {
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y) + (s.z - z) * (s.z - z);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
  }
  return best;
}

function targetRadius(t) {
  return t && Number.isFinite(t.boundR) ? t.boundR : 0.15;
}

// Randomize a missile's orbit: plane normal (tilted around the current
// heading), handedness, orbit entry radius, spiral inward fraction, orbit
// speed and helical bob. Called at spawn and whenever the target changes.
function initMissileOrbit(m, rng) {
  m.orbitSign = rng.next() < 0.5 ? -1 : 1;
  // A random vector perpendicular to the current heading, then the orbit
  // normal = cross(heading, perp) tilted a little along the heading so the
  // loops are slanted in 3D instead of lying in a flat plane.
  const tilt = rng.range(-0.45, 0.45);
  let px = rng.range(-1, 1);
  let py = rng.range(-1, 1);
  let pz = rng.range(-1, 1);
  const pd = px * m.dx + py * m.dy + pz * m.dz;
  px -= pd * m.dx;
  py -= pd * m.dy;
  pz -= pd * m.dz;
  let pl = Math.hypot(px, py, pz);
  if (pl < 1e-3) {
    if (Math.abs(m.dy) < 0.9) {
      px = -m.dz;
      py = 0;
      pz = m.dx;
    } else {
      px = 1;
      py = 0;
      pz = 0;
    }
    pl = Math.hypot(px, py, pz) || 1;
  }
  px /= pl;
  py /= pl;
  pz /= pl;
  let nx = m.dy * pz - m.dz * py;
  let ny = m.dz * px - m.dx * pz;
  let nz = m.dx * py - m.dy * px;
  nx += m.dx * tilt;
  ny += m.dy * tilt;
  nz += m.dz * tilt;
  const nl = Math.hypot(nx, ny, nz) || 1;
  m.nx = nx / nl;
  m.ny = ny / nl;
  m.nz = nz / nl;

  m.spiralEntry = targetRadius(m.target) + rng.range(MISSILE_ENTRY_MIN, MISSILE_ENTRY_MAX);
  m.spiralInward = rng.range(MISSILE_SPIRAL_INWARD_MIN, MISSILE_SPIRAL_INWARD_MAX);
  m.orbitSpeed = rng.range(MISSILE_ORBIT_SPEED_MIN, MISSILE_ORBIT_SPEED_MAX);
  m.helixAmp = rng.range(MISSILE_HELIX_AMP_MIN, MISSILE_HELIX_AMP_MAX);
  m.helixRate = rng.range(MISSILE_HELIX_RATE_MIN, MISSILE_HELIX_RATE_MAX);
  m.helixPhase = rng.range(0, Math.PI * 2);
}

// Desired heading for a homing missile at distance `dist` from its target.
// g = unit vector from the missile toward the target.
//   * far away: head straight at the target (f = 1),
//   * approach blend (last MISSILE_BLEND_DISTANCE before orbit entry): the
//     inward fraction eases from 1 to `spiralInward`, so the missile swings
//     onto a curving arc instead of slamming straight in,
//   * spiral: mostly tangential (round the target in the tilted orbit plane)
//     with a small, fixed inward fraction so the circles shrink into a spiral,
//     plus a sin() bob along the orbit normal for a 3D helical path,
//   * final dive (within MISSILE_DIVE_MARGIN of the target's hit radius):
//     the inward fraction returns to 1 and the missile dives straight in.
function missileDesiredHeading(m, dist, gx, gy, gz) {
  const diveR = targetRadius(m.target) + MISSILE_DIVE_MARGIN;
  if (dist <= diveR) return [gx, gy, gz];

  const entry = m.spiralEntry;
  const blendStart = entry + MISSILE_BLEND_DISTANCE;
  const diveBlendStart = diveR + MISSILE_DIVE_BLEND;

  // radial outward (from target to missile) and tangent in the orbit plane
  const rx = -gx;
  const ry = -gy;
  const rz = -gz;
  let tx = m.ny * rz - m.nz * ry;
  let ty = m.nz * rx - m.nx * rz;
  let tz = m.nx * ry - m.ny * rx;
  let tl = Math.hypot(tx, ty, tz);
  if (tl < 1e-4) {
    // line of sight parallel to the orbit normal: use a fallback tangent
    if (Math.abs(m.nx) < 0.9) {
      tx = 0;
      ty = m.nz;
      tz = -m.ny;
    } else {
      tx = -m.nz;
      ty = 0;
      tz = m.nx;
    }
    tl = Math.hypot(tx, ty, tz) || 1;
  }
  tx = (tx / tl) * m.orbitSign;
  ty = (ty / tl) * m.orbitSign;
  tz = (tz / tl) * m.orbitSign;

  // inward fraction f (1 = straight at the target, spiralInward = tight spiral)
  let f;
  if (dist >= blendStart) {
    f = 1;
  } else {
    if (dist >= entry) {
      const u = (blendStart - dist) / MISSILE_BLEND_DISTANCE;
      f = 1 + (m.spiralInward - 1) * (u * u * (3 - 2 * u));
    } else {
      f = m.spiralInward;
    }
    if (dist < diveBlendStart) {
      const u = Math.max(0, (diveBlendStart - dist) / MISSILE_DIVE_BLEND);
      f = f + (1 - f) * (u * u * (3 - 2 * u));
    }
  }
  const tang = Math.sqrt(Math.max(0, 1 - f * f));

  // helical bob along the orbit axis (fades in with the blend, out near dive)
  let helix = 0;
  if (dist < blendStart) {
    const hIn = Math.min(1, (blendStart - dist) / Math.max(1e-6, blendStart - entry));
    const hOut = Math.min(1, Math.max(0, (dist - diveR) / 0.3));
    helix = Math.sin(m.helixPhase) * m.helixAmp * hIn * hOut;
  }

  let dx = gx * f + tx * tang + m.nx * helix;
  let dy = gy * f + ty * tang + m.ny * helix;
  let dz = gz * f + tz * tang + m.nz * helix;
  const dl = Math.hypot(dx, dy, dz) || 1;
  return [dx / dl, dy / dl, dz / dl];
}

export class ProjectileSystem {
  constructor({ rng }) {
    this.rng = rng;
    this.bullets = [];
    this.missiles = [];
    this.bananas = [];
    this.comets = [];
    this.watermelons = [];
    this.stickies = [];
    this.stickyShards = [];
    this.basketballs = [];
    this.mushrooms = [];
    this.beerBottles = [];
    this.cupidArrows = [];
    this.boomerangs = [];
    this.roodookens = [];
    this.comeOverHereSpears = [];
    this.riftBolts = [];
    this.spinBolts = [];
    this.glitchBolts = [];
    this.suns = []; // Star Power projectiles: 80 cm yellow / green / red Suns
    this.maxBullets = 320;
    this.maxBananas = 8;
    this.maxComets = 8;
    this.maxWatermelons = 8;
    this.maxStickies = 8;
    this.maxStickyShards = 96;
    this.maxBasketballs = 8;
    this.maxMushrooms = 8;
    this.maxBeerBottles = 8;
    this.maxCupidArrows = 8;
    this.maxBoomerangs = BOOMERANG_MAX;
    this.maxRoodookens = ROODOUKEN_MAX;
    this.maxComeOverHereSpears = COMEOVERHERE_MAX;
    this.maxRiftBolts = RIFT_BOLT_MAX;
    this.maxSpinBolts = SPIN_BOLT_MAX;
    this.maxGlitchBolts = GLITCH_BOLT_MAX;
    this.maxSuns = STAR_POWER_SUNS.length * 2; // 6 (two full cycles)
  }

  clear() {
    this.bullets.length = 0;
    this.missiles.length = 0;
    this.bananas.length = 0;
    this.comets.length = 0;
    this.watermelons.length = 0;
    this.stickies.length = 0;
    this.stickyShards.length = 0;
    this.basketballs.length = 0;
    this.mushrooms.length = 0;
    this.beerBottles.length = 0;
    this.cupidArrows.length = 0;
    this.boomerangs.length = 0;
    this.roodookens.length = 0;
    this.comeOverHereSpears.length = 0;
    this.riftBolts.length = 0;
    this.spinBolts.length = 0;
    this.glitchBolts.length = 0;
    this.suns.length = 0;
  }

  // dir must be a unit vector. opts: { kind, life, radius, color:[r,g,b],
  // tracer (length in m), width (m), drag (1/s exponential slowdown, used by
  // flamethrower flame blobs), buoyancy (upward accel m/s^2), spreadOwner }
  spawnBullet(x, y, z, dir, speed, opts = {}) {
    if (this.bullets.length >= this.maxBullets) this.bullets.shift();
    const col = opts.color || [1, 0.85, 0.45];
    this.bullets.push({
      kind: opts.kind || 'bullet',
      x, y, z,
      vx: dir[0] * speed,
      vy: dir[1] * speed,
      vz: dir[2] * speed,
      life: opts.life ?? 0.65,
      maxLife: opts.life ?? 0.65,
      radius: opts.radius ?? 0.022,
      color: [col[0], col[1], col[2], 0.95],
      tracer: opts.tracer ?? 0.42,
      width: opts.width ?? 0.013,
      drag: opts.drag ?? 0,
      buoyancy: opts.buoyancy ?? 0,
      paintAmount: opts.paintAmount ?? 0,
      cleanAmount: opts.cleanAmount ?? 0,
      fxTimer: 0,
    });
  }

  // Sinewavenator projectile: flies forward along `dir` at `speed` (m/s)
  // while weaving along the perpendicular `up` axis in a sine wave
  // (amplitude × sin(2π·dist/wavelength + phase)). It has no straight beam;
  // Game.emitSinewavenatorTrails drops green circle sprites along the curve.
  // opts: { speed, life, radius, damage, amplitude, wavelength, phase, color }
  spawnSinewavenator(x, y, z, dir, up, opts = {}) {
    if (this.bullets.length >= this.maxBullets) this.bullets.shift();
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const dx = dir[0] / dl, dy = dir[1] / dl, dz = dir[2] / dl;
    const ul = Math.hypot(up[0], up[1], up[2]) || 1;
    const ux = up[0] / ul, uy = up[1] / ul, uz = up[2] / ul;
    const speed = opts.speed ?? SINEWAVENATOR_SPEED;
    const amplitude = opts.amplitude ?? SINEWAVENATOR_AMPLITUDE;
    const wavelength = opts.wavelength ?? SINEWAVENATOR_WAVELENGTH;
    const phase = opts.phase ?? 0;
    const life = opts.life ?? SINEWAVENATOR_LIFE;
    const lateral = sinewavenatorOffset(0, phase, amplitude, wavelength);
    const lateralVel = sinewavenatorLateralVelocity(0, speed, phase, amplitude, wavelength);
    const col = opts.color || SINEWAVENATOR_CIRCLE_COLOR;
    const b = {
      kind: 'sinewavenator',
      // wave-path frame: origin, forward axis, perpendicular weave axis
      ox: x, oy: y, oz: z,
      dx, dy, dz,
      ux, uy, uz,
      dist: 0,
      speed,
      amplitude,
      wavelength,
      phase,
      x: x + ux * lateral,
      y: y + uy * lateral,
      z: z + uz * lateral,
      vx: dx * speed + ux * lateralVel,
      vy: dy * speed + uy * lateralVel,
      vz: dz * speed + uz * lateralVel,
      life,
      maxLife: life,
      radius: opts.radius ?? SINEWAVENATOR_RADIUS,
      damage: opts.damage ?? SINEWAVENATOR_DAMAGE,
      color: [col[0], col[1], col[2], 0.95],
      tracer: 0, // no straight beam: the trail is green circle sprites
      width: 0,
      drag: 0,
      buoyancy: 0,
      paintAmount: 0,
      fxTimer: 0,
      trailDist: 0, // forward distance of the next green circle sprite
      trailCount: 0,
    };
    this.bullets.push(b);
    return b;
  }

  // Star Power Sun: a huge (radius 0.4 m = 80 cm diameter) glowing Sun that
  // travels straight along `dir` and makes whatever it hits explode instantly.
  // opts: { typeIndex (0 Yellow, 1 Green, 2 Red), speed, life, radius, spin,
  // spinRate, seed }. Returns the created Sun (with kind: 'sun').
  spawnSun(x, y, z, dir, opts = {}) {
    if (this.suns.length >= this.maxSuns) this.suns.shift();
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const dx = dir[0] / dl, dy = dir[1] / dl, dz = dir[2] / dl;
    const typeIndex = ((Math.trunc(opts.typeIndex ?? 0) % STAR_POWER_SUNS.length) + STAR_POWER_SUNS.length) % STAR_POWER_SUNS.length;
    const sunType = starPowerSunForIndex(typeIndex);
    const speed = opts.speed ?? STAR_POWER_SPEED;
    const life = opts.life ?? STAR_POWER_LIFE;
    const radius = opts.radius ?? STAR_POWER_RADIUS;
    const sun = {
      kind: 'sun',
      typeIndex,
      type: sunType.id,
      name: sunType.name,
      colors: sunType.color.slice(),
      coreColor: sunType.core.slice(),
      glowColor: sunType.glow.slice(),
      x, y, z,
      dx, dy, dz,
      vx: dx * speed,
      vy: dy * speed,
      vz: dz * speed,
      speed,
      radius, // 0.4 m
      diameter: radius * 2, // 0.8 m = 80 cm
      life,
      maxLife: life,
      age: 0,
      spin: opts.spin ?? this.rng.range(0, Math.PI * 2),
      spinRate: opts.spinRate ?? STAR_POWER_ROT_SPEED,
      seed: opts.seed ?? this.rng.range(0, 10),
    };
    this.suns.push(sun);
    return sun;
  }

  // Homing missile. `target` is a planet or spaceship object (may be null; the
  // missile will acquire the nearest planet/spaceship itself).
  spawnMissile(x, y, z, dir, target, opts = {}) {
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const dx = dir[0] / dl;
    const dy = dir[1] / dl;
    const dz = dir[2] / dl;
    const speed = opts.speed ?? 4.2;
    const m = {
      kind: 'missile',
      x, y, z,
      dx, dy, dz,
      vx: dx * speed,
      vy: dy * speed,
      vz: dz * speed,
      speed,
      accel: opts.accel ?? 9.5,
      maxSpeed: opts.maxSpeed ?? 11.5,
      turnRate: opts.turnRate ?? MISSILE_TURN_RATE,
      life: opts.life ?? 6.0,
      age: 0,
      radius: opts.radius ?? 0.055,
      target: target || null,
      trailTimer: 0,
      // orbit / spiral state (initialized by initMissileOrbit)
      orbitSign: 1,
      nx: 0, ny: 0, nz: 1,
      spiralEntry: 1.0,
      spiralInward: 0.13,
      orbitSpeed: 5.6,
      helixAmp: 0.3,
      helixRate: 8,
      helixPhase: 0,
    };
    if (m.target) initMissileOrbit(m, this.rng);
    this.missiles.push(m);
    return m;
  }

  // Thrown banana: flies straight (spinning), destroys the first planet or
  // spaceship it touches, then ricochets directly toward the nearest target it
  // has not hit yet. After `maxBounces` bounces (default 3) it is deleted.
  spawnBanana(x, y, z, dir, opts = {}) {
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const dx = dir[0] / dl;
    const dy = dir[1] / dl;
    const dz = dir[2] / dl;
    const speed = opts.speed ?? 1.5; // banana default: 50% of the previous 3 m/s
    const b = {
      kind: 'banana',
      x,
      y,
      z,
      dx,
      dy,
      dz,
      vx: dx * speed,
      vy: dy * speed,
      vz: dz * speed,
      speed,
      life: opts.life ?? 8.0,
      age: 0,
      radius: opts.radius ?? 0.13,
      spin: opts.spin ?? 0,
      spinRate: opts.spinRate ?? 18,
      bounces: 0,
      maxBounces: opts.maxBounces ?? 3,
      target: null,
      hitTargets: [],
    };
    if (this.bananas.length >= this.maxBananas) this.bananas.shift();
    this.bananas.push(b);
    return b;
  }

  // Weapon comet: streaking projectile with the SAME visual model as the
  // ambient CometSystem comets (glowing head halo + additive tail ribbon +
  // shed sparkles). Flies straight, destroys the first planet or spaceship it
  // touches in one hit, and is consumed on impact.
  spawnComet(x, y, z, dir, opts = {}) {
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const dx = dir[0] / dl;
    const dy = dir[1] / dl;
    const dz = dir[2] / dl;
    const speed = opts.speed ?? 2.125; // comet default: 25% of the previous 8.5 m/s
    const color = opts.color || [0.62, 0.86, 1.0];
    const c = {
      kind: 'comet',
      x,
      y,
      z,
      dx,
      dy,
      dz,
      vx: dx * speed,
      vy: dy * speed,
      vz: dz * speed,
      speed,
      life: opts.life ?? 4.5,
      age: 0,
      radius: opts.radius ?? 0.16,
      color: [color[0], color[1], color[2]],
      width: opts.width ?? 0.16,
      trailLife: opts.trailLife ?? 0.45,
      trail: [{ x, y, z, age: 0 }],
      sparkleTimer: 0,
      seed: opts.seed ?? this.rng.range(0, 50),
    };
    if (this.comets.length >= this.maxComets) this.comets.shift();
    this.comets.push(c);
    return c;
  }

  // Thrown watermelon: a big spinning projectile (twice the banana's radius)
  // that one-shot kills any planet or spaceship and then bursts into Voronoi
  // chunks via onWatermelonSplat (same fracture + rigid-body debris physics as
  // planets). It also splats if it hits the floor.
  spawnWatermelon(x, y, z, dir, opts = {}) {
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const dx = dir[0] / dl;
    const dy = dir[1] / dl;
    const dz = dir[2] / dl;
    const speed = opts.speed ?? 6.0;
    const w = {
      kind: 'watermelon',
      x,
      y,
      z,
      dx,
      dy,
      dz,
      vx: dx * speed,
      vy: dy * speed,
      vz: dz * speed,
      speed,
      life: opts.life ?? 6.0,
      age: 0,
      radius: opts.radius ?? 0.26,
      spin: opts.spin ?? 0,
      spinRate: opts.spinRate ?? 11,
      seed: opts.seed ?? 17,
      palette: opts.palette || null,
      pattern: opts.pattern ?? 14,
      glow: opts.glow ?? 0.04,
    };
    if (this.watermelons.length >= this.maxWatermelons) this.watermelons.shift();
    this.watermelons.push(w);
    return w;
  }

  // Sticky bomb: flies straight, sticks to the first planet/spaceship it hits,
  // then counts down `fuse` seconds (default 3 s) before detonating via
  // ctx.onStickyExplode. Flying bombs expire after `life` seconds if they miss.
  spawnStickyBomb(x, y, z, dir, opts = {}) {
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const dx = dir[0] / dl;
    const dy = dir[1] / dl;
    const dz = dir[2] / dl;
    const speed = opts.speed ?? 9.0;
    const fuse = opts.fuse ?? 3.0;
    const s = {
      kind: 'sticky',
      state: 'flying',
      x,
      y,
      z,
      dx,
      dy,
      dz,
      vx: dx * speed,
      vy: dy * speed,
      vz: dz * speed,
      speed,
      life: opts.life ?? 4.0,
      age: 0,
      radius: opts.radius ?? 0.12,
      fuse: 0,
      fuseMax: fuse,
      spin: opts.spin ?? 0,
      spinRate: opts.spinRate ?? 12,
      seed: opts.seed ?? this.rng.range(0, 6.28),
      target: null,
      ox: 0,
      oy: 0,
      oz: 0,
    };
    if (this.stickies.length >= this.maxStickies) this.stickies.shift();
    this.stickies.push(s);
    return s;
  }

  // Glowing sticky-bomb fragment: flies with velocity, collides with planets /
  // spaceships and calls ctx.onStickyShardHit -> chained explosion.
  spawnStickyShard(x, y, z, vx, vy, vz, opts = {}) {
    const sh = {
      kind: 'stickyShard',
      x,
      y,
      z,
      vx,
      vy,
      vz,
      age: 0,
      life: opts.life ?? 1.8,
      radius: opts.radius ?? 0.13,
      drag: opts.drag ?? 0,
      gravity: opts.gravity ?? 0,
      aimed: !!opts.aimed,
      seed: opts.seed ?? this.rng.range(0, 6.28),
      spin: this.rng.range(0, 6.28),
      spinRate: this.rng.range(8, 16),
    };
    if (this.stickyShards.length >= this.maxStickyShards) this.stickyShards.shift();
    this.stickyShards.push(sh);
    return sh;
  }

  // Harmless bouncy basketball / dumpling: flies under gravity, bounces off
  // planets / spaceships / floor / room walls with restitution, and transfers
  // momentum (knockback velocity) to the planets it hits. Never deals damage.
  // opts.kind = 'dumpling' uses the exact same physics pool and bounce rules
  // (only the rendered mesh and bounce sound differ).
  spawnBasketball(x, y, z, dir, opts = {}) {
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const speed = opts.speed ?? 7.5;
    const b = {
      kind: opts.kind || 'basketball',
      x,
      y,
      z,
      vx: (dir[0] / dl) * speed,
      vy: (dir[1] / dl) * speed,
      vz: (dir[2] / dl) * speed,
      radius: opts.radius ?? 0.16,
      gravity: opts.gravity ?? 6.0,
      life: opts.life ?? 12.0,
      age: 0,
      restFloor: opts.restFloor ?? 0.72,
      restTarget: opts.restTarget ?? 0.82,
      restWall: opts.restWall ?? 0.7,
      push: opts.push ?? 0.6,
      pop: opts.pop ?? 0.45,
      rotX: opts.rotX ?? 0,
      rotY: opts.rotY ?? 0,
      rotZ: opts.rotZ ?? 0,
      bounces: 0,
    };
    if (this.basketballs.length >= this.maxBasketballs) this.basketballs.shift();
    this.basketballs.push(b);
    return b;
  }

  // Thrown toadstool: a spinning red-and-white mushroom projectile that flies
  // under gentle gravity. When it hits a planet it sticks to the surface and
  // calls ctx.onMushroomHitPlanet so a colony of mushrooms starts growing all
  // around the planet from the impact point; hitting a ship/floor/expiry just
  // splats harmlessly via ctx.onMushroomSplat.
  spawnMushroom(x, y, z, dir, opts = {}) {
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const speed = opts.speed ?? 7.0;
    const m = {
      kind: 'mushroom',
      x,
      y,
      z,
      dx: dir[0] / dl,
      dy: dir[1] / dl,
      dz: dir[2] / dl,
      vx: (dir[0] / dl) * speed,
      vy: (dir[1] / dl) * speed,
      vz: (dir[2] / dl) * speed,
      speed,
      radius: opts.radius ?? 0.15,
      gravity: opts.gravity ?? 2.2,
      life: opts.life ?? 4.0,
      age: 0,
      spin: opts.spin ?? this.rng.range(0, Math.PI * 2),
      spinRate: opts.spinRate ?? 8.0,
      seed: opts.seed ?? this.rng.range(0, 6.28),
    };
    if (this.mushrooms.length >= this.maxMushrooms) this.mushrooms.shift();
    this.mushrooms.push(m);
    return m;
  }

  updateMushrooms(dt, ctx, planets, ships) {
    const list = this.mushrooms;
    const floorY = Number.isFinite(ctx.floorY) ? ctx.floorY : null;
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i];
      m.age += dt;
      m.life -= dt;
      m.spin += m.spinRate * dt;
      if (m.life <= 0) {
        if (ctx.onMushroomSplat) ctx.onMushroomSplat(m, [m.x, m.y, m.z], [m.dx, m.dy, m.dz]);
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }
      m.vy -= m.gravity * dt;
      const p0 = [m.x, m.y, m.z];
      const p1 = [m.x + m.vx * dt, m.y + m.vy * dt, m.z + m.vz * dt];

      // floor splat (harmless)
      if (floorY !== null && m.vy < 0) {
        const prevBottom = p0[1] - m.radius * 0.6;
        const nextBottom = p1[1] - m.radius * 0.6;
        if (nextBottom <= floorY && prevBottom > floorY) {
          const k = prevBottom > nextBottom ? (prevBottom - floorY) / (prevBottom - nextBottom) : 0;
          const kk = Math.max(0, Math.min(1, k));
          const hp = [
            p0[0] + (p1[0] - p0[0]) * kk,
            floorY + m.radius * 0.2,
            p0[2] + (p1[2] - p0[2]) * kk,
          ];
          if (ctx.onMushroomSplat) ctx.onMushroomSplat(m, hp, [m.dx, m.dy, m.dz]);
          list[i] = list[list.length - 1];
          list.pop();
          continue;
        }
      }

      let bestT = Infinity;
      let bestPlanet = null;
      let bestShip = null;
      for (const p of planets) {
        const t = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + m.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestPlanet = p;
          bestShip = null;
        }
      }
      if (ships) {
        for (const s of ships) {
          const t = segmentSphereT(p0, p1, s.x, s.y, s.z, s.boundR + m.radius);
          if (t >= 0 && t < bestT) {
            bestT = t;
            bestPlanet = null;
            bestShip = s;
          }
        }
      }
      if (bestT < Infinity) {
        const hp = [
          p0[0] + (p1[0] - p0[0]) * bestT,
          p0[1] + (p1[1] - p0[1]) * bestT,
          p0[2] + (p1[2] - p0[2]) * bestT,
        ];
        m.x = hp[0];
        m.y = hp[1];
        m.z = hp[2];
        const dir = [m.vx, m.vy, m.vz];
        if (bestPlanet) {
          if (ctx.onMushroomHitPlanet) ctx.onMushroomHitPlanet(m, bestPlanet, hp, dir);
        } else {
          if (ctx.onMushroomSplat) ctx.onMushroomSplat(m, hp, dir, bestShip);
        }
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }

      m.x = p1[0];
      m.y = p1[1];
      m.z = p1[2];
    }
  }

  // Thrown beer bottle: tumbling amber glass bottle under gravity. When it
  // collides with a planet, a spaceship or the real floor it shatters via
  // ctx.onBeerShatter (glass shards + liquid explosion) and is consumed.
  spawnBeerBottle(x, y, z, dir, opts = {}) {
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const speed = opts.speed ?? 7.0;
    const b = {
      kind: 'beer',
      x,
      y,
      z,
      dx: dir[0] / dl,
      dy: dir[1] / dl,
      dz: dir[2] / dl,
      vx: (dir[0] / dl) * speed,
      vy: (dir[1] / dl) * speed,
      vz: (dir[2] / dl) * speed,
      speed,
      radius: opts.radius ?? 0.16,
      gravity: opts.gravity ?? 6.0,
      life: opts.life ?? 8.0,
      age: 0,
      spin: opts.spin ?? this.rng.range(0, Math.PI * 2),
      spinRate: opts.spinRate ?? 5.5,
      tumble: opts.tumble ?? this.rng.range(0, Math.PI * 2),
      tumbleRate: opts.tumbleRate ?? this.rng.range(2.5, 5.5),
    };
    if (this.beerBottles.length >= this.maxBeerBottles) this.beerBottles.shift();
    this.beerBottles.push(b);
    return b;
  }

  updateBeerBottles(dt, ctx, planets, ships) {
    const list = this.beerBottles;
    const floorY = Number.isFinite(ctx.floorY) ? ctx.floorY : null;
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      b.age += dt;
      b.life -= dt;
      b.spin += b.spinRate * dt;
      b.tumble += b.tumbleRate * dt;
      if (b.life <= 0) {
        if (ctx.onBeerShatter) {
          ctx.onBeerShatter(b, [b.x, b.y, b.z], 'expire', [0, 1, 0], null, [b.dx, b.dy, b.dz]);
        }
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }
      b.vy -= b.gravity * dt;
      const p0 = [b.x, b.y, b.z];
      const p1 = [b.x + b.vx * dt, b.y + b.vy * dt, b.z + b.vz * dt];

      // real floor of the room: shatter on contact
      if (floorY !== null && b.vy < 0) {
        const prevBottom = p0[1] - b.radius * 0.55;
        const nextBottom = p1[1] - b.radius * 0.55;
        if (nextBottom <= floorY && prevBottom > floorY) {
          const k = prevBottom > nextBottom ? (prevBottom - floorY) / (prevBottom - nextBottom) : 0;
          const kk = Math.max(0, Math.min(1, k));
          const hp = [
            p0[0] + (p1[0] - p0[0]) * kk,
            floorY + 0.025,
            p0[2] + (p1[2] - p0[2]) * kk,
          ];
          b.x = hp[0];
          b.y = hp[1];
          b.z = hp[2];
          if (ctx.onBeerShatter) ctx.onBeerShatter(b, hp, 'floor', [0, 1, 0], null, [b.vx, b.vy, b.vz]);
          list[i] = list[list.length - 1];
          list.pop();
          continue;
        }
      }

      let bestT = Infinity;
      let bestPlanet = null;
      let bestShip = null;
      for (const p of planets) {
        const t = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + b.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestPlanet = p;
          bestShip = null;
        }
      }
      if (ships) {
        for (const s of ships) {
          const t = segmentSphereT(p0, p1, s.x, s.y, s.z, s.boundR + b.radius);
          if (t >= 0 && t < bestT) {
            bestT = t;
            bestPlanet = null;
            bestShip = s;
          }
        }
      }
      if (bestT < Infinity) {
        const hp = [
          p0[0] + (p1[0] - p0[0]) * bestT,
          p0[1] + (p1[1] - p0[1]) * bestT,
          p0[2] + (p1[2] - p0[2]) * bestT,
        ];
        b.x = hp[0];
        b.y = hp[1];
        b.z = hp[2];
        const target = bestPlanet || bestShip;
        let nx = hp[0] - target.x;
        let ny = hp[1] - target.y;
        let nz = hp[2] - target.z;
        const nl = Math.hypot(nx, ny, nz);
        if (nl > 1e-5) {
          nx /= nl;
          ny /= nl;
          nz /= nl;
        } else {
          nx = -b.dx;
          ny = -b.dy;
          nz = -b.dz;
        }
        const dir = [b.vx, b.vy, b.vz];
        if (ctx.onBeerShatter) {
          ctx.onBeerShatter(b, hp, bestPlanet ? 'planet' : 'ship', [nx, ny, nz], target, dir);
        }
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }

      b.x = p1[0];
      b.y = p1[1];
      b.z = p1[2];
    }
  }

  // Cupid's arrow: a traditional wooden arrow flying under gentle gravity.
  // Swept collision vs planets calls ctx.onCupidHitPlanet (the planet falls in
  // love with its nearest neighbour); ships, the real floor and expiry call the
  // harmless ctx.onCupidSplat. The arrow is consumed on impact.
  spawnCupidArrow(x, y, z, dir, opts = {}) {
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const speed = opts.speed ?? 14.0;
    const a = {
      kind: 'cupid',
      x,
      y,
      z,
      dx: dir[0] / dl,
      dy: dir[1] / dl,
      dz: dir[2] / dl,
      vx: (dir[0] / dl) * speed,
      vy: (dir[1] / dl) * speed,
      vz: (dir[2] / dl) * speed,
      speed,
      radius: opts.radius ?? 0.11,
      gravity: opts.gravity ?? 2.2,
      life: opts.life ?? 4.0,
      age: 0,
      roll: opts.roll ?? this.rng.range(0, Math.PI * 2),
      rollRate: opts.rollRate ?? this.rng.range(0.6, 1.6),
    };
    if (this.cupidArrows.length >= this.maxCupidArrows) this.cupidArrows.shift();
    this.cupidArrows.push(a);
    return a;
  }

  updateCupidArrows(dt, ctx, planets, ships) {
    const list = this.cupidArrows;
    const floorY = Number.isFinite(ctx.floorY) ? ctx.floorY : null;
    for (let i = list.length - 1; i >= 0; i--) {
      const a = list[i];
      a.age += dt;
      a.life -= dt;
      a.roll += a.rollRate * dt;
      if (a.life <= 0) {
        if (ctx.onCupidSplat) ctx.onCupidSplat(a, [a.x, a.y, a.z], 'expire', null);
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }
      a.vy -= a.gravity * dt;
      const p0 = [a.x, a.y, a.z];
      const p1 = [a.x + a.vx * dt, a.y + a.vy * dt, a.z + a.vz * dt];

      // real floor of the room: harmless pink heart puff
      if (floorY !== null && a.vy < 0) {
        const prevBottom = p0[1] - a.radius * 0.35;
        const nextBottom = p1[1] - a.radius * 0.35;
        if (nextBottom <= floorY && prevBottom > floorY) {
          const k = prevBottom > nextBottom ? (prevBottom - floorY) / (prevBottom - nextBottom) : 0;
          const kk = Math.max(0, Math.min(1, k));
          const hp = [
            p0[0] + (p1[0] - p0[0]) * kk,
            floorY + 0.02,
            p0[2] + (p1[2] - p0[2]) * kk,
          ];
          a.x = hp[0];
          a.y = hp[1];
          a.z = hp[2];
          if (ctx.onCupidSplat) ctx.onCupidSplat(a, hp, 'floor', null);
          list[i] = list[list.length - 1];
          list.pop();
          continue;
        }
      }

      let bestT = Infinity;
      let bestPlanet = null;
      let bestShip = null;
      for (const p of planets) {
        const t = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + a.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestPlanet = p;
          bestShip = null;
        }
      }
      if (ships) {
        for (const s of ships) {
          const t = segmentSphereT(p0, p1, s.x, s.y, s.z, s.boundR + a.radius);
          if (t >= 0 && t < bestT) {
            bestT = t;
            bestPlanet = null;
            bestShip = s;
          }
        }
      }
      if (bestT < Infinity) {
        const hp = [
          p0[0] + (p1[0] - p0[0]) * bestT,
          p0[1] + (p1[1] - p0[1]) * bestT,
          p0[2] + (p1[2] - p0[2]) * bestT,
        ];
        a.x = hp[0];
        a.y = hp[1];
        a.z = hp[2];
        const dir = [a.vx, a.vy, a.vz];
        if (bestPlanet) {
          if (ctx.onCupidHitPlanet) ctx.onCupidHitPlanet(a, bestPlanet, hp, dir);
        } else if (ctx.onCupidSplat) {
          ctx.onCupidSplat(a, hp, 'ship', bestShip);
        }
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }

      a.x = p1[0];
      a.y = p1[1];
      a.z = p1[2];
    }
  }

  // Returning boomerang: follows a closed loop (out along the aim direction,
  // curving right, turning at the far point, swinging back on the left and
  // returning to the thrower) via boomerangOffset(). It spins fast the whole
  // way, calls ctx.onBoomerangHit for every planet/ship it sweeps through
  // (each target at most once per throw; it keeps flying), is caught at the
  // end of the loop via ctx.onBoomerangCatch, and ends on the real floor with
  // ctx.onBoomerangSplat(..., 'floor').
  spawnBoomerang(x, y, z, dir, opts = {}) {
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const fx = dir[0] / dl, fy = dir[1] / dl, fz = dir[2] / dl;
    // lateral axis = horizontal right of the aim direction: cross(dir, worldUp)
    let sx = -fz, sy = 0, sz = fx;
    let sl = Math.hypot(sx, sy, sz);
    if (sl < 1e-4) {
      // aiming straight up / down: curve along world +X
      sx = 1; sy = 0; sz = 0; sl = 1;
    }
    sx /= sl; sy /= sl; sz /= sl;
    // hop axis = cross(side, forward); for forward -Z, side +X -> world +Y
    let ux = sy * fz - sz * fy;
    let uy = sz * fx - sx * fz;
    let uz = sx * fy - sy * fx;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul; uy /= ul; uz /= ul;
    const b = {
      kind: 'boomerang',
      ox: x, oy: y, oz: z,
      fx, fy, fz,
      sx, sy, sz,
      ux, uy, uz,
      x, y, z,
      range: opts.range ?? BOOMERANG_RANGE,
      flightTime: opts.flightTime ?? BOOMERANG_FLIGHT_TIME,
      hop: opts.hop ?? BOOMERANG_HOP,
      side: opts.side ?? 1,
      radius: opts.radius ?? BOOMERANG_RADIUS,
      spinRate: opts.spinRate ?? BOOMERANG_SPIN_RATE,
      spin: opts.spin ?? this.rng.range(0, Math.PI * 2),
      age: 0,
      t: 0,
      hitTargets: new Set(),
    };
    if (this.boomerangs.length >= this.maxBoomerangs) this.boomerangs.shift();
    this.boomerangs.push(b);
    return b;
  }

  updateBoomerangs(dt, ctx, planets, ships) {
    const list = this.boomerangs;
    const floorY = Number.isFinite(ctx.floorY) ? ctx.floorY : null;
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      b.age += dt;
      b.spin += b.spinRate * dt;
      const t = boomerangProgress(b.age, b.flightTime);
      b.t = t;
      const off = boomerangOffset(t, b.range, b.hop);
      const p0 = [b.x, b.y, b.z];
      const p1 = [
        b.ox + b.fx * off.forward + b.sx * off.lateral + b.ux * off.lift,
        b.oy + b.fy * off.forward + b.sy * off.lateral + b.uy * off.lift,
        b.oz + b.fz * off.forward + b.sz * off.lateral + b.uz * off.lift,
      ];

      // real floor of the room ends the loop with a wooden clatter
      if (floorY !== null && p1[1] - b.radius * 0.3 < floorY) {
        const hp = [p1[0], floorY + 0.015, p1[2]];
        b.x = hp[0]; b.y = hp[1]; b.z = hp[2];
        if (ctx.onBoomerangSplat) ctx.onBoomerangSplat(b, hp, 'floor');
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }

      // swept collision against planets and spaceships (each target at most once)
      let bestT = Infinity;
      let bestTarget = null;
      let bestKind = null;
      for (const p of planets) {
        if (b.hitTargets.has(p)) continue;
        const s = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + b.radius);
        if (s >= 0 && s < bestT) {
          bestT = s;
          bestTarget = p;
          bestKind = 'planet';
        }
      }
      if (ships) {
        for (const s of ships) {
          if (b.hitTargets.has(s)) continue;
          const sh = segmentSphereT(p0, p1, s.x, s.y, s.z, s.boundR + b.radius);
          if (sh >= 0 && sh < bestT) {
            bestT = sh;
            bestTarget = s;
            bestKind = 'ship';
          }
        }
      }
      b.x = p1[0];
      b.y = p1[1];
      b.z = p1[2];
      if (bestTarget) {
        const hp = [
          p0[0] + (p1[0] - p0[0]) * bestT,
          p0[1] + (p1[1] - p0[1]) * bestT,
          p0[2] + (p1[2] - p0[2]) * bestT,
        ];
        b.hitTargets.add(bestTarget);
        if (ctx.onBoomerangHit) {
          const vd = boomerangVelocityDir(t, b.range);
          let dx = b.fx * vd.forward + b.sx * vd.lateral + b.ux * vd.lift;
          let dy = b.fy * vd.forward + b.sy * vd.lateral + b.uy * vd.lift;
          let dz = b.fz * vd.forward + b.sz * vd.lateral + b.uz * vd.lift;
          const dlen = Math.hypot(dx, dy, dz) || 1;
          ctx.onBoomerangHit(b, bestTarget, bestKind, hp, [dx / dlen, dy / dlen, dz / dlen]);
        }
      }

      // finished the whole loop: caught by the thrower
      if (b.age >= b.flightTime - 1e-9 || t >= 1 - 1e-9) {
        b.t = 1;
        b.x = b.ox;
        b.y = b.oy;
        b.z = b.oz;
        if (ctx.onBoomerangCatch) ctx.onBoomerangCatch(b, [b.ox, b.oy, b.oz]);
        list[i] = list[list.length - 1];
        list.pop();
      }
    }
  }

  // Roodooken: a Street-Fighter-style energy fireball — a white 20 cm core
  // ball inside a transparent electric-blue animated sphere — flying straight
  // with no gravity. Swept collisions vs planets call
  // ctx.onRoodookenHitPlanet (the planet is shoved 50 cm away from the
  // thrower); ships, the real floor and expiry call ctx.onRoodookenSplat.
  // The fireball is consumed on impact.
  spawnRoodooken(x, y, z, dir, opts = {}) {
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const speed = opts.speed ?? ROODOUKEN_SPEED;
    const r = {
      kind: 'roodooken',
      x,
      y,
      z,
      dx: dir[0] / dl,
      dy: dir[1] / dl,
      dz: dir[2] / dl,
      vx: (dir[0] / dl) * speed,
      vy: (dir[1] / dl) * speed,
      vz: (dir[2] / dl) * speed,
      speed,
      radius: opts.radius ?? ROODOUKEN_RADIUS,
      life: opts.life ?? ROODOUKEN_LIFE,
      age: 0,
      gravity: 0,
      spin: opts.spin ?? this.rng.range(0, Math.PI * 2),
      spinRate: opts.spinRate ?? ROODOUKEN_SPIN_RATE,
      seed: opts.seed ?? this.rng.range(0, 100),
      ox: opts.origin ? opts.origin[0] : x,
      oy: opts.origin ? opts.origin[1] : y,
      oz: opts.origin ? opts.origin[2] : z,
      trailAcc: 0,
    };
    if (this.roodookens.length >= this.maxRoodookens) this.roodookens.shift();
    this.roodookens.push(r);
    return r;
  }

  updateRoodookens(dt, ctx, planets, ships) {
    const list = this.roodookens;
    const floorY = Number.isFinite(ctx.floorY) ? ctx.floorY : null;
    for (let i = list.length - 1; i >= 0; i--) {
      const a = list[i];
      a.age += dt;
      a.life -= dt;
      a.spin += a.spinRate * dt;
      if (a.life <= 0) {
        if (ctx.onRoodookenSplat) ctx.onRoodookenSplat(a, [a.x, a.y, a.z], 'expire', null);
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }
      const p0 = [a.x, a.y, a.z];
      const p1 = [a.x + a.vx * dt, a.y + a.vy * dt, a.z + a.vz * dt];

      // real floor of the room: harmless electric splash
      if (floorY !== null && a.vy < 0) {
        const prevBottom = p0[1] - a.radius * 0.4;
        const nextBottom = p1[1] - a.radius * 0.4;
        if (nextBottom <= floorY && prevBottom > floorY) {
          const k = prevBottom > nextBottom ? (prevBottom - floorY) / (prevBottom - nextBottom) : 0;
          const kk = Math.max(0, Math.min(1, k));
          const hp = [
            p0[0] + (p1[0] - p0[0]) * kk,
            floorY + 0.02,
            p0[2] + (p1[2] - p0[2]) * kk,
          ];
          a.x = hp[0];
          a.y = hp[1];
          a.z = hp[2];
          if (ctx.onRoodookenSplat) ctx.onRoodookenSplat(a, hp, 'floor', null);
          list[i] = list[list.length - 1];
          list.pop();
          continue;
        }
      }

      let bestT = Infinity;
      let bestPlanet = null;
      let bestShip = null;
      for (const p of planets) {
        const t = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + a.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestPlanet = p;
          bestShip = null;
        }
      }
      if (ships) {
        for (const s of ships) {
          const t = segmentSphereT(p0, p1, s.x, s.y, s.z, s.boundR + a.radius);
          if (t >= 0 && t < bestT) {
            bestT = t;
            bestPlanet = null;
            bestShip = s;
          }
        }
      }
      if (bestT < Infinity) {
        const hp = [
          p0[0] + (p1[0] - p0[0]) * bestT,
          p0[1] + (p1[1] - p0[1]) * bestT,
          p0[2] + (p1[2] - p0[2]) * bestT,
        ];
        a.x = hp[0];
        a.y = hp[1];
        a.z = hp[2];
        const dir = [a.vx, a.vy, a.vz];
        if (bestPlanet) {
          if (ctx.onRoodookenHitPlanet) ctx.onRoodookenHitPlanet(a, bestPlanet, hp, dir);
        } else if (ctx.onRoodookenSplat) {
          ctx.onRoodookenSplat(a, hp, 'ship', bestShip);
        }
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }

      a.x = p1[0];
      a.y = p1[1];
      a.z = p1[2];
    }
  }

  // "Come Over Here": Scorpion-style spear on a metal chain. The spear head
  // shoots out along `dir` from the chain anchor (ox, oy, oz) leaving chain
  // links behind it. On hitting a planet or spaceship it locks on
  // (ctx.onComeOverHereGrab) and reels the target smoothly toward the player;
  // once the target reaches the capture point near the player it explodes
  // (ctx.onComeOverHereImpact). A miss reaches maxRange and retracts
  // (ctx.onComeOverHereMiss).
  spawnComeOverHereSpear(x, y, z, dir, opts = {}) {
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const a = {
      kind: 'comeoverhere',
      ox: x, oy: y, oz: z,
      x, y, z,
      dx: dir[0] / dl,
      dy: dir[1] / dl,
      dz: dir[2] / dl,
      speed: opts.speed ?? COMEOVERHERE_SPEED,
      retractSpeed: opts.retractSpeed ?? COMEOVERHERE_RETRACT_SPEED,
      maxRange: opts.maxRange ?? COMEOVERHERE_MAX_RANGE,
      radius: opts.radius ?? COMEOVERHERE_RADIUS,
      phase: 'extending', // 'extending' | 'retracting' | 'pulling'
      distance: 0,
      age: 0,
      life: opts.life ?? 8.0,
      target: null,
      targetKind: null,
      pullAge: 0,
      pullTime: opts.pullTime ?? COMEOVERHERE_PULL_TIME,
      pullFromX: 0, pullFromY: 0, pullFromZ: 0,
      pullEndX: 0, pullEndY: 0, pullEndZ: 0,
    };
    if (this.comeOverHereSpears.length >= this.maxComeOverHereSpears) this.comeOverHereSpears.shift();
    this.comeOverHereSpears.push(a);
    return a;
  }

  updateComeOverHere(dt, ctx, planets, ships) {
    const list = this.comeOverHereSpears;
    for (let i = list.length - 1; i >= 0; i--) {
      const a = list[i];
      a.age += dt;

      if (a.phase === 'pulling') {
        const target = a.target;
        const alive = target && (a.targetKind === 'planet' ? planets.includes(target) : (ships || []).includes(target));
        if (!alive) {
          // the grabbed object vanished mid-pull (destroyed by something else)
          list[i] = list[list.length - 1];
          list.pop();
          continue;
        }
        a.pullAge += dt;
        const t = a.pullTime > 0 ? Math.min(1, a.pullAge / a.pullTime) : 1;
        const e = comeOverHerePullEase(t);
        target.x = a.pullFromX + (a.pullEndX - a.pullFromX) * e;
        target.y = a.pullFromY + (a.pullEndY - a.pullFromY) * e;
        target.z = a.pullFromZ + (a.pullEndZ - a.pullFromZ) * e;
        if (a.targetKind === 'planet') {
          target.vx = 0;
          target.vy = 0;
          target.vz = 0;
        }
        // chain tip stays pinned to the grabbed surface facing the player
        let tx = target.x - a.ox, ty = target.y - a.oy, tz = target.z - a.oz;
        const dist = Math.hypot(tx, ty, tz) || 1;
        tx /= dist; ty /= dist; tz /= dist;
        const rr = target.boundR ?? target.radius ?? 0.2;
        const surf = Math.max(0, dist - rr);
        a.x = a.ox + tx * surf;
        a.y = a.oy + ty * surf;
        a.z = a.oz + tz * surf;
        if (t >= 1) {
          target.x = a.pullEndX;
          target.y = a.pullEndY;
          target.z = a.pullEndZ;
          let fx = target.x - a.ox, fy = target.y - a.oy, fz = target.z - a.oz;
          const fd = Math.hypot(fx, fy, fz) || 1;
          fx /= fd; fy /= fd; fz /= fd;
          const sf = Math.max(0, fd - rr);
          a.x = a.ox + fx * sf;
          a.y = a.oy + fy * sf;
          a.z = a.oz + fz * sf;
          if (ctx.onComeOverHereImpact) ctx.onComeOverHereImpact(a, target, a.targetKind);
          list[i] = list[list.length - 1];
          list.pop();
        }
        continue;
      }

      // extending / retracting along the fixed aim direction
      const p0 = [a.x, a.y, a.z];
      if (a.phase === 'extending') {
        a.distance += a.speed * dt;
        if (a.distance >= a.maxRange) a.distance = a.maxRange;
      } else {
        a.distance -= a.retractSpeed * dt;
        if (a.distance <= 0) {
          a.distance = 0;
          a.x = a.ox; a.y = a.oy; a.z = a.oz;
          if (ctx.onComeOverHereMiss) ctx.onComeOverHereMiss(a);
          list[i] = list[list.length - 1];
          list.pop();
          continue;
        }
      }
      a.x = a.ox + a.dx * a.distance;
      a.y = a.oy + a.dy * a.distance;
      a.z = a.oz + a.dz * a.distance;
      const p1 = [a.x, a.y, a.z];

      // swept collision vs planets & spaceships (both outbound and on retract)
      let bestT = Infinity;
      let bestTarget = null;
      let bestKind = null;
      for (const p of planets) {
        const t = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + a.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestTarget = p;
          bestKind = 'planet';
        }
      }
      if (ships) {
        for (const sh of ships) {
          const t = segmentSphereT(p0, p1, sh.x, sh.y, sh.z, sh.boundR + a.radius);
          if (t >= 0 && t < bestT) {
            bestT = t;
            bestTarget = sh;
            bestKind = 'ship';
          }
        }
      }
      if (bestTarget) {
        const hp = [
          p0[0] + (p1[0] - p0[0]) * bestT,
          p0[1] + (p1[1] - p0[1]) * bestT,
          p0[2] + (p1[2] - p0[2]) * bestT,
        ];
        a.x = hp[0];
        a.y = hp[1];
        a.z = hp[2];
        a.target = bestTarget;
        a.targetKind = bestKind;
        a.phase = 'pulling';
        a.pullAge = 0;
        a.pullFromX = bestTarget.x;
        a.pullFromY = bestTarget.y;
        a.pullFromZ = bestTarget.z;
        let vx = bestTarget.x - a.ox, vy = bestTarget.y - a.oy, vz = bestTarget.z - a.oz;
        const dlen = Math.hypot(vx, vy, vz) || 1;
        vx /= dlen; vy /= dlen; vz /= dlen;
        const cap = Math.min(COMEOVERHERE_CAPTURE_DIST, Math.max(0.1, dlen * 0.8));
        a.pullEndX = a.ox + vx * cap;
        a.pullEndY = a.oy + vy * cap;
        a.pullEndZ = a.oz + vz * cap;
        if (ctx.onComeOverHereGrab) ctx.onComeOverHereGrab(a, bestTarget, bestKind, hp);
        continue;
      }
      if (a.phase === 'extending' && a.distance >= a.maxRange - 1e-9) a.phase = 'retracting';
    }
  }

  // Rift: a fast dark-violet rift-bolt that tears open a jagged black-and-purple
  // hole in space. On hitting a planet/spaceship it calls ctx.onRiftBoltHit
  // (the target is sucked into the tear and shrinks to zero, then deleted); a
  // miss opens the tear at max range or on the real floor via
  // ctx.onRiftBoltOpen. The bolt is consumed when the tear opens.
  spawnRiftBolt(x, y, z, dir, opts = {}) {
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const speed = opts.speed ?? RIFT_BOLT_SPEED;
    const b = {
      kind: 'rift',
      ox: x, oy: y, oz: z,
      x, y, z,
      dx: dir[0] / dl,
      dy: dir[1] / dl,
      dz: dir[2] / dl,
      vx: (dir[0] / dl) * speed,
      vy: (dir[1] / dl) * speed,
      vz: (dir[2] / dl) * speed,
      speed,
      radius: opts.radius ?? RIFT_BOLT_RADIUS,
      maxRange: opts.maxRange ?? RIFT_BOLT_RANGE,
      distance: 0,
      age: 0,
      seed: opts.seed ?? this.rng.range(0, 10),
    };
    if (this.riftBolts.length >= this.maxRiftBolts) this.riftBolts.shift();
    this.riftBolts.push(b);
    return b;
  }

  updateRiftBolts(dt, ctx, planets, ships) {
    const list = this.riftBolts;
    const floorY = Number.isFinite(ctx.floorY) ? ctx.floorY : null;
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      b.age += dt;
      const p0 = [b.x, b.y, b.z];
      b.distance = Math.min(b.maxRange, b.distance + b.speed * dt);
      b.x = b.ox + b.dx * b.distance;
      b.y = b.oy + b.dy * b.distance;
      b.z = b.oz + b.dz * b.distance;
      const p1 = [b.x, b.y, b.z];

      // real floor of the room: tear opens at floor level
      if (floorY !== null && p1[1] < floorY + 0.04) {
        const hp = [p1[0], Math.max(p1[1], floorY + 0.04), p1[2]];
        if (ctx.onRiftBoltOpen) ctx.onRiftBoltOpen(b, hp, null, null);
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }

      // swept collision vs planets and spaceships (skip objects already being sucked)
      let bestT = Infinity;
      let bestTarget = null;
      let bestKind = null;
      for (const p of planets) {
        if (p.riftSucking || p.spinActive || p.ascending) continue;
        const t = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + b.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestTarget = p;
          bestKind = 'planet';
        }
      }
      if (ships) {
        for (const s of ships) {
          if (s.riftSucking || s.spinActive) continue;
          const t = segmentSphereT(p0, p1, s.x, s.y, s.z, s.boundR + b.radius);
          if (t >= 0 && t < bestT) {
            bestT = t;
            bestTarget = s;
            bestKind = 'ship';
          }
        }
      }
      if (bestTarget) {
        const hp = [
          p0[0] + (p1[0] - p0[0]) * bestT,
          p0[1] + (p1[1] - p0[1]) * bestT,
          p0[2] + (p1[2] - p0[2]) * bestT,
        ];
        b.x = hp[0];
        b.y = hp[1];
        b.z = hp[2];
        if (ctx.onRiftBoltHit) ctx.onRiftBoltHit(b, bestTarget, bestKind, hp);
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }

      // reached the end of its range without hitting anything → still rips space open
      if (b.distance >= b.maxRange - 1e-9) {
        if (ctx.onRiftBoltOpen) ctx.onRiftBoltOpen(b, [b.x, b.y, b.z], null, null);
        list[i] = list[list.length - 1];
        list.pop();
      }
    }
  }

  // Spin: a fast mint-jade vortex bolt ("gyro") that latches onto a planet or
  // spaceship and calls ctx.onSpinBoltHit(bolt, target, kind, hitPoint) — the
  // target then spins faster and faster while flattening into a disc until it
  // pops. A bolt that reaches its max range or touches the real floor simply
  // fizzles out. The bolt is consumed on impact.
  spawnSpinBolt(x, y, z, dir, opts = {}) {
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const speed = opts.speed ?? SPIN_SPEED;
    const b = {
      kind: 'spin',
      ox: x, oy: y, oz: z,
      x, y, z,
      dx: dir[0] / dl,
      dy: dir[1] / dl,
      dz: dir[2] / dl,
      vx: (dir[0] / dl) * speed,
      vy: (dir[1] / dl) * speed,
      vz: (dir[2] / dl) * speed,
      speed,
      radius: opts.radius ?? SPIN_RADIUS,
      maxRange: opts.maxRange ?? SPIN_RANGE,
      distance: 0,
      age: 0,
      angle: 0, // rotation of the flying vortex billboard (radians)
      seed: opts.seed ?? this.rng.range(0, 10),
    };
    if (this.spinBolts.length >= this.maxSpinBolts) this.spinBolts.shift();
    this.spinBolts.push(b);
    return b;
  }

  updateSpinBolts(dt, ctx, planets, ships) {
    const list = this.spinBolts;
    const floorY = Number.isFinite(ctx.floorY) ? ctx.floorY : null;
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      b.age += dt;
      b.angle += SPIN_BOLT_SPIN * dt;
      const p0 = [b.x, b.y, b.z];
      b.distance = Math.min(b.maxRange, b.distance + b.speed * dt);
      b.x = b.ox + b.dx * b.distance;
      b.y = b.oy + b.dy * b.distance;
      b.z = b.oz + b.dz * b.distance;
      const p1 = [b.x, b.y, b.z];

      // real floor of the room: the vortex bolt fizzles out harmlessly
      if (floorY !== null && p1[1] < floorY + 0.05) {
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }

      // swept collision vs planets and spaceships: skip objects already being
      // swallowed by a Rift or spun by another Spin bolt
      let bestT = Infinity;
      let bestTarget = null;
      let bestKind = null;
      for (const p of planets) {
        if (p.riftSucking || p.spinActive || p.ascending) continue;
        const t = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + b.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestTarget = p;
          bestKind = 'planet';
        }
      }
      if (ships) {
        for (const s of ships) {
          if (s.riftSucking || s.spinActive) continue;
          const t = segmentSphereT(p0, p1, s.x, s.y, s.z, s.boundR + b.radius);
          if (t >= 0 && t < bestT) {
            bestT = t;
            bestTarget = s;
            bestKind = 'ship';
          }
        }
      }
      if (bestTarget) {
        const hp = [
          p0[0] + (p1[0] - p0[0]) * bestT,
          p0[1] + (p1[1] - p0[1]) * bestT,
          p0[2] + (p1[2] - p0[2]) * bestT,
        ];
        b.x = hp[0];
        b.y = hp[1];
        b.z = hp[2];
        if (ctx.onSpinBoltHit) ctx.onSpinBoltHit(b, bestTarget, bestKind, hp);
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }

      // reached the end of its range without hitting anything: fizzles out
      if (b.distance >= b.maxRange - 1e-9) {
        list[i] = list[list.length - 1];
        list.pop();
      }
    }
  }

  update(dt, ctx) {
    const planets = ctx.planets || [];
    const powerups = ctx.powerups || [];
    const ships = ctx.ships || [];
    const roomMap = ctx.roomMap || null;
    this.updateBullets(dt, ctx, planets, powerups, ships);
    this.updateMissiles(dt, ctx, planets, ships, roomMap);
    this.updateBananas(dt, ctx, planets, ships);
    this.updateComets(dt, ctx, planets, ships);
    this.updateWatermelons(dt, ctx, planets, ships);
    this.updateStickies(dt, ctx, planets, ships);
    this.updateStickyShards(dt, ctx, planets, ships);
    this.updateBasketballs(dt, ctx, planets, ships);
    this.updateMushrooms(dt, ctx, planets, ships);
    this.updateBeerBottles(dt, ctx, planets, ships);
    this.updateCupidArrows(dt, ctx, planets, ships);
    this.updateBoomerangs(dt, ctx, planets, ships);
    this.updateRoodookens(dt, ctx, planets, ships);
    this.updateComeOverHere(dt, ctx, planets, ships);
    this.updateRiftBolts(dt, ctx, planets, ships);
    this.updateSpinBolts(dt, ctx, planets, ships);
    this.updateGlitchBolts(dt, ctx, planets);
    this.updateSuns(dt, ctx, planets, powerups, ships);
  }

  // Star Power Suns: straight 8 m/s flight with a huge 0.4 m collision radius
  // (80 cm diameter). On the first swept hit against a planet, ship or powerup
  // the callback fires — planets/ships explode instantly — and the Sun is
  // consumed. A Sun that hits the real floor or reaches the end of its life
  // fizzles out with a harmless coloured burst.
  updateSuns(dt, ctx, planets, powerups = [], ships = []) {
    const list = this.suns;
    const floorY = Number.isFinite(ctx.floorY) ? ctx.floorY : null;
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      s.age += dt;
      s.life -= dt;
      s.spin += s.spinRate * dt;
      if (s.life <= 0) {
        if (ctx.onSunExpire) ctx.onSunExpire(s, [s.x, s.y, s.z], 'expire');
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }
      const p0 = [s.x, s.y, s.z];
      const p1 = [s.x + s.vx * dt, s.y + s.vy * dt, s.z + s.vz * dt];

      // real floor of the room: the Sun fizzles harmlessly on the floor
      if (floorY !== null && s.vy < 0) {
        const prevBottom = p0[1] - s.radius;
        const nextBottom = p1[1] - s.radius;
        if (nextBottom <= floorY && prevBottom > floorY) {
          const k = prevBottom > nextBottom ? (prevBottom - floorY) / (prevBottom - nextBottom) : 0;
          const kk = Math.max(0, Math.min(1, k));
          const hp = [p0[0] + (p1[0] - p0[0]) * kk, floorY + 0.01, p0[2] + (p1[2] - p0[2]) * kk];
          if (ctx.onSunExpire) ctx.onSunExpire(s, hp, 'floor');
          list[i] = list[list.length - 1];
          list.pop();
          continue;
        }
      }

      // nearest swept sphere-vs-sphere hit along this frame's travel segment
      let bestT = Infinity;
      let bestPlanet = null;
      let bestPowerup = null;
      let bestShip = null;
      for (const p of planets) {
        const t = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + s.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestPlanet = p;
          bestPowerup = null;
          bestShip = null;
        }
      }
      for (const u of powerups) {
        const t = segmentSphereT(p0, p1, u.x, u.y, u.z, (u.boundR || 0.13) + s.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestPlanet = null;
          bestPowerup = u;
          bestShip = null;
        }
      }
      for (const sh of ships) {
        const t = segmentSphereT(p0, p1, sh.x, sh.y, sh.z, sh.boundR + s.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestPlanet = null;
          bestPowerup = null;
          bestShip = sh;
        }
      }
      if (bestT < Infinity) {
        const hp = [
          p0[0] + (p1[0] - p0[0]) * bestT,
          p0[1] + (p1[1] - p0[1]) * bestT,
          p0[2] + (p1[2] - p0[2]) * bestT,
        ];
        s.x = hp[0];
        s.y = hp[1];
        s.z = hp[2];
        if (bestPlanet) {
          if (ctx.onSunHitPlanet) ctx.onSunHitPlanet(s, bestPlanet, hp, [s.dx, s.dy, s.dz]);
        } else if (bestPowerup) {
          if (ctx.onSunHitPowerup) ctx.onSunHitPowerup(s, bestPowerup, hp);
        } else if (bestShip) {
          if (ctx.onSunHitShip) ctx.onSunHitShip(s, bestShip, hp, [s.dx, s.dy, s.dz]);
        }
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }
      s.x = p1[0];
      s.y = p1[1];
      s.z = p1[2];
    }
  }

  // Glitch: a fast "corrupted data" dart that hits a PLANET and calls
  // ctx.onGlitchBoltHit(bolt, planet, hitPoint) — the planet turns 90° on a
  // random axis and gets the glitching video filter. Ships are ignored (the
  // dart passes straight through them); a dart that reaches its max range or
  // the real floor fizzles out harmlessly.
  spawnGlitchBolt(x, y, z, dir, opts = {}) {
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const speed = opts.speed ?? GLITCH_BOLT_SPEED;
    const b = {
      kind: 'glitch',
      ox: x, oy: y, oz: z,
      x, y, z,
      dx: dir[0] / dl,
      dy: dir[1] / dl,
      dz: dir[2] / dl,
      vx: (dir[0] / dl) * speed,
      vy: (dir[1] / dl) * speed,
      vz: (dir[2] / dl) * speed,
      speed,
      radius: opts.radius ?? GLITCH_BOLT_RADIUS,
      maxRange: opts.maxRange ?? GLITCH_RANGE,
      distance: 0,
      age: 0,
      seed: opts.seed ?? this.rng.range(0, 10),
    };
    if (this.glitchBolts.length >= this.maxGlitchBolts) this.glitchBolts.shift();
    this.glitchBolts.push(b);
    return b;
  }

  updateGlitchBolts(dt, ctx, planets) {
    const list = this.glitchBolts;
    const floorY = Number.isFinite(ctx.floorY) ? ctx.floorY : null;
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      b.age += dt;
      const p0 = [b.x, b.y, b.z];
      b.distance = Math.min(b.maxRange, b.distance + b.speed * dt);
      b.x = b.ox + b.dx * b.distance;
      b.y = b.oy + b.dy * b.distance;
      b.z = b.oz + b.dz * b.distance;
      const p1 = [b.x, b.y, b.z];

      // real floor of the room: the dart fizzles out harmlessly
      if (floorY !== null && p1[1] < floorY + 0.05) {
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }

      // swept collision vs planets only (ships are ignored / transparent to it)
      let bestT = Infinity;
      let bestPlanet = null;
      for (const p of planets) {
        const t = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + b.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestPlanet = p;
        }
      }
      if (bestPlanet) {
        const hp = [
          p0[0] + (p1[0] - p0[0]) * bestT,
          p0[1] + (p1[1] - p0[1]) * bestT,
          p0[2] + (p1[2] - p0[2]) * bestT,
        ];
        b.x = hp[0];
        b.y = hp[1];
        b.z = hp[2];
        if (ctx.onGlitchBoltHit) ctx.onGlitchBoltHit(b, bestPlanet, hp);
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }

      // reached the end of its range without hitting a planet: fizzles out
      if (b.distance >= b.maxRange - 1e-9) {
        list[i] = list[list.length - 1];
        list.pop();
      }
    }
  }

  updateBasketballs(dt, ctx, planets, ships) {
    const balls = this.basketballs;
    const floorY = Number.isFinite(ctx.floorY) ? ctx.floorY : 0;
    const MIN_X = -2.8, MAX_X = 2.8, MIN_Z = -4.0, MAX_Z = 2.5, MAX_Y = 3.0;
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.age += dt;
      b.life -= dt;
      if (b.life <= 0) {
        balls[i] = balls[balls.length - 1];
        balls.pop();
        continue;
      }
      b.vy -= b.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      // rolling / tumbling rotation driven by velocity
      b.rotX += (b.vz / b.radius) * dt;
      b.rotZ -= (b.vx / b.radius) * dt;
      b.rotY += (b.vy / b.radius) * dt * 0.35;

      // planets: bounce the ball + knock the planet away (no damage!)
      for (const p of planets) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const dz = b.z - p.z;
        const rr = p.boundR + b.radius;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= rr * rr) continue;
        let d = Math.sqrt(d2);
        let nx, ny, nz;
        if (d > 1e-5) {
          nx = dx / d;
          ny = dy / d;
          nz = dz / d;
        } else {
          const vl = Math.hypot(b.vx, b.vy, b.vz) || 1;
          nx = -b.vx / vl;
          ny = -b.vy / vl;
          nz = -b.vz / vl;
          d = 0;
        }
        b.x = p.x + nx * rr;
        b.y = p.y + ny * rr;
        b.z = p.z + nz * rr;
        const vn = b.vx * nx + b.vy * ny + b.vz * nz;
        if (vn < 0) {
          const impact = -vn;
          const j = (1 + b.restTarget) * impact;
          b.vx += j * nx;
          b.vy += j * ny;
          b.vz += j * nz;
          // planet knockback away from the ball + a small upward hop so it
          // arcs, falls and bounces on the floor (planets carry vx/vy/vz)
          if (typeof p.vx === 'number') {
            const push = b.push * impact;
            p.vx -= nx * push;
            p.vy -= ny * push;
            p.vz -= nz * push;
            p.vy += b.pop;
          }
          b.bounces++;
          if (ctx.onBasketballBounce) ctx.onBasketballBounce(b, 'planet', p, impact);
        }
      }

      // spaceships: the ball bounces off, the ship is untouched
      if (ships) {
        for (const s of ships) {
          const dx = b.x - s.x;
          const dy = b.y - s.y;
          const dz = b.z - s.z;
          const rr = s.boundR + b.radius;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= rr * rr) continue;
          const d = Math.sqrt(d2);
          let nx, ny, nz;
          if (d > 1e-5) {
            nx = dx / d;
            ny = dy / d;
            nz = dz / d;
          } else {
            const vl = Math.hypot(b.vx, b.vy, b.vz) || 1;
            nx = -b.vx / vl;
            ny = -b.vy / vl;
            nz = -b.vz / vl;
          }
          b.x = s.x + nx * rr;
          b.y = s.y + ny * rr;
          b.z = s.z + nz * rr;
          const vn = b.vx * nx + b.vy * ny + b.vz * nz;
          if (vn < 0) {
            const impact = -vn;
            const j = (1 + b.restTarget) * impact;
            b.vx += j * nx;
            b.vy += j * ny;
            b.vz += j * nz;
            b.bounces++;
            if (ctx.onBasketballBounce) ctx.onBasketballBounce(b, 'ship', s, impact);
          }
        }
      }

      // real floor bounce
      if (b.y - b.radius <= floorY) {
        b.y = floorY + b.radius;
        if (b.vy < 0) {
          const impact = -b.vy;
          if (impact > 0.4) {
            b.vy = impact * b.restFloor;
            b.vx *= 0.86;
            b.vz *= 0.86;
            b.bounces++;
            if (ctx.onBasketballBounce) ctx.onBasketballBounce(b, 'floor', null, impact);
          } else {
            b.vy = 0;
            b.vx *= 0.92;
            b.vz *= 0.92;
          }
        }
      }

      // room walls + ceiling
      if (b.x < MIN_X + b.radius) {
        b.x = MIN_X + b.radius;
        if (b.vx < 0) {
          b.vx = -b.vx * b.restWall;
          b.bounces++;
          if (ctx.onBasketballBounce) ctx.onBasketballBounce(b, 'wall', null, Math.abs(b.vx));
        }
      } else if (b.x > MAX_X - b.radius) {
        b.x = MAX_X - b.radius;
        if (b.vx > 0) {
          b.vx = -b.vx * b.restWall;
          b.bounces++;
          if (ctx.onBasketballBounce) ctx.onBasketballBounce(b, 'wall', null, Math.abs(b.vx));
        }
      }
      if (b.z < MIN_Z + b.radius) {
        b.z = MIN_Z + b.radius;
        if (b.vz < 0) {
          b.vz = -b.vz * b.restWall;
          b.bounces++;
          if (ctx.onBasketballBounce) ctx.onBasketballBounce(b, 'wall', null, Math.abs(b.vz));
        }
      } else if (b.z > MAX_Z - b.radius) {
        b.z = MAX_Z - b.radius;
        if (b.vz > 0) {
          b.vz = -b.vz * b.restWall;
          b.bounces++;
          if (ctx.onBasketballBounce) ctx.onBasketballBounce(b, 'wall', null, Math.abs(b.vz));
        }
      }
      if (b.y > MAX_Y - b.radius) {
        b.y = MAX_Y - b.radius;
        if (b.vy > 0) {
          b.vy = -b.vy * b.restWall;
          b.bounces++;
          if (ctx.onBasketballBounce) ctx.onBasketballBounce(b, 'wall', null, Math.abs(b.vy));
        }
      }
    }
  }

  updateStickies(dt, ctx, planets, ships) {
    const list = this.stickies;
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      s.age += dt;
      s.spin += s.spinRate * dt;
      if (s.state === 'stuck') {
        const t = s.target;
        const alive = !!t && (planets.indexOf(t) >= 0 || (ships && ships.indexOf(t) >= 0));
        if (!alive) {
          // target destroyed by something else: the bomb is gone with it
          list[i] = list[list.length - 1];
          list.pop();
          continue;
        }
        // ride along with the target
        s.x = t.x + s.ox;
        s.y = t.y + s.oy;
        s.z = t.z + s.oz;
        s.fuse -= dt;
        if (s.fuse <= 0) {
          s.fuse = 0;
          if (ctx.onStickyExplode) ctx.onStickyExplode(s, t, [s.x, s.y, s.z]);
          list[i] = list[list.length - 1];
          list.pop();
        }
        continue;
      }
      // flying
      s.life -= dt;
      if (s.life <= 0) {
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }
      const p0 = [s.x, s.y, s.z];
      const p1 = [s.x + s.vx * dt, s.y + s.vy * dt, s.z + s.vz * dt];
      let bestT = Infinity;
      let bestPlanet = null;
      let bestShip = null;
      for (const p of planets) {
        const t = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + s.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestPlanet = p;
          bestShip = null;
        }
      }
      if (ships) {
        for (const sh of ships) {
          const t = segmentSphereT(p0, p1, sh.x, sh.y, sh.z, sh.boundR + s.radius);
          if (t >= 0 && t < bestT) {
            bestT = t;
            bestPlanet = null;
            bestShip = sh;
          }
        }
      }
      if (bestT < Infinity) {
        const hit = bestPlanet || bestShip;
        const hp = [
          p0[0] + (p1[0] - p0[0]) * bestT,
          p0[1] + (p1[1] - p0[1]) * bestT,
          p0[2] + (p1[2] - p0[2]) * bestT,
        ];
        s.state = 'stuck';
        s.target = hit;
        s.ox = hp[0] - hit.x;
        s.oy = hp[1] - hit.y;
        s.oz = hp[2] - hit.z;
        s.x = hp[0];
        s.y = hp[1];
        s.z = hp[2];
        s.fuse = s.fuseMax;
        s.vx = 0;
        s.vy = 0;
        s.vz = 0;
        if (ctx.onStickyAttach) ctx.onStickyAttach(s, hit, hp);
        continue;
      }
      s.x = p1[0];
      s.y = p1[1];
      s.z = p1[2];
    }
  }

  updateStickyShards(dt, ctx, planets, ships) {
    const shards = this.stickyShards;
    const floorY = Number.isFinite(ctx.floorY) ? ctx.floorY : null;
    for (let i = shards.length - 1; i >= 0; i--) {
      const sh = shards[i];
      sh.age += dt;
      sh.life -= dt;
      sh.spin += sh.spinRate * dt;
      if (sh.life <= 0) {
        shards[i] = shards[shards.length - 1];
        shards.pop();
        continue;
      }
      if (sh.drag > 0) {
        const k = Math.exp(-sh.drag * dt);
        sh.vx *= k;
        sh.vy *= k;
        sh.vz *= k;
      }
      if (sh.gravity) sh.vy -= sh.gravity * dt;
      const p0 = [sh.x, sh.y, sh.z];
      const p1 = [sh.x + sh.vx * dt, sh.y + sh.vy * dt, sh.z + sh.vz * dt];
      let bestT = Infinity;
      let bestPlanet = null;
      let bestShip = null;
      for (const p of planets) {
        const t = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + sh.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestPlanet = p;
          bestShip = null;
        }
      }
      if (ships) {
        for (const s of ships) {
          const t = segmentSphereT(p0, p1, s.x, s.y, s.z, s.boundR + sh.radius);
          if (t >= 0 && t < bestT) {
            bestT = t;
            bestPlanet = null;
            bestShip = s;
          }
        }
      }
      if (bestT < Infinity) {
        const hp = [
          p0[0] + (p1[0] - p0[0]) * bestT,
          p0[1] + (p1[1] - p0[1]) * bestT,
          p0[2] + (p1[2] - p0[2]) * bestT,
        ];
        const hit = bestPlanet || bestShip;
        sh.x = hp[0];
        sh.y = hp[1];
        sh.z = hp[2];
        if (ctx.onStickyShardHit) ctx.onStickyShardHit(sh, hit, hp);
        shards[i] = shards[shards.length - 1];
        shards.pop();
        continue;
      }
      if (floorY !== null && p1[1] <= floorY + 0.03) {
        shards[i] = shards[shards.length - 1];
        shards.pop();
        continue;
      }
      sh.x = p1[0];
      sh.y = p1[1];
      sh.z = p1[2];
    }
  }

  updateWatermelons(dt, ctx, planets, ships) {
    const melons = this.watermelons;
    const floorY = Number.isFinite(ctx.floorY) ? ctx.floorY : null;
    for (let i = melons.length - 1; i >= 0; i--) {
      const w = melons[i];
      w.age += dt;
      w.life -= dt;
      w.spin += w.spinRate * dt;
      if (w.life <= 0) {
        melons[i] = melons[melons.length - 1];
        melons.pop();
        continue;
      }
      const p0 = [w.x, w.y, w.z];
      const p1 = [w.x + w.vx * dt, w.y + w.vy * dt, w.z + w.vz * dt];

      // floor impact: splat on the ground (contact radius ~0.7 r)
      if (floorY !== null && w.vy < 0) {
        const prevBottom = p0[1] - w.radius * 0.7;
        const nextBottom = p1[1] - w.radius * 0.7;
        if (nextBottom <= floorY && prevBottom > floorY) {
          const k = prevBottom > nextBottom ? (prevBottom - floorY) / (prevBottom - nextBottom) : 0;
          const kk = Math.max(0, Math.min(1, k));
          const hp = [
            p0[0] + (p1[0] - p0[0]) * kk,
            floorY + w.radius * 0.25,
            p0[2] + (p1[2] - p0[2]) * kk,
          ];
          w.x = hp[0];
          w.y = hp[1];
          w.z = hp[2];
          if (ctx.onWatermelonSplat) ctx.onWatermelonSplat(w, hp, [w.dx, w.dy, w.dz]);
          melons[i] = melons[melons.length - 1];
          melons.pop();
          continue;
        }
      }

      // target collision: planets + spaceships
      let bestT = Infinity;
      let bestPlanet = null;
      let bestShip = null;
      for (const p of planets) {
        const t = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + w.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestPlanet = p;
          bestShip = null;
        }
      }
      if (ships) {
        for (const s of ships) {
          const t = segmentSphereT(p0, p1, s.x, s.y, s.z, s.boundR + w.radius);
          if (t >= 0 && t < bestT) {
            bestT = t;
            bestPlanet = null;
            bestShip = s;
          }
        }
      }

      if (bestT < Infinity) {
        const hp = [
          p0[0] + (p1[0] - p0[0]) * bestT,
          p0[1] + (p1[1] - p0[1]) * bestT,
          p0[2] + (p1[2] - p0[2]) * bestT,
        ];
        w.x = hp[0];
        w.y = hp[1];
        w.z = hp[2];
        if (bestPlanet) {
          if (ctx.onHitPlanet) ctx.onHitPlanet(w, bestPlanet, hp);
        } else if (ctx.onHitShip) {
          ctx.onHitShip(w, bestShip, hp);
        }
        if (ctx.onWatermelonSplat) ctx.onWatermelonSplat(w, hp, [w.dx, w.dy, w.dz]);
        melons[i] = melons[melons.length - 1];
        melons.pop();
        continue;
      }

      w.x = p1[0];
      w.y = p1[1];
      w.z = p1[2];
    }
  }

  updateComets(dt, ctx, planets, ships) {
    const comets = this.comets;
    for (let i = comets.length - 1; i >= 0; i--) {
      const c = comets[i];
      c.age += dt;
      c.life -= dt;

      // tail history: newest first, aged in seconds and pruned past trailLife
      // (identical bookkeeping to the ambient CometSystem so the renderer's
      // halo + ribbon-trail code draws both with the same model)
      for (let k = 0; k < c.trail.length; k++) c.trail[k].age += dt;
      while (c.trail.length > 0 && c.trail[c.trail.length - 1].age > c.trailLife) c.trail.pop();

      const p0 = [c.x, c.y, c.z];
      const p1 = [c.x + c.vx * dt, c.y + c.vy * dt, c.z + c.vz * dt];
      let bestT = Infinity;
      let bestPlanet = null;
      let bestShip = null;
      for (const p of planets) {
        const t = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + c.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestPlanet = p;
          bestShip = null;
        }
      }
      if (ships) {
        for (const s of ships) {
          const t = segmentSphereT(p0, p1, s.x, s.y, s.z, s.boundR + c.radius);
          if (t >= 0 && t < bestT) {
            bestT = t;
            bestPlanet = null;
            bestShip = s;
          }
        }
      }

      if (bestT < Infinity) {
        const hitPoint = [
          p0[0] + (p1[0] - p0[0]) * bestT,
          p0[1] + (p1[1] - p0[1]) * bestT,
          p0[2] + (p1[2] - p0[2]) * bestT,
        ];
        c.x = hitPoint[0];
        c.y = hitPoint[1];
        c.z = hitPoint[2];
        c.trail.unshift({ x: c.x, y: c.y, z: c.z, age: 0 });
        if (bestPlanet) {
          if (ctx.onHitPlanet) ctx.onHitPlanet(c, bestPlanet, hitPoint);
        } else if (ctx.onHitShip) {
          ctx.onHitShip(c, bestShip, hitPoint);
        }
        // one-shot projectile: consumed on the first target it touches
        comets[i] = comets[comets.length - 1];
        comets.pop();
        continue;
      }

      c.x = p1[0];
      c.y = p1[1];
      c.z = p1[2];
      c.trail.unshift({ x: c.x, y: c.y, z: c.z, age: 0 });
      if (c.trail.length > 160) c.trail.length = 160;

      if (c.life <= 0) {
        comets[i] = comets[comets.length - 1];
        comets.pop();
      }
    }
  }

  // Nearest planet/spaceship that this banana has not hit yet.
  nextBananaTarget(b, fromX, fromY, fromZ, planets, ships) {
    let best = null;
    let bestD = Infinity;
    const consider = (t) => {
      if (!t || b.hitTargets.indexOf(t) >= 0) return;
      const dx = t.x - fromX;
      const dy = t.y - fromY;
      const dz = t.z - fromZ;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    };
    for (const p of planets) consider(p);
    if (ships) for (const s of ships) consider(s);
    return best;
  }

  updateBananas(dt, ctx, planets, ships) {
    const bananas = this.bananas;
    for (let i = bananas.length - 1; i >= 0; i--) {
      const b = bananas[i];
      b.age += dt;
      b.life -= dt;
      b.spin += b.spinRate * dt;
      if (b.life <= 0) {
        bananas[i] = bananas[bananas.length - 1];
        bananas.pop();
        continue;
      }

      // After a bounce the banana aims directly at its chosen next target
      // (re-aiming every frame so moving spaceships are tracked). If that
      // target vanished, pick the nearest remaining unvisited one.
      if (b.target && planets.indexOf(b.target) < 0 && ships.indexOf(b.target) < 0) b.target = null;
      if (!b.target && b.bounces > 0) {
        b.target = this.nextBananaTarget(b, b.x, b.y, b.z, planets, ships);
      }
      if (b.target) {
        const tx = b.target.x - b.x;
        const ty = b.target.y - b.y;
        const tz = b.target.z - b.z;
        const tl = Math.hypot(tx, ty, tz) || 1;
        b.dx = tx / tl;
        b.dy = ty / tl;
        b.dz = tz / tl;
        b.vx = b.dx * b.speed;
        b.vy = b.dy * b.speed;
        b.vz = b.dz * b.speed;
      }

      const p0 = [b.x, b.y, b.z];
      const p1 = [b.x + b.vx * dt, b.y + b.vy * dt, b.z + b.vz * dt];
      let bestT = Infinity;
      let bestPlanet = null;
      let bestShip = null;
      const already = (t) => b.hitTargets.indexOf(t) >= 0;
      for (const p of planets) {
        if (already(p)) continue;
        const t = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + b.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestPlanet = p;
          bestShip = null;
        }
      }
      if (ships) {
        for (const s of ships) {
          if (already(s)) continue;
          const t = segmentSphereT(p0, p1, s.x, s.y, s.z, s.boundR + b.radius);
          if (t >= 0 && t < bestT) {
            bestT = t;
            bestPlanet = null;
            bestShip = s;
          }
        }
      }

      if (bestT < Infinity) {
        const hit = bestPlanet || bestShip;
        const hitPoint = [
          p0[0] + (p1[0] - p0[0]) * bestT,
          p0[1] + (p1[1] - p0[1]) * bestT,
          p0[2] + (p1[2] - p0[2]) * bestT,
        ];
        b.x = hitPoint[0];
        b.y = hitPoint[1];
        b.z = hitPoint[2];
        b.hitTargets.push(hit);
        b.bounces += 1;
        // One-hit kill via the normal hit callback (planet or spaceship).
        if (bestPlanet) {
          if (ctx.onHitPlanet) ctx.onHitPlanet(b, bestPlanet, hitPoint);
        } else if (ctx.onHitShip) {
          ctx.onHitShip(b, bestShip, hitPoint);
        }
        // "Boing" bounce event for every ricochet (including the final one).
        if (ctx.onBananaBounce) ctx.onBananaBounce(b, hit, hitPoint, b.bounces);

        if (b.bounces >= b.maxBounces) {
          // Deleted after the third bounce.
          if (ctx.onBananaExpire) ctx.onBananaExpire(b, hitPoint);
          bananas[i] = bananas[bananas.length - 1];
          bananas.pop();
          continue;
        }

        // Pick the next unvisited target (nearest to the bounce point) and
        // aim directly at it. The destroyed target is already gone from
        // `planets`/`ships` (or skipped via hitTargets in stub tests).
        const next = this.nextBananaTarget(b, hitPoint[0], hitPoint[1], hitPoint[2], planets, ships);
        if (next) {
          b.target = next;
          let tx = next.x - hitPoint[0];
          let ty = next.y - hitPoint[1];
          let tz = next.z - hitPoint[2];
          const tl = Math.hypot(tx, ty, tz) || 1;
          tx /= tl;
          ty /= tl;
          tz /= tl;
          b.dx = tx;
          b.dy = ty;
          b.dz = tz;
          // start just off the old surface heading straight at the next target
          b.x = hitPoint[0] + tx * 0.05;
          b.y = hitPoint[1] + ty * 0.05;
          b.z = hitPoint[2] + tz * 0.05;
          // each ricochet is a little faster and spins faster
          b.speed = Math.min(15, b.speed * 1.12);
          b.spinRate = Math.min(30, b.spinRate * 1.1);
        } else {
          // No targets left: bounce away off the surface and spin out.
          b.target = null;
          let nx = hitPoint[0] - hit.x;
          let ny = hitPoint[1] - hit.y;
          let nz = hitPoint[2] - hit.z;
          const nl = Math.hypot(nx, ny, nz) || 1;
          nx /= nl;
          ny /= nl;
          nz /= nl;
          const dot = b.dx * nx + b.dy * ny + b.dz * nz;
          let rx = b.dx - 2 * dot * nx;
          let ry = b.dy - 2 * dot * ny;
          let rz = b.dz - 2 * dot * nz;
          const rl = Math.hypot(rx, ry, rz) || 1;
          rx /= rl;
          ry /= rl;
          rz /= rl;
          b.dx = rx;
          b.dy = ry;
          b.dz = rz;
          b.x = hitPoint[0] + nx * 0.05;
          b.y = hitPoint[1] + ny * 0.05;
          b.z = hitPoint[2] + nz * 0.05;
        }
        b.vx = b.dx * b.speed;
        b.vy = b.dy * b.speed;
        b.vz = b.dz * b.speed;
        continue;
      }

      b.x = p1[0];
      b.y = p1[1];
      b.z = p1[2];
    }
  }

  updateBullets(dt, ctx, planets, powerups, ships) {
    const bullets = this.bullets;
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      const p0 = [b.x, b.y, b.z];
      if (b.kind === 'sinewavenator') {
        // Sinewavenator: advance forward and recompute the lateral sine offset
        // along the perpendicular weave axis (plus the exact wave velocity so
        // impact directions follow the curve).
        b.dist += b.speed * dt;
        const lateral = sinewavenatorOffset(b.dist, b.phase, b.amplitude, b.wavelength);
        const lateralVel = sinewavenatorLateralVelocity(b.dist, b.speed, b.phase, b.amplitude, b.wavelength);
        b.x = b.ox + b.dx * b.dist + b.ux * lateral;
        b.y = b.oy + b.dy * b.dist + b.uy * lateral;
        b.z = b.oz + b.dz * b.dist + b.uz * lateral;
        b.vx = b.dx * b.speed + b.ux * lateralVel;
        b.vy = b.dy * b.speed + b.uy * lateralVel;
        b.vz = b.dz * b.speed + b.uz * lateralVel;
      } else {
        if (b.drag > 0 || b.buoyancy) {
          // flame blobs: exponential slowdown so the jet loses reach + rises
          const k = Math.exp(-(b.drag || 0) * dt);
          b.vx *= k;
          b.vz *= k;
          b.vy = b.vy * k + (b.buoyancy || 0) * dt;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
      }
      b.life -= dt;
      let dead = b.life <= 0;

      if (!dead) {
        const p1 = [b.x, b.y, b.z];
        let bestT = Infinity;
        let bestPlanet = null;
        let bestPowerup = null;
        let bestShip = null;
        for (const p of planets) {
          const t = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + b.radius);
          if (t >= 0 && t < bestT) {
            bestT = t;
            bestPlanet = p;
            bestPowerup = null;
            bestShip = null;
          }
        }
        for (const u of powerups) {
          const t = segmentSphereT(p0, p1, u.x, u.y, u.z, (u.boundR || 0.13) + b.radius);
          if (t >= 0 && t < bestT) {
            bestT = t;
            bestPlanet = null;
            bestPowerup = u;
            bestShip = null;
          }
        }
        for (const s of ships) {
          const t = segmentSphereT(p0, p1, s.x, s.y, s.z, s.boundR + b.radius);
          if (t >= 0 && t < bestT) {
            bestT = t;
            bestPlanet = null;
            bestPowerup = null;
            bestShip = s;
          }
        }
        if (bestT < Infinity) {
          const hitPoint = [
            p0[0] + (p1[0] - p0[0]) * bestT,
            p0[1] + (p1[1] - p0[1]) * bestT,
            p0[2] + (p1[2] - p0[2]) * bestT,
          ];
          if (bestPlanet) {
            if (ctx.onHitPlanet) ctx.onHitPlanet(b, bestPlanet, hitPoint);
          } else if (bestPowerup) {
            if (ctx.onHitPowerup) ctx.onHitPowerup(b, bestPowerup, hitPoint);
          } else if (bestShip) {
            if (ctx.onHitShip) ctx.onHitShip(b, bestShip, hitPoint);
          }
          dead = true;
        }
      }

      if (dead) {
        bullets[i] = bullets[bullets.length - 1];
        bullets.pop();
      }
    }
  }

  updateMissiles(dt, ctx, planets, ships, roomMap) {
    const missiles = this.missiles;
    for (let i = missiles.length - 1; i >= 0; i--) {
      const m = missiles[i];
      m.age += dt;
      m.life -= dt;
      m.helixPhase += m.helixRate * dt;

      // (re)acquire a target if the previous one is gone (planets AND ships)
      if (!m.target || (planets.indexOf(m.target) < 0 && ships.indexOf(m.target) < 0)) {
        const next = nearestTarget(m.x, m.y, m.z, planets, ships);
        if (next !== m.target) {
          m.target = next;
          if (m.target) initMissileOrbit(m, this.rng);
        }
      }

      // guidance: swing onto a tilted orbit, spiral in with a helical bob,
      // then dive into the target; speed drops to orbitSpeed while circling
      if (m.target) {
        const tx = m.target.x - m.x;
        const ty = m.target.y - m.y;
        const tz = m.target.z - m.z;
        const dist = Math.hypot(tx, ty, tz) || 1;
        const gx = tx / dist;
        const gy = ty / dist;
        const gz = tz / dist;
        const want = missileDesiredHeading(m, dist, gx, gy, gz);

        // steer current heading toward the desired heading (limited turn rate)
        const dot = Math.max(-1, Math.min(1, m.dx * want[0] + m.dy * want[1] + m.dz * want[2]));
        const angle = Math.acos(dot);
        if (angle > 1e-4) {
          const k = Math.min(1, (m.turnRate * dt) / angle);
          const sx = m.dx + (want[0] - m.dx) * k;
          const sy = m.dy + (want[1] - m.dy) * k;
          const sz = m.dz + (want[2] - m.dz) * k;
          const sl = Math.hypot(sx, sy, sz) || 1;
          m.dx = sx / sl;
          m.dy = sy / sl;
          m.dz = sz / sl;
        }

        const diveR = targetRadius(m.target) + MISSILE_DIVE_MARGIN;
        const blendStart = m.spiralEntry + MISSILE_BLEND_DISTANCE;
        const inOrbitBand = dist < blendStart && dist > diveR;
        const targetSpeed = inOrbitBand ? m.orbitSpeed : m.maxSpeed;
        if (m.speed < targetSpeed) {
          m.speed = Math.min(targetSpeed, m.speed + m.accel * dt);
        } else if (m.speed > targetSpeed) {
          m.speed = Math.max(targetSpeed, m.speed - MISSILE_ORBIT_BRAKE * dt);
        }
      } else {
        // no target: fly straight and accelerate up to max speed
        m.speed = Math.min(m.maxSpeed, m.speed + m.accel * dt);
      }

      m.vx = m.dx * m.speed;
      m.vy = m.dy * m.speed;
      m.vz = m.dz * m.speed;

      const p0 = [m.x, m.y, m.z];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
      const p1 = [m.x, m.y, m.z];

      // Exhaust trail particles: twice as dense as before (one puff roughly
      // every 3.5 cm of travel, down to the 8 ms floor -> ~120-125 puffs/s per
      // missile). A single frame can span several intervals, so emit every puff
      // that came due and interpolate its position along this frame's segment.
      const trailInterval = Math.min(
        MISSILE_TRAIL_MAX_INTERVAL,
        Math.max(MISSILE_TRAIL_MIN_INTERVAL, MISSILE_TRAIL_SPACING / m.speed)
      );
      m.trailTimer -= dt;
      let trailGuard = 0;
      while (m.trailTimer <= 0 && trailGuard++ < 16) {
        const due = Math.min(dt, dt + m.trailTimer); // seconds after p0 the puff was due
        const frac = dt > 0 ? Math.max(0, Math.min(1, due / dt)) : 1;
        if (ctx.onTrail) {
          const back = 0.12;
          ctx.onTrail(
            'missile',
            p0[0] + (p1[0] - p0[0]) * frac - m.dx * back,
            p0[1] + (p1[1] - p0[1]) * frac - m.dy * back,
            p0[2] + (p1[2] - p0[2]) * frac - m.dz * back
          );
        }
        m.trailTimer += trailInterval;
      }

      let dead = false;
      let hitPlanet = null;
      let hitShip = null;
      let hitPoint = null;
      let bestT = Infinity;
      for (const p of planets) {
        const t = segmentSphereT(p0, p1, p.x, p.y, p.z, p.boundR + m.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          hitPlanet = p;
          hitShip = null;
        }
      }
      for (const s of ships) {
        const t = segmentSphereT(p0, p1, s.x, s.y, s.z, s.boundR + m.radius);
        if (t >= 0 && t < bestT) {
          bestT = t;
          hitPlanet = null;
          hitShip = s;
        }
      }
      if (bestT < Infinity) {
        hitPoint = [
          p0[0] + (p1[0] - p0[0]) * bestT,
          p0[1] + (p1[1] - p0[1]) * bestT,
          p0[2] + (p1[2] - p0[2]) * bestT,
        ];
        if (hitPlanet) {
          if (ctx.onHitPlanet) ctx.onHitPlanet(m, hitPlanet, hitPoint);
        } else if (hitShip) {
          if (ctx.onHitShip) ctx.onHitShip(m, hitShip, hitPoint);
        }
        dead = true;
      } else if (roomMap && typeof roomMap.collideSphere === 'function') {
        const pen = roomMap.collideSphere(m.x, m.y, m.z, m.radius);
        if (pen) {
          if (ctx.onMissileExpire) ctx.onMissileExpire(m, [m.x, m.y, m.z], 'wall');
          dead = true;
        }
      }
      if (!dead && m.life <= 0) {
        if (ctx.onMissileExpire) ctx.onMissileExpire(m, [m.x, m.y, m.z], 'timeout');
        dead = true;
      }

      if (dead) {
        missiles[i] = missiles[missiles.length - 1];
        missiles.pop();
      }
    }
  }

  // Tracer / missile body beams for the renderer's additive beam pass.
  getBeams() {
    const beams = [];
    for (const b of this.bullets) {
      // Flame blobs are drawn as animated fire sprites and paint droplets as
      // purple mist particles, not tracer beams.
      if (b.kind === 'flame' || b.kind === 'paint' || b.tracer <= 0 || b.width <= 0) continue;
      const sp = Math.hypot(b.vx, b.vy, b.vz) || 1;
      const k = b.tracer / sp;
      const p0 = [b.x, b.y, b.z];
      const p1 = [b.x - b.vx * k, b.y - b.vy * k, b.z - b.vz * k];
      if (b.kind === 'laser' || b.kind === 'quadlaser') {
        // Dual Lasers / Quad Laser: each laser bolt is a two-layer beam — a
        // wide coloured outer glow plus a narrow white-hot core (Dual Lasers:
        // red glow + white-hot pink core; Quad Laser: purple glow + purple-
        // white core), like the homing-missile body.
        const isQuad = b.kind === 'quadlaser';
        const core = isQuad ? QUAD_LASER_CORE_COLOR : DUAL_LASERS_CORE_COLOR;
        beams.push({ p0, p1, width: b.width, color: b.color });
        beams.push({
          p0,
          p1,
          width: isQuad ? QUAD_LASER_CORE_WIDTH : DUAL_LASERS_CORE_WIDTH,
          color: [core[0], core[1], core[2], 0.95],
        });
        continue;
      }
      beams.push({ p0, p1, width: b.width, color: b.color });
    }
    for (const m of this.missiles) {
      const len = 0.3;
      beams.push({
        p0: [m.x, m.y, m.z],
        p1: [m.x - m.dx * len, m.y - m.dy * len, m.z - m.dz * len],
        width: 0.055,
        color: [1.0, 0.42, 0.9, 0.9],
      });
      beams.push({
        p0: [m.x, m.y, m.z],
        p1: [m.x - m.dx * 0.2, m.y - m.dy * 0.2, m.z - m.dz * 0.2],
        width: 0.026,
        color: [1.0, 0.93, 1.0, 0.95],
      });
    }
    return beams;
  }
}
