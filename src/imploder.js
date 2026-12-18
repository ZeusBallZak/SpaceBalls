// Imploder weapon: spherical implosion → outward explosion → new stars.
//
// Pure math/state helpers (unit-testable in Node) mirroring the GLSL in
// STAR_VS / GLOW_VS (stars) and the shell helpers used by the renderer.
//
// Timeline (seconds after firing):
//   0 .. IMPLODER_IMPLODE_TIME   all planets, spaceships and stars are pulled
//                                 spherically inward into the player's position
//                                 (planets/ships along curved spiral paths; stars
//                                 straight radially, without spinning).
//   IMPLODER_IMPLODE_TIME .. +IMPLODER_EXPLODE_TIME
//                                 everything bursts outward from the player:
//                                 captured targets are destroyed with outward
//                                 debris/fireballs, the old stars are blasted
//                                 outward and vanish while a shockwave expands.
//   after IMPLODER_LIFE           Game increments starRegenVersion; the app
//                                 generates a fresh default star field which
//                                 fades in over IMPLODER_STAR_FADE_TIME.

export const IMPLODER_IMPLODE_TIME = 2.4; // seconds of spherical suction
export const IMPLODER_EXPLODE_TIME = 1.2; // seconds of outward blast
export const IMPLODER_LIFE = IMPLODER_IMPLODE_TIME + IMPLODER_EXPLODE_TIME; // 3.6 s
export const IMPLODER_SPAWN_PAUSE = IMPLODER_LIFE; // planet + ship spawns hold until the blast ends
export const IMPLODER_STAR_FADE_TIME = 1.6; // seconds new default stars fade in
export const IMPLODER_SWIRL = 2.2; // radians of spherical swirl for planets/ships during suction
export const IMPLODER_STAR_BURST = 2.6; // blasted stars fly out to 2.6x their original radius
export const IMPLODER_SHELL_START_RADIUS = 4.6; // metres: contracting suction shell starts here
export const IMPLODER_BURST_RADIUS = 6.5; // metres: expanding blast shell reaches here
export const IMPLODER_SHELL_DEPTH = 0.78; // trailing inner shell radius relative to the main shell
export const IMPLODER_COLOR = [0.55, 0.32, 1.0]; // event-horizon indigo (crystal + suction shell)
export const IMPLODER_BURST_COLOR = [0.9, 0.55, 1.0]; // bright violet-white outward shockwave

function clamp01(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function smoothstep(a, b, x) {
  let t = (x - a) / (b - a);
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return t * t * (3 - 2 * t);
}

export function createImploder(origin) {
  return {
    x: origin[0],
    y: origin[1],
    z: origin[2],
    age: 0,
    phase: 'implode', // 'implode' | 'explode'
    implodeTime: IMPLODER_IMPLODE_TIME,
    explodeTime: IMPLODER_EXPLODE_TIME,
    life: IMPLODER_LIFE,
    targets: [], // { kind, ref, sx, sy, sz, tx, ty, tz, out:[dx,dy,dz] }
    destroyedPlanets: 0,
    destroyedShips: 0,
  };
}

export function imploderPhase(imploder) {
  if (!imploder) return 'none';
  return imploder.age < IMPLODER_IMPLODE_TIME ? 'implode' : 'explode';
}

// Linear suction progress 0..1 during the implosion phase.
export function imploderSuckProgress(imploder) {
  return clamp01(imploder.age / IMPLODER_IMPLODE_TIME);
}

// Radial pull fraction (accelerating: slow start, fast finish into the player).
export function imploderPull(t) {
  const u = clamp01(t);
  return u * u;
}

export function imploderSwirlAngle(t) {
  return IMPLODER_SWIRL * clamp01(t);
}

// Position + scale of a captured planet/ship at its current suction progress.
// `tangent` is a unit vector perpendicular to the target's initial radial
// vector; the target spirals around that tangent while its radius shrinks to 0
// (arriving exactly at the player origin when t = 1).
export function imploderTargetPosition(imploder, sx, sy, sz, tx, ty, tz) {
  const t = imploderSuckProgress(imploder);
  const pull = imploderPull(t);
  const angle = imploderSwirlAngle(t);
  const rx = sx - imploder.x;
  const ry = sy - imploder.y;
  const rz = sz - imploder.z;
  const r = Math.hypot(rx, ry, rz);
  const keep = 1 - pull;
  const c = Math.cos(angle) * keep;
  const s = Math.sin(angle) * keep;
  return {
    x: imploder.x + rx * c + tx * r * s,
    y: imploder.y + ry * c + ty * r * s,
    z: imploder.z + rz * c + tz * r * s,
    scale: Math.max(0.04, keep),
  };
}

// Ease-out progress of the outward blast phase (0..1).
export function imploderBurstProgress(imploder) {
  return clamp01((imploder.age - IMPLODER_IMPLODE_TIME) / IMPLODER_EXPLODE_TIME);
}

export function imploderBurstEase(t) {
  const u = clamp01(t);
  return 1 - (1 - u) * (1 - u);
}

// Star transform mirrored exactly by STAR_VS / GLOW_VS:
//   implode: shrink the radial offset toward the player by (1 - t^2) with NO
//            rotation/spin — every star is sucked straight along its own
//            radial line into the player (spherical convergence).
//   explode: stars leave the player along those same radial directions,
//            out to IMPLODER_STAR_BURST * original radius, fading/shrinking away.
export function imploderStarTransform(imploder, x, y, z) {
  if (!imploder) return { x, y, z, scale: 1 };
  const rx = x - imploder.x;
  const ry = y - imploder.y;
  const rz = z - imploder.z;
  if (imploder.age < IMPLODER_IMPLODE_TIME) {
    const t = imploderSuckProgress(imploder);
    const keep = 1 - imploderPull(t);
    return {
      x: imploder.x + rx * keep,
      y: imploder.y + ry * keep,
      z: imploder.z + rz * keep,
      scale: Math.max(0.02, keep),
    };
  }
  const t = clamp01((imploder.age - IMPLODER_IMPLODE_TIME) / IMPLODER_EXPLODE_TIME);
  const outT = imploderBurstEase(t);
  const grow = Math.min(1, outT * 4);
  const fadeOut = 1 - smoothstep(0.6, 1.0, t);
  const scale = (0.02 + 0.98 * grow) * fadeOut;
  return {
    x: imploder.x + rx * IMPLODER_STAR_BURST * outT,
    y: imploder.y + ry * IMPLODER_STAR_BURST * outT,
    z: imploder.z + rz * IMPLODER_STAR_BURST * outT,
    scale,
  };
}

// Contracting suction shell radius (implode) / expanding shockwave radius (explode).
export function imploderShellRadius(imploder) {
  if (!imploder) return 0;
  if (imploder.age < IMPLODER_IMPLODE_TIME) {
    const t = clamp01(imploder.age / IMPLODER_IMPLODE_TIME);
    return Math.max(0.05, IMPLODER_SHELL_START_RADIUS * Math.pow(1 - t, 1.5));
  }
  const t = clamp01((imploder.age - IMPLODER_IMPLODE_TIME) / IMPLODER_EXPLODE_TIME);
  return 0.12 + IMPLODER_BURST_RADIUS * imploderBurstEase(t);
}

// Opacity of the translucent 3D shells for the current imploder phase.
export function imploderShellOpacity(imploder) {
  if (!imploder || imploder.age < 0 || imploder.age >= IMPLODER_LIFE) return 0;
  if (imploder.age < IMPLODER_IMPLODE_TIME) {
    const t = clamp01(imploder.age / IMPLODER_IMPLODE_TIME);
    return Math.min(1, imploder.age / 0.18) * (0.2 + 0.62 * t);
  }
  const t = clamp01((imploder.age - IMPLODER_IMPLODE_TIME) / IMPLODER_EXPLODE_TIME);
  return Math.pow(1 - t, 1.5);
}
