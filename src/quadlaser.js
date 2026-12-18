// Quad Laser weapon constants + helper.
//
// A laser machine gun like Dual Lasers: each trigger pull fires FOUR parallel
// laser bolts at the same time, arranged at the four corners of a 15 cm × 15 cm
// square centred on the aim line (perpendicular to the aim direction, ±7.5 cm
// along the aim's right axis and ±7.5 cm along its up axis). All four bolts
// share the exact same aim direction and speed (perfectly parallel), and a
// crystal holds QUAD_LASER_AMMO = 100 trigger pulls (400 bolts).

export const QUAD_LASER_COLOR = [0.78, 0.55, 1.0]; // ultraviolet-white crystal (distinct from every other weapon)
export const QUAD_LASER_BOLT_COLOR = [0.68, 0.28, 1.0]; // electric purple outer glow
export const QUAD_LASER_CORE_COLOR = [0.97, 0.91, 1.0]; // purple-white hot core
export const QUAD_LASER_AMMO = 100; // trigger pulls per crystal (4 bolts each = 400 bolts)
export const QUAD_LASER_COOLDOWN = 0.075; // seconds between trigger pulls (~13.3 pulls/s, laser machine gun)
export const QUAD_LASER_BOLTS = 4; // four bolts fired per trigger pull
export const QUAD_LASER_SPACING = 0.15; // side length of the bolt square: 15 cm × 15 cm
export const QUAD_LASER_HALF_SPACING = QUAD_LASER_SPACING / 2; // ±7.5 cm along right and up
export const QUAD_LASER_SPEED = 36; // m/s laser bolt speed
export const QUAD_LASER_LIFE = 0.5; // seconds before a missed bolt fizzles out
export const QUAD_LASER_RADIUS = 0.02; // collision radius
export const QUAD_LASER_TRACER = 1.1; // long laser streak length (m)
export const QUAD_LASER_WIDTH = 0.036; // outer purple glow beam width (m)
export const QUAD_LASER_CORE_WIDTH = 0.013; // hot purple-white core beam width (m)
export const QUAD_LASER_MUZZLE_FORWARD = 0.06; // muzzles sit 6 cm ahead of the aim origin

// Returns the four parallel muzzle positions at the corners of a `spacing` ×
// `spacing` square centred on `center`, spanning `right` (unit) and `up` (unit)
// perpendicular to the aim direction. Order: (-r,-u), (+r,-u), (-r,+u), (+r,+u).
// Adjacent corners are exactly `spacing` apart (default 15 cm × 15 cm square).
export function quadLaserMuzzles(center, right, up, spacing = QUAD_LASER_SPACING) {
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
  let ux = up[0];
  let uy = up[1];
  let uz = up[2];
  const ul = Math.hypot(ux, uy, uz);
  if (ul > 0) {
    ux /= ul;
    uy /= ul;
    uz /= ul;
  } else {
    ux = 0;
    uy = 1;
    uz = 0;
  }
  const h = spacing / 2;
  const corner = (sr, su) => [
    center[0] + rx * h * sr + ux * h * su,
    center[1] + ry * h * sr + uy * h * su,
    center[2] + rz * h * sr + uz * h * su,
  ];
  return [corner(-1, -1), corner(1, -1), corner(-1, 1), corner(1, 1)];
}
