// Fan weapon constants + pure helpers.
//
// The player holds a handheld fan in first person. While the trigger is held
// the blades spin faster and faster (FAN_SPIN_IDLE → FAN_SPIN_MAX rad/s) and
// the wind blowing out of the fan pushes planets, spaceships and other objects
// (powerups, Star Power suns, debris chunks) back away from the player. Push
// strength scales with the current spin: the faster the fan spins, the harder
// objects are shoved.

export const FAN_COLOR = [0.32, 0.8, 0.98]; // breeze-blue crystal (distinct from every other weapon)
export const FAN_AMMO = 100; // wind ticks (held trigger blows for ~5.5 s)
export const FAN_COOLDOWN = 0.055; // seconds between wind ticks while held
export const FAN_SPIN_IDLE = 5.0; // rad/s slow idle spin while the fan is merely held
export const FAN_SPIN_MAX = 72.0; // rad/s maximum blade spin
export const FAN_SPIN_ACCEL = 55.0; // rad/s² spin-up while the trigger is held
export const FAN_SPIN_DECAY_DELAY = 0.18; // seconds after release before spin decays
export const FAN_SPIN_DECAY = 48.0; // rad/s² spin-down when not firing
export const FAN_RANGE = 4.6; // metres of wind reach
export const FAN_CONE_HALF_ANGLE = 0.52; // radians (~29.8° half-angle wind cone)
export const FAN_CONE_COS = Math.cos(FAN_CONE_HALF_ANGLE);
export const FAN_PUSH_MIN = 0.35; // push strength at idle spin
export const FAN_PUSH_MAX = 1.0; // push strength at maximum spin
export const FAN_PUSH_ACCEL = 9.5; // m/s² wind acceleration on planets at full strength
export const FAN_SHIP_PUSH_SCALE = 0.9; // spaceships are heavy: 90% of planet push
export const FAN_POWERUP_PUSH_SCALE = 1.15; // powerup crystals are light: pushed faster
export const FAN_SUN_PUSH_SCALE = 1.4; // Star Power suns are pushed back too
export const FAN_SUN_PUSH_FACTOR = 0.18; // direct displacement factor per wind tick
export const FAN_DEBRIS_PUSH_SCALE = 1.2; // loose debris chunks get blown around
export const FAN_OBJECT_DAMP = 1.8; // 1/s damping of fan-induced object velocities
export const FAN_MUZZLE_FORWARD = 0.45; // wind origin ahead of the player
export const FAN_WIND_STREAK_COUNT = 3; // wind-streak particles per tick
export const FAN_WIND_STREAK_COLOR = [0.72, 0.94, 1.0]; // pale breeze streaks
export const FAN_WIND_STREAK_LIFE = 0.28; // seconds

// Normalised spin 0..1 (0 at idle spin, 1 at maximum spin).
export function fanSpinNorm(spin) {
  return Math.max(0, Math.min(1, (spin - FAN_SPIN_IDLE) / (FAN_SPIN_MAX - FAN_SPIN_IDLE)));
}

// Push strength 0.35..1.0 grows linearly with how fast the fan is spinning.
export function fanPushStrength(spin) {
  return FAN_PUSH_MIN + (FAN_PUSH_MAX - FAN_PUSH_MIN) * fanSpinNorm(spin);
}

// One trigger-hold wind tick: spin up toward FAN_SPIN_MAX (never below idle).
export function fanSpinStep(spin) {
  return Math.min(FAN_SPIN_MAX, Math.max(FAN_SPIN_IDLE, spin) + FAN_SPIN_ACCEL * FAN_COOLDOWN);
}

// Spin decay when not firing this tick; never drops below `idle`.
export function fanSpinDecay(spin, dt, idle = FAN_SPIN_IDLE) {
  return Math.max(idle, spin - FAN_SPIN_DECAY * dt);
}

// Wind-cone test for an object at (x,y,z). `origin` and unit `dir` describe the
// fan's aim. Returns null when the object is outside the cone or beyond FAN_RANGE;
// otherwise { distance, cosine, falloff, dir:[wx,wy,wz], radial:[rx,ry,rz] }.
// The push direction blends the aim direction with the radial direction away
// from the player (so objects are blown back and slightly outwards) and the
// falloff weakens the wind with distance.
export function fanWindHit(origin, dir, x, y, z, range = FAN_RANGE, cosHalf = FAN_CONE_COS) {
  const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const dx = dir[0] / dl, dy = dir[1] / dl, dz = dir[2] / dl;
  const vx = x - origin[0], vy = y - origin[1], vz = z - origin[2];
  const dist = Math.hypot(vx, vy, vz);
  if (dist < 1e-6 || dist > range) return null;
  const cosine = (vx * dx + vy * dy + vz * dz) / dist;
  if (cosine < cosHalf) return null;
  const rx = vx / dist, ry = vy / dist, rz = vz / dist;
  let wx = dx + rx * 0.75, wy = dy + ry * 0.75, wz = dz + rz * 0.75;
  const wl = Math.hypot(wx, wy, wz) || 1;
  wx /= wl; wy /= wl; wz /= wl;
  const falloff = Math.max(0.2, 1 - 0.45 * (dist / range));
  return { distance: dist, cosine, falloff, dir: [wx, wy, wz], radial: [rx, ry, rz] };
}
