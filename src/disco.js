// Disco weapon: harmless party makeover. Firing it turns every planet in play
// (and every planet spawned during the party) into a spinning mirror-ball
// planet — DISCO_VS/FS cuts the sphere into staggered rings of flat mirror
// tiles, each reflecting the studio environment map (fake environment-map
// reflections, never real scene reflections) with coloured spotlight glints
// and twinkling sparkles. The whole effect lasts DISCO_DURATION = 20 s: a
// synthesized four-on-the-floor disco groove loops (truncated on its final
// pass), six cones of coloured light sweep the room (game.disco.beams →
// DISCO_BEAM shader), the lights fade out over the last second, and at 20 s
// the makeover ends and planets return to normal.

export const DISCO_COLOR = [0.78, 0.82, 0.92]; // mirror-ball silver powerup crystal (distinct from every other weapon)
export const DISCO_BPM = 120; // four-on-the-floor disco tempo
export const DISCO_BEAT = 60 / DISCO_BPM; // 0.5 s per beat
export const DISCO_BARS = 4; // the groove is a 4-bar loop
export const DISCO_LOOP_SECONDS = DISCO_BARS * 4 * DISCO_BEAT; // 8 s per loop
export const DISCO_DURATION = 20.0; // total lifetime of the disco effect in seconds
export const DISCO_FADE_IN = 0.8; // seconds for the lights to come up
export const DISCO_FADE_OUT = 1.0; // seconds for the lights to fade out at the end
export const DISCO_TILE_ROWS = 11; // latitude rings of mirror tiles on each planet
export const DISCO_TILE_COLS = 20; // tile columns around the equator
export const DISCO_BEAM_COUNT = 6; // coloured spotlight cones sweeping the room
export const DISCO_BEAM_HEIGHT = 3.05; // metres above the real floor where the cones start
export const DISCO_BEAM_LENGTH = 3.1; // metres from cone apex to base (lands just above the floor)
export const DISCO_BEAM_RADIUS = 0.72; // base radius of each cone in metres
export const DISCO_BEAM_SPEED = 0.9; // rad/s — how fast the apexes and leans sweep around
export const DISCO_BEAM_TILT = 0.42; // how far each cone leans away from straight down
export const DISCO_BEAM_SWING = 0.55; // radians of sinusoidal swing added to the lean
export const DISCO_BEAM_COLORS = [
  [1.0, 0.15, 0.85], // hot magenta
  [0.1, 0.85, 1.0], // electric cyan
  [1.0, 0.85, 0.1], // spotlight yellow
  [0.25, 1.0, 0.35], // laser lime
  [1.0, 0.4, 0.08], // tangerine
  [0.6, 0.3, 1.0], // ultraviolet
];

// 0..1 disco light intensity: eases in over DISCO_FADE_IN, holds at 1, then
// fades back out over the final DISCO_FADE_OUT seconds (0 at DISCO_DURATION).
export function discoIntensityAt(age) {
  if (!(age > 0) || age >= DISCO_DURATION) return 0;
  const fadeIn = Math.min(1, age / DISCO_FADE_IN);
  const fadeOut = Math.min(1, (DISCO_DURATION - age) / DISCO_FADE_OUT);
  return Math.min(fadeIn, fadeOut);
}

// Per-planet mirror-ball style: a random seed (tile glint phase / facet jitter)
// and the planet's primary palette colour used to tint its reflections.
// Falls back to the mirror-ball silver crystal colour.
export function createDiscoStyle(seed = 0, tint = null) {
  const c = tint && tint.length >= 3 ? tint : DISCO_COLOR;
  return { seed, tint: [c[0], c[1], c[2]] };
}

// Six coloured spotlight cones for the disco at routine time `age` (seconds),
// rooted `floorY` above the real floor. Pure function: returns an array of
// `{ x, y, z, dx, dy, dz, length, radius, color, seed }` where (x,y,z) is the
// apex, (dx,dy,dz) is the unit cone axis pointing down into the room, and
// length/radius size the cone. Apexes circle the play area while each cone's
// lean sweeps around, so the coloured pools of light keep moving.
export function buildDiscoBeams(age, floorY = 0, seed = 0) {
  const beams = [];
  for (let k = 0; k < DISCO_BEAM_COUNT; k++) {
    const baseAngle = (k / DISCO_BEAM_COUNT) * Math.PI * 2 + seed;
    const ang = baseAngle + age * DISCO_BEAM_SPEED * 0.6;
    const ax = Math.cos(ang) * 1.45;
    const az = -0.55 + Math.sin(ang) * 1.25;
    const ay = floorY + DISCO_BEAM_HEIGHT;
    const leanAng =
      baseAngle * 1.7 +
      age * DISCO_BEAM_SPEED +
      Math.sin(age * DISCO_BEAM_SPEED + k * 1.9) * DISCO_BEAM_SWING;
    let dx = Math.sin(leanAng) * DISCO_BEAM_TILT;
    let dy = -1.0;
    let dz = Math.cos(leanAng) * DISCO_BEAM_TILT;
    const dl = Math.hypot(dx, dy, dz) || 1;
    dx /= dl;
    dy /= dl;
    dz /= dl;
    beams.push({
      x: ax,
      y: ay,
      z: az,
      dx,
      dy,
      dz,
      length: DISCO_BEAM_LENGTH,
      radius: DISCO_BEAM_RADIUS,
      color: DISCO_BEAM_COLORS[k % DISCO_BEAM_COLORS.length],
      seed: k * 1.37 + 0.5,
    });
  }
  return beams;
}

// Model matrix for one light cone: maps the unit cone (apex at the origin,
// opening along local -Y, base radius 1 at y = -1) onto the beam: apex
// translation, -Y → cone axis, scaled by radius (x/z) and length (y).
export function discoBeamMatrix(beam) {
  const dx = beam.dx, dy = beam.dy, dz = beam.dz;
  // u = normalize(cross(axis, up)) with up = (0, 1, 0); fallback to +X
  let ux = -dz, uy = 0, uz = dx;
  let ul = Math.hypot(ux, uy, uz);
  if (ul < 1e-5) {
    ux = 1;
    uy = 0;
    uz = 0;
    ul = 1;
  }
  ux /= ul;
  uy /= ul;
  uz /= ul;
  // v = cross(axis, u)
  const vx = dy * uz - dz * uy;
  const vy = dz * ux - dx * uz;
  const vz = dx * uy - dy * ux;
  const R = beam.radius ?? DISCO_BEAM_RADIUS;
  const L = beam.length ?? DISCO_BEAM_LENGTH;
  return new Float32Array([
    ux * R, uy * R, uz * R, 0,
    -dx * L, -dy * L, -dz * L, 0,
    vx * R, vy * R, vz * R, 0,
    beam.x, beam.y, beam.z, 1,
  ]);
}
