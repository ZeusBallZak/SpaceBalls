// "Charlie" weapon: spawns Charlie, a stocky English bulldog, on the real floor
// in front of the player. Charlie CHASES the nearest planet across the floor
// (turning to face it as he trots after it), BARKS at it when close enough
// (double "woof-woof!" barks aimed at the planet), and the planets SHAKE with
// fear and RUN AWAY from him: every planet within CHARLIE_SCARE_RADIUS drifts
// away at the baseline scare speed, and every planet that hears a bark gets
// charlieFear = 1 — it trembles (charlieShakeOffset drives the rendered shake)
// and runs away much faster until its fear decays. He fades in, hangs around
// for CHARLIE_DURATION seconds, then fades out and disappears. Completely
// harmless: no damage, score, debris or explosions.

import { m4mulChain, m4translation, m4rotY, m4scale } from './math.js';

export const CHARLIE_COLOR = [0.78, 0.56, 0.38]; // bulldog fawn/brindle crystal (distinct from every other weapon)
export const CHARLIE_AMMO = 1; // one Charlie spawn per crystal
export const CHARLIE_COOLDOWN = 2.0; // seconds between Charlie spawns
export const CHARLIE_DURATION = 20.0; // seconds Charlie stays in the room
export const CHARLIE_FADE_IN = 0.25; // seconds fade-in when spawned
export const CHARLIE_FADE_OUT = 1.2; // seconds fade-out before he leaves
export const CHARLIE_SPAWN_DISTANCE = 1.25; // metres in front of the player (on the real floor)
export const CHARLIE_SCALE = 0.45; // model scale (≈ 50 cm tall, 60 cm long bulldog)
export const CHARLIE_CHASE_SPEED = 0.48; // m/s Charlie trots after the nearest planet
export const CHARLIE_TURN_RATE = 7.0; // rad/s how fast he swings round to face his target
export const CHARLIE_STOP_DISTANCE = 0.55; // metres: he stops just short of a planet to bark in its face
export const CHARLIE_BARK_RANGE = 2.6; // metres: he barks at the planet once it is this close
export const CHARLIE_BARK_INTERVAL = 1.6; // seconds between barks at the planets
export const CHARLIE_FIRST_BARK = 0.3; // seconds after spawning until the first bark (once a planet is in range)
export const CHARLIE_BARK_PULSE = 0.36; // seconds the mouth stays open after a bark
export const CHARLIE_SCARE_RADIUS = 3.2; // metres: planets closer than this are scared away / hear barks
export const CHARLIE_SCARE_SPEED = 0.22; // m/s baseline drift away from Charlie (before fear)
export const CHARLIE_FEAR_RUN_SPEED = 0.62; // m/s panicked running speed right after a bark (charlieFear = 1)
export const CHARLIE_FEAR_DURATION = 2.0; // seconds for charlieFear 1 → 0 (shaking + panicked run fade out)
export const CHARLIE_SCARE_FALLOFF = 0.35; // speed falls by up to 35% toward the radius edge
export const CHARLIE_SHAKE_POS = 0.035; // metres planet position trembles at full fear
export const CHARLIE_SHAKE_TILT = 0.18; // radians planet rolls trembling at full fear
export const CHARLIE_ROOM_X = [-2.8, 2.8]; // planets/Charlie stay inside the room bounds
export const CHARLIE_ROOM_Z = [-4.0, 2.5];
export const CHARLIE_MAX_ACTIVE = 3; // safety cap on simultaneous Charlies
export const CHARLIE_MOUTH_LOCAL = [0, 0.68, 0.76]; // local mouth/tongue position (paws at y = 0)
export const CHARLIE_JAW_DROP = 0.12; // local y drop of the lower jaw at full bark

function clamp01(x) {
  if (!(x > 0)) return 0;
  if (x > 1) return 1;
  return x;
}

// Fraction of full scare speed at a given horizontal distance from Charlie.
export function charlieScareFactor(distance, radius = CHARLIE_SCARE_RADIUS, falloff = CHARLIE_SCARE_FALLOFF) {
  if (!(distance >= 0) || distance >= radius) return 0;
  return 1 - falloff * (distance / radius);
}

// Horizontal run-away speed (m/s) at a distance from Charlie for a given fear
// level (0 = baseline scare drift, 1 = panicked run after hearing a bark).
export function charlieFearSpeed(
  fear,
  distance,
  radius = CHARLIE_SCARE_RADIUS,
  falloff = CHARLIE_SCARE_FALLOFF,
  scareSpeed = CHARLIE_SCARE_SPEED,
  fearRunSpeed = CHARLIE_FEAR_RUN_SPEED
) {
  const f = clamp01(fear);
  const factor = charlieScareFactor(distance, radius, falloff);
  if (factor <= 0) return 0;
  return (scareSpeed + (fearRunSpeed - scareSpeed) * f) * factor;
}

// Charlie's fear decays linearly from 1 → 0 over CHARLIE_FEAR_DURATION s.
export function charlieFearAfter(fear, dt, duration = CHARLIE_FEAR_DURATION) {
  if (!(duration > 0)) return 0;
  return clamp01(clamp01(fear) - (dt > 0 ? dt : 0) / duration);
}

// Turn `current` yaw toward `target` yaw by at most `maxStep` radians (shortest
// angular path, wrapped to [-π, π]).
export function charlieTurnToward(current, target, maxStep) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (!(maxStep > 0) || Math.abs(diff) <= maxStep) return target;
  const next = current + Math.sign(diff) * maxStep;
  return Math.atan2(Math.sin(next), Math.cos(next));
}

// Planet trembling from fear (0..1): deterministic high-frequency offsets for
// the rendered planet position (x/y/z, metres) and roll (radians). Zero when
// fearless; amplitude scales with fear.
export function charlieShakeOffset(fear, time, seed = 0) {
  const f = clamp01(Number.isFinite(fear) ? fear : 0);
  if (f <= 0) return { x: 0, y: 0, z: 0, roll: 0 };
  const t = Number.isFinite(time) ? time : 0;
  const s = Number.isFinite(seed) ? seed : 0;
  return {
    x: Math.sin(t * 61 + s * 3.1) * CHARLIE_SHAKE_POS * f,
    y: Math.sin(t * 73 + s * 1.7) * CHARLIE_SHAKE_POS * 0.6 * f,
    z: Math.cos(t * 67 + s * 2.3) * CHARLIE_SHAKE_POS * f,
    roll: Math.sin(t * 57 + s * 0.9) * CHARLIE_SHAKE_TILT * f,
  };
}

// Charlie's alpha: fades in over fadeIn, holds at 1, fades out over fadeOut.
export function charlieAlphaAt(age, duration = CHARLIE_DURATION, fadeIn = CHARLIE_FADE_IN, fadeOut = CHARLIE_FADE_OUT) {
  if (!(age >= 0) || age >= duration) return 0;
  const a = Math.min(1, age / fadeIn);
  const b = Math.min(1, (duration - age) / fadeOut);
  return Math.max(0, Math.min(1, Math.min(a, b)));
}

// How far Charlie's mouth is open (0..1) for a remaining bark-pulse timer.
export function charlieBarkOpenAt(barkPulse, pulse = CHARLIE_BARK_PULSE) {
  if (!(barkPulse > 0) || !(pulse > 0)) return 0;
  return Math.max(0, Math.min(1, barkPulse / pulse));
}

// Model matrix for Charlie: T(x,y,z) · Ry(yaw) · S(scale). The bulldog mesh
// faces local +Z with its paws on local y = 0.
export function charlieModelMatrix(c) {
  return m4mulChain(
    m4translation(c.x, c.y, c.z),
    m4rotY(c.yaw || 0),
    m4scale(c.scale || CHARLIE_SCALE)
  );
}

// World position of Charlie's mouth (where the bark puffs come from).
export function charlieMouthPosition(c) {
  const s = c.scale || CHARLIE_SCALE;
  const yaw = c.yaw || 0;
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const lx = CHARLIE_MOUTH_LOCAL[0], ly = CHARLIE_MOUTH_LOCAL[1], lz = CHARLIE_MOUTH_LOCAL[2];
  return [
    c.x + (lx * cs + lz * sn) * s,
    c.y + (ly - (c.barkOpen || 0) * CHARLIE_JAW_DROP) * s,
    c.z + (-lx * sn + lz * cs) * s,
  ];
}
