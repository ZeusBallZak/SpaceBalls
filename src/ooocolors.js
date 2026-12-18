// "Ooo the colors" weapon: a harmless 10-second full-screen animated hue
// filter. The hue cycles continuously through every colour (red → orange →
// yellow → green → cyan → blue → violet → red) while a soft spatial spectrum
// and moving rainbow bands wash over the whole view.

export const OOO_COLORS_COLOR = [0.92, 0.56, 0.98]; // prism-orchid powerup crystal (distinct from every other weapon)
export const OOO_COLORS_DURATION = 10.0; // total effect lifetime in seconds
export const OOO_COLORS_FADE_IN = 0.35; // seconds smooth fade-in
export const OOO_COLORS_FADE_OUT = 0.65; // seconds smooth fade-out at the end
export const OOO_COLORS_TOTAL = 10.0; // fade-in + full-strength hold + fade-out = exactly 10 s
export const OOO_COLORS_HUE_RATE = 0.5; // full hue turns per second (one full rainbow every 2 s)
export const OOO_COLORS_MAX_ALPHA = 0.48; // peak filter opacity (0..1): colourful but scene stays visible

function clamp01(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}
function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

// Hue in 0..1 turns at `age` seconds: wraps continuously so the filter cycles
// through all colours (0 = red, 1/6 = yellow, 1/3 = green, 1/2 = cyan,
// 2/3 = blue, 5/6 = magenta, 1 = red).
export function oooColorsHueAt(age) {
  if (!(age > 0)) return 0;
  const turns = age * OOO_COLORS_HUE_RATE;
  return turns - Math.floor(turns);
}

// 0..1 filter strength at `age` seconds: quick smooth fade-in, full strength
// through the middle, smooth fade-out during the final 0.65 s, zero at 10 s.
export function oooColorsIntensityAt(age) {
  if (!(age > 0) || age >= OOO_COLORS_TOTAL) return 0;
  if (age < OOO_COLORS_FADE_IN) return smoothstep(0, OOO_COLORS_FADE_IN, age);
  const holdEnd = OOO_COLORS_TOTAL - OOO_COLORS_FADE_OUT;
  if (age <= holdEnd) return 1;
  return 1 - smoothstep(holdEnd, OOO_COLORS_TOTAL, age);
}
