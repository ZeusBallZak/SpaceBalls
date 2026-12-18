// Spin weapon: fires a fast spinning vortex bolt that latches onto a planet or
// spaceship and makes it spin on its vertical axis faster and faster while
// flattening it into a disc by squashing its vertical (Y) scale toward zero.
// When it is paper-thin it goes "pop" with a short sound and a burst of
// particles only, then is deleted — no explosion, no debris, no fireball.

export const SPIN_COLOR = [0.22, 0.92, 0.62]; // bright mint-jade powerup crystal (distinct from every other weapon)
export const SPIN_SPEED = 14.0; // m/s vortex-bolt flight speed
export const SPIN_RADIUS = 0.18; // collision radius of the flying vortex bolt
export const SPIN_RANGE = 3.8; // metres before a missed vortex bolt fizzles out
export const SPIN_BOLT_MAX = 6; // live vortex bolts cap
export const SPIN_BOLT_SPIN = 26.0; // rad/s the flying vortex bolt itself spins
export const SPIN_BOLT_SIZE = 0.22; // billboard half-size of the flying vortex
export const SPIN_START_RATE = 4.0; // rad/s target spin at the start of the effect
export const SPIN_MAX_RATE = 64.0; // rad/s target spin right before the pop
export const SPIN_FLATTEN_TIME = 1.6; // seconds from hit to pop
export const SPIN_DISK_SCALE = 0.04; // vertical scale when fully flattened into a disc
export const SPIN_AURA_SIZE = 2.3; // vortex aura billboard half-size per metre of target radius
export const SPIN_AURA_PAD = 0.18; // extra vortex aura billboard half-size in metres

// Angular speed (rad/s) of the spinning target at progress u in [0, 1]: starts
// slow and accelerates linearly ("faster and faster").
export function spinRateAt(u) {
  const x = u < 0 ? 0 : u > 1 ? 1 : u;
  return SPIN_START_RATE + (SPIN_MAX_RATE - SPIN_START_RATE) * x;
}

// Rotation angle (radians) after u in [0, 1] of the flatten sequence under the
// constant angular acceleration above: θ(t) = ω0·t + ½·α·t² with t = u·duration.
export function spinAngleAt(u, duration = SPIN_FLATTEN_TIME) {
  const x = u < 0 ? 0 : u > 1 ? 1 : u;
  const t = x * duration;
  const accel = (SPIN_MAX_RATE - SPIN_START_RATE) / duration;
  return SPIN_START_RATE * t + 0.5 * accel * t * t;
}

// 0..1 flattening amount: ease-in quadratic, so the object stays plump at
// first and rapidly squashes flat as the spin reaches its fastest.
export function spinFlattenEase(u) {
  const x = u < 0 ? 0 : u > 1 ? 1 : u;
  return x * x;
}

// Vertical (Y) scale factor of the target at progress u: 1 → SPIN_DISK_SCALE.
export function spinSquashAt(u) {
  if (u <= 0) return 1;
  if (u >= 1) return SPIN_DISK_SCALE;
  return 1 - (1 - SPIN_DISK_SCALE) * spinFlattenEase(u);
}

// 0..1 strength of the vortex aura billboard around the target: pops in over
// the first 8% of the effect and fades out over the last 15%.
export function spinAuraAlpha(u) {
  const x = u < 0 ? 0 : u > 1 ? 1 : u;
  const fadeIn = Math.min(1, x / 0.08);
  const fadeOut = 1 - Math.max(0, (x - 0.85) / 0.15);
  return Math.max(0, Math.min(fadeIn, fadeOut));
}
