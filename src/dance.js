// Dance weapon: a harmless party "weapon". Firing it plays a little synth drum
// & bass melody and makes every planet in the room bounce up and down to the
// beat (with a playful side-to-side rock) for DANCE_DURATION seconds. Purely
// visual — no damage, knockback, score or debris.

export const DANCE_COLOR = [0.98, 0.1, 0.86]; // club-magenta powerup crystal (distinct from every other weapon)
export const DANCE_BPM = 174; // drum & bass tempo (beats per minute)
export const DANCE_BEAT = 60 / DANCE_BPM; // seconds per beat (~0.3448 s)
export const DANCE_DURATION = 8.0; // seconds the planets keep dancing
export const DANCE_FADE_IN = 0.6; // seconds for the dance to ramp up to full bounce
export const DANCE_FADE_OUT = 1.2; // seconds for the bounce to settle back down at the end
export const DANCE_HOP_HEIGHT = 0.16; // metres a planet with amplitude 1 rises at the top of each hop
export const DANCE_SWAY = 0.16; // radians of rocking roll per beat (amplitude 1)

// 0..1 dance strength over the 8 s routine: ramps in over DANCE_FADE_IN, holds
// at 1, then eases back to 0 over the final DANCE_FADE_OUT seconds.
export function danceIntensityAt(age) {
  if (!(age > 0) || age >= DANCE_DURATION) return 0;
  const fadeIn = Math.min(1, age / DANCE_FADE_IN);
  const fadeOut = Math.min(1, (DANCE_DURATION - age) / DANCE_FADE_OUT);
  return Math.max(0, Math.min(fadeIn, fadeOut));
}

// Position inside the current beat as a phase in [0, 1): 0 right on the beat.
export function danceBeatPhase(age, beat = DANCE_BEAT) {
  const b = age / beat;
  return b - Math.floor(b);
}

// Parabolic hop 0..1..0 over one beat: 0 on the beat (launch/landing) and 1 at
// the top of the bounce half-way between beats (4·p·(1 − p)).
export function danceHop(phase) {
  const p = phase < 0 ? 0 : phase > 1 ? 1 : phase;
  return 4 * p * (1 - p);
}

// Upward hop offset (metres) for a planet with amplitude `amp` at time `age`.
export function danceHopOffset(age, amp = 1, beat = DANCE_BEAT) {
  return danceHop(danceBeatPhase(age, beat)) * DANCE_HOP_HEIGHT * amp * danceIntensityAt(age);
}

// Rocking roll angle (radians): leans one way on the way up and the other way
// on the way down (sin(2π·phase)), scaled by the planet's tilt and intensity.
export function danceRollAngle(age, tilt = DANCE_SWAY, beat = DANCE_BEAT) {
  return Math.sin(danceBeatPhase(age, beat) * Math.PI * 2) * tilt * danceIntensityAt(age);
}
