// Game rules: planets, weapon powerups, shooting, scoring and respawning.

import { clamp, raySphere, m4invert } from './math.js';
import { planetOrientationMatrix } from './planet-orientation.js';
import { ProjectileSystem } from './projectiles.js';
import { EXTENDED_DEFS, EXTENDED_SET } from './extended_defs.js';
import { randomCrystalStyle } from './crystal_textures.js';
import { createExtState, fireExtended } from './extended.js';
import { updateExtended, applyExtClock } from './extended_update.js';
import { createWave, WAVE_LIFE } from './wave.js';
import {
  createImploder,
  imploderTargetPosition,
  IMPLODER_IMPLODE_TIME,
  IMPLODER_EXPLODE_TIME,
  IMPLODER_LIFE,
  IMPLODER_SPAWN_PAUSE,
  IMPLODER_COLOR,
  IMPLODER_BURST_COLOR,
} from './imploder.js';
import {
  LIGHTNING_FUSE_TIME,
  LIGHTNING_EXTEND_TIME,
  LIGHTNING_ARC_LIFE,
  LIGHTNING_COLOR,
  LIGHTNING_BOLT_COLOR,
  LIGHTNING_HOT_COLOR,
} from './lightning.js';
import {
  BEER_COLOR,
  BEER_LIQUID_COLOR,
  BEER_FOAM_COLOR,
  BEER_DAMAGE,
  BEER_SHARD_COUNT,
  BEER_LIQUID_COUNT,
  BEER_FOAM_COUNT,
  BEER_SHARD_GRAVITY,
  BEER_SHARD_FLOOR_RESTITUTION,
} from './beer.js';
import {
  CUPID_COLOR,
  CUPID_ARROW_SPEED,
  CUPID_ARROW_RADIUS,
  CUPID_ARROW_GRAVITY,
  CUPID_ARROW_LIFE,
  CUPID_MOVE_SPEED,
  CUPID_HEART_INTERVAL_MIN,
  CUPID_HEART_INTERVAL_MAX,
  CUPID_HEART_LIFE_MIN,
  CUPID_HEART_LIFE_MAX,
  CUPID_HEART_SIZE_MIN,
  CUPID_HEART_SIZE_MAX,
  CUPID_MAX_HEARTS,
  CUPID_HIT_HEARTS,
  CUPID_TOGETHER_HEARTS,
  CUPID_SPLAT_HEARTS,
  CUPID_HEART_COLORS,
  nearestPlanet as nearestOtherPlanet,
  cupidLoveDistance,
} from './cupid.js';
import { KITTY_COLOR, KITTY_COLORS, KITTY_DURATION, createKittyStyle } from './kitty.js';
import {
  COMEOVERHERE_COLOR,
  COMEOVERHERE_SPEED,
  COMEOVERHERE_MAX_RANGE,
  COMEOVERHERE_RADIUS,
  COMEOVERHERE_ANCHOR_OFFSET,
  COMEOVERHERE_PULL_TIME,
} from './comeoverhere.js';
import {
  WIND_COLOR,
  WIND_DURATION,
  WIND_EMIT_END,
  WIND_LEAVES_MAX,
  WIND_SPAWN_RATE,
  WIND_PREWARM,
  WIND_SPEED,
  WIND_FOLLOW_MIN,
  WIND_FOLLOW_MAX,
  WIND_FALL_SPEED_MIN,
  WIND_FALL_SPEED_MAX,
  WIND_SWAY_MIN,
  WIND_SWAY_MAX,
  WIND_SIZE_MIN,
  WIND_SIZE_MAX,
  WIND_LIFE_MIN,
  WIND_LIFE_MAX,
  WIND_LEAF_COLORS,
  windDirectionForAngle,
  windIntensityAt,
} from './wind.js';
import {
  RIFT_COLOR,
  RIFT_BOLT_SPEED,
  RIFT_BOLT_RADIUS,
  RIFT_BOLT_RANGE,
  RIFT_RIM_OFFSET,
  RIFT_DURATION,
  RIFT_SUCK_TIME,
  riftOpenAmount,
  riftSuckEase,
} from './rift.js';
import {
  SPIN_COLOR,
  SPIN_SPEED,
  SPIN_RADIUS,
  SPIN_RANGE,
  SPIN_FLATTEN_TIME,
  SPIN_START_RATE,
  SPIN_MAX_RATE,
  SPIN_DISK_SCALE,
  spinRateAt,
  spinSquashAt,
} from './spin.js';
import {
  DANCE_COLOR,
  DANCE_DURATION,
  DANCE_BPM,
  DANCE_BEAT,
  DANCE_HOP_HEIGHT,
  DANCE_SWAY,
  danceIntensityAt,
  danceBeatPhase,
  danceHop,
} from './dance.js';
import {
  SAKURA_COLOR,
  SAKURA_DURATION,
  SAKURA_GROW_TIME,
  SAKURA_FADE_OUT,
  SAKURA_EMIT_END,
  SAKURA_PREWARM,
  SAKURA_PETAL_RATE,
  SAKURA_PETALS_MAX,
  SAKURA_PETAL_FALL_MIN,
  SAKURA_PETAL_FALL_MAX,
  SAKURA_PETAL_COLORS,
  SAKURA_TREE_HEIGHT,
  SAKURA_TRUNK_HEIGHT,
  SAKURA_CANOPY_BASE,
  SAKURA_CANOPY_RADIUS,
  sakuraGrowAt,
  sakuraAlphaAt,
  sakuraTreeSpot,
} from './sakura.js';
import {
  GLITCH_COLOR,
  GLITCH_BOLT_SPEED,
  GLITCH_BOLT_RADIUS,
  GLITCH_RANGE,
  GLITCH_TURN_ANGLE,
  applyGlitchHit,
} from './glitch.js';
import {
  FREEZE_COLOR,
  FREEZE_BEAM_GROW_TIME,
  FREEZE_DURATION,
  FREEZE_ICICLE_COUNT,
  FREEZE_ICE_PALETTE,
  FREEZE_ICE_CORE,
  FREEZE_PLANET_SHARD_COUNT,
  FREEZE_SHIP_SHARD_COUNT,
  FREEZE_SHARD_GRAVITY,
  FREEZE_SHARD_LIFE_MIN,
  FREEZE_SHARD_LIFE_MAX,
  FREEZE_SHARD_BOUNCE,
  freezeBeamGrowAt,
  freezeIcicleGrowAt,
  createFreezeIcicles,
} from './misterfreeze.js';
import {
  BUZZ_COLOR,
  BUZZ_LIME_COLOR,
  BUZZ_LIME_CORE,
  BUZZ_LIME_PALETTE,
  BUZZ_BEE_COUNT,
  BUZZ_FLY_TIME,
  BUZZ_STING_TIME,
  BUZZ_STING_INTERVAL,
  BUZZ_SWARM_MAX,
  buzzFlyEase,
  buzzLimeIntensityAt,
  buzzOrbitOffset,
  createBuzzBees,
} from './buzzswarm.js';
import {
  ROBOTO_COLOR,
  ROBOTO_SCALE,
  ROBOTO_SPAWN_TIME,
  ROBOTO_DASH_TIME,
  ROBOTO_PUNCH_TIME,
  ROBOTO_RECOVER_TIME,
  ROBOTO_IMPACT_AGE,
  ROBOTO_PUNCH_END,
  ROBOTO_TOTAL_TIME,
  ROBOTO_ENTRY_SIDE_MIN,
  ROBOTO_ENTRY_SIDE_MAX,
  ROBOTO_ENTRY_FORWARD,
  ROBOTO_ENTRY_DROP,
  ROBOTO_PUNCH_STANDOFF,
  ROBOTO_MAX_ACTIVE,
  robotoPhaseAt,
  robotoSpawnScaleAt,
  robotoDashEase,
  robotoArmPoseAt,
  robotoRecoverLiftAt,
  robotoAlphaAt,
} from './roboto.js';
import {
  CUBE_COLOR,
  CUBE_MORPH_TIME,
  CUBE_MORPH_STAGGER,
  CUBE_WORLD_MAX_PLANETS,
  cubeMorphAt,
  createCubeState,
} from './cubeworld.js';
import {
  ABUNDANCE_COLOR,
  ABUNDANCE_DURATION,
  ABUNDANCE_TOTAL,
  ABUNDANCE_SPAWN_RATE,
  ABUNDANCE_MAX_COINS,
  ABUNDANCE_GRAVITY,
  ABUNDANCE_FLOOR_RESTITUTION,
  ABUNDANCE_WALL_RESTITUTION,
  ABUNDANCE_PLANET_RESTITUTION,
  ABUNDANCE_COIN_RESTITUTION,
  ABUNDANCE_WALL_MIN_X,
  ABUNDANCE_WALL_MAX_X,
  ABUNDANCE_WALL_MIN_Z,
  ABUNDANCE_WALL_MAX_Z,
  ABUNDANCE_MAX_STEP,
  ABUNDANCE_MAX_SUBSTEPS,
  ABUNDANCE_COIN_HALF_THICKNESS,
  ABUNDANCE_COIN_COLLIDER,
  abundanceAlphaAt,
  createAbundanceCoin,
} from './abundance.js';
import {
  OOO_COLORS_COLOR,
  OOO_COLORS_DURATION,
  OOO_COLORS_TOTAL,
  OOO_COLORS_HUE_RATE,
  oooColorsHueAt,
  oooColorsIntensityAt,
} from './ooocolors.js';
import {
  SLOW_MOTION_COLOR,
  SLOW_MOTION_DURATION,
  SLOW_MOTION_SCALE,
  SLOW_MOTION_FACTOR,
} from './slowmotion.js';
import {
  DUAL_LASERS_COLOR,
  DUAL_LASERS_AMMO,
  DUAL_LASERS_COOLDOWN,
  DUAL_LASERS_BOLTS,
  DUAL_LASERS_SPACING,
  DUAL_LASERS_HALF_SPACING,
  DUAL_LASERS_SPEED,
  DUAL_LASERS_LIFE,
  DUAL_LASERS_RADIUS,
  DUAL_LASERS_TRACER,
  DUAL_LASERS_WIDTH,
  DUAL_LASERS_MUZZLE_FORWARD,
  dualLaserMuzzles,
} from './duallasers.js';
import {
  QUAD_LASER_COLOR,
  QUAD_LASER_BOLT_COLOR,
  QUAD_LASER_AMMO,
  QUAD_LASER_COOLDOWN,
  QUAD_LASER_BOLTS,
  QUAD_LASER_SPACING,
  QUAD_LASER_HALF_SPACING,
  QUAD_LASER_SPEED,
  QUAD_LASER_LIFE,
  QUAD_LASER_RADIUS,
  QUAD_LASER_TRACER,
  QUAD_LASER_WIDTH,
  QUAD_LASER_MUZZLE_FORWARD,
  quadLaserMuzzles,
} from './quadlaser.js';
import {
  SUPER_SHOTGUN_COLOR,
  SUPER_SHOTGUN_AMMO,
  SUPER_SHOTGUN_COOLDOWN,
  SUPER_SHOTGUN_SHOTS,
  SUPER_SHOTGUN_PELLETS,
  SUPER_SHOTGUN_SPREAD,
  SUPER_SHOTGUN_SPEED,
  SUPER_SHOTGUN_LIFE,
} from './supershotgun.js';
import {
  SINEWAVENATOR_COLOR,
  SINEWAVENATOR_CIRCLE_COLOR,
  SINEWAVENATOR_AMMO,
  SINEWAVENATOR_COOLDOWN,
  SINEWAVENATOR_SPEED,
  SINEWAVENATOR_LIFE,
  SINEWAVENATOR_RADIUS,
  SINEWAVENATOR_DAMAGE,
  SINEWAVENATOR_AMPLITUDE,
  SINEWAVENATOR_WAVELENGTH,
  SINEWAVENATOR_MUZZLE_FORWARD,
  SINEWAVENATOR_SIDE_OFFSET,
  SINEWAVENATOR_TRAIL_SPACING,
  SINEWAVENATOR_TRAIL_SIZE,
  SINEWAVENATOR_HEAD_SIZE,
  SINEWAVENATOR_TRAIL_LIFE,
  sinewavenatorPoint,
} from './sinewavenator.js';
import {
  STAR_POWER_COLOR,
  STAR_POWER_AMMO,
  STAR_POWER_COOLDOWN,
  STAR_POWER_DIAMETER,
  STAR_POWER_RADIUS,
  STAR_POWER_SPEED,
  STAR_POWER_LIFE,
  STAR_POWER_MUZZLE_FORWARD,
  STAR_POWER_SUNS,
  STAR_POWER_SUN_COUNT,
  nextStarPowerSunIndex,
  starPowerSunForIndex,
} from './starpower.js';
import {
  FAN_COLOR,
  FAN_AMMO,
  FAN_COOLDOWN,
  FAN_SPIN_IDLE,
  FAN_SPIN_MAX,
  FAN_SPIN_ACCEL,
  FAN_SPIN_DECAY_DELAY,
  FAN_SPIN_DECAY,
  FAN_RANGE,
  FAN_CONE_HALF_ANGLE,
  FAN_PUSH_MIN,
  FAN_PUSH_MAX,
  FAN_PUSH_ACCEL,
  FAN_SHIP_PUSH_SCALE,
  FAN_POWERUP_PUSH_SCALE,
  FAN_SUN_PUSH_SCALE,
  FAN_SUN_PUSH_FACTOR,
  FAN_DEBRIS_PUSH_SCALE,
  FAN_OBJECT_DAMP,
  FAN_MUZZLE_FORWARD,
  FAN_WIND_STREAK_COUNT,
  FAN_WIND_STREAK_COLOR,
  FAN_WIND_STREAK_LIFE,
  fanSpinNorm,
  fanPushStrength,
  fanSpinStep,
  fanSpinDecay,
  fanWindHit,
} from './fan.js';
import {
  POWER_SPRAY_COLOR,
  POWER_SPRAY_WATER_COLOR,
  POWER_SPRAY_SPLASH_COLOR,
  POWER_SPRAY_AMMO,
  POWER_SPRAY_COOLDOWN,
  POWER_SPRAY_DROPLETS,
  POWER_SPRAY_SPREAD,
  POWER_SPRAY_SPEED,
  POWER_SPRAY_LIFE,
  POWER_SPRAY_RADIUS,
  POWER_SPRAY_DRAG,
  POWER_SPRAY_GRAVITY,
  POWER_SPRAY_CLEAN_PER_HIT,
  POWER_SPRAY_PAINT_REMOVED,
  POWER_SPRAY_MIST_PARTICLES,
  powerSprayCleanAfter,
  powerSprayPaintAfter,
} from './powerspray.js';
import {
  CHARLIE_COLOR,
  CHARLIE_AMMO,
  CHARLIE_COOLDOWN,
  CHARLIE_DURATION,
  CHARLIE_FADE_IN,
  CHARLIE_FADE_OUT,
  CHARLIE_SPAWN_DISTANCE,
  CHARLIE_SCALE,
  CHARLIE_CHASE_SPEED,
  CHARLIE_TURN_RATE,
  CHARLIE_STOP_DISTANCE,
  CHARLIE_BARK_RANGE,
  CHARLIE_BARK_INTERVAL,
  CHARLIE_FIRST_BARK,
  CHARLIE_BARK_PULSE,
  CHARLIE_SCARE_RADIUS,
  CHARLIE_SCARE_SPEED,
  CHARLIE_FEAR_RUN_SPEED,
  CHARLIE_FEAR_DURATION,
  CHARLIE_ROOM_X,
  CHARLIE_ROOM_Z,
  CHARLIE_MAX_ACTIVE,
  charlieTurnToward,
  charlieFearSpeed,
  charlieFearAfter,
  charlieAlphaAt,
  charlieBarkOpenAt,
  charlieMouthPosition,
} from './charlie.js';
import {
  DUMPLING_COLOR,
  DUMPLING_AMMO,
  DUMPLING_COOLDOWN,
  DUMPLING_SPEED,
  DUMPLING_RADIUS,
  DUMPLING_GRAVITY,
  DUMPLING_LIFE,
  DUMPLING_DURATION,
  DUMPLING_STEAM_COLOR,
  createDumplingStyle,
} from './dumpling.js';
import {
  NUKE_COLOR,
  NUKE_AMMO,
  NUKE_COOLDOWN,
  NUKE_DURATION,
  NUKE_BLAST_RADIUS,
  NUKE_SPAWN_PAUSE,
  NUKE_FORWARD,
  NUKE_MAX_ACTIVE,
  NUKE_FIRE_COLOR,
  NUKE_SMOKE_COLOR,
} from './nuke.js';
import {
  DISCO_COLOR,
  DISCO_BPM,
  DISCO_LOOP_SECONDS,
  DISCO_DURATION,
  DISCO_BEAM_COUNT,
  DISCO_FADE_IN,
  discoIntensityAt,
  createDiscoStyle,
  buildDiscoBeams,
} from './disco.js';
import {
  ASCENSION_COLOR,
  ASCENSION_CEILING_HEIGHT,
  ASCENSION_EXIT_MARGIN,
  ASCENSION_HOVER_TIME,
  ASCENSION_RISE_TIME,
  ASCENSION_DURATION,
  ascensionBeamAlpha,
  ascensionPlanetY,
} from './ascension.js';
import {
  ROODOUKEN_COLOR,
  ROODOUKEN_SPEED,
  ROODOUKEN_RADIUS,
  ROODOUKEN_LIFE,
  ROODOUKEN_SPIN_RATE,
  ROODOUKEN_PUSH_DISTANCE,
  ROODOUKEN_PUSH_TIME,
  ROODOUKEN_DAMAGE,
  ROODOUKEN_HITS_TO_EXPLODE,
  roodookenPushEase,
} from './roodooken.js';
import {
  FLOOD_COLOR,
  FLOOD_DEPTH,
  FLOOD_START_DEPTH,
  FLOOD_RISE_TIME,
  FLOOD_HOLD_TIME,
  FLOOD_FALL_TIME,
  FLOOD_TOTAL,
  FLOOD_PEAK_ALPHA,
  floodDepthAt,
  floodAlphaAt,
  floodPhaseAt,
  FISH_COLORS,
  DOLPHIN_COLORS,
  FISH_COUNT,
  DOLPHIN_COUNT,
  FISH_SPAWN_RATE,
  DOLPHIN_SPAWN_RATE,
  FISH_SPAWN_DEPTH,
  DOLPHIN_SPAWN_DEPTH,
  FISH_CLEARANCE,
  DOLPHIN_CLEARANCE,
  FISH_MIN_HEIGHT,
  DOLPHIN_MIN_HEIGHT,
  FISH_ORBIT,
  DOLPHIN_ORBIT,
  floodFaunaFade,
  floodFaunaYRange,
  SNOW_COLOR,
  SNOW_DURATION,
  SNOW_EMIT_END,
  SNOW_FLAKES_MAX,
  SNOW_SPAWN_RATE,
  SNOW_PREWARM,
  SNOW_FALL_SPEED_MIN,
  SNOW_FALL_SPEED_MAX,
  SNOW_DRIFT_X_MIN,
  SNOW_DRIFT_X_MAX,
  SNOW_DRIFT_Z_MIN,
  SNOW_DRIFT_Z_MAX,
  SNOW_SWAY_MIN,
  SNOW_SWAY_MAX,
  SNOW_SIZE_MIN,
  SNOW_SIZE_MAX,
  SNOW_LIFE_MIN,
  SNOW_LIFE_MAX,
  RAIN_COLOR,
  RAIN_DURATION,
  RAIN_EMIT_END,
  RAIN_DROPS_MAX,
  RAIN_SPAWN_RATE,
  RAIN_PREWARM,
  RAIN_SPEED_MIN,
  RAIN_SPEED_MAX,
  RAIN_WIND_X_MIN,
  RAIN_WIND_X_MAX,
  RAIN_WIND_Z_MIN,
  RAIN_WIND_Z_MAX,
  RAIN_LENGTH_MIN,
  RAIN_LENGTH_MAX,
  RAIN_WIDTH_MIN,
  RAIN_WIDTH_MAX,
  RAIN_LIFE_MIN,
  RAIN_LIFE_MAX,
  WEATHER_ROOM_MIN_X,
  WEATHER_ROOM_MAX_X,
  WEATHER_ROOM_MIN_Z,
  WEATHER_ROOM_MAX_Z,
  WEATHER_ROOM_TOP,
  stormIntensity,
} from './weather.js';
import {
  BOOMERANG_COLOR,
  BOOMERANG_RANGE,
  BOOMERANG_FLIGHT_TIME,
  BOOMERANG_HOP,
  BOOMERANG_RADIUS,
  BOOMERANG_SPIN_RATE,
  BOOMERANG_DAMAGE,
} from './boomerang.js';
import {
  PROTEIN_BAR_COLOR,
  PROTEIN_BAR_BITES,
  PROTEIN_BAR_EAT_TIME,
  PROTEIN_BAR_CRUMBS_PER_BITE,
  PROTEIN_CRUMB_COLOR,
  PROTEIN_CORE_COLOR,
  PROTEIN_BLUE_HOLD,
  proteinBarBites,
  proteinBlueIntensity,
  PROTEIN_BLUE_TOTAL,
} from './proteinbar.js';
import { FlameSprites } from './flames.js';
import {
  SHIP_TYPES,
  SHIP_SCORE,
  SHIP_EXPLOSION_SCALE,
  SHIP_FIREBALL_SIZE,
  SHIP_INTERVAL_MIN,
  SHIP_INTERVAL_MAX,
  SHIP_FIRST_DELAY,
  MAX_SHIPS,
  SHIP_PATH_HALF,
  SHIP_AVOID_RADIUS,
  SHIP_AVOID_LOOKAHEAD,
  SHIP_AVOID_RETURN,
  SHIP_AVOID_VERTICAL,
  SHIP_LATERAL_SPEED,
  SHIP_STEER_GAIN,
  SHIP_LATERAL_ACCEL,
  SHIP_TURN_RATE,
  SHIP_BANK_GAIN,
  SHIP_BANK_MAX,
  SHIP_BANK_SMOOTH,
  SHIP_TWEEN_SUBSTEP,
  SHIP_TRAIL_LIFE,
  SHIP_TRAIL_STEP,
  shipLocalToWorld,
} from './ships.js';

// Planets spawn with a random diameter between 30 cm and 60 cm (radius
// 0.15–0.30 m). PLANET_BOUND_RADIUS is the minimum / default radius used for
// placement clearance and aim-assist defaults (every planet carries its own
// `radius` and `boundR`). Rings scale with the sphere radius.
export const PLANET_RADIUS_MIN = 0.15; // metres -> 30 cm diameter
export const PLANET_RADIUS_MAX = 0.30; // metres -> 60 cm diameter
export const PLANET_BOUND_RADIUS = PLANET_RADIUS_MIN;
export const PLANET_SIZE_LABEL = '30–60 cm diameter';
export const PLANET_SCORE = 100;
// Hit points: the stock blaster and each machine-gun round deal 1 damage, so
// a planet takes 3 shots to destroy. Shotgun pellets deal 1 each, homing
// missiles deal 3 (one-hit kill) and the annihilator destroys outright.
export const PLANET_HP = 3;
export const MISSILE_DAMAGE = 3;

// Homing-missile smoke trail puff sizes are scaled by this factor (50% smaller
// than the original 7.5-10.5 cm -> 28-40 cm puffs; emission spacing is halved
// to match so the narrower trail stays continuous).
export const MISSILE_TRAIL_SCALE = 0.5;
const MIN_PLANETS = 3;
const MAX_PLANETS = 5;
export const PLANET_SEPARATION = 1.0; // metres between planets currently in play
// The next planet must spawn at least PLANET_HISTORY_CLEARANCE metres away from
// the last PLANET_SPAWN_HISTORY planet spawn positions (even if those planets
// have since been destroyed), so respawns never pile up in the same spot.
export const PLANET_SPAWN_HISTORY = 4;
export const PLANET_HISTORY_CLEARANCE = 1.0;

// ---------------------------------------------------------------- powerups ---

export const POWERUP_INTERVAL = 5; // seconds between powerup spawns
export const POWERUP_LIFETIME = 22; // seconds before an uncollected powerup vanishes
export const MAX_POWERUPS_ON_FIELD = 3;
export const POWERUP_RADIUS = 0.22; // crystal radius (double the original 0.11)
export const POWERUP_BOUND_RADIUS = 0.28; // shootable sphere (double the original 0.14)
// Powerups never spawn within this radius of any planet (and new planets keep
// the same distance from existing powerups) so they cannot collide or overlap.
export const POWERUP_PLANET_CLEARANCE = 1.0;

// After the Annihilator fires, no new planets spawn until the spacetime wave
// has completely stopped moving and expired: the whole wave lifetime
// (WAVE_LIFE = 9 s; it used to be a fixed 3 s pause while the wave kept going).
export const ANNIHILATOR_SPAWN_PAUSE = WAVE_LIFE;

// Watermelon weapon shader look (reuses the planet shader programs): pattern
// 14 draws the green stripey rind; its Voronoi chunk cut faces render juicy
// red flesh with seeds via interiorColor(). Type 100 is a pseudo-type (not in
// PLANET_TYPES) that routes to the sci-fi shader group holding pattern 14.
export const WATERMELON_TYPE = 100;
export const WATERMELON_PATTERN = 14;
export const WATERMELON_GLOW = 0.04;
export const WATERMELON_PALETTE = [
  [0.42, 0.68, 0.28], // rind light green
  [0.06, 0.28, 0.12], // dark green natural stripes
  [0.86, 0.15, 0.18], // red flesh (ripened inside)
  [0.06, 0.04, 0.03], // dark seeds
];

// Mushroom weapon constants: a thrown red-and-white toadstool sticks to a
// planet and grows a colony of mushrooms around the whole sphere, spreading
// outward from the impact point.
export const MUSHROOM_SPORE_COLOR = [0.94, 0.13, 0.14]; // toadstool red (distinct from watermelon crimson)
export const MUSHROOM_SPOT_COLOR = [0.98, 0.96, 0.9]; // white spots
export const MUSHROOM_COLONY_COUNT = 28; // mushrooms per hit (including the original)
export const MUSHROOM_SPREAD_TIME = 2.6; // seconds for the colony to reach the far side
export const MUSHROOM_GROW_TIME = 0.5; // sprout pop-in animation seconds
export const MUSHROOM_MAX_COLONIES = 3; // max mushroom hits tracked per planet
export const MUSHROOM_MAX_PER_PLANET = 64; // hard cap on mushrooms per planet
export const MUSHROOM_GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // sunflower spiral azimuth step

// Fart weapon: a joke / non-weapon. Pressing the trigger plays one of 5
// pre-generated fart sounds at random and puffs a cloud of green gas particles
// right in front of the player that slowly rises and fades out. Completely
// harmless — no damage, knockback, score or target interaction.
export const FART_COLOR = [0.36, 0.88, 0.3]; // toxic green powerup crystal (distinct from machine-gun lime)
export const FART_CLOUD_COLOR = [0.3, 0.82, 0.22]; // green gas cloud
export const FART_CLOUD_COUNT = 14; // puffs per fart
export const FART_CLOUD_LIFE_MIN = 1.5;
export const FART_CLOUD_LIFE_MAX = 2.4;
export const FART_CLOUD_RISE = 0.16; // upward acceleration (negative gravity) so clouds rise slowly

// Weapon definitions. The `color` is also the powerup crystal / HUD colour.
export const WEAPONS = {
  blaster: {
    name: 'Blaster',
    ammo: Infinity,
    cooldown: 0.2,
    color: [0.45, 0.85, 1.0],
  },
  shotgun: {
    name: 'Shotgun',
    ammo: 8,
    cooldown: 0.5,
    color: [1.0, 0.58, 0.18],
    pellets: 7,
    spread: 0.115, // radians, cone half-angle
    speed: 22,
    life: 0.55,
  },
  supershotgun: {
    name: 'Super Shotgun',
    ammo: SUPER_SHOTGUN_AMMO, // 8 trigger pulls; each fires 4 shotgun shots = 28 pellets
    cooldown: SUPER_SHOTGUN_COOLDOWN, // same cadence as the regular Shotgun
    color: SUPER_SHOTGUN_COLOR, // super-rose crystal (distinct from every other weapon)
    shots: SUPER_SHOTGUN_SHOTS, // FOUR shotgun shots per trigger pull
    pellets: SUPER_SHOTGUN_PELLETS, // 7 pellets per shot (same as Shotgun) → 28 total
    spread: SUPER_SHOTGUN_SPREAD,
    speed: SUPER_SHOTGUN_SPEED,
    life: SUPER_SHOTGUN_LIFE,
  },
  machinegun: {
    name: 'Machine Gun',
    ammo: 60,
    cooldown: 0.085,
    color: [0.62, 1.0, 0.3],
    spread: 0.014,
    speed: 30,
    life: 0.5,
  },
  duallasers: {
    name: 'Dual Lasers',
    ammo: DUAL_LASERS_AMMO, // 100 trigger pulls; each fires 2 bolts = 200 bolts
    cooldown: DUAL_LASERS_COOLDOWN, // ~13.3 trigger pulls/s laser machine gun
    color: DUAL_LASERS_COLOR, // laser-red crystal (distinct from every other weapon)
    bolts: DUAL_LASERS_BOLTS, // two laser bolts per trigger pull
    spacing: DUAL_LASERS_SPACING, // parallel bolts 12 cm apart (±6 cm from aim line)
    speed: DUAL_LASERS_SPEED,
    life: DUAL_LASERS_LIFE,
  },
  quadlaser: {
    name: 'Quad Laser',
    ammo: QUAD_LASER_AMMO, // 100 trigger pulls; each fires 4 bolts = 400 bolts
    cooldown: QUAD_LASER_COOLDOWN, // ~13.3 trigger pulls/s laser machine gun
    color: QUAD_LASER_COLOR, // ultraviolet-white crystal (distinct from every other weapon)
    bolts: QUAD_LASER_BOLTS, // four laser bolts per trigger pull
    spacing: QUAD_LASER_SPACING, // 15 cm × 15 cm square (±7.5 cm right/up from aim line)
    speed: QUAD_LASER_SPEED,
    life: QUAD_LASER_LIFE,
  },
  sinewavenator: {
    name: 'Sinewavenator',
    ammo: SINEWAVENATOR_AMMO, // 12 weaving green-circle projectiles per crystal
    cooldown: SINEWAVENATOR_COOLDOWN,
    color: SINEWAVENATOR_COLOR, // wave-green crystal (distinct from every other weapon)
    amplitude: SINEWAVENATOR_AMPLITUDE, // ±28 cm sine-wave weave perpendicular to the aim
    wavelength: SINEWAVENATOR_WAVELENGTH, // 1.1 m crest to crest
    speed: SINEWAVENATOR_SPEED, // forward speed along the aim axis (m/s)
    life: SINEWAVENATOR_LIFE,
    radius: SINEWAVENATOR_RADIUS,
    damage: SINEWAVENATOR_DAMAGE,
  },
  starpower: {
    name: 'Star Power',
    ammo: STAR_POWER_AMMO, // three Suns per crystal: Yellow, Green, Red
    cooldown: STAR_POWER_COOLDOWN,
    color: STAR_POWER_COLOR, // solar-amber crystal (distinct from every other weapon)
    suns: STAR_POWER_SUN_COUNT, // three Sun types: yellow, green, red
    diameter: STAR_POWER_DIAMETER, // 80 cm diameter Sun
    radius: STAR_POWER_RADIUS, // 0.4 m radius (80 cm diameter)
    speed: STAR_POWER_SPEED,
    life: STAR_POWER_LIFE,
  },
  fan: {
    name: 'Fan',
    ammo: FAN_AMMO, // 100 wind ticks (held trigger blows for ~5.5 s)
    cooldown: FAN_COOLDOWN, // wind tick interval while the trigger is held
    color: FAN_COLOR, // breeze-blue crystal (distinct from every other weapon)
    idleSpin: FAN_SPIN_IDLE, // slow idle blade spin (rad/s)
    maxSpin: FAN_SPIN_MAX, // fastest blade spin (rad/s)
    spinAccel: FAN_SPIN_ACCEL, // spin-up rate while held (rad/s²)
    range: FAN_RANGE, // wind reach (m)
    coneAngle: FAN_CONE_HALF_ANGLE, // wind cone half-angle (rad)
    pushMin: FAN_PUSH_MIN, // push strength at idle spin
    pushMax: FAN_PUSH_MAX, // push strength at maximum spin
  },
  powerspray: {
    name: 'Power Spray',
    ammo: POWER_SPRAY_AMMO, // 100 spray ticks (~6 s held)
    cooldown: POWER_SPRAY_COOLDOWN,
    color: POWER_SPRAY_COLOR, // pressure-wash blue crystal (distinct from every other weapon)
    droplets: POWER_SPRAY_DROPLETS, // water droplets per spray tick
    spread: POWER_SPRAY_SPREAD, // radians, cone half-angle
    speed: POWER_SPRAY_SPEED, // m/s high-pressure jet
    life: POWER_SPRAY_LIFE,
    radius: POWER_SPRAY_RADIUS,
    drag: POWER_SPRAY_DRAG,
    gravity: POWER_SPRAY_GRAVITY,
    cleanPerHit: POWER_SPRAY_CLEAN_PER_HIT, // clean 0..1 per droplet hit
    paintRemoved: POWER_SPRAY_PAINT_REMOVED, // airbrush paint washed off per hit
  },
  homing: {
    name: 'Homing Missiles',
    ammo: 4,
    cooldown: 0.55,
    color: [1.0, 0.36, 0.88],
  },
  triplemissile: {
    name: 'Triple Missile',
    ammo: 3, // three volleys of three homing missiles per crystal
    cooldown: 0.7,
    color: [1.0, 0.45, 0.3], // rocket coral (distinct from every other weapon)
    missiles: 3, // three homing missiles per trigger pull
    spacing: 0.15, // metres between adjacent missiles around the formation circle
  },
  flamethrower: {
    name: 'Flamethrower',
    ammo: 100, // fuel ticks (held trigger sprays ~5.5 s of fire)
    cooldown: 0.055,
    color: [1.0, 0.3, 0.08],
    blobs: 2, // flame projectiles per stream tick
    spread: 0.15, // radians, cone half-angle
    speed: 7.4, // m/s initial jet speed
    life: 0.52, // seconds a flame blob lives (with drag -> ~2.3-2.6 m reach)
    radius: 0.15, // flame blob collision radius (generous, forgiving jet)
    drag: 2.0, // 1/s exponential slowdown
    buoyancy: 1.0, // m/s^2 upward lift so the fire licks upward
    burn: 2.0, // seconds a burning planet/spaceship keeps burning before exploding
  },
  banana: {
    name: 'Banana',
    ammo: 3, // three thrown bananas per crystal
    cooldown: 0.6,
    color: [1.0, 0.94, 0.2], // bright banana yellow (distinct from annihilator gold)
    speed: 1.5, // m/s initial throw speed (50% of the previous 3 m/s; speeds up slightly per bounce)
    radius: 0.13, // collision radius
    maxBounces: 3, // deleted after the 3rd bounce
    spinRate: 18, // rad/s tumbling spin
  },
  comet: {
    name: 'Comet',
    ammo: 3, // 3 comet shots per crystal
    cooldown: 0.8,
    color: [0.62, 0.86, 1.0], // icy blue (identical to COMET_COLORS[0], the ambient comet palette)
    speed: 2.125, // m/s streaking flight speed (25% of the previous 8.5 m/s)
    radius: 0.16, // collision radius
    life: 4.5, // seconds before it fizzles out
    trailWidth: 0.16, // glowing ribbon width (same comet trail model as ambient comets)
    trailLife: 0.45, // seconds of tail history
  },
  watermelon: {
    name: 'Watermelon',
    ammo: 3, // three watermelons per crystal
    cooldown: 0.75,
    color: WATERMELON_PALETTE[2], // crimson flesh red (distinct from every other weapon)
    speed: 6.0, // m/s throw speed
    radius: 0.26, // collision & visual radius = twice the banana's 0.13
    spinRate: 11, // rad/s tumbling spin
    life: 6.0, // seconds before it expires harmlessly
  },
  stickybomb: {
    name: 'Sticky Bomb',
    ammo: 3, // three bombs per crystal
    cooldown: 0.7,
    color: [0.62, 0.3, 0.95], // plasma violet (distinct from every other weapon)
    speed: 9.0, // m/s thrown speed
    radius: 0.12, // collision radius
    fuse: 3.0, // 3 s countdown once stuck (STICKY_FUSE_TIME)
    spinRate: 12, // rad/s tumble while flying / stuck
    life: 4.0, // seconds in flight before fizzling out
  },
  basketball: {
    name: 'Basketball',
    ammo: 3, // three basketballs per crystal
    cooldown: 0.5,
    color: [0.95, 0.42, 0.14], // burnt basketball orange (distinct from every other weapon)
    speed: 7.5, // m/s throw speed
    radius: 0.16, // collision & visual radius
    gravity: 6.0, // m/s^2 ball gravity
    life: 12.0, // seconds bouncing around before it disappears
  },
  airbrush: {
    name: 'Airbrush',
    ammo: 80, // paint spray ticks
    cooldown: 0.06,
    color: [0.72, 0.16, 0.98], // purple spray paint (distinct from every other weapon)
    droplets: 3, // paint droplets per spray tick
    spread: 0.12, // radians, cone half-angle
    speed: 9.0, // m/s paint droplet speed
    life: 0.4, // seconds a paint droplet flies
    radius: 0.1, // droplet collision radius
    drag: 1.6, // 1/s exponential slowdown
    paint: 0.12, // paint coverage added to a planet/ship per droplet hit (0..1)
  },
  imploder: {
    name: 'Imploder',
    ammo: 1, // single implosion burst per crystal
    cooldown: 0.9,
    color: IMPLODER_COLOR, // event-horizon indigo (distinct from every other weapon)
    implodeTime: IMPLODER_IMPLODE_TIME,
    explodeTime: IMPLODER_EXPLODE_TIME,
  },
  mushroom: {
    name: 'Mushroom',
    ammo: 3, // three thrown toadstools per crystal
    cooldown: 0.65,
    color: MUSHROOM_SPORE_COLOR, // red toadstool cap with white spots
    speed: 7.0, // m/s throw speed
    radius: 0.15, // collision radius
    gravity: 2.2, // m/s^2 gentle arc
    spinRate: 8.0, // rad/s tumbling spin
    life: 4.0, // seconds in flight before splatting harmlessly
    colonyCount: MUSHROOM_COLONY_COUNT,
    spreadTime: MUSHROOM_SPREAD_TIME,
    growTime: MUSHROOM_GROW_TIME,
  },
  lightning: {
    name: 'Lightning',
    ammo: 1, // one chain-lightning strike per crystal
    cooldown: 1.0,
    color: LIGHTNING_COLOR, // electric white-blue (distinct from every other weapon)
    fuseTime: LIGHTNING_FUSE_TIME,
    extendTime: LIGHTNING_EXTEND_TIME,
  },
  fart: {
    name: 'Fart',
    ammo: 13, // 13 trigger pulls of random fart sounds + green clouds
    cooldown: 0.45,
    color: FART_COLOR, // toxic green crystal
    cloudCount: FART_CLOUD_COUNT,
    cloudLifeMin: FART_CLOUD_LIFE_MIN,
    cloudLifeMax: FART_CLOUD_LIFE_MAX,
    cloudRise: FART_CLOUD_RISE,
  },
  beer: {
    name: 'Beer Bottle',
    ammo: 3, // three bottles per crystal
    cooldown: 0.65,
    color: BEER_COLOR, // amber-brown bottle glass crystal (distinct from every other weapon)
    speed: 7.0, // m/s throw speed
    radius: 0.16, // collision radius
    gravity: 6.0, // m/s^2 thrown arc
    spinRate: 5.5, // rad/s spin in flight
    life: 8.0, // seconds before timing out (gravity brings it to the floor first)
  },
  proteinbar: {
    name: 'Protein Bar',
    ammo: 1, // one bar per crystal — eaten instead of fired
    cooldown: 1.6, // one full three-bite eating sequence
    color: PROTEIN_BAR_COLOR, // chocolate-brown wrapper crystal (distinct from every other weapon)
    bites: PROTEIN_BAR_BITES,
    eatTime: PROTEIN_BAR_EAT_TIME,
    blueHold: PROTEIN_BLUE_HOLD,
  },
  cupid: {
    name: 'Cupid',
    ammo: 1, // one love arrow per crystal
    cooldown: 0.75,
    color: CUPID_COLOR, // rose-pink Cupid crystal (distinct from every other weapon)
    speed: CUPID_ARROW_SPEED, // 14 m/s arrow launch
    radius: CUPID_ARROW_RADIUS, // swept collision radius
    gravity: CUPID_ARROW_GRAVITY, // gentle arrow drop
    life: CUPID_ARROW_LIFE, // 4 s flight before fizzling out
    loveSpeed: CUPID_MOVE_SPEED, // 0.2 m/s slow drift toward the partner planet
  },
  boomerang: {
    name: 'Boomerang',
    ammo: 3, // three returning boomerangs per crystal
    cooldown: 0.8,
    color: BOOMERANG_COLOR, // turquoise painted-wood crystal (distinct from every other weapon)
    range: BOOMERANG_RANGE, // 2.4 m forward at the far point of the loop
    flightTime: BOOMERANG_FLIGHT_TIME, // 2.2 s complete out-and-back loop
    hop: BOOMERANG_HOP, // gentle upward arc
    radius: BOOMERANG_RADIUS, // swept collision radius
    spinRate: BOOMERANG_SPIN_RATE, // 16 rad/s fast spin in flight
    damage: BOOMERANG_DAMAGE, // 1 damage per planet hit (once per target per throw)
  },
  flood: {
    name: 'Flood',
    ammo: 1, // one room flood per crystal
    cooldown: 1.5,
    color: FLOOD_COLOR, // deep ocean-blue crystal (distinct from every other weapon)
    riseTime: FLOOD_RISE_TIME,
    holdTime: FLOOD_HOLD_TIME,
    fallTime: FLOOD_FALL_TIME,
    depth: FLOOD_DEPTH, // peak water depth above the floor = bottom half of the room
  },
  snow: {
    name: 'Snow',
    ammo: 1, // one 20-second snowfall per crystal
    cooldown: 1.0,
    color: SNOW_COLOR, // frost-white crystal (distinct from every other weapon)
    duration: SNOW_DURATION,
    flakesMax: SNOW_FLAKES_MAX,
  },
  rain: {
    name: 'Rain',
    ammo: 1, // one 20-second rain shower per crystal
    cooldown: 1.0,
    color: RAIN_COLOR, // slate storm-blue crystal (distinct from every other weapon)
    duration: RAIN_DURATION,
    dropsMax: RAIN_DROPS_MAX,
  },
  kitty: {
    name: 'Kitty',
    ammo: 1, // one 20-second magical makeover per crystal (all planets, harmless)
    cooldown: 1.2,
    color: KITTY_COLOR, // bubblegum-pink crystal (distinct from every other weapon)
    paletteSize: KITTY_COLORS.length,
    duration: KITTY_DURATION, // 20 s kitty makeover effect
  },
  roodooken: {
    name: 'Roodooken',
    ammo: 3, // three energy fireballs per crystal = three hits = planet explodes
    cooldown: 0.7,
    color: ROODOUKEN_COLOR, // electric-blue crystal (distinct from every other weapon)
    speed: ROODOUKEN_SPEED, // 8.5 m/s straight fireball
    radius: ROODOUKEN_RADIUS, // swept collision radius
    life: ROODOUKEN_LIFE, // 3 s flight
    spinRate: ROODOUKEN_SPIN_RATE, // rad/s spin of core/aura
    pushDistance: ROODOUKEN_PUSH_DISTANCE, // 50 cm shove away from the player per hit
    damage: ROODOUKEN_DAMAGE, // 1 damage per hit -> 3 hits explode a full-HP planet
    hitsToExplode: ROODOUKEN_HITS_TO_EXPLODE, // 3 hits (matches PLANET_HP)
  },
  comeoverhere: {
    name: 'Come Over Here',
    ammo: 3, // three Scorpion-style spear-chains per crystal
    cooldown: 1.5,
    color: COMEOVERHERE_COLOR, // Scorpion-yellow crystal (distinct from every other weapon)
    speed: COMEOVERHERE_SPEED, // chain extension speed
    maxRange: COMEOVERHERE_MAX_RANGE, // max chain reach
    radius: COMEOVERHERE_RADIUS, // spear-head grab radius
    pullTime: COMEOVERHERE_PULL_TIME, // reel-in animation duration
  },
  wind: {
    name: 'Wind',
    ammo: 1, // one 20-second autumn wind storm per crystal
    cooldown: 1.0,
    color: WIND_COLOR, // autumn-leaf orange crystal (distinct from every other weapon)
    duration: WIND_DURATION,
    leavesMax: WIND_LEAVES_MAX,
  },
  rift: {
    name: 'Rift',
    ammo: 3, // three space-tearing shots per crystal
    cooldown: 1.6,
    color: RIFT_COLOR, // deep rift-violet crystal (distinct from every other weapon)
    speed: RIFT_BOLT_SPEED, // 20 m/s rift-bolt
    radius: RIFT_BOLT_RADIUS, // bolt collision radius
    range: RIFT_BOLT_RANGE, // 3.6 m before it tears space open itself
    tearDuration: RIFT_DURATION, // 3.15 s tear lifetime
    suckTime: RIFT_SUCK_TIME, // 0.95 s to pull a target in and shrink it to zero
  },
  spin: {
    name: 'Spin',
    ammo: 3, // three vortex bolts per crystal
    cooldown: 1.4,
    color: SPIN_COLOR, // bright mint-jade crystal (distinct from every other weapon)
    speed: SPIN_SPEED, // 14 m/s vortex bolt
    radius: SPIN_RADIUS, // bolt collision radius
    range: SPIN_RANGE, // 3.8 m before a missed bolt fizzles out
    flattenTime: SPIN_FLATTEN_TIME, // 1.6 s from hit to pop
    startRate: SPIN_START_RATE, // 4 rad/s initial target spin
    maxRate: SPIN_MAX_RATE, // 64 rad/s final target spin
    diskScale: SPIN_DISK_SCALE, // vertical scale of the flattened disc
  },
  dance: {
    name: 'Dance',
    ammo: 1, // one dance party per crystal
    cooldown: 1.5,
    color: DANCE_COLOR, // club-magenta crystal (distinct from every other weapon)
    duration: DANCE_DURATION, // 8 s of beat-synced bouncing
    bpm: DANCE_BPM, // 174 BPM drum & bass
  },
  ascension: {
    name: 'Ascension',
    ammo: 1, // one rapture per crystal
    cooldown: 2.0,
    color: ASCENSION_COLOR, // heavenly lavender-white crystal (distinct from every other weapon)
    ceilingHeight: ASCENSION_CEILING_HEIGHT, // 3.0 m above the real floor
    exitMargin: ASCENSION_EXIT_MARGIN, // 0.45 m above the ceiling before a planet vanishes
    hoverTime: ASCENSION_HOVER_TIME, // 0.9 s of light beams hovering
    riseTime: ASCENSION_RISE_TIME, // 2.4 s ascending upwards
    duration: ASCENSION_DURATION, // 3.3 s total
  },
  sakura: {
    name: 'Sakura',
    ammo: 1, // one cherry blossom tree per crystal
    cooldown: 2.0,
    color: SAKURA_COLOR, // soft cherry-blossom pink crystal (distinct from every other weapon)
    duration: SAKURA_DURATION, // 20 s of blooming tree + drifting petals
    height: SAKURA_TREE_HEIGHT, // 2.3 m tall tree
    petalRate: SAKURA_PETAL_RATE, // 16 petals shed per second
  },
  disco: {
    name: 'Disco',
    ammo: 1, // one disco party per crystal (single 20 s party)
    cooldown: 2.0,
    color: DISCO_COLOR, // mirror-ball silver crystal (distinct from every other weapon)
    bpm: DISCO_BPM, // 120 BPM four-on-the-floor groove
    loopSeconds: DISCO_LOOP_SECONDS, // 8 s (4 bars) per music loop
    duration: DISCO_DURATION, // 20 s disco party effect
    beams: DISCO_BEAM_COUNT, // 6 coloured spotlight cones
  },
  glitch: {
    name: 'Glitch',
    ammo: 2, // two corrupted-data darts per crystal
    cooldown: 0.8,
    color: GLITCH_COLOR, // electric glitch teal crystal (distinct from every other weapon)
    speed: GLITCH_BOLT_SPEED, // 22 m/s dart
    radius: GLITCH_BOLT_RADIUS, // dart collision radius
    range: GLITCH_RANGE, // 5.5 m before a missed dart fizzles out
    turnAngle: GLITCH_TURN_ANGLE, // 90 degrees per hit on a random X / Y / Z axis
  },
  misterfreeze: {
    name: 'Mister Freeze',
    ammo: 3, // three freeze rays per crystal
    cooldown: 1.6,
    color: FREEZE_COLOR, // glacier-frost crystal (distinct from every other weapon)
    beamGrowTime: FREEZE_BEAM_GROW_TIME, // icy beam grows from player to target in 0.35 s
    duration: FREEZE_DURATION, // frozen in place, icicles grow, then shatters into ice shards
    icicleCount: FREEZE_ICICLE_COUNT, // random icicles from the target's middle to its base
  },
  buzzswarm: {
    name: 'Buzz Swarm',
    ammo: 1, // one angry bee swarm per crystal
    cooldown: 1.8,
    color: BUZZ_COLOR, // lime-green crystal (distinct from every other weapon)
    bees: BUZZ_BEE_COUNT, // 24 bees in the flock
    flyTime: BUZZ_FLY_TIME, // 0.85 s flight to the target
    stingTime: BUZZ_STING_TIME, // 1.7 s of stinging → target turns lime green and explodes
  },
  roboto: {
    name: 'Roboto',
    ammo: 1, // one mecha punch per crystal
    cooldown: 2.0,
    color: ROBOTO_COLOR, // mecha cobalt crystal (distinct from every other weapon)
    scale: ROBOTO_SCALE, // ~1 m tall humanoid robot
    spawnTime: ROBOTO_SPAWN_TIME, // 0.30 s materialising in front of the player
    dashTime: ROBOTO_DASH_TIME, // 0.40 s rocketing to the target
    punchTime: ROBOTO_PUNCH_TIME, // 0.28 s wind-up + giant punch (impact at 0.82 s)
    recoverTime: ROBOTO_RECOVER_TIME, // 0.55 s heroic hover / lift-off / fade
  },
  cubeworld: {
    name: 'Cube World',
    ammo: 1, // one world-makeover per crystal
    cooldown: 2.0,
    color: CUBE_COLOR, // blocky tangerine crystal (distinct from every other weapon)
    morphTime: CUBE_MORPH_TIME, // 0.45 s sphere → cube morph per planet
    stagger: CUBE_MORPH_STAGGER, // 0.16 s random per-planet start delay
    maxPlanets: CUBE_WORLD_MAX_PLANETS, // only 4 planets become cubes, then regular spheres
  },
  abundance: {
    name: 'Abundance',
    ammo: 1, // one 5 s golden coin shower per crystal
    cooldown: 3.0,
    color: ABUNDANCE_COLOR, // gold crystal (distinct from every other weapon)
    duration: ABUNDANCE_DURATION, // 5 s of coins falling from the sky
    spawnRate: ABUNDANCE_SPAWN_RATE,
    maxCoins: ABUNDANCE_MAX_COINS,
  },
  ooocolors: {
    name: 'Ooo the colors',
    ammo: 1, // one 10 s animated hue filter per crystal
    cooldown: 2.0,
    color: OOO_COLORS_COLOR, // prism-orchid crystal (distinct from every other weapon)
    duration: OOO_COLORS_DURATION, // 10 s animated rainbow hue filter
    hueRate: OOO_COLORS_HUE_RATE, // 0.5 hue turns per second
  },
  slowmotion: {
    name: 'Slow Motion',
    ammo: 1, // one 20 s time-dilation field per crystal
    cooldown: 2.0,
    color: SLOW_MOTION_COLOR, // clockwork-teal crystal (distinct from every other weapon)
    duration: SLOW_MOTION_DURATION, // 20 real seconds of slowed time
    timeScale: SLOW_MOTION_SCALE, // global simulation timeScale while active: 0.1 (10x slower)
    factor: SLOW_MOTION_FACTOR, // 10x slower
  },
  annihilator: {
    name: 'Annihilator',
    ammo: 1,
    cooldown: 0.7,
    color: [1.0, 0.88, 0.4],
  },
  charlie: {
    name: 'Charlie',
    ammo: CHARLIE_AMMO, // one Charlie bulldog spawn per crystal
    cooldown: CHARLIE_COOLDOWN,
    color: CHARLIE_COLOR, // bulldog fawn/brindle crystal (distinct from every other weapon)
    duration: CHARLIE_DURATION, // 20 s on the real floor in front of the player
    scale: CHARLIE_SCALE, // ~50 cm tall, 60 cm long stocky bulldog
    chaseSpeed: CHARLIE_CHASE_SPEED, // m/s Charlie chases the nearest planet
    turnRate: CHARLIE_TURN_RATE, // rad/s turns to face his target
    stopDistance: CHARLIE_STOP_DISTANCE, // he stops this close to bark in its face
    barkRange: CHARLIE_BARK_RANGE, // metres: he barks at the planet once this close
    barkInterval: CHARLIE_BARK_INTERVAL, // double "woof-woof!" every 1.6 s
    scareRadius: CHARLIE_SCARE_RADIUS, // metres: planets closer than this hear barks and flee
    scareSpeed: CHARLIE_SCARE_SPEED, // m/s baseline horizontal drift away from Charlie
    fearRunSpeed: CHARLIE_FEAR_RUN_SPEED, // m/s panicked run speed right after a bark
    fearDuration: CHARLIE_FEAR_DURATION, // seconds of shaking / panicked running per bark
  },
  dumpling: {
    name: 'Dumpling',
    ammo: DUMPLING_AMMO, // three bouncy dumplings per crystal (same as Basketball)
    cooldown: DUMPLING_COOLDOWN,
    color: DUMPLING_COLOR, // golden dough crystal (distinct from every other weapon)
    speed: DUMPLING_SPEED, // m/s throw speed (Basketball physics)
    radius: DUMPLING_RADIUS, // collision & visual radius
    gravity: DUMPLING_GRAVITY, // m/s^2 ball gravity
    life: DUMPLING_LIFE, // seconds bouncing around before it disappears
    duration: DUMPLING_DURATION, // 20 s makeover: every planet + spaceship becomes a dumpling
  },
  nuke: {
    name: 'Nuke',
    ammo: NUKE_AMMO, // one nuclear mushroom cloud per crystal
    cooldown: NUKE_COOLDOWN,
    color: NUKE_COLOR, // nuclear crimson crystal (distinct from every other weapon)
    duration: NUKE_DURATION, // 14 s mushroom cloud lifetime (flash → rise → drift → fade)
    radius: NUKE_BLAST_RADIUS, // metres: targets within this of ground zero are destroyed
    spawnPause: NUKE_SPAWN_PAUSE, // seconds planet spawns hold while the cloud rises
  },
};

// Purple airbrush paint colour (used for the HUD crystal, the paint droplets and
// the shader overlay on planets/spaceships).
// Extended arsenal: 104 additional weapons/powerups (concepts #53-#156)
// appended after the original 52 entries above, which stay untouched.
Object.assign(WEAPONS, EXTENDED_DEFS);

export const AIRBRUSH_PAINT_COLOR = [0.72, 0.16, 0.98];
export const AIRBRUSH_PAINT_PER_HIT = 0.12;

// Every powerup crystal has the SAME spawn weight, so all collectible weapon
// types are equally likely to appear (1/N each, no weapon favoured).
// Triple Missile formation: three homing missiles on a circle perpendicular to
// the aim direction, adjacent missiles TRIPLE_MISSILE_SPACING (15 cm) apart —
// an equilateral triangle whose circumradius is 0.15 / √3 ≈ 8.66 cm.
export const TRIPLE_MISSILE_COUNT = 3;
export const TRIPLE_MISSILE_SPACING = 0.15;
export const TRIPLE_MISSILE_RADIUS = TRIPLE_MISSILE_SPACING / Math.sqrt(3);

export const POWERUP_TYPES = [
  { type: 'shotgun', weight: 1 },
  { type: 'supershotgun', weight: 1 },
  { type: 'machinegun', weight: 1 },
  { type: 'duallasers', weight: 1 },
  { type: 'quadlaser', weight: 1 },
  { type: 'sinewavenator', weight: 1 },
  { type: 'starpower', weight: 1 },
  { type: 'fan', weight: 1 },
  { type: 'powerspray', weight: 1 },
  { type: 'homing', weight: 1 },
  { type: 'triplemissile', weight: 1 },
  { type: 'flamethrower', weight: 1 },
  { type: 'banana', weight: 1 },
  { type: 'comet', weight: 1 },
  { type: 'watermelon', weight: 1 },
  { type: 'stickybomb', weight: 1 },
  { type: 'basketball', weight: 1 },
  { type: 'airbrush', weight: 1 },
  { type: 'imploder', weight: 1 },
  { type: 'mushroom', weight: 1 },
  { type: 'lightning', weight: 1 },
  { type: 'fart', weight: 1 },
  { type: 'beer', weight: 1 },
  { type: 'proteinbar', weight: 1 },
  { type: 'cupid', weight: 1 },
  { type: 'boomerang', weight: 1 },
  { type: 'flood', weight: 1 },
  { type: 'snow', weight: 1 },
  { type: 'rain', weight: 1 },
  { type: 'kitty', weight: 1 },
  { type: 'roodooken', weight: 1 },
  { type: 'comeoverhere', weight: 1 },
  { type: 'wind', weight: 1 },
  { type: 'rift', weight: 1 },
  { type: 'spin', weight: 1 },
  { type: 'dance', weight: 1 },
  { type: 'ascension', weight: 1 },
  { type: 'sakura', weight: 1 },
  { type: 'disco', weight: 1 },
  { type: 'glitch', weight: 1 },
  { type: 'misterfreeze', weight: 1 },
  { type: 'buzzswarm', weight: 1 },
  { type: 'roboto', weight: 1 },
  { type: 'cubeworld', weight: 1 },
  { type: 'abundance', weight: 1 },
  { type: 'ooocolors', weight: 1 },
  { type: 'slowmotion', weight: 1 },
  { type: 'annihilator', weight: 1 },
  { type: 'charlie', weight: 1 },
  { type: 'dumpling', weight: 1 },
  { type: 'nuke', weight: 1 },
  // Extended arsenal: one equally weighted crystal per added weapon.
  ...Object.keys(EXTENDED_DEFS).map((type) => ({ type, weight: 1 })),
];

// Seconds a planet or spaceship set on fire by the flamethrower keeps burning
// (with animated fire sprites licking around it) before it explodes.
export const FLAME_BURN_TIME = 2.0;

// Sticky Bomb tuning: sticks to a planet/spaceship, counts down STICKY_FUSE_TIME
// (3 s) then detonates with an explosion TWICE as large as normal and sprays
// glowing fragments. Fragments aimed at every remaining planet/spaceship
// within STICKY_CHAIN_RADIUS collide with it and trigger the same 2x explosion
// (chain reaction: those blasts spawn their own fragments for further targets).
export const STICKY_FUSE_TIME = 3.0;
export const STICKY_CHAIN_RADIUS = 2.5; // metres
export const STICKY_FRAGMENTS_PER_TARGET = 2; // aimed fragments per nearby object
export const STICKY_SPRAY_FRAGMENTS = 7; // extra radial glowing shrapnel
export const STICKY_FRAGMENT_SPEED = 7.5; // m/s aimed fragment launch speed
export const STICKY_FRAGMENT_RADIUS = 0.13; // fragment collision radius
export const STICKY_EXPLOSION_SCALE = 2.0; // sticky-triggered explosions are 2x normal size
export const STICKY_BLAST_POWER = 2.0; // 2x debris momentum / chunk blast power

// Basketball weapon shader look (planet shader programs, pseudo type 101 /
// pattern 15: pebbled orange leather with black curved seams) + the bounce
// physics for knocked planets (they fall, bounce on the real floor/walls and
// off each other — basketballs never destroy or damage anything).
export const BASKETBALL_TYPE = 101;
export const BASKETBALL_PATTERN = 15;
export const BASKETBALL_GLOW = 0.03;
export const BASKETBALL_PALETTE = [
  [0.88, 0.38, 0.1], // orange leather
  [0.05, 0.045, 0.04], // black seams
  [1.0, 0.58, 0.22], // highlighted worn leather
  [0.72, 0.27, 0.06], // darker pebble grain
];
export const BASKETBALL_PLANET_PUSH = 0.6; // planet knockback speed per m/s impact speed
export const BASKETBALL_PLANET_POP = 0.45; // small upward hop when a planet is bumped
export const BASKETBALL_FLOOR_RESTITUTION = 0.72; // basketball bounce off the floor
export const BASKETBALL_TARGET_RESTITUTION = 0.82; // basketball bounce off planets/ships
export const BASKETBALL_WALL_RESTITUTION = 0.7;
export const PLANET_GRAVITY = 5.5; // m/s^2 for knocked planets
export const PLANET_FLOOR_RESTITUTION = 0.55; // planets bounce on the real floor
export const PLANET_WALL_RESTITUTION = 0.6;
export const PLANET_PLANET_RESTITUTION = 0.7; // planets bounce off each other

// Field-of-view respawn rule: whenever no planet is inside the player's view
// cone, up to VIEW_RELOCATE_COUNT planets outside the view (preferring those
// behind the player) are unspawned and respawned inside the field of view.
export const VIEW_HALF_FOV_H = 0.74; // horizontal half-angle, radians (≈42.4° → ~85° wide, the desktop 16:10 horizontal FOV)
export const VIEW_HALF_FOV_V = 0.52; // vertical half-angle, radians (≈29.8° → ~60° tall, the desktop camera's vertical FOV)
export const VIEW_RELOCATE_COUNT = 3; // planets unspawned from behind + respawned in view
export const VIEW_RELOCATE_COOLDOWN = 0.35; // seconds between relocate attempts on an empty view

// 32 procedural planet types.
//   * Indices 0–7 are the original worlds, each rendered by its own dedicated
//     legacy branch in PLANET_FS (pattern 0 = hand-written look).
//   * Indices 8–31 are sci-fi inspired archetypes gathered from classic film,
//     TV and literature worlds — all organic, natural worlds (no grids, city
//     lights or machine panels): Arrakis (Dune), Tatooine / Hoth / Mustafar /
//     Dagobah / Endor / Kamino / Bespin / Geonosis / Felucia / Exegol /
//     Naboo / Dantooine / Alderaan / Yavin IV (Star Wars), Pandora (Avatar),
//     Solaris (Lem), LV-426 (Alien), Altair IV (Forbidden Planet), Vulcan
//     (Star Trek), Gallifrey (Doctor Who), Crematoria (The Chronicles of
//     Riddick), Oa (Green Lantern) and the ringed jewel world Saturnia.
//     Exactly one third (8 of the 24) carry Saturn-like rings.
//   * They are rendered by the data-driven pattern families 1–13 in
//     PLANET_PROGRAMS (see shaders.js) using:
//       palette[0] primary / base, [1] highlight / secondary,
//       [2] dark / accent / rock, [3] glow / cloud / energy colour,
//       pattern    family id (1 dunes, 2 ice, 3 molten, 4 meadow, 5 savannah,
//                  6 alpine, 7 bioluminescent, 8 ocean, 9 swamp, 10 gas bands,
//                  11 rocky/cratered, 12 forest, 13 storm),
//       glow       emissive strength (0 = none).
export const PLANET_TYPES = [
  {
    name: 'Terra',
    ringed: false,
    pattern: 0,
    glow: 0.15,
    palette: [[0.22, 0.52, 0.95], [0.2, 0.62, 0.3], [0.88, 0.9, 0.96], [0.95, 0.8, 0.55]],
  },
  {
    name: 'Gas Giant',
    ringed: false,
    pattern: 0,
    glow: 0.2,
    palette: [[0.95, 0.68, 0.4], [0.98, 0.92, 0.8], [0.72, 0.38, 0.2], [0.86, 0.32, 0.16]],
  },
  {
    name: 'Ice World',
    ringed: false,
    pattern: 0,
    glow: 0.15,
    palette: [[0.62, 0.86, 1.0], [0.9, 0.97, 1.0], [0.25, 0.52, 0.85], [0.8, 0.95, 1.0]],
  },
  {
    name: 'Lava World',
    ringed: false,
    pattern: 0,
    glow: 1.0,
    palette: [[1.0, 0.42, 0.06], [1.0, 0.82, 0.32], [0.45, 0.12, 0.06], [0.9, 0.25, 0.05]],
  },
  {
    name: 'Ringed Giant',
    ringed: true,
    pattern: 0,
    glow: 0.2,
    palette: [[0.92, 0.8, 0.62], [0.98, 0.94, 0.86], [0.82, 0.62, 0.52], [0.96, 0.88, 0.72]],
  },
  {
    name: 'Desert World',
    ringed: false,
    pattern: 0,
    glow: 0.1,
    palette: [[0.85, 0.45, 0.22], [0.92, 0.62, 0.36], [0.55, 0.24, 0.14], [0.96, 0.92, 0.88]],
  },
  {
    name: 'Cratered Moon',
    ringed: false,
    pattern: 0,
    glow: 0.05,
    palette: [[0.72, 0.72, 0.78], [0.52, 0.52, 0.6], [0.86, 0.85, 0.84], [0.35, 0.36, 0.44]],
  },
  {
    name: 'Toxic Cloud',
    ringed: false,
    pattern: 0,
    glow: 0.25,
    palette: [[0.62, 0.85, 0.25], [0.92, 0.9, 0.4], [0.82, 0.55, 0.15], [0.5, 0.75, 0.2]],
  },
  // ------------------------------------------------- sci-fi archetypes ---
  {
    name: 'Arrakis Dunes',
    ringed: false,
    pattern: 1,
    glow: 0.12,
    palette: [[0.93, 0.72, 0.36], [0.99, 0.88, 0.58], [0.55, 0.32, 0.12], [0.98, 0.62, 0.22]],
  },
  {
    name: 'Tatooine Wastes',
    ringed: true,
    pattern: 1,
    glow: 0.08,
    palette: [[0.86, 0.72, 0.5], [0.96, 0.87, 0.68], [0.42, 0.28, 0.16], [0.98, 0.82, 0.42]],
  },
  {
    name: 'Hoth Ice Moon',
    ringed: true,
    pattern: 2,
    glow: 0.18,
    palette: [[0.9, 0.95, 1.0], [0.72, 0.86, 0.98], [0.35, 0.55, 0.8], [0.8, 0.92, 1.0]],
  },
  {
    name: 'Mustafar Magma',
    ringed: false,
    pattern: 3,
    glow: 1.0,
    palette: [[0.95, 0.32, 0.05], [1.0, 0.75, 0.25], [0.12, 0.08, 0.09], [0.9, 0.15, 0.03]],
  },
  {
    name: 'Naboo Lake Country',
    ringed: false,
    pattern: 4,
    glow: 0.12,
    palette: [[0.14, 0.46, 0.3], [0.42, 0.7, 0.45], [0.05, 0.2, 0.42], [0.92, 0.96, 0.98]],
  },
  {
    name: 'Dantooine Prairie',
    ringed: false,
    pattern: 5,
    glow: 0.1,
    palette: [[0.78, 0.62, 0.28], [0.95, 0.84, 0.5], [0.32, 0.3, 0.13], [0.72, 0.86, 0.9]],
  },
  {
    name: 'Alderaan Alps',
    ringed: false,
    pattern: 6,
    glow: 0.12,
    palette: [[0.38, 0.43, 0.5], [0.94, 0.97, 1.0], [0.1, 0.26, 0.18], [0.45, 0.68, 0.82]],
  },
  {
    name: 'Pandora Bioluminescent',
    ringed: false,
    pattern: 7,
    glow: 0.8,
    palette: [[0.08, 0.42, 0.4], [0.25, 0.75, 0.55], [0.05, 0.12, 0.2], [0.5, 1.0, 0.9]],
  },
  {
    name: 'Kamino Ocean',
    ringed: false,
    pattern: 8,
    glow: 0.15,
    palette: [[0.1, 0.35, 0.7], [0.35, 0.65, 0.9], [0.03, 0.1, 0.3], [0.85, 0.95, 1.0]],
  },
  {
    name: 'Dagobah Swamp',
    ringed: false,
    pattern: 9,
    glow: 0.08,
    palette: [[0.25, 0.34, 0.16], [0.45, 0.52, 0.25], [0.1, 0.12, 0.08], [0.72, 0.8, 0.55]],
  },
  {
    name: 'Bespin Gas Giant',
    ringed: true,
    pattern: 10,
    glow: 0.25,
    palette: [[0.96, 0.72, 0.42], [0.99, 0.9, 0.72], [0.82, 0.45, 0.25], [0.95, 0.55, 0.35]],
  },
  {
    name: 'Geonosis Red Rock',
    ringed: false,
    pattern: 11,
    glow: 0.12,
    palette: [[0.78, 0.35, 0.18], [0.95, 0.6, 0.35], [0.4, 0.15, 0.08], [0.98, 0.8, 0.55]],
  },
  {
    name: 'Endor Forest Moon',
    ringed: false,
    pattern: 12,
    glow: 0.1,
    palette: [[0.12, 0.42, 0.18], [0.3, 0.62, 0.28], [0.05, 0.2, 0.12], [0.4, 0.7, 0.9]],
  },
  {
    name: 'Felucia Fungal World',
    ringed: false,
    pattern: 7,
    glow: 0.85,
    palette: [[0.75, 0.25, 0.65], [0.3, 0.75, 0.7], [0.2, 0.08, 0.28], [1.0, 0.7, 0.95]],
  },
  {
    name: 'Exegol Storm World',
    ringed: false,
    pattern: 13,
    glow: 0.95,
    palette: [[0.08, 0.1, 0.18], [0.22, 0.26, 0.4], [0.02, 0.03, 0.08], [0.55, 0.8, 1.0]],
  },
  {
    name: 'Solaris Ocean',
    ringed: true,
    pattern: 8,
    glow: 0.25,
    palette: [[0.15, 0.55, 0.8], [0.5, 0.85, 0.95], [0.08, 0.12, 0.45], [0.85, 0.7, 1.0]],
  },
  {
    name: 'Vulcan Forge World',
    ringed: false,
    pattern: 1,
    glow: 0.3,
    palette: [[0.8, 0.42, 0.2], [0.95, 0.66, 0.4], [0.25, 0.1, 0.08], [1.0, 0.45, 0.15]],
  },
  {
    name: 'Yavin IV Jungle',
    ringed: false,
    pattern: 12,
    glow: 0.1,
    palette: [[0.06, 0.32, 0.1], [0.22, 0.56, 0.18], [0.02, 0.12, 0.08], [0.4, 0.75, 0.85]],
  },
  {
    name: 'Gallifrey Ember',
    ringed: true,
    pattern: 10,
    glow: 0.3,
    palette: [[0.9, 0.42, 0.12], [0.98, 0.78, 0.5], [0.5, 0.18, 0.06], [0.95, 0.92, 0.88]],
  },
  {
    name: 'Crematoria Scorch',
    ringed: false,
    pattern: 3,
    glow: 0.9,
    palette: [[0.95, 0.22, 0.08], [1.0, 0.62, 0.25], [0.06, 0.07, 0.1], [0.8, 0.12, 0.05]],
  },
  {
    name: 'LV-426 Barren',
    ringed: false,
    pattern: 11,
    glow: 0.06,
    palette: [[0.5, 0.5, 0.52], [0.72, 0.7, 0.66], [0.2, 0.2, 0.24], [0.75, 0.78, 0.82]],
  },
  {
    name: 'Altair IV Violet',
    ringed: true,
    pattern: 10,
    glow: 0.35,
    palette: [[0.55, 0.35, 0.85], [0.85, 0.7, 1.0], [0.28, 0.14, 0.5], [0.95, 0.85, 1.0]],
  },
  {
    name: 'Oa Emerald',
    ringed: true,
    pattern: 10,
    glow: 0.5,
    palette: [[0.15, 0.65, 0.35], [0.55, 0.95, 0.5], [0.05, 0.25, 0.15], [0.7, 1.0, 0.4]],
  },
  {
    name: 'Saturnia Ringed Jewel',
    ringed: true,
    pattern: 10,
    glow: 0.3,
    palette: [[0.55, 0.8, 0.82], [0.95, 0.9, 0.7], [0.25, 0.45, 0.55], [0.85, 0.95, 0.95]],
  },
];

// Spawn weights for the 32 planet types (sum = 100).
const TYPE_WEIGHTS = [
  6, 6, 5, 5, 6, 5, 5, 4, // 0-7   original worlds (42)
  3, 3, 3, 3, 3, 2, 3, 3, 3, 2, 3, 2, 2, 2, 2, 3, 2, 2, 2, 2, 2, 2, 2, 2, // 8-31 sci-fi worlds (58)
];

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

// Orthonormal basis (right, up) perpendicular to unit direction d.
function basisFromDir(d) {
  let ax = 0, ay = 1, az = 0;
  if (Math.abs(d[1]) > 0.95) {
    ax = 1;
    ay = 0;
  }
  // right = normalize(cross(d, up))
  let rx = d[1] * az - d[2] * ay;
  let ry = d[2] * ax - d[0] * az;
  let rz = d[0] * ay - d[1] * ax;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl;
  ry /= rl;
  rz /= rl;
  // up = cross(right, d)
  const ux = ry * d[2] - rz * d[1];
  const uy = rz * d[0] - rx * d[2];
  const uz = rx * d[1] - ry * d[0];
  return [rx, ry, rz, ux, uy, uz];
}

export class Game {
  constructor({ rng, effects, audio, debris = null, explosions = null, smoke = null }) {
    this.rng = rng;
    this.effects = effects;
    this.audio = audio;
    this.debris = debris;
    this.explosions = explosions;
    this.smoke = smoke;
    this.renderTime = 0;
    this.ext = createExtState();

    this.planets = [];
    this.planetSpawnHistory = []; // last PLANET_SPAWN_HISTORY planet spawn positions
    this.viewRelocateCooldown = 0; // FOV respawn rule: throttle timer
    this.viewRelocated = 0; // total planets unspawned from behind + respawned in view
    this.powerups = [];
    this.ships = []; // spaceship enemy class
    this.stars = [];
    this.wave = null; // active annihilator spacetime ripple
    this.imploder = null; // active imploder sequence (suction -> outward blast)
    this.starRegenVersion = 0; // incremented when a fresh default star field should fade in
    this.lightningArcs = []; // active chain-lightning bolts (animated, follow targets)
    this.lightningNextId = 1;
    this.freezes = []; // active Mister Freeze rays (beam growth, frozen target + icicles)
    this.freezeNextId = 1;
    this.iceShards = []; // tumbling ice shards from targets shattered by Mister Freeze
    this.buzzSwarms = []; // active Buzz Swarm flocks (flying bees → stinging target → lime explosion)
    this.buzzNextId = 1;
    this.robotos = []; // active Roboto mechas (spawn → dash → giant punch → lift-off)
    this.robotoNextId = 1;
    this.charlies = []; // active Charlie bulldogs (spawn on the floor → bark + scare planets away)
    this.charlieNextId = 1;
    this.dumplingActive = false; // Dumpling makeover: every planet + spaceship becomes a dumpling for 20 s
    this.dumpling = null; // active dumpling makeover timer: { age, duration }
    this.nukes = []; // active nuclear mushroom clouds: { id, x, y, z, age, duration, radius, seed, destroyed }
    this.nukeNextId = 1;
    this.abundance = null; // active golden coin shower (5 s of falling coins that pile up)
    this.oooColors = null; // active 10 s animated hue filter ("Ooo the colors")
    this.sineWavePhase = 0; // Sinewavenator: toggles 0 ↔ π so successive shots weave opposite ways
    this.starPowerSunIndex = 0; // Star Power: 0 Yellow → 1 Green → 2 Red Sun
    // Handheld Fan state: held/raise animation, blade spin + angle, wind stats.
    this.fan = { held: false, raise: 0, spin: FAN_SPIN_IDLE, spinNorm: 0, pushStrength: FAN_PUSH_MIN, angle: 0, sinceFire: 99, ticks: 0, pushed: 0, windTime: 0 };
    this.timeScale = 1; // GLOBAL simulation time scale: 1 = normal, 0.1 = 10x slower (Slow Motion)
    this.slowMotion = null; // active time-dilation field: { age, duration, timeScale }
    this.glassShards = []; // flying glass shards from shattered beer bottles
    this.loveHearts = []; // floating love hearts over planets struck by Cupid's arrow
    this.proteinBar = null; // active "eat a protein bar" sequence + blue screen filter
    this.flood = null; // active room flood (animated 3D ocean, fills bottom half of the room)
    this.snow = null; // active 20-second room snowfall (slow falling snowflakes)
    this.rain = null; // active 20-second room rain shower (falling rain streaks)
    this.wind = null; // active 20-second autumn wind storm (leaves pushed by a fixed wind direction)
    this.rift = null; // active black-and-purple rift tear + object being sucked into it
    this.spin = null; // active Spin effect: target spinning faster and flattening into a disc
    this.dance = null; // active Dance party: every planet bounces up and down to the beat
    this.ascension = null; // active Ascension: light beams lift every planet up above the ceiling
    this.sakura = null; // active Sakura cherry blossom tree + slowly falling pink petals
    this.discoActive = false; // Disco makeover: every planet becomes a mirror ball for 20 s
    this.disco = null; // active disco party: age/intensity + groove loop timer + coloured light-cone beams
    this.floorY = 0; // latest real floor height (updated from ctx.floorY each frame)
    this.kittyActive = false; // Kitty makeover: all planets become mirror-metallic anime-cat worlds for 20 s
    this.kitty = null; // active Kitty makeover timer: { age, duration }
    this.kittyNextColor = 0; // next palette index handed to a planet (so every planet differs)
    this.cubeWorldActive = false; // Cube World makeover: planets morph into flat-shaded cubes (up to 4)
    this.cubeWorldCubed = 0; // how many planets the current Cube World makeover has cubed (cap 4)
    this.shipTimer = SHIP_FIRST_DELAY;
    this.shipsSpawned = 0;
    this.shipsDestroyed = 0;
    this.shipSeq = 0;
    this.nextShipType = 0;
    // Weapon pickups waiting to be announced (voice line + on-screen callout).
    // Every successful collectPowerup() pushes here, no matter whether the
    // crystal was hit by a hitscan blaster shot or by a projectile, so the UI
    // layer can drain and announce each one reliably.
    this.collectedEvents = [];
    this.aimBeams = [];
    this.shotBeams = [];
    this.projectiles = new ProjectileSystem({ rng });
    // World-space pool of animated flame billboards (flamethrower jet,
    // ignition bursts, and flames licking around burning targets).
    this.flames = new FlameSprites({ rng });

    this.pendingSpawns = 0;
    this.spawnTimer = 0.05;
    this.score = 0;
    this.destroyed = 0;
    this.time = 0;
    this.maxPlanets = MIN_PLANETS;
    this.primaryTarget = null;
    this.nextId = 1;

    // weapon / powerup state
    this.weapon = { type: 'blaster', ammo: Infinity };
    this.powerupTimer = POWERUP_INTERVAL;
    this.powerupsSpawned = 0;
    this.powerupSeq = 0;

    // planet spawn pause (used after the Annihilator fires)
    this.spawnPause = 0;
  }

  reset() {
    this.planets.length = 0;
    this.powerups.length = 0;
    this.aimBeams.length = 0;
    this.shotBeams.length = 0;
    this.projectiles.clear();
    this.flames.clear();
    this.pendingSpawns = 0;
    this.spawnTimer = 0.05;
    this.score = 0;
    this.destroyed = 0;
    this.time = 0;
    this.maxPlanets = MIN_PLANETS;
    this.primaryTarget = null;
    this.nextId = 1;
    this.renderTime = 0;
    this.weapon = { type: 'blaster', ammo: Infinity };
    this.powerupTimer = POWERUP_INTERVAL;
    this.powerupsSpawned = 0;
    this.powerupSeq = 0;
    this.spawnPause = 0;
    this.wave = null;
    this.imploder = null;
    this.starRegenVersion = 0;
    this.lightningArcs.length = 0;
    this.lightningNextId = 1;
    this.freezes.length = 0;
    this.freezeNextId = 1;
    this.iceShards.length = 0;
    this.buzzSwarms.length = 0;
    this.buzzNextId = 1;
    this.robotos.length = 0;
    this.robotoNextId = 1;
    this.charlies.length = 0;
    this.charlieNextId = 1;
    this.dumplingActive = false;
    this.dumpling = null;
    this.nukes.length = 0;
    this.nukeNextId = 1;
    this.abundance = null;
    this.oooColors = null;
    this.sineWavePhase = 0;
    this.starPowerSunIndex = 0;
    this.fan = { held: false, raise: 0, spin: FAN_SPIN_IDLE, spinNorm: 0, pushStrength: FAN_PUSH_MIN, angle: 0, sinceFire: 99, ticks: 0, pushed: 0, windTime: 0 };
    this.timeScale = 1;
    this.slowMotion = null;
    this.cubeWorldActive = false;
    this.cubeWorldCubed = 0;
    this.planetSpawnHistory.length = 0;
    this.viewRelocateCooldown = 0;
    this.viewRelocated = 0;
    this.glassShards.length = 0;
    this.loveHearts.length = 0;
    this.proteinBar = null;
    this.flood = null;
    this.snow = null;
    this.rain = null;
    this.wind = null;
    this.rift = null;
    this.spin = null;
    this.dance = null;
    this.ascension = null;
    this.sakura = null;
    this.discoActive = false;
    this.disco = null;
    this.floorY = 0;
    this.kittyActive = false;
    this.kitty = null;
    this.kittyNextColor = 0;
    this.ships.length = 0;
    this.shipTimer = SHIP_FIRST_DELAY;
    this.shipsSpawned = 0;
    this.shipsDestroyed = 0;
    this.shipSeq = 0;
    this.nextShipType = 0;
    this.collectedEvents = [];
    this.ext = createExtState();
    if (this.effects) this.effects.reset();
    if (this.debris) this.debris.clear();
    if (this.explosions) this.explosions.clear();
    if (this.smoke) this.smoke.clear();
  }

  setStars(points) {
    this.stars = points || [];
  }

  // --------------------------------------------------------------- weapons ---

  getFireInterval() {
    const def = WEAPONS[this.weapon.type];
    const base = def ? def.cooldown : 0.2;
    // Energy Gel overdrive: every weapon fires twice as fast for 8 s.
    return this.ext && this.ext.overdrive ? base * 0.5 : base;
  }

  getWeaponInfo() {
    const def = WEAPONS[this.weapon.type] || WEAPONS.blaster;
    return {
      type: this.weapon.type,
      name: def.name,
      ammo: this.weapon.ammo,
      active: this.weapon.type !== 'blaster',
      color: def.color,
      cooldown: def.cooldown,
    };
  }

  setWeapon(type) {
    const def = WEAPONS[type];
    if (!def || type === 'blaster') {
      this.fan.held = false;
      this.weapon = { type: 'blaster', ammo: Infinity };
      return;
    }
    // Star Power: every fresh crystal starts with the Yellow Sun, then Green, then Red.
    if (type === 'starpower') this.starPowerSunIndex = 0;
    // Fan: every fresh crystal starts with the fan held, slowly idling, then spins up.
    if (type === 'fan') {
      this.fan.held = true;
      this.fan.spin = FAN_SPIN_IDLE;
      this.fan.spinNorm = 0;
      this.fan.pushStrength = FAN_PUSH_MIN;
      this.fan.sinceFire = 99;
      this.fan.ticks = 0;
      this.fan.pushed = 0;
      this.fan.windTime = 0;
    } else {
      this.fan.held = false;
    }
    this.weapon = { type, ammo: def.ammo };
  }

  // Controller "A" button testing shortcut: switch to the next weapon in
  // WEAPONS order (blaster → shotgun → machine gun → homing → flamethrower →
  // banana → comet → annihilator → blaster) with a full ammo refill.
  cycleWeapon(dir = 1) {
    const order = Object.keys(WEAPONS);
    const cur = order.indexOf(this.weapon.type);
    const step = dir < 0 ? -1 : 1;
    const next = order[(cur + step + order.length) % order.length];
    this.setWeapon(next);
    return next;
  }

  consumeAmmo() {
    if (this.weapon.type === 'blaster') return;
    this.weapon.ammo -= 1;
    if (this.weapon.ammo <= 0) {
      if (this.weapon.type === 'fan') this.fan.held = false;
      this.weapon = { type: 'blaster', ammo: Infinity };
    }
  }

  // --------------------------------------------------------------- planets ---

  fill() {
    while (this.planets.length + this.pendingSpawns < this.maxPlanets) {
      this.pendingSpawns++;
    }
  }

  pickPlanetType() {
    let r = this.rng.next() * 100;
    for (let i = 0; i < TYPE_WEIGHTS.length; i++) {
      r -= TYPE_WEIGHTS[i];
      if (r <= 0) return i;
    }
    return 0;
  }

  // Random planet radius: 30–60 cm diameter (0.15–0.30 m radius).
  pickPlanetRadius() {
    return this.rng.range(PLANET_RADIUS_MIN, PLANET_RADIUS_MAX);
  }

  createPlanet(pos, radiusOverride = null) {
    const rng = this.rng;
    const type = this.pickPlanetType();
    const def = PLANET_TYPES[type];
    const ringed = def.ringed;
    // random diameter 30–60 cm (radius 0.15–0.30 m); rings scale with it
    const radius = Number.isFinite(radiusOverride)
      ? Math.min(PLANET_RADIUS_MAX, Math.max(PLANET_RADIUS_MIN, radiusOverride))
      : this.pickPlanetRadius();
    const planet = {
      id: this.nextId++,
      type,
      ringed,
      x: pos[0],
      y: pos[1],
      z: pos[2],
      radius,
      boundR: radius,
      tiltX: ringed ? rng.range(0.28, 0.62) * rng.sign() : rng.range(-0.5, 0.5),
      tiltZ: rng.range(-0.45, 0.45),
      spin: rng.range(0, Math.PI * 2),
      spinSpeed: (ringed ? 0.22 : 0.28) + rng.range(0, 0.25),
      bobPhase: rng.range(0, Math.PI * 2),
      bobAmp: rng.range(0.01, 0.022),
      bobSpeed: rng.range(0.6, 1.1),
      seed: rng.range(0, 100),
      // data-driven shader look (pattern family + palette + glow strength)
      pattern: def.pattern || 0,
      glow: def.glow ?? 0.15,
      colors: def.palette,
      spawnTime: this.time,
      scaleMul: 0.01,
      highlight: 0,
      hp: PLANET_HP,
      maxHp: PLANET_HP,
      hitFlash: 0,
      // flamethrower burning state: > 0 while on fire, explodes at 0
      burnTimer: 0,
      burnFxTimer: 0,
      burnDir: null,
      // airbrush purple paint coverage 0..1 (purely cosmetic, never damages)
      paint: 0,
      // imploder suction shrink factor (1 = normal size)
      imploderScale: 1,
      // mushroom colony growth on this planet (see plantMushroom / updatePlanetMushrooms)
      mushrooms: [],
      mushroomColonies: [],
      // lightning weapon: countdown to electric explosion (0 = not electrified)
      lightningTimer: 0,
      lightningStruck: false,
      // Cupid: active love pairing { partnerId, state, arrived, ... } or null
      cupid: null,
      // Kitty makeover: { colorIndex, color:[r,g,b], seed } or null (normal planet)
      kitty: null,
      // Disco makeover: { seed, tint:[r,g,b] } → DISCO_VS/FS mirror-ball planet, or null
      disco: null,
      // Glitch: accumulated 90° turns around world X / Y / Z (planetModel) and
      // the glitching video-filter state { seed, age, hits, axis, sign, turn } or null
      glitch: null,
      glitchRotX: 0,
      glitchRotY: 0,
      glitchRotZ: 0,
      // Mister Freeze: while frozen all animation stops in place (spin/bob/
      // knockback/dance/cupid/mushroom growth) and freezeBobY holds its bob.
      frozen: false,
      freezeBobY: 0,
      // Buzz Swarm: while being stung this holds { age, intensity, seed } and
      // the renderer draws the lime-green BUZZ_LIME_VS/FS overlay shell.
      lime: null,
      // Cube World: { age, delay, morph, seed } — sphere → cube morph state.
      cubeWorld: null,
      // Roodooken shoves in progress: [{ dx, dy, dz, distance, applied, elapsed, duration }]
      roodookenPushes: [],
      // Rift suction: shrinks the visual size to zero (1 = normal) while being pulled in
      suckScale: 1,
      riftSucking: false,
      // Spin: fast extra rotation around the vertical axis + vertical squash
      // (1 = normal); spinActive while the flatten-to-disc sequence runs
      spinActive: false,
      spinAngle: 0,
      spinSquash: 1,
      // Dance: beat-synced visual offsets (danceY metres up, danceRoll radians);
      // the per-planet amplitude/tilt are derived from `seed` below
      danceY: 0,
      danceRoll: 0,
      // Ascension: true while a sky beam is lifting this planet; remembers
      // where it started rising from
      ascending: false,
      ascended: false,
      ascendFromX: 0,
      ascendFromY: 0,
      ascendFromZ: 0,
      // knockback velocity (basketball hits): planets fall, bounce on the
      // real floor, walls and each other; 0 = untouched, floating as before
      vx: 0,
      vy: 0,
      vz: 0,
    };
    // Dance personality derived from the planet's existing random seed (no
    // extra RNG draws, so seeded game sequences stay identical): bounce
    // amplitude 0.82–1.15 and a rock tilt of 0.7–1.1 × DANCE_SWAY, random sign.
    const ampFrac = planet.seed * 0.37;
    planet.danceAmp = 0.82 + 0.33 * (ampFrac - Math.floor(ampFrac));
    const tiltFrac = planet.seed * 0.73;
    const tiltMagFrac = planet.seed * 0.53;
    planet.danceTilt =
      (tiltFrac - Math.floor(tiltFrac) < 0.5 ? -1 : 1) *
      DANCE_SWAY *
      (0.7 + 0.4 * (tiltMagFrac - Math.floor(tiltMagFrac)));
    return planet;
  }

  validSpot(pos, clearance, ctx, radius = PLANET_BOUND_RADIUS) {
    const x = pos[0];
    const y = pos[1];
    const z = pos[2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return false;
    const head = ctx.headPos;
    const fy = ctx.floorY;
    const dh = Math.hypot(x - head[0], y - head[1], z - head[2]);
    if (dh < 0.8 || dh > 4.3) return false;
    // keep the whole sphere above the floor (0.22 m for the smallest 30 cm
    // planets, more for larger ones) and below the ceiling
    if (y < fy + radius + 0.07 || y > fy + 2.8) return false;

    for (const p of this.planets) {
      if (Math.hypot(x - p.x, y - p.y, z - p.z) < PLANET_SEPARATION) return false;
    }
    // Keep at least 1 m away from the last 4 planet spawn positions (even if
    // those planets have been destroyed since) so respawns never pile up in
    // the same spot.
    for (const h of this.planetSpawnHistory) {
      if (Math.hypot(x - h.x, y - h.y, z - h.z) < PLANET_HISTORY_CLEARANCE) return false;
    }
    for (const s of this.stars) {
      if (Math.hypot(x - s.x, y - s.y, z - s.z) < 0.24) return false;
    }
    // keep planets at least 1 m away from existing powerup crystals
    for (const u of this.powerups) {
      if (Math.hypot(x - u.x, y - u.y, z - u.z) < POWERUP_PLANET_CLEARANCE) return false;
    }

    const pl = ctx.placement;
    if (pl.bounds) {
      const b = pl.bounds;
      if (x < b.minX || x > b.maxX || y < b.minY || y > b.maxY || z < b.minZ || z > b.maxZ) {
        return false;
      }
    }
    if (pl.roomMap && clearance > 0 && !pl.roomMap.isFree(x, y, z, clearance)) return false;
    return true;
  }

  findSpot(ctx, radius = PLANET_BOUND_RADIUS) {
    const rng = this.rng;
    const pl = ctx.placement;
    const r = Math.min(PLANET_RADIUS_MAX, Math.max(PLANET_RADIUS_MIN, radius || PLANET_BOUND_RADIUS));

    // 1) Anchored to real surfaces found by WebXR hit-testing: float a little
    //    off the surface, along its normal, inside the room's free air (the
    //    offset grows with the planet so big spheres do not intersect the surface).
    const hits = pl.hitCandidates || [];
    if (hits.length > 0) {
      for (let i = 0; i < 24; i++) {
        const c = hits[(rng.next() * hits.length) | 0];
        const off = r + 0.02 + rng.next() * 0.24;
        const pos = [c.p[0] + c.n[0] * off, c.p[1] + c.n[1] * off, c.p[2] + c.n[2] * off];
        if (this.validSpot(pos, r, ctx, r)) return pos;
      }
    }

    // 2) Observed free space in the mapped room.
    if (pl.samplePoint) {
      for (let i = 0; i < 32; i++) {
        const pos = pl.samplePoint(rng);
        if (pos && this.validSpot(pos, pl.roomMap ? r : 0, ctx, r)) return pos;
      }
    }

    // 3) Generic fallback: somewhere around the player.
    for (let i = 0; i < 96; i++) {
      let pos;
      const b = pl.bounds;
      if (b) {
        pos = [rng.range(b.minX, b.maxX), rng.range(b.minY, b.maxY), rng.range(b.minZ, b.maxZ)];
      } else {
        const az = rng.range(0, Math.PI * 2);
        const dist = rng.range(1.1, 2.5);
        pos = [
          ctx.headPos[0] + Math.sin(az) * dist,
          ctx.floorY + rng.range(0.45, 2.05),
          ctx.headPos[2] + Math.cos(az) * dist,
        ];
      }
      if (this.validSpot(pos, 0, ctx, r)) return pos;
    }
    return null;
  }

  // ------------------------------------------------- field-of-view respawns ---
  // Orthonormal camera basis from the player's view direction. main.js passes
  // ctx.viewDir (desktop camera forward / XR head gaze); callers that only
  // supply aimRays fall back to the primary aim ray direction. Returns null
  // when no view direction is known (e.g. unit-test contexts without rays).
  viewBasis(ctx) {
    let dir = ctx && ctx.viewDir;
    if (!dir && ctx && Array.isArray(ctx.aimRays) && ctx.aimRays.length > 0) dir = ctx.aimRays[0].dir;
    if (!dir || !Number.isFinite(dir[0]) || !Number.isFinite(dir[1]) || !Number.isFinite(dir[2])) return null;
    const fl = Math.hypot(dir[0], dir[1], dir[2]);
    if (fl < 1e-6) return null;
    const fx = dir[0] / fl, fy = dir[1] / fl, fz = dir[2] / fl;
    // The view direction changes slowly (or not at all between frames), so
    // reuse the orthonormal basis instead of allocating it again every frame.
    const cache = this._viewCache;
    if (cache && cache.fx === fx && cache.fy === fy && cache.fz === fz) return cache.view;
    const forward = [fx, fy, fz];
    // right = forward × worldUp (0, 1, 0) = (-fz, 0, fx); degenerate when looking straight up/down.
    let rx = -fz;
    let ry = 0;
    let rz = fx;
    const rl = Math.hypot(rx, ry, rz);
    if (rl < 1e-4) {
      rx = 1; ry = 0; rz = 0;
    } else {
      rx /= rl; ry /= rl; rz /= rl;
    }
    // up = right × forward
    const up = [ry * fz - rz * fy, rz * fx - rx * fz, rx * fy - ry * fx];
    const view = { forward, right: [rx, ry, rz], up };
    this._viewCache = { fx, fy, fz, view };
    return view;
  }

  // True when the planet (its centre, widened by its angular radius so a planet
  // half inside the edge still counts) lies inside the view cone.
  planetInView(planet, ctx, view) {
    const head = ctx.headPos;
    const rx = planet.x - head[0];
    const ry = planet.y - head[1];
    const rz = planet.z - head[2];
    const fwd = rx * view.forward[0] + ry * view.forward[1] + rz * view.forward[2];
    if (fwd <= 0.02) return false;
    const rightOff = rx * view.right[0] + ry * view.right[1] + rz * view.right[2];
    const upOff = rx * view.up[0] + ry * view.up[1] + rz * view.up[2];
    const dist = Math.hypot(rx, ry, rz);
    const angularRadius = dist > 1e-4 ? Math.atan2(planet.radius || PLANET_RADIUS_MIN, dist) : Math.PI;
    const az = Math.atan2(rightOff, fwd);
    const el = Math.atan2(upOff, Math.hypot(fwd, rightOff));
    return Math.abs(az) <= VIEW_HALF_FOV_H + angularRadius && Math.abs(el) <= VIEW_HALF_FOV_V + angularRadius;
  }

  // Validity checks for a planet respawned inside the field of view: the same
  // spacing rules as validSpot (floor/ceiling, 1 m planet separation, 1 m
  // spawn-history clearance, stars, crystal clearance, mapped-room free space)
  // but WITHOUT the fixed-orientation placement bounds, because the player can
  // turn to face any direction. Desktop preview (bounds present, no room map)
  // keeps view respawns inside the room extents instead.
  validViewSpot(pos, radius, ctx) {
    const x = pos[0];
    const y = pos[1];
    const z = pos[2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return false;
    const head = ctx.headPos;
    const fy = ctx.floorY;
    const dh = Math.hypot(x - head[0], y - head[1], z - head[2]);
    if (dh < 0.8 || dh > 4.3) return false;
    if (y < fy + radius + 0.07 || y > fy + 2.8) return false;
    const pl = ctx.placement || {};
    if (pl.roomMap) {
      if (!pl.roomMap.isFree(x, y, z, radius)) return false;
    } else if (pl.bounds) {
      // Desktop preview: keep in-view respawns inside a generous simulated-room
      // box around the origin (the fixed placement bounds assume the default
      // -Z view direction and cannot be used once the camera turns around).
      if (x < -3.8 + radius || x > 3.8 - radius) return false;
      if (z < -4.6 + radius || z > 4.6 - radius) return false;
    }
    for (const p of this.planets) {
      if (Math.hypot(x - p.x, y - p.y, z - p.z) < PLANET_SEPARATION) return false;
    }
    for (const h of this.planetSpawnHistory) {
      if (Math.hypot(x - h.x, y - h.y, z - h.z) < PLANET_HISTORY_CLEARANCE) return false;
    }
    for (const s of this.stars) {
      if (Math.hypot(x - s.x, y - s.y, z - s.z) < 0.24) return false;
    }
    for (const u of this.powerups) {
      if (Math.hypot(x - u.x, y - u.y, z - u.z) < POWERUP_PLANET_CLEARANCE) return false;
    }
    return true;
  }

  // Rejection-samples a spot inside the view cone (slightly inside the FOV
  // edges so new planets are clearly visible) around the player's head.
  findViewSpot(ctx, radius, view) {
    const rng = this.rng;
    const head = ctx.headPos;
    const azMax = VIEW_HALF_FOV_H * 0.85;
    const elMax = VIEW_HALF_FOV_V * 0.85;
    for (let attempt = 0; attempt < 260; attempt++) {
      const az = rng.range(-azMax, azMax);
      const el = rng.range(-elMax, elMax);
      const ce = Math.cos(el);
      const se = Math.sin(el);
      const ca = Math.cos(az);
      const sa = Math.sin(az);
      const fx = view.forward[0] * ce * ca + view.right[0] * ce * sa + view.up[0] * se;
      const fy = view.forward[1] * ce * ca + view.right[1] * ce * sa + view.up[1] * se;
      const fz = view.forward[2] * ce * ca + view.right[2] * ce * sa + view.up[2] * se;
      const dist = attempt < 170 ? rng.range(1.05, 2.5) : rng.range(0.85, 3.3);
      // Keep the WHOLE planet inside a comfortable margin of the view cone,
      // not just its centre: a large, close planet sampled near the edge could
      // otherwise poke out of the screen even though its centre is in view.
      const angR = Math.atan2(radius, dist);
      if (Math.abs(az) + angR > VIEW_HALF_FOV_H * 0.95) continue;
      if (Math.abs(el) + angR > VIEW_HALF_FOV_V * 0.95) continue;
      const pos = [head[0] + fx * dist, head[1] + fy * dist, head[2] + fz * dist];
      if (this.validViewSpot(pos, radius, ctx)) return pos;
    }
    return null;
  }

  // Unspawns up to VIEW_RELOCATE_COUNT planets that are outside the view (the
  // ones furthest behind the player first) and respawns them inside the field
  // of view. Does nothing when any planet is already visible; never changes the
  // planet count (unreplaced planets are put back), pendingSpawns, score or
  // destruction stats (unspawning is silent: no explosion, debris or score).
  relocatePlanetsIntoView(ctx, view = this.viewBasis(ctx)) {
    if (!view || !ctx || !ctx.headPos) return 0;
    const head = ctx.headPos;
    const outside = [];
    for (const p of this.planets) {
      if (this.planetInView(p, ctx, view)) return 0; // at least one planet is already in view
      // skip targets busy with another weapon's sequence (frozen, being swallowed, spun, ascending...)
      if (p.frozen || p.riftSucking || p.spinActive || p.ascending || p.ascended || p.lime) continue;
      const rx = p.x - head[0];
      const ry = p.y - head[1];
      const rz = p.z - head[2];
      const fwd = rx * view.forward[0] + ry * view.forward[1] + rz * view.forward[2];
      outside.push({ planet: p, fwd });
    }
    if (outside.length === 0) return 0;
    // Planets behind the player (negative forward distance) come first, most
    // deeply behind first; then off-view planets to the sides.
    outside.sort((a, b) => a.fwd - b.fwd);
    const picked = outside.slice(0, Math.min(VIEW_RELOCATE_COUNT, outside.length)).map((c) => c.planet);
    // Remember each picked planet's slot so any planet we cannot replace ends
    // up back in its original place in the planets array.
    const pickedInfo = picked.map((planet) => ({ planet, index: this.planets.indexOf(planet) }));
    for (const info of pickedInfo.slice().sort((a, b) => b.index - a.index)) this.planets.splice(info.index, 1);
    let placed = 0;
    for (let i = 0; i < pickedInfo.length; i++) {
      const radius = this.pickPlanetRadius();
      const pos = this.findViewSpot(ctx, radius, view);
      if (!pos) break;
      this.spawnPlanetAt(pos, radius);
      placed++;
    }
    // Put back any planet we could not replace so the planet count never drops.
    for (const info of pickedInfo.slice(placed).sort((a, b) => a.index - b.index)) {
      this.planets.splice(Math.min(info.index, this.planets.length), 0, info.planet);
    }
    this.viewRelocated += placed;
    return placed;
  }

  // Called from update() while spawning is enabled: if the field of view holds
  // no planet, unspawn 3 planets from behind the player and respawn them in
  // view. Throttled so an empty view with no free space (e.g. facing a wall in
  // a mapped room) does not retry every frame.
  maybeRelocatePlanetsToView(ctx, dt) {
    if (this.viewRelocateCooldown > 0) {
      this.viewRelocateCooldown = Math.max(0, this.viewRelocateCooldown - dt);
      if (this.viewRelocateCooldown > 0) return 0;
    }
    if (!ctx || !ctx.headPos || this.planets.length === 0) return 0;
    if (this.wave || this.imploder || this.spawnPause > 0) return 0;
    const view = this.viewBasis(ctx);
    if (!view) return 0;
    for (const p of this.planets) {
      if (this.planetInView(p, ctx, view)) return 0; // planets already in view
    }
    const moved = this.relocatePlanetsIntoView(ctx, view);
    this.viewRelocateCooldown = VIEW_RELOCATE_COOLDOWN;
    return moved;
  }

  // Spawns a planet at a given position/radius, applying every active makeover
  // (Kitty, Disco, Dumpling, Cube World) exactly like a regular spawnPlanet().
  spawnPlanetAt(pos, radius) {
    const planet = this.createPlanet(pos, radius);
    if (this.kittyActive) {
      // every planet spawned during the 20 s Kitty makeover gets a kitty style (own distinct colour)
      planet.kitty = createKittyStyle(this.kittyNextColor, this.rng.range(0, 100));
      this.kittyNextColor = (this.kittyNextColor + 1) % KITTY_COLORS.length;
    }
    if (this.discoActive) {
      // every planet spawned after Disco becomes a mirror ball too (own seed/tint)
      planet.disco = createDiscoStyle(this.rng.range(0, 100), planet.colors && planet.colors[0]);
    }
    if (this.dumplingActive) {
      // every planet spawned during the 20 s Dumpling makeover is a dumpling too
      planet.dumpling = createDumplingStyle(this.rng.range(0, 100));
    }
    if (this.cubeWorldActive && this.cubeWorldCubed < CUBE_WORLD_MAX_PLANETS) {
      // planets spawned during Cube World are already cubes, up to the 4-planet cap;
      // once four planets have been cubed, later spawns return to regular spheres
      planet.cubeWorld = createCubeState(planet.seed, 0, true);
      this.cubeWorldCubed += 1;
      if (this.cubeWorldCubed >= CUBE_WORLD_MAX_PLANETS) this.cubeWorldActive = false;
    }
    this.planets.push(planet);
    this.recordPlanetSpawn(planet);
    return planet;
  }

  spawnPlanet(ctx) {
    const radius = this.pickPlanetRadius();
    const pos = this.findSpot(ctx, radius);
    if (!pos) return false;
    this.spawnPlanetAt(pos, radius);
    this.pendingSpawns = Math.max(0, this.pendingSpawns - 1);
    return true;
  }

  // Remembers the last PLANET_SPAWN_HISTORY planet spawn positions. The next
  // planet must stay at least PLANET_HISTORY_CLEARANCE (1 m) away from all of
  // them, so destroyed planets do not immediately respawn in the same spot.
  recordPlanetSpawn(planet) {
    this.planetSpawnHistory.push({ x: planet.x, y: planet.y, z: planet.z });
    while (this.planetSpawnHistory.length > PLANET_SPAWN_HISTORY) this.planetSpawnHistory.shift();
  }

  removePlanet(planet) {
    const i = this.planets.indexOf(planet);
    if (i >= 0) this.planets.splice(i, 1);
  }

  raycast(origin, dir) {
    let best = null;
    for (const p of this.planets) {
      if (p.riftSucking || p.spinActive || p.ascending) continue; // being swallowed by a Rift / spun flat / ascending: cannot be targeted
      // aim-assist sphere follows each planet's actual (random) size
      const aimRadius = (p.boundR || p.radius || PLANET_BOUND_RADIUS) + 0.008;
      const t = raySphere(origin, dir, p.x, p.y, p.z, aimRadius);
      if (t > 0.05 && (!best || t < best.t)) best = { planet: p, t };
    }
    return best;
  }

  raycastPowerup(origin, dir) {
    let best = null;
    for (const u of this.powerups) {
      const t = raySphere(origin, dir, u.x, u.y, u.z, POWERUP_BOUND_RADIUS + 0.01);
      if (t > 0.05 && (!best || t < best.t)) best = { powerup: u, t };
    }
    return best;
  }

  // ------------------------------------------------------------ spaceships ---

  raycastShip(origin, dir) {
    let best = null;
    for (const s of this.ships) {
      if (s.riftSucking || s.spinActive) continue; // being swallowed by a Rift / spun flat: cannot be targeted
      const t = raySphere(origin, dir, s.x, s.y, s.z, s.boundR + 0.01);
      if (t > 0.05 && (!best || t < best.t)) best = { ship: s, t };
    }
    return best;
  }

  // Chooses a slow straight flight path that enters the room on one side,
  // crosses the ambient space and exits on the other side.
  findShipPath(ctx) {
    const rng = this.rng;
    const pl = ctx.placement || {};
    const head = ctx.headPos;
    const fy = ctx.floorY;
    let target = null;
    let dirX, dirZ;

    if (pl.bounds) {
      const b = pl.bounds;
      target = [rng.range(b.minX, b.maxX) * 0.9, rng.range(b.minY, b.maxY), rng.range(b.minZ, b.maxZ)];
      const sign = rng.sign();
      const jitter = rng.range(-0.35, 0.35);
      dirX = sign * Math.cos(jitter);
      dirZ = Math.sin(jitter) * 0.5;
    } else {
      if (pl.roomMap && pl.roomMap.freeCount > 60) {
        for (let i = 0; i < 24; i++) {
          const x = rng.range(-2.6, 2.6);
          const z = rng.range(-2.6, 2.6);
          const y = fy + rng.range(1.05, 1.85);
          const dh = Math.hypot(x - head[0], y - head[1], z - head[2]);
          if (dh < 1.0 || dh > 3.2) continue;
          if (!pl.roomMap.isFree(x, y, z, 0.4)) continue;
          target = [x, y, z];
          break;
        }
      }
      if (!target) {
        for (let i = 0; i < 24; i++) {
          const az = rng.range(0, Math.PI * 2);
          const d = rng.range(1.1, 2.2);
          const p = [head[0] + Math.sin(az) * d, fy + rng.range(1.15, 1.8), head[2] + Math.cos(az) * d];
          if (!pl.roomMap || pl.roomMap.isFree(p[0], p[1], p[2], 0.35)) {
            target = p;
            break;
          }
        }
      }
      if (!target) target = [head[0] + rng.range(-0.5, 0.5), fy + 1.5, head[2] - rng.range(1.2, 2.0)];
      const az = rng.range(0, Math.PI * 2);
      dirX = Math.sin(az);
      dirZ = Math.cos(az);
    }

    const dirY = rng.range(-0.045, 0.055);
    const dl = Math.hypot(dirX, dirY, dirZ) || 1;
    const dir = [dirX / dl, dirY / dl, dirZ / dl];
    return {
      target,
      dir,
      start: [
        target[0] - dir[0] * SHIP_PATH_HALF,
        target[1] - dir[1] * SHIP_PATH_HALF,
        target[2] - dir[2] * SHIP_PATH_HALF,
      ],
      length: SHIP_PATH_HALF * 2,
    };
  }

  spawnShip(ctx) {
    const path = this.findShipPath(ctx);
    if (!path) return false;
    const type = this.nextShipType % SHIP_TYPES.length;
    this.nextShipType++;
    const def = SHIP_TYPES[type];
    const rng = this.rng;
    const ship = {
      id: ++this.shipSeq,
      type,
      def,
      startX: path.start[0],
      startY: path.start[1],
      startZ: path.start[2],
      x: path.start[0],
      y: path.start[1],
      z: path.start[2],
      dx: path.dir[0],
      dy: path.dir[1],
      dz: path.dir[2],
      speed: rng.range(def.speed[0], def.speed[1]),
      travelled: 0,
      length: path.length,
      boundR: def.boundR,
      hp: def.hp,
      // flamethrower burning state: > 0 while on fire, explodes at 0
      burnTimer: 0,
      burnFxTimer: 0,
      burnDir: null,
      // airbrush purple paint coverage 0..1 (purely cosmetic)
      paint: 0,
      // Spin weapon: fast extra rotation around the vertical axis + vertical
      // squash (1 = normal); spinActive while the flatten-to-disc sequence runs
      spinActive: false,
      spinAngle: 0,
      spinSquash: 1,
      // Mister Freeze: while frozen the ship stops moving, banking and trailing
      frozen: false,
      // Buzz Swarm: while being stung this holds { age, intensity, seed }
      lime: null,
      age: 0,
      roll: 0,
      rollPhase: rng.range(0, Math.PI * 2),
      rollAmp: rng.range(0.1, 0.2),
      wobblePhase: rng.range(0, Math.PI * 2),
      wobbleAmp: rng.range(0.04, 0.08),
      highlight: 0,
      trailTimer: 0,
      // glowing thruster trails: recent world-space nozzle positions per
      // engine (newest first, each { x, y, z, age }), drawn by the renderer as
      // additive flame ribbons behind the ship.
      trails: def.exhaust.map(() => []),
      trailLife: SHIP_TRAIL_LIFE,
      spawnTime: this.time,
      // curved-path state: tweened lateral offset + sideways speed from the
      // straight base line, actual heading (tangent of the curved path) and
      // the planet currently avoided.
      offset: 0,
      latVel: 0,
      fx: path.dir[0],
      fy: path.dir[1],
      fz: path.dir[2],
      avoidId: 0,
      avoidSide: 0,
    };
    if (this.dumplingActive) {
      // every spaceship spawned during the Dumpling makeover is a dumpling too
      ship.dumpling = createDumplingStyle(this.rng.range(0, 100));
    }
    this.updateShipPosition(ship, 0);
    this.ships.push(ship);
    this.shipsSpawned++;
    return true;
  }

  // Advances a ship along its straight base line while smoothly tweening the
  // flight path around any planet OR weapon powerup crystal in its corridor
  // ahead (and back onto the base line once it is behind the ship):
  //   * the lateral offset is tweened with a proportional approach whose
  //     sideways speed is acceleration-limited (S-curve, continuous velocity),
  //   * the hull heading (fx/fy/fz) follows the exact tangent of that tweened
  //     path (base speed + sideways speed + wobble/bob derivatives), limited by
  //     a max turn rate, so the nose swings smoothly through every turn,
  //   * the bank roll eases exponentially toward idle sway + a bank angle
  //     proportional to the sideways speed, so ships lean into their turns.
  updateShipPosition(ship, dt) {
    ship.travelled += ship.speed * dt;

    const hl = Math.hypot(ship.dx, ship.dz) || 1;
    const hx = ship.dx / hl;
    const hz = ship.dz / hl;
    const sx = -hz; // horizontal right-hand side vector
    const sz = hx;

    const baseX = ship.startX + ship.dx * ship.travelled;
    const baseY = ship.startY + ship.dy * ship.travelled;
    const baseZ = ship.startZ + ship.dz * ship.travelled;

    // --- find the most imminent obstacle in the corridor ahead: planets AND
    //     weapon powerup crystals use exactly the same avoidance steering
    let threat = null;
    let bestAhead = Infinity;
    const considerObstacle = (o, key) => {
      const rx = o.x - baseX;
      const ry = o.y - baseY;
      const rz = o.z - baseZ;
      const ahead = rx * hx + rz * hz;
      if (ahead < -SHIP_AVOID_RETURN || ahead > SHIP_AVOID_LOOKAHEAD) return;
      if (Math.abs(ry) > SHIP_AVOID_VERTICAL) return;
      const lateral = rx * sx + rz * sz;
      // ignore obstacles that are already well outside the swept corridor
      if (Math.abs(lateral - ship.offset) > SHIP_AVOID_RADIUS + 0.25) return;

      // Steering weight: ramps in over the look-ahead distance, holds while
      // passing beside the obstacle and eases out behind it.
      let w;
      if (ahead >= 0) {
        const t = Math.min(1, Math.max(0, (SHIP_AVOID_LOOKAHEAD - ahead) / (SHIP_AVOID_LOOKAHEAD - 0.25)));
        w = t * t * (3 - 2 * t);
      } else {
        const t = Math.min(1, Math.max(0, -ahead / SHIP_AVOID_RETURN));
        w = 1 - t * t * (3 - 2 * t);
      }

      // Choose the side to pass on: keep the side already picked for this
      // obstacle (hysteresis, keyed by kind so planet and powerup ids cannot
      // collide), otherwise pass on the side away from the obstacle relative
      // to where the ship currently is.
      let sideSign;
      if (ship.avoidId === key && ship.avoidSide !== 0) sideSign = ship.avoidSide;
      else sideSign = lateral >= ship.offset ? -1 : 1;

      const target = lateral + sideSign * SHIP_AVOID_RADIUS;
      if (ahead < bestAhead) {
        bestAhead = ahead;
        threat = { id: key, sideSign, offset: target * w };
      }
    };
    for (const p of this.planets) considerObstacle(p, 'p' + p.id);
    for (const u of this.powerups) considerObstacle(u, 'u' + u.id);

    if (threat) {
      ship.avoidId = threat.id;
      ship.avoidSide = threat.sideSign;
    } else {
      ship.avoidId = 0;
      ship.avoidSide = 0;
    }

    // Tween the lateral offset toward the desired avoidance path: proportional
    // easing with acceleration-limited sideways speed (integrated in small
    // substeps so the curve is smooth at any frame rate).
    const desired = threat ? Math.max(-1.8, Math.min(1.8, threat.offset)) : 0;
    let latVel = ship.latVel || 0;
    let offset = ship.offset;
    if (dt > 1e-6) {
      const steps = Math.max(1, Math.min(8, Math.ceil(dt / SHIP_TWEEN_SUBSTEP)));
      const h = dt / steps;
      for (let k = 0; k < steps; k++) {
        // Eased target sideways speed (proportional to the remaining offset,
        // clamped to the max steering speed).
        const wantVel = Math.max(
          -SHIP_LATERAL_SPEED,
          Math.min(SHIP_LATERAL_SPEED, (desired - offset) * SHIP_STEER_GAIN)
        );
        // Acceleration-limited tween: sideways speed eases in and out instead
        // of jumping, so the path is an S-curve with continuous velocity.
        const dv = wantVel - latVel;
        const maxDv = SHIP_LATERAL_ACCEL * h;
        latVel += dv > maxDv ? maxDv : dv < -maxDv ? -maxDv : dv;
        offset += latVel * h;
      }
    }
    ship.latVel = latVel;
    ship.offset = offset;

    // Lateral wobble + vertical bobbing, with their exact time derivatives so
    // the heading follows the real motion.
    const wobPhase = ship.wobblePhase + ship.age * 0.65;
    const wob = Math.sin(wobPhase) * ship.wobbleAmp;
    const wobVel = Math.cos(wobPhase) * ship.wobbleAmp * 0.65;
    const bobPhase = ship.wobblePhase * 1.3 + ship.age * 0.85;
    const bobY = Math.sin(bobPhase) * 0.028;
    const bobVel = Math.cos(bobPhase) * 0.028 * 0.85;
    const sideVel = latVel + wobVel;

    const lateral = offset + wob;
    ship.x = baseX + sx * lateral + (ship.fanOffX || 0);
    ship.y = baseY + bobY + (ship.fanOffY || 0);
    ship.z = baseZ + sz * lateral + (ship.fanOffZ || 0);

    // Tweened heading: the tangent of the actual tweened path (base velocity +
    // sideways velocity + bob), eased toward with a max turn rate so the hull
    // swings smoothly through every turn.
    if (dt > 1e-6) {
      const tvx = ship.speed * ship.dx + sx * sideVel;
      const tvy = ship.speed * ship.dy + bobVel;
      const tvz = ship.speed * ship.dz + sz * sideVel;
      const tl = Math.hypot(tvx, tvy, tvz) || 1;
      const tx = tvx / tl;
      const ty = tvy / tl;
      const tz = tvz / tl;
      let fx = ship.fx !== undefined ? ship.fx : tx;
      let fy = ship.fy !== undefined ? ship.fy : ty;
      let fz = ship.fz !== undefined ? ship.fz : tz;
      const dot = Math.max(-1, Math.min(1, fx * tx + fy * ty + fz * tz));
      const angle = Math.acos(dot);
      if (angle > 1e-5) {
        // nlerp toward the tangent, clamped to the max turn rate per second
        const k = Math.min(1, (SHIP_TURN_RATE * dt) / angle);
        let nx = fx + (tx - fx) * k;
        let ny = fy + (ty - fy) * k;
        let nz = fz + (tz - fz) * k;
        const nl = Math.hypot(nx, ny, nz) || 1;
        fx = nx / nl;
        fy = ny / nl;
        fz = nz / nl;
      }
      ship.fx = fx;
      ship.fy = fy;
      ship.fz = fz;
    } else if (ship.fx === undefined) {
      ship.fx = ship.dx;
      ship.fy = ship.dy;
      ship.fz = ship.dz;
    }

    // Smooth banking: idle sway plus a bank angle proportional to the sideways
    // speed, eased exponentially toward the target (ships lean into turns).
    const sway = Math.sin(ship.rollPhase + ship.age * 0.75) * ship.rollAmp;
    const bankTarget = Math.max(-SHIP_BANK_MAX, Math.min(SHIP_BANK_MAX, -sideVel * SHIP_BANK_GAIN));
    const rollTarget = sway + bankTarget;
    if (dt > 1e-6) {
      const kRoll = 1 - Math.exp(-SHIP_BANK_SMOOTH * dt);
      ship.roll = (ship.roll || 0) + (rollTarget - ship.roll) * kRoll;
    } else {
      ship.roll = rollTarget;
    }
  }

  updateShips(dt) {
    const ships = this.ships;
    for (let i = ships.length - 1; i >= 0; i--) {
      const s = ships[i];
      // Mister Freeze: the frozen spaceship's animation is frozen in place —
      // no flight, banking, bobbing, thruster trails, exhaust sparks or exit.
      if (s.frozen) continue;
      s.age += dt;
      // Rift holds the ship in place while sucking it in; Spin freezes it while
      // it spins and flattens into a disc.
      if (!s.riftSucking && !s.spinActive) this.updateShipPosition(s, dt);

      // glowing thruster trails: age the nozzle history, drop samples older
      // than the trail lifetime, and record the current nozzle world
      // positions as the new head of each engine's trail.
      if (!s.trails) s.trails = s.def.exhaust.map(() => []);
      const trailLife = s.trailLife || SHIP_TRAIL_LIFE;
      for (let e = 0; e < s.trails.length; e++) {
        const trail = s.trails[e];
        for (let k = 0; k < trail.length; k++) trail[k].age += dt;
        while (trail.length > 0 && trail[trail.length - 1].age > trailLife) trail.pop();
        const ex = s.def.exhaust[e];
        if (ex) {
          const np = shipLocalToWorld(s, ex[0], ex[1], ex[2]);
          trail.unshift({ x: np[0], y: np[1], z: np[2], age: 0 });
          if (trail.length > 96) trail.length = 96;
        }
      }

      // glowing ember sparkles shed by the engines around the flame plume
      s.trailTimer -= dt;
      if (s.trailTimer <= 0) {
        s.trailTimer = SHIP_TRAIL_STEP;
        if (this.effects) {
          for (const e of s.def.exhaust) {
            const p = shipLocalToWorld(s, e[0], e[1], e[2]);
            const life = 0.32 + this.rng.range(0, 0.22);
            this.effects.addParticle({
              x: p[0], y: p[1], z: p[2],
              vx: -s.dx * 0.22 + this.rng.range(-0.07, 0.07),
              vy: -s.dy * 0.22 + this.rng.range(-0.04, 0.08),
              vz: -s.dz * 0.22 + this.rng.range(-0.07, 0.07),
              size: this.rng.range(0.02, 0.036),
              r: s.def.exhaustColor[0], g: s.def.exhaustColor[1], b: s.def.exhaustColor[2],
              a: 0.95, life, maxLife: life, drag: 1.5, gravity: 0.04,
            });
          }
        }
      }
      if (s.travelled >= s.length) {
        // flew out of the room / area
        ships.splice(i, 1);
      }
    }
  }

  // Spaceships are fragile (1 HP): any hit destroys them with the same
  // animated fireball explosion sprites at half the planet explosion size,
  // plus a blocky physics demolition: the hull breaks into rigid-body
  // rectangular blocks (DebrisSystem.shatterShip) that fly apart, tumble,
  // bounce off the floor/room and fade out - like planet debris, but built
  // from chunky axis-aligned blocks instead of organic Voronoi shards.
  destroyShip(ship, hitPoint, dir, opts = {}) {
    const idx = this.ships.indexOf(ship);
    if (idx < 0) return;
    this.ships.splice(idx, 1);
    this.score += SHIP_SCORE;
    this.destroyed += 1;
    this.shipsDestroyed += 1;
    // opts can enlarge the blast (sticky-bomb explosions are twice as large).
    // Mister Freeze (opts.ice) replaces the fireball + hull debris with an
    // icy particle burst + falling ice shards (spawned by explodeFreezeTarget).
    const fireballSize = opts.fireballSize ?? SHIP_FIREBALL_SIZE;
    const explosionScale = opts.explosionScale ?? SHIP_EXPLOSION_SCALE;
    const palette = opts.ice ? FREEZE_ICE_PALETTE : opts.lime ? BUZZ_LIME_PALETTE : ship.def.palette;
    if (this.explosions && !opts.ice) this.explosions.spawn(hitPoint, { size: fireballSize, life: 0.9 });
    if (this.effects) this.effects.spawnExplosion(hitPoint, palette, this.rng, explosionScale);
    if (this.debris && !opts.ice) {
      const power = opts.power ?? 1;
      if (typeof this.debris.shatterShip === 'function') {
        this.debris.shatterShip(ship, dir, { power });
      } else if (typeof this.debris.shatter === 'function') {
        // Legacy debris stub: fall back to the planet-style shatter call.
        this.debris.shatter(ship, dir, { palette: ship.def.palette, power });
      }
    }
    if (this.audio) {
      const sp = hitPoint || [ship.x, ship.y, ship.z];
      if (opts.ice && typeof this.audio.freezeShatter === 'function') this.audio.freezeShatter(sp);
      else this.audio.explode(sp);
    }
  }

  // Applies damage to a planet. Returns true when the hit destroys it.
  // Non-lethal hits leave glowing fissures and a brief impact flash.
  damagePlanet(planet, damage, hitPoint, dir, opts = {}) {
    if (planet.riftSucking || planet.spinActive || planet.ascending) return false; // being swallowed by a Rift / spun flat / ascending: it will not explode
    if (this.planets.indexOf(planet) < 0) return false;
    planet.hp -= damage;
    planet.hitFlash = 1;
    if (planet.hp <= 0) {
      this.destroyPlanet(planet, hitPoint, dir, opts);
      return true;
    }
    const palette = PLANET_TYPES[planet.type].palette;
    if (this.effects) this.effects.spawnDust(hitPoint, palette, 0.7, this.rng);
    if (this.audio && typeof this.audio.hit === 'function') this.audio.hit(hitPoint);
    return false;
  }

  // Destroys a planet with the shared visual + physics payload.
  destroyPlanet(planet, hitPoint, dir, opts = {}) {
    // Mister Freeze (opts.ice): no fireball and no planet-chunk debris — the
    // target bursts into falling ice shards (spawned by explodeFreezeTarget).
    const palette = opts.ice ? FREEZE_ICE_PALETTE : opts.lime ? BUZZ_LIME_PALETTE : PLANET_TYPES[planet.type].palette;
    const fireballSize = opts.fireballSize ?? 0.85 + planet.radius * 1.4;
    const explosionScale = opts.explosionScale ?? 1;
    if (this.explosions && !opts.ice) this.explosions.spawn(hitPoint, { size: fireballSize, life: 0.9 });
    if (this.effects) this.effects.spawnExplosion(hitPoint, palette, this.rng, explosionScale);
    if (this.debris && !opts.ice) {
      const bobY = planet.frozen ? planet.freezeBobY || 0 : Math.sin(this.renderTime * planet.bobSpeed + planet.bobPhase) * planet.bobAmp;
      this.debris.shatter(planet, dir, { bobY, palette, power: opts.power ?? 1 });
    }
    this.removePlanet(planet);
    this.score += PLANET_SCORE;
    this.destroyed += 1;
    this.pendingSpawns++;
    if (this.destroyed % 5 === 0 && this.maxPlanets < MAX_PLANETS) this.maxPlanets++;
    this.fill();
  }

  // -------------------------------------------------------------- powerups ---

  pickPowerupType() {
    let total = 0;
    for (const t of POWERUP_TYPES) total += t.weight;
    let r = this.rng.next() * total;
    for (const t of POWERUP_TYPES) {
      r -= t.weight;
      if (r <= 0) return t.type;
    }
    return POWERUP_TYPES[0].type;
  }

  validPowerupSpot(pos, clearance, ctx) {
    const [x, y, z] = pos;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return false;
    const head = ctx.headPos;
    const fy = ctx.floorY;
    const dh = Math.hypot(x - head[0], y - head[1], z - head[2]);
    if (dh < 0.8 || dh > 4.2) return false;
    if (y < fy + 0.3 || y > fy + 2.7) return false;
    for (const u of this.powerups) {
      if (Math.hypot(x - u.x, y - u.y, z - u.z) < 0.75) return false;
    }
    // never spawn a powerup within 1 m of any planet (avoids collision/overlap)
    for (const p of this.planets) {
      if (Math.hypot(x - p.x, y - p.y, z - p.z) < POWERUP_PLANET_CLEARANCE) return false;
    }
    for (const s of this.stars) {
      if (Math.hypot(x - s.x, y - s.y, z - s.z) < 0.26) return false;
    }
    const pl = ctx.placement;
    if (pl.bounds) {
      const b = pl.bounds;
      if (x < b.minX || x > b.maxX || y < b.minY || y > b.maxY || z < b.minZ || z > b.maxZ) {
        return false;
      }
    }
    if (pl.roomMap && clearance > 0 && !pl.roomMap.isFree(x, y, z, clearance)) return false;
    return true;
  }

  findPowerupSpot(ctx) {
    const rng = this.rng;
    const pl = ctx.placement;
    const clearance = pl.roomMap ? POWERUP_RADIUS + 0.02 : 0;

    // bonus: start from a planet-like anchor and sit beside it ("as the planets spawn")
    const hits = pl.hitCandidates || [];
    if (hits.length > 0) {
      for (let i = 0; i < 18; i++) {
        const c = hits[(rng.next() * hits.length) | 0];
        const off = 0.16 + rng.next() * 0.2;
        const pos = [c.p[0] + c.n[0] * off, c.p[1] + c.n[1] * off, c.p[2] + c.n[2] * off];
        if (this.validPowerupSpot(pos, clearance, ctx)) return pos;
      }
    }
    if (pl.samplePoint) {
      for (let i = 0; i < 28; i++) {
        const pos = pl.samplePoint(rng);
        if (pos && this.validPowerupSpot(pos, clearance, ctx)) return pos;
      }
    }
    for (let i = 0; i < 96; i++) {
      let pos;
      const b = pl.bounds;
      if (b) {
        pos = [rng.range(b.minX, b.maxX), rng.range(b.minY, b.maxY), rng.range(b.minZ, b.maxZ)];
      } else {
        const az = rng.range(0, Math.PI * 2);
        const dist = rng.range(1.0, 2.3);
        pos = [
          ctx.headPos[0] + Math.sin(az) * dist,
          ctx.floorY + rng.range(0.45, 2.0),
          ctx.headPos[2] + Math.cos(az) * dist,
        ];
      }
      if (this.validPowerupSpot(pos, 0, ctx)) return pos;
    }
    return null;
  }

  spawnPowerup(ctx) {
    const pos = this.findPowerupSpot(ctx);
    if (!pos) return false;
    const rng = this.rng;
    // Random weapon activation from #2-#156 (all 155 POWERUP_TYPES equally
    // likely) + independent random 1-of-6 metallic crystal style.
    const type = this.pickPowerupType();
    const crystal = randomCrystalStyle(rng);
    this.powerups.push({
      id: ++this.powerupSeq,
      type,
      color: crystal.color,
      crystalStyle: crystal.key,
      crystalIndex: crystal.index,
      crystalColor: crystal.color,
      x: pos[0],
      y: pos[1],
      z: pos[2],
      radius: POWERUP_RADIUS,
      boundR: POWERUP_BOUND_RADIUS,
      spin: rng.range(0, Math.PI * 2),
      spinSpeed: rng.range(1.4, 2.2) * rng.sign(),
      bobPhase: rng.range(0, Math.PI * 2),
      bobAmp: rng.range(0.015, 0.03),
      bobSpeed: rng.range(0.9, 1.4),
      spawnTime: this.time,
      scaleMul: 0.01,
      highlight: 0,
      age: 0,
      life: POWERUP_LIFETIME,
    });
    this.powerupsSpawned++;
    return true;
  }

  collectPowerup(powerup, hitPoint) {
    const i = this.powerups.indexOf(powerup);
    if (i >= 0) this.powerups.splice(i, 1);
    const def = WEAPONS[powerup.type];
    this.setWeapon(powerup.type);
    const pos = hitPoint || [powerup.x, powerup.y, powerup.z];
    if (this.effects) this.effects.spawnColorBurst(pos, def.color, 30, this.rng);
    if (this.audio) this.audio.pickup(pos);
    // Announcement event (hitscan or projectile pickup alike).
    this.collectedEvents.push(powerup.type);
    return powerup.type;
  }

  // Returns and clears the weapon pickups collected since the last call.
  drainCollected() {
    if (this.collectedEvents.length === 0) return [];
    const out = this.collectedEvents;
    this.collectedEvents = [];
    return out;
  }

  // ---------------------------------------------------------- flamethrower ---
  // Flame hits set planets and spaceships alight. A burning target keeps its
  // HP for show but cannot be saved: FLAME_BURN_TIME (2 s) after ignition it
  // explodes with the normal destruction payload. Re-igniting an already
  // burning target does NOT reset its countdown.

  ignitePlanet(planet, hitPoint, dir) {
    if (this.planets.indexOf(planet) < 0) return false;
    if (planet.riftSucking || planet.spinActive || planet.ascending) return false; // already vanishing: it will not explode
    if (planet.burnTimer > 0) return false;
    planet.burnTimer = FLAME_BURN_TIME;
    planet.burnDir = dir ? [dir[0], dir[1], dir[2]] : null;
    planet.hitFlash = 1;
    planet.burnFxTimer = 0;
    this.igniteBurst(hitPoint, Math.max(0.07, planet.radius * 0.45));
    return true;
  }

  igniteShip(ship, hitPoint, dir) {
    if (this.ships.indexOf(ship) < 0) return false;
    if (ship.riftSucking || ship.spinActive) return false; // already vanishing: it will not explode
    if (ship.burnTimer > 0) return false;
    ship.burnTimer = FLAME_BURN_TIME;
    ship.burnDir = dir ? [dir[0], dir[1], dir[2]] : null;
    ship.burnFxTimer = 0;
    this.igniteBurst(hitPoint, 0.075);
    return true;
  }

  // Small burst of animated flame sprites where a target catches fire.
  igniteBurst(pos, sizeBase = 0.09, count = 12) {
    if (!pos) return;
    const rng = this.rng;
    for (let i = 0; i < count; i++) {
      const size = sizeBase * rng.range(0.9, 1.5);
      this.flames.spawn(
        pos[0] + rng.range(-0.04, 0.04),
        pos[1] + rng.range(-0.04, 0.04),
        pos[2] + rng.range(-0.04, 0.04),
        {
          vx: rng.range(-0.3, 0.3),
          vy: rng.range(0.2, 0.6),
          vz: rng.range(-0.3, 0.3),
          size,
          sizeEnd: size * rng.range(1.4, 1.8),
          life: rng.range(0.2, 0.34),
          drag: 1.4,
          rise: 0.8,
          alpha: 0.8,
          fadeIn: 0.14,
          fadeOut: 0.5,
        }
      );
    }
  }

  // Sprays looping flame sprites around a burning planet / spaceship (every
  // `interval` seconds of game time) so the target is visibly wrapped in fire.
  emitBurnFlames(target, radius, dt, interval = 0.034) {
    target.burnFxTimer = (target.burnFxTimer || 0) - dt;
    if (target.burnFxTimer > 0) return;
    target.burnFxTimer = Math.max(interval, interval + target.burnFxTimer);
    const rng = this.rng;
    const a = rng.range(0, Math.PI * 2);
    const cy = rng.range(-0.6, 0.95);
    const sy = Math.sqrt(Math.max(0, 1 - cy * cy));
    const nx = Math.cos(a) * sy;
    const ny = cy;
    const nz = Math.sin(a) * sy;
    const scale = target.scaleMul ?? 1;
    const rr = radius * rng.range(0.82, 0.98) * scale;
    const size = radius * rng.range(0.5, 0.8);
    let baseY = target.y;
    if (target.bobPhase !== undefined) {
      baseY += Math.sin(this.renderTime * target.bobSpeed + target.bobPhase) * target.bobAmp * scale;
    }
    // burning spaceships carry their own velocity so flames trail behind them
    const svx = target.speed && target.dx !== undefined ? target.dx * target.speed * 0.35 : 0;
    const svz = target.speed && target.dz !== undefined ? target.dz * target.speed * 0.35 : 0;
    this.flames.spawn(target.x + nx * rr, baseY + ny * rr, target.z + nz * rr, {
      vx: svx + nx * 0.22 + rng.range(-0.1, 0.1),
      vy: 0.35 + ny * 0.2 + rng.range(0, 0.25),
      vz: svz + nz * 0.22 + rng.range(-0.1, 0.1),
      size,
      sizeEnd: size * rng.range(1.2, 1.5),
      life: rng.range(0.24, 0.38),
      drag: 1.1,
      rise: 0.55,
      alpha: 0.85,
      fadeIn: 0.18,
      fadeOut: 0.5,
    });
  }

  // ---------------------------------------------------------- planet physics ---
  // Planets knocked by a basketball gain a velocity (p.vx/vy/vz). Only moving
  // planets are simulated: gravity pulls them down, they bounce off the REAL
  // floor (ctx.floorY + radius, restitution 0.55), off the room walls/ceiling
  // and off each other (elastic-ish planet-planet bounces). Planets that were
  // never hit stay floating exactly where they were.
  updatePlanetPhysics(dt, ctx) {
    const planets = this.planets;
    if (planets.length === 0) return;
    const fy = Number.isFinite(ctx.floorY) ? ctx.floorY : 0;
    const MIN_X = -2.8, MAX_X = 2.8, MIN_Z = -4.0, MAX_Z = 2.5, MAX_Y = 3.0;
    for (const p of planets) {
      if (p.frozen) {
        p.vx = 0;
        p.vy = 0;
        p.vz = 0;
        continue;
      }
      if (p.vx === 0 && p.vy === 0 && p.vz === 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= PLANET_GRAVITY * dt;

      // real floor bounce (planet sphere radius touches the floor)
      const floorContact = fy + p.radius;
      if (p.y <= floorContact) {
        p.y = floorContact;
        if (p.vy < 0) {
          const impact = -p.vy;
          p.vy = impact > 0.35 ? impact * PLANET_FLOOR_RESTITUTION : 0;
          p.vx *= 0.84;
          p.vz *= 0.84;
          if (impact > 1.2 && this.effects && typeof this.effects.spawnDust === 'function') {
            const pal = PLANET_TYPES[p.type] ? PLANET_TYPES[p.type].palette : [[0.6, 0.6, 0.65]];
            this.effects.spawnDust([p.x, floorContact - p.radius * 0.4, p.z], pal, 0.6, this.rng);
          }
        }
      }
      // room bounds (walls + ceiling)
      if (p.x < MIN_X + p.radius) { p.x = MIN_X + p.radius; if (p.vx < 0) p.vx = -p.vx * PLANET_WALL_RESTITUTION; }
      else if (p.x > MAX_X - p.radius) { p.x = MAX_X - p.radius; if (p.vx > 0) p.vx = -p.vx * PLANET_WALL_RESTITUTION; }
      if (p.z < MIN_Z + p.radius) { p.z = MIN_Z + p.radius; if (p.vz < 0) p.vz = -p.vz * PLANET_WALL_RESTITUTION; }
      else if (p.z > MAX_Z - p.radius) { p.z = MAX_Z - p.radius; if (p.vz > 0) p.vz = -p.vz * PLANET_WALL_RESTITUTION; }
      if (p.y > MAX_Y - p.radius) { p.y = MAX_Y - p.radius; if (p.vy > 0) p.vy = -p.vy * PLANET_WALL_RESTITUTION; }

      // settle to rest once the bouncing dies down on the floor
      if (p.y <= floorContact + 1e-4 && Math.abs(p.vy) < 0.25 && Math.hypot(p.vx, p.vz) < 0.12) {
        p.vx = 0;
        p.vy = 0;
        p.vz = 0;
      }
    }

    // planet-planet collisions: a knocked planet bumps other planets away too
    for (let i = 0; i < planets.length; i++) {
      const a = planets[i];
      for (let j = i + 1; j < planets.length; j++) {
        const b = planets[j];
        if (a.frozen || b.frozen) continue;
        const aMoving = a.vx !== 0 || a.vy !== 0 || a.vz !== 0;
        const bMoving = b.vx !== 0 || b.vy !== 0 || b.vz !== 0;
        if (!aMoving && !bMoving) continue;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dz = b.z - a.z;
        let dist = Math.hypot(dx, dy, dz);
        const minDist = a.radius + b.radius;
        if (dist >= minDist) continue;
        if (dist < 1e-6) {
          dx = 1;
          dy = 0;
          dz = 0;
          dist = 1;
        }
        const nx = dx / dist;
        const ny = dy / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;
        a.x -= nx * overlap * 0.5;
        a.y -= ny * overlap * 0.5;
        a.z -= nz * overlap * 0.5;
        b.x += nx * overlap * 0.5;
        b.y += ny * overlap * 0.5;
        b.z += nz * overlap * 0.5;
        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const rvz = b.vz - a.vz;
        const vn = rvx * nx + rvy * ny + rvz * nz;
        if (vn < 0) {
          const jimp = -(1 + PLANET_PLANET_RESTITUTION) * vn * 0.5;
          a.vx -= jimp * nx;
          a.vy -= jimp * ny;
          a.vz -= jimp * nz;
          b.vx += jimp * nx;
          b.vy += jimp * ny;
          b.vz += jimp * nz;
        }
      }
    }
  }

  // ----------------------------------------------------------------- update ---

  update(realDt, ctx) {
    // Slow Motion: the 20 s duration counts in REAL seconds, while the
    // `timeScale` variable scales the simulation delta used by the whole world
    // below (1 = normal, 0.1 = 10x slower).
    this.updateSlowMotion(realDt);
    // Extended weapons: Fast Forward / Brain Freeze / Pause Button time warps
    // (real-time durations, applied on top of Slow Motion).
    applyExtClock(this, realDt);
    const dt = realDt * this.timeScale;
    this.time += dt;
    this.renderTime = ctx.renderTime !== undefined ? ctx.renderTime : this.time;
    this.floorY = Number.isFinite(ctx.floorY) ? ctx.floorY : 0;

    // planets: spin, spawn pop-in, hit flash and flamethrower burning
    const burningPlanets = [];
    for (const p of this.planets) {
      const t = clamp((this.time - p.spawnTime) / 0.35, 0, 1);
      p.scaleMul = (t >= 1 ? 1 : easeOutBack(t)) * (p.imploderScale ?? 1);
      p.highlight = 0;
      // Mister Freeze: the frozen target's animation is frozen in place
      // (no spin, bob, hit-flash decay or burning progression).
      if (p.frozen) continue;
      p.spin += p.spinSpeed * dt;
      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt * 2.4);
      if (p.burnTimer > 0) {
        p.burnTimer -= dt;
        if (p.burnTimer <= 0) {
          p.burnTimer = 0;
          burningPlanets.push(p);
        } else {
          // animated flames licking around the burning planet (2x sprite density)
          this.emitBurnFlames(p, p.radius, dt, 0.014);
        }
      }
    }
    // Mushroom colonies: schedule new mushrooms spreading outward from the
    // original throw point and grow all mushroom pop-in animations.
    this.updatePlanetMushrooms(dt);
    // Knocked planets (basketball hits) fall, bounce on the floor/walls/each other.
    this.updatePlanetPhysics(dt, ctx);

    // Roodooken: planets shoved by a fireball slide 50 cm away from the player.
    this.updateRoodookenPushes(dt);

    // Fan: held-fan raise animation, blade spin decay, pushed ship/powerup drift.
    this.updateFan(dt);

    // Cupid: planets struck by a love arrow drift slowly to their nearest
    // neighbour until almost touching, while hearts float up over both.
    this.updateCupid(dt);
    this.updateLoveHearts(dt);

    // Planets set on fire by the flamethrower explode 2 s after ignition.
    for (const p of burningPlanets) {
      if (this.planets.indexOf(p) < 0) continue;
      const bobY = Math.sin(this.renderTime * p.bobSpeed + p.bobPhase) * p.bobAmp;
      const hp = [p.x, p.y + bobY, p.z];
      const dir = p.burnDir || [0, 0.15, 0.2];
      this.destroyPlanet(p, hp, dir, { fireballSize: 1.0 + p.radius * 1.7, power: 1.15 });
      if (this.audio) this.audio.explode(hp);
    }

    // annihilator spacetime ripple: expand the front, expire when done
    if (this.wave) {
      this.wave.age += dt;
      if (this.wave.age >= this.wave.life) this.wave = null;
    }

    // imploder: suck planets/ships/stars into the player, then blast outwards
    if (this.imploder) this.updateImploder(dt);

    // spaceships fly slowly across the room, emit engine exhaust, exit
    for (const s of this.ships) s.highlight = 0;
    // captured ships are frozen while the imploder pulls them in
    if (!this.imploder) this.updateShips(dt);
    // burning spaceships keep flying (consumed by flames) until they explode
    const burningShips = [];
    for (const s of this.ships) {
      if (s.frozen) continue; // Mister Freeze pauses any burning countdown too
      if (!(s.burnTimer > 0)) continue;
      s.burnTimer -= dt;
      if (s.burnTimer <= 0) {
        s.burnTimer = 0;
        burningShips.push(s);
      } else {
        // burning spaceships emit twice as many flame sprites
        this.emitBurnFlames(s, s.boundR || 0.3, dt, 0.013);
      }
    }
    for (const s of burningShips) {
      if (this.ships.indexOf(s) < 0) continue;
      const hp = [s.x, s.y, s.z];
      const dir = s.burnDir || [0, 0.15, 0.2];
      // destroyShip() handles the explosion sound itself
      this.destroyShip(s, hp, dir, { power: 1.15 });
    }

    // Rift: suction pull + size-to-zero animation for anything swallowed by a tear.
    this.updateRift(dt);

    // Spin: target spins faster and faster while squashing flat into a disc,
    // then goes pop into particles and is deleted.
    this.updateSpin(dt);

    // Dance: every planet bounces up and down to the beat of the DnB melody.
    this.updateDance(dt);

    // Ascension: sky beams lift every planet upward until it vanishes above
    // the ceiling.
    this.updateAscension(dt);

    // Sakura: bloom the cherry blossom tree and let its pink petals drift down.
    this.updateSakura(dt, ctx);

    // Disco: keep the coloured spotlight cones sweeping and loop the groove.
    this.updateDisco(dt);

    // Kitty: age the 20-second anime-cat makeover; when it ends planets return to normal.
    this.updateKitty(dt);

    // Dumpling: age the 20-second planet + spaceship dumpling makeover.
    this.updateDumpling(dt);

    // Nuke: age every active nuclear mushroom cloud and expire it at 14 s.
    this.updateNukes(dt);

    // Glitch: age the glitching video filters on planets hit by Glitch darts.
    this.updateGlitch(dt);

    // Cube World: advance the sphere → cube morph on every cubed planet.
    this.updateCubeWorld(dt);

    // Mister Freeze: grow the icy beam + icicles, hold the target's animation
    // frozen, then shatter it into ice shards when the freeze finishes.
    this.updateFreezes(dt);

    // Buzz Swarm: fly each bee flock to its target, sting it lime green, then
    // explode it when the stinging finishes.
    this.updateBuzzSwarms(dt);

    // Roboto: spawn each mecha, rocket it to its target, punch the target so
    // it explodes, then lift off and fade away.
    this.updateRobotos(dt);

    // Charlie: chase planets, bark at them; scared planets shake and run away.
    this.updateCharlie(dt);

    // lightning weapon: extend animated bolts, chain to nearest planets, and
    // detonate every electrified planet/spaceship 5 s after it was struck.
    this.updateLightning(dt);

    // ice shards from Mister Freeze targets fall, tumble and bounce on the floor.
    this.updateIceShards(dt, ctx);

    // glass shards from shattered beer bottles fall, tumble and bounce on the floor.
    this.updateGlassShards(dt, ctx);

    // Protein Bar: three visible bites, then a blue screen filter for 10 s.
    this.updateProteinBar(dt, ctx);

    // Weather "weapons": room flood, 20 s snowfall and 20 s rain shower.
    this.updateWeather(dt);

    // Abundance: 5 s golden coin shower with floor/planet/coin physics.
    this.updateAbundance(dt, ctx);

    // Ooo the colors: 10 s animated hue filter across the whole view.
    this.updateOooColors(dt);

    // Extended arsenal: projectiles, room effects, makeovers, companions/actors.
    updateExtended(this, dt, realDt, ctx);

    // powerup animation / expiry (captured crystals freeze their lifetime while
    // the imploder pulls them in; updateImploder drives their position/scale)
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const u = this.powerups[i];
      u.spin += u.spinSpeed * dt;
      u.highlight = 0;
      if (u.imploderSucked) continue;
      u.age += dt;
      const t = clamp((this.time - u.spawnTime) / 0.3, 0, 1);
      u.scaleMul = t >= 1 ? 1 : easeOutBack(t);
      if (u.age >= u.life) {
        this.powerups.splice(i, 1);
        continue;
      }
      if (u.life - u.age < 1.5) u.scaleMul *= 0.35 + 0.65 * ((u.life - u.age) / 1.5);
    }

    // aiming rays (controller pointers / desktop crosshair): planets, powerups
    // and spaceships
    this.primaryTarget = null;
    this.aimBeams.length = 0;
    for (const ray of ctx.aimRays) {
      const o = ray.origin;
      const d = ray.dir;
      const hit = this.raycast(o, d);
      const pHit = this.raycastPowerup(o, d);
      const sHit = this.raycastShip(o, d);
      let endT = Infinity;
      let kind = null;
      if (hit && hit.t < endT) {
        endT = hit.t;
        kind = 'planet';
      }
      if (pHit && pHit.t < endT) {
        endT = pHit.t;
        kind = 'powerup';
      }
      if (sHit && sHit.t < endT) {
        endT = sHit.t;
        kind = 'ship';
      }
      if (kind === 'planet') {
        hit.planet.highlight = 1;
        if (!this.primaryTarget) this.primaryTarget = hit;
      } else if (kind === 'powerup') {
        pHit.powerup.highlight = 1;
        if (!this.primaryTarget) this.primaryTarget = pHit;
      } else if (kind === 'ship') {
        sHit.ship.highlight = 1;
        if (!this.primaryTarget) this.primaryTarget = sHit;
      }
      const p0 = [o[0] + d[0] * 0.035, o[1] + d[1] * 0.035, o[2] + d[2] * 0.035];
      let p1;
      if (kind !== null) {
        const e = Math.max(0.1, endT - 0.06);
        p1 = [o[0] + d[0] * e, o[1] + d[1] * e, o[2] + d[2] * e];
      } else {
        p1 = [o[0] + d[0] * 1.15, o[1] + d[1] * 1.15, o[2] + d[2] * 1.15];
      }
      this.aimBeams.push({
        p0,
        p1,
        width: kind !== null ? 0.007 : 0.0045,
        color: kind !== null ? [0.5, 0.92, 1.0, 0.55] : [0.45, 0.85, 1.0, 0.2],
      });
    }

    // planet + powerup spawning
    if (ctx.allowSpawn !== false) {
      this.fill();

      // Annihilator aftermath: hold back ALL planet spawns until the spacetime
      // wave has stopped moving (wave expired, stars at rest).
      if (this.spawnPause > 0) {
        this.spawnPause = Math.max(0, this.spawnPause - dt);
        this.spawnTimer = 0.05; // first planet pops out right after the wave ends
      }

      // Field-of-view respawn rule: whenever no planet is inside the player's
      // view cone, unspawn up to 3 planets from behind them and respawn them
      // in the field of view.
      this.maybeRelocatePlanetsToView(ctx, dt);

      if (!this.wave && !this.imploder && this.spawnPause <= 0 && this.pendingSpawns > 0 && this.planets.length < this.maxPlanets) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          if (this.spawnPlanet(ctx)) {
            this.spawnTimer = 0.22;
          } else {
            this.spawnTimer = 0.35;
          }
        }
      }
      // Weapon powerups: one every POWERUP_INTERVAL = 5 seconds, with at most
      // MAX_POWERUPS_ON_FIELD = 3 crystals on the field at any one time. While
      // the field is full the tick is skipped and the timer restarts so the
      // next attempt happens another 5 seconds later; an imploder sequence
      // holds the timer until it finishes pulling everything in.
      this.powerupTimer -= dt;
      if (this.powerupTimer <= 0) {
        if (this.imploder) {
          this.powerupTimer = 0; // spawn as soon as the implosion sequence ends
        } else if (this.powerups.length >= MAX_POWERUPS_ON_FIELD) {
          this.powerupTimer = POWERUP_INTERVAL; // field full: skip this tick, try again in 5 s
        } else if (this.spawnPowerup(ctx)) {
          this.powerupTimer = POWERUP_INTERVAL;
        } else {
          this.powerupTimer = 1.0; // no free spot right now: retry shortly
        }
      }
      // Spaceship patrols: independent of the planet spawn pause, but held
      // while an imploder sequence is pulling everything into the player.
      this.shipTimer -= dt;
      if (this.shipTimer <= 0) {
        if (this.imploder) {
          this.shipTimer = 0; // spawn as soon as the implosion sequence ends
        } else if (this.ships.length < MAX_SHIPS && this.spawnShip(ctx)) {
          this.shipTimer = this.rng.range(SHIP_INTERVAL_MIN, SHIP_INTERVAL_MAX);
        } else {
          this.shipTimer = 1.5;
        }
      }
    }

    // projectiles (pellets, bullets, homing missiles, bananas, comets, watermelons)
    const placement = ctx.placement || {};
    this.projectiles.update(dt, {
      planets: this.planets,
      powerups: this.powerups,
      ships: this.ships,
      roomMap: placement.roomMap || null,
      floorY: placement.floorY !== undefined ? placement.floorY : 0,
      onHitPlanet: (proj, planet, hitPoint) => {
        if (proj.kind === 'waterdrop') {
          // Power Spray: water washes the planet's texture clean — never damages it.
          this.cleanPlanet(planet, hitPoint, proj.cleanAmount ?? POWER_SPRAY_CLEAN_PER_HIT);
          return;
        }
        if (proj.kind === 'paint') {
          // Airbrush: paints the planet purple — never damages or destroys it.
          this.paintPlanet(planet, hitPoint, proj.paintAmount ?? AIRBRUSH_PAINT_PER_HIT);
          return;
        }
        if (proj.kind === 'watermelon') {
          // Watermelon: one-shot kill on any planet (full 3 damage). The melon
          // itself bursts into Voronoi chunks in onWatermelonSplat below.
          const l = Math.hypot(proj.vx, proj.vy, proj.vz) || 1;
          const destroyed = this.damagePlanet(planet, PLANET_HP, hitPoint, [proj.vx / l, proj.vy / l, proj.vz / l], {
            fireballSize: 1.25,
            power: 1.3,
          });
          if (destroyed && this.audio) this.audio.explode(hitPoint);
          return;
        }
        if (proj.kind === 'comet') {
          // Comet weapon: one-shot kill on any planet (full 3 damage). The
          // projectile is consumed on impact inside ProjectileSystem.
          const l = Math.hypot(proj.vx, proj.vy, proj.vz) || 1;
          const destroyed = this.damagePlanet(planet, PLANET_HP, hitPoint, [proj.vx / l, proj.vy / l, proj.vz / l], {
            fireballSize: 1.3,
            power: 1.35,
          });
          if (destroyed && this.audio) this.audio.explode(hitPoint);
          if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
            this.effects.spawnColorBurst(hitPoint, proj.color || [0.62, 0.86, 1.0], 22, this.rng);
          }
          return;
        }
        if (proj.kind === 'banana') {
          // Banana: one-hit kill on any planet (3 damage = full HP). The
          // projectile bounces on toward the next target (or is deleted after
          // its 3rd bounce) inside ProjectileSystem.updateBananas.
          const l = Math.hypot(proj.vx, proj.vy, proj.vz) || 1;
          const destroyed = this.damagePlanet(planet, PLANET_HP, hitPoint, [proj.vx / l, proj.vy / l, proj.vz / l], {
            fireballSize: 1.15,
            power: 1.25,
          });
          if (destroyed && this.audio) this.audio.explode(hitPoint);
          return;
        }
        if (proj.kind === 'flame') {
          // Flamethrower: sets the planet on fire instead of damaging it; it
          // explodes 2 s later (additional flame hits do not reset the timer).
          const l = Math.hypot(proj.vx, proj.vy, proj.vz) || 1;
          this.ignitePlanet(planet, hitPoint, [proj.vx / l, proj.vy / l, proj.vz / l]);
          return;
        }
        const dir =
          proj.kind === 'missile'
            ? [proj.dx, proj.dy, proj.dz]
            : (() => {
                const l = Math.hypot(proj.vx, proj.vy, proj.vz) || 1;
                return [proj.vx / l, proj.vy / l, proj.vz / l];
              })();
        const dmg = proj.kind === 'missile' ? MISSILE_DAMAGE : proj.damage ?? 1;
        const destroyed = this.damagePlanet(planet, dmg, hitPoint, dir, {
          fireballSize: proj.kind === 'missile' ? 1.2 : undefined,
          power: proj.kind === 'missile' ? 1.2 : 1.0,
        });
        if (destroyed && this.audio) this.audio.explode(hitPoint);
        if (proj.kind === 'missile' && this.smoke) {
          // a few extra puffs where the missile detonates
          for (let i = 0; i < 3; i++) {
            this.smoke.spawn(hitPoint[0] + this.rng.range(-0.06, 0.06), hitPoint[1] + this.rng.range(-0.06, 0.06), hitPoint[2] + this.rng.range(-0.06, 0.06), { size: 0.13 * MISSILE_TRAIL_SCALE, sizeEnd: 0.38 * MISSILE_TRAIL_SCALE, alpha: 0.42, life: 1.6 });
          }
        }
      },
      onHitPowerup: (proj, powerup, hitPoint) => {
        this.collectPowerup(powerup, hitPoint);
      },
      onHitShip: (proj, ship, hitPoint) => {
        if (proj.kind === 'waterdrop') {
          // Power Spray: water washes the spaceship's rust clean — never damages it.
          this.cleanShip(ship, hitPoint, proj.cleanAmount ?? POWER_SPRAY_CLEAN_PER_HIT);
          return;
        }
        if (proj.kind === 'paint') {
          // Airbrush: paints the spaceship purple — never damages or destroys it.
          this.paintShip(ship, hitPoint, proj.paintAmount ?? AIRBRUSH_PAINT_PER_HIT);
          return;
        }
        if (proj.kind === 'watermelon') {
          // Watermelon: one-shot spaceship kill (+150, blocky debris). The
          // melon itself bursts into Voronoi chunks via onWatermelonSplat.
          const l = Math.hypot(proj.vx, proj.vy, proj.vz) || 1;
          this.destroyShip(ship, hitPoint, [proj.vx / l, proj.vy / l, proj.vz / l], { power: 1.3 });
          return;
        }
        if (proj.kind === 'comet') {
          // Comet weapon: one-shot spaceship kill (+150, blocky debris);
          // destroyShip plays the explosion sound.
          const l = Math.hypot(proj.vx, proj.vy, proj.vz) || 1;
          this.destroyShip(ship, hitPoint, [proj.vx / l, proj.vy / l, proj.vz / l], { power: 1.35 });
          if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
            this.effects.spawnColorBurst(hitPoint, proj.color || [0.62, 0.86, 1.0], 22, this.rng);
          }
          return;
        }
        if (proj.kind === 'banana') {
          // Banana: one-hit spaceship kill (+150, blocky debris); destroyShip
          // plays the explosion sound. Projectile bounces onward as usual.
          const l = Math.hypot(proj.vx, proj.vy, proj.vz) || 1;
          this.destroyShip(ship, hitPoint, [proj.vx / l, proj.vy / l, proj.vz / l], { power: 1.25 });
          return;
        }
        if (proj.kind === 'flame') {
          // Flamethrower: sets the spaceship on fire; it explodes 2 s later.
          const l = Math.hypot(proj.vx, proj.vy, proj.vz) || 1;
          this.igniteShip(ship, hitPoint, [proj.vx / l, proj.vy / l, proj.vz / l]);
          return;
        }
        const l = Math.hypot(proj.vx, proj.vy, proj.vz) || 1;
        const isMissile = proj.kind === 'missile';
        this.destroyShip(
          ship,
          hitPoint,
          [proj.vx / l, proj.vy / l, proj.vz / l],
          isMissile ? { power: 1.2 } : {}
        );
        if (isMissile && this.smoke) {
          // a few extra puffs where the missile detonates on the hull
          for (let i = 0; i < 3; i++) {
            this.smoke.spawn(
              hitPoint[0] + this.rng.range(-0.06, 0.06),
              hitPoint[1] + this.rng.range(-0.06, 0.06),
              hitPoint[2] + this.rng.range(-0.06, 0.06),
              { size: 0.13 * MISSILE_TRAIL_SCALE, sizeEnd: 0.38 * MISSILE_TRAIL_SCALE, alpha: 0.42, life: 1.6 }
            );
          }
        }
      },
      // Watermelon impact: the melon bursts into Voronoi chunks (same fracture
      // library + rigid-body debris physics as planets) with a real watermelon
      // bursting sound and red/green juice bursts.
      onWatermelonSplat: (w, hitPoint, dir) => {
        this.shatterWatermelon(w, hitPoint, dir);
      },
      // Basketball / Dumpling bounce (floor / planet / ship): rubbery or
      // doughy bounce sound only. They never damage, destroy or score anything.
      onBasketballBounce: (ball, kind, target, impactSpeed) => {
        if (!this.audio) return;
        const bp = ball && Number.isFinite(ball.x) ? [ball.x, ball.y, ball.z]
          : (target && Number.isFinite(target.x) ? [target.x, target.y, target.z] : null);
        if (ball && ball.kind === 'dumpling') {
          if (typeof this.audio.dumplingBounce === 'function') this.audio.dumplingBounce(kind, impactSpeed, bp);
          else if (typeof this.audio.basketball === 'function') this.audio.basketball(kind, impactSpeed, bp);
          else if (typeof this.audio.hit === 'function') this.audio.hit(bp);
        } else if (typeof this.audio.basketball === 'function') {
          this.audio.basketball(kind, impactSpeed, bp);
        } else if (typeof this.audio.hit === 'function') {
          this.audio.hit(bp);
        }
      },
      // Mushroom hits a planet: stick to the surface and grow a colony of red
      // toadstools spreading outward all around the planet from the hit point.
      onMushroomHitPlanet: (m, planet, hitPoint, dir) => {
        this.plantMushroom(planet, hitPoint, dir);
    if (this.audio && typeof this.audio.mushroom === 'function') this.audio.mushroom('pop', hitPoint);
      },
      // Mushroom splats harmlessly on a spaceship / floor / timeout / expiry.
      onMushroomSplat: (m, pos) => {
        if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
          this.effects.spawnColorBurst(pos, MUSHROOM_SPORE_COLOR, 10, this.rng);
          this.effects.spawnColorBurst(pos, MUSHROOM_SPOT_COLOR, 6, this.rng);
        }
      },
      // Cupid arrow hit a planet: it falls in love with its nearest neighbour,
      // drifts slowly alongside it until almost touching, and hearts float up
      // over both planets. Harmless — no damage.
      onCupidHitPlanet: (arrow, planet, hitPoint, dir) => {
        this.cupidStrike(planet, hitPoint, dir);
      },
      // Cupid arrow hit a ship, the floor or expired: harmless little heart puff.
      onCupidSplat: (arrow, pos) => {
        this.spawnHeartPuff(pos, CUPID_SPLAT_HEARTS);
      },
      // Returning boomerang hit a planet or spaceship (at most once per target
      // per throw; the boomerang keeps looping back toward the player).
      onBoomerangHit: (boomerang, target, kind, hitPoint, dir) => {
        if (kind === 'planet') {
          // damagePlanet() plays the impact tick itself; add the explosion on a kill
          const destroyed = this.damagePlanet(target, BOOMERANG_DAMAGE, hitPoint, dir);
          if (destroyed && this.audio) this.audio.explode(hitPoint);
        } else if (kind === 'ship') {
          // destroyShip plays its own explosion sound + blocky debris
          this.destroyShip(target, hitPoint, dir, { power: 1.05 });
        }
      },
      // Boomerang finished its loop and came back to the thrower: caught.
      onBoomerangCatch: (boomerang, pos) => {
        if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
          this.effects.spawnColorBurst(pos, BOOMERANG_COLOR, 10, this.rng);
        }
        if (this.audio && typeof this.audio.boomerangCatch === 'function') this.audio.boomerangCatch(pos);
      },
      // Boomerang hit the real floor: harmless wooden clatter, flight over.
      onBoomerangSplat: (boomerang, pos, kind) => {
      if (this.audio && typeof this.audio.hit === 'function') this.audio.hit(pos);
    },
      // Roodooken fireball hit a planet: deal 1 damage and shove it 50 cm away
      // from the player. A full-HP planet (3 HP) explodes on the third hit.
      onRoodookenHitPlanet: (a, planet, hitPoint, dir) => {
        const destroyed = this.damagePlanet(planet, ROODOUKEN_DAMAGE, hitPoint, dir, {
          fireballSize: 1.2,
          power: 1.15,
        });
        if (!destroyed) this.pushPlanetFromPlayer(planet, [a.ox, a.oy, a.oz], dir);
        if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
          this.effects.spawnColorBurst(hitPoint, ROODOUKEN_COLOR, 24, this.rng);
          this.effects.spawnColorBurst(hitPoint, [1.0, 1.0, 1.0], 12, this.rng);
        }
        if (this.audio) {
          if (typeof this.audio.roodookenHit === 'function') this.audio.roodookenHit(hitPoint);
        if (destroyed && typeof this.audio.explode === 'function') this.audio.explode(hitPoint);
        }
      },
      // Roodooken splashed harmlessly on a spaceship / the floor / timeout.
      onRoodookenSplat: (a, pos, hitKind) => {
      if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
        this.effects.spawnColorBurst(pos, ROODOUKEN_COLOR, 10, this.rng);
      }
      if (this.audio && typeof this.audio.hit === 'function') this.audio.hit(pos);
    },
      // "Come Over Here" spear-chain grabbed a planet or spaceship: freeze it
      // (overriding knockback/love/pushes) and play a chain clank.
      onComeOverHereGrab: (spear, target, targetKind, hitPoint) => {
        if (targetKind === 'planet') {
          target.vx = 0;
          target.vy = 0;
          target.vz = 0;
          target.cupid = null; // chain yank overrides Cupid's slow drift
          if (target.roodookenPushes) target.roodookenPushes.length = 0;
        }
        if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
          this.effects.spawnColorBurst(hitPoint, COMEOVERHERE_COLOR, 14, this.rng);
        }
        if (this.audio && typeof this.audio.comeoverhereGrab === 'function') this.audio.comeoverhereGrab(hitPoint);
      },
      // Reeled all the way to the player: the grabbed planet / spaceship explodes.
      onComeOverHereImpact: (spear, target, targetKind) => {
        const pos = [target.x, target.y, target.z];
        const dir = [spear.dx, spear.dy, spear.dz];
        if (targetKind === 'planet') {
          if (this.planets.includes(target)) {
            this.destroyPlanet(target, pos, dir, { fireballSize: 1.35, power: 1.3 });
        if (this.audio) this.audio.explode(pos);
          }
        } else if (targetKind === 'ship') {
          // destroyShip plays its own explosion sound + blocky debris
          if (this.ships.includes(target)) this.destroyShip(target, pos, dir, { power: 1.3 });
        }
      },
      // Missed completely: chain snapped back with a little metallic tick.
      onComeOverHereMiss: (spear) => {
        if (this.audio && typeof this.audio.hit === 'function') this.audio.hit();
      },
      // Rift-bolt hit a planet or spaceship: tear open a black-and-purple rift
      // there and start sucking the target into it (no explosion).
      onRiftBoltHit: (bolt, target, targetKind, hitPoint) => {
        this.openRiftAt(hitPoint, target, targetKind, bolt);
      },
      // Rift-bolt reached max range or hit the floor without a target: it still
      // blows a hole in the fabric of space at that point.
      onRiftBoltOpen: (bolt, pos) => {
        this.openRiftAt(pos, null, null, bolt);
      },
      // Spin vortex bolt hit a planet or spaceship: start spinning it faster
      // and faster while it flattens into a disc, then pop into particles.
      onSpinBoltHit: (bolt, target, targetKind) => {
        this.startSpin(target, targetKind, bolt);
      },
      // Glitch dart hit a planet: turn it 90° on a random axis (X, Y or Z) and
      // switch on its glitching video filter.
      onGlitchBoltHit: (bolt, planet, hitPoint) => {
        this.glitchPlanet(planet, bolt);
      },
      // Beer bottle collided with a planet, spaceship or the real floor:
      // explode into glass shards + a burst of beer/foam particles.
      onBeerShatter: (bottle, hitPoint, hitKind, normal, target, dir) => {
        this.spawnBeerShatter(hitPoint, normal, dir);
        if (this.audio) {
          if (typeof this.audio.beerShatter === 'function') this.audio.beerShatter(hitKind, hitPoint);
        else if (typeof this.audio.explode === 'function') this.audio.explode(hitPoint);
        }
        if (hitKind === 'planet' && target) {
          const d = dir || [bottle.dx, bottle.dy, bottle.dz];
          const destroyed = this.damagePlanet(target, BEER_DAMAGE, hitPoint, d);
          if (destroyed && this.audio) this.audio.explode(hitPoint);
        } else if (hitKind === 'ship' && target) {
          // destroyShip() plays its own explosion sound + blocky debris
          this.destroyShip(target, hitPoint, dir || [bottle.dx, bottle.dy, bottle.dz], { power: 1.15 });
        }
      },
      // Sticky bomb 3 s fuse expired: 2x explosion + chain fragments.
      onStickyExplode: (sticky, target, pos) => {
        this.explodeStickyTarget(target, pos, sticky.dir || [0, 1, 0]);
      },
      // A sticky-bomb fragment collided with a nearby planet/spaceship:
      // trigger a chained 2x explosion (which launches its own fragments).
      onStickyShardHit: (shard, target, hitPoint) => {
        const l = Math.hypot(shard.vx, shard.vy, shard.vz) || 1;
        this.explodeStickyTarget(target, hitPoint, [shard.vx / l, shard.vy / l, shard.vz / l]);
      },
      // Banana ricochet: "boing" sound + golden sparkle burst on every bounce
      // (including the 3rd/final bounce, right before the banana is deleted).
      onBananaBounce: (b, target, hitPoint, bounceCount) => {
        if (this.audio) {
          if (typeof this.audio.boing === 'function') this.audio.boing(bounceCount, hitPoint);
        else if (typeof this.audio.hit === 'function') this.audio.hit(hitPoint);
        }
        if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
          this.effects.spawnColorBurst(hitPoint, [1.0, 0.93, 0.3], 12 + bounceCount * 2, this.rng);
        }
      },
      onBananaExpire: (b, pos) => {
        if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
          this.effects.spawnColorBurst(pos, [1.0, 0.95, 0.45], 8, this.rng);
        }
      },
      onMissileExpire: (m, pos) => {
        if (this.explosions) this.explosions.spawn(pos, { size: 0.8, life: 0.7 });
        if (this.effects) {
          this.effects.spawnExplosion(pos, [[1.0, 0.6, 0.25], [1.0, 0.85, 0.5]], this.rng);
        }
        if (this.smoke) {
        for (let i = 0; i < 3; i++) {
          this.smoke.spawn(pos[0] + this.rng.range(-0.05, 0.05), pos[1] + this.rng.range(-0.05, 0.05), pos[2] + this.rng.range(-0.05, 0.05), { size: 0.13 * MISSILE_TRAIL_SCALE, sizeEnd: 0.38 * MISSILE_TRAIL_SCALE, alpha: 0.42, life: 1.6 });
          }
        }
        if (this.audio) this.audio.explode(pos);
      },
      // Star Power Sun collided with a planet: the planet explodes instantly
      // (full PLANET_HP damage in one hit — debris, fireball, +100) while the
      // Sun bursts in its own yellow / green / red colours.
      onSunHitPlanet: (sun, planet, hitPoint, dir) => {
        const destroyed = this.damagePlanet(planet, PLANET_HP, hitPoint, dir, {
          fireballSize: 1.55,
          power: 1.5,
          explosionScale: 1.35,
        });
        if (destroyed && this.audio) this.audio.explode(hitPoint);
        if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
          this.effects.spawnColorBurst(hitPoint, sun.colors, 28, this.rng);
          this.effects.spawnColorBurst(hitPoint, sun.coreColor, 14, this.rng);
        }
      },
      // Star Power Sun collided with a spaceship: instantly explodes (+150).
      onSunHitShip: (sun, ship, hitPoint, dir) => {
        this.destroyShip(ship, hitPoint, dir, { power: 1.35 });
        if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
          this.effects.spawnColorBurst(hitPoint, sun.colors, 26, this.rng);
          this.effects.spawnColorBurst(hitPoint, sun.coreColor, 12, this.rng);
        }
      },
      // A Sun touching a powerup crystal simply collects it.
      onSunHitPowerup: (sun, powerup, hitPoint) => {
        this.collectPowerup(powerup, hitPoint);
      },
      // Unused Sun fizzled at max range or hit the real floor: harmless burst.
      onSunExpire: (sun, pos) => {
        if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
          this.effects.spawnColorBurst(pos, sun.colors, 22, this.rng);
          this.effects.spawnColorBurst(pos, sun.coreColor, 10, this.rng);
        }
      },
      onTrail: (kind, x, y, z) => {
        const rng = this.rng;
        // Continuous smoke trail along the missile's whole path.
        if (this.smoke) {
          this.smoke.spawn(x, y, z, {
            size: rng.range(0.075, 0.105) * MISSILE_TRAIL_SCALE,
            sizeEnd: rng.range(0.28, 0.4) * MISSILE_TRAIL_SCALE,
            life: rng.range(1.4, 2.0),
            alpha: rng.range(0.38, 0.54),
          });
        }
        if (!this.effects) return;
        const life = rng.range(0.25, 0.5);
        this.effects.addParticle({
          x: x + rng.range(-0.02, 0.02),
          y: y + rng.range(-0.02, 0.02),
          z: z + rng.range(-0.02, 0.02),
          vx: rng.range(-0.18, 0.18),
          vy: rng.range(0.0, 0.28),
          vz: rng.range(-0.18, 0.18),
          size: rng.range(0.022, 0.042),
          r: 1.0,
          g: rng.range(0.42, 0.68),
          b: rng.range(0.22, 0.42),
          a: 0.85,
          life,
          maxLife: life,
          drag: 2.0,
          gravity: 0.15,
        });
      },
    });
    // Sinewavenator projectiles leave green circle sprites along their sine-wave paths.
    this.emitSinewavenatorTrails();
    // Roodooken fireballs shed little electric-blue / white energy sparks.
    this.emitRoodookenTrails(dt);
    // Animated fire sprites: every flying flame blob sheds a trail of looping
    // flame billboards, then the pool advances / expires.
    for (const b of this.projectiles.bullets) {
      if (b.kind !== 'flame') continue;
      b.fxTimer = (b.fxTimer ?? 0) - dt;
      if (b.fxTimer <= 0) {
        // 2x sprite density: emit a flame sprite every 0.025 s (was 0.05 s)
        b.fxTimer = 0.025;
        const rng = this.rng;
        // flames are small and faint right at the nozzle and billow up as
        // they travel down-range, so the POV jet never blinds the player
        const flown = Math.max(0, Math.min(1, 1 - b.life / b.maxLife));
        const k = Math.min(1, flown * 2.4);
        const size = rng.range(0.05, 0.08) + 0.055 * k;
        this.flames.spawn(b.x, b.y, b.z, {
          vx: b.vx * 0.16 + rng.range(-0.12, 0.12),
          vy: b.vy * 0.16 + rng.range(0.1, 0.35),
          vz: b.vz * 0.16 + rng.range(-0.12, 0.12),
          size,
          sizeEnd: size * rng.range(1.5, 1.9),
          life: rng.range(0.18, 0.3),
          alpha: (0.34 + 0.42 * k) * rng.range(0.85, 1.15),
          fadeIn: 0.16,
          fadeOut: 0.5,
          drag: 1.8,
          rise: 0.7,
        });
      }
    }
    // Weapon comets shed glowing sparkles along their tails (same comet model
    // as the ambient CometSystem: halo + ribbon trail + sparkles).
    for (const c of this.projectiles.comets) {
      c.sparkleTimer = (c.sparkleTimer || 0) - dt;
      if (c.sparkleTimer <= 0) {
        c.sparkleTimer = 0.03 + this.rng.range(0, 0.02);
        if (this.effects && typeof this.effects.addParticle === 'function') {
          const rng = this.rng;
          const tailLen = c.speed * c.trailLife;
          const back = rng.range(0.02, 0.95) * tailLen;
          const life = 0.3 + rng.range(0, 0.4);
          const white = rng.range(0.35, 0.8);
          this.effects.addParticle({
            x: c.x - c.dx * back + rng.range(-0.035, 0.035),
            y: c.y - c.dy * back + rng.range(-0.035, 0.035),
            z: c.z - c.dz * back + rng.range(-0.035, 0.035),
            vx: c.vx * 0.25 + rng.range(-0.06, 0.06),
            vy: c.vy * 0.25 + rng.range(-0.05, 0.05),
            vz: c.vz * 0.25 + rng.range(-0.06, 0.06),
            size: rng.range(0.014, 0.034) * (0.7 + 0.5 * (1 - back / Math.max(tailLen, 1e-3))),
            r: c.color[0] * (1 - white) + white,
            g: c.color[1] * (1 - white) + white,
            b: c.color[2] * (1 - white) + white,
            a: 0.9,
            life,
            maxLife: life,
            drag: 0.8,
            gravity: 0,
          });
        }
      }
    }
    this.flames.update(dt);
    this.shotBeams = this.projectiles.getBeams();
  }

  // ------------------------------------------------------------------ fire ---

  // Picks the planet OR spaceship closest to the aim ray (highest cosine with
  // the firing direction). Spaceships are valid homing-missile targets too.
  pickHomingTarget(origin, dir) {
    let best = null;
    let bestCos = -Infinity;
    const consider = (t) => {
      const dx = t.x - origin[0];
      const dy = t.y - origin[1];
      const dz = t.z - origin[2];
      const l = Math.hypot(dx, dy, dz) || 1;
      const c = (dx * dir[0] + dy * dir[1] + dz * dir[2]) / l;
      if (c > bestCos) {
        bestCos = c;
        best = t;
      }
    };
    for (const p of this.planets) consider(p);
    for (const s of this.ships) consider(s);
    return best;
  }

  fireBlaster(o, d, p0, sourceId) {
    const hit = this.raycast(o, d);
    const pHit = this.raycastPowerup(o, d);
    const sHit = this.raycastShip(o, d);
    if (pHit && (!hit || pHit.t < hit.t) && (!sHit || pHit.t < sHit.t)) {
      const hp = [o[0] + d[0] * pHit.t, o[1] + d[1] * pHit.t, o[2] + d[2] * pHit.t];
      this.effects.addBeam(p0, hp, [1.0, 0.95, 0.8, 0.95], 0.014, 0.12);
      const type = pHit.powerup.type;
      this.collectPowerup(pHit.powerup, hp);
      if (this.audio) this.audio.shoot();
      return { hit: false, collected: type, sourceId };
    }
    if (sHit && (!hit || sHit.t < hit.t)) {
      const hp = [o[0] + d[0] * sHit.t, o[1] + d[1] * sHit.t, o[2] + d[2] * sHit.t];
      this.effects.addBeam(p0, hp, [0.55, 0.92, 1.0, 1.0], 0.017, 0.14);
      this.effects.addBeam(p0, hp, [1.0, 1.0, 1.0, 0.95], 0.034, 0.09);
      if (this.audio) this.audio.shoot();
      this.destroyShip(sHit.ship, hp, d);
      return { hit: true, destroyed: true, ship: true, hitPoint: hp, t: sHit.t, sourceId };
    }
    if (hit) {
      const planet = hit.planet;
      const hp = [o[0] + d[0] * hit.t, o[1] + d[1] * hit.t, o[2] + d[2] * hit.t];
      this.effects.addBeam(p0, hp, [0.55, 0.92, 1.0, 1.0], 0.017, 0.14);
      this.effects.addBeam(p0, hp, [1.0, 1.0, 1.0, 0.95], 0.034, 0.09);
      // Blaster deals 1 damage: a planet needs 3 hits to be destroyed.
      const destroyed = this.damagePlanet(planet, 1, hp, d);
      if (this.audio) {
        this.audio.shoot();
        if (destroyed) this.audio.explode(hp);
      }
      return { hit: true, destroyed, hp: planet.hp, hitPoint: hp, planet, t: hit.t, sourceId };
    }
    const far = [o[0] + d[0] * 5.0, o[1] + d[1] * 5.0, o[2] + d[2] * 5.0];
    this.effects.addBeam(p0, far, [0.5, 0.85, 1.0, 0.7], 0.011, 0.12);
    if (this.audio) this.audio.shoot();
    return { hit: false, sourceId };
  }

  fire(ray, sourceId = 'main') {
    const o = ray.origin;
    const d = ray.dir;
    const wtype = this.weapon.type;
    const def = WEAPONS[wtype] || WEAPONS.blaster;
    const p0 = [o[0] + d[0] * 0.03, o[1] + d[1] * 0.03, o[2] + d[2] * 0.03];

    if (wtype === 'blaster') return this.fireBlaster(o, d, p0, sourceId);
    if (wtype === 'shotgun') return this.fireShotgun(o, d, p0, def, sourceId);
    if (wtype === 'supershotgun') return this.fireSuperShotgun(o, d, p0, def, sourceId);
    if (wtype === 'machinegun') return this.fireMachineGun(o, d, p0, def, sourceId);
    if (wtype === 'duallasers') return this.fireDualLasers(o, d, p0, def, sourceId);
    if (wtype === 'quadlaser') return this.fireQuadLaser(o, d, p0, def, sourceId);
    if (wtype === 'sinewavenator') return this.fireSinewavenator(o, d, p0, def, sourceId);
    if (wtype === 'starpower') return this.fireStarPower(o, d, p0, def, sourceId);
    if (wtype === 'fan') return this.fireFan(o, d, p0, def, sourceId);
    if (wtype === 'powerspray') return this.firePowerSpray(o, d, p0, def, sourceId);
    if (wtype === 'homing') return this.fireHoming(o, d, p0, sourceId);
    if (wtype === 'triplemissile') return this.fireTripleMissile(o, d, p0, def, sourceId);
    if (wtype === 'flamethrower') return this.fireFlamethrower(o, d, p0, def, sourceId);
    if (wtype === 'banana') return this.fireBanana(o, d, p0, def, sourceId);
    if (wtype === 'comet') return this.fireComet(o, d, p0, def, sourceId);
    if (wtype === 'watermelon') return this.fireWatermelon(o, d, p0, def, sourceId);
    if (wtype === 'stickybomb') return this.fireStickyBomb(o, d, p0, def, sourceId);
    if (wtype === 'basketball') return this.fireBasketball(o, d, p0, def, sourceId);
    if (wtype === 'airbrush') return this.fireAirbrush(o, d, p0, def, sourceId);
    if (wtype === 'imploder') return this.fireImploder(o, d, p0, def, sourceId);
    if (wtype === 'mushroom') return this.fireMushroom(o, d, p0, def, sourceId);
    if (wtype === 'lightning') return this.fireLightning(o, d, p0, def, sourceId);
    if (wtype === 'fart') return this.fireFart(o, d, p0, def, sourceId);
    if (wtype === 'beer') return this.fireBeerBottle(o, d, p0, def, sourceId);
    if (wtype === 'proteinbar') return this.fireProteinBar(o, d, p0, def, sourceId);
    if (wtype === 'cupid') return this.fireCupidArrow(o, d, p0, def, sourceId);
    if (wtype === 'boomerang') return this.fireBoomerang(o, d, p0, def, sourceId);
    if (wtype === 'flood') return this.fireFlood(o, d, p0, def, sourceId);
    if (wtype === 'snow') return this.fireSnow(o, d, p0, def, sourceId);
    if (wtype === 'rain') return this.fireRain(o, d, p0, def, sourceId);
    if (wtype === 'kitty') return this.fireKitty(o, d, p0, def, sourceId);
    if (wtype === 'roodooken') return this.fireRoodooken(o, d, p0, def, sourceId);
    if (wtype === 'comeoverhere') return this.fireComeOverHere(o, d, p0, def, sourceId);
    if (wtype === 'wind') return this.fireWind(o, d, p0, def, sourceId);
    if (wtype === 'rift') return this.fireRift(o, d, p0, def, sourceId);
    if (wtype === 'spin') return this.fireSpin(o, d, p0, def, sourceId);
    if (wtype === 'dance') return this.fireDance(o, d, p0, def, sourceId);
    if (wtype === 'ascension') return this.fireAscension(o, d, p0, def, sourceId);
    if (wtype === 'sakura') return this.fireSakura(o, d, p0, def, sourceId);
    if (wtype === 'disco') return this.fireDisco(o, d, p0, def, sourceId);
    if (wtype === 'glitch') return this.fireGlitch(o, d, p0, def, sourceId);
    if (wtype === 'misterfreeze') return this.fireMisterFreeze(o, d, p0, def, sourceId);
    if (wtype === 'buzzswarm') return this.fireBuzzSwarm(o, d, p0, def, sourceId);
    if (wtype === 'roboto') return this.fireRoboto(o, d, p0, def, sourceId);
    if (wtype === 'cubeworld') return this.fireCubeWorld(o, d, p0, def, sourceId);
    if (wtype === 'abundance') return this.fireAbundance(o, d, p0, def, sourceId);
    if (wtype === 'ooocolors') return this.fireOooColors(o, d, p0, def, sourceId);
    if (wtype === 'slowmotion') return this.fireSlowMotion(o, d, p0, def, sourceId);
    if (wtype === 'charlie') return this.fireCharlie(o, d, p0, def, sourceId);
    if (wtype === 'dumpling') return this.fireDumpling(o, d, p0, def, sourceId);
    if (wtype === 'nuke') return this.fireNuke(o, d, p0, def, sourceId);
    if (wtype === 'annihilator') return this.fireAnnihilator(o, d, p0, sourceId);
    if (EXTENDED_SET.has(wtype)) return fireExtended(this, wtype, o, d, p0, def, sourceId);
    return this.fireBlaster(o, d, p0, sourceId);
  }

  fireShotgun(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const [rx, ry, rz, ux, uy, uz] = basisFromDir(d);
    const muzzle = [o[0] + d[0] * 0.06, o[1] + d[1] * 0.06, o[2] + d[2] * 0.06];
    for (let i = 0; i < def.pellets; i++) {
      const a = rng.range(0, Math.PI * 2);
      const rad = Math.sqrt(rng.next()) * def.spread;
      const cx = Math.cos(a) * rad;
      const sy = Math.sin(a) * rad;
      let bx = d[0] + rx * cx + ux * sy;
      let by = d[1] + ry * cx + uy * sy;
      let bz = d[2] + rz * cx + uz * sy;
      const bl = Math.hypot(bx, by, bz) || 1;
      bx /= bl;
      by /= bl;
      bz /= bl;
      const speed = def.speed * rng.range(0.86, 1.14);
      this.projectiles.spawnBullet(muzzle[0], muzzle[1], muzzle[2], [bx, by, bz], speed, {
        kind: 'pellet',
        life: def.life * rng.range(0.9, 1.1),
        radius: 0.03,
        color: [1.0, 0.68, 0.28],
        tracer: 0.42,
        width: 0.016,
      });
    }
    if (this.effects) this.effects.spawnDust(muzzle, [def.color, [1.0, 0.9, 0.6]], 0.9, rng);
    // Realistic shotgun blast sample (falls back to the generic shoot sound).
    if (this.audio) {
      if (typeof this.audio.shotgun === 'function') this.audio.shotgun();
      else this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'shotgun', pellets: def.pellets, sourceId };
  }

  // Super Shotgun: just like the regular Shotgun (same 7-pellet cone, spread,
  // speed, life and cadence) except ONE trigger pull (one ammo) fires FOUR
  // complete shotgun shots at once — 4 × 7 = 28 pellets, each with its own
  // independent random spread inside the same 0.115 rad half-angle cone.
  fireSuperShotgun(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const [rx, ry, rz, ux, uy, uz] = basisFromDir(d);
    const muzzle = [o[0] + d[0] * 0.06, o[1] + d[1] * 0.06, o[2] + d[2] * 0.06];
    let totalPellets = 0;
    for (let shot = 0; shot < def.shots; shot++) {
      for (let i = 0; i < def.pellets; i++) {
        const a = rng.range(0, Math.PI * 2);
        const rad = Math.sqrt(rng.next()) * def.spread;
        const cx = Math.cos(a) * rad;
        const sy = Math.sin(a) * rad;
        let bx = d[0] + rx * cx + ux * sy;
        let by = d[1] + ry * cx + uy * sy;
        let bz = d[2] + rz * cx + uz * sy;
        const bl = Math.hypot(bx, by, bz) || 1;
        bx /= bl;
        by /= bl;
        bz /= bl;
        const speed = def.speed * rng.range(0.86, 1.14);
        this.projectiles.spawnBullet(muzzle[0], muzzle[1], muzzle[2], [bx, by, bz], speed, {
          kind: 'pellet',
          life: def.life * rng.range(0.9, 1.1),
          radius: 0.03,
          color: [1.0, 0.68, 0.28],
          tracer: 0.42,
          width: 0.016,
        });
        totalPellets++;
      }
    }
    if (this.effects) {
      for (let shot = 0; shot < def.shots; shot++) this.effects.spawnDust(muzzle, [def.color, [1.0, 0.9, 0.6]], 0.9, rng);
    }
    // Four blended shotgun blasts (falls back to one shotgun blast, then shoot).
    if (this.audio) {
      if (typeof this.audio.superShotgun === 'function') this.audio.superShotgun();
      else if (typeof this.audio.shotgun === 'function') this.audio.shotgun();
      else this.audio.shoot();
    }
    this.consumeAmmo();
    return {
      fired: true,
      weapon: 'supershotgun',
      shots: def.shots,
      pellets: def.pellets,
      totalPellets,
      sourceId,
    };
  }

  fireMachineGun(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const [rx, ry, rz, ux, uy, uz] = basisFromDir(d);
    const muzzle = [o[0] + d[0] * 0.06, o[1] + d[1] * 0.06, o[2] + d[2] * 0.06];
    const a = rng.range(0, Math.PI * 2);
    const rad = Math.sqrt(rng.next()) * def.spread;
    const cx = Math.cos(a) * rad;
    const sy = Math.sin(a) * rad;
    let bx = d[0] + rx * cx + ux * sy;
    let by = d[1] + ry * cx + uy * sy;
    let bz = d[2] + rz * cx + uz * sy;
    const bl = Math.hypot(bx, by, bz) || 1;
    bx /= bl;
    by /= bl;
    bz /= bl;
    this.projectiles.spawnBullet(muzzle[0], muzzle[1], muzzle[2], [bx, by, bz], def.speed * rng.range(0.95, 1.05), {
      kind: 'bullet',
      life: def.life,
      radius: 0.022,
      color: [0.72, 1.0, 0.42],
      tracer: 0.75,
      width: 0.018,
    });
    if (this.effects) this.effects.spawnDust(muzzle, [def.color], 0.45, rng);
    // Realistic minigun round sample (falls back to the generic shoot sound).
    if (this.audio) {
      if (typeof this.audio.minigun === 'function') this.audio.minigun();
      else this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'machinegun', sourceId };
  }

  // Dual Lasers: a laser machine gun that fires TWO parallel laser bolts at
  // the same time, exactly 12 cm apart (±6 cm left/right of the aim line along
  // the aim's right vector). Both bolts use the identical aim direction and
  // speed (no spread) and each deals 1 damage; one trigger pull consumes one
  // of the crystal's 100 ammo (so 100 trigger pulls = 200 bolts).
  fireDualLasers(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const [rx, ry, rz] = basisFromDir(d);
    const center = [
      o[0] + d[0] * DUAL_LASERS_MUZZLE_FORWARD,
      o[1] + d[1] * DUAL_LASERS_MUZZLE_FORWARD,
      o[2] + d[2] * DUAL_LASERS_MUZZLE_FORWARD,
    ];
    const muzzles = dualLaserMuzzles(center, [rx, ry, rz], def.spacing);
    const boltColor = [def.color[0], def.color[1], def.color[2]];
    for (const m of muzzles) {
      this.projectiles.spawnBullet(m[0], m[1], m[2], d, def.speed, {
        kind: 'laser',
        life: def.life,
        radius: DUAL_LASERS_RADIUS,
        color: boltColor,
        tracer: DUAL_LASERS_TRACER,
        width: DUAL_LASERS_WIDTH,
      });
    }
    if (this.effects) {
      for (const m of muzzles) this.effects.spawnDust(m, [def.color], 0.45, rng);
    }
    // Synthesized twin laser "pew" (falls back to the generic shoot sound).
    if (this.audio) {
      if (typeof this.audio.dualLasers === 'function') this.audio.dualLasers();
      else this.audio.shoot();
    }
    this.consumeAmmo();
    return {
      fired: true,
      weapon: 'duallasers',
      bolts: muzzles.length,
      spacing: DUAL_LASERS_HALF_SPACING * 2,
      sourceId,
    };
  }

  // Quad Laser: a laser machine gun that fires FOUR parallel purple-white
  // laser bolts at the same time, at the four corners of a 15 cm × 15 cm square
  // centred on the aim line (±7.5 cm along the aim's right and up axes). All
  // four bolts use the identical aim direction and speed (no spread) and each
  // deals 1 damage; one trigger pull consumes one of the crystal's 100 ammo
  // (so 100 trigger pulls = 400 bolts).
  fireQuadLaser(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const [rx, ry, rz, ux, uy, uz] = basisFromDir(d);
    const center = [
      o[0] + d[0] * QUAD_LASER_MUZZLE_FORWARD,
      o[1] + d[1] * QUAD_LASER_MUZZLE_FORWARD,
      o[2] + d[2] * QUAD_LASER_MUZZLE_FORWARD,
    ];
    const muzzles = quadLaserMuzzles(center, [rx, ry, rz], [ux, uy, uz], def.spacing);
    const boltColor = [QUAD_LASER_BOLT_COLOR[0], QUAD_LASER_BOLT_COLOR[1], QUAD_LASER_BOLT_COLOR[2]];
    for (const m of muzzles) {
      this.projectiles.spawnBullet(m[0], m[1], m[2], d, def.speed, {
        kind: 'quadlaser',
        life: def.life,
        radius: QUAD_LASER_RADIUS,
        color: boltColor,
        tracer: QUAD_LASER_TRACER,
        width: QUAD_LASER_WIDTH,
      });
    }
    if (this.effects) {
      for (const m of muzzles) this.effects.spawnDust(m, [def.color, QUAD_LASER_BOLT_COLOR], 0.45, rng);
    }
    // Synthesized 4-barrel laser chord (falls back to the generic shoot sound).
    if (this.audio) {
      if (typeof this.audio.quadLaser === 'function') this.audio.quadLaser();
      else this.audio.shoot();
    }
    this.consumeAmmo();
    return {
      fired: true,
      weapon: 'quadlaser',
      bolts: muzzles.length,
      spacing: QUAD_LASER_HALF_SPACING * 2,
      sourceId,
    };
  }

  // Sinewavenator: fires a green projectile from 0.34 m ahead of the player.
  // It travels forward at def.speed while weaving laterally along the aim
  // basis' up vector in a sine wave (def.amplitude, def.wavelength), dropping
  // green circle sprites along the curve (emitSinewavenatorTrails). Successive
  // shots alternate phase by π so they weave opposite ways (crest-first vs
  // trough-first). One trigger pull consumes one of the 12 ammo.
  fireSinewavenator(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const [rx, ry, rz, ux, uy, uz] = basisFromDir(d);
    const center = [
      o[0] + d[0] * SINEWAVENATOR_MUZZLE_FORWARD,
      o[1] + d[1] * SINEWAVENATOR_MUZZLE_FORWARD,
      o[2] + d[2] * SINEWAVENATOR_MUZZLE_FORWARD,
    ];
    const phase = this.sineWavePhase || 0;
    this.sineWavePhase = (phase + Math.PI) % (Math.PI * 2);
    // Shift the weaving plane sideways by SINEWAVENATOR_SIDE_OFFSET along the
    // aim's right axis so the sine curve sweeps in from the side (instead of
    // collapsing into a straight end-on line from the player's viewpoint).
    const waveOrigin = [
      center[0] + rx * SINEWAVENATOR_SIDE_OFFSET,
      center[1] + ry * SINEWAVENATOR_SIDE_OFFSET,
      center[2] + rz * SINEWAVENATOR_SIDE_OFFSET,
    ];
    const bullet = this.projectiles.spawnSinewavenator(waveOrigin[0], waveOrigin[1], waveOrigin[2], d, [ux, uy, uz], {
      speed: def.speed,
      life: def.life,
      amplitude: def.amplitude,
      wavelength: def.wavelength,
      phase,
      radius: def.radius,
      damage: def.damage,
      color: SINEWAVENATOR_CIRCLE_COLOR,
    });
    if (this.effects) {
      this.effects.spawnDust(center, [def.color, SINEWAVENATOR_CIRCLE_COLOR], 0.5, rng);
      if (typeof this.effects.addParticle === 'function') {
        // Green circle sprite at the wave's head.
        this.effects.addParticle({
          x: bullet.x, y: bullet.y, z: bullet.z, vx: 0, vy: 0, vz: 0,
          size: SINEWAVENATOR_HEAD_SIZE,
          r: Math.min(1, SINEWAVENATOR_CIRCLE_COLOR[0] + 0.15),
          g: Math.min(1, SINEWAVENATOR_CIRCLE_COLOR[1] + 0.05),
          b: Math.min(1, SINEWAVENATOR_CIRCLE_COLOR[2] + 0.15),
          a: 1.25, life: 0.1, maxLife: 0.1, drag: 0, gravity: 0,
        });
      }
    }
    // Synthesized wobbling sine sweep (falls back to the generic shoot sound).
    if (this.audio) {
      if (typeof this.audio.sinewavenator === 'function') this.audio.sinewavenator();
      else this.audio.shoot();
    }
    this.consumeAmmo();
    return {
      fired: true,
      weapon: 'sinewavenator',
      phase,
      amplitude: def.amplitude,
      wavelength: def.wavelength,
      speed: def.speed,
      sideOffset: SINEWAVENATOR_SIDE_OFFSET,
      sourceId,
    };
  }

  // Star Power: launches an 80 cm diameter glowing Sun (radius 0.4 m) that
  // sails forward and makes whatever it hits explode instantly. Three Sun types
  // cycle in order with each shot — 0 Yellow Sun, 1 Green Sun, 2 Red Sun — and
  // each fresh crystal (setWeapon/reset) starts back at the Yellow Sun. One
  // trigger pull consumes one of the crystal's 3 ammo.
  fireStarPower(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const typeIndex = ((Math.trunc(this.starPowerSunIndex || 0) % STAR_POWER_SUNS.length) + STAR_POWER_SUNS.length) % STAR_POWER_SUNS.length;
    const sunType = starPowerSunForIndex(typeIndex);
    this.starPowerSunIndex = nextStarPowerSunIndex(typeIndex);
    const center = [
      o[0] + d[0] * STAR_POWER_MUZZLE_FORWARD,
      o[1] + d[1] * STAR_POWER_MUZZLE_FORWARD,
      o[2] + d[2] * STAR_POWER_MUZZLE_FORWARD,
    ];
    const sun = this.projectiles.spawnSun(center[0], center[1], center[2], d, {
      typeIndex,
      speed: def.speed,
      life: def.life,
      radius: def.radius,
      seed: rng.range(0, 10),
      spin: rng.range(0, Math.PI * 2),
    });
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst(center, sunType.glow, 18, rng);
      this.effects.spawnColorBurst(center, sunType.core, 8, rng);
    }
    // Synthesized radiant Sun launch chord, pitched by Sun type (falls back to shoot).
    if (this.audio) {
      if (typeof this.audio.starPower === 'function') this.audio.starPower(typeIndex);
      else this.audio.shoot();
    }
    this.consumeAmmo();
    return {
      fired: true,
      weapon: 'starpower',
      sunType: sunType.id,
      sunName: sunType.name,
      sunTypeIndex: typeIndex,
      sunColor: sunType.color.slice(),
      diameter: def.diameter, // 0.8 m = 80 cm
      radius: def.radius, // 0.4 m
      sourceId,
    };
  }

  // Fan: one wind tick while the trigger is held. Each tick spins the blades a
  // little faster (FAN_SPIN_IDLE → FAN_SPIN_MAX, FAN_SPIN_ACCEL rad/s²) and
  // blows wind out of the fan in a cone: the faster it spins, the stronger the
  // push (fanPushStrength 0.35 → 1.0). Planets, spaceships, powerups, Star
  // Power suns and loose debris inside the cone are pushed back away from the
  // player; wind-streak particles and the fan whir play for feedback.
  fireFan(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const fan = this.fan;
    const dt = def.cooldown;
    fan.spin = fanSpinStep(fan.spin);
    fan.spinNorm = fanSpinNorm(fan.spin);
    fan.pushStrength = fanPushStrength(fan.spin);
    fan.sinceFire = 0;
    fan.ticks = (fan.ticks || 0) + 1;
    fan.windTime = (fan.windTime || 0) + dt;
    const origin = [
      o[0] + d[0] * FAN_MUZZLE_FORWARD,
      o[1] + d[1] * FAN_MUZZLE_FORWARD,
      o[2] + d[2] * FAN_MUZZLE_FORWARD,
    ];
    const pushed = this.pushWithFanWind(origin, d, fan.pushStrength, dt);
    fan.pushed = (fan.pushed || 0) + pushed;

    // Visible wind streaks blowing out from the fan.
    if (this.effects && typeof this.effects.addParticle === 'function') {
      const [rx, ry, rz, ux, uy, uz] = basisFromDir(d);
      for (let k = 0; k < FAN_WIND_STREAK_COUNT; k++) {
        const ox = rng.range(-0.22, 0.22);
        const oy = rng.range(-0.22, 0.22);
        const spreadX = rng.range(-0.9, 0.9) + ox * 0.5;
        const spreadY = rng.range(-0.7, 0.7) + oy * 0.5;
        const speed = rng.range(2.6, 4.4) * (0.65 + 0.6 * fan.pushStrength);
        const life = rng.range(0.18, FAN_WIND_STREAK_LIFE);
        this.effects.addParticle({
          x: origin[0] + rx * ox + ux * oy,
          y: origin[1] + ry * ox + uy * oy,
          z: origin[2] + rz * ox + uz * oy,
          vx: d[0] * speed + rx * spreadX + ux * spreadY,
          vy: d[1] * speed + ry * spreadX + uy * spreadY,
          vz: d[2] * speed + rz * spreadX + uz * spreadY,
          size: rng.range(0.03, 0.06) * (0.7 + 0.5 * fan.pushStrength),
          r: FAN_WIND_STREAK_COLOR[0],
          g: FAN_WIND_STREAK_COLOR[1],
          b: FAN_WIND_STREAK_COLOR[2],
          a: 0.55,
          life,
          maxLife: life,
          drag: 0.9,
          gravity: 0,
        });
      }
    }
    // Synthesized fan whir / wind whoosh that rises in pitch with the spin
    // (falls back to the generic shoot sound).
    if (this.audio) {
      if (typeof this.audio.fan === 'function') this.audio.fan(fan.spinNorm, fan.pushStrength);
      else this.audio.shoot();
    }
    this.consumeAmmo();
    return {
      fired: true,
      weapon: 'fan',
      spin: fan.spin,
      spinNorm: fan.spinNorm,
      strength: fan.pushStrength,
      pushed,
      sourceId,
    };
  }

  // Blows every object inside the fan's forward wind cone back away from the
  // player. Returns how many objects were pushed this tick.
  pushWithFanWind(origin, d, strength, dt) {
    let pushed = 0;
    const cone = (x, y, z) => fanWindHit(origin, d, x, y, z);

    // Planets: add wind acceleration to the existing planet rigid-body physics
    // (they slide back, fall/bounce off the floor and walls, bump each other).
    for (const p of this.planets) {
      if (p.frozen || p.riftSucking || p.spinActive || p.ascending) continue;
      const hit = cone(p.x, p.y, p.z);
      if (!hit) continue;
      const a = FAN_PUSH_ACCEL * strength * hit.falloff * dt;
      p.vx += hit.dir[0] * a;
      p.vy += hit.dir[1] * a;
      p.vz += hit.dir[2] * a;
      p.fanPushed = 1;
      pushed++;
    }

    // Spaceships: accumulate fan-induced velocity; updateFan integrates it into
    // fanOffX/Y/Z which updateShipPosition adds to the ship's flight position.
    for (const s of this.ships) {
      if (s.frozen || s.riftSucking || s.spinActive) continue;
      const hit = cone(s.x, s.y, s.z);
      if (!hit) continue;
      const a = FAN_PUSH_ACCEL * strength * hit.falloff * FAN_SHIP_PUSH_SCALE * dt;
      s.fanVx = (s.fanVx || 0) + hit.dir[0] * a;
      s.fanVy = (s.fanVy || 0) + hit.dir[1] * a;
      s.fanVz = (s.fanVz || 0) + hit.dir[2] * a;
      pushed++;
    }

    // Powerup crystals: light, get blown back with their own fan velocity.
    for (const u of this.powerups) {
      if (u.imploderSucked) continue;
      const hit = cone(u.x, u.y, u.z);
      if (!hit) continue;
      const a = FAN_PUSH_ACCEL * strength * hit.falloff * FAN_POWERUP_PUSH_SCALE * dt;
      u.fanVx = (u.fanVx || 0) + hit.dir[0] * a;
      u.fanVy = (u.fanVy || 0) + hit.dir[1] * a;
      u.fanVz = (u.fanVz || 0) + hit.dir[2] * a;
      pushed++;
    }

    // Star Power suns: shift their wave origin/position directly.
    const suns = this.projectiles && this.projectiles.suns;
    if (suns && suns.length > 0) {
      for (const s of suns) {
        const hit = cone(s.x, s.y, s.z);
        if (!hit) continue;
        const shift = FAN_PUSH_ACCEL * strength * hit.falloff * FAN_SUN_PUSH_FACTOR * dt * FAN_SUN_PUSH_SCALE;
        s.x += hit.dir[0] * shift;
        s.y += hit.dir[1] * shift;
        s.z += hit.dir[2] * shift;
        if (Number.isFinite(s.ox)) {
          s.ox += hit.dir[0] * shift;
          s.oy += hit.dir[1] * shift;
          s.oz += hit.dir[2] * shift;
        }
        pushed++;
      }
    }

    // Loose debris chunks: add wind velocity straight to their rigid-body motion.
    const chunks = this.debris && Array.isArray(this.debris.chunks) ? this.debris.chunks : null;
    if (chunks) {
      for (const c of chunks) {
        if (!c || !Number.isFinite(c.x) || !Number.isFinite(c.vx)) continue;
        const hit = cone(c.x, c.y, c.z);
        if (!hit) continue;
        const a = FAN_PUSH_ACCEL * strength * hit.falloff * FAN_DEBRIS_PUSH_SCALE * dt;
        c.vx += hit.dir[0] * a;
        c.vy += hit.dir[1] * a;
        c.vz += hit.dir[2] * a;
        pushed++;
      }
    }
    return pushed;
  }

  // Per-frame Fan update: show/hide the held fan, ramp the blade raise, decay
  // the spin when the trigger is not held, advance the blade angle and
  // integrate + damp the fan-induced velocities of ships and powerups.
  updateFan(dt) {
    const fan = this.fan;
    fan.held = this.weapon.type === 'fan';
    const target = fan.held ? 1 : 0;
    const step = dt * 5.0;
    fan.raise = fan.raise < target ? Math.min(target, fan.raise + step) : Math.max(target, fan.raise - step);
    fan.sinceFire = (fan.sinceFire ?? 99) + dt;
    if (fan.held) {
      if (fan.sinceFire > FAN_SPIN_DECAY_DELAY) fan.spin = fanSpinDecay(fan.spin, dt, FAN_SPIN_IDLE);
    } else {
      fan.spin = Math.max(0, fan.spin - FAN_SPIN_DECAY * dt);
    }
    fan.spinNorm = fanSpinNorm(fan.spin);
    fan.pushStrength = fanPushStrength(fan.spin);
    fan.angle = ((fan.angle || 0) + fan.spin * dt) % (Math.PI * 2);

    // Spaceships (fanOffX/Y/Z is applied by updateShipPosition).
    for (const s of this.ships) {
      const vx = s.fanVx || 0, vy = s.fanVy || 0, vz = s.fanVz || 0;
      if (vx === 0 && vy === 0 && vz === 0) continue;
      if (s.frozen) {
        s.fanVx = 0; s.fanVy = 0; s.fanVz = 0;
        continue;
      }
      s.fanOffX = (s.fanOffX || 0) + vx * dt;
      s.fanOffY = (s.fanOffY || 0) + vy * dt;
      s.fanOffZ = (s.fanOffZ || 0) + vz * dt;
      const damp = Math.exp(-FAN_OBJECT_DAMP * dt);
      s.fanVx = Math.abs(vx * damp) < 1e-4 ? 0 : vx * damp;
      s.fanVy = Math.abs(vy * damp) < 1e-4 ? 0 : vy * damp;
      s.fanVz = Math.abs(vz * damp) < 1e-4 ? 0 : vz * damp;
    }

    // Powerup crystals: pushed through x/y/z, kept inside the room bounds.
    const fy = Number.isFinite(this.floorY) ? this.floorY : 0;
    for (const u of this.powerups) {
      const vx = u.fanVx || 0, vy = u.fanVy || 0, vz = u.fanVz || 0;
      if (vx === 0 && vy === 0 && vz === 0) continue;
      if (u.imploderSucked) {
        u.fanVx = 0; u.fanVy = 0; u.fanVz = 0;
        continue;
      }
      u.x = clamp(u.x + vx * dt, -2.8, 2.8);
      u.y = clamp(u.y + vy * dt, fy + 0.15, 3.0);
      u.z = clamp(u.z + vz * dt, -4.0, 2.5);
      const damp = Math.exp(-FAN_OBJECT_DAMP * dt);
      u.fanVx = Math.abs(vx * damp) < 1e-4 ? 0 : vx * damp;
      u.fanVy = Math.abs(vy * damp) < 1e-4 ? 0 : vy * damp;
      u.fanVz = Math.abs(vz * damp) < 1e-4 ? 0 : vz * damp;
    }
  }

  // Leaves green circle sprites along every Sinewavenator projectile's sine
  // wave path: evenly spaced trail circles at the exact sine curve points plus
  // a bigger, brighter green circle at the projectile's current head.
  emitSinewavenatorTrails() {
    if (!this.effects || typeof this.effects.addParticle !== 'function') return;
    const col = SINEWAVENATOR_CIRCLE_COLOR;
    for (const b of this.projectiles.bullets) {
      if (b.kind !== 'sinewavenator') continue;
      while (b.trailDist <= b.dist) {
        const p = sinewavenatorPoint(
          [b.ox, b.oy, b.oz],
          [b.dx, b.dy, b.dz],
          [b.ux, b.uy, b.uz],
          b.trailDist,
          b.phase,
          b.amplitude,
          b.wavelength
        );
        this.effects.addParticle({
          x: p[0], y: p[1], z: p[2], vx: 0, vy: 0, vz: 0,
          size: SINEWAVENATOR_TRAIL_SIZE,
          r: col[0], g: col[1], b: col[2], a: 1.1,
          life: SINEWAVENATOR_TRAIL_LIFE, maxLife: SINEWAVENATOR_TRAIL_LIFE,
          drag: 0, gravity: 0,
        });
        b.trailDist += SINEWAVENATOR_TRAIL_SPACING;
        b.trailCount = (b.trailCount || 0) + 1;
      }
      this.effects.addParticle({
        x: b.x, y: b.y, z: b.z, vx: 0, vy: 0, vz: 0,
        size: SINEWAVENATOR_HEAD_SIZE,
        r: Math.min(1, col[0] + 0.15),
        g: Math.min(1, col[1] + 0.05),
        b: Math.min(1, col[2] + 0.15),
        a: 1.25, life: 0.1, maxLife: 0.1, drag: 0, gravity: 0,
      });
    }
  }

  fireHoming(o, d, p0, sourceId) {
    const target = this.pickHomingTarget(o, d);
    const muzzle = [o[0] + d[0] * 0.08, o[1] + d[1] * 0.08, o[2] + d[2] * 0.08];
    this.projectiles.spawnMissile(muzzle[0], muzzle[1], muzzle[2], d, target);
    // Smoke trail begins right at the launcher...
    if (this.smoke) {
      for (let i = 0; i < 2; i++) {
        const k = 0.02 + i * 0.05;
        this.smoke.spawn(o[0] + d[0] * k, o[1] + d[1] * k, o[2] + d[2] * k, {
          size: 0.06 * MISSILE_TRAIL_SCALE,
          sizeEnd: 0.22 * MISSILE_TRAIL_SCALE,
          life: 1.25,
          alpha: 0.42,
        });
      }
    }
    if (this.audio) this.audio.missile();
    this.consumeAmmo();
    return { fired: true, weapon: 'homing', hasTarget: !!target, sourceId };
  }

  // Triple Missile: the exact same homing missile code and behaviour, except
  // each trigger pull spawns THREE homing missiles on a circle in the plane
  // perpendicular to the aim direction — adjacent missiles 15 cm apart
  // (equilateral triangle, circumradius 0.15 / √3 ≈ 8.66 cm). Every missile
  // gets its own launcher smoke, shares the picked homing target and uses the
  // normal homing missile guidance / spiral orbit / exhaust trail.
  fireTripleMissile(o, d, p0, def, sourceId) {
    const target = this.pickHomingTarget(o, d);
    const [rx, ry, rz, bux, buy, buz] = basisFromDir(d);
    // basisFromDir's "up" vector has length |d| (rays are normally unit length);
    // normalise it so the formation circle keeps an exact 15 cm spacing.
    const ul = Math.hypot(bux, buy, buz) || 1;
    const ux = bux / ul, uy = buy / ul, uz = buz / ul;
    const R = TRIPLE_MISSILE_RADIUS;
    const cx = o[0] + d[0] * 0.08;
    const cy = o[1] + d[1] * 0.08;
    const cz = o[2] + d[2] * 0.08;
    const spawned = [];
    for (let k = 0; k < TRIPLE_MISSILE_COUNT; k++) {
      // top, lower-left, lower-right around the aim axis
      const a = Math.PI / 2 + (k * Math.PI * 2) / TRIPLE_MISSILE_COUNT;
      const ca = Math.cos(a) * R;
      const sa = Math.sin(a) * R;
      const mx = cx + ux * ca + rx * sa;
      const my = cy + uy * ca + ry * sa;
      const mz = cz + uz * ca + rz * sa;
      const m = this.projectiles.spawnMissile(mx, my, mz, d, target);
      spawned.push(m);
      // Smoke trail begins right at each missile's tube...
      if (this.smoke) {
        for (let i = 0; i < 2; i++) {
          const t = 0.02 + i * 0.05;
          this.smoke.spawn(mx + d[0] * t, my + d[1] * t, mz + d[2] * t, {
            size: 0.06 * MISSILE_TRAIL_SCALE,
            sizeEnd: 0.22 * MISSILE_TRAIL_SCALE,
            life: 1.25,
            alpha: 0.42,
          });
        }
      }
    }
    if (this.audio) this.audio.missile();
    this.consumeAmmo();
    return {
      fired: true,
      weapon: 'triplemissile',
      hasTarget: !!target,
      missiles: spawned.length,
      sourceId,
    };
  }

  // Flamethrower: sprays short-range flame blobs in a cone. Each blob is a
  // 'flame' projectile (swept collision, exponential drag + upward buoyancy)
  // that ignites planets / spaceships on contact; burning targets explode
  // FLAME_BURN_TIME = 2 s later. A continuous trail of animated fire sprites
  // follows the jet (emitted in update()) and wraps burning targets in flames.
  fireFlamethrower(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const [rx, ry, rz, ux, uy, uz] = basisFromDir(d);
    const muzzle = [o[0] + d[0] * 0.1, o[1] + d[1] * 0.1, o[2] + d[2] * 0.1];
    for (let i = 0; i < def.blobs; i++) {
      const a = rng.range(0, Math.PI * 2);
      const rad = Math.sqrt(rng.next()) * def.spread;
      const cx = Math.cos(a) * rad;
      const sy = Math.sin(a) * rad;
      let bx = d[0] + rx * cx + ux * sy;
      let by = d[1] + ry * cx + uy * sy;
      let bz = d[2] + rz * cx + uz * sy;
      const bl = Math.hypot(bx, by, bz) || 1;
      bx /= bl;
      by /= bl;
      bz /= bl;
      const speed = def.speed * rng.range(0.84, 1.12);
      this.projectiles.spawnBullet(muzzle[0], muzzle[1], muzzle[2], [bx, by, bz], speed, {
        kind: 'flame',
        life: def.life * rng.range(0.86, 1.12),
        radius: def.radius,
        color: [1.0, 0.5, 0.14],
        tracer: 0,
        width: 0,
        drag: def.drag,
        buoyancy: def.buoyancy,
      });
    }
    // small bright flame sprites flickering at the nozzle (2x density: 4 per tick)
    for (let i = 0; i < 4; i++) {
      const size = rng.range(0.05, 0.08);
      this.flames.spawn(muzzle[0], muzzle[1], muzzle[2], {
        vx: d[0] * rng.range(0.8, 1.8) + rng.range(-0.2, 0.2),
        vy: d[1] * rng.range(0.8, 1.8) + rng.range(0.05, 0.3),
        vz: d[2] * rng.range(0.8, 1.8) + rng.range(-0.2, 0.2),
        size,
        sizeEnd: size * rng.range(1.3, 1.7),
        life: rng.range(0.12, 0.2),
        alpha: rng.range(0.42, 0.6),
        drag: 2.0,
        rise: 0.7,
        fadeIn: 0.14,
        fadeOut: 0.5,
      });
    }
    // Synthesized flame roar (legacy audio stubs fall back to shoot()).
    if (this.audio) {
      if (typeof this.audio.flame === 'function') this.audio.flame();
      else this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'flamethrower', sourceId };
  }

  // Banana: thrown spinning projectile (ProjectileSystem 'banana'). One hit
  // destroys a planet or spaceship; on each hit it boings, bounces off and aims
  // directly at the nearest target it hasn't hit yet, and after the 3rd bounce
  // it is deleted.
  fireBanana(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const muzzle = [o[0] + d[0] * 0.12, o[1] + d[1] * 0.12, o[2] + d[2] * 0.12];
    this.projectiles.spawnBanana(muzzle[0], muzzle[1], muzzle[2], d, {
      speed: def.speed,
      maxBounces: def.maxBounces,
      radius: def.radius,
      spinRate: def.spinRate,
      spin: rng.range(0, Math.PI * 2),
      life: 8.0,
    });
    if (this.audio) {
      if (typeof this.audio.banana === 'function') this.audio.banana();
      else this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'banana', sourceId };
  }

  // Comet: launches a glowing cometary projectile with the same visual model
  // as the ambient comets (halo head + sparkling ribbon tail). One shot kills
  // any planet or spaceship it hits; 3 shots per pickup.
  fireComet(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const muzzle = [o[0] + d[0] * 0.14, o[1] + d[1] * 0.14, o[2] + d[2] * 0.14];
    this.projectiles.spawnComet(muzzle[0], muzzle[1], muzzle[2], d, {
      speed: def.speed,
      radius: def.radius,
      color: def.color,
      width: def.trailWidth,
      trailLife: def.trailLife,
      life: def.life,
      seed: rng.range(0, 50),
    });
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst(muzzle, def.color, 10, rng);
    }
    if (this.audio) {
      if (typeof this.audio.comet === 'function') this.audio.comet();
      else this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'comet', sourceId };
  }

  // Watermelon: throws a big spinning melon (twice the banana's radius) that
  // one-shot kills any planet or spaceship and bursts into Voronoi chunks on
  // impact (see shatterWatermelon). 3 per crystal.
  fireWatermelon(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const off = def.radius + 0.05;
    const muzzle = [o[0] + d[0] * off, o[1] + d[1] * off, o[2] + d[2] * off];
    this.projectiles.spawnWatermelon(muzzle[0], muzzle[1], muzzle[2], d, {
      speed: def.speed,
      radius: def.radius,
      spinRate: def.spinRate,
      life: def.life,
      spin: rng.range(0, Math.PI * 2),
      seed: rng.range(0, 100),
      palette: WATERMELON_PALETTE,
      pattern: WATERMELON_PATTERN,
      glow: WATERMELON_GLOW,
    });
    if (this.audio && typeof this.audio.shoot === 'function') this.audio.shoot();
    this.consumeAmmo();
    return { fired: true, weapon: 'watermelon', sourceId };
  }

  // Bursts a thrown watermelon on impact with the exact same Voronoi fracture
  // + rigid-body debris physics as planets (DebrisSystem.shatter): the chunks
  // keep the green stripey rind on outer facets (pattern 14) while the torn
  // faces show red flesh + seeds via interiorColor(). Spawns juicy red/green
  // particle bursts and plays the pre-calculated watermelon-burst sound.
  shatterWatermelon(w, hitPoint, dir) {
    const rng = this.rng;
    const d = dir || [w.dx || 0, w.dy || 0, w.dz || 1];
    const palette = w.palette || WATERMELON_PALETTE;
    if (this.debris) {
      const melon = {
        id: w.id || 0,
        type: WATERMELON_TYPE,
        x: hitPoint[0],
        y: hitPoint[1],
        z: hitPoint[2],
        radius: w.radius || 0.26,
        tiltX: 0.35,
        tiltZ: -0.25,
        spin: w.spin || 0,
        seed: w.seed ?? 17,
        pattern: WATERMELON_PATTERN,
        glow: WATERMELON_GLOW,
        palette,
      };
      this.debris.shatter(melon, d, { bobY: 0, palette, power: 1.05 });
    }
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      // red flesh / juice burst + a smaller green rind-fleck burst
      this.effects.spawnColorBurst(hitPoint, [0.92, 0.16, 0.2], 36, rng);
      this.effects.spawnColorBurst(hitPoint, [0.16, 0.48, 0.2], 10, rng);
    }
    if (this.audio) {
      if (typeof this.audio.watermelon === 'function') this.audio.watermelon(hitPoint);
        else if (typeof this.audio.explode === 'function') this.audio.explode(hitPoint);
    }
  }

  // Sticky Bomb: thrown gadget that sticks to the first planet or spaceship it
  // touches, counts down 3 s, then detonates in a blast TWICE as large as
  // normal. Its glowing fragments collide with nearby objects and explode them
  // too (see explodeStickyTarget / spawnStickyFragments). 3 per crystal.
  fireStickyBomb(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const off = def.radius + 0.05;
    const muzzle = [o[0] + d[0] * off, o[1] + d[1] * off, o[2] + d[2] * off];
    this.projectiles.spawnStickyBomb(muzzle[0], muzzle[1], muzzle[2], d, {
      speed: def.speed,
      radius: def.radius,
      fuse: def.fuse,
      spinRate: def.spinRate,
      spin: rng.range(0, Math.PI * 2),
      life: def.life,
    });
    if (this.audio && typeof this.audio.shoot === 'function') this.audio.shoot();
    this.consumeAmmo();
    return { fired: true, weapon: 'stickybomb', sourceId };
  }

  // Sticky Bomb detonation (also used for chained fragment hits): destroys the
  // target with an explosion TWICE as large as normal (2x fireball size, 2x
  // particle explosion scale, 2x debris blast power) and launches glowing
  // fragments. Fragments are aimed at every remaining planet/spaceship within
  // STICKY_CHAIN_RADIUS; when they collide with one it explodes the same way,
  // spawning its own fragments and continuing the chain reaction.
  explodeStickyTarget(target, hitPoint, dir) {
    if (!target) return false;
    const d = dir || [0, 1, 0];
    const isPlanet = this.planets.indexOf(target) >= 0;
    const isShip = !isPlanet && this.ships.indexOf(target) >= 0;
    if (!isPlanet && !isShip) return false;
    const hp = hitPoint || [target.x, target.y, target.z];
    if (isPlanet) {
      const baseSize = 0.85 + target.radius * 1.4; // normal planet fireball size
      this.destroyPlanet(target, hp, d, {
        fireballSize: baseSize * STICKY_EXPLOSION_SCALE,
        power: STICKY_BLAST_POWER,
        explosionScale: STICKY_EXPLOSION_SCALE,
      });
      if (this.audio) this.audio.explode(hp);
      } else {
        this.destroyShip(target, hp, d, {
        power: STICKY_BLAST_POWER,
        fireballSize: SHIP_FIREBALL_SIZE * STICKY_EXPLOSION_SCALE,
        explosionScale: SHIP_EXPLOSION_SCALE * STICKY_EXPLOSION_SCALE,
      });
    }
    this.spawnStickyFragments(hp, target);
    return true;
  }

  // Launches sticky-bomb fragments from an explosion at `origin`: two aimed
  // fragments per nearby remaining planet/spaceship (within STICKY_CHAIN_RADIUS)
  // plus a radial spray of glowing shrapnel.
  spawnStickyFragments(origin, source) {
    const rng = this.rng;
    const near = [];
    const consider = (t) => {
      if (!t || t === source) return;
      const dx = t.x - origin[0];
      const dy = t.y - origin[1];
      const dz = t.z - origin[2];
      const dist = Math.hypot(dx, dy, dz);
      if (dist <= STICKY_CHAIN_RADIUS) near.push({ t, dx, dy, dz, dist });
    };
    for (const p of this.planets) consider(p);
    for (const s of this.ships) consider(s);
    near.sort((a, b) => a.dist - b.dist);
    let spawned = 0;
    for (const n of near) {
      for (let k = 0; k < STICKY_FRAGMENTS_PER_TARGET; k++) {
        const tx = n.dx + rng.range(-0.03, 0.03);
        const ty = n.dy + rng.range(-0.03, 0.03);
        const tz = n.dz + rng.range(-0.03, 0.03);
        const l = Math.hypot(tx, ty, tz) || 1;
        const sp = STICKY_FRAGMENT_SPEED * rng.range(0.95, 1.08);
        this.projectiles.spawnStickyShard(
          origin[0],
          origin[1],
          origin[2],
          (tx / l) * sp,
          (ty / l) * sp,
          (tz / l) * sp,
          { radius: STICKY_FRAGMENT_RADIUS, life: 2.8, aimed: true }
        );
        spawned++;
      }
    }
    for (let i = 0; i < STICKY_SPRAY_FRAGMENTS; i++) {
      const z = rng.range(-1, 1);
      const a = rng.range(0, Math.PI * 2);
      const r = Math.sqrt(Math.max(0, 1 - z * z));
      const sp = rng.range(3.2, 6.0);
      this.projectiles.spawnStickyShard(
        origin[0],
        origin[1],
        origin[2],
        r * Math.cos(a) * sp,
        z * sp + 0.5,
        r * Math.sin(a) * sp,
        { radius: STICKY_FRAGMENT_RADIUS, life: rng.range(0.7, 1.2), gravity: 2.5, drag: 1.2, aimed: false }
      );
      spawned++;
    }
    return spawned;
  }

  // Basketball: harmless bouncy ball. It never destroys, damages or scores;
  // it just bounces off planets/spaceships/floor and knocks planets away so
  // they fly, fall and bounce on the real floor / walls / each other.
  fireBasketball(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const off = def.radius + 0.08;
    const muzzle = [o[0] + d[0] * off, o[1] + d[1] * off, o[2] + d[2] * off];
    this.projectiles.spawnBasketball(muzzle[0], muzzle[1], muzzle[2], d, {
      speed: def.speed,
      radius: def.radius,
      gravity: def.gravity,
      life: def.life,
      push: BASKETBALL_PLANET_PUSH,
      pop: BASKETBALL_PLANET_POP,
      restFloor: BASKETBALL_FLOOR_RESTITUTION,
      restTarget: BASKETBALL_TARGET_RESTITUTION,
      restWall: BASKETBALL_WALL_RESTITUTION,
      rotY: rng.range(0, Math.PI * 2),
    });
    if (this.audio && typeof this.audio.shoot === 'function') this.audio.shoot();
    this.consumeAmmo();
    return { fired: true, weapon: 'basketball', sourceId };
  }

  // Dumpling: harmless bouncy dumpling that behaves exactly like the
  // Basketball weapon (same physics, knockback, bounces, 3 ammo) and turns
  // EVERY planet and spaceship into a dumpling for DUMPLING_DURATION = 20 s.
  // Planets and spaceships spawned during the makeover become dumplings too;
  // firing again refreshes the 20 s timer and restyles everything in play.
  fireDumpling(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const off = def.radius + 0.08;
    const muzzle = [o[0] + d[0] * off, o[1] + d[1] * off, o[2] + d[2] * off];
    const dumpling = this.projectiles.spawnBasketball(muzzle[0], muzzle[1], muzzle[2], d, {
      kind: 'dumpling',
      speed: def.speed,
      radius: def.radius,
      gravity: def.gravity,
      life: def.life,
      push: BASKETBALL_PLANET_PUSH,
      pop: BASKETBALL_PLANET_POP,
      restFloor: BASKETBALL_FLOOR_RESTITUTION,
      restTarget: BASKETBALL_TARGET_RESTITUTION,
      restWall: BASKETBALL_WALL_RESTITUTION,
      rotY: rng.range(0, Math.PI * 2),
    });
    // Makeover: every planet and spaceship in play becomes a dumpling.
    this.dumplingActive = true;
    this.dumpling = { age: 0, duration: def.duration ?? DUMPLING_DURATION };
    let planets = 0;
    let ships = 0;
    for (const p of this.planets) {
      p.dumpling = createDumplingStyle(rng.range(0, 100));
      planets++;
      if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
        this.effects.spawnColorBurst([p.x, p.y, p.z], DUMPLING_STEAM_COLOR, 10, rng);
      }
    }
    for (const s of this.ships) {
      s.dumpling = createDumplingStyle(rng.range(0, 100));
      ships++;
      if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
        this.effects.spawnColorBurst([s.x, s.y, s.z], DUMPLING_STEAM_COLOR, 10, rng);
      }
    }
    if (this.audio) {
      if (typeof this.audio.dumpling === 'function') this.audio.dumpling();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'dumpling', dumpling, planets, ships, sourceId };
  }

  // Advances the 20 s Dumpling makeover timer. When it ends every planet and
  // spaceship returns to its normal look (other makeovers stay intact) and
  // dumplingActive clears so future spawns are normal again.
  updateDumpling(dt) {
    const d = this.dumpling;
    if (!d) return;
    d.age += dt;
    if (d.age >= d.duration) {
      this.dumpling = null;
      this.dumplingActive = false;
      for (const p of this.planets) p.dumpling = null;
      for (const s of this.ships) s.dumpling = null;
    }
  }

  // Nuke: one 1-ammo firing detonates a full nuclear mushroom cloud at ground
  // zero — the floor beneath the aimed planet/ship, otherwise NUKE_FORWARD =
  // 2.4 m ahead along the aim (clamped inside the room). Every planet and
  // spaceship within NUKE_BLAST_RADIUS = 5 m of ground zero is destroyed with
  // oversized fireballs/debris, planet spawning holds for NUKE_SPAWN_PAUSE =
  // 4 s while the cloud rises, and the cloud lives for NUKE_DURATION = 14 s
  // (flash → fireball → toroidal vortex cap + stem + base surge + Wilson ring
  // → cooling smoke → fade). Firing plays the synthesized AudioFx.nuke()
  // (never the Annihilator's nuclear sample; legacy stubs get shoot/explode).
  fireNuke(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const fy = Number.isFinite(this.floorY) ? this.floorY : 0;
    this.consumeAmmo(); // single shot: reverts to the blaster immediately
    // Ground zero: directly under the aimed planet/ship if any, else ahead.
    const pHit = this.raycast(o, d);
    const sHit = this.raycastShip(o, d);
    let target = null;
    let targetKind = null;
    let bestT = Infinity;
    if (pHit) { target = pHit.planet; targetKind = 'planet'; bestT = pHit.t; }
    if (sHit && sHit.t < bestT) { target = sHit.ship; targetKind = 'ship'; bestT = sHit.t; }
    let gx, gz;
    if (target) {
      gx = target.x;
      gz = target.z;
    } else {
      gx = o[0] + d[0] * NUKE_FORWARD;
      gz = o[2] + d[2] * NUKE_FORWARD;
    }
    gx = clamp(gx, -2.8 + 0.25, 2.8 - 0.25);
    gz = clamp(gz, -4.0 + 0.25, 2.5 - 0.25);
    // Clear vanishing-target states so the blast targets are not left flagged.
    if (this.spin) {
      this.releaseSpinTarget(this.spin);
      this.spin = null;
    }
    if (this.ascension) this.releaseAscension();
    // Hold back planet respawns while the mushroom cloud rises.
    this.spawnPause = Math.max(this.spawnPause || 0, def.spawnPause ?? NUKE_SPAWN_PAUSE);
    this.spawnTimer = 0.05;
    const cloud = {
      id: this.nukeNextId++,
      x: gx, y: fy, z: gz,
      age: 0,
      duration: def.duration ?? NUKE_DURATION,
      radius: def.radius ?? NUKE_BLAST_RADIUS,
      seed: rng.range(0, 10),
      destroyed: 0,
    };
    if (this.nukes.length >= NUKE_MAX_ACTIVE) this.nukes.shift();
    this.nukes.push(cloud);
    // Detonation flash: fireball sprites, colour bursts, floor dust + embers.
    const burstPos = [gx, fy + 0.35, gz];
    if (this.explosions) this.explosions.spawn(burstPos, { size: 2.1, life: 1.1 });
    if (this.effects) {
      if (typeof this.effects.spawnColorBurst === 'function') {
        this.effects.spawnColorBurst(burstPos, [1.0, 0.93, 0.68], 30, rng);
        this.effects.spawnColorBurst(burstPos, NUKE_FIRE_COLOR, 24, rng);
      }
      if (typeof this.effects.addParticle === 'function') {
        // ground-hugging radial dust surge
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2 + rng.range(-0.15, 0.15);
          const sp = rng.range(1.1, 2.5);
          const life = rng.range(0.8, 1.9);
          const col = i % 3 === 0 ? NUKE_FIRE_COLOR : NUKE_SMOKE_COLOR;
          this.effects.addParticle({
            x: gx + Math.cos(a) * 0.12, y: fy + rng.range(0.06, 0.22), z: gz + Math.sin(a) * 0.12,
            vx: Math.cos(a) * sp, vy: rng.range(0.15, 0.55), vz: Math.sin(a) * sp,
            size: rng.range(0.05, 0.11), r: col[0], g: col[1], b: col[2], a: 0.8,
            life, maxLife: life, drag: 1.7, gravity: 0.3,
          });
        }
        // rising embers / fire sparks
        for (let i = 0; i < 18; i++) {
          const a = rng.range(0, Math.PI * 2);
          const sp = rng.range(0.3, 1.1);
          const life = rng.range(0.7, 1.8);
          this.effects.addParticle({
            x: gx + rng.range(-0.15, 0.15), y: fy + rng.range(0.15, 0.6), z: gz + rng.range(-0.15, 0.15),
            vx: Math.cos(a) * sp, vy: rng.range(1.0, 2.6), vz: Math.sin(a) * sp,
            size: rng.range(0.025, 0.055), r: 1.0, g: 0.62, b: 0.2, a: 0.95,
            life, maxLife: life, drag: 0.8, gravity: -0.6,
          });
        }
      }
    }
    // Destroy planets and spaceships inside the blast radius.
    let planetsHit = 0;
    let shipsHit = 0;
    const planetTargets = this.planets.slice();
    for (const planet of planetTargets) {
      const bobY = planet.frozen ? planet.freezeBobY || 0 : Math.sin(this.renderTime * planet.bobSpeed + planet.bobPhase) * planet.bobAmp;
      const px = planet.x, py = planet.y + bobY, pz = planet.z;
      const dist = Math.hypot(px - gx, py - fy, pz - gz);
      if (dist > cloud.radius) continue;
      let dx = px - gx, dy = py - fy + 0.35, dz = pz - gz;
      const dl = Math.hypot(dx, dy, dz) || 1;
      dx /= dl; dy = Math.max(0.25, dy / dl + 0.30); dz /= dl;
      const nl = Math.hypot(dx, dy, dz) || 1;
      this.destroyPlanet(planet, [px, py, pz], [dx / nl, dy / nl, dz / nl], {
        fireballSize: 1.9,
        power: 1.8,
        explosionScale: 1.45,
      });
      planetsHit++;
      cloud.destroyed++;
    }
    const shipTargets = this.ships.slice();
    for (const ship of shipTargets) {
      const dist = Math.hypot(ship.x - gx, ship.y - fy, ship.z - gz);
      if (dist > cloud.radius) continue;
      let dx = ship.x - gx, dy = ship.y - fy + 0.4, dz = ship.z - gz;
      const dl = Math.hypot(dx, dy, dz) || 1;
      this.destroyShip(ship, [ship.x, ship.y, ship.z], [dx / dl, dy / dl, dz / dl], {
        power: 1.8,
        fireballSize: 1.6,
        explosionScale: 1.2,
      });
      shipsHit++;
      cloud.destroyed++;
    }
    if (this.audio) {
      if (typeof this.audio.nuke === 'function') this.audio.nuke();
      else {
        if (typeof this.audio.shoot === 'function') this.audio.shoot();
        if (planetsHit + shipsHit > 0 && typeof this.audio.explode === 'function') this.audio.explode();
      }
    }
    return {
      fired: true,
      weapon: 'nuke',
      nuke: cloud,
      x: gx,
      y: fy,
      z: gz,
      radius: cloud.radius,
      planetsHit,
      shipsHit,
      hitCount: planetsHit + shipsHit,
      targetKind,
      sourceId,
    };
  }

  // Advances every active nuclear mushroom cloud and removes it at its end.
  updateNukes(dt) {
    if (!this.nukes || this.nukes.length === 0) return;
    for (let i = this.nukes.length - 1; i >= 0; i--) {
      const n = this.nukes[i];
      n.age += dt;
      if (n.age >= n.duration) this.nukes.splice(i, 1);
    }
  }

  // Airbrush: harmless purple paint spray. Paint droplets that hit a planet or
  // spaceship raise its paint coverage (0..1, clamped) and splash purple
  // particles; no HP loss, no score, no explosion.
  paintPlanet(planet, hitPoint, amount = AIRBRUSH_PAINT_PER_HIT) {
    if (this.planets.indexOf(planet) < 0) return 0;
    const add = Number.isFinite(amount) ? amount : AIRBRUSH_PAINT_PER_HIT;
    planet.paint = clamp((planet.paint || 0) + add, 0, 1);
    this.paintSplash(hitPoint);
    return planet.paint;
  }

  paintShip(ship, hitPoint, amount = AIRBRUSH_PAINT_PER_HIT) {
    if (this.ships.indexOf(ship) < 0) return 0;
    const add = Number.isFinite(amount) ? amount : AIRBRUSH_PAINT_PER_HIT;
    ship.paint = clamp((ship.paint || 0) + add, 0, 1);
    this.paintSplash(hitPoint);
    return ship.paint;
  }

  paintSplash(pos) {
    if (!pos || !this.effects || typeof this.effects.spawnColorBurst !== 'function') return;
    this.effects.spawnColorBurst(pos, AIRBRUSH_PAINT_COLOR, 10, this.rng);
  }

  // Power Spray: a water droplet washes a planet's texture clean. planet.clean
  // climbs 0..1 (1 = spotless: all stripes/bands/spots/patterns gone, smooth
  // polished palette surface in the planet shader via uClean). Existing
  // airbrush paint is washed off and cosmetic makeovers (Kitty / Disco /
  // Glitch) are rinsed away so the clean surface shows. Harmless.
  cleanPlanet(planet, hitPoint, amount = POWER_SPRAY_CLEAN_PER_HIT) {
    if (this.planets.indexOf(planet) < 0) return 0;
    const add = Number.isFinite(amount) ? amount : POWER_SPRAY_CLEAN_PER_HIT;
    planet.clean = powerSprayCleanAfter(planet.clean || 0, 1, add);
    if (planet.paint > 0) planet.paint = powerSprayPaintAfter(planet.paint, 1, POWER_SPRAY_PAINT_REMOVED + Math.max(0, add - POWER_SPRAY_CLEAN_PER_HIT));
    if (planet.kitty) planet.kitty = null;
    if (planet.disco) planet.disco = null;
    if (planet.glitch) planet.glitch = null;
    this.cleanSplash(hitPoint);
    return planet.clean;
  }

  // Power Spray: a water droplet washes a spaceship's hull clean. ship.clean
  // climbs 0..1 (1 = spotless: ALL rust, grime, paint chips, scratches and
  // speckles gone in the ship shader via uClean). Airbrush paint is washed off.
  cleanShip(ship, hitPoint, amount = POWER_SPRAY_CLEAN_PER_HIT) {
    if (this.ships.indexOf(ship) < 0) return 0;
    const add = Number.isFinite(amount) ? amount : POWER_SPRAY_CLEAN_PER_HIT;
    ship.clean = powerSprayCleanAfter(ship.clean || 0, 1, add);
    if (ship.paint > 0) ship.paint = powerSprayPaintAfter(ship.paint, 1, POWER_SPRAY_PAINT_REMOVED + Math.max(0, add - POWER_SPRAY_CLEAN_PER_HIT));
    this.cleanSplash(hitPoint);
    return ship.clean;
  }

  cleanSplash(pos) {
    if (!pos || !this.effects || typeof this.effects.spawnColorBurst !== 'function') return;
    // clean-water splash + a white sparkle ring
    this.effects.spawnColorBurst(pos, POWER_SPRAY_SPLASH_COLOR, 8, this.rng);
    this.effects.spawnColorBurst(pos, [0.95, 0.99, 1.0], 4, this.rng);
  }

  // Power Spray: rapid high-pressure water gun. Each tick sprays
  // def.droplets = 3 fast water droplets in a tight cone (spread 0.09 rad,
  // 12 m/s ±, drag 1.4, light gravity 0.9, 0.4 s life, radius 0.1). Wherever a
  // droplet lands it cleans that planet or spaceship (see cleanPlanet /
  // cleanShip), never damages. Muzzle mist + synthesized spray hiss per tick.
  firePowerSpray(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const [rx, ry, rz, ux, uy, uz] = basisFromDir(d);
    const muzzle = [o[0] + d[0] * 0.12, o[1] + d[1] * 0.12, o[2] + d[2] * 0.12];
    for (let i = 0; i < def.droplets; i++) {
      const a = rng.range(0, Math.PI * 2);
      const rad = Math.sqrt(rng.next()) * def.spread;
      const cx = Math.cos(a) * rad;
      const sy = Math.sin(a) * rad;
      let bx = d[0] + rx * cx + ux * sy;
      let by = d[1] + ry * cx + uy * sy;
      let bz = d[2] + rz * cx + uz * sy;
      const bl = Math.hypot(bx, by, bz) || 1;
      bx /= bl;
      by /= bl;
      bz /= bl;
      this.projectiles.spawnBullet(muzzle[0], muzzle[1], muzzle[2], [bx, by, bz], def.speed * rng.range(0.88, 1.12), {
        kind: 'waterdrop',
        life: def.life * rng.range(0.85, 1.12),
        radius: def.radius,
        color: POWER_SPRAY_WATER_COLOR,
        tracer: 0,
        width: 0,
        drag: def.drag,
        buoyancy: -def.gravity, // negative buoyancy = light downward pull
        cleanAmount: def.cleanPerHit,
      });
    }
    // fine high-pressure water mist from the spray gun nozzle
    if (this.effects && typeof this.effects.addParticle === 'function') {
      for (let i = 0; i < POWER_SPRAY_MIST_PARTICLES; i++) {
        const a = rng.range(0, Math.PI * 2);
        const rad = Math.sqrt(rng.next()) * def.spread * 1.2;
        const cx = Math.cos(a) * rad;
        const sy = Math.sin(a) * rad;
        let bx = d[0] + rx * cx + ux * sy;
        let by = d[1] + ry * cx + uy * sy;
        let bz = d[2] + rz * cx + uz * sy;
        const bl = Math.hypot(bx, by, bz) || 1;
        const sp = rng.range(4.8, 8.2);
        const life = rng.range(0.12, 0.26);
        const white = rng.range(0.25, 0.65);
        this.effects.addParticle({
          x: muzzle[0],
          y: muzzle[1],
          z: muzzle[2],
          vx: (bx / bl) * sp + rng.range(-0.35, 0.35),
          vy: (by / bl) * sp + rng.range(-0.1, 0.35),
          vz: (bz / bl) * sp + rng.range(-0.35, 0.35),
          size: rng.range(0.022, 0.05),
          r: POWER_SPRAY_WATER_COLOR[0] * (1 - white) + white,
          g: POWER_SPRAY_WATER_COLOR[1] * (1 - white) + white,
          b: POWER_SPRAY_WATER_COLOR[2] * (1 - white) + white,
          a: 0.7,
          life,
          maxLife: life,
          drag: 2.2,
          gravity: 0.45,
        });
      }
    }
    if (this.audio) {
      if (typeof this.audio.powerSpray === 'function') this.audio.powerSpray();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'powerspray', droplets: def.droplets, sourceId };
  }

  fireAirbrush(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const [rx, ry, rz, ux, uy, uz] = basisFromDir(d);
    const muzzle = [o[0] + d[0] * 0.1, o[1] + d[1] * 0.1, o[2] + d[2] * 0.1];
    for (let i = 0; i < def.droplets; i++) {
      const a = rng.range(0, Math.PI * 2);
      const rad = Math.sqrt(rng.next()) * def.spread;
      const cx = Math.cos(a) * rad;
      const sy = Math.sin(a) * rad;
      let bx = d[0] + rx * cx + ux * sy;
      let by = d[1] + ry * cx + uy * sy;
      let bz = d[2] + rz * cx + uz * sy;
      const bl = Math.hypot(bx, by, bz) || 1;
      bx /= bl;
      by /= bl;
      bz /= bl;
      this.projectiles.spawnBullet(muzzle[0], muzzle[1], muzzle[2], [bx, by, bz], def.speed * rng.range(0.85, 1.12), {
        kind: 'paint',
        life: def.life * rng.range(0.8, 1.15),
        radius: def.radius,
        color: AIRBRUSH_PAINT_COLOR,
        tracer: 0,
        width: 0,
        drag: def.drag,
        paintAmount: def.paint,
      });
    }
    // fine purple mist particles from the nozzle
    if (this.effects && typeof this.effects.addParticle === 'function') {
      for (let i = 0; i < 3; i++) {
        const a = rng.range(0, Math.PI * 2);
        const rad = Math.sqrt(rng.next()) * def.spread * 0.9;
        const cx = Math.cos(a) * rad;
        const sy = Math.sin(a) * rad;
        let bx = d[0] + rx * cx + ux * sy;
        let by = d[1] + ry * cx + uy * sy;
        let bz = d[2] + rz * cx + uz * sy;
        const bl = Math.hypot(bx, by, bz) || 1;
        const sp = rng.range(5.5, 8.5);
        const life = rng.range(0.12, 0.24);
        this.effects.addParticle({
          x: muzzle[0],
          y: muzzle[1],
          z: muzzle[2],
          vx: (bx / bl) * sp + rng.range(-0.3, 0.3),
          vy: (by / bl) * sp + rng.range(-0.2, 0.3),
          vz: (bz / bl) * sp + rng.range(-0.3, 0.3),
          size: rng.range(0.02, 0.04),
          r: AIRBRUSH_PAINT_COLOR[0],
          g: AIRBRUSH_PAINT_COLOR[1],
          b: AIRBRUSH_PAINT_COLOR[2],
          a: 0.85,
          life,
          maxLife: life,
          drag: 2.4,
          gravity: 0.25,
        });
      }
    }
    if (this.audio) {
      if (typeof this.audio.airbrush === 'function') this.audio.airbrush();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'airbrush', sourceId };
  }

  // Mushroom: thrown red-and-white toadstool. On hitting a planet it sticks to
  // the surface and spawns a colony of mushrooms spreading outward all around
  // the planet from the original mushroom. Harmless to planet HP/score.
  fireMushroom(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const muzzle = [o[0] + d[0] * 0.12, o[1] + d[1] * 0.12, o[2] + d[2] * 0.12];
    this.projectiles.spawnMushroom(muzzle[0], muzzle[1], muzzle[2], d, {
      speed: def.speed * rng.range(0.94, 1.06),
      radius: def.radius,
      gravity: def.gravity,
      life: def.life,
      spinRate: def.spinRate,
      spin: rng.range(0, Math.PI * 2),
    });
    if (this.audio) {
      if (typeof this.audio.mushroom === 'function') this.audio.mushroom('throw');
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'mushroom', sourceId };
  }

  plantMushroom(planet, hitPoint, dir) {
    if (!planet || this.planets.indexOf(planet) < 0) return 0;
    if (!planet.mushrooms) planet.mushrooms = [];
    if (!planet.mushroomColonies) planet.mushroomColonies = [];
    if (
      planet.mushroomColonies.length >= MUSHROOM_MAX_COLONIES ||
      planet.mushrooms.length >= MUSHROOM_MAX_PER_PLANET
    ) {
      return planet.mushrooms.length;
    }
    const rng = this.rng;
    // Surface normal at the impact point (from planet centre outwards).
    let nx = hitPoint[0] - planet.x;
    let ny = hitPoint[1] - planet.y;
    let nz = hitPoint[2] - planet.z;
    let nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-5) {
      nx = dir ? -dir[0] : 0;
      ny = dir ? -dir[1] : 0;
      nz = dir ? -dir[2] : -1;
      nl = Math.hypot(nx, ny, nz) || 1;
    }
    nx /= nl;
    ny /= nl;
    nz /= nl;
    // Convert the world-space hit normal into the planet's object space using
    // the inverse of the planet's current orientation (tilt, spin, glitch
    // turns, dance roll, Spin extra spin/squash). Colony anchors are stored in
    // this local frame and rendered through the planet's model matrix, so the
    // mushrooms are attached to the surface and spin as the planet spins.
    const orient = planetOrientationMatrix(planet);
    const inv = m4invert(orient);
    const lx = inv[0] * nx + inv[4] * ny + inv[8] * nz;
    const ly = inv[1] * nx + inv[5] * ny + inv[9] * nz;
    const lz = inv[2] * nx + inv[6] * ny + inv[10] * nz;
    const ll = Math.hypot(lx, ly, lz) || 1;
    nx = lx / ll;
    ny = ly / ll;
    nz = lz / ll;
    const def = WEAPONS.mushroom;
    const count = def.colonyCount || MUSHROOM_COLONY_COUNT;
    const spreadTime = def.spreadTime || MUSHROOM_SPREAD_TIME;
    const growTime = def.growTime || MUSHROOM_GROW_TIME;
    const basis = basisFromDir([nx, ny, nz]); // right (0..2), up (3..5) tangent basis
    const pending = [];
    for (let i = 0; i < count; i++) {
      let theta = 0;
      let az = 0;
      if (i > 0) {
        const u = i / (count - 1);
        theta = Math.PI * Math.sqrt(u); // uniform spherical coverage, outward from impact
        az = i * MUSHROOM_GOLDEN_ANGLE + rng.range(-0.22, 0.22);
      }
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const ca = Math.cos(az);
      const sa = Math.sin(az);
      const tx = basis[0] * ca + basis[3] * sa;
      const ty = basis[1] * ca + basis[4] * sa;
      const tz = basis[2] * ca + basis[5] * sa;
      pending.push({
        nx: nx * cosT + tx * sinT,
        ny: ny * cosT + ty * sinT,
        nz: nz * cosT + tz * sinT,
        theta,
        // spreading wave moves outwards from the original mushroom (theta 0 -> PI)
        delay: i === 0 ? 0 : 0.06 + (theta / Math.PI) * spreadTime,
        size: i === 0 ? 1.15 : rng.range(0.72, 1.25),
        rot: rng.range(0, Math.PI * 2),
        growTime,
      });
    }
    // Colony origin + pending anchors are object-space normals on the planet.
    const colony = { nx, ny, nz, age: 0, pending, spawned: 0 };
    planet.mushroomColonies.push(colony);
    if (this.spawnMushroomOnPlanet(planet, pending[0])) colony.spawned = 1;
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst(hitPoint, MUSHROOM_SPORE_COLOR, 18, rng);
      this.effects.spawnColorBurst(hitPoint, MUSHROOM_SPOT_COLOR, 10, rng);
    }
    return count;
  }

  spawnMushroomOnPlanet(planet, def) {
    if (!planet.mushrooms) planet.mushrooms = [];
    if (planet.mushrooms.length >= MUSHROOM_MAX_PER_PLANET) return false;
    planet.mushrooms.push({
      nx: def.nx,
      ny: def.ny,
      nz: def.nz,
      age: 0,
      growTime: def.growTime,
      size: def.size,
      rot: def.rot,
      theta: def.theta || 0,
    });
    return true;
  }

  updatePlanetMushrooms(dt) {
    for (const planet of this.planets) {
      if (planet.frozen) continue; // Mister Freeze: mushroom growth pauses too
      const colonies = planet.mushroomColonies;
      if (!colonies || colonies.length === 0) continue; // fast path for clean planets
      for (const c of colonies) {
        if (c.spawned >= c.pending.length) continue;
        c.age += dt;
        while (c.spawned < c.pending.length && c.age >= c.pending[c.spawned].delay) {
          const def = c.pending[c.spawned++];
          this.spawnMushroomOnPlanet(planet, def);
        }
      }
      if (planet.mushrooms && planet.mushrooms.length) {
        for (const m of planet.mushrooms) m.age += dt;
      }
    }
  }

  // Fart: joke non-weapon. Every trigger pull plays a random fart sound (5
  // pre-generated WAVs via AudioFx.fart) and spawns green gas clouds right in
  // front of the player that slowly rise and fade out. Harmless to everything.
  fireFart(o, d, p0, def, sourceId) {
    this.consumeAmmo();
    this.spawnFartCloud(o, d, def);
    if (this.audio) {
      if (typeof this.audio.fart === 'function') this.audio.fart();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    return { fired: true, weapon: 'fart', sourceId };
  }

  spawnFartCloud(o, d, def) {
    if (!this.effects || typeof this.effects.addParticle !== 'function') return 0;
    const rng = this.rng;
    const basis = basisFromDir(d); // right (0..2), up (3..5) perpendicular to aim
    const fx = d[0], fy = d[1], fz = d[2];
    const rx = basis[0], ry = basis[1], rz = basis[2];
    const ux = basis[3], uy = basis[4], uz = basis[5];
    const front = 0.55; // metres in front of the player
    const cx = o[0] + fx * front - ux * 0.12;
    const cy = o[1] + fy * front - uy * 0.12;
    const cz = o[2] + fz * front - uz * 0.12;
    const count = def.cloudCount ?? FART_CLOUD_COUNT;
    const lifeMin = def.cloudLifeMin ?? FART_CLOUD_LIFE_MIN;
    const lifeMax = def.cloudLifeMax ?? FART_CLOUD_LIFE_MAX;
    const rise = def.cloudRise ?? FART_CLOUD_RISE;
    for (let i = 0; i < count; i++) {
      const ang = rng.range(0, Math.PI * 2);
      const rad = Math.sqrt(rng.next()) * 0.17;
      const lat = Math.cos(ang) * rad;
      const vert = Math.sin(ang) * rad;
      const fwd = rng.range(-0.1, 0.08);
      const px = cx + rx * lat + ux * (vert + 0.02) + fx * fwd;
      const py = cy + ry * lat + uy * (vert + 0.02) + fy * fwd;
      const pz = cz + rz * lat + uz * (vert + 0.02) + fz * fwd;
      const life = rng.range(lifeMin, lifeMax);
      this.effects.addParticle({
        x: px,
        y: py,
        z: pz,
        vx: rng.range(-0.05, 0.05) + fx * rng.range(0.02, 0.08),
        vy: rng.range(0.14, 0.32), // starts drifting upward
        vz: rng.range(-0.05, 0.05) + fz * rng.range(0.02, 0.08),
        size: rng.range(0.085, 0.185),
        r: FART_CLOUD_COLOR[0] + rng.range(-0.08, 0.12),
        g: FART_CLOUD_COLOR[1] + rng.range(-0.08, 0.12),
        b: FART_CLOUD_COLOR[2] + rng.range(-0.08, 0.1),
        a: rng.range(0.3, 0.5),
        life,
        maxLife: life,
        drag: 0.35,
        gravity: -rise, // negative gravity: keeps rising slowly while fading out
      });
    }
    return count;
  }

  // Beer Bottle: thrown amber glass bottle with a cream "Beer" label. Shatters
  // into flying glass shards + golden beer liquid/foam particles on hitting a
  // planet, spaceship or the real room floor.
  fireBeerBottle(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const muzzle = [o[0] + d[0] * 0.1, o[1] + d[1] * 0.1, o[2] + d[2] * 0.1];
    this.projectiles.spawnBeerBottle(muzzle[0], muzzle[1], muzzle[2], d, {
      speed: def.speed * rng.range(0.95, 1.05),
      radius: def.radius,
      gravity: def.gravity,
      life: def.life,
      spinRate: def.spinRate,
      spin: rng.range(0, Math.PI * 2),
      tumble: rng.range(0, Math.PI * 2),
      tumbleRate: rng.range(2.5, 5.5),
    });
    if (this.audio) {
      if (typeof this.audio.beerThrow === 'function') this.audio.beerThrow();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'beer', sourceId };
  }

  spawnBeerShatter(pos, normal, dir) {
    const rng = this.rng;
    const n = normal || [0, 1, 0];
    const dv = dir || [0, 0, 0];
    // ---- glass shards: iridescent amber/cream tetrahedral slivers ----------
    for (let i = 0; i < BEER_SHARD_COUNT; i++) {
      const z = rng.range(-1, 1);
      const a = rng.range(0, Math.PI * 2);
      const rr = Math.sqrt(Math.max(0, 1 - z * z));
      const rx = rr * Math.cos(a);
      const ry = z;
      const rz = rr * Math.sin(a);
      const speed = rng.range(1.2, 3.8);
      const nBias = rng.range(0, 1.5);
      const dBias = rng.range(0.15, 0.85);
      const life = rng.range(1.7, 3.0);
      const cream = rng.next() < 0.28; // torn label fragments
      const amber = rng.next() < 0.5 ? [0.66, 0.36, 0.12] : [0.44, 0.2, 0.06];
      this.glassShards.push({
        x: pos[0] + rng.range(-0.04, 0.04),
        y: pos[1] + rng.range(-0.04, 0.04),
        z: pos[2] + rng.range(-0.04, 0.04),
        vx: rx * speed + n[0] * nBias + dv[0] * dBias,
        vy: ry * speed + n[1] * nBias + rng.range(0.25, 1.0) + dv[1] * dBias,
        vz: rz * speed + n[2] * nBias + dv[2] * dBias,
        rotX: rng.range(0, Math.PI * 2),
        rotY: rng.range(0, Math.PI * 2),
        rotZ: rng.range(0, Math.PI * 2),
        wx: rng.range(-16, 16),
        wy: rng.range(-16, 16),
        wz: rng.range(-16, 16),
        size: rng.range(0.032, 0.085),
        life,
        maxLife: life,
        color: cream ? [0.93, 0.86, 0.66] : amber,
        bounces: 0,
      });
    }
    // ---- liquid explosion: golden beer droplets + pale foam ----------------
    if (this.effects && typeof this.effects.addParticle === 'function') {
      for (let i = 0; i < BEER_LIQUID_COUNT; i++) {
        const z = rng.range(-1, 1);
        const a = rng.range(0, Math.PI * 2);
        const rr = Math.sqrt(Math.max(0, 1 - z * z));
        const rx = rr * Math.cos(a);
        const ry = z;
        const rz = rr * Math.sin(a);
        const speed = rng.range(0.9, 3.0);
        const life = rng.range(0.45, 1.05);
        this.effects.addParticle({
          x: pos[0] + rng.range(-0.03, 0.03),
          y: pos[1] + rng.range(-0.03, 0.03),
          z: pos[2] + rng.range(-0.03, 0.03),
          vx: rx * speed + n[0] * rng.range(0.1, 0.9) + dv[0] * 0.25,
          vy: ry * speed + n[1] * rng.range(0.1, 0.9) + rng.range(0.25, 1.2) + dv[1] * 0.25,
          vz: rz * speed + n[2] * rng.range(0.1, 0.9) + dv[2] * 0.25,
          size: rng.range(0.015, 0.04),
          r: BEER_LIQUID_COLOR[0] + rng.range(-0.04, 0.03),
          g: BEER_LIQUID_COLOR[1] + rng.range(-0.08, 0.08),
          b: BEER_LIQUID_COLOR[2] + rng.range(-0.06, 0.08),
          a: rng.range(0.78, 1.0),
          life,
          maxLife: life,
          drag: rng.range(0.4, 0.9),
          gravity: 6.0,
        });
      }
      for (let i = 0; i < BEER_FOAM_COUNT; i++) {
        const z = rng.range(-1, 1);
        const a = rng.range(0, Math.PI * 2);
        const rr = Math.sqrt(Math.max(0, 1 - z * z));
        const speed = rng.range(0.4, 1.6);
        const life = rng.range(0.35, 0.85);
        this.effects.addParticle({
          x: pos[0] + rng.range(-0.04, 0.04),
          y: pos[1] + rng.range(-0.04, 0.04),
          z: pos[2] + rng.range(-0.04, 0.04),
          vx: rr * Math.cos(a) * speed + n[0] * rng.range(0.1, 0.6),
          vy: z * speed + n[1] * rng.range(0.1, 0.6) + rng.range(0.2, 0.7),
          vz: rr * Math.sin(a) * speed + n[2] * rng.range(0.1, 0.6),
          size: rng.range(0.02, 0.05),
          r: BEER_FOAM_COLOR[0],
          g: BEER_FOAM_COLOR[1],
          b: BEER_FOAM_COLOR[2],
          a: rng.range(0.55, 0.82),
          life,
          maxLife: life,
          drag: 1.2,
          gravity: 2.2,
        });
      }
      // a brief golden splash flash at the impact point
      if (typeof this.effects.spawnColorBurst === 'function') {
        this.effects.spawnColorBurst(pos, BEER_LIQUID_COLOR, 16, rng);
      }
    }
  }

  updateGlassShards(dt, ctx) {
    const shards = this.glassShards;
    if (shards.length === 0) return;
    const floorY = ctx && Number.isFinite(ctx.floorY) ? ctx.floorY : 0;
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i];
      s.life -= dt;
      if (s.life <= 0) {
        shards[i] = shards[shards.length - 1];
        shards.pop();
        continue;
      }
      s.vy -= BEER_SHARD_GRAVITY * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.rotX += s.wx * dt;
      s.rotY += s.wy * dt;
      s.rotZ += s.wz * dt;
      const rest = floorY + s.size * 0.2;
      if (s.y < rest) {
        s.y = rest;
        if (s.vy < 0) {
          s.vy = -s.vy * BEER_SHARD_FLOOR_RESTITUTION;
          s.vx *= 0.62;
          s.vz *= 0.62;
          s.wx *= 0.5;
          s.wy *= 0.5;
          s.wz *= 0.5;
          s.bounces++;
          if (Math.abs(s.vy) < 0.22) s.vy = 0;
        }
      }
      // simple room wall/ceiling limits so shards stay in the play space
      if (s.x < -2.8 + s.size * 0.2) {
        s.x = -2.8 + s.size * 0.2;
        s.vx = Math.abs(s.vx) * 0.45;
      } else if (s.x > 2.8 - s.size * 0.2) {
        s.x = 2.8 - s.size * 0.2;
        s.vx = -Math.abs(s.vx) * 0.45;
      }
      if (s.z < -4.0 + s.size * 0.2) {
        s.z = -4.0 + s.size * 0.2;
        s.vz = Math.abs(s.vz) * 0.45;
      } else if (s.z > 2.5 - s.size * 0.2) {
        s.z = 2.5 - s.size * 0.2;
        s.vz = -Math.abs(s.vz) * 0.45;
      }
      if (s.y > 3.0 - s.size * 0.2) {
        s.y = 3.0 - s.size * 0.2;
        s.vy = -Math.abs(s.vy) * 0.4;
      }
    }
  }

  // Protein Bar: not really a weapon. The player eats the bar in three visible
  // bites (0.3 s / 0.7 s / 1.1 s after the trigger press) while it is held in
  // front of the camera; once the third bite has been shown the bar vanishes
  // and the whole display fades into a blue filter, holds for 10 seconds, then
  // fades back out. Completely harmless — no projectiles, damage or score.
  fireProteinBar(o, d, p0, def, sourceId) {
    this.proteinBar = {
      age: 0,
      bites: 0,
      barVisible: true,
      eatProgress: 0,
      blueStarted: false,
      blueAge: 0,
      blueIntensity: 0,
    };
    if (this.audio) {
      if (typeof this.audio.proteinChomp === 'function') this.audio.proteinChomp(0);
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo(); // single bar: reverts to the blaster immediately
    return { fired: true, weapon: 'proteinbar', sourceId, eat: true };
  }

  spawnProteinCrumbs(ctx) {
    if (!this.effects || typeof this.effects.addParticle !== 'function') return;
    const rng = this.rng;
    const head = ctx && ctx.headPos ? ctx.headPos : [0, 1.6, 0];
    let dx = 0, dy = 0, dz = -1;
    const ray = ctx && ctx.aimRays && ctx.aimRays[0];
    if (ray && ray.dir) {
      const dl = Math.hypot(ray.dir[0], ray.dir[1], ray.dir[2]) || 1;
      dx = ray.dir[0] / dl;
      dy = ray.dir[1] / dl;
      dz = ray.dir[2] / dl;
    }
    // the bar is held just below the centre of view, ~0.4 m in front of the player
    const bx = head[0] + dx * 0.4;
    const by = head[1] + dy * 0.4 - 0.1;
    const bz = head[2] + dz * 0.4;
    for (let i = 0; i < PROTEIN_BAR_CRUMBS_PER_BITE; i++) {
      const core = i % 3 === 0; // every third crumb shows the pale protein core
      const col = core ? PROTEIN_CORE_COLOR : PROTEIN_CRUMB_COLOR;
      const life = rng.range(0.45, 0.9);
      this.effects.addParticle({
        x: bx + rng.range(-0.07, 0.07),
        y: by + rng.range(-0.04, 0.04),
        z: bz + rng.range(-0.07, 0.07),
        vx: rng.range(-0.55, 0.55),
        vy: rng.range(-0.15, 0.55),
        vz: rng.range(-0.55, 0.55),
        size: rng.range(0.012, 0.028),
        r: col[0] + rng.range(-0.04, 0.04),
        g: col[1] + rng.range(-0.04, 0.04),
        b: col[2] + rng.range(-0.04, 0.04),
        a: 0.95,
        life,
        maxLife: life,
        drag: 0.7,
        gravity: 5.5,
      });
    }
  }

  updateProteinBar(dt, ctx) {
    const st = this.proteinBar;
    if (!st) return;
    st.age += dt;
    const bites = proteinBarBites(st.age);
    while (st.bites < bites) {
      st.bites++;
      if (this.audio && typeof this.audio.proteinChomp === 'function') this.audio.proteinChomp(st.bites);
      this.spawnProteinCrumbs(ctx);
    }
    if (st.age < PROTEIN_BAR_EAT_TIME) {
      st.barVisible = true;
      st.eatProgress = Math.max(0, Math.min(1, st.age / PROTEIN_BAR_EAT_TIME));
      st.blueAge = 0;
      st.blueIntensity = 0;
      return;
    }
    // the bar is finished: fade the display into the blue filter, hold, fade out
    st.barVisible = false;
    st.eatProgress = 1;
    st.blueAge = st.age - PROTEIN_BAR_EAT_TIME;
    st.blueIntensity = proteinBlueIntensity(st.blueAge);
    if (!st.blueStarted) {
      st.blueStarted = true;
      if (this.audio && typeof this.audio.proteinChomp === 'function') this.audio.proteinChomp(4);
    }
    if (st.blueAge >= PROTEIN_BLUE_TOTAL) this.proteinBar = null;
  }

  // Cupid: fires a traditional wooden arrow. On hitting a planet the planet
  // "falls in love": it picks the nearest other planet, slowly drifts over
  // until the two surfaces are almost touching (CUPID_LOVE_GAP), and love
  // hearts float up over both planets for as long as the pair exists.
  // Completely harmless: no damage, score or knockback.
  fireCupidArrow(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const muzzle = [o[0] + d[0] * 0.24, o[1] + d[1] * 0.24, o[2] + d[2] * 0.24];
    this.projectiles.spawnCupidArrow(muzzle[0], muzzle[1], muzzle[2], d, {
      speed: def.speed * rng.range(0.96, 1.04),
      radius: def.radius,
      gravity: def.gravity,
      life: def.life,
      roll: rng.range(0, Math.PI * 2),
      rollRate: rng.range(0.6, 1.6),
    });
    if (this.audio) {
      if (typeof this.audio.cupid === 'function') this.audio.cupid();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'cupid', arrows: 1, sourceId };
  }

  // Called when a Cupid arrow hits a planet: choose the nearest other planet,
  // mark this planet as love-struck and immediately start hearts over both.
  cupidStrike(planet, hitPoint, dir) {
    if (hitPoint) this.spawnHeartPuff(hitPoint, CUPID_SPLAT_HEARTS);
    const partner = nearestOtherPlanet(planet, this.planets);
    if (!partner) {
      // no other planet around: a few lonely hearts over the struck planet
      this.spawnHeartBurstOver(planet, 4);
      return null;
    }
    planet.cupid = {
      partnerId: partner.id,
      state: 'moving',
      arrived: false,
      heartSelf: 0,
      heartPartner: 0,
      dirX: 1,
      dirY: 0,
      dirZ: 0,
    };
    // love overrides any knockback drift so the approach stays slow and steady
    planet.vx = 0;
    planet.vy = 0;
    planet.vz = 0;
    this.spawnHeartBurstOver(planet, CUPID_HIT_HEARTS);
    this.spawnHeartBurstOver(partner, CUPID_HIT_HEARTS);
    if (this.audio && typeof this.audio.cupidLove === 'function') this.audio.cupidLove();
    return partner;
  }

  spawnLoveHeart(x, y, z, opts = {}) {
    const rng = this.rng;
    const col = CUPID_HEART_COLORS[rng.int(0, CUPID_HEART_COLORS.length - 1)];
    const life = rng.range(CUPID_HEART_LIFE_MIN, CUPID_HEART_LIFE_MAX);
    if (this.loveHearts.length >= CUPID_MAX_HEARTS) this.loveHearts.shift();
    const h = {
      x,
      y,
      z,
      vx: opts.vx ?? rng.range(-0.09, 0.09),
      vy: opts.vy ?? rng.range(0.08, 0.2),
      vz: opts.vz ?? rng.range(-0.06, 0.06),
      size: opts.size ?? rng.range(CUPID_HEART_SIZE_MIN, CUPID_HEART_SIZE_MAX),
      life,
      maxLife: life,
      age: 0,
      rot: rng.range(-0.3, 0.3),
      rotSpeed: rng.range(-0.7, 0.7),
      seed: rng.range(0, Math.PI * 2),
      color: [col[0], col[1], col[2]],
      alpha: 0.96,
    };
    this.loveHearts.push(h);
    return h;
  }

  // A single heart floating up from just above the top of a planet.
  spawnHeartAbove(planet) {
    const rng = this.rng;
    const bobY =
      Math.sin(this.renderTime * (planet.bobSpeed || 0) + (planet.bobPhase || 0)) * (planet.bobAmp || 0);
    const r = planet.radius || PLANET_BOUND_RADIUS;
    const ang = rng.range(0, Math.PI * 2);
    const rad = rng.range(0, r * 0.6);
    return this.spawnLoveHeart(
      planet.x + Math.cos(ang) * rad,
      planet.y + bobY + r + rng.range(0.07, 0.17),
      planet.z + Math.sin(ang) * rad
    );
  }

  spawnHeartBurstOver(planet, count) {
    for (let i = 0; i < count; i++) this.spawnHeartAbove(planet);
  }

  // Burst of hearts around a world-space point (arrow impact / miss puffs).
  spawnHeartPuff(pos, count) {
    const rng = this.rng;
    const x = pos[0], y = pos[1], z = pos[2];
    for (let i = 0; i < count; i++) {
      const ang = rng.range(0, Math.PI * 2);
      const rad = rng.range(0.01, 0.08);
      this.spawnLoveHeart(x + Math.cos(ang) * rad, y + rng.range(-0.02, 0.08), z + Math.sin(ang) * rad, {
        vx: rng.range(-0.22, 0.22),
        vy: rng.range(0.08, 0.26),
        vz: rng.range(-0.22, 0.22),
        size: rng.range(CUPID_HEART_SIZE_MIN, CUPID_HEART_SIZE_MAX * 0.85),
      });
    }
  }

  updateLoveHearts(dt) {
    const hearts = this.loveHearts;
    for (let i = hearts.length - 1; i >= 0; i--) {
      const h = hearts[i];
      h.age += dt;
      h.life -= dt;
      if (h.life <= 0) {
        hearts[i] = hearts[hearts.length - 1];
        hearts.pop();
        continue;
      }
      // gentle rising drift with a soft side-to-side flutter and spin
      h.x += (h.vx + Math.cos(h.age * 2.4 + h.seed) * 0.035) * dt;
      h.y += (h.vy + Math.sin(h.age * 4.2 + h.seed) * 0.045) * dt;
      h.z += (h.vz + Math.sin(h.age * 2.0 + h.seed * 1.7) * 0.03) * dt;
      h.vy += 0.04 * dt; // slight lift so hearts keep floating up
      h.rot += h.rotSpeed * dt;
    }
  }

  updateCupid(dt) {
    const planets = this.planets;
    if (planets.length === 0) return;
    let any = false;
    for (const p of planets) {
      if (p.cupid) {
        any = true;
        break;
      }
    }
    if (!any) return;
    const byId = new Map();
    for (const p of planets) byId.set(p.id, p);
    for (const p of planets) {
      const c = p.cupid;
      if (!c) continue;
      if (p.frozen) continue; // Mister Freeze holds the planet in place
      const partner = byId.get(c.partnerId);
      if (!partner || partner === p) {
        // the loved one vanished (destroyed / removed): love ends quietly
        p.cupid = null;
        continue;
      }
      if (partner.frozen) continue;
      // love overrides knockback so the approach stays slow and steady
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;

      let dx = partner.x - p.x;
      let dy = partner.y - p.y;
      let dz = partner.z - p.z;
      let dist = Math.hypot(dx, dy, dz);
      if (dist < 1e-5) {
        dx = c.dirX || 1;
        dy = c.dirY || 0;
        dz = c.dirZ || 1;
        dist = Math.hypot(dx, dy, dz) || 1;
      }
      const nx = dx / dist, ny = dy / dist, nz = dz / dist;
      c.dirX = nx;
      c.dirY = ny;
      c.dirZ = nz;
      const targetDist = cupidLoveDistance(p, partner);

      if (dist > targetDist + 0.0005) {
        // drift slowly toward the partner until almost touching
        const step = Math.min(CUPID_MOVE_SPEED * dt, dist - targetDist);
        p.x += nx * step;
        p.y += ny * step;
        p.z += nz * step;
        c.state = 'moving';
      } else {
        // almost touching: gently separate if something pushed them too close
        if (dist < targetDist - 0.0005) {
          p.x = partner.x - nx * targetDist;
          p.y = partner.y - ny * targetDist;
          p.z = partner.z - nz * targetDist;
        }
        if (!c.arrived) {
          c.arrived = true;
          c.state = 'together';
          this.spawnHeartBurstOver(p, CUPID_TOGETHER_HEARTS);
          this.spawnHeartBurstOver(partner, CUPID_TOGETHER_HEARTS);
        }
      }

      // steady stream of hearts floating up over BOTH planets
      c.heartSelf -= dt;
      if (c.heartSelf <= 0) {
        c.heartSelf = this.rng.range(CUPID_HEART_INTERVAL_MIN, CUPID_HEART_INTERVAL_MAX);
        this.spawnHeartAbove(p);
      }
      c.heartPartner -= dt;
      if (c.heartPartner <= 0) {
        c.heartPartner = this.rng.range(CUPID_HEART_INTERVAL_MIN, CUPID_HEART_INTERVAL_MAX);
        this.spawnHeartAbove(partner);
      }
    }
  }

  // Boomerang: a painted wooden returning boomerang. It is thrown along the
  // aim direction, spins fast, loops out to the right and comes back to the
  // thrower along the left side of the loop, hitting planets/ships at most
  // once per target on the way. When it returns it is caught with a little
  // sparkle + chime; no extra ammo is refunded. Completely returns to the
  // blaster after its 3 throws run out.
  fireBoomerang(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const ox = o[0] + d[0] * 0.32;
    const oy = o[1] + d[1] * 0.32 - 0.02;
    const oz = o[2] + d[2] * 0.32;
    this.projectiles.spawnBoomerang(ox, oy, oz, d, {
      range: def.range,
      flightTime: def.flightTime,
      hop: def.hop,
      radius: def.radius,
      spinRate: def.spinRate * rng.range(0.95, 1.05),
      spin: rng.range(0, Math.PI * 2),
    });
    if (this.audio) {
      if (typeof this.audio.boomerang === 'function') this.audio.boomerang();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'boomerang', sourceId };
  }

  // ------------------------------------------------------------- weather -----
  // Flood, Snow and Rain are harmless room-scale weather "weapons": 1 ammo,
  // no projectiles, no damage, no score and no target interaction.

  // Flood: fills the bottom half of the room with animated 3D ocean water
  // (rising out of the floor, holding, then subsiding back down into the floor).
  fireFlood(o, d, p0, def, sourceId) {
    const floorY = Number.isFinite(this.floorY) ? this.floorY : 0;
    this.flood = {
      age: 0,
      phase: 'rising',
      floorY,
      depth: FLOOD_START_DEPTH,
      level: floorY + FLOOD_START_DEPTH,
      alpha: 0,
      peakDepth: FLOOD_DEPTH,
      total: FLOOD_TOTAL,
      // fish and dolphins swimming inside the water (registered below the surface)
      fish: [],
      dolphins: [],
      fishAcc: 0,
      dolphinAcc: 0,
      spawnedFish: 0,
      spawnedDolphins: 0,
    };
    if (this.audio) {
      if (typeof this.audio.flood === 'function') this.audio.flood();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'flood', sourceId };
  }

  // Snow: soft snowflakes fall slowly over the whole room for 20 seconds.
  fireSnow(o, d, p0, def, sourceId) {
    const floorY = Number.isFinite(this.floorY) ? this.floorY : 0;
    const storm = { age: 0, floorY, intensity: 0, flakes: [], acc: 0 };
    this.snow = storm;
    for (let i = 0; i < SNOW_PREWARM; i++) this.spawnSnowflake(storm, true);
    if (this.audio) {
      if (typeof this.audio.snow === 'function') this.audio.snow();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'snow', sourceId };
  }

  spawnSnowflake(storm, prewarm = false) {
    if (storm.flakes.length >= SNOW_FLAKES_MAX) return null;
    const rng = this.rng;
    const floorY = storm.floorY;
    const top = floorY + WEATHER_ROOM_TOP;
    const x = rng.range(WEATHER_ROOM_MIN_X, WEATHER_ROOM_MAX_X);
    const z = rng.range(WEATHER_ROOM_MIN_Z, WEATHER_ROOM_MAX_Z);
    const y = prewarm ? floorY + rng.range(0.2, top - floorY) : top + rng.range(0.0, 0.35);
    const tint = rng.next() < 0.5 ? [1.0, 1.0, 1.0] : [0.86, 0.94, 1.0];
    const f = {
      x,
      y,
      z,
      vx: rng.range(SNOW_DRIFT_X_MIN, SNOW_DRIFT_X_MAX),
      vy: -rng.range(SNOW_FALL_SPEED_MIN, SNOW_FALL_SPEED_MAX), // slow downward fall
      vz: rng.range(SNOW_DRIFT_Z_MIN, SNOW_DRIFT_Z_MAX),
      size: rng.range(SNOW_SIZE_MIN, SNOW_SIZE_MAX),
      phase: rng.range(0, Math.PI * 2),
      sway: rng.range(SNOW_SWAY_MIN, SNOW_SWAY_MAX),
      swaySpeed: rng.range(1.1, 2.2),
      rot: rng.range(-0.5, 0.5),
      rotSpeed: rng.range(-1.8, 1.8),
      age: 0,
      life: rng.range(SNOW_LIFE_MIN, SNOW_LIFE_MAX),
      alpha: rng.range(0.78, 1.0),
      color: tint,
    };
    storm.flakes.push(f);
    return f;
  }

  updateSnow(dt) {
    const s = this.snow;
    if (!s) return;
    s.age += dt;
    if (s.age >= SNOW_DURATION) {
      this.snow = null;
      return;
    }
    s.intensity = stormIntensity(s.age, SNOW_DURATION);
    if (s.age < SNOW_EMIT_END && s.flakes.length < SNOW_FLAKES_MAX) {
      s.acc = Math.min(30, s.acc + SNOW_SPAWN_RATE * dt);
      let guard = 0;
      while (s.acc >= 1 && s.flakes.length < SNOW_FLAKES_MAX && guard++ < 90) {
        s.acc -= 1;
        this.spawnSnowflake(s);
      }
    }
    const flakes = s.flakes;
    const floorY = s.floorY;
    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      f.age += dt;
      f.life -= dt;
      // gentle side-to-side flutter over the slow downward fall
      const sway = Math.sin(f.age * f.swaySpeed + f.phase) * f.sway;
      f.x += (f.vx + sway) * dt;
      f.y += (f.vy + Math.sin(f.age * 2.7 + f.phase) * 0.03) * dt;
      f.z += (f.vz + Math.cos(f.age * 1.9 + f.phase) * f.sway * 0.5) * dt;
      f.rot += f.rotSpeed * dt;
      if (f.life <= 0 || f.y < floorY - 0.04) {
        flakes[i] = flakes[flakes.length - 1];
        flakes.pop();
      }
    }
  }

  // Rain: fast falling rain streaks over the whole room for 20 seconds.
  fireRain(o, d, p0, def, sourceId) {
    const floorY = Number.isFinite(this.floorY) ? this.floorY : 0;
    const storm = { age: 0, floorY, intensity: 0, drops: [], acc: 0 };
    this.rain = storm;
    for (let i = 0; i < RAIN_PREWARM; i++) this.spawnRainDrop(storm, true);
    if (this.audio) {
      if (typeof this.audio.rain === 'function') this.audio.rain();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'rain', sourceId };
  }

  spawnRainDrop(storm, prewarm = false) {
    if (storm.drops.length >= RAIN_DROPS_MAX) return null;
    const rng = this.rng;
    const floorY = storm.floorY;
    const top = floorY + WEATHER_ROOM_TOP;
    const x = rng.range(WEATHER_ROOM_MIN_X, WEATHER_ROOM_MAX_X);
    const z = rng.range(WEATHER_ROOM_MIN_Z, WEATHER_ROOM_MAX_Z);
    const y = prewarm ? floorY + rng.range(0.15, top - floorY) : top + rng.range(0.0, 0.6);
    const speed = rng.range(RAIN_SPEED_MIN, RAIN_SPEED_MAX);
    const drop = {
      x,
      y,
      z,
      vx: rng.range(RAIN_WIND_X_MIN, RAIN_WIND_X_MAX), // slight diagonal rain slant
      vy: -speed,
      vz: rng.range(RAIN_WIND_Z_MIN, RAIN_WIND_Z_MAX),
      length: rng.range(RAIN_LENGTH_MIN, RAIN_LENGTH_MAX),
      width: rng.range(RAIN_WIDTH_MIN, RAIN_WIDTH_MAX),
      alpha: rng.range(0.55, 0.92),
      age: 0,
      life: rng.range(RAIN_LIFE_MIN, RAIN_LIFE_MAX),
      color: [0.72, 0.86, 1.0],
    };
    storm.drops.push(drop);
    return drop;
  }

  updateRain(dt) {
    const r = this.rain;
    if (!r) return;
    r.age += dt;
    if (r.age >= RAIN_DURATION) {
      this.rain = null;
      return;
    }
    r.intensity = stormIntensity(r.age, RAIN_DURATION);
    if (r.age < RAIN_EMIT_END && r.drops.length < RAIN_DROPS_MAX) {
      r.acc = Math.min(90, r.acc + RAIN_SPAWN_RATE * dt);
      let guard = 0;
      while (r.acc >= 1 && r.drops.length < RAIN_DROPS_MAX && guard++ < 140) {
        r.acc -= 1;
        this.spawnRainDrop(r);
      }
    }
    const drops = r.drops;
    const floorY = r.floorY;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.age += dt;
      d.life -= dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      if (d.life <= 0 || d.y < floorY + 0.01) {
        drops[i] = drops[drops.length - 1];
        drops.pop();
      }
    }
  }

  updateFlood(dt) {
    const f = this.flood;
    if (!f) return;
    f.age += dt;
    if (f.age >= FLOOD_TOTAL) {
      this.flood = null;
      return;
    }
    f.depth = floodDepthAt(f.age);
    f.level = f.floorY + f.depth;
    f.alpha = FLOOD_PEAK_ALPHA * floodAlphaAt(f.age);
    f.phase = floodPhaseAt(f.age);
    this.updateFloodFauna(f, dt);
  }

  // Fish & dolphins live inside the flood water: they spawn only once the
  // water is deep enough (and always strictly below the water level), swim in
  // horizontal loops inside the water column, and as the flood subsides they
  // sink with the shrinking water column down to the floor, fade out and
  // disappear before the water is gone.
  updateFloodFauna(f, dt) {
    const falling = f.phase === 'subsiding';
    // ---- spawn while the water is deep enough (rising + holding only) ----
    if (!falling) {
      if (f.depth >= FISH_SPAWN_DEPTH && f.fish.length < FISH_COUNT) {
        f.fishAcc += dt * FISH_SPAWN_RATE;
        while (f.fishAcc >= 1 && f.fish.length < FISH_COUNT) {
          f.fishAcc -= 1;
          const c = this.createFloodCreature(f, 'fish');
          if (c) {
            f.fish.push(c);
            f.spawnedFish += 1;
          }
        }
      } else {
        f.fishAcc = Math.min(f.fishAcc, 0.999);
      }
      if (f.depth >= DOLPHIN_SPAWN_DEPTH && f.dolphins.length < DOLPHIN_COUNT) {
        f.dolphinAcc += dt * DOLPHIN_SPAWN_RATE;
        while (f.dolphinAcc >= 1 && f.dolphins.length < DOLPHIN_COUNT) {
          f.dolphinAcc -= 1;
          const c = this.createFloodCreature(f, 'dolphin');
          if (c) {
            f.dolphins.push(c);
            f.spawnedDolphins += 1;
          }
        }
      } else {
        f.dolphinAcc = Math.min(f.dolphinAcc, 0.999);
      }
    }
    this.swimFloodCreatures(f.fish, f, dt);
    this.swimFloodCreatures(f.dolphins, f, dt);
  }

  // One new fish or dolphin placed inside the current water column — its
  // position is always below f.level (surface) and above the floor.
  createFloodCreature(f, kind) {
    const rng = this.rng;
    const isDolphin = kind === 'dolphin';
    const clearance = isDolphin ? DOLPHIN_CLEARANCE : FISH_CLEARANCE;
    const minHeight = isDolphin ? DOLPHIN_MIN_HEIGHT : FISH_MIN_HEIGHT;
    const [lo, hi] = floodFaunaYRange(f.level, f.floorY, clearance, minHeight);
    if (hi <= lo + 1e-4) return null;
    const orbit = isDolphin ? DOLPHIN_ORBIT : FISH_ORBIT;
    const colors = isDolphin ? DOLPHIN_COLORS : FISH_COLORS;
    const radiusX = rng.range(orbit.radiusMin, orbit.radiusMax);
    const c = {
      kind,
      cx: rng.range(orbit.xMin, orbit.xMax),
      cz: rng.range(orbit.zMin, orbit.zMax),
      radiusX,
      radiusZ: radiusX * rng.range(0.7, 1.1),
      dir: rng.next() < 0.5 ? -1 : 1,
      orbitSpeed: rng.range(orbit.speedMin, orbit.speedMax),
      phase: rng.range(0, Math.PI * 2),
      age: 0,
      yFrac: rng.range(orbit.yFracMin, orbit.yFracMax),
      bobAmp: rng.range(orbit.bobAmpMin, orbit.bobAmpMax),
      bobFreq: rng.range(orbit.bobFreqMin, orbit.bobFreqMax),
      bobPhase: rng.range(0, Math.PI * 2),
      pitchAmp: orbit.pitchAmp,
      rollAmp: orbit.rollAmp,
      size: rng.range(orbit.sizeMin, orbit.sizeMax),
      color: colors[Math.floor(rng.next() * colors.length)] || colors[0],
      wigglePhase: rng.range(0, Math.PI * 2),
      clearance,
      minHeight,
      x: 0, y: 0, z: 0,
      yaw: 0, pitch: 0, roll: 0,
      alpha: 0,
    };
    const th = c.dir * c.orbitSpeed * c.age + c.phase;
    c.x = c.cx + Math.cos(th) * c.radiusX;
    c.z = c.cz + Math.sin(th) * c.radiusZ;
    // spawn strictly below the water surface
    c.y = lo + (hi - lo) * rng.range(0.15, 0.9);
    const vx = -Math.sin(th) * c.radiusX * c.dir * c.orbitSpeed;
    const vz = Math.cos(th) * c.radiusZ * c.dir * c.orbitSpeed;
    c.yaw = Math.atan2(vx, vz);
    return c;
  }

  // Advances every fish / dolphin: horizontal orbit, gentle vertical bob
  // (clamped strictly below the water surface and above the floor), pitch and
  // roll sway, fade-in on spawn, then sinking + fading out as the water drops.
  swimFloodCreatures(list, f, dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i];
      c.age += dt;
      const th = c.dir * c.orbitSpeed * c.age + c.phase;
      c.x = c.cx + Math.cos(th) * c.radiusX;
      c.z = c.cz + Math.sin(th) * c.radiusZ;
      const vx = -Math.sin(th) * c.radiusX * c.dir * c.orbitSpeed;
      const vz = Math.cos(th) * c.radiusZ * c.dir * c.orbitSpeed;
      c.yaw = Math.atan2(vx, vz);
      // vertical: a fraction of the current water column + gentle bob; when the
      // water subsides the shrinking column carries the creature down with it
      const [lo, hi] = floodFaunaYRange(f.level, f.floorY, c.clearance, c.minHeight);
      const swimY =
        f.floorY + f.depth * c.yFrac + Math.sin(c.age * c.bobFreq + c.bobPhase) * c.bobAmp;
      c.y = Math.max(lo, Math.min(swimY, hi));
      c.pitch = Math.sin(c.age * c.bobFreq + c.bobPhase + 1.3) * c.pitchAmp;
      c.roll = Math.sin(c.age * c.bobFreq * 0.7 + c.bobPhase) * c.rollAmp;
      // visibility: fades in quickly, sinks with the water, fades out at the end
      const fade = floodFaunaFade(f.depth, c.clearance, c.minHeight);
      const appear = Math.min(1, c.age / 0.25);
      c.alpha = Math.min(appear, fade);
      if (!(fade > 0) || !(f.depth > 0)) {
        // water too shallow for this creature: it has reached the floor and is gone
        list[i] = list[list.length - 1];
        list.pop();
      }
    }
  }

  // ------------------------------------------------------- Come Over Here ---
  // Scorpion-style spear on a metal chain: a steel spear head shoots out from
  // 22 cm in front of the player at 16 m/s trailing chain links. If it hits a
  // planet or spaceship it locks on, reels the object smoothly to the player
  // over 0.7 s and then the object explodes. A miss retracts and disappears.
  fireComeOverHere(o, d, p0, def, sourceId) {
    const ox = o[0] + d[0] * COMEOVERHERE_ANCHOR_OFFSET;
    const oy = o[1] + d[1] * COMEOVERHERE_ANCHOR_OFFSET;
    const oz = o[2] + d[2] * COMEOVERHERE_ANCHOR_OFFSET;
    this.projectiles.spawnComeOverHereSpear(ox, oy, oz, d, {
      speed: def.speed,
      maxRange: def.maxRange,
      radius: def.radius,
      pullTime: def.pullTime,
    });
    if (this.audio) {
      if (typeof this.audio.comeoverhere === 'function') this.audio.comeoverhere();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'comeoverhere', sourceId };
  }

  // ---------------------------------------------------------------- Wind -----
  // Autumn wind: drifts autumn leaves across the whole room, pushed slowly by
  // a wind blowing from ONE random direction that stays exactly the same for
  // all 20 seconds. Harmless (no damage/score/knockback).
  fireWind(o, d, p0, def, sourceId) {
    const floorY = Number.isFinite(this.floorY) ? this.floorY : 0;
    const angle = this.rng.range(0, Math.PI * 2);
    const dir = windDirectionForAngle(angle);
    const storm = {
      age: 0,
      floorY,
      angle,
      dx: dir.dx,
      dz: dir.dz,
      speed: WIND_SPEED,
      intensity: 0,
      leaves: [],
      acc: 0,
    };
    this.wind = storm;
    for (let i = 0; i < WIND_PREWARM; i++) this.spawnWindLeaf(storm, true);
    if (this.audio) {
      if (typeof this.audio.wind === 'function') this.audio.wind();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'wind', direction: [dir.dx, 0, dir.dz], sourceId };
  }

  spawnWindLeaf(storm, prewarm = false) {
    if (storm.leaves.length >= WIND_LEAVES_MAX) return null;
    const rng = this.rng;
    const floorY = storm.floorY;
    const top = floorY + WEATHER_ROOM_TOP;
    const x = rng.range(WEATHER_ROOM_MIN_X, WEATHER_ROOM_MAX_X);
    const z = rng.range(WEATHER_ROOM_MIN_Z, WEATHER_ROOM_MAX_Z);
    const y = prewarm ? floorY + rng.range(0.25, top - floorY) : top + rng.range(-0.25, 0.35);
    const col = WIND_LEAF_COLORS[rng.int(0, WIND_LEAF_COLORS.length - 1)];
    const leaf = {
      x,
      y,
      z,
      follow: rng.range(WIND_FOLLOW_MIN, WIND_FOLLOW_MAX),
      vy: -rng.range(WIND_FALL_SPEED_MIN, WIND_FALL_SPEED_MAX), // slow autumn fall
      phase: rng.range(0, Math.PI * 2),
      sway: rng.range(WIND_SWAY_MIN, WIND_SWAY_MAX),
      swaySpeed: rng.range(1.4, 2.8),
      flutterSpeed: rng.range(2.0, 3.4),
      rot: rng.range(-Math.PI, Math.PI),
      rotSpeed: rng.range(-2.4, 2.4),
      size: rng.range(WIND_SIZE_MIN, WIND_SIZE_MAX),
      age: 0,
      life: rng.range(WIND_LIFE_MIN, WIND_LIFE_MAX),
      alpha: rng.range(0.82, 1.0),
      color: [col[0], col[1], col[2]],
    };
    storm.leaves.push(leaf);
    return leaf;
  }

  updateWind(dt) {
    const w = this.wind;
    if (!w) return;
    w.age += dt;
    if (w.age >= WIND_DURATION) {
      this.wind = null;
      return;
    }
    w.intensity = windIntensityAt(w.age);
    if (w.age < WIND_EMIT_END && w.leaves.length < WIND_LEAVES_MAX) {
      w.acc = Math.min(30, w.acc + WIND_SPAWN_RATE * dt);
      let guard = 0;
      while (w.acc >= 1 && w.leaves.length < WIND_LEAVES_MAX && guard++ < 90) {
        w.acc -= 1;
        this.spawnWindLeaf(w);
      }
    }
    const leaves = w.leaves;
    const floorY = w.floorY;
    // The wind direction (w.dx, w.dz) is chosen once in fireWind and never
    // changes during the whole 20 s storm; every leaf is pushed along it.
    const dirX = w.dx, dirZ = w.dz;
    const perpX = -dirZ, perpZ = dirX;
    for (let i = leaves.length - 1; i >= 0; i--) {
      const f = leaves[i];
      f.age += dt;
      f.life -= dt;
      const gust = 1 + 0.12 * Math.sin(f.age * 1.3 + w.angle);
      const windSpeed = w.speed * f.follow * gust;
      const sway = Math.sin(f.age * f.swaySpeed + f.phase) * f.sway;
      f.x += (dirX * windSpeed + perpX * sway) * dt;
      f.z += (dirZ * windSpeed + perpZ * sway) * dt;
      f.y += (f.vy + Math.cos(f.age * f.flutterSpeed + f.phase) * 0.03) * dt;
      f.rot += f.rotSpeed * dt;
      if (
        f.life <= 0 ||
        f.y < floorY + 0.02 ||
        f.x < WEATHER_ROOM_MIN_X - 3 || f.x > WEATHER_ROOM_MAX_X + 3 ||
        f.z < WEATHER_ROOM_MIN_Z - 3 || f.z > WEATHER_ROOM_MAX_Z + 3
      ) {
        leaves[i] = leaves[leaves.length - 1];
        leaves.pop();
      }
    }
  }

  updateWeather(dt) {
    this.updateFlood(dt);
    this.updateSnow(dt);
    this.updateRain(dt);
    this.updateWind(dt);
  }

  // Kitty: not really a weapon — a harmless magical makeover. Firing it turns
  // every planet currently in play into a differently coloured mirror-metallic
  // anime-cat-head planet (KITTY_VS/FS + environment mapping) and starts a
  // KITTY_DURATION = 20 s timer; planets spawned during the makeover also get
  // their own kitty colour. When the 20 s end, every planet's kitty style is
  // cleared (other makeovers stay), kittyActive + palette index reset and
  // game.kitty becomes null. Firing again before then restarts the timer.
  fireKitty(o, d, p0, def, sourceId) {
    const rng = this.rng;
    this.kittyActive = true;
    this.kitty = { age: 0, duration: KITTY_DURATION };
    let applied = 0;
    for (const p of this.planets) {
      p.kitty = createKittyStyle(this.kittyNextColor, rng.range(0, 100));
      this.kittyNextColor = (this.kittyNextColor + 1) % KITTY_COLORS.length;
      applied++;
    }
    if (this.audio) {
      if (typeof this.audio.kitty === 'function') this.audio.kitty();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'kitty', planets: applied, sourceId };
  }

  // Advances the Kitty makeover timer. After KITTY_DURATION = 20 s the effect
  // ends: every planet's kitty style is removed, kittyActive is cleared, the
  // palette index restarts at 0 and game.kitty becomes null, so future planets
  // spawn normal (planets carrying another makeover such as Disco keep it).
  updateKitty(dt) {
    const k = this.kitty;
    if (!k) return;
    k.age += dt;
    if (k.age >= KITTY_DURATION) {
      this.kitty = null;
      this.kittyActive = false;
      this.kittyNextColor = 0;
      for (const p of this.planets) p.kitty = null;
    }
  }

  // Roodooken: a Street-Fighter-style energy fireball — a white 20 cm core ball
  // inside a transparent electric-blue animated sphere. It flies straight and
  // on hitting a planet it shoves that planet exactly 50 cm away from the
  // player over a smooth ease-out shove and deals 1 damage: three hits explode
  // a fresh planet (3 HP). Three fireballs per crystal.
  fireRoodooken(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const muzzle = [o[0] + d[0] * 0.36, o[1] + d[1] * 0.36, o[2] + d[2] * 0.36];
    this.projectiles.spawnRoodooken(muzzle[0], muzzle[1], muzzle[2], d, {
      speed: def.speed * rng.range(0.97, 1.03),
      radius: def.radius,
      life: def.life,
      spin: rng.range(0, Math.PI * 2),
      spinRate: def.spinRate,
      seed: rng.range(0, 100),
      origin: [o[0], o[1], o[2]], // player/thrower origin defines the push direction
    });
    if (this.audio) {
      if (typeof this.audio.roodooken === 'function') this.audio.roodooken();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'roodooken', sourceId };
  }

  // Starts a 50 cm shove of `planet` directly away from `origin` (the player).
  // Called for every non-lethal Roodooken hit; the lethal third hit explodes
  // the planet instead.
  pushPlanetFromPlayer(planet, origin, fallbackDir = null) {
    let dx = planet.x - origin[0];
    let dy = planet.y - origin[1];
    let dz = planet.z - origin[2];
    let len = Math.hypot(dx, dy, dz);
    if (len < 1e-5) {
      dx = fallbackDir ? fallbackDir[0] : 0;
      dy = fallbackDir ? fallbackDir[1] : 0;
      dz = fallbackDir ? fallbackDir[2] : -1;
      len = Math.hypot(dx, dy, dz) || 1;
    }
    dx /= len;
    dy /= len;
    dz /= len;
    if (!planet.roodookenPushes) planet.roodookenPushes = [];
    planet.roodookenPushes.push({
      dx,
      dy,
      dz,
      distance: ROODOUKEN_PUSH_DISTANCE,
      applied: 0,
      elapsed: 0,
      duration: ROODOUKEN_PUSH_TIME,
    });
    return { dx, dy, dz, distance: ROODOUKEN_PUSH_DISTANCE };
  }

  // Advances all active Roodooken shoves with a snappy ease-out curve. Each
  // shove moves the planet exactly `distance` (0.5 m) along its push vector.
  updateRoodookenPushes(dt) {
    for (const p of this.planets) {
      if (p.frozen) continue; // Mister Freeze: shoves pause in place
      const pushes = p.roodookenPushes;
      if (!pushes || pushes.length === 0) continue;
      for (let i = pushes.length - 1; i >= 0; i--) {
        const q = pushes[i];
        q.elapsed += dt;
        const t = q.duration > 0 ? Math.min(1, q.elapsed / q.duration) : 1;
        const target = q.distance * roodookenPushEase(t);
        const delta = target - q.applied;
        if (delta > 0) {
          p.x += q.dx * delta;
          p.y += q.dy * delta;
          p.z += q.dz * delta;
          q.applied = target;
        }
        if (t >= 1) pushes.splice(i, 1);
      }
    }
  }

  // Little electric-blue / white energy sparks shed by flying Roodookens.
  emitRoodookenTrails(dt) {
    const list = this.projectiles.roodookens;
    if (!list || list.length === 0) return;
    if (!this.effects || typeof this.effects.addParticle !== 'function') return;
    const rng = this.rng;
    for (const a of list) {
      a.trailAcc = (a.trailAcc || 0) + dt;
      let guard = 0;
      while (a.trailAcc >= 0.022 && guard++ < 6) {
        a.trailAcc -= 0.022;
        const white = rng.next() < 0.35;
        const life = rng.range(0.22, 0.48);
        const back = rng.range(0.25, 0.85);
        this.effects.addParticle({
          x: a.x + rng.range(-0.08, 0.08),
          y: a.y + rng.range(-0.08, 0.08),
          z: a.z + rng.range(-0.08, 0.08),
          vx: a.vx * 0.12 - a.dx * back + rng.range(-0.25, 0.25),
          vy: a.vy * 0.12 - a.dy * back + rng.range(-0.22, 0.28),
          vz: a.vz * 0.12 - a.dz * back + rng.range(-0.25, 0.25),
          size: rng.range(0.035, 0.085),
          r: white ? 0.92 : 0.12 + rng.range(0, 0.12),
          g: white ? 0.97 : 0.5 + rng.range(0, 0.16),
          b: 1.0,
          a: rng.range(0.65, 0.95),
          life,
          maxLife: life,
          drag: 2.0,
          gravity: 0,
        });
      }
    }
  }

  // ---------------------------------------------------------------- Rift -----
  // Fires a fast dark-violet rift-bolt that tears open a jagged black-and-purple
  // hole in the fabric of space (purple dimensional-rift look). A planet or
  // spaceship hit is pulled into the tear while its size animates to zero, then
  // it is deleted WITHOUT exploding (no debris, no fireball, no explosion
  // sound). A miss still tears space open where the bolt's range ends or on the
  // real floor. The tear stays open for RIFT_DURATION (3.15 s) and then seals.
  fireRift(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const muzzle = [o[0] + d[0] * 0.34, o[1] + d[1] * 0.34, o[2] + d[2] * 0.34];
    this.projectiles.spawnRiftBolt(muzzle[0], muzzle[1], muzzle[2], d, {
      speed: def.speed,
      radius: def.radius,
      maxRange: def.range,
      seed: rng.range(0, 10),
    });
    if (this.audio) {
      if (typeof this.audio.rift === 'function') this.audio.rift();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'rift', sourceId };
  }

  // Releases a half-sucked target (e.g. when a new Rift replaces the old tear).
  releaseRiftTarget(rift) {
    if (!rift || !rift.target) return;
    const t = rift.target;
    if (rift.targetKind === 'planet') {
      t.riftSucking = false;
      t.suckScale = 1;
    } else if (rift.targetKind === 'ship') {
      t.riftSucking = false;
      t.riftScale = 1;
    }
    rift.target = null;
    rift.targetKind = null;
  }

  openRiftAt(pos, target, targetKind, bolt) {
    if (this.rift) this.releaseRiftTarget(this.rift);
    const rng = this.rng;
    let cx = pos[0], cy = pos[1], cz = pos[2];
    if (target) {
      // float the tear slightly toward the thrower from the impact point
      const ax = (bolt ? bolt.ox : pos[0]) - pos[0];
      const ay = (bolt ? bolt.oy : pos[1]) - pos[1];
      const az = (bolt ? bolt.oz : pos[2]) - pos[2];
      const l = Math.hypot(ax, ay, az);
      if (l > 1e-5) {
        cx += (ax / l) * RIFT_RIM_OFFSET;
        cy += (ay / l) * RIFT_RIM_OFFSET;
        cz += (az / l) * RIFT_RIM_OFFSET;
      }
      if (targetKind === 'planet') {
        target.vx = 0;
        target.vy = 0;
        target.vz = 0;
        target.cupid = null; // the rift yank overrides Cupid's drift
        if (target.roodookenPushes) target.roodookenPushes.length = 0;
        target.riftSucking = true;
        target.suckScale = 1;
      } else {
        target.riftSucking = true;
        target.riftScale = 1;
      }
    }
    this.rift = {
      x: cx,
      y: cy,
      z: cz,
      age: 0,
      duration: RIFT_DURATION,
      open: 0,
      seed: bolt && Number.isFinite(bolt.seed) ? bolt.seed : rng.range(0, 10),
      target: target || null,
      targetKind: targetKind || null,
      suckAge: 0,
      suckTime: RIFT_SUCK_TIME,
      suckFromX: target ? target.x : 0,
      suckFromY: target ? target.y : 0,
      suckFromZ: target ? target.z : 0,
      swallowed: false,
    };
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst([cx, cy, cz], RIFT_COLOR, 14, rng);
    }
    return this.rift;
  }

  updateRift(dt) {
    const r = this.rift;
    if (!r) return;
    r.age += dt;
    r.open = riftOpenAmount(r.age);
    if (r.target) {
      const t = r.target;
      const alive = r.targetKind === 'planet' ? this.planets.includes(t) : this.ships.includes(t);
      if (!alive) {
        // something else removed the target mid-suck: tear just stays open
        r.target = null;
        r.targetKind = null;
      } else {
        r.suckAge += dt;
        const u = Math.min(1, r.suckAge / r.suckTime);
        const e = riftSuckEase(u);
        t.x = r.suckFromX + (r.x - r.suckFromX) * e;
        t.y = r.suckFromY + (r.y - r.suckFromY) * e;
        t.z = r.suckFromZ + (r.z - r.suckFromZ) * e;
        const scale = Math.max(0, 1 - e);
        if (r.targetKind === 'planet') {
          t.suckScale = scale;
          t.vx = 0;
          t.vy = 0;
          t.vz = 0;
        } else {
          t.riftScale = scale;
        }
        if (u >= 1) {
          // fully inside the tear: deleted silently — no explosion, no debris
          t.riftSucking = false;
          if (r.targetKind === 'planet') {
            this.removePlanet(t);
            this.score += PLANET_SCORE;
            this.destroyed += 1;
            this.pendingSpawns += 1;
            if (this.destroyed % 5 === 0 && this.maxPlanets < MAX_PLANETS) this.maxPlanets++;
            this.fill();
          } else {
            const idx = this.ships.indexOf(t);
            if (idx >= 0) this.ships.splice(idx, 1);
            this.score += SHIP_SCORE;
            this.destroyed += 1;
            this.shipsDestroyed += 1;
          }
          if (this.audio && typeof this.audio.riftSwallow === 'function') this.audio.riftSwallow();
          if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
            this.effects.spawnColorBurst([r.x, r.y, r.z], RIFT_COLOR, 16, this.rng);
          }
          r.target = null;
          r.targetKind = null;
          r.swallowed = true;
        }
      }
    }
    if (r.age >= r.duration) this.rift = null;
  }

  // ---------------------------------------------------------------- Spin -----
  // Fires a fast mint-jade vortex bolt that wraps a planet or spaceship in a
  // spinning vortex: the target spins around its vertical axis faster and
  // faster while its vertical scale squashes it flat into a disc, then it goes
  // "pop" with a short sound and a burst of particles only, is deleted, and
  // never explodes (no fireball, no debris, no explosion sound, no HP damage).
  // A missed bolt just fizzles out; one spin effect at a time (a new hit
  // releases the old target with its shape restored).
  fireSpin(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const muzzle = [o[0] + d[0] * 0.34, o[1] + d[1] * 0.34, o[2] + d[2] * 0.34];
    this.projectiles.spawnSpinBolt(muzzle[0], muzzle[1], muzzle[2], d, {
      speed: def.speed,
      radius: def.radius,
      maxRange: def.range,
      seed: rng.range(0, 10),
    });
    if (this.audio) {
      if (typeof this.audio.spin === 'function') this.audio.spin();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'spin', sourceId };
  }

  // Releases a target that was mid-spin (restores its shape and rotation).
  releaseSpinTarget(spinFx) {
    if (!spinFx || !spinFx.target) return;
    const t = spinFx.target;
    t.spinActive = false;
    t.spinSquash = 1;
    t.spinAngle = 0;
    spinFx.target = null;
  }

  startSpin(target, targetKind, bolt) {
    if (this.spin) this.releaseSpinTarget(this.spin);
    const rng = this.rng;
    if (targetKind === 'planet') {
      target.vx = 0;
      target.vy = 0;
      target.vz = 0;
      target.cupid = null; // the spin overrides Cupid's slow drift
      if (target.roodookenPushes) target.roodookenPushes.length = 0;
    }
    target.spinActive = true;
    target.spinAngle = 0;
    target.spinSquash = 1;
    const radius = targetKind === 'planet' ? target.radius : (target.boundR || 0.3);
    this.spin = {
      target,
      targetKind,
      x: target.x,
      y: target.y,
      z: target.z,
      radius,
      age: 0,
      duration: SPIN_FLATTEN_TIME,
      progress: 0,
      angle: 0,
      speed: SPIN_START_RATE,
      seed: bolt && Number.isFinite(bolt.seed) ? bolt.seed : rng.range(0, 10),
    };
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst([target.x, target.y, target.z], SPIN_COLOR, 12, rng);
    }
    return this.spin;
  }

  updateSpin(dt) {
    const s = this.spin;
    if (!s) return;
    const t = s.target;
    const alive = t && (s.targetKind === 'planet' ? this.planets.includes(t) : this.ships.includes(t));
    if (!alive) {
      // something else removed the target mid-spin: stop quietly
      s.target = null;
      this.spin = null;
      return;
    }
    s.age += dt;
    const u = Math.min(1, s.age / s.duration);
    s.progress = u;
    // spin faster and faster (linearly ramping angular speed) — integrate angle
    s.speed = spinRateAt(u);
    s.angle += s.speed * dt;
    t.spinAngle = s.angle;
    t.spinSquash = spinSquashAt(u);
    if (s.targetKind === 'planet') {
      t.vx = 0;
      t.vy = 0;
      t.vz = 0;
    }
    s.x = t.x;
    s.y = t.y;
    s.z = t.z;
    if (u >= 1) {
      // flattened into a paper-thin disc: go "pop" with particles only
      const pos = [t.x, t.y, t.z];
      const rng = this.rng;
      t.spinActive = false;
      if (s.targetKind === 'planet') {
        this.removePlanet(t);
        this.score += PLANET_SCORE;
        this.destroyed += 1;
        this.pendingSpawns += 1;
        if (this.destroyed % 5 === 0 && this.maxPlanets < MAX_PLANETS) this.maxPlanets++;
        this.fill();
      } else {
        const idx = this.ships.indexOf(t);
        if (idx >= 0) this.ships.splice(idx, 1);
        this.score += SHIP_SCORE;
        this.destroyed += 1;
        this.shipsDestroyed += 1;
      }
      if (this.audio && typeof this.audio.spinPop === 'function') this.audio.spinPop();
      if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
        // "just particles": a mint vortex burst plus a burst in the target's
        // own primary colour, so it reads as the object popping into dust.
        this.effects.spawnColorBurst(pos, SPIN_COLOR, 26, rng);
        const pal = s.targetKind === 'planet'
          ? (PLANET_TYPES[t.type] && PLANET_TYPES[t.type].palette ? PLANET_TYPES[t.type].palette[0] : null)
          : (t.def && t.def.palette ? t.def.palette[0] : null);
        if (pal) this.effects.spawnColorBurst(pos, pal, 18, rng);
      }
      s.target = null;
      this.spin = null;
    }
  }

  // --------------------------------------------------------------- Dance -----
  // Harmless party "weapon": plays a little synth drum & bass melody and makes
  // every planet in the room bounce up and down (plus a playful rock) on the
  // beat for DANCE_DURATION (8 s at 174 BPM). Purely visual — no damage, no
  // knockback, no score; newly spawned planets join in automatically.
  fireDance(o, d, p0, def, sourceId) {
    const rng = this.rng;
    this.dance = {
      age: 0,
      duration: DANCE_DURATION,
      bpm: DANCE_BPM,
      beat: DANCE_BEAT,
      hopHeight: DANCE_HOP_HEIGHT,
      intensity: 0,
      beatIndex: 0,
      seed: rng.range(0, 10),
    };
    if (this.audio) {
      if (typeof this.audio.dance === 'function') this.audio.dance();
      else if (typeof this.audio.pickup === 'function') this.audio.pickup();
    }
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst(
        [o[0] + d[0] * 0.5, o[1] + d[1] * 0.5, o[2] + d[2] * 0.5],
        DANCE_COLOR,
        16,
        rng
      );
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'dance', sourceId };
  }

  // Stops the party and settles every planet back to its resting height.
  clearDance() {
    for (const p of this.planets) {
      p.danceY = 0;
      p.danceRoll = 0;
    }
    this.dance = null;
  }

  updateDance(dt) {
    const dance = this.dance;
    if (!dance) return;
    dance.age += dt;
    if (dance.age >= dance.duration) {
      this.clearDance();
      return;
    }
    dance.intensity = danceIntensityAt(dance.age);
    const phase = danceBeatPhase(dance.age, dance.beat);
    const hop = danceHop(phase);
    const sway = Math.sin(phase * Math.PI * 2);
    dance.beatIndex = Math.floor(dance.age / dance.beat);
    for (const p of this.planets) {
      if (p.frozen) continue; // Mister Freeze: dance pose holds in place
      p.danceY = hop * DANCE_HOP_HEIGHT * (p.danceAmp ?? 1) * dance.intensity;
      p.danceRoll = sway * (p.danceTilt ?? DANCE_SWAY) * dance.intensity;
    }
  }

  // ----------------------------------------------------------- Ascension -----
  // Light beams from above the ceiling hover over every planet, then lift the
  // planets straight upward in a floaty ease-in-out until they rise above the
  // ceiling (floorY + ASCENSION_CEILING_HEIGHT + ASCENSION_EXIT_MARGIN), where
  // they vanish in a burst of light. They never explode (no fireball, no
  // debris, no explosion sound, no HP damage); capturing still awards +100 per
  // planet and queues replacements (spawns pause until the beams fade).
  fireAscension(o, d, p0, def, sourceId) {
    const rng = this.rng;
    if (this.ascension) this.releaseAscension();
    const ceilingY = this.floorY + ASCENSION_CEILING_HEIGHT;
    const targets = this.planets.slice();
    for (const p of targets) {
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.cupid = null; // the light lifts it straight up, overriding Cupid's drift
      if (p.roodookenPushes) p.roodookenPushes.length = 0;
      p.burnTimer = 0; // pending flames are washed away by the light
      p.burnDir = null;
      p.ascending = true;
      p.ascended = false;
      p.ascendFromX = p.x;
      p.ascendFromY = p.y;
      p.ascendFromZ = p.z;
    }
    this.ascension = {
      age: 0,
      duration: ASCENSION_DURATION,
      hoverTime: ASCENSION_HOVER_TIME,
      riseTime: ASCENSION_RISE_TIME,
      ceilingY,
      exitY: ceilingY + ASCENSION_EXIT_MARGIN,
      beamAlpha: 0,
      targets,
      total: targets.length,
      vanished: 0,
      seed: rng.range(0, 10),
    };
    if (targets.length > 0) {
      this.spawnPause = Math.max(this.spawnPause, ASCENSION_DURATION);
    }
    if (this.audio) {
      if (typeof this.audio.ascension === 'function') this.audio.ascension();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      for (const p of targets) {
        this.effects.spawnColorBurst([p.x, p.y, p.z], ASCENSION_COLOR, 10, rng);
      }
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'ascension', sourceId };
  }

  // Cancels an active Ascension (e.g. a new one replaces it, or the imploder /
  // annihilator takes over): planets stop rising where they are.
  releaseAscension() {
    const a = this.ascension;
    if (!a) return;
    for (const p of a.targets) {
      if (p) p.ascending = false;
    }
    a.targets.length = 0;
    this.ascension = null;
  }

  updateAscension(dt) {
    const a = this.ascension;
    if (!a) return;
    a.age += dt;
    const ceilingY = this.floorY + ASCENSION_CEILING_HEIGHT;
    const exitY = ceilingY + ASCENSION_EXIT_MARGIN;
    a.ceilingY = ceilingY;
    a.exitY = exitY;
    a.beamAlpha = ascensionBeamAlpha(a.age);
    for (let i = a.targets.length - 1; i >= 0; i--) {
      const p = a.targets[i];
      if (!this.planets.includes(p)) {
        p.ascending = false;
        a.targets.splice(i, 1);
        continue;
      }
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.x = p.ascendFromX;
      p.z = p.ascendFromZ;
      p.y = ascensionPlanetY(a.age, p.ascendFromY, exitY);
      if (a.age >= a.hoverTime + a.riseTime - 1e-9) {
        // risen above the ceiling: vanish in a burst of light — no explosion
        const pos = [p.x, p.y, p.z];
        p.ascending = false;
        p.ascended = true;
        a.targets.splice(i, 1);
        this.removePlanet(p);
        this.score += PLANET_SCORE;
        this.destroyed += 1;
        this.pendingSpawns += 1;
        if (this.destroyed % 5 === 0 && this.maxPlanets < MAX_PLANETS) this.maxPlanets++;
        this.fill();
        a.vanished += 1;
        if (this.audio && typeof this.audio.ascensionGone === 'function') this.audio.ascensionGone();
        if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
          this.effects.spawnColorBurst(pos, ASCENSION_COLOR, 24, this.rng);
        }
      }
    }
    if (a.targets.length === 0 || a.age >= a.duration + 0.5) {
      this.ascension = null;
    }
  }

  // -------------------------------------------------------------- Sakura -----
  // Spawns a big cherry blossom tree on the real floor in front of the player
  // (SAKURA_DISTANCE along the horizontal aim, clamped inside the room) with
  // soft pink petals slowly drifting down from its crown for 20 s. Harmless
  // room-scale scenery "weapon": no damage, knockback, score or debris.
  fireSakura(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const spot = sakuraTreeSpot(o, d, this.floorY);
    const s = {
      x: spot[0],
      y: spot[1],
      z: spot[2],
      age: 0,
      duration: SAKURA_DURATION,
      grow: 0,
      alpha: 0,
      yaw: rng.range(0, Math.PI * 2),
      emitAcc: 0,
      emitted: 0,
      seed: rng.range(0, 10),
      petals: [],
    };
    this.sakura = s;
    // Prewarm petals already drifting through and below the crown.
    for (let i = 0; i < SAKURA_PREWARM; i++) {
      const p = this.spawnSakuraPetal(s);
      if (i % 2 === 1) {
        const k = rng.range(0.3, 0.95);
        p.y = s.y + SAKURA_CANOPY_BASE + k * (SAKURA_TREE_HEIGHT - SAKURA_CANOPY_BASE - 0.25);
        const ang = rng.range(0, Math.PI * 2);
        const rr = rng.range(0, SAKURA_CANOPY_RADIUS) * (1.0 - 0.45 * k * k);
        p.x = s.x + Math.cos(ang) * rr;
        p.z = s.z + Math.sin(ang) * rr;
      }
    }
    if (this.audio) {
      if (typeof this.audio.sakura === 'function') this.audio.sakura();
      else if (typeof this.audio.pickup === 'function') this.audio.pickup();
    }
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst([s.x, s.y + 1.5, s.z], SAKURA_COLOR, 20, rng);
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'sakura', sourceId };
  }

  // One new petal inside the canopy, slowly starting to drift down.
  spawnSakuraPetal(s) {
    const rng = this.rng;
    const ang = rng.range(0, Math.PI * 2);
    const top = rng.range(0.05, 0.92); // 0 = canopy base, 1 = crown top
    const h = SAKURA_CANOPY_BASE + top * (SAKURA_TREE_HEIGHT - SAKURA_CANOPY_BASE);
    // the crown is widest around the middle and tapers toward the top
    const taper = 1.0 - 0.42 * Math.max(0, top - 0.55) / 0.45;
    const rad = Math.sqrt(rng.next()) * SAKURA_CANOPY_RADIUS * taper;
    const col = SAKURA_PETAL_COLORS[Math.floor(rng.next() * SAKURA_PETAL_COLORS.length)] || SAKURA_PETAL_COLORS[0];
    const p = {
      x: s.x + Math.cos(ang) * rad,
      y: s.y + h,
      z: s.z + Math.sin(ang) * rad,
      vx: rng.range(-0.045, 0.045),
      vz: rng.range(-0.045, 0.045),
      vy: -rng.range(SAKURA_PETAL_FALL_MIN, SAKURA_PETAL_FALL_MAX),
      swayAmp: rng.range(0.035, 0.1),
      swayFreq: rng.range(0.8, 1.9),
      phase: rng.range(0, Math.PI * 2),
      rot: rng.range(0, Math.PI * 2),
      spin: rng.range(-1.5, 1.5),
      size: rng.range(0.048, 0.085),
      color: col,
      age: 0,
      life: rng.range(9, 14),
      alpha: 1,
    };
    s.petals.push(p);
    return p;
  }

  updateSakura(dt, ctx) {
    const s = this.sakura;
    if (!s) return;
    s.age += dt;
    if (s.age >= s.duration) {
      this.sakura = null;
      return;
    }
    s.grow = sakuraGrowAt(s.age);
    s.alpha = sakuraAlphaAt(s.age);
    const floorY = Number.isFinite(ctx && ctx.floorY) ? ctx.floorY : s.y;
    // shed new petals slowly from the canopy until SAKURA_EMIT_END
    if (s.age < SAKURA_EMIT_END) {
      s.emitAcc += dt * SAKURA_PETAL_RATE;
      while (s.emitAcc >= 1) {
        s.emitAcc -= 1;
        if (s.petals.length < SAKURA_PETALS_MAX) {
          this.spawnSakuraPetal(s);
          s.emitted += 1;
        }
      }
    }
    // petals drift, sway and spin slowly downward; they settle on the real floor
    const petals = s.petals;
    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.age += dt;
      p.x += (p.vx + Math.sin(p.age * p.swayFreq + p.phase) * p.swayAmp) * dt;
      p.z += (p.vz + Math.cos(p.age * p.swayFreq * 0.8 + p.phase) * p.swayAmp) * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      const fading = Math.min(1, (p.life - p.age) / 0.8);
      const settle = Math.max(0, Math.min(1, (p.y - floorY) / 0.25));
      p.alpha = Math.max(0, Math.min(1, fading * settle));
      if (p.y <= floorY + 0.012 || p.age >= p.life) {
        petals[i] = petals[petals.length - 1];
        petals.pop();
      }
    }
  }

  // -------------------------------------------------------------- Disco -----
  // Harmless party makeover: turns every planet in play (and every planet
  // spawned during the party) into a spinning mirror-ball planet (DISCO_VS/FS),
  // starts a looping synthesized disco groove (re-triggered every
  // DISCO_LOOP_SECONDS, with the final pass cut to the remaining time) and
  // sends coloured spotlight cones sweeping through the room (game.disco.beams
  // rendered with DISCO_BEAM_VS/FS). The whole effect lasts DISCO_DURATION =
  // 20 s; when it ends the makeover, cones and groove clear and planets return
  // to normal. Single trigger per crystal (1 ammo).
  fireDisco(o, d, p0, def, sourceId) {
    const rng = this.rng;
    this.discoActive = true;
    let applied = 0;
    for (const p of this.planets) {
      p.disco = createDiscoStyle(rng.range(0, 100), p.colors && p.colors[0]);
      applied++;
    }
    const seed = rng.range(0, 10);
    this.disco = {
      age: 0,
      duration: DISCO_DURATION,
      seed,
      intensity: 0,
      nextMusicAt: DISCO_LOOP_SECONDS,
      loops: 0,
      beams: buildDiscoBeams(0, this.floorY, seed),
    };
    if (this.audio) {
      if (typeof this.audio.disco === 'function') this.audio.disco(DISCO_DURATION);
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst(
        [o[0] + d[0] * 0.6, o[1] + d[1] * 0.6, o[2] + d[2] * 0.6],
        DISCO_COLOR,
        20,
        rng
      );
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'disco', planets: applied, sourceId };
  }

  // Advances the disco: light intensity ramps up over DISCO_FADE_IN, holds,
  // then fades out over the final DISCO_FADE_OUT second; the coloured
  // spotlight cones keep sweeping (rebuilt from the pure buildDiscoBeams
  // helper) and the groove is re-triggered every loop with its duration limited
  // to the time remaining. At DISCO_DURATION the party ends: the makeover is
  // removed from every planet, discoActive is cleared and game.disco becomes
  // null (stopping the beams and any further music triggers).
  updateDisco(dt) {
    const d = this.disco;
    if (!d) return;
    d.age += dt;
    if (d.age >= DISCO_DURATION) {
      this.discoActive = false;
      this.disco = null;
      for (const p of this.planets) p.disco = null;
      return;
    }
    d.intensity = discoIntensityAt(d.age);
    d.beams = buildDiscoBeams(d.age, this.floorY, d.seed);
    while (d.age >= d.nextMusicAt) {
      const remaining = Math.max(0, DISCO_DURATION - d.nextMusicAt);
      d.nextMusicAt += DISCO_LOOP_SECONDS;
      d.loops += 1;
      if (this.audio && typeof this.audio.disco === 'function') this.audio.disco(remaining);
    }
  }

  // ------------------------------------------------------------- Glitch -----
  // Fires a fast corrupted-data dart. When it hits a planet the planet turns
  // 90 degrees on a random axis (X, Y or Z) and gets a persistent glitching
  // video filter (GLITCH_VS/FS). Ships are ignored; misses fizzle harmlessly;
  // no damage, knockback, score or debris.
  fireGlitch(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const muzzle = [o[0] + d[0] * 0.34, o[1] + d[1] * 0.34, o[2] + d[2] * 0.34];
    this.projectiles.spawnGlitchBolt(muzzle[0], muzzle[1], muzzle[2], d, {
      speed: def.speed,
      radius: def.radius,
      maxRange: def.range,
      seed: rng.range(0, 10),
    });
    if (this.audio) {
      if (typeof this.audio.glitch === 'function') this.audio.glitch();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    this.consumeAmmo();
    return { fired: true, weapon: 'glitch', sourceId };
  }

  // Applies one Glitch hit to a planet: 90° turn around a random axis and the
  // glitching video filter (refreshing the burst if it was already glitched).
  glitchPlanet(planet, bolt) {
    if (!planet) return null;
    const info = applyGlitchHit(planet, this.rng);
    if (this.audio && typeof this.audio.glitchHit === 'function') this.audio.glitchHit();
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst([planet.x, planet.y, planet.z], GLITCH_COLOR, 16, this.rng);
    }
    return info;
  }

  // Ages each planet's video-filter state (the filter strength itself is
  // glitchIntensityAt(glitch.age): persistent base + decaying burst).
  updateGlitch(dt) {
    for (const p of this.planets) {
      if (p.glitch) p.glitch.age += dt;
    }
  }

  // Mister Freeze: one icy ray per crystal. The aimed planet or spaceship has
  // its animation frozen in place, an icy beam grows from the player to it,
  // random icicles grow downward from its middle to its base, and after
  // FREEZE_DURATION seconds it shatters into tumbling ice shards (no fireball).
  fireMisterFreeze(o, d, p0, def, sourceId) {
    const hit = this.raycast(o, d);
    const sHit = this.raycastShip(o, d);
    let target = null;
    let targetKind = null;
    let t = Infinity;
    let hitPoint = null;
    if (hit && (!sHit || hit.t <= sHit.t)) {
      target = hit.planet;
      targetKind = 'planet';
      t = hit.t;
      hitPoint = [o[0] + d[0] * hit.t, o[1] + d[1] * hit.t, o[2] + d[2] * hit.t];
    } else if (sHit) {
      target = sHit.ship;
      targetKind = 'ship';
      t = sHit.t;
      hitPoint = [o[0] + d[0] * sHit.t, o[1] + d[1] * sHit.t, o[2] + d[2] * sHit.t];
    }
    this.consumeAmmo();
    if (this.audio) {
      if (typeof this.audio.misterfreeze === 'function') this.audio.misterfreeze();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    if (!target) {
      return {
        fired: true,
        weapon: 'misterfreeze',
        hit: false,
        target: null,
        targetKind: null,
        sourceId,
      };
    }
    // Already being frozen by an earlier ray: don't stack a second freeze.
    const existing = this.freezes.find((f) => f.target === target);
    if (existing) {
      return {
        fired: true,
        weapon: 'misterfreeze',
        hit: true,
        target,
        targetKind,
        hitPoint,
        t,
        freeze: existing,
        alreadyFrozen: true,
        sourceId,
      };
    }
    let cx, cy, cz, radius;
    if (targetKind === 'planet') {
      const bobY = Math.sin(this.renderTime * target.bobSpeed + target.bobPhase) * target.bobAmp;
      cx = target.x;
      cy = target.y + bobY;
      cz = target.z;
      radius = target.radius;
      target.frozen = true;
      target.freezeBobY = bobY;
      target.vx = 0;
      target.vy = 0;
      target.vz = 0;
      target.cupid = null;
      if (target.roodookenPushes) target.roodookenPushes.length = 0;
    } else {
      cx = target.x;
      cy = target.y;
      cz = target.z;
      radius = target.boundR || 0.3;
      target.frozen = true;
    }
    const icicles = createFreezeIcicles(this.rng, radius, def.icicleCount ?? FREEZE_ICICLE_COUNT);
    const freeze = {
      id: this.freezeNextId++,
      target,
      targetKind,
      age: 0,
      duration: def.duration ?? FREEZE_DURATION,
      beamGrowTime: def.beamGrowTime ?? FREEZE_BEAM_GROW_TIME,
      beamGrow: 0,
      x0: o[0],
      y0: o[1],
      z0: o[2],
      x1: cx,
      y1: cy,
      z1: cz,
      cx,
      cy,
      cz,
      radius,
      icicles,
      seed: this.rng.range(0, 10),
    };
    this.freezes.push(freeze);
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst(hitPoint, FREEZE_ICE_PALETTE[1], 12, this.rng);
      this.effects.spawnColorBurst(hitPoint, FREEZE_ICE_CORE, 8, this.rng);
    }
    return {
      fired: true,
      weapon: 'misterfreeze',
      hit: true,
      target,
      targetKind,
      hitPoint,
      t,
      freeze,
      sourceId,
    };
  }

  // Ages every active freeze: grows the beam and icicles, and shatters the
  // target into ice shards when its freeze time runs out. If the target was
  // destroyed by something else in the meantime the freeze is simply removed.
  updateFreezes(dt) {
    for (let i = this.freezes.length - 1; i >= 0; i--) {
      const f = this.freezes[i];
      const alive = f.targetKind === 'planet' ? this.planets.includes(f.target) : this.ships.includes(f.target);
      if (!alive) {
        if (f.target) f.target.frozen = false;
        this.freezes.splice(i, 1);
        continue;
      }
      f.age += dt;
      f.beamGrow = freezeBeamGrowAt(f.age);
      for (const ic of f.icicles) ic.grow = freezeIcicleGrowAt(f.age, ic.delay);
      if (f.age >= f.duration) {
        this.freezes.splice(i, 1);
        this.explodeFreezeTarget(f);
      }
    }
  }

  // Shatters a frozen target into ice shards: frost particle burst + tumbling
  // faceted shard burst + crystalline shatter sound (no fireball, no fire).
  explodeFreezeTarget(f) {
    const target = f.target;
    const alive = f.targetKind === 'planet' ? this.planets.includes(target) : this.ships.includes(target);
    if (!alive) return;
    target.frozen = false;
    const pos = [f.cx, f.cy, f.cz];
    const dx = f.x1 - f.x0, dy = f.y1 - f.y0, dz = f.z1 - f.z0;
    const dl = Math.hypot(dx, dy, dz) || 1;
    const dir = [dx / dl, dy / dl, dz / dl];
    this.spawnIceShards(pos, f.radius, dir, f.targetKind);
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst(pos, FREEZE_ICE_CORE, 26, this.rng);
      this.effects.spawnColorBurst(pos, FREEZE_ICE_PALETTE[1], 18, this.rng);
    }
    if (f.targetKind === 'planet') {
      this.destroyPlanet(target, pos, dir, { ice: true, power: 1.25 });
      // destroyPlanet leaves the explosion sound to its caller; play the icy
      // crystalline shatter instead of the normal fireball explosion.
      if (this.audio) {
        if (typeof this.audio.freezeShatter === 'function') this.audio.freezeShatter(pos);
        else if (typeof this.audio.explode === 'function') this.audio.explode(pos);
      }
    } else {
      // destroyShip handles its own explosion / ice-shatter sound.
      this.destroyShip(target, pos, dir, { ice: true, power: 1.25 });
    }
  }

  // Burst of tumbling crystal shards for a shattered frozen target. Each shard
  // is a simple rigid body with position, velocity, Euler tumble, size, ice
  // colour and fade-out lifetime; drawn by the ICE_VS/FS shard pass.
  spawnIceShards(pos, radius, dir, kind = 'planet') {
    const rng = this.rng;
    const count = kind === 'ship' ? FREEZE_SHIP_SHARD_COUNT : FREEZE_PLANET_SHARD_COUNT;
    const r = Math.max(0.16, radius);
    const pushDir = dir || [0, 1, 0];
    for (let i = 0; i < count; i++) {
      const z = rng.range(-1, 1);
      const a = rng.range(0, Math.PI * 2);
      const rr = Math.sqrt(Math.max(0, 1 - z * z));
      const dx = rr * Math.cos(a), dy = z, dz = rr * Math.sin(a);
      const outSpeed = rng.range(0.7, 2.3) * (0.85 + r * 0.7);
      const shotSpeed = rng.range(0.25, 0.95) * (0.75 + r * 0.5);
      const size = Math.max(0.028, r * rng.range(0.14, 0.34));
      const start = r * rng.range(0.15, 0.65);
      const life = rng.range(FREEZE_SHARD_LIFE_MIN, FREEZE_SHARD_LIFE_MAX);
      this.iceShards.push({
        x: pos[0] + dx * start,
        y: pos[1] + dy * start,
        z: pos[2] + dz * start,
        vx: dx * outSpeed + pushDir[0] * shotSpeed + rng.range(-0.25, 0.25),
        vy: dy * outSpeed + pushDir[1] * shotSpeed + rng.range(0.15, 0.75),
        vz: dz * outSpeed + pushDir[2] * shotSpeed + rng.range(-0.25, 0.25),
        rx: rng.range(0, Math.PI * 2),
        ry: rng.range(0, Math.PI * 2),
        rz: rng.range(0, Math.PI * 2),
        wx: rng.range(-11, 11),
        wy: rng.range(-11, 11),
        wz: rng.range(-11, 11),
        size,
        color: rng.pick(FREEZE_ICE_PALETTE),
        seed: rng.range(0, 10),
        age: 0,
        maxLife: life,
        alpha: 1,
      });
    }
    if (this.iceShards.length > 240) this.iceShards.splice(0, this.iceShards.length - 240);
  }

  // Physics for the Mister Freeze ice shards: gravity, drag, a small bounce
  // on the real floor, tumbling rotation and a fade-out at the end of life.
  updateIceShards(dt, ctx) {
    const list = this.iceShards;
    if (list.length === 0) return;
    const floorY = ctx && Number.isFinite(ctx.floorY) ? ctx.floorY : this.floorY;
    const drag = Math.exp(-0.25 * dt);
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      s.age += dt;
      if (s.age >= s.maxLife || s.y < floorY - 2) {
        list.splice(i, 1);
        continue;
      }
      s.vy -= FREEZE_SHARD_GRAVITY * dt;
      s.vx *= drag;
      s.vz *= drag;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.rx += s.wx * dt;
      s.ry += s.wy * dt;
      s.rz += s.wz * dt;
      const floor = floorY + s.size * 0.35;
      if (s.y < floor) {
        s.y = floor;
        if (s.vy < 0) s.vy = -s.vy * FREEZE_SHARD_BOUNCE;
        s.vx *= 0.72;
        s.vz *= 0.72;
        s.wx *= 0.7;
        s.wy *= 0.7;
        s.wz *= 0.7;
        if (Math.abs(s.vy) < 0.22) s.vy = 0;
      }
      s.alpha = Math.max(0, Math.min(1, (s.maxLife - s.age) / 0.65));
    }
  }

  // ---------------------------------------------------------- Buzz Swarm ----
  // Fires a flock of bees at the aimed planet or spaceship. The bees fly from
  // the player to the target, then swarm around it stinging; the target turns
  // lime green while stung and explodes when the sting sequence finishes.
  fireBuzzSwarm(o, d, p0, def, sourceId) {
    const dl = Math.hypot(d[0], d[1], d[2]) || 1;
    const nd = [d[0] / dl, d[1] / dl, d[2] / dl];
    const hit = this.raycast(o, nd);
    const sHit = this.raycastShip(o, nd);
    let target = null;
    let targetKind = null;
    let t = Infinity;
    let hitPoint = null;
    if (hit && (!sHit || hit.t <= sHit.t)) {
      target = hit.planet;
      targetKind = 'planet';
      t = hit.t;
      hitPoint = [o[0] + nd[0] * hit.t, o[1] + nd[1] * hit.t, o[2] + nd[2] * hit.t];
    } else if (sHit) {
      target = sHit.ship;
      targetKind = 'ship';
      t = sHit.t;
      hitPoint = [o[0] + nd[0] * sHit.t, o[1] + nd[1] * sHit.t, o[2] + nd[2] * sHit.t];
    }
    this.consumeAmmo();
    if (this.audio) {
      if (typeof this.audio.buzz === 'function') this.audio.buzz();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    if (!target) {
      return {
        fired: true,
        weapon: 'buzzswarm',
        hit: false,
        target: null,
        targetKind: null,
        sourceId,
      };
    }
    const existing = this.buzzSwarms.find((s) => s.target === target);
    if (existing) {
      return {
        fired: true,
        weapon: 'buzzswarm',
        hit: true,
        target,
        targetKind,
        hitPoint,
        t,
        swarm: existing,
        alreadySwarmed: true,
        sourceId,
      };
    }

    // Spread the bees around the muzzle in the plane perpendicular to the aim.
    const [rx, ry, rz, ux0, uy0, uz0] = basisFromDir(nd);
    const ul = Math.hypot(ux0, uy0, uz0) || 1;
    const ux = ux0 / ul, uy = uy0 / ul, uz = uz0 / ul;
    const bees = createBuzzBees(this.rng, def.bees ?? BUZZ_BEE_COUNT);
    const muzzleDist = 0.45;
    const initYaw = Math.atan2(nd[0], nd[2]);
    const initPitch = -Math.asin(Math.max(-1, Math.min(1, nd[1])));
    for (const b of bees) {
      b.startX = o[0] + nd[0] * (muzzleDist + b.sz) + rx * b.sx + ux * b.sy;
      b.startY = o[1] + nd[1] * (muzzleDist + b.sz) + ry * b.sx + uy * b.sy;
      b.startZ = o[2] + nd[2] * (muzzleDist + b.sz) + rz * b.sx + uz * b.sy;
      b.x = b.prevX = b.startX;
      b.y = b.prevY = b.startY;
      b.z = b.prevZ = b.startZ;
      b.yaw = initYaw;
      b.pitch = initPitch;
      b.roll = 0;
      b.initialized = true;
    }
    const center = this.buzzTargetCenter(target, targetKind);
    const radius = this.buzzTargetRadius(target, targetKind);
    const swarm = {
      id: this.buzzNextId++,
      target,
      targetKind,
      age: 0,
      flyTime: def.flyTime ?? BUZZ_FLY_TIME,
      stingTime: def.stingTime ?? BUZZ_STING_TIME,
      stingInterval: BUZZ_STING_INTERVAL,
      phase: 'flying',
      bees,
      radius,
      cx: center[0],
      cy: center[1],
      cz: center[2],
      seed: this.rng.range(0, 10),
      stings: 0,
      stingAcc: 0,
      dir: [nd[0], nd[1], nd[2]],
    };
    if (this.buzzSwarms.length >= BUZZ_SWARM_MAX) {
      const old = this.buzzSwarms.shift();
      if (old && old.target) old.target.lime = null;
    }
    this.buzzSwarms.push(swarm);
    if (this.effects && typeof this.effects.spawnColorBurst === 'function' && hitPoint) {
      this.effects.spawnColorBurst(hitPoint, BUZZ_LIME_COLOR, 8, this.rng);
    }
    return {
      fired: true,
      weapon: 'buzzswarm',
      hit: true,
      target,
      targetKind,
      hitPoint,
      t,
      swarm,
      sourceId,
    };
  }

  // World-space centre of a planet (including bob/dance/frozen offset) or ship.
  buzzTargetCenter(target, kind) {
    if (!target) return [0, 0, 0];
    if (kind === 'planet') {
      let y = target.y;
      if (target.frozen) {
        y += target.freezeBobY || 0;
      } else if (Number.isFinite(target.bobAmp) && target.bobAmp !== 0) {
        y += Math.sin(this.renderTime * (target.bobSpeed || 0.8) + (target.bobPhase || 0)) * target.bobAmp;
      }
      y += target.danceY || 0;
      return [target.x, y, target.z];
    }
    return [target.x, target.y, target.z];
  }

  buzzTargetRadius(target, kind) {
    if (!target) return 0.2;
    if (kind === 'planet') return Math.max(0.08, (target.radius || 0.2) * (target.scaleMul ?? 1));
    return Math.max(0.12, target.boundR || 0.3);
  }

  // Moves one bee to its new position and derives its flight orientation
  // (yaw/pitch/roll) from the frame-to-frame motion.
  setBeePose(b, x, y, z, age) {
    const dx = x - b.prevX, dy = y - b.prevY, dz = z - b.prevZ;
    const dl = Math.hypot(dx, dy, dz);
    if (dl > 1e-7) {
      const inv = 1 / dl;
      b.yaw = Math.atan2(dx * inv, dz * inv);
      b.pitch = -Math.asin(Math.max(-1, Math.min(1, dy * inv)));
      b.roll = Math.sin(age * 9 + b.seed * 3.1) * 0.35;
    }
    b.prevX = b.x;
    b.prevY = b.y;
    b.prevZ = b.z;
    b.x = x;
    b.y = y;
    b.z = z;
  }

  // A sting pulse: a couple of small lime-green particles flick off the
  // target's surface where the bees are darting in.
  emitBuzzSting(swarm, center, radius) {
    if (!this.effects || typeof this.effects.addParticle !== 'function') return;
    const rng = this.rng;
    const z = rng.range(-1, 1);
    const a = rng.range(0, Math.PI * 2);
    const rr = Math.sqrt(Math.max(0, 1 - z * z));
    const nx = rr * Math.cos(a), ny = z, nz = rr * Math.sin(a);
    const px = center[0] + nx * radius * 1.03;
    const py = center[1] + ny * radius * 1.03;
    const pz = center[2] + nz * radius * 1.03;
    for (let k = 0; k < 2; k++) {
      const col = k === 0 ? BUZZ_LIME_CORE : BUZZ_LIME_COLOR;
      const life = rng.range(0.18, 0.32);
      const out = rng.range(0.25, 0.75);
      this.effects.addParticle({
        x: px, y: py, z: pz,
        vx: nx * out + rng.range(-0.18, 0.18),
        vy: ny * out + rng.range(-0.05, 0.25),
        vz: nz * out + rng.range(-0.18, 0.18),
        size: rng.range(0.018, 0.04),
        r: col[0], g: col[1], b: col[2], a: 0.95,
        life, maxLife: life, drag: 2.2, gravity: 0.1,
      });
    }
  }

  // Updates every bee swarm: flight to the target, then buzzing around it and
  // stinging until the target turns fully lime green and explodes.
  updateBuzzSwarms(dt) {
    for (let i = this.buzzSwarms.length - 1; i >= 0; i--) {
      const s = this.buzzSwarms[i];
      const alive = s.targetKind === 'planet' ? this.planets.includes(s.target) : this.ships.includes(s.target);
      if (!alive) {
        if (s.target) s.target.lime = null;
        this.buzzSwarms.splice(i, 1);
        continue;
      }
      s.age += dt;
      const flyTime = s.flyTime || BUZZ_FLY_TIME;
      const stingTime = s.stingTime || BUZZ_STING_TIME;
      const center = this.buzzTargetCenter(s.target, s.targetKind);
      const radius = this.buzzTargetRadius(s.target, s.targetKind);
      s.cx = center[0];
      s.cy = center[1];
      s.cz = center[2];
      s.radius = radius;

      if (s.phase === 'flying' && s.age >= flyTime) {
        s.phase = 'stinging';
        s.target.lime = { age: 0, intensity: 0, seed: s.seed };
      }

      if (s.phase === 'flying') {
        const flyT = Math.max(0, Math.min(1, s.age / flyTime));
        const e = buzzFlyEase(flyT);
        const wobScale = 1 - 0.45 * e;
        for (const b of s.bees) {
          const off = buzzOrbitOffset(b, 0, radius);
          const endX = center[0] + off[0];
          const endY = center[1] + off[1];
          const endZ = center[2] + off[2];
          const wx = Math.sin(s.age * b.wobbleFreq + b.wobblePhase) * b.wobbleAmp * wobScale;
          const wy = Math.cos(s.age * (b.wobbleFreq * 1.13) + b.wobblePhase * 1.7) * b.wobbleAmp * wobScale;
          const wz = Math.sin(s.age * (b.wobbleFreq * 0.87) + b.wobblePhase * 2.1) * b.wobbleAmp * wobScale;
          this.setBeePose(
            b,
            b.startX + (endX - b.startX) * e + wx,
            b.startY + (endY - b.startY) * e + wy,
            b.startZ + (endZ - b.startZ) * e + wz,
            s.age
          );
        }
        continue;
      }

      // ---- stinging phase ----
      const stingAge = Math.max(0, s.age - flyTime);
      if (!s.target.lime) s.target.lime = { age: 0, intensity: 0, seed: s.seed };
      s.target.lime.age = stingAge;
      s.target.lime.intensity = buzzLimeIntensityAt(stingAge);

      s.stingAcc += dt;
      const interval = s.stingInterval || BUZZ_STING_INTERVAL;
      while (s.stingAcc >= interval) {
        s.stingAcc -= interval;
        s.stings += 1;
        this.emitBuzzSting(s, center, radius);
        if (this.audio && typeof this.audio.buzzSting === 'function') this.audio.buzzSting();
      }

      for (const b of s.bees) {
        const off = buzzOrbitOffset(b, stingAge, radius);
        const jitter = b.wobbleAmp * 0.25;
        const jx = Math.sin(s.age * b.wobbleFreq * 1.6 + b.wobblePhase) * jitter;
        const jy = Math.cos(s.age * b.wobbleFreq * 1.3 + b.wobblePhase) * jitter;
        const jz = Math.sin(s.age * b.wobbleFreq * 1.4 + b.wobblePhase) * jitter;
        this.setBeePose(b, center[0] + off[0] + jx, center[1] + off[1] + jy, center[2] + off[2] + jz, s.age);
      }

      if (s.age >= flyTime + stingTime) {
        this.buzzSwarms.splice(i, 1);
        this.explodeBuzzTarget(s);
      }
    }
  }

  // Finale: the stung target explodes in a burst of lime-green particles with
  // the normal destruction payload (planet +100 / ship +150, debris, fireball).
  explodeBuzzTarget(s) {
    const target = s.target;
    const alive = s.targetKind === 'planet' ? this.planets.includes(target) : this.ships.includes(target);
    if (!alive) return;
    target.lime = null;
    const pos = [s.cx, s.cy, s.cz];
    const dir = s.dir && s.dir.length === 3 ? s.dir : [0, 0, -1];
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst(pos, BUZZ_LIME_CORE, 34, this.rng);
      this.effects.spawnColorBurst(pos, BUZZ_LIME_COLOR, 22, this.rng);
    }
    if (s.targetKind === 'planet') {
      const fireballSize = 0.95 + (target.radius || 0.2) * 1.5;
      this.destroyPlanet(target, pos, dir, { lime: true, fireballSize, power: 1.2 });
      if (this.audio && typeof this.audio.explode === 'function') this.audio.explode(pos);
    } else {
      // destroyShip plays its own explosion sound.
      this.destroyShip(target, pos, dir, { lime: true, power: 1.2 });
    }
  }

  // --------------------------------------------------------------- Roboto ---
  // Spawns a Gundam / Transformers-style humanoid mecha at the player's left
  // or right side (random side each shot). It enters from that side, rockets
  // to the aimed planet, winds up, throws a giant punch and the planet explodes
  // on impact; the robot then lifts off and fades. Roboto targets planets only:
  // if no planet is targeted (empty aim or a spaceship), the ammo is wasted and
  // no robot spawns.
  fireRoboto(o, d, p0, def, sourceId) {
    const rng = this.rng;
    const dl = Math.hypot(d[0], d[1], d[2]) || 1;
    const nd = [d[0] / dl, d[1] / dl, d[2] / dl];
    const hit = this.raycast(o, nd);
    let target = null;
    let targetKind = null;
    let t = Infinity;
    let hitPoint = null;
    if (hit) {
      target = hit.planet;
      targetKind = 'planet';
      t = hit.t;
      hitPoint = [o[0] + nd[0] * hit.t, o[1] + nd[1] * hit.t, o[2] + nd[2] * hit.t];
    }
    this.consumeAmmo();
    if (this.audio) {
      if (typeof this.audio.roboto === 'function') this.audio.roboto();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    if (!target) {
      // No planet targeted (empty aim or only a spaceship): wasted ammo,
      // no robot spawns, no score/explosion.
      return {
        fired: true,
        weapon: 'roboto',
        hit: false,
        target: null,
        targetKind: null,
        sourceId,
      };
    }
    const existing = this.robotos.find((r) => r.target === target);
    if (existing) {
      return {
        fired: true,
        weapon: 'roboto',
        hit: true,
        target,
        targetKind,
        hitPoint,
        t,
        robot: existing,
        alreadyPunching: true,
        sourceId,
      };
    }

    const center = this.buzzTargetCenter(target, targetKind);
    const radius = this.buzzTargetRadius(target, targetKind);
    // Enter the scene from the player's left or right side (random each shot),
    // slightly ahead of the player and below eye level, then dash to the planet.
    const [rx, ry, rz, ux0, uy0, uz0] = basisFromDir(nd);
    const ul = Math.hypot(ux0, uy0, uz0) || 1;
    const ux = ux0 / ul, uy = uy0 / ul, uz = uz0 / ul;
    const entrySide = rng.sign(); // -1 = player's left, +1 = player's right
    const entrySideDistance = rng.range(ROBOTO_ENTRY_SIDE_MIN, ROBOTO_ENTRY_SIDE_MAX);
    const spawnX = o[0] + nd[0] * ROBOTO_ENTRY_FORWARD + rx * entrySide * entrySideDistance - ux * ROBOTO_ENTRY_DROP;
    const spawnY = o[1] + nd[1] * ROBOTO_ENTRY_FORWARD + ry * entrySide * entrySideDistance - uy * ROBOTO_ENTRY_DROP;
    const spawnZ = o[2] + nd[2] * ROBOTO_ENTRY_FORWARD + rz * entrySide * entrySideDistance - uz * ROBOTO_ENTRY_DROP;
    let fx = center[0] - spawnX, fy = center[1] - spawnY, fz = center[2] - spawnZ;
    const fl = Math.hypot(fx, fy, fz) || 1;
    const robot = {
      id: this.robotoNextId++,
      target,
      targetKind,
      age: 0,
      spawnX, spawnY, spawnZ,
      entrySide,
      entrySideDistance,
      anchorX: o[0], anchorY: o[1], anchorZ: o[2],
      lastCx: center[0], lastCy: center[1], lastCz: center[2],
      radius,
      x: spawnX, y: spawnY, z: spawnZ,
      yaw: Math.atan2(fx, fz),
      pitch: -Math.asin(clamp(fy / fl, -1, 1)),
      roll: 0,
      scale: 0.01,
      alpha: 0,
      armPose: 0,
      phase: 'spawn',
      impactDone: false,
      targetHit: false,
      impactAge: def.impactAge ?? ROBOTO_IMPACT_AGE,
      totalTime: ROBOTO_TOTAL_TIME,
      seed: rng.range(0, 10),
      dir: [nd[0], nd[1], nd[2]],
    };
    if (this.robotos.length >= ROBOTO_MAX_ACTIVE) this.robotos.shift();
    this.robotos.push(robot);
    return {
      fired: true,
      weapon: 'roboto',
      hit: true,
      target,
      targetKind,
      hitPoint,
      t,
      robot,
      sourceId,
    };
  }

  // The giant punch lands: impact flash/shock burst on the surface facing the
  // robot, punch sound, and the planet explodes (normal fireball + Voronoi
  // debris, +100). If the planet was destroyed by something else in the
  // meantime the robot simply punches empty air harmlessly.
  robotoImpact(r, cx, cy, cz, radius, alive) {
    let nx = r.x - cx, ny = r.y - cy, nz = r.z - cz;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const contact = [cx + nx * radius * 0.98, cy + ny * radius * 0.98, cz + nz * radius * 0.98];
    r.contact = contact;
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst(contact, [1.0, 0.86, 0.35], 28, this.rng);
      this.effects.spawnColorBurst(contact, [0.55, 0.78, 1.0], 18, this.rng);
    }
    if (this.audio && typeof this.audio.robotoPunch === 'function') this.audio.robotoPunch();
    if (!alive) return;
    r.targetHit = true;
    const target = r.target;
    const dir = [-nx, -ny, -nz];
    const pos = [cx, cy, cz];
    this.destroyPlanet(target, pos, dir, {
      fireballSize: 1.35 + radius * 1.5,
      power: 1.65,
      explosionScale: 1.25,
        });
        if (this.audio && typeof this.audio.explode === 'function') this.audio.explode(pos);
  }

  // Advances every active Roboto: side-entry pop-in at the player's left/right,
  // dash to the planet's punch standoff, wind-up + arm thrust, impact
  // explosion, then hover, lift off and fade out.
  updateRobotos(dt) {
    for (let i = this.robotos.length - 1; i >= 0; i--) {
      const r = this.robotos[i];
      r.age += dt;
      const alive = this.planets.includes(r.target);
      if (alive) {
        const c = this.buzzTargetCenter(r.target, 'planet');
        r.lastCx = c[0];
        r.lastCy = c[1];
        r.lastCz = c[2];
        r.radius = this.buzzTargetRadius(r.target, 'planet');
      }
      const cx = r.lastCx, cy = r.lastCy, cz = r.lastCz, radius = r.radius;
      let ax = r.anchorX - cx, ay = r.anchorY - cy, az = r.anchorZ - cz;
      const al = Math.hypot(ax, ay, az) || 1;
      if (al > 1e-5) {
        ax /= al; ay /= al; az /= al;
      } else {
        ax = 0; ay = 0; az = 1;
      }
      const standoff = radius + ROBOTO_PUNCH_STANDOFF;
      const approachX = cx + ax * standoff;
      const approachY = cy + ay * standoff;
      const approachZ = cz + az * standoff;
      const spawnEnd = ROBOTO_SPAWN_TIME + ROBOTO_DASH_TIME;
      let x, y, z;
      if (r.age < spawnEnd) {
        const t = r.age <= ROBOTO_SPAWN_TIME
          ? 0
          : robotoDashEase((r.age - ROBOTO_SPAWN_TIME) / ROBOTO_DASH_TIME);
        x = r.spawnX + (approachX - r.spawnX) * t;
        y = r.spawnY + (approachY - r.spawnY) * t;
        z = r.spawnZ + (approachZ - r.spawnZ) * t;
      } else {
        x = approachX;
        y = approachY + robotoRecoverLiftAt(r.age);
        z = approachZ;
      }
      const fx = cx - x, fy = cy - y, fz = cz - z;
      const fl = Math.hypot(fx, fy, fz) || 1;
      r.x = x;
      r.y = y;
      r.z = z;
      r.yaw = Math.atan2(fx, fz);
      r.pitch = -Math.asin(clamp(fy / fl, -1, 1));
      r.roll = Math.sin(r.age * 8 + r.seed) * 0.05;
      r.phase = robotoPhaseAt(r.age);
      r.scale = ROBOTO_SCALE * robotoSpawnScaleAt(r.age);
      r.armPose = robotoArmPoseAt(r.age);
      r.alpha = robotoAlphaAt(r.age);
      if (!r.impactDone && r.age >= r.impactAge) {
        r.impactDone = true;
        this.robotoImpact(r, cx, cy, cz, radius, alive);
      }
      if (r.age >= r.totalTime) this.robotos.splice(i, 1);
    }
  }

  // -------------------------------------------------------------- Charlie ---
  // Charlie the bulldog: spawns on the real floor in front of the player,
  // facing them. One 1-ammo crystal = one 20-second Charlie who chases the
  // nearest planet across the floor, barks double "woof-woof!" at it when in
  // range (every planet within CHARLIE_SCARE_RADIUS hears the bark, shakes
  // with fear and runs away from him). Completely harmless: no damage, score,
  // debris or explosions.
  fireCharlie(o, d, p0, def, sourceId) {
    const fy = Number.isFinite(this.floorY) ? this.floorY : 0;
    // Spawn ahead of the player on the horizontal projection of the aim
    // direction (if the player aims straight up/down use -Z).
    let fx = d[0], fz = d[2];
    const fl = Math.hypot(fx, fz);
    if (fl < 1e-4) { fx = 0; fz = -1; } else { fx /= fl; fz /= fl; }
    const x = clamp(o[0] + fx * CHARLIE_SPAWN_DISTANCE, CHARLIE_ROOM_X[0] + 0.3, CHARLIE_ROOM_X[1] - 0.3);
    const z = clamp(o[2] + fz * CHARLIE_SPAWN_DISTANCE, CHARLIE_ROOM_Z[0] + 0.3, CHARLIE_ROOM_Z[1] - 0.3);
    const yaw = Math.atan2(o[0] - x, o[2] - z);
    const charlie = {
      id: this.charlieNextId++,
      x, y: fy, z,
      yaw,
      age: 0,
      duration: def.duration ?? CHARLIE_DURATION,
      alpha: 0,
      scale: def.scale ?? CHARLIE_SCALE,
      barkTimer: CHARLIE_FIRST_BARK,
      barkPulse: 0,
      barkOpen: 0,
      barks: 0,
      wagPhase: this.rng.range(0, Math.PI * 2),
      wag: 0,
      scared: 0,
      target: null,
      targetId: 0,
      chasing: false,
      lastBarkTarget: null,
      lastBarkTargetId: 0,
      seed: this.rng.range(0, 10),
    };
    if (this.charlies.length >= CHARLIE_MAX_ACTIVE) this.charlies.shift();
    this.charlies.push(charlie);
    if (this.audio) {
      if (typeof this.audio.charlie === 'function') this.audio.charlie();
      else if (typeof this.audio.bark === 'function') this.audio.bark(2, 1);
      else this.audio.shoot();
    }
    this.consumeAmmo();
    return {
      fired: true,
      weapon: 'charlie',
      charlie,
      sourceId,
    };
  }

  // A small puff of pale bark-breath particles from Charlie's mouth on each
  // bark, aimed at the planet he is barking at (falling back to his facing).
  emitCharlieBark(c, target = null) {
    if (!this.effects || typeof this.effects.addParticle !== 'function') return;
    const mouth = charlieMouthPosition(c);
    let dx = Math.sin(c.yaw || 0);
    let dz = Math.cos(c.yaw || 0);
    if (target) {
      const tx = target.x - mouth[0];
      const tz = target.z - mouth[2];
      const tl = Math.hypot(tx, tz);
      if (tl > 1e-4) { dx = tx / tl; dz = tz / tl; }
    }
    for (let i = 0; i < 5; i++) {
      const a = this.rng.range(-0.55, 0.55);
      const ca = Math.cos(a), sa = Math.sin(a);
      const dirX = dx * ca + dz * sa;
      const dirZ = dz * ca - dx * sa;
      const speed = this.rng.range(0.5, 1.0);
      const life = this.rng.range(0.25, 0.4);
      this.effects.addParticle({
        x: mouth[0] + dx * 0.03,
        y: mouth[1] + this.rng.range(-0.02, 0.02),
        z: mouth[2] + dz * 0.03,
        vx: dirX * speed,
        vy: this.rng.range(0.05, 0.28),
        vz: dirZ * speed,
        size: this.rng.range(0.018, 0.032),
        r: 0.96, g: 0.94, b: 0.88, a: 0.75,
        life,
        maxLife: life,
        drag: 2.2,
        gravity: 0,
      });
    }
  }

  // Per-frame Charlie update:
  //  * planet fear decays from 1 → 0 over CHARLIE_FEAR_DURATION (even when no
  //    Charlie is around), so the frightened shake and panic run fade out;
  //  * each Charlie chases the nearest planet across the floor (turning to face
  //    it), stops just short and BARKS at it (double "woof-woof!" aimed at the
  //    planet, breath puffs fired toward it);
  //  * every planet within CHARLIE_SCARE_RADIUS hears the bark: it gains full
  //    charlieFear = 1 (shakes with fear in the renderer and runs away fast);
  //  * nearby planets flee horizontally from Charlie at a speed blending the
  //    baseline scare drift up to CHARLIE_FEAR_RUN_SPEED with their fear, kept
  //    on the real floor and clamped inside the room bounds; harmless.
  updateCharlie(dt) {
    const fy = Number.isFinite(this.floorY) ? this.floorY : 0;
    // Fear decays and scared flags reset every frame, even without a Charlie.
    if (this.planets) {
      for (const p of this.planets) {
        p.charlieScared = 0;
        const next = charlieFearAfter(p.charlieFear || 0, dt);
        p.charlieFear = next <= 1e-6 ? 0 : next;
      }
    }
    if (!this.charlies || this.charlies.length === 0) return;
    for (let i = this.charlies.length - 1; i >= 0; i--) {
      const c = this.charlies[i];
      c.age += dt;
      c.y = fy;
      c.alpha = charlieAlphaAt(c.age, c.duration, CHARLIE_FADE_IN, CHARLIE_FADE_OUT);
      c.barkPulse = Math.max(0, (c.barkPulse || 0) - dt);
      c.barkOpen = charlieBarkOpenAt(c.barkPulse);

      // Pick the nearest eligible planet to chase.
      let target = null;
      let targetDist = Infinity;
      for (const p of this.planets) {
        if (p.frozen || p.riftSucking || p.spinActive || p.ascending || p.imploderSucked) continue;
        const dist = Math.hypot(p.x - c.x, p.z - c.z);
        if (dist < targetDist) { targetDist = dist; target = p; }
      }
      c.target = target;
      c.targetId = target ? target.id : 0;
      c.chasing = false;
      c.barkTimer = Math.max(0, (c.barkTimer ?? CHARLIE_FIRST_BARK) - dt);

      if (target) {
        let dx = target.x - c.x;
        let dz = target.z - c.z;
        // Turn to face the planet (and keep facing it while chasing/barking).
        c.yaw = charlieTurnToward(c.yaw || 0, Math.atan2(dx, dz), CHARLIE_TURN_RATE * dt);
        // Chase after the planet, stopping just short so he can bark in its face.
        if (targetDist > CHARLIE_STOP_DISTANCE) {
          const step = Math.min(CHARLIE_CHASE_SPEED * dt, targetDist - CHARLIE_STOP_DISTANCE);
          if (targetDist > 1e-5) {
            c.x = clamp(c.x + (dx / targetDist) * step, CHARLIE_ROOM_X[0] + 0.25, CHARLIE_ROOM_X[1] - 0.25);
            c.z = clamp(c.z + (dz / targetDist) * step, CHARLIE_ROOM_Z[0] + 0.25, CHARLIE_ROOM_Z[1] - 0.25);
            c.chasing = step > 0;
          }
        }
        dx = target.x - c.x;
        dz = target.z - c.z;
        const distNow = Math.hypot(dx, dz);
        // Bark at the planet once it is within CHARLIE_BARK_RANGE.
        if (c.barkTimer <= 0 && distNow <= CHARLIE_BARK_RANGE && c.age < c.duration) {
          c.barkTimer += CHARLIE_BARK_INTERVAL;
          c.barks = (c.barks || 0) + 1;
          c.barkPulse = CHARLIE_BARK_PULSE;
          c.barkOpen = 1;
          c.lastBarkTarget = target;
          c.lastBarkTargetId = target.id;
          if (this.audio && typeof this.audio.bark === 'function') this.audio.bark(2, 1);
          this.emitCharlieBark(c, target);
          // Every planet within the scare radius hears the bark: it shakes with
          // fear and runs away (fear refreshes to 1; 0 → 1 over the next frames
          // as it runs).
          for (const p of this.planets) {
            if (p.frozen || p.riftSucking || p.spinActive || p.ascending || p.imploderSucked) continue;
            const d = Math.hypot(p.x - c.x, p.z - c.z);
            if (d < CHARLIE_SCARE_RADIUS) {
              p.charlieFear = 1;
              p.charlieScared = 1;
            }
          }
        }
      }
      // tail wag: fast while barking, lively while chasing, relaxed otherwise
      const wagSpeed = c.barkPulse > 0 ? 16 : (c.chasing ? 10 : 5);
      const wagAmp = c.barkPulse > 0 ? 1 : (c.chasing ? 0.7 : 0.45);
      c.wagPhase = (c.wagPhase || 0) + dt * wagSpeed;
      c.wag = Math.sin(c.wagPhase) * wagAmp;

      // Planets near Charlie flee horizontally away from him: the more afraid
      // they are after a bark, the faster they run (up to CHARLIE_FEAR_RUN_SPEED).
      let scared = 0;
      if (c.age < c.duration) {
        for (const p of this.planets) {
          if (p.frozen || p.riftSucking || p.spinActive || p.ascending || p.imploderSucked) continue;
          let dx = p.x - c.x;
          let dz = p.z - c.z;
          const dist = Math.hypot(dx, dz);
          if (!(dist < CHARLIE_SCARE_RADIUS)) continue;
          if (dist < 1e-4) { dx = 1; dz = 0; } else { dx /= dist; dz /= dist; }
          const step = charlieFearSpeed(p.charlieFear || 0, dist) * dt;
          const minX = CHARLIE_ROOM_X[0] + p.radius;
          const maxX = CHARLIE_ROOM_X[1] - p.radius;
          const minZ = CHARLIE_ROOM_Z[0] + p.radius;
          const maxZ = CHARLIE_ROOM_Z[1] - p.radius;
          p.x = clamp(p.x + dx * step, Math.min(minX, maxX), Math.max(minX, maxX));
          p.z = clamp(p.z + dz * step, Math.min(minZ, maxZ), Math.max(minZ, maxZ));
          p.charlieScared = 1;
          scared++;
        }
      }
      c.scared = scared;
      if (c.age >= c.duration) this.charlies.splice(i, 1);
    }
  }

  // ----------------------------------------------------------- Cube World ---
  // Harmless world makeover: up to CUBE_WORLD_MAX_PLANETS = 4 planets morph
  // from spheres into flat-shaded cubes over CUBE_MORPH_TIME (with a small
  // random stagger). Planets currently in play are cubed first (existing cubed
  // planets count toward the cap); planets spawned afterwards start already
  // cubed only while fewer than 4 planets have been cubed, then regular
  // spherical planets spawn again. The sphere mesh is cubified in PLANET_VS
  // with uCubeMorph, so each planet keeps its own surface palette/shader while
  // its shape changes.
  fireCubeWorld(o, d, p0, def, sourceId) {
    this.consumeAmmo();
    const stagger = def.stagger ?? CUBE_MORPH_STAGGER;
    let cubed = 0;
    for (const planet of this.planets) {
      if (planet.cubeWorld) cubed++;
    }
    let changed = 0;
    for (const planet of this.planets) {
      if (planet.cubeWorld) continue;
      if (cubed >= CUBE_WORLD_MAX_PLANETS) break;
      planet.cubeWorld = createCubeState(
        planet.seed,
        this.rng.range(0, stagger),
        false
      );
      cubed++;
      changed++;
      if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
        this.effects.spawnColorBurst([planet.x, planet.y, planet.z], CUBE_COLOR, 8, this.rng);
      }
    }
    this.cubeWorldCubed = cubed;
    // Keep spawning cubes only while fewer than 4 planets have been cubed.
    this.cubeWorldActive = cubed < CUBE_WORLD_MAX_PLANETS;
    if (this.audio) {
      if (typeof this.audio.cubeWorld === 'function') this.audio.cubeWorld();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    return {
      fired: true,
      weapon: 'cubeworld',
      planets: this.planets.length,
      changed,
      cubed,
      sourceId,
    };
  }

  // Advances the per-planet sphere → cube morph animation.
  updateCubeWorld(dt) {
    for (const planet of this.planets) {
      const c = planet.cubeWorld;
      if (!c) continue;
      c.age += dt;
      c.morph = cubeMorphAt(c.age, c.delay || 0);
    }
  }

  // ------------------------------------------------------------ Abundance ---
  // Harmless weather-style weapon: a 5-second golden coin shower. Gold coins
  // with environment-map reflections rain from above the room, bounce off the
  // floor and planets, collide with each other and pile up under gravity. The
  // pile lingers for a few seconds, fades out and then the event ends.
  fireAbundance(o, d, p0, def, sourceId) {
    this.consumeAmmo();
    const floorY = Number.isFinite(this.floorY) ? this.floorY : 0;
    this.abundance = {
      age: 0,
      floorY,
      duration: def.duration ?? ABUNDANCE_DURATION,
      spawnRate: def.spawnRate ?? ABUNDANCE_SPAWN_RATE,
      maxCoins: def.maxCoins ?? ABUNDANCE_MAX_COINS,
      coins: [],
      acc: 0,
      spawned: 0,
      alpha: 1,
      seed: this.rng.range(0, 10),
    };
    if (this.audio) {
      if (typeof this.audio.abundance === 'function') this.audio.abundance();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    return { fired: true, weapon: 'abundance', sourceId };
  }

  updateAbundance(dt, ctx) {
    const a = this.abundance;
    if (!a) return;
    a.age += dt;
    if (a.age >= ABUNDANCE_TOTAL) {
      this.abundance = null;
      return;
    }
    const floorY = Number.isFinite(a.floorY)
      ? a.floorY
      : ctx && Number.isFinite(ctx.floorY) ? ctx.floorY : this.floorY;
    a.alpha = abundanceAlphaAt(a.age);

    // Spawn coins from the sky only during the first ABUNDANCE_DURATION (5 s).
    if (a.age <= a.duration && a.coins.length < a.maxCoins) {
      a.acc += dt * a.spawnRate;
      let guard = 0;
      while (a.acc >= 1 && a.coins.length < a.maxCoins && guard++ < 48) {
        a.acc -= 1;
        a.coins.push(createAbundanceCoin(this.rng, floorY));
        a.spawned++;
      }
    } else if (a.age > a.duration) {
      a.acc = 0;
    }

    // Planet collision spheres (live centre including bob/dance/frozen offset;
    // cubes use a slightly larger bounding radius because their corners stick out).
    const planetSpheres = [];
    for (const p of this.planets) {
      const c = this.buzzTargetCenter(p, 'planet');
      planetSpheres.push({
        x: c[0], y: c[1], z: c[2],
        r: (p.radius || 0.2) * (p.scaleMul ?? 1) * (p.cubeWorld ? 1.15 : 1),
      });
    }

    const steps = Math.max(1, Math.min(ABUNDANCE_MAX_SUBSTEPS, Math.ceil(dt / ABUNDANCE_MAX_STEP)));
    const h = dt / steps;
    const groundY = floorY + ABUNDANCE_COIN_HALF_THICKNESS;
    const coins = a.coins;

    for (let step = 0; step < steps; step++) {
      for (const c of coins) {
        c.age += h;
        c.vy -= ABUNDANCE_GRAVITY * h;
        const drag = Math.exp(-0.18 * h);
        c.vx *= drag;
        c.vz *= drag;
        c.x += c.vx * h;
        c.y += c.vy * h;
        c.z += c.vz * h;
        c.rx += c.wx * h;
        c.ry += c.wy * h;
        c.rz += c.wz * h;

        // room side walls: gentle bounce
        const cr = c.colliderR || ABUNDANCE_COIN_COLLIDER;
        if (c.x < ABUNDANCE_WALL_MIN_X + cr) {
          c.x = ABUNDANCE_WALL_MIN_X + cr;
          if (c.vx < 0) c.vx = -c.vx * ABUNDANCE_WALL_RESTITUTION;
        } else if (c.x > ABUNDANCE_WALL_MAX_X - cr) {
          c.x = ABUNDANCE_WALL_MAX_X - cr;
          if (c.vx > 0) c.vx = -c.vx * ABUNDANCE_WALL_RESTITUTION;
        }
        if (c.z < ABUNDANCE_WALL_MIN_Z + cr) {
          c.z = ABUNDANCE_WALL_MIN_Z + cr;
          if (c.vz < 0) c.vz = -c.vz * ABUNDANCE_WALL_RESTITUTION;
        } else if (c.z > ABUNDANCE_WALL_MAX_Z - cr) {
          c.z = ABUNDANCE_WALL_MAX_Z - cr;
          if (c.vz > 0) c.vz = -c.vz * ABUNDANCE_WALL_RESTITUTION;
        }

        // floor: bounce then settle flat
        if (c.y <= groundY) {
          c.y = groundY;
          if (c.vy < 0) {
            if (-c.vy > 0.32) c.vy = -c.vy * ABUNDANCE_FLOOR_RESTITUTION;
            else c.vy = 0;
          }
          c.vx *= 0.72;
          c.vz *= 0.72;
          c.wx *= 0.62;
          c.wy *= 0.86;
          c.wz *= 0.62;
        }

        // bounce off planets
        for (const s of planetSpheres) {
          const dx = c.x - s.x, dy = c.y - s.y, dz = c.z - s.z;
          const minD = s.r + cr;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= minD * minD) continue;
          const d = Math.sqrt(d2) || 1e-5;
          const nx = dx / d, ny = dy / d, nz = dz / d;
          const pen = minD - d;
          c.x += nx * pen;
          c.y += ny * pen;
          c.z += nz * pen;
          const vn = c.vx * nx + c.vy * ny + c.vz * nz;
          if (vn < 0) {
            const j = -(1 + ABUNDANCE_PLANET_RESTITUTION) * vn;
            c.vx += nx * j;
            c.vy += ny * j;
            c.vz += nz * j;
            c.wx += (-nz + ny * 0.3) * 2.0;
            c.wz += (nx - ny * 0.3) * 2.0;
          }
          c.vx *= 0.92;
          c.vy *= 0.92;
          c.vz *= 0.92;
        }
      }

      // coin-coin collisions so the coins pile up instead of passing through each other
      for (let i = 0; i < coins.length; i++) {
        const c = coins[i];
        const rc = c.colliderR || ABUNDANCE_COIN_COLLIDER;
        for (let j = i + 1; j < coins.length; j++) {
          const o = coins[j];
          const ro = o.colliderR || ABUNDANCE_COIN_COLLIDER;
          const dx = o.x - c.x, dy = o.y - c.y, dz = o.z - c.z;
          const minD = rc + ro;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= minD * minD || d2 < 1e-10) continue;
          const d = Math.sqrt(d2);
          const nx = dx / d, ny = dy / d, nz = dz / d;
          const pen = (minD - d) * 0.5;
          c.x -= nx * pen; c.y -= ny * pen; c.z -= nz * pen;
          o.x += nx * pen; o.y += ny * pen; o.z += nz * pen;
          const rvx = o.vx - c.vx, rvy = o.vy - c.vy, rvz = o.vz - c.vz;
          const vn = rvx * nx + rvy * ny + rvz * nz;
          if (vn < 0) {
            const jimp = -(1 + ABUNDANCE_COIN_RESTITUTION) * vn * 0.5;
            c.vx -= nx * jimp; c.vy -= ny * jimp; c.vz -= nz * jimp;
            o.vx += nx * jimp; o.vy += ny * jimp; o.vz += nz * jimp;
          }
        }
      }

      // post-collision clamps: keep every coin above the floor and let landed
      // coins flatten out (nearest π multiple tilt) and come to rest.
      for (const c of coins) {
        if (c.y < groundY) {
          c.y = groundY;
          if (c.vy < 0) c.vy = -c.vy > 0.32 ? -c.vy * ABUNDANCE_FLOOR_RESTITUTION : 0;
        }
        if (c.y <= groundY + 1e-4) {
          const targetRx = Math.round(c.rx / Math.PI) * Math.PI;
          const targetRz = Math.round(c.rz / Math.PI) * Math.PI;
          const k = Math.min(1, 10 * h);
          c.rx += (targetRx - c.rx) * k;
          c.rz += (targetRz - c.rz) * k;
          c.wx *= Math.exp(-6 * h);
          c.wz *= Math.exp(-6 * h);
          c.wy *= Math.exp(-2.5 * h);
          if (Math.abs(c.vy) < 0.08) c.vy = 0;
          const sp = Math.hypot(c.vx, c.vz);
          if (sp < 0.025) {
            c.vx = 0;
            c.vz = 0;
          } else {
            const kf = Math.exp(-3.5 * h);
            c.vx *= kf;
            c.vz *= kf;
          }
        }
      }
    }
  }

  // ------------------------------------------------------- Ooo the colors ---
  // Harmless 10-second full-screen animated hue filter. "Not really a gun":
  // firing starts the filter at hue 0 and full-view rainbow wash; updateOooColors
  // advances the hue continuously across every colour and fades the filter out
  // over its final 0.65 s, removing it at exactly 10 s. No projectiles, damage,
  // score or world changes.
  fireOooColors(o, d, p0, def, sourceId) {
    this.consumeAmmo();
    this.oooColors = {
      age: 0,
      hue: 0,
      intensity: 0,
      duration: def.duration ?? OOO_COLORS_DURATION,
    };
    if (this.audio) {
      if (typeof this.audio.oooColors === 'function') this.audio.oooColors();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    return { fired: true, weapon: 'ooocolors', sourceId };
  }

  updateOooColors(dt) {
    const st = this.oooColors;
    if (!st) return;
    st.age += dt;
    st.hue = oooColorsHueAt(st.age);
    st.intensity = oooColorsIntensityAt(st.age);
    if (st.age >= OOO_COLORS_TOTAL) this.oooColors = null;
  }

  // Slow Motion: harmless time-dilation "weapon". Firing sets the global
  // `timeScale` variable to 0.1 (10x slower) and starts a 20-second real-time
  // timer; `updateSlowMotion(realDt)` ages that timer in real seconds and
  // restores `timeScale = 1` when it ends. Firing again restarts the 20 s.
  fireSlowMotion(o, d, p0, def, sourceId) {
    this.consumeAmmo();
    const scale = def.timeScale ?? SLOW_MOTION_SCALE;
    const duration = def.duration ?? SLOW_MOTION_DURATION;
    this.timeScale = scale;
    this.slowMotion = { age: 0, duration, timeScale: scale };
    if (this.audio) {
      if (typeof this.audio.slowMotion === 'function') this.audio.slowMotion();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst(
        [o[0] + d[0] * 0.6, o[1] + d[1] * 0.6, o[2] + d[2] * 0.6],
        SLOW_MOTION_COLOR,
        18,
        this.rng
      );
    }
    return { fired: true, weapon: 'slowmotion', timeScale: this.timeScale, duration, sourceId };
  }

  updateSlowMotion(realDt) {
    const s = this.slowMotion;
    if (!s) return; // `timeScale` can still be set manually by callers/tests
    s.age += realDt;
    if (s.age >= s.duration) {
      this.slowMotion = null;
      this.timeScale = 1;
      return;
    }
    this.timeScale = s.timeScale;
  }

  // Lightning: chain-lightning strike. An animated bolt extends from the
  // player to the aimed planet or spaceship. When it arrives, that target
  // becomes electrified (5 s fuse) and extends its own lightning bolt to its
  // nearest not-yet-electrified planet; that planet does the same, and so on.
  // After 5 seconds every electrified planet/spaceship explodes.
  fireLightning(o, d, p0, def, sourceId) {
    this.consumeAmmo(); // single burst: reverts to the blaster immediately
    const hit = this.raycast(o, d);
    const sHit = this.raycastShip(o, d);
    let target = null;
    let targetKind = null;
    let t = Infinity;
    let hitPoint = null;
    if (hit && (!sHit || hit.t <= sHit.t)) {
      target = hit.planet;
      targetKind = 'planet';
      t = hit.t;
      hitPoint = [o[0] + d[0] * hit.t, o[1] + d[1] * hit.t, o[2] + d[2] * hit.t];
    } else if (sHit) {
      target = sHit.ship;
      targetKind = 'ship';
      t = sHit.t;
      hitPoint = [o[0] + d[0] * sHit.t, o[1] + d[1] * sHit.t, o[2] + d[2] * sHit.t];
    }
    if (this.audio) {
      if (typeof this.audio.lightning === 'function') this.audio.lightning();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    if (!target) {
      return {
        fired: true,
        weapon: 'lightning',
        hit: false,
        target: null,
        targetKind: null,
        chain: null,
        sourceId,
      };
    }
    const chain = { visited: new Set([target]) };
    this.spawnLightningArc(chain, null, [o[0], o[1], o[2]], target, def);
    return {
      fired: true,
      weapon: 'lightning',
      hit: true,
      target,
      targetKind,
      hitPoint,
      t,
      chain,
      sourceId,
    };
  }

  lightningTargetPos(ref) {
    if (!ref) return [0, 0, 0];
    let y = ref.y;
    if (Number.isFinite(ref.bobAmp) && ref.bobAmp !== 0) {
      y += Math.sin(this.renderTime * (ref.bobSpeed || 0) + (ref.bobPhase || 0)) * ref.bobAmp;
    }
    return [ref.x, y, ref.z];
  }

  lightningTargetAlive(ref) {
    if (!ref) return false;
    return this.planets.includes(ref) || this.ships.includes(ref);
  }

  spawnLightningArc(chain, fromRef, fromPos, toRef, def) {
    const start = fromRef ? this.lightningTargetPos(fromRef) : fromPos;
    const end = this.lightningTargetPos(toRef);
    const extendTime = def.extendTime ?? LIGHTNING_EXTEND_TIME;
    const fuseTime = def.fuseTime ?? LIGHTNING_FUSE_TIME;
    const arc = {
      id: this.lightningNextId++,
      chain,
      from: fromRef || null,
      to: toRef,
      x0: start[0],
      y0: start[1],
      z0: start[2],
      x1: end[0],
      y1: end[1],
      z1: end[2],
      age: 0,
      extendTime,
      life: Math.max(LIGHTNING_ARC_LIFE, fuseTime + extendTime + 1.0),
      struck: false,
      seed: this.rng.range(0, 100),
      color: LIGHTNING_BOLT_COLOR,
    };
    this.lightningArcs.push(arc);
    return arc;
  }

  nearestUnvisitedPlanet(fromRef, chain) {
    const pos = this.lightningTargetPos(fromRef);
    let best = null;
    let bestD = Infinity;
    for (const p of this.planets) {
      if (p === fromRef || chain.visited.has(p)) continue;
      const dx = p.x - pos[0];
      const dy = p.y - pos[1];
      const dz = p.z - pos[2];
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  strikeLightning(arc) {
    const target = arc.to;
    if (!this.lightningTargetAlive(target)) return;
    if (!(target.lightningTimer > 0)) {
      target.lightningTimer = LIGHTNING_FUSE_TIME;
      target.lightningStruck = true;
    }
    const pos = this.lightningTargetPos(target);
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst(pos, LIGHTNING_BOLT_COLOR, 16, this.rng);
      this.effects.spawnColorBurst(pos, LIGHTNING_HOT_COLOR, 8, this.rng);
    }
    if (this.audio && typeof this.audio.lightningHit === 'function') this.audio.lightningHit();
    // This electrified target extends its own lightning bolt to its nearest
    // not-yet-electrified planet; that planet will do the same when struck.
    const next = this.nearestUnvisitedPlanet(target, arc.chain);
    if (next) {
      arc.chain.visited.add(next);
      this.spawnLightningArc(arc.chain, target, null, next, WEAPONS.lightning);
    }
  }

  explodeLightningTarget(target, kind) {
    if (!this.lightningTargetAlive(target)) return;
    const pos = this.lightningTargetPos(target);
    const dir = [0, 1, 0.22];
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst(pos, LIGHTNING_BOLT_COLOR, 24, this.rng);
      this.effects.spawnColorBurst(pos, LIGHTNING_HOT_COLOR, 12, this.rng);
    }
    if (kind === 'planet') {
      this.destroyPlanet(target, pos, dir, { fireballSize: 1.35, power: 1.5, explosionScale: 1.15 });
        if (this.audio) this.audio.explode(pos);
    } else {
      this.destroyShip(target, pos, dir, { power: 1.5 });
    }
    // Remove bolts attached to the exploded target.
    if (this.lightningArcs.length > 0) {
      this.lightningArcs = this.lightningArcs.filter((a) => a.from !== target && a.to !== target);
    }
  }

  updateLightning(dt) {
    // Update active bolts: extend, follow moving targets, propagate the chain.
    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      const arc = this.lightningArcs[i];
      arc.age += dt;
      if (!arc.to) {
        this.lightningArcs.splice(i, 1);
        continue;
      }
      if (!this.lightningTargetAlive(arc.to)) {
        this.lightningArcs.splice(i, 1);
        continue;
      }
      if (arc.from && this.lightningTargetAlive(arc.from)) {
        const p0 = this.lightningTargetPos(arc.from);
        arc.x0 = p0[0];
        arc.y0 = p0[1];
        arc.z0 = p0[2];
      }
      const p1 = this.lightningTargetPos(arc.to);
      arc.x1 = p1[0];
      arc.y1 = p1[1];
      arc.z1 = p1[2];
      if (!arc.struck && arc.age >= arc.extendTime) {
        arc.struck = true;
        this.strikeLightning(arc);
      }
      if (arc.age >= arc.life) this.lightningArcs.splice(i, 1);
    }

    // 5 second fuses: every electrified planet/spaceship explodes when its
    // countdown reaches zero.
    for (let i = this.planets.length - 1; i >= 0; i--) {
      const p = this.planets[i];
      if (!(p.lightningTimer > 0)) continue;
      p.lightningTimer -= dt;
      if (p.lightningTimer <= 0) {
        p.lightningTimer = 0;
        this.explodeLightningTarget(p, 'planet');
      }
    }
    for (let i = this.ships.length - 1; i >= 0; i--) {
      const s = this.ships[i];
      if (!(s.lightningTimer > 0)) continue;
      s.lightningTimer -= dt;
      if (s.lightningTimer <= 0) {
        s.lightningTimer = 0;
        this.explodeLightningTarget(s, 'ship');
      }
    }
  }

  // Imploder: single-burst weapon. All planets, spaceships, powerup crystals
  // and stars are sucked spherically into the player's position, then
  // everything explodes outwards and a fresh default star field fades in.
  fireImploder(o, d, p0, def, sourceId) {
    this.consumeAmmo(); // single burst: reverts to the blaster immediately
    // The imploder takes over every target: cancel any Spin effect in progress
    // (restoring the target's shape before it gets sucked in and blasted) and
    // stop any Ascension beams so those planets are captured too.
    if (this.spin) {
      this.releaseSpinTarget(this.spin);
      this.spin = null;
    }
    if (this.ascension) this.releaseAscension();
    const rng = this.rng;
    const imploder = createImploder(o);
    imploder.fx = d[0];
    imploder.fy = d[1];
    imploder.fz = d[2];
    this.imploder = imploder;
    // Hold planet spawns until the suction + outward blast have finished.
    this.spawnPause = Math.max(this.spawnPause, IMPLODER_SPAWN_PAUSE);
    this.spawnTimer = 0.05;

    const capture = (kind, ref, sx, sy, sz) => {
      const rx = sx - o[0];
      const ry = sy - o[1];
      const rz = sz - o[2];
      const r = Math.hypot(rx, ry, rz);
      let out;
      if (r > 1e-6) {
        out = [rx / r, ry / r, rz / r];
      } else {
        const z = rng.range(-1, 1);
        const a = rng.range(0, Math.PI * 2);
        const rr = Math.sqrt(Math.max(0, 1 - z * z));
        out = [rr * Math.cos(a), z, rr * Math.sin(a)];
      }
      // random unit tangent perpendicular to the radial direction: each target
      // spirals around its own axis while being pulled into the player.
      const basis = basisFromDir(out);
      const phi = rng.range(0, Math.PI * 2);
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      const tx = basis[0] * c + basis[3] * s;
      const ty = basis[1] * c + basis[4] * s;
      const tz = basis[2] * c + basis[5] * s;
      imploder.targets.push({ kind, ref, sx, sy, sz, tx, ty, tz, out, dead: false });
    };
    for (const p of this.planets) {
      capture('planet', p, p.x, p.y, p.z);
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.imploderScale = 1;
      p.bobAmp = 0; // freeze bobbing so the planet pulls cleanly into the player
      p.highlight = 0;
    }
    for (const s of this.ships) {
      capture('ship', s, s.x, s.y, s.z);
      s.imploderScale = 1;
      s.highlight = 0;
    }
    // Powerup crystals are sucked in just like planets and spaceships.
    for (const u of this.powerups) {
      capture('powerup', u, u.x, u.y, u.z);
      u.imploderSucked = true;
      u.imploderScale = 1;
      u.scaleMul = 1;
      u.bobAmp = 0; // freeze bobbing so the crystal pulls cleanly into the player
      u.highlight = 0;
    }

    const flash = [o[0] + d[0] * 0.45, o[1] + d[1] * 0.45, o[2] + d[2] * 0.45];
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst(flash, IMPLODER_COLOR, 18, rng);
    }
    if (this.audio) {
      if (typeof this.audio.imploder === 'function') this.audio.imploder();
      else if (typeof this.audio.shoot === 'function') this.audio.shoot();
    }
    return {
      fired: true,
      weapon: 'imploder',
      hit: imploder.targets.length > 0,
      hitCount: imploder.targets.length,
      planetsHit: imploder.targets.filter((t) => t.kind === 'planet').length,
      shipsHit: imploder.targets.filter((t) => t.kind === 'ship').length,
      powerupsHit: imploder.targets.filter((t) => t.kind === 'powerup').length,
      sourceId,
    };
  }

  _imploderTargetAlive(rec) {
    if (rec.kind === 'planet') return this.planets.includes(rec.ref);
    if (rec.kind === 'ship') return this.ships.includes(rec.ref);
    return this.powerups.includes(rec.ref);
  }

  updateImploder(dt) {
    const imp = this.imploder;
    if (!imp) return;
    imp.age += dt;
    if (imp.phase === 'implode') {
      if (imp.age < imp.implodeTime) {
        for (const rec of imp.targets) {
          if (rec.dead) continue;
          if (!this._imploderTargetAlive(rec)) {
            rec.dead = true;
            continue;
          }
          const pos = imploderTargetPosition(imp, rec.sx, rec.sy, rec.sz, rec.tx, rec.ty, rec.tz);
          rec.ref.x = pos.x;
          rec.ref.y = pos.y;
          rec.ref.z = pos.z;
          rec.ref.imploderScale = pos.scale;
          if (rec.kind === 'planet' || rec.kind === 'powerup') rec.ref.scaleMul = pos.scale;
        }
        return;
      }
      // Reached the player: everything bursts outwards.
      imp.phase = 'explode';
      this._detonateImploder(imp);
    }
    if (imp.age >= imp.life) {
      this.imploder = null;
      this.starRegenVersion += 1; // app generates fresh default stars + fades them in
    }
  }

  _detonateImploder(imp) {
    const origin = [imp.x, imp.y, imp.z];
    const fx = imp.fx || 0;
    const fy = imp.fy || 0;
    const fz = imp.fz || 0;
    const core = [origin[0] + fx * 0.45, origin[1] + fy * 0.45 - 0.08, origin[2] + fz * 0.45];
    if (this.explosions) this.explosions.spawn(core, { size: 1.6, life: 0.85 });
    if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
      this.effects.spawnColorBurst(core, IMPLODER_BURST_COLOR, 34, this.rng);
    }
    const rng = this.rng;
    let planetsKilled = 0;
    let shipsKilled = 0;
    let powerupsBurst = 0;
    for (const rec of imp.targets) {
      if (rec.dead) continue;
      if (!this._imploderTargetAlive(rec)) continue;
      let out = rec.out;
      if (!out) {
        const z = rng.range(-1, 1);
        const a = rng.range(0, Math.PI * 2);
        const rr = Math.sqrt(Math.max(0, 1 - z * z));
        out = [rr * Math.cos(a), z, rr * Math.sin(a)];
      }
      // Everything bursts outward from the player along its original radial.
      const hp = [origin[0] + out[0] * 0.16, origin[1] + out[1] * 0.16, origin[2] + out[2] * 0.16];
      const ref = rec.ref;
      ref.x = hp[0];
      ref.y = hp[1];
      ref.z = hp[2];
      ref.imploderScale = 1;
      if (rec.kind === 'planet') {
        ref.scaleMul = 1;
        ref.bobAmp = 0;
        this.destroyPlanet(ref, hp, out, { fireballSize: 1.35, power: 2.4 });
        planetsKilled++;
      } else if (rec.kind === 'ship') {
        this.destroyShip(ref, hp, out, { power: 2.4 });
        shipsKilled++;
      } else {
        // Powerup crystal: burst outward in its own colour and disappear
        // (no score and no weapon change — it is destroyed by the blast).
        const i = this.powerups.indexOf(ref);
        if (i >= 0) this.powerups.splice(i, 1);
        ref.imploderSucked = false;
        if (this.explosions) this.explosions.spawn(hp, { size: 0.9, life: 0.65 });
        if (this.effects && typeof this.effects.spawnColorBurst === 'function') {
          this.effects.spawnColorBurst(hp, ref.color || IMPLODER_BURST_COLOR, 26, rng);
        }
        powerupsBurst++;
      }
      rec.dead = true;
    }
    imp.destroyedPlanets = planetsKilled;
    imp.destroyedShips = shipsKilled;
    imp.destroyedPowerups = powerupsBurst;
    if (this.audio && planetsKilled > 0) this.audio.explode();
  }

  fireAnnihilator(o, d, p0, sourceId) {
    this.consumeAmmo(); // single burst: reverts to the blaster immediately
    // The annihilator destroys everything in play: drop any Spin / Ascension
    // effect first so targets are not left flagged as vanishing.
    if (this.spin) {
      this.releaseSpinTarget(this.spin);
      this.spin = null;
    }
    if (this.ascension) this.releaseAscension();
    // Hold back all planet spawns until the spacetime wave has stopped moving
    // (the wave's full lifetime), then they respawn.
    this.spawnPause = ANNIHILATOR_SPAWN_PAUSE;
    this.spawnTimer = 0.05;
    // Ripple "space-time": a 3D wave blast expands from the player outwards
    // (the renderer draws the wave shells and makes every star bob up & down).
    this.wave = createWave(o);
    const rng = this.rng;
    const targets = this.planets.slice();
    const shipTargets = this.ships.slice();
    const burstPos = [o[0] + d[0] * 0.9, o[1] + d[1] * 0.9, o[2] + d[2] * 0.9];
    if (this.explosions) this.explosions.spawn(burstPos, { size: 1.5, life: 0.85 });
    const far = [o[0] + d[0] * 5.0, o[1] + d[1] * 5.0, o[2] + d[2] * 5.0];
    this.effects.addBeam(p0, far, [1.0, 0.92, 0.55, 0.95], 0.05, 0.3);
    this.effects.addBeam(p0, far, [1.0, 1.0, 1.0, 0.9], 0.09, 0.12);
    this.effects.spawnColorBurst(burstPos, [1.0, 0.88, 0.45], 22, rng);
    for (const planet of targets) {
      const bobY = Math.sin(this.renderTime * planet.bobSpeed + planet.bobPhase) * planet.bobAmp;
      const hp = [planet.x, planet.y + bobY, planet.z];
      this.effects.addBeam(p0, hp, [1.0, 0.88, 0.45, 0.95], 0.022, 0.34);
      this.effects.addBeam(p0, hp, [1.0, 1.0, 1.0, 0.9], 0.045, 0.16);
      this.destroyPlanet(planet, hp, d, { fireballSize: 1.45, power: 1.45 });
    }
    for (const ship of shipTargets) {
      const hp = [ship.x, ship.y, ship.z];
      this.effects.addBeam(p0, hp, [1.0, 0.88, 0.45, 0.95], 0.022, 0.34);
      this.effects.addBeam(p0, hp, [1.0, 1.0, 1.0, 0.9], 0.045, 0.16);
      this.destroyShip(ship, hp, d, { power: 1.45 });
    }
    const hitCount = targets.length + shipTargets.length;
    if (this.audio) {
      this.audio.shoot();
      // Unique nuclear explosion sound for the Annihilator (legacy audio
      // stubs without nuclear() fall back to the normal explosion sample).
      if (typeof this.audio.nuclear === 'function') this.audio.nuclear();
      else if (targets.length > 0) this.audio.explode();
    }
    return {
      fired: true,
      weapon: 'annihilator',
      hit: hitCount > 0,
      hitCount,
      planetsHit: targets.length,
      shipsHit: shipTargets.length,
      sourceId,
    };
  }
}
