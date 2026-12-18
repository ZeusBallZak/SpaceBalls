// Glitch weapon: fires a fast "corrupted data" dart that hits a planet and
// makes it turn 90 degrees on a random axis (X, Y or Z), then leaves it with a
// persistent glitching video filter (GLITCH_VS/FS): horizontal tearing, RGB
// channel split, corrupt pixel blocks, scanlines, a rolling brightness bar and
// static noise. Purely a visual corruption — no damage, no score, no debris.

export const GLITCH_COLOR = [0.0, 0.95, 0.85]; // electric glitch teal crystal (distinct from every other weapon)
export const GLITCH_BOLT_SPEED = 22.0; // m/s corrupted-data dart
export const GLITCH_BOLT_RADIUS = 0.14; // dart collision radius
export const GLITCH_RANGE = 5.5; // metres before a missed dart fizzles out
export const GLITCH_BOLT_MAX = 6; // live darts cap
export const GLITCH_BOLT_SIZE = 0.2; // billboard half-size of the flying dart
export const GLITCH_TURN_ANGLE = Math.PI / 2; // 90 degrees per hit
export const GLITCH_AXES = ['x', 'y', 'z'];
export const GLITCH_BASE_INTENSITY = 0.7; // persistent video-filter strength
export const GLITCH_BURST_INTENSITY = 0.5; // extra spike right after a hit
export const GLITCH_BURST_DECAY = 0.7; // seconds for the spike to fade

// Video-filter strength: GLITCH_BASE_INTENSITY (persistent) + an initial spike
// of GLITCH_BURST_INTENSITY that decays over GLITCH_BURST_DECAY seconds.
export function glitchIntensityAt(age) {
  const a = age > 0 ? age : 0;
  return GLITCH_BASE_INTENSITY + GLITCH_BURST_INTENSITY * Math.exp(-a / GLITCH_BURST_DECAY);
}

// Applies one Glitch hit to a planet: picks a random axis (X, Y or Z) and a
// random sign, turns the planet 90 degrees around that world axis (accumulated
// in planet.glitchRotX / glitchRotY / glitchRotZ) and starts/refreshes the
// glitching video filter state in planet.glitch.
export function applyGlitchHit(planet, rng) {
  const axis = GLITCH_AXES[Math.floor(rng.next() * GLITCH_AXES.length) % GLITCH_AXES.length];
  const sign = rng.next() < 0.5 ? -1 : 1;
  const turn = sign * GLITCH_TURN_ANGLE;
  if (axis === 'x') planet.glitchRotX = (planet.glitchRotX || 0) + turn;
  else if (axis === 'y') planet.glitchRotY = (planet.glitchRotY || 0) + turn;
  else planet.glitchRotZ = (planet.glitchRotZ || 0) + turn;
  const prev = planet.glitch;
  planet.glitch = {
    seed: prev ? prev.seed : rng.range(0, 100),
    age: 0,
    hits: (prev ? prev.hits : 0) + 1,
    axis,
    sign,
    turn,
  };
  return planet.glitch;
}
