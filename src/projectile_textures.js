// Per-weapon projectile texture styles for the 104 extended weapons (#53-#156).
//
// Extended weapon projectiles, trails and impact billboards are drawn by the
// shared EXT_SPRITE_FS shader (src/ext_shaders.js). Each weapon key below maps
// to one of the same 15 researched procedural material families used for the
// powerup crystals (src/crystal_textures.js) plus a deterministic seed; the
// sprite renderer uploads those in the previously unused aExtra.z / aExtra.w
// channels and EXT_SPRITE_FS blends the family's height/tint/glow/roughness
// detail into the projectile sprite (inside its silhouette, so readability is
// preserved).
//
// Research sources (same material families as the crystal texture pass):
//   * Procedural Textures in GLSL - fBm, Worley cells, domain warping, wood,
//     scales, cracks: https://www.mysimulator.uk/content/articles/procedural-textures.html
//   * The Book of Shaders / Inigo Quilez - warping and cosine palettes:
//     https://thebookofshaders.com/
//   * 4rknova foil sticker - thin-film iridescence, flakes, Fresnel:
//     https://www.4rknova.com/blog/2025/08/30/foil-sticker
//   * AI Game Dev visual readability - pickup/projectile contrast and rim/glow:
//     https://aigamedev.ai/tutorials/visual-readability-in-games
//   * Blacksteinn stylized weapons - material contrast / surface storytelling:
//     https://blacksteinn.artstation.com/blog/category/6

import { CRYSTAL_PATTERNS, crystalSeedFor } from './crystal_textures.js';

// Explicit projectile material family for every extended weapon key (#53-#156).
export const PROJECTILE_STYLES = {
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

const patternCache = new Map();
const seedCache = new Map();

// Returns 0 for weapons outside #53-#156 (classic sprite shading, unchanged).
export function projectilePatternFor(key) {
  if (!key) return 0;
  if (patternCache.has(key)) return patternCache.get(key);
  const family = PROJECTILE_STYLES[key];
  const pattern = family ? (CRYSTAL_PATTERNS[family] || 0) : 0;
  patternCache.set(key, pattern);
  return pattern;
}

export function projectileSeedFor(key) {
  if (!key) return 0;
  if (seedCache.has(key)) return seedCache.get(key);
  const seed = PROJECTILE_STYLES[key] ? crystalSeedFor(key) : 0;
  seedCache.set(key, seed);
  return seed;
}

export function projectileStyleFor(key) {
  const family = PROJECTILE_STYLES[key] || 'classic';
  return { family, pattern: projectilePatternFor(key), seed: projectileSeedFor(key) };
}
