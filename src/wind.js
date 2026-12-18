// Wind "weapon": not really a weapon. It fills the room with drifting autumn
// leaves pushed slowly by a wind blowing from a single random direction. The
// direction is chosen once when fired and stays exactly the same for all
// 20 seconds; the wind and leaves then fade away.

export const WIND_COLOR = [0.9, 0.42, 0.12]; // autumn-leaf orange powerup crystal (distinct from every other weapon)
export const WIND_DURATION = 20.0; // seconds of autumn leaves + steady wind
export const WIND_FADE_IN = 0.8;
export const WIND_FADE_OUT = 1.4;
export const WIND_EMIT_END = WIND_DURATION - 1.2; // stop birthing leaves so the storm clears on time
export const WIND_LEAVES_MAX = 460;
export const WIND_SPAWN_RATE = 44; // leaves per second
export const WIND_PREWARM = 56; // leaves already drifting on the first frame
export const WIND_SPEED = 0.55; // m/s slow horizontal wind push along the fixed direction
export const WIND_FOLLOW_MIN = 0.6; // each leaf follows 60-100% of the wind speed
export const WIND_FOLLOW_MAX = 1.0;
export const WIND_FALL_SPEED_MIN = 0.16; // m/s slow downward leaf fall
export const WIND_FALL_SPEED_MAX = 0.34;
export const WIND_SWAY_MIN = 0.07; // cross-wind flutter amplitude (m/s)
export const WIND_SWAY_MAX = 0.18;
export const WIND_SIZE_MIN = 0.065; // leaf billboard half-height in metres
export const WIND_SIZE_MAX = 0.13;
export const WIND_LIFE_MIN = 8.0;
export const WIND_LIFE_MAX = 14.0;

// Autumn leaf colours: orange, amber, crimson, maple brown, golden yellow, rust.
export const WIND_LEAF_COLORS = [
  [0.93, 0.45, 0.09],
  [0.96, 0.66, 0.13],
  [0.82, 0.24, 0.08],
  [0.64, 0.3, 0.1],
  [0.97, 0.78, 0.3],
  [0.76, 0.36, 0.08],
];

// Unit horizontal wind direction for a random angle (0..2π).
export function windDirectionForAngle(angle) {
  return { dx: Math.cos(angle), dz: Math.sin(angle) };
}

// 0..1 wind/leaf-storm strength at `age` seconds: fade in, full, fade out.
export function windIntensityAt(age) {
  if (age <= 0 || age >= WIND_DURATION) return 0;
  if (age < WIND_FADE_IN) {
    const t = age / WIND_FADE_IN;
    return t * t * (3 - 2 * t);
  }
  if (age > WIND_DURATION - WIND_FADE_OUT) {
    const t = (age - (WIND_DURATION - WIND_FADE_OUT)) / WIND_FADE_OUT;
    const x = t < 0 ? 0 : t > 1 ? 1 : t;
    return 1 - x * x * (3 - 2 * x);
  }
  return 1;
}
