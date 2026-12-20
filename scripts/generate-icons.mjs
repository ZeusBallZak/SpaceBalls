// Procedural SpaceBalls PWA / store icon generator (zero dependencies) — a
// fallback used to bootstrap the icons. The shipped icons are the designer
// artwork derived from icons/Designer.png (opaque, full-bleed, 192/512/512
// maskable), so this script refuses to overwrite existing icons unless run
// with --force.
//
//   node scripts/generate-icons.mjs            (skips if icons already exist)
//   node scripts/generate-icons.mjs --force    (overwrite the fallback art)
//
// Writes 24-bit RGB PNGs into ./icons:
//   icon-192.png          192x192  PWA "any" icon
//   icon-512.png          512x512  PWA "any" icon + store listing icon
//   icon-512-maskable.png 512x512  PWA maskable icon (art inside the 80% safe circle)
//
// The artwork is rendered analytically with 3-4x supersampling: a ringed
// gas-giant planet with a cyan → violet → gold ring, a small magenta moon,
// a procedural star field and a white aiming reticle — the game's core
// "aim at a planet and blast it" image on deep-space indigo.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'icons');

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const smooth = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
function hash(i, j, k = 0) {
  let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(k | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return ((h >>> 0) % 100000) / 100000;
}

// ------------------------------------------------------------- PNG encoder ---
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
function encodePngRgb(width, height, rgb) {
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB (24-bit)
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- rendering ---
const LIGHT = (() => {
  const l = [-0.42, 0.52, 0.74];
  const m = Math.hypot(l[0], l[1], l[2]);
  return [l[0] / m, l[1] / m, l[2] / m];
})();
const HALF = (() => {
  const h = [LIGHT[0], LIGHT[1], LIGHT[2] + 1];
  const m = Math.hypot(h[0], h[1], h[2]);
  return [h[0] / m, h[1] / m, h[2] / m];
})();

// Shaded gas-giant sphere at (cx, cy) with radius r (all in scaled icon units).
// `palette` = { a, b, c, seed, bands }.
function shadePlanet(u, v, cx, cy, r, px, palette) {
  const dx = (u - cx) / r;
  const dy = (v - cy) / r;
  const d2 = dx * dx + dy * dy;
  if (d2 > (1 + 2 * px / r) * (1 + 2 * px / r)) return null;
  const d = Math.sqrt(d2);
  const alpha = clamp01((1 - d) * (r / px) + 0.5);
  if (alpha <= 0) return null;
  const dn = Math.min(1, d);
  const nx = dx;
  const ny = -dy; // y up
  const nz = Math.sqrt(Math.max(0, 1 - dn * dn));
  // latitude bands warped by a simple swirl so the gas giant looks alive
  const lat = Math.asin(Math.max(-1, Math.min(1, ny)));
  const swirl = Math.sin(nx * 2.6 + nz * 1.7 + palette.seed) * 0.55 + Math.sin(ny * 5.0 + palette.seed * 2.1) * 0.25;
  const band = 0.5 + 0.5 * Math.sin(lat * palette.bands + swirl * 2.4);
  const band2 = 0.5 + 0.5 * Math.sin(lat * palette.bands * 2.1 + swirl * 3.1 + 1.3);
  let base = mix3(palette.a, palette.b, smooth(0.18, 0.82, band));
  base = mix3(base, palette.c, smooth(0.55, 0.95, band2) * 0.55);
  const ndl = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
  const day = 0.16 + 1.02 * ndl;
  const spec = Math.pow(Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]), 46) * 0.85;
  const rim = Math.pow(1 - nz, 2.4) * (0.35 + 0.65 * Math.max(0, nx * -0.5 + ny * 0.6 + nz * 0.25));
  const col = [
    base[0] * day + spec + rim * palette.rim[0],
    base[1] * day + spec + rim * palette.rim[1],
    base[2] * day + spec + rim * palette.rim[2],
  ];
  return { col, alpha };
}

// Ring of the gas giant: returns {col, alpha, front} or null. Local ellipse
// coordinates: rotated by TILT, semi-axes (A, B), radial band around q = 1.
const TILT = 0.3;
const RING_A = 0.45;
const RING_B = 0.145;
const RING_W = 0.105;
function shadeRing(u, v, cx, cy, px) {
  const dx = u - cx;
  const dy = v - cy;
  const c = Math.cos(TILT), s = Math.sin(TILT);
  const rx = dx * c + dy * s;
  const ry = -dx * s + dy * c;
  const q = Math.hypot(rx / RING_A, ry / RING_B);
  const edge = Math.abs(q - 1);
  if (edge > RING_W + 6 * px / RING_B) return null;
  const aa = px / RING_B;
  const band = smooth(RING_W + aa, RING_W - 3 * aa, edge);
  if (band <= 0.001) return null;
  // fine gaps inside the ring like the Cassini division
  const fine = 0.72 + 0.28 * Math.sin(q * 64 + 0.7) * Math.sin(q * 23 - 0.4);
  const gap = 1 - 0.75 * Math.exp(-Math.pow((q - 0.965) / 0.016, 2));
  // cyan near the planet side → violet → warm gold on the outer edge
  const t = smooth(0.9, 1.1, q);
  let col = mix3([0.3, 0.9, 1.0], [0.62, 0.45, 1.0], smooth(0.0, 0.55, t));
  col = mix3(col, [1.0, 0.78, 0.48], smooth(0.55, 1.0, t) * 0.85);
  const bright = 0.8 + 0.55 * t;
  return {
    col: [col[0] * bright, col[1] * bright, col[2] * bright],
    alpha: band * fine * gap * 0.95,
    front: ry > 0, // lower half of the ellipse passes in front of the planet
  };
}

// White aiming reticle: ring with cardinal gaps + four rounded tick bars +
// soft cyan glow. Everything lies within radius ~0.41.
function shadeReticle(u, v, cx, cy, px) {
  const dx = u - cx;
  const dy = v - cy;
  const r = Math.hypot(dx, dy);
  if (r > 0.47) return 0;
  const ang = Math.atan2(dy, dx);
  // ring with four gaps at 0, PI/2, PI, 3PI/2
  const RING_R = 0.335;
  const RING_T = 0.0115;
  const ringD = Math.abs(r - RING_R) - RING_T;
  let ring = 0;
  if (ringD < px) {
    const gapPhase = Math.abs(((ang + Math.PI / 4) % (Math.PI / 2)) - Math.PI / 4); // 0 at cardinal axes
    const gapArc = gapPhase * Math.max(r, 0.05);
    const gapMask = smooth(0.028, 0.028 + 2.5 * px, gapArc);
    ring = clamp01((0 - ringD) / px + 0.5) * gapMask;
  }
  // four tick bars (rounded capsules from r=0.29 to r=0.40, half-width 0.0145)
  let tick = 0;
  const D0 = 0.29, D1 = 0.4, HW = 0.0145;
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (ax < HW + px || ay < HW + px) {
    // vertical bars: |dx| small, |dy| in [D0, D1]; horizontal bars: swapped
    const dv = Math.hypot(ax, Math.max(0, Math.max(D0 - ay, ay - D1))) - HW;
    const dh = Math.hypot(ay, Math.max(0, Math.max(D0 - ax, ax - D1))) - HW;
    tick = clamp01(0.5 - Math.min(dv, dh) / px);
  }
  const core = Math.max(ring, tick);
  // glow halo around the reticle + a bright centre dot on the planet
  const glow = Math.exp(-Math.pow((r - RING_R) / 0.045, 2)) * 0.22 + Math.exp(-Math.pow((r - 0.36) / 0.09, 2)) * 0.06;
  const dot = smooth(0.03, 0.022, r) + 0.55 * Math.exp(-Math.pow(r / 0.05, 2));
  if (core <= 0.001 && glow <= 0.001 && dot <= 0.001) return 0;
  return Math.min(1, core + glow + dot);
}

function over(dst, src, a) {
  if (a <= 0) return;
  dst[0] = dst[0] * (1 - a) + src[0] * a;
  dst[1] = dst[1] * (1 - a) + src[1] * a;
  dst[2] = dst[2] * (1 - a) + src[2] * a;
}

// Renders the icon at size x size as RGB bytes.
// maskable=true zooms the foreground to 0.78x so all art sits inside the
// maskable 80% safe circle while the nebula background bleeds to the edges.
function renderIcon(size, { maskable = false } = {}) {
  const SS = size <= 192 ? 4 : 3;
  const W = size * SS;
  const out = Buffer.alloc(size * size * 3);
  const acc = new Float64Array(size * size * 3);
  const scale = maskable ? 0.78 : 1.0;
  const P_CX = 0, P_CY = 0.045;
  const P_R = 0.235;
  const M_CX = 0.3, M_CY = -0.25, M_R = 0.058;
  const px = 2 / W; // one supersampled pixel in [-1,1] icon units

  const palMain = {
    a: [0.08, 0.58, 0.95],
    b: [0.42, 0.22, 0.86],
    c: [0.3, 0.98, 0.82],
    rim: [0.42, 0.8, 1.0],
    seed: 1.7,
    bands: 10,
  };
  const palMoon = {
    a: [1.0, 0.36, 0.5],
    b: [0.98, 0.62, 0.28],
    c: [1.0, 0.86, 0.62],
    rim: [1.0, 0.66, 0.72],
    seed: 4.2,
    bands: 7,
  };

  for (let sy = 0; sy < W; sy++) {
    const v0 = ((sy + 0.5) / W) * 2 - 1;
    const rowOff = Math.floor(sy / SS) * size * 3;
    for (let sx = 0; sx < W; sx++) {
      const u0 = ((sx + 0.5) / W) * 2 - 1;
      // ---- space background (never scales: maskable fills the whole tile) --
      const d = Math.hypot(u0, v0 * 0.94);
      const t = clamp01(1 - d / 1.28);
      let r = mix(0.012, 0.085, Math.pow(t, 1.4));
      let g = mix(0.008, 0.05, Math.pow(t, 1.5));
      let b = mix(0.045, 0.28, Math.pow(t, 1.3));
      const blob = (bx, by, sp, cr, cg, cb2) => {
        const e = Math.exp(-((u0 - bx) * (u0 - bx) + (v0 - by) * (v0 - by)) * sp);
        r += cr * e; g += cg * e; b += cb2 * e;
      };
      blob(-0.42, -0.38, 3.1, 0.24, 0.07, 0.46); // violet nebula
      blob(0.48, 0.42, 4.2, 0.03, 0.2, 0.36);    // teal nebula
      blob(0.5, -0.42, 4.8, 0.3, 0.06, 0.28);    // magenta nebula
      // procedural star field: one star per 13x13 cell (hash decides existence)
      const GRID = 13;
      const cx = Math.floor(((u0 + 1) * 0.5) * GRID);
      const cy = Math.floor(((v0 + 1) * 0.5) * GRID);
      const cell = 2 / GRID;
      const h1 = hash(cx, cy, 1), h2 = hash(cx, cy, 2), h3 = hash(cx, cy, 3), h4 = hash(cx, cy, 4);
      if (h1 > 0.34) {
        const sxp = (cx + 0.22 + 0.56 * h2) * cell - 1;
        const syp = (cy + 0.22 + 0.56 * h3) * cell - 1;
        const sr = (0.005 + 0.009 * h4) * (size >= 512 ? 1.0 : 1.35);
        const sd = Math.hypot(u0 - sxp, v0 - syp);
        if (sd < sr * 2.6) {
          const k = Math.pow(clamp01(1 - sd / (sr * 2.6)), 3);
          const warm = h2 > 0.72;
          const cr = warm ? 1.0 : 0.82, cg = warm ? 0.82 : 0.93, cb2 = warm ? 0.6 : 1.0;
          const br = (0.55 + 0.75 * h4) * k;
          r += cr * br; g += cg * br; b += cb2 * br;
        }
        // a few 4-point sparkles on the brightest stars
        if (h4 > 0.82) {
          const arm = 0.032 * h2;
          const sp = Math.max(0, 1 - Math.abs(u0 - sxp) / (arm * 0.16)) * Math.max(0, 1 - Math.abs(v0 - syp) / arm)
            + Math.max(0, 1 - Math.abs(v0 - syp) / (arm * 0.16)) * Math.max(0, 1 - Math.abs(u0 - sxp) / arm);
          r += sp * 0.85; g += sp * 0.93; b += sp * 1.0;
        }
      }
      const dst = [r, g, b];

      // ---- foreground (scaled for the maskable safe zone) ------------------
      const u = u0 / scale;
      const v = v0 / scale;

      // ring (behind the planet)
      const rb = shadeRing(u, v, P_CX, P_CY, px / scale);
      if (rb && !rb.front) over(dst, rb.col, rb.alpha);
      // big ringed planet
      const pl = shadePlanet(u, v, P_CX, P_CY, P_R, px / scale, palMain);
      if (pl) {
        // soft outer atmosphere glow before the planet itself
        over(dst, pl.col, pl.alpha);
      }
      const atm = Math.hypot(u - P_CX, v - P_CY);
      if (atm > P_R && atm < P_R + 0.055) {
        const ga = Math.pow(1 - (atm - P_R) / 0.055, 2.6) * 0.38;
        over(dst, [0.35, 0.72, 1.0], ga);
      }
      // ring (in front of the planet)
      const rf = shadeRing(u, v, P_CX, P_CY, px / scale);
      if (rf && rf.front) over(dst, rf.col, rf.alpha);
      // small magenta moon, top right
      const mo = shadePlanet(u, v, M_CX, M_CY, M_R, px / scale, palMoon);
      if (mo) over(dst, mo.col, mo.alpha);
      // aiming reticle around the big planet
      const ret = shadeReticle(u, v, P_CX, P_CY, px / scale);
      if (ret > 0) over(dst, [0.95, 0.99, 1.0], Math.min(1, ret));

      const fi = rowOff + Math.floor(sx / SS) * 3;
      acc[fi] += dst[0];
      acc[fi + 1] += dst[1];
      acc[fi + 2] += dst[2];
    }
  }
  // box downsample the SS x SS block
  const norm = 1 / (SS * SS);
  for (let i = 0; i < size * size * 3; i++) out[i] = Math.round(clamp01(acc[i] * norm) * 255);
  return out;
}

function writeIcon(name, size, opts) {
  const rgb = renderIcon(size, opts);
  const png = encodePngRgb(size, size, Buffer.from(rgb.buffer, rgb.byteOffset, rgb.byteLength));
  const file = path.join(outDir, name);
  fs.writeFileSync(file, png);
  console.log(`  wrote icons/${name} (${size}x${size}, ${(png.length / 1024).toFixed(1)} KB)`);
}

fs.mkdirSync(outDir, { recursive: true });
const force = process.argv.includes('--force');
const targets = ['icon-192.png', 'icon-512.png', 'icon-512-maskable.png'];
const existing = targets.filter((name) => fs.existsSync(path.join(outDir, name)));
if (existing.length > 0 && !force) {
  console.log('Icons already exist (' + existing.join(', ') + ') — keeping the shipped designer artwork.');
  console.log('Run with --force to overwrite them with the procedural fallback art.');
  process.exit(0);
}
console.log('Generating procedural SpaceBalls icons...');
writeIcon('icon-192.png', 192, { maskable: false });
writeIcon('icon-512.png', 512, { maskable: false });
writeIcon('icon-512-maskable.png', 512, { maskable: true });
console.log('Done.');
