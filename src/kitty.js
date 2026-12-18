// Kitty "weapon": not really a weapon — a harmless magical makeover. Firing it
// turns every planet (and any planet spawned during the makeover) into a
// differently coloured mirror-metallic anime-cat-head planet. Each planet gets
// the next colour from KITTY_COLORS so all planets in play look different.
// The makeover lasts KITTY_DURATION = 20 seconds, after which planets return to
// normal; firing again before then restarts the 20 s timer. The shader's
// cat-head pattern tiles 3x less than the original 4 x 2 grid, so each cat
// face is 3x larger.
//
// Pure constants + tiny helpers so the rules can be unit-tested in Node.

export const KITTY_COLOR = [1.0, 0.52, 0.82]; // bubblegum pink powerup crystal (distinct from every other weapon)
export const KITTY_DURATION = 20.0; // total lifetime of the kitty makeover in seconds
export const KITTY_TILE_REDUCTION = 3; // cat-head tiles repeat 3x less often than the original grid
export const KITTY_TILES_X = 4.0 / KITTY_TILE_REDUCTION; // original longitude frequency 4.0, now 4/3
export const KITTY_TILES_Y = 2.0 / KITTY_TILE_REDUCTION; // original latitude frequency 2.0, now 2/3

// Vivid metallic car-paint colours, one per transformed planet (more than the
// 5 planets that can be in play at once, so every planet gets its own colour).
export const KITTY_COLORS = [
  [1.0, 0.18, 0.55], // hot magenta metallic
  [0.1, 0.78, 0.95], // electric cyan metallic
  [0.62, 0.3, 0.98], // metallic violet
  [1.0, 0.72, 0.18], // candy gold metallic
  [0.16, 0.86, 0.5], // emerald metallic
  [1.0, 0.34, 0.2], // coral red metallic
  [0.22, 0.44, 1.0], // sapphire blue metallic
  [1.0, 0.56, 0.72], // rose gold metallic
  [0.68, 0.95, 0.2], // lime chrome metallic
  [0.92, 0.9, 1.0], // pearl silver metallic
];

export function kittyColorIndex(index) {
  const n = KITTY_COLORS.length;
  return ((Math.trunc(index) % n) + n) % n;
}

export function kittyColorFor(index) {
  const c = KITTY_COLORS[kittyColorIndex(index)];
  return [c[0], c[1], c[2]];
}

// Builds the per-planet Kitty makeover record: a different metallic colour
// (cycling through the palette), a per-planet cat-pattern seed and the colour
// index used for tests/HUD.
export function createKittyStyle(index, seed = 0) {
  const colorIndex = kittyColorIndex(index);
  const c = KITTY_COLORS[colorIndex];
  return {
    colorIndex,
    color: [c[0], c[1], c[2]],
    seed,
  };
}
