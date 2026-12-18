// Blocky demolition patterns for spaceships.
//
// Unlike the organic Voronoi shards used for planets (fracture.js), each
// spaceship breaks into clean, rectangular blocks cut from its own hull mesh:
//   1. every triangle of the ship mesh is bisected along its longest edge
//      until all edges are <= maxEdge (~7.5 cm), giving a dense cloud of small
//      colour-tagged hull patches,
//   2. patches are recursively partitioned k-d style: the leaf with the largest
//      centroid bounds is split along its longest axis at the (jittered)
//      median, until the ship is divided into `target` leaves,
//   3. every leaf becomes a solid axis-aligned rectangular block: its bounding
//      box (with a minimum thickness so thin wings/fins still get chunky
//      bricks), flat-shaded box geometry, colour = area-weighted average of
//      its patches (leafs that are mostly engine/lamp patches glow).
// Every cut is axis-aligned, so the debris reads as a chunky, blocky
// demolition rather than organic shards.
//
// Each pattern is drawn with the existing ship hull shader (position, normal,
// colour, glow per vertex); blocks are stored relative to their own centre so
// the debris system can place, tumble and shrink them as rigid bodies.

import { SHIP_BUILDERS } from './ship-geometry.js';

// Size multiplier applied to every spaceship physics piece when a ship is
// destroyed: the block patterns below describe full-size hull blocks, and
// DebrisSystem.shatterShip() spawns each physics block at 50% of that size
// (render scale, collider radius and mass all scale by this factor).
export const SHIP_PIECE_SCALE = 0.5;

const MIN_EDGE = 1e-6;

function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function dist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
function mid(a, b) {
  return [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5];
}

// Bisect every triangle along its longest edge until all edges are <= maxEdge.
// Returns small hull "patches" carrying their area, centroid, colour and glow.
function subdividePatches(geometry, maxEdge) {
  const pos = geometry.positions;
  const col = geometry.colors;
  const glow = geometry.glows;
  const count = geometry.count;
  const patches = [];

  function emit(a, b, c, color, isGlow) {
    const cr = cross(sub(b, a), sub(c, a));
    const area = 0.5 * Math.hypot(cr[0], cr[1], cr[2]);
    if (area < 1e-10) return;
    patches.push({
      a, b, c,
      area,
      color,
      glow: isGlow,
      centroid: [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3],
    });
  }

  for (let t = 0; t < count; t += 3) {
    const a = [pos[t * 3], pos[t * 3 + 1], pos[t * 3 + 2]];
    const b = [pos[(t + 1) * 3], pos[(t + 1) * 3 + 1], pos[(t + 1) * 3 + 2]];
    const c = [pos[(t + 2) * 3], pos[(t + 2) * 3 + 1], pos[(t + 2) * 3 + 2]];
    const color = [
      (col[t * 3] + col[(t + 1) * 3] + col[(t + 2) * 3]) / 3,
      (col[t * 3 + 1] + col[(t + 1) * 3 + 1] + col[(t + 2) * 3 + 1]) / 3,
      (col[t * 3 + 2] + col[(t + 1) * 3 + 2] + col[(t + 2) * 3 + 2]) / 3,
    ];
    const isGlow = glow[t] > 0.5 || glow[t + 1] > 0.5 || glow[t + 2] > 0.5;

    const stack = [[a, b, c, 0]];
    while (stack.length > 0) {
      const [p0, p1, p2, depth] = stack.pop();
      const e01 = dist(p0, p1);
      const e12 = dist(p1, p2);
      const e20 = dist(p2, p0);
      const longest = Math.max(e01, e12, e20);
      if (longest <= maxEdge || depth >= 10) {
        emit(p0, p1, p2, color, isGlow);
        continue;
      }
      // Bisect the longest edge at its midpoint.
      if (e01 >= e12 && e01 >= e20) {
        const m = mid(p0, p1);
        stack.push([p0, m, p2, depth + 1], [m, p1, p2, depth + 1]);
      } else if (e12 >= e20) {
        const m = mid(p1, p2);
        stack.push([p0, p1, m, depth + 1], [p0, m, p2, depth + 1]);
      } else {
        const m = mid(p2, p0);
        stack.push([p0, p1, m, depth + 1], [m, p1, p2, depth + 1]);
      }
    }
  }
  return patches;
}

function boundsOf(patches, ids) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  let cminX = Infinity, cminY = Infinity, cminZ = Infinity;
  let cmaxX = -Infinity, cmaxY = -Infinity, cmaxZ = -Infinity;
  for (const i of ids) {
    const p = patches[i];
    for (const v of [p.a, p.b, p.c]) {
      if (v[0] < minX) minX = v[0];
      if (v[1] < minY) minY = v[1];
      if (v[2] < minZ) minZ = v[2];
      if (v[0] > maxX) maxX = v[0];
      if (v[1] > maxY) maxY = v[1];
      if (v[2] > maxZ) maxZ = v[2];
    }
    const c = p.centroid;
    if (c[0] < cminX) cminX = c[0];
    if (c[1] < cminY) cminY = c[1];
    if (c[2] < cminZ) cminZ = c[2];
    if (c[0] > cmaxX) cmaxX = c[0];
    if (c[1] > cmaxY) cmaxY = c[1];
    if (c[2] > cmaxZ) cmaxZ = c[2];
  }
  return {
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
    cmin: [cminX, cminY, cminZ],
    cmax: [cmaxX, cmaxY, cmaxZ],
  };
}

// Group patches into spatially connected clusters (single-linkage on centroid
// distance). Used for the glow parts so an engine / dome / rim pod becomes its
// own compact glowing block instead of being merged with distant lights.
function clusterPatches(patches, threshold) {
  const n = patches.length;
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (a) => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]];
      a = parent[a];
    }
    return a;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };
  const t2 = threshold * threshold;
  for (let i = 0; i < n; i++) {
    const a = patches[i].centroid;
    for (let j = i + 1; j < n; j++) {
      const b = patches[j].centroid;
      const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
      if (dx * dx + dy * dy + dz * dz <= t2) union(i, j);
    }
  }
  const map = new Map();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    if (!map.has(r)) map.set(r, []);
    map.get(r).push(i);
  }
  return Array.from(map.values());
}

// Split patches into `target` axis-aligned leaves (k-d style median cuts).
function partition(patches, target, rng, startIds = null) {
  const leaves = [{ ids: startIds ? startIds.slice() : patches.map((_, i) => i), dead: false }];

  function centroidBounds(ids) {
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const i of ids) {
      const c = patches[i].centroid;
      if (c[0] < minX) minX = c[0];
      if (c[1] < minY) minY = c[1];
      if (c[2] < minZ) minZ = c[2];
      if (c[0] > maxX) maxX = c[0];
      if (c[1] > maxY) maxY = c[1];
      if (c[2] > maxZ) maxZ = c[2];
    }
    return [maxX - minX, maxY - minY, maxZ - minZ];
  }

  let guard = 0;
  while (leaves.length < target && guard < 2000) {
    guard++;
    // Pick the splittable leaf with the largest centroid-bounds volume.
    let pick = -1;
    let bestScore = -1;
    for (let i = 0; i < leaves.length; i++) {
      const leaf = leaves[i];
      if (leaf.dead || leaf.ids.length < 2) continue;
      const ext = centroidBounds(leaf.ids);
      const score = (ext[0] + 0.012) * (ext[1] + 0.012) * (ext[2] + 0.012);
      if (score > bestScore) {
        bestScore = score;
        pick = i;
      }
    }
    if (pick < 0) break;

    const leaf = leaves[pick];
    const ids = leaf.ids;
    const ext = centroidBounds(ids);
    // Choose the axis with the largest centroid spread (tie -> x, then y, then z).
    let axis = 0;
    if (ext[1] > ext[axis]) axis = 1;
    if (ext[2] > ext[axis]) axis = 2;
    if (ext[axis] < 1e-5) {
      // Try the other axes (pick the widest non-degenerate one).
      let alt = -1;
      for (let a = 0; a < 3; a++) {
        if (ext[a] > 1e-5 && (alt < 0 || ext[a] > ext[alt])) alt = a;
      }
      if (alt < 0) {
        leaf.dead = true;
        continue;
      }
      axis = alt;
    }

    const sorted = ids.slice().sort((i, j) => patches[i].centroid[axis] - patches[j].centroid[axis]);
    const midIndex = sorted.length >> 1;
    const jitter = Math.floor((rng.next() - 0.5) * Math.min(2, sorted.length * 0.25));
    let cut = midIndex + jitter;
    if (cut < 1) cut = 1;
    if (cut > sorted.length - 1) cut = sorted.length - 1;

    // If all centroids on the split axis are equal (or the cut separates
    // nothing), don't split along it.
    const lo = patches[sorted[cut - 1]].centroid[axis];
    const hi = patches[sorted[cut]].centroid[axis];
    if (hi - lo < 1e-6 && ext[axis] < 1e-4) {
      leaf.dead = true;
      continue;
    }

    leaves.splice(
      pick,
      1,
      { ids: sorted.slice(0, cut), dead: false },
      { ids: sorted.slice(cut), dead: false }
    );
  }

  return leaves.map((l) => l.ids).filter((ids) => ids.length > 0);
}

// Appends one axis-aligned box (flat-shaded, 36 vertices) to the pattern arrays.
function appendBox(out, cx, cy, cz, hx, hy, hz, color, glow) {
  const corner = (sx, sy, sz) => [sx * hx, sy * hy, sz * hz];
  const faces = [
    { n: [1, 0, 0], v: [corner(1, -1, 1), corner(1, -1, -1), corner(1, 1, -1), corner(1, 1, 1)] },
    { n: [-1, 0, 0], v: [corner(-1, -1, -1), corner(-1, -1, 1), corner(-1, 1, 1), corner(-1, 1, -1)] },
    { n: [0, 1, 0], v: [corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, -1), corner(-1, 1, -1)] },
    { n: [0, -1, 0], v: [corner(-1, -1, -1), corner(1, -1, -1), corner(1, -1, 1), corner(-1, -1, 1)] },
    { n: [0, 0, 1], v: [corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1)] },
    { n: [0, 0, -1], v: [corner(1, -1, -1), corner(-1, -1, -1), corner(-1, 1, -1), corner(1, 1, -1)] },
  ];
  let first = out.positions.length / 3;

  for (const f of faces) {
    // Ensure winding agrees with the intended outward normal.
    const [a, b, c, d] = f.v;
    const cr = cross(sub(b, a), sub(c, a));
    const flip = cr[0] * f.n[0] + cr[1] * f.n[1] + cr[2] * f.n[2] < 0;
    const tris = flip ? [[a, c, b], [a, d, c]] : [[a, b, c], [a, c, d]];
    for (const tri of tris) {
      for (const p of tri) {
        out.positions.push(p[0], p[1], p[2]);
        out.normals.push(f.n[0], f.n[1], f.n[2]);
        out.colors.push(color[0], color[1], color[2]);
        out.glows.push(glow ? 1 : 0);
      }
    }
  }
  return { firstVertex: first, vertexCount: 36 };
}

// Builds one blocky demolition pattern from a ship mesh.
export function buildShipBlockPattern(
  rng,
  geometry,
  { target = null, maxEdge = 0.075, minHalf = 0.012 } = {}
) {
  const patches = subdividePatches(geometry, maxEdge);
  const triangles = geometry.count / 3;

  // Hull and glowing parts (engines, windows, domes, pods) are partitioned
  // separately so emissive pieces always end up as their own glowing blocks.
  const hullPatches = [];
  const glowPatches = [];
  for (const p of patches) (p.glow ? glowPatches : hullPatches).push(p);

  const wantHull = target ?? Math.max(14, Math.min(26, Math.round(triangles / 6)));
  const hullLeaves = hullPatches.length > 0 ? partition(hullPatches, wantHull, rng) : [];
  // Glow parts: one compact block per connected part (an engine, the dome, a
  // rim pod, the bridge windows ...), chunked a little if the part is long.
  const glowLeaves = [];
  if (glowPatches.length > 0) {
    for (const ids of clusterPatches(glowPatches, 0.065)) {
      const b = boundsOf(glowPatches, ids);
      const maxDim = Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]);
      const parts = Math.max(1, Math.min(4, Math.ceil(maxDim / 0.12)));
      if (parts <= 1 || ids.length < 2) glowLeaves.push(ids);
      else glowLeaves.push(...partition(glowPatches, parts, rng, ids));
    }
  }

  const out = { positions: [], normals: [], colors: [], glows: [] };
  const chunks = [];
  let vertexOffset = 0;

  function addBlock(list, ids, isGlow) {
    const b = boundsOf(list, ids);
    const cx = (b.min[0] + b.max[0]) * 0.5;
    const cy = (b.min[1] + b.max[1]) * 0.5;
    const cz = (b.min[2] + b.max[2]) * 0.5;
    const hx = Math.max((b.max[0] - b.min[0]) * 0.5, minHalf);
    const hy = Math.max((b.max[1] - b.min[1]) * 0.5, minHalf);
    const hz = Math.max((b.max[2] - b.min[2]) * 0.5, minHalf);

    // Area-weighted average paint colour of the hull patches in this block.
    let totalArea = 0;
    const col = [0, 0, 0];
    for (const i of ids) {
      const p = list[i];
      totalArea += p.area;
      col[0] += p.color[0] * p.area;
      col[1] += p.color[1] * p.area;
      col[2] += p.color[2] * p.area;
    }
    const color = [
      col[0] / (totalArea || 1),
      col[1] / (totalArea || 1),
      col[2] / (totalArea || 1),
    ];

    // Tiny per-block random brightness variation makes the blocks read as
    // separate solid pieces of hull plating.
    const shade = 0.92 + rng.next() * 0.16;
    const shaded = [
      Math.min(1, color[0] * shade),
      Math.min(1, color[1] * shade),
      Math.min(1, color[2] * shade),
    ];

    const box = appendBox(out, cx, cy, cz, hx, hy, hz, shaded, isGlow);
    const volume = 8 * hx * hy * hz;
    chunks.push({
      firstVertex: box.firstVertex,
      vertexCount: box.vertexCount,
      centroid: [cx, cy, cz],
      half: [hx, hy, hz],
      radius: Math.hypot(hx, hy, hz),
      volume,
      color: shaded,
      glow: isGlow ? 1 : 0,
    });
    vertexOffset += box.vertexCount;
  }

  for (const ids of hullLeaves) addBlock(hullPatches, ids, false);
  for (const ids of glowLeaves) addBlock(glowPatches, ids, true);

  return {
    chunks,
    positions: new Float32Array(out.positions),
    normals: new Float32Array(out.normals),
    colors: new Float32Array(out.colors),
    glows: new Float32Array(out.glows),
    vertexCount: vertexOffset,
  };
}

// One blocky demolition pattern per ship mesh (indexed by ship type).
export function createShipFractureLibrary(rng, { builders = SHIP_BUILDERS, target = null, maxEdge = 0.075, minHalf = 0.012 } = {}) {
  const patterns = builders.map((build) =>
    buildShipBlockPattern(rng, build(), { target, maxEdge, minHalf })
  );
  return { patterns };
}
