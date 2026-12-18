// Convex Voronoi fracture of a unit sphere.
//
// A planet (unit sphere) is split into solid convex chunks:
//   1. random seed points are scattered through the ball,
//   2. a base geodesic polyhedron approximating the sphere is clipped by the
//      perpendicular bisector planes between seeds (one convex Voronoi cell
//      per seed -> the cells tile the whole planet),
//   3. every resulting polyhedron becomes flat-shaded triangles stored
//      relative to its own centroid.
//
// Each vertex carries a "cut" flag: 0 = original planet surface facet,
// 1 = freshly exposed interior fracture face. The renderer uses it to show
// the planet's surface on the outside and a distinct interior material on
// the ripped-open faces.

const EPS = 1e-7;

function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function len(a) {
  return Math.hypot(a[0], a[1], a[2]);
}
function dist2(a, b) {
  const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
  return dx * dx + dy * dy + dz * dz;
}
function normalize(a) {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

// ----------------------------------------------------- base geodesic sphere ---

// Convex polyhedron (list of triangle faces) approximating the unit sphere.
function geodesicFaces(freq) {
  const t = (1 + Math.sqrt(5)) / 2;
  const baseVerts = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map(normalize);
  const baseFaces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];

  const faces = [];
  for (const [ia, ib, ic] of baseFaces) {
    const a = baseVerts[ia];
    const b = baseVerts[ib];
    const c = baseVerts[ic];
    const point = (u, v) =>
      normalize([
        a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v,
        a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v,
        a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v,
      ]);
    for (let i = 0; i < freq; i++) {
      for (let j = 0; j < freq - i; j++) {
        const p00 = point(i / freq, j / freq);
        const p10 = point((i + 1) / freq, j / freq);
        const p01 = point(i / freq, (j + 1) / freq);
        faces.push(outwardTriangle(p00, p10, p01));
        if (i + j + 1 < freq) {
          const p11 = point((i + 1) / freq, (j + 1) / freq);
          faces.push(outwardTriangle(p10, p11, p01));
        }
      }
    }
  }
  return faces;
}

function outwardTriangle(a, b, c) {
  const n = cross(sub(b, a), sub(c, a));
  const centroid = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
  const tri = dot(n, centroid) < 0 ? [a, c, b] : [a, b, c];
  return tri;
}

// -------------------------------------------------------- polygon clipping ---

// Remove duplicate consecutive vertices and collinear points.
function cleanPolygon(points) {
  const out = [];
  for (const p of points) {
    if (out.length === 0 || dist2(p, out[out.length - 1]) > 1e-12) out.push(p);
  }
  if (out.length > 1 && dist2(out[0], out[out.length - 1]) < 1e-12) out.pop();

  let changed = true;
  while (changed && out.length >= 3) {
    changed = false;
    for (let i = 0; i < out.length; i++) {
      const a = out[(i - 1 + out.length) % out.length];
      const b = out[i];
      const c = out[(i + 1) % out.length];
      const ab = sub(b, a);
      const bc = sub(c, b);
      const cr = cross(ab, bc);
      const scale = len(ab) * len(bc);
      if (dot(cr, cr) <= 1e-12 * Math.max(scale * scale, 1e-12)) {
        out.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return out;
}

function newellNormal(pts) {
  let nx = 0, ny = 0, nz = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    nx += (a[1] - b[1]) * (a[2] + b[2]);
    ny += (a[2] - b[2]) * (a[0] + b[0]);
    nz += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return [nx, ny, nz];
}

// Clip convex polyhedron (faces: [{ pts, cut }]) by the half-space
// n . p <= d, adding a new cap face on the cut plane. Returns new faces.
function clipPolyhedron(faces, nx, ny, nz, d) {
  const out = [];
  const cutPoints = [];

  for (const face of faces) {
    const pts = face.pts;
    const m = pts.length;
    const nf = [];
    for (let i = 0; i < m; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % m];
      const da = nx * a[0] + ny * a[1] + nz * a[2] - d;
      const db = nx * b[0] + ny * b[1] + nz * b[2] - d;
      if (da <= EPS) nf.push(a);
      if ((da < -EPS && db > EPS) || (da > EPS && db < -EPS)) {
        const t = da / (da - db);
        const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        nf.push(p);
        cutPoints.push(p);
      }
    }
    const cleaned = cleanPolygon(nf);
    if (cleaned.length >= 3) out.push({ pts: cleaned, cut: face.cut });
  }

  // Build the cap polygon on the cutting plane.
  if (cutPoints.length >= 3) {
    const unique = [];
    for (const p of cutPoints) {
      let dup = false;
      for (const q of unique) {
        if (dist2(p, q) < 1e-10) {
          dup = true;
          break;
        }
      }
      if (!dup) unique.push(p);
    }
    if (unique.length >= 3) {
      const n = [nx, ny, nz];
      let ref = Math.abs(nx) < 0.8 ? [1, 0, 0] : [0, 1, 0];
      const u = normalize(cross(n, ref));
      const v = cross(n, u); // u x v = n
      let cx = 0, cy = 0, cz = 0;
      for (const p of unique) {
        cx += p[0];
        cy += p[1];
        cz += p[2];
      }
      const c = [cx / unique.length, cy / unique.length, cz / unique.length];
      unique.sort((p, q) => {
        const ap = Math.atan2(dot(sub(p, c), v), dot(sub(p, c), u));
        const aq = Math.atan2(dot(sub(q, c), v), dot(sub(q, c), u));
        return ap - aq;
      });
      const cap = cleanPolygon(unique);
      if (cap.length >= 3) out.push({ pts: cap, cut: true });
    }
  }

  return out;
}

// ------------------------------------------------------------ seed points ---

function makeSeeds(rng, count) {
  const seeds = [];
  const maxR = 0.82;
  let minDist = 0.6;
  let guard = 0;
  while (seeds.length < count && guard < 4000) {
    guard++;
    const r = Math.cbrt(rng.next()) * maxR;
    const cosT = rng.next() * 2 - 1;
    const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
    const phi = rng.next() * Math.PI * 2;
    const p = [r * sinT * Math.cos(phi), r * cosT, r * sinT * Math.sin(phi)];
    let ok = true;
    for (const s of seeds) {
      if (dist2(p, s) < minDist * minDist) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    seeds.push(p);
  }
  // Relax the spacing constraint if the rejection sampler could not keep up.
  while (seeds.length < count) {
    const r = Math.cbrt(rng.next()) * maxR;
    const cosT = rng.next() * 2 - 1;
    const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
    const phi = rng.next() * Math.PI * 2;
    seeds.push([r * sinT * Math.cos(phi), r * cosT, r * sinT * Math.sin(phi)]);
  }
  return seeds;
}

// ----------------------------------------------------------- chunk building ---

function buildChunk(faces) {
  // Rough centre for outward orientation of every face.
  let ax = 0, ay = 0, az = 0, count = 0;
  for (const f of faces) {
    for (const p of f.pts) {
      ax += p[0];
      ay += p[1];
      az += p[2];
      count++;
    }
  }
  const rough = [ax / count, ay / count, az / count];

  // Orient faces outward relative to the rough centre and compute the volume
  // centroid with signed tetrahedra from the origin.
  let volume = 0;
  let cx = 0, cy = 0, cz = 0;
  const oriented = [];
  for (const f of faces) {
    let pts = f.pts;
    const n = newellNormal(pts);
    let fx = 0, fy = 0, fz = 0;
    for (const p of pts) {
      fx += p[0];
      fy += p[1];
      fz += p[2];
    }
    fx /= pts.length;
    fy /= pts.length;
    fz /= pts.length;
    if (dot(n, [fx - rough[0], fy - rough[1], fz - rough[2]]) < 0) pts = pts.slice().reverse();
    oriented.push({ pts, cut: f.cut });

    for (let i = 1; i + 1 < pts.length; i++) {
      const a = pts[0], b = pts[i], c = pts[i + 1];
      const v = dot(a, cross(b, c)) / 6;
      volume += v;
      cx += ((a[0] + b[0] + c[0]) / 4) * v;
      cy += ((a[1] + b[1] + c[1]) / 4) * v;
      cz += ((a[2] + b[2] + c[2]) / 4) * v;
    }
  }

  let centroid;
  let vol;
  if (Math.abs(volume) < 1e-9) {
    centroid = rough;
    vol = 1e-4;
  } else {
    centroid = [cx / volume, cy / volume, cz / volume];
    vol = Math.abs(volume);
  }

  // Flat-shaded triangles relative to the centroid. `planetPositions` stores
  // the same vertices in the planet's own local frame (unit sphere) so the
  // outer faces can keep sampling the exact same surface pattern the intact
  // planet was showing at the moment it broke.
  const positions = [];
  const planetPositions = [];
  const normals = [];
  const cuts = [];
  let radius = 0;

  for (const f of oriented) {
    const pts = f.pts;
    for (let i = 1; i + 1 < pts.length; i++) {
      const a = pts[0];
      const b = pts[i];
      const c = pts[i + 1];
      const n = cross(sub(b, a), sub(c, a));
      const nl = len(n);
      if (nl < 1e-10) continue;
      const nn = [n[0] / nl, n[1] / nl, n[2] / nl];
      for (const p of [a, b, c]) {
        const rx = p[0] - centroid[0];
        const ry = p[1] - centroid[1];
        const rz = p[2] - centroid[2];
        positions.push(rx, ry, rz);
        planetPositions.push(p[0], p[1], p[2]);
        normals.push(nn[0], nn[1], nn[2]);
        cuts.push(f.cut ? 1 : 0);
        const r = Math.hypot(rx, ry, rz);
        if (r > radius) radius = r;
      }
    }
  }

  return {
    positions: new Float32Array(positions),
    planetPositions: new Float32Array(planetPositions),
    normals: new Float32Array(normals),
    cuts: new Float32Array(cuts),
    vertexCount: positions.length / 3,
    centroid,
    radius,
    volume: vol,
  };
}

// Builds one fracture pattern: `pieces` convex chunks tiling the unit sphere.
export function buildFracturePattern(rng, { pieces = 18, freq = 2 } = {}) {
  const seeds = makeSeeds(rng, pieces);
  const baseFaces = geodesicFaces(freq).map((tri) => ({ pts: tri, cut: false }));

  const chunks = [];
  const positions = [];
  const planetPositions = [];
  const normals = [];
  const cuts = [];
  const defs = [];
  let vertexOffset = 0;

  for (let i = 0; i < seeds.length; i++) {
    const s = seeds[i];
    let faces = baseFaces;
    for (let j = 0; j < seeds.length && faces.length > 0; j++) {
      if (j === i) continue;
      const t = seeds[j];
      // Keep points closer to s than to t:
      //   (p - s)^2 <= (p - t)^2  <=>  p . (t - s) <= (|t|^2 - |s|^2) / 2
      const d = [t[0] - s[0], t[1] - s[1], t[2] - s[2]];
      const dl = len(d);
      if (dl < 1e-9) continue;
      const n = [d[0] / dl, d[1] / dl, d[2] / dl];
      const planeD = (dot(t, t) - dot(s, s)) / (2 * dl);
      faces = clipPolyhedron(faces, n[0], n[1], n[2], planeD);
    }
    if (faces.length < 4) continue;

    const built = buildChunk(faces);
    if (built.vertexCount < 12 || built.volume < 1e-4) continue;

    for (let k = 0; k < built.positions.length; k++) positions.push(built.positions[k]);
    for (let k = 0; k < built.planetPositions.length; k++) planetPositions.push(built.planetPositions[k]);
    for (let k = 0; k < built.normals.length; k++) normals.push(built.normals[k]);
    for (let k = 0; k < built.cuts.length; k++) cuts.push(built.cuts[k]);
    defs.push({
      firstVertex: vertexOffset,
      vertexCount: built.vertexCount,
      centroid: built.centroid,
      radius: built.radius,
      volume: built.volume,
    });
    vertexOffset += built.vertexCount;
  }

  return {
    chunks: defs,
    positions: new Float32Array(positions),
    planetPositions: new Float32Array(planetPositions),
    normals: new Float32Array(normals),
    cuts: new Float32Array(cuts),
    vertexCount: vertexOffset,
  };
}

// A library of a few distinct fracture patterns to pick from at runtime.
export function createFractureLibrary(rng, { patternCount = 3, pieces = 18, freq = 2 } = {}) {
  const patterns = [];
  for (let i = 0; i < patternCount; i++) {
    patterns.push(buildFracturePattern(rng, { pieces, freq }));
  }
  return { patterns };
}
