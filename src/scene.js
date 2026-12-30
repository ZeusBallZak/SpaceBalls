// WebGL2 scene renderer: stars, planets, rings, beams and particles.
// Assumes the viewport and (optionally) a room-occlusion depth pre-pass have
// already been set up by the caller.

import { createProgram, createProgramAsync, createBuffer } from './gl.js';
import { crystalStyleFor, crystalStyleByKey } from './crystal_textures.js';
import { initExtRenderer, drawExtRenderer, EXT_LOOK_KINDS } from './ext_render.js';
import { buildSphere, buildRing, buildStar, buildCrystal, buildBanana, buildMushroom, buildBeerBottle, buildGlassShard, buildProteinBar, buildFan, buildCupidArrow, buildBoomerang, buildWaterSurface, buildChainLink, buildSpearHead, buildSakuraTree, buildLightCone, buildFish, buildDolphin, buildIcicle, buildIceShard, buildBee, buildRoboto, buildCharlie, buildDumpling, buildGoldCoin, buildNukeCap, buildNukeStem, buildNukeBaseSurge, buildNukeCondensationRing, QUAD_CORNERS } from './geometry.js';
import { COMEOVERHERE_LINK_SPACING } from './comeoverhere.js';
import { RIFT_SIZE } from './rift.js';
import { SPIN_COLOR, SPIN_BOLT_SIZE, SPIN_AURA_SIZE, SPIN_AURA_PAD, spinAuraAlpha } from './spin.js';
import { ASCENSION_COLOR, ASCENSION_BEAM_TOP, ASCENSION_BEAM_WIDTH, ASCENSION_BEAM_PAD } from './ascension.js';
import { sakuraModelMatrix } from './sakura.js';
import { discoBeamMatrix, DISCO_COLOR } from './disco.js';
import { glitchIntensityAt, GLITCH_BOLT_SIZE } from './glitch.js';
import {
  FREEZE_BEAM_WIDTH,
  FREEZE_BEAM_END_WIDTH,
  FREEZE_BEAM_COLOR,
  FREEZE_ICE_PALETTE,
  FREEZE_ICE_CORE,
  freezeBeamGrowAt,
  freezeIcicleMatrix,
} from './misterfreeze.js';
import { BUZZ_LIME_COLOR, beeModelMatrix } from './buzzswarm.js';
import { robotoModelMatrix } from './roboto.js';
import { charlieModelMatrix, charlieShakeOffset } from './charlie.js';
import { dumplingModelMatrix, dumplingShipModelMatrix } from './dumpling.js';
import {
  nukeFlashAt,
  nukeHeatAt,
  nukeIonAt,
  nukeCapScaleAt,
  nukeCapSquashAt,
  nukeCapHeightAt,
  nukeStemWidthAt,
  nukeStemHeightAt,
  nukeBaseRadiusAt,
  nukeBaseAlphaAt,
  nukeCondensationAt,
  nukeCondensationScaleAt,
  nukeCondensationHeightAt,
  nukeSmokeAt,
  nukeSteamAt,
  nukeCloudAlphaAt,
  NUKE_FIRE_COLOR,
  NUKE_ION_COLOR,
  NUKE_FLASH_COLOR,
} from './nuke.js';
import { abundanceCoinModelMatrix } from './abundance.js';
import { OOO_COLORS_MAX_ALPHA } from './ooocolors.js';
import { planetOrientationMatrix } from './planet-orientation.js';
import { FLOOD_PLANE_WIDTH, FLOOD_PLANE_DEPTH, FLOOD_PLANE_CENTER_Z, FLOOD_GRID_X, FLOOD_GRID_Z, floodFaunaMatrix } from './weather.js';
import { ROODOUKEN_CORE_RADIUS, ROODOUKEN_AURA_RADIUS, ROODOUKEN_COLOR } from './roodooken.js';
import { createBeerLabelTexture } from './beer.js';
import { proteinBarKick, PROTEIN_BLUE_COLOR, PROTEIN_BLUE_MAX_ALPHA } from './proteinbar.js';
import {
  BACKGROUND_VS,
  BACKGROUND_FS,
  PLANET_VS,
  PLANET_PROGRAMS,
  planetProgramIndex,
  RING_VS,
  RING_FS,
  STAR_VS,
  STAR_FS,
  GLOW_VS,
  GLOW_FS,
  BEAM_VS,
  BEAM_FS,
  FIREBALL_VS,
  FIREBALL_FS,
  POWERUP_VS,
  POWERUP_FS,
  MUSHROOM_VS,
  MUSHROOM_FS,
  SMOKE_VS,
  SMOKE_FS,
  WAVE_VS,
  WAVE_FS,
  SHIP_VS,
  SHIP_FS,
  POINT_VS,
  POINT_FS,
  TRAIL_VS,
  TRAIL_FS,
  LIGHTNING_VS,
  LIGHTNING_FS,
  BOTTLE_VS,
  BOTTLE_FS,
  GLASS_VS,
  GLASS_FS,
  PROTEIN_VS,
  PROTEIN_FS,
  FAN_VS,
  FAN_FS,
  BLUEFILTER_VS,
  BLUEFILTER_FS,
  ARROW_VS,
  ARROW_FS,
  HEART_VS,
  HEART_FS,
  BOOMERANG_VS,
  BOOMERANG_FS,
  WATER_VS,
  WATER_FS,
  KITTY_VS,
  KITTY_FS,
  ROODOUKEN_VS,
  ROODOUKEN_FS,
  SNOW_VS,
  SNOW_FS,
  RAIN_VS,
  RAIN_FS,
  LEAF_VS,
  LEAF_FS,
  RIFT_VS,
  RIFT_FS,
  SPIN_VS,
  SPIN_FS,
  ASCENSION_VS,
  ASCENSION_FS,
  SAKURA_VS,
  SAKURA_FS,
  SAKURA_PETAL_VS,
  SAKURA_PETAL_FS,
  DISCO_VS,
  DISCO_FS,
  DISCO_BEAM_VS,
  DISCO_BEAM_FS,
  FAUNA_VS,
  FAUNA_FS,
  GLITCH_VS,
  GLITCH_FS,
  GLITCH_BOLT_VS,
  GLITCH_BOLT_FS,
  ICE_VS,
  ICE_FS,
  FREEZE_BEAM_VS,
  FREEZE_BEAM_FS,
  BEE_VS,
  BEE_FS,
  BUZZ_LIME_VS,
  BUZZ_LIME_FS,
  ROBOTO_VS,
  ROBOTO_FS,
  CHARLIE_VS,
  CHARLIE_FS,
  DUMPLING_VS,
  DUMPLING_FS,
  NUKE_VS,
  NUKE_FS,
  COIN_VS,
  COIN_FS,
  STAR_POWER_VS,
  STAR_POWER_FS,
  OOOCOLORS_VS,
  OOOCOLORS_FS,
} from './shaders.js';
import { lightningBoltPoints, LIGHTNING_BOLT_COLOR } from './lightning.js';
import {
  waveRadius,
  waveShellOpacity,
  waveStarEnvelope,
  WAVE_SINE_K,
  WAVE_SINE_OMEGA,
} from './wave.js';
import {
  imploderPhase,
  imploderSuckProgress,
  imploderBurstProgress,
  imploderShellRadius,
  imploderShellOpacity,
  IMPLODER_COLOR,
  IMPLODER_BURST_COLOR,
  IMPLODER_SHELL_DEPTH,
} from './imploder.js';
import { SHIP_BUILDERS } from './ship-geometry.js';
import { shipModelMatrix, SHIP_TRAIL_LIFE } from './ships.js';
import { FLAME_ATLAS_FPS } from './flames.js';
import {
  WATERMELON_TYPE,
  WATERMELON_PATTERN,
  WATERMELON_GLOW,
  WATERMELON_PALETTE,
  BASKETBALL_TYPE,
  BASKETBALL_PATTERN,
  BASKETBALL_GLOW,
  BASKETBALL_PALETTE,
} from './game.js';
import {
  m4mul,
  m4mulChain,
  m4translation,
  m4rotX,
  m4rotY,
  m4rotZ,
  m4scale,
  quatToMat4,
} from './math.js';

const STAR_FLOATS = 10; // offset(3) scale phase spin tilt(4) color(3)
const STAR_STRIDE = STAR_FLOATS * 4;
const BEAM_STRIDE = 9; // pos(3) uv(2) color(4)
const MAX_BEAMS = 112;
const POINT_STRIDE = 8; // pos(3) color(4) size(1)
const MAX_POINTS = 1600;
const FIREBALL_STRIDE = 8; // center(3) size progress rotBase rotSpin alpha(5)
const MAX_FIREBALL_SPRITES = 48;
const MAX_FLAME_SPRITES = 960; // animated flame billboards (jet, ignition, burning; 2x density)
const HALO_FLOATS = 10; // offset(3) params(4) color(3) - same layout as stars
const MAX_HALOS = 48;
const SMOKE_STRIDE = 7; // center(3) size rotation alpha frame(4)
const MAX_SMOKE = 1280;
const TRAIL_STRIDE = 9; // pos(3) uv(2) color(3) seed(1)
const MAX_TRAIL_QUADS = 1200; // thruster + comet trail ribbon segments
const MAX_LIGHTNING_QUADS = 720; // animated chain-lightning ribbon segments
const MAX_FREEZE_BEAM_QUADS = 64; // Mister Freeze icy beam ribbon segments (6 per active ray)
const MUSHROOM_PLANET_SCALE = 0.43; // mushroom height relative to planet radius
const MUSHROOM_PROJECTILE_SCALE = 0.38; // flying mushroom height in metres (local height 0.82)
const BEER_BOTTLE_SCALE = 0.4; // flying beer bottle scale (local bottle height 0.9 -> 36 cm)
const CUPID_ARROW_SCALE = 0.82; // flying arrow scale (local arrow length 0.805 -> ~66 cm)
const BOOMERANG_SCALE = 0.52; // flying boomerang scale (local span ~1.17 -> ~61 cm)
const BOOMERANG_TWO_PI = Math.PI * 2;

// Model matrix for a flying boomerang: fast spin around its local vertical
// axis (so the painted top/bottom faces flash past), banked into the loop and
// pitched slightly so its V-shaped planform reads clearly from the thrower's
// first-person view.
function boomerangModelMatrix(b, scale = BOOMERANG_SCALE) {
  const t = Math.max(0, Math.min(1, b.t ?? 0));
  const side = b.side ?? 1;
  const bank = -side * 0.42 * Math.cos(BOOMERANG_TWO_PI * t);
  const pitch = 0.38 + 0.24 * Math.sin(Math.PI * t);
  return m4mulChain(
    m4translation(b.x, b.y, b.z),
    m4rotY(b.spin || 0),
    m4rotZ(bank),
    m4rotX(pitch),
    m4scale(scale)
  );
}
const MAX_LOVE_HEARTS = 256; // camera-facing love-heart billboard quads per frame
const HEART_FLOATS = 9; // pos(3) uv(2) color(4)
const MAX_SNOWFLAKES = 512; // camera-facing snowflake billboards per frame
const MAX_RAINDROPS = 440; // camera-facing rain streak ribbons per frame
const MAX_ASCENSION_BEAMS = 16; // sky light pillars per frame (one per ascending planet)
const MAX_SAKURA_PETALS = 240; // camera-facing cherry blossom petal billboards per frame
const MAX_WIND_LEAVES = 512; // camera-facing autumn leaf billboards per frame
const WEATHER_FLOATS = 9; // pos(3) uv(2) color(4) for snow/rain/leaf dynamic quads

// Model matrix for a flying Cupid arrow: local -Z follows the velocity
// direction, with a slow roll around its own shaft so the feathers catch light.
function cupidArrowModelMatrix(a, scale = CUPID_ARROW_SCALE) {
  let fx = a.vx, fy = a.vy, fz = a.vz;
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl; fy /= fl; fz /= fl;
  // local +Z = back (opposite the flight direction)
  const zx = -fx, zy = -fy, zz = -fz;
  let ux = 0, uy = 1, uz = 0;
  if (Math.abs(fy) > 0.95) { ux = 1; uy = 0; uz = 0; }
  // X = normalize(cross(up, back))
  let xx = uy * zz - uz * zy;
  let xy = uz * zx - ux * zz;
  let xz = ux * zy - uy * zx;
  const xl = Math.hypot(xx, xy, xz) || 1;
  xx /= xl; xy /= xl; xz /= xl;
  // Y = cross(back, X)
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  const cr = Math.cos(a.roll || 0), sr = Math.sin(a.roll || 0);
  const Xx = xx * cr + yx * sr, Xy = xy * cr + yy * sr, Xz = xz * cr + yz * sr;
  const Yx = yx * cr - xx * sr, Yy = yy * cr - xy * sr, Yz = yz * cr - xz * sr;
  return new Float32Array([
    Xx * scale, Xy * scale, Xz * scale, 0,
    Yx * scale, Yy * scale, Yz * scale, 0,
    zx * scale, zy * scale, zz * scale, 0,
    a.x, a.y, a.z, 1,
  ]);
}

// World-space model matrix for the first-person Protein Bar held in front of
// the camera. The bar lives in camera space (local +X = right, +Y = up, +Z =
// toward the viewer), rises into view after the trigger press, tilts up to the
// right and jerks toward the player's mouth with each bite.
function firstPersonProteinBarMatrix(viewMatrix, camPos, st, time) {
  const rx = viewMatrix[0], ry = viewMatrix[4], rz = viewMatrix[8];
  const ux = viewMatrix[1], uy = viewMatrix[5], uz = viewMatrix[9];
  const bx = viewMatrix[2], by = viewMatrix[6], bz = viewMatrix[10];
  const camWorld = new Float32Array([
    rx, ry, rz, 0,
    ux, uy, uz, 0,
    bx, by, bz, 0,
    camPos[0], camPos[1], camPos[2], 1,
  ]);
  const age = st.age || 0;
  const t = Math.min(1, Math.max(0, age / 0.22));
  const ease = 1 - Math.pow(1 - t, 3);
  const kick = proteinBarKick(age);
  // rises from below the view while held up to the mouth; each bite jolts it
  const x = 0.33 - 0.14 * ease;
  const y = -0.46 + 0.31 * ease + 0.028 * Math.abs(kick) + Math.sin(age * 4.5) * 0.004;
  const z = -0.46;
  const scale = 0.29 * (0.82 + 0.18 * ease);
  const tilt = 0.22 + 0.11 * kick;
  const local = m4mulChain(
    m4translation(x, y, z),
    m4rotZ(tilt),
    m4rotY(-0.42),
    m4rotX(0.16),
    m4scale(scale)
  );
  return m4mul(camWorld, local);
}

// World-space model matrix for the first-person handheld Fan. Like the Protein
// Bar it lives in camera space (local +X = right, +Y = up, +Z = toward the
// viewer): the fan rises into the lower-right of the view while held, faces
// forward into the room (rear guard toward the player), sways and shakes a
// little more as the blades spin faster (`fan.spinNorm`).
function firstPersonFanMatrix(viewMatrix, camPos, fan, time) {
  const rx = viewMatrix[0], ry = viewMatrix[4], rz = viewMatrix[8];
  const ux = viewMatrix[1], uy = viewMatrix[5], uz = viewMatrix[9];
  const bx = viewMatrix[2], by = viewMatrix[6], bz = viewMatrix[10];
  const camWorld = new Float32Array([
    rx, ry, rz, 0,
    ux, uy, uz, 0,
    bx, by, bz, 0,
    camPos[0], camPos[1], camPos[2], 1,
  ]);
  const raise = Math.max(0, Math.min(1, fan.raise || 0));
  const ease = 1 - Math.pow(1 - raise, 3);
  const sn = Math.max(0, Math.min(1, fan.spinNorm || 0));
  const shake = 0.007 * sn;
  const x = 0.31 + 0.012 * Math.sin(time * 43.0) * sn;
  const y = -0.44 + 0.2 * ease + 0.009 * Math.sin(time * 57.0 + 1.3) * sn;
  const z = -0.62;
  const scale = 0.215;
  const local = m4mulChain(
    m4translation(x, y, z),
    m4rotZ(-0.2 + 0.02 * Math.sin(time * 19.0) * sn),
    m4rotY(0.36 + 0.02 * Math.sin(time * 23.0) * sn),
    m4rotX(-0.05 + 0.01 * Math.sin(time * 31.0) * sn),
    m4scale(scale)
  );
  return m4mul(camWorld, local);
}

function easeOutBackMushroom(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

// Model matrix for a mushroom attached to a planet surface at unit direction
// (m.nx, m.ny, m.nz) in the planet's LOCAL object space: local +Y points
// outward along the surface normal, the stem base sits on the sphere and the
// sprout scales up with easeOutBack. The local transform (anchor + tangent
// basis) is composed with the planet's full model matrix (orientation from
// planetOrientationMatrix: glitch turns, dance rock, Spin extra spin + squash,
// tilt, continuous spin, bob/dance bounce and radius scale), so every mushroom
// is glued to the surface and spins with the planet.
export function mushroomOnPlanetMatrix(planet, m, time) {
  const bobAmp = planet.bobAmp || 0;
  const bobY = planet.frozen
    ? planet.freezeBobY || 0
    : Math.sin(time * (planet.bobSpeed || 0) + (planet.bobPhase || 0)) * bobAmp;
  const danceY = planet.danceY || 0;
  const orbR = (planet.radius || 0.2) * (planet.scaleMul ?? 1) * (planet.suckScale ?? 1);
  const nx = m.nx;
  const ny = m.ny;
  const nz = m.nz;
  let rx, ry, rz;
  if (Math.abs(ny) < 0.9) {
    // right = normalize(cross((0,1,0), n)) = (nz, 0, -nx)
    rx = nz;
    ry = 0;
    rz = -nx;
  } else {
    // right = normalize(cross((1,0,0), n)) = (0, -nz, ny)
    rx = 0;
    ry = -nz;
    rz = ny;
  }
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl;
  ry /= rl;
  rz /= rl;
  const fx = ny * rz - nz * ry;
  const fy = nz * rx - nx * rz;
  const fz = nx * ry - ny * rx;
  const ca = Math.cos(m.rot || 0);
  const sa = Math.sin(m.rot || 0);
  const x0 = rx * ca + fx * sa;
  const y0 = ry * ca + fy * sa;
  const z0 = rz * ca + fz * sa;
  const x2 = fx * ca - rx * sa;
  const y2 = fy * ca - ry * sa;
  const z2 = fz * ca - rz * sa;
  const growT = m.growTime > 0 ? Math.min(1, Math.max(0, (m.age || 0) / m.growTime)) : 1;
  const grow = growT >= 1 ? 1 : Math.max(0, easeOutBackMushroom(growT));
  // Local mushroom scale relative to the planet radius (planetModel applies
  // radius * scaleMul * suckScale) and base offset on the local unit sphere.
  const s = Math.max(0, MUSHROOM_PLANET_SCALE * (m.size ?? 1) * grow);
  const off = 0.94;
  const local = new Float32Array([
    x0 * s, y0 * s, z0 * s, 0,
    nx * s, ny * s, nz * s, 0,
    x2 * s, y2 * s, z2 * s, 0,
    nx * off, ny * off, nz * off, 1,
  ]);
  return m4mulChain(
    m4translation(planet.x, planet.y + bobY + danceY, planet.z),
    planetOrientationMatrix(planet),
    m4scale(orbR),
    local
  );
}

// Fallback palette for the data-driven planet shader look (if a planet/chunk
// was created without palette colours, e.g. synthetic test objects).
const FALLBACK_PLANET_PALETTE = [
  [0.5, 0.52, 0.58],
  [0.72, 0.74, 0.78],
  [0.3, 0.32, 0.38],
  [0.6, 0.65, 0.7],
];

export class SceneRenderer {
  constructor(gl) {
    this.gl = gl;
    this.starCount = 0;
    this.fracturePatterns = [];
    this.shipDebrisPatterns = [];
    this.fireballAtlasTex = null;
    this.fireballMeta = null;
    this.flameAtlasTex = null;
    this.flameMeta = null;
    this.smokeAtlasTex = null;
    this.smokeMeta = null;
    this.envTex = null;

    // ------------------------------------------------------------------ programs
    this.bgProg = createProgram(gl, BACKGROUND_VS, BACKGROUND_FS, 'background');
    this.ringProg = createProgram(gl, RING_VS, RING_FS, 'ring');
    this.starProg = createProgram(gl, STAR_VS, STAR_FS, 'star');
    this.glowProg = createProgram(gl, GLOW_VS, GLOW_FS, 'glow');
    this.beamProg = createProgram(gl, BEAM_VS, BEAM_FS, 'beam');
    this.pointProg = createProgram(gl, POINT_VS, POINT_FS, 'point');
    this.fireballProg = createProgram(gl, FIREBALL_VS, FIREBALL_FS, 'fireball');
    this.powerupProg = createProgram(gl, POWERUP_VS, POWERUP_FS, 'powerup');
    this.smokeProg = createProgram(gl, SMOKE_VS, SMOKE_FS, 'smoke');
    this.waveProg = createProgram(gl, WAVE_VS, WAVE_FS, 'wave');
    this.shipProg = createProgram(gl, SHIP_VS, SHIP_FS, 'ship');
    this.trailProg = createProgram(gl, TRAIL_VS, TRAIL_FS, 'trail');
    this.lightningProg = createProgram(gl, LIGHTNING_VS, LIGHTNING_FS, 'lightning');
    this.mushroomProg = createProgram(gl, MUSHROOM_VS, MUSHROOM_FS, 'mushroom');
    this.bottleProg = createProgram(gl, BOTTLE_VS, BOTTLE_FS, 'bottle');
    this.glassProg = createProgram(gl, GLASS_VS, GLASS_FS, 'glass');
    this.proteinProg = createProgram(gl, PROTEIN_VS, PROTEIN_FS, 'protein');
    this.fanProg = createProgram(gl, FAN_VS, FAN_FS, 'fan');
    this.filterProg = createProgram(gl, BLUEFILTER_VS, BLUEFILTER_FS, 'bluefilter');
    this.oooColorsProg = createProgram(gl, OOOCOLORS_VS, OOOCOLORS_FS, 'ooo-colors-filter');
    this.arrowProg = createProgram(gl, ARROW_VS, ARROW_FS, 'cupid-arrow');
    this.heartProg = createProgram(gl, HEART_VS, HEART_FS, 'love-heart');
    this.boomerangProg = createProgram(gl, BOOMERANG_VS, BOOMERANG_FS, 'boomerang');
    this.waterProg = createProgram(gl, WATER_VS, WATER_FS, 'flood-water');
    this.kittyProg = createProgram(gl, KITTY_VS, KITTY_FS, 'kitty-planet');
    this.roodookenProg = createProgram(gl, ROODOUKEN_VS, ROODOUKEN_FS, 'roodooken');
    this.starPowerProg = createProgram(gl, STAR_POWER_VS, STAR_POWER_FS, 'star-power-sun');
    this.snowProg = createProgram(gl, SNOW_VS, SNOW_FS, 'snowflakes');
    this.rainProg = createProgram(gl, RAIN_VS, RAIN_FS, 'rain-streaks');
    this.leafProg = createProgram(gl, LEAF_VS, LEAF_FS, 'autumn-leaf');
    this.riftProg = createProgram(gl, RIFT_VS, RIFT_FS, 'rift-tear');
    this.spinProg = createProgram(gl, SPIN_VS, SPIN_FS, 'spin-vortex');
    this.ascensionProg = createProgram(gl, ASCENSION_VS, ASCENSION_FS, 'ascension-beam');
    this.sakuraTreeProg = createProgram(gl, SAKURA_VS, SAKURA_FS, 'sakura-tree');
    this.sakuraPetalProg = createProgram(gl, SAKURA_PETAL_VS, SAKURA_PETAL_FS, 'sakura-petal');
    this.discoProg = createProgram(gl, DISCO_VS, DISCO_FS, 'disco-planet');
    this.discoBeamProg = createProgram(gl, DISCO_BEAM_VS, DISCO_BEAM_FS, 'disco-beam');
    this.faunaProg = createProgram(gl, FAUNA_VS, FAUNA_FS, 'flood-fauna');
    this.glitchProg = createProgram(gl, GLITCH_VS, GLITCH_FS, 'glitch-planet');
    this.glitchBoltProg = createProgram(gl, GLITCH_BOLT_VS, GLITCH_BOLT_FS, 'glitch-bolt');
    this.iceProg = createProgram(gl, ICE_VS, ICE_FS, 'ice-crystal');
    this.freezeBeamProg = createProgram(gl, FREEZE_BEAM_VS, FREEZE_BEAM_FS, 'freeze-beam');
    this.beeProg = createProgram(gl, BEE_VS, BEE_FS, 'buzz-bee');
    this.buzzLimeProg = createProgram(gl, BUZZ_LIME_VS, BUZZ_LIME_FS, 'buzz-lime');
    this.robotoProg = createProgram(gl, ROBOTO_VS, ROBOTO_FS, 'roboto-mecha');
    this.charlieProg = createProgram(gl, CHARLIE_VS, CHARLIE_FS, 'charlie-bulldog');
    this.dumplingProg = createProgram(gl, DUMPLING_VS, DUMPLING_FS, 'dumpling');
    this.nukeProg = createProgram(gl, NUKE_VS, NUKE_FS, 'nuke-mushroom');
    this.coinProg = createProgram(gl, COIN_VS, COIN_FS, 'abundance-coin');

    // Planet programs (legacy types 0..7 + four sci-fi pattern-family groups)
    // are compiled asynchronously so the large procedural-noise shaders never
    // freeze the landing page on drivers with slow shader compilers (ANGLE
    // D3D11/HLSL). The asset loader waits for `whenPlanetShadersReady`.
    this.planetProgs = new Array(PLANET_PROGRAMS.length).fill(null);
    this.planetShadersReady = false;
    this.planetShaderDone = 0;
    this.planetShaderErrors = [];
    this._planetShaderWaiters = [];
    this._planetShaderItems = [];
    this._planetShaderTimer = null;
    this._startPlanetPrograms();

    this.emptyVao = gl.createVertexArray();
    // Extended arsenal renderer: makeover looks, billboard sprites, filters.
    this.extRenderer = initExtRenderer(gl);

    const bindAttrib = (loc, size, stride, offset, divisor = 0) => {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
      if (divisor) gl.vertexAttribDivisor(loc, divisor);
    };

    // ---------------------------------------------------------------- sphere
    const sphere = buildSphere(40, 26);
    this.sphereVao = gl.createVertexArray();
    gl.bindVertexArray(this.sphereVao);
    createBuffer(gl, gl.ARRAY_BUFFER, sphere.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, sphere.normals);
    bindAttrib(1, 3, 0, 0);
    createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, sphere.indices);
    this.sphereCount = sphere.indices.length;

    // ------------------------------------------------------------------ ring
    const ring = buildRing(1.22, 1.76, 128);
    this.ringVao = gl.createVertexArray();
    gl.bindVertexArray(this.ringVao);
    createBuffer(gl, gl.ARRAY_BUFFER, ring.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, ring.normals);
    bindAttrib(1, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, ring.uvs);
    bindAttrib(2, 2, 0, 0);
    createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, ring.indices);
    this.ringCount = ring.indices.length;

    // ------------------------------------------- shared star instance buffer
    this.starInstBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starInstBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(STAR_FLOATS), gl.STATIC_DRAW);

    // ------------------------------------------------------------- star mesh
    const star = buildStar();
    this.starVao = gl.createVertexArray();
    gl.bindVertexArray(this.starVao);
    createBuffer(gl, gl.ARRAY_BUFFER, star.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, star.normals);
    bindAttrib(1, 3, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starInstBuf);
    bindAttrib(2, 3, STAR_STRIDE, 0, 1);
    bindAttrib(3, 4, STAR_STRIDE, 12, 1);
    bindAttrib(4, 3, STAR_STRIDE, 28, 1);
    this.starVerts = star.count;

    // ------------------------------------------------------------- glow mesh
    this.glowVao = gl.createVertexArray();
    gl.bindVertexArray(this.glowVao);
    createBuffer(gl, gl.ARRAY_BUFFER, QUAD_CORNERS);
    bindAttrib(0, 2, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starInstBuf);
    bindAttrib(1, 3, STAR_STRIDE, 0, 1);
    bindAttrib(2, 4, STAR_STRIDE, 12, 1);
    bindAttrib(3, 3, STAR_STRIDE, 28, 1);

    // ------------------------------------------------------------ beam mesh
    this.beamData = new Float32Array(MAX_BEAMS * 4 * BEAM_STRIDE);
    this.beamVao = gl.createVertexArray();
    gl.bindVertexArray(this.beamVao);
    this.beamVbo = createBuffer(gl, gl.ARRAY_BUFFER, this.beamData, gl.DYNAMIC_DRAW);
    bindAttrib(0, 3, BEAM_STRIDE * 4, 0);
    bindAttrib(1, 2, BEAM_STRIDE * 4, 12);
    bindAttrib(2, 4, BEAM_STRIDE * 4, 20);
    const beamIdx = new Uint16Array(MAX_BEAMS * 6);
    for (let b = 0; b < MAX_BEAMS; b++) {
      const v = b * 4;
      const o = b * 6;
      beamIdx[o] = v;
      beamIdx[o + 1] = v + 1;
      beamIdx[o + 2] = v + 2;
      beamIdx[o + 3] = v + 2;
      beamIdx[o + 4] = v + 1;
      beamIdx[o + 5] = v + 3;
    }
    this.beamIbo = createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, beamIdx);

    // ------------------------------------- glowing thruster / comet trails
    // Dynamic additively-blended ribbons (camera-facing quads built on the CPU
    // from trail history): position, uv along/across, colour and flicker seed.
    this.trailData = new Float32Array(MAX_TRAIL_QUADS * 4 * TRAIL_STRIDE);
    this.trailVao = gl.createVertexArray();
    gl.bindVertexArray(this.trailVao);
    this.trailVbo = createBuffer(gl, gl.ARRAY_BUFFER, this.trailData, gl.DYNAMIC_DRAW);
    bindAttrib(0, 3, TRAIL_STRIDE * 4, 0);
    bindAttrib(1, 2, TRAIL_STRIDE * 4, 12);
    bindAttrib(2, 3, TRAIL_STRIDE * 4, 20);
    bindAttrib(3, 1, TRAIL_STRIDE * 4, 32);
    const trailIdx = new Uint16Array(MAX_TRAIL_QUADS * 6);
    for (let q = 0; q < MAX_TRAIL_QUADS; q++) {
      const v = q * 4;
      const o = q * 6;
      trailIdx[o] = v;
      trailIdx[o + 1] = v + 1;
      trailIdx[o + 2] = v + 2;
      trailIdx[o + 3] = v + 2;
      trailIdx[o + 4] = v + 1;
      trailIdx[o + 5] = v + 3;
    }
    this.trailIbo = createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, trailIdx);

    // ------------------------------------------ chain-lightning bolt ribbons
    this.lightningData = new Float32Array(MAX_LIGHTNING_QUADS * 4 * TRAIL_STRIDE);
    this.lightningVao = gl.createVertexArray();
    gl.bindVertexArray(this.lightningVao);
    this.lightningVbo = createBuffer(gl, gl.ARRAY_BUFFER, this.lightningData, gl.DYNAMIC_DRAW);
    bindAttrib(0, 3, TRAIL_STRIDE * 4, 0);
    bindAttrib(1, 2, TRAIL_STRIDE * 4, 12);
    bindAttrib(2, 3, TRAIL_STRIDE * 4, 20);
    bindAttrib(3, 1, TRAIL_STRIDE * 4, 32);
    const lightningIdx = new Uint16Array(MAX_LIGHTNING_QUADS * 6);
    for (let q = 0; q < MAX_LIGHTNING_QUADS; q++) {
      const v = q * 4;
      const o = q * 6;
      lightningIdx[o] = v;
      lightningIdx[o + 1] = v + 1;
      lightningIdx[o + 2] = v + 2;
      lightningIdx[o + 3] = v + 2;
      lightningIdx[o + 4] = v + 1;
      lightningIdx[o + 5] = v + 3;
    }
    this.lightningIbo = createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, lightningIdx);

    // ------------------------------------------ Mister Freeze beam ribbons
    // Same vertex layout as the lightning ribbons (pos3 + uv2 + color3 +
    // seed1): camera-facing additive icy beam segments growing to the target.
    this.freezeBeamData = new Float32Array(MAX_FREEZE_BEAM_QUADS * 4 * TRAIL_STRIDE);
    this.freezeBeamVao = gl.createVertexArray();
    gl.bindVertexArray(this.freezeBeamVao);
    this.freezeBeamVbo = createBuffer(gl, gl.ARRAY_BUFFER, this.freezeBeamData, gl.DYNAMIC_DRAW);
    bindAttrib(0, 3, TRAIL_STRIDE * 4, 0);
    bindAttrib(1, 2, TRAIL_STRIDE * 4, 12);
    bindAttrib(2, 3, TRAIL_STRIDE * 4, 20);
    bindAttrib(3, 1, TRAIL_STRIDE * 4, 32);
    const freezeBeamIdx = new Uint16Array(MAX_FREEZE_BEAM_QUADS * 6);
    for (let q = 0; q < MAX_FREEZE_BEAM_QUADS; q++) {
      const v = q * 4;
      const o = q * 6;
      freezeBeamIdx[o] = v;
      freezeBeamIdx[o + 1] = v + 1;
      freezeBeamIdx[o + 2] = v + 2;
      freezeBeamIdx[o + 3] = v + 2;
      freezeBeamIdx[o + 4] = v + 1;
      freezeBeamIdx[o + 5] = v + 3;
    }
    this.freezeBeamIbo = createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, freezeBeamIdx);

    // ----------------------------------------------------------- point mesh
    this.pointData = new Float32Array(MAX_POINTS * POINT_STRIDE);
    this.pointVao = gl.createVertexArray();
    gl.bindVertexArray(this.pointVao);
    this.pointVbo = createBuffer(gl, gl.ARRAY_BUFFER, this.pointData, gl.DYNAMIC_DRAW);
    bindAttrib(0, 3, POINT_STRIDE * 4, 0);
    bindAttrib(1, 4, POINT_STRIDE * 4, 12);
    bindAttrib(2, 1, POINT_STRIDE * 4, 28);

    // ------------------------------------------------------- spaceship meshes
    // Three differently shaped low-poly ships: position, normal, colour, glow.
    this.shipMeshes = SHIP_BUILDERS.map((build) => {
      const g = build();
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      createBuffer(gl, gl.ARRAY_BUFFER, g.positions);
      bindAttrib(0, 3, 0, 0);
      createBuffer(gl, gl.ARRAY_BUFFER, g.normals);
      bindAttrib(1, 3, 0, 0);
      createBuffer(gl, gl.ARRAY_BUFFER, g.colors);
      bindAttrib(2, 3, 0, 0);
      createBuffer(gl, gl.ARRAY_BUFFER, g.glows);
      bindAttrib(3, 1, 0, 0);
      return { vao, count: g.count };
    });

    // ------------------------------------------------------- powerup crystal
    const crystal = buildCrystal();
    this.crystalVao = gl.createVertexArray();
    gl.bindVertexArray(this.crystalVao);
    createBuffer(gl, gl.ARRAY_BUFFER, crystal.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, crystal.normals);
    bindAttrib(1, 3, 0, 0);
    this.crystalCount = crystal.count;

    // ------------------------------------------------------ thrown banana
    const banana = buildBanana();
    this.bananaVao = gl.createVertexArray();
    gl.bindVertexArray(this.bananaVao);
    createBuffer(gl, gl.ARRAY_BUFFER, banana.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, banana.normals);
    bindAttrib(1, 3, 0, 0);
    this.bananaCount = banana.count;
    this.bananaBodyCount = banana.bodyCount;
    this.bananaStemCount = banana.stemCount;
    this.bananaTipCount = banana.tipCount;

    // ------------------------------------------- mushrooms (red with white spots)
    const mushroom = buildMushroom();
    this.mushroomVao = gl.createVertexArray();
    gl.bindVertexArray(this.mushroomVao);
    createBuffer(gl, gl.ARRAY_BUFFER, mushroom.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, mushroom.normals);
    bindAttrib(1, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, mushroom.parts);
    bindAttrib(2, 1, 0, 0);
    this.mushroomCount = mushroom.count;

    // ------------------------------------------- beer bottle + glass shards
    const bottle = buildBeerBottle();
    this.bottleVao = gl.createVertexArray();
    gl.bindVertexArray(this.bottleVao);
    createBuffer(gl, gl.ARRAY_BUFFER, bottle.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, bottle.normals);
    bindAttrib(1, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, bottle.uvs);
    bindAttrib(2, 2, 0, 0);
    this.bottleCount = bottle.count;

    const shard = buildGlassShard();
    this.glassVao = gl.createVertexArray();
    gl.bindVertexArray(this.glassVao);
    createBuffer(gl, gl.ARRAY_BUFFER, shard.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, shard.normals);
    bindAttrib(1, 3, 0, 0);
    this.glassCount = shard.count;

    // procedural cream "Beer" paper label texture for the bottle
    const label = createBeerLabelTexture();
    const labelTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, labelTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, label.width, label.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, label.data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.beerLabelTex = labelTex;

    // ------------------------------------------- first-person protein bar
    const bar = buildProteinBar();
    this.barVao = gl.createVertexArray();
    gl.bindVertexArray(this.barVao);
    createBuffer(gl, gl.ARRAY_BUFFER, bar.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, bar.normals);
    bindAttrib(1, 3, 0, 0);
    this.barCount = bar.count;

    // ------------------------------------------- first-person handheld fan
    // pos3 + normal3 + colour3 + part1 (0 static, 1 spinning blades, 2 LED)
    const fanMesh = buildFan();
    this.fanVao = gl.createVertexArray();
    gl.bindVertexArray(this.fanVao);
    createBuffer(gl, gl.ARRAY_BUFFER, fanMesh.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, fanMesh.normals);
    bindAttrib(1, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, fanMesh.colors);
    bindAttrib(2, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, fanMesh.parts);
    bindAttrib(3, 1, 0, 0);
    this.fanCount = fanMesh.count;

    // -------------------------------------- Cupid arrow + love-heart quads
    const arrow = buildCupidArrow();
    this.arrowVao = gl.createVertexArray();
    gl.bindVertexArray(this.arrowVao);
    createBuffer(gl, gl.ARRAY_BUFFER, arrow.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, arrow.normals);
    bindAttrib(1, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, arrow.colors);
    bindAttrib(2, 3, 0, 0);
    this.arrowCount = arrow.count;

    this.heartData = new Float32Array(MAX_LOVE_HEARTS * 4 * HEART_FLOATS);
    this.heartVao = gl.createVertexArray();
    gl.bindVertexArray(this.heartVao);
    this.heartVbo = createBuffer(gl, gl.ARRAY_BUFFER, this.heartData, gl.DYNAMIC_DRAW);
    bindAttrib(0, 3, HEART_FLOATS * 4, 0);
    bindAttrib(1, 2, HEART_FLOATS * 4, 3 * 4);
    bindAttrib(2, 4, HEART_FLOATS * 4, 5 * 4);
    const heartIdx = new Uint16Array(MAX_LOVE_HEARTS * 6);
    for (let i = 0; i < MAX_LOVE_HEARTS; i++) {
      const v = i * 4, o = i * 6;
      heartIdx[o] = v; heartIdx[o + 1] = v + 1; heartIdx[o + 2] = v + 2;
      heartIdx[o + 3] = v; heartIdx[o + 4] = v + 2; heartIdx[o + 5] = v + 3;
    }
    createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, heartIdx);
    gl.bindVertexArray(null);

    // ------------------------------------------------------ boomerang mesh
    const boomerang = buildBoomerang();
    this.boomerangVao = gl.createVertexArray();
    gl.bindVertexArray(this.boomerangVao);
    createBuffer(gl, gl.ARRAY_BUFFER, boomerang.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, boomerang.normals);
    bindAttrib(1, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, boomerang.uvs);
    bindAttrib(2, 2, 0, 0);
    this.boomerangCount = boomerang.count;
    gl.bindVertexArray(null);

    // ----------------------------------------- flood ocean + snow/rain quads
    const water = buildWaterSurface({
      width: FLOOD_PLANE_WIDTH,
      depth: FLOOD_PLANE_DEPTH,
      segX: FLOOD_GRID_X,
      segZ: FLOOD_GRID_Z,
      centerX: 0,
      centerZ: FLOOD_PLANE_CENTER_Z,
    });
    this.waterVao = gl.createVertexArray();
    gl.bindVertexArray(this.waterVao);
    createBuffer(gl, gl.ARRAY_BUFFER, water.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, water.indices);
    this.waterCount = water.count;
    gl.bindVertexArray(null);

    // dynamic camera-facing quad batch: pos(3) uv(2) color(4), 6 indices / quad
    const makeQuadBatch = (maxQuads) => {
      const data = new Float32Array(maxQuads * 4 * WEATHER_FLOATS);
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const vbo = createBuffer(gl, gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      bindAttrib(0, 3, WEATHER_FLOATS * 4, 0);
      bindAttrib(1, 2, WEATHER_FLOATS * 4, 3 * 4);
      bindAttrib(2, 4, WEATHER_FLOATS * 4, 5 * 4);
      const idx = new Uint16Array(maxQuads * 6);
      for (let i = 0; i < maxQuads; i++) {
        const v = i * 4, o = i * 6;
        idx[o] = v; idx[o + 1] = v + 1; idx[o + 2] = v + 2;
        idx[o + 3] = v; idx[o + 4] = v + 2; idx[o + 5] = v + 3;
      }
      createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, idx);
      gl.bindVertexArray(null);
      return { vao, vbo, data };
    };
    this.snowBatch = makeQuadBatch(MAX_SNOWFLAKES);
    this.rainBatch = makeQuadBatch(MAX_RAINDROPS);
    this.leafBatch = makeQuadBatch(MAX_WIND_LEAVES);
    this.ascensionBatch = makeQuadBatch(MAX_ASCENSION_BEAMS);
    this.petalBatch = makeQuadBatch(MAX_SAKURA_PETALS);

    // ------------------------------------------- Sakura cherry blossom tree mesh
    // Bark trunk + branches + fluffy pink canopy blobs; pos3 + normal3 +
    // colour3 + blossom flag per vertex.
    const sakuraTree = buildSakuraTree();
    const treeVao = gl.createVertexArray();
    gl.bindVertexArray(treeVao);
    createBuffer(gl, gl.ARRAY_BUFFER, sakuraTree.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, sakuraTree.normals);
    bindAttrib(1, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, sakuraTree.colors);
    bindAttrib(2, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, sakuraTree.blossom);
    bindAttrib(3, 1, 0, 0);
    gl.bindVertexArray(null);
    this.sakuraTreeMesh = { vao: treeVao, count: sakuraTree.count };

    // ------------------------------------------ Disco light-cone mesh (unit)
    // Shared unit cone (apex at the origin, opening along -Y, base radius 1
    // at y = -1): each coloured spotlight cone is the same VAO drawn with a
    // per-beam model matrix from discoBeamMatrix().
    const cone = buildLightCone();
    const coneVao = gl.createVertexArray();
    gl.bindVertexArray(coneVao);
    createBuffer(gl, gl.ARRAY_BUFFER, cone.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, cone.normals);
    bindAttrib(1, 3, 0, 0);
    gl.bindVertexArray(null);
    this.discoBeamVao = coneVao;
    this.discoBeamCount = cone.count;

    // ------------------------------------- Flood fish + dolphin meshes -----
    // pos3 + normal3 + pattern1 (float): shared by the fish and dolphin meshes,
    // drawn with faunaProg + FAUNA_VS/FS while the flood water is active.
    const makeFaunaMesh = (mesh) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      createBuffer(gl, gl.ARRAY_BUFFER, mesh.positions);
      bindAttrib(0, 3, 0, 0);
      createBuffer(gl, gl.ARRAY_BUFFER, mesh.normals);
      bindAttrib(1, 3, 0, 0);
      createBuffer(gl, gl.ARRAY_BUFFER, mesh.pattern);
      bindAttrib(2, 1, 0, 0);
      gl.bindVertexArray(null);
      return { vao, count: mesh.count };
    };
    this.fishMesh = makeFaunaMesh(buildFish());
    this.dolphinMesh = makeFaunaMesh(buildDolphin());
    // Buzz Swarm bee mesh: pos3 + normal3 + pattern1 (0 body, 1 wing, 2 eye)
    this.beeMesh = makeFaunaMesh(buildBee());

    // Roboto mecha mesh: pos3 + normal3 + colour3 + part1 (0 body, 1 punching
    // arm, 2 emissive glow), drawn with robotoProg + ROBOTO_VS/FS.
    const roboto = buildRoboto();
    const robotoVao = gl.createVertexArray();
    gl.bindVertexArray(robotoVao);
    createBuffer(gl, gl.ARRAY_BUFFER, roboto.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, roboto.normals);
    bindAttrib(1, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, roboto.colors);
    bindAttrib(2, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, roboto.parts);
    bindAttrib(3, 1, 0, 0);
    gl.bindVertexArray(null);
    this.robotoMesh = { vao: robotoVao, count: roboto.count };

    // Charlie bulldog mesh: pos3 + normal3 + colour3 + part1 (0 body, 1 lower
    // jaw, 2 tongue, 3 stubby tail, 4 glossy eyes/nose, 5 gold collar tag),
    // drawn with charlieProg + CHARLIE_VS/FS.
    const charlie = buildCharlie();
    const charlieVao = gl.createVertexArray();
    gl.bindVertexArray(charlieVao);
    createBuffer(gl, gl.ARRAY_BUFFER, charlie.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, charlie.normals);
    bindAttrib(1, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, charlie.colors);
    bindAttrib(2, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, charlie.parts);
    bindAttrib(3, 1, 0, 0);
    gl.bindVertexArray(null);
    this.charlieMesh = { vao: charlieVao, count: charlie.count };

    // Dumpling mesh: pos3 + normal3 (pleated dough shading is in DUMPLING_FS),
    // reused for flying dumpling projectiles, spaceships and planets turned into
    // dumplings by the Dumpling weapon makeover.
    const dumpling = buildDumpling();
    const dumplingVao = gl.createVertexArray();
    gl.bindVertexArray(dumplingVao);
    createBuffer(gl, gl.ARRAY_BUFFER, dumpling.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, dumpling.normals);
    bindAttrib(1, 3, 0, 0);
    gl.bindVertexArray(null);
    this.dumplingMesh = { vao: dumplingVao, count: dumpling.count };

    // Nuke mushroom-cloud meshes: pos3 + normal3 + uv2 for the toroidal cap,
    // billowing stem, ground-surge ring and Wilson condensation ring, drawn
    // with nukeProg + NUKE_VS/FS.
    const makeNukeMesh = (mesh) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      createBuffer(gl, gl.ARRAY_BUFFER, mesh.positions);
      bindAttrib(0, 3, 0, 0);
      createBuffer(gl, gl.ARRAY_BUFFER, mesh.normals);
      bindAttrib(1, 3, 0, 0);
      createBuffer(gl, gl.ARRAY_BUFFER, mesh.uvs);
      bindAttrib(2, 2, 0, 0);
      gl.bindVertexArray(null);
      return { vao, count: mesh.count };
    };
    this.nukeCapMesh = makeNukeMesh(buildNukeCap());
    this.nukeStemMesh = makeNukeMesh(buildNukeStem());
    this.nukeBaseMesh = makeNukeMesh(buildNukeBaseSurge());
    this.nukeRingMesh = makeNukeMesh(buildNukeCondensationRing());

    // ------------------------------------------ Mister Freeze ice meshes ----
    // pos3 + normal3: the unit hanging icicle and the unit faceted ice shard,
    // both drawn with iceProg + ICE_VS/FS (per-icicle/per-shard model matrix,
    // colour, alpha and seed).
    const makeIceMesh = (mesh) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      createBuffer(gl, gl.ARRAY_BUFFER, mesh.positions);
      bindAttrib(0, 3, 0, 0);
      createBuffer(gl, gl.ARRAY_BUFFER, mesh.normals);
      bindAttrib(1, 3, 0, 0);
      gl.bindVertexArray(null);
      return { vao, count: mesh.count };
    };
    this.icicleMesh = makeIceMesh(buildIcicle());
    this.iceShardMesh = makeIceMesh(buildIceShard());
    // Abundance gold coin mesh: pos3 + normal3 (embossed relief is in COIN_FS)
    this.coinMesh = makeIceMesh(buildGoldCoin());

    // -------------------------- Come Over Here chain links + spear head meshes
    const chainLink = buildChainLink();
    this.chainLinkVao = gl.createVertexArray();
    gl.bindVertexArray(this.chainLinkVao);
    createBuffer(gl, gl.ARRAY_BUFFER, chainLink.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, chainLink.normals);
    bindAttrib(1, 3, 0, 0);
    this.chainLinkCount = chainLink.count;

    const spearHead = buildSpearHead();
    this.spearHeadVao = gl.createVertexArray();
    gl.bindVertexArray(this.spearHeadVao);
    createBuffer(gl, gl.ARRAY_BUFFER, spearHead.positions);
    bindAttrib(0, 3, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, spearHead.normals);
    bindAttrib(1, 3, 0, 0);
    this.spearHeadCount = spearHead.count;

    // Camera-facing quad shared by the billboard effects (Rift tears, rift-bolts,
    // Spin vortex bolts and vortex auras): 6 verts, 2D corner + UV.
    const rqPos = new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]);
    const rqUv = new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]);
    this.billboardQuadVao = gl.createVertexArray();
    gl.bindVertexArray(this.billboardQuadVao);
    createBuffer(gl, gl.ARRAY_BUFFER, rqPos);
    bindAttrib(0, 2, 0, 0);
    createBuffer(gl, gl.ARRAY_BUFFER, rqUv);
    bindAttrib(1, 2, 0, 0);
    gl.bindVertexArray(null);
    this.riftQuadVao = this.billboardQuadVao;

    // -------------------------------------------- powerup halos (glow quads)
    this.haloData = new Float32Array(MAX_HALOS * HALO_FLOATS);
    this.haloVao = gl.createVertexArray();
    gl.bindVertexArray(this.haloVao);
    createBuffer(gl, gl.ARRAY_BUFFER, QUAD_CORNERS);
    bindAttrib(0, 2, 0, 0);
    this.haloInstBuf = createBuffer(gl, gl.ARRAY_BUFFER, this.haloData, gl.DYNAMIC_DRAW);
    bindAttrib(1, 3, HALO_FLOATS * 4, 0, 1);
    bindAttrib(2, 4, HALO_FLOATS * 4, 12, 1);
    bindAttrib(3, 3, HALO_FLOATS * 4, 28, 1);

    // ------------------------------------------------------ fireball sprites
    // Instanced camera-facing quads: base quad corners (loc 0) + a dynamic
    // instance buffer with centre, size, animation progress and spin.
    this.fireballData = new Float32Array(MAX_FIREBALL_SPRITES * FIREBALL_STRIDE);
    this.fireballVao = gl.createVertexArray();
    gl.bindVertexArray(this.fireballVao);
    createBuffer(gl, gl.ARRAY_BUFFER, QUAD_CORNERS);
    bindAttrib(0, 2, 0, 0);
    this.fireballInstBuf = createBuffer(gl, gl.ARRAY_BUFFER, this.fireballData, gl.DYNAMIC_DRAW);
    bindAttrib(1, 3, FIREBALL_STRIDE * 4, 0, 1);
    bindAttrib(2, 4, FIREBALL_STRIDE * 4, 12, 1);
    bindAttrib(3, 1, FIREBALL_STRIDE * 4, 28, 1);

    // ------------------------------------------------------- flame sprites
    // Same billboard layout/program as the fireballs, with its own larger
    // dynamic instance buffer and the looping flame atlas texture.
    this.flameData = new Float32Array(MAX_FLAME_SPRITES * FIREBALL_STRIDE);
    this.flameVao = gl.createVertexArray();
    gl.bindVertexArray(this.flameVao);
    createBuffer(gl, gl.ARRAY_BUFFER, QUAD_CORNERS);
    bindAttrib(0, 2, 0, 0);
    this.flameInstBuf = createBuffer(gl, gl.ARRAY_BUFFER, this.flameData, gl.DYNAMIC_DRAW);
    bindAttrib(1, 3, FIREBALL_STRIDE * 4, 0, 1);
    bindAttrib(2, 4, FIREBALL_STRIDE * 4, 12, 1);
    bindAttrib(3, 1, FIREBALL_STRIDE * 4, 28, 1);

    // ---------------------------------------------------------- smoke puffs
    this.smokeData = new Float32Array(MAX_SMOKE * SMOKE_STRIDE);
    this.smokeVao = gl.createVertexArray();
    gl.bindVertexArray(this.smokeVao);
    createBuffer(gl, gl.ARRAY_BUFFER, QUAD_CORNERS);
    bindAttrib(0, 2, 0, 0);
    this.smokeInstBuf = createBuffer(gl, gl.ARRAY_BUFFER, this.smokeData, gl.DYNAMIC_DRAW);
    bindAttrib(1, 3, SMOKE_STRIDE * 4, 0, 1);
    bindAttrib(2, 4, SMOKE_STRIDE * 4, 12, 1);

    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  // ------------------------------------------------------ async planet shaders

  _startPlanetPrograms() {
    const gl = this.gl;
    for (let i = 0; i < PLANET_PROGRAMS.length; i++) {
      const spec = PLANET_PROGRAMS[i];
      const handle = createProgramAsync(gl, PLANET_VS, spec.source, 'planet-' + spec.key);
      this._planetShaderItems.push({ index: i, spec, handle, settled: false });
    }
    this._pollPlanetShaders();
    if (!this.planetShadersReady) {
      this._planetShaderTimer = setInterval(() => this._pollPlanetShaders(), 24);
    }
  }

  // Non-blocking poll of the parallel-compiled planet programs.
  _pollPlanetShaders() {
    if (this.planetShadersReady) return;
    let changed = false;
    for (const item of this._planetShaderItems) {
      if (item.settled) continue;
      try {
        if (!item.handle.poll()) continue;
      } catch (err) {
        item.handle.error = err;
      }
      item.settled = true;
      changed = true;
      if (item.handle.program) {
        this.planetProgs[item.index] = item.handle.program;
      } else {
        const err = item.handle.error || new Error('planet shader ' + item.spec.key + ' failed to compile');
        this.planetShaderErrors.push(err);
        console.error(err);
      }
      this.planetShaderDone++;
    }
    if (changed) {
      const frac = this.planetShaderDone / Math.max(1, this._planetShaderItems.length);
      for (const w of this._planetShaderWaiters) {
        if (typeof w.onProgress === 'function') {
          try {
            w.onProgress(this.planetShadersReady ? 1 : frac);
          } catch (_) {
            /* ignore listener errors */
          }
        }
      }
    }
    if (this.planetShaderDone >= this._planetShaderItems.length) this._finishPlanetPrograms();
  }

  _finishPlanetPrograms() {
    if (this.planetShadersReady) return;
    this.planetShadersReady = true;
    if (this._planetShaderTimer) {
      clearInterval(this._planetShaderTimer);
      this._planetShaderTimer = null;
    }
    // If the legacy program failed, fall back to any compiled planet program so
    // the game still renders.
    if (!this.planetProgs[0]) {
      this.planetProgs[0] = this.planetProgs.find(Boolean) || null;
    }
    const waiters = this._planetShaderWaiters;
    this._planetShaderWaiters = [];
    for (const w of waiters) {
      if (typeof w.onProgress === 'function') {
        try {
          w.onProgress(1);
        } catch (_) {
          /* ignore */
        }
      }
      w.resolve(1);
    }
  }

  // Resolves with 1 once every planet shader program has finished compiling
  // (or failed); calls `onProgress(fraction 0..1)` as programs complete.
  whenPlanetShadersReady(onProgress) {
    const total = Math.max(1, this._planetShaderItems.length);
    if (this.planetShadersReady) {
      if (typeof onProgress === 'function') {
        try {
          onProgress(1);
        } catch (_) {
          /* ignore */
        }
      }
      return Promise.resolve(1);
    }
    if (typeof onProgress === 'function') {
      try {
        onProgress(this.planetShaderDone / total);
      } catch (_) {
        /* ignore */
      }
    }
    return new Promise((resolve) => {
      this._planetShaderWaiters.push({ onProgress, resolve });
    });
  }

  // Program that renders a planet / debris chunk of the given type + pattern.
  planetProgFor(type, pattern) {
    const progs = this.planetProgs;
    if (!progs || progs.length === 0) return null;
    const idx = planetProgramIndex(type, pattern);
    return progs[idx] || progs[0] || null;
  }

  // Upload the procedurally generated smoke-puff atlas (for missile trails).
  setSmokeAtlas(atlas) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, atlas.width, atlas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, atlas.data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.smokeAtlasTex = tex;
    this.smokeMeta = {
      cols: atlas.cols,
      rows: atlas.rows,
      width: atlas.width,
      height: atlas.height,
      frameSize: atlas.frameSize,
    };
  }

  // Upload the procedural equirectangular environment map (metallic car-paint
  // reflections on the powerup crystals). Mipmapped so shaders can sample
  // blurrier levels for the metallic base layer and sharpest for the clearcoat.
  setEnvironmentMap(env) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, env.width, env.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, env.data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.envTex = tex;
  }

  // Wave uniforms shared by the star and star-glow shaders: an outward-moving
  // sine wave y = amp * envelope * sin(k * r - omega * age).
  applyWaveUniforms(prog, wave) {
    const gl = this.gl;
    if (wave) {
      gl.uniform3f(prog.u('uWaveOrigin'), wave.x, wave.y, wave.z);
      gl.uniform1f(prog.u('uWaveAmp'), wave.amp * waveStarEnvelope(wave));
      gl.uniform1f(prog.u('uWaveK'), WAVE_SINE_K);
      gl.uniform1f(prog.u('uWavePhase'), WAVE_SINE_OMEGA * wave.age);
    } else {
      gl.uniform3f(prog.u('uWaveOrigin'), 0, 0, 0);
      gl.uniform1f(prog.u('uWaveAmp'), 0);
      gl.uniform1f(prog.u('uWaveK'), 1);
      gl.uniform1f(prog.u('uWavePhase'), 0);
    }
  }

  // Imploder uniforms shared by the star and star-glow shaders: mode 1 pulls
  // every star spherically into the origin (suction), mode 2 blasts the old
  // stars outward from the origin. uStarFade is uploaded separately because it
  // also fades freshly generated star fields in.
  applyImploderUniforms(prog, imploder) {
    const gl = this.gl;
    if (imploder) {
      const phase = imploderPhase(imploder);
      gl.uniform3f(prog.u('uImploderOrigin'), imploder.x, imploder.y, imploder.z);
      if (phase === 'implode') {
        gl.uniform1f(prog.u('uImploderMode'), 1);
        gl.uniform1f(prog.u('uImploderT'), imploderSuckProgress(imploder));
      } else {
        gl.uniform1f(prog.u('uImploderMode'), 2);
        gl.uniform1f(prog.u('uImploderT'), imploderBurstProgress(imploder));
      }
    } else {
      gl.uniform3f(prog.u('uImploderOrigin'), 0, 0, 0);
      gl.uniform1f(prog.u('uImploderMode'), 0);
      gl.uniform1f(prog.u('uImploderT'), 0);
    }
  }

  // Upload the procedurally generated animated fireball sprite-sheet atlas.
  setFireballAtlas(atlas) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, atlas.width, atlas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, atlas.data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.fireballAtlasTex = tex;
    this.fireballMeta = {
      frames: atlas.frames,
      cols: atlas.cols,
      rows: atlas.rows,
      width: atlas.width,
      height: atlas.height,
      frameSize: atlas.frameSize,
    };
  }

  // Upload the procedurally generated looping flame sprite-sheet atlas.
  setFlameAtlas(atlas) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, atlas.width, atlas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, atlas.data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.flameAtlasTex = tex;
    this.flameMeta = {
      frames: atlas.frames,
      cols: atlas.cols,
      rows: atlas.rows,
      width: atlas.width,
      height: atlas.height,
      frameSize: atlas.frameSize,
    };
  }

  setStars(starField) {
    const gl = this.gl;
    this.starCount = starField.count | 0;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starInstBuf);
    gl.bufferData(gl.ARRAY_BUFFER, starField.data, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  // Upload the Voronoi fracture patterns used for planet debris.
  // Each pattern: { positions, normals, cuts, chunks: [{ firstVertex, vertexCount, ... }] }
  setFractureLibrary(library) {
    const gl = this.gl;
    const patterns = library && library.patterns ? library.patterns : library || [];
    this.fracturePatterns = patterns.map((pat) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);

      createBuffer(gl, gl.ARRAY_BUFFER, pat.positions);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

      createBuffer(gl, gl.ARRAY_BUFFER, pat.normals);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

      createBuffer(gl, gl.ARRAY_BUFFER, pat.cuts);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0);

      createBuffer(gl, gl.ARRAY_BUFFER, pat.planetPositions);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 0, 0);

      gl.bindVertexArray(null);
      return { vao, chunks: pat.chunks };
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  // Upload the blocky spaceship demolition patterns (ship-fracture.js). Each
  // pattern is drawn with the ship hull shader (position, normal, colour,
  // glow per vertex); every block is flat-shaded box geometry relative to its
  // own centroid, matching the attribute layout of the intact ship meshes.
  setShipDebrisLibrary(library) {
    const gl = this.gl;
    const patterns = library && library.patterns ? library.patterns : library || [];
    this.shipDebrisPatterns = patterns.map((pat) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);

      createBuffer(gl, gl.ARRAY_BUFFER, pat.positions);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

      createBuffer(gl, gl.ARRAY_BUFFER, pat.normals);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

      createBuffer(gl, gl.ARRAY_BUFFER, pat.colors);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);

      createBuffer(gl, gl.ARRAY_BUFFER, pat.glows);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0);

      gl.bindVertexArray(null);
      return { vao, chunks: pat.chunks };
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  planetModel(planet, time) {
    // Mister Freeze: while frozen the bob is held exactly where it was so
    // the whole planet (sphere + rings + attached icicles) stops animating.
    const bobY = planet.frozen
      ? planet.freezeBobY || 0
      : Math.sin(time * planet.bobSpeed + planet.bobPhase) * planet.bobAmp;
    // Charlie fear: planets barked at tremble (deterministic jitter + roll).
    const shake = charlieShakeOffset(planet.charlieFear || 0, time, planet.seed || 0);
    const s = planet.radius * planet.scaleMul * (planet.suckScale ?? 1); // Rift suction shrinks it to zero
    // Spin weapon: extra world-vertical rotation (spinAngle) and world-Y squash
    // (spinSquash) that flattens the planet into a disc. Both are 0/1 when idle.
    const squash = planet.spinSquash ?? 1;
    const extraSpin = planet.spinAngle ?? 0;
    // Dance weapon: beat-synced bounce (danceY) + playful rock (danceRoll).
    // Both are 0 when nobody is dancing.
    const danceY = planet.danceY || 0;
    const danceRoll = planet.danceRoll || 0;
    // Glitch weapon: cumulative 90° turns around world X / Y / Z (all 0 when
    // the planet has never been hit by a Glitch dart).
    const glitchRX = planet.glitchRotX || 0;
    const glitchRY = planet.glitchRotY || 0;
    const glitchRZ = planet.glitchRotZ || 0;
    return m4mulChain(
      m4translation(shake.x, shake.y, shake.z),
      m4translation(planet.x, planet.y + bobY + danceY, planet.z),
      m4rotX(glitchRX),
      m4rotY(glitchRY),
      m4rotZ(glitchRZ),
      m4rotZ(shake.roll),
      m4rotZ(danceRoll),
      m4scale(1, squash, 1),
      m4rotY(extraSpin),
      m4rotX(planet.tiltX),
      m4rotZ(planet.tiltZ),
      m4rotY(planet.spin),
      m4scale(s)
    );
  }

  // Desktop-only background (simulated deep space + floor grid).
  renderBackground({ invViewProj, camPos }) {
    const gl = this.gl;
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);

    const p = this.bgProg;
    p.use();
    gl.uniformMatrix4fv(p.u('uInvViewProj'), false, invViewProj);
    gl.uniform3fv(p.u('uCamPos'), camPos);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);

    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
  }

  // Builds camera-facing love-heart billboard quads from game.loveHearts.
  // Each heart pops in, floats with a gentle flutter/rotation, and fades out
  // as life approaches zero. Returns the number of quads written.
  buildHeartQuads(hearts, viewMatrix) {
    const data = this.heartData;
    let quads = 0;
    if (!hearts || hearts.length === 0) return 0;
    const rx = viewMatrix[0], ry = viewMatrix[4], rz = viewMatrix[8];
    const ux = viewMatrix[1], uy = viewMatrix[5], uz = viewMatrix[9];
    for (const h of hearts) {
      if (quads >= MAX_LOVE_HEARTS) break;
      const k = Math.max(0, Math.min(1, h.life / (h.maxLife || 1)));
      const age = h.age || 0;
      const pop = Math.min(1, age / 0.16);
      const popScale = 0.55 + 0.45 * (1 - Math.pow(1 - pop, 3));
      const alpha = (h.alpha ?? 1) * Math.min(1, age / 0.12) * Math.min(1, k / 0.42);
      if (alpha <= 0.008) continue;
      const half = (h.size || 0.1) * 1.22 * popScale;
      const c = Math.cos(h.rot || 0), s = Math.sin(h.rot || 0);
      // camera right/up rotated in-plane for a gentle wobble
      const ax = rx * c + ux * s, ay = ry * c + uy * s, az = rz * c + uz * s;
      const bx = -rx * s + ux * c, by = -ry * s + uy * c, bz = -rz * s + uz * c;
      const col = h.color || [1.0, 0.25, 0.45];
      let o = quads * 4 * HEART_FLOATS;
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (const [cu, cv] of corners) {
        data[o++] = h.x + ax * cu * half + bx * cv * half;
        data[o++] = h.y + ay * cu * half + by * cv * half;
        data[o++] = h.z + az * cu * half + bz * cv * half;
        data[o++] = cu * 0.5 + 0.5;
        data[o++] = cv * 0.5 + 0.5;
        data[o++] = col[0];
        data[o++] = col[1];
        data[o++] = col[2];
        data[o++] = alpha;
      }
      quads++;
    }
    return quads;
  }

  // Camera-facing soft snowflake billboards from game.snow.flakes.
  buildSnowQuads(snow, viewMatrix) {
    const flakes = snow && snow.flakes;
    if (!flakes || flakes.length === 0) return 0;
    const data = this.snowBatch.data;
    let quads = 0;
    const intensity = snow.intensity ?? 1;
    const rx = viewMatrix[0], ry = viewMatrix[4], rz = viewMatrix[8];
    const ux = viewMatrix[1], uy = viewMatrix[5], uz = viewMatrix[9];
    for (const f of flakes) {
      if (quads >= MAX_SNOWFLAKES) break;
      const alpha = (f.alpha ?? 1) * intensity;
      if (alpha <= 0.008) continue;
      const half = (f.size || 0.03) * 1.15;
      const c = Math.cos(f.rot || 0), s = Math.sin(f.rot || 0);
      const ax = rx * c + ux * s, ay = ry * c + uy * s, az = rz * c + uz * s;
      const bx = -rx * s + ux * c, by = -ry * s + uy * c, bz = -rz * s + uz * c;
      const col = f.color || [1, 1, 1];
      let o = quads * 4 * WEATHER_FLOATS;
      const corners = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
      for (const [cu, cv, u, v] of corners) {
        data[o++] = f.x + ax * cu * half + bx * cv * half;
        data[o++] = f.y + ay * cu * half + by * cv * half;
        data[o++] = f.z + az * cu * half + bz * cv * half;
        data[o++] = u;
        data[o++] = v;
        data[o++] = col[0];
        data[o++] = col[1];
        data[o++] = col[2];
        data[o++] = alpha;
      }
      quads++;
    }
    return quads;
  }

  // Camera-facing rain streak ribbons from game.rain.drops: each drop runs from
  // its head backward along its velocity (up toward the sky, so the bright head
  // leads the fall) and is widened perpendicular to the view direction.
  buildRainQuads(rain, camPos, viewMatrix) {
    const drops = rain && rain.drops;
    if (!drops || drops.length === 0) return 0;
    const data = this.rainBatch.data;
    let quads = 0;
    const intensity = rain.intensity ?? 1;
    const rx = viewMatrix[0], ry = viewMatrix[4], rz = viewMatrix[8];
    for (const d of drops) {
      if (quads >= MAX_RAINDROPS) break;
      const alpha = (d.alpha ?? 0.8) * intensity;
      if (alpha <= 0.008) continue;
      let dx = d.vx, dy = d.vy, dz = d.vz;
      const vl = Math.hypot(dx, dy, dz) || 1;
      dx /= vl; dy /= vl; dz /= vl;
      const len = d.length ?? 0.4;
      const hx = d.x, hy = d.y, hz = d.z;
      const tx = hx - dx * len, ty = hy - dy * len, tz = hz - dz * len;
      const vx = camPos[0] - hx, vy = camPos[1] - hy, vz = camPos[2] - hz;
      let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx;
      const sl = Math.hypot(sx, sy, sz);
      if (sl < 1e-5) { sx = rx; sy = ry; sz = rz; } else { sx /= sl; sy /= sl; sz /= sl; }
      const hw = (d.width ?? 0.009) * 0.5;
      const col = d.color || [0.72, 0.86, 1.0];
      let o = quads * 4 * WEATHER_FLOATS;
      const corners = [
        [hx - sx * hw, hy - sy * hw, hz - sz * hw, 0, 0],
        [hx + sx * hw, hy + sy * hw, hz + sz * hw, 1, 0],
        [tx + sx * hw, ty + sy * hw, tz + sz * hw, 1, 1],
        [tx - sx * hw, ty - sy * hw, tz - sz * hw, 0, 1],
      ];
      for (const [px, py, pz, u, v] of corners) {
        data[o++] = px; data[o++] = py; data[o++] = pz;
        data[o++] = u; data[o++] = v;
        data[o++] = col[0]; data[o++] = col[1]; data[o++] = col[2]; data[o++] = alpha;
      }
      quads++;
    }
    return quads;
  }

  // Camera-facing autumn leaf billboards from game.wind.leaves.
  buildLeafQuads(wind, viewMatrix) {
    const leaves = wind && wind.leaves;
    if (!leaves || leaves.length === 0) return 0;
    const data = this.leafBatch.data;
    let quads = 0;
    const intensity = wind.intensity ?? 1;
    const rx = viewMatrix[0], ry = viewMatrix[4], rz = viewMatrix[8];
    const ux = viewMatrix[1], uy = viewMatrix[5], uz = viewMatrix[9];
    for (const f of leaves) {
      if (quads >= MAX_WIND_LEAVES) break;
      const alpha = (f.alpha ?? 1) * intensity;
      if (alpha <= 0.008) continue;
      const half = (f.size || 0.09) * 1.12;
      const c = Math.cos(f.rot || 0), s = Math.sin(f.rot || 0);
      const ax = rx * c + ux * s, ay = ry * c + uy * s, az = rz * c + uz * s;
      const bx = -rx * s + ux * c, by = -ry * s + uy * c, bz = -rz * s + uz * c;
      const col = f.color || [0.93, 0.45, 0.09];
      let o = quads * 4 * WEATHER_FLOATS;
      const corners = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
      for (const [cu, cv, u, v] of corners) {
        data[o++] = f.x + ax * cu * half + bx * cv * half;
        data[o++] = f.y + ay * cu * half + by * cv * half;
        data[o++] = f.z + az * cu * half + bz * cv * half;
        data[o++] = u;
        data[o++] = v;
        data[o++] = col[0];
        data[o++] = col[1];
        data[o++] = col[2];
        data[o++] = alpha;
      }
      quads++;
    }
    return quads;
  }

  // Camera-facing vertical light pillars from the sky for the Ascension weapon:
  // one per planet being lifted. Each quad runs from just below the planet's
  // centre up to ASCENSION_BEAM_TOP metres above the room's ceiling, widened
  // horizontally perpendicular to the view direction. vUv.y = 0 at the planet
  // end and 1 at the top; alpha comes from ascension.beamAlpha.
  buildAscensionQuads(ascension, camPos) {
    const targets = ascension && ascension.targets;
    if (!targets || targets.length === 0) return 0;
    const alpha = ascension.beamAlpha ?? 1;
    if (alpha <= 0.004) return 0;
    const data = this.ascensionBatch.data;
    const topY = (ascension.ceilingY ?? 3.0) + ASCENSION_BEAM_TOP;
    const col = ASCENSION_COLOR;
    let quads = 0;
    for (const p of targets) {
      if (quads >= MAX_ASCENSION_BEAMS) break;
      const radius = p.radius || 0.22;
      const baseY = p.y - radius * 0.35;
      const height = topY - baseY;
      if (height <= 0.05) continue;
      const halfW = radius * ASCENSION_BEAM_WIDTH + ASCENSION_BEAM_PAD;
      // horizontal side vector perpendicular to the horizontal view direction
      let vx = camPos[0] - p.x;
      let vz = camPos[2] - p.z;
      const vl = Math.hypot(vx, vz);
      if (vl < 1e-5) {
        vx = 0;
        vz = -1;
      } else {
        vx /= vl;
        vz /= vl;
      }
      const sx = vz, sz = -vx;
      let o = quads * 4 * WEATHER_FLOATS;
      const corners = [
        [p.x - sx * halfW, baseY, p.z - sz * halfW, 0, 0],
        [p.x + sx * halfW, baseY, p.z + sz * halfW, 1, 0],
        [p.x + sx * halfW, topY, p.z + sz * halfW, 1, 1],
        [p.x - sx * halfW, topY, p.z - sz * halfW, 0, 1],
      ];
      for (const [px, py, pz, u, v] of corners) {
        data[o++] = px;
        data[o++] = py;
        data[o++] = pz;
        data[o++] = u;
        data[o++] = v;
        data[o++] = col[0];
        data[o++] = col[1];
        data[o++] = col[2];
        data[o++] = alpha;
      }
      quads++;
    }
    return quads;
  }

  // Camera-facing cherry blossom petal billboards from game.sakura.petals:
  // each petal is a rotated quad (UV 0..1, v = 0 at the base, v = 1 at the
  // notched tip) coloured with its own pastel pink and alpha (fades near the
  // floor / end of life and with the tree's fade-out).
  buildSakuraPetalQuads(sakura, viewMatrix) {
    const petals = sakura && sakura.petals;
    if (!petals || petals.length === 0) return 0;
    const data = this.petalBatch.data;
    let quads = 0;
    const rx = viewMatrix[0], ry = viewMatrix[4], rz = viewMatrix[8];
    const ux = viewMatrix[1], uy = viewMatrix[5], uz = viewMatrix[9];
    const treeAlpha = sakura.alpha ?? 1;
    for (const f of petals) {
      if (quads >= MAX_SAKURA_PETALS) break;
      const alpha = (f.alpha ?? 1) * treeAlpha;
      if (alpha <= 0.008) continue;
      const half = f.size || 0.07;
      const c = Math.cos(f.rot || 0), s = Math.sin(f.rot || 0);
      const ax = rx * c + ux * s, ay = ry * c + uy * s, az = rz * c + uz * s;
      const bx = -rx * s + ux * c, by = -ry * s + uy * c, bz = -rz * s + uz * c;
      const col = f.color || [1.0, 0.72, 0.83];
      let o = quads * 4 * WEATHER_FLOATS;
      const corners = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
      for (const [cu, cv, u, v] of corners) {
        data[o++] = f.x + ax * cu * half + bx * cv * half;
        data[o++] = f.y + ay * cu * half + by * cv * half;
        data[o++] = f.z + az * cu * half + bz * cv * half;
        data[o++] = u;
        data[o++] = v;
        data[o++] = col[0];
        data[o++] = col[1];
        data[o++] = col[2];
        data[o++] = alpha;
      }
      quads++;
    }
    return quads;
  }

  renderView({
    viewProj,
    viewMatrix,
    projMatrix,
    camPos,
    viewportX = 0,
    viewportY = 0,
    viewportH,
    viewportW,
    eye = 'none',
    time,
    planets,
    effects,
    aimBeams,
    debris,
    explosions,
    flames,
    powerups,
    bananas,
    watermelons,
    mushrooms,
    beerBottles,
    glassShards,
    cupidArrows,
    loveHearts,
    boomerangs,
    roodookens,
    suns,
    comeOverHereSpears,
    flood,
    snow,
    rain,
    wind,
    rift,
    riftBolts,
    spin,
    spinBolts,
    glitchBolts,
    freezes,
    iceShards,
    buzzSwarms,
    robotos,
    charlies,
    nukes,
    abundance,
    oooColors,
    dance,
    ascension,
    sakura,
    disco,
    stickies,
    stickyShards,
    basketballs,
    shotBeams,
    smoke,
    wave,
    imploder,
    starFade,
    lightningArcs,
    ships,
    comets,
    proteinBar,
    fan,
    ext,
  }) {
    const gl = this.gl;
    const fade = starFade === undefined ? 1 : Math.max(0, Math.min(1, starFade));
    // Per-eye viewport guard: in XR each eye is rendered with its own
    // XRWebGLLayer viewport (left/right regions of the shared framebuffer).
    // Everything in this view - including full-screen HUD/filter passes and
    // depth clears for held items - must stay inside this eye's rectangle so
    // eyes can never bleed into or swap with each other.
    const eyeX = Number.isFinite(viewportX) ? viewportX : 0;
    const eyeY = Number.isFinite(viewportY) ? viewportY : 0;
    const hasEyeViewport = viewportW > 0 && viewportH > 0;
    if (hasEyeViewport) {
      gl.viewport(eyeX, eyeY, viewportW, viewportH);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(eyeX, eyeY, viewportW, viewportH);
    }
    // Re-apply this eye's viewport right before a full-screen HUD/filter pass
    // (screen-space overlays are drawn into each eye identically, never
    // offset or mirrored between eyes).
    const bindFullscreenPass = () => {
      if (!hasEyeViewport) return;
      gl.viewport(eyeX, eyeY, viewportW, viewportH);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(eyeX, eyeY, viewportW, viewportH);
    };
    // gl.clear() ignores the viewport and only honours the scissor box: clear
    // depth inside this eye's rectangle only (held HUD items Protein Bar/Fan
    // use a cleared depth buffer so they stay in front of the scene).
    const clearDepthInEye = () => {
      if (!hasEyeViewport) { gl.clear(gl.DEPTH_BUFFER_BIT); return; }
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(eyeX, eyeY, viewportW, viewportH);
      gl.clear(gl.DEPTH_BUFFER_BIT);
    };

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);

    // ------------------------------------------------------------ stars solid
    if (this.starCount > 0) {
      const p = this.starProg;
      p.use();
      gl.uniformMatrix4fv(p.u('uViewProj'), false, viewProj);
      gl.uniform1f(p.u('uTime'), time);
      gl.uniform3fv(p.u('uCamPos'), camPos);
      this.applyWaveUniforms(p, wave);
      this.applyImploderUniforms(p, imploder);
      gl.uniform1f(p.u('uStarFade'), fade);
      gl.bindVertexArray(this.starVao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, this.starVerts, this.starCount);
    }

    // ------------------------------------------------------------- stars glow
    if (this.starCount > 0) {
      const p = this.glowProg;
      p.use();
      gl.uniformMatrix4fv(p.u('uViewProj'), false, viewProj);
      gl.uniform3f(p.u('uCamRight'), viewMatrix[0], viewMatrix[4], viewMatrix[8]);
      gl.uniform3f(p.u('uCamUp'), viewMatrix[1], viewMatrix[5], viewMatrix[9]);
      gl.uniform1f(p.u('uTime'), time);
      this.applyWaveUniforms(p, wave);
      this.applyImploderUniforms(p, imploder);
      gl.uniform1f(p.u('uStarFade'), fade);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      gl.depthMask(false);
      gl.bindVertexArray(this.glowVao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.starCount);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // ----------------------------------------------------------- planet spheres
    // Planets and debris chunks are drawn with the shader program matching
    // their look: program 0 = legacy types 0..7, programs 1..4 = sci-fi
    // pattern-family groups (see PLANET_PROGRAMS in shaders.js).
    const hasDebris = debris && debris.length > 0 && this.fracturePatterns.length > 0;
    if (planets.length > 0 || hasDebris) {
      let boundProg = null;
      // shader programs currently bound for planet / debris drawing
      const activePlanetProg = () => boundProg;
      const usePlanetProg = (prog) => {
        if (!prog || prog === boundProg) return;
        boundProg = prog;
        prog.use();
        gl.uniformMatrix4fv(prog.u('uViewProj'), false, viewProj);
        gl.uniform3fv(prog.u('uCamPos'), camPos);
        gl.uniform1f(prog.u('uTime'), time);
      };

      // data-driven look for the sci-fi planet types 8..31: palette colours +
      // pattern family + glow strength (legacy types 0..7 ignore these)
      const setPlanetLook = (colors, pattern, glow) => {
        const p = activePlanetProg();
        if (!p) return;
        const pal = colors && colors.length >= 4 ? colors : FALLBACK_PLANET_PALETTE;
        gl.uniform3fv(p.u('uCol0'), pal[0]);
        gl.uniform3fv(p.u('uCol1'), pal[1]);
        gl.uniform3fv(p.u('uCol2'), pal[2]);
        gl.uniform3fv(p.u('uCol3'), pal[3]);
        gl.uniform1i(p.u('uPattern'), pattern | 0);
        gl.uniform1f(p.u('uGlow'), glow);
      };

      if (planets.length > 0) {
        gl.bindVertexArray(this.sphereVao);
        for (const planet of planets) {
          // Dumpling beats every makeover (a dumpling planet is drawn with the
          // procedural dumpling mesh below). Otherwise Cube World beats all
          // makeovers (cubed planets are drawn in this normal planet pass with
          // uCubeMorph > 0); otherwise Kitty / Disco / Glitch planets are drawn
          // separately below; precedence: Dumpling > Cube > Disco > Glitch > Kitty.
          if (planet.dumpling && this.dumplingProg && this.dumplingMesh) continue;
          const asCube = !!planet.cubeWorld;
          const asDisco = !asCube && !!(planet.disco && this.discoProg && this.envTex);
          const asGlitch = !asCube && !asDisco && !!(planet.glitch && this.glitchProg);
          const asKitty = !asCube && !asDisco && !asGlitch && !!(planet.kitty && this.kittyProg && this.envTex);
          // Extended arsenal makeovers (puppy, dino, sushi, pizza, karaoke, donut,
          // origami, pixel, low-poly) are drawn by EXTLOOK below: skip the normal
          // textured sphere pass for them so the two never z-fight.
          const asExtLook = !asCube && !asDisco && !asGlitch && !asKitty && !!(planet.extLook && EXT_LOOK_KINDS[planet.extLook.kind] !== undefined);
          if (asDisco || asGlitch || asKitty || asExtLook) continue;
          const prog = this.planetProgFor(planet.type, planet.pattern);
          if (!prog) continue;
          usePlanetProg(prog);
          const p = prog;
          const m = this.planetModel(planet, time);
          gl.uniformMatrix4fv(p.u('uModel'), false, m);
          gl.uniform1i(p.u('uType'), planet.type);
          gl.uniform1f(p.u('uSeed'), planet.seed);
          gl.uniform1f(p.u('uHighlight'), planet.highlight || 0);
          gl.uniform1f(p.u('uDamage'), planet.maxHp ? 1 - planet.hp / planet.maxHp : 0);
          gl.uniform1f(p.u('uHit'), planet.hitFlash || 0);
          gl.uniform1f(p.u('uPaint'), planet.paint || 0);
          gl.uniform1f(p.u('uClean'), planet.clean || 0);
          gl.uniform1f(p.u('uCubeMorph'), planet.cubeWorld ? planet.cubeWorld.morph || 0 : 0);
          setPlanetLook(planet.colors, planet.pattern, planet.glow ?? 0.15);
          gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
        }

        // ------------------------------------------ Kitty makeover planets
        // Each Kitty planet gets its own vivid metallic car-paint colour and
        // environment-mapped clearcoat reflections plus a wrap-around pattern
        // of glossy anime cat heads (KITTY_VS/FS), still depth-tested/rotating
        // with the normal planet model matrix, hit flash and aim highlight.
        if (this.kittyProg && this.envTex) {
          const kp = this.kittyProg;
          let kittyBound = false;
          for (const planet of planets) {
            if (!planet.kitty) continue;
            if (planet.dumpling && this.dumplingProg && this.dumplingMesh) continue; // Dumpling beats Kitty
            if (planet.cubeWorld) continue; // Cube World beats Kitty
            // Disco and Glitch both take precedence over Kitty
            if (planet.disco && this.discoProg && this.envTex) continue;
            if (planet.glitch && this.glitchProg) continue;
            if (!kittyBound) {
              kp.use();
              gl.uniformMatrix4fv(kp.u('uViewProj'), false, viewProj);
              gl.uniform3fv(kp.u('uCamPos'), camPos);
              gl.uniform1f(kp.u('uTime'), time);
              gl.activeTexture(gl.TEXTURE0);
              gl.bindTexture(gl.TEXTURE_2D, this.envTex);
              gl.uniform1i(kp.u('uEnvMap'), 0);
              gl.bindVertexArray(this.sphereVao);
              kittyBound = true;
            }
            const kc = planet.kitty.color || [1.0, 0.52, 0.82];
            gl.uniformMatrix4fv(kp.u('uModel'), false, this.planetModel(planet, time));
            gl.uniform3f(kp.u('uColor'), kc[0], kc[1], kc[2]);
            gl.uniform1f(kp.u('uKittySeed'), planet.kitty.seed ?? planet.seed ?? 0);
            gl.uniform1f(kp.u('uHit'), planet.hitFlash || 0);
            gl.uniform1f(kp.u('uHighlight'), planet.highlight || 0);
            gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
          }
        }

        // ----------------------------------------- Disco mirror-ball planets
        // Each Disco planet is rendered with DISCO_VS/FS: object-space mirror
        // tiles reflecting the studio environment map (fake environment-map
        // reflections — never real scene reflections) with coloured glints and
        // twinkling sparkles, still rotating/tilting with the normal planet
        // model matrix and keeping hit flash + aim highlight.
        if (this.discoProg && this.envTex) {
          const dp = this.discoProg;
          let discoBound = false;
          for (const planet of planets) {
            if (!planet.disco) continue;
            if (planet.dumpling && this.dumplingProg && this.dumplingMesh) continue; // Dumpling beats Disco
            if (planet.cubeWorld) continue; // Cube World beats Disco
            if (!discoBound) {
              dp.use();
              gl.uniformMatrix4fv(dp.u('uViewProj'), false, viewProj);
              gl.uniform3fv(dp.u('uCamPos'), camPos);
              gl.uniform1f(dp.u('uTime'), time);
              gl.activeTexture(gl.TEXTURE0);
              gl.bindTexture(gl.TEXTURE_2D, this.envTex);
              gl.uniform1i(dp.u('uEnvMap'), 0);
              gl.bindVertexArray(this.sphereVao);
              discoBound = true;
            }
            const tint = planet.disco.tint || DISCO_COLOR;
            gl.uniformMatrix4fv(dp.u('uModel'), false, this.planetModel(planet, time));
            gl.uniform3f(dp.u('uColor'), tint[0], tint[1], tint[2]);
            gl.uniform1f(dp.u('uDiscoSeed'), planet.disco.seed ?? planet.seed ?? 0);
            gl.uniform1f(dp.u('uHit'), planet.hitFlash || 0);
            gl.uniform1f(dp.u('uHighlight'), planet.highlight || 0);
            gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
          }
        }

        // ------------------------------------- Glitch video-filter planets ---
        // Planets hit by a Glitch dart (and not currently a Disco ball) are
        // drawn with GLITCH_VS/FS: a corrupted "video feed" planet surface in
        // the planet's own palette — horizontal tearing bands, RGB channel
        // split, flickering corrupt pixel blocks, scanlines, a rolling
        // brightness bar and static noise. uGlitch = glitchIntensityAt(age)
        // (persistent base + decaying burst after each hit).
        if (this.glitchProg) {
          const gp = this.glitchProg;
          let glitchBound = false;
          for (const planet of planets) {
            if (!planet.glitch) continue;
            if (planet.dumpling && this.dumplingProg && this.dumplingMesh) continue; // Dumpling beats Glitch
            if (planet.cubeWorld) continue; // Cube World beats Glitch
            if (planet.disco && this.discoProg && this.envTex) continue;
            if (!glitchBound) {
              gp.use();
              gl.uniformMatrix4fv(gp.u('uViewProj'), false, viewProj);
              gl.uniform3fv(gp.u('uCamPos'), camPos);
              gl.uniform1f(gp.u('uTime'), time);
              gl.bindVertexArray(this.sphereVao);
              glitchBound = true;
            }
            const pal = planet.colors && planet.colors.length >= 4 ? planet.colors : FALLBACK_PLANET_PALETTE;
            const m = this.planetModel(planet, time);
            gl.uniformMatrix4fv(gp.u('uModel'), false, m);
            gl.uniform3fv(gp.u('uCol0'), pal[0]);
            gl.uniform3fv(gp.u('uCol1'), pal[1]);
            gl.uniform3fv(gp.u('uCol2'), pal[2]);
            gl.uniform3fv(gp.u('uCol3'), pal[3]);
            gl.uniform1f(gp.u('uSeed'), planet.glitch.seed ?? planet.seed ?? 0);
            gl.uniform1f(gp.u('uGlitch'), glitchIntensityAt(planet.glitch.age ?? 0));
            gl.uniform1f(gp.u('uHit'), planet.hitFlash || 0);
            gl.uniform1f(gp.u('uHighlight'), planet.highlight || 0);
            gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
          }
        }

        // ------------------------------------- Dumpling makeover planets -----
        // Every planet turned into a plump pleated dumpling (DUMPLING_VS/FS):
        // drawn with the procedural dumpling mesh and the planet's own model
        // matrix (position, scale, spin, tilt, bob, dance, Spin squash).
        if (this.dumplingProg && this.dumplingMesh) {
          const dp = this.dumplingProg;
          let dumplingBound = false;
          for (const planet of planets) {
            if (!planet.dumpling) continue;
            if (!dumplingBound) {
              dp.use();
              gl.uniformMatrix4fv(dp.u('uViewProj'), false, viewProj);
              gl.uniform3fv(dp.u('uCamPos'), camPos);
              gl.uniform1f(dp.u('uTime'), time);
              gl.bindVertexArray(this.dumplingMesh.vao);
              dumplingBound = true;
            }
            gl.uniformMatrix4fv(dp.u('uModel'), false, this.planetModel(planet, time));
            gl.uniform1f(dp.u('uSeed'), planet.dumpling.seed ?? planet.seed ?? 0);
            gl.uniform1f(dp.u('uHighlight'), planet.highlight || 0);
            gl.uniform1f(dp.u('uHit'), planet.hitFlash || 0);
            gl.drawArrays(gl.TRIANGLES, 0, this.dumplingMesh.count);
          }
        }
      }

      // ------------------------------------------- planet debris (3D chunks)
      // Every chunk is a rigid body: model = T(pos) * R(quat) * S(scale).
      // Its geometry is stored relative to the chunk centroid.
      if (hasDebris) {
        let boundPattern = -1;
        for (const c of debris) {
          // Blocky spaceship debris is drawn later with the ship hull shader.
          if (c.kind === 'ship') continue;
          const pat = this.fracturePatterns[c.pattern];
          if (!pat) continue;
          const def = pat.chunks[c.chunk];
          if (!def) continue;
          const prog = this.planetProgFor(c.type, c.lookPattern);
          if (!prog) continue;
          usePlanetProg(prog);
          const p = prog;
          if (boundPattern !== c.pattern) {
            gl.bindVertexArray(pat.vao);
            boundPattern = c.pattern;
          }
          const m = m4mulChain(
            m4translation(c.x, c.y, c.z),
            quatToMat4(c.q),
            m4scale(c.size)
          );
          gl.uniform1f(p.u('uDamage'), 0);
          gl.uniform1f(p.u('uHit'), 0);
          gl.uniform1f(p.u('uPaint'), 0);
          gl.uniform1f(p.u('uClean'), 0);
          gl.uniform1f(p.u('uCubeMorph'), 0);
          gl.uniformMatrix4fv(p.u('uModel'), false, m);
          gl.uniform1i(p.u('uType'), c.type);
          gl.uniform1f(p.u('uSeed'), c.seed);
          gl.uniform1f(p.u('uHighlight'), 0);
          setPlanetLook(c.palette, c.lookPattern, c.glow ?? 0.15);
          gl.drawArrays(gl.TRIANGLES, def.firstVertex, def.vertexCount);
        }
      }

      // --------------------------------------------------------- planet rings
      let hasRings = false;
      for (const planet of planets) {
        if (planet.ringed && !planet.cubeWorld) {
          if (planet.dumpling && this.dumplingProg && this.dumplingMesh) continue;
          if (planet.extLook && EXT_LOOK_KINDS[planet.extLook.kind] !== undefined) continue;
          hasRings = true;
          break;
        }
      }
      if (hasRings) {
        const rp = this.ringProg;
        rp.use();
        gl.uniformMatrix4fv(rp.u('uViewProj'), false, viewProj);
        gl.uniform3fv(rp.u('uCamPos'), camPos);
        gl.uniform1f(rp.u('uTime'), time);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.bindVertexArray(this.ringVao);
        for (const planet of planets) {
          if (!planet.ringed || planet.cubeWorld) continue;
          if (planet.dumpling && this.dumplingProg && this.dumplingMesh) continue;
          if (planet.extLook && EXT_LOOK_KINDS[planet.extLook.kind] !== undefined) continue;
          const m = this.planetModel(planet, time);
          gl.uniformMatrix4fv(rp.u('uModel'), false, m);
          gl.uniform1f(rp.u('uSeed'), planet.seed);
          gl.uniform1f(rp.u('uHighlight'), planet.highlight || 0);
          gl.drawElements(gl.TRIANGLES, this.ringCount, gl.UNSIGNED_SHORT, 0);
        }
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    }

    // ---------------------------------------------------- mushrooms (toadstools)
    // Red caps with white spots: planet-attached colonies growing outward from
    // the throw impact point + flying thrown mushrooms.
    const hasFlyingMushrooms = mushrooms && mushrooms.length > 0;
    let hasPlanetMushrooms = false;
    if (planets) {
      for (const p of planets) {
        if (p.mushrooms && p.mushrooms.length > 0 && !(p.dumpling && this.dumplingProg && this.dumplingMesh)) {
          hasPlanetMushrooms = true;
          break;
        }
      }
    }
    if ((hasFlyingMushrooms || hasPlanetMushrooms) && this.mushroomVao) {
      const mp = this.mushroomProg;
      mp.use();
      gl.uniformMatrix4fv(mp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(mp.u('uCamPos'), camPos);
      gl.uniform1f(mp.u('uTime'), time);
      gl.bindVertexArray(this.mushroomVao);
      if (hasPlanetMushrooms) {
        for (const p of planets) {
          if (!p.mushrooms || p.mushrooms.length === 0) continue;
          if (p.dumpling && this.dumplingProg && this.dumplingMesh) continue;
          for (const m of p.mushrooms) {
            if ((m.age || 0) <= 0) continue;
            gl.uniformMatrix4fv(mp.u('uModel'), false, mushroomOnPlanetMatrix(p, m, time));
            gl.drawArrays(gl.TRIANGLES, 0, this.mushroomCount);
          }
        }
      }
      if (hasFlyingMushrooms) {
        for (const m of mushrooms) {
          const model = m4mulChain(
            m4translation(m.x, m.y, m.z),
            m4rotY(m.spin || 0),
            m4rotX(0.38 + Math.sin((m.spin || 0) * 0.7) * 0.2),
            m4translation(0, -0.34, 0),
            m4scale(MUSHROOM_PROJECTILE_SCALE)
          );
          gl.uniformMatrix4fv(mp.u('uModel'), false, model);
          gl.drawArrays(gl.TRIANGLES, 0, this.mushroomCount);
        }
      }
    }

    // ------------------------------------------------ beer bottles + shards
    // Tumbling amber glass bottle with a cream "Beer" paper label (texture) and
    // flying glass shards from shattered bottles.
    if (beerBottles && beerBottles.length > 0 && this.bottleVao) {
      const bp = this.bottleProg;
      bp.use();
      gl.uniformMatrix4fv(bp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(bp.u('uCamPos'), camPos);
      gl.uniform1f(bp.u('uTime'), time);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.beerLabelTex);
      gl.uniform1i(bp.u('uLabel'), 0);
      gl.bindVertexArray(this.bottleVao);
      for (const b of beerBottles) {
        const model = m4mulChain(
          m4translation(b.x, b.y, b.z),
          m4rotY(b.spin || 0),
          m4rotZ(b.tumble || 0),
          m4rotX(0.3),
          m4scale(BEER_BOTTLE_SCALE),
          m4translation(0, -0.45, 0)
        );
        gl.uniformMatrix4fv(bp.u('uModel'), false, model);
        gl.drawArrays(gl.TRIANGLES, 0, this.bottleCount);
      }
    }
    if (glassShards && glassShards.length > 0 && this.glassVao) {
      const gp = this.glassProg;
      gp.use();
      gl.uniformMatrix4fv(gp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(gp.u('uCamPos'), camPos);
      gl.bindVertexArray(this.glassVao);
      for (const s of glassShards) {
        const fade = Math.min(1, s.life / 0.55);
        const sz = s.size * (0.25 + 0.75 * fade);
        const model = m4mulChain(
          m4translation(s.x, s.y, s.z),
          m4rotY(s.rotY || 0),
          m4rotX(s.rotX || 0),
          m4rotZ(s.rotZ || 0),
          m4scale(sz)
        );
        gl.uniform3f(gp.u('uColor'), s.color[0], s.color[1], s.color[2]);
        gl.uniformMatrix4fv(gp.u('uModel'), false, model);
        gl.drawArrays(gl.TRIANGLES, 0, this.glassCount);
      }
    }

    // ------------------------------------------------------- Cupid arrows ----
    // Traditional wooden love arrows flying toward the planets, with white/rose
    // feather fletchings, a steel broadhead and a soft rose fresnel shimmer.
    if (cupidArrows && cupidArrows.length > 0 && this.arrowVao) {
      const ap = this.arrowProg;
      ap.use();
      gl.uniformMatrix4fv(ap.u('uViewProj'), false, viewProj);
      gl.uniform3fv(ap.u('uCamPos'), camPos);
      gl.uniform1f(ap.u('uTime'), time);
      gl.bindVertexArray(this.arrowVao);
      for (const a of cupidArrows) {
        gl.uniformMatrix4fv(ap.u('uModel'), false, cupidArrowModelMatrix(a, CUPID_ARROW_SCALE));
        gl.drawArrays(gl.TRIANGLES, 0, this.arrowCount);
      }
    }

    // --------------------------------------------------------- boomerangs ----
    // Painted wooden returning boomerangs spinning and banking through their
    // loop (turquoise/ochre/cream/red bands via BOOMERANG_VS/FS).
    if (boomerangs && boomerangs.length > 0 && this.boomerangVao) {
      const bp = this.boomerangProg;
      bp.use();
      gl.uniformMatrix4fv(bp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(bp.u('uCamPos'), camPos);
      gl.uniform1f(bp.u('uTime'), time);
      gl.bindVertexArray(this.boomerangVao);
      for (const b of boomerangs) {
        gl.uniformMatrix4fv(bp.u('uModel'), false, boomerangModelMatrix(b, BOOMERANG_SCALE));
        gl.drawArrays(gl.TRIANGLES, 0, this.boomerangCount);
      }
    }

    // --------------------------------------------------------- Roodookens ----
    // Street-Fighter-style energy fireballs: an opaque white 20 cm core ball
    // (radius 0.10 m) inside a larger transparent electric-blue animated
    // sphere (radius 0.21 m, premultiplied alpha, gentle breathing pulse).
    if (roodookens && roodookens.length > 0) {
      const rp = this.roodookenProg;
      rp.use();
      gl.uniformMatrix4fv(rp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(rp.u('uCamPos'), camPos);
      gl.uniform1f(rp.u('uTime'), time);
      gl.uniform3f(rp.u('uColor'), ROODOUKEN_COLOR[0], ROODOUKEN_COLOR[1], ROODOUKEN_COLOR[2]);
      gl.bindVertexArray(this.sphereVao);
      for (const a of roodookens) {
        // white core ball — opaque
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        gl.uniform1f(rp.u('uCore'), 1.0);
        gl.uniform1f(rp.u('uSeed'), a.seed || 0);
        gl.uniformMatrix4fv(
          rp.u('uModel'),
          false,
          m4mulChain(
            m4translation(a.x, a.y, a.z),
            m4rotY(a.spin || 0),
            m4rotX(0.25),
            m4scale(ROODOUKEN_CORE_RADIUS)
          )
        );
        gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);

        // transparent electric-blue animated outer sphere
        const pulse = 1 + 0.06 * Math.sin(time * 9.0 + (a.seed || 0));
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.uniform1f(rp.u('uCore'), 0.0);
        gl.uniformMatrix4fv(
          rp.u('uModel'),
          false,
          m4mulChain(
            m4translation(a.x, a.y, a.z),
            m4rotY(-(a.spin || 0) * 0.6),
            m4rotX(-0.2),
            m4scale(ROODOUKEN_AURA_RADIUS * pulse)
          )
        );
        gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    }

    // --------------------------------------------------------- Star Power ----
    // 80 cm diameter Suns (radius 0.4 m) in yellow, green or red: an opaque
    // animated emissive photosphere sphere plus a slightly larger additive
    // corona shell (rendered with STAR_POWER_VS/FS on the shared sphere VAO).
    if (suns && suns.length > 0) {
      const sp = this.starPowerProg;
      sp.use();
      gl.uniformMatrix4fv(sp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(sp.u('uCamPos'), camPos);
      gl.uniform1f(sp.u('uTime'), time);
      gl.bindVertexArray(this.sphereVao);
      for (const sun of suns) {
        const col = sun.colors || [1.0, 0.84, 0.18];
        const core = sun.coreColor || [1.0, 0.98, 0.8];
        const glow = sun.glowColor || [1.0, 0.62, 0.12];
        gl.uniform3f(sp.u('uColor'), col[0], col[1], col[2]);
        gl.uniform3f(sp.u('uCore'), core[0], core[1], core[2]);
        gl.uniform3f(sp.u('uGlow'), glow[0], glow[1], glow[2]);
        gl.uniform1f(sp.u('uSeed'), sun.seed || 0);
        const radius = sun.radius || 0.4; // 80 cm diameter Sun
        const spin = sun.spin || 0;
        // opaque animated photosphere
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        gl.uniform1f(sp.u('uHalo'), 0.0);
        gl.uniformMatrix4fv(
          sp.u('uModel'),
          false,
          m4mulChain(m4translation(sun.x, sun.y, sun.z), m4rotY(spin), m4rotX(0.3), m4scale(radius))
        );
        gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
        // additive pulsating corona shell
        const pulse = 1 + 0.045 * Math.sin(time * 7.0 + (sun.seed || 0));
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
        gl.depthMask(false);
        gl.uniform1f(sp.u('uHalo'), 1.0);
        gl.uniformMatrix4fv(
          sp.u('uModel'),
          false,
          m4mulChain(m4translation(sun.x, sun.y, sun.z), m4rotY(-spin * 0.5), m4rotX(-0.2), m4scale(radius * 1.24 * pulse))
        );
        gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    }

    // ----------------------------------------------------------- Nuke clouds ---
    // Nuclear mushroom clouds (NUKE_VS/FS): each cloud is drawn from four
    // procedural meshes — billowing stem, toroidal vortex cap, ground-surge
    // ring and Wilson condensation ring — plus additive fireball / ionized-air
    // glow passes; the detonation flash is drawn later with filterProg.
    if (nukes && nukes.length > 0 && this.nukeProg) {
      const np = this.nukeProg;
      np.use();
      gl.uniformMatrix4fv(np.u('uViewProj'), false, viewProj);
      gl.uniform3fv(np.u('uCamPos'), camPos);
      gl.uniform1f(np.u('uTime'), time);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const n of nukes) {
        const age = n.age;
        const alpha = nukeCloudAlphaAt(age);
        if (alpha <= 0.004) continue;
        const heat = nukeHeatAt(age);
        const smoke = nukeSmokeAt(age);
        const steam = nukeSteamAt(age);
        const seed = n.seed || 0;
        const fy = Number.isFinite(n.y) ? n.y : 0;
        const capScale = nukeCapScaleAt(age);
        const capY = fy + nukeCapHeightAt(age);
        const capSquash = nukeCapSquashAt(age);
        const stemW = nukeStemWidthAt(age);
        const stemH = nukeStemHeightAt(age);
        const baseR = nukeBaseRadiusAt(age);
        const baseA = nukeBaseAlphaAt(age) * alpha;
        const cond = nukeCondensationAt(age);
        gl.depthMask(true);
        gl.uniform1f(np.u('uMode'), 0);
        // Billowing stem column (dusty, hot near the base early, steam later).
        if (this.nukeStemMesh) {
          gl.bindVertexArray(this.nukeStemMesh.vao);
          gl.uniform1f(np.u('uPart'), 1);
          gl.uniform1f(np.u('uBillow'), 0.050 + 0.020 * heat);
          gl.uniform1f(np.u('uSeed'), seed);
          gl.uniform1f(np.u('uAge'), age);
          gl.uniform1f(np.u('uHeat'), heat * 0.50);
          gl.uniform1f(np.u('uSteam'), steam * 0.40);
          gl.uniform1f(np.u('uSmoke'), smoke);
          gl.uniform1f(np.u('uAlpha'), alpha);
          gl.uniformMatrix4fv(np.u('uModel'), false, m4mulChain(
            m4translation(n.x, fy, n.z),
            m4rotY(age * 0.16 + seed),
            m4scale(stemW, stemH, stemW)
          ));
          gl.drawArrays(gl.TRIANGLES, 0, this.nukeStemMesh.count);
        }
        // Toroidal vortex cap: fireball inflates → flattens → spreads out.
        if (this.nukeCapMesh) {
          gl.bindVertexArray(this.nukeCapMesh.vao);
          gl.uniform1f(np.u('uPart'), 0);
          gl.uniform1f(np.u('uBillow'), 0.080 + 0.030 * heat);
          gl.uniform1f(np.u('uSeed'), seed);
          gl.uniform1f(np.u('uAge'), age);
          gl.uniform1f(np.u('uHeat'), heat);
          gl.uniform1f(np.u('uSteam'), steam);
          gl.uniform1f(np.u('uSmoke'), smoke);
          gl.uniform1f(np.u('uAlpha'), alpha);
          gl.uniformMatrix4fv(np.u('uModel'), false, m4mulChain(
            m4translation(n.x, capY, n.z),
            m4rotY(-age * 0.30 + seed),
            m4scale(capScale, capScale * capSquash, capScale)
          ));
          gl.drawArrays(gl.TRIANGLES, 0, this.nukeCapMesh.count);
        }
        // Ground-hugging base surge ring rolling outward over the floor.
        if (this.nukeBaseMesh && baseA > 0.004) {
          gl.bindVertexArray(this.nukeBaseMesh.vao);
          gl.uniform1f(np.u('uPart'), 2);
          gl.uniform1f(np.u('uBillow'), 0.085);
          gl.uniform1f(np.u('uSeed'), seed + 1.3);
          gl.uniform1f(np.u('uAge'), age);
          gl.uniform1f(np.u('uHeat'), heat * 0.28);
          gl.uniform1f(np.u('uSteam'), steam * 0.25);
          gl.uniform1f(np.u('uSmoke'), smoke);
          gl.uniform1f(np.u('uAlpha'), baseA);
          gl.uniformMatrix4fv(np.u('uModel'), false, m4mulChain(
            m4translation(n.x, fy + 0.05 + 0.03 * baseR, n.z),
            m4rotY(age * 0.25 + seed),
            m4scale(baseR, baseR * 0.32, baseR)
          ));
          gl.drawArrays(gl.TRIANGLES, 0, this.nukeBaseMesh.count);
        }
        // Wilson condensation ring: pale blue-white vapour around the fireball.
        if (this.nukeRingMesh && cond > 0.004) {
          const ringS = nukeCondensationScaleAt(age);
          gl.depthMask(false);
          gl.bindVertexArray(this.nukeRingMesh.vao);
          gl.uniform1f(np.u('uPart'), 3);
          gl.uniform1f(np.u('uBillow'), 0.012);
          gl.uniform1f(np.u('uSeed'), seed + 2.1);
          gl.uniform1f(np.u('uAge'), age);
          gl.uniform1f(np.u('uHeat'), 0);
          gl.uniform1f(np.u('uSteam'), 1);
          gl.uniform1f(np.u('uSmoke'), 0);
          gl.uniform1f(np.u('uAlpha'), cond * 0.85 * alpha);
          gl.uniformMatrix4fv(np.u('uModel'), false, m4mulChain(
            m4translation(n.x, fy + nukeCondensationHeightAt(age), n.z),
            m4rotY(age * 0.5 + seed),
            m4scale(ringS, ringS * 0.36, ringS)
          ));
          gl.drawArrays(gl.TRIANGLES, 0, this.nukeRingMesh.count);
        }
        // Additive halos: fireball glow + early blue-violet ionized air.
        if (this.nukeCapMesh) {
          const glowFire = heat * 0.55;
          const ion = nukeIonAt(age);
          if (glowFire > 0.004 || ion > 0.004) {
            gl.depthMask(false);
            gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
            gl.bindVertexArray(this.nukeCapMesh.vao);
            gl.uniform1f(np.u('uMode'), 1);
            gl.uniform1f(np.u('uPart'), 0);
            gl.uniform1f(np.u('uBillow'), 0.04);
            gl.uniform1f(np.u('uSeed'), seed);
            gl.uniform1f(np.u('uAge'), age);
            gl.uniform1f(np.u('uHeat'), heat);
            gl.uniform1f(np.u('uSteam'), 0);
            gl.uniform1f(np.u('uSmoke'), 0);
            gl.uniform1f(np.u('uAlpha'), 1);
            if (glowFire > 0.004) {
              gl.uniform3f(np.u('uGlowColor'), NUKE_FIRE_COLOR[0], NUKE_FIRE_COLOR[1], NUKE_FIRE_COLOR[2]);
              gl.uniform1f(np.u('uGlowStrength'), glowFire);
              gl.uniformMatrix4fv(np.u('uModel'), false, m4mulChain(
                m4translation(n.x, capY, n.z),
                m4rotY(-age * 0.30 + seed),
                m4scale(capScale * 1.28, capScale * capSquash * 1.28, capScale * 1.28)
              ));
              gl.drawArrays(gl.TRIANGLES, 0, this.nukeCapMesh.count);
            }
            if (ion > 0.004) {
              gl.uniform3f(np.u('uGlowColor'), NUKE_ION_COLOR[0], NUKE_ION_COLOR[1], NUKE_ION_COLOR[2]);
              gl.uniform1f(np.u('uGlowStrength'), ion * 0.50);
              gl.uniformMatrix4fv(np.u('uModel'), false, m4mulChain(
                m4translation(n.x, capY, n.z),
                m4rotY(-age * 0.30 + seed),
                m4scale(capScale * 1.55, capScale * (capSquash + 0.15) * 1.55, capScale * 1.55)
              ));
              gl.drawArrays(gl.TRIANGLES, 0, this.nukeCapMesh.count);
            }
            gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          }
        }
        gl.depthMask(true);
      }
      gl.disable(gl.BLEND);
    }

    // ------------------------------------------------- Come Over Here chain ---
    // Interlocking metallic chain links (alternating 90° roll around the chain
    // axis) running from the player anchor to the spear tip, plus a faceted
    // steel spear head at the tip, all shaded with the env-mapped metallic
    // powerup material (steel colours).
    if (comeOverHereSpears && comeOverHereSpears.length > 0 && this.chainLinkVao) {
      const pp = this.powerupProg;
      pp.use();
      gl.uniformMatrix4fv(pp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(pp.u('uCamPos'), camPos);
      gl.uniform1f(pp.u('uTime'), time);
      if (this.envTex) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.envTex);
        gl.uniform1i(pp.u('uEnvMap'), 0);
      }
      for (const a of comeOverHereSpears) {
        let fx = a.x - a.ox, fy = a.y - a.oy, fz = a.z - a.oz;
        const L = Math.hypot(fx, fy, fz);
        if (L < 1e-4) continue;
        fx /= L; fy /= L; fz /= L;
        // chain-axis frame: B = cross(F, upHint), C = cross(B, F)
        let ux = 0, uy = 1, uz = 0;
        if (Math.abs(fy) > 0.95) { ux = 1; uy = 0; uz = 0; }
        let bx = fy * uz - fz * uy, by = fz * ux - fx * uz, bz = fx * uy - fy * ux;
        const bl = Math.hypot(bx, by, bz) || 1;
        bx /= bl; by /= bl; bz /= bl;
        const cx = by * fz - bz * fy, cy = bz * fx - bx * fz, cz = bx * fy - by * fx;

        // 1) chain links
        const links = Math.max(1, Math.round(L / COMEOVERHERE_LINK_SPACING));
        const step = L / links;
        gl.bindVertexArray(this.chainLinkVao);
        gl.uniform3f(pp.u('uColor'), 0.72, 0.75, 0.8);
        gl.uniform1f(pp.u('uHighlight'), 0);
        for (let i = 0; i < links; i++) {
          const d = (i + 0.5) * step;
          const px = a.ox + fx * d, py = a.oy + fy * d, pz = a.oz + fz * d;
          const roll = (i % 2) * (Math.PI / 2);
          const cr = Math.cos(roll), sr = Math.sin(roll);
          const yx = cx * cr + bx * sr, yy = cy * cr + by * sr, yz = cz * cr + bz * sr;
          const zx = -cx * sr + bx * cr, zy = -cy * sr + by * cr, zz = -cz * sr + bz * cr;
          const ls = 0.72; // slightly finer chain links read better in first person
          gl.uniformMatrix4fv(
            pp.u('uModel'),
            false,
            new Float32Array([fx * ls, fy * ls, fz * ls, 0, yx * ls, yy * ls, yz * ls, 0, zx * ls, zy * ls, zz * ls, 0, px, py, pz, 1])
          );
          gl.drawArrays(gl.TRIANGLES, 0, this.chainLinkCount);
        }

        // 2) steel spear head at the tip (local -Z along the chain, tip at a.x/y/z)
        gl.bindVertexArray(this.spearHeadVao);
        gl.uniform3f(pp.u('uColor'), 0.86, 0.88, 0.93);
        gl.uniform1f(pp.u('uHighlight'), 0.25);
        const zx = -fx, zy = -fy, zz = -fz;
        let hx = uy * zz - uz * zy, hy = uz * zx - ux * zz, hz = ux * zy - uy * zx;
        const hl = Math.hypot(hx, hy, hz) || 1;
        hx /= hl; hy /= hl; hz /= hl;
        const hux = zy * hz - zz * hy, huy = zz * hx - zx * hz, huz = zx * hy - zy * hx;
        const hox = a.x - fx * 0.22, hoy = a.y - fy * 0.22, hoz = a.z - fz * 0.22;
        gl.uniformMatrix4fv(
          pp.u('uModel'),
          false,
          new Float32Array([hx, hy, hz, 0, hux, huy, huz, 0, zx, zy, zz, 0, hox, hoy, hoz, 1])
        );
        gl.drawArrays(gl.TRIANGLES, 0, this.spearHeadCount);
      }
    }

    // ----------------------------------------------------- thrown watermelons
    // Whole flying watermelons are unit spheres drawn with the planet shader's
    // watermelon-rind branch (pattern 14 / pseudo type 100): green skin with
    // jagged dark-green natural stripes, tumbling as they spin. When they
    // burst, the Voronoi chunks use the same shader for the rind and the red
    // flesh interiorColor() for their torn faces.
    if (watermelons && watermelons.length > 0) {
      const prog = this.planetProgFor(WATERMELON_TYPE, WATERMELON_PATTERN);
      if (prog) {
        prog.use();
        gl.uniformMatrix4fv(prog.u('uViewProj'), false, viewProj);
        gl.uniform3fv(prog.u('uCamPos'), camPos);
        gl.uniform1f(prog.u('uTime'), time);
        gl.uniform1i(prog.u('uPattern'), WATERMELON_PATTERN);
        gl.bindVertexArray(this.sphereVao);
        for (const w of watermelons) {
          const m = m4mulChain(
            m4translation(w.x, w.y, w.z),
            m4rotY(w.spin),
            m4rotZ(w.spin * 0.62 + 0.5),
            m4scale(w.radius || 0.26)
          );
          const pal = w.palette && w.palette.length >= 4 ? w.palette : WATERMELON_PALETTE;
          gl.uniformMatrix4fv(prog.u('uModel'), false, m);
          gl.uniform1i(prog.u('uType'), WATERMELON_TYPE);
          gl.uniform1f(prog.u('uSeed'), w.seed ?? 17);
          gl.uniform1f(prog.u('uHighlight'), 0);
          gl.uniform1f(prog.u('uDamage'), 0);
          gl.uniform1f(prog.u('uHit'), 0);
          gl.uniform1f(prog.u('uPaint'), 0);
          gl.uniform1f(prog.u('uClean'), 0);
          gl.uniform3fv(prog.u('uCol0'), pal[0]);
          gl.uniform3fv(prog.u('uCol1'), pal[1]);
          gl.uniform3fv(prog.u('uCol2'), pal[2]);
          gl.uniform3fv(prog.u('uCol3'), pal[3]);
          gl.uniform1i(prog.u('uPattern'), WATERMELON_PATTERN);
          gl.uniform1f(prog.u('uGlow'), w.glow ?? WATERMELON_GLOW);
          gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
        }
      }
    }

    // ------------------------------------------- sticky bombs + fragments ---
    // Dark violet car-paint bead that blinks faster as its 3 s fuse burns down,
    // plus glowing hot orange fragments flying out of sticky-bomb explosions.
    if ((stickies && stickies.length > 0) || (stickyShards && stickyShards.length > 0)) {
      const pp = this.powerupProg;
      pp.use();
      gl.uniformMatrix4fv(pp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(pp.u('uCamPos'), camPos);
      gl.uniform1f(pp.u('uTime'), time);
      if (this.envTex) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.envTex);
        gl.uniform1i(pp.u('uEnvMap'), 0);
      }
      gl.bindVertexArray(this.sphereVao);
      if (stickies) {
        for (const s of stickies) {
          const stuck = s.state === 'stuck';
          const prog = stuck ? 1 - Math.max(0, Math.min(1, s.fuse / (s.fuseMax || 3))) : 0;
          // blinks faster and hotter as the countdown nears zero
          const blink = 0.5 + 0.5 * Math.sin(time * (7 + prog * 28) + (s.seed || 0));
          let cr, cg, cb;
          if (stuck) {
            cr = 0.2 + 0.8 * blink;
            cg = 0.1 + 0.66 * blink;
            cb = 0.14 + 0.16 * blink;
          } else {
            cr = 0.32 + 0.35 * blink;
            cg = 0.14 + 0.3 * blink;
            cb = 0.55 + 0.25 * blink;
          }
          const m = m4mulChain(
            m4translation(s.x, s.y, s.z),
            m4rotY(s.spin),
            m4rotX(0.45),
            m4scale(s.radius || 0.12)
          );
          gl.uniformMatrix4fv(pp.u('uModel'), false, m);
          gl.uniform3f(pp.u('uColor'), cr, cg, cb);
          gl.uniform1f(pp.u('uHighlight'), 0);
          gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
        }
      }
      if (stickyShards) {
        for (const sh of stickyShards) {
          const pulse = 0.5 + 0.5 * Math.sin(time * 30 + (sh.seed || 0) * 4);
          const m = m4mulChain(
            m4translation(sh.x, sh.y, sh.z),
            m4rotY(sh.spin),
            m4rotX(sh.spin * 0.7),
            m4scale(0.06 + 0.02 * pulse)
          );
          gl.uniformMatrix4fv(pp.u('uModel'), false, m);
          gl.uniform3f(pp.u('uColor'), 1.0, 0.5 + 0.35 * pulse, 0.12 + 0.1 * pulse);
          gl.uniform1f(pp.u('uHighlight'), 0);
          gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
        }
      }
    }

    // ------------------------------------------------ thrown basketballs ---
    // Harmless bouncing basketballs: unit spheres drawn with the planet shader's
    // pebbled-orange-leather + black-seam branch (pattern 15 / pseudo type 101),
    // tumbling/rolling as they fly and bounce.
    if (basketballs && basketballs.length > 0) {
      const prog = this.planetProgFor(BASKETBALL_TYPE, BASKETBALL_PATTERN);
      if (prog) {
        prog.use();
        gl.uniformMatrix4fv(prog.u('uViewProj'), false, viewProj);
        gl.uniform3fv(prog.u('uCamPos'), camPos);
        gl.uniform1f(prog.u('uTime'), time);
        gl.bindVertexArray(this.sphereVao);
        for (const b of basketballs) {
          if (b.kind === 'dumpling') continue; // dumplings use the pleated dumpling mesh pass below
          const m = m4mulChain(
            m4translation(b.x, b.y, b.z),
            m4rotY(b.rotY || 0),
            m4rotX(b.rotX || 0),
            m4rotZ(b.rotZ || 0),
            m4scale(b.radius || 0.16)
          );
          gl.uniformMatrix4fv(prog.u('uModel'), false, m);
          gl.uniform1i(prog.u('uType'), BASKETBALL_TYPE);
          gl.uniform1f(prog.u('uSeed'), 7.3);
          gl.uniform1f(prog.u('uHighlight'), 0);
          gl.uniform1f(prog.u('uDamage'), 0);
          gl.uniform1f(prog.u('uHit'), 0);
          gl.uniform1f(prog.u('uPaint'), 0);
          gl.uniform1f(prog.u('uClean'), 0);
          gl.uniform3fv(prog.u('uCol0'), BASKETBALL_PALETTE[0]);
          gl.uniform3fv(prog.u('uCol1'), BASKETBALL_PALETTE[1]);
          gl.uniform3fv(prog.u('uCol2'), BASKETBALL_PALETTE[2]);
          gl.uniform3fv(prog.u('uCol3'), BASKETBALL_PALETTE[3]);
          gl.uniform1i(prog.u('uPattern'), BASKETBALL_PATTERN);
          gl.uniform1f(prog.u('uGlow'), BASKETBALL_GLOW);
          gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
        }
      }
    }

    // ------------------------------------------------ thrown dumplings ------
    // Flying Dumpling weapon projectiles: the same harmless bouncing physics
    // as basketballs, drawn with the pleated dumpling mesh (DUMPLING_VS/FS),
    // tumbling/rolling as they fly and bounce.
    if (basketballs && basketballs.length > 0 && this.dumplingProg && this.dumplingMesh) {
      let hasDumplings = false;
      for (const b of basketballs) {
        if (b.kind === 'dumpling') { hasDumplings = true; break; }
      }
      if (hasDumplings) {
        const dp = this.dumplingProg;
        dp.use();
        gl.uniformMatrix4fv(dp.u('uViewProj'), false, viewProj);
        gl.uniform3fv(dp.u('uCamPos'), camPos);
        gl.uniform1f(dp.u('uTime'), time);
        gl.bindVertexArray(this.dumplingMesh.vao);
        for (const b of basketballs) {
          if (b.kind !== 'dumpling') continue;
          gl.uniformMatrix4fv(dp.u('uModel'), false, dumplingModelMatrix(b));
          gl.uniform1f(dp.u('uSeed'), 4.7 + (b.rotY || 0) * 1.7);
          gl.uniform1f(dp.u('uHighlight'), 0);
          gl.uniform1f(dp.u('uHit'), 0);
          gl.drawArrays(gl.TRIANGLES, 0, this.dumplingMesh.count);
        }
      }
    }

    // ------------------------------- spaceships + blocky spaceship debris ---
    let hasShipDebris = false;
    if (debris && this.shipDebrisPatterns.length > 0) {
      for (const c of debris) {
        if (c.kind === 'ship') {
          hasShipDebris = true;
          break;
        }
      }
    }
    if ((ships && ships.length > 0) || hasShipDebris) {
      const sp = this.shipProg;
      sp.use();
      gl.uniformMatrix4fv(sp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(sp.u('uCamPos'), camPos);
      gl.uniform1f(sp.u('uTime'), time);
      if (ships) {
        for (const ship of ships) {
          if (ship.dumpling && this.dumplingProg && this.dumplingMesh) continue; // drawn as a dumpling below
          const mesh = this.shipMeshes[ship.type];
          if (!mesh) continue;
          gl.uniformMatrix4fv(sp.u('uModel'), false, shipModelMatrix(ship));
          gl.uniform1f(sp.u('uHighlight'), ship.highlight || 0);
          gl.uniform1f(sp.u('uPaint'), ship.paint || 0);
          gl.uniform1f(sp.u('uClean'), ship.clean || 0);
          gl.bindVertexArray(mesh.vao);
          gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
        }
      }
      // Blocky spaceship debris: every block is a rigid body drawn with the
      // same hull shader as the intact ship, model = T(pos) * R(quat) * S(fade).
      // Its geometry is stored in metres relative to the block centroid.
      if (hasShipDebris) {
        let boundPattern = -1;
        for (const c of debris) {
          if (c.kind !== 'ship') continue;
          const pat = this.shipDebrisPatterns[c.pattern];
          if (!pat) continue;
          const def = pat.chunks[c.chunk];
          if (!def) continue;
          if (boundPattern !== c.pattern) {
            gl.bindVertexArray(pat.vao);
            boundPattern = c.pattern;
          }
          const m = m4mulChain(
            m4translation(c.x, c.y, c.z),
            quatToMat4(c.q),
            m4scale(c.size)
          );
          gl.uniformMatrix4fv(sp.u('uModel'), false, m);
          gl.uniform1f(sp.u('uHighlight'), 0);
          gl.uniform1f(sp.u('uPaint'), 0);
          gl.uniform1f(sp.u('uClean'), 0);
          gl.drawArrays(gl.TRIANGLES, def.firstVertex, def.vertexCount);
        }
      }
      // Spaceships turned into dumplings by the Dumpling makeover: drawn with
      // the pleated dumpling mesh at the ship's exact flight transform, scaled
      // to its bounding radius so they stay fully hittable at the same place.
      if (ships && this.dumplingProg && this.dumplingMesh) {
        let bound = false;
        for (const ship of ships) {
          if (!ship.dumpling) continue;
          const dp = this.dumplingProg;
          if (!bound) {
            dp.use();
            gl.uniformMatrix4fv(dp.u('uViewProj'), false, viewProj);
            gl.uniform3fv(dp.u('uCamPos'), camPos);
            gl.uniform1f(dp.u('uTime'), time);
            gl.bindVertexArray(this.dumplingMesh.vao);
            bound = true;
          }
          gl.uniformMatrix4fv(dp.u('uModel'), false, dumplingShipModelMatrix(ship));
          gl.uniform1f(dp.u('uSeed'), ship.dumpling.seed ?? ship.id ?? 0);
          gl.uniform1f(dp.u('uHighlight'), ship.highlight || 0);
          gl.uniform1f(dp.u('uHit'), 0);
          gl.drawArrays(gl.TRIANGLES, 0, this.dumplingMesh.count);
        }
      }
    }

    // --------------------------------------- Buzz Swarm lime-green shell ----
    // Planets and spaceships being stung by a Buzz Swarm flock are wrapped in
    // a slightly larger pulsing lime-green sphere (BUZZ_LIME_VS/FS), blended
    // over the target as target.lime.intensity ramps up to 1.
    {
      let hasLime = false;
      if (planets) {
        for (const p of planets) {
          if (p.lime && (p.lime.intensity || 0) > 0.004) { hasLime = true; break; }
        }
      }
      if (!hasLime && ships) {
        for (const s of ships) {
          if (s.lime && (s.lime.intensity || 0) > 0.004) { hasLime = true; break; }
        }
      }
      if (hasLime && this.buzzLimeProg && this.sphereVao) {
        const lp = this.buzzLimeProg;
        lp.use();
        gl.uniformMatrix4fv(lp.u('uViewProj'), false, viewProj);
        gl.uniform3fv(lp.u('uCamPos'), camPos);
        gl.uniform1f(lp.u('uTime'), time);
        gl.uniform3f(lp.u('uColor'), BUZZ_LIME_COLOR[0], BUZZ_LIME_COLOR[1], BUZZ_LIME_COLOR[2]);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.bindVertexArray(this.sphereVao);
        if (planets) {
          for (const p of planets) {
            if (!p.lime) continue;
            const intensity = p.lime.intensity || 0;
            if (intensity <= 0.004) continue;
            const bobY = p.frozen
              ? p.freezeBobY || 0
              : Math.sin(time * p.bobSpeed + p.bobPhase) * p.bobAmp;
            const r = p.radius * (p.scaleMul ?? 1) * (p.suckScale ?? 1) * 1.045;
            const m = m4mulChain(m4translation(p.x, p.y + bobY + (p.danceY || 0), p.z), m4scale(r));
            gl.uniformMatrix4fv(lp.u('uModel'), false, m);
            gl.uniform1f(lp.u('uAlpha'), Math.min(1, intensity));
            gl.uniform1f(lp.u('uSeed'), p.lime.seed ?? p.seed ?? 0);
            gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
          }
        }
        if (ships) {
          for (const s of ships) {
            if (!s.lime) continue;
            const intensity = s.lime.intensity || 0;
            if (intensity <= 0.004) continue;
            const r = (s.boundR || 0.3) * 1.08;
            const m = m4mulChain(m4translation(s.x, s.y, s.z), m4scale(r));
            gl.uniformMatrix4fv(lp.u('uModel'), false, m);
            gl.uniform1f(lp.u('uAlpha'), Math.min(1, intensity));
            gl.uniform1f(lp.u('uSeed'), s.lime.seed ?? s.id ?? 0);
            gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
          }
        }
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    }

    // --------------------------------------------------- Buzz Swarm bees ---
    // Every bee in each active flock, drawn as a small striped mesh with
    // fluttering translucent wings; model = beeModelMatrix(bee) (position,
    // yaw/pitch/roll along its flight path, per-bee size).
    if (buzzSwarms && buzzSwarms.length > 0 && this.beeMesh) {
      const bp = this.beeProg;
      bp.use();
      gl.uniformMatrix4fv(bp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(bp.u('uCamPos'), camPos);
      gl.uniform1f(bp.u('uTime'), time);
      gl.uniform1f(bp.u('uAlpha'), 1);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(this.beeMesh.vao);
      for (const swarm of buzzSwarms) {
        if (!swarm || !swarm.bees) continue;
        for (const b of swarm.bees) {
          gl.uniformMatrix4fv(bp.u('uModel'), false, beeModelMatrix(b));
          gl.uniform1f(bp.u('uSeed'), b.seed || 0);
          gl.drawArrays(gl.TRIANGLES, 0, this.beeMesh.count);
        }
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // ------------------------------------------------------ Roboto mechas ---
    // Gundam / Transformers-style humanoid robots: spawn pop-in in front of the
    // player, dash to the target, wind up and throw a giant punch (the arm is
    // slid forward in ROBOTO_VS by uArm), then hover, lift off and fade out.
    if (robotos && robotos.length > 0 && this.robotoMesh) {
      const rp = this.robotoProg;
      rp.use();
      gl.uniformMatrix4fv(rp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(rp.u('uCamPos'), camPos);
      gl.uniform1f(rp.u('uTime'), time);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(true);
      gl.bindVertexArray(this.robotoMesh.vao);
      for (const r of robotos) {
        const alpha = r.alpha ?? 1;
        if (alpha <= 0.004) continue;
        gl.uniformMatrix4fv(rp.u('uModel'), false, robotoModelMatrix(r));
        gl.uniform1f(rp.u('uArm'), r.armPose ?? 0);
        gl.uniform1f(rp.u('uAlpha'), alpha);
        gl.uniform1f(rp.u('uSeed'), r.seed || 0);
        gl.drawArrays(gl.TRIANGLES, 0, this.robotoMesh.count);
      }
      gl.disable(gl.BLEND);
    }

    // ------------------------------------------------------- Charlie dogs ----
    // Charlie the bulldog: spawned on the real floor in front of the player,
    // barks (lower jaw hinges open with uBark) and wags his stubby tail (uWag).
    if (charlies && charlies.length > 0 && this.charlieMesh) {
      const cp = this.charlieProg;
      cp.use();
      gl.uniformMatrix4fv(cp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(cp.u('uCamPos'), camPos);
      gl.uniform1f(cp.u('uTime'), time);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(true);
      gl.bindVertexArray(this.charlieMesh.vao);
      for (const c of charlies) {
        const alpha = c.alpha ?? 1;
        if (alpha <= 0.004) continue;
        gl.uniformMatrix4fv(cp.u('uModel'), false, charlieModelMatrix(c));
        gl.uniform1f(cp.u('uBark'), c.barkOpen ?? 0);
        gl.uniform1f(cp.u('uWag'), c.wag ?? 0);
        gl.uniform1f(cp.u('uAlpha'), alpha);
        gl.uniform1f(cp.u('uSeed'), c.seed || 0);
        gl.drawArrays(gl.TRIANGLES, 0, this.charlieMesh.count);
      }
      gl.disable(gl.BLEND);
    }

    // ---------------------------------------------------- Abundance coins ---
    // Gold coins from the 5 s Abundance shower: environment-map reflected gold
    // with an embossed rim/star relief, falling, bouncing off planets and the
    // floor and piling up with physics.
    if (abundance && abundance.coins && abundance.coins.length > 0 && this.coinMesh) {
      const cp = this.coinProg;
      cp.use();
      gl.uniformMatrix4fv(cp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(cp.u('uCamPos'), camPos);
      gl.uniform1f(cp.u('uTime'), time);
      gl.uniform1f(cp.u('uAlpha'), abundance.alpha ?? 1);
      if (this.envTex) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.envTex);
        gl.uniform1i(cp.u('uEnvMap'), 0);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(true);
      gl.bindVertexArray(this.coinMesh.vao);
      for (const c of abundance.coins) {
        gl.uniformMatrix4fv(cp.u('uModel'), false, abundanceCoinModelMatrix(c));
        gl.uniform1f(cp.u('uSeed'), c.seed || 0);
        gl.drawArrays(gl.TRIANGLES, 0, this.coinMesh.count);
      }
      gl.disable(gl.BLEND);
    }

    // ------------------------------------- Mister Freeze icicles + ice shards
    // Hanging icicles attached to each frozen planet/spaceship (grown from the
    // middle to the base) and the tumbling faceted shards left when a frozen
    // target shatters. Both use the lit frosted-ice program (ICE_VS/FS) with a
    // per-object model matrix, colour, alpha and seed.
    const hasIcicles = freezes && freezes.length > 0;
    const hasIceShards = iceShards && iceShards.length > 0;
    if (hasIcicles || hasIceShards) {
      const ip = this.iceProg;
      ip.use();
      gl.uniformMatrix4fv(ip.u('uViewProj'), false, viewProj);
      gl.uniform3fv(ip.u('uCamPos'), camPos);
      gl.uniform1f(ip.u('uTime'), time);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (hasIcicles && this.icicleMesh) {
        gl.bindVertexArray(this.icicleMesh.vao);
        for (const f of freezes) {
          if (!f.icicles || f.icicles.length === 0) continue;
          for (let k = 0; k < f.icicles.length; k++) {
            const ic = f.icicles[k];
            const grow = ic.grow ?? 0;
            if (grow <= 0.001) continue;
            gl.uniformMatrix4fv(ip.u('uModel'), false, freezeIcicleMatrix(ic, f.cx, f.cy, f.cz, f.radius));
            const col = k % 5 === 0 ? FREEZE_ICE_CORE : FREEZE_ICE_PALETTE[k % FREEZE_ICE_PALETTE.length];
            gl.uniform3f(ip.u('uColor'), col[0], col[1], col[2]);
            gl.uniform1f(ip.u('uAlpha'), 0.94);
            gl.uniform1f(ip.u('uSeed'), ic.seed || k * 0.7 + (f.seed || 0));
            gl.drawArrays(gl.TRIANGLES, 0, this.icicleMesh.count);
          }
        }
      }
      if (hasIceShards && this.iceShardMesh) {
        gl.bindVertexArray(this.iceShardMesh.vao);
        for (const s of iceShards) {
          const alpha = s.alpha ?? 1;
          if (alpha <= 0.004) continue;
          const m = m4mulChain(
            m4translation(s.x, s.y, s.z),
            m4rotX(s.rx || 0),
            m4rotY(s.ry || 0),
            m4rotZ(s.rz || 0),
            m4scale(s.size || 0.05)
          );
          gl.uniformMatrix4fv(ip.u('uModel'), false, m);
          const col = s.color || FREEZE_ICE_PALETTE[0];
          gl.uniform3f(ip.u('uColor'), col[0], col[1], col[2]);
          gl.uniform1f(ip.u('uAlpha'), alpha);
          gl.uniform1f(ip.u('uSeed'), s.seed || 0);
          gl.drawArrays(gl.TRIANGLES, 0, this.iceShardMesh.count);
        }
      }
      gl.disable(gl.BLEND);
    }

    // -------------------------------------------------- Sakura blossom tree ----
    // Big procedural cherry blossom tree growing on the floor in front of the
    // player: bark trunk + branches, swaying pink blossom crown (uAlpha fades
    // it out at the end of its lifetime). Blended so the fade-out is smooth.
    if (sakura && this.sakuraTreeMesh && this.sakuraTreeMesh.count > 0) {
      const tp = this.sakuraTreeProg;
      tp.use();
      gl.uniformMatrix4fv(tp.u('uViewProj'), false, viewProj);
      gl.uniformMatrix4fv(tp.u('uModel'), false, sakuraModelMatrix(sakura));
      gl.uniform1f(tp.u('uTime'), time);
      gl.uniform1f(tp.u('uAlpha'), sakura.alpha ?? 1);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(this.sakuraTreeMesh.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.sakuraTreeMesh.count);
      gl.disable(gl.BLEND);
    }

    // ------------------------------------------- annihilator spacetime wave
    // Translucent additive fresnel shells expanding from the player outwards.
    // (The star up/down lift is applied in STAR_VS / GLOW_VS via wave uniforms.)
    if (wave) {
      const opacity = waveShellOpacity(wave);
      const radius = waveRadius(wave);
      if (opacity > 0.004 && radius > 0.02) {
        const wp = this.waveProg;
        wp.use();
        gl.uniformMatrix4fv(wp.u('uViewProj'), false, viewProj);
        gl.uniform3fv(wp.u('uCamPos'), camPos);
        gl.uniform1f(wp.u('uTime'), time);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
        gl.depthMask(false);
        gl.bindVertexArray(this.sphereVao);

        // main wave front shell
        gl.uniform3f(wp.u('uColor'), 1.0, 0.86, 0.45);
        gl.uniform1f(wp.u('uOpacity'), opacity * 0.72);
        let wm = m4mulChain(m4translation(wave.x, wave.y, wave.z), m4scale(radius));
        gl.uniformMatrix4fv(wp.u('uModel'), false, wm);
        gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);

        // trailing inner ripple shell
        const innerR = radius * 0.8;
        if (innerR > 0.05) {
          gl.uniform3f(wp.u('uColor'), 1.0, 0.93, 0.72);
          gl.uniform1f(wp.u('uOpacity'), opacity * 0.3);
          wm = m4mulChain(m4translation(wave.x, wave.y, wave.z), m4scale(innerR));
          gl.uniformMatrix4fv(wp.u('uModel'), false, wm);
          gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
        }

        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    }

    // ------------------------------------------------------ imploder shells
    // Contracting translucent suction shell while everything is pulled into the
    // player, then an expanding shockwave when it all bursts outwards.
    if (imploder) {
      const opacity = imploderShellOpacity(imploder);
      const radius = imploderShellRadius(imploder);
      if (opacity > 0.004 && radius > 0.02) {
        const phase = imploderPhase(imploder);
        const wp = this.waveProg;
        wp.use();
        gl.uniformMatrix4fv(wp.u('uViewProj'), false, viewProj);
        gl.uniform3fv(wp.u('uCamPos'), camPos);
        gl.uniform1f(wp.u('uTime'), time);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
        gl.depthMask(false);
        gl.bindVertexArray(this.sphereVao);

        const mainCol = phase === 'implode' ? IMPLODER_COLOR : IMPLODER_BURST_COLOR;
        const innerCol = phase === 'implode' ? [0.85, 0.75, 1.0] : [1.0, 0.95, 1.0];
        gl.uniform3f(wp.u('uColor'), mainCol[0], mainCol[1], mainCol[2]);
        gl.uniform1f(wp.u('uOpacity'), opacity * 0.78);
        let wm = m4mulChain(m4translation(imploder.x, imploder.y, imploder.z), m4scale(radius));
        gl.uniformMatrix4fv(wp.u('uModel'), false, wm);
        gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);

        const innerR = radius * IMPLODER_SHELL_DEPTH;
        if (innerR > 0.04) {
          gl.uniform3f(wp.u('uColor'), innerCol[0], innerCol[1], innerCol[2]);
          gl.uniform1f(wp.u('uOpacity'), opacity * 0.32);
          wm = m4mulChain(m4translation(imploder.x, imploder.y, imploder.z), m4scale(innerR));
          gl.uniformMatrix4fv(wp.u('uModel'), false, wm);
          gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
        }

        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    }

    // ----------------------------------- weapon powerups + spinning bananas
    const hasPowerups = powerups && powerups.length > 0;
    const hasBananas = bananas && bananas.length > 0 && this.bananaVao;
    if (hasPowerups || hasBananas) {
      // metallic car-paint crystal cores + shiny golden thrown bananas
      const pp = this.powerupProg;
      pp.use();
      gl.uniformMatrix4fv(pp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(pp.u('uCamPos'), camPos);
      gl.uniform1f(pp.u('uTime'), time);
      if (this.envTex) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.envTex);
        gl.uniform1i(pp.u('uEnvMap'), 0);
      }
      if (hasPowerups) {
        gl.bindVertexArray(this.crystalVao);
        for (const u of powerups) {
          const bobY = Math.sin(time * u.bobSpeed + u.bobPhase) * u.bobAmp;
          const m = m4mulChain(
            m4translation(u.x, u.y + bobY, u.z),
            m4rotY(u.spin),
            m4rotX(0.22),
            m4scale(u.radius * u.scaleMul)
          );
          // 6 smooth environment-mapped metallic crystal styles (gold, silver,
          // metallic blue/purple/red/green), chosen randomly at spawn. Fallback
          // for manual / legacy powerup objects without a crystalStyle field.
          const style = crystalStyleByKey(u.crystalStyle) || (u.crystalColor ? null : crystalStyleFor(u.type || 'blaster'));
          const cc = u.crystalColor || (style ? style.color : null) || u.color || [1, 1, 1];
          gl.uniformMatrix4fv(pp.u('uModel'), false, m);
          gl.uniform3f(pp.u('uColor'), cc[0], cc[1], cc[2]);
          gl.uniform1f(pp.u('uHighlight'), u.highlight || 0);
          gl.drawArrays(gl.TRIANGLES, 0, this.crystalCount);
        }
      }
      if (hasBananas) {
        // Thrown bananas: procedurally modelled ridged crescent with a green
        // stem and dark blossom nub, spinning/tumbling in flight (rotation
        // driven by the projectile's own spin angle).
        gl.bindVertexArray(this.bananaVao);
        for (const b of bananas) {
          const m = m4mulChain(
            m4translation(b.x, b.y, b.z),
            m4rotY(b.spin),
            m4rotZ(b.spin * 0.62 + 0.7),
            m4rotX(0.25),
            m4scale(0.42)
          );
          gl.uniformMatrix4fv(pp.u('uModel'), false, m);
          gl.uniform1f(pp.u('uHighlight'), 0);
          // yellow waxy peel body
          gl.uniform3f(pp.u('uColor'), 1.0, 0.87, 0.14);
          gl.drawArrays(gl.TRIANGLES, 0, this.bananaBodyCount);
          // pale lime-green stem (pedicel)
          gl.uniform3f(pp.u('uColor'), 0.58, 0.72, 0.26);
          gl.drawArrays(gl.TRIANGLES, this.bananaBodyCount, this.bananaStemCount);
          // dry dark-brown blossom-end scar/nub
          gl.uniform3f(pp.u('uColor'), 0.32, 0.2, 0.1);
          gl.drawArrays(
            gl.TRIANGLES,
            this.bananaBodyCount + this.bananaStemCount,
            this.bananaTipCount
          );
        }
      }
    }

    // -------------------------------- additive halos (powerups + comet heads)
    // Reuses the star glow shader: a soft coloured halo around every powerup
    // crystal and around every comet head (plus a small white-hot core).
    {
      const data = this.haloData;
      let n = 0;
      if (powerups) {
        for (const u of powerups) {
          if (n >= MAX_HALOS) break;
          const bobY = Math.sin(time * u.bobSpeed + u.bobPhase) * u.bobAmp;
          const boost = u.highlight ? 1.5 : 1.0;
          const o = n * HALO_FLOATS;
          data[o] = u.x;
          data[o + 1] = u.y + bobY;
          data[o + 2] = u.z;
          data[o + 3] = 0.14 * (0.4 + 0.6 * u.scaleMul); // halo scales with the 2x crystal
          data[o + 4] = u.bobPhase + u.spin; // twinkle phase
          data[o + 5] = 0;
          data[o + 6] = 0;
          const hc = u.crystalColor || u.color;
          data[o + 7] = hc[0] * 1.1 * boost;
          data[o + 8] = hc[1] * 1.1 * boost;
          data[o + 9] = hc[2] * 1.1 * boost;
          n++;
        }
      }
      if (bananas) {
        // warm yellow halo around each spinning thrown banana
        for (const b of bananas) {
          if (n >= MAX_HALOS) break;
          const o = n * HALO_FLOATS;
          const flick = 0.9 + 0.1 * Math.sin(time * 8.0 + b.spin * 0.6);
          data[o] = b.x;
          data[o + 1] = b.y;
          data[o + 2] = b.z;
          data[o + 3] = 0.12 * flick;
          data[o + 4] = b.spin * 0.3;
          data[o + 5] = 0;
          data[o + 6] = 0;
          data[o + 7] = 1.25 * flick;
          data[o + 8] = 1.05 * flick;
          data[o + 9] = 0.3 * flick;
          n++;
        }
      }
      if (stickies) {
        // pulsing red/orange halo around each sticky bomb
        for (const s of stickies) {
          if (n >= MAX_HALOS) break;
          const stuck = s.state === 'stuck';
          const prog = stuck ? 1 - Math.max(0, Math.min(1, s.fuse / (s.fuseMax || 3))) : 0;
          const blink = 0.5 + 0.5 * Math.sin(time * (7 + prog * 28) + (s.seed || 0));
          const o = n * HALO_FLOATS;
          data[o] = s.x;
          data[o + 1] = s.y;
          data[o + 2] = s.z;
          data[o + 3] = stuck ? 0.1 + 0.06 * blink : 0.09;
          data[o + 4] = s.spin * 0.2;
          data[o + 5] = 0;
          data[o + 6] = 0;
          data[o + 7] = 1.1 + 0.8 * blink;
          data[o + 8] = stuck ? 0.32 + 0.5 * blink : 0.42;
          data[o + 9] = stuck ? 0.12 + 0.12 * blink : 0.85;
          n++;
        }
      }
      if (stickyShards) {
        // hot orange glow around flying sticky fragments
        for (const sh of stickyShards) {
          if (n >= MAX_HALOS) break;
          const o = n * HALO_FLOATS;
          data[o] = sh.x;
          data[o + 1] = sh.y;
          data[o + 2] = sh.z;
          data[o + 3] = 0.08;
          data[o + 4] = sh.seed || 0;
          data[o + 5] = 0;
          data[o + 6] = 0;
          data[o + 7] = 1.35;
          data[o + 8] = 0.68;
          data[o + 9] = 0.16;
          n++;
        }
      }
      if (comets) {
        for (const c of comets) {
          // soft comet halo in the comet colour
          if (n < MAX_HALOS) {
            const o = n * HALO_FLOATS;
            const flick = 0.85 + 0.15 * Math.sin(time * 9.0 + c.seed * 3.1);
            data[o] = c.x;
            data[o + 1] = c.y;
            data[o + 2] = c.z;
            data[o + 3] = 0.105 * (c.width / 0.115) * flick;
            data[o + 4] = c.seed;
            data[o + 5] = 0;
            data[o + 6] = 0;
            data[o + 7] = c.color[0] * 1.35 * flick;
            data[o + 8] = c.color[1] * 1.35 * flick;
            data[o + 9] = c.color[2] * 1.35 * flick;
            n++;
          }
          // small white-hot nucleus
          if (n < MAX_HALOS) {
            const o = n * HALO_FLOATS;
            data[o] = c.x;
            data[o + 1] = c.y;
            data[o + 2] = c.z;
            data[o + 3] = 0.03;
            data[o + 4] = c.seed + 1.7;
            data[o + 5] = 0;
            data[o + 6] = 0;
            data[o + 7] = 2.0;
            data[o + 8] = 1.9;
            data[o + 9] = 1.7;
            n++;
          }
        }
      }
      // electrified lightning targets crackle with a pulsing electric-blue halo
      if (planets) {
        for (const p of planets) {
          if (n >= MAX_HALOS) break;
          if (!(p.lightningTimer > 0)) continue;
          const o = n * HALO_FLOATS;
          const bob = Math.sin(time * p.bobSpeed + p.bobPhase) * p.bobAmp;
          const flick = 0.72 + 0.28 * Math.sin(time * 24 + p.seed) * Math.sin(time * 13 + p.seed * 2.3);
          data[o] = p.x;
          data[o + 1] = p.y + bob;
          data[o + 2] = p.z;
          data[o + 3] = p.radius * 1.18 * flick;
          data[o + 4] = p.seed;
          data[o + 5] = 0;
          data[o + 6] = 0;
          data[o + 7] = 0.75 + 0.6 * flick;
          data[o + 8] = 0.95 + 0.4 * flick;
          data[o + 9] = 1.5 + 0.5 * flick;
          n++;
        }
      }
      if (ships) {
        for (const s of ships) {
          if (n >= MAX_HALOS) break;
          if (!(s.lightningTimer > 0)) continue;
          const o = n * HALO_FLOATS;
          const flick = 0.7 + 0.3 * Math.sin(time * 27 + (s.id || 1)) * Math.sin(time * 15 + 1.9);
          data[o] = s.x;
          data[o + 1] = s.y;
          data[o + 2] = s.z;
          data[o + 3] = 0.22 * flick;
          data[o + 4] = (s.id || 1) * 0.7;
          data[o + 5] = 0;
          data[o + 6] = 0;
          data[o + 7] = 0.75 + 0.6 * flick;
          data[o + 8] = 0.95 + 0.4 * flick;
          data[o + 9] = 1.5 + 0.5 * flick;
          n++;
        }
      }
      if (n > 0) {
        const gp = this.glowProg;
        gp.use();
        gl.uniformMatrix4fv(gp.u('uViewProj'), false, viewProj);
        gl.uniform3f(gp.u('uCamRight'), viewMatrix[0], viewMatrix[4], viewMatrix[8]);
        gl.uniform3f(gp.u('uCamUp'), viewMatrix[1], viewMatrix[5], viewMatrix[9]);
        gl.uniform1f(gp.u('uTime'), time);
        this.applyWaveUniforms(gp, wave);
        // halos are not stars: never sucked into an imploder, always full scale
        this.applyImploderUniforms(gp, null);
        gl.uniform1f(gp.u('uStarFade'), 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.haloInstBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * HALO_FLOATS);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
        gl.depthMask(false);
        gl.bindVertexArray(this.haloVao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    }

    // ------------------------------------------- explosion fireball sprites
    // Camera-facing quads with premultiplied alpha, playing the fireball
    // atlas as a flipbook over each sprite's lifetime.
    if (explosions && explosions.length > 0 && this.fireballAtlasTex) {
      const data = this.fireballData;
      let n = 0;
      for (const s of explosions) {
        if (n >= MAX_FIREBALL_SPRITES) break;
        if (s.age < 0 || s.age >= s.life) continue;
        const progress = Math.max(0, Math.min(0.9999, s.age / s.life));
        const o = n * FIREBALL_STRIDE;
        data[o] = s.x;
        data[o + 1] = s.y;
        data[o + 2] = s.z;
        data[o + 3] = s.size;
        data[o + 4] = progress;
        data[o + 5] = s.rotBase;
        data[o + 6] = s.rotSpin;
        data[o + 7] = 1;
        n++;
      }
      if (n > 0) {
        const fp = this.fireballProg;
        fp.use();
        gl.uniformMatrix4fv(fp.u('uViewProj'), false, viewProj);
        gl.uniform3f(fp.u('uCamRight'), viewMatrix[0], viewMatrix[4], viewMatrix[8]);
        gl.uniform3f(fp.u('uCamUp'), viewMatrix[1], viewMatrix[5], viewMatrix[9]);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.fireballAtlasTex);
        gl.uniform1i(fp.u('uAtlas'), 0);
        const meta = this.fireballMeta;
        gl.uniform1f(fp.u('uFrames'), meta.frames);
        gl.uniform2f(fp.u('uGrid'), meta.cols, meta.rows);
        gl.uniform2f(fp.u('uAtlasSize'), meta.width, meta.height);
        gl.uniform1f(fp.u('uFrameSize'), meta.frameSize);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.fireballInstBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * FIREBALL_STRIDE);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.bindVertexArray(this.fireballVao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    }

    // ------------------------------------------ animated flame sprites
    // Looping flame tongues (flamethrower jet, ignition bursts and the fire
    // licking around burning planets/spaceships). Same billboard shader as the
    // fireballs, playing the looping flame atlas with per-sprite alpha fades.
    if (flames && flames.length > 0 && this.flameAtlasTex) {
      const data = this.flameData;
      const meta = this.flameMeta;
      let n = 0;
      for (const s of flames) {
        if (n >= MAX_FLAME_SPRITES) break;
        const t = s.age / s.life;
        if (!(t >= 0) || t >= 1) continue;
        const fadeIn = s.fadeIn > 0 ? Math.min(1, t / s.fadeIn) : 1;
        const fadeOut = s.fadeOut > 0 ? Math.min(1, (1 - t) / s.fadeOut) : 1;
        const ease = (v) => v * v * (3 - 2 * v);
        const alpha = (s.alpha ?? 1) * ease(Math.max(0, Math.min(1, fadeIn))) * ease(Math.max(0, Math.min(1, fadeOut)));
        if (alpha <= 0.004) continue;
        const grow = Math.pow(t, 0.55);
        const size = s.size + (s.sizeEnd - s.size) * grow;
        const rawLoop = s.frameOffset + s.age * ((FLAME_ATLAS_FPS / meta.frames) * (s.loopRate ?? 1));
        const loop = ((rawLoop % 1) + 1) % 1;
        const o = n * FIREBALL_STRIDE;
        data[o] = s.x;
        data[o + 1] = s.y;
        data[o + 2] = s.z;
        data[o + 3] = size;
        data[o + 4] = Math.min(0.9999, loop); // fractional frame -> atlas frame
        data[o + 5] = s.rot || 0;
        data[o + 6] = 0; // no cumulative spin while the loop phase wraps
        data[o + 7] = alpha;
        n++;
      }
      if (n > 0) {
        const fp = this.fireballProg;
        fp.use();
        gl.uniformMatrix4fv(fp.u('uViewProj'), false, viewProj);
        gl.uniform3f(fp.u('uCamRight'), viewMatrix[0], viewMatrix[4], viewMatrix[8]);
        gl.uniform3f(fp.u('uCamUp'), viewMatrix[1], viewMatrix[5], viewMatrix[9]);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.flameAtlasTex);
        gl.uniform1i(fp.u('uAtlas'), 0);
        gl.uniform1f(fp.u('uFrames'), meta.frames);
        gl.uniform2f(fp.u('uGrid'), meta.cols, meta.rows);
        gl.uniform2f(fp.u('uAtlasSize'), meta.width, meta.height);
        gl.uniform1f(fp.u('uFrameSize'), meta.frameSize);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.flameInstBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * FIREBALL_STRIDE);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.bindVertexArray(this.flameVao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    }

    // -------------------------------------------- missile smoke trail puffs
    if (smoke && smoke.length > 0 && this.smokeAtlasTex) {
      const data = this.smokeData;
      let n = 0;
      for (const p of smoke) {
        if (n >= MAX_SMOKE) break;
        if (p.alpha <= 0.008) continue;
        const o = n * SMOKE_STRIDE;
        data[o] = p.x;
        data[o + 1] = p.y;
        data[o + 2] = p.z;
        data[o + 3] = p.size;
        data[o + 4] = p.rot;
        data[o + 5] = p.alpha;
        data[o + 6] = p.frame;
        n++;
      }
      if (n > 0) {
        const sp = this.smokeProg;
        sp.use();
        gl.uniformMatrix4fv(sp.u('uViewProj'), false, viewProj);
        gl.uniform3f(sp.u('uCamRight'), viewMatrix[0], viewMatrix[4], viewMatrix[8]);
        gl.uniform3f(sp.u('uCamUp'), viewMatrix[1], viewMatrix[5], viewMatrix[9]);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.smokeAtlasTex);
        gl.uniform1i(sp.u('uAtlas'), 0);
        const meta = this.smokeMeta;
        gl.uniform2f(sp.u('uGrid'), meta.cols, meta.rows);
        gl.uniform2f(sp.u('uAtlasSize'), meta.width, meta.height);
        gl.uniform1f(sp.u('uFrameSize'), meta.frameSize);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.smokeInstBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * SMOKE_STRIDE);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.bindVertexArray(this.smokeVao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    }

    // -------------------------------------------------------------- particles
    const parts = effects ? effects.particles : null;
    if (parts && parts.length > 0) {
      const pp = this.pointProg;
      pp.use();
      gl.uniformMatrix4fv(pp.u('uViewProj'), false, viewProj);
      gl.uniform1f(pp.u('uViewportH'), viewportH);
      gl.uniform1f(pp.u('uProjY'), projMatrix[5]);

      const n = Math.min(parts.length, MAX_POINTS);
      const arr = this.pointData;
      let o = 0;
      for (let i = 0; i < n; i++) {
        const q = parts[i];
        const k = Math.max(0, q.life / q.maxLife);
        arr[o++] = q.x;
        arr[o++] = q.y;
        arr[o++] = q.z;
        arr[o++] = q.r;
        arr[o++] = q.g;
        arr[o++] = q.b;
        arr[o++] = q.a * k;
        arr[o++] = q.size * (0.55 + 0.45 * k);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pointVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, arr, 0, o);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      gl.depthMask(false);
      gl.bindVertexArray(this.pointVao);
      gl.drawArrays(gl.POINTS, 0, n);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // ---------------------------------- glowing thruster & comet trails ----
    // Additive camera-facing flame ribbons: a white-hot core at each spaceship
    // thruster nozzle (and comet head) fading into the exhaust / comet colour
    // along a turbulent, tapering tail. Depth-tested, alpha left untouched.
    const trailQuads = this.buildTrails(camPos, ships, comets);
    if (trailQuads > 0) {
      const tp = this.trailProg;
      tp.use();
      gl.uniformMatrix4fv(tp.u('uViewProj'), false, viewProj);
      gl.uniform1f(tp.u('uTime'), time);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.trailVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.trailData, 0, trailQuads * 4 * TRAIL_STRIDE);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      gl.depthMask(false);
      gl.bindVertexArray(this.trailVao);
      gl.drawElements(gl.TRIANGLES, trailQuads * 6, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // --------------------------------------------- animated chain-lightning
    // Jagged additive ribbons for every active lightning weapon arc (growing
    // from source to target, then crackling while the 5 s fuse burns).
    const lightningQuads = this.buildLightning(camPos, lightningArcs, time);
    if (lightningQuads > 0) {
      const lp = this.lightningProg;
      lp.use();
      gl.uniformMatrix4fv(lp.u('uViewProj'), false, viewProj);
      gl.uniform1f(lp.u('uTime'), time);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lightningVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.lightningData, 0, lightningQuads * 4 * TRAIL_STRIDE);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      gl.depthMask(false);
      gl.bindVertexArray(this.lightningVao);
      gl.drawElements(gl.TRIANGLES, lightningQuads * 6, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // ------------------------------------------- Mister Freeze icy beams ----
    // Camera-facing additive ribbons growing from the player to each frozen
    // target (bright white-cyan core, frosted halo, racing crystal facets and
    // end flares). Drawn after the trails / lightning in the additive pass.
    const freezeQuads = this.buildFreezeBeams(camPos, freezes, time);
    if (freezeQuads > 0) {
      const fp = this.freezeBeamProg;
      fp.use();
      gl.uniformMatrix4fv(fp.u('uViewProj'), false, viewProj);
      gl.uniform1f(fp.u('uTime'), time);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.freezeBeamVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.freezeBeamData, 0, freezeQuads * 4 * TRAIL_STRIDE);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      gl.depthMask(false);
      gl.bindVertexArray(this.freezeBeamVao);
      gl.drawElements(gl.TRIANGLES, freezeQuads * 6, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // ------------------------------------------ Flood fish & dolphins ------
    // The creatures swimming inside the flood water (sunk with the shrinking
    // water column and faded out near the end). Drawn before the translucent
    // water surface so the water tints them; never above the water level.
    if (flood && ((flood.fish && flood.fish.length > 0) || (flood.dolphins && flood.dolphins.length > 0))) {
      const fp = this.faunaProg;
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      fp.use();
      gl.uniformMatrix4fv(fp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(fp.u('uCamPos'), camPos);
      gl.uniform1f(fp.u('uTime'), time);
      const drawCreatures = (list, mesh, wiggle, wiggleAmp) => {
        if (!list || !mesh) return;
        gl.bindVertexArray(mesh.vao);
        gl.uniform1f(fp.u('uWiggle'), wiggle);
        gl.uniform1f(fp.u('uWiggleAmp'), wiggleAmp);
        for (const c of list) {
          const alpha = c.alpha ?? 1;
          if (alpha <= 0.004) continue;
          gl.uniformMatrix4fv(fp.u('uModel'), false, floodFaunaMatrix(c));
          gl.uniform3f(fp.u('uColor'), c.color[0], c.color[1], c.color[2]);
          gl.uniform1f(fp.u('uAlpha'), alpha);
          gl.uniform1f(fp.u('uSeed'), c.wigglePhase || 0);
          gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
        }
      };
      drawCreatures(flood.fish, this.fishMesh, 7.5, 0.055);
      drawCreatures(flood.dolphins, this.dolphinMesh, 3.6, 0.04);
      gl.disable(gl.BLEND);
    }

    // ------------------------------------------------- Flood ocean surface ---
    // Animated 3D waves on a tessellated room-sized water plane, semi-transparent
    // glossy shading, clipped at the real floor so the flood rises out of and
    // subsides back down into the floor.
    if (flood && flood.alpha > 0.004 && this.waterVao) {
      const wp = this.waterProg;
      wp.use();
      gl.uniformMatrix4fv(wp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(wp.u('uCamPos'), camPos);
      gl.uniform1f(wp.u('uTime'), time);
      gl.uniform1f(wp.u('uLevel'), flood.level);
      gl.uniform1f(wp.u('uFloorY'), flood.floorY ?? 0);
      gl.uniform1f(wp.u('uAlpha'), flood.alpha);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(this.waterVao);
      gl.drawElements(gl.TRIANGLES, this.waterCount, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // ---------------------------------------------------- Snow billboards ----
    const snowQuads = this.buildSnowQuads(snow, viewMatrix);
    if (snowQuads > 0) {
      const sp = this.snowProg;
      sp.use();
      gl.uniformMatrix4fv(sp.u('uViewProj'), false, viewProj);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.snowBatch.vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.snowBatch.data, 0, snowQuads * 4 * WEATHER_FLOATS);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(this.snowBatch.vao);
      gl.drawElements(gl.TRIANGLES, snowQuads * 6, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // ------------------------------------------------------ Rain streaks -----
    const rainQuads = this.buildRainQuads(rain, camPos, viewMatrix);
    if (rainQuads > 0) {
      const rp = this.rainProg;
      rp.use();
      gl.uniformMatrix4fv(rp.u('uViewProj'), false, viewProj);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.rainBatch.vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.rainBatch.data, 0, rainQuads * 4 * WEATHER_FLOATS);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(this.rainBatch.vao);
      gl.drawElements(gl.TRIANGLES, rainQuads * 6, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // -------------------------------------------------- Autumn wind leaves ----
    const leafQuads = this.buildLeafQuads(wind, viewMatrix);
    if (leafQuads > 0) {
      const lp = this.leafProg;
      lp.use();
      gl.uniformMatrix4fv(lp.u('uViewProj'), false, viewProj);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.leafBatch.vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.leafBatch.data, 0, leafQuads * 4 * WEATHER_FLOATS);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(this.leafBatch.vao);
      gl.drawElements(gl.TRIANGLES, leafQuads * 6, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // ------------------------------------------------- Sakura falling petals ---
    const petalQuads = this.buildSakuraPetalQuads(sakura, viewMatrix);
    if (petalQuads > 0) {
      const pp = this.sakuraPetalProg;
      pp.use();
      gl.uniformMatrix4fv(pp.u('uViewProj'), false, viewProj);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.petalBatch.vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.petalBatch.data, 0, petalQuads * 4 * WEATHER_FLOATS);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(this.petalBatch.vao);
      gl.drawElements(gl.TRIANGLES, petalQuads * 6, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // ----------------------------------------------- Disco coloured light cones
    // Soft volumetric cones of coloured spotlight sweeping through the room
    // while the Disco weapon is active (game.disco.beams → DISCO_BEAM_VS/FS).
    if (disco && disco.beams && disco.beams.length > 0 && this.discoBeamVao) {
      const bp = this.discoBeamProg;
      const inten = disco.intensity ?? 1;
      bp.use();
      gl.uniformMatrix4fv(bp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(bp.u('uCamPos'), camPos);
      gl.uniform1f(bp.u('uTime'), time);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(this.discoBeamVao);
      for (let k = 0; k < disco.beams.length; k++) {
        const b = disco.beams[k];
        const alpha = inten * (b.alpha ?? 1);
        if (alpha <= 0.004) continue;
        gl.uniformMatrix4fv(bp.u('uModel'), false, discoBeamMatrix(b));
        gl.uniform3f(bp.u('uColor'), b.color[0], b.color[1], b.color[2]);
        gl.uniform1f(bp.u('uAlpha'), alpha * 0.62);
        gl.uniform1f(bp.u('uSeed'), (b.seed ?? k) + (disco.seed || 0));
        gl.drawArrays(gl.TRIANGLES, 0, this.discoBeamCount);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // ------------------------------------------------- Ascension light beams --
    // Soft lavender-white pillars of light from the sky, one per planet being
    // lifted upward by the Ascension weapon (camera-facing ribbons).
    const ascensionQuads = this.buildAscensionQuads(ascension, camPos);
    if (ascensionQuads > 0) {
      const ap = this.ascensionProg;
      ap.use();
      gl.uniformMatrix4fv(ap.u('uViewProj'), false, viewProj);
      gl.uniform1f(ap.u('uTime'), time);
      gl.uniform1f(ap.u('uSeed'), ascension.seed || 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ascensionBatch.vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.ascensionBatch.data, 0, ascensionQuads * 4 * WEATHER_FLOATS);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(this.ascensionBatch.vao);
      gl.drawElements(gl.TRIANGLES, ascensionQuads * 6, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // --------------------------------------------------------- Rift tears ----
    // Jagged black-and-purple dimensional tears: the opened tear plus any
    // in-flight rift-bolts (drawn as small flying rips), camera-facing quads
    // with depth testing on and depth writes off.
    if ((rift || (riftBolts && riftBolts.length > 0)) && this.riftQuadVao) {
      const rp = this.riftProg;
      rp.use();
      gl.uniformMatrix4fv(rp.u('uViewProj'), false, viewProj);
      gl.uniform1f(rp.u('uTime'), time);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(this.riftQuadVao);
      const rx = viewMatrix[0], ry = viewMatrix[4], rz = viewMatrix[8];
      const ux = viewMatrix[1], uy = viewMatrix[5], uz = viewMatrix[9];
      gl.uniform3f(rp.u('uRight'), rx, ry, rz);
      gl.uniform3f(rp.u('uUp'), ux, uy, uz);
      if (riftBolts && riftBolts.length > 0) {
        for (const b of riftBolts) {
          gl.uniform3f(rp.u('uCenter'), b.x, b.y, b.z);
          gl.uniform1f(rp.u('uSize'), 0.19);
          gl.uniform1f(rp.u('uOpen'), 0.8 + 0.2 * Math.sin(time * 14.0 + (b.seed || 0) * 3.0));
          gl.uniform1f(rp.u('uSeed'), b.seed || 0);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        }
      }
      if (rift && rift.open > 0.004) {
        const pulse = 1 + 0.035 * Math.sin(time * 7.5 + (rift.seed || 0)) + 0.02 * Math.sin(time * 17.0 + 1.3);
        const size = RIFT_SIZE * (0.72 + 0.28 * rift.open) * pulse;
        gl.uniform3f(rp.u('uCenter'), rift.x, rift.y, rift.z);
        gl.uniform1f(rp.u('uSize'), size);
        gl.uniform1f(rp.u('uOpen'), rift.open);
        gl.uniform1f(rp.u('uSeed'), rift.seed || 0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // -------------------------------------------------------- Spin vortexes ---
    // Glowing spinning vortex billboards: in-flight Spin bolts (small spinning
    // gyros) plus the whirl around a planet/spaceship being spun flat (the
    // billboard squashes along with the target's spinSquash).
    if ((spin || (spinBolts && spinBolts.length > 0)) && this.billboardQuadVao) {
      const sp = this.spinProg;
      sp.use();
      gl.uniformMatrix4fv(sp.u('uViewProj'), false, viewProj);
      gl.uniform1f(sp.u('uTime'), time);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(this.billboardQuadVao);
      const rx = viewMatrix[0], ry = viewMatrix[4], rz = viewMatrix[8];
      const ux = viewMatrix[1], uy = viewMatrix[5], uz = viewMatrix[9];
      gl.uniform3f(sp.u('uRight'), rx, ry, rz);
      gl.uniform3f(sp.u('uUp'), ux, uy, uz);
      gl.uniform3f(sp.u('uColor'), SPIN_COLOR[0], SPIN_COLOR[1], SPIN_COLOR[2]);
      if (spinBolts && spinBolts.length > 0) {
        for (const b of spinBolts) {
          gl.uniform3f(sp.u('uCenter'), b.x, b.y, b.z);
          gl.uniform1f(sp.u('uSize'), SPIN_BOLT_SIZE);
          gl.uniform1f(sp.u('uSquash'), 0.62);
          gl.uniform1f(sp.u('uAngle'), b.angle || 0);
          gl.uniform1f(sp.u('uAlpha'), 0.95);
          gl.uniform1f(sp.u('uSeed'), (b.seed || 0) * 0.7);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        }
      }
      if (spin && spin.target) {
        const progress = spin.progress ?? 0;
        const aura = spinAuraAlpha(progress);
        if (aura > 0.004) {
          const pulse = 1 + 0.05 * Math.sin(time * 22.0 + (spin.seed || 0));
          const size = ((spin.radius || 0.25) * SPIN_AURA_SIZE + SPIN_AURA_PAD) * pulse;
          gl.uniform3f(sp.u('uCenter'), spin.x, spin.y, spin.z);
          gl.uniform1f(sp.u('uSize'), size);
          gl.uniform1f(sp.u('uSquash'), Math.max(0.12, spin.target.spinSquash ?? 1));
          gl.uniform1f(sp.u('uAngle'), spin.angle || 0);
          gl.uniform1f(sp.u('uAlpha'), 0.9 * aura);
          gl.uniform1f(sp.u('uSeed'), spin.seed || 0);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        }
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // ------------------------------------------------------ Glitch darts ---
    // In-flight corrupted-data darts: small flickering glitch-teal/white bars
    // with RGB split and scanline jitter (camera-facing billboards).
    if (glitchBolts && glitchBolts.length > 0 && this.billboardQuadVao) {
      const gp = this.glitchBoltProg;
      gp.use();
      gl.uniformMatrix4fv(gp.u('uViewProj'), false, viewProj);
      gl.uniform1f(gp.u('uTime'), time);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(this.billboardQuadVao);
      const rx = viewMatrix[0], ry = viewMatrix[4], rz = viewMatrix[8];
      const ux = viewMatrix[1], uy = viewMatrix[5], uz = viewMatrix[9];
      gl.uniform3f(gp.u('uRight'), rx, ry, rz);
      gl.uniform3f(gp.u('uUp'), ux, uy, uz);
      for (const b of glitchBolts) {
        gl.uniform3f(gp.u('uCenter'), b.x, b.y, b.z);
        gl.uniform1f(gp.u('uSize'), GLITCH_BOLT_SIZE);
        gl.uniform1f(gp.u('uSeed'), b.seed || 0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // ------------------------------------------- Cupid love-heart billboards
    // Procedural heart-shaped SDF quads floating up over both love-struck
    // planets, with glossy highlights, soft pink glow and premultiplied alpha.
    const heartQuads = this.buildHeartQuads(loveHearts, viewMatrix);
    if (heartQuads > 0) {
      const hp = this.heartProg;
      hp.use();
      gl.uniformMatrix4fv(hp.u('uViewProj'), false, viewProj);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.heartVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.heartData, 0, heartQuads * 4 * HEART_FLOATS);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(this.heartVao);
      gl.drawElements(gl.TRIANGLES, heartQuads * 6, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // ------------------------------------------------------------------ beams
    const beamCount = this.buildBeams(camPos, [effects ? effects.beams : null, aimBeams, shotBeams]);
    if (beamCount > 0) {
      const bp = this.beamProg;
      bp.use();
      gl.uniformMatrix4fv(bp.u('uViewProj'), false, viewProj);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.beamVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.beamData, 0, beamCount * 4 * BEAM_STRIDE);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      gl.depthMask(false);
      gl.bindVertexArray(this.beamVao);
      gl.drawElements(gl.TRIANGLES, beamCount * 6, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // -------------------------------- first-person protein bar (3 bites) -----
    // Drawn last in its own cleared depth buffer: the box's own faces depth-test
    // correctly (front face occludes the inner back face, carved bite holes show
    // the pale protein core inside) while the held bar stays in front of the
    // whole world. uBites carves 0..3 bite marks out of the top/front edge.
    if (proteinBar && proteinBar.barVisible && this.barVao) {
      const bp = this.proteinProg;
      bp.use();
      gl.depthMask(true);
      clearDepthInEye();
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.disable(gl.BLEND);
      gl.uniformMatrix4fv(bp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(bp.u('uCamPos'), camPos);
      gl.uniform1f(bp.u('uTime'), time);
      gl.uniform1f(bp.u('uBites'), proteinBar.bites || 0);
      const model = firstPersonProteinBarMatrix(viewMatrix, camPos, proteinBar, time);
      gl.uniformMatrix4fv(bp.u('uModel'), false, model);
      gl.bindVertexArray(this.barVao);
      gl.drawArrays(gl.TRIANGLES, 0, this.barCount);
    }

    // --------------------------------------- first-person handheld fan -------
    // Drawn in its own cleared depth buffer (like the Protein Bar): the fan is
    // held in the lower-right of the view, its five blades spin via uSpin
    // (FAN_VS rotates part-1 vertices around local Z), its LED glows brighter
    // with uSpinNorm, and the whole model fades/rises with fan.raise.
    if (fan && fan.raise > 0.02 && this.fanVao) {
      const fp = this.fanProg;
      fp.use();
      gl.depthMask(true);
      clearDepthInEye();
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(fp.u('uViewProj'), false, viewProj);
      gl.uniform3fv(fp.u('uCamPos'), camPos);
      gl.uniform1f(fp.u('uTime'), time);
      gl.uniform1f(fp.u('uSpin'), fan.angle || 0);
      gl.uniform1f(fp.u('uSpinNorm'), fan.spinNorm || 0);
      gl.uniform1f(fp.u('uAlpha'), Math.min(1, fan.raise * 1.25));
      gl.uniformMatrix4fv(fp.u('uModel'), false, firstPersonFanMatrix(viewMatrix, camPos, fan, time));
      gl.bindVertexArray(this.fanVao);
      gl.drawArrays(gl.TRIANGLES, 0, this.fanCount);
      gl.disable(gl.BLEND);
    }

    // ------------------------------------------ nuclear detonation flash -----
    // Blinding warm-white full-screen flash right after a Nuke detonation,
    // decaying over ~1 s; reuses the protein-bar screen filter shader.
    if (nukes && nukes.length > 0) {
      let flash = 0;
      for (const n of nukes) flash = Math.max(flash, nukeFlashAt(n.age));
      if (flash > 0.004) {
        const fp = this.filterProg;
        fp.use();
        bindFullscreenPass();
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform3f(fp.u('uColor'), NUKE_FLASH_COLOR[0], NUKE_FLASH_COLOR[1], NUKE_FLASH_COLOR[2]);
        gl.uniform1f(fp.u('uIntensity'), flash);
        gl.uniform1f(fp.u('uMaxAlpha'), 0.9);
        gl.bindVertexArray(this.emptyVao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        gl.enable(gl.DEPTH_TEST);
      }
    }

    // -------------------------------------- blue screen filter (protein bar) --
    // Full-screen premultiplied blue wash that fades in, holds for 10 s and
    // fades back out. Drawn over everything (tints both the opaque desktop view
    // and the transparent WebXR passthrough framebuffer).
    if (proteinBar && proteinBar.blueIntensity > 0.004) {
      const fp = this.filterProg;
      fp.use();
      bindFullscreenPass();
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform3f(fp.u('uColor'), PROTEIN_BLUE_COLOR[0], PROTEIN_BLUE_COLOR[1], PROTEIN_BLUE_COLOR[2]);
      gl.uniform1f(fp.u('uIntensity'), proteinBar.blueIntensity);
      gl.uniform1f(fp.u('uMaxAlpha'), PROTEIN_BLUE_MAX_ALPHA);
      gl.bindVertexArray(this.emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST);
    }

    // ------------------------------------------ Ooo the colors hue filter ----
    // 10-second full-screen animated filter: hue cycles continuously across all
    // colours with a spatial spectrum + moving rainbow bands, premultiplied
    // alpha over everything (desktop and transparent AR passthrough alike).
    if (oooColors && oooColors.intensity > 0.004) {
      const op = this.oooColorsProg;
      op.use();
      bindFullscreenPass();
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(op.u('uHue'), oooColors.hue || 0);
      gl.uniform1f(op.u('uIntensity'), oooColors.intensity);
      gl.uniform1f(op.u('uMaxAlpha'), OOO_COLORS_MAX_ALPHA);
      gl.uniform1f(op.u('uTime'), oooColors.age || 0);
      gl.bindVertexArray(this.emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST);
    }

    // ------------------------------- extended arsenal overlays (104 weapons) --
    // Makeover meshes (EXTLOOK), camera-facing billboard sprites and the
    // full-screen filter overlays (vaporwave, comic, kaleidoscope, pause...).
    if (ext && this.extRenderer) {
      drawExtRenderer(this.extRenderer, {
        gl,
        viewProj,
        viewMatrix,
        camPos,
        time,
        ext,
        planets,
        ships,
        planetModel: (p) => this.planetModel(p, time),
        shipModelMatrix,
        viewportX: eyeX,
        viewportY: eyeY,
        viewportW,
        viewportH,
      });
    }

    gl.bindVertexArray(null);
    gl.disable(gl.SCISSOR_TEST);
  }

  // Builds camera-facing additive ribbon quads for every spaceship thruster
  // trail and every comet tail (newest history point first, aged in seconds).
  // Returns the number of quads written to `this.trailData`.
  buildTrails(camPos, ships, comets) {
    const data = this.trailData;
    let quads = 0;

    const append = (pts, opts) => {
      if (!pts || pts.length < 2) return;
      const color = opts.color;
      const seed = opts.seed;
      const life = Math.max(1e-4, opts.life);
      const width = opts.width;
      const wStart = opts.widthStart ?? 1.0;
      const wEnd = opts.widthEnd ?? 0.28;
      const flare = opts.flare ?? 0.35;
      let prevSx = 0, prevSy = 0, prevSz = 0, hasPrev = false;
      for (let i = 0; i < pts.length - 1 && quads < MAX_TRAIL_QUADS; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const dl = Math.hypot(dx, dy, dz);
        if (dl < 1e-4) continue;
        const ux = dx / dl, uy = dy / dl, uz = dz / dl;

        // camera-facing side vector: (segment direction) x (to camera)
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        const mz = (a.z + b.z) * 0.5;
        const vx = camPos[0] - mx;
        const vy = camPos[1] - my;
        const vz = camPos[2] - mz;
        let sx = uy * vz - uz * vy;
        let sy = uz * vx - ux * vz;
        let sz = ux * vy - uy * vx;
        let sl = Math.hypot(sx, sy, sz);
        if (sl < 1e-5) {
          sx = -uz;
          sy = 0;
          sz = ux;
          sl = Math.hypot(sx, sy, sz) || 1;
        }
        sx /= sl;
        sy /= sl;
        sz /= sl;
        // keep the ribbon from flipping over between consecutive segments
        if (hasPrev && sx * prevSx + sy * prevSy + sz * prevSz < 0) {
          sx = -sx;
          sy = -sy;
          sz = -sz;
        }
        prevSx = sx;
        prevSy = sy;
        prevSz = sz;
        hasPrev = true;

        const ua = Math.min(1, Math.max(0, a.age / life));
        const ub = Math.min(1, Math.max(0, b.age / life));
        const wa = width * (wStart + (wEnd - wStart) * ua + flare * Math.exp(-ua * 14)) * 0.5;
        const wb = width * (wStart + (wEnd - wStart) * ub + flare * Math.exp(-ub * 14)) * 0.5;

        let o = quads * 4 * TRAIL_STRIDE;
        // a - side
        data[o++] = a.x - sx * wa; data[o++] = a.y - sy * wa; data[o++] = a.z - sz * wa;
        data[o++] = ua; data[o++] = -1;
        data[o++] = color[0]; data[o++] = color[1]; data[o++] = color[2]; data[o++] = seed;
        // a + side
        data[o++] = a.x + sx * wa; data[o++] = a.y + sy * wa; data[o++] = a.z + sz * wa;
        data[o++] = ua; data[o++] = 1;
        data[o++] = color[0]; data[o++] = color[1]; data[o++] = color[2]; data[o++] = seed;
        // b - side
        data[o++] = b.x - sx * wb; data[o++] = b.y - sy * wb; data[o++] = b.z - sz * wb;
        data[o++] = ub; data[o++] = -1;
        data[o++] = color[0]; data[o++] = color[1]; data[o++] = color[2]; data[o++] = seed;
        // b + side
        data[o++] = b.x + sx * wb; data[o++] = b.y + sy * wb; data[o++] = b.z + sz * wb;
        data[o++] = ub; data[o++] = 1;
        data[o++] = color[0]; data[o++] = color[1]; data[o++] = color[2]; data[o++] = seed;
        quads++;
      }
    };

    // spaceship thrusters: bright nozzle flare tapering to a thin tip
    if (ships) {
      for (const ship of ships) {
        const trails = ship.trails;
        if (!trails) continue;
        const def = ship.def || {};
        const color = def.exhaustColor || [1.0, 0.7, 0.3];
        const width = def.thrusterWidth || 0.08;
        const life = ship.trailLife || SHIP_TRAIL_LIFE;
        for (let e = 0; e < trails.length; e++) {
          append(trails[e], {
            color,
            width,
            life,
            seed: ((ship.id || 1) % 97) * 0.37 + e * 2.17,
            widthStart: 1.0,
            widthEnd: 0.26,
            flare: 0.45,
          });
        }
      }
    }

    // comets: narrow glowing head flaring into a wider, fading tail
    if (comets) {
      for (const c of comets) {
        append(c.trail, {
          color: c.color,
          width: c.width,
          life: c.trailLife || 0.95,
          seed: c.seed || 0,
          widthStart: 0.42,
          widthEnd: 1.0,
          flare: 0.7,
        });
      }
    }
    return quads;
  }

  // Builds camera-facing additive ribbon quads for each active lightning arc
  // using the animated jagged bolt path. Returns the number of quads written.
  buildLightning(camPos, arcs, time) {
    if (!arcs || arcs.length === 0) return 0;
    const data = this.lightningData;
    let quads = 0;
    for (const arc of arcs) {
      const pts = lightningBoltPoints(arc, time);
      if (pts.length < 2) continue;
      const color = arc.color || LIGHTNING_BOLT_COLOR;
      const seed = arc.seed || 0;
      const width = 0.085;
      let prevSx = 0, prevSy = 0, prevSz = 0, hasPrev = false;
      const segs = pts.length - 1;
      for (let i = 0; i < segs && quads < MAX_LIGHTNING_QUADS; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const dz = b[2] - a[2];
        const dl = Math.hypot(dx, dy, dz);
        if (dl < 1e-4) continue;
        const ux = dx / dl, uy = dy / dl, uz = dz / dl;
        const mx = (a[0] + b[0]) * 0.5;
        const my = (a[1] + b[1]) * 0.5;
        const mz = (a[2] + b[2]) * 0.5;
        const vx = camPos[0] - mx;
        const vy = camPos[1] - my;
        const vz = camPos[2] - mz;
        let sx = uy * vz - uz * vy;
        let sy = uz * vx - ux * vz;
        let sz = ux * vy - uy * vx;
        let sl = Math.hypot(sx, sy, sz);
        if (sl < 1e-5) {
          sx = -uz;
          sy = 0;
          sz = ux;
          sl = Math.hypot(sx, sy, sz) || 1;
        }
        sx /= sl;
        sy /= sl;
        sz /= sl;
        if (hasPrev && sx * prevSx + sy * prevSy + sz * prevSz < 0) {
          sx = -sx;
          sy = -sy;
          sz = -sz;
        }
        prevSx = sx;
        prevSy = sy;
        prevSz = sz;
        hasPrev = true;
        const ua = i / segs;
        const ub = (i + 1) / segs;
        const endFlare = (u) => 1 + 0.55 * Math.exp(-u * 9) + 0.55 * Math.exp(-(1 - u) * 9);
        const wa = width * 0.5 * endFlare(ua);
        const wb = width * 0.5 * endFlare(ub);
        let o = quads * 4 * TRAIL_STRIDE;
        // a - side
        data[o++] = a[0] - sx * wa; data[o++] = a[1] - sy * wa; data[o++] = a[2] - sz * wa;
        data[o++] = ua; data[o++] = -1;
        data[o++] = color[0]; data[o++] = color[1]; data[o++] = color[2]; data[o++] = seed;
        // a + side
        data[o++] = a[0] + sx * wa; data[o++] = a[1] + sy * wa; data[o++] = a[2] + sz * wa;
        data[o++] = ua; data[o++] = 1;
        data[o++] = color[0]; data[o++] = color[1]; data[o++] = color[2]; data[o++] = seed;
        // b - side
        data[o++] = b[0] - sx * wb; data[o++] = b[1] - sy * wb; data[o++] = b[2] - sz * wb;
        data[o++] = ub; data[o++] = -1;
        data[o++] = color[0]; data[o++] = color[1]; data[o++] = color[2]; data[o++] = seed;
        // b + side
        data[o++] = b[0] + sx * wb; data[o++] = b[1] + sy * wb; data[o++] = b[2] + sz * wb;
        data[o++] = ub; data[o++] = 1;
        data[o++] = color[0]; data[o++] = color[1]; data[o++] = color[2]; data[o++] = seed;
        quads++;
      }
    }
    return quads;
  }

  // Builds camera-facing additive ribbon quads for each active Mister Freeze
  // ray: a straight icy beam from the player (drawn from x0,y0,z0) growing to
  // the target (beamGrow 0..1), widening toward the target with bright flares
  // at both ends. Returns the number of quads written.
  buildFreezeBeams(camPos, freezes, time) {
    if (!freezes || freezes.length === 0) return 0;
    const data = this.freezeBeamData;
    let quads = 0;
    const segs = 6;
    for (const f of freezes) {
      const grow = f.beamGrow ?? freezeBeamGrowAt(f.age || 0);
      if (!(grow > 0.002)) continue;
      const ex = f.x0 + (f.x1 - f.x0) * grow;
      const ey = f.y0 + (f.y1 - f.y0) * grow;
      const ez = f.z0 + (f.z1 - f.z0) * grow;
      const dx = ex - f.x0, dy = ey - f.y0, dz = ez - f.z0;
      const dl = Math.hypot(dx, dy, dz);
      if (dl < 0.02) continue;
      const ux = dx / dl, uy = dy / dl, uz = dz / dl;
      const mx = (f.x0 + ex) * 0.5, my = (f.y0 + ey) * 0.5, mz = (f.z0 + ez) * 0.5;
      const vx = camPos[0] - mx, vy = camPos[1] - my, vz = camPos[2] - mz;
      let sx = uy * vz - uz * vy, sy = uz * vx - ux * vz, sz = ux * vy - uy * vx;
      let sl = Math.hypot(sx, sy, sz);
      if (sl < 1e-5) {
        sx = -uz;
        sy = 0;
        sz = ux;
        sl = Math.hypot(sx, sy, sz) || 1;
      }
      sx /= sl; sy /= sl; sz /= sl;
      const seed = f.seed || 0;
      for (let i = 0; i < segs && quads < MAX_FREEZE_BEAM_QUADS; i++) {
        const ua = i / segs, ub = (i + 1) / segs;
        const ax = f.x0 + dx * ua, ay = f.y0 + dy * ua, az = f.z0 + dz * ua;
        const bx = f.x0 + dx * ub, by = f.y0 + dy * ub, bz = f.z0 + dz * ub;
        const wa = FREEZE_BEAM_WIDTH + (FREEZE_BEAM_END_WIDTH - FREEZE_BEAM_WIDTH) * ua;
        const wb = FREEZE_BEAM_WIDTH + (FREEZE_BEAM_END_WIDTH - FREEZE_BEAM_WIDTH) * ub;
        // bright attachment flares at the player end (kept subtle so the beam
        // does not fill the view from the player's own position) and at the target
        const fa = 1 + 0.25 * Math.exp(-ua * 10) + 0.5 * Math.exp(-(1 - ua) * 18);
        const fb = 1 + 0.25 * Math.exp(-ub * 10) + 0.5 * Math.exp(-(1 - ub) * 18);
        const hwa = wa * fa, hwb = wb * fb;
        let o = quads * 4 * TRAIL_STRIDE;
        data[o++] = ax - sx * hwa; data[o++] = ay - sy * hwa; data[o++] = az - sz * hwa;
        data[o++] = ua; data[o++] = -1;
        data[o++] = FREEZE_BEAM_COLOR[0]; data[o++] = FREEZE_BEAM_COLOR[1]; data[o++] = FREEZE_BEAM_COLOR[2]; data[o++] = seed;
        data[o++] = ax + sx * hwa; data[o++] = ay + sy * hwa; data[o++] = az + sz * hwa;
        data[o++] = ua; data[o++] = 1;
        data[o++] = FREEZE_BEAM_COLOR[0]; data[o++] = FREEZE_BEAM_COLOR[1]; data[o++] = FREEZE_BEAM_COLOR[2]; data[o++] = seed;
        data[o++] = bx - sx * hwb; data[o++] = by - sy * hwb; data[o++] = bz - sz * hwb;
        data[o++] = ub; data[o++] = -1;
        data[o++] = FREEZE_BEAM_COLOR[0]; data[o++] = FREEZE_BEAM_COLOR[1]; data[o++] = FREEZE_BEAM_COLOR[2]; data[o++] = seed;
        data[o++] = bx + sx * hwb; data[o++] = by + sy * hwb; data[o++] = bz + sz * hwb;
        data[o++] = ub; data[o++] = 1;
        data[o++] = FREEZE_BEAM_COLOR[0]; data[o++] = FREEZE_BEAM_COLOR[1]; data[o++] = FREEZE_BEAM_COLOR[2]; data[o++] = seed;
        quads++;
      }
    }
    return quads;
  }

  buildBeams(camPos, lists) {
    const data = this.beamData;
    let count = 0;

    for (const list of lists) {
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        if (count >= MAX_BEAMS) return count;
        const b = list[i];
        let alpha = b.color[3];
        if (b.maxLife !== undefined) {
          const k = Math.max(0, Math.min(1, b.life / b.maxLife));
          alpha *= k;
        }
        if (alpha <= 0.004) continue;

        const p0 = b.p0;
        const p1 = b.p1;
        const dx = p1[0] - p0[0];
        const dy = p1[1] - p0[1];
        const dz = p1[2] - p0[2];
        const dl = Math.hypot(dx, dy, dz);
        if (dl < 1e-4) continue;
        const ux = dx / dl;
        const uy = dy / dl;
        const uz = dz / dl;

        const mx = (p0[0] + p1[0]) * 0.5;
        const my = (p0[1] + p1[1]) * 0.5;
        const mz = (p0[2] + p1[2]) * 0.5;
        const tx = camPos[0] - mx;
        const ty = camPos[1] - my;
        const tz = camPos[2] - mz;

        let sx = uy * tz - uz * ty;
        let sy = uz * tx - ux * tz;
        let sz = ux * ty - uy * tx;
        let sl = Math.hypot(sx, sy, sz);
        if (sl < 1e-5) {
          sx = -uz;
          sy = 0;
          sz = ux;
          sl = Math.hypot(sx, sy, sz) || 1;
        }
        const hw = b.width * 0.5 / sl;
        sx *= hw;
        sy *= hw;
        sz *= hw;

        const r = b.color[0];
        const g = b.color[1];
        const bl = b.color[2];
        let o = count * 4 * BEAM_STRIDE;

        // 0: p0 - side (u=0,v=0)
        data[o++] = p0[0] - sx; data[o++] = p0[1] - sy; data[o++] = p0[2] - sz;
        data[o++] = 0; data[o++] = 0;
        data[o++] = r; data[o++] = g; data[o++] = bl; data[o++] = alpha;
        // 1: p0 + side (u=1,v=0)
        data[o++] = p0[0] + sx; data[o++] = p0[1] + sy; data[o++] = p0[2] + sz;
        data[o++] = 1; data[o++] = 0;
        data[o++] = r; data[o++] = g; data[o++] = bl; data[o++] = alpha;
        // 2: p1 - side (u=0,v=1)
        data[o++] = p1[0] - sx; data[o++] = p1[1] - sy; data[o++] = p1[2] - sz;
        data[o++] = 0; data[o++] = 1;
        data[o++] = r; data[o++] = g; data[o++] = bl; data[o++] = alpha;
        // 3: p1 + side (u=1,v=1)
        data[o++] = p1[0] + sx; data[o++] = p1[1] + sy; data[o++] = p1[2] + sz;
        data[o++] = 1; data[o++] = 1;
        data[o++] = r; data[o++] = g; data[o++] = bl; data[o++] = alpha;

        count++;
      }
    }
    return count;
  }
}

// Spawn volume for planets in the desktop preview: kept inside the default
// field of view so the first planets are visible right away.
export function desktopPlacementBounds() {
  return { minX: -1.15, maxX: 1.15, minY: 1.05, maxY: 1.95, minZ: -3.1, maxZ: -1.5 };
}
