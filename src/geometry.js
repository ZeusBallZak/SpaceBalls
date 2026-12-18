// Procedural geometry builders. All coordinates are in metres (unit shapes
// are scaled by model matrices in the renderer).

// Unit UV-sphere (radius 1) with per-vertex normals.
export function buildSphere(segments = 40, rings = 26) {
  const positions = [];
  const normals = [];
  const indices = [];

  for (let r = 0; r <= rings; r++) {
    const theta = (r / rings) * Math.PI; // 0 at north pole
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let s = 0; s <= segments; s++) {
      const phi = (s / segments) * Math.PI * 2;
      const x = sinT * Math.cos(phi);
      const y = cosT;
      const z = sinT * Math.sin(phi);
      positions.push(x, y, z);
      normals.push(x, y, z);
    }
  }

  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segments; s++) {
      const a = r * (segments + 1) + s;
      const b = a + segments + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint16Array(indices),
  };
}

// Flat planetary ring in the local XZ plane, radius expressed in units of the
// host planet's sphere radius. uv.x = radial fraction (inner->outer),
// uv.y = angular fraction.
export function buildRing(inner = 1.22, outer = 1.76, segments = 128) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    // inner
    positions.push(c * inner, 0, s * inner);
    normals.push(0, 1, 0);
    uvs.push(0, i / segments);
    // outer
    positions.push(c * outer, 0, s * outer);
    normals.push(0, 1, 0);
    uvs.push(1, i / segments);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}

// Faceted 3D five-pointed star (unit outer radius) with front/back apexes.
// Returned as non-indexed triangles with flat face normals.
export function buildStar() {
  const outline = [];
  for (let i = 0; i < 10; i++) {
    const isOuter = i % 2 === 0;
    const angle = Math.PI / 2 + (i * Math.PI) / 5;
    const radius = isOuter ? 1.0 : 0.42;
    outline.push([Math.cos(angle) * radius, Math.sin(angle) * radius, 0]);
  }
  const apexF = [0, 0, 0.36];
  const apexB = [0, 0, -0.36];

  const positions = [];
  const normals = [];

  function addTriangle(a, b, c) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    // orient outwards (away from origin)
    const cx = (a[0] + b[0] + c[0]) / 3;
    const cy = (a[1] + b[1] + c[1]) / 3;
    const cz = (a[2] + b[2] + c[2]) / 3;
    if (nx * cx + ny * cy + nz * cz < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    for (const p of [a, b, c]) {
      positions.push(p[0], p[1], p[2]);
      normals.push(nx, ny, nz);
    }
  }

  for (let i = 0; i < 10; i++) {
    const v0 = outline[i];
    const v1 = outline[(i + 1) % 10];
    addTriangle(apexF, v0, v1);
    addTriangle(apexB, v1, v0);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    count: positions.length / 3,
  };
}

// Natural-looking banana (research-informed): a slightly asymmetric curved
// crescent swept along a cubic Bezier centreline, wider around the belly and
// tapering toward both ends. The peel has FIVE rounded longitudinal ridges
// (the five peel facets of a real banana, visible as gentle pentagonal
// scalloping in the cross-section) and a waxy slightly flattened profile.
// At the blossom end (t=0, -X side) a compact dark-brown circular nub sticks
// out; at the stem end (+X side) the fruit narrows into a short pale-green
// curved pedicel stem. Local space: length along X (~0.92), smile curve in XY
// (belly low, ends high), thickness along Z. Returns non-indexed triangle
// lists plus per-part vertex counts (bodyCount, stemCount, tipCount) so the
// renderer can tint body (yellow), stem (green) and blossom nub (brown).
export function buildBanana({ segments = 26, sides = 20 } = {}) {
  const TAU = Math.PI * 2;
  const RIDGES = 5; // five longitudinal peel facets/ridges
  const RIDGE_AMP = 0.115; // rounded ridge relief on the body
  const FLATTEN_Z = 0.83; // slightly flattened cross-section (thicker in XY than Z)
  const positions = [];
  const normals = [];

  const P0 = [-0.4, -0.02]; // blossom tip (slightly lower than the stem end → asymmetry)
  const P1 = [-0.28, -0.44];
  const P2 = [0.28, -0.44];
  const P3 = [0.4, 0.1]; // stem end (higher upward curl than the blossom end)
  const bez = (t) => {
    const u = 1 - t;
    return [
      u * u * u * P0[0] + 3 * u * u * t * P1[0] + 3 * u * t * t * P2[0] + t * t * t * P3[0],
      u * u * u * P0[1] + 3 * u * u * t * P1[1] + 3 * u * t * t * P2[1] + t * t * t * P3[1],
    ];
  };
  const bezTan = (t) => {
    const u = 1 - t;
    let tx = 3 * u * u * (P1[0] - P0[0]) + 6 * u * t * (P2[0] - P1[0]) + 3 * t * t * (P3[0] - P2[0]);
    let ty = 3 * u * u * (P1[1] - P0[1]) + 6 * u * t * (P2[1] - P1[1]) + 3 * t * t * (P3[1] - P2[1]);
    const tl = Math.hypot(tx, ty) || 1;
    return [tx / tl, ty / tl];
  };
  const frameAt = (t) => {
    const p = bez(t);
    const [tx, ty] = bezTan(t);
    return { x: p[0], y: p[1], tx, ty, nx: -ty, ny: tx }; // N = inner/upper (belly → inside of the smile)
  };

  // Fat belly around 44% of the length, blunt small blossom end, narrowing to
  // the stem neck at the +X end.
  const bodyRadius = (u) => {
    const tipR = 0.032;
    const midR = 0.108;
    const neckR = 0.044;
    if (u < 0.44) {
      const s = u / 0.44;
      const e = s * s * (3 - 2 * s);
      return tipR + (midR - tipR) * Math.pow(e, 0.72);
    }
    const s = (u - 0.44) / 0.56;
    const e = s * s * (3 - 2 * s);
    return midR + (neckR - midR) * e;
  };

  // General tube emitter: `ringFn(s, phi)` returns { p, n } for s in 0..1 and
  // phi around the tube; caps close both ends with supplied outward normals.
  // Returns the number of output vertices appended to positions/normals.
  const appendTube = (ringCount, ringFn, capStartN, capEndN) => {
    const lp = [];
    const ln = [];
    const li = [];
    const addV = (p, n) => {
      lp.push(p[0], p[1], p[2]);
      ln.push(n[0], n[1], n[2]);
      return lp.length / 3 - 1;
    };
    const rows = [];
    for (let i = 0; i < ringCount; i++) {
      const s = ringCount > 1 ? i / (ringCount - 1) : 1;
      const row = [];
      for (let j = 0; j <= sides; j++) {
        const v = ringFn(s, (j / sides) * TAU);
        row.push(addV(v.p, v.n));
      }
      rows.push(row);
    }
    for (let i = 0; i < ringCount - 1; i++) {
      for (let j = 0; j < sides; j++) {
        const a = rows[i][j];
        const b = rows[i + 1][j];
        const a1 = rows[i][j + 1];
        const b1 = rows[i + 1][j + 1];
        li.push(a, b, a1, a1, b, b1);
      }
    }
    const capNormal = (v) => {
      const l = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / l, v[1] / l, v[2] / l];
    };
    const addCap = (row, n, flip) => {
      let cx = 0, cy = 0, cz = 0;
      for (let j = 0; j < sides; j++) {
        const vi = row[j];
        cx += lp[vi * 3];
        cy += lp[vi * 3 + 1];
        cz += lp[vi * 3 + 2];
      }
      cx /= sides; cy /= sides; cz /= sides;
      const c = addV([cx, cy, cz], n);
      for (let j = 0; j < sides; j++) {
        const a = row[j];
        const b = row[j + 1];
        if (flip) li.push(c, b, a);
        else li.push(c, a, b);
      }
    };
    addCap(rows[0], capNormal(capStartN), true);
    addCap(rows[ringCount - 1], capNormal(capEndN), false);
    const before = positions.length / 3;
    for (const vi of li) {
      positions.push(lp[vi * 3], lp[vi * 3 + 1], lp[vi * 3 + 2]);
      normals.push(ln[vi * 3], ln[vi * 3 + 1], ln[vi * 3 + 2]);
    }
    return positions.length / 3 - before;
  };

  // ---- body: crescent with five rounded longitudinal ridges ----
  const BODY_T_END = 0.9; // body stops at the stem neck; stem continues past P3
  const bodyRing = (s, phi) => {
    const f = frameAt(s * BODY_T_END);
    const radius = bodyRadius(s);
    const twist = 0.32 + 0.28 * s; // slight natural ridge rotation along the fruit
    const ang = RIDGES * (phi + twist);
    const rr = radius * (1 + RIDGE_AMP * Math.cos(ang));
    const cu = rr * Math.cos(phi);
    const cw = rr * Math.sin(phi) * FLATTEN_Z;
    const p = [f.x + f.nx * cu, f.y + f.ny * cu, cw];
    // Analytic normal of the ridged cross-section (outward in the N/Z plane).
    const drr = -radius * RIDGE_AMP * RIDGES * Math.sin(ang);
    const du = drr * Math.cos(phi) - rr * Math.sin(phi);
    const dw = (drr * Math.sin(phi) + rr * Math.cos(phi)) * FLATTEN_Z;
    let nN = dw;
    let nZ = -du;
    const nl = Math.hypot(nN, nZ) || 1;
    nN /= nl; nZ /= nl;
    return { p, n: [f.nx * nN, f.ny * nN, nZ] };
  };
  const fStart = frameAt(0);
  const fBodyEnd = frameAt(BODY_T_END);
  const bodyCount = appendTube(
    segments + 1,
    bodyRing,
    [-fStart.tx, -fStart.ty, 0],
    [fBodyEnd.tx, fBodyEnd.ty, 0]
  );

  // ---- stem (pedicel): short, narrower, pale-green, gently curling upward ----
  const STEM_BASE_T = 0.86;
  const stemBase = frameAt(STEM_BASE_T);
  const stemCenter = (s) => {
    const along = 0.01 + 0.17 * s;
    const curl = 0.04 * s * s; // curls slightly toward the inner/upper side
    return [
      stemBase.x + stemBase.tx * along + stemBase.nx * curl,
      stemBase.y + stemBase.ty * along + stemBase.ny * curl,
    ];
  };
  const stemFrame = (s) => {
    const eps = 1e-4;
    const a = stemCenter(Math.max(0, s - eps));
    const b = stemCenter(Math.min(1, s + eps));
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl; ty /= tl;
    const c = stemCenter(s);
    return { x: c[0], y: c[1], tx, ty, nx: -ty, ny: tx };
  };
  const stemRadius = (s) => 0.05 * (1 - 0.36 * s) + 0.006 * Math.sin(Math.PI * s);
  const stemRing = (s, phi) => {
    const f = stemFrame(s);
    const r = stemRadius(s);
    const ang = RIDGES * (phi + 0.2); // stem keeps subtle faceted ridges
    const rr = r * (1 + 0.07 * Math.cos(ang));
    const cu = rr * Math.cos(phi);
    const cw = rr * Math.sin(phi) * 0.9;
    const p = [f.x + f.nx * cu, f.y + f.ny * cu, cw];
    const drr = -r * 0.07 * RIDGES * Math.sin(ang);
    const du = drr * Math.cos(phi) - rr * Math.sin(phi);
    const dw = (drr * Math.sin(phi) + rr * Math.cos(phi)) * 0.9;
    let nN = dw;
    let nZ = -du;
    const nl = Math.hypot(nN, nZ) || 1;
    nN /= nl; nZ /= nl;
    return { p, n: [f.nx * nN, f.ny * nN, nZ] };
  };
  const sf0 = stemFrame(0);
  const sf1 = stemFrame(1);
  const stemCount = appendTube(
    8,
    stemRing,
    [-sf0.tx, -sf0.ty, 0],
    [sf1.tx, sf1.ty, 0]
  );

  // ---- blossom-end nub: compact dry dark-brown circular scar/remnant ----
  const tipBase = frameAt(0);
  const tipRadius = (s) => 0.027 * (1 - 0.36 * s);
  const tipRing = (s, phi) => {
    const along = -(0.012 + 0.04 * s); // protrudes past the blossom end
    const cx = tipBase.x + tipBase.tx * along;
    const cy = tipBase.y + tipBase.ty * along;
    const r = tipRadius(s);
    const cu = r * Math.cos(phi);
    const cw = r * Math.sin(phi) * 0.9;
    const p = [cx + tipBase.nx * cu, cy + tipBase.ny * cu, cw];
    let nN = Math.cos(phi);
    let nZ = Math.sin(phi) / 0.9;
    const nl = Math.hypot(nN, nZ) || 1;
    nN /= nl; nZ /= nl;
    return { p, n: [tipBase.nx * nN, tipBase.ny * nN, nZ] };
  };
  const tipCount = appendTube(
    4,
    tipRing,
    [tipBase.tx, tipBase.ty, 0],
    [-tipBase.tx, -tipBase.ty, 0]
  );

  const count = positions.length / 3;
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    count,
    bodyCount,
    stemCount,
    tipCount,
  };
}

// Stylized toadstool mushroom (red cap with white spots is shaded in the
// fragment shader): cream stem, domed cap and underside gills. Local origin is
// at the stem base, +Y up; total height ~0.82, cap radius ~0.46.
// `parts`: 0 = stem, 1 = red cap top, 2 = gill underside.
export function buildMushroom({ radialSegments = 14, capRings = 7 } = {}) {
  const TAU = Math.PI * 2;
  const positions = [];
  const normals = [];
  const parts = [];
  const addTri = (a, b, c, part) => {
    for (const v of [a, b, c]) {
      positions.push(v.p[0], v.p[1], v.p[2]);
      normals.push(v.n[0], v.n[1], v.n[2]);
      parts.push(part);
    }
  };
  const norm3 = (x, y, z) => {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  };

  // ---- stem: gently bulging tapered column ----
  const stemYs = [0, 0.12, 0.28, 0.44, 0.52];
  const stemRs = [0.17, 0.125, 0.1, 0.088, 0.1];
  const stemVert = (j, s) => {
    const th = (s / radialSegments) * TAU;
    const c = Math.cos(th);
    const si = Math.sin(th);
    const r = stemRs[j];
    return {
      p: [r * c, stemYs[j], r * si],
      n: norm3(c, 0.16, si),
    };
  };
  for (let j = 0; j < stemYs.length - 1; j++) {
    for (let s = 0; s < radialSegments; s++) {
      const a = stemVert(j, s);
      const b = stemVert(j, s + 1);
      const c = stemVert(j + 1, s);
      const d = stemVert(j + 1, s + 1);
      addTri(a, c, b, 0);
      addTri(b, c, d, 0);
    }
  }
  // closed stem bottom
  {
    const center = { p: [0, 0, 0], n: [0, -1, 0] };
    for (let s = 0; s < radialSegments; s++) {
      const a = stemVert(0, s);
      const b = stemVert(0, s + 1);
      a.n = [0, -1, 0];
      b.n = [0, -1, 0];
      addTri(center, b, a, 0);
    }
  }

  // ---- cap: ellipsoid dome (wide fly-agaric cap) ----
  const capRX = 0.46;
  const capRY = 0.36;
  const capCY = 0.46;
  const phiMax = 1.62; // slightly past the equator -> flared skirt rim
  const capVert = (k, s) => {
    const phi = (k / capRings) * phiMax;
    const th = (s / radialSegments) * TAU;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    const c = Math.cos(th);
    const si = Math.sin(th);
    return {
      p: [capRX * sinP * c, capCY + capRY * cosP, capRX * sinP * si],
      n: norm3((sinP * c) / capRX, cosP / capRY, (sinP * si) / capRX),
    };
  };
  for (let k = 0; k < capRings; k++) {
    for (let s = 0; s < radialSegments; s++) {
      if (k === 0) {
        const top = capVert(0, 0);
        const c = capVert(1, s);
        const d = capVert(1, s + 1);
        addTri(top, c, d, 1);
      } else {
        const a = capVert(k, s);
        const b = capVert(k, s + 1);
        const c = capVert(k + 1, s);
        const d = capVert(k + 1, s + 1);
        addTri(a, c, b, 1);
        addTri(b, c, d, 1);
      }
    }
  }

  // ---- underside gills (recessed disc under the cap) ----
  const rimR = capRX * Math.sin(phiMax);
  const rimY = capCY + capRY * Math.cos(phiMax) - 0.012;
  const innerR = 0.1;
  const innerY = 0.45;
  const ringVert = (r, y, s, part) => {
    const th = (s / radialSegments) * TAU;
    return { p: [r * Math.cos(th), y, r * Math.sin(th)], n: [0, -1, 0] };
  };
  for (let s = 0; s < radialSegments; s++) {
    const r0 = ringVert(rimR, rimY, s, 2);
    const r1 = ringVert(rimR, rimY, s + 1, 2);
    const i0 = ringVert(innerR, innerY, s, 2);
    const i1 = ringVert(innerR, innerY, s + 1, 2);
    addTri(r0, i0, r1, 2);
    addTri(r1, i0, i1, 2);
  }
  {
    const center = { p: [0, innerY, 0], n: [0, -1, 0] };
    for (let s = 0; s < radialSegments; s++) {
      const a = ringVert(innerR, innerY, s, 2);
      const b = ringVert(innerR, innerY, s + 1, 2);
      addTri(center, a, b, 2);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    parts: new Float32Array(parts),
    count: positions.length / 3,
  };
}

// Classic amber beer bottle: lathed profile (body, shoulder, neck, lip) with a
// closed bottom and crown cap, local origin at the base, height 0.9, body
// radius ~0.215. Returns non-indexed triangles with positions, normals and
// cylindrical UVs (u around the bottle 0..1, v = local y / 0.9) for the label.
export function buildBeerBottle({ radialSegments = 20 } = {}) {
  const TAU = Math.PI * 2;
  const H = 0.9;
  // [y, radius] profile from the bottom edge up to the crown cap
  const profile = [
    [0.0, 0.185],
    [0.02, 0.208],
    [0.055, 0.215],
    [0.14, 0.215],
    [0.3, 0.215],
    [0.46, 0.212],
    [0.53, 0.2],
    [0.59, 0.165],
    [0.65, 0.12],
    [0.71, 0.088],
    [0.8, 0.08],
    [0.845, 0.082],
    [0.86, 0.105],
    [0.885, 0.105],
    [0.9, 0.09],
  ];
  // outward profile normals (radial, y) from neighbouring points
  const pn = profile.map((pt, i) => {
    const prev = profile[Math.max(0, i - 1)];
    const next = profile[Math.min(profile.length - 1, i + 1)];
    const dy = next[0] - prev[0];
    const dr = next[1] - prev[1];
    let nr = dy;
    let ny = -dr;
    if (nr <= 0) {
      nr = 0.001;
    }
    const nl = Math.hypot(nr, ny) || 1;
    return [nr / nl, ny / nl];
  });
  const positions = [];
  const normals = [];
  const uvs = [];
  const addVert = (x, y, z, nx, ny, nz, u, v) => {
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
    uvs.push(u, v);
  };
  const addTri = (a, b, c) => {
    for (const v of [a, b, c]) addVert(v.x, v.y, v.z, v.nx, v.ny, v.nz, v.u, v.v);
  };
  const ringVert = (i, s) => {
    const th = (s / radialSegments) * TAU;
    const c = Math.cos(th);
    const si = Math.sin(th);
    const y = profile[i][0];
    const r = profile[i][1];
    return {
      x: r * c,
      y,
      z: r * si,
      nx: pn[i][0] * c,
      ny: pn[i][1],
      nz: pn[i][0] * si,
      u: s / radialSegments,
      v: y / H,
    };
  };
  for (let i = 0; i < profile.length - 1; i++) {
    for (let s = 0; s < radialSegments; s++) {
      const a = ringVert(i, s);
      const b = ringVert(i, s + 1);
      const c = ringVert(i + 1, s);
      const d = ringVert(i + 1, s + 1);
      addTri(a, c, b);
      addTri(b, c, d);
    }
  }
  // closed bottom disc (facing down)
  const bottomCenter = { x: 0, y: 0, z: 0, nx: 0, ny: -1, nz: 0, u: 0.5, v: 0 };
  for (let s = 0; s < radialSegments; s++) {
    const a = ringVert(0, s);
    const b = ringVert(0, s + 1);
    a.ny = -1;
    a.nx = 0;
    a.nz = 0;
    b.ny = -1;
    b.nx = 0;
    b.nz = 0;
    addTri(bottomCenter, a, b);
  }
  // closed crown cap top disc (facing up; shader paints it gold)
  const topCenter = { x: 0, y: H, z: 0, nx: 0, ny: 1, nz: 0, u: 0.5, v: 1 };
  const topI = profile.length - 1;
  for (let s = 0; s < radialSegments; s++) {
    const a = ringVert(topI, s);
    const b = ringVert(topI, s + 1);
    a.ny = 1;
    a.nx = 0;
    a.nz = 0;
    b.ny = 1;
    b.nx = 0;
    b.nz = 0;
    addTri(topCenter, a, b);
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    count: positions.length / 3,
  };
}

// Irregular pointed glass shard (elongated tetrahedron, flat-shaded faces,
// non-indexed triangles), unit-ish size (~1.17 tall) scaled per shard.
export function buildGlassShard() {
  const verts = [
    [0.0, -0.58, 0.0],
    [0.25, 0.06, 0.1],
    [-0.16, 0.24, -0.08],
    [0.02, 0.62, 0.05],
  ];
  const faces = [
    [0, 2, 1],
    [0, 1, 3],
    [0, 3, 2],
    [1, 2, 3],
  ];
  const cx = (verts[0][0] + verts[1][0] + verts[2][0] + verts[3][0]) / 4;
  const cy = (verts[0][1] + verts[1][1] + verts[2][1] + verts[3][1]) / 4;
  const cz = (verts[0][2] + verts[1][2] + verts[2][2] + verts[3][2]) / 4;
  const positions = [];
  const normals = [];
  for (const [ia, ib, ic] of faces) {
    const a = verts[ia];
    const b = verts[ib];
    const c = verts[ic];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    // orient outward
    const mx = (a[0] + b[0] + c[0]) / 3 - cx;
    const my = (a[1] + b[1] + c[1]) / 3 - cy;
    const mz = (a[2] + b[2] + c[2]) / 3 - cz;
    if (nx * mx + ny * my + nz * mz < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    // flip winding to match the outward normal
    const pts = nx * mx + ny * my + nz * mz >= 0 ? [a, b, c] : [a, c, b];
    for (const p of pts) {
      positions.push(p[0], p[1], p[2]);
      normals.push(nx, ny, nz);
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    count: positions.length / 3,
  };
}

// Chocolate protein bar slab: closed rectangular box, local size 1.0 long (X),
// 0.28 tall (Y), 0.42 thick (Z), flat face normals. The protein shader carves
// three spherical bites out of the top/front edge per pixel using uBites.
export function buildProteinBar() {
  const X = 0.5, Y = 0.14, Z = 0.21;
  const faces = [
    { n: [0, 0, 1], c: [[-X, -Y, Z], [X, -Y, Z], [X, Y, Z], [-X, Y, Z]] }, // front
    { n: [0, 0, -1], c: [[X, -Y, -Z], [-X, -Y, -Z], [-X, Y, -Z], [X, Y, -Z]] }, // back
    { n: [1, 0, 0], c: [[X, -Y, Z], [X, -Y, -Z], [X, Y, -Z], [X, Y, Z]] }, // right
    { n: [-1, 0, 0], c: [[-X, -Y, -Z], [-X, -Y, Z], [-X, Y, Z], [-X, Y, -Z]] }, // left
    { n: [0, 1, 0], c: [[-X, Y, Z], [X, Y, Z], [X, Y, -Z], [-X, Y, -Z]] }, // top
    { n: [0, -1, 0], c: [[-X, -Y, -Z], [X, -Y, -Z], [X, -Y, Z], [-X, -Y, Z]] }, // bottom
  ];
  const positions = [];
  const normals = [];
  for (const f of faces) {
    const tri = (a, b, c) => {
      for (const p of [a, b, c]) {
        positions.push(p[0], p[1], p[2]);
        normals.push(f.n[0], f.n[1], f.n[2]);
      }
    };
    tri(f.c[0], f.c[1], f.c[2]);
    tri(f.c[0], f.c[2], f.c[3]);
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    count: positions.length / 3,
  };
}

// Traditional Cupid arrow: wooden shaft, broad steel arrowhead, gold socket,
// rose ribbon grip, ivory nock and three swept feather fletchings (white
// leading half, rose trailing half). Local tip points along -Z (tip z=-0.46,
// nock z=+0.345); unit normals + per-vertex RGB colours for ARROW_VS/FS.
export function buildCupidArrow() {
  const positions = [];
  const normals = [];
  const colors = [];
  const push = (p, n, c) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
    colors.push(c[0], c[1], c[2]);
  };
  const triFlat = (a, b, c, col) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    push(a, [nx, ny, nz], col);
    push(b, [nx, ny, nz], col);
    push(c, [nx, ny, nz], col);
  };
  const quadFlat = (a, b, c, d, col) => {
    triFlat(a, b, c, col);
    triFlat(a, c, d, col);
  };
  // cylinder along Z with smooth radial normals
  const cylinder = (r, z0, z1, segments, col) => {
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 1) / segments) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const n0 = [c0, s0, 0], n1 = [c1, s1, 0];
      const p00 = [c0 * r, s0 * r, z0];
      const p10 = [c1 * r, s1 * r, z0];
      const p01 = [c0 * r, s0 * r, z1];
      const p11 = [c1 * r, s1 * r, z1];
      push(p00, n0, col); push(p01, n0, col); push(p10, n1, col);
      push(p10, n1, col); push(p01, n0, col); push(p11, n1, col);
    }
  };
  const WOOD = [0.6, 0.38, 0.2];
  const WOOD_DARK = [0.48, 0.29, 0.15];
  const STEEL = [0.83, 0.86, 0.92];
  const STEEL_DARK = [0.58, 0.62, 0.72];
  const GOLD = [0.93, 0.74, 0.32];
  const ROSE = [0.96, 0.28, 0.46];
  const IVORY = [0.96, 0.9, 0.82];
  const FEATHER_WHITE = [0.98, 0.95, 0.9];

  // wooden shaft (slightly darker toward the fletching)
  cylinder(0.016, -0.28, 0.04, 10, WOOD);
  cylinder(0.016, 0.04, 0.3, 10, WOOD_DARK);
  // rose ribbon grip
  cylinder(0.02, 0.03, 0.09, 10, ROSE);
  // gold socket collar + ivory nock
  cylinder(0.022, -0.3, -0.265, 8, GOLD);
  cylinder(0.018, 0.3, 0.345, 8, IVORY);

  // broadhead arrowhead: thin diamond blade, tip at z=-0.46, widest at z=-0.32
  const AX = 0.055, AY = 0.013, AZ = -0.32;
  const left = [-AX, 0, AZ], right = [AX, 0, AZ];
  const top = [0, AY, AZ], bottom = [0, -AY, AZ];
  const tip = [0, 0, -0.46];
  const rear = [0, 0, -0.265];
  const ring = [left, top, right, bottom];
  for (let i = 0; i < 4; i++) {
    const a = ring[i], b = ring[(i + 1) % 4];
    triFlat(a, b, tip, STEEL);
    triFlat(b, a, rear, STEEL_DARK);
  }

  // three feather fletchings: white leading half, rose trailing half
  const RF = 0.018;
  const RO = 0.074;
  for (let k = 0; k < 3; k++) {
    const ang = Math.PI / 2 + (k * Math.PI * 2) / 3;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const P = (r, z) => [ca * r, sa * r, z];
    const r0f = P(RF, 0.11), r1f = P(RO, 0.155);
    const r1m = P(RO, 0.215), r0m = P(RF, 0.215);
    const r1b = P(RO, 0.3), r0b = P(RF, 0.31);
    quadFlat(r0f, r1f, r1m, r0m, FEATHER_WHITE);
    quadFlat(r0m, r1m, r1b, r0b, ROSE);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    count: positions.length / 3,
  };
}

// Painted wooden returning boomerang, lying flat in the XZ plane (top = +Y):
// a rounded elbow at (0, 0, +0.18) and two swept, tapered, streamlined arms
// curving back to tips around x = ±0.58, z = -0.26. UV.x runs 0..0.5 along the
// left arm (elbow → tip) and 0.5..1 along the right arm (elbow → tip); UV.y
// wraps around the airfoil cross-section. BOOMERANG_VS/FS paints the turquoise
// / ochre / cream / red bands and wood grain from these UVs.
export function buildBoomerang() {
  const positions = [];
  const normals = [];
  const uvs = [];
  const push = (p, n, uv) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
    uvs.push(uv[0], uv[1]);
  };
  const unit = (x, y, z) => {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  };

  const SEG = 16;
  const SIDES = 12;
  const addArm = (side) => {
    const rings = [];
    for (let i = 0; i <= SEG; i++) {
      const s = i / SEG;
      // curved centreline sweeping outward and backward
      const cx = side * (0.012 + 0.52 * s);
      const cz = 0.18 - 0.44 * Math.pow(s, 1.25);
      const tx = side * 0.52;
      const tz = -0.44 * 1.25 * Math.pow(Math.max(s, 1e-4), 0.25);
      const tl = Math.hypot(tx, tz) || 1;
      // in-plane chord direction perpendicular to the arm tangent
      const cxd = -tz / tl;
      const czd = tx / tl;
      const chord = 0.105 - 0.052 * s; // half-width (elbow → tip)
      const thick = 0.052 - 0.026 * s; // half-thickness
      const ring = [];
      for (let j = 0; j < SIDES; j++) {
        const th = (j / SIDES) * Math.PI * 2;
        const ct = Math.cos(th), st = Math.sin(th);
        const px = cx + cxd * chord * ct;
        const py = thick * st;
        const pz = cz + czd * chord * ct;
        const n = unit(cxd * (ct / chord), st / thick, czd * (ct / chord));
        ring.push({ p: [px, py, pz], n });
      }
      rings.push({ ring });
    }
    for (let i = 0; i < SEG; i++) {
      const r0 = rings[i].ring, r1 = rings[i + 1].ring;
      const u0 = side < 0 ? 0.5 * (i / SEG) : 0.5 + 0.5 * (i / SEG);
      const u1 = side < 0 ? 0.5 * ((i + 1) / SEG) : 0.5 + 0.5 * ((i + 1) / SEG);
      for (let j = 0; j < SIDES; j++) {
        const j1 = (j + 1) % SIDES;
        const v0 = j / SIDES, v1 = (j + 1) / SIDES;
        push(r0[j].p, r0[j].n, [u0, v0]);
        push(r1[j].p, r1[j].n, [u1, v0]);
        push(r0[j1].p, r0[j1].n, [u0, v1]);
        push(r1[j].p, r1[j].n, [u1, v0]);
        push(r1[j1].p, r1[j1].n, [u1, v1]);
        push(r0[j1].p, r0[j1].n, [u0, v1]);
      }
    }
    // tip cap: fan to a point just past the last ring
    const last = rings[SEG].ring;
    const tipCx = side * (0.012 + 0.52 + 0.012);
    const tipCz = 0.18 - 0.44;
    const tn = unit(side * 0.9, 0, -0.43);
    const uTip = side < 0 ? 0.5 : 1.0;
    for (let j = 0; j < SIDES; j++) {
      const j1 = (j + 1) % SIDES;
      push([tipCx, 0, tipCz], tn, [uTip, 0.25]);
      push(last[j].p, tn, [uTip, j / SIDES]);
      push(last[j1].p, tn, [uTip, (j + 1) / SIDES]);
    }
  };
  addArm(-1);
  addArm(1);

  // rounded elbow joint (ellipsoid) covering the seam between the two arms;
  // UV.x = 0.5 lands in the turquoise inner-elbow band of the painted shader
  const LAT = 7, LON = 14;
  const ex = 0.14, ey = 0.055, ez = 0.12;
  const elbowVert = (i, j) => {
    const phi = (i / LAT) * Math.PI;
    const th = (j / LON) * Math.PI * 2;
    const nx = Math.sin(phi) * Math.cos(th);
    const ny = Math.cos(phi);
    const nz = Math.sin(phi) * Math.sin(th);
    return {
      p: [ex * nx, ey * ny, 0.18 + ez * nz],
      n: unit(nx / ex, ny / ey, nz / ez),
      v: j / LON,
    };
  };
  for (let i = 0; i < LAT; i++) {
    for (let j = 0; j < LON; j++) {
      const a = elbowVert(i, j), b = elbowVert(i + 1, j);
      const c = elbowVert(i, j + 1), d = elbowVert(i + 1, j + 1);
      push(a.p, a.n, [0.5, a.v]);
      push(b.p, b.n, [0.5, b.v]);
      push(c.p, c.n, [0.5, c.v]);
      push(b.p, b.n, [0.5, b.v]);
      push(d.p, d.n, [0.5, d.v]);
      push(c.p, c.n, [0.5, c.v]);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    count: positions.length / 3,
  };
}

// Tiled ocean surface in the XZ plane (y = 0) for the Flood weapon: a
// (segX × segZ)-quad grid covering the whole room footprint. WATER_VS
// displaces each vertex with animated 3D waves and derives wave normals.
export function buildWaterSurface({
  width = 7.2,
  depth = 7.9,
  segX = 96,
  segZ = 104,
  centerX = 0,
  centerZ = -0.7,
} = {}) {
  const cols = segX + 1, rows = segZ + 1;
  const positions = new Float32Array(cols * rows * 3);
  let p = 0;
  for (let iz = 0; iz < rows; iz++) {
    const z = centerZ - depth / 2 + (iz / segZ) * depth;
    for (let ix = 0; ix < cols; ix++) {
      const x = centerX - width / 2 + (ix / segX) * width;
      positions[p++] = x;
      positions[p++] = 0;
      positions[p++] = z;
    }
  }
  const indices = new Uint16Array(segX * segZ * 6);
  let k = 0;
  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices[k++] = a; indices[k++] = c; indices[k++] = b;
      indices[k++] = b; indices[k++] = c; indices[k++] = d;
    }
  }
  return { positions, indices, count: indices.length, vertexCount: cols * rows };
}

// Metal chain link for the Come Over Here spear-chain: an oval torus in the
// local XY plane (long axis X, ~10.7 cm outer length) with unit normals. Drawn
// with the metallic environment-mapped POWERUP_VS/FS material.
export function buildChainLink({ segments = 20, tube = 7, a = 0.048, b = 0.028, r = 0.0088 } = {}) {
  const positions = [];
  const normals = [];
  const push = (p, n) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
  };
  const P = (i, j) => {
    const u = (i / segments) * Math.PI * 2;
    const v = (j / tube) * Math.PI * 2;
    const cu = Math.cos(u), su = Math.sin(u);
    const cx = a * cu, cy = b * su;
    // in-plane outward normal of the ellipse
    let rx = cu * b, ry = su * a;
    const rl = Math.hypot(rx, ry) || 1;
    rx /= rl; ry /= rl;
    const cv = Math.cos(v), sv = Math.sin(v);
    return {
      p: [cx + rx * r * cv, cy + ry * r * cv, r * sv],
      n: [rx * cv, ry * cv, sv],
    };
  };
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < tube; j++) {
      const A = P(i, j), B = P(i + 1, j), C = P(i, j + 1), D = P(i + 1, j + 1);
      push(A.p, A.n); push(B.p, B.n); push(C.p, C.n);
      push(B.p, B.n); push(D.p, D.n); push(C.p, C.n);
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    count: positions.length / 3,
  };
}

// Scorpion-style spear head / chain tip: faceted steel diamond blade pointing
// along local -Z (tip at z = -0.22, widest at z = -0.05 with side barbs), a
// tapered rear and a short cylindrical collar (z = 0..0.075) that joins the
// chain. Flat-shaded unit normals, no colours (metallic env-map material).
export function buildSpearHead() {
  const positions = [];
  const normals = [];
  const triFlat = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    for (const p of [a, b, c]) {
      positions.push(p[0], p[1], p[2]);
      normals.push(nx, ny, nz);
    }
  };
  const tip = [0, 0, -0.22];
  const AZ = -0.05;
  const ring = [
    [-0.046, 0, AZ],
    [0, 0.02, AZ],
    [0.046, 0, AZ],
    [0, -0.02, AZ],
  ];
  const rear = [0, 0, 0.012];
  for (let i = 0; i < 4; i++) {
    const a = ring[i], b = ring[(i + 1) % 4];
    triFlat(a, b, tip);
    triFlat(b, a, rear);
  }
  // backward-facing side barbs (classic spear / Scorpion harpoon silhouette)
  for (const s of [-1, 1]) {
    triFlat([s * 0.032, 0.006, -0.025], [s * 0.088, 0, 0.022], [s * 0.032, -0.006, -0.025]);
  }
  // cylindrical socket collar (z = 0.012..0.078, radius 0.019)
  const cols = 8;
  const cr = 0.019, z0 = 0.012, z1 = 0.078;
  for (let i = 0; i < cols; i++) {
    const a0 = (i / cols) * Math.PI * 2;
    const a1 = ((i + 1) / cols) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const p00 = [c0 * cr, s0 * cr, z0], p10 = [c1 * cr, s1 * cr, z0];
    const p01 = [c0 * cr, s0 * cr, z1], p11 = [c1 * cr, s1 * cr, z1];
    const n0 = [c0, s0, 0], n1 = [c1, s1, 0];
    const push = (p, n) => { positions.push(p[0], p[1], p[2]); normals.push(n[0], n[1], n[2]); };
    push(p00, n0); push(p01, n0); push(p10, n1);
    push(p10, n1); push(p01, n0); push(p11, n1);
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    count: positions.length / 3,
  };
}

// Camera-facing quad corners (two triangles).
export const QUAD_CORNERS = new Float32Array([
  -1, -1, 1, -1, 1, 1,
  -1, -1, 1, 1, -1, 1,
]);

// Faceted crystal (elongated octahedron) used for weapon powerups. Unit size,
// flat face normals, non-indexed triangles.
export function buildCrystal() {
  const top = [0, 1.15, 0];
  const bottom = [0, -0.95, 0];
  const e0 = [0.8, 0, 0];
  const e1 = [0, 0, 0.8];
  const e2 = [-0.8, 0, 0];
  const e3 = [0, 0, -0.8];
  const faces = [
    [top, e0, e1], [top, e1, e2], [top, e2, e3], [top, e3, e0],
    [bottom, e1, e0], [bottom, e2, e1], [bottom, e3, e2], [bottom, e0, e3],
  ];

  const positions = [];
  const normals = [];
  for (const [a0, b0, c0] of faces) {
    let a = a0, b = b0, c = c0;
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    let ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    let nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    const cx = (a[0] + b[0] + c[0]) / 3;
    const cy = (a[1] + b[1] + c[1]) / 3;
    const cz = (a[2] + b[2] + c[2]) / 3;
    if (nx * cx + ny * cy + nz * cz < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    for (const p of [a, b, c]) {
      positions.push(p[0], p[1], p[2]);
      normals.push(nx, ny, nz);
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    count: positions.length / 3,
  };
}

// Big procedural cherry blossom tree used by the Sakura weapon. Built once at
// startup in metres with the trunk base at the origin: a gently curving, flared
// brown trunk (SAKURA_TRUNK_HEIGHT ≈ 1.05 m) splitting into six curved
// three-segment main branches with 12 secondary twigs, carrying a fluffy pink
// crown of 17 high-resolution blossom blobs plus 7 smaller detail clusters
// (~2.3 m wide, top ~2.5 m). ~27.4k vertices — double the earlier face count
// with finer trunk/branch/blossom detail. Returns per-vertex positions, smooth
// normals, colours and a `blossom` flag (0 = bark, 1 = blossoms) so the shader
// can shade the two materials differently and sway the blossoms in the breeze.
// Deterministic (fixed LCG seed, no Math.random).
export function buildSakuraTree() {
  const positions = [];
  const normals = [];
  const colors = [];
  const blossom = [];
  let seed = 0x5a4b17;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const push = (p, n, c, b) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
    colors.push(c[0], c[1], c[2]);
    blossom.push(b);
  };
  const lerp3 = (a, b, t) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];

  // Tapered cylinder tube from A (radius rA) to B (radius rB) with smooth
  // outward normals and a colour gradient cA → cB (bark).
  const addTube = (A, B, rA, rB, cA, cB, segs = 10) => {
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
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const A0 = ring(A, rA, a0), A1 = ring(A, rA, a1);
      const B0 = ring(B, rB, a0), B1 = ring(B, rB, a1);
      push(A0.p, A0.n, cA, 0); push(B0.p, B0.n, cB, 0); push(A1.p, A1.n, cA, 0);
      push(A1.p, A1.n, cA, 0); push(B0.p, B0.n, cB, 0); push(B1.p, B1.n, cB, 0);
    }
  };

  // Fluffy blossom blob: smooth sphere with gentle radial noise, soft smooth
  // normals and per-vertex colour variation (lighter toward the top). Main
  // crown blobs use a finer 18 x 11 grid; small detail clusters use 14 x 9.
  const addBlob = (cx, cy, cz, rx, ry, rz, colLo, colHi, segs = 18, rings = 11) => {
    const P = (i, j) => {
      const th = (i / segs) * Math.PI * 2;
      const ph = (j / rings) * Math.PI; // 0 = top .. PI = bottom
      const sp = Math.sin(ph), cp = Math.cos(ph);
      // gently lumpy fluffy silhouette (smooth enough to avoid hard facets)
      const jitter = 0.93 + 0.12 * (0.5 + 0.5 * Math.sin(th * 3.0 + j * 1.7) * Math.cos(ph * 2.3 + i * 0.9)) + 0.04 * rand();
      const x = Math.cos(th) * sp * rx * jitter;
      const y = cp * ry * jitter;
      const z = Math.sin(th) * sp * rz * jitter;
      const n = [x / (rx * rx), y / (ry * ry), z / (rz * rz)];
      const nl = Math.hypot(n[0], n[1], n[2]) || 1;
      n[0] /= nl; n[1] /= nl; n[2] /= nl;
      const up = Math.max(0, Math.min(1, (y / ry + 1) * 0.5)); // 0 bottom .. 1 top
      const col = lerp3(colLo, colHi, 0.28 + 0.68 * up + 0.04 * (rand() - 0.5));
      return { p: [cx + x, cy + y, cz + z], n, col };
    };
    // Precompute the (segs+1) x (rings+1) grid once so neighbouring triangles
    // share identical vertices (no cracks between quads).
    const grid = [];
    for (let j = 0; j <= rings; j++) {
      const row = [];
      for (let i = 0; i <= segs; i++) row.push(P(i, j));
      grid.push(row);
    }
    for (let j = 0; j < rings; j++) {
      for (let i = 0; i < segs; i++) {
        const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i], d = grid[j + 1][i + 1];
        push(a.p, a.n, a.col, 1); push(c.p, c.n, c.col, 1); push(b.p, b.n, b.col, 1);
        push(b.p, b.n, b.col, 1); push(c.p, c.n, c.col, 1); push(d.p, d.n, d.col, 1);
      }
    }
  };

  const barkLo = [0.22, 0.135, 0.095];
  const barkMid = [0.32, 0.205, 0.145];
  const barkHi = [0.4, 0.27, 0.19];

  // Gently curving trunk with a flared root base, 0 → ~1.08 m: more rings and
  // a finer 12-sided tube for a rounder, more detailed trunk.
  const trunk = [
    [0, 0, 0, 0.17],
    [0.018, 0.21, 0.01, 0.136],
    [0.035, 0.4, 0.02, 0.105],
    [-0.006, 0.6, -0.004, 0.092],
    [-0.02, 0.78, -0.01, 0.08],
    [0.008, 0.94, 0.004, 0.07],
    [0.025, 1.08, 0.015, 0.062],
  ];
  for (let k = 0; k < trunk.length - 1; k++) {
    const a = trunk[k], b = trunk[k + 1];
    const t0 = k / (trunk.length - 1), t1 = (k + 1) / (trunk.length - 1);
    const cA = lerp3(barkLo, barkMid, Math.min(1, t0 * 2));
    const cB = lerp3(barkMid, barkHi, Math.max(0, t1 * 2 - 1));
    addTube([a[0], a[1], a[2]], [b[0], b[1], b[2]], a[3], b[3], cA, cB, 12);
  }

  // Six main branches fanning out from the top of the trunk into the crown:
  // each is split into three curved tapering segments with a finer tube and
  // carries two smaller secondary twigs for extra branch detail.
  const trunkTop = [0.025, 1.02, 0.015];
  const branches = [
    [0.74, 1.74, 0.4],
    [-0.64, 1.7, 0.52],
    [0.12, 1.88, -0.76],
    [-0.68, 1.72, -0.46],
    [0.52, 1.64, -0.58],
    [-0.14, 2.04, 0.44],
  ];
  for (let k = 0; k < branches.length; k++) {
    const b = branches[k];
    const start = [trunkTop[0] + (k % 2 ? 0.02 : -0.02), 0.86 + k * 0.035, trunkTop[2]];
    const mid1 = [
      start[0] + (b[0] - start[0]) * 0.34 + (rand() - 0.5) * 0.08,
      start[1] + (b[1] - start[1]) * 0.36 + 0.05 + rand() * 0.06,
      start[2] + (b[2] - start[2]) * 0.34 + (rand() - 0.5) * 0.08,
    ];
    const mid2 = [
      start[0] + (b[0] - start[0]) * 0.68 + (rand() - 0.5) * 0.1,
      start[1] + (b[1] - start[1]) * 0.7 + 0.04 + rand() * 0.06,
      start[2] + (b[2] - start[2]) * 0.68 + (rand() - 0.5) * 0.1,
    ];
    addTube(start, mid1, 0.052, 0.04, barkMid, lerp3(barkMid, barkHi, 0.65), 10);
    addTube(mid1, mid2, 0.04, 0.028, lerp3(barkMid, barkHi, 0.65), barkHi, 10);
    addTube(mid2, b, 0.028, 0.014, barkHi, lerp3(barkHi, barkLo, 0.25), 10);
    // secondary twigs branching from the two lower joints
    const twig1 = [
      mid1[0] + (rand() - 0.5) * 0.3 + (k % 2 ? 0.1 : -0.1),
      mid1[1] + 0.13 + rand() * 0.12,
      mid1[2] + (rand() - 0.5) * 0.3 + 0.07,
    ];
    const twig2 = [
      mid2[0] + (rand() - 0.5) * 0.28 - (k % 2 ? 0.08 : -0.08),
      mid2[1] + 0.1 + rand() * 0.12,
      mid2[2] + (rand() - 0.5) * 0.28 - 0.06,
    ];
    addTube(mid1, twig1, 0.02, 0.008, barkHi, lerp3(barkHi, barkLo, 0.2), 6);
    addTube(mid2, twig2, 0.018, 0.007, barkHi, lerp3(barkHi, barkLo, 0.2), 6);
  }

  // Fluffy pink crown: 17 high-resolution main blossom blobs (core, mid ring,
  // drooping lower clusters and a top tuft).
  const blobs = [
    [0, 1.95, 0, 0.56, 0.42, 0.56],
    [0.55, 1.8, 0.15, 0.48, 0.4, 0.48],
    [-0.52, 1.82, 0.18, 0.5, 0.4, 0.48],
    [0.1, 1.82, -0.55, 0.5, 0.4, 0.48],
    [0.05, 1.78, 0.58, 0.48, 0.38, 0.46],
    [0.78, 1.62, -0.42, 0.42, 0.36, 0.42],
    [-0.8, 1.6, -0.42, 0.44, 0.36, 0.42],
    [0.86, 1.58, 0.42, 0.4, 0.34, 0.4],
    [-0.82, 1.58, 0.46, 0.42, 0.35, 0.42],
    [-0.35, 2.12, 0.0, 0.44, 0.34, 0.42],
    [0.36, 2.1, 0.08, 0.42, 0.33, 0.42],
    [0.58, 1.34, 0.3, 0.34, 0.3, 0.34],
    [-0.6, 1.32, 0.28, 0.34, 0.3, 0.34],
    [0.25, 1.3, -0.52, 0.34, 0.28, 0.34],
    [-0.3, 1.36, -0.5, 0.34, 0.3, 0.34],
    [0.05, 1.28, 0.62, 0.34, 0.28, 0.34],
    [0.02, 2.27, 0.0, 0.36, 0.28, 0.36],
  ];
  const pinks = [
    [[0.93, 0.52, 0.68], [1.0, 0.86, 0.92]],
    [[0.96, 0.58, 0.74], [1.0, 0.8, 0.88]],
    [[0.9, 0.46, 0.64], [1.0, 0.76, 0.86]],
  ];
  for (let k = 0; k < blobs.length; k++) {
    const b = blobs[k];
    const pal = pinks[k % pinks.length];
    addBlob(b[0], b[1], b[2], b[3], b[4], b[5], pal[0], pal[1]);
  }

  // Seven smaller detail blossom clusters tucked around the crown rim, top and
  // underside for a fuller, more detailed silhouette (14 x 9 tessellation).
  const detailBlobs = [
    [0.36, 1.62, 0.7, 0.22, 0.2, 0.22],
    [-0.4, 1.6, 0.66, 0.22, 0.2, 0.22],
    [0.72, 1.75, -0.08, 0.22, 0.2, 0.22],
    [-0.74, 1.72, 0.0, 0.22, 0.2, 0.22],
    [0.18, 2.24, -0.34, 0.22, 0.2, 0.22],
    [-0.2, 2.24, 0.3, 0.22, 0.2, 0.22],
    [0.02, 1.22, 0.5, 0.24, 0.2, 0.22],
  ];
  for (let k = 0; k < detailBlobs.length; k++) {
    const b = detailBlobs[k];
    const pal = pinks[(k + 1) % pinks.length];
    addBlob(b[0], b[1], b[2], b[3], b[4], b[5], pal[0], pal[1], 14, 9);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    blossom: new Float32Array(blossom),
    count: positions.length / 3,
  };
}

// Unit volumetric light cone for the Disco weapon's coloured spotlights: apex
// at the origin (0, 0, 0), opening along local -Y, base circle of radius 1 at
// y = -1. Positions + smooth outward normals, triangle list, no base cap (the
// open shell is alpha-blended so it reads as a soft cone of coloured light).
export function buildLightCone({ segments = 30 } = {}) {
  const positions = [];
  const normals = [];
  const ring = (i) => {
    const a = (i / segments) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    return { p: [c, -1, s], n: [c * 0.7071, 0.7071, s * 0.7071] };
  };
  for (let i = 0; i < segments; i++) {
    const a = ring(i), b = ring(i + 1);
    const mid = ((i + 0.5) / segments) * Math.PI * 2;
    const an = [Math.cos(mid) * 0.7071, 0.7071, Math.sin(mid) * 0.7071];
    positions.push(0, 0, 0, a.p[0], a.p[1], a.p[2], b.p[0], b.p[1], b.p[2]);
    normals.push(an[0], an[1], an[2], a.n[0], a.n[1], a.n[2], b.n[0], b.n[1], b.n[2]);
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    count: positions.length / 3,
  };
}

// Low-poly vertex-patterned fish for the Flood weapon's watery inhabitants.
// Local space: +Z is forward (nose at z = +0.5, tail at z = −0.5), unit length.
// The third vertex attribute is a single "pattern" float: 1 = body pigment
// (tinted per fish in the shader), ~0.08 = pale belly, 0.38–0.44 = darker
// fins/tail, −1 = dark eye.
export function buildFish() {
  const positions = [];
  const normals = [];
  const pattern = [];
  const push = (p, n, pat) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
    pattern.push(pat);
  };
  const sstep = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const profile = (t) => Math.pow(Math.max(0, Math.sin(Math.PI * (0.03 + t * 0.94))), 0.7);
  const halfDims = (t) => ({ hw: 0.11 * profile(t), hh: 0.22 * profile(t) });
  const rings = 10;
  const segs = 10;
  const grid = [];
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const z = -0.5 + t;
    const { hw, hh } = halfDims(t);
    const row = [];
    for (let k = 0; k <= segs; k++) {
      const a = (k / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const x = sa * hw, y = ca * hh;
      let nx = sa / Math.max(hw, 1e-4), ny = ca / Math.max(hh, 1e-4), nz = -0.3 * (t - 0.5);
      const nl = Math.hypot(nx, ny, nz) || 1;
      row.push({ p: [x, y, z], n: [nx / nl, ny / nl, nz / nl], pat: 0.08 + 0.9 * sstep(-0.35, 0.3, ca) });
    }
    grid.push(row);
  }
  for (let j = 0; j < rings; j++) {
    for (let k = 0; k < segs; k++) {
      const a = grid[j][k], b = grid[j + 1][k], c = grid[j][k + 1], d = grid[j + 1][k + 1];
      push(a.p, a.n, a.pat); push(b.p, b.n, b.pat); push(c.p, c.n, c.pat);
      push(c.p, c.n, c.pat); push(b.p, b.n, b.pat); push(d.p, d.n, d.pat);
    }
  }
  // flat double-sided fins: vertical tail fan, dorsal fin, pectoral fins
  const fin = (a, b, c, n, pat) => {
    push(a, n, pat); push(b, n, pat); push(c, n, pat);
    const inv = [-n[0], -n[1], -n[2]];
    push(a, inv, pat); push(c, inv, pat); push(b, inv, pat);
  };
  fin([0, 0, -0.47], [0, 0.25, -0.79], [0, 0.03, -0.66], [1, 0, 0], 0.44);
  fin([0, 0, -0.47], [0, 0.03, -0.66], [0, -0.25, -0.75], [1, 0, 0], 0.44);
  fin([0, 0.19, 0.12], [0, 0.37, -0.02], [0, 0.17, -0.13], [1, 0, 0], 0.38);
  fin([0.09, -0.03, 0.13], [0.25, -0.13, 0.0], [0.08, -0.07, 0.0], [0, 1, 0], 0.38);
  fin([-0.09, -0.03, 0.13], [-0.08, -0.07, 0.0], [-0.25, -0.13, 0.0], [0, 1, 0], 0.38);
  // eyes: small dark hexagons near the nose
  for (const side of [-1, 1]) {
    const t = 0.8;
    const { hw } = halfDims(t);
    const ex = side * hw * 0.92, ey = 0.045, ez = -0.5 + t, er = 0.026;
    const nOut = [side, 0, 0];
    const centre = [ex, ey, ez];
    for (let k = 0; k < 6; k++) {
      const a0 = (k / 6) * Math.PI * 2, a1 = ((k + 1) / 6) * Math.PI * 2;
      push(centre, nOut, -1);
      push([ex, ey + Math.cos(a0) * er, ez + Math.sin(a0) * er], nOut, -1);
      push([ex, ey + Math.cos(a1) * er, ez + Math.sin(a1) * er], nOut, -1);
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    pattern: new Float32Array(pattern),
    count: positions.length / 3,
  };
}

// Bottlenose-dolphin mesh for the Flood weapon's watery inhabitants: +Z forward
// (tail stock at z = −0.5, rostrum tip at z = +0.55), unit body length, smooth
// girth profile with a swept-back dorsal fin, horizontal tail flukes, pectoral
// flippers, dark eyes and a pale belly. Uses the same float pattern attribute
// as buildFish (1 = pigment, ~0.07 = white belly, 0.3–0.34 = fins, −1 = eye).
export function buildDolphin() {
  const positions = [];
  const normals = [];
  const pattern = [];
  const push = (p, n, pat) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
    pattern.push(pat);
  };
  const sstep = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  // girth keys [t, radius] along z = −0.5 + t · 1.05
  const keys = [
    [0, 0.038], [0.12, 0.082], [0.3, 0.148], [0.46, 0.188], [0.6, 0.195],
    [0.72, 0.162], [0.8, 0.12], [0.86, 0.075], [0.95, 0.05], [1, 0.016],
  ];
  const girth = (t) => {
    for (let k = 0; k < keys.length - 1; k++) {
      if (t <= keys[k + 1][0]) {
        const u = (t - keys[k][0]) / (keys[k + 1][0] - keys[k][0]);
        const sm = u * u * (3 - 2 * u);
        return keys[k][1] + (keys[k + 1][1] - keys[k][1]) * sm;
      }
    }
    return keys[keys.length - 1][1];
  };
  const halfDims = (t) => ({ hw: 0.66 * girth(t), hh: 1.02 * girth(t) });
  const rings = 16;
  const segs = 12;
  const grid = [];
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const z = -0.5 + t * 1.05;
    const { hw, hh } = halfDims(t);
    const row = [];
    for (let k = 0; k <= segs; k++) {
      const a = (k / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const x = sa * hw, y = ca * hh;
      let nx = sa / Math.max(hw, 1e-4), ny = ca / Math.max(hh, 1e-4), nz = -0.25 * (t - 0.5);
      const nl = Math.hypot(nx, ny, nz) || 1;
      row.push({ p: [x, y, z], n: [nx / nl, ny / nl, nz / nl], pat: 0.07 + 0.9 * sstep(-0.32, 0.22, ca) });
    }
    grid.push(row);
  }
  for (let j = 0; j < rings; j++) {
    for (let k = 0; k < segs; k++) {
      const a = grid[j][k], b = grid[j + 1][k], c = grid[j][k + 1], d = grid[j + 1][k + 1];
      push(a.p, a.n, a.pat); push(b.p, b.n, b.pat); push(c.p, c.n, c.pat);
      push(c.p, c.n, c.pat); push(b.p, b.n, b.pat); push(d.p, d.n, d.pat);
    }
  }
  const fin = (a, b, c, n, pat) => {
    push(a, n, pat); push(b, n, pat); push(c, n, pat);
    const inv = [-n[0], -n[1], -n[2]];
    push(a, inv, pat); push(c, inv, pat); push(b, inv, pat);
  };
  // swept-back dorsal fin (two triangles for a curved leading edge)
  fin([0, 0.185, 0.2], [0, 0.41, -0.17], [0, 0.17, 0.04], [1, 0, 0], 0.34);
  fin([0, 0.17, 0.04], [0, 0.41, -0.17], [0, 0.15, -0.22], [1, 0, 0], 0.34);
  // horizontal tail flukes (double sided ±Y)
  fin([0, 0, -0.46], [0.3, 0.02, -0.76], [0, 0.0, -0.64], [0, 1, 0], 0.3);
  fin([0, 0, -0.46], [0, 0.0, -0.64], [-0.3, 0.02, -0.76], [0, 1, 0], 0.3);
  // pectoral flippers
  fin([0.1, -0.09, 0.2], [0.31, -0.22, 0.03], [0.09, -0.11, 0.03], [0, 1, 0], 0.34);
  fin([-0.1, -0.09, 0.2], [-0.09, -0.11, 0.03], [-0.31, -0.22, 0.03], [0, 1, 0], 0.34);
  // eyes: small dark hexagons on both sides of the head
  for (const side of [-1, 1]) {
    const t = 0.78;
    const { hw } = halfDims(t);
    const ex = side * hw * 0.92, ey = 0.03, ez = -0.5 + t * 1.05, er = 0.021;
    const nOut = [side, 0, 0];
    const centre = [ex, ey, ez];
    for (let k = 0; k < 6; k++) {
      const a0 = (k / 6) * Math.PI * 2, a1 = ((k + 1) / 6) * Math.PI * 2;
      push(centre, nOut, -1);
      push([ex, ey + Math.cos(a0) * er, ez + Math.sin(a0) * er], nOut, -1);
      push([ex, ey + Math.cos(a1) * er, ez + Math.sin(a1) * er], nOut, -1);
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    pattern: new Float32Array(pattern),
    count: positions.length / 3,
  };
}

// Unit hanging icicle for the Mister Freeze weapon: an attach ring of radius 1
// at y = 0 (top, embedded in the frozen target) tapering in steps to a sharp
// tip at y = -1 (pointing down local -Y). Triangle list, 8 radial segments —
// scaled per icicle by (width, length * grow, width) via freezeIcicleMatrix().
export function buildIcicle({ segs = 8 } = {}) {
  const positions = [];
  const normals = [];
  const push = (p, n) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
  };
  // rings [y, radius]
  const rings = [[0, 1.0], [-0.36, 0.7], [-0.7, 0.36]];
  const ringPoint = (ring, i) => {
    const a = (i / segs) * Math.PI * 2;
    const cx = Math.cos(a), sz = Math.sin(a);
    const r = ring[1];
    // outward normal: mostly radial, tilted slightly up along the taper
    let nx = cx * 0.92, ny = 0.38, nz = sz * 0.92;
    const nl = Math.hypot(nx, ny, nz) || 1;
    return { p: [cx * r, ring[0], sz * r], n: [nx / nl, ny / nl, nz / nl] };
  };
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < segs; i++) {
      const a = ringPoint(rings[r], i), b = ringPoint(rings[r], i + 1);
      const c = ringPoint(rings[r + 1], i), d = ringPoint(rings[r + 1], i + 1);
      push(a.p, a.n); push(c.p, c.n); push(b.p, b.n);
      push(b.p, b.n); push(c.p, c.n); push(d.p, d.n);
    }
  }
  // sharp tip cap: last ring -> tip (0, -1, 0)
  const tip = [0, -1, 0];
  const last = rings[rings.length - 1];
  for (let i = 0; i < segs; i++) {
    const a = ringPoint(last, i), b = ringPoint(last, i + 1);
    const mid = ((i + 0.5) / segs) * Math.PI * 2;
    const an = [Math.cos(mid) * 0.8, -0.55, Math.sin(mid) * 0.8];
    const nl = Math.hypot(an[0], an[1], an[2]) || 1;
    an[0] /= nl; an[1] /= nl; an[2] /= nl;
    push(a.p, a.n); push(tip, an); push(b.p, b.n);
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    count: positions.length / 3,
  };
}

// Unit ice shard for the Mister Freeze shatter burst: an elongated, asymmetric
// faceted crystal splinter along local Y (bottom tip at y = -1, top tip at
// y = +1) with flat-shaded triangular facets so it catches sharp specular
// glints as it tumbles. Scaled per shard by its size in the renderer.
export function buildIceShard({ sides = 5 } = {}) {
  const positions = [];
  const normals = [];
  const bottom = [0.06, -1.0, -0.04];
  const top = [0.12, 1.0, 0.07];
  const lowR = [1.0, 0.82, 1.08, 0.78, 0.95];
  const upR = [0.82, 1.06, 0.8, 1.02, 0.9];
  const ring = (y, radius, factors, ox, oz) => {
    const out = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + 0.25;
      const r = radius * (factors[i % factors.length] ?? 1);
      out.push([ox + Math.cos(a) * r, y, oz + Math.sin(a) * r]);
    }
    return out;
  };
  const lower = ring(-0.32, 0.32, lowR, -0.03, 0.02);
  const upper = ring(0.34, 0.27, upR, 0.04, 0.02);
  const tri = (a, b, c, axisY) => {
    // flat face normal, oriented away from the local axis
    const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
    const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
    let nx = aby * acz - abz * acy;
    let ny = abz * acx - abx * acz;
    let nz = abx * acy - aby * acx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const cxm = (a[0] + b[0] + c[0]) / 3;
    const cym = (a[1] + b[1] + c[1]) / 3;
    const czm = (a[2] + b[2] + c[2]) / 3;
    const ox = cxm, oy = cym - axisY, oz = czm;
    if (nx * ox + ny * oy + nz * oz < 0) { nx = -nx; ny = -ny; nz = -nz; }
    for (const p of [a, b, c]) {
      positions.push(p[0], p[1], p[2]);
      normals.push(nx, ny, nz);
    }
  };
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    // bottom spike
    tri(bottom, lower[i], lower[j], -0.5);
    // middle belt: two triangles with one shared flat facet normal
    tri(lower[i], upper[i], lower[j], 0);
    tri(lower[j], upper[i], upper[j], 0);
    // top spike
    tri(top, upper[i], upper[j], 0.5);
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    count: positions.length / 3,
  };
}

// Unit bee for the Buzz Swarm weapon: a striped fuzzy body along local +Z
// (stinger at the tail -Z, head at +Z), four translucent fluttering wings and
// two dark eyes. Vertex pattern: 0 = body, 1 = wing, 2 = eye. The body is
// scaled by the per-bee size (~0.04–0.06 m long) in beeModelMatrix().
export function buildBee({ segs = 8 } = {}) {
  const positions = [];
  const normals = [];
  const pattern = [];
  const push = (p, n, pat) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
    pattern.push(pat);
  };

  // body profile along local z: [z, radius]
  const profile = [
    [-0.58, 0.045],
    [-0.46, 0.115],
    [-0.30, 0.175],
    [-0.08, 0.195],
    [0.14, 0.18],
    [0.30, 0.14],
    [0.42, 0.105],
    [0.50, 0.05],
  ];
  const rings = profile.map(([z, r], idx) => {
    const prev = profile[Math.max(0, idx - 1)];
    const next = profile[Math.min(profile.length - 1, idx + 1)];
    const slope = (next[1] - prev[1]) / Math.max(1e-4, next[0] - prev[0]);
    const row = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      // outward radial normal tilted along the profile taper
      let nx = ca, ny = sa, nz = -slope;
      const nl = Math.hypot(nx, ny, nz) || 1;
      row.push({ p: [ca * r, sa * r, z], n: [nx / nl, ny / nl, nz / nl] });
    }
    return row;
  });
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < segs; i++) {
      const a = rings[r][i], b = rings[r][(i + 1) % segs];
      const c = rings[r + 1][i], d = rings[r + 1][(i + 1) % segs];
      push(a.p, a.n, 0); push(b.p, b.n, 0); push(c.p, c.n, 0);
      push(b.p, b.n, 0); push(d.p, d.n, 0); push(c.p, c.n, 0);
    }
  }
  // sharp stinger tail tip
  const tailTip = [0, 0, -0.66];
  const first = rings[0];
  for (let i = 0; i < segs; i++) {
    const a = first[i], b = first[(i + 1) % segs];
    const mid = ((i + 0.5) / segs) * Math.PI * 2;
    let nx = Math.cos(mid) * 0.65, ny = Math.sin(mid) * 0.65, nz = -0.7;
    const nl = Math.hypot(nx, ny, nz) || 1;
    const n = [nx / nl, ny / nl, nz / nl];
    push(a.p, a.n, 0); push(b.p, b.n, 0); push(tailTip, n, 0);
  }
  // rounded head cap
  const headTip = [0, 0, 0.57];
  const last = rings[rings.length - 1];
  for (let i = 0; i < segs; i++) {
    const a = last[i], b = last[(i + 1) % segs];
    push(a.p, a.n, 0); push(headTip, [0, 0, 1], 0); push(b.p, b.n, 0);
  }

  // four translucent wings (pattern 1): a larger fore pair and a smaller hind pair
  const addWing = (root, tipFront, tipBack, innerBack) => {
    const n = [0, 1, 0];
    push(root, n, 1); push(tipFront, n, 1); push(tipBack, n, 1);
    push(root, n, 1); push(tipBack, n, 1); push(innerBack, n, 1);
  };
  for (const side of [-1, 1]) {
    addWing(
      [side * 0.06, 0.13, 0.16],
      [side * 0.58, 0.23, 0.25],
      [side * 0.48, 0.17, -0.15],
      [side * 0.07, 0.12, -0.02]
    );
    addWing(
      [side * 0.06, 0.12, 0.01],
      [side * 0.41, 0.19, 0.02],
      [side * 0.32, 0.15, -0.27],
      [side * 0.06, 0.11, -0.14]
    );
  }

  // two dark hexagonal eyes near the front of the head (pattern 2)
  for (const side of [-1, 1]) {
    const cx = side * 0.103, cy = 0.04, cz = 0.39, er = 0.032;
    const nOut = [side, 0.12, 0.08];
    const nl = Math.hypot(...nOut) || 1;
    const n = [nOut[0] / nl, nOut[1] / nl, nOut[2] / nl];
    const centre = [cx, cy, cz];
    for (let k = 0; k < 6; k++) {
      const a0 = (k / 6) * Math.PI * 2, a1 = ((k + 1) / 6) * Math.PI * 2;
      push(centre, n, 2);
      push([cx, cy + Math.cos(a0) * er, cz + Math.sin(a0) * er], n, 2);
      push([cx, cy + Math.cos(a1) * er, cz + Math.sin(a1) * er], n, 2);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    pattern: new Float32Array(pattern),
    count: positions.length / 3,
  };
}

// Roboto: a ~2.2-unit-tall humanoid mecha in the style of a Gundam /
// Transformers robot — blocky white/blue/red/yellow armour, big pauldrons,
// yellow V-fin antenna, glowing cyan visor + chest core, a red shield on the
// left arm, wing binders and glowing thrusters on the back, and a big right
// punching arm reaching forward along local +Z.
// Attributes: pos3 + normal3 + colour3 + part1 (0 = body, 1 = punching arm
// translated forward by the vertex shader with uArm, 2 = emissive glow).
export function buildRoboto() {
  const positions = [];
  const normals = [];
  const colors = [];
  const parts = [];

  const WHITE = [0.9, 0.92, 0.95];
  const CREAM = [0.78, 0.81, 0.87];
  const BLUE = [0.1, 0.25, 0.78];
  const SKY = [0.2, 0.45, 0.95];
  const RED = [0.82, 0.11, 0.12];
  const GOLD = [0.98, 0.78, 0.1];
  const DARK = [0.11, 0.12, 0.16];
  const STEEL = [0.44, 0.47, 0.53];
  const CYAN = [0.25, 0.95, 1.0];
  const FLAME = [1.0, 0.58, 0.16];

  const pushTri = (a, b, c, n, col, part) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    normals.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
    colors.push(col[0], col[1], col[2], col[0], col[1], col[2], col[0], col[1], col[2]);
    parts.push(part, part, part);
  };

  // Axis-aligned armoured box (full width/height/depth, flat face normals).
  const box = (cx, cy, cz, w, h, d, col, part = 0) => {
    const x0 = cx - w / 2, x1 = cx + w / 2;
    const y0 = cy - h / 2, y1 = cy + h / 2;
    const z0 = cz - d / 2, z1 = cz + d / 2;
    const v = [
      [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
      [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
    ];
    const q = (a, b, c, e, n) => {
      pushTri(v[a], v[b], v[c], n, col, part);
      pushTri(v[a], v[c], v[e], n, col, part);
    };
    q(4, 5, 6, 7, [0, 0, 1]);   // front +Z
    q(1, 0, 3, 2, [0, 0, -1]);  // back -Z
    q(5, 1, 2, 6, [1, 0, 0]);   // right +X
    q(0, 4, 7, 3, [-1, 0, 0]);  // left -X
    q(7, 6, 2, 3, [0, 1, 0]);   // top +Y
    q(0, 1, 5, 4, [0, -1, 0]);  // bottom -Y
  };

  // Oriented flat triangle (normal computed, pointing away from `centre`).
  const triAuto = (a, b, c, col, part, centre) => {
    const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
    const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
    let nx = aby * acz - abz * acy;
    let ny = abz * acx - abx * acz;
    let nz = abx * acy - aby * acx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3, mz = (a[2] + b[2] + c[2]) / 3;
    if (nx * (mx - centre[0]) + ny * (my - centre[1]) + nz * (mz - centre[2]) < 0) {
      nx = -nx; ny = -ny; nz = -nz;
    }
    pushTri(a, b, c, [nx, ny, nz], col, part);
  };

  // Triangular prism in the XY plane extruded along Z (used for the V-fin).
  const prismXY = (p0, p1, p2, z0, z1, col, part = 0) => {
    const f = [[p0[0], p0[1], z1], [p1[0], p1[1], z1], [p2[0], p2[1], z1]];
    const bk = [[p0[0], p0[1], z0], [p1[0], p1[1], z0], [p2[0], p2[1], z0]];
    const all = f.concat(bk);
    const centre = [0, 0, 0];
    for (const p of all) { centre[0] += p[0] / 6; centre[1] += p[1] / 6; centre[2] += p[2] / 6; }
    triAuto(f[0], f[1], f[2], col, part, centre);
    triAuto(bk[0], bk[1], bk[2], col, part, centre);
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      triAuto(f[i], bk[i], bk[j], col, part, centre);
      triAuto(f[i], bk[j], f[j], col, part, centre);
    }
  };

  // ------------------------------------------------------------ legs ------
  for (const side of [-1, 1]) {
    const x = side * 0.23;
    // feet (white armoured boots with blue instep and red toe cap)
    box(x, -0.93, 0.04, 0.24, 0.14, 0.40, WHITE, 0);
    box(x, -0.85, -0.03, 0.19, 0.10, 0.22, BLUE, 0);
    box(x, -0.95, 0.245, 0.25, 0.13, 0.10, RED, 0);
    box(x, -0.86, 0.16, 0.16, 0.06, 0.10, GOLD, 0);
    // ankle + shin armour + blue front plate
    box(x, -0.77, 0.0, 0.15, 0.12, 0.20, DARK, 0);
    box(x, -0.55, -0.01, 0.22, 0.40, 0.25, WHITE, 0);
    box(x, -0.54, 0.12, 0.14, 0.30, 0.05, SKY, 0);
    box(x - side * 0.115, -0.52, 0.0, 0.04, 0.22, 0.16, CREAM, 0);
    box(x, -0.47, 0.13, 0.09, 0.12, 0.025, GOLD, 0);
    // knee guard + dark joint + thigh
    box(x, -0.26, 0.08, 0.24, 0.16, 0.22, WHITE, 0);
    box(x, -0.25, 0.185, 0.12, 0.10, 0.04, BLUE, 0);
    box(x, -0.15, 0.0, 0.16, 0.14, 0.18, DARK, 0);
    box(x, 0.02, 0.0, 0.22, 0.28, 0.24, WHITE, 0);
    box(x, 0.02, 0.115, 0.13, 0.20, 0.035, CREAM, 0);
    // dark inner frame strip
    box(x - side * 0.10, 0.02, -0.04, 0.035, 0.34, 0.12, DARK, 0);
  }

  // ------------------------------------------------------------ hips ------
  box(0, 0.19, 0.0, 0.48, 0.14, 0.28, DARK, 0);
  box(0, 0.10, 0.02, 0.52, 0.20, 0.34, WHITE, 0);
  box(0, -0.015, 0.19, 0.16, 0.24, 0.09, BLUE, 0);
  box(0, 0.02, 0.235, 0.08, 0.08, 0.025, GOLD, 0);
  for (const side of [-1, 1]) {
    box(side * 0.17, 0.01, 0.20, 0.19, 0.25, 0.07, WHITE, 0);
    box(side * 0.17, -0.07, 0.235, 0.12, 0.07, 0.02, RED, 0);
    box(side * 0.34, 0.03, 0.02, 0.09, 0.26, 0.30, WHITE, 0);
    box(side * 0.345, -0.05, 0.02, 0.07, 0.11, 0.24, BLUE, 0);
    box(side * 0.34, 0.13, 0.175, 0.06, 0.06, 0.025, GOLD, 0);
  }
  box(0, 0.03, -0.20, 0.44, 0.20, 0.08, CREAM, 0);
  box(0, 0.03, -0.245, 0.20, 0.14, 0.025, BLUE, 0);

  // ------------------------------------------------------------ torso -----
  box(0, 0.35, 0.0, 0.42, 0.18, 0.28, DARK, 0);
  for (const side of [-1, 1]) box(side * 0.22, 0.35, 0.0, 0.05, 0.16, 0.20, STEEL, 0);
  // blue chest armour + white upper chest / collar
  box(0, 0.55, 0.02, 0.70, 0.34, 0.38, BLUE, 0);
  box(0, 0.73, 0.0, 0.74, 0.13, 0.36, WHITE, 0);
  box(0, 0.25, 0.03, 0.56, 0.12, 0.32, WHITE, 0);
  box(0, 0.77, 0.0, 0.18, 0.10, 0.18, DARK, 0);
  // white pectoral plates + blue cockpit hatch + gold chest vents + cyan core
  for (const side of [-1, 1]) {
    box(side * 0.22, 0.57, 0.225, 0.25, 0.22, 0.07, WHITE, 0);
    box(side * 0.25, 0.68, 0.255, 0.13, 0.055, 0.025, GOLD, 0);
    box(side * 0.25, 0.61, 0.255, 0.11, 0.035, 0.025, GOLD, 0);
    box(side * 0.25, 0.55, 0.255, 0.09, 0.025, 0.025, DARK, 0);
    box(side * 0.38, 0.55, 0.03, 0.07, 0.26, 0.30, CREAM, 0);
    box(side * 0.38, 0.42, 0.03, 0.06, 0.06, 0.26, RED, 0);
  }
  box(0, 0.58, 0.235, 0.20, 0.25, 0.085, SKY, 0);
  box(0, 0.58, 0.285, 0.10, 0.10, 0.03, CYAN, 2);
  box(0, 0.43, 0.225, 0.28, 0.05, 0.04, RED, 0);
  box(0, 0.80, 0.06, 0.26, 0.055, 0.20, GOLD, 0);

  // ------------------------------------------------------------ head ------
  box(0, 0.925, 0.02, 0.29, 0.25, 0.28, WHITE, 0);
  box(0, 1.045, 0.02, 0.18, 0.045, 0.20, CREAM, 0);
  box(0, 0.915, 0.165, 0.21, 0.15, 0.035, STEEL, 0);
  box(0, 0.945, 0.19, 0.18, 0.05, 0.025, CYAN, 2); // glowing visor eyes
  box(0, 0.855, 0.19, 0.11, 0.05, 0.03, RED, 0); // red chin
  box(0, 0.905, 0.188, 0.035, 0.07, 0.02, DARK, 0); // face slit
  for (const side of [-1, 1]) {
    box(side * 0.155, 0.925, 0.02, 0.04, 0.10, 0.10, CREAM, 0);
    box(side * 0.16, 0.925, 0.08, 0.035, 0.07, 0.04, GOLD, 0);
    box(side * 0.105, 0.99, 0.155, 0.035, 0.08, 0.05, WHITE, 0);
  }
  box(0, 1.025, 0.12, 0.09, 0.06, 0.07, GOLD, 0);
  box(0, 1.02, 0.175, 0.055, 0.055, 0.03, RED, 0);
  // yellow V-fin antenna (two swept prisms in front of the forehead)
  prismXY([0.035, 0.975], [0.38, 1.27], [0.055, 1.09], 0.145, 0.185, GOLD, 0);
  prismXY([-0.035, 0.975], [-0.38, 1.27], [-0.055, 1.09], 0.145, 0.185, GOLD, 0);
  box(0, 1.105, 0.165, 0.08, 0.045, 0.035, GOLD, 0);

  // --------------------------------------------------------- shoulders ----
  for (const side of [-1, 1]) {
    box(side * 0.51, 0.62, 0.0, 0.30, 0.26, 0.36, WHITE, 0);
    box(side * 0.51, 0.765, 0.0, 0.32, 0.075, 0.38, BLUE, 0);
    box(side * 0.51, 0.485, 0.0, 0.26, 0.06, 0.32, CREAM, 0);
    box(side * 0.63, 0.63, 0.06, 0.045, 0.16, 0.18, RED, 0);
    box(side * 0.51, 0.62, 0.185, 0.14, 0.10, 0.03, GOLD, 0);
  }

  // ------------------------------------------------ left arm + shield -----
  box(-0.52, 0.50, 0.02, 0.18, 0.16, 0.20, DARK, 0);
  box(-0.54, 0.36, 0.02, 0.19, 0.28, 0.23, WHITE, 0);
  box(-0.54, 0.36, 0.04, 0.08, 0.18, 0.22, CREAM, 0);
  box(-0.54, 0.20, 0.03, 0.16, 0.12, 0.18, DARK, 0);
  box(-0.54, 0.03, 0.10, 0.21, 0.30, 0.25, WHITE, 0);
  box(-0.54, 0.09, 0.225, 0.15, 0.14, 0.035, BLUE, 0);
  box(-0.54, -0.17, 0.12, 0.20, 0.17, 0.20, DARK, 0);
  // red shield on the left forearm
  box(-0.71, 0.10, 0.10, 0.07, 0.56, 0.36, RED, 0);
  box(-0.75, 0.10, 0.10, 0.025, 0.42, 0.24, WHITE, 0);
  box(-0.765, 0.10, 0.10, 0.02, 0.26, 0.10, GOLD, 0);
  box(-0.765, 0.10, 0.10, 0.02, 0.10, 0.22, GOLD, 0);
  box(-0.71, 0.42, 0.10, 0.085, 0.10, 0.38, CREAM, 0);

  // ------------------------------------------- right punching arm --------
  // All part = 1: the vertex shader slides the whole arm forward along +Z by
  // uArm * 0.36 (pull-back during wind-up, giant thrust at impact).
  box(0.49, 0.52, 0.08, 0.18, 0.18, 0.20, DARK, 1);
  box(0.50, 0.53, 0.28, 0.21, 0.21, 0.30, WHITE, 1);
  box(0.50, 0.655, 0.28, 0.17, 0.05, 0.24, BLUE, 1);
  box(0.50, 0.53, 0.455, 0.17, 0.19, 0.12, DARK, 1);
  box(0.50, 0.53, 0.68, 0.25, 0.25, 0.36, WHITE, 1);
  box(0.50, 0.665, 0.68, 0.21, 0.06, 0.30, BLUE, 1);
  box(0.50, 0.40, 0.68, 0.17, 0.04, 0.26, RED, 1);
  box(0.385, 0.53, 0.68, 0.045, 0.15, 0.20, GOLD, 1);
  box(0.50, 0.53, 0.90, 0.29, 0.27, 0.16, STEEL, 1);
  box(0.50, 0.53, 1.00, 0.30, 0.28, 0.12, WHITE, 1);
  box(0.50, 0.53, 1.085, 0.32, 0.30, 0.06, BLUE, 1);
  box(0.345, 0.53, 1.04, 0.05, 0.18, 0.10, RED, 1);
  box(0.655, 0.53, 1.04, 0.05, 0.18, 0.10, RED, 1);

  // --------------------------------------------------------- backpack -----
  box(0, 0.55, -0.29, 0.46, 0.38, 0.16, DARK, 0);
  box(0, 0.55, -0.385, 0.30, 0.26, 0.04, BLUE, 0);
  for (const side of [-1, 1]) {
    // tall wing binder plates
    box(side * 0.35, 0.72, -0.31, 0.13, 0.58, 0.24, WHITE, 0);
    box(side * 0.36, 0.77, -0.325, 0.08, 0.36, 0.22, BLUE, 0);
    box(side * 0.35, 0.45, -0.31, 0.15, 0.08, 0.26, CREAM, 0);
    box(side * 0.36, 1.02, -0.31, 0.10, 0.06, 0.20, GOLD, 0);
    // thruster nozzle + glowing exhaust
    box(side * 0.15, 0.38, -0.33, 0.14, 0.16, 0.14, STEEL, 0);
    box(side * 0.15, 0.27, -0.35, 0.12, 0.14, 0.10, FLAME, 2);
    // small side vents on the backpack
    box(side * 0.24, 0.56, -0.36, 0.08, 0.14, 0.04, GOLD, 0);
  }
  box(0, 0.36, -0.30, 0.20, 0.10, 0.10, STEEL, 0);

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    parts: new Float32Array(parts),
    count: positions.length / 3,
  };
}

// --------------------------------------------------------------- Nuke -------
// Procedural parts for the Nuke weapon's mushroom cloud (NUKE_VS/FS): a thick
// toroidal cap, a billowing stem column, a flattened ground-surge ring and a
// thin Wilson condensation ring. Every mesh has pos3 + normal3 + uv2.

function nukeTorus(majorR, tubeR, uSeg, vSeg) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const pt = (u, v) => {
    const U = u * Math.PI * 2, V = v * Math.PI * 2;
    const cu = Math.cos(U), su = Math.sin(U), cv = Math.cos(V), sv = Math.sin(V);
    const r = majorR + tubeR * cv;
    return {
      p: [cu * r, tubeR * sv, su * r],
      n: [cu * cv, sv, su * cv],
      uv: [u, v],
    };
  };
  for (let iu = 0; iu < uSeg; iu++) {
    for (let iv = 0; iv < vSeg; iv++) {
      const u0 = iu / uSeg, u1 = (iu + 1) / uSeg;
      const v0 = iv / vSeg, v1 = (iv + 1) / vSeg;
      const a = pt(u0, v0), b = pt(u1, v0), c = pt(u1, v1), d = pt(u0, v1);
      for (const q of [a, b, c, a, c, d]) {
        positions.push(q.p[0], q.p[1], q.p[2]);
        normals.push(q.n[0], q.n[1], q.n[2]);
        uvs.push(q.uv[0], q.uv[1]);
      }
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    count: positions.length / 3,
  };
}

// Thick rolling mushroom cap: major radius 0.62, tube radius 0.50 → outer
// radius 1.12, small central dimple where the stem plugs in.
export function buildNukeCap() {
  return nukeTorus(0.62, 0.50, 48, 28);
}

// Ground-hugging base surge ring: major radius 0.74, tube radius 0.34.
export function buildNukeBaseSurge() {
  return nukeTorus(0.74, 0.34, 40, 20);
}

// Thin Wilson condensation ring: major radius 1.0, tube radius 0.10.
export function buildNukeCondensationRing() {
  return nukeTorus(1.0, 0.10, 44, 12);
}

// Billowing stem column (lathe around Y from 0..1): wide dusty skirt at the
// ground (radius 1.25), pinched waist (0.47) and a flared top (1.05) that
// plugs into the cap. Smooth normals follow the profile slope.
export function buildNukeStem() {
  const HS = 18;
  const RS = 30;
  const sm = (t) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };
  const prof = (v) => (1.25 - 0.78 * sm(v / 0.28)) + 0.58 * sm((v - 0.55) / 0.40);
  const P = [];
  const N = [];
  const UV = [];
  for (let iv = 0; iv <= HS; iv++) {
    const v = iv / HS;
    const r = prof(v);
    const dr = (prof(Math.min(1, v + 0.01)) - prof(Math.max(0, v - 0.01))) / 0.02;
    for (let iu = 0; iu < RS; iu++) {
      const u = iu / RS;
      const a = u * Math.PI * 2;
      const cx = Math.cos(a), sz = Math.sin(a);
      const nx = cx, ny = -dr, nz = sz;
      const nl = Math.hypot(nx, ny, nz) || 1;
      P.push([cx * r, v, sz * r]);
      N.push([nx / nl, ny / nl, nz / nl]);
      UV.push([u, v]);
    }
  }
  const positions = [];
  const normals = [];
  const uvs = [];
  const idx = (iv, iu) => iv * RS + (iu % RS);
  const push = (k) => {
    positions.push(P[k][0], P[k][1], P[k][2]);
    normals.push(N[k][0], N[k][1], N[k][2]);
    uvs.push(UV[k][0], UV[k][1]);
  };
  for (let iv = 0; iv < HS; iv++) {
    for (let iu = 0; iu < RS; iu++) {
      const a = idx(iv, iu), b = idx(iv + 1, iu), c = idx(iv + 1, iu + 1), d = idx(iv, iu + 1);
      push(a); push(b); push(c);
      push(a); push(c); push(d);
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    count: positions.length / 3,
  };
}

// --------------------------------------------------------------- Dumpling ----
// Procedural plump pleated soup dumpling (bao) for the Dumpling weapon: a
// round belly with a flattened bottom and 13 spiral pleats gathering into a
// pinched top knot. Attributes pos3 + normal3; roughly 1 unit radius in XZ and
// ~1.7 units tall. Reused for dumpling projectiles, spaceships and planets
// turned into dumplings (DUMPLING_VS/FS).
export function buildDumpling() {
  const RINGS = 18;
  const SEG = 40;
  const PLEATS = 13;
  const centre = [0, 0.12, 0];
  const point = (az, lat) => {
    const cl = Math.max(0, Math.cos(lat));
    const sl = Math.sin(lat);
    let y = sl;
    const belly = 1 + 0.20 * Math.pow(Math.max(0, 1 - sl * sl), 0.9) + 0.06 * Math.max(0, -sl);
    let r = cl * belly;
    const top = Math.max(0, sl);
    const swirl = top * top * 0.85;
    const pleat = Math.cos((az + swirl) * PLEATS);
    const pleatMask = Math.pow(top, 1.25);
    r *= 1 - pleatMask * (0.085 - 0.075 * pleat);
    const pinch = Math.pow(Math.max(0, (sl - 0.35) / 0.65), 2.2);
    r *= 1 - 0.62 * pinch;
    if (y < 0) y = y * 0.62;
    else y = y * 0.98;
    if (sl > 0.86) y += (sl - 0.86) * 0.85;
    r *= 0.84;
    return [Math.cos(az) * r, y - 0.06, Math.sin(az) * r];
  };
  const grid = [];
  for (let ri = 0; ri <= RINGS; ri++) {
    const lat = -Math.PI / 2 + (Math.PI * ri) / RINGS;
    const row = [];
    for (let si = 0; si < SEG; si++) {
      const az = (Math.PI * 2 * si) / SEG;
      row.push(point(az, lat));
    }
    grid.push(row);
  }
  // Smooth vertex normals accumulated from the grid faces (seamless around az).
  const nrm = Array.from({ length: RINGS + 1 }, () => Array.from({ length: SEG }, () => [0, 0, 0]));
  const addFace = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-12) return;
    nx /= l; ny /= l; nz /= l;
    const mx = (a[0] + b[0] + c[0]) / 3 - centre[0];
    const my = (a[1] + b[1] + c[1]) / 3 - centre[1];
    const mz = (a[2] + b[2] + c[2]) / 3 - centre[2];
    if (nx * mx + ny * my + nz * mz < 0) { nx = -nx; ny = -ny; nz = -nz; }
    return [nx, ny, nz];
  };
  for (let ri = 0; ri < RINGS; ri++) {
    for (let si = 0; si < SEG; si++) {
      const sj = (si + 1) % SEG;
      const p00 = grid[ri][si], p01 = grid[ri][sj];
      const p10 = grid[ri + 1][si], p11 = grid[ri + 1][sj];
      const n1 = addFace(p00, p01, p11);
      if (n1) {
        for (const [rr, ss] of [[ri, si], [ri, sj], [ri + 1, sj]]) {
          const q = nrm[rr][ss]; q[0] += n1[0]; q[1] += n1[1]; q[2] += n1[2];
        }
      }
      const n2 = addFace(p00, p11, p10);
      if (n2) {
        for (const [rr, ss] of [[ri, si], [ri + 1, sj], [ri + 1, si]]) {
          const q = nrm[rr][ss]; q[0] += n2[0]; q[1] += n2[1]; q[2] += n2[2];
        }
      }
    }
  }
  const positions = [];
  const normals = [];
  for (let ri = 0; ri < RINGS; ri++) {
    for (let si = 0; si < SEG; si++) {
      const sj = (si + 1) % SEG;
      const tris = [
        [[ri, si], [ri, sj], [ri + 1, sj]],
        [[ri, si], [ri + 1, sj], [ri + 1, si]],
      ];
      for (const tri of tris) {
        for (const [rr, ss] of tri) {
          const p = grid[rr][ss];
          const n = nrm[rr][ss];
          const nl = Math.hypot(n[0], n[1], n[2]) || 1;
          positions.push(p[0], p[1], p[2]);
          normals.push(n[0] / nl, n[1] / nl, n[2] / nl);
        }
      }
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    count: positions.length / 3,
  };
}

// --------------------------------------------------------------- Charlie ----
// Stocky English bulldog for the Charlie weapon: pos3 + normal3 + colour3 +
// part1. Faces local +Z with paws on y = 0, about 1.1 units tall (scaled to
// ~0.5 m). Parts: 0 body, 1 lower jaw + underbite teeth (drops with uBark),
// 2 tongue (moves with the jaw), 3 stubby tail (wags with uWag), 4 glossy
// eyes / wet nose, 5 gold collar tag.
export function buildCharlie() {
  const positions = [];
  const normals = [];
  const colors = [];
  const parts = [];

  const FAWN = [0.84, 0.63, 0.42];
  const FAWN_LIGHT = [0.94, 0.80, 0.62];
  const FAWN_DARK = [0.60, 0.41, 0.25];
  const WHITE = [0.97, 0.95, 0.90];
  const BLACK = [0.075, 0.07, 0.075];
  const MOUTH = [0.34, 0.08, 0.10];
  const PINK = [0.94, 0.42, 0.50];
  const RED = [0.80, 0.10, 0.12];
  const GOLD = [0.98, 0.80, 0.18];

  const pushTri = (a, b, c, n, col, part) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    normals.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
    colors.push(col[0], col[1], col[2], col[0], col[1], col[2], col[0], col[1], col[2]);
    parts.push(part, part, part);
  };

  // Axis-aligned box (full width/height/depth, flat face normals).
  const box = (cx, cy, cz, w, h, d, col, part = 0) => {
    const x0 = cx - w / 2, x1 = cx + w / 2;
    const y0 = cy - h / 2, y1 = cy + h / 2;
    const z0 = cz - d / 2, z1 = cz + d / 2;
    const v = [
      [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
      [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
    ];
    const q = (a, b, c, e, n) => {
      pushTri(v[a], v[b], v[c], n, col, part);
      pushTri(v[a], v[c], v[e], n, col, part);
    };
    q(4, 5, 6, 7, [0, 0, 1]);
    q(1, 0, 3, 2, [0, 0, -1]);
    q(5, 1, 2, 6, [1, 0, 0]);
    q(0, 4, 7, 3, [-1, 0, 0]);
    q(7, 6, 2, 3, [0, 1, 0]);
    q(0, 1, 5, 4, [0, -1, 0]);
  };

  // Oriented flat triangle (normal computed, pointing away from `centre`).
  const triAuto = (a, b, c, col, part, centre) => {
    const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
    const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
    let nx = aby * acz - abz * acy;
    let ny = abz * acx - abx * acz;
    let nz = abx * acy - aby * acx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3, mz = (a[2] + b[2] + c[2]) / 3;
    if (nx * (mx - centre[0]) + ny * (my - centre[1]) + nz * (mz - centre[2]) < 0) {
      nx = -nx; ny = -ny; nz = -nz;
    }
    pushTri(a, b, c, [nx, ny, nz], col, part);
  };

  // Triangular prism in the XY plane extruded along Z (rose ears).
  const prismXY = (p0, p1, p2, z0, z1, col, part = 0) => {
    const f = [[p0[0], p0[1], z1], [p1[0], p1[1], z1], [p2[0], p2[1], z1]];
    const bk = [[p0[0], p0[1], z0], [p1[0], p1[1], z0], [p2[0], p2[1], z0]];
    const all = f.concat(bk);
    const centre = [0, 0, 0];
    for (const p of all) { centre[0] += p[0] / 6; centre[1] += p[1] / 6; centre[2] += p[2] / 6; }
    triAuto(f[0], f[1], f[2], col, part, centre);
    triAuto(bk[0], bk[1], bk[2], col, part, centre);
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      triAuto(f[i], bk[i], bk[j], col, part, centre);
      triAuto(f[i], bk[j], f[j], col, part, centre);
    }
  };

  // ------------------------------------------------------- legs + paws -----
  for (const side of [-1, 1]) {
    // short, sturdy front legs
    box(side * 0.21, 0.17, 0.23, 0.17, 0.34, 0.19, FAWN, 0);
    box(side * 0.21, 0.055, 0.27, 0.20, 0.11, 0.25, FAWN_LIGHT, 0);
    // back legs
    box(side * 0.235, 0.19, -0.30, 0.19, 0.38, 0.22, FAWN, 0);
    box(side * 0.235, 0.055, -0.25, 0.21, 0.11, 0.27, FAWN_LIGHT, 0);
    // pale toes
    for (const t of [-0.055, 0.055]) {
      box(side * 0.21 + t, 0.04, 0.385, 0.045, 0.06, 0.035, WHITE, 0);
      box(side * 0.235 + t, 0.04, -0.125, 0.045, 0.06, 0.035, WHITE, 0);
    }
  }

  // ------------------------------------------------ barrel torso + saddle --
  box(0, 0.56, -0.08, 0.60, 0.44, 0.84, FAWN, 0);
  box(0, 0.795, -0.12, 0.46, 0.055, 0.62, FAWN_DARK, 0); // dark brindle saddle
  box(0, 0.54, 0.33, 0.44, 0.36, 0.08, FAWN_LIGHT, 0); // white chest bib
  box(0, 0.355, -0.05, 0.44, 0.07, 0.68, FAWN_LIGHT, 0); // pale belly
  for (const side of [-1, 1]) {
    box(side * 0.28, 0.52, -0.18, 0.10, 0.34, 0.42, FAWN, 0); // haunches
    box(side * 0.285, 0.66, -0.20, 0.08, 0.08, 0.26, FAWN_DARK, 0); // shoulder stripe
  }

  // --------------------------------------------------- neck + red collar ---
  box(0, 0.74, 0.25, 0.48, 0.26, 0.30, FAWN, 0);
  box(0, 0.765, 0.26, 0.54, 0.095, 0.34, RED, 0); // thick red collar
  box(0, 0.73, 0.43, 0.035, 0.045, 0.03, GOLD, 5); // tag ring
  box(0, 0.675, 0.435, 0.11, 0.12, 0.035, GOLD, 5); // gold tag

  // -------------------------------------------------------------- head -----
  box(0, 0.90, 0.42, 0.54, 0.38, 0.44, FAWN, 0); // broad skull
  box(0, 1.00, 0.52, 0.50, 0.13, 0.30, FAWN, 0); // heavy brow/forehead
  for (const side of [-1, 1]) {
    box(side * 0.245, 0.80, 0.46, 0.14, 0.28, 0.32, FAWN, 0); // cheeks / jowls
    box(side * 0.23, 0.665, 0.47, 0.16, 0.14, 0.26, FAWN, 0); // hanging jowl flaps
    // folded rose ears (triangular prisms, wide at the base, tipped up)
    prismXY(
      [side * 0.16, 1.05], [side * 0.35, 1.13], [side * 0.31, 0.87],
      0.34, 0.54, FAWN_DARK, 0
    );
  }
  // snout + muzzle (pale) and nose bridge
  box(0, 0.80, 0.64, 0.36, 0.17, 0.16, FAWN_LIGHT, 0);
  box(0, 0.885, 0.59, 0.26, 0.10, 0.20, FAWN, 0);
  // wet black nose (glossy part 4)
  box(0, 0.845, 0.715, 0.15, 0.085, 0.06, BLACK, 4);
  box(0, 0.862, 0.748, 0.075, 0.028, 0.015, [0.36, 0.36, 0.40], 4);
  // eyes: dark glossy boxes with warm amber irises and tiny white glints
  for (const side of [-1, 1]) {
    box(side * 0.15, 0.955, 0.64, 0.075, 0.075, 0.04, BLACK, 4);
    box(side * 0.15, 0.955, 0.662, 0.036, 0.036, 0.02, [0.48, 0.30, 0.11], 4);
    box(side * 0.15 - side * 0.014, 0.97, 0.674, 0.018, 0.018, 0.012, WHITE, 4);
    // stern dark brow ridge over each eye
    box(side * 0.15, 1.015, 0.63, 0.16, 0.055, 0.08, FAWN_DARK, 0);
  }

  // ------------------------------------------ mouth, underbite + tongue ----
  box(0, 0.722, 0.60, 0.28, 0.075, 0.20, MOUTH, 0); // dark mouth interior
  for (const side of [-1, 1]) {
    box(side * 0.125, 0.70, 0.695, 0.05, 0.085, 0.05, WHITE, 0); // upper fangs
  }
  // lower jaw (part 1) juts forward in a classic bulldog underbite
  box(0, 0.655, 0.61, 0.38, 0.10, 0.26, FAWN_LIGHT, 1);
  for (const x of [-0.15, -0.05, 0.05, 0.15]) {
    box(x, 0.715, 0.725, 0.055, 0.075, 0.05, WHITE, 1); // sticking-up lower teeth
  }
  // pink tongue (part 2) lolls over the lower jaw
  box(0, 0.72, 0.66, 0.13, 0.04, 0.22, PINK, 2);
  box(0, 0.715, 0.775, 0.11, 0.035, 0.06, PINK, 2);

  // ------------------------------------------------------ stubby tail ------
  box(0, 0.675, -0.515, 0.10, 0.13, 0.10, FAWN_DARK, 3);
  box(0, 0.765, -0.535, 0.08, 0.11, 0.085, FAWN_DARK, 3);

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    parts: new Float32Array(parts),
    count: positions.length / 3,
  };
}

// Unit gold coin for the Abundance weapon: a beveled cylinder of radius 1 in
// the local XZ plane (thin axis along local Y), with flat top/bottom faces,
// chamfered bevels and a cylindrical rim — ~480 vertices, unit normals. The
// coin shader adds the embossed rim/star relief and environment-map gold.
export function buildGoldCoin({ segs = 20 } = {}) {
  const positions = [];
  const normals = [];
  const push = (p, n) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
  };
  const faceR = 0.9, edgeR = 1.0, edgeY = 0.075, faceY = 0.11;
  const ring = (radius, y) => {
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push({ x: Math.cos(a) * radius, z: Math.sin(a) * radius, a });
    }
    return pts;
  };
  const topFace = ring(faceR, faceY);
  const topEdge = ring(edgeR, edgeY);
  const botEdge = ring(edgeR, -edgeY);
  const botFace = ring(faceR, -faceY);

  // top face (normal +Y)
  for (let i = 0; i < segs; i++) {
    const a = topFace[i], b = topFace[(i + 1) % segs];
    push([0, faceY, 0], [0, 1, 0]); push([a.x, faceY, a.z], [0, 1, 0]); push([b.x, faceY, b.z], [0, 1, 0]);
  }
  // bottom face (normal -Y)
  for (let i = 0; i < segs; i++) {
    const a = botFace[i], b = botFace[(i + 1) % segs];
    push([0, -faceY, 0], [0, -1, 0]); push([b.x, -faceY, b.z], [0, -1, 0]); push([a.x, -faceY, a.z], [0, -1, 0]);
  }
  const quad = (a, b, c, d, na, nb, nc, nd) => {
    push(a, na); push(b, nb); push(c, nc);
    push(b, nb); push(c, nc); push(d, nd);
  };
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    const tf0 = topFace[i], tf1 = topFace[j], te0 = topEdge[i], te1 = topEdge[j];
    const be0 = botEdge[i], be1 = botEdge[j], bf0 = botFace[i], bf1 = botFace[j];
    const nTopI = [Math.cos(tf0.a) * 0.8, 0.6, Math.sin(tf0.a) * 0.8];
    const nTopJ = [Math.cos(tf1.a) * 0.8, 0.6, Math.sin(tf1.a) * 0.8];
    const nMidI = [Math.cos(tf0.a), 0, Math.sin(tf0.a)];
    const nMidJ = [Math.cos(tf1.a), 0, Math.sin(tf1.a)];
    const nBotI = [Math.cos(tf0.a) * 0.8, -0.6, Math.sin(tf0.a) * 0.8];
    const nBotJ = [Math.cos(tf1.a) * 0.8, -0.6, Math.sin(tf1.a) * 0.8];
    // top bevel
    quad([tf0.x, faceY, tf0.z], [tf1.x, faceY, tf1.z], [te1.x, edgeY, te1.z], [te0.x, edgeY, te0.z], nTopI, nTopJ, nTopJ, nTopI);
    // rim
    quad([te0.x, edgeY, te0.z], [te1.x, edgeY, te1.z], [be1.x, -edgeY, be1.z], [be0.x, -edgeY, be0.z], nMidI, nMidJ, nMidJ, nMidI);
    // bottom bevel
    quad([be0.x, -edgeY, be0.z], [be1.x, -edgeY, be1.z], [bf1.x, -faceY, bf1.z], [bf0.x, -faceY, bf0.z], nBotI, nBotJ, nBotJ, nBotI);
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    count: positions.length / 3,
  };
}

// Handheld Fan (first-person view model): teal/navy handle + motor housing,
// steel cage rings and radial guard spokes, and five spinning blades. Local
// coordinates: fan head centred at the origin in the XY plane (radius ~1.0),
// spin axis along Z (front of the fan faces -Z away from the player; the rear
// guard faces +Z toward the viewer), handle extends down to y ≈ -1.68.
// Attributes: pos3 + normal3 + colour3 + part1 where part 0 = static body,
// 1 = spinning blades + hub (rotated in FAN_VS by uSpin around Z), 2 = LED.
export function buildFan() {
  const positions = [];
  const normals = [];
  const colors = [];
  const parts = [];
  const NAVY = [0.1, 0.16, 0.27];
  const TEAL = [0.1, 0.52, 0.62];
  const AQUA = [0.24, 0.8, 0.88];
  const STEEL = [0.68, 0.74, 0.8];
  const DARK = [0.08, 0.1, 0.14];
  const BLADE = [0.72, 0.98, 0.93];
  const BLADE2 = [0.52, 0.88, 0.96];
  const GLOW = [0.45, 1.0, 0.95];
  const ORANGE = [1.0, 0.55, 0.2];

  const pushTri = (a, b, c, n, col, part) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    normals.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
    colors.push(col[0], col[1], col[2], col[0], col[1], col[2], col[0], col[1], col[2]);
    parts.push(part, part, part);
  };
  const quad = (a, b, c, d, n, col, part) => {
    pushTri(a, b, c, n, col, part);
    pushTri(a, c, d, n, col, part);
  };
  const box = (cx, cy, cz, w, h, d, col, part = 0) => {
    const x0 = cx - w / 2, x1 = cx + w / 2;
    const y0 = cy - h / 2, y1 = cy + h / 2;
    const z0 = cz - d / 2, z1 = cz + d / 2;
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    quad(v[4], v[5], v[6], v[7], [0, 0, 1], col, part);
    quad(v[1], v[0], v[3], v[2], [0, 0, -1], col, part);
    quad(v[0], v[4], v[7], v[3], [-1, 0, 0], col, part);
    quad(v[5], v[1], v[2], v[6], [1, 0, 0], col, part);
    quad(v[3], v[7], v[6], v[2], [0, 1, 0], col, part);
    quad(v[0], v[1], v[5], v[4], [0, -1, 0], col, part);
  };
  const cylinderZ = (cx, cy, cz, r, half, segs, col, part = 0) => {
    const ringAt = (z) => {
      const pts = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push([Math.cos(a), Math.sin(a), z]);
      }
      return pts;
    };
    const front = ringAt(cz + half);
    const back = ringAt(cz - half);
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      const a = front[i], b = front[j], c = back[j], d = back[i];
      const na = [a[0], a[1], 0], nb = [b[0], b[1], 0];
      pushTri([cx + a[0] * r, cy + a[1] * r, a[2]], [cx + b[0] * r, cy + b[1] * r, b[2]], [cx + c[0] * r, cy + c[1] * r, c[2]], na, col, part);
      pushTri([cx + a[0] * r, cy + a[1] * r, a[2]], [cx + c[0] * r, cy + c[1] * r, c[2]], [cx + d[0] * r, cy + d[1] * r, d[2]], na, col, part);
      // flat caps (front +Z, back -Z)
      pushTri([cx, cy, cz + half], [cx + a[0] * r, cy + a[1] * r, a[2]], [cx + b[0] * r, cy + b[1] * r, b[2]], [0, 0, 1], col, part);
      pushTri([cx, cy, cz - half], [cx + b[0] * r, cy + b[1] * r, b[2]], [cx + a[0] * r, cy + a[1] * r, a[2]], [0, 0, -1], col, part);
    }
  };
  const ringZ = (R, tube, z, segs, tubeSegs, col, part = 0) => {
    const pt = (a, b) => {
      const rb = R + tube * Math.cos(b);
      return {
        p: [rb * Math.cos(a), rb * Math.sin(a), z + tube * Math.sin(b)],
        n: [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)],
      };
    };
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      for (let k = 0; k < tubeSegs; k++) {
        const b0 = (k / tubeSegs) * Math.PI * 2, b1 = ((k + 1) / tubeSegs) * Math.PI * 2;
        const v00 = pt(a0, b0), v10 = pt(a1, b0), v11 = pt(a1, b1), v01 = pt(a0, b1);
        pushTri(v00.p, v10.p, v11.p, v00.n, col, part);
        pushTri(v00.p, v11.p, v01.p, v00.n, col, part);
      }
    }
  };
  const rodZ = (theta, r0, r1, z, halfW, halfT, col, part = 0) => {
    const ca = Math.cos(theta), sa = Math.sin(theta);
    const tx = -sa, ty = ca; // tangent perpendicular to radial direction
    const corner = (r, w, dz) => [r * ca + w * tx, r * sa + w * ty, z + dz];
    const a = corner(r0, -halfW, halfT), b = corner(r1, -halfW, halfT), c = corner(r1, halfW, halfT), d = corner(r0, halfW, halfT);
    const e = corner(r0, -halfW, -halfT), f = corner(r1, -halfW, -halfT), g = corner(r1, halfW, -halfT), h = corner(r0, halfW, -halfT);
    quad(a, b, c, d, [0, 0, 1], col, part);
    quad(f, e, h, g, [0, 0, -1], col, part);
    quad(d, c, g, h, [tx, ty, 0], col, part);
    quad(e, f, b, a, [-tx, -ty, 0], col, part);
    quad(b, f, g, c, [ca, sa, 0], col, part);
    quad(e, a, d, h, [-ca, -sa, 0], col, part);
  };

  // ---------------------------------------------------------------- handle --
  box(0, -1.36, 0.0, 0.24, 0.64, 0.2, NAVY, 0); // main grip
  box(0, -1.36, 0.105, 0.18, 0.5, 0.025, DARK, 0); // dark grip inset
  for (let i = 0; i < 4; i++) box(0, -1.55 + i * 0.115, 0.122, 0.2, 0.035, 0.02, TEAL, 0); // grip ribs
  box(0, -0.94, 0.0, 0.25, 0.3, 0.21, TEAL, 0); // neck joining motor
  box(0, -0.8, 0.0, 0.34, 0.1, 0.24, STEEL, 0); // collar under motor
  box(0, -1.08, 0.12, 0.1, 0.065, 0.03, ORANGE, 0); // power button on the back of the grip
  box(0, -1.24, 0.122, 0.11, 0.045, 0.03, GLOW, 2); // spinning indicator LED
  box(0, -1.66, 0.0, 0.26, 0.08, 0.22, DARK, 0); // base of the grip

  // --------------------------------------------------------- motor housing --
  cylinderZ(0, 0, -0.05, 0.3, 0.16, 20, TEAL, 0);
  cylinderZ(0, 0, 0.13, 0.21, 0.045, 18, STEEL, 0);
  ringZ(0.32, 0.035, 0.115, 24, 6, DARK, 0);
  // accent band around the motor housing
  ringZ(0.3, 0.028, -0.08, 24, 5, AQUA, 0);

  // ------------------------------------------------------------ cage / rim --
  ringZ(1.02, 0.06, 0.0, 32, 6, TEAL, 0); // outer rim frame
  // rear guard (faces the player, +Z)
  ringZ(0.98, 0.03, 0.2, 32, 5, STEEL, 0);
  ringZ(0.72, 0.022, 0.2, 28, 5, STEEL, 0);
  ringZ(0.46, 0.022, 0.2, 24, 5, STEEL, 0);
  for (let k = 0; k < 8; k++) rodZ((k / 8) * Math.PI * 2 + Math.PI / 8, 0.26, 0.99, 0.2, 0.022, 0.018, STEEL, 0);
  // front guard (far side, -Z)
  ringZ(0.98, 0.03, -0.2, 32, 5, STEEL, 0);
  ringZ(0.66, 0.022, -0.2, 26, 5, STEEL, 0);
  for (let k = 0; k < 6; k++) rodZ((k / 6) * Math.PI * 2, 0.26, 0.99, -0.2, 0.022, 0.018, STEEL, 0);

  // ---------------------------------------------------------------- blades --
  // Five pitched blades between the rear and front guards. All vertices use
  // part 1, so FAN_VS rotates them around Z by uSpin.
  const bladeCount = 5;
  const stations = [
    { r: 0.16, w: 0.05 },
    { r: 0.36, w: 0.16 },
    { r: 0.64, w: 0.21 },
    { r: 0.9, w: 0.16 },
    { r: 1.0, w: 0.05 },
  ];
  for (let bIdx = 0; bIdx < bladeCount; bIdx++) {
    const a0 = (bIdx / bladeCount) * Math.PI * 2;
    const ca = Math.cos(a0), sa = Math.sin(a0);
    const tx = -sa, ty = ca;
    const col = bIdx % 2 === 0 ? BLADE : BLADE2;
    const ringPts = stations.map((st) => {
      const pitch = 0.055 * (st.r - 0.16);
      const mk = (side, front) => {
        const w = st.w * side;
        const z = 0.075 + pitch + (front ? 0.025 * side : -0.022);
        return [st.r * ca + w * tx, st.r * sa + w * ty, z];
      };
      return { lf: mk(-1, true), rf: mk(1, true), lb: mk(-1, false), rb: mk(1, false) };
    });
    for (let i = 0; i < ringPts.length - 1; i++) {
      const A = ringPts[i], B = ringPts[i + 1];
      // front face (+Z) and back face (-Z)
      quad(A.lf, A.rf, B.rf, B.lf, [0, 0, 1], col, 1);
      quad(A.rb, A.lb, B.lb, B.rb, [0, 0, -1], col, 1);
      // leading / trailing edges (thin rim of the blade)
      quad(A.rf, A.rb, B.rb, B.rf, [tx, ty, 0], col, 1);
      quad(A.lb, A.lf, B.lf, B.lb, [-tx, -ty, 0], col, 1);
    }
    // tip edge
    const tip = ringPts[ringPts.length - 1];
    quad(tip.lb, tip.lf, tip.rf, tip.rb, [ca, sa, 0], col, 1);
  }
  // spinning hub cap (rotates with the blades)
  cylinderZ(0, 0, 0.08, 0.17, 0.06, 16, STEEL, 1);
  cylinderZ(0, 0, 0.15, 0.085, 0.035, 12, AQUA, 1);
  box(0, 0, 0.19, 0.07, 0.07, 0.025, GLOW, 1);

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    parts: new Float32Array(parts),
    count: positions.length / 3,
  };
}
