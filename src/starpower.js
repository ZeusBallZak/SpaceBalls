// Star Power weapon constants + helpers.
//
// Fires an 80 cm diameter Sun (STAR_POWER_DIAMETER = 0.8 m, radius 0.4 m) that
// sails forward and makes whatever it collides with explode instantly. There
// are three kinds of Suns — yellow, green and red — cycled in that order on
// successive trigger pulls (3 ammo per crystal = one Yellow Sun, one Green Sun
// and one Red Sun).

export const STAR_POWER_COLOR = [1.0, 0.8, 0.42]; // solar-amber crystal (distinct from every other weapon)
export const STAR_POWER_AMMO = 3; // one Yellow, one Green, one Red Sun per crystal
export const STAR_POWER_COOLDOWN = 0.95; // seconds between Sun launches
export const STAR_POWER_DIAMETER = 0.8; // 80 cm sun diameter
export const STAR_POWER_RADIUS = STAR_POWER_DIAMETER / 2; // 0.4 m radius (80 cm diameter)
export const STAR_POWER_SPEED = 8.0; // m/s straight-line flight
export const STAR_POWER_LIFE = 1.1; // seconds before an unused Sun fizzles out (8.8 m range)
export const STAR_POWER_RANGE = STAR_POWER_SPEED * STAR_POWER_LIFE; // 8.8 m
export const STAR_POWER_MUZZLE_FORWARD = 0.55; // spawn distance ahead of the player (radius 0.4 m clears the camera)
export const STAR_POWER_ROT_SPEED = 0.9; // rad/s slow rotation so the sun surface churns visibly

// The three Sun types: yellow, green and red.
export const STAR_POWER_SUNS = [
  {
    id: 'yellow',
    name: 'Yellow Sun',
    color: [1.0, 0.84, 0.18], // yellow photosphere
    core: [1.0, 0.98, 0.8], // white-gold hot core
    glow: [1.0, 0.62, 0.12], // golden corona
  },
  {
    id: 'green',
    name: 'Green Sun',
    color: [0.36, 1.0, 0.3], // green photosphere
    core: [0.88, 1.0, 0.8], // pale green-white core
    glow: [0.12, 0.86, 0.28], // emerald corona
  },
  {
    id: 'red',
    name: 'Red Sun',
    color: [1.0, 0.28, 0.16], // red photosphere
    core: [1.0, 0.86, 0.7], // white-hot orange core
    glow: [0.95, 0.12, 0.08], // crimson corona
  },
];
export const STAR_POWER_SUN_COUNT = STAR_POWER_SUNS.length; // 3

// Sun type for a shot index (wraps around 0..2): 0 Yellow, 1 Green, 2 Red.
export function starPowerSunForIndex(index) {
  const n = STAR_POWER_SUNS.length;
  return STAR_POWER_SUNS[((Math.trunc(index) % n) + n) % n];
}

// Next shot index: 0 → 1 → 2 → 0 (Yellow → Green → Red → Yellow).
export function nextStarPowerSunIndex(index) {
  const n = STAR_POWER_SUNS.length;
  return (((Math.trunc(index) + 1) % n) + n) % n;
}
