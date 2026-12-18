// "Buzz Swarm" weapon: fires a flock of bees at the aimed planet or spaceship.
// The bees fly from the player to the target, then swarm around it stinging;
// while stung the target turns lime green (BUZZ_LIME_VS/FS shell) and after a
// short sting sequence it explodes in a burst of lime-green particles.

import { m4mulChain, m4translation, m4rotX, m4rotY, m4rotZ, m4scale } from './math.js';

export const BUZZ_COLOR = [0.68, 1.0, 0.06]; // lime-green crystal (distinct from every other weapon)
export const BUZZ_LIME_COLOR = [0.55, 1.0, 0.08]; // target tint / burst green
export const BUZZ_LIME_CORE = [0.82, 1.0, 0.35];
export const BUZZ_LIME_PALETTE = [
  [0.55, 1.0, 0.08],
  [0.34, 0.78, 0.04],
  [0.82, 1.0, 0.35],
  [0.2, 0.5, 0.02],
];
export const BUZZ_BEE_COUNT = 24; // bees in one flock
export const BUZZ_FLY_TIME = 0.85; // seconds for the flock to reach the target
export const BUZZ_STING_TIME = 1.7; // seconds of stinging before the target explodes
export const BUZZ_STING_TOTAL = BUZZ_FLY_TIME + BUZZ_STING_TIME;
export const BUZZ_STING_INTERVAL = 0.14; // seconds between sting pulses/sounds
export const BUZZ_LIME_RAMP = 0.45; // seconds for the target to turn fully lime green
export const BUZZ_BEE_SIZE = 0.05; // average bee length in metres
export const BUZZ_BEE_MIN_SIZE = 0.038;
export const BUZZ_BEE_MAX_SIZE = 0.058;
export const BUZZ_SPAWN_SPREAD = 0.24; // metres around the muzzle at launch
export const BUZZ_ORBIT_CLEARANCE = 0.06; // metres of clearance outside the target surface
export const BUZZ_SWARM_MAX = 8; // safety cap on simultaneous swarms

function clamp01(t) {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

// 0..1 progress of the flight phase (linear time used by tests / UI).
export function buzzFlyProgress(age) {
  return clamp01(age / BUZZ_FLY_TIME);
}

// Smoothstep flight easing: bees burst from the muzzle, accelerate toward the
// target and settle into their orbit shell.
export function buzzFlyEase(t) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

// Phase of a swarm at its total `age` (seconds since firing).
export function buzzSwarmPhaseAt(age) {
  if (!(age >= BUZZ_FLY_TIME)) return 'flying';
  if (age < BUZZ_STING_TOTAL) return 'stinging';
  return 'done';
}

// 0..1 lime-green tint intensity while stinging: the target turns lime green
// over the first BUZZ_LIME_RAMP seconds of stings and stays fully lime until
// it explodes.
export function buzzLimeIntensityAt(stingAge) {
  const t = clamp01(stingAge / BUZZ_LIME_RAMP);
  return t * t * (3 - 2 * t);
}

// Creates one flock of bees with random launch offsets around the muzzle and
// random orbit parameters around the target. `sx/sy/sz` are the local spawn
// offsets (perpendicular right/up + slight aim jitter), and lat/lon0/orbitDir/
// orbitSpeed/orbitScale describe how the bee circles the target while stinging.
export function createBuzzBees(rng, count = BUZZ_BEE_COUNT) {
  const bees = [];
  for (let i = 0; i < count; i++) {
    const spawnAngle = rng.range(0, Math.PI * 2);
    const spawnRadius = Math.sqrt(rng.next()) * BUZZ_SPAWN_SPREAD;
    const lat = rng.range(-0.95, 0.95);
    const lon0 = rng.range(0, Math.PI * 2);
    const size = rng.range(BUZZ_BEE_MIN_SIZE, BUZZ_BEE_MAX_SIZE);
    bees.push({
      // launch offsets around the muzzle
      sx: Math.cos(spawnAngle) * spawnRadius,
      sy: Math.sin(spawnAngle) * spawnRadius,
      sz: rng.range(-0.12, 0.12),
      // orbit shell around the target
      lat,
      lon0,
      orbitDir: rng.sign(),
      orbitSpeed: rng.range(4.2, 8.6),
      orbitScale: rng.range(1.03, 1.24),
      lungeFreq: rng.range(7, 13),
      // flight wobble
      wobbleAmp: rng.range(0.025, 0.075),
      wobbleFreq: rng.range(9, 17),
      wobblePhase: rng.range(0, Math.PI * 2),
      size,
      seed: rng.range(0, 10),
      // live transform (filled in by the game each frame)
      startX: 0,
      startY: 0,
      startZ: 0,
      x: 0,
      y: 0,
      z: 0,
      prevX: 0,
      prevY: 0,
      prevZ: 0,
      yaw: 0,
      pitch: 0,
      roll: 0,
      initialized: false,
    });
  }
  return bees;
}

// Position of a bee around the target during the stinging phase, relative to
// the target centre. The bee circles on a spherical shell outside the target
// surface and periodically lunges inward to sting (the six-power pulse).
export function buzzOrbitOffset(bee, stingAge, radius) {
  const lon = bee.lon0 + bee.orbitDir * bee.orbitSpeed * stingAge;
  const latRaw = bee.lat + Math.sin(stingAge * (1.2 + bee.wobbleFreq * 0.06) + bee.wobblePhase) * 0.12;
  const lat = Math.max(-1.15, Math.min(1.15, latRaw));
  const cl = Math.cos(lat);
  const sl = Math.sin(lat);
  const shell = radius * bee.orbitScale + BUZZ_ORBIT_CLEARANCE;
  const pulse = Math.pow(Math.max(0, Math.sin(stingAge * bee.lungeFreq + bee.wobblePhase)), 6);
  const r = shell * (1 - 0.12 * pulse);
  return [cl * Math.cos(lon) * r, sl * r, cl * Math.sin(lon) * r];
}

// Model matrix for one bee: translate, yaw around Y, pitch around X, bank roll
// around Z, then scale. The bee mesh points its head along local +Z.
export function beeModelMatrix(bee) {
  return m4mulChain(
    m4translation(bee.x, bee.y, bee.z),
    m4rotY(bee.yaw || 0),
    m4rotX(bee.pitch || 0),
    m4rotZ(bee.roll || 0),
    m4scale(bee.size || BUZZ_BEE_SIZE)
  );
}
