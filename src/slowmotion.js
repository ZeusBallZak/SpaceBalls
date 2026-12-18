// "Slow Motion" weapon: a harmless time-dilation field. Firing it sets the
// global simulation `timeScale` variable to 0.1 (10x slower time) for
// SLOW_MOTION_DURATION = 20 seconds of real time; the world (planets, ships,
// projectiles, particles, weapon effects and animations) advances at 0.1x
// while the 20-second timer itself counts real seconds. When it ends the
// time scale returns to 1.

export const SLOW_MOTION_COLOR = [0.12, 0.62, 0.52]; // clockwork-teal powerup crystal (distinct from every other weapon)
export const SLOW_MOTION_DURATION = 20.0; // seconds of slowed time, measured in real seconds
export const SLOW_MOTION_FACTOR = 10; // time runs 10x slower
export const SLOW_MOTION_SCALE = 1 / SLOW_MOTION_FACTOR; // timeScale variable value: 0.1

// Time scale at `age` seconds after firing: SLOW_MOTION_SCALE while age is in
// [0, duration), otherwise normal time (1).
export function slowMotionTimeScaleAt(age, duration = SLOW_MOTION_DURATION, scale = SLOW_MOTION_SCALE) {
  return age >= 0 && age < duration ? scale : 1;
}
