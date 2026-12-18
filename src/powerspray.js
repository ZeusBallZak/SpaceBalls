// Power Spray weapon constants + helpers.
//
// A high-pressure water spray gun: each held spray tick shoots three fast
// water droplets in a tight cone. Wherever the water lands it washes the
// object's texture clean — planet.clean and ship.clean climb from 0 (grubby:
// stripes / rust) to 1 (spotless): planets lose all stripes, bands, spots and
// patterns, spaceships lose every trace of rust, grime, chips and scratches.
// Airbrush paint and cosmetic makeovers (Kitty / Disco / Glitch) get washed off
// too. Completely harmless: zero damage, score, debris or explosions.

export const POWER_SPRAY_COLOR = [0.16, 0.68, 0.9]; // pressure-wash blue crystal (distinct from every other weapon)
export const POWER_SPRAY_WATER_COLOR = [0.55, 0.85, 1.0]; // water droplet colour
export const POWER_SPRAY_SPLASH_COLOR = [0.78, 0.95, 1.0]; // clean-water splash colour
export const POWER_SPRAY_AMMO = 100; // spray ticks (~6 s held at 0.06 s)
export const POWER_SPRAY_COOLDOWN = 0.06; // seconds between spray ticks
export const POWER_SPRAY_DROPLETS = 3; // water droplets per tick
export const POWER_SPRAY_SPREAD = 0.09; // radians, cone half-angle
export const POWER_SPRAY_SPEED = 12.0; // m/s high-pressure jet speed
export const POWER_SPRAY_LIFE = 0.4; // seconds a droplet flies
export const POWER_SPRAY_RADIUS = 0.1; // droplet collision radius
export const POWER_SPRAY_DRAG = 1.4; // 1/s exponential slowdown of the spray
export const POWER_SPRAY_GRAVITY = 0.9; // m/s² light downward pull on droplets
export const POWER_SPRAY_CLEAN_PER_HIT = 0.12; // clean 0..1 gained per droplet hit (9 hits = spotless)
export const POWER_SPRAY_PAINT_REMOVED = 0.25; // airbrush paint washed off per hit
export const POWER_SPRAY_MIST_PARTICLES = 4; // fine water mist puffs per tick

// Clean value after `hits` droplet hits, clamped to 0..1.
export function powerSprayCleanAfter(clean, hits = 1, perHit = POWER_SPRAY_CLEAN_PER_HIT) {
  return Math.max(0, Math.min(1, (Number(clean) || 0) + hits * perHit));
}

// Airbrush paint left after `hits` droplet hits (0..1), clamped to 0..1.
export function powerSprayPaintAfter(paint, hits = 1, perHit = POWER_SPRAY_PAINT_REMOVED) {
  return Math.max(0, Math.min(1, (Number(paint) || 0) - hits * perHit));
}
