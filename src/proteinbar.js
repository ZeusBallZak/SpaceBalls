// Protein Bar "weapon": not really a weapon — the player eats the bar in three
// visible bites and then the display fades into a blue filter for 10 seconds
// before fading back out.
//
// Pure timing helpers + constants so the sequence can be unit-tested in Node.

export const PROTEIN_BAR_COLOR = [0.5, 0.28, 0.16]; // chocolate-brown powerup crystal
export const PROTEIN_BAR_BITES = 3; // eaten in 3 bites
export const PROTEIN_BAR_BITE_TIMES = [0.3, 0.7, 1.1]; // seconds after trigger: bite 1, 2, 3
export const PROTEIN_BAR_EAT_TIME = 1.55; // bar disappears after the 3rd bite is visible
export const PROTEIN_BAR_CRUMBS_PER_BITE = 6; // crumb particles scattered per bite
export const PROTEIN_CRUMB_COLOR = [0.42, 0.24, 0.12]; // chocolate coating crumbs
export const PROTEIN_CORE_COLOR = [0.9, 0.78, 0.5]; // pale protein core crumbs

// Blue screen filter: fades in, stays at full strength for 10 seconds, fades out.
export const PROTEIN_BLUE_FADE_IN = 0.7; // seconds fade in
export const PROTEIN_BLUE_HOLD = 10.0; // seconds at full blue filter
export const PROTEIN_BLUE_FADE_OUT = 1.4; // seconds fade out
export const PROTEIN_BLUE_TOTAL = PROTEIN_BLUE_FADE_IN + PROTEIN_BLUE_HOLD + PROTEIN_BLUE_FADE_OUT;
export const PROTEIN_BLUE_COLOR = [0.12, 0.34, 1.0]; // cool blue filter colour
export const PROTEIN_BLUE_MAX_ALPHA = 0.62; // peak filter opacity (0..1)

function clamp01(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}
function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

// Number of bite marks shown on the protein bar at `age` seconds after the
// trigger press: 0 (intact) -> 1 -> 2 -> 3 (fully bitten).
export function proteinBarBites(age) {
  let bites = 0;
  for (const t of PROTEIN_BAR_BITE_TIMES) {
    if (age >= t) bites++;
  }
  return Math.min(PROTEIN_BAR_BITES, bites);
}

// Short decaying jolt after each bite (-1..1) used to animate the first-person
// bar jerking up toward the player's mouth as each bite mark appears.
export function proteinBarKick(age) {
  let kick = 0;
  for (const t of PROTEIN_BAR_BITE_TIMES) {
    const u = age - t;
    if (u >= 0 && u < 0.6) kick += Math.exp(-u * 10) * Math.sin(u * 38);
  }
  return kick;
}

// Blue filter strength 0..1 at `age` seconds after the blue effect starts:
// smooth fade-in (0.7 s), 10 s full strength, smooth fade-out (1.4 s), then 0.
export function proteinBlueIntensity(age) {
  if (age <= 0) return 0;
  if (age < PROTEIN_BLUE_FADE_IN) {
    return smoothstep(0, PROTEIN_BLUE_FADE_IN, age);
  }
  const holdEnd = PROTEIN_BLUE_FADE_IN + PROTEIN_BLUE_HOLD;
  if (age <= holdEnd) return 1;
  if (age < PROTEIN_BLUE_TOTAL) {
    return 1 - smoothstep(holdEnd, PROTEIN_BLUE_TOTAL, age);
  }
  return 0;
}
