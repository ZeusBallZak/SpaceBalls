// Weather "weapons": Flood, Snow and Rain. None of them are real weapons —
// they are harmless room-scale weather effects with pure timing helpers so
// the sequences can be unit-tested in Node.

import { m4translation, m4rotY, m4rotX, m4rotZ, m4scale, m4mulChain } from './math.js';

// ------------------------------------------------------------------ Flood ---
// The bottom half of the room fills with animated 3D ocean water (peak depth
// 1.35 m above the real floor = half of a typical 2.7 m room), holds, then
// subsides down into the floor and disappears.
export const FLOOD_COLOR = [0.06, 0.32, 0.78]; // deep ocean blue powerup crystal (distinct from every other weapon)
export const FLOOD_DEPTH = 1.35; // peak water depth above the real floor (bottom half of the room)
export const FLOOD_START_DEPTH = -0.14; // begins / ends below the floor so it rises out of and sinks into it
export const FLOOD_RISE_TIME = 2.6; // seconds to fill to peak depth
export const FLOOD_HOLD_TIME = 8.0; // seconds at peak depth
export const FLOOD_FALL_TIME = 3.0; // seconds to subside back below the floor
export const FLOOD_TOTAL = FLOOD_RISE_TIME + FLOOD_HOLD_TIME + FLOOD_FALL_TIME; // 13.6 s
export const FLOOD_FADE_IN = 0.6; // alpha fade-in while the water first rises
export const FLOOD_PEAK_ALPHA = 0.7; // semi-transparent water surface at full strength
export const FLOOD_PLANE_WIDTH = 7.2; // metres (x) — covers the whole room footprint
export const FLOOD_PLANE_DEPTH = 7.9; // metres (z)
export const FLOOD_PLANE_CENTER_Z = -0.7;
export const FLOOD_GRID_X = 96; // wave mesh tessellation
export const FLOOD_GRID_Z = 104;

function smooth01(t) {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
}

// Water depth relative to the floor (metres) at `age` seconds after firing.
export function floodDepthAt(age) {
  if (age <= 0) return FLOOD_START_DEPTH;
  if (age < FLOOD_RISE_TIME) {
    const e = smooth01(age / FLOOD_RISE_TIME);
    return FLOOD_START_DEPTH + (FLOOD_DEPTH - FLOOD_START_DEPTH) * e;
  }
  const holdEnd = FLOOD_RISE_TIME + FLOOD_HOLD_TIME;
  if (age <= holdEnd) return FLOOD_DEPTH;
  if (age < FLOOD_TOTAL) {
    const e = smooth01((age - holdEnd) / FLOOD_FALL_TIME);
    return FLOOD_DEPTH + (FLOOD_START_DEPTH - FLOOD_DEPTH) * e;
  }
  return FLOOD_START_DEPTH;
}

// 0..1 alpha multiplier for the water surface over the flood sequence.
export function floodAlphaAt(age) {
  if (age <= 0) return 0;
  if (age < FLOOD_FADE_IN) return smooth01(age / FLOOD_FADE_IN);
  const fallStart = FLOOD_RISE_TIME + FLOOD_HOLD_TIME;
  if (age <= fallStart) return 1;
  if (age < FLOOD_TOTAL) return 1 - smooth01((age - fallStart) / FLOOD_FALL_TIME);
  return 0;
}

export function floodPhaseAt(age) {
  if (age <= 0) return 'rising';
  if (age < FLOOD_RISE_TIME) return 'rising';
  if (age <= FLOOD_RISE_TIME + FLOOD_HOLD_TIME) return 'holding';
  if (age < FLOOD_TOTAL) return 'subsiding';
  return 'done';
}

// ------------------------------------------------------------- Snow / Rain ---
// Shared 20-second room-scale weather storm timing.
export const STORM_DURATION = 20.0; // Snow and Rain each fall over the whole room for 20 seconds
export const STORM_FADE_IN = 0.7; // intensity ramp-in at the start
export const STORM_FADE_OUT = 1.3; // intensity ramp-out at the end

// Whole-room emitter bounds (match the playable room volume above the floor).
export const WEATHER_ROOM_MIN_X = -2.9;
export const WEATHER_ROOM_MAX_X = 2.9;
export const WEATHER_ROOM_MIN_Z = -4.05;
export const WEATHER_ROOM_MAX_Z = 2.6;
export const WEATHER_ROOM_TOP = 2.95; // metres above the real floor where snow/rain is born

// 0..1 storm strength at `age` seconds for a storm lasting `duration` seconds:
// smooth ramp-in over fadeIn, 1.0 through the middle, smooth ramp-out at the end.
export function stormIntensity(age, duration = STORM_DURATION, fadeIn = STORM_FADE_IN, fadeOut = STORM_FADE_OUT) {
  if (age <= 0 || age >= duration) return 0;
  if (age < fadeIn) return smooth01(age / fadeIn);
  if (age > duration - fadeOut) return 1 - smooth01((age - (duration - fadeOut)) / fadeOut);
  return 1;
}

// Snow: slowly falling soft flakes over the whole room for 20 s.
export const SNOW_COLOR = [0.96, 0.98, 1.0]; // frost-white powerup crystal (distinct from every other weapon)
export const SNOW_DURATION = STORM_DURATION;
export const SNOW_EMIT_END = SNOW_DURATION - 1.2; // stop birthing flakes so the storm clears on time
export const SNOW_FLAKES_MAX = 460;
export const SNOW_SPAWN_RATE = 54; // flakes per second
export const SNOW_PREWARM = 52; // flakes already drifting through the room on the first frame
export const SNOW_FALL_SPEED_MIN = 0.32; // m/s — slow, gentle snowfall
export const SNOW_FALL_SPEED_MAX = 0.62;
export const SNOW_DRIFT_X_MIN = -0.18;
export const SNOW_DRIFT_X_MAX = 0.16;
export const SNOW_DRIFT_Z_MIN = -0.1;
export const SNOW_DRIFT_Z_MAX = 0.1;
export const SNOW_SWAY_MIN = 0.06; // side-to-side flutter amplitude (m/s)
export const SNOW_SWAY_MAX = 0.17;
export const SNOW_SIZE_MIN = 0.022; // flake quad half-size in metres
export const SNOW_SIZE_MAX = 0.05;
export const SNOW_LIFE_MIN = 9.0;
export const SNOW_LIFE_MAX = 14.0;

// Rain: fast falling rain streaks over the whole room for 20 s.
export const RAIN_COLOR = [0.34, 0.56, 0.86]; // slate storm-blue powerup crystal (distinct from every other weapon)
export const RAIN_DURATION = STORM_DURATION;
export const RAIN_EMIT_END = RAIN_DURATION - 0.8;
export const RAIN_DROPS_MAX = 380;
export const RAIN_SPAWN_RATE = 540; // drops per second
export const RAIN_PREWARM = 70; // drops already falling through the room on the first frame
export const RAIN_SPEED_MIN = 7.2; // m/s — fast falling streaks
export const RAIN_SPEED_MAX = 10.6;
export const RAIN_WIND_X_MIN = -0.9; // slight diagonal wind slant
export const RAIN_WIND_X_MAX = -0.2;
export const RAIN_WIND_Z_MIN = -0.2;
export const RAIN_WIND_Z_MAX = 0.2;
export const RAIN_LENGTH_MIN = 0.28; // streak length in metres
export const RAIN_LENGTH_MAX = 0.58;
export const RAIN_WIDTH_MIN = 0.007; // streak width in metres
export const RAIN_WIDTH_MAX = 0.013;
export const RAIN_LIFE_MIN = 0.9;
export const RAIN_LIFE_MAX = 1.6;

// ------------------------------------------------------- Flood creatures ---
// Fish and dolphins swim inside the flood water. They only ever exist below
// the water surface: they spawn once the water is deep enough (never above the
// water level), swim in horizontal loops inside the water column, and as the
// flood subsides they sink with the shrinking water column down to the floor,
// fade out and disappear before the water is gone.
export const FISH_COLORS = [
  [1.0, 0.55, 0.12], // koi orange
  [0.98, 0.8, 0.16], // golden koi
  [0.2, 0.78, 0.92], // tropical cyan
  [1.0, 0.42, 0.36], // coral red
  [0.55, 0.86, 1.0], // pale blue
];
export const DOLPHIN_COLORS = [
  [0.48, 0.62, 0.8], // dolphin blue-grey
  [0.56, 0.68, 0.82], // lighter grey-blue
  [0.42, 0.56, 0.76], // deep slate blue
];
export const FISH_COUNT = 18; // fish spawned per flood
export const DOLPHIN_COUNT = 4; // dolphins spawned per flood
export const FISH_SPAWN_RATE = 5.0; // fish spawned per second once the water is deep enough
export const DOLPHIN_SPAWN_RATE = 1.2; // dolphins spawned per second once the water is deep enough
export const FISH_SPAWN_DEPTH = 0.3; // minimum water depth (m) before fish may spawn
export const DOLPHIN_SPAWN_DEPTH = 0.55; // minimum water depth (m) before dolphins may spawn
export const FISH_CLEARANCE = 0.09; // metres a fish centre keeps below the water surface
export const DOLPHIN_CLEARANCE = 0.2; // metres a dolphin centre keeps below the water surface
export const FISH_MIN_HEIGHT = 0.035; // metres above the floor a fish centre can sink to
export const DOLPHIN_MIN_HEIGHT = 0.09; // metres above the floor a dolphin centre can sink to
export const FLOOD_FAUNA_FADE_DEPTH = 0.2; // water-depth band over which creatures fade out near the end
export const FISH_ORBIT = {
  xMin: -1.7, xMax: 1.7, zMin: -2.5, zMax: 0.9,
  radiusMin: 0.32, radiusMax: 0.85,
  speedMin: 0.45, speedMax: 0.95,
  sizeMin: 0.17, sizeMax: 0.27,
  yFracMin: 0.25, yFracMax: 0.78,
  bobAmpMin: 0.018, bobAmpMax: 0.045,
  bobFreqMin: 1.5, bobFreqMax: 2.6,
  pitchAmp: 0.1, rollAmp: 0.1,
};
export const DOLPHIN_ORBIT = {
  xMin: -1.2, xMax: 1.2, zMin: -2.2, zMax: 0.6,
  radiusMin: 0.55, radiusMax: 1.0,
  speedMin: 0.32, speedMax: 0.55,
  sizeMin: 0.64, sizeMax: 0.84,
  yFracMin: 0.36, yFracMax: 0.62,
  bobAmpMin: 0.05, bobAmpMax: 0.09,
  bobFreqMin: 0.9, bobFreqMax: 1.4,
  pitchAmp: 0.2, rollAmp: 0.12,
};

// 0..1 visibility of a creature as the water gets shallower: 1 while the
// water is at least FLOOD_FAUNA_FADE_DEPTH deeper than its clearance + floor
// margin, smoothly fading to 0 as the water column collapses (the creature is
// sitting on the floor by then and disappears).
export function floodFaunaFade(depth, clearance, minHeight) {
  const wet = depth - (clearance + minHeight);
  if (!(wet > 0)) return 0;
  return Math.min(1, wet / FLOOD_FAUNA_FADE_DEPTH);
}

// Allowed centre-height range [lo, hi] (metres) for a creature: always between
// the floor (+ minHeight) and `clearance` below the water surface at `level`.
export function floodFaunaYRange(level, floorY, clearance, minHeight) {
  const lo = floorY + minHeight;
  const hi = Math.max(lo, level - clearance);
  return [lo, hi];
}

// Model matrix for a swimming creature:
// T(x, y, z) · Ry(yaw) · Rx(pitch) · Rz(roll) · S(size).
export function floodFaunaMatrix(c) {
  return m4mulChain(
    m4translation(c.x, c.y, c.z),
    m4rotY(c.yaw || 0),
    m4rotX(c.pitch || 0),
    m4rotZ(c.roll || 0),
    m4scale(c.size || 1)
  );
}
