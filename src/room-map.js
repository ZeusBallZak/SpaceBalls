// RoomMap turns raw depth frames into a coarse voxel model of the room.
//
// Each voxel is either:
//   0 = unknown (never observed)
//   1 = free (a depth ray travelled through it)
//   2 = occupied (a depth sample landed in it)
//
// Positions are in WebXR reference-space metres. The grid is centred on the
// session origin, with a vertical range relative to the floor.

import { m4invert } from './math.js';

export class RoomMap {
  constructor({ floorY = 0 } = {}) {
    this.voxel = 0.08;
    this.half = 4.0;
    this.ox = -this.half;
    this.oz = -this.half;
    const minRel = -0.2;
    const maxRel = 3.0;
    this.oy = floorY + minRel;
    this.floorY = floorY;
    this.nx = Math.round((this.half * 2) / this.voxel); // 100
    this.nz = this.nx;
    this.ny = Math.round((maxRel - minRel) / this.voxel); // 40
    this.state = new Uint8Array(this.nx * this.ny * this.nz);
    this.freeCount = 0;
    this.occupiedCount = 0;
    this.frames = 0;
  }

  // Free volume in cubic metres.
  get freeVolume() {
    return this.freeCount * this.voxel * this.voxel * this.voxel;
  }

  // Accumulate depth samples from one XRView.
  // `readRaw(index)` returns the raw depth value for a depth pixel.
  addDepthFrame(view, info, readRaw) {
    const voxel = this.voxel;
    const ox = this.ox;
    const oy = this.oy;
    const oz = this.oz;
    const nx = this.nx;
    const ny = this.ny;
    const nz = this.nz;
    const state = this.state;

    const dw = info.width | 0;
    const dh = info.height | 0;
    if (dw < 1 || dh < 1) return;

    const uvM = info.normDepthBufferFromNormView.matrix;
    const rawToM = info.rawValueToMeters;
    if (!(rawToM > 0)) return;

    const invProj = m4invert(view.projectionMatrix);
    const vm = view.transform.matrix;
    const camX = vm[12];
    const camY = vm[13];
    const camZ = vm[14];

    const GSX = 46;
    const GSY = 34;
    const step = 0.085;
    let freeCount = this.freeCount;
    let occupiedCount = this.occupiedCount;

    for (let gy = 0; gy < GSY; gy++) {
      const viewV = (gy + 0.5) / GSY;
      for (let gx = 0; gx < GSX; gx++) {
        const viewU = (gx + 0.5) / GSX;

        // map normalized view coords -> depth buffer coords
        const du = uvM[0] * viewU + uvM[4] * viewV + uvM[12];
        const dv = uvM[1] * viewU + uvM[5] * viewV + uvM[13];
        if (du < 0 || du >= 1 || dv < 0 || dv >= 1) continue;

        const col = (du * dw) | 0;
        const row = (dv * dh) | 0;
        const raw = readRaw(row * dw + col);
        const dist = raw * rawToM;
        if (!(dist > 0.12) || dist > 6.5) continue;

        // unproject far-plane point through the colour view projection
        const nxdc = viewU * 2 - 1;
        const nydc = 1 - viewV * 2;
        const qx = invProj[0] * nxdc + invProj[4] * nydc + invProj[8] + invProj[12];
        const qy = invProj[1] * nxdc + invProj[5] * nydc + invProj[9] + invProj[13];
        const qz = invProj[2] * nxdc + invProj[6] * nydc + invProj[10] + invProj[14];
        const qw = invProj[3] * nxdc + invProj[7] * nydc + invProj[11] + invProj[15];
        if (Math.abs(qw) < 1e-6) continue;
        const dx = qx / qw;
        const dy = qy / qw;
        const dz = qz / qw;
        if (dz > -1e-4) continue;

        // depth is measured along the camera's forward axis
        const t = dist / -dz;
        const px = dx * t;
        const py = dy * t;
        const pz = dz * t;

        const wx = vm[0] * px + vm[4] * py + vm[8] * pz + vm[12];
        const wy = vm[1] * px + vm[5] * py + vm[9] * pz + vm[13];
        const wz = vm[2] * px + vm[6] * py + vm[10] * pz + vm[14];

        const rdx = wx - camX;
        const rdy = wy - camY;
        const rdz = wz - camZ;
        const rlen = Math.hypot(rdx, rdy, rdz);
        if (rlen < 0.22) continue;

        // march from the camera to just before the surface, marking free space
        const stop = rlen - 0.13;
        const ux = rdx / rlen;
        const uy = rdy / rlen;
        const uz = rdz / rlen;
        let steps = 0;
        for (let s = 0.3; s < stop && steps < 80; s += step, steps++) {
          const fx = (camX + ux * s - ox) / voxel;
          if (fx < 0 || fx >= nx) continue;
          const fy = (camY + uy * s - oy) / voxel;
          if (fy < 0 || fy >= ny) continue;
          const fz = (camZ + uz * s - oz) / voxel;
          if (fz < 0 || fz >= nz) continue;
          const idx = (fx | 0) + nx * ((fy | 0) + ny * (fz | 0));
          if (state[idx] === 0) {
            state[idx] = 1;
            freeCount++;
          }
        }

        // mark the surface voxel as occupied
        const sx = (wx - ox) / voxel;
        const sy = (wy - oy) / voxel;
        const sz = (wz - oz) / voxel;
        if (sx >= 0 && sx < nx && sy >= 0 && sy < ny && sz >= 0 && sz < nz) {
          const idx = (sx | 0) + nx * ((sy | 0) + ny * (sz | 0));
          if (state[idx] !== 2) {
            if (state[idx] === 1) freeCount--;
            state[idx] = 2;
            occupiedCount++;
          }
        }
      }
    }

    this.freeCount = freeCount;
    this.occupiedCount = occupiedCount;
    this.frames++;
  }

  // True when every voxel overlapping the point's clearance box is observed
  // free space. Conservative and fast.
  isFree(x, y, z, clearance) {
    const v = this.voxel;
    const ix0 = Math.floor((x - clearance - this.ox) / v);
    const ix1 = Math.floor((x + clearance - this.ox) / v);
    const iy0 = Math.floor((y - clearance - this.oy) / v);
    const iy1 = Math.floor((y + clearance - this.oy) / v);
    const iz0 = Math.floor((z - clearance - this.oz) / v);
    const iz1 = Math.floor((z + clearance - this.oz) / v);
    if (ix0 < 0 || iy0 < 0 || iz0 < 0) return false;
    if (ix1 >= this.nx || iy1 >= this.ny || iz1 >= this.nz) return false;
    const nx = this.nx;
    const ny = this.ny;
    const state = this.state;
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let iy = iy0; iy <= iy1; iy++) {
        let idx = nx * (iy + ny * iz) + ix0;
        for (let ix = ix0; ix <= ix1; ix++, idx++) {
          if (state[idx] !== 1) return false;
        }
      }
    }
    return true;
  }

  // Relaxed "observed air" test for stars near the real floor: the point's own
  // voxel must be observed free and NO occupied voxel may lie within the
  // clearance box, but other voxels in the box may still be unknown (unscanned
  // gaps). The strict isFree() above requires every voxel of the clearance box
  // to be observed free, which rejects almost everything in the lower band
  // right above the floor during an early / partial depth scan (rays stop just
  // short of the floor and free voxels near it are sparse) - making the star
  // field's floor sit 50-100 cm above the actual floor. isAir keeps stars out
  // of walls / furniture (occupied voxels) and out of unscanned space (own
  // voxel must be free) while letting the lower star rows fill down to the
  // real floor.
  isAir(x, y, z, clearance) {
    const v = this.voxel;
    const nx = this.nx;
    const ny = this.ny;
    const nz = this.nz;
    const state = this.state;
    const ix = Math.floor((x - this.ox) / v);
    const iy = Math.floor((y - this.oy) / v);
    const iz = Math.floor((z - this.oz) / v);
    if (ix < 0 || iy < 0 || iz < 0 || ix >= nx || iy >= ny || iz >= nz) return false;
    if (state[ix + nx * (iy + ny * iz)] !== 1) return false;
    let ix0 = Math.floor((x - clearance - this.ox) / v);
    let ix1 = Math.floor((x + clearance - this.ox) / v);
    let iy0 = Math.floor((y - clearance - this.oy) / v);
    let iy1 = Math.floor((y + clearance - this.oy) / v);
    let iz0 = Math.floor((z - clearance - this.oz) / v);
    let iz1 = Math.floor((z + clearance - this.oz) / v);
    if (ix0 < 0) ix0 = 0;
    if (iy0 < 0) iy0 = 0;
    if (iz0 < 0) iz0 = 0;
    if (ix1 >= nx) ix1 = nx - 1;
    if (iy1 >= ny) iy1 = ny - 1;
    if (iz1 >= nz) iz1 = nz - 1;
    for (let jz = iz0; jz <= iz1; jz++) {
      for (let jy = iy0; jy <= iy1; jy++) {
        let idx = nx * (jy + ny * jz) + ix0;
        for (let jx = ix0; jx <= ix1; jx++, idx++) {
          if (state[idx] === 2) return false;
        }
      }
    }
    return true;
  }

  // Deepest penetration of a sphere (x, y, z, radius r) against occupied
  // voxels. Returns { nx, ny, nz, depth } pushing the sphere out of the room
  // geometry, or null when the sphere touches only free / unknown space.
  collideSphere(x, y, z, r) {
    const v = this.voxel;
    const nx = this.nx;
    const ny = this.ny;
    const nz = this.nz;
    const state = this.state;
    const ox = this.ox;
    const oy = this.oy;
    const oz = this.oz;

    let ix0 = Math.floor((x - r - ox) / v);
    let ix1 = Math.floor((x + r - ox) / v);
    let iy0 = Math.floor((y - r - oy) / v);
    let iy1 = Math.floor((y + r - oy) / v);
    let iz0 = Math.floor((z - r - oz) / v);
    let iz1 = Math.floor((z + r - oz) / v);
    if (ix1 < 0 || iy1 < 0 || iz1 < 0 || ix0 >= nx || iy0 >= ny || iz0 >= nz) return null;
    if (ix0 < 0) ix0 = 0;
    if (iy0 < 0) iy0 = 0;
    if (iz0 < 0) iz0 = 0;
    if (ix1 >= nx) ix1 = nx - 1;
    if (iy1 >= ny) iy1 = ny - 1;
    if (iz1 >= nz) iz1 = nz - 1;

    const r2 = r * r;
    let best = null;

    for (let iz = iz0; iz <= iz1; iz++) {
      const minz = oz + iz * v;
      const maxz = minz + v;
      const cz = z < minz ? minz : z > maxz ? maxz : z;
      const dz = z - cz;
      for (let iy = iy0; iy <= iy1; iy++) {
        const miny = oy + iy * v;
        const maxy = miny + v;
        const cy = y < miny ? miny : y > maxy ? maxy : y;
        const dy = y - cy;
        const rowBase = nx * (iy + ny * iz);
        const dyz2 = dy * dy + dz * dz;
        if (dyz2 >= r2) continue;
        for (let ix = ix0; ix <= ix1; ix++) {
          if (state[rowBase + ix] !== 2) continue;
          const minx = ox + ix * v;
          const maxx = minx + v;
          const cx = x < minx ? minx : x > maxx ? maxx : x;
          const dx = x - cx;
          const d2 = dx * dx + dyz2;
          if (d2 >= r2) continue;

          let pnx, pny, pnz, depth;
          if (d2 > 1e-10) {
            const d = Math.sqrt(d2);
            pnx = dx / d;
            pny = dy / d;
            pnz = dz / d;
            depth = r - d;
          } else {
            // Sphere centre is inside the voxel: leave through the nearest face.
            const dl = x - minx;
            const dr = maxx - x;
            const db = y - miny;
            const dt = maxy - y;
            const dn = z - minz;
            const df = maxz - z;
            const m = Math.min(dl, dr, db, dt, dn, df);
            pnx = 0;
            pny = 0;
            pnz = 0;
            if (m === dl) pnx = -1;
            else if (m === dr) pnx = 1;
            else if (m === db) pny = -1;
            else if (m === dt) pny = 1;
            else if (m === dn) pnz = -1;
            else pnz = 1;
            depth = r + m;
          }
          if (!best || depth > best.depth) {
            best = { nx: pnx, ny: pny, nz: pnz, depth };
          }
        }
      }
    }
    return best;
  }

  // Random observed-free point inside bounds satisfying the clearance.
  sampleFreePoint(rng, clearance, bounds) {
    for (let i = 0; i < 90; i++) {
      const x = rng.range(bounds.minX, bounds.maxX);
      const y = rng.range(bounds.minY, bounds.maxY);
      const z = rng.range(bounds.minZ, bounds.maxZ);
      if (this.isFree(x, y, z, clearance)) return [x, y, z];
    }
    return null;
  }
}
