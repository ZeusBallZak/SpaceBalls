// Sinewavenator weapon constants + pure sine-wave helpers.
//
// Each projectile flies forward along the aim direction while weaving from
// side to side (perpendicular to the aim, along the aim basis' up vector) in a
// classic sine wave:
//
//   lateral(distance) = amplitude × sin(2π · distance / wavelength + phase)
//
// As it travels it leaves a trail of green circles — round additive particle
// point sprites (the circular sprite texture generated procedurally by the
// particle point-sprite shader) — spaced evenly along the sine curve. The
// projectile's head is itself a slightly larger green circle.

export const SINEWAVENATOR_COLOR = [0.1, 0.86, 0.44]; // wave-green crystal (distinct from every other weapon)
export const SINEWAVENATOR_CIRCLE_COLOR = [0.12, 0.95, 0.36]; // green circle sprite texture colour
export const SINEWAVENATOR_AMMO = 12; // trigger pulls per crystal
export const SINEWAVENATOR_COOLDOWN = 0.36; // seconds between shots
export const SINEWAVENATOR_SPEED = 9.0; // forward (aim-axis) speed in m/s
export const SINEWAVENATOR_LIFE = 0.65; // seconds before a missed wave fizzles (5.85 m forward range)
export const SINEWAVENATOR_RANGE = SINEWAVENATOR_SPEED * SINEWAVENATOR_LIFE; // 5.85 m along the aim axis
export const SINEWAVENATOR_RADIUS = 0.14; // generous swept collision radius (weaving bolts still hit)
export const SINEWAVENATOR_DAMAGE = 1; // damage per projectile hit
export const SINEWAVENATOR_AMPLITUDE = 0.28; // ±28 cm sine amplitude perpendicular to the aim
export const SINEWAVENATOR_WAVELENGTH = 1.1; // 1.1 m from crest to crest (≈ 0.91 waves per metre)
export const SINEWAVENATOR_WAVENUMBER = (Math.PI * 2) / SINEWAVENATOR_WAVELENGTH;
export const SINEWAVENATOR_MUZZLE_FORWARD = 0.34; // metres ahead of the player where the wave starts
// The wave plane is shifted sideways (along the aim's right axis) by 22 cm:
// from the player's eye a wave centred exactly on the aim line collapses into a
// straight vertical/diagonal line, while this offset lets the weaving sine curve
// visibly sweep in from the side toward the crosshair as it recedes.
export const SINEWAVENATOR_SIDE_OFFSET = 0.22; // metres along the aim's right axis
export const SINEWAVENATOR_TRAIL_SPACING = 0.085; // metres between green circle sprites along the sine path
export const SINEWAVENATOR_TRAIL_SIZE = 0.06; // world size of each green circle trail sprite
export const SINEWAVENATOR_HEAD_SIZE = 0.095; // bigger, brighter green circle at the projectile head
export const SINEWAVENATOR_TRAIL_LIFE = 0.8; // seconds each green circle lingers

// Lateral sine offset at a forward distance (metres) from the muzzle centre.
export function sinewavenatorOffset(
  distance,
  phase = 0,
  amplitude = SINEWAVENATOR_AMPLITUDE,
  wavelength = SINEWAVENATOR_WAVELENGTH
) {
  return amplitude * Math.sin((Math.PI * 2 * distance) / wavelength + phase);
}

// Lateral velocity component (d/dt of the sine offset) for full wave velocity.
export function sinewavenatorLateralVelocity(
  distance,
  speed,
  phase = 0,
  amplitude = SINEWAVENATOR_AMPLITUDE,
  wavelength = SINEWAVENATOR_WAVELENGTH
) {
  const k = (Math.PI * 2) / wavelength;
  return amplitude * k * speed * Math.cos(k * distance + phase);
}

// World position of the sine-wave path at a forward distance from `origin`.
export function sinewavenatorPoint(
  origin,
  dir,
  up,
  distance,
  phase = 0,
  amplitude = SINEWAVENATOR_AMPLITUDE,
  wavelength = SINEWAVENATOR_WAVELENGTH
) {
  const lateral = sinewavenatorOffset(distance, phase, amplitude, wavelength);
  return [
    origin[0] + dir[0] * distance + up[0] * lateral,
    origin[1] + dir[1] * distance + up[1] * lateral,
    origin[2] + dir[2] * distance + up[2] * lateral,
  ];
}

// Full world velocity of the weaving projectile at a forward distance.
export function sinewavenatorVelocity(
  dir,
  up,
  distance,
  speed,
  phase = 0,
  amplitude = SINEWAVENATOR_AMPLITUDE,
  wavelength = SINEWAVENATOR_WAVELENGTH
) {
  const lateralVel = sinewavenatorLateralVelocity(distance, speed, phase, amplitude, wavelength);
  return [
    dir[0] * speed + up[0] * lateralVel,
    dir[1] * speed + up[1] * lateralVel,
    dir[2] * speed + up[2] * lateralVel,
  ];
}
