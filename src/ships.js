// Spaceship enemy class definitions and flight helpers.
//
// Spaceships are a second enemy class: they slowly fly through the room (in
// one side and out the other), can be shot like planets, and explode with the
// same animated fireball sprites at half the standard planet explosion size.

export const SHIP_HP = 1;
export const SHIP_SCORE = 150;
export const SHIP_EXPLOSION_SCALE = 0.5; // half the planet fireball size
export const SHIP_INTERVAL_MIN = 11; // seconds between ship spawns
export const SHIP_INTERVAL_MAX = 16;
export const SHIP_FIRST_DELAY = 5; // first ship appears 5 s into the game
export const MAX_SHIPS = 2;
export const SHIP_PATH_HALF = 3.2; // metres each side of the crossing point

// Glowing thruster trails: each engine nozzle records its recent world
// positions so the renderer can draw a bright, tapering additive flame ribbon
// behind it (white-hot core at the nozzle fading into the exhaust colour).
export const SHIP_TRAIL_LIFE = 0.8; // seconds of nozzle history kept per engine
export const SHIP_TRAIL_STEP = 0.055; // seconds between exhaust sparkle puffs

// Planet avoidance while flying: if a planet sits within the swept corridor
// ahead of a ship, the ship bends its lateral offset smoothly around it
// (passing at least SHIP_AVOID_RADIUS from the planet centre) and returns to
// its base line afterwards.
export const SHIP_AVOID_RADIUS = 0.9; // metres lateral clearance from planet centre
export const SHIP_AVOID_LOOKAHEAD = 2.2; // metres ahead where steering begins
export const SHIP_AVOID_RETURN = 1.3; // metres behind before returning to the base line
export const SHIP_AVOID_VERTICAL = 0.95; // planets further above/below the path are ignored
export const SHIP_LATERAL_SPEED = 0.62; // max sideways steering speed (m/s)

// Smooth path tweening (so the ships turn smoothly):
//  * the sideways speed is acceleration-limited and eased proportionally toward
//    the desired lateral offset, so every course change is an S-curve with
//    continuous velocity (no sudden sideways jumps or corners),
//  * the hull heading follows the exact tangent of that tweened path (including
//    the wobble and bob derivatives) and is turn-rate limited,
//  * the hull banks smoothly into turns: roll eases exponentially toward the
//    idle sway plus a bank angle proportional to the sideways speed.
export const SHIP_STEER_GAIN = 2.4; // 1/s proportional tween gain toward the desired offset
export const SHIP_LATERAL_ACCEL = 0.9; // m/s^2 max change of sideways speed (tween in/out)
export const SHIP_TURN_RATE = 2.6; // rad/s max heading turn rate
export const SHIP_BANK_GAIN = 0.55; // bank radians per m/s of sideways speed
export const SHIP_BANK_MAX = 0.34; // rad max bank angle
export const SHIP_BANK_SMOOTH = 3.4; // 1/s exponential easing of the bank (roll)
export const SHIP_TWEEN_SUBSTEP = 0.0125; // s max integration substep of the steering tween

// Standard planet explosion billboard width is 0.85 + 0.15 * 1.4 = 1.06 m;
// spaceships use exactly half of that.
export const SHIP_FIREBALL_SIZE = SHIP_EXPLOSION_SCALE * (0.85 + 0.15 * 1.4);

export const SHIP_TYPES = [
  {
    id: 'dart',
    name: 'Dart Interceptor',
    hp: SHIP_HP,
    score: SHIP_SCORE,
    boundR: 0.3,
    speed: [0.5, 0.72],
    exhaust: [[-0.026, -0.006, 0.23], [0.026, -0.006, 0.23]],
    exhaustColor: [1.0, 0.62, 0.24],
    thrusterWidth: 0.085, // full ribbon width at the nozzles (m)
    palette: [[0.45, 0.75, 1.0], [0.85, 0.92, 1.0], [1.0, 0.62, 0.22], [0.3, 0.45, 0.7]],
  },
  {
    id: 'cruiser',
    name: 'Bulwark Cruiser',
    hp: SHIP_HP,
    score: SHIP_SCORE,
    boundR: 0.38,
    speed: [0.36, 0.52],
    exhaust: [[-0.26, -0.005, 0.3], [0.26, -0.005, 0.3], [0.0, 0.0, 0.3]],
    exhaustColor: [0.45, 1.0, 0.78],
    thrusterWidth: 0.14, // full ribbon width at the nozzles (m)
    palette: [[0.75, 0.72, 0.64], [0.94, 0.56, 0.2], [0.45, 1.0, 0.78], [0.4, 0.4, 0.46]],
  },
  {
    id: 'saucer',
    name: 'Orbiter Saucer',
    hp: SHIP_HP,
    score: SHIP_SCORE,
    boundR: 0.34,
    speed: [0.4, 0.58],
    exhaust: [[0, -0.11, 0]],
    exhaustColor: [0.55, 0.95, 1.0],
    thrusterWidth: 0.13, // full ribbon width at the emitter (m)
    palette: [[0.65, 0.42, 0.95], [0.45, 0.9, 1.0], [1.0, 0.5, 0.82], [0.3, 0.2, 0.55]],
  },
];

// Orthonormal ship basis (right, up, back) from the ship's flight direction
// and bank roll. The ship models are authored with the nose pointing to -Z,
// so local +Z (back) maps to the opposite of the flight direction.
export function shipBasis(ship) {
  // fx/fy/fz is the actual (possibly curved, planet-avoiding) heading followed
  // by updateShipPosition(); fall back to dx/dy/dz for static/basis tests.
  const hx = ship.fx !== undefined ? ship.fx : ship.dx;
  const hy = ship.fy !== undefined ? ship.fy : ship.dy;
  const hz = ship.fz !== undefined ? ship.fz : ship.dz;
  const fx = hx;
  const fy = hy;
  const fz = hz;
  let rx = -fz;
  let ry = 0;
  let rz = fx;
  const rl = Math.hypot(rx, ry, rz);
  if (rl < 1e-4) {
    rx = 1;
    ry = 0;
    rz = 0;
  } else {
    rx /= rl;
    rz /= rl;
  }
  let ux = ry * fz - rz * fy;
  let uy = rz * fx - rx * fz;
  let uz = rx * fy - ry * fx;
  const c = Math.cos(ship.roll || 0);
  const s = Math.sin(ship.roll || 0);
  const r2x = rx * c + ux * s;
  const r2y = ry * c + uy * s;
  const r2z = rz * c + uz * s;
  const u2x = ux * c - rx * s;
  const u2y = uy * c - ry * s;
  const u2z = uz * c - rz * s;
  return {
    rx: r2x, ry: r2y, rz: r2z,
    ux: u2x, uy: u2y, uz: u2z,
    bx: -fx, by: -fy, bz: -fz,
  };
}

// Column-major model matrix: T(position) * basis(right, up, back).
export function shipModelMatrix(ship) {
  const b = shipBasis(ship);
  const s = (ship.imploderScale ?? 1) * (ship.riftScale ?? 1); // imploder + Rift suction shrink (1 = normal size)
  // Spin weapon: rotate the ship around its vertical (local up) axis and
  // squash that axis so it flattens into a disc (spinSquash 1 = normal).
  const ang = ship.spinAngle ?? 0;
  const squash = ship.spinSquash ?? 1;
  const c = Math.cos(ang);
  const sn = Math.sin(ang);
  const rx = b.rx * c - b.bx * sn, ry = b.ry * c - b.by * sn, rz = b.rz * c - b.bz * sn;
  const bx = b.bx * c + b.rx * sn, by = b.by * c + b.ry * sn, bz = b.bz * c + b.rz * sn;
  const us = s * squash;
  return new Float32Array([
    rx * s, ry * s, rz * s, 0,
    b.ux * us, b.uy * us, b.uz * us, 0,
    bx * s, by * s, bz * s, 0,
    ship.x, ship.y, ship.z, 1,
  ]);
}

// Transform a ship-local point (model space, metres) into world space.
export function shipLocalToWorld(ship, lx, ly, lz) {
  const b = shipBasis(ship);
  return [
    ship.x + b.rx * lx + b.ux * ly + b.bx * lz,
    ship.y + b.ry * lx + b.uy * ly + b.by * lz,
    ship.z + b.rz * lx + b.uz * ly + b.bz * lz,
  ];
}
