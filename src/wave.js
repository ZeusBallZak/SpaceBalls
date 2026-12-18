// Annihilator "spacetime ripple" shock wave.
//
// A spherical wave front expands from the player's position at WAVE_SPEED.
// The renderer draws translucent fresnel shells on the wave front and makes
// every star ride an outward-travelling sine wave:
//
//     y(t) = origin.y + A(t) * sin(k * r - omega * t)
//
// where r is the star's distance from the player, k = 2*pi / wavelength and
// omega = 2*pi / period. Crests move outward at omega / k = 1.5 m/s (the same
// speed as the 3D wave shell) so the stars look like concentric sine waves
// rolling through the room. The amplitude envelope ramps in over 0.3 s, holds
// full strength for WAVE_STAR_MIN_DURATION = 3 seconds (from 0.3 s to 3.3 s
// after the annihilator is fired) and then eases smoothly to zero by the end
// of the wave's 9 s life.
//
// Pure math/state helpers so the behaviour can be unit-tested in Node.

// The ripple animation is 5x slower than the original tuning: the front
// expands at 1.5 m/s instead of 7.5 m/s and the whole wave lives 9 s instead of
// 1.8 s.
export const WAVE_SLOWDOWN = 5;
export const WAVE_LIFE = 9.0; // seconds the ripple stays alive (was 1.8 s)
export const WAVE_SPEED = 1.5; // metres per second (was 7.5 m/s)
export const WAVE_MAX_RADIUS = 7.5; // metres
export const WAVE_WIDTH = 1.15; // metres: ripple thickness of the 3D wave shell
export const WAVE_AMP = 0.11; // metres: peak star lift / dip (halved from 0.22 for a subtler ripple)

// Star sine-wave parameters.
export const WAVE_SINE_WAVELENGTH = 2.4; // metres between crests
export const WAVE_SINE_PERIOD = 1.6; // seconds per up/down cycle at a fixed star
export const WAVE_SINE_K = (2 * Math.PI) / WAVE_SINE_WAVELENGTH;
export const WAVE_SINE_OMEGA = (2 * Math.PI) / WAVE_SINE_PERIOD;
// omega / k = wavelength / period = 1.5 m/s = WAVE_SPEED (crests follow the shell)
export const WAVE_STAR_ATTACK = 0.3; // seconds fade-in
export const WAVE_STAR_MIN_DURATION = 3.0; // full-strength sine motion lasts 3 s (was 4 s)
export const WAVE_STAR_HOLD_END = WAVE_STAR_ATTACK + WAVE_STAR_MIN_DURATION; // 3.3 s: full amplitude 0.3 -> 3.3 s (3.0 s)

function smoothstep(a, b, x) {
  let t = (x - a) / (b - a);
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return t * t * (3 - 2 * t);
}

export function createWave(origin) {
  return {
    x: origin[0],
    y: origin[1],
    z: origin[2],
    age: 0,
    life: WAVE_LIFE,
    speed: WAVE_SPEED,
    maxRadius: WAVE_MAX_RADIUS,
    width: WAVE_WIDTH,
    amp: WAVE_AMP,
  };
}

export function waveRadius(wave) {
  return Math.min(wave.maxRadius, wave.speed * Math.max(0, wave.age));
}

// Star oscillation amplitude envelope: ramps in over WAVE_STAR_ATTACK, stays
// at full strength for 3 s until WAVE_STAR_HOLD_END (3.3 s) and then eases
// smoothly to 0 by the end of the wave's 9 s life (the stars stop moving when
// the wave expires).
export function waveStarEnvelope(wave) {
  if (!wave) return 0;
  const t = wave.age;
  const attack = smoothstep(0, WAVE_STAR_ATTACK, t);
  const release = 1 - smoothstep(WAVE_STAR_HOLD_END, wave.life, t);
  return attack * release;
}

// Opacity of the translucent 3D wave shell (quick fade-in, eased fade-out).
export function waveShellOpacity(wave) {
  if (!wave) return 0;
  const a = wave.age;
  if (a <= 0 || a >= wave.life) return 0;
  const attack = Math.min(1, a / 0.07);
  const k = 1 - a / wave.life;
  return attack * Math.pow(k, 1.6);
}

// Vertical displacement (metres) of a star at (x, y, z): a smooth sine wave
// travelling outward from the annihilator origin.
//   offset = A * envelope(age) * sin(k * r - omega * age)
// Mirrored exactly by the GLSL in STAR_VS / GLOW_VS (uWaveAmp already includes
// the envelope, uWaveK = k, uWavePhase = omega * age).
export function waveStarOffset(wave, x, y, z) {
  if (!wave) return 0;
  const env = waveStarEnvelope(wave);
  if (env <= 0) return 0;
  const r = Math.hypot(x - wave.x, y - wave.y, z - wave.z);
  return wave.amp * env * Math.sin(WAVE_SINE_K * r - WAVE_SINE_OMEGA * wave.age);
}
