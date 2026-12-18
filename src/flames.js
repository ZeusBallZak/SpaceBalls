// Procedural animated flame sprites.
//
// 1) `createFlameAtlas()` renders an RGBA8 (premultiplied alpha) sprite sheet of
//    looping flame tongues with pure JS value-noise fbm — the flame flickers,
//    sways and scrolls upward seamlessly from frame to frame. The renderer
//    plays it as a looping flipbook on camera-facing billboards (same quad
//    shader as the explosion fireballs, separate atlas texture).
//
// 2) `FlameSprites` is the world-space pool of animated flame billboards used
//    for the flamethrower's fire stream, ignition bursts, and the flames that
//    lick around burning planets and spaceships until they explode 2 seconds
//    after being set alight.

export const FLAME_ATLAS_FPS = 20; // looping animation speed (frames per second)
export const FLAME_MAX_SPRITES = 960; // room for the doubled flamethrower sprite density

function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

function clamp01(t) {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

function noise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const fz = smooth(z - iz);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const x00 = n000 + (n100 - n000) * fx;
  const x10 = n010 + (n110 - n010) * fx;
  const x01 = n001 + (n101 - n001) * fx;
  const x11 = n011 + (n111 - n011) * fx;
  const y0 = x00 + (x10 - x00) * fy;
  const y1 = x01 + (x11 - x01) * fy;
  return y0 + (y1 - y0) * fz;
}

// fbm with 3 octaves, normalised to roughly 0..1 (centred near 0.5).
function fbm3(x, y, z) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < 3; o++) {
    sum += noise3(x, y, z) * amp;
    norm += amp;
    x = x * 2.03 + 11.3;
    y = y * 2.03 + 7.7;
    z = z * 2.03 + 5.1;
    amp *= 0.5;
  }
  return sum / norm;
}

// Fire colour ramp for temperature 0..1: deep red -> orange -> warm yellow
// (kept saturated so overlapping sprites stay orange-gold instead of blowing
// out to white).
const FLAME_RAMP = [
  [0.0, 0.4, 0.04, 0.01],
  [0.22, 0.9, 0.18, 0.02],
  [0.46, 1.0, 0.42, 0.05],
  [0.7, 1.0, 0.64, 0.12],
  [0.88, 1.0, 0.8, 0.3],
  [1.0, 1.0, 0.92, 0.6],
];

function flameColor(t) {
  const x = clamp01(t);
  for (let i = 1; i < FLAME_RAMP.length; i++) {
    const a = FLAME_RAMP[i - 1];
    const b = FLAME_RAMP[i];
    if (x <= b[0]) {
      const k = (x - a[0]) / (b[0] - a[0] || 1);
      return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
    }
  }
  const last = FLAME_RAMP[FLAME_RAMP.length - 1];
  return [last[1], last[2], last[3]];
}

// Renders one looping flame-tongue frame into the atlas at (col, row), rows
// bottom-up. `t` is the loop phase 0..1.
function renderFlameFrame(data, atlasW, fs, col, row, t, seed) {
  const x0 = col * fs;
  const y0 = row * fs;
  const inv = 2 / fs;
  const phase = t * Math.PI * 2;
  const sc = 3.0;

  for (let py = 0; py < fs; py++) {
    const v = (py + 0.5) * inv - 1; // -1 bottom .. +1 top
    for (let px = 0; px < fs; px++) {
      const u = (px + 0.5) * inv - 1; // -1 left .. +1 right
      const s = clamp01((v + 0.88) / 1.74); // 0 at base, 1 at tip

      // swaying centreline and tapering tongue width
      const sway =
        0.24 * Math.sin(s * 3.6 + phase) * s +
        0.08 * Math.sin(s * 7.0 - phase * 2.0) * s;
      const w = 0.54 * Math.pow(1 - s, 0.62) * (0.3 + 0.7 * smooth(clamp01(s / 0.22)));
      const xr = (u - sway) / Math.max(0.035, w);

      // seamless upward-scrolling turbulence: crossfade two shifted noise
      // fields so the pattern rises continuously and loops exactly
      const nA = fbm3(u * sc + seed * 1.7, (v - t) * sc + 2.3, 4.1 + seed);
      const nB = fbm3(u * sc + seed * 1.7, (v - t + 1) * sc + 2.3, 4.1 + seed);
      const n = nA * (1 - t) + nB * t;

      // noisy flame silhouette eroded by the turbulence
      const edgeNoise = (n - 0.5) * 1.05;
      const field = (1 - Math.abs(xr)) * 0.88 + edgeNoise;
      const body = smooth(clamp01((field - 0.1) / 0.55));

      // rounded hot base lobe so the tongue sits on a bright bottom
      const bx = u - sway * 0.15;
      const base = Math.exp(-(bx * bx * 5.0 + (v + 0.7) * (v + 0.7) * 2.2));

      let alpha = Math.max(body * 0.84, base * 0.62);
      alpha *= smooth(clamp01(s / 0.06)) * smooth(clamp01((1 - s) / 0.16));

      // fade to fully transparent near the quad border
      const border = Math.min(1, Math.max(0, (0.98 - Math.max(Math.abs(u), Math.abs(v))) / 0.12));
      alpha *= smooth(border);
      alpha = clamp01(alpha);
      if (alpha <= 0) {
        const o = ((y0 + py) * atlasW + (x0 + px)) * 4;
        data[o] = 0;
        data[o + 1] = 0;
        data[o + 2] = 0;
        data[o + 3] = 0;
        continue;
      }

      // temperature: warm golden core at the base, orange body, red wispy tip
      const core = clamp01(1 - Math.abs(xr) * 1.45);
      const temp = clamp01(
        0.16 +
          body * (0.36 + 0.44 * n) +
          core * 0.22 * (1 - s * 0.5) -
          s * 0.24 +
          base * 0.24
      );
      const c = flameColor(temp);

      const o = ((y0 + py) * atlasW + (x0 + px)) * 4;
      data[o] = Math.min(255, Math.max(0, c[0] * alpha * 255)) | 0;
      data[o + 1] = Math.min(255, Math.max(0, c[1] * alpha * 255)) | 0;
      data[o + 2] = Math.min(255, Math.max(0, c[2] * alpha * 255)) | 0;
      data[o + 3] = Math.min(255, Math.max(0, alpha * 255)) | 0;
    }
  }
}

// Returns { width, height, data, frames, cols, rows, frameSize }.
export function createFlameAtlas({ frames = 16, frameSize = 64, cols = 4 } = {}) {
  const rows = Math.ceil(frames / cols);
  const width = cols * frameSize;
  const height = rows * frameSize;
  const data = new Uint8Array(width * height * 4);
  const seed = 7.13;
  for (let f = 0; f < frames; f++) {
    const col = f % cols;
    const row = Math.floor(f / cols);
    // t = f / frames so the last frame flows seamlessly back into frame 0
    renderFlameFrame(data, width, frameSize, col, row, f / frames, seed);
  }
  return { width, height, data, frames, cols, rows, frameSize };
}

// World-space pool of animated flame billboards (jet stream, ignition bursts
// and the flames licking around burning planets / spaceships).
export class FlameSprites {
  constructor({ rng, maxSprites = FLAME_MAX_SPRITES } = {}) {
    this.rng = rng || {
      next: () => Math.random(),
      range: (a, b) => a + Math.random() * (b - a),
    };
    this.sprites = [];
    this.maxSprites = maxSprites;
  }

  clear() {
    this.sprites.length = 0;
  }

  // opts: { vx, vy, vz, drag, rise, size, sizeEnd, life, alpha, fadeIn,
  //         fadeOut, frameOffset, rot, loopRate }
  spawn(x, y, z, opts = {}) {
    const rng = this.rng;
    const arr = this.sprites;
    if (arr.length >= this.maxSprites) arr.shift();
    const size = opts.size ?? 0.18;
    arr.push({
      x,
      y,
      z,
      vx: opts.vx ?? 0,
      vy: opts.vy ?? 0,
      vz: opts.vz ?? 0,
      drag: opts.drag ?? 1.2,
      rise: opts.rise ?? 0.35,
      size,
      sizeEnd: opts.sizeEnd ?? size * 1.45,
      age: 0,
      life: opts.life ?? 0.3,
      alpha: opts.alpha ?? 1,
      fadeIn: opts.fadeIn ?? 0.12,
      fadeOut: opts.fadeOut ?? 0.45,
      frameOffset: opts.frameOffset ?? rng.next(),
      rot: opts.rot ?? rng.range(-0.35, 0.35),
      loopRate: opts.loopRate ?? rng.range(0.85, 1.2),
    });
    return arr[arr.length - 1];
  }

  update(dt) {
    const arr = this.sprites;
    for (let i = arr.length - 1; i >= 0; i--) {
      const s = arr[i];
      s.age += dt;
      if (s.age >= s.life) {
        arr[i] = arr[arr.length - 1];
        arr.pop();
        continue;
      }
      const k = Math.exp(-s.drag * dt);
      s.vx *= k;
      s.vz *= k;
      s.vy = s.vy * k + s.rise * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
    }
  }
}
