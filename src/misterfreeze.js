// "Mister Freeze" weapon: fires an icy freeze ray at the aimed planet or
// spaceship. An icy beam grows from the player to the target, random icicles
// grow downward from the middle to the base of the frozen object, every
// animation of the target is frozen in place, and after a moment the target
// explodes into ice shards (translucent faceted shards + frost particle burst
// + crystalline shatter sound) — no fireball, no fire.

export const FREEZE_COLOR = [0.66, 0.97, 0.93]; // glacier-frost crystal (distinct from every other weapon)
export const FREEZE_BEAM_GROW_TIME = 0.35; // seconds for the icy beam to grow from you to the target
export const FREEZE_ICICLE_GROW_TIME = 0.32; // seconds one icicle takes to grow
export const FREEZE_DURATION = 1.8; // seconds from freeze to shatter (beam grows 0.35 s, then frozen & icicles, then pops)
export const FREEZE_ICICLE_COUNT = 16; // icicles per frozen target
export const FREEZE_ICICLE_MIN_LEN = 0.55; // icicle length as a fraction of target radius (min)
export const FREEZE_ICICLE_MAX_LEN = 1.05; // icicle length as a fraction of target radius (max)
export const FREEZE_ICICLE_MIN_WIDTH = 0.075; // icicle base width as a fraction of target radius
export const FREEZE_ICICLE_MAX_WIDTH = 0.125;
export const FREEZE_BEAM_WIDTH = 0.02; // beam ribbon half-width at the player end
export const FREEZE_BEAM_END_WIDTH = 0.045; // beam ribbon half-width at the target end
export const FREEZE_BEAM_COLOR = [0.55, 0.86, 1.0, 1.0];
export const FREEZE_ICE_PALETTE = [
  [0.58, 0.86, 1.0],
  [0.36, 0.68, 0.96],
  [0.72, 0.93, 1.0],
  [0.88, 0.97, 1.0],
];
export const FREEZE_ICE_CORE = [0.72, 0.92, 1.0];
export const FREEZE_PLANET_SHARD_COUNT = 28; // ice shards when a frozen planet shatters
export const FREEZE_SHIP_SHARD_COUNT = 18; // ice shards when a frozen spaceship shatters
export const FREEZE_SHARD_GRAVITY = 3.6; // m/s^2 pulling the shards down
export const FREEZE_SHARD_LIFE_MIN = 2.2; // seconds before a shard fades out
export const FREEZE_SHARD_LIFE_MAX = 3.4;
export const FREEZE_SHARD_BOUNCE = 0.38; // floor restitution for ice shards

// 0..1 beam growth along the path from the player (0) to the target (1) with
// a snappy ease-out over FREEZE_BEAM_GROW_TIME.
export function freezeBeamGrowAt(age) {
  if (!(age > 0)) return 0;
  if (age >= FREEZE_BEAM_GROW_TIME) return 1;
  const t = age / FREEZE_BEAM_GROW_TIME;
  const u = 1 - t;
  return 1 - u * u * u;
}

// 0..1 growth of an icicle that starts growing at `delay` seconds.
export function freezeIcicleGrowAt(age, delay, growTime = FREEZE_ICICLE_GROW_TIME) {
  const t = (age - delay) / growTime;
  if (!(t > 0)) return 0;
  if (t >= 1) return 1;
  const u = 1 - t;
  return 1 - u * u * u;
}

// Start time of an icicle placed at t in [0, 1] (0 = middle/equator of the
// target, 1 = base/bottom pole): icicles near the middle start first and the
// ones near the base start last — they grow downward from the middle to the
// base, and the last one finishes before the shatter.
export function freezeIcicleDelay(t) {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  const start = FREEZE_BEAM_GROW_TIME * 0.35;
  const window = Math.max(0, FREEZE_DURATION - start - FREEZE_ICICLE_GROW_TIME - 0.08);
  return start + x * window;
}

// Builds a random set of icicles for a target of radius `radius`: positions on
// the lower hemisphere from the middle (equator, t = 0) to the base (bottom
// pole, t = 1), random azimuth, random length/width and each pointing mostly
// straight down (with a slight outward lean). Sorted from middle to base.
export function createFreezeIcicles(rng, radius, count = FREEZE_ICICLE_COUNT) {
  const list = [];
  for (let k = 0; k < count; k++) {
    // stratified t so there are icicles all the way from the middle to the base
    const raw = count > 1 ? (k + rng.next()) / count : rng.next();
    const t = Math.min(1, Math.max(0, raw));
    const phi = rng.range(0, Math.PI * 2);
    const theta = t * (Math.PI / 2); // 0 = equator (middle), PI/2 = south pole (base)
    const ct = Math.cos(theta), st = Math.sin(theta);
    const nx = ct * Math.cos(phi), ny = -st, nz = ct * Math.sin(phi); // unit surface normal (lower hemisphere)
    // the icicle hangs downward: mostly -Y with a slight outward lean
    let dx = nx * 0.28, dy = -1.0, dz = nz * 0.28;
    const dl = Math.hypot(dx, dy, dz) || 1;
    dx /= dl;
    dy /= dl;
    dz /= dl;
    const length = radius * rng.range(FREEZE_ICICLE_MIN_LEN, FREEZE_ICICLE_MAX_LEN) * (0.75 + 0.35 * t);
    const width = radius * rng.range(FREEZE_ICICLE_MIN_WIDTH, FREEZE_ICICLE_MAX_WIDTH);
    list.push({
      t,
      phi,
      nx, ny, nz,
      dx, dy, dz,
      length,
      width,
      delay: freezeIcicleDelay(t),
      grow: 0,
      seed: rng.range(0, 10),
    });
  }
  list.sort((a, b) => a.t - b.t); // middle first, base last
  return list;
}

// Anchor point of an icicle on a target centred at (cx, cy, cz) with radius r.
export function freezeIcicleAnchor(cx, cy, cz, radius, ic) {
  return [cx + ic.nx * radius * 0.92, cy + ic.ny * radius * 0.92, cz + ic.nz * radius * 0.92];
}

// Model matrix for one icicle: maps the unit icicle (attached base ring of
// radius 1 at y = 0, tip at y = -1) onto the anchor, aligned along the icicle
// direction and scaled by (width, length * grow, width).
export function freezeIcicleMatrix(ic, cx, cy, cz, radius) {
  const [ax, ay, az] = freezeIcicleAnchor(cx, cy, cz, radius, ic);
  const dx = ic.dx, dy = ic.dy, dz = ic.dz;
  // u = normalize(cross(d, up)) with fallback +X when the icicle points straight down
  let ux = -dz, uy = 0, uz = dx;
  let ul = Math.hypot(ux, uy, uz);
  if (ul < 1e-5) {
    ux = 1;
    uy = 0;
    uz = 0;
    ul = 1;
  }
  ux /= ul;
  uy /= ul;
  uz /= ul;
  // v = cross(d, u)
  const vx = dy * uz - dz * uy;
  const vy = dz * ux - dx * uz;
  const vz = dx * uy - dy * ux;
  const W = ic.width;
  const L = ic.length * Math.max(0.0001, ic.grow ?? 1);
  return new Float32Array([
    ux * W, uy * W, uz * W, 0,
    -dx * L, -dy * L, -dz * L, 0,
    vx * W, vy * W, vz * W, 0,
    ax, ay, az, 1,
  ]);
}
