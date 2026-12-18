// "Roboto" weapon: spawns a Gundam / Transformers-style humanoid mecha at the
// player's left or right side. It enters from that side, rockets to the aimed
// planet, winds up and throws a giant punch, and the planet explodes on impact;
// the robot then lifts off and fades away. Roboto only targets planets — if no
// planet is targeted (empty aim or a spaceship), the shot is wasted ammo and no
// robot is spawned.

import { m4mulChain, m4translation, m4rotX, m4rotY, m4rotZ, m4scale } from './math.js';

export const ROBOTO_COLOR = [0.12, 0.38, 0.98]; // mecha cobalt crystal (distinct from every other weapon)
export const ROBOTO_SCALE = 0.45; // unit mecha (~2.2 units tall) -> ~1 m tall robot
export const ROBOTO_SPAWN_TIME = 0.30; // seconds materialising / popping in at the player's side
export const ROBOTO_DASH_TIME = 0.40; // seconds rocketing from the side entry point to the target planet
export const ROBOTO_WINDUP_TIME = 0.12; // final wind-up / arm thrust time before impact
export const ROBOTO_PUNCH_TIME = 0.28; // total punch phase (includes the wind-up thrust)
export const ROBOTO_RECOVER_TIME = 0.55; // heroic hover, lift-off and fade after impact
export const ROBOTO_IMPACT_AGE = ROBOTO_SPAWN_TIME + ROBOTO_DASH_TIME + ROBOTO_WINDUP_TIME; // 0.82 s
export const ROBOTO_PUNCH_END = ROBOTO_SPAWN_TIME + ROBOTO_DASH_TIME + ROBOTO_PUNCH_TIME; // 0.98 s
export const ROBOTO_TOTAL_TIME = ROBOTO_PUNCH_END + ROBOTO_RECOVER_TIME; // 1.53 s
export const ROBOTO_ENTRY_SIDE_MIN = 1.0; // metres to the player's left or right where the mecha enters
export const ROBOTO_ENTRY_SIDE_MAX = 1.3; // random side-entry distance range
export const ROBOTO_ENTRY_FORWARD = 0.3; // metres ahead of the player at the side entry point
export const ROBOTO_ENTRY_DROP = 0.22; // metres below eye level at entry
export const ROBOTO_PUNCH_STANDOFF = 0.24; // robot centre standoff beyond the target surface when punching
export const ROBOTO_ARM_WINDUP = -0.35; // local arm pull-back before the punch
export const ROBOTO_ARM_EXTEND = 0.36; // local forward reach added by the shader (uArm = 1)
export const ROBOTO_RECOVER_LIFT = 0.85; // metres the robot rises while fading out
export const ROBOTO_MAX_ACTIVE = 6; // safety cap on simultaneous robots

function clamp01(t) {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}
function smooth(t) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}
function easeOutBack(t) {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = x - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

// Phase of a robot at `age` seconds after firing.
export function robotoPhaseAt(age) {
  if (!(age >= ROBOTO_SPAWN_TIME)) return 'spawn';
  if (age < ROBOTO_SPAWN_TIME + ROBOTO_DASH_TIME) return 'dash';
  if (age < ROBOTO_PUNCH_END) return 'punch';
  if (age < ROBOTO_TOTAL_TIME) return 'recover';
  return 'done';
}

// Pop-in scale during the spawn phase (ease-out-back overshoot, then 1).
export function robotoSpawnScaleAt(age) {
  if (!(age > 0)) return 0.01;
  if (age >= ROBOTO_SPAWN_TIME) return 1;
  return Math.max(0.01, easeOutBack(age / ROBOTO_SPAWN_TIME));
}

// Smoothstep dash progress from spawn point (0) to the punch standoff (1).
export function robotoDashEase(t) {
  return smooth(t);
}

// Punch arm pose in local units added along the robot's forward (+Z) axis:
// 0 = neutral; winds back to ROBOTO_ARM_WINDUP during the dash; snaps to +1
// at ROBOTO_IMPACT_AGE; holds through the punch; eases back during recovery.
export function robotoArmPoseAt(age) {
  if (!(age > 0) || age < ROBOTO_SPAWN_TIME) return 0;
  const preImpact = Math.max(ROBOTO_SPAWN_TIME, ROBOTO_IMPACT_AGE - ROBOTO_WINDUP_TIME);
  if (age < preImpact) {
    const t = clamp01((age - ROBOTO_SPAWN_TIME) / Math.max(1e-6, preImpact - ROBOTO_SPAWN_TIME));
    return ROBOTO_ARM_WINDUP * smooth(t);
  }
  if (age < ROBOTO_IMPACT_AGE) {
    const t = clamp01((age - preImpact) / Math.max(1e-6, ROBOTO_IMPACT_AGE - preImpact));
    return ROBOTO_ARM_WINDUP + (1 - ROBOTO_ARM_WINDUP) * smooth(t);
  }
  if (age < ROBOTO_PUNCH_END) return 1;
  const t = clamp01((age - ROBOTO_PUNCH_END) / ROBOTO_RECOVER_TIME);
  return 1 - smooth(t);
}

// Upward lift-off offset during the recovery phase.
export function robotoRecoverLiftAt(age) {
  if (age <= ROBOTO_PUNCH_END) return 0;
  const t = clamp01((age - ROBOTO_PUNCH_END) / ROBOTO_RECOVER_TIME);
  return ROBOTO_RECOVER_LIFT * smooth(t);
}

// Opacity: fully visible through the punch, then fades out over the last half
// of the recovery phase as the robot lifts off.
export function robotoAlphaAt(age) {
  if (!(age > 0)) return 0;
  if (age <= ROBOTO_PUNCH_END) return 1;
  if (age >= ROBOTO_TOTAL_TIME) return 0;
  const t = clamp01((age - ROBOTO_PUNCH_END) / ROBOTO_RECOVER_TIME);
  return 1 - smooth(clamp01((t - 0.45) / 0.55));
}

// Model matrix for one robot: T(x,y,z) · Ry(yaw) · Rx(pitch) · Rz(roll) · S(scale).
// The mecha mesh faces local +Z (punch arm thrusts along +Z).
export function robotoModelMatrix(r) {
  return m4mulChain(
    m4translation(r.x, r.y, r.z),
    m4rotY(r.yaw || 0),
    m4rotX(r.pitch || 0),
    m4rotZ(r.roll || 0),
    m4scale(r.scale || ROBOTO_SCALE)
  );
}
