// Homing-missile smoke trail.
//
// * createSmokeAtlas(): procedurally generates a small RGBA atlas (2x2 frames)
//   of soft, noisy grey-white smoke puffs (premultiplied alpha) - no image
//   files needed.
// * SmokePuffs: a light particle pool of world-space billboard puffs. Missiles
//   emit puffs along their whole flight path; the puffs keep expanding,
//   drifting and fading after the missile is gone, leaving a continuous smoke
//   trail from launch to impact.

// Homing-missile trail opacity boost: puff alpha is multiplied by 3 (clamped
// just below fully opaque) and the atlas density is raised so the smoke reads
// as solid, less transparent exhaust.
export const SMOKE_OPACITY_BOOST = 3;
const MAX_PUFF_ALPHA = 0.98;

function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function noise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let fx = x - ix;
  let fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

function fbm2(x, y) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < 4; o++) {
    sum += noise2(x, y) * amp;
    norm += amp;
    x = x * 2.07 + 7.1;
    y = y * 2.07 + 3.7;
    amp *= 0.5;
  }
  return sum / norm;
}

// Generates a 2x2 atlas of 64px smoke puff frames. Returns
// { data, width, height, frameSize, cols, rows, frames }.
export function createSmokeAtlas({ frameSize = 64, cols = 2, rows = 2 } = {}) {
  const width = cols * frameSize;
  const height = rows * frameSize;
  const data = new Uint8Array(width * height * 4);
  const frames = cols * rows;

  for (let f = 0; f < frames; f++) {
    const cx0 = (f % cols) * frameSize;
    const cy0 = Math.floor(f / cols) * frameSize;
    const seed = 3.1 + f * 5.7;
    for (let py = 0; py < frameSize; py++) {
      const v = ((py + 0.5) / frameSize) * 2 - 1;
      for (let px = 0; px < frameSize; px++) {
        const u = ((px + 0.5) / frameSize) * 2 - 1;
        const r = Math.hypot(u, v);
        // lumpy silhouette: radial distance perturbed by low + high frequency fbm
        const n = fbm2(u * 2.6 + seed, v * 2.6 - seed * 0.7);
        const n2 = fbm2(u * 6.0 - seed * 1.3 + 4.2, v * 6.0 + seed + 8.5);
        const rEff = r + (n - 0.5) * 0.55 + (n2 - 0.5) * 0.2;
        let a = 1 - (rEff - 0.22) / 0.62;
        a = a < 0 ? 0 : a > 1 ? 1 : a;
        a = a * a * (3 - 2 * a);
        // dense, solid-looking core with a softer rim (less transparent)
        const density = 0.76 + 0.24 * n * (0.55 + 0.45 * n2);
        let alpha = a * density;
        if (alpha < 0.01) alpha = 0;
        // soft grey smoke, slightly darker at the edges
        const shade = 0.68 + 0.24 * n - 0.13 * a;
        const cr = Math.min(1, shade * 0.97);
        const cg = Math.min(1, shade * 0.99);
        const cb = Math.min(1, shade * 1.05);
        const o = ((cy0 + py) * width + (cx0 + px)) * 4;
        data[o] = Math.round(cr * alpha * 255);
        data[o + 1] = Math.round(cg * alpha * 255);
        data[o + 2] = Math.round(cb * alpha * 255);
        data[o + 3] = Math.round(alpha * 255);
      }
    }
  }
  return { data, width, height, frameSize, cols, rows, frames };
}

export class SmokePuffs {
  // Pool large enough for the doubled trail density (a full Triple Missile
  // salvo can keep several hundred puffs alive for ~2 s).
  constructor({ rng, maxPuffs = 1200 } = {}) {
    this.rng = rng;
    this.puffs = [];
    this.maxPuffs = maxPuffs;
    this.frames = 4;
  }

  clear() {
    this.puffs.length = 0;
  }

  // Adds one smoke puff at (x, y, z). opts: { size, sizeEnd, life, alpha,
  // drift: [vx, vy, vz] }.
  spawn(x, y, z, opts = {}) {
    const rng = this.rng;
    if (this.puffs.length >= this.maxPuffs) this.puffs.shift();
    const life = opts.life ?? rng.range(1.4, 2.0);
    const size0 = opts.size ?? rng.range(0.075, 0.105);
    const size1 = opts.sizeEnd ?? size0 + rng.range(0.24, 0.36);
    this.puffs.push({
      x, y, z,
      vx: (opts.drift ? opts.drift[0] : 0) + rng.range(-0.05, 0.05),
      vy: (opts.drift ? opts.drift[1] : 0) + rng.range(0.05, 0.16),
      vz: (opts.drift ? opts.drift[2] : 0) + rng.range(-0.05, 0.05),
      size: size0,
      size0,
      size1,
      rot: rng.range(0, Math.PI * 2),
      rotSpeed: rng.range(-0.7, 0.7),
      frame: (rng.next() * this.frames) | 0,
      age: 0,
      life,
      maxLife: life,
      alpha0: Math.min(MAX_PUFF_ALPHA, (opts.alpha ?? rng.range(0.38, 0.54)) * SMOKE_OPACITY_BOOST),
      alpha: 0,
    });
  }

  update(dt) {
    const puffs = this.puffs;
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += dt;
      if (p.age >= p.life) {
        puffs[i] = puffs[puffs.length - 1];
        puffs.pop();
        continue;
      }
      const t = p.age / p.life;
      const drag = Math.exp(-0.9 * dt);
      p.vx *= drag;
      p.vy *= drag;
      p.vz *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.rotSpeed * dt;
      // quick fade-in, slow billowing growth, smooth fade-out
      const grow = Math.pow(t, 0.55);
      p.size = p.size0 + (p.size1 - p.size0) * grow;
      const fadeIn = Math.min(1, t / 0.06);
      const fadeOut = Math.pow(1 - t, 1.25);
      p.alpha = p.alpha0 * fadeIn * fadeOut;
    }
  }
}
