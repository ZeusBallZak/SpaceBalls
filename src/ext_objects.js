// Procedural 3D meshes for extended-arsenal thrown / bouncing objects:
// Bowling Ball, whole Coconut + cracked Coconut halves, Beach Ball, Gumball,
// Pumpkin and Asteroid / shards. Each mesh is a non-indexed triangle list with
// pos3 + normal3 + part1 (material slot used by the EXTOBJ shader in
// src/ext_shaders.js). Local space: unit-radius object centred at the origin
// (pumpkin stem sticks up above +Y; coconut halves are bowls opening toward +Y).
//
// The procedural surface detail (marble swirls, coir fibres, beach-ball panels,
// pumpkin ribs / carved face, cratered rock) lives in the EXTOBJ fragment
// shader; geometry supplies the silhouettes, actual finger-hole indents, ribbed
// pumpkin rind and the lumpy displaced coconut / asteroid shells.

const TAU = Math.PI * 2;

// ------------------------------------------------------------------ utils ----
const norm3 = (x, y, z) => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
function hash3(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
// Smooth 3D value noise (deterministic, used for geometry displacement).
function vnoise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const h = (dx, dy, dz) => hash3(ix + dx + 0.13, iy + dy + 0.27, iz + dz + 0.41);
  const x00 = h(0, 0, 0) + (h(1, 0, 0) - h(0, 0, 0)) * fx;
  const x10 = h(0, 1, 0) + (h(1, 1, 0) - h(0, 1, 0)) * fx;
  const x01 = h(0, 0, 1) + (h(1, 0, 1) - h(0, 0, 1)) * fx;
  const x11 = h(0, 1, 1) + (h(1, 1, 1) - h(0, 1, 1)) * fx;
  const y0 = x00 + (x10 - x00) * fy;
  const y1 = x01 + (x11 - x01) * fy;
  return y0 + (y1 - y0) * fz;
}

function makeBuilder() {
  const positions = [], normals = [], parts = [];
  const push = (p, n, part) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
    parts.push(part);
  };
  const finish = () => ({
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    parts: new Float32Array(parts),
    count: positions.length / 3,
  });
  return { push, finish };
}

// Generic parametric sphere-like grid: surf(u, v) -> [x,y,z] with u = longitude
// 0..1, v = polar 0 (top/+Y) .. 1 (bottom/-Y). Normals come from finite
// differences on the grid so displaced / ribbed shapes shade smoothly.
function addSurfSphere(b, surf, { segs = 24, rings = 16, part = 0, radialFallback = true } = {}) {
  const P = [], N = [];
  for (let j = 0; j <= rings; j++) {
    const rowP = [], rowN = [];
    for (let i = 0; i <= segs; i++) rowP.push(surf(i / segs, j / rings));
    P.push(rowP);
  }
  for (let j = 0; j <= rings; j++) {
    const rowN = [];
    for (let i = 0; i <= segs; i++) {
      const px = P[j][i];
      let nx, ny, nz;
      if (radialFallback && (j === 0 || j === rings)) {
        const l = Math.hypot(px[0], px[1], px[2]) || 1;
        nx = px[0] / l; ny = px[1] / l; nz = px[2] / l;
      } else {
        const jm = Math.max(0, j - 1), jp = Math.min(rings, j + 1);
        const im = (i - 1 + segs) % segs, ip = (i + 1) % segs;
        const pu = [P[j][(i + 1) % segs][0] - P[j][im][0], P[j][(i + 1) % segs][1] - P[j][im][1], P[j][(i + 1) % segs][2] - P[j][im][2]];
        const pv = [P[jp][i][0] - P[jm][i][0], P[jp][i][1] - P[jm][i][1], P[jp][i][2] - P[jm][i][2]];
        nx = pu[1] * pv[2] - pu[2] * pv[1];
        ny = pu[2] * pv[0] - pu[0] * pv[2];
        nz = pu[0] * pv[1] - pu[1] * pv[0];
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l;
        // keep the normal pointing outward (away from the origin)
        if (nx * px[0] + ny * px[1] + nz * px[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
      }
      rowN.push([nx, ny, nz]);
    }
    N.push(rowN);
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < segs; i++) {
      const a = [P[j][i], N[j][i]], bq = [P[j][i + 1], N[j][i + 1]];
      const c = [P[j + 1][i], N[j + 1][i]], d = [P[j + 1][i + 1], N[j + 1][i + 1]];
      if (j === 0) {
        b.push(a[0], a[1], part); b.push(c[0], c[1], part); b.push(d[0], d[1], part);
      } else if (j === rings - 1) {
        b.push(a[0], a[1], part); b.push(c[0], c[1], part); b.push(bq[0], bq[1], part);
      } else {
        b.push(a[0], a[1], part); b.push(c[0], c[1], part); b.push(bq[0], bq[1], part);
        b.push(bq[0], bq[1], part); b.push(c[0], c[1], part); b.push(d[0], d[1], part);
      }
    }
  }
}

function sphereSurf(rx = 1, ry = 1, rz = 1, radial = null) {
  return (u, v) => {
    const th = u * TAU, ph = v * Math.PI;
    const sp = Math.sin(ph), cp = Math.cos(ph);
    const x = Math.cos(th) * sp, y = cp, z = Math.sin(th) * sp;
    const r = radial ? radial(x, y, z) : 1;
    return [x * r * rx, y * r * ry, z * r * rz];
  };
}

// ----------------------------------------------------------- bowling ball ----
export const BOWLING_HOLES = [
  { c: norm3(-0.34, 0.12, 1.0), r: 0.155, d: 0.13 }, // left finger
  { c: norm3(0.34, 0.12, 1.0), r: 0.155, d: 0.13 },  // right finger
  { c: norm3(0.0, -0.42, 0.95), r: 0.185, d: 0.15 }, // thumb
];
export function buildBowlingBallMesh() {
  const b = makeBuilder();
  const surf = sphereSurf(1, 1, 1, (x, y, z) => {
    let indent = 0;
    for (const h of BOWLING_HOLES) {
      const dist = Math.hypot(x - h.c[0], y - h.c[1], z - h.c[2]);
      // smooth drill: flat-ish bottom, steep wall at the rim
      const t = 1 - Math.min(1, Math.max(0, (dist - h.r * 0.42) / (h.r * 0.58)));
      indent = Math.max(indent, t * t * (3 - 2 * t) * h.d);
    }
    return 1 - indent;
  });
  addSurfSphere(b, surf, { segs: 40, rings: 28 });
  return b.finish();
}

// ----------------------------------------------------------------- coconut ---
export const COCONUT_EYES = [
  norm3(-0.22, 0.78, 0.58),
  norm3(0.22, 0.78, 0.58),
  norm3(0.0, 0.62, 0.78),
];
export function buildCoconutMesh() {
  const b = makeBuilder();
  const surf = sphereSurf(0.95, 1.04, 0.95, (x, y, z) => {
    const n1 = vnoise3(x * 2.4 + 1.7, y * 2.4 + 4.1, z * 2.4 + 0.3) - 0.5;
    const n2 = vnoise3(x * 5.3 + 4.2, y * 5.3 + 0.7, z * 5.3 + 2.6) - 0.5;
    // slightly flatten the top/bottom poles like a real coconut
    const pole = 1 - 0.035 * Math.pow(Math.abs(y), 6);
    return pole * (1 + 0.11 * n1 + 0.05 * n2);
  });
  addSurfSphere(b, surf, { segs: 34, rings: 24 });
  return b.finish();
}

// Cracked coconut half: a thick hemispherical bowl opening toward +Y:
// part 0 = shaggy brown husk outside, part 1 = creamy white flesh inside,
// part 2 = cut rim showing the shell thickness.
export function buildCoconutHalfMesh() {
  const b = makeBuilder();
  const rx = 0.95, ry = 1.0, rz = 0.95; // outer radii
  const inner = 0.84;
  const segs = 30, rings = 12;
  // outer shell: v goes from equator (y = 0) down to south pole (y = -ry)
  const outerP = (i, j) => {
    const th = (i / segs) * TAU;
    const ph = (j / rings) * (Math.PI / 2); // 0 equator .. PI/2 south pole
    const cp = Math.cos(ph), sp = Math.sin(ph);
    const nx = Math.cos(th), nz = Math.sin(th);
    const bump = 1 + 0.05 * (vnoise3(nx * cp * 2.7 + 1.3, -sp * 2.7 + 2.1, nz * cp * 2.7 + 4.4) - 0.5);
    return [nx * cp * rx * bump, -sp * ry * bump, nz * cp * rz * bump];
  };
  const innerP = (i, j) => {
    const th = (i / segs) * TAU;
    const ph = (j / rings) * (Math.PI / 2);
    const cp = Math.cos(ph), sp = Math.sin(ph);
    return [Math.cos(th) * cp * rx * inner, -sp * ry * inner, Math.sin(th) * cp * rz * inner];
  };
  const nOut = (i, j) => {
    const th = (i / segs) * TAU, ph = (j / rings) * (Math.PI / 2);
    const cp = Math.cos(ph), sp = Math.sin(ph);
    return norm3(Math.cos(th) * cp, -sp, Math.sin(th) * cp);
  };
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < segs; i++) {
      // outer husk (outward normals)
      const a = outerP(i, j), bq = outerP(i + 1, j), c = outerP(i, j + 1), d = outerP(i + 1, j + 1);
      const na = nOut(i, j), nb = nOut(i + 1, j), nc = nOut(i, j + 1), nd = nOut(i + 1, j + 1);
      b.push(a, na, 0); b.push(bq, nb, 0); b.push(c, nc, 0);
      b.push(bq, nb, 0); b.push(d, nd, 0); b.push(c, nc, 0);
      // inner flesh (normals point inward / up into the bowl)
      const ia = innerP(i, j), ib = innerP(i + 1, j), ic = innerP(i, j + 1), id = innerP(i + 1, j + 1);
      const t = (j + 0.5) / rings;
      const nIn = norm3(-Math.cos((i / segs) * TAU) * Math.cos(t * Math.PI / 2), Math.sin(t * Math.PI / 2) * 0.9, -Math.sin((i / segs) * TAU) * Math.cos(t * Math.PI / 2));
      b.push(ia, nIn, 1); b.push(ic, nIn, 1); b.push(ib, nIn, 1);
      b.push(ib, nIn, 1); b.push(ic, nIn, 1); b.push(id, nIn, 1);
    }
  }
  // rim annulus at y = 0 between the inner and outer shells (thickness)
  for (let i = 0; i < segs; i++) {
    const a = outerP(i, 0), bq = outerP(i + 1, 0), c = innerP(i, 0), d = innerP(i + 1, 0);
    const up = [0, 1, 0];
    b.push(a, up, 2); b.push(c, up, 2); b.push(bq, up, 2);
    b.push(bq, up, 2); b.push(c, up, 2); b.push(d, up, 2);
  }
  return b.finish();
}

// --------------------------------------------------------------- beach ball ---
export function buildBeachBallMesh() {
  const b = makeBuilder();
  addSurfSphere(b, sphereSurf(1, 1, 1), { segs: 30, rings: 20 });
  return b.finish();
}

// ------------------------------------------------------------------ gumball ---
export function buildGumballMesh() {
  const b = makeBuilder();
  addSurfSphere(b, sphereSurf(1, 1, 1), { segs: 16, rings: 11 });
  return b.finish();
}

// ------------------------------------------------------------------ pumpkin ---
export const PUMPKIN_RIBS = 10;
export function buildPumpkinMesh() {
  const b = makeBuilder();
  const surf = (u, v) => {
    const th = u * TAU, ph = v * Math.PI;
    const sp = Math.sin(ph), cp = Math.cos(ph);
    // lobes are a radial modulation of the section: a real ribbed silhouette
    const rib = 1 + 0.075 * Math.cos(th * PUMPKIN_RIBS) * Math.pow(Math.max(0, sp), 0.55);
    const squat = 0.8 + 0.06 * cp; // slightly flatter bottom
    const dimple = 1 - 0.10 * Math.exp(-cp * cp * 26.0); // stem hollow at the top
    return [Math.cos(th) * sp * rib * 1.02, cp * squat * dimple, Math.sin(th) * sp * rib * 1.02];
  };
  addSurfSphere(b, surf, { segs: 40, rings: 24 });
  // curved woody stem on top (part 1)
  const stemPts = [
    [0, 0.62, 0, 0.10],
    [0.02, 0.72, 0.01, 0.075],
    [0.06, 0.84, 0.03, 0.062],
    [0.12, 0.95, 0.06, 0.085],
  ];
  const seg = 8;
  const ringAt = (p, ang) => {
    const c = Math.cos(ang), s = Math.sin(ang);
    return [p[0] + c * p[3], p[1], p[2] + s * p[3]];
  };
  for (let k = 0; k < stemPts.length - 1; k++) {
    const A = stemPts[k], B = stemPts[k + 1];
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU;
      const A0 = ringAt(A, a0), A1 = ringAt(A, a1), B0 = ringAt(B, a0), B1 = ringAt(B, a1);
      const n0 = norm3(Math.cos(a0), 0.18, Math.sin(a0)), n1 = norm3(Math.cos(a1), 0.18, Math.sin(a1));
      b.push(A0, n0, 1); b.push(B0, n0, 1); b.push(A1, n1, 1);
      b.push(A1, n1, 1); b.push(B0, n0, 1); b.push(B1, n1, 1);
    }
  }
  // top of stem cap (dark cut surface)
  const top = stemPts[stemPts.length - 1];
  const center = [top[0], top[1] + 0.01, top[2]];
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU;
    b.push(center, [0, 1, 0], 1);
    b.push(ringAt(top, a0), [0, 1, 0], 1);
    b.push(ringAt(top, a1), [0, 1, 0], 1);
  }
  return b.finish();
}

// ----------------------------------------------------------------- asteroid ---
// Lumpy displaced rock: domain-warped value noise + ridged creases (crater
// texture itself is procedural in the shader).
export function buildAsteroidMesh() {
  const b = makeBuilder();
  const surf = (u, v) => {
    const th = u * TAU, ph = v * Math.PI;
    const sp = Math.sin(ph), cp = Math.cos(ph);
    const x = Math.cos(th) * sp, y = cp, z = Math.sin(th) * sp;
    const n1 = vnoise3(x * 1.7 + 3.1, y * 1.7 + 1.7, z * 1.7 + 5.2);
    const n2 = vnoise3(x * 3.4 + 1.1, y * 3.4 + 7.3, z * 3.4 + 2.9);
    const ridge = 1 - Math.abs(n2 * 2 - 1);
    const n3 = vnoise3(x * 6.5 + 4.4, y * 6.5 + 2.2, z * 6.5 + 8.1) - 0.5;
    const r = 0.86 + 0.22 * n1 + 0.13 * ridge + 0.07 * n3;
    return [x * r * 1.08, y * r * 0.86, z * r * 0.95];
  };
  addSurfSphere(b, surf, { segs: 26, rings: 18 });
  return b.finish();
}

// ----------------------------------------------------------------- volcano ----
// Open-topped volcano cone (drawn with EXTOBJ kind 7): a rocky outer flank, a
// thick irregular crater rim, an inner crater wall descending into the cone and
// a molten lava pool at the bottom that is visible through the open top.
// Base radius 1, height ~1.04, sits on y = 0. Part ids: 0 outer flank,
// 1 inner crater wall, 2 rim lip, 3 lava pool.
export const VOLCANO_DIMS = { height: 1.04, rimOuter: 0.30, rimInner: 0.235, floorY: 0.56, floorR: 0.085 };

// Parametric grid with finite-difference normals. `ref(u, v, p)` returns the
// direction the normal should face (flipped when the derived cross product
// points the other way), so outer shells and interior walls both shade right.
function addSurfaceGrid(b, surf, { segs = 32, rings = 12, part = 0, ref = null } = {}) {
  const P = [], N = [];
  for (let j = 0; j <= rings; j++) {
    const rowP = [];
    for (let i = 0; i <= segs; i++) rowP.push(surf(i / segs, j / rings));
    P.push(rowP);
  }
  for (let j = 0; j <= rings; j++) {
    const rowN = [];
    for (let i = 0; i <= segs; i++) {
      const jm = Math.max(0, j - 1), jp = Math.min(rings, j + 1);
      const im = P[j][(i + segs - 1) % segs], ip = P[j][(i + 1) % segs];
      const p0 = P[j][i];
      const pu = [ip[0] - im[0], ip[1] - im[1], ip[2] - im[2]];
      const pv = [P[jp][i][0] - P[jm][i][0], P[jp][i][1] - P[jm][i][1], P[jp][i][2] - P[jm][i][2]];
      let nx = pu[1] * pv[2] - pu[2] * pv[1];
      let ny = pu[2] * pv[0] - pu[0] * pv[2];
      let nz = pu[0] * pv[1] - pu[1] * pv[0];
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      if (ref) {
        const r = ref(i / segs, j / rings, p0);
        if (nx * r[0] + ny * r[1] + nz * r[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
      }
      rowN.push([nx, ny, nz]);
    }
    N.push(rowN);
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < segs; i++) {
      const a = [P[j][i], N[j][i]], bq = [P[j][i + 1], N[j][i + 1]];
      const c = [P[j + 1][i], N[j + 1][i]], d = [P[j + 1][i + 1], N[j + 1][i + 1]];
      b.push(a[0], a[1], part); b.push(c[0], c[1], part); b.push(bq[0], bq[1], part);
      b.push(bq[0], bq[1], part); b.push(c[0], c[1], part); b.push(d[0], d[1], part);
    }
  }
}

export function buildVolcanoMesh() {
  const { height: H, rimOuter: R0, rimInner: RI, floorY: FY, floorR: FR } = VOLCANO_DIMS;
  const b = makeBuilder();
  // Outer flank: concave stratovolcano profile with eroded gullies and rock
  // noise that fades to zero at the base and the rim (exact joins).
  const outerSurf = (u, t) => {
    const th = u * TAU, cx = Math.cos(th), sz = Math.sin(th);
    const base = R0 + (1 - R0) * (1 - Math.pow(t, 1.45));
    const w = Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.75);
    const n = vnoise3(cx * 2.4 + 4.1, t * 3.6 + 1.7, sz * 2.4 + 2.9) - 0.5;
    const gully = Math.sin(th * 13 + n * 6) * 0.6 + Math.sin(th * 7 - t * 5) * 0.4;
    const r = base + w * (0.085 * n + 0.022 * gully) * (0.35 + 0.65 * (1 - t));
    return [cx * r, H * t, sz * r];
  };
  addSurfaceGrid(b, outerSurf, { segs: 32, rings: 12, part: 0, ref: (u, t, p) => [p[0], Math.hypot(p[0], p[2]) * 0.85, p[2]] });
  // Inner crater wall: funnel from the inner rim down to the lava pool.
  const innerSurf = (u, t) => {
    const th = u * TAU, cx = Math.cos(th), sz = Math.sin(th);
    const rr = RI + (FR - RI) * Math.pow(t, 0.85);
    const yy = H - (H - FY) * Math.pow(t, 1.25);
    const w = Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.8);
    const n = vnoise3(cx * 3.1 + 7.7, t * 4.0 + 2.2, sz * 3.1 + 1.3) - 0.5;
    const r = rr + w * 0.022 * n;
    return [cx * r, yy + w * 0.02 * n, sz * r];
  };
  addSurfaceGrid(b, innerSurf, { segs: 32, rings: 8, part: 1, ref: (u, t, p) => [-p[0], Math.hypot(p[0], p[2]) * 0.8, -p[2]] });
  // Rim lip: rounded, slightly irregular band joining outer and inner walls.
  const rimSurf = (u, v) => {
    const th = u * TAU, cx = Math.cos(th), sz = Math.sin(th);
    const lip = Math.sin(Math.PI * v);
    const n = vnoise3(cx * 5.0 + 1.1, v * 2.0 + 3.3, sz * 5.0 + 6.2) - 0.5;
    const r = RI + (R0 - RI) * v + lip * 0.008 * n;
    const y = H + lip * (0.022 + 0.012 * n);
    return [cx * r, y, sz * r];
  };
  addSurfaceGrid(b, rimSurf, { segs: 32, rings: 3, part: 2, ref: () => [0, 1, 0] });
  // Molten lava pool at the bottom of the open crater (upward-facing disc).
  const discSegs = 32, discRings = 3;
  const lavaY = FY + 0.006;
  const lavaVert = (i, j) => {
    const th = ((i % discSegs) / discSegs) * TAU;
    const rr = (j / discRings) * FR * 1.02;
    const y = lavaY + 0.012 * Math.sin(th * 3 + rr * 18) * (j / discRings);
    return [Math.cos(th) * rr, y, Math.sin(th) * rr];
  };
  for (let j = 0; j < discRings; j++) {
    for (let i = 0; i < discSegs; i++) {
      const p00 = lavaVert(i, j), p10 = lavaVert(i + 1, j), p01 = lavaVert(i, j + 1), p11 = lavaVert(i + 1, j + 1);
      b.push(p00, [0, 1, 0], 3); b.push(p01, [0, 1, 0], 3); b.push(p10, [0, 1, 0], 3);
      b.push(p10, [0, 1, 0], 3); b.push(p01, [0, 1, 0], 3); b.push(p11, [0, 1, 0], 3);
    }
  }
  return b.finish();
}

// ------------------------------------------------------------- slot machine --
// Traditional 3D slot machine (EXTOBJ kind 8): red lacquer cabinet, three
// cylindrical spinning reels with painted symbols (7 / BAR / cherry / bell /
// diamond / lemon), gold window frame + dividers, marquee with 777 sign face
// and blinking bulbs, coin tray, and a chrome side lever with red knob.
// Base sits on y = 0, front faces +Z, height ~1.46, width ~1.0.
// Part ids: 0 cabinet, 1-3 reels, 4 lever arm, 5 gold trim, 6 marquee bulbs,
// 7 dark interior/tray/slot, 8 lever knob, 9 glowing 777 sign face.
// EXTOBJ_VS spins parts 1-3 around their X-axis drum centres and swings parts
// 4 + 8 around the side lever pivot; EXTOBJ_FS paints all materials/symbols.
export const SLOT_MACHINE_DIMS = {
  height: 1.46, halfWidth: 0.5, baseY: 0.0,
  reelRadius: 0.155, reelHalfWidth: 0.092,
  reelX: [-0.21, 0, 0.21], reelY: 0.66, reelZ: 0.12,
  leverPivot: [0.53, 0.86, 0.0],
};

function addBox(b, x0, x1, y0, y1, z0, z1, part) {
  const quad = (p0, p1, p2, p3, n) => {
    b.push(p0, n, part); b.push(p1, n, part); b.push(p2, n, part);
    b.push(p0, n, part); b.push(p2, n, part); b.push(p3, n, part);
  };
  quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);   // front +Z
  quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);  // back -Z
  quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);   // +X
  quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);  // -X
  quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);   // +Y
  quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);  // -Y
}

function addCylinderX(b, cx, cy, cz, r, halfW, segs, part, capPart = part) {
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU;
    const y0 = Math.cos(a0) * r, z0 = Math.sin(a0) * r;
    const y1 = Math.cos(a1) * r, z1 = Math.sin(a1) * r;
    const n0 = [0, Math.cos(a0), Math.sin(a0)], n1 = [0, Math.cos(a1), Math.sin(a1)];
    const p0 = [cx - halfW, cy + y0, cz + z0], p1 = [cx + halfW, cy + y0, cz + z0];
    const p2 = [cx + halfW, cy + y1, cz + z1], p3 = [cx - halfW, cy + y1, cz + z1];
    b.push(p0, n0, part); b.push(p1, n0, part); b.push(p2, n1, part);
    b.push(p0, n0, part); b.push(p2, n1, part); b.push(p3, n1, part);
  }
  for (const side of [-1, 1]) {
    const x = cx + side * halfW, n = [side, 0, 0];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU;
      const c = [x, cy, cz];
      const p0 = [x, cy + Math.cos(a0) * r, cz + Math.sin(a0) * r];
      const p1 = [x, cy + Math.cos(a1) * r, cz + Math.sin(a1) * r];
      b.push(c, n, capPart); b.push(p0, n, capPart); b.push(p1, n, capPart);
    }
  }
}

function addCylinderY(b, cx, y0, y1, cz, r, segs, part, capPart = part) {
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU;
    const x0 = Math.cos(a0) * r, z0 = Math.sin(a0) * r;
    const x1 = Math.cos(a1) * r, z1 = Math.sin(a1) * r;
    const n0 = [Math.cos(a0), 0, Math.sin(a0)], n1 = [Math.cos(a1), 0, Math.sin(a1)];
    const p0 = [cx + x0, y0, cz + z0], p1 = [cx + x1, y0, cz + z1];
    const p2 = [cx + x1, y1, cz + z1], p3 = [cx + x0, y1, cz + z0];
    b.push(p0, n0, part); b.push(p1, n0, part); b.push(p2, n1, part);
    b.push(p0, n0, part); b.push(p2, n1, part); b.push(p3, n1, part);
  }
  for (const side of [0, 1]) {
    const ny = side === 0 ? -1 : 1, y = side === 0 ? y0 : y1, n = [0, ny, 0];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU;
      const c = [cx, y, cz];
      const p0 = [cx + Math.cos(a0) * r, y, cz + Math.sin(a0) * r];
      const p1 = [cx + Math.cos(a1) * r, y, cz + Math.sin(a1) * r];
      b.push(c, n, capPart); b.push(p0, n, capPart); b.push(p1, n, capPart);
    }
  }
}

function addSphereAt(b, cx, cy, cz, r, segs, rings, part) {
  const P = [], N = [];
  for (let j = 0; j <= rings; j++) {
    const ph = (j / rings) * Math.PI, sp = Math.sin(ph), cp = Math.cos(ph);
    const rowP = [], rowN = [];
    for (let i = 0; i <= segs; i++) {
      const th = (i / segs) * TAU;
      const nx = Math.cos(th) * sp, ny = cp, nz = Math.sin(th) * sp;
      rowP.push([cx + nx * r, cy + ny * r, cz + nz * r]);
      rowN.push([nx, ny, nz]);
    }
    P.push(rowP); N.push(rowN);
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < segs; i++) {
      const a = [P[j][i], N[j][i]], bq = [P[j][i + 1], N[j][i + 1]];
      const c = [P[j + 1][i], N[j + 1][i]], d = [P[j + 1][i + 1], N[j + 1][i + 1]];
      if (j === 0) { b.push(a[0], a[1], part); b.push(c[0], c[1], part); b.push(d[0], d[1], part); }
      else if (j === rings - 1) { b.push(a[0], a[1], part); b.push(c[0], c[1], part); b.push(bq[0], bq[1], part); }
      else {
        b.push(a[0], a[1], part); b.push(c[0], c[1], part); b.push(bq[0], bq[1], part);
        b.push(bq[0], bq[1], part); b.push(c[0], c[1], part); b.push(d[0], d[1], part);
      }
    }
  }
}

export function buildSlotMachineMesh() {
  const b = makeBuilder();
  const { reelRadius: R, reelHalfWidth: HW, reelX: RX, reelY: RY, reelZ: RZ, leverPivot: PIV } = SLOT_MACHINE_DIMS;
  // Feet / plinth (dark metal)
  addBox(b, -0.44, -0.34, 0.0, 0.06, -0.22, 0.20, 7);
  addBox(b, 0.34, 0.44, 0.0, 0.06, -0.22, 0.20, 7);
  // Lower red cabinet
  addBox(b, -0.47, 0.47, 0.06, 0.46, -0.27, 0.25, 0);
  // Side pillars flanking the reel window
  addBox(b, -0.47, -0.35, 0.46, 1.0, -0.27, 0.25, 0);
  addBox(b, 0.35, 0.47, 0.46, 1.0, -0.27, 0.25, 0);
  // Fascia above / below the reels
  addBox(b, -0.35, 0.35, 0.80, 1.0, 0.14, 0.25, 0);
  addBox(b, -0.35, 0.35, 0.46, 0.52, 0.14, 0.25, 0);
  // Dark interior back / floor / ceiling behind the reels
  addBox(b, -0.35, 0.35, 0.46, 1.0, -0.27, -0.04, 7);
  addBox(b, -0.35, 0.35, 0.52, 0.54, -0.04, 0.16, 7);
  addBox(b, -0.35, 0.35, 0.78, 0.80, -0.04, 0.16, 7);
  // Three spinning reel drums (parts 1-3)
  for (let i = 0; i < 3; i++) addCylinderX(b, RX[i], RY, RZ, R, HW, 36, 1 + i, 7);
  // Gold window frame + reel dividers
  addBox(b, -0.118, -0.104, 0.50, 0.82, 0.22, 0.30, 5);
  addBox(b, 0.104, 0.118, 0.50, 0.82, 0.22, 0.30, 5);
  addBox(b, -0.35, 0.35, 0.795, 0.835, 0.24, 0.30, 5);
  addBox(b, -0.35, 0.35, 0.485, 0.525, 0.24, 0.30, 5);
  addBox(b, -0.35, -0.325, 0.52, 0.80, 0.24, 0.30, 5);
  addBox(b, 0.325, 0.35, 0.52, 0.80, 0.24, 0.30, 5);
  // Upper cabinet + marquee housing + gold crown
  addBox(b, -0.47, 0.47, 1.0, 1.16, -0.27, 0.25, 0);
  addBox(b, -0.5, 0.5, 1.16, 1.42, -0.29, 0.27, 0);
  addBox(b, -0.5, 0.5, 1.42, 1.46, -0.30, 0.28, 5);
  // Gold marquee frame around the 777 sign
  addBox(b, -0.44, 0.44, 1.19, 1.22, 0.27, 0.295, 5);
  addBox(b, -0.44, 0.44, 1.36, 1.39, 0.27, 0.295, 5);
  addBox(b, -0.44, -0.41, 1.22, 1.36, 0.27, 0.295, 5);
  addBox(b, 0.41, 0.44, 1.22, 1.36, 0.27, 0.295, 5);
  // Glowing 777 sign face
  addBox(b, -0.41, 0.41, 1.22, 1.36, 0.262, 0.282, 9);
  // Warm marquee bulbs around the frame
  for (let i = 0; i < 5; i++) {
    const x = -0.4 + i * 0.2;
    addSphereAt(b, x, 1.405, 0.288, 0.026, 6, 4, 6);
    addSphereAt(b, x, 1.175, 0.288, 0.026, 6, 4, 6);
  }
  for (const y of [1.24, 1.31, 1.38]) {
    addSphereAt(b, -0.47, y, 0.28, 0.024, 6, 4, 6);
    addSphereAt(b, 0.47, y, 0.28, 0.024, 6, 4, 6);
  }
  // Coin tray with gold lip, coin slot plate + dark slot
  addBox(b, -0.30, 0.30, 0.14, 0.22, 0.25, 0.33, 7);
  addBox(b, -0.32, 0.32, 0.22, 0.25, 0.25, 0.345, 5);
  addBox(b, -0.32, -0.29, 0.14, 0.22, 0.25, 0.345, 5);
  addBox(b, 0.29, 0.32, 0.14, 0.22, 0.25, 0.345, 5);
  addBox(b, -0.32, 0.32, 0.12, 0.14, 0.25, 0.345, 5);
  addBox(b, -0.12, 0.12, 0.31, 0.39, 0.25, 0.275, 5);
  addBox(b, -0.05, 0.05, 0.345, 0.36, 0.275, 0.282, 7);
  // Side lever mounting plate + gold pivot hub
  addBox(b, 0.47, 0.51, 0.78, 0.94, -0.08, 0.08, 5);
  addCylinderX(b, 0.52, PIV[1], PIV[2], 0.055, 0.04, 16, 5, 5);
  // Chrome lever arm (part 4) + glossy red knob (part 8) — animated in VS
  addCylinderY(b, PIV[0], PIV[1], 1.33, PIV[2], 0.024, 12, 4, 4);
  addSphereAt(b, PIV[0], 1.36, PIV[2], 0.075, 12, 8, 8);
  return b.finish();
}

// ----------------------------------------------------------------- matrices --
// M = T(x,y,z) * Ry(yaw) * Rx(spin) * S(radius), column-major 16 floats.
export function writeExtObjectMatrix(out, x, y, z, radius, yaw, spin) {
  const s = radius;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cx = Math.cos(spin), sx = Math.sin(spin);
  // column 0 = Ry*Rx * (1,0,0) = (cy, 0, -sy)
  out[0] = cy * s; out[1] = 0; out[2] = -sy * s; out[3] = 0;
  // column 1 = Ry*Rx * (0,1,0) = (sy*sx, cx, cy*sx)
  out[4] = sy * sx * s; out[5] = cx * s; out[6] = cy * sx * s; out[7] = 0;
  // column 2 = Ry*Rx * (0,0,1) = (sy*cx, -sx, cy*cx)
  out[8] = sy * cx * s; out[9] = -sx * s; out[10] = cy * cx * s; out[11] = 0;
  out[12] = x; out[13] = y; out[14] = z; out[15] = 1;
  return out;
}

export function extObjectMatrix(x, y, z, radius, yaw = 0, spin = 0) {
  return writeExtObjectMatrix(new Float32Array(16), x, y, z, radius, yaw, spin);
}

// Maps projectile behavior strings to EXTOBJ kind ids / mesh keys / defaults.
export const EXT_OBJECT_KIND = {
  bowling: 0,
  coconut: 1,
  coconutHalf: 2,
  beachball: 3,
  gumball: 4,
  pumpkin: 5,
  asteroid: 6,
  asteroidShard: 6,
};
export const EXT_OBJECT_MESH = {
  bowling: 'bowling',
  coconut: 'coconut',
  coconutHalf: 'coconutHalf',
  beachball: 'beachball',
  gumball: 'gumball',
  pumpkin: 'pumpkin',
  asteroid: 'asteroid',
  asteroidShard: 'asteroid',
};
