// "Cube World" weapon: a world makeover that morphs planets from spheres into
// flat-shaded cubes. The sphere mesh vertices are cubified in PLANET_VS with
// uCubeMorph (0 = sphere, 1 = cube), so each planet keeps its own surface
// shader/palette while its shape morphs into a cube. At most
// CUBE_WORLD_MAX_PLANETS = 4 planets become cubes per makeover; after four
// cubed planets, new planets spawn as regular spheres again.

export const CUBE_COLOR = [0.95, 0.5, 0.06]; // blocky tangerine crystal (distinct from every other weapon)
export const CUBE_MORPH_TIME = 0.45; // seconds for one planet to morph sphere → cube
export const CUBE_MORPH_STAGGER = 0.16; // random per-planet start delay spread
export const CUBE_HALF_EXTENT = 0.84; // cube half-size relative to unit planet radius (matches PLANET_VS)
export const CUBE_WORLD_MAX_PLANETS = 4; // only the first 4 planets become cubes; later spawns return to spheres

function clamp01(t) {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

// 0..1 sphere → cube morph at `age` seconds after Cube World was fired, with a
// per-planet `delay` (stagger) and smoothstep easing.
export function cubeMorphAt(age, delay = 0, morphTime = CUBE_MORPH_TIME) {
  const t = clamp01((age - delay) / morphTime);
  return t * t * (3 - 2 * t);
}

// Creates the per-planet cube state. `instant` makes planets spawned after
// Cube World is active already fully cubical.
export function createCubeState(seed = 0, delay = 0, instant = false) {
  return {
    age: instant ? CUBE_MORPH_TIME + delay : 0,
    delay,
    morph: instant ? 1 : 0,
    seed,
  };
}
