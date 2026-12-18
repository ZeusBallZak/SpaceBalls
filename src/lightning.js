// Lightning bolt weapon: chain-lightning arc math.
//
// Firing sends an animated electricity bolt from the player to the aimed
// planet or spaceship. When a bolt reaches its target, that target becomes
// electrified, starts a 5 second fuse, and immediately extends its own bolt to
// its nearest not-yet-electrified planet; that planet then does the same, and
// so on until every planet is linked in the chain. After 5 seconds each
// electrified target explodes.
//
// Pure helpers so the arc timing and bolt shape can be unit-tested in Node.

export const LIGHTNING_FUSE_TIME = 5.0; // seconds from being struck to explosion
export const LIGHTNING_EXTEND_TIME = 0.22; // seconds for a bolt to grow from source to target
export const LIGHTNING_ARC_LIFE = LIGHTNING_FUSE_TIME + LIGHTNING_EXTEND_TIME + 1.5;
export const LIGHTNING_SEGMENTS = 22; // jagged segments for a fully extended bolt
export const LIGHTNING_COLOR = [0.82, 0.92, 1.0]; // electric white-blue powerup crystal
export const LIGHTNING_BOLT_COLOR = [0.64, 0.85, 1.0]; // blue-white electricity
export const LIGHTNING_HOT_COLOR = [0.95, 0.98, 1.0]; // hot white core / sparks

function clamp01(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

// Linear extension progress of an arc: 0 at creation, 1 when the bolt tip has
// reached its target (after `extendTime`, default LIGHTNING_EXTEND_TIME).
export function lightningExtendProgress(arc) {
  if (!arc) return 0;
  if (arc.struck) return 1;
  const ext = arc.extendTime > 0 ? arc.extendTime : LIGHTNING_EXTEND_TIME;
  return clamp01((arc.age || 0) / ext);
}

// Deterministic pseudo-random 0..1 for a bolt segment + animation tick.
function boltNoise(seed, segment, tick, salt) {
  const v = Math.sin(seed * 127.1 + segment * 311.7 + tick * 74.7 + salt * 19.19) * 43758.5453;
  return v - Math.floor(v);
}

// Returns an array of [x, y, z] points for the animated jagged lightning bolt at
// the arc's current extension progress. Endpoints stay fixed on the source and
// target; intermediate points jitter perpendicular to the chord and reshape
// ~18 times per second so the electricity visibly crackles. When the bolt is
// still extending, the last point is the bolt tip travelling toward the target.
export function lightningBoltPoints(arc, time, segments = LIGHTNING_SEGMENTS) {
  if (!arc) return [];
  const progress = lightningExtendProgress(arc);
  if (progress <= 0) return [];
  const x0 = arc.x0;
  const y0 = arc.y0;
  const z0 = arc.z0;
  const dx = arc.x1 - x0;
  const dy = arc.y1 - y0;
  const dz = arc.z1 - z0;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 1e-5) return [];

  // Orthonormal basis perpendicular to the chord.
  const ux = dx / dist;
  const uy = dy / dist;
  const uz = dz / dist;
  let ax, ay, az;
  if (Math.abs(uy) < 0.9) {
    // cross((0,1,0), u) = (uz, 0, -ux)
    ax = uz;
    ay = 0;
    az = -ux;
  } else {
    // cross((1,0,0), u) = (0, -uz, uy)
    ax = 0;
    ay = -uz;
    az = uy;
  }
  const al = Math.hypot(ax, ay, az) || 1;
  ax /= al;
  ay /= al;
  az /= al;
  // b = u x a
  const bx = uy * az - uz * ay;
  const by = uz * ax - ux * az;
  const bz = ux * ay - uy * ax;

  const seed = arc.seed || 0;
  const tick = Math.floor((time || 0) * 18 + seed * 11.7);
  // Longer arcs wander more; very short arcs stay tighter.
  const ampMax = Math.min(0.34, Math.max(0.035, dist * 0.16));
  const count = Math.max(2, Math.round(segments * progress));
  const pts = [];
  for (let i = 0; i <= count; i++) {
    const s = i / count;
    const t = s * progress; // 0..progress along the source -> target chord
    const bx0 = x0 + dx * t;
    const by0 = y0 + dy * t;
    const bz0 = z0 + dz * t;
    const env = Math.sin(Math.PI * s); // fixed endpoints (source & bolt tip/target)
    const n1 = boltNoise(seed, i, tick, 1.0) * 2 - 1;
    const n2 = boltNoise(seed, i, tick, 2.0) * 2 - 1;
    const amp = ampMax * env;
    pts.push([
      bx0 + ax * n1 * amp + bx * n2 * amp * 0.55,
      by0 + ay * n1 * amp + by * n2 * amp * 0.55,
      bz0 + az * n1 * amp + bz * n2 * amp * 0.55,
    ]);
  }
  return pts;
}
