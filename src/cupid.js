// Cupid weapon: fires a traditional arrow. When the arrow hits a planet, that
// planet falls in love with its nearest neighbour: it slowly drifts over until
// the two planets are almost touching (a tiny surface gap), while love hearts
// float up over both planets. Completely harmless — the arrow deals no damage.
//
// Pure constants + small helpers so the rules can be unit-tested in Node.

export const CUPID_COLOR = [1.0, 0.23, 0.5]; // rose-pink Cupid powerup crystal (distinct from every other weapon)
export const CUPID_ARROW_SPEED = 14.0; // m/s arrow launch speed
export const CUPID_ARROW_RADIUS = 0.11; // swept collision radius
export const CUPID_ARROW_GRAVITY = 2.2; // m/s^2 gentle arrow drop
export const CUPID_ARROW_LIFE = 4.0; // seconds before the arrow fizzles out

// Love-struck planet movement
export const CUPID_LOVE_GAP = 0.012; // metres between the two planet surfaces when "almost touching"
export const CUPID_MOVE_SPEED = 0.2; // m/s slow drift toward the partner planet

// Love hearts floating up over both planets
export const CUPID_HEART_INTERVAL_MIN = 0.16; // seconds between hearts per planet
export const CUPID_HEART_INTERVAL_MAX = 0.34;
export const CUPID_HEART_LIFE_MIN = 1.2;
export const CUPID_HEART_LIFE_MAX = 2.1;
export const CUPID_HEART_SIZE_MIN = 0.075; // heart quad half-height in metres
export const CUPID_HEART_SIZE_MAX = 0.14;
export const CUPID_MAX_HEARTS = 220;
export const CUPID_HIT_HEARTS = 12; // hearts bursting over each planet when the arrow strikes
export const CUPID_TOGETHER_HEARTS = 8; // extra hearts over each planet when they finally touch
export const CUPID_SPLAT_HEARTS = 5; // little heart puff when the arrow misses / hits a ship or floor
export const CUPID_HEART_COLORS = [
  [1.0, 0.22, 0.42], // rose red
  [1.0, 0.45, 0.62], // hot pink
  [0.95, 0.14, 0.3], // deep crimson-pink
  [1.0, 0.62, 0.74], // soft blush pink
];

// Returns the nearest planet to `planet` (by centre-to-centre distance),
// excluding `planet` itself. Returns null when there is no other planet.
export function nearestPlanet(planet, planets) {
  let best = null;
  let bestD = Infinity;
  for (const p of planets || []) {
    if (!p || p === planet || p.id === planet.id) continue;
    const d = Math.hypot(p.x - planet.x, p.y - planet.y, p.z - planet.z);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// Centre-to-centre distance at which two loving planets are "almost touching".
export function cupidLoveDistance(a, b) {
  return (a.radius || 0) + (b.radius || 0) + CUPID_LOVE_GAP;
}
