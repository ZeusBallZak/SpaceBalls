// Ambient flying comets: glowing-headed, long-tailed icy bodies that streak
// across the room as pure scenery.
//
// Comets are NOT gameplay entities: they live outside `Game` (never in the
// planets / ships / powerups arrays) and nothing in the shooting or collision
// code knows they exist. Blaster shots, shotgun pellets, machine-gun rounds,
// homing missiles and the annihilator all pass straight through them - comets
// cannot be shot, damaged, collected or exploded. They are drawn with the
// additive trail ribbon + glow shaders (depth-tested, so real walls still
// occlude them through the depth pre-pass).

import { createRng } from './rng.js';

export const COMET_FIRST_DELAY = 2.6; // seconds before the first comet appears
export const COMET_INTERVAL_MIN = 6.5; // seconds between comet spawns
export const COMET_INTERVAL_MAX = 13.0;
export const MAX_COMETS = 2;
export const COMET_SPEED_MIN = 0.85; // m/s
export const COMET_SPEED_MAX = 1.45;
export const COMET_TRAIL_LIFE = 0.95; // seconds of tail history kept
export const COMET_TRAIL_WIDTH = 0.115; // full ribbon width at the tail end (m)
export const COMET_HALF_PATH = 3.0; // half length of the crossing path (m)
export const COMET_HEAD_CLEARANCE = 0.8; // a comet never flies closer than this to the viewer (m)
export const COMET_MAP_CLEARANCE = 0.3; // required RoomMap free-air clearance at the crossing point (m)

// Icy / warm comet palettes (head + tail colour; the shader adds the white-hot
// core and the renderer adds the soft halo around the head).
export const COMET_COLORS = [
  [0.62, 0.86, 1.0], // icy blue
  [1.0, 0.84, 0.55], // golden
  [0.82, 0.68, 1.0], // violet-white
  [0.62, 1.0, 0.86], // mint
];

// Closest distance from a point to an infinite line (p + t * d, |d| = 1).
function pointLineDistance(px, py, pz, ox, oy, oz, dx, dy, dz) {
  const vx = px - ox;
  const vy = py - oy;
  const vz = pz - oz;
  const t = vx * dx + vy * dy + vz * dz;
  return Math.hypot(vx - dx * t, vy - dy * t, vz - dz * t);
}

export class CometSystem {
  constructor({ rng = createRng(0xc0e7e7) } = {}) {
    this.rng = rng;
    this.comets = [];
    this.spawnTimer = COMET_FIRST_DELAY;
    this.seq = 0;
    this.spawned = 0;
  }

  reset() {
    this.comets.length = 0;
    this.spawnTimer = COMET_FIRST_DELAY;
    this.seq = 0;
    this.spawned = 0;
  }

  clear() {
    this.comets.length = 0;
  }

  // Default crossing region around the viewer when no explicit bounds are
  // passed (XR fallback): a box in front of / around the head, above the floor.
  defaultBounds(ctx) {
    const h = ctx.headPos || [0, 1.6, 0];
    const fy = Number.isFinite(ctx.floorY) ? ctx.floorY : 0;
    return {
      minX: h[0] - 1.25,
      maxX: h[0] + 1.25,
      minY: fy + 0.7,
      maxY: fy + 2.15,
      minZ: h[2] - 1.9,
      maxZ: h[2] + 0.6,
    };
  }

  // Spawns one comet crossing the region. Returns true if one was created.
  spawn(ctx = {}) {
    if (this.comets.length >= MAX_COMETS) return false;
    const rng = this.rng;
    const b = ctx.bounds || this.defaultBounds(ctx);
    const head = ctx.headPos || [0, 1.6, 0];
    const roomMap = ctx.roomMap && typeof ctx.roomMap.isFree === 'function' ? ctx.roomMap : null;

    for (let attempt = 0; attempt < 28; attempt++) {
      const tx = rng.range(b.minX, b.maxX);
      const ty = rng.range(b.minY, b.maxY);
      const tz = rng.range(b.minZ, b.maxZ);

      // random mostly-horizontal direction with a gentle climb / dive
      const az = rng.range(0, Math.PI * 2);
      const elev = rng.range(-0.26, 0.34);
      const ce = Math.cos(elev);
      const dx = ce * Math.cos(az);
      const dy = Math.sin(elev);
      const dz = ce * Math.sin(az);

      // never fly through the viewer's face
      const headDist = pointLineDistance(head[0], head[1], head[2], tx, ty, tz, dx, dy, dz);
      if (headDist < COMET_HEAD_CLEARANCE) continue;

      // in a depth-mapped room prefer crossing points in observed free air;
      // late attempts fall back to the plain bounds so sparse scans still get
      // comets (occlusion hides them behind real walls anyway)
      if (roomMap && attempt < 18 && roomMap.freeCount > 60) {
        if (!roomMap.isFree(tx, ty, tz, COMET_MAP_CLEARANCE)) continue;
      }

      const half = COMET_HALF_PATH * rng.range(0.85, 1.2);
      const speed = rng.range(COMET_SPEED_MIN, COMET_SPEED_MAX);
      const totalLen = half * 2;
      const color = COMET_COLORS[rng.int(0, COMET_COLORS.length - 1)];
      const cx = tx - dx * half;
      const cy = ty - dy * half;
      const cz = tz - dz * half;

      const comet = {
        id: ++this.seq,
        x: cx,
        y: cy,
        z: cz,
        dx,
        dy,
        dz,
        vx: dx * speed,
        vy: dy * speed,
        vz: dz * speed,
        speed,
        age: 0,
        life: totalLen / speed,
        travelled: 0,
        totalLen,
        // crossing point (path midpoint) - handy for tests / debugging
        targetX: tx,
        targetY: ty,
        targetZ: tz,
        color: [color[0], color[1], color[2]],
        width: COMET_TRAIL_WIDTH * rng.range(0.85, 1.25),
        trailLife: COMET_TRAIL_LIFE,
        trail: [{ x: cx, y: cy, z: cz, age: 0 }],
        sparkleTimer: 0,
        seed: rng.range(0, 50),
      };
      this.comets.push(comet);
      this.spawned++;
      return true;
    }
    return false;
  }

  update(dt, ctx = {}) {
    const rng = this.rng;
    const effects = ctx.effects || null;

    // ---- spawn timer
    this.spawnTimer -= dt;
    if (this.comets.length >= MAX_COMETS) {
      if (this.spawnTimer < 0) this.spawnTimer = 0; // wait for a free slot
    } else if (this.spawnTimer <= 0) {
      if (this.spawn(ctx)) {
        this.spawnTimer = rng.range(COMET_INTERVAL_MIN, COMET_INTERVAL_MAX);
      } else {
        this.spawnTimer = 0.8; // try again shortly
      }
    }

    // ---- move, record the glowing tail history, shed sparkles, cull
    for (let i = this.comets.length - 1; i >= 0; i--) {
      const c = this.comets[i];
      c.age += dt;
      c.travelled += c.speed * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;

      // tail history: newest first, aged in seconds and pruned past trailLife
      for (let k = 0; k < c.trail.length; k++) c.trail[k].age += dt;
      while (c.trail.length > 0 && c.trail[c.trail.length - 1].age > c.trailLife) c.trail.pop();
      c.trail.unshift({ x: c.x, y: c.y, z: c.z, age: 0 });
      if (c.trail.length > 160) c.trail.length = 160;

      // glowing sparkles shed along the tail
      c.sparkleTimer -= dt;
      if (c.sparkleTimer <= 0) {
        c.sparkleTimer = 0.035 + rng.range(0, 0.025);
        if (effects && typeof effects.addParticle === 'function') {
          const tailLen = c.speed * c.trailLife;
          const back = rng.range(0.02, 0.95) * tailLen;
          const life = 0.35 + rng.range(0, 0.45);
          const white = rng.range(0.35, 0.8);
          effects.addParticle({
            x: c.x - c.dx * back + rng.range(-0.035, 0.035),
            y: c.y - c.dy * back + rng.range(-0.035, 0.035),
            z: c.z - c.dz * back + rng.range(-0.035, 0.035),
            vx: c.vx * 0.25 + rng.range(-0.06, 0.06),
            vy: c.vy * 0.25 + rng.range(-0.05, 0.05),
            vz: c.vz * 0.25 + rng.range(-0.06, 0.06),
            size: rng.range(0.014, 0.034) * (0.7 + 0.5 * (1 - back / Math.max(tailLen, 1e-3))),
            r: c.color[0] * (1 - white) + white,
            g: c.color[1] * (1 - white) + white,
            b: c.color[2] * (1 - white) + white,
            a: 0.9,
            life,
            maxLife: life,
            drag: 0.8,
            gravity: 0,
          });
        }
      }

      if (c.travelled >= c.totalLen || c.age >= c.life) {
        this.comets.splice(i, 1);
      }
    }
  }
}
