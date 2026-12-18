// Three differently shaped low-poly enemy spaceships, authored in metres with
// the nose pointing toward -Z. Each vertex carries a base colour (vec3) and a
// glow flag (1 = engine / running light, rendered emissive).
//
//   0  Dart     - sleek delta-wing interceptor (pointed nose, swept wings,
//                 twin tail fins, two glowing engines)
//   1  Bulwark  - bulky cruiser (blocky hull, stepped bridge tower, wide wing
//                 struts, two side engine pods with big glowing thrusters)
//   2  Orbiter  - flying-saucer disc (faceted rim, glowing dome, rim pods,
//                 underside emitter)

function shipBuilder() {
  const positions = [];
  const normals = [];
  const colors = [];
  const glows = [];

  function tri(a, b, c, color, glow = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    for (const p of [a, b, c]) {
      positions.push(p[0], p[1], p[2]);
      normals.push(nx, ny, nz);
      colors.push(color[0], color[1], color[2]);
      glows.push(glow);
    }
  }
  function quad(a, b, c, d, color, glow = 0) {
    tri(a, b, c, color, glow);
    tri(a, c, d, color, glow);
  }
  // Axis-aligned box given by centre and half extents.
  function box(cx, cy, cz, hx, hy, hz, color, glow = 0, colorSide = null, colorTop = null) {
    const p = (sx, sy, sz) => [cx + sx * hx, cy + sy * hy, cz + sz * hz];
    const side = colorSide || color;
    const top = colorTop || color;
    quad(p(-1, -1, -1), p(1, -1, -1), p(1, 1, -1), p(-1, 1, -1), side, glow); // front (-Z)
    quad(p(1, -1, 1), p(-1, -1, 1), p(-1, 1, 1), p(1, 1, 1), side, glow); // back (+Z)
    quad(p(-1, -1, 1), p(-1, -1, -1), p(-1, 1, -1), p(-1, 1, 1), side, glow); // left
    quad(p(1, -1, -1), p(1, -1, 1), p(1, 1, 1), p(1, 1, -1), side, glow); // right
    quad(p(-1, 1, -1), p(1, 1, -1), p(1, 1, 1), p(-1, 1, 1), top, glow); // top
    quad(p(-1, -1, 1), p(1, -1, 1), p(1, -1, -1), p(-1, -1, -1), side, glow); // bottom
  }
  // Tapered rectangular prism along Z: end caps at z0 and z1 with half-width /
  // half-height and vertical centre offsets.
  function frustum(z0, w0, h0, cy0, z1, w1, h1, cy1, color, glow = 0, colorSide = null, colorEnd = null) {
    const a = (sx, sy, z, w, h, cy) => [sx * w, cy + sy * h, z];
    const side = colorSide || color;
    const end = colorEnd || color;
    const f00 = a(-1, -1, z0, w0, h0, cy0), f10 = a(1, -1, z0, w0, h0, cy0);
    const f01 = a(-1, 1, z0, w0, h0, cy0), f11 = a(1, 1, z0, w0, h0, cy0);
    const b00 = a(-1, -1, z1, w1, h1, cy1), b10 = a(1, -1, z1, w1, h1, cy1);
    const b01 = a(-1, 1, z1, w1, h1, cy1), b11 = a(1, 1, z1, w1, h1, cy1);
    quad(f00, f10, f11, f01, end, glow); // front cap
    quad(b10, b00, b01, b11, color, glow); // back cap
    quad(f00, b00, b10, f10, side, glow); // bottom
    quad(f01, f11, b11, b01, color, glow); // top
    quad(b00, f00, f01, b01, side, glow); // left
    quad(f10, b10, b11, f11, side, glow); // right
  }
  // Flat plate in the XZ plane (convex polygon) with a small thickness in Y.
  function plateXZ(points, y, thickness, color, colorSide = null, colorBottom = null) {
    const t = thickness * 0.5;
    const top = points.map(([x, z]) => [x, y + t, z]);
    const bot = points.map(([x, z]) => [x, y - t, z]);
    for (let i = 1; i + 1 < top.length; i++) {
      tri(top[0], top[i], top[i + 1], color);
      tri(bot[0], bot[i + 1], bot[i], colorBottom || color);
    }
    const side = colorSide || color;
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length;
      quad(top[i], bot[i], bot[j], top[j], side);
    }
  }

  return { positions, normals, colors, glows, tri, quad, box, frustum, plateXZ };
}

function finishShip(b) {
  return {
    positions: new Float32Array(b.positions),
    normals: new Float32Array(b.normals),
    colors: new Float32Array(b.colors),
    glows: new Float32Array(b.glows),
    count: b.positions.length / 3,
  };
}

// Ship 0: "Dart" — sleek delta-wing interceptor.
export function buildShipDart() {
  const b = shipBuilder();
  const hull = [0.74, 0.8, 0.88];
  const dark = [0.36, 0.42, 0.56];
  const accent = [0.24, 0.6, 0.95];
  const canopy = [0.3, 0.8, 1.0];
  const engine = [1.0, 0.62, 0.22];

  // Faceted fuselage: nose tip -> main ring -> tail ring.
  const nose = [0, 0.0, -0.34];
  const r1 = [
    [0.0, 0.072, -0.07],
    [0.06, 0.03, -0.07],
    [0.06, -0.035, -0.07],
    [0.0, -0.062, -0.07],
    [-0.06, -0.035, -0.07],
    [-0.06, 0.03, -0.07],
  ];
  const r2 = [
    [0.0, 0.038, 0.19],
    [0.032, 0.018, 0.19],
    [0.032, -0.02, 0.19],
    [0.0, -0.036, 0.19],
    [-0.032, -0.02, 0.19],
    [-0.032, 0.018, 0.19],
  ];
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    b.tri(nose, r1[j], r1[i], i % 2 === 0 ? hull : [0.62, 0.7, 0.82]);
    b.quad(r1[i], r1[j], r2[j], r2[i], i % 2 === 0 ? hull : [0.56, 0.64, 0.78]);
  }
  // tail cap (dark) and engine nozzles (glow)
  b.quad(r2[0], r2[1], r2[4], r2[5], dark);
  b.quad(r2[1], r2[2], r2[3], r2[4], dark);
  b.box(0.026, -0.006, 0.205, 0.02, 0.02, 0.022, engine, 1);
  b.box(-0.026, -0.006, 0.205, 0.02, 0.02, 0.022, engine, 1);

  // Swept delta wings (thin plates).
  b.plateXZ([[0.05, -0.05], [0.28, 0.13], [0.05, 0.17]], 0.0, 0.018, accent, [0.2, 0.5, 0.82], dark);
  b.plateXZ([[-0.05, -0.05], [-0.05, 0.17], [-0.28, 0.13]], 0.0, 0.018, accent, [0.2, 0.5, 0.82], dark);
  // Wing-tip cannons.
  b.box(0.275, 0, 0.09, 0.014, 0.014, 0.06, dark);
  b.box(-0.275, 0, 0.09, 0.014, 0.014, 0.06, dark);

  // Twin tail fins.
  b.box(0.055, 0.062, 0.165, 0.008, 0.05, 0.065, hull, 0, [0.58, 0.66, 0.8]);
  b.box(-0.055, 0.062, 0.165, 0.008, 0.05, 0.065, hull, 0, [0.58, 0.66, 0.8]);

  // Cockpit canopy (bright glass).
  b.frustum(-0.19, 0.022, 0.012, 0.034, -0.03, 0.04, 0.03, 0.056, canopy, 0, [0.22, 0.55, 0.8], [0.26, 0.66, 0.92]);
  return finishShip(b);
}

// Ship 1: "Bulwark" — bulky cruiser.
export function buildShipCruiser() {
  const b = shipBuilder();
  const hull = [0.62, 0.6, 0.56];
  const hullLight = [0.74, 0.72, 0.66];
  const dark = [0.34, 0.34, 0.4];
  const stripe = [0.92, 0.52, 0.18];
  const engine = [0.45, 1.0, 0.75];
  const windowC = [1.0, 0.86, 0.42];

  // Forward bow wedge and main hull.
  b.frustum(-0.37, 0.045, 0.028, -0.005, -0.13, 0.1, 0.068, 0.0, hull, 0, hull, dark);
  b.frustum(-0.13, 0.1, 0.068, 0.0, 0.27, 0.088, 0.064, 0.0, hull, 0, hull, dark);
  // Painted stripe band near the bow.
  b.box(0, 0.0, -0.08, 0.099, 0.02, 0.035, stripe, 0, stripe);

  // Wide wing struts to the engine pods.
  b.box(0.17, 0, 0.08, 0.085, 0.02, 0.11, hullLight, 0, hull, stripe);
  b.box(-0.17, 0, 0.08, 0.085, 0.02, 0.11, hullLight, 0, hull, stripe);

  // Side engine pods + glowing rear thrusters.
  for (const s of [1, -1]) {
    b.box(s * 0.26, -0.005, 0.07, 0.05, 0.05, 0.2, dark, 0, hull);
    b.box(s * 0.26, -0.005, -0.145, 0.036, 0.036, 0.022, stripe, 0, stripe);
    b.box(s * 0.26, -0.005, 0.275, 0.036, 0.036, 0.014, engine, 1);
  }

  // Superstructure + bridge tower + lit windows.
  b.box(0, 0.088, 0.03, 0.052, 0.032, 0.13, hullLight);
  b.box(0, 0.132, 0.075, 0.032, 0.024, 0.055, dark, 0, hull);
  b.box(0, 0.134, 0.018, 0.026, 0.008, 0.008, windowC, 1);
  // Dorsal fin / antenna.
  b.box(0, 0.168, 0.125, 0.007, 0.024, 0.03, stripe);
  b.box(0, 0.092, -0.065, 0.036, 0.01, 0.035, dark);

  // Rear centre thruster between the pods.
  b.box(0, 0.0, 0.285, 0.045, 0.034, 0.014, engine, 1);
  return finishShip(b);
}

// Ship 2: "Orbiter" — flying-saucer disc.
export function buildShipSaucer() {
  const b = shipBuilder();
  const hull = [0.58, 0.36, 0.86];
  const hullDark = [0.3, 0.2, 0.52];
  const hullAlt = [0.7, 0.46, 0.94];
  const dome = [0.45, 0.9, 1.0];
  const lightPink = [1.0, 0.5, 0.82];
  const emitter = [0.55, 0.95, 1.0];

  const SEG = 12;
  const rimR = 0.31;
  const upperR = 0.18;
  const lowerR = 0.17;
  const rim = [], up = [], low = [];
  for (let i = 0; i < SEG; i++) {
    const a = (i / SEG) * Math.PI * 2;
    rim.push([Math.cos(a) * rimR, 0, Math.sin(a) * rimR]);
    up.push([Math.cos(a) * upperR, 0.068, Math.sin(a) * upperR]);
    low.push([Math.cos(a) * lowerR, -0.055, Math.sin(a) * lowerR]);
  }
  const apex = [0, 0.125, 0];
  const bottom = [0, -0.088, 0];

  for (let i = 0; i < SEG; i++) {
    const j = (i + 1) % SEG;
    // upper hull ring (rim -> upper ring), alternating two hull tones
    b.quad(rim[i], rim[j], up[j], up[i], i % 2 === 0 ? hull : hullAlt);
    // top dome (glowing glass)
    b.tri(up[i], up[j], apex, dome, 1);
    // lower hull (rim -> lower ring) darker
    b.quad(rim[j], rim[i], low[i], low[j], hullDark);
    // underside (dark)
    b.tri(low[j], low[i], bottom, hullDark);
  }

  // Four glowing rim pods.
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    b.box(Math.cos(a) * 0.305, 0, Math.sin(a) * 0.305, 0.034, 0.02, 0.034, lightPink, 1);
  }
  // Underside emitter and a raised hub ring on top.
  b.box(0, -0.09, 0, 0.075, 0.014, 0.075, emitter, 1);
  b.box(0, 0.028, 0, 0.16, 0.008, 0.16, hullAlt, 0, hull);
  return finishShip(b);
}

export const SHIP_BUILDERS = [buildShipDart, buildShipCruiser, buildShipSaucer];
