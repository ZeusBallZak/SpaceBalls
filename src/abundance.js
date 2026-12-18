// "Abundance" weapon: a 5-second golden coin shower. Gold coins with
// environment-map reflections drop from above the room, bounce off the floor,
// pile up under gravity and collide with each other and with planets.

import { m4mulChain, m4translation, m4rotX, m4rotY, m4rotZ, m4scale } from './math.js';

export const ABUNDANCE_COLOR = [1.0, 0.72, 0.12]; // gold crystal (distinct from every other weapon)
export const ABUNDANCE_DURATION = 5.0; // seconds of coins falling from the sky
export const ABUNDANCE_LINGER = 4.0; // extra seconds the pile stays before fading away
export const ABUNDANCE_TOTAL = ABUNDANCE_DURATION + ABUNDANCE_LINGER; // 9.0 s
export const ABUNDANCE_FADE_TIME = 1.0; // fade-out duration at the end
export const ABUNDANCE_SPAWN_RATE = 22; // coins per second (≈110 over 5 s)
export const ABUNDANCE_MAX_COINS = 120; // hard cap on live coins in one shower
export const ABUNDANCE_SKY_HEIGHT = 3.0; // spawn height above the real floor
export const ABUNDANCE_SKY_JITTER = 0.45; // random extra height per coin
export const ABUNDANCE_AREA_HALF_X = 2.4; // room footprint the coins fall over
export const ABUNDANCE_AREA_MIN_Z = -3.6;
export const ABUNDANCE_AREA_MAX_Z = 2.2;
export const ABUNDANCE_COIN_RADIUS = 0.065; // visual coin radius in metres
export const ABUNDANCE_COIN_THICKNESS = 0.22; // local thickness as a fraction of radius
export const ABUNDANCE_COIN_HALF_THICKNESS = ABUNDANCE_COIN_RADIUS * ABUNDANCE_COIN_THICKNESS * 0.5; // ~0.0072 m
export const ABUNDANCE_COIN_COLLIDER = 0.045; // sphere collider radius (coin/coin + coin/planet)
export const ABUNDANCE_GRAVITY = 4.2; // m/s²
export const ABUNDANCE_FLOOR_RESTITUTION = 0.42;
export const ABUNDANCE_WALL_RESTITUTION = 0.35;
export const ABUNDANCE_PLANET_RESTITUTION = 0.58; // bounce off planets
export const ABUNDANCE_COIN_RESTITUTION = 0.16; // gentle coin-on-coin bounce so piles settle
export const ABUNDANCE_WALL_MIN_X = -2.9;
export const ABUNDANCE_WALL_MAX_X = 2.9;
export const ABUNDANCE_WALL_MIN_Z = -4.1;
export const ABUNDANCE_WALL_MAX_Z = 2.7;
export const ABUNDANCE_MAX_STEP = 1 / 120; // physics substep size
export const ABUNDANCE_MAX_SUBSTEPS = 4;

export function abundanceAlphaAt(age) {
  if (!(age > ABUNDANCE_TOTAL - ABUNDANCE_FADE_TIME)) return 1;
  if (age >= ABUNDANCE_TOTAL) return 0;
  return Math.max(0, Math.min(1, (ABUNDANCE_TOTAL - age) / ABUNDANCE_FADE_TIME));
}

export function abundanceIntensityAt(age) {
  // 1 during the 5 s shower, easing down through 0 during the linger? Kept for
  // clarity: coins themselves use abundanceAlphaAt; spawn gate uses DURATION.
  return age < ABUNDANCE_DURATION ? 1 : 0;
}

// One falling/tumbling gold coin.
export function createAbundanceCoin(rng, floorY = 0) {
  const radius = ABUNDANCE_COIN_RADIUS;
  return {
    x: rng.range(-ABUNDANCE_AREA_HALF_X, ABUNDANCE_AREA_HALF_X),
    y: floorY + ABUNDANCE_SKY_HEIGHT + rng.range(0, ABUNDANCE_SKY_JITTER),
    z: rng.range(ABUNDANCE_AREA_MIN_Z, ABUNDANCE_AREA_MAX_Z),
    vx: rng.range(-0.22, 0.22),
    vy: rng.range(-0.5, -0.1),
    vz: rng.range(-0.22, 0.22),
    rx: rng.range(0, Math.PI * 2),
    ry: rng.range(0, Math.PI * 2),
    rz: rng.range(0, Math.PI * 2),
    wx: rng.range(-9, 9),
    wy: rng.range(-6, 6),
    wz: rng.range(-9, 9),
    radius,
    halfThickness: radius * ABUNDANCE_COIN_THICKNESS * 0.5,
    colliderR: ABUNDANCE_COIN_COLLIDER,
    seed: rng.range(0, 10),
    age: 0,
    rest: 0,
  };
}

// Model matrix for one coin: T · Ry · Rx · Rz · S(radius). The coin mesh is a
// unit-radius coin lying in the local XZ plane with its thin axis along Y.
export function abundanceCoinModelMatrix(c) {
  return m4mulChain(
    m4translation(c.x, c.y, c.z),
    m4rotY(c.ry || 0),
    m4rotX(c.rx || 0),
    m4rotZ(c.rz || 0),
    m4scale(c.radius || ABUNDANCE_COIN_RADIUS)
  );
}
