// 3D Slot Machine weapon (#153) timing + pose helpers. Shared by the weapon
// spawn (src/extended.js), simulation/payout (src/extended_world.js), the
// EXTOBJ renderer (src/ext_render.js) and tests.
//
// The three reels spin fast then decelerate to stop one after another on the
// red "7" symbol (the 7 sits at reel angle 0, so a full-turn landing puts it on
// the centre payline: 7-7-7). When the third reel lands the jackpot pays out.

export const SLOT_MACHINE = {
  duration: 4.8,            // total lifetime of the 3D prop (s)
  leverPullStart: 0.32,     // lever arm swings down ...
  leverPullEnd: 0.62,
  spinStart: 0.62,          // reels start spinning once the lever is pulled
  reelStop: [1.65, 2.05, 2.45], // left, centre, right reel land on 7
  reelTurns: [4, 5, 6],     // whole turns before each reel snaps to 7 (angle % TAU = 0)
  payoutTime: 2.45,         // third reel lands -> 7-7-7 jackpot
  leverReturnStart: 1.05,
  leverReturnEnd: 1.50,
  growIn: 0.30,
  fadeOut: 0.55,
};

// Symbols painted around each reel drum (index 0 = "7" at the payline when the
// reel is at rest). Keep in sync with the EXTOBJ_FS slot machine reel branch.
export const SLOT_SYMBOLS = ['7', 'BAR', 'cherry', 'bell', 'diamond', 'lemon'];

const TAU = Math.PI * 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };

// Spin angle (radians) of reel i (0 left, 1 centre, 2 right) at prop age `age`.
// At rest the angle is turns * TAU, which is 0 mod TAU -> symbol 0 ("7").
export function slotReelAngle(i, age) {
  const start = SLOT_MACHINE.spinStart;
  const stop = SLOT_MACHINE.reelStop[i];
  const total = SLOT_MACHINE.reelTurns[i] * TAU;
  if (age <= start) return 0;
  if (age < stop) {
    const k = (age - start) / (stop - start);
    // fast spin that decelerates into the stop (ease-out cubic)
    return total * (1 - Math.pow(1 - k, 3));
  }
  // damped mechanical settle wobble around the final 7 position
  const dt = age - stop;
  return total + Math.exp(-dt * 16) * Math.sin(dt * 34) * 0.10;
}

export function slotReelAngles(age) {
  return [slotReelAngle(0, age), slotReelAngle(1, age), slotReelAngle(2, age)];
}

// True when all three reels have landed on 7-7-7 (each reel is within the
// small settle-wobble tolerance of a whole-turn rest angle, i.e. 7 on the line).
export function slotShows777(age) {
  if (age < SLOT_MACHINE.payoutTime) return false;
  return slotReelAngles(age).every((a, i) => {
    const rest = SLOT_MACHINE.reelTurns[i] * TAU;
    const diff = Math.abs(((a - rest + Math.PI) % TAU + TAU) % TAU - Math.PI);
    return diff < 0.12;
  });
}

// Lever pull amount: 0 = upright rest, 1 = fully pulled down.
export function slotLeverAmount(age) {
  const T = SLOT_MACHINE;
  if (age <= T.leverPullStart) return 0;
  if (age < T.leverPullEnd) return smoothstep((age - T.leverPullStart) / (T.leverPullEnd - T.leverPullStart));
  if (age <= T.leverReturnStart) return 1;
  if (age < T.leverReturnEnd) return 1 - smoothstep((age - T.leverReturnStart) / (T.leverReturnEnd - T.leverReturnStart));
  return 0;
}

// Grow-in / shrink-out scale multiplier of the 3D prop over its lifetime.
export function slotMachineScale(age) {
  const T = SLOT_MACHINE;
  const grow = smoothstep(clamp01(age / T.growIn));
  const out = 1 - smoothstep(clamp01((age - (T.duration - T.fadeOut)) / T.fadeOut));
  return grow * (0.55 + 0.45 * out);
}
