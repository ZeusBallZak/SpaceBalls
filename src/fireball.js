// Procedural animated fireball texture.
//
// Generates a sprite-sheet atlas (RGBA8, premultiplied alpha) of N frames
// showing a turbulent explosion fireball: a white-hot flash that expands into
// a rolling orange/yellow fireball and finally cools into dark fading smoke.
// The renderer draws it on camera-facing quads as a flipbook animation.
//
// No image files or dependencies: pure JS value-noise fbm evaluated per pixel.

function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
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

// Piecewise-linear fire colour ramp for temperature 0..1 (returns [r,g,b]).
const RAMP = [
  [0.0, 0.16, 0.035, 0.012], // dark smoke / ember
  [0.22, 0.55, 0.08, 0.02], // deep red
  [0.42, 0.98, 0.28, 0.04], // red-orange
  [0.6, 1.0, 0.6, 0.12], // orange
  [0.78, 1.0, 0.86, 0.42], // yellow
  [1.0, 1.0, 0.98, 0.88], // white-hot
];

function fireColor(t) {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  for (let i = 1; i < RAMP.length; i++) {
    const a = RAMP[i - 1];
    const b = RAMP[i];
    if (x <= b[0]) {
      const k = (x - a[0]) / (b[0] - a[0] || 1);
      return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
    }
  }
  const last = RAMP[RAMP.length - 1];
  return [last[1], last[2], last[3]];
}

// Renders one animation frame into the atlas at (col, row), rows bottom-up.
function renderFrame(data, atlasW, fs, col, row, t, seed) {
  const x0 = col * fs;
  const y0 = row * fs;
  const inv = 2 / fs;

  // Fireball radius grows quickly then eases out; the noise zoom shrinks with
  // it so turbulent features stream outward as the fireball expands.
  const grow = 1 - Math.pow(1 - t, 2.4);
  const R = 0.26 + 0.66 * grow;
  const zoom = 3.6 / (0.55 + 0.95 * R);
  const earlyHeat = 1.08 - t * 0.8;
  const flashAmt = Math.max(0, 1 - t * 4.2); // white-hot core flash at the start
  const smokeMix = Math.min(1, Math.max(0, (t - 0.5) / 0.42));
  const fade = 1 - smooth(Math.min(1, Math.max(0, (t - 0.74) / 0.26)));
  const evolve = t * 3.0;

  for (let py = 0; py < fs; py++) {
    const v = (py + 0.5) * inv - 1;
    for (let px = 0; px < fs; px++) {
      const u = (px + 0.5) * inv - 1;
      const r = Math.hypot(u, v);

      // turbulent noise fields (advected outward + evolving in 3rd dimension)
      const nx = u * zoom;
      const ny = v * zoom;
      const n1 = fbm3(nx * 1.15 + seed * 1.7 + evolve * 0.55, ny * 1.15 - seed * 0.9 - evolve * 0.35, evolve + 3.1 + seed);
      const n2 = fbm3(nx * 2.5 - 4.3 + seed + evolve * 0.8, ny * 2.5 + 7.1 - evolve * 0.5, evolve * 1.3 + 8.2 - seed);

      // noisy silhouette
      const rEff = r + (n1 - 0.5) * 0.62 * R + (n2 - 0.5) * 0.2 * R;
      const edgeA = R * 0.5;
      const edgeB = R * 1.02;
      let edge = 1 - (rEff - edgeA) / (edgeB - edgeA);
      edge = edge < 0 ? 0 : edge > 1 ? 1 : edge;
      edge = edge * edge * (3 - 2 * edge);

      // hot core
      let core = 1 - r / (R * 0.85);
      core = core < 0 ? 0 : core > 1 ? 1 : core;
      core = core * core;

      // temperature: fire body cools over time, noise adds hot & cool pockets
      let temp = edge * earlyHeat * (0.46 + 0.95 * n1) + core * 0.42 * (1 - t * 0.65) + flashAmt * 0.75 * Math.exp(-r * r * 14);
      temp = temp < 0 ? 0 : temp > 1 ? 1 : temp;

      const col3 = fireColor(temp);

      // density / opacity
      let alpha = edge * (0.78 + 0.3 * n1);
      // late cooling: shift towards dark smoke and fade out
      const smoke = smokeMix * (0.55 + 0.45 * n2);
      const sr = 0.14 + 0.06 * n1;
      const sg = 0.115 + 0.05 * n1;
      const sb = 0.10 + 0.04 * n1;
      let cr = col3[0] + (sr - col3[0]) * smoke;
      let cg = col3[1] + (sg - col3[1]) * smoke;
      let cb = col3[2] + (sb - col3[2]) * smoke;
      alpha *= 1 - smoke * 0.25;
      alpha *= fade;

      // white-hot flash
      if (flashAmt > 0.001) {
        const fl = flashAmt * Math.exp(-r * r * 16) * 1.6;
        cr += fl;
        cg += fl * 0.95;
        cb += fl * 0.78;
        alpha = Math.max(alpha, Math.min(1, fl * 1.1));
      }

      // soft outer fade so the quad border is fully transparent
      const border = Math.min(1, Math.max(0, (0.98 - r) / 0.12));
      alpha *= border * border * (3 - 2 * border);
      alpha = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha;

      // premultiplied output
      const o = ((y0 + py) * atlasW + (x0 + px)) * 4;
      data[o] = Math.min(255, Math.max(0, cr * alpha * 255)) | 0;
      data[o + 1] = Math.min(255, Math.max(0, cg * alpha * 255)) | 0;
      data[o + 2] = Math.min(255, Math.max(0, cb * alpha * 255)) | 0;
      data[o + 3] = Math.min(255, Math.max(0, alpha * 255)) | 0;
    }
  }
}

// Returns { width, height, data, frames, cols, rows, frameSize }.
export function createFireballAtlas({ frames = 16, frameSize = 128, cols = 4 } = {}) {
  const rows = Math.ceil(frames / cols);
  const width = cols * frameSize;
  const height = rows * frameSize;
  const data = new Uint8Array(width * height * 4);
  const seed = 4.37;
  for (let f = 0; f < frames; f++) {
    const col = f % cols;
    const row = Math.floor(f / cols); // bottom-up rows (matches GL texture space)
    // stop just short of t = 1 so the last frame still has a wisp of smoke
    const t = (f / (frames - 1)) * 0.94;
    renderFrame(data, width, frameSize, col, row, t, seed);
  }
  return { width, height, data, frames, cols, rows, frameSize };
}
