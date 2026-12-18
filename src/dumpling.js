// "Dumpling" weapon: fires harmless bouncy dumplings that behave exactly like
// Basketballs (same 3 ammo, throw speed, gravity, radius, restitutions, planet
// knockback, ship bounce and lifetime) and, on firing, turns EVERY planet and
// spaceship into a dumpling for DUMPLING_DURATION = 20 seconds — planets and
// spaceships already in play plus any that spawn while the makeover is active.
// Purely cosmetic and harmless: dumplings never damage, destroy or score.

import { shipModelMatrix } from './ships.js';
import { m4mulChain, m4translation, m4rotX, m4rotY, m4rotZ, m4scale } from './math.js';

export const DUMPLING_COLOR = [0.95, 0.72, 0.34]; // golden dough crystal (distinct from every other weapon)
export const DUMPLING_AMMO = 3; // three dumplings per crystal (same as Basketball)
export const DUMPLING_COOLDOWN = 0.5; // same cadence as Basketball
export const DUMPLING_SPEED = 7.5; // m/s throw speed
export const DUMPLING_RADIUS = 0.16; // collision & visual radius
export const DUMPLING_GRAVITY = 6.0; // m/s^2 ball gravity
export const DUMPLING_LIFE = 12.0; // seconds bouncing around before it disappears
export const DUMPLING_DURATION = 20.0; // seconds every planet + spaceship stays a dumpling
export const DUMPLING_SHIP_SCALE = 1.05; // dumpling radius relative to ship.boundR
export const DUMPLING_PROJECTILE_SCALE = 1.0; // dumpling projectile mesh scale (mesh ≈ unit radius)
export const DUMPLING_DOUGH_COLOR = [0.96, 0.87, 0.70]; // pale steamed dough
export const DUMPLING_TOAST_COLOR = [0.84, 0.63, 0.36]; // golden toasted bottom
export const DUMPLING_STEAM_COLOR = [1.0, 0.97, 0.90]; // flour / steam burst on transformation
// Bounce physics — identical to Basketball's (asserted in tests).
export const DUMPLING_PLANET_PUSH = 0.6; // planet knockback speed per m/s impact speed
export const DUMPLING_PLANET_POP = 0.45; // small upward hop when a planet is bumped
export const DUMPLING_FLOOR_RESTITUTION = 0.72; // bounce off the floor
export const DUMPLING_TARGET_RESTITUTION = 0.82; // bounce off planets/ships
export const DUMPLING_WALL_RESTITUTION = 0.7; // bounce off room walls/ceiling

// Per-object dumpling look state (seed varies the dough tint / flour speckles).
export function createDumplingStyle(seed = 0) {
  return { seed: Number.isFinite(seed) ? seed : 0 };
}

// Flying dumpling projectile model matrix: T(x,y,z) · Ry · Rx · Rz · S(radius).
// The dumpling mesh is about one unit in radius, so scaling by the projectile
// radius gives the same 32 cm collision ball as a basketball.
export function dumplingModelMatrix(b) {
  return m4mulChain(
    m4translation(b.x, b.y, b.z),
    m4rotY(b.rotY || 0),
    m4rotX(b.rotX || 0),
    m4rotZ(b.rotZ || 0),
    m4scale((b.radius || DUMPLING_RADIUS) * DUMPLING_PROJECTILE_SCALE)
  );
}

// Spaceship-turned-dumpling model matrix: use the ship's exact flight model
// matrix (position, heading, bank roll, Spin squash, imploder/rift shrink) and
// scale the unit dumpling mesh to the ship's bounding radius.
export function dumplingShipModelMatrix(ship) {
  const m = shipModelMatrix(ship);
  const k = (ship.boundR || 0.32) * DUMPLING_SHIP_SCALE;
  const out = new Float32Array(m);
  for (let c = 0; c < 3; c++) {
    for (let r = 0; r < 3; r++) out[c * 4 + r] *= k;
  }
  return out;
}
