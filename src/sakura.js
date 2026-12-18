// Sakura weapon: spawns a big cherry blossom tree on the floor in front of the
// player (clamped inside the room) with soft pink petals slowly drifting down
// from its crown. Harmless room-scale scenery: no damage, no knockback, no
// score, no debris. The tree grows in with an ease-out-back pop, sways in the
// breeze for SAKURA_DURATION seconds and fades away at the end.

export const SAKURA_COLOR = [1.0, 0.72, 0.84]; // soft cherry-blossom pink powerup crystal (distinct from other weapons)
export const SAKURA_DURATION = 20.0; // seconds the tree stays in bloom
export const SAKURA_GROW_TIME = 1.4; // seconds for the tree to grow to full size
export const SAKURA_FADE_OUT = 2.0; // seconds the tree fades out over at the end
export const SAKURA_EMIT_END = 18.0; // stop shedding new petals at 18 s so they clear with the tree
export const SAKURA_DISTANCE = 2.3; // metres in front of the player (along horizontal aim)
export const SAKURA_TREE_HEIGHT = 2.3; // metres from the floor to the top of the crown
export const SAKURA_TRUNK_HEIGHT = 1.05; // metres of trunk before the branches split
export const SAKURA_CANOPY_BASE = 1.0; // canopy starts this many metres above the floor
export const SAKURA_CANOPY_RADIUS = 1.15; // crown half-width in metres
export const SAKURA_PETAL_FALL_MIN = 0.12; // m/s slowest petal fall speed
export const SAKURA_PETAL_FALL_MAX = 0.3; // m/s fastest petal fall speed
export const SAKURA_PETAL_RATE = 16; // new petals shed per second
export const SAKURA_PETALS_MAX = 220; // live petal cap
export const SAKURA_PREWARM = 44; // petals already drifting when the tree appears
export const SAKURA_PETAL_COLORS = [
  [1.0, 0.84, 0.9], // pale blush
  [1.0, 0.72, 0.83], // sakura pink
  [0.99, 0.62, 0.77], // deeper pink
  [0.96, 0.52, 0.7], // rose petal
];
export const SAKURA_BOUNDS = { minX: -2.3, maxX: 2.3, minZ: -3.5, maxZ: 2.1 };

// 0..1 growth of the tree over SAKURA_GROW_TIME with an ease-out-back pop
// (slightly overshoots 1 then settles exactly on 1).
export function sakuraGrowAt(age) {
  if (!(age > 0)) return 0;
  if (age >= SAKURA_GROW_TIME) return 1;
  const t = age / SAKURA_GROW_TIME;
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = t - 1;
  return Math.max(0, 1 + c3 * u * u * u + c1 * u * u);
}

// 0..1 opacity of the tree: fades in over 0.25 s, holds at 1, fades out over
// the final SAKURA_FADE_OUT seconds, 0 before/after the routine.
export function sakuraAlphaAt(age) {
  if (!(age > 0) || age >= SAKURA_DURATION) return 0;
  const fadeIn = Math.min(1, age / 0.25);
  const fadeOut = Math.min(1, (SAKURA_DURATION - age) / SAKURA_FADE_OUT);
  return Math.max(0, Math.min(fadeIn, fadeOut));
}

// Where the tree takes root: SAKURA_DISTANCE metres from the player along the
// horizontal aim direction (straight ahead = -Z when looking straight up/down),
// clamped inside SAKURA_BOUNDS and sitting on the real floor `floorY`.
// Returns [x, y, z].
export function sakuraTreeSpot(origin, dir, floorY = 0) {
  let hx = dir ? dir[0] : 0;
  let hz = dir ? dir[2] : -1;
  let hl = Math.hypot(hx, hz);
  if (hl < 0.15) {
    hx = 0;
    hz = -1;
    hl = 1;
  }
  hx /= hl;
  hz /= hl;
  let x = origin[0] + hx * SAKURA_DISTANCE;
  let z = origin[2] + hz * SAKURA_DISTANCE;
  x = Math.max(SAKURA_BOUNDS.minX, Math.min(SAKURA_BOUNDS.maxX, x));
  z = Math.max(SAKURA_BOUNDS.minZ, Math.min(SAKURA_BOUNDS.maxZ, z));
  return [x, floorY, z];
}

// Model matrix for the tree: T(x, y, z) · Ry(yaw) · S(grow).
export function sakuraModelMatrix(sakura) {
  const s = Math.max(0.0001, sakura.grow ?? 1);
  const yaw = sakura.yaw || 0;
  const c = Math.cos(yaw);
  const sn = Math.sin(yaw);
  return new Float32Array([
    c * s, 0, -sn * s, 0,
    0, s, 0, 0,
    sn * s, 0, c * s, 0,
    sakura.x, sakura.y, sakura.z, 1,
  ]);
}
