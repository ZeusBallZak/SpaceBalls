// Procedural environment map tests (metallic car-paint reflections for the
// powerup crystals): `node tests/env-map.test.mjs`
import assert from 'node:assert/strict';
import { createEnvMap } from '../src/env-map.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

const env = createEnvMap({ width: 512, height: 256 });
const W = env.width;
const H = env.height;

function px(x, y) {
  const o = (y * W + x) * 4;
  return [env.data[o], env.data[o + 1], env.data[o + 2], env.data[o + 3]];
}

test('environment map has the expected RGBA layout and opaque alpha', () => {
  assert.equal(W, 512);
  assert.equal(H, 256);
  assert.equal(env.data.length, W * H * 4);
  assert.ok(env.data instanceof Uint8Array);
  let badAlpha = 0;
  for (let i = 0; i < W * H; i++) if (env.data[i * 4 + 3] !== 255) badAlpha++;
  assert.equal(badAlpha, 0, 'every texel is fully opaque');
});

test('environment map is dark space ambience with bright studio lights of several colours', () => {
  let dark = 0;
  let bright = 0;
  let cyan = 0;
  let magenta = 0;
  let warm = 0;
  let sumLum = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const [r, g, b] = px(x, y);
      const lum = (r + g + b) / 3;
      sumLum += lum;
      if (lum < 40) dark++;
      if (r > 190 && g > 180 && b > 160) bright++;
      if (b > 150 && g > 120 && r < 110) cyan++;
      if (r > 170 && b > 130 && g < 110) magenta++;
      if (r > 190 && g > 140 && r - b > 25) warm++;
    }
  }
  const mean = sumLum / (W * H);
  assert.ok(mean > 8 && mean < 90, `mean brightness ${mean.toFixed(1)} (dark studio base with highlights)`);
  assert.ok(dark > (W * H) * 0.25, `plenty of dark ambience (${dark} pixels)`);
  assert.ok(bright > 300, `bright softbox / ring-light pixels (${bright})`);
  assert.ok(cyan > 60, `cyan neon light present (${cyan})`);
  assert.ok(magenta > 60, `magenta neon light present (${magenta})`);
  assert.ok(warm > 300, `warm key light present (${warm})`);
});

test('environment map wraps seamlessly around the longitude seam', () => {
  let diff = 0;
  let maxDiff = 0;
  for (let y = 0; y < H; y++) {
    const a = px(0, y);
    const b = px(W - 1, y);
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(a[c] - b[c]);
      diff += d;
      if (d > maxDiff) maxDiff = d;
    }
  }
  const meanDiff = diff / (H * 3);
  assert.ok(meanDiff < 4, `column 0 vs column W-1 mean difference ${meanDiff.toFixed(2)} / 255`);
  assert.ok(maxDiff < 40, `max seam difference ${maxDiff} / 255`);
});

test('overhead ring light creates a bright band near the top of the map', () => {
  const rowMean = (y) => {
    let s = 0;
    for (let x = 0; x < W; x++) {
      const [r, g, b] = px(x, y);
      s += (r + g + b) / 3;
    }
    return s / W;
  };
  // overhead ring sits at dir.y = 0.8 -> v = 0.5 + asin(0.8)/pi ~= 0.795
  const topBand = rowMean(Math.round(H * 0.795));
  const lowerDark = rowMean(Math.round(H * 0.3));
  const bottom = rowMean(Math.round(H * 0.08));
  assert.ok(topBand > 180, `ring band brightness ${topBand.toFixed(1)}`);
  assert.ok(topBand > lowerDark * 2.5, `ring band stands out (${topBand.toFixed(1)} vs ${lowerDark.toFixed(1)})`);
  assert.ok(bottom < 40, `floor area stays dark (${bottom.toFixed(1)})`);
  console.log(`      ring band ${topBand.toFixed(0)}, lower dark ${lowerDark.toFixed(0)}, floor ${bottom.toFixed(0)} (0-255)`);
});

console.log(`\n${passed} environment-map tests passed.`);
