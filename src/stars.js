// Star field generation.
//
// Stars are scattered organically in true 3D: candidates are placed at random
// positions through the room's free air and accepted with a variable exclusion
// radius between 30 cm and 60 cm. Every accepted star is therefore at least
// 30 cm from every other star, and neighbouring distances naturally vary right
// across the 30-60 cm range in all directions. Any star left isolated (nearest
// neighbour farther than 60 cm, e.g. next to a large furniture hole) is pruned
// in a cleanup pass, so the final field guarantees:
//
//   * no two stars closer than 30 cm (hard-core minimum separation), and
//   * no star whose nearest neighbour is farther than 60 cm.
//
// The result is an irregular, non-lattice distribution with a natural spread of
// gaps (roughly 30 cm ... 60 cm in every 3D direction), unlike a jittered grid.

const STAR_COLORS = [
  { w: 0.46, c: [1.0, 0.82, 0.46] }, // gold
  { w: 0.26, c: [1.0, 0.94, 0.82] }, // warm white
  { w: 0.16, c: [0.64, 0.82, 1.0] }, // ice blue
  { w: 0.07, c: [1.0, 0.6, 0.8] }, // pink
  { w: 0.05, c: [0.8, 0.66, 1.0] }, // violet
];

function pickColor(rng) {
  let r = rng.next();
  for (const entry of STAR_COLORS) {
    r -= entry.w;
    if (r <= 0) return entry.c;
  }
  return STAR_COLORS[0].c;
}

// Nearest-neighbour spacing bounds in metres: 30 cm minimum, 60 cm maximum.
export const STAR_MIN_SPACING = 0.3;
export const STAR_MAX_SPACING = 0.6;

// Vertical placement of the star field:
//   * the whole field was raised 50 cm (STAR_RAISE),
//   * the lower bound is extended 1 m further down (STAR_LOWER_EXTENSION)
//     than the previous "floor" of the field, so more stars spawn in the lower
//     band of the room,
//   * but the star field's floor is always the ACTUAL room floor:
//     starFieldMinY(floorY) returns that floor-anchored lower generation bound
//     (floorY + STAR_FLOOR_MARGIN - STAR_FLOOR_OFFSET, i.e. -6 cm at floorY=0),
//     and callers combine it with the old raised-floor-minus-1m bound via
//     Math.max() plus an isFree guard y >= floorY + 0.04 so the floor never
//     drops below the real floor and the lowest stars sit right above it.
export const STAR_RAISE = 0.5;
export const STAR_LOWER_EXTENSION = 1.0;
export const STAR_FLOOR_MARGIN = 0.12;
export const STAR_FLOOR_OFFSET = 0.18;

// Lower generation bound that lets random stars fill down to the floor margin.
export function starFieldMinY(floorY = 0) {
  return floorY + STAR_FLOOR_MARGIN - STAR_FLOOR_OFFSET;
}

// Spatial-hash nearest-neighbour distances (up to `searchRadius`). Points with
// no neighbour within `searchRadius` get Infinity.
function nearestWithin(points, bounds, searchRadius) {
  const cell = searchRadius;
  const grid = new Map();
  const key = (ix, iy, iz) => ix + '|' + iy + '|' + iz;
  const coord = (v, min) => Math.floor((v - min) / cell);
  for (const p of points) {
    const k = key(coord(p.x, bounds.minX), coord(p.y, bounds.minY), coord(p.z, bounds.minZ));
    let arr = grid.get(k);
    if (!arr) {
      arr = [];
      grid.set(k, arr);
    }
    arr.push(p);
  }
  const out = new Array(points.length);
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const cx = coord(p.x, bounds.minX);
    const cy = coord(p.y, bounds.minY);
    const cz = coord(p.z, bounds.minZ);
    let best = Infinity;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          const arr = grid.get(key(cx + dx, cy + dy, cz + dz));
          if (!arr) continue;
          for (const q of arr) {
            if (q === p) continue;
            const ddx = p.x - q.x;
            const ddy = p.y - q.y;
            const ddz = p.z - q.z;
            const d2 = ddx * ddx + ddy * ddy + ddz * ddz;
            if (d2 < best) best = d2;
          }
        }
      }
    }
    out[i] = Math.sqrt(best);
  }
  return out;
}

// Repeatedly drops stars whose nearest neighbour is farther than maxSpacing,
// because removing one isolated star can leave another one isolated.
function pruneIsolated(points, bounds, maxSpacing) {
  let list = points;
  for (let pass = 0; pass < 16; pass++) {
    if (list.length <= 1) break;
    const nn = nearestWithin(list, bounds, maxSpacing);
    const keep = [];
    for (let i = 0; i < list.length; i++) {
      if (nn[i] <= maxSpacing + 1e-9) keep.push(list[i]);
    }
    if (keep.length === list.length) break;
    list = keep;
    if (list.length === 0) break;
  }
  return list;
}

export function generateStars({
  rng,
  isFree,
  bounds,
  avoid = [],
  minSpacing = STAR_MIN_SPACING,
  maxSpacing = STAR_MAX_SPACING,
  clearance = 0.07,
  maxCount = 3200,
}) {
  const minS = Math.max(0.01, minSpacing);
  const maxS = Math.max(minS, maxSpacing);
  const cell = maxS; // neighbours closer than maxS live in adjacent cells
  const grid = new Map();
  const cellKey = (ix, iy, iz) => ix + '|' + iy + '|' + iz;

  const volume =
    Math.max(0, bounds.maxX - bounds.minX) *
    Math.max(0, bounds.maxY - bounds.minY) *
    Math.max(0, bounds.maxZ - bounds.minZ);
  // Random sequential insertion with per-star variable exclusion radius. The
  // attempt budget scales with volume, with an early stop once acceptance
  // stalls (the field is organically saturated).
  const maxAttempts = Math.max(24000, Math.min(260000, Math.round(volume * 1500) + 10000));
  const stallLimit = Math.max(5000, Math.min(18000, Math.round(volume * 200) + 3000));
  const accepted = [];
  let sinceAccepted = 0;

  for (let attempt = 0; attempt < maxAttempts && accepted.length < maxCount; attempt++) {
    const x = rng.range(bounds.minX, bounds.maxX);
    const y = rng.range(bounds.minY, bounds.maxY);
    const z = rng.range(bounds.minZ, bounds.maxZ);
    if (!isFree(x, y, z, clearance)) {
      sinceAccepted++;
      if (sinceAccepted >= stallLimit) break;
      continue;
    }

    let blocked = false;
    for (const a of avoid) {
      const dx = x - a.x;
      const dy = y - a.y;
      const dz = z - a.z;
      const rr = (a.r || 0) + 0.07;
      if (dx * dx + dy * dy + dz * dz < rr * rr) {
        blocked = true;
        break;
      }
    }
    if (blocked) {
      sinceAccepted++;
      if (sinceAccepted >= stallLimit) break;
      continue;
    }

    // Random organic spacing for this star, uniformly in [minSpacing, maxSpacing].
    const r = minS + (maxS - minS) * rng.next();
    const cx = Math.floor((x - bounds.minX) / cell);
    const cy = Math.floor((y - bounds.minY) / cell);
    const cz = Math.floor((z - bounds.minZ) / cell);
    let tooClose = false;
    for (let dx = -1; dx <= 1 && !tooClose; dx++) {
      for (let dy = -1; dy <= 1 && !tooClose; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          const arr = grid.get(cellKey(cx + dx, cy + dy, cz + dz));
          if (!arr) continue;
          for (const q of arr) {
            // Pair separation must be at least the larger of the two radii.
            const need = r > q.r ? r : q.r;
            const ddx = x - q.x;
            const ddy = y - q.y;
            const ddz = z - q.z;
            if (ddx * ddx + ddy * ddy + ddz * ddz < need * need) {
              tooClose = true;
              break;
            }
          }
          if (tooClose) break;
        }
      }
    }
    if (tooClose) {
      sinceAccepted++;
      if (sinceAccepted >= stallLimit) break;
      continue;
    }

    const p = { x, y, z, r };
    accepted.push(p);
    const k = cellKey(cx, cy, cz);
    let arr = grid.get(k);
    if (!arr) {
      arr = [];
      grid.set(k, arr);
    }
    arr.push(p);
    sinceAccepted = 0;
  }

  // Enforce the 60 cm maximum nearest-neighbour spacing (prune isolated stars).
  let points = pruneIsolated(accepted, bounds, maxS);

  // Respect maxCount while keeping the spacing guarantees: drop random stars
  // and prune any stars left isolated by the removals.
  if (points.length > maxCount) {
    while (points.length > maxCount) {
      const i = (rng.next() * points.length) | 0;
      points[i] = points[points.length - 1];
      points.pop();
    }
    points = pruneIsolated(points, bounds, maxS);
  }

  const count = points.length;
  const data = new Float32Array(count * 10);
  const out = [];

  for (let i = 0; i < count; i++) {
    const p = points[i];
    const col = pickColor(rng);
    const o = i * 10;
    data[o + 0] = p.x;
    data[o + 1] = p.y;
    data[o + 2] = p.z;
    data[o + 3] = rng.range(0.011, 0.02); // radius in metres
    data[o + 4] = rng.range(0, 10); // phase
    data[o + 5] = rng.range(0.35, 0.9) * rng.sign(); // spin speed
    data[o + 6] = rng.range(-0.9, 0.9); // tilt
    data[o + 7] = col[0];
    data[o + 8] = col[1];
    data[o + 9] = col[2];
    out.push({ x: p.x, y: p.y, z: p.z });
  }

  return { data, count, points: out };
}

// Measure nearest-neighbour distances of a set of positions (for diagnostics
// and tests). Returns { min, max, count }.
export function measureSpacing(points) {
  if (points.length < 2) return { min: 0, max: 0, count: points.length };
  let min = Infinity;
  let max = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    let nearest = Infinity;
    for (let j = 0; j < points.length; j++) {
      if (i === j) continue;
      const b = points[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      if (d < nearest) nearest = d;
    }
    if (nearest < min) min = nearest;
    if (nearest > max) max = nearest;
  }
  return { min, max, count: points.length };
}
