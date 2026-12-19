// Procedural 3D animal models for the extended arsenal (and its ambience):
// Noodles the Goose, Purrcy the Cat, Kaiju the giant lizard, the Slippery Eel
// projectile, Lucky Cat Shower figurines, Frog Rain frogs and the tiny fish
// circling Coral Reefs. Like Charlie the bulldog they are real vertex-coloured
// 3D meshes (pos3 + normal3 + colour3 + part1) animated in the vertex shader
// (EXTANIMAL_VS/FS in src/ext_shaders.js) and drawn by src/ext_render.js.
//
// Local space: y = 0 is the ground/base, +Z is forward, X is right; sizes are
// metres at scale 1. The eel and fish are centred on the origin instead (they
// fly/swim with a velocity-oriented matrix).

const TAU = Math.PI * 2;
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function makeBuilder(seed0 = 1) {
  const positions = [], normals = [], colors = [], parts = [];
  let seed = seed0 >>> 0;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const push = (p, n, c, part) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
    colors.push(c[0], c[1], c[2]);
    parts.push(part);
  };

  // Tapered cylinder tube from A (rA) to B (rB), smooth outward radial normals.
  const addTube = (A, B, rA, rB, cA, cB, part, segs = 8) => {
    const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const wx = dx / len, wy = dy / len, wz = dz / len;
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
      const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU;
      const A0 = ring(A, rA, a0), A1 = ring(A, rA, a1);
      const B0 = ring(B, rB, a0), B1 = ring(B, rB, a1);
      push(A0.p, A0.n, cA, part); push(B0.p, B0.n, cB, part); push(A1.p, A1.n, cA, part);
      push(A1.p, A1.n, cA, part); push(B0.p, B0.n, cB, part); push(B1.p, B1.n, cB, part);
    }
  };

  // Smooth ellipsoid blob with top-lit colour gradient.
  const addBlob = (cx, cy, cz, rx, ry, rz, colLo, colHi, part, segs = 12, rings = 8, lump = 0.03) => {
    const P = (i, j) => {
      const th = (i / segs) * TAU, ph = (j / rings) * Math.PI;
      const sp = Math.sin(ph), cp = Math.cos(ph);
      const jitter = 1 - lump * 0.8 + lump * (0.5 + 0.5 * Math.sin(th * 3 + j * 1.7) * Math.cos(ph * 2.3 + i * 0.9)) + lump * 0.25 * rand();
      const x = Math.cos(th) * sp * rx * jitter, y = cp * ry * jitter, z = Math.sin(th) * sp * rz * jitter;
      const n = [x / (rx * rx), y / (ry * ry), z / (rz * rz)];
      const nl = Math.hypot(n[0], n[1], n[2]) || 1;
      n[0] /= nl; n[1] /= nl; n[2] /= nl;
      const up = Math.max(0, Math.min(1, (y / ry + 1) * 0.5));
      return { p: [cx + x, cy + y, cz + z], n, col: lerp3(colLo, colHi, 0.25 + 0.7 * up + 0.04 * (rand() - 0.5)) };
    };
    const grid = [];
    for (let j = 0; j <= rings; j++) { const row = []; for (let i = 0; i <= segs; i++) row.push(P(i, j)); grid.push(row); }
    for (let j = 0; j < rings; j++) {
      for (let i = 0; i < segs; i++) {
        const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i], d = grid[j + 1][i + 1];
        push(a.p, a.n, a.col, part); push(c.p, c.n, c.col, part); push(b.p, b.n, b.col, part);
        push(b.p, b.n, b.col, part); push(c.p, c.n, c.col, part); push(d.p, d.n, d.col, part);
      }
    }
  };

  // Flat-shaded box (beak parts, coins, plates...).
  const addBox = (cx, cy, cz, w, h, d, col, part) => {
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    const q = (a, b, c, e, n) => { push(v[a], n, col, part); push(v[b], n, col, part); push(v[c], n, col, part); push(v[a], n, col, part); push(v[c], n, col, part); push(v[e], n, col, part); };
    q(4, 5, 6, 7, [0, 0, 1]); q(1, 0, 3, 2, [0, 0, -1]); q(5, 1, 2, 6, [1, 0, 0]); q(0, 4, 7, 3, [-1, 0, 0]); q(7, 6, 2, 3, [0, 1, 0]); q(0, 1, 5, 4, [0, -1, 0]);
  };

  // Tube swept along a list of [x,y,z,r] points.
  const addTubePath = (pts, cA, cB, part, segs = 8) => {
    const n = pts.length;
    for (let i = 0; i < n - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const k0 = i / (n - 1), k1 = (i + 1) / (n - 1);
      addTube([a[0], a[1], a[2]], [b[0], b[1], b[2]], a[3], b[3], lerp3(cA, cB, k0), lerp3(cA, cB, k1), part, segs);
    }
  };

  // Flat-shaded box rotated around the Z axis (armour plates, katana blade...).
  const addRotBox = (cx, cy, cz, w, h, d, angle, col, part) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const v = [[-hw, -hh, -hd], [hw, -hh, -hd], [hw, hh, -hd], [-hw, hh, -hd], [-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd]]
      .map(([x, y, z]) => [cx + x * c - y * s, cy + x * s + y * c, cz + z]);
    const q = (a, b, cc, e, n) => {
      const nn = [n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]];
      push(v[a], nn, col, part); push(v[b], nn, col, part); push(v[cc], nn, col, part);
      push(v[a], nn, col, part); push(v[cc], nn, col, part); push(v[e], nn, col, part);
    };
    q(4, 5, 6, 7, [0, 0, 1]); q(1, 0, 3, 2, [0, 0, -1]); q(5, 1, 2, 6, [1, 0, 0]);
    q(0, 4, 7, 3, [-1, 0, 0]); q(7, 6, 2, 3, [0, 1, 0]); q(0, 1, 5, 4, [0, -1, 0]);
  };

  const finish = () => ({
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    parts: new Float32Array(parts),
    count: positions.length / 3,
  });
  const builder = { rand, addTube, addBlob, addBox, addTubePath, addRotBox, finish };
  return builder;
}

// ------------------------------------------------------- Noodles the Goose ---
// Part ids: 0 white feathers (body/neck/head/tail), 1 orange beak upper + legs,
// 2 glossy dark eyes, 3 lower beak (hinged in VS), 4 left leg, 5 right leg
// (waddle step), 6 left wing, 7 right wing (lift when honking).
export function buildGooseMesh() {
  const b = makeBuilder(0x6005e);
  const F_LO = [0.80, 0.82, 0.86], F_HI = [1.0, 1.0, 1.0], GREY = [0.70, 0.73, 0.79];
  const O_LO = [0.95, 0.42, 0.06], O_HI = [1.0, 0.66, 0.16];
  const EYE_LO = [0.02, 0.02, 0.03], EYE_HI = [0.12, 0.12, 0.15];
  // plump body
  b.addBlob(0, 0.17, -0.02, 0.105, 0.095, 0.155, F_LO, F_HI, 0, 14, 10, 0.03);
  // tail + upturned tail feathers
  b.addBlob(0, 0.205, -0.16, 0.062, 0.05, 0.075, GREY, F_HI, 0, 10, 7, 0.05);
  b.addBlob(0.035, 0.232, -0.212, 0.03, 0.025, 0.05, GREY, F_HI, 0, 8, 6, 0.08);
  b.addBlob(-0.035, 0.232, -0.212, 0.03, 0.025, 0.05, GREY, F_HI, 0, 8, 6, 0.08);
  // folded wings (parts 6 / 7)
  for (const [side, part] of [[1, 6], [-1, 7]]) {
    b.addBlob(side * 0.096, 0.192, -0.03, 0.036, 0.07, 0.12, [0.76, 0.79, 0.85], [0.98, 0.98, 1.0], part, 12, 8, 0.03);
    b.addBlob(side * 0.09, 0.165, -0.12, 0.03, 0.04, 0.06, GREY, [0.93, 0.94, 0.97], part, 8, 6, 0.06);
  }
  // curved neck (tube path)
  b.addTubePath([[0, 0.225, 0.072, 0.042], [0, 0.285, 0.114, 0.036], [0, 0.335, 0.132, 0.03], [0, 0.362, 0.142, 0.027]], F_LO, F_HI, 0, 10);
  // head
  b.addBlob(0, 0.38, 0.152, 0.043, 0.04, 0.052, F_LO, F_HI, 0, 12, 8, 0.02);
  // eyes
  b.addBlob(0.037, 0.393, 0.172, 0.012, 0.013, 0.012, EYE_LO, EYE_HI, 2, 8, 6, 0);
  b.addBlob(-0.037, 0.393, 0.172, 0.012, 0.013, 0.012, EYE_LO, EYE_HI, 2, 8, 6, 0);
  // upper + lower beak (lower is part 3, hinged open when honking)
  b.addTube([0, 0.376, 0.185], [0, 0.364, 0.286], 0.026, 0.007, O_LO, O_HI, 1, 8);
  b.addTube([0, 0.354, 0.19], [0, 0.347, 0.266], 0.017, 0.005, O_LO, O_HI, 3, 7);
  // legs + webbed feet (parts 4 / 5, waddle step)
  for (const [side, part] of [[1, 4], [-1, 5]]) {
    b.addTube([side * 0.045, 0.10, -0.005], [side * 0.047, 0.028, 0.0], 0.013, 0.011, O_LO, O_HI, part, 7);
    b.addBlob(side * 0.048, 0.014, 0.036, 0.032, 0.011, 0.05, O_LO, O_HI, part, 8, 5, 0.02);
  }
  return b.finish();
}

// --------------------------------------------------------- Purrcy the Cat ---
// Tuxedo cat. Part ids: 0 black fur, 1 white fur (bib/muzzle/paws/whiskers),
// 2 pink (nose/inner ears), 3 green eyes, 4 tail (swishes in VS),
// 5 raised batting paw (swings with bat pulse in VS).
export function buildCatMesh() {
  const b = makeBuilder(0xca7);
  const FUR_LO = [0.045, 0.045, 0.06], FUR_HI = [0.15, 0.15, 0.19];
  const W_LO = [0.85, 0.85, 0.83], W_HI = [1.0, 0.99, 0.96];
  const P_LO = [0.84, 0.3, 0.4], P_HI = [1.0, 0.62, 0.7];
  const E_LO = [0.32, 0.82, 0.18], E_HI = [0.86, 1.0, 0.46];
  // body + white chest bib
  b.addBlob(0, 0.175, -0.025, 0.095, 0.10, 0.16, FUR_LO, FUR_HI, 0, 14, 10, 0.03);
  b.addBlob(0, 0.185, 0.088, 0.072, 0.088, 0.078, W_LO, W_HI, 1, 12, 8, 0.03);
  // head
  b.addBlob(0, 0.335, 0.105, 0.09, 0.082, 0.086, FUR_LO, FUR_HI, 0, 14, 9, 0.025);
  // ears (outer black cones + pink inner cones)
  for (const side of [-1, 1]) {
    b.addTube([side * 0.055, 0.385, 0.105], [side * 0.078, 0.475, 0.085], 0.038, 0.004, FUR_LO, FUR_HI, 0, 8);
    b.addTube([side * 0.054, 0.398, 0.122], [side * 0.07, 0.455, 0.102], 0.024, 0.003, P_LO, P_HI, 2, 7);
  }
  // white muzzle + chin + pink nose
  b.addBlob(0.032, 0.312, 0.172, 0.036, 0.03, 0.035, W_LO, W_HI, 1, 10, 6, 0.02);
  b.addBlob(-0.032, 0.312, 0.172, 0.036, 0.03, 0.035, W_LO, W_HI, 1, 10, 6, 0.02);
  b.addBlob(0, 0.293, 0.168, 0.036, 0.024, 0.03, W_LO, W_HI, 1, 10, 6, 0.02);
  b.addBlob(0, 0.332, 0.202, 0.016, 0.012, 0.014, P_LO, P_HI, 2, 8, 5, 0);
  // green eyes + slit pupils
  for (const side of [-1, 1]) {
    b.addBlob(side * 0.043, 0.352, 0.175, 0.022, 0.024, 0.016, E_LO, E_HI, 3, 10, 7, 0);
    b.addBlob(side * 0.043, 0.353, 0.188, 0.007, 0.02, 0.008, [0.02, 0.03, 0.02], [0.05, 0.06, 0.04], 0, 6, 5, 0);
  }
  // whiskers
  for (const side of [-1, 1]) {
    b.addTube([side * 0.055, 0.32, 0.186], [side * 0.132, 0.33, 0.168], 0.003, 0.001, W_HI, W_HI, 1, 4);
    b.addTube([side * 0.055, 0.306, 0.186], [side * 0.126, 0.3, 0.162], 0.003, 0.001, W_HI, W_HI, 1, 4);
    b.addTube([side * 0.055, 0.298, 0.182], [side * 0.116, 0.272, 0.15], 0.003, 0.001, W_HI, W_HI, 1, 4);
  }
  // legs + white paws
  for (const side of [-1, 1]) {
    b.addTube([side * 0.05, 0.13, 0.07], [side * 0.052, 0.03, 0.075], 0.03, 0.026, FUR_LO, FUR_HI, 0, 8);
    b.addBlob(side * 0.052, 0.022, 0.09, 0.034, 0.022, 0.045, W_LO, W_HI, 1, 8, 5, 0.02);
    b.addTube([side * 0.058, 0.15, -0.1], [side * 0.06, 0.03, -0.095], 0.038, 0.03, FUR_LO, FUR_HI, 0, 8);
    b.addBlob(side * 0.06, 0.022, -0.08, 0.036, 0.022, 0.046, W_LO, W_HI, 1, 8, 5, 0.02);
  }
  // raised white batting paw (+X side) — part 5, swings when Purrcy bats a crystal
  b.addBlob(0.062, 0.078, 0.128, 0.032, 0.046, 0.036, W_LO, W_HI, 5, 10, 6, 0.03);
  // curling tail — part 4 (swishes in VS)
  b.addTubePath([[0, 0.175, -0.15, 0.03], [0.01, 0.205, -0.25, 0.026], [0.035, 0.275, -0.325, 0.022], [0.08, 0.34, -0.34, 0.018], [0.125, 0.385, -0.3, 0.014]], FUR_LO, FUR_HI, 4, 8);
  b.addBlob(0.132, 0.39, -0.292, 0.02, 0.02, 0.025, W_LO, W_HI, 1, 7, 5, 0.02);
  return b.finish();
}

// ---------------------------------------------------- Kaiju (giant lizard) ----
// Part ids: 0 green scales, 1 cream belly plates, 2 teal dorsal plates/claws,
// 3 amber eyes, 4 lower jaw + tongue + lower teeth (chomps in VS),
// 5 left leg, 6 right leg (stop-motion stomp in VS), 7 ivory teeth/claws.
export function buildKaijuMesh() {
  const b = makeBuilder(0x4b41494a);
  const G_LO = [0.12, 0.36, 0.17], G_HI = [0.34, 0.68, 0.32];
  const B_LO = [0.78, 0.72, 0.46], B_HI = [0.98, 0.93, 0.72];
  const T_LO = [0.05, 0.42, 0.5], T_HI = [0.3, 0.78, 0.8];
  const I_LO = [0.86, 0.82, 0.66], I_HI = [1.0, 0.97, 0.85];
  const E_LO = [0.85, 0.5, 0.05], E_HI = [1.0, 0.85, 0.3];
  // torso
  b.addBlob(0, 0.58, -0.06, 0.27, 0.35, 0.30, G_LO, G_HI, 0, 16, 11, 0.04);
  // cream belly plates (5 overlapping segments)
  for (let i = 0; i < 5; i++) {
    b.addBlob(0, 0.33 + i * 0.095, 0.195 - i * 0.018, 0.185 - i * 0.012, 0.055, 0.055, B_LO, B_HI, 1, 12, 6, 0.03);
  }
  // neck + head + brow ridges + upper snout
  b.addBlob(0, 0.86, 0.09, 0.15, 0.15, 0.16, G_LO, G_HI, 0, 14, 9, 0.03);
  b.addBlob(0, 0.955, 0.25, 0.165, 0.135, 0.19, G_LO, G_HI, 0, 16, 10, 0.03);
  b.addBlob(0.085, 1.02, 0.31, 0.07, 0.045, 0.09, G_LO, G_HI, 0, 10, 6, 0.04);
  b.addBlob(-0.085, 1.02, 0.31, 0.07, 0.045, 0.09, G_LO, G_HI, 0, 10, 6, 0.04);
  b.addBlob(0, 0.94, 0.4, 0.115, 0.075, 0.15, G_LO, G_HI, 0, 12, 8, 0.03);
  // amber eyes
  for (const side of [-1, 1]) b.addBlob(side * 0.115, 0.985, 0.33, 0.042, 0.032, 0.03, E_LO, E_HI, 3, 10, 6, 0);
  // lower jaw (part 4) + tongue + lower teeth
  b.addBlob(0, 0.875, 0.39, 0.105, 0.045, 0.15, G_LO, G_HI, 4, 12, 7, 0.03);
  b.addBlob(0, 0.905, 0.4, 0.06, 0.02, 0.1, [0.5, 0.12, 0.16], [0.8, 0.28, 0.32], 4, 10, 5, 0.03);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const z = 0.345 + k * 0.05, x = side * (0.08 - k * 0.008);
      b.addTube([x, 0.905, z], [x, 0.948, z + 0.01], 0.012, 0.003, I_LO, I_HI, 4, 5);
    }
    // upper teeth (part 7)
    for (let k = 0; k < 5; k++) {
      const z = 0.33 + k * 0.045, x = side * (0.098 - k * 0.006);
      b.addTube([x, 0.902, z], [x * 0.95, 0.846, z + 0.01], 0.014, 0.003, I_LO, I_HI, 7, 5);
    }
  }
  // teal dorsal plates running down the spine and tail
  const plates = [[1.06, 0.08, 0.12], [1.04, -0.06, 0.16], [0.96, -0.19, 0.17], [0.83, -0.3, 0.16], [0.66, -0.39, 0.15], [0.5, -0.47, 0.13], [0.4, -0.61, 0.11], [0.33, -0.78, 0.09]];
  for (const [y, z, hgt] of plates) {
    b.addTube([0, y, z], [0, y + hgt * 0.8, z - hgt * 0.6], 0.05, 0.004, T_LO, T_HI, 2, 6);
  }
  // tail
  b.addTubePath([[0, 0.42, -0.26, 0.17], [0, 0.34, -0.52, 0.125], [0, 0.26, -0.78, 0.085], [0, 0.19, -1.0, 0.05], [0, 0.15, -1.16, 0.015]], G_LO, G_HI, 0, 10);
  // tiny arms with claws
  for (const side of [-1, 1]) {
    b.addBlob(side * 0.23, 0.66, 0.12, 0.055, 0.06, 0.06, G_LO, G_HI, 0, 8, 6, 0.03);
    b.addTube([side * 0.25, 0.64, 0.15], [side * 0.275, 0.56, 0.235], 0.04, 0.03, G_LO, G_HI, 0, 7);
    for (const dx of [-0.02, 0.02]) {
      b.addTube([side * 0.275 + dx, 0.56, 0.235], [side * 0.275 + dx, 0.535, 0.28], 0.012, 0.002, I_LO, I_HI, 7, 5);
    }
  }
  // legs (left part 5 on +X, right part 6 on -X) + ivory toe claws
  for (const [side, part] of [[1, 5], [-1, 6]]) {
    b.addBlob(side * 0.16, 0.34, -0.02, 0.115, 0.16, 0.14, G_LO, G_HI, part, 12, 8, 0.04);
    b.addTube([side * 0.17, 0.27, 0.0], [side * 0.19, 0.09, 0.02], 0.09, 0.075, G_LO, G_HI, part, 10);
    b.addBlob(side * 0.19, 0.06, 0.085, 0.1, 0.06, 0.145, G_LO, G_HI, part, 12, 7, 0.04);
    for (const dx of [-0.06, 0, 0.06]) {
      const x0 = side * 0.19 + dx;
      b.addTube([x0, 0.06, 0.2], [x0 + dx * 0.2, 0.035, 0.295], 0.024, 0.003, I_LO, I_HI, 7, 5);
    }
  }
  return b.finish();
}

// --------------------------------------------------------- Slippery Eel ------
// Centred on the origin, local +Z = head. Part ids: 0 skin (teal-olive, wet),
// 1 orange dorsal/pectoral fins (baked in vertex colour too), 2 glossy eyes.
export function buildEelMesh() {
  const b = makeBuilder(0xee1);
  const T_LO = [0.10, 0.46, 0.48], T_HI = [0.34, 0.80, 0.76];
  const FIN_LO = [0.90, 0.46, 0.14], FIN_HI = [1.0, 0.74, 0.34];
  const EYE_LO = [0.02, 0.03, 0.03], EYE_HI = [0.10, 0.13, 0.11];
  // serpentine body tube tail (-Z) -> neck (+Z)
  const pts = [
    [0, 0, -0.34, 0.004], [0, 0, -0.29, 0.026], [-0.008, 0, -0.2, 0.05], [0.012, 0, -0.09, 0.068],
    [0, 0, 0.02, 0.078], [-0.008, 0, 0.11, 0.074], [0, 0, 0.17, 0.062], [0, 0, 0.215, 0.052],
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], c = pts[i + 1];
    const k0 = i / (pts.length - 1), k1 = (i + 1) / (pts.length - 1);
    b.addTube([a[0], a[1], a[2]], [c[0], c[1], c[2]], a[3], c[3], lerp3(T_LO, T_HI, k0), lerp3(T_LO, T_HI, k1), 0, 12);
  }
  // head + snout + eyes
  b.addBlob(0, 0.006, 0.22, 0.064, 0.056, 0.072, T_LO, T_HI, 0, 12, 8, 0.02);
  b.addBlob(0, -0.004, 0.276, 0.036, 0.03, 0.036, T_LO, [0.7, 0.95, 0.9], 0, 8, 5, 0.02);
  for (const side of [-1, 1]) b.addBlob(side * 0.049, 0.035, 0.236, 0.018, 0.018, 0.018, EYE_LO, EYE_HI, 2, 8, 6, 0);
  // dorsal fin ridge (orange, part 1)
  for (let i = 0; i < 6; i++) {
    const z = -0.23 + i * 0.055;
    b.addTube([0, 0.05, z], [0, 0.115 - Math.abs(i - 2.5) * 0.006, z - 0.022], 0.022, 0.004, FIN_LO, FIN_HI, 1, 5);
  }
  // pectoral fins
  for (const side of [-1, 1]) b.addBlob(side * 0.075, -0.012, 0.1, 0.036, 0.012, 0.055, FIN_LO, FIN_HI, 1, 8, 5, 0.03);
  return b.finish();
}

// ----------------------------------------------------- Lucky Cat figurine ----
// Golden maneki-neko (base at y = 0). Part ids: 0 gold ceramic body/head/ears/
// tail, 1 cream face/chest/paws, 2 red collar, 3 gold koban coin + bell,
// 4 raised waving paw (waves in VS), 5 dark eyes/nose, 6 pink inner ears.
export function buildLuckyCatMesh() {
  const b = makeBuilder(0x1c4c);
  const G_LO = [0.78, 0.48, 0.10], G_HI = [1.0, 0.82, 0.32];
  const C_LO = [0.95, 0.9, 0.78], C_HI = [1.0, 0.98, 0.92];
  const R_LO = [0.70, 0.08, 0.10], R_HI = [0.98, 0.22, 0.2];
  const COIN_LO = [0.93, 0.72, 0.18], COIN_HI = [1.0, 0.94, 0.55];
  const DARK_LO = [0.06, 0.05, 0.04], DARK_HI = [0.14, 0.12, 0.09];
  const P_LO = [0.9, 0.45, 0.5], P_HI = [1.0, 0.72, 0.76];
  // seated body + cream chest
  b.addBlob(0, 0.15, -0.015, 0.095, 0.13, 0.085, G_LO, G_HI, 0, 14, 9, 0.025);
  b.addBlob(0, 0.15, 0.06, 0.062, 0.09, 0.04, C_LO, C_HI, 1, 12, 8, 0.02);
  // head
  b.addBlob(0, 0.30, 0.015, 0.10, 0.085, 0.088, G_LO, G_HI, 0, 14, 9, 0.02);
  // ears (gold + pink inner)
  for (const side of [-1, 1]) {
    b.addTube([side * 0.06, 0.36, 0.0], [side * 0.086, 0.45, -0.01], 0.04, 0.004, G_LO, G_HI, 0, 8);
    b.addTube([side * 0.06, 0.368, 0.015], [side * 0.078, 0.428, 0.0], 0.024, 0.003, P_LO, P_HI, 6, 7);
  }
  // cream muzzle + pink nose + dark eyes
  b.addBlob(0, 0.28, 0.088, 0.06, 0.045, 0.035, C_LO, C_HI, 1, 10, 6, 0.02);
  b.addBlob(0, 0.295, 0.113, 0.014, 0.01, 0.01, P_LO, P_HI, 6, 8, 5, 0);
  for (const side of [-1, 1]) b.addBlob(side * 0.04, 0.318, 0.092, 0.016, 0.02, 0.012, DARK_LO, DARK_HI, 5, 8, 6, 0);
  // red collar ring around the neck
  const ringN = 12, ringR = 0.072, tubeR = 0.019;
  const ringPts = [];
  for (let i = 0; i <= ringN; i++) {
    const a = (i / ringN) * TAU;
    ringPts.push([Math.cos(a) * ringR, 0.242 + Math.sin(a) * 0.008, Math.sin(a) * ringR * 0.85 + 0.005]);
  }
  for (let i = 0; i < ringN; i++) b.addTube(ringPts[i], ringPts[i + 1], tubeR, tubeR, R_LO, R_HI, 2, 6);
  // koban coin held at the chest (gold, engraved in FS) + little bell knot
  b.addTube([0, 0.155, 0.108], [0, 0.155, 0.134], 0.046, 0.046, COIN_LO, COIN_HI, 3, 12);
  b.addBlob(0, 0.222, 0.1, 0.022, 0.02, 0.02, R_LO, R_HI, 2, 8, 5, 0.02);
  // resting left paw (cream) + feet
  b.addBlob(-0.085, 0.12, 0.045, 0.035, 0.045, 0.035, C_LO, C_HI, 1, 8, 6, 0.02);
  for (const side of [-1, 1]) b.addBlob(side * 0.055, 0.035, 0.07, 0.04, 0.03, 0.055, C_LO, C_HI, 1, 8, 5, 0.02);
  // raised waving right paw — part 4 (pivot near x = 0.095, y = 0.255 in VS)
  b.addBlob(0.115, 0.315, 0.025, 0.032, 0.07, 0.035, G_LO, G_HI, 4, 10, 7, 0.02);
  b.addBlob(0.118, 0.386, 0.03, 0.032, 0.032, 0.034, C_LO, C_HI, 4, 9, 6, 0.02);
  // curled tail behind
  b.addTubePath([[0.02, 0.07, -0.08, 0.024], [0.06, 0.12, -0.11, 0.02], [0.085, 0.18, -0.095, 0.015], [0.075, 0.215, -0.065, 0.01]], G_LO, G_HI, 0, 7);
  return b.finish();
}

// ----------------------------------------------------------- Frog Rain frog ---
// Centred on base y = 0, local +Z = forward. Part ids: 0 green skin, 1 cream
// throat/belly, 2 glossy dark eyes.
export function buildFrogMesh() {
  const b = makeBuilder(0xf706);
  const G_LO = [0.22, 0.55, 0.18], G_HI = [0.5, 0.82, 0.3];
  const B_LO = [0.82, 0.86, 0.58], B_HI = [0.97, 0.97, 0.8];
  const E_LO = [0.02, 0.03, 0.02], E_HI = [0.1, 0.13, 0.08];
  // squat body + back hump + head
  b.addBlob(0, 0.052, -0.01, 0.072, 0.046, 0.092, G_LO, G_HI, 0, 12, 8, 0.04);
  b.addBlob(0, 0.078, -0.038, 0.056, 0.04, 0.062, [0.18, 0.46, 0.15], [0.42, 0.72, 0.26], 0, 10, 7, 0.04);
  b.addBlob(0, 0.06, 0.062, 0.064, 0.043, 0.056, G_LO, G_HI, 0, 12, 7, 0.03);
  // cream throat/belly
  b.addBlob(0, 0.036, 0.026, 0.058, 0.032, 0.072, B_LO, B_HI, 1, 10, 6, 0.03);
  // bulging eyes on top
  for (const side of [-1, 1]) {
    b.addBlob(side * 0.04, 0.096, 0.064, 0.027, 0.027, 0.027, G_LO, G_HI, 0, 8, 6, 0.02);
    b.addBlob(side * 0.043, 0.102, 0.076, 0.019, 0.019, 0.019, E_LO, E_HI, 2, 8, 6, 0);
  }
  // front legs + feet; folded back legs + large webbed feet
  for (const side of [-1, 1]) {
    b.addTube([side * 0.055, 0.045, 0.045], [side * 0.068, 0.014, 0.078], 0.016, 0.013, G_LO, G_HI, 0, 6);
    b.addBlob(side * 0.07, 0.011, 0.09, 0.026, 0.011, 0.032, G_LO, G_HI, 0, 7, 4, 0.03);
    b.addBlob(side * 0.062, 0.042, -0.052, 0.036, 0.032, 0.056, G_LO, G_HI, 0, 8, 5, 0.04);
    b.addBlob(side * 0.085, 0.012, 0.0, 0.026, 0.011, 0.052, G_LO, G_HI, 0, 7, 4, 0.03);
  }
  return b.finish();
}

// ------------------------------------------------- Coral Reef tiny 3D fish ---
// Centred on the origin, local +Z = head. Part ids: 0 body (tinted by uColor
// in the shader), 1 fins/tail, 2 glossy eyes.
export function buildCoralFishMesh() {
  const b = makeBuilder(0xf154);
  const L_LO = [0.88, 0.88, 0.88], L_HI = [1.0, 1.0, 1.0];
  const E_LO = [0.02, 0.02, 0.03], E_HI = [0.1, 0.1, 0.12];
  b.addBlob(0, 0, 0, 0.028, 0.04, 0.066, L_LO, L_HI, 0, 10, 7, 0.02);
  b.addBlob(0, 0, -0.08, 0.008, 0.048, 0.038, [0.9, 0.9, 0.9], L_HI, 1, 8, 5, 0.03);
  b.addBlob(0, 0.046, -0.005, 0.007, 0.032, 0.042, [0.9, 0.9, 0.9], L_HI, 1, 7, 4, 0.03);
  for (const side of [-1, 1]) {
    b.addBlob(side * 0.03, -0.012, 0.008, 0.018, 0.004, 0.022, [0.9, 0.9, 0.9], L_HI, 1, 6, 4, 0.03);
    b.addBlob(side * 0.024, 0.012, 0.042, 0.008, 0.008, 0.008, E_LO, E_HI, 2, 6, 5, 0);
  }
  return b.finish();
}

// ------------------------------------------------------------- Samurai -------
// Armoured samurai actor built like Roboto's mecha (flat-shaded lacquered
// armour boxes + rounded kabuto, animated parts). Local +Z = forward, base y=0.
// Part ids: 0 pale steel-blue lacquer armour (do, kusazuri, sode, helmet
// neck-guard), 1 gold crest/emblems, 2 crimson lacing/obi, 3 dark iron joints/
// cloth/helmet bowl, 4 katana blade, 5 hilt + tsuba guard, 6 glowing eye slit,
// 7 sword arm (right shoulder -> raised hands, swings with the blade),
// 8 left leg, 9 right leg, 10 left arm.
export function buildSamuraiMesh() {
  const b = makeBuilder(0x5a4d5552);
  const { addBox, addRotBox, addBlob, addTubePath } = b;
  const L_LO = [0.58, 0.65, 0.80], L_HI = [0.84, 0.89, 0.97]; // steel-blue lacquer plates
  const D_LO = [0.055, 0.06, 0.095], D_HI = [0.16, 0.18, 0.25]; // dark iron / indigo cloth
  const R_LO = [0.55, 0.07, 0.09], R_HI = [0.92, 0.22, 0.2];    // crimson lacing / obi
  const G_LO = [0.78, 0.5, 0.1], G_HI = [1.0, 0.86, 0.4];       // gold crest / emblems
  const BL_LO = [0.70, 0.82, 0.96], BL_HI = [1.0, 1.0, 1.0];    // katana steel
  const H_LO = [0.08, 0.065, 0.10], H_HI = [0.2, 0.17, 0.24];   // hilt wrap
  const EY = [0.82, 0.95, 1.0];                                  // eye-slit glow

  // ---- legs: sandals, shin guards, knee joints, hakama thighs (parts 8/9) ---
  for (const [side, legPart] of [[-1, 8], [1, 9]]) {
    const x = side * 0.13;
    addBox(x, 0.045, 0.045, 0.15, 0.09, 0.27, D_LO, legPart);
    addBox(x, 0.098, 0.05, 0.16, 0.04, 0.25, L_LO, legPart);
    addBox(x, 0.27, 0.03, 0.145, 0.30, 0.16, L_LO, legPart);
    addBox(x, 0.40, 0.112, 0.10, 0.07, 0.02, G_HI, legPart);
    addBox(x, 0.41, 0.03, 0.17, 0.08, 0.18, D_LO, legPart);
    addBox(x, 0.55, 0.0, 0.18, 0.20, 0.21, D_HI, legPart);
    addBox(x, 0.56, 0.107, 0.145, 0.16, 0.035, L_LO, legPart);
    addBox(x, 0.50, 0.127, 0.16, 0.025, 0.02, R_HI, legPart);
  }

  // ---- hips + kusazuri skirt plates + red obi sash ---------------------------
  addBox(0, 0.68, 0.0, 0.42, 0.12, 0.26, D_LO, 0);
  for (const side of [-1, 1]) {
    addRotBox(side * 0.12, 0.60, 0.16, 0.19, 0.20, 0.04, side * -0.06, L_LO, 0);
    addBox(side * 0.12, 0.51, 0.183, 0.17, 0.025, 0.02, R_HI, 2);
    addBox(side * 0.12, 0.56, 0.183, 0.17, 0.02, 0.02, R_HI, 2);
    addRotBox(side * 0.28, 0.60, -0.02, 0.04, 0.22, 0.24, side * -0.05, L_LO, 0);
    addBox(side * 0.302, 0.56, -0.02, 0.015, 0.025, 0.22, R_HI, 2);
  }
  addBox(0, 0.60, -0.155, 0.34, 0.22, 0.05, L_LO, 0);
  addBox(0, 0.56, -0.185, 0.30, 0.025, 0.02, R_HI, 2);
  addBox(0, 0.745, 0.0, 0.46, 0.075, 0.30, R_HI, 2);
  addBox(0, 0.745, 0.16, 0.09, 0.09, 0.05, G_HI, 1);

  // ---- cuirass (do): layered lacquer plates, dark panel + gold mon, lacing --
  addBox(0, 0.82, 0.01, 0.44, 0.13, 0.29, L_LO, 0);
  addBox(0, 0.95, 0.015, 0.48, 0.15, 0.31, L_HI, 0);
  addBox(0, 0.95, 0.175, 0.22, 0.12, 0.025, D_LO, 3);
  addBox(0, 0.95, 0.19, 0.10, 0.10, 0.02, G_HI, 1);
  addBox(0, 0.86, 0.163, 0.44, 0.018, 0.02, D_LO, 3);
  addBox(0, 0.90, 0.163, 0.46, 0.018, 0.02, D_LO, 3);
  for (const side of [-1, 1]) addBox(side * 0.235, 0.9, 0.02, 0.03, 0.24, 0.28, R_HI, 2);
  addBox(0, 1.055, 0.0, 0.32, 0.05, 0.24, D_LO, 3);

  // ---- sode: three-tiered shoulder guards with red lacing -------------------
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      addRotBox(side * (0.34 + k * 0.025), 1.0 - k * 0.095, 0.0, 0.16, 0.10, 0.30 - k * 0.02, side * (-0.18 - k * 0.05), L_LO, 0);
      addBox(side * (0.34 + k * 0.025), 0.955 - k * 0.095, 0.137, 0.15, 0.022, 0.02, R_HI, 2);
    }
  }

  // ---- left arm (part 10): bent forward for balance --------------------------
  addBox(-0.335, 0.83, 0.02, 0.115, 0.20, 0.13, D_HI, 10);
  addRotBox(-0.32, 0.72, 0.12, 0.11, 0.17, 0.12, -0.55, L_LO, 10);
  addBox(-0.27, 0.68, 0.205, 0.085, 0.08, 0.09, D_LO, 10);

  // ---- right arm raised over the head holding the katana (part 7 + 4/5) ------
  // All of parts 7, 4, 5 rotate together around the shoulder pivot
  // (0.30, 0.92, 0.02) in EXTANIMAL_VS: the raised blade chops forward and
  // down when the Samurai strikes (uMouth 0 -> 1).
  addBox(0.33, 0.99, 0.03, 0.115, 0.17, 0.13, D_HI, 7);
  addRotBox(0.28, 1.075, 0.075, 0.11, 0.16, 0.115, 0.75, L_LO, 7);
  addBox(0.225, 1.125, 0.105, 0.09, 0.085, 0.09, D_LO, 7);
  addBox(0.225, 1.13, 0.155, 0.08, 0.07, 0.025, L_HI, 7);
  // tsuka (hilt) + kashira pommel + tsuba guard (part 5)
  addBox(0.22, 1.09, 0.105, 0.042, 0.17, 0.042, H_LO, 5);
  addBox(0.22, 1.002, 0.105, 0.05, 0.028, 0.05, G_HI, 5);
  addBox(0.22, 1.185, 0.105, 0.14, 0.03, 0.09, G_HI, 5);
  // curved katana blade (part 4): two flat segments + angled kissaki tip
  addRotBox(0.218, 1.36, 0.105, 0.05, 0.33, 0.022, 0.02, BL_LO, 4);
  addRotBox(0.205, 1.60, 0.105, 0.044, 0.20, 0.02, 0.10, BL_HI, 4);
  addRotBox(0.185, 1.71, 0.105, 0.03, 0.085, 0.018, 0.28, BL_HI, 4);

  // ---- neck, head, menpo mask, glowing eye slits, kabuto helmet --------------
  addBox(0, 1.08, 0.0, 0.15, 0.10, 0.15, D_LO, 3);
  addBox(0, 1.17, 0.045, 0.18, 0.17, 0.17, D_LO, 3);
  for (const side of [-1, 1]) addBox(side * 0.098, 1.15, 0.06, 0.045, 0.14, 0.14, L_LO, 0);
  addBox(0, 1.135, 0.16, 0.16, 0.10, 0.05, D_LO, 3);
  addBox(0, 1.115, 0.19, 0.07, 0.035, 0.02, G_HI, 1);
  for (const side of [-1, 1]) addBox(side * 0.052, 1.205, 0.166, 0.078, 0.022, 0.02, EY, 6);
  addBox(0, 1.228, 0.14, 0.30, 0.04, 0.14, D_LO, 3);
  addBlob(0, 1.30, 0.0, 0.18, 0.125, 0.19, D_LO, D_HI, 3, 16, 10, 0.03);
  addBox(0, 1.385, 0.0, 0.05, 0.04, 0.26, L_LO, 0);
  // shikoro: flared lacquered neck-guard tiers around the back and sides
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      addRotBox(side * (0.19 + k * 0.028), 1.22 - k * 0.075, -0.06, 0.10, 0.065, 0.28, side * (-0.25 - k * 0.08), L_LO, 0);
      addBox(side * (0.20 + k * 0.028), 1.185 - k * 0.075, 0.075, 0.09, 0.022, 0.02, R_HI, 2);
    }
    for (let k = 0; k < 3; k++) {
      addRotBox(0, 1.22 - k * 0.075, -0.19 - k * 0.02, 0.32 + k * 0.04, 0.065, 0.05, 0, L_LO, 0);
    }
  }
  // kuwagata: golden crescent helmet crest + centre medallion (part 1)
  addBox(0, 1.36, 0.16, 0.075, 0.075, 0.035, G_HI, 1);
  for (const side of [-1, 1]) {
    addTubePath([[side * 0.025, 1.34, 0.155, 0.022], [side * 0.10, 1.42, 0.15, 0.03], [side * 0.20, 1.50, 0.13, 0.022], [side * 0.31, 1.62, 0.10, 0.006]], G_LO, G_HI, 1, 7);
  }

  return b.finish();
}

// --------------------------------------------------------------- matrices ----
// M = T(x,y,z) * Ry(yaw) * S(scale): local +Z forward maps to (sin yaw, 0, cos yaw).
export function writeExtAnimalMatrix(out, x, y, z, yaw, scale) {
  const s = scale;
  const c = Math.cos(yaw) * s, sn = Math.sin(yaw) * s;
  out[0] = c; out[1] = 0; out[2] = -sn; out[3] = 0;
  out[4] = 0; out[5] = s; out[6] = 0; out[7] = 0;
  out[8] = sn; out[9] = 0; out[10] = c; out[11] = 0;
  out[12] = x; out[13] = y; out[14] = z; out[15] = 1;
  return out;
}
export function extAnimalMatrix(x, y, z, yaw = 0, scale = 1) {
  return writeExtAnimalMatrix(new Float32Array(16), x, y, z, yaw, scale);
}

// Eel: T * Ry(yaw) * Rx(pitch) * S(scale) aligned with its velocity vector.
export function writeExtEelMatrix(out, x, y, z, vx, vy, vz, scale) {
  const sp = Math.hypot(vx, vz) || 1e-6;
  const yaw = Math.atan2(vx, vz);
  const pitch = -Math.atan2(vy, sp);
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
  out[0] = cy * scale; out[1] = 0; out[2] = -sy * scale; out[3] = 0;
  out[4] = sy * sx * scale; out[5] = cx * scale; out[6] = cy * sx * scale; out[7] = 0;
  out[8] = sy * cx * scale; out[9] = -sx * scale; out[10] = cy * cx * scale; out[11] = 0;
  out[12] = x; out[13] = y; out[14] = z; out[15] = 1;
  return out;
}

export const EXT_ANIMAL = {
  GOOSE: 0,
  CAT: 1,
  KAIJU: 2,
  EEL: 3,
  LUCKYCAT: 4,
  FROG: 5,
  FISH: 6,
  SAMURAI: 7,
};
