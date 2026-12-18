// Dual Lasers weapon constants + helper.
//
// A laser machine gun: each trigger pull fires TWO parallel laser bolts at the
// same time, DUAL_LASERS_SPACING = 0.12 m (12 cm) apart — centred on the aim
// line, one offset half the spacing to the left and one to the right along the
// aim's right vector. Both bolts share the exact same aim direction and speed
// (perfectly parallel), and a crystal holds DUAL_LASERS_AMMO = 100 trigger
// pulls (200 bolts).

export const DUAL_LASERS_COLOR = [1.0, 0.12, 0.26]; // laser red crystal (distinct from every other weapon)
export const DUAL_LASERS_CORE_COLOR = [1.0, 0.92, 0.94]; // white-hot laser core
export const DUAL_LASERS_AMMO = 100; // trigger pulls per crystal (2 bolts each = 200 bolts)
export const DUAL_LASERS_COOLDOWN = 0.075; // seconds between trigger pulls (~13.3 pulls/s, laser machine gun)
export const DUAL_LASERS_BOLTS = 2; // two bolts fired per trigger pull
export const DUAL_LASERS_SPACING = 0.12; // metres between the two parallel bolts (12 cm)
export const DUAL_LASERS_HALF_SPACING = DUAL_LASERS_SPACING / 2; // ±6 cm from the aim line
export const DUAL_LASERS_SPEED = 36; // m/s laser bolt speed
export const DUAL_LASERS_LIFE = 0.5; // seconds before a missed bolt fizzles out
export const DUAL_LASERS_RADIUS = 0.02; // collision radius
export const DUAL_LASERS_TRACER = 1.1; // long laser streak length (m)
export const DUAL_LASERS_WIDTH = 0.036; // outer glow beam width (m)
export const DUAL_LASERS_CORE_WIDTH = 0.013; // hot white core beam width (m)
export const DUAL_LASERS_MUZZLE_FORWARD = 0.06; // muzzles sit 6 cm ahead of the aim origin

// Returns the two parallel muzzle positions [left, right] for an aim line
// centred at `center` with unit `right` vector. The two points are exactly
// `spacing` metres apart (±spacing/2 along `right`).
export function dualLaserMuzzles(center, right, spacing = DUAL_LASERS_SPACING) {
  let rx = right[0];
  let ry = right[1];
  let rz = right[2];
  const rl = Math.hypot(rx, ry, rz);
  if (rl > 0) {
    rx /= rl;
    ry /= rl;
    rz /= rl;
  } else {
    rx = 1;
    ry = 0;
    rz = 0;
  }
  const half = spacing / 2;
  return [
    [center[0] - rx * half, center[1] - ry * half, center[2] - rz * half],
    [center[0] + rx * half, center[1] + ry * half, center[2] + rz * half],
  ];
}
