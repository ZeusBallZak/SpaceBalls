// Per-weapon powerup-crystal texture styles.
//
// Every weapon / powerup pickup in SpaceBalls is a faceted crystal sharing one
// mesh and one PBR clearcoat shader (POWERUP_FS in shaders.js). To make each
// of the 156 weapon/powerup crystals read as its own material instead of only
// a recoloured car-paint gem, each weapon key is mapped here to one of 15
// research-backed procedural texture families (plus a deterministic seed and
// complementary accent colour). The shader blends the family's height field,
// colour/secondary tint, roughness and emissive veins into the base car-paint
// clearcoat, and derives a bump normal from the height gradient.
//
// Research notes (procedural material detail / readability):
//   * Procedural Textures in GLSL - value noise, fBm, domain warping, Worley
//     cellular F1/F2 cells for wood rings, hammered metal, reptile scales,
//     cracks, bubbles and caustics:
//     https://www.mysimulator.uk/content/articles/procedural-textures.html
//   * The Book of Shaders / Inigo Quilez - fBm, domain warping, cosine
//     palettes and cellular noise: https://thebookofshaders.com/
//   * Gradient-based bump mapping from height (dFdx/dFdy) instead of extra
//     geometry / normal maps: https://ben3d.ca/blog/bump-maps-need-units
//   * Microflake / clearcoat PBR layering, Fresnel, thin-film iridescence and
//     roughness breakup: https://www.4rknova.com/blog/2025/08/30/foil-sticker
//   * Gameplay pickup readability (strong rim/glow, high local contrast,
//     distinct value + colour + pattern, not colour alone):
//     https://aigamedev.ai/tutorials/visual-readability-in-games
//   * Stylized weapon/material contrast and surface storytelling (wood,
//     metal, leather, bone, food, energy) - Blacksteinn stylized weapons:
//     https://blacksteinn.artstation.com/blog/category/6

export const CRYSTAL_PATTERNS = {
  classic: 0,
  wood: 1,
  brushed: 2,
  hammered: 3,
  scale: 4,
  magma: 5,
  frost: 6,
  aqua: 7,
  confection: 8,
  cosmic: 9,
  circuit: 10,
  origami: 11,
  bloom: 12,
  fur: 13,
  gem: 14,
  energy: 15,
};

// Explicit style for every weapon key in WEAPONS order (52 original + 104
// extended). Keeping the table keyed by weapon lets the shader stay generic
// while every pickup gets a deliberate material family.
export const CRYSTAL_STYLES = {
  // ------------------------------------------------ original 52 weapons ----
  blaster: 'energy',
  shotgun: 'brushed',
  supershotgun: 'brushed',
  machinegun: 'brushed',
  duallasers: 'energy',
  quadlaser: 'energy',
  sinewavenator: 'circuit',
  starpower: 'cosmic',
  fan: 'aqua',
  powerspray: 'aqua',
  homing: 'brushed',
  triplemissile: 'brushed',
  flamethrower: 'magma',
  banana: 'confection',
  comet: 'cosmic',
  watermelon: 'confection',
  stickybomb: 'confection',
  basketball: 'hammered',
  airbrush: 'aqua',
  imploder: 'cosmic',
  mushroom: 'confection',
  lightning: 'energy',
  fart: 'aqua',
  beer: 'aqua',
  proteinbar: 'confection',
  cupid: 'bloom',
  boomerang: 'wood',
  flood: 'aqua',
  snow: 'frost',
  rain: 'aqua',
  kitty: 'fur',
  roodooken: 'energy',
  comeoverhere: 'brushed',
  wind: 'bloom',
  rift: 'energy',
  spin: 'energy',
  dance: 'energy',
  ascension: 'cosmic',
  sakura: 'bloom',
  disco: 'gem',
  glitch: 'circuit',
  misterfreeze: 'frost',
  buzzswarm: 'scale',
  roboto: 'circuit',
  cubeworld: 'circuit',
  abundance: 'gem',
  ooocolors: 'gem',
  slowmotion: 'circuit',
  annihilator: 'energy',
  charlie: 'fur',
  dumpling: 'confection',
  nuke: 'magma',
  // ------------------------------------------------ extended 104 weapons --
  echoblaster: 'energy',
  bubbleshotgun: 'aqua',
  dragonbreathshotgun: 'magma',
  gumballmachinegun: 'confection',
  helixlasers: 'circuit',
  orbitlasers: 'circuit',
  zigzagzapper: 'energy',
  moonpower: 'cosmic',
  vacuum: 'brushed',
  frostspray: 'frost',
  boomerangmissiles: 'brushed',
  carouselmissiles: 'brushed',
  frostthrower: 'frost',
  hotpotato: 'hammered',
  asteroid: 'hammered',
  coconut: 'wood',
  magnetbomb: 'brushed',
  bowlingball: 'hammered',
  stickergun: 'origami',
  gravityflip: 'cosmic',
  cactus: 'bloom',
  staticcling: 'energy',
  sneezecloud: 'aqua',
  champagne: 'aqua',
  icecreambar: 'confection',
  heartbreaker: 'bloom',
  frisbee: 'gem',
  cloudnine: 'aqua',
  hailstorm: 'frost',
  frograin: 'scale',
  puppy: 'fur',
  risingdragon: 'scale',
  yoyo: 'brushed',
  bubblebreeze: 'aqua',
  wormhole: 'cosmic',
  wobbletop: 'gem',
  congaline: 'energy',
  descent: 'cosmic',
  mapletree: 'wood',
  karaoke: 'gem',
  pixelate: 'circuit',
  misterjelly: 'confection',
  butterflyswarm: 'bloom',
  kaiju: 'scale',
  donutworld: 'confection',
  gumballshower: 'confection',
  vaporwave: 'energy',
  fastforward: 'energy',
  bigbang: 'cosmic',
  noodlesgoose: 'fur',
  sushi: 'confection',
  volcano: 'magma',
  ricochetblaster: 'energy',
  peppershotgun: 'confection',
  porcupineshotgun: 'scale',
  sewingmachinegun: 'origami',
  chopsticklasers: 'wood',
  netlasers: 'circuit',
  coilspring: 'brushed',
  pulsarpower: 'cosmic',
  bellows: 'wood',
  soapspray: 'aqua',
  torpedoes: 'brushed',
  dartboarddarts: 'circuit',
  marshmallowmelter: 'confection',
  slipperyeel: 'scale',
  meteorcluster: 'magma',
  pumpkin: 'confection',
  bubblegumbomb: 'confection',
  beachball: 'confection',
  tattoogun: 'bloom',
  repulsor: 'energy',
  coralreef: 'bloom',
  balllightning: 'energy',
  burp: 'aqua',
  fizzysoda: 'aqua',
  energygel: 'energy',
  matchmakerarrow: 'cosmic',
  chakram: 'magma',
  trampolinefloor: 'origami',
  snowglobe: 'frost',
  candyrain: 'confection',
  dinoworlds: 'scale',
  meteorfist: 'magma',
  lasso: 'origami',
  kitestorm: 'origami',
  kaleidoscope: 'gem',
  tornadotot: 'aqua',
  breakdancebattle: 'energy',
  bungeejump: 'origami',
  willowtree: 'wood',
  planettalentshow: 'origami',
  lowpoly: 'gem',
  misterbubbles: 'aqua',
  fireflylanterns: 'energy',
  samurai: 'brushed',
  origamiworld: 'origami',
  luckycatshower: 'gem',
  comicpanel: 'origami',
  pausebutton: 'circuit',
  slotmachine: 'circuit',
  purrcycat: 'fur',
  pizzaparty: 'confection',
  meteorstrike: 'magma',
};

export function crystalFamilyFor(key) {
  return CRYSTAL_STYLES[key] || 'energy';
}

export function crystalPatternFor(key) {
  return CRYSTAL_PATTERNS[crystalFamilyFor(key)] ?? 0;
}

// Deterministic 0..100 seed from the weapon key: varies wood-ring centres,
// scale offsets, nebula warps, circuit layouts and energy filaments between
// weapons that share a family, while staying identical across sessions.
export function crystalSeedFor(key) {
  let h = 2166136261;
  const s = String(key || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 100;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function rgbToHsl([r, g, b]) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return [h, s, l];
}

function hslToRgb(h, s, l) {
  h = ((h % 1) + 1) % 1;
  if (s === 0) return [l, l, l];
  // Standard HSL -> RGB conversion.
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h * 6) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 1 / 6) [r, g, b] = [c, x, 0];
  else if (h < 2 / 6) [r, g, b] = [x, c, 0];
  else if (h < 3 / 6) [r, g, b] = [0, c, x];
  else if (h < 4 / 6) [r, g, b] = [0, x, c];
  else if (h < 5 / 6) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [r + m, g + m, b + m];
}

// Complementary accent colour for the secondary tone of each crystal pattern.
// Derived from the weapon's own crystal colour (so every weapon stays unique)
// with a pattern/seed-dependent hue shift and a lighter, more saturated grade.
export function crystalAccentFor(color, pattern = 0, seed = 0) {
  const base = Array.isArray(color) && color.length >= 3 ? color : [0.6, 0.8, 1.0];
  if (!(pattern >= 1)) return base.map((v) => Math.round(clamp01(v) * 1000) / 1000);
  const [h, s, l] = rgbToHsl([clamp01(base[0]), clamp01(base[1]), clamp01(base[2])]);
  const shift = 0.34 + ((pattern * 0.073 + seed * 0.011) % 0.2);
  const accent = hslToRgb(h + shift, clamp01(s * 0.92 + 0.08), Math.min(0.7, Math.max(0.38, l * 0.92 + 0.1)));
  return accent.map((v) => Math.round(clamp01(v) * 1000) / 1000);
}

export function crystalTextureFor(key, color) {
  const family = crystalFamilyFor(key);
  const pattern = crystalPatternFor(key);
  const seed = crystalSeedFor(key);
  const accent = crystalAccentFor(color, pattern, seed);
  return { family, pattern, seed, accent };
}
