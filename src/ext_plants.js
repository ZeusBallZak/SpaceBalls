// Procedural 3D meshes for the extended arsenal's plants and reef props:
// Maple Tree, Willow Tree, Coral Reef and Cactus. They are real vertex-coloured
// 3D meshes (like the Sakura cherry blossom tree) drawn by the EXTPLANT
// program in src/ext_render.js instead of stacks of flat billboard sprites.
//
// Every mesh is a non-indexed triangle list with four per-vertex attributes:
//   positions (3), normals (3), colors (3), parts (1, material id):
//     0 = bark / wood
//     1 = foliage (maple + willow canopy, willow vines)
//     2 = blossom / flower / coral tips / anemones / sea fans
//     3 = cactus skin (ribs + speckles in the fragment shader)
//     4 = coral body (pores + soft bioluminescent rim)
// Mesh local space: y = 0 is the base (floor / surface), +y is up, unit scale
// is metres. Callers place them with extPlantMatrix().

const TAU = Math.PI * 2;
const lerp3 = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const lighten = (c, k = 0.35) => [
  Math.min(1, c[0] + (1 - c[0]) * k),
  Math.min(1, c[1] + (1 - c[1]) * k),
  Math.min(1, c[2] + (1 - c[2]) * k),
];

// Per-kind rendering hints (used by the renderer and tests).
export const EXT_PLANT_INFO = {
  maple: { height: 2.1, sway: 0.95 },
  willow: { height: 2.0, sway: 1.3 },
  coral: { height: 0.95, sway: 0.55 },
  cactus: { height: 0.78, sway: 0.16 },
};

// Deterministic yaw derived from the existing random seed without consuming
// any RNG values (keeps gameplay / other visuals deterministic).
export function extPlantYaw(seed) {
  const s = Number.isFinite(seed) ? seed : 0;
  return (((s * 2.399963229728653) % TAU) + TAU) % TAU;
}

// Writes T(x, y, z) * Ry(yaw) * S(scale) into a 16-float column-major matrix.
export function writeExtPlantMatrix(out, x, y, z, yaw, scale) {
  const s = Math.max(0.0001, scale);
  const c = Math.cos(yaw) * s;
  const sn = Math.sin(yaw) * s;
  out[0] = c; out[1] = 0; out[2] = -sn; out[3] = 0;
  out[4] = 0; out[5] = s; out[6] = 0; out[7] = 0;
  out[8] = sn; out[9] = 0; out[10] = c; out[11] = 0;
  out[12] = x; out[13] = y; out[14] = z; out[15] = 1;
  return out;
}

export function extPlantMatrix(x, y, z, yaw = 0, scale = 1) {
  return writeExtPlantMatrix(new Float32Array(16), x, y, z, yaw, scale);
}

function makeBuilder(seed0) {
  const positions = [];
  const normals = [];
  const colors = [];
  const parts = [];
  let seed = seed0 >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const push = (p, n, c, part) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
    colors.push(c[0], c[1], c[2]);
    parts.push(part);
  };

  // Tapered cylinder tube from A (radius rA) to B (radius rB) with smooth
  // outward normals and a colour gradient cA -> cB.
  const addTube = (A, B, rA, rB, cA, cB, part, segs = 8) => {
    const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const wx = dx / len, wy = dy / len, wz = dz / len;
    // perpendicular basis (u, v) around the axis
    let ux = 0, uy = 1, uz = 0;
    if (Math.abs(wy) > 0.9) { ux = 1; uy = 0; uz = 0; }
    let nx = wy * uz - wz * uy, ny = wz * ux - wx * uz, nz = wx * uy - wy * ux;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const vx = wy * nz - wz * ny, vy = wz * nx - wx * nz, vz = wx * ny - wy * nx;
    const ring = (base, r, ang) => {
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const ox = nx * ca + vx * sa, oy = ny * ca + vy * sa, oz = nz * ca + vz * sa;
      return { p: [base[0] + ox * r, base[1] + oy * r, base[2] + oz * r], n: [ox, oy, oz] };
    };
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * TAU;
      const a1 = ((i + 1) / segs) * TAU;
      const A0 = ring(A, rA, a0), A1 = ring(A, rA, a1);
      const B0 = ring(B, rB, a0), B1 = ring(B, rB, a1);
      push(A0.p, A0.n, cA, part); push(B0.p, B0.n, cB, part); push(A1.p, A1.n, cA, part);
      push(A1.p, A1.n, cA, part); push(B0.p, B0.n, cB, part); push(B1.p, B1.n, cB, part);
    }
  };

  // Lumpy ellipsoid blob with smooth normals and top-lit colour variation.
  const addBlob = (cx, cy, cz, rx, ry, rz, colLo, colHi, part, segs = 12, rings = 8, lump = 0.1) => {
    const P = (i, j) => {
      const th = (i / segs) * TAU;
      const ph = (j / rings) * Math.PI; // 0 = top .. PI = bottom
      const sp = Math.sin(ph), cp = Math.cos(ph);
      const jitter = 1 - lump * 0.8 + lump * (0.5 + 0.5 * Math.sin(th * 3.0 + j * 1.7) * Math.cos(ph * 2.3 + i * 0.9)) + lump * 0.35 * rand();
      const x = Math.cos(th) * sp * rx * jitter;
      const y = cp * ry * jitter;
      const z = Math.sin(th) * sp * rz * jitter;
      const n = [x / (rx * rx), y / (ry * ry), z / (rz * rz)];
      const nlen = Math.hypot(n[0], n[1], n[2]) || 1;
      n[0] /= nlen; n[1] /= nlen; n[2] /= nlen;
      const up = Math.max(0, Math.min(1, (y / ry + 1) * 0.5));
      const col = lerp3(colLo, colHi, 0.26 + 0.68 * up + 0.05 * (rand() - 0.5));
      return { p: [cx + x, cy + y, cz + z], n, col };
    };
    const grid = [];
    for (let j = 0; j <= rings; j++) {
      const row = [];
      for (let i = 0; i <= segs; i++) row.push(P(i, j));
      grid.push(row);
    }
    for (let j = 0; j < rings; j++) {
      for (let i = 0; i < segs; i++) {
        const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i], d = grid[j + 1][i + 1];
        push(a.p, a.n, a.col, part); push(c.p, c.n, c.col, part); push(b.p, b.n, b.col, part);
        push(b.p, b.n, b.col, part); push(c.p, c.n, c.col, part); push(d.p, d.n, d.col, part);
      }
    }
  };

  const finish = () => ({
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    parts: new Float32Array(parts),
    count: positions.length / 3,
  });
  return { rand, addTube, addBlob, push, finish };
}

// ------------------------------------------------------------ Maple tree -----
// Autumn maple: curving bark trunk, six main limbs with twigs and a full
// crown of lumpy red / orange / gold foliage clusters.
export function buildMapleTreeMesh() {
  const b = makeBuilder(0x4d41504c);
  const { addTube, addBlob } = b;
  const barkLo = [0.24, 0.13, 0.075], barkMid = [0.37, 0.22, 0.125], barkHi = [0.5, 0.32, 0.18];

  const trunk = [
    [0, 0, 0, 0.17],
    [0.02, 0.16, 0.01, 0.142],
    [0.045, 0.34, 0.02, 0.118],
    [0.02, 0.54, 0.005, 0.102],
    [-0.015, 0.72, -0.01, 0.09],
    [0.01, 0.9, 0.005, 0.078],
    [0.03, 1.04, 0.02, 0.068],
  ];
  for (let k = 0; k < trunk.length - 1; k++) {
    const a = trunk[k], c = trunk[k + 1];
    const t0 = k / (trunk.length - 1), t1 = (k + 1) / (trunk.length - 1);
    addTube(
      [a[0], a[1], a[2]], [c[0], c[1], c[2]], a[3], c[3],
      lerp3(barkLo, barkMid, Math.min(1, t0 * 2)), lerp3(barkMid, barkHi, Math.max(0, t1 * 2 - 1)), 0, 12
    );
  }

  const top = [0.03, 1.0, 0.02];
  const branches = [
    [0.7, 1.62, 0.34],
    [-0.62, 1.66, 0.42],
    [0.12, 1.8, -0.66],
    [-0.68, 1.58, -0.42],
    [0.52, 1.56, -0.52],
    [-0.1, 1.9, 0.38],
  ];
  for (let k = 0; k < branches.length; k++) {
    const end = branches[k];
    const start = [top[0] + (k % 2 ? 0.025 : -0.025), 0.9 + k * 0.028, top[2]];
    const m1 = [
      start[0] + (end[0] - start[0]) * 0.34 + (b.rand() - 0.5) * 0.08,
      start[1] + (end[1] - start[1]) * 0.36 + 0.05 + b.rand() * 0.05,
      start[2] + (end[2] - start[2]) * 0.34 + (b.rand() - 0.5) * 0.08,
    ];
    const m2 = [
      start[0] + (end[0] - start[0]) * 0.68 + (b.rand() - 0.5) * 0.1,
      start[1] + (end[1] - start[1]) * 0.7 + 0.04 + b.rand() * 0.05,
      start[2] + (end[2] - start[2]) * 0.68 + (b.rand() - 0.5) * 0.1,
    ];
    addTube(start, m1, 0.058, 0.045, barkMid, lerp3(barkMid, barkHi, 0.65), 0, 10);
    addTube(m1, m2, 0.045, 0.031, lerp3(barkMid, barkHi, 0.65), barkHi, 0, 10);
    addTube(m2, end, 0.031, 0.015, barkHi, lerp3(barkHi, barkLo, 0.25), 0, 10);
    const twig1 = [
      m1[0] + (b.rand() - 0.5) * 0.3 + (k % 2 ? 0.1 : -0.1),
      m1[1] + 0.13 + b.rand() * 0.12,
      m1[2] + (b.rand() - 0.5) * 0.3 + 0.07,
    ];
    const twig2 = [
      m2[0] + (b.rand() - 0.5) * 0.28 - (k % 2 ? 0.08 : -0.08),
      m2[1] + 0.1 + b.rand() * 0.1,
      m2[2] + (b.rand() - 0.5) * 0.28 - 0.06,
    ];
    addTube(m1, twig1, 0.022, 0.009, barkHi, lerp3(barkHi, barkLo, 0.2), 0, 6);
    addTube(m2, twig2, 0.02, 0.008, barkHi, lerp3(barkHi, barkLo, 0.2), 0, 6);
  }

  // 17 main foliage clusters + 7 tucked detail clusters (red / orange / gold).
  const blobs = [
    [0, 1.62, 0, 0.5, 0.38, 0.5],
    [0.5, 1.56, 0.14, 0.44, 0.35, 0.44],
    [-0.48, 1.57, 0.16, 0.45, 0.35, 0.44],
    [0.08, 1.58, -0.5, 0.44, 0.35, 0.44],
    [0.05, 1.56, 0.52, 0.43, 0.34, 0.42],
    [0.72, 1.43, -0.38, 0.38, 0.31, 0.38],
    [-0.72, 1.41, -0.38, 0.39, 0.32, 0.38],
    [0.76, 1.4, 0.38, 0.36, 0.3, 0.36],
    [-0.74, 1.39, 0.4, 0.37, 0.31, 0.37],
    [-0.3, 1.82, 0.0, 0.38, 0.3, 0.37],
    [0.32, 1.8, 0.06, 0.37, 0.29, 0.37],
    [0.5, 1.17, 0.26, 0.3, 0.25, 0.3],
    [-0.52, 1.16, 0.24, 0.3, 0.25, 0.3],
    [0.2, 1.17, -0.46, 0.3, 0.25, 0.3],
    [-0.26, 1.2, -0.44, 0.3, 0.25, 0.3],
    [0.04, 1.15, 0.54, 0.29, 0.24, 0.29],
    [0.02, 1.9, 0.0, 0.31, 0.25, 0.31],
  ];
  const detail = [
    [0.36, 1.62, 0.68, 0.21, 0.19, 0.21],
    [-0.4, 1.6, 0.64, 0.21, 0.19, 0.21],
    [0.7, 1.74, -0.08, 0.21, 0.19, 0.21],
    [-0.72, 1.72, 0.0, 0.21, 0.19, 0.21],
    [0.18, 1.96, -0.32, 0.2, 0.18, 0.2],
    [-0.2, 1.96, 0.28, 0.2, 0.18, 0.2],
    [0.02, 1.07, 0.5, 0.22, 0.18, 0.2],
  ];
  const palettes = [
    [[0.78, 0.14, 0.07], [1.0, 0.44, 0.2]],
    [[0.9, 0.3, 0.05], [1.0, 0.66, 0.2]],
    [[0.92, 0.48, 0.07], [1.0, 0.82, 0.32]],
    [[0.86, 0.2, 0.08], [1.0, 0.52, 0.2]],
  ];
  const order = [0, 1, 0, 2, 1, 3, 0, 2, 1, 2, 0, 1, 0, 3, 1, 2, 0];
  for (let k = 0; k < blobs.length; k++) {
    const q = blobs[k];
    const pal = palettes[order[k % order.length]];
    addBlob(q[0], q[1], q[2], q[3], q[4], q[5], pal[0], pal[1], 1, 14, 9, 0.12);
  }
  for (let k = 0; k < detail.length; k++) {
    const q = detail[k];
    const pal = palettes[order[(k * 2 + 1) % order.length]];
    addBlob(q[0], q[1], q[2], q[3], q[4], q[5], pal[0], pal[1], 1, 10, 6, 0.12);
  }
  return b.finish();
}

// ----------------------------------------------------------- Willow tree -----
// Weeping willow: gnarled grey-bark trunk, arching limbs and soft green crown
// with 18 long hanging vine strands studded with leafy buds.
export function buildWillowTreeMesh() {
  const b = makeBuilder(0x57494c4c);
  const { addTube, addBlob } = b;
  const barkLo = [0.2, 0.17, 0.12], barkMid = [0.33, 0.28, 0.2], barkHi = [0.46, 0.4, 0.3];

  const trunk = [
    [0, 0, 0, 0.19],
    [0.03, 0.16, 0.02, 0.155],
    [-0.02, 0.34, 0.03, 0.125],
    [0.03, 0.52, 0.0, 0.108],
    [0.08, 0.7, -0.02, 0.092],
    [0.02, 0.88, 0.01, 0.08],
  ];
  for (let k = 0; k < trunk.length - 1; k++) {
    const a = trunk[k], c = trunk[k + 1];
    const t0 = k / (trunk.length - 1), t1 = (k + 1) / (trunk.length - 1);
    addTube(
      [a[0], a[1], a[2]], [c[0], c[1], c[2]], a[3], c[3],
      lerp3(barkLo, barkMid, Math.min(1, t0 * 2)), lerp3(barkMid, barkHi, Math.max(0, t1 * 2 - 1)), 0, 12
    );
  }

  const top = [0.02, 0.86, 0.01];
  // Arching limbs: rise toward a peak then droop outward at the tip.
  const limbs = [
    { end: [0.82, 1.42, 0.36], peak: 1.62 },
    { end: [-0.78, 1.4, 0.48], peak: 1.66 },
    { end: [0.16, 1.34, -0.84], peak: 1.72 },
    { end: [-0.8, 1.36, -0.46], peak: 1.6 },
    { end: [0.66, 1.38, -0.56], peak: 1.62 },
    { end: [-0.12, 1.46, 0.72], peak: 1.76 },
  ];
  for (let k = 0; k < limbs.length; k++) {
    const lm = limbs[k];
    const end = lm.end;
    const start = [top[0] + (k % 2 ? 0.02 : -0.02), 0.8 + k * 0.02, top[2]];
    const m1 = [
      start[0] + (end[0] - start[0]) * 0.34 + (b.rand() - 0.5) * 0.08,
      start[1] + (lm.peak - start[1]) * 0.72 + (b.rand() - 0.5) * 0.04,
      start[2] + (end[2] - start[2]) * 0.34 + (b.rand() - 0.5) * 0.08,
    ];
    const m2 = [
      start[0] + (end[0] - start[0]) * 0.68 + (b.rand() - 0.5) * 0.1,
      lm.peak - 0.03 + (b.rand() - 0.5) * 0.05,
      start[2] + (end[2] - start[2]) * 0.68 + (b.rand() - 0.5) * 0.1,
    ];
    addTube(start, m1, 0.062, 0.05, barkMid, lerp3(barkMid, barkHi, 0.65), 0, 10);
    addTube(m1, m2, 0.05, 0.035, lerp3(barkMid, barkHi, 0.65), barkHi, 0, 10);
    addTube(m2, end, 0.035, 0.016, barkHi, lerp3(barkHi, barkLo, 0.25), 0, 8);
    // drooping secondary twigs
    for (let s = 0; s < 2; s++) {
      const from = s === 0 ? m1 : m2;
      const side = (s === 0 ? 1 : -1) * (k % 2 ? 1 : -1);
      const twig = [
        from[0] + (end[2] - start[2]) * 0.14 * side + (b.rand() - 0.5) * 0.12,
        from[1] + 0.05 - b.rand() * 0.08,
        from[2] - (end[0] - start[0]) * 0.14 * side + (b.rand() - 0.5) * 0.12,
      ];
      addTube(from, twig, 0.022, 0.008, barkHi, lerp3(barkHi, barkLo, 0.2), 0, 6);
    }
  }

  // Soft green crown mounds.
  const blobs = [
    [0, 1.62, 0, 0.52, 0.36, 0.52],
    [0.48, 1.56, 0.16, 0.44, 0.32, 0.44],
    [-0.46, 1.57, 0.18, 0.45, 0.32, 0.44],
    [0.08, 1.58, -0.48, 0.44, 0.32, 0.44],
    [0.05, 1.56, 0.5, 0.43, 0.31, 0.42],
    [0.62, 1.46, -0.34, 0.36, 0.28, 0.36],
    [-0.64, 1.44, -0.36, 0.37, 0.29, 0.36],
    [0.6, 1.45, 0.42, 0.35, 0.28, 0.35],
    [-0.6, 1.44, 0.44, 0.36, 0.28, 0.36],
    [-0.24, 1.74, 0.02, 0.34, 0.26, 0.33],
    [0.26, 1.72, 0.06, 0.33, 0.25, 0.33],
  ];
  const palettes = [
    [[0.22, 0.44, 0.18], [0.58, 0.8, 0.34]],
    [[0.27, 0.5, 0.2], [0.68, 0.86, 0.4]],
    [[0.2, 0.4, 0.17], [0.5, 0.72, 0.32]],
    [[0.3, 0.54, 0.24], [0.74, 0.9, 0.46]],
  ];
  for (let k = 0; k < blobs.length; k++) {
    const q = blobs[k];
    const pal = palettes[(k * 3 + (k % 2)) % palettes.length];
    addBlob(q[0], q[1], q[2], q[3], q[4], q[5], pal[0], pal[1], 1, 14, 9, 0.12);
  }

  // 18 hanging vine strands with leafy buds along them and at their tips.
  const cTop = [0.3, 0.6, 0.26], cMid = [0.52, 0.82, 0.36], cTip = [0.84, 0.94, 0.48];
  for (let k = 0; k < 18; k++) {
    const a = k * 2.3999632297 + b.rand() * 0.35;
    const rr = 0.34 + b.rand() * 0.3;
    const topY = 1.46 + b.rand() * 0.18;
    const len = 0.62 + b.rand() * 0.48;
    const drift = 0.02 + b.rand() * 0.05;
    const segs = 5;
    let prev = [Math.cos(a) * rr, topY, Math.sin(a) * rr];
    for (let m = 1; m <= segs; m++) {
      const kk = m / segs;
      const ang2 = a + 0.35 * Math.sin(kk * 3 + k);
      const next = [Math.cos(ang2) * (rr + drift * kk), topY - len * kk, Math.sin(ang2) * (rr + drift * kk)];
      const cA = kk < 0.5 ? lerp3(cTop, cMid, kk * 2) : lerp3(cMid, cTip, (kk - 0.5) * 2);
      const cB = kk < 0.5 ? lerp3(cTop, cMid, Math.min(1, kk * 2 + 0.4)) : lerp3(cMid, cTip, Math.min(1, (kk - 0.5) * 2 + 0.4));
      const rA = Math.max(0.006, 0.026 - kk * 0.014);
      const rB = Math.max(0.006, 0.026 - (kk + 0.2) * 0.014);
      addTube(prev, next, rA, rB, cA, cB, 1, 5);
      if (m === 2 || m === 4 || m === segs) {
        addBlob(next[0], next[1], next[2], 0.055, 0.075, 0.055, [0.5, 0.82, 0.36], [0.86, 0.95, 0.5], 1, 6, 4, 0.14);
      }
      prev = next;
    }
  }
  return b.finish();
}

// ------------------------------------------------------------ Coral reef -----
// Colourful 3D reef: rocky base, five branching corals with glowing tips, sea
// fans, tube sponges and five anemones with waving tentacles.
export function buildCoralReefMesh() {
  const b = makeBuilder(0x434f524c);
  const { addTube, addBlob } = b;

  // rocky base mound
  addBlob(0, 0.045, 0, 0.34, 0.1, 0.3, [0.26, 0.29, 0.34], [0.46, 0.5, 0.56], 4, 12, 6, 0.12);
  addBlob(0.22, 0.05, -0.16, 0.18, 0.08, 0.18, [0.28, 0.3, 0.36], [0.5, 0.52, 0.58], 4, 10, 5, 0.12);
  addBlob(-0.2, 0.05, 0.16, 0.2, 0.085, 0.19, [0.26, 0.3, 0.34], [0.48, 0.52, 0.58], 4, 10, 5, 0.12);

  const palettes = [
    [[0.86, 0.28, 0.48], [1.0, 0.64, 0.78]],
    [[0.42, 0.24, 0.68], [0.78, 0.55, 0.98]],
    [[0.08, 0.46, 0.52], [0.36, 0.86, 0.86]],
    [[0.78, 0.28, 0.1], [1.0, 0.64, 0.26]],
    [[0.82, 0.22, 0.3], [1.0, 0.55, 0.62]],
  ];

  // five branching corals
  const bases = [
    [-0.16, 0, -0.06, 0.16, 0],
    [0.17, 0, -0.08, 0.12, 1],
    [0.02, 0, 0.16, 0.14, 2],
    [-0.22, 0, 0.16, 0.1, 3],
    [0.22, 0, 0.15, 0.12, 4],
  ];
  for (let c = 0; c < bases.length; c++) {
    const [bx, by, bz, rad, pi] = bases[c];
    const pal = palettes[pi % palettes.length];
    const dirA = c * 1.25 + 0.4;
    const lean = 0.12 + (c % 3) * 0.05;
    const p0 = [bx, by + 0.08, bz];
    const p1 = [bx + Math.cos(dirA) * lean * 0.5, 0.26 + (c % 2) * 0.05, bz + Math.sin(dirA) * lean * 0.5];
    const p2 = [bx + Math.cos(dirA) * lean, 0.5 + (c % 3) * 0.06, bz + Math.sin(dirA) * lean];
    const p3 = [p2[0] + Math.cos(dirA + 0.5) * 0.05, p2[1] + 0.16 + (c % 2) * 0.04, p2[2] + Math.sin(dirA + 0.5) * 0.05];
    addTube(p0, p1, rad * 0.95, rad * 0.75, pal[0], lerp3(pal[0], pal[1], 0.45), 4, 9);
    addTube(p1, p2, rad * 0.75, rad * 0.58, lerp3(pal[0], pal[1], 0.45), lerp3(pal[0], pal[1], 0.8), 4, 9);
    addTube(p2, p3, rad * 0.58, rad * 0.36, lerp3(pal[0], pal[1], 0.8), pal[1], 4, 8);
    addBlob(p3[0], p3[1] + 0.03, p3[2], rad * 0.45, rad * 0.42, rad * 0.45, pal[1], lighten(pal[1], 0.35), 2, 8, 5, 0.12);
    // side branches
    for (let s = 0; s < 2; s++) {
      const from = s === 0 ? p1 : p2;
      const sa = dirA + (s === 0 ? 1.6 : -1.4) + c * 0.3;
      const q1 = [from[0] + Math.cos(sa) * 0.08, from[1] + 0.1, from[2] + Math.sin(sa) * 0.08];
      const q2 = [from[0] + Math.cos(sa) * 0.16, from[1] + 0.22 + (s % 2) * 0.04, from[2] + Math.sin(sa) * 0.16];
      addTube(from, q1, rad * 0.42, rad * 0.34, lerp3(pal[0], pal[1], 0.6), lerp3(pal[0], pal[1], 0.85), 4, 7);
      addTube(q1, q2, rad * 0.34, rad * 0.22, lerp3(pal[0], pal[1], 0.85), pal[1], 4, 7);
      addBlob(q2[0], q2[1] + 0.02, q2[2], rad * 0.32, rad * 0.3, rad * 0.32, pal[1], lighten(pal[1], 0.35), 2, 7, 4, 0.12);
    }
  }

  // three sea fans (thin tubes spreading in a vertical fan plane)
  const fans = [
    { x: -0.3, z: -0.16, ang: 0.5, colA: [0.92, 0.28, 0.12], colB: [1.0, 0.72, 0.3] },
    { x: 0.32, z: -0.1, ang: 2.1, colA: [0.84, 0.2, 0.5], colB: [1.0, 0.66, 0.84] },
    { x: 0.0, z: -0.3, ang: -1.2, colA: [0.6, 0.28, 0.86], colB: [0.94, 0.66, 1.0] },
  ];
  for (const f of fans) {
    const c = Math.cos(f.ang), s = Math.sin(f.ang);
    const base = [f.x, 0.08, f.z];
    for (let k = 0; k < 5; k++) {
      const spread = (k - 2) * 0.3;
      const len = 0.3 + (2 - Math.abs(k - 2)) * 0.08;
      const tipLocal = [Math.sin(spread) * len, Math.cos(spread) * len, 0];
      const midLocal = [tipLocal[0] * 0.55, tipLocal[1] * 0.55, 0];
      const mid = [base[0] + midLocal[0] * c + midLocal[2] * s, base[1] + midLocal[1], base[2] - midLocal[0] * s + midLocal[2] * c];
      const tip = [base[0] + tipLocal[0] * c + tipLocal[2] * s, base[1] + tipLocal[1], base[2] - tipLocal[0] * s + tipLocal[2] * c];
      addTube(base, mid, 0.022, 0.016, f.colA, lerp3(f.colA, f.colB, 0.5), 2, 5);
      addTube(mid, tip, 0.016, 0.008, lerp3(f.colA, f.colB, 0.5), f.colB, 2, 5);
      addBlob(tip[0], tip[1], tip[2], 0.03, 0.04, 0.03, f.colB, lighten(f.colB, 0.4), 2, 5, 3, 0.1);
    }
  }

  // five anemones with waving tentacles
  const anemSpots = [
    [-0.14, 0.22, 0.7], [0.2, 0.2, 0.3], [0.02, 0.0, 0.5], [-0.3, 0.02, 0.4], [0.14, -0.02, 0.6],
  ];
  const anemCols = [
    [[0.2, 0.7, 0.55], [0.6, 1.0, 0.8]],
    [[0.95, 0.35, 0.6], [1.0, 0.75, 0.86]],
    [[0.5, 0.35, 0.95], [0.85, 0.75, 1.0]],
    [[0.95, 0.6, 0.2], [1.0, 0.88, 0.4]],
  ];
  for (let a = 0; a < anemSpots.length; a++) {
    const [ax, az, scale] = anemSpots[a];
    const pal = anemCols[a % anemCols.length];
    addBlob(ax, 0.12, az, 0.085, 0.055, 0.085, pal[0], pal[1], 2, 8, 4, 0.12);
    for (let t = 0; t < 7; t++) {
      const ta = (t / 7) * TAU + a * 0.6;
      const root = [ax + Math.cos(ta) * 0.035, 0.15, az + Math.sin(ta) * 0.035];
      const tip = [ax + Math.cos(ta) * 0.075, 0.26 + 0.07 * scale + (t % 2) * 0.025, az + Math.sin(ta) * 0.075];
      addTube(root, tip, 0.017, 0.007, lerp3(pal[0], pal[1], 0.35), pal[1], 2, 5);
      addBlob(tip[0], tip[1] + 0.01, tip[2], 0.026, 0.03, 0.026, pal[1], lighten(pal[1], 0.35), 2, 5, 3, 0.12);
    }
  }

  // three tube sponges
  const sponges = [
    { x: 0.3, z: -0.1, h: 0.22, cA: [0.35, 0.3, 0.8], cB: [0.62, 0.58, 1.0] },
    { x: -0.32, z: -0.05, h: 0.14, cA: [0.9, 0.65, 0.2], cB: [1.0, 0.88, 0.45] },
    { x: -0.06, z: 0.28, h: 0.2, cA: [0.85, 0.35, 0.3], cB: [1.0, 0.7, 0.55] },
  ];
  for (const sp of sponges) {
    addTube([sp.x, 0.07, sp.z], [sp.x, 0.07 + sp.h, sp.z], 0.055, 0.075, sp.cA, sp.cB, 4, 9);
    addBlob(sp.x, 0.075 + sp.h, sp.z, 0.08, 0.026, 0.08, sp.cB, lighten(sp.cB, 0.4), 2, 8, 4, 0.08);
  }

  return b.finish();
}

// ---------------------------------------------------------------- Cactus -----
// Ribbed columnar cactus (built like the mushroom's 3D toadstools): the ribs
// are a real modulation of the section radius along the swept stem and arms,
// with crest-aligned areole spines, a waxy green skin (procedural ribs,
// mottling and areole dots in EXTPLANT_FS) and pink blossoms.
export function buildCactusMesh() {
  const b = makeBuilder(0x43414354);
  const { addTube, addBlob, push } = b;
  const gLo = [0.14, 0.42, 0.18], gMid = [0.27, 0.62, 0.29], gHi = [0.46, 0.78, 0.4];
  const RIBS = 8;
  const norm3 = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

  // Sweep a ribbed tube along a path of [x, y, z, radius] points. Section
  // radius is modulated by cos(RIBS * angle) so rib crests are real surface
  // geometry; smooth normals come from finite differences on the ring grid.
  const addRibbedTube = (pts, { segs = 40, amp = 0.085, phase = 0, capTop = true } = {}) => {
    const n = pts.length;
    const C = pts.map((p) => [p[0], p[1], p[2]]);
    const R = pts.map((p) => p[3]);
    const T = [];
    for (let i = 0; i < n; i++) {
      const a = C[Math.max(0, i - 1)], c = C[Math.min(n - 1, i + 1)];
      T.push(norm3(c[0] - a[0], c[1] - a[1], c[2] - a[2]));
    }
    // parallel-transport frame: N starts from +Z for vertical tubes, +Y otherwise
    const vert = Math.abs(T[0][1]) > 0.92;
    let nx = vert ? 0 : 0, ny = vert ? 0 : 1, nz = vert ? 1 : 0;
    const N = [], V = [];
    for (let i = 0; i < n; i++) {
      const t = T[i];
      const d = nx * t[0] + ny * t[1] + nz * t[2];
      nx -= t[0] * d; ny -= t[1] * d; nz -= t[2] * d;
      let l = Math.hypot(nx, ny, nz);
      if (l < 1e-4) { nx = -t[2]; ny = 0; nz = t[0]; l = Math.hypot(nx, ny, nz) || 1; }
      nx /= l; ny /= l; nz /= l;
      N.push([nx, ny, nz]);
      V.push([t[1] * nz - t[2] * ny, t[2] * nx - t[0] * nz, t[0] * ny - t[1] * nx]);
    }
    const colAt = (i) => lerp3(gLo, gHi, Math.pow(i / (n - 1), 0.85));
    const grid = [], vcol = [];
    for (let i = 0; i < n; i++) {
      const row = [], rowC = [], baseC = colAt(i);
      for (let j = 0; j < segs; j++) {
        const th = (j / segs) * TAU;
        const rib = 0.5 + 0.5 * Math.cos(RIBS * th + phase);
        const rad = R[i] * (1 + amp * Math.cos(RIBS * th + phase));
        const ct = Math.cos(th), st = Math.sin(th);
        row.push([
          C[i][0] + (N[i][0] * ct + V[i][0] * st) * rad,
          C[i][1] + (N[i][1] * ct + V[i][1] * st) * rad,
          C[i][2] + (N[i][2] * ct + V[i][2] * st) * rad,
        ]);
        // bake rib crest / groove shading into the vertex colours too
        const f = 0.64 + 0.44 * rib;
        rowC.push([Math.min(1, baseC[0] * f), Math.min(1, baseC[1] * f), Math.min(1, baseC[2] * f)]);
      }
      grid.push(row);
      vcol.push(rowC);
    }
    const nrm = [];
    for (let i = 0; i < n; i++) {
      const row = [];
      for (let j = 0; j < segs; j++) {
        const jm = (j - 1 + segs) % segs, jp = (j + 1) % segs;
        const im = Math.max(0, i - 1), ip = Math.min(n - 1, i + 1);
        const pu = [grid[i][jp][0] - grid[i][jm][0], grid[i][jp][1] - grid[i][jm][1], grid[i][jp][2] - grid[i][jm][2]];
        const pv = [grid[ip][j][0] - grid[im][j][0], grid[ip][j][1] - grid[im][j][1], grid[ip][j][2] - grid[im][j][2]];
        let nx2 = pu[1] * pv[2] - pu[2] * pv[1], ny2 = pu[2] * pv[0] - pu[0] * pv[2], nz2 = pu[0] * pv[1] - pu[1] * pv[0];
        const l = Math.hypot(nx2, ny2, nz2) || 1;
        nx2 /= l; ny2 /= l; nz2 /= l;
        const rx = grid[i][j][0] - C[i][0], ry = grid[i][j][1] - C[i][1], rz = grid[i][j][2] - C[i][2];
        if (nx2 * rx + ny2 * ry + nz2 * rz < 0) { nx2 = -nx2; ny2 = -ny2; nz2 = -nz2; }
        row.push([nx2, ny2, nz2]);
      }
      nrm.push(row);
    }
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < segs; j++) {
        const jp = (j + 1) % segs;
        push(grid[i][j], nrm[i][j], vcol[i][j], 3);
        push(grid[i + 1][j], nrm[i + 1][j], vcol[i + 1][j], 3);
        push(grid[i][jp], nrm[i][jp], vcol[i][jp], 3);
        push(grid[i][jp], nrm[i][jp], vcol[i][jp], 3);
        push(grid[i + 1][j], nrm[i + 1][j], vcol[i + 1][j], 3);
        push(grid[i + 1][jp], nrm[i + 1][jp], vcol[i + 1][jp], 3);
      }
    }
    if (capTop) {
      const i = n - 1, t = T[i], cTop = colAt(n - 1);
      const apex = [C[i][0] + t[0] * R[i] * 0.55, C[i][1] + t[1] * R[i] * 0.55, C[i][2] + t[2] * R[i] * 0.55];
      for (let j = 0; j < segs; j++) {
        const jp = (j + 1) % segs;
        push(apex, t, cTop, 3);
        push(grid[i][j], nrm[i][j], vcol[i][j], 3);
        push(grid[i][jp], nrm[i][jp], vcol[i][jp], 3);
      }
    }
    return { C, R };
  };

  // main ribbed column (flared base, slightly bulging middle, rounded crown)
  const main = addRibbedTube([
    [0, 0.0, 0, 0.135], [0.004, 0.09, 0.002, 0.124], [0.002, 0.2, 0.0, 0.12], [0, 0.32, 0, 0.116],
    [0, 0.42, 0, 0.112], [0, 0.51, 0, 0.106], [0, 0.585, 0, 0.098], [0, 0.635, 0, 0.085], [0, 0.668, 0, 0.066],
    [0, 0.69, 0, 0.044], [0, 0.702, 0, 0.022], [0, 0.706, 0, 0.006],
  ], { segs: 40, amp: 0.085 });

  // left arm (taller) and right arm (shorter), both ribbed and bent upward
  addRibbedTube([
    [0.06, 0.31, 0, 0.066], [0.115, 0.302, 0, 0.064], [0.17, 0.297, 0, 0.062], [0.215, 0.31, 0, 0.06],
    [0.242, 0.348, 0, 0.058], [0.25, 0.4, 0, 0.056], [0.252, 0.455, 0, 0.054], [0.252, 0.51, 0, 0.05],
    [0.252, 0.55, 0, 0.04], [0.252, 0.572, 0, 0.026], [0.252, 0.582, 0, 0.008],
  ], { segs: 32, amp: 0.08 });
  addRibbedTube([
    [-0.06, 0.215, 0, 0.06], [-0.105, 0.208, 0, 0.058], [-0.155, 0.202, 0, 0.056], [-0.195, 0.214, 0, 0.054],
    [-0.214, 0.25, 0, 0.052], [-0.22, 0.3, 0, 0.05], [-0.221, 0.345, 0, 0.046], [-0.221, 0.375, 0, 0.036],
    [-0.221, 0.39, 0, 0.022], [-0.221, 0.395, 0, 0.007],
  ], { segs: 32, amp: 0.08 });

  // pale spines clustered on the rib crests (θ = k * TAU / RIBS)
  const spA = [0.82, 0.78, 0.52], spB = [1.0, 0.96, 0.78];
  const spine = (base, dx, dy, dz, len) => {
    const l = Math.hypot(dx, dy, dz) || 1;
    addTube(base, [base[0] + (dx / l) * len, base[1] + (dy / l) * len, base[2] + (dz / l) * len], 0.0068, 0.0014, spA, spB, 2, 4);
  };
  const mainR = (y) => {
    for (let i = 0; i < main.C.length - 1; i++) {
      const y0 = main.C[i][1], y1 = main.C[i + 1][1];
      if (y >= y0 && y <= y1) { const t = (y - y0) / Math.max(1e-5, y1 - y0); return main.R[i] + (main.R[i + 1] - main.R[i]) * t; }
    }
    return 0.1;
  };
  for (let k = 0; k < 22; k++) {
    const y = 0.055 + k * 0.0265; // 0.055 .. 0.61
    const ang = (k % RIBS) * (TAU / RIBS);
    const rr = mainR(y) * (1 + 0.085) * 0.96;
    const dx = Math.sin(ang), dz = Math.cos(ang);
    const base = [dx * rr, y, dz * rr];
    spine(base, dx, 0.38, dz, 0.04 + (k % 3) * 0.01);
    const sid = ang + 0.5;
    spine(base, Math.sin(sid), 0.25, Math.cos(sid), 0.026);
  }
  // arm spines along the upright forearms
  for (const [cx, y0, y1, r0] of [[0.252, 0.39, 0.56, 0.058], [-0.221, 0.25, 0.385, 0.054]]) {
    for (let k = 0; k < 5; k++) {
      const y = y0 + (k / 4) * (y1 - y0);
      const ang = ((k * 2) % RIBS) * (TAU / RIBS);
      const rr = r0 * (1 + 0.08) * 0.94;
      const dx = Math.sin(ang), dz = Math.cos(ang);
      spine([cx + dx * rr, y, dz * rr], dx, 0.34, dz, 0.036);
    }
  }
  // elbow spines pointing outward / up around the horizontal joints
  for (const [cx, cy] of [[0.17, 0.30], [-0.15, 0.205]]) {
    for (let k = 0; k < 4; k++) {
      const ang = k * 1.6 + 0.4;
      const rr = 0.06 * 1.06;
      spine([cx, cy + Math.sin(ang) * rr, Math.cos(ang) * rr], 0, Math.sin(ang) + 0.2, Math.cos(ang), 0.034);
    }
  }

  // pink blossom crown + golden centre on top, with small blooms on the arms
  const petalPal = [[[1.0, 0.34, 0.56], [1.0, 0.72, 0.84]], [[0.98, 0.44, 0.66], [1.0, 0.82, 0.9]]];
  const fy = 0.712;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    addBlob(Math.cos(a) * 0.062, fy, Math.sin(a) * 0.062, 0.06, 0.036, 0.048, petalPal[k % 2][0], petalPal[k % 2][1], 2, 8, 5, 0.1);
  }
  addBlob(0, fy + 0.028, 0, 0.04, 0.032, 0.04, [0.95, 0.68, 0.16], [1.0, 0.9, 0.42], 2, 8, 5, 0.08);
  addBlob(0.252, 0.585, 0, 0.036, 0.03, 0.036, petalPal[0][0], petalPal[0][1], 2, 7, 4, 0.12);
  addBlob(-0.221, 0.398, 0, 0.03, 0.026, 0.03, petalPal[1][0], petalPal[1][1], 2, 7, 4, 0.12);
  return b.finish();
}
