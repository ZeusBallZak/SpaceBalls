// Roodooken weapon: a Street-Fighter-style energy fireball. It is a bright
// white 20 cm ball wrapped in a larger transparent electric-blue animated
// energy sphere. On hitting a planet it shoves that planet exactly 50 cm away
// from the player (smoothly over a fraction of a second) and deals
// ROODOUKEN_DAMAGE = 1 damage — three hits (ROODOUKEN_HITS_TO_EXPLODE, matching
// the planet's 3 HP and the 3-ammo crystal) explode the planet.

export const ROODOUKEN_COLOR = [0.15, 0.55, 1.0]; // electric-blue powerup crystal (distinct from every other weapon)
export const ROODOUKEN_CORE_RADIUS = 0.1; // white core ball radius -> 20 cm diameter
export const ROODOUKEN_AURA_RADIUS = 0.21; // transparent electric-blue sphere around the white ball
export const ROODOUKEN_AURA_COLOR = [0.16, 0.58, 1.0]; // electric blue aura
export const ROODOUKEN_SPEED = 8.5; // m/s straight fireball flight
export const ROODOUKEN_RADIUS = 0.18; // swept collision radius
export const ROODOUKEN_LIFE = 3.0; // seconds before the fireball fizzles out
export const ROODOUKEN_SPIN_RATE = 5.0; // rad/s spin of the core/aura mesh (texture is also time-animated)
export const ROODOUKEN_PUSH_DISTANCE = 0.5; // exactly 50 cm away from the player per hit
export const ROODOUKEN_PUSH_TIME = 0.28; // seconds for the smooth ease-out shove
export const ROODOUKEN_DAMAGE = 1; // each hit deals 1 damage (3 hits = full 3 HP -> planet explodes)
export const ROODOUKEN_HITS_TO_EXPLODE = 3; // fresh planet (PLANET_HP = 3) explodes on the 3rd hit
export const ROODOUKEN_MAX = 8; // live fireballs cap

// Smooth ease-out displacement fraction (0..1) of a Roodooken shove at t in [0,1].
export function roodookenPushEase(t) {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  const u = 1 - x;
  return 1 - u * u * u;
}
