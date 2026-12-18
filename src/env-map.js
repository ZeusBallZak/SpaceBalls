// Procedural equirectangular environment map used for the metallic car-paint
// look of the weapon powerup crystals (and anything else that wants to sample
// it). No image files: a virtual "space showroom" lighting rig is evaluated
// per pixel from the view direction:
//   * dark blue-violet space ambience with a soft horizon glow,
//   * a bright warm overhead ring light (classic car-showroom strip),
//   * a thinner cool rim-light ring lower down,
//   * two big softbox panels (warm key, cool fill),
//   * cyan and magenta neon tubes on the left/right,
//   * a small intense warm key spot.
//
// The image is generated bottom-up (row 0 = -Y) so texture V maps directly to
// elevation: v = asin(dir.y) / PI + 0.5. It is horizontally periodic
// (longitude is evaluated with sin/cos), so the U seam wraps cleanly.

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function createEnvMap({ width = 512, height = 256 } = {}) {
  const data = new Uint8Array(width * height * 4);

  // Light rig (world-space directions, normalized).
  const softboxWarm = normalize([-0.45, 0.55, 0.7]); // big softbox upper front-left
  const softboxCool = normalize([0.62, 0.42, -0.66]); // fill softbox upper right-back
  const neonCyan = normalize([-0.88, 0.06, 0.3]);
  const neonPink = normalize([0.86, -0.04, 0.44]);
  const keySpot = normalize([0.12, 0.34, 0.93]);

  for (let py = 0; py < height; py++) {
    const v = (py + 0.5) / height; // 0 = bottom (-Y), 1 = top (+Y)
    const lat = (v - 0.5) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    for (let px = 0; px < width; px++) {
      const lon = ((px + 0.5) / width) * Math.PI * 2 - Math.PI;
      const dir = [cosLat * Math.cos(lon), sinLat, cosLat * Math.sin(lon)];

      // ---- base ambience: dark space / showroom void
      const absY = Math.abs(dir[1]);
      let r = 0.016 + 0.03 * (1 - absY);
      let g = 0.014 + 0.026 * (1 - absY);
      let b = 0.04 + 0.075 * (1 - absY);

      // soft violet horizon band
      const horizon = Math.exp(-Math.abs(dir[1] + 0.04) * 6.0);
      r += 0.16 * horizon;
      g += 0.075 * horizon;
      b += 0.27 * horizon;

      // dark floor bounce (slightly warm, below the horizon)
      if (dir[1] < 0) {
        const floor = Math.min(1, -dir[1] * 1.4);
        r += 0.035 * floor;
        g += 0.026 * floor;
        b += 0.045 * floor;
      }

      // ---- overhead warm ring light (car-showroom strip light)
      const ring = Math.exp(-Math.pow((dir[1] - 0.8) / 0.055, 2.0));
      const ringBreak = 0.72 + 0.28 * Math.cos(lon * 3.0 + 0.6);
      const ringI = ring * ringBreak * 1.65;
      r += ringI * 1.0;
      g += ringI * 0.93;
      b += ringI * 0.8;

      // thinner cool rim-light ring lower down, brighter on two arcs
      const rim = Math.exp(-Math.pow((dir[1] - 0.34) / 0.035, 2.0));
      const rimArc = 0.35 + 0.65 * Math.max(0, Math.cos(lon * 2.0 + 0.4));
      const rimI = rim * rimArc * 0.85;
      r += rimI * 0.55;
      g += rimI * 0.82;
      b += rimI * 1.0;

      // ---- softboxes (gaussian blobs on the sphere)
      const aWarm = Math.acos(Math.max(-1, Math.min(1, dot(dir, softboxWarm))));
      const wWarm = Math.exp(-Math.pow(aWarm / 0.34, 2.0)) * 2.8;
      r += wWarm * 1.0;
      g += wWarm * 0.95;
      b += wWarm * 0.86;

      const aCool = Math.acos(Math.max(-1, Math.min(1, dot(dir, softboxCool))));
      const wCool = Math.exp(-Math.pow(aCool / 0.38, 2.0)) * 2.3;
      r += wCool * 0.82;
      g += wCool * 0.92;
      b += wCool * 1.0;

      // ---- neon tubes
      const aCyan = Math.acos(Math.max(-1, Math.min(1, dot(dir, neonCyan))));
      const wCyan = Math.exp(-Math.pow(aCyan / 0.2, 2.0)) * 1.6;
      r += wCyan * 0.22;
      g += wCyan * 0.85;
      b += wCyan * 1.0;

      const aPink = Math.acos(Math.max(-1, Math.min(1, dot(dir, neonPink))));
      const wPink = Math.exp(-Math.pow(aPink / 0.22, 2.0)) * 1.5;
      r += wPink * 1.0;
      g += wPink * 0.3;
      b += wPink * 0.86;

      // ---- small intense warm key spot (crisp highlight source)
      const aKey = Math.acos(Math.max(-1, Math.min(1, dot(dir, keySpot))));
      const wKey = Math.exp(-Math.pow(aKey / 0.085, 2.0)) * 2.6;
      r += wKey * 1.0;
      g += wKey * 0.97;
      b += wKey * 0.9;

      const o = (py * width + px) * 4;
      data[o] = Math.round(clamp01(r) * 255);
      data[o + 1] = Math.round(clamp01(g) * 255);
      data[o + 2] = Math.round(clamp01(b) * 255);
      data[o + 3] = 255;
    }
  }

  return { width, height, data };
}
