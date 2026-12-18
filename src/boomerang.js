// Boomerang weapon: a painted wooden returning boomerang. It is thrown along
// the aim direction, curves out to the right in a wide loop, turns back on the
// far side of the loop and returns to the thrower where it is caught. It spins
// fast the whole way and can strike planets / spaceships on both the outbound
// and return legs (each target at most once per throw).
//
// The flight path is a pure function of normalised flight time t in [0, 1]:
//   forward = range * sin(pi * t)              (out to `range` at t = 0.5, back to 0 at t = 1)
//   lateral = range * curveRatio * sin(2*pi*t) (right at t = 0.25, 0 at t = 0.5, left at t = 0.75)
//   lift    = hop * sin(pi * t)                (gentle upward arc at mid-flight)
// Seen from above this traces a broad returning-boomerang loop that ends back
// at the thrower.

export const BOOMERANG_COLOR = [0.08, 0.68, 0.72]; // turquoise painted-wood powerup crystal (distinct from every other weapon)
export const BOOMERANG_RANGE = 2.4; // metres travelled forward at the far point of the loop
export const BOOMERANG_CURVE_RATIO = 0.55; // lateral loop half-width as a fraction of range
export const BOOMERANG_FLIGHT_TIME = 2.2; // seconds for the complete out-and-back loop
export const BOOMERANG_HOP = 0.06; // metres of upward arc at mid-flight
export const BOOMERANG_RADIUS = 0.16; // swept collision radius
export const BOOMERANG_SPIN_RATE = 16.0; // rad/s fast spin around the boomerang's vertical axis
export const BOOMERANG_DAMAGE = 1; // damage dealt to each planet hit (max once per target per throw)
export const BOOMERANG_MAX = 8; // live boomerangs cap

// Offsets from the throw origin (in metres) at normalised flight time t.
// `forward` is along the aim direction, `lateral` to the right of the aim
// (positive = right / clockwise loop) and `lift` perpendicular to the aim.
export function boomerangOffset(t, range = BOOMERANG_RANGE, hop = BOOMERANG_HOP) {
  const tt = Math.max(0, Math.min(1, t));
  const curve = range * BOOMERANG_CURVE_RATIO;
  return {
    forward: range * Math.sin(Math.PI * tt),
    lateral: curve * Math.sin(2 * Math.PI * tt),
    lift: hop * Math.sin(Math.PI * tt),
  };
}

// Unit velocity direction along the loop at normalised flight time t (used to
// launch debris / explosions on impact).
export function boomerangVelocityDir(t, range = BOOMERANG_RANGE) {
  const tt = Math.max(0, Math.min(1, t));
  const curve = range * BOOMERANG_CURVE_RATIO;
  const dF = range * Math.PI * Math.cos(Math.PI * tt);
  const dS = curve * 2 * Math.PI * Math.cos(2 * Math.PI * tt);
  const dL = BOOMERANG_HOP * Math.PI * Math.cos(Math.PI * tt);
  const l = Math.hypot(dF, dS, dL) || 1;
  return { forward: dF / l, lateral: dS / l, lift: dL / l };
}

// Clamp t to [0, 1] (flight progress).
export function boomerangProgress(age, flightTime = BOOMERANG_FLIGHT_TIME) {
  if (!(flightTime > 0)) return 1;
  return Math.max(0, Math.min(1, age / flightTime));
}
