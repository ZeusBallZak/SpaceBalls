// "Nuke" weapon: one 1-ammo firing detonates a full nuclear blast at ground
// zero (the floor beneath the aimed planet / spaceship, otherwise 2.4 m ahead
// along the aim), destroying every planet and spaceship within
// NUKE_BLAST_RADIUS = 5 m and raising a procedural mushroom cloud for
// NUKE_DURATION = 14 s.
//
// Animation research (web):
//  * Wikipedia "Mushroom cloud" (Physics / Description / Condensation effects):
//    the fireball rises like a hot-air balloon; atmospheric drag + cooling
//    turn the sphere into a toroidal vortex roll; a Rayleigh–Taylor
//    instability pushes the bottom into an inverted cup and afterwinds suck
//    air/debris up the central stem; the white-hot core cools through yellow
//    and dark red to non-incandescent smoke while steam/dust condenses; a
//    short-lived white "Wilson" condensation ring forms around the fireball;
//    ionized air gives an early blue-violet glow; the cap flattens as it
//    stabilizes and finally disperses.
//  * Los Alamos "Anatomy of a mushroom cloud" and Atomic Archive "The Mushroom
//    Cloud": afterwinds draw dust and debris into the stem; early cloud is
//    red/reddish-brown (nitrogen oxides), then white condensation, then dark
//    dust-filled smoke; the cloud stabilizes and spreads laterally.
//  * Practical VFX breakdowns (Blender Artists mushroom-cloud thread, Unity
//    volumetric nuclear-explosion notes): build the cap as a rolling torus /
//    donut crown with fire rolling around its outside, a rising billowing
//    column for the stem, and a ground surge skirt.

export const NUKE_COLOR = [0.70, 0.28, 0.22]; // nuclear crimson crystal (distinct from every other weapon)
export const NUKE_AMMO = 1; // one mushroom-cloud detonation per crystal
export const NUKE_COOLDOWN = 3.0;
export const NUKE_DURATION = 14.0; // seconds the mushroom cloud lives (flash → drift → fade)
export const NUKE_BLAST_RADIUS = 5.0; // metres: planets/ships within this of ground zero are destroyed
export const NUKE_SPAWN_PAUSE = 4.0; // seconds planet spawns hold while the cloud rises
export const NUKE_FORWARD = 2.4; // metres ahead when no planet/ship is aimed at
export const NUKE_MAX_ACTIVE = 3; // safety cap on simultaneous clouds
export const NUKE_CAP_RADIUS = 0.78; // cap mesh scale in metres (mesh outer radius 1.12 → ~0.87 m at 1×)
export const NUKE_INITIAL_HEIGHT = 0.28; // fireball centre height above the floor at detonation
export const NUKE_RISE_HEIGHT = 1.62; // additional cap rise while the stem stretches
export const NUKE_STEM_RADIUS = 0.28; // stem mesh width scale at full width (mesh base radius 1.25)
export const NUKE_BASE_RADIUS = 0.85; // ground-surge mesh scale
export const NUKE_RING_RADIUS = 0.62; // Wilson condensation ring base scale

export const NUKE_FIRE_COLOR = [1.0, 0.44, 0.10]; // additive fireball halo
export const NUKE_ION_COLOR = [0.34, 0.30, 1.0]; // early blue-violet ionized-air glow
export const NUKE_FLASH_COLOR = [1.0, 0.96, 0.86]; // full-screen detonation flash
export const NUKE_SMOKE_COLOR = [0.42, 0.35, 0.30];
export const NUKE_STEAM_COLOR = [0.93, 0.95, 0.97];
export const NUKE_PHASES = ['flash', 'fireball', 'rise', 'mushroom', 'drift', 'done'];

function clamp01(x) {
  if (!(x > 0)) return 0;
  if (x > 1) return 1;
  return x;
}
function smooth01(t) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}
function smoothstep(a, b, x) {
  if (a === b) return x >= b ? 1 : 0;
  return smooth01((x - a) / (b - a));
}
function easeOutCubic(t) {
  const x = clamp01(t);
  const u = 1 - x;
  return 1 - u * u * u;
}

// Formation stages by cloud age (seconds).
export function nukePhaseAt(age) {
  if (!(age >= 0)) return 'done';
  if (age < 0.12) return 'flash';
  if (age < 1.2) return 'fireball';
  if (age < 4.5) return 'rise';
  if (age < 8.5) return 'mushroom';
  if (age < NUKE_DURATION) return 'drift';
  return 'done';
}

// Full-screen white flash at detonation: quick ramp over 0.05 s then a fast
// exponential decay (gone by 1.2 s).
export function nukeFlashAt(age) {
  if (!(age >= 0) || age >= 1.2) return 0;
  if (age < 0.05) return age / 0.05;
  return Math.exp(-(age - 0.05) * 5.5);
}

// Incandescence 1 → 0 as the fireball cools (white → yellow → orange → red →
// no visible glow) over ~5.5 s.
export function nukeHeatAt(age) {
  if (!(age >= 0) || age >= 5.5) return 0;
  return Math.pow(1 - age / 5.5, 1.6);
}

// Early blue-violet ionized-air glow around the fireball (strong in the first
// second, gone by ~2.9 s).
export function nukeIonAt(age) {
  if (!(age >= 0) || age >= 2.9) return 0;
  return Math.exp(-age * 1.6) * (1 - smoothstep(2.0, 2.9, age));
}

// Cap model scale in metres: tiny white-hot fireball expands rapidly into the
// toroidal roll over 2.2 s, then keeps spreading laterally while it stabilizes.
export function nukeCapScaleAt(age) {
  if (!(age >= 0)) return 0;
  const grow = easeOutCubic(clamp01(age / 2.2));
  const spread = 1 + 0.22 * smoothstep(2.0, 8.0, age);
  return NUKE_CAP_RADIUS * (0.30 + 0.70 * grow) * spread;
}

// Vertical squash of the cap: starts a nearly spherical fireball (1.15), then
// flattens into the classic mushroom dome (0.68) by ~4.5 s.
export function nukeCapSquashAt(age) {
  if (!(age >= 0)) return 1.15;
  return 1.15 - 0.47 * smoothstep(0.8, 4.5, age);
}

// Height of the cap centre above the floor: fireball rises like a hot-air
// balloon over ~5.2 s, then drifts up slightly as the cloud stabilizes.
export function nukeCapHeightAt(age) {
  if (!(age >= 0)) return NUKE_INITIAL_HEIGHT;
  const rise = easeOutCubic(clamp01(age / 5.2));
  return NUKE_INITIAL_HEIGHT + NUKE_RISE_HEIGHT * rise + 0.10 * smoothstep(5.2, 10.0, age);
}

// Stem height (floor to just under the cap centre).
export function nukeStemHeightAt(age) {
  if (!(age >= 0)) return 0.05;
  return Math.max(0.05, nukeCapHeightAt(age) - 0.10);
}

// Stem width scale: afterwinds pull the column up quickly; widens from a thin
// thread into the full billowing stem over ~2 s.
export function nukeStemWidthAt(age) {
  if (!(age >= 0)) return NUKE_STEM_RADIUS * 0.30;
  return NUKE_STEM_RADIUS * (0.30 + 0.70 * easeOutCubic(clamp01((age - 0.08) / 1.9)));
}

// Ground-surge ring radius: blasts outward along the floor.
export function nukeBaseRadiusAt(age) {
  if (!(age >= 0)) return NUKE_BASE_RADIUS * 0.18;
  return NUKE_BASE_RADIUS * (0.18 + 1.30 * easeOutCubic(clamp01(age / 6.0)));
}

// Ground-surge opacity: appears at once, fades between 3.0 and 7.5 s.
export function nukeBaseAlphaAt(age) {
  if (!(age >= 0) || age >= 7.5) return 0;
  return smoothstep(0.0, 0.15, age) * (1 - smoothstep(3.0, 7.5, age));
}

// Wilson condensation ring intensity: blooms ~0.15 s after the flash, peaks
// around 1.5 s and dissipates by 2.9 s.
export function nukeCondensationAt(age) {
  if (!(age > 0.15) || age >= 2.9) return 0;
  const t = (age - 0.15) / 2.75;
  return Math.pow(Math.sin(Math.PI * t), 0.7);
}

// Wilson ring radius scale (expands outward around the rising fireball).
export function nukeCondensationScaleAt(age) {
  const t = clamp01((age - 0.15) / 2.75);
  return NUKE_RING_RADIUS * (0.65 + 1.15 * t);
}

// Wilson ring height above the floor (rides up with the cap).
export function nukeCondensationHeightAt(age) {
  if (!(age >= 0)) return 0.1;
  return nukeCapHeightAt(age) * 0.86;
}

// How dusty/smoky the cloud has become (early fireball → dark dust smoke).
export function nukeSmokeAt(age) {
  if (!(age >= 0)) return 0;
  return smoothstep(0.5, 4.5, age);
}

// White steam condensation mixed into the smoke: builds as the fireball cools
// and evaporates over the later half of the cloud's life.
export function nukeSteamAt(age) {
  if (!(age >= 0)) return 0;
  return smoothstep(0.3, 1.4, age) * (1 - smoothstep(4.5, 9.0, age));
}

// Overall cloud alpha: snaps in with the flash and disperses between 8.5 s
// and NUKE_DURATION.
export function nukeCloudAlphaAt(age) {
  if (!(age >= 0) || age >= NUKE_DURATION) return 0;
  return smoothstep(0.0, 0.10, age) * (1 - smoothstep(8.5, NUKE_DURATION, age));
}
