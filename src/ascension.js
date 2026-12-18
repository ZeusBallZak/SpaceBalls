// Ascension weapon: light beams from above the room's ceiling hover over every
// planet, then lift each planet straight upward — floaty ease-in-out — and they
// vanish in a burst of light once they rise above the ceiling (no explosion,
// no debris). Purely a "rapture": captures still score, nothing is damaged.

export const ASCENSION_COLOR = [0.86, 0.78, 1.0]; // heavenly lavender-white crystal (distinct from every other weapon)
export const ASCENSION_CEILING_HEIGHT = 3.0; // metres above the real floor (the room's ceiling)
export const ASCENSION_EXIT_MARGIN = 0.45; // metres above the ceiling a planet must reach before it vanishes
export const ASCENSION_HOVER_TIME = 0.9; // seconds the light beams hover over the planets before lift-off
export const ASCENSION_RISE_TIME = 2.4; // seconds the planets take to rise from their spot to above the ceiling
export const ASCENSION_DURATION = ASCENSION_HOVER_TIME + ASCENSION_RISE_TIME; // 3.3 s
export const ASCENSION_BEAM_FADE_IN = 0.35; // seconds for the beams to brighten in
export const ASCENSION_BEAM_FADE_OUT = 0.5; // seconds the beams dim over the very end
export const ASCENSION_BEAM_TOP = 1.5; // metres above the ceiling where the light beams meet the sky
export const ASCENSION_BEAM_WIDTH = 2.4; // beam half-width multiplier per metre of planet radius
export const ASCENSION_BEAM_PAD = 0.16; // extra beam half-width in metres

// 0..1 brightness of the light beams over the ascension lifetime: fades in
// over ASCENSION_BEAM_FADE_IN, holds, fades out over the final fade-out.
export function ascensionBeamAlpha(age) {
  if (!(age > 0) || age >= ASCENSION_DURATION) return 0;
  const fadeIn = Math.min(1, age / ASCENSION_BEAM_FADE_IN);
  const fadeOut = Math.min(1, (ASCENSION_DURATION - age) / ASCENSION_BEAM_FADE_OUT);
  return Math.max(0, Math.min(fadeIn, fadeOut));
}

// 0..1 lift-off progress over the whole routine: 0 while the beams hover,
// then linear 0 → 1 across ASCENSION_RISE_TIME.
export function ascensionProgress(age) {
  if (age <= ASCENSION_HOVER_TIME) return 0;
  const t = (age - ASCENSION_HOVER_TIME) / ASCENSION_RISE_TIME;
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

// Floaty smoothstep ease-in-out for the ascent: gentle lift-off, steady glide,
// gentle settle above the ceiling (exactly 0 at 0, 1 at 1).
export function ascensionRiseEase(u) {
  const x = u < 0 ? 0 : u > 1 ? 1 : u;
  return x * x * (3 - 2 * x);
}

// Planet height at time `age`: stays at startY during the hover, then rises
// smoothly to exitY above the ceiling.
export function ascensionPlanetY(age, startY, exitY) {
  return startY + (exitY - startY) * ascensionRiseEase(ascensionProgress(age));
}
