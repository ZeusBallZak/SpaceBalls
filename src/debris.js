// Rigid-body debris for shattered planets and spaceships.
//
// Every destroyed planet breaks into organic Voronoi shards (fracture.js);
// spaceships break into chunky axis-aligned rectangular blocks cut from their
// own hull mesh (ship-fracture.js) - a blocky, less organic demolition. Both
// kinds of chunk share the same rigid-body physics:
//   * linear velocity (radial explosion burst + momentum from the shot)
//   * angular velocity (it tumbles in 3D, integrated as a quaternion)
//   * gravity, air drag, and a spherical collider
//   * collisions with the floor, with the mapped real room (RoomMap voxels:
//     floor, walls, tables, sofas ...), and with other chunks
// Chunks eventually shrink away and are removed.

import {
  m4mulChain,
  m4rotX,
  m4rotY,
  m4rotZ,
  quatFromMat4,
  quatIntegrate,
} from './math.js';
import { shipBasis } from './ships.js';
import { SHIP_PIECE_SCALE } from './ship-fracture.js';

// Spaceship demolition tuning: blocks are ~2-8 cm bricks, smaller than planet
// chunks, so they burst a little faster and tumble faster.
const SHIP_VEL_SCALE = 0.95;
const SHIP_SPIN_MIN = 3.5;
const SHIP_SPIN_MAX = 10.5;
const SHIP_LIFE_MIN = 3.4;
const SHIP_LIFE_MAX = 4.4;
const SHIP_INHERIT_VELOCITY = 0.55; // fraction of the ship's flight speed kept

const GRAVITY = -3.0; // gentler than 9.8 so the destruction reads well in MR
const FLOOR_RESTITUTION = 0.42;
const ROOM_RESTITUTION = 0.34;
const CHUNK_RESTITUTION = 0.22;
const FLOOR_FRICTION = 0.84;
const ROOM_FRICTION = 0.86;
const LINEAR_DRAG = 0.1;
const ANGULAR_DRAG = 0.28;
const FADE_TIME = 0.9;
const MAX_CHUNKS = 200;
const SUBSTEP = 0.0125;

export class DebrisSystem {
  constructor({ fractures, shipFractures = null, rng }) {
    this.fractures = fractures;
    this.shipFractures = shipFractures;
    this.rng = rng;
    this.chunks = [];
    this.burstCounter = 0;
  }

  clear() {
    this.chunks.length = 0;
  }

  // Break `planet` into chunks. `rayDir` is the shot direction (adds momentum
  // to the chunks in the direction the shot was travelling). `bobY` is the
  // planet's current bob offset so the pieces start exactly where the rendered
  // planet was. Returns the number of chunks created.
  shatter(planet, rayDir, { bobY = 0, palette = null, power = 1 } = {}) {
    const rng = this.rng;
    const pw = Math.max(0.1, power);
    const patterns =
      this.fractures && this.fractures.patterns ? this.fractures.patterns : this.fractures;
    if (!patterns || patterns.length === 0) return 0;

    const patternIndex = Math.min(patterns.length - 1, (rng.next() * patterns.length) | 0);
    const pattern = patterns[patternIndex];

    // Planet model rotation R = Rx(tiltX) * Rz(tiltZ) * Ry(spin) (matches the
    // renderer's planetModel), so the surface pattern stays aligned at spawn.
    const R = m4mulChain(m4rotX(planet.tiltX), m4rotZ(planet.tiltZ), m4rotY(planet.spin));
    const q0 = quatFromMat4(R);

    const radius = planet.radius;
    const velScale = Math.min(1.3, Math.max(0.85, Math.sqrt(0.15 / radius)));
    const px = planet.x;
    const py = planet.y + bobY;
    const pz = planet.z;
    const dir = rayDir || [0, 0, -1];
    const burstId = ++this.burstCounter;
    let added = 0;

    for (let i = 0; i < pattern.chunks.length; i++) {
      const def = pattern.chunks[i];
      const c = def.centroid;
      // chunk centroid offset in world space: R * (centroid * radius)
      const ox = (R[0] * c[0] + R[4] * c[1] + R[8] * c[2]) * radius;
      const oy = (R[1] * c[0] + R[5] * c[1] + R[9] * c[2]) * radius;
      const oz = (R[2] * c[0] + R[6] * c[1] + R[10] * c[2]) * radius;
      const ol = Math.hypot(ox, oy, oz) || 1;
      const rx = ox / ol;
      const ry = oy / ol;
      const rz = oz / ol;

      const outSpeed = rng.range(0.55, 1.45) * velScale * pw;
      const shotSpeed = rng.range(0.35, 1.05) * velScale * pw;
      const jx = rng.range(-0.32, 0.32) * velScale * pw;
      const jy = rng.range(-0.15, 0.4) * velScale * pw;
      const jz = rng.range(-0.32, 0.32) * velScale * pw;

      // random spin axis
      let ax = rng.range(-1, 1);
      let ay = rng.range(-1, 1);
      let az = rng.range(-1, 1);
      const al = Math.hypot(ax, ay, az) || 1;
      const spin = rng.range(2.5, 8.0) * velScale * pw;
      ax = (ax / al) * spin;
      ay = (ay / al) * spin;
      az = (az / al) * spin;

      this.chunks.push({
        kind: 'planet',
        pattern: patternIndex,
        chunk: i,
        x: px + ox,
        y: py + oy,
        z: pz + oz,
        vx: rx * outSpeed + dir[0] * shotSpeed + jx,
        vy: ry * outSpeed + dir[1] * shotSpeed + jy,
        vz: rz * outSpeed + dir[2] * shotSpeed + jz,
        q: q0.slice(),
        wx: ax,
        wy: ay,
        wz: az,
        baseSize: radius,
        size: radius,
        radius: def.radius * radius * 0.9,
        mass: Math.max(def.volume, 1e-3),
        age: 0,
        maxLife: rng.range(4.0, 5.0),
        fade: 1,
        burstId,
        resting: false,
        lastImpact: -1,
        type: planet.type,
        seed: planet.seed,
        palette,
        // data-driven planet look (surface pattern family + glow strength) so
        // debris chunks keep the exact same surface / interior shader look.
        // NB: `pattern` above is the fracture pattern index, so the shader
        // look uses its own `lookPattern` field.
        lookPattern: planet.pattern || 0,
        glow: planet.glow ?? 0.15,
      });
      added++;
    }

    if (this.chunks.length > MAX_CHUNKS) {
      this.chunks.splice(0, this.chunks.length - MAX_CHUNKS);
    }
    return added;
  }

  // Break `ship` into blocky rigid-body debris: one axis-aligned rectangular
  // block per chunk of its blocky demolition pattern (ship-fracture.js). The
  // blocks start exactly where the hull was (orientation = the ship basis), get
  // outward burst + shot momentum + a fraction of the ship's flight velocity,
  // and tumble under the same physics as planet debris. Returns the number of
  // blocks created.
  shatterShip(ship, rayDir, { power = 1 } = {}) {
    const rng = this.rng;
    const pw = Math.max(0.1, power);
    const patterns =
      this.shipFractures && this.shipFractures.patterns
        ? this.shipFractures.patterns
        : this.shipFractures;
    if (!patterns || patterns.length === 0) return 0;

    const patternIndex = Number.isInteger(ship.type) && ship.type >= 0 && ship.type < patterns.length
      ? ship.type
      : Math.min(patterns.length - 1, (rng.next() * patterns.length) | 0);
    const pattern = patterns[patternIndex];
    if (!pattern || !pattern.chunks || pattern.chunks.length === 0) return 0;

    // Ship orientation: T(ship.x, ship.y, ship.z) * basis(right, up, back).
    const b = shipBasis(ship);
    const R = new Float32Array([
      b.rx, b.ry, b.rz, 0,
      b.ux, b.uy, b.uz, 0,
      b.bx, b.by, b.bz, 0,
      0, 0, 0, 1,
    ]);
    const q0 = quatFromMat4(R);

    const dir = rayDir || [0, 0, -1];
    const hx = ship.fx !== undefined ? ship.fx : ship.dx || 0;
    const hy = ship.fy !== undefined ? ship.fy : ship.dy || 0;
    const hz = ship.fz !== undefined ? ship.fz : ship.dz || 0;
    const flightSpeed = (Number.isFinite(ship.speed) ? ship.speed : 0) * SHIP_INHERIT_VELOCITY;
    const inheritedVx = hx * flightSpeed;
    const inheritedVy = hy * flightSpeed;
    const inheritedVz = hz * flightSpeed;

    const px = ship.x;
    const py = ship.y;
    const pz = ship.z;
    const palette = ship.def && ship.def.palette ? ship.def.palette : null;
    const burstId = ++this.burstCounter;
    let added = 0;

    for (let i = 0; i < pattern.chunks.length; i++) {
      const def = pattern.chunks[i];
      const c = def.centroid;
      // Block centroid in world space: ship position + basis * local centroid.
      const ox = b.rx * c[0] + b.ux * c[1] + b.bx * c[2];
      const oy = b.ry * c[0] + b.uy * c[1] + b.by * c[2];
      const oz = b.rz * c[0] + b.uz * c[1] + b.bz * c[2];
      const ol = Math.hypot(ox, oy, oz);
      let rx, ry, rz;
      if (ol > 1e-6) {
        rx = ox / ol;
        ry = oy / ol;
        rz = oz / ol;
      } else {
        // block centred on the ship origin: pick a random burst direction
        const zc = rng.range(-1, 1);
        const a = rng.range(0, Math.PI * 2);
        const rr = Math.sqrt(Math.max(0, 1 - zc * zc));
        rx = rr * Math.cos(a);
        ry = zc;
        rz = rr * Math.sin(a);
      }

      const outSpeed = rng.range(0.5, 1.35) * SHIP_VEL_SCALE * pw;
      const shotSpeed = rng.range(0.3, 0.95) * SHIP_VEL_SCALE * pw;
      const jx = rng.range(-0.28, 0.28) * SHIP_VEL_SCALE * pw;
      const jy = rng.range(-0.14, 0.34) * SHIP_VEL_SCALE * pw;
      const jz = rng.range(-0.28, 0.28) * SHIP_VEL_SCALE * pw;

      // random tumble axis (smaller blocks spin faster than planet chunks)
      let ax = rng.range(-1, 1);
      let ay = rng.range(-1, 1);
      let az = rng.range(-1, 1);
      const al = Math.hypot(ax, ay, az) || 1;
      const spin = rng.range(SHIP_SPIN_MIN, SHIP_SPIN_MAX) * pw;
      ax = (ax / al) * spin;
      ay = (ay / al) * spin;
      az = (az / al) * spin;

      this.chunks.push({
        kind: 'ship',
        pattern: patternIndex,
        chunk: i,
        x: px + ox,
        y: py + oy,
        z: pz + oz,
        vx: rx * outSpeed + dir[0] * shotSpeed + jx + inheritedVx,
        vy: ry * outSpeed + dir[1] * shotSpeed + jy + inheritedVy,
        vz: rz * outSpeed + dir[2] * shotSpeed + jz + inheritedVz,
        q: q0.slice(),
        wx: ax,
        wy: ay,
        wz: az,
        // Block geometry is stored in metres relative to its centroid, so
        // size is a pure fade/shrink multiplier (same role as the planet
        // radius on planet chunks). Spaceship physics pieces are spawned at
        // 50% of the pattern's block size (SHIP_PIECE_SCALE): the renderer
        // scales the block by `size` (0.5 -> 0.5*0.25..0.5 while fading), the
        // collider radius is halved, and mass scales with the volume (0.5^3).
        baseSize: SHIP_PIECE_SCALE,
        size: SHIP_PIECE_SCALE,
        radius: def.radius * SHIP_PIECE_SCALE,
        mass: Math.max(def.volume * SHIP_PIECE_SCALE * SHIP_PIECE_SCALE * SHIP_PIECE_SCALE, 1e-5),
        age: 0,
        maxLife: rng.range(SHIP_LIFE_MIN, SHIP_LIFE_MAX),
        fade: 1,
        burstId,
        resting: false,
        lastImpact: -1,
        type: ship.type,
        seed: 0,
        color: def.color,
        glow: def.glow || 0,
        palette: palette || [def.color],
      });
      added++;
    }

    if (this.chunks.length > MAX_CHUNKS) {
      this.chunks.splice(0, this.chunks.length - MAX_CHUNKS);
    }
    return added;
  }

  update(dt, ctx = {}) {
    const chunks = this.chunks;
    if (chunks.length === 0) return;

    const floorY = Number.isFinite(ctx.floorY) ? ctx.floorY : 0;
    const roomMap = ctx.roomMap || null;
    const onImpact = ctx.onImpact || null;

    const sub = Math.max(1, Math.min(5, Math.ceil(dt / SUBSTEP)));
    const h = dt / sub;
    for (let s = 0; s < sub; s++) {
      this.step(h, floorY, roomMap, onImpact);
    }

    // Age, shrink away at the end of life, cull.
    for (let i = chunks.length - 1; i >= 0; i--) {
      const c = chunks[i];
      c.age += dt;
      const fadeStart = c.maxLife - FADE_TIME;
      if (c.age > fadeStart) {
        const k = Math.max(0, (c.maxLife - c.age) / FADE_TIME);
        c.fade = k;
        c.size = c.baseSize * (0.25 + 0.75 * k) * k;
      }
      if (c.age >= c.maxLife || c.y < floorY - 3) chunks.splice(i, 1);
    }
  }

  reportImpact(c, speed, onImpact) {
    if (!onImpact || speed < 0.5) return;
    if (c.lastImpact >= 0 && c.age - c.lastImpact < 0.12) return;
    c.lastImpact = c.age;
    onImpact(c.x, c.y, c.z, c.palette, Math.min(1, speed / 2.5));
  }

  step(h, floorY, roomMap, onImpact) {
    const chunks = this.chunks;
    const drag = Math.exp(-LINEAR_DRAG * h);
    const adrag = Math.exp(-ANGULAR_DRAG * h);

    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      if (c.resting) continue;

      // integrate linear motion
      c.vy += GRAVITY * h;
      c.vx *= drag;
      c.vy *= drag;
      c.vz *= drag;
      c.x += c.vx * h;
      c.y += c.vy * h;
      c.z += c.vz * h;

      // integrate orientation
      c.q = quatIntegrate(c.q, [c.wx, c.wy, c.wz], h);
      c.wx *= adrag;
      c.wy *= adrag;
      c.wz *= adrag;

      const r = c.radius * (0.3 + 0.7 * c.fade);
      let contactGround = false;
      let contactUp = false;

      // ---- floor plane (always present, even if the floor was never mapped)
      if (c.y - r < floorY) {
        c.y = floorY + r;
        if (c.vy < 0) {
          const speed = -c.vy;
          this.reportImpact(c, speed, onImpact);
          c.vy = speed > 0.12 ? speed * FLOOR_RESTITUTION : 0;
        }
        c.vx *= FLOOR_FRICTION;
        c.vz *= FLOOR_FRICTION;
        c.wx *= 0.82;
        c.wy *= 0.82;
        c.wz *= 0.82;
        contactGround = true;
      }

      // ---- mapped room geometry (real floor, walls, furniture)
      if (roomMap && typeof roomMap.collideSphere === 'function') {
        for (let iter = 0; iter < 3; iter++) {
          const hit = roomMap.collideSphere(c.x, c.y, c.z, r);
          if (!hit) break;
          c.x += hit.nx * hit.depth;
          c.y += hit.ny * hit.depth;
          c.z += hit.nz * hit.depth;

          const vn = c.vx * hit.nx + c.vy * hit.ny + c.vz * hit.nz;
          if (vn < 0) {
            const speed = -vn;
            this.reportImpact(c, speed, onImpact);
            const j = -(1 + ROOM_RESTITUTION) * vn;
            c.vx += j * hit.nx;
            c.vy += j * hit.ny;
            c.vz += j * hit.nz;
            // friction applied to the tangential component
            const nvn = c.vx * hit.nx + c.vy * hit.ny + c.vz * hit.nz;
            const k = ROOM_FRICTION;
            c.vx = c.vx * k + hit.nx * nvn * (1 - k);
            c.vy = c.vy * k + hit.ny * nvn * (1 - k);
            c.vz = c.vz * k + hit.nz * nvn * (1 - k);
            c.wx *= 0.84;
            c.wy *= 0.84;
            c.wz *= 0.84;
          }
          if (hit.ny > 0.7) contactUp = true;
        }
      }

      // ---- settle on horizontal support
      if (contactGround || contactUp) {
        const v2 = c.vx * c.vx + c.vy * c.vy + c.vz * c.vz;
        const w2 = c.wx * c.wx + c.wy * c.wy + c.wz * c.wz;
        if (v2 < 0.012 && w2 < 0.12) {
          c.vx = 0;
          c.vy = 0;
          c.vz = 0;
          c.wx = 0;
          c.wy = 0;
          c.wz = 0;
          c.resting = true;
        }
      }
    }

    this.collideChunks();
  }

  collideChunks() {
    const chunks = this.chunks;
    const n = chunks.length;
    for (let i = 0; i < n; i++) {
      const a = chunks[i];
      const ra = a.radius * (0.3 + 0.7 * a.fade);
      for (let j = i + 1; j < n; j++) {
        const b = chunks[j];
        if (a.resting && b.resting) continue;
        const rb = b.radius * (0.3 + 0.7 * b.fade);
        const sum = ra + rb;
        const dx = b.x - a.x;
        if (dx >= sum || dx <= -sum) continue;
        const dy = b.y - a.y;
        if (dy >= sum || dy <= -sum) continue;
        const dz = b.z - a.z;
        if (dz >= sum || dz <= -sum) continue;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= sum * sum) continue;

        const d = Math.sqrt(d2);
        let nx, ny, nz;
        if (d > 1e-6) {
          nx = dx / d;
          ny = dy / d;
          nz = dz / d;
        } else {
          nx = 0;
          ny = 1;
          nz = 0;
        }
        const overlap = sum - d;

        let wa, wb;
        if (a.resting) {
          wa = 0;
          wb = 0.6; // resting chunks act almost static
        } else if (b.resting) {
          wa = 0.6;
          wb = 0;
        } else {
          const total = a.mass + b.mass;
          wa = b.mass / total;
          wb = a.mass / total;
        }

        a.x -= nx * overlap * wa;
        a.y -= ny * overlap * wa;
        a.z -= nz * overlap * wa;
        b.x += nx * overlap * wb;
        b.y += ny * overlap * wb;
        b.z += nz * overlap * wb;

        if (a.resting && b.resting) continue;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const rvz = b.vz - a.vz;
        const vn = rvx * nx + rvy * ny + rvz * nz;
        if (vn < 0) {
          const invA = a.resting ? 0 : 1 / a.mass;
          const invB = b.resting ? 0 : 1 / b.mass;
          const invSum = invA + invB;
          if (invSum > 0) {
            const jimp = (-(1 + CHUNK_RESTITUTION) * vn) / invSum;
            if (!a.resting) {
              a.vx -= jimp * nx * invA;
              a.vy -= jimp * ny * invA;
              a.vz -= jimp * nz * invA;
            }
            if (!b.resting) {
              b.vx += jimp * nx * invB;
              b.vy += jimp * ny * invB;
              b.vz += jimp * nz * invB;
            }
          }
        }
      }
    }
  }
}
