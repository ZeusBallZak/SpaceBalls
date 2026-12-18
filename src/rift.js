// Rift weapon: fires a fast rift-bolt that tears a jagged black-and-purple hole
// in the fabric of space (inspired by the purple dimensional rifts of Ratchet
// & Clank: Rift Apart — jagged glowing violet/magenta rims around a pitch-black
// swirling void). If the bolt hits a planet or spaceship, that object is pulled
// into the tear while its size animates smoothly to zero, then it is deleted
// without exploding (no debris, no fireball). A miss still opens a tear where
// the bolt's range ends (or where it hits the floor).

export const RIFT_COLOR = [0.46, 0.1, 0.78]; // deep rift-violet powerup crystal (distinct from every other weapon)
export const RIFT_BOLT_SPEED = 20.0; // m/s fast rift-bolt flight
export const RIFT_BOLT_RADIUS = 0.14; // rift-bolt collision radius
export const RIFT_BOLT_RANGE = 3.6; // metres the bolt travels before tearing open space itself
export const RIFT_BOLT_MAX = 4; // live bolts cap
export const RIFT_SIZE = 1.24; // rift billboard half-size in metres — 2x the original 0.62 (the tear is ~2.2 m tall)
export const RIFT_OPEN_TIME = 0.35; // seconds for the tear to rip open
export const RIFT_HOLD_TIME = 2.2; // seconds the tear stays open
export const RIFT_CLOSE_TIME = 0.6; // seconds for the tear to seal shut
export const RIFT_DURATION = RIFT_OPEN_TIME + RIFT_HOLD_TIME + RIFT_CLOSE_TIME; // 3.15 s
export const RIFT_SUCK_TIME = 0.95; // seconds for a grabbed planet/ship to shrink to zero inside the tear
export const RIFT_RIM_OFFSET = 0.12; // tear floats this far toward the thrower from the impact point

// 0..1 opening amount of the rift tear over its lifetime: snaps open over
// RIFT_OPEN_TIME (ease-out), stays 1 during the hold, seals over RIFT_CLOSE_TIME.
export function riftOpenAmount(age) {
  if (age <= 0) return 0;
  if (age < RIFT_OPEN_TIME) {
    const t = age / RIFT_OPEN_TIME;
    const u = 1 - t;
    return 1 - u * u * u;
  }
  const holdEnd = RIFT_OPEN_TIME + RIFT_HOLD_TIME;
  if (age <= holdEnd) return 1;
  if (age < RIFT_DURATION) {
    const t = (age - holdEnd) / RIFT_CLOSE_TIME;
    const x = t < 0 ? 0 : t > 1 ? 1 : t;
    return 1 - x * x * (3 - 2 * x);
  }
  return 0;
}

// Smooth 0..1 suck-in fraction: the target drifts into the rift and its size
// animates to zero (1 - ease).
export function riftSuckEase(t) {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
}

// Remaining visual size factor (1 → 0) of an object being swallowed at t in [0,1].
export function riftSuckScale(t) {
  return 1 - riftSuckEase(t);
}
