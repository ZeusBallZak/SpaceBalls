// Extended arsenal runtime: Wave 2 + Wave 3 (104 new weapons/powerups,
// concepts #53-#156). Built on top of the existing game systems (planets,
// ships, powerups, effects, debris, explosions, audio) plus a generic
// extended layer: projectiles/balls, sticky bombs, ropes, pattern shots,
// global room makeovers/weather/filters, companions and target effects.
// Rendering is done by src/ext_render.js from ext.vis sprites, ext.filter
// overlays and per-target `extLook` makeover records.

import { PLANET_TYPES, PLANET_HP, POWERUP_RADIUS, POWERUP_BOUND_RADIUS, POWERUP_LIFETIME, WEAPONS } from './game.js';
import { projectilePatternFor, projectileSeedFor } from './projectile_textures.js';
import { SLOT_MACHINE } from './slot_machine.js';
import { randomCrystalStyle } from './crystal_textures.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
export const ROOM_X = [-2.8, 2.8];
export const ROOM_Z = [-4.0, 2.5];
export const ROOM_MAX_Y = 3.0;
export const TAU = Math.PI * 2;

// Sprite shape ids (see EXT_SPRITE_FS).
export const SHAPE = {
  glow: 0, ring: 1, bubble: 2, puff: 3, star: 4, square: 5, heart: 6, note: 7, tri: 8, jelly: 9,
  // Rich SDF/noise shapes added with the procedural-detail upgrade:
  spiral: 10, flame: 11, snowflake: 12, bolt: 13, diamond: 14, crescent: 15, leaf: 16, wing: 17,
};

export const C = {
  white: [1.0, 1.0, 1.0], ice: [0.72, 0.92, 1.0], bubble: [0.72, 0.9, 1.0], smoke: [0.72, 0.72, 0.75],
  fire: [1.0, 0.5, 0.12], gold: [1.0, 0.82, 0.25], pink: [1.0, 0.45, 0.72], red: [1.0, 0.25, 0.2],
  green: [0.35, 0.92, 0.42], lime: [0.75, 1.0, 0.3], blue: [0.3, 0.62, 1.0], violet: [0.65, 0.35, 1.0],
  orange: [1.0, 0.62, 0.16], cyan: [0.2, 0.95, 0.95], yellow: [1.0, 0.95, 0.35], brown: [0.55, 0.34, 0.18],
  grey: [0.55, 0.57, 0.62], dark: [0.12, 0.12, 0.16], purple: [0.72, 0.3, 0.95], mint: [0.55, 1.0, 0.8],
  chrome: [0.8, 0.84, 0.9], teal: [0.1, 0.72, 0.68], salmon: [1.0, 0.58, 0.48], rainbow: [1.0, 0.5, 0.85],
  rose: [1.0, 0.55, 0.65], cream: [1.0, 0.92, 0.78], caramel: [0.86, 0.58, 0.32], grass: [0.3, 0.72, 0.36],
  wood: [0.5, 0.33, 0.18], sand: [0.9, 0.8, 0.55], steel: [0.6, 0.65, 0.72], dough: [0.86, 0.62, 0.34],
  mustard: [0.85, 0.66, 0.16], tomato: [0.86, 0.2, 0.14], ink: [0.05, 0.04, 0.08],
};

const FILTER_CODES = { vaporwave: 0, comic: 1, kaleidoscope: 2, brainfreeze: 3, neon: 4, pause: 5, karaoke: 6, speedlines: 7 };

export function createExtState() {
  return {
    vis: [],
    projectiles: [],
    timers: [],
    threads: [],
    dartGroups: [],
    quills: [],
    gardens: [],
    companions: [],
    actors: [],
    filter: null,
    timeWarp: null,
    overdrive: null,
    gravityFlip: null,
    trampoline: null,
    cloudSea: null,
    wormholes: [],
    weather: null,
    makeover: null,
    trees: [],
    wobble: null,
    tornado: null,
    constellation: null,
    firefly: null,
    butterfly: null,
    volcano: null,
    slotMachine: null,
    meteorStrike: null,
    shower: null,
    descent: null,
    conga: null,
    bungee: null,
    breakdance: null,
    talentshow: null,
    karaoke: null,
    staticPlanets: [],
    moons: [],
    craters: [],
    rings: [],
    balls: [],
    slime: [],
    held: null,
    simTime: 0,
    moonIndex: 0,
    pulsarIndex: 0,
    gumballColor: 0,
    lastSewTarget: null,
  };
}

// ----------------------------------------------------------------- helpers ---
function randAngle(g) { return g.rng.range(0, TAU); }
function cscale(c, f) { return [clamp01(c[0] * f), clamp01(c[1] * f), clamp01(c[2] * f)]; }
function inArray(arr, obj) { return !!arr && arr.indexOf(obj) >= 0; }
export function fx(g, x, y, z, size, color, alpha = 0.9, shape = SHAPE.glow, rot = 0, stretch = 1, param = 0) {
  const ext = g.ext;
  if (!ext) return;
  const vis = ext.vis || (ext.vis = []);
  if (vis.length > 6000) return;
  // Reuse sprite records recycled from the previous frame (see updateExtended)
  // so a busy scene does not allocate hundreds of short-lived objects a frame.
  const pool = ext._visPool;
  const s = pool && pool.length > 0 ? pool.pop() : {};
  s.x = x; s.y = y; s.z = z; s.size = size; s.color = color; s.alpha = alpha;
  s.shape = shape; s.rot = rot; s.stretch = stretch; s.param = param;
  // Per-weapon projectile texture family (#53-#156) from the current
  // projectile/trail context; 0 for non-extended weapons and shared effects.
  const wkey = ext.fxWeapon;
  s.pattern = wkey ? projectilePatternFor(wkey) : 0;
  s.patternSeed = wkey ? projectileSeedFor(wkey) : 0;
  vis.push(s);
  // Bumping the version tells the renderer its cached sprite buffer is stale
  // (also covers sprites emitted outside updateExtended, e.g. while paused).
  ext.visVersion = ((ext.visVersion | 0) + 1) | 0;
}
export function ringFx(g, x, y, z, r, color, alpha = 0.8, shape = SHAPE.ring, n = 14, bw = 0.02, life = 0.07) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU;
    const a1 = ((i + 1) / n) * TAU;
    beam(g, [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], color, bw, life);
  }
}
export function beam(g, a, b, color, width = 0.02, life = 0.07) {
  if (g.effects && typeof g.effects.addBeam === 'function') {
    g.effects.addBeam(a, b, [color[0], color[1], color[2], color[3] ?? 0.85], width, life);
  }
}
export function burst(g, pos, color, count = 12) {
  if (g.effects && typeof g.effects.spawnColorBurst === 'function') g.effects.spawnColorBurst(pos, color, count, g.rng);
}
function extSound(g, key, def) {
  if (!g.audio) return;
  if (typeof g.audio.ext === 'function') g.audio.ext(key, def);
  else if (typeof g.audio.shoot === 'function') g.audio.shoot();
}
export function particle(g, x, y, z, vx, vy, vz, size, color, alpha = 0.85, life = 0.45, drag = 1.2, gravity = 0) {
  if (g.effects && typeof g.effects.addParticle === 'function') {
    g.effects.addParticle({ x, y, z, vx, vy, vz, size, r: color[0], g: color[1], b: color[2], a: alpha, life, maxLife: life, drag, gravity });
  }
  fx(g, x, y, z, size * 1.6, color, alpha * 0.9, SHAPE.glow);
}
export function orbitalBasis(d) {
  let ux = 0, uy = 1, uz = 0;
  if (Math.abs(d[1]) > 0.92) { ux = 1; uy = 0; uz = 0; }
  let rx = d[1] * uz - d[2] * uy;
  let ry = d[2] * ux - d[0] * uz;
  let rz = d[0] * uy - d[1] * ux;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl; ry /= rl; rz /= rl;
  const wx = d[1] * rz - d[2] * ry;
  const wy = d[2] * rx - d[0] * rz;
  const wz = d[0] * ry - d[1] * rx;
  return { rx, ry, rz, wx, wy, wz };
}
export function jitterDir(g, d, spread) {
  const { rx, ry, rz, wx, wy, wz } = orbitalBasis(d);
  const a = randAngle(g), rad = Math.sqrt(g.rng.next()) * spread;
  const dir = [d[0] + rx * Math.cos(a) * rad + wx * Math.sin(a) * rad, d[1] + ry * Math.cos(a) * rad + wy * Math.sin(a) * rad, d[2] + rz * Math.cos(a) * rad + wz * Math.sin(a) * rad];
  const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  return [dir[0] / l, dir[1] / l, dir[2] / l];
}
export function groundAhead(g, o, d, dist = 2.0) {
  const fy = Number.isFinite(g.floorY) ? g.floorY : 0;
  return [clamp(o[0] + d[0] * dist, ROOM_X[0] + 0.3, ROOM_X[1] - 0.3), fy, clamp(o[2] + d[2] * dist, ROOM_Z[0] + 0.3, ROOM_Z[1] - 0.3)];
}
export function targetAlive(g, target, kind) { return kind === 'planet' ? inArray(g.planets, target) : inArray(g.ships, target); }
export function targetRadius(target, kind) { return kind === 'planet' ? (target.boundR || target.radius || 0.22) : (target.boundR || 0.3); }
function targetCenter(target, kind) {
  if (kind === 'planet') {
    const bob = target.frozen ? (target.freezeBobY || 0) : Math.sin((g_timeOf(target)) * target.bobSpeed + target.bobPhase) * target.bobAmp;
    return [target.x, target.y + bob, target.z];
  }
  return [target.x, target.y, target.z];
}
function g_timeOf(target) { return target._extTime || 0; }
export function pushPlanet(g, p, dx, dy, dz, strength) {
  if (!p || typeof p.vx !== 'number') return;
  p.vx += dx * strength;
  p.vy += dy * strength;
  p.vz += dz * strength;
}
export function pushShipAway(g, ship, dx, dz, amount) {
  if (!ship) return;
  ship.startX = clamp(ship.startX + dx * amount, -2.5, 2.5);
  ship.startZ = clamp(ship.startZ + dz * amount, -3.7, 2.2);
  ship.x = clamp(ship.x + dx * amount, -2.5, 2.5);
  ship.z = clamp(ship.z + dz * amount, -3.7, 2.2);
}
export function damageTarget(g, target, kind, dmg, hitPoint, dir, opts = {}) {
  if (!targetAlive(g, target, kind)) return false;
  if (kind === 'planet') {
    if (dmg <= 0) return false;
    const destroyed = g.damagePlanet(target, dmg, hitPoint, dir, opts);
    if (destroyed && g.audio && typeof g.audio.explode === 'function') g.audio.explode(hitPoint || [target.x, target.y, target.z]);
    return destroyed;
  }
  if (dmg > 0) {
    g.destroyShip(target, hitPoint, dir, opts);
    return true;
  }
  return false;
}
export function explodeExt(g, pos, radius, dmg, opts = {}) {
  const rng = g.rng;
  fx(g, pos[0], pos[1], pos[2], radius * 0.55, opts.color || C.orange, 0.85, SHAPE.glow, 0, 1);
  fx(g, pos[0], pos[1], pos[2], radius * 0.4, C.yellow, 0.9, SHAPE.star, rng.range(0, 6));
  burst(g, pos, opts.color || C.orange, opts.particles ?? 18);
  if (g.explosions) g.explosions.spawn(pos, { size: opts.size ?? Math.max(0.5, radius * 0.5), life: opts.life ?? 0.7 });
  const dir = opts.dir || [0, 0.35, 0.2];
  if (dmg > 0) {
    for (const p of g.planets.slice()) {
      if (Math.hypot(p.x - pos[0], p.y - pos[1], p.z - pos[2]) <= radius + p.radius) {
        damageTarget(g, p, 'planet', dmg, [p.x, p.y, p.z], dir, { fireballSize: opts.fireballSize ?? 1.2, power: opts.power ?? 1.2 });
      }
    }
    for (const s of g.ships.slice()) {
      if (Math.hypot(s.x - pos[0], s.y - pos[1], s.z - pos[2]) <= radius + (s.boundR || 0.3)) {
        damageTarget(g, s, 'ship', dmg, [s.x, s.y, s.z], dir, { power: opts.power ?? 1.2 });
      }
    }
  }
  for (const p of g.planets) {
    const dx = p.x - pos[0], dy = p.y - pos[1], dz = p.z - pos[2];
    const d = Math.hypot(dx, dy, dz);
    if (d > 0.001 && d <= radius + 0.7) {
      const k = (opts.push ?? 1.2) * (1 - d / (radius + 0.7));
      pushPlanet(g, p, dx / d, Math.abs(dy / d) + 0.35, dz / d, k);
    }
  }
}
export function addTimer(g, delay, kind, data = {}) { g.ext.timers.push({ age: 0, delay, kind, data }); }
export function rayTarget(g, o, d, includeShips = true) {
  const ph = g.raycast(o, d);
  const sh = includeShips && typeof g.raycastShip === 'function' ? g.raycastShip(o, d) : null;
  if (ph && (!sh || ph.t <= sh.t)) return { kind: 'planet', obj: ph.planet, t: ph.t, point: [o[0] + d[0] * ph.t, o[1] + d[1] * ph.t, o[2] + d[2] * ph.t] };
  if (sh) return { kind: 'ship', obj: sh.ship, t: sh.t, point: [o[0] + d[0] * sh.t, o[1] + d[1] * sh.t, o[2] + d[2] * sh.t] };
  return null;
}
function pickAimTarget(g, o, d, includeShips = true) { return rayTarget(g, o, d, includeShips); }
function extTargetList(g, preferShips = false) {
  const arr = [];
  for (const p of g.planets) arr.push({ kind: 'planet', obj: p });
  if (preferShips) for (const s of g.ships) arr.unshift({ kind: 'ship', obj: s });
  else for (const s of g.ships) arr.push({ kind: 'ship', obj: s });
  return arr;
}
function pickExtTarget(g, o, d, preferShips, index, total) {
  const list = extTargetList(g, preferShips);
  if (list.length === 0) return null;
  const aim = rayTarget(g, o, d, true);
  if (aim) {
    const i = list.findIndex((t) => t.obj === aim.obj);
    if (i >= 0) return list[(i + index) % list.length];
  }
  return list[index % list.length];
}
function pickExtDistinctTargets(g, o, d, count) {
  const aim = rayTarget(g, o, d, false);
  const list = extTargetList(g, false);
  const sorted = list.slice().sort((a, b) => {
    const ca = Math.hypot(a.obj.x - o[0], a.obj.y - o[1], a.obj.z - o[2]);
    const cb = Math.hypot(b.obj.x - o[0], b.obj.y - o[1], b.obj.z - o[2]);
    return ca - cb;
  });
  if (aim) {
    const i = sorted.findIndex((t) => t.obj === aim.obj);
    if (i > 0) sorted.unshift(sorted.splice(i, 1)[0]);
  }
  return sorted.slice(0, count);
}
function deadTarget(g, p) {
  if (p.targetKind === 'planet') return !inArray(g.planets, p.target);
  if (p.targetKind === 'ship') return !inArray(g.ships, p.target);
  return true;
}

// --------------------------------------------------------- extra powerups ---
export function spawnExtraPowerupAt(g, x, y, z, typeOverride = null) {
  const fy = Number.isFinite(g.floorY) ? g.floorY : 0;
  const type = typeOverride || g.pickPowerupType();
  const crystal = randomCrystalStyle(g.rng);
  const u = {
    id: ++g.powerupSeq,
    type,
    color: crystal.color,
    crystalStyle: crystal.key,
    crystalIndex: crystal.index,
    crystalColor: crystal.color,
    x: clamp(x, ROOM_X[0] + 0.3, ROOM_X[1] - 0.3),
    y: clamp(y, fy + 0.45, fy + 2.5),
    z: clamp(z, ROOM_Z[0] + 0.3, ROOM_Z[1] - 0.3),
    radius: POWERUP_RADIUS,
    boundR: POWERUP_BOUND_RADIUS,
    spin: g.rng.range(0, TAU),
    spinSpeed: g.rng.range(1.4, 2.2) * g.rng.sign(),
    bobPhase: g.rng.range(0, TAU),
    bobAmp: g.rng.range(0.015, 0.03),
    bobSpeed: g.rng.range(0.9, 1.4),
    spawnTime: g.time,
    scaleMul: 0.01,
    highlight: 0,
    age: 0,
    life: POWERUP_LIFETIME,
    extVy: 0,
    extVx: 0,
    extVz: 0,
  };
  g.powerups.push(u);
  g.powerupsSpawned++;
  return u;
}

// ---------------------------------------------------- Slot Machine payout ----
// Called once by the 3D slot machine when the third reel lands on 7 (7-7-7
// jackpot): rerolls every planet into a random type, shuffles their positions
// and pays 3 bonus crystals around the room.
export function slotMachinePayout(g, sm) {
  if (!sm || sm.paid) return sm;
  sm.paid = true;
  const rng = g.rng;
  let rerolled = 0;
  for (const p of g.planets) {
    const t = Math.floor(rng.next() * PLANET_TYPES.length);
    const defP = PLANET_TYPES[t];
    p.type = t;
    p.ringed = defP.ringed;
    p.pattern = defP.pattern || 0;
    p.glow = defP.glow ?? 0.15;
    p.colors = defP.palette;
    p.extLook = null;
    rerolled++;
    fx(g, p.x, p.y, p.z, p.radius * 1.7, C.gold, 0.8, SHAPE.glow);
  }
  const n = g.planets.length;
  if (n > 1) {
    const xs = g.planets.map((p) => [p.x, p.y, p.z]);
    const perm = xs.map((_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      const tmp = perm[i]; perm[i] = perm[j]; perm[j] = tmp;
    }
    for (let i = 0; i < n; i++) {
      g.planets[i].x = xs[perm[i]][0]; g.planets[i].y = xs[perm[i]][1]; g.planets[i].z = xs[perm[i]][2];
    }
  }
  // 7-7-7 on the reels = jackpot: three bonus crystals.
  const bonus = [];
  for (let i = 0; i < 3; i++) {
    const u = spawnExtraPowerupAt(g, -1.2 + i * 1.2, 1.45, -1.2);
    if (u) bonus.push(u);
  }
  sm.rerolled = rerolled;
  sm.jackpot = 1;
  sm.crystals = bonus.length;
  // Gold jackpot burst from the machine itself.
  const cx = sm.x, cy = sm.y + 0.92, cz = sm.z;
  fx(g, cx, cy, cz, 0.75, C.gold, 0.95, SHAPE.star, rng.range(0, 6));
  fx(g, cx, cy, cz, 0.5, C.white, 0.9, SHAPE.glow);
  fx(g, cx, sm.y + 0.95, cz, 1.15, C.yellow, 0.55, SHAPE.ring, rng.range(0, 6), 1.25);
  burst(g, [cx, cy, cz], C.gold, 28);
  burst(g, [cx, sm.y + 0.28, cz + 0.2], C.yellow, 16);
  return sm;
}

function applyExtMakeover(g, wtype, kind, duration, done) {
  const ext = g.ext;
  ext.makeover = { kind, age: 0, duration, seed: g.rng.range(0, 10) };
  for (const p of g.planets) {
    p.extLook = { kind, seed: g.rng.range(0, 100), left: duration, duration, colorSeed: g.rng.range(0, 10) };
    fx(g, p.x, p.y, p.z, p.radius * 1.8, C.white, 0.7, SHAPE.glow);
  }
  for (const s of g.ships) s.extLook = { kind, seed: g.rng.range(0, 100), left: duration, duration, colorSeed: g.rng.range(0, 10) };
  burst(g, [0, 1.2, -0.8], C.white, 22);
  return done({ makeover: kind, duration });
}
function setFilter(g, kind, duration) {
  g.ext.filter = { kind, kindCode: FILTER_CODES[kind] ?? 0, age: 0, duration, intensity: 1 };
}

// --------------------------------------------------------- spawn helpers ---
export function spawnBall(g, wtype, o, d, def, opts = {}) {
  const off = (opts.radius ?? 0.14) + 0.06;
  const speed = opts.speed ?? 7.5;
  const p = {
    ...opts,
    mode: 'ball', behavior: opts.behavior ?? 'basketball', key: wtype,
    x: o[0] + d[0] * off, y: o[1] + d[1] * off, z: o[2] + d[2] * off,
    vx: d[0] * speed, vy: d[1] * speed, vz: d[2] * speed,
    radius: opts.radius ?? 0.14, gravity: opts.gravity ?? 6, life: opts.life ?? 4, age: 0,
    restFloor: opts.restFloor ?? 0.72, restWall: opts.restWall ?? 0.7, restTarget: opts.restTarget ?? 0.82,
    push: opts.push ?? 0.4, pop: opts.pop ?? 0.3, damage: opts.damage ?? 0,
    color: opts.color || C.orange, style: opts.style ?? 0, bounces: 0, hitSet: new Set(), hitTimes: new Map(),
    seed: g.rng.range(0, 10), rotY: g.rng.range(0, TAU), rot: 0, bounds: true, stuck: null, side: opts.side ?? 0,
    ...opts.extra,
  };
  g.ext.projectiles.push(p);
  return p;
}
export function spawnLinear(g, wtype, o, d, def, opts = {}) {
  const dir = opts.dir || d;
  const speed = opts.speed ?? 16;
  const off = opts.offset ?? 0.06;
  const p = {
    ...opts,
    mode: opts.mode || 'linear', behavior: opts.behavior ?? wtype, key: wtype,
    x: o[0] + dir[0] * off, y: o[1] + dir[1] * off, z: o[2] + dir[2] * off,
    vx: dir[0] * speed, vy: dir[1] * speed, vz: dir[2] * speed,
    ox: o[0], oy: o[1], oz: o[2], dir: [dir[0], dir[1], dir[2]], dx: dir[0], dy: dir[1], dz: dir[2],
    radius: opts.radius ?? 0.07, life: opts.life ?? 1.2, age: 0, gravity: opts.gravity ?? 0, drag: opts.drag ?? 0,
    damage: opts.damage ?? 1, color: opts.color || C.blue, style: opts.style ?? 2, hitSet: new Set(), bounces: 0,
    seed: g.rng.range(0, 10), rot: opts.rot ?? 0, trail: opts.trail ?? 0, fxTimer: 0, ...opts.extra,
  };
  g.ext.projectiles.push(p);
  return p;
}
export function spawnBubble(g, wtype, o, d, opts = {}) {
  const speed = opts.speed ?? 2.4;
  const p = {
    ...opts,
    mode: 'bubble', behavior: opts.behavior ?? 'bubble', key: wtype,
    x: o[0] + d[0] * 0.28, y: o[1] + d[1] * 0.28, z: o[2] + d[2] * 0.28,
    vx: d[0] * speed, vy: d[1] * speed, vz: d[2] * speed,
    baseVx: d[0] * speed, baseVy: d[1] * speed, baseVz: d[2] * speed,
    radius: opts.radius ?? 0.13, life: opts.life ?? 2.2, age: 0, bob: g.rng.range(0, TAU),
    color: opts.color || C.bubble, push: opts.push ?? 0.08, style: opts.style ?? 3, seed: g.rng.range(0, 10),
    pop: opts.pop ?? 1,
  };
  g.ext.projectiles.push(p);
  return p;
}
function spawnSticky(g, wtype, o, d, def, opts = {}) {
  const speed = opts.speed ?? 8.5;
  const p = {
    ...opts,
    mode: 'sticky', behavior: opts.behavior ?? wtype, key: wtype,
    x: o[0] + d[0] * 0.25, y: o[1] + d[1] * 0.25, z: o[2] + d[2] * 0.25,
    vx: d[0] * speed, vy: d[1] * speed, vz: d[2] * speed,
    radius: opts.radius ?? 0.14, gravity: opts.gravity ?? 3.2, life: opts.life ?? 6, age: 0,
    color: opts.color || C.pink, style: opts.style ?? 0, state: 'fly', timer: opts.timer ?? 1.2, inflate: 0,
    target: null, targetKind: null, hitPoint: null, seed: g.rng.range(0, 10), ...opts.extra,
  };
  g.ext.projectiles.push(p);
  return p;
}
function spawnHoming(g, wtype, o, d, def, opts = {}) {
  const speed = opts.speed ?? 3.8;
  const p = {
    ...opts,
    mode: 'homing', behavior: opts.behavior ?? 'torpedo', key: wtype,
    x: opts.x ?? o[0] + d[0] * 0.2, y: opts.y ?? o[1] + d[1] * 0.2, z: opts.z ?? o[2] + d[2] * 0.2,
    vx: d[0] * speed, vy: d[1] * speed, vz: d[2] * speed,
    ox: o[0], oy: o[1], oz: o[2],
    speed, maxSpeed: opts.maxSpeed ?? 9.5, accel: opts.accel ?? 6.5, turn: opts.turn ?? 5.5,
    radius: opts.radius ?? 0.12, life: opts.life ?? 4, age: 0, target: opts.target || null,
    targetKind: opts.targetKind || null, color: opts.color || C.blue, style: opts.style ?? 2,
    state: 'outbound', returnAge: 0, relaunched: false, hitSet: new Set(), maxAmmo: opts.maxAmmo ?? 4,
    seed: g.rng.range(0, 10), trailKind: null, ...opts.extra,
  };
  g.ext.projectiles.push(p);
  return p;
}
function spawnPattern(g, wtype, o, d, def, opts = {}) {
  const p = {
    ...opts,
    mode: opts.mode, behavior: wtype, key: wtype,
    ox: o[0], oy: o[1], oz: o[2], dir: [d[0], d[1], d[2]], dx: d[0], dy: d[1], dz: d[2],
    x: o[0], y: o[1], z: o[2], dist: 0, age: 0,
    speed: opts.speed ?? 8, life: opts.life ?? 1.0, radius: opts.radius ?? 0.09,
    damage: opts.damage ?? 1, color: opts.color || C.blue, color2: opts.color2 || C.pink,
    style: opts.style ?? 2, hitSet: new Set(), hitCounts: new Map(), seed: g.rng.range(0, 10),
    rot: 0, ...opts.extra,
  };
  g.ext.projectiles.push(p);
  return p;
}

// ------------------------------------------------------------------ firing ---
export function fireExtended(g, wtype, o, d, p0, def, sourceId) {
  const rng = g.rng;
  const ext = g.ext || (g.ext = createExtState());
  if (!Array.isArray(ext.vis)) ext.vis = [];
  const color = def.color || C.blue;
  const floorY = Number.isFinite(g.floorY) ? g.floorY : 0;
  extSound(g, wtype, def);
  const done = (extra = {}) => { g.consumeAmmo(); return { fired: true, weapon: wtype, ...extra, sourceId }; };

  switch (wtype) {
    // ======================================================= Wave 2 ========
    case 'echoblaster': {
      spawnLinear(g, wtype, o, d, def, { speed: 24, life: 0.9, radius: 0.055, color, style: 2, behavior: 'laser' });
      addTimer(g, 0.25, 'echoBolt', { o: o.slice(), d: d.slice(), color: color.slice() });
      return done({ bolts: 2 });
    }
    case 'bubbleshotgun': {
      const { rx, ry, rz, wx, wy, wz } = orbitalBasis(d);
      for (let i = 0; i < 7; i++) {
        const a = randAngle(g), rad = Math.sqrt(rng.next()) * 0.22;
        const dir = [d[0] + rx * Math.cos(a) * rad + wx * Math.sin(a) * rad, d[1] + ry * Math.cos(a) * rad + wy * Math.sin(a) * rad, d[2] + rz * Math.cos(a) * rad + wz * Math.sin(a) * rad];
        const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
        dir[0] /= l; dir[1] /= l; dir[2] /= l;
        spawnBubble(g, wtype, o, dir, { speed: rng.range(2.0, 3.0), life: rng.range(2.0, 3.0), radius: rng.range(0.1, 0.16), color: [0.75, 0.9, 1.0], push: 0.16 });
      }
      return done({ bubbles: 7 });
    }
    case 'dragonbreathshotgun': {
      for (let volley = 0; volley < 4; volley++) addTimer(g, volley * 0.045, 'fireVolley', { o: o.slice(), d: d.slice(), color: color.slice(), pellets: 7 });
      return done({ volleys: 4, pellets: 28 });
    }
    case 'gumballmachinegun': {
      const palette = [C.pink, C.lime, C.blue, C.gold, C.red, C.violet, C.cyan];
      for (let i = 0; i < 2; i++) {
        const dir = jitterDir(g, d, 0.03);
        ext.gumballColor = ((ext.gumballColor || 0) + 1) % palette.length;
        spawnBall(g, wtype, o, dir, def, {
          speed: rng.range(14, 19), radius: 0.065, gravity: 5.5, life: 2.6, damage: 1,
          restFloor: 0.78, restWall: 0.78, restTarget: 0.8, push: 0.18, pop: 0.1,
          color: palette[ext.gumballColor], style: 1, behavior: 'gumball',
        });
      }
      return done({ gumballs: 2 });
    }
    case 'helixlasers': {
      spawnPattern(g, wtype, o, d, def, { mode: 'helix', speed: 9.5, life: 0.95, radius: 0.085, color: C.cyan, color2: C.pink });
      return done();
    }
    case 'orbitlasers': {
      spawnPattern(g, wtype, o, d, def, { mode: 'orbit', speed: 8.5, life: 1.0, radius: 0.09, color: C.gold, color2: C.violet });
      return done();
    }
    case 'zigzagzapper': {
      spawnPattern(g, wtype, o, d, def, { mode: 'zigzag', speed: 7.5, life: 1.4, radius: 0.09, color: C.yellow, color2: C.cyan });
      return done();
    }
    case 'moonpower': {
      const types = ['Crescent', 'Half', 'Full'];
      const idx = (ext.moonIndex = (ext.moonIndex || 0) + 1);
      const type = types[(idx - 1) % 3];
      const center = [o[0] + d[0] * 0.5, o[1] + d[1] * 0.5, o[2] + d[2] * 0.5];
      const p = spawnPattern(g, wtype, center, d, def, { mode: 'moon', speed: 8.0, life: 1.35, radius: 0.34, color: [0.86, 0.88, 0.94], style: 4, damage: PLANET_HP, moonType: type, moonIdx: (idx - 1) % 3 });
      p.x = center[0]; p.y = center[1]; p.z = center[2];
      fx(g, center[0], center[1], center[2], 0.45, [0.85, 0.88, 1.0], 0.85, SHAPE.glow);
      burst(g, center, [0.85, 0.88, 1.0], 16);
      return done({ moonType: type, moonIndex: (idx - 1) % 3 });
    }
    case 'vacuum': {
      const head = o;
      let pulled = 0;
      ext.held = { kind: 'vacuum', age: 0 };
      for (const p of g.planets) {
        const dx = head[0] - p.x, dy = head[1] - p.y, dz = head[2] - p.z;
        const d3 = Math.hypot(dx, dy, dz);
        if (d3 < 3.8 && d3 > 0.35) {
          const f = (1 - d3 / 3.8) * 0.19;
          if (typeof p.vx === 'number') { p.vx += (dx / d3) * f; p.vy += (dy / d3) * f * 0.6; p.vz += (dz / d3) * f; }
          pulled++;
        }
      }
      for (const s of g.ships) {
        const dx = head[0] - s.x, dz = head[2] - s.z; const d2 = Math.hypot(dx, dz) || 1;
        if (d2 < 3.8 && d2 > 0.35) { pushShipAway(g, s, dx / d2, dz / d2, (1 - d2 / 3.8) * 0.08); pulled++; }
      }
      for (const u of g.powerups) {
        const dx = head[0] - u.x, dy = head[1] - u.y, dz = head[2] - u.z; const d3 = Math.hypot(dx, dy, dz) || 1;
        if (d3 < 3.8) { u.x += (dx / d3) * 0.08; u.y = clamp(u.y + (dy / d3) * 0.06, floorY + 0.3, floorY + 2.7); u.z += (dz / d3) * 0.08; pulled++; }
      }
      for (const p of ext.projectiles) {
        const dx = head[0] - p.x, dy = head[1] - p.y, dz = head[2] - p.z; const d3 = Math.hypot(dx, dy, dz) || 1;
        if (d3 < 3.8 && typeof p.vx === 'number') { p.vx += (dx / d3) * 0.22; p.vy += (dy / d3) * 0.22; p.vz += (dz / d3) * 0.22; pulled++; }
      }
      for (let i = 0; i < 4; i++) {
        const a = randAngle(g), r = rng.range(0.25, 0.6);
        fx(g, head[0] + Math.cos(a) * r, head[1] + rng.range(-0.4, 0.4), head[2] + Math.sin(a) * r, rng.range(0.035, 0.07), C.cyan, 0.7, SHAPE.glow);
        particle(g, head[0] + Math.cos(a) * r, head[1] + rng.range(-0.3, 0.3), head[2] + Math.sin(a) * r, -Math.cos(a) * 1.6, rng.range(-0.2, 0.2), -Math.sin(a) * 1.6, 0.05, C.cyan, 0.5, 0.3, 0.4);
      }
      return done({ pulled });
    }
    case 'frostspray': {
      for (let i = 0; i < 3; i++) {
        spawnLinear(g, wtype, o, jitterDir(g, d, 0.13), def, { speed: 9, life: 0.42, radius: 0.1, color: C.ice, style: 3, behavior: 'soap', look: 'frost', duration: 20, damage: 0 });
      }
      for (let i = 0; i < 4; i++) fx(g, o[0] + d[0] * 0.35 + rng.range(-0.12, 0.12), o[1] + d[1] * 0.35 + rng.range(-0.1, 0.1), o[2] + d[2] * 0.35 + rng.range(-0.12, 0.12), 0.07, C.white, 0.7, SHAPE.puff);
      return done();
    }
    case 'soapspray': {
      for (let i = 0; i < 3; i++) {
        spawnLinear(g, wtype, o, jitterDir(g, d, 0.13), def, { speed: 9, life: 0.42, radius: 0.11, color: C.bubble, style: 3, behavior: 'soap', look: 'soap', duration: 20, damage: 0 });
      }
      for (let i = 0; i < 4; i++) {
        const a = randAngle(g);
        fx(g, o[0] + d[0] * 0.35 + rng.range(-0.1, 0.1), o[1] + d[1] * 0.35 + Math.cos(a) * 0.08, o[2] + d[2] * 0.35 + rng.range(-0.1, 0.1), 0.075, C.bubble, 0.65, SHAPE.bubble);
      }
      return done();
    }
    case 'boomerangmissiles': {
      const { rx, ry, rz, wx, wy, wz } = orbitalBasis(d);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU, off = 0.12;
        const target = pickExtTarget(g, o, d, false, i, 4);
        spawnHoming(g, wtype, o, d, def, {
          x: o[0] + d[0] * 0.2 + rx * Math.cos(a) * off + wx * Math.sin(a) * off,
          y: o[1] + d[1] * 0.2 + ry * Math.cos(a) * off + wy * Math.sin(a) * off,
          z: o[2] + d[2] * 0.2 + rz * Math.cos(a) * off + wz * Math.sin(a) * off,
          speed: 4.0, maxSpeed: 9.5, accel: 6.0, turn: 5.2, life: 5.0, radius: 0.11,
          color: [0.2, 0.85, 0.8], style: 2, behavior: 'boomerangMissile', target: target ? target.obj : null, targetKind: target ? target.kind : null, maxAmmo: def.ammo,
        });
      }
      return done({ missiles: 4 });
    }
    case 'carouselmissiles': {
      const targets = pickExtDistinctTargets(g, o, d, 5);
      const { rx, ry, rz, wx, wy, wz } = orbitalBasis(d);
      for (let i = 0; i < 5; i++) {
        const a = Math.PI / 2 + (i / 5) * TAU, off = 0.22;
        const tgt = targets[i % Math.max(1, targets.length)] || null;
        const px = o[0] + d[0] * 0.45 + rx * Math.cos(a) * off + wx * Math.sin(a) * off;
        const py = o[1] + d[1] * 0.45 + ry * Math.cos(a) * off + wy * Math.sin(a) * off;
        const pz = o[2] + d[2] * 0.45 + rz * Math.cos(a) * off + wz * Math.sin(a) * off;
        spawnHoming(g, wtype, o, d, def, {
          x: px, y: py, z: pz, speed: 3.2, maxSpeed: 8.0, accel: 5.3, turn: 4.5, life: 4.5, radius: 0.09,
          color: [1.0, 0.7, 0.3], style: 2, behavior: 'carousel', target: tgt ? tgt.obj : null, targetKind: tgt ? tgt.kind : null, maxAmmo: def.ammo,
        });
        fx(g, px, py, pz, 0.13, [1.0, 0.7, 0.3], 0.9, SHAPE.glow);
      }
      const cx = o[0] + d[0] * 0.45, cy = o[1] + d[1] * 0.45, cz = o[2] + d[2] * 0.45;
      ext.rings.push({ x: cx, y: cy, z: cz, age: 0, duration: 0.45, color: [1.0, 0.7, 0.3], r0: 0.08, r1: 0.34 });
      return done({ missiles: 5 });
    }
    case 'frostthrower': {
      for (let i = 0; i < 2; i++) {
        spawnLinear(g, wtype, o, jitterDir(g, d, 0.17), def, { speed: 6.8, life: 0.58, radius: 0.16, color: C.ice, style: 3, behavior: 'frost', drag: 1.6, frostAmount: 0.34, damage: 0 });
      }
      for (let i = 0; i < 3; i++) {
        const a = randAngle(g);
        fx(g, o[0] + d[0] * 0.35 + Math.cos(a) * 0.05, o[1] + d[1] * 0.35 + rng.range(-0.08, 0.08), o[2] + d[2] * 0.35 + Math.sin(a) * 0.05, 0.08, C.white, 0.7, SHAPE.puff);
      }
      return done();
    }
    case 'hotpotato':
      spawnBall(g, wtype, o, d, def, { speed: 7.6, radius: 0.15, gravity: 6, life: 5, restFloor: 0.8, restWall: 0.75, restTarget: 0.85, push: 0.25, pop: 0.35, color: [0.82, 0.56, 0.28], style: 0, behavior: 'hotpotato', damage: 1 });
      return done();
    case 'asteroid':
      spawnBall(g, wtype, o, d, def, { speed: 8.5, radius: 0.24, gravity: 3.5, life: 4, restFloor: 0.5, restWall: 0.55, restTarget: 0.5, push: 0.5, pop: 0.2, color: [0.5, 0.47, 0.44], style: 0, behavior: 'asteroid', damage: 2 });
      return done();
    case 'coconut':
      spawnBall(g, wtype, o, d, def, { speed: 8.2, radius: 0.22, gravity: 6, life: 5, restFloor: 0.55, restWall: 0.6, restTarget: 0.6, push: 0.6, pop: 0.3, color: [0.42, 0.25, 0.12], style: 0, behavior: 'coconut', damage: PLANET_HP });
      return done();
    case 'magnetbomb':
      spawnSticky(g, wtype, o, d, def, { speed: 8.5, radius: 0.17, gravity: 2.4, timer: 3.0, behavior: 'magnetbomb', color: [0.9, 0.25, 0.35], style: 0, life: 7 });
      return done();
    case 'bowlingball':
      spawnBall(g, wtype, o, d, def, { speed: 6.4, radius: 0.2, gravity: 6, life: 4.5, restFloor: 0.22, restWall: 0.35, restTarget: 0.22, push: 2.2, pop: 0.12, color: [0.12, 0.1, 0.2], style: 0, behavior: 'bowling', damage: 1, side: rng.range(-0.5, 0.5) });
      return done();
    case 'stickergun': {
      const palette = [C.gold, C.pink, C.lime, C.blue, C.red];
      for (let i = 0; i < 2; i++) {
        spawnLinear(g, wtype, o, jitterDir(g, d, 0.1), def, { speed: 13, life: 0.42, radius: 0.07, color: palette[Math.floor(rng.next() * palette.length)], style: 1, behavior: 'sticker', damage: 0 });
      }
      return done();
    }
    case 'gravityflip': {
      ext.gravityFlip = { age: 0, duration: 6 };
      for (const p of g.planets) p.extFlipBaseY = p.y;
      for (const u of g.powerups) u.extFlipBaseY = u.y;
      for (const s of g.ships) s.extFlipBaseY = s.startY;
      fx(g, o[0] + d[0] * 0.6, o[1] + d[1] * 0.6, o[2] + d[2] * 0.6, 0.6, color, 0.75, SHAPE.glow);
      burst(g, [o[0] + d[0] * 0.6, o[1] + d[1] * 0.6, o[2] + d[2] * 0.6], color, 24);
      return done({ duration: 6 });
    }
    case 'cactus':
      spawnLinear(g, wtype, o, d, def, { speed: 8.0, life: 1.6, radius: 0.16, gravity: 2.2, color: [0.3, 0.72, 0.36], style: 0, behavior: 'decorate', decorKind: 'cactus', duration: 20, damage: 0 });
      return done();
    case 'staticcling': {
      const planets = g.planets.slice().sort((a, b) => Math.hypot(a.x - o[0], a.z - o[2]) - Math.hypot(b.x - o[0], b.z - o[2])).slice(0, 6);
      for (const p of planets) p.extStatic = { age: 0, duration: 5, seed: rng.range(0, 10) };
      ext.staticPlanets = planets;
      const pos = [o[0] + d[0] * 0.5, o[1] + d[1] * 0.5, o[2] + d[2] * 0.5];
      fx(g, pos[0], pos[1], pos[2], 0.45, color, 0.9, SHAPE.glow);
      ringFx(g, pos[0], pos[1], pos[2], 0.35, color, 0.85);
      return done({ charged: planets.length });
    }
    case 'sneezecloud': {
      let pushed = 0;
      const cosCone = Math.cos(0.75);
      const fx0 = d[0], fy0 = d[1], fz0 = d[2];
      for (const p of g.planets) {
        const dx = p.x - o[0], dy = p.y - o[1], dz = p.z - o[2];
        const dl = Math.hypot(dx, dy, dz) || 1;
        if (dl < 4.2 && (dx * fx0 + dy * fy0 + dz * fz0) / dl > cosCone) {
          const k = (1 - dl / 4.2) * 2.6;
          pushPlanet(g, p, dx / dl, Math.abs(dy / dl) + 0.3, dz / dl, k);
          p.extSpinBoost = (p.extSpinBoost || 0) + 2.5 * (k / 2.6);
          pushed++;
        }
      }
      for (const s of g.ships) {
        const dx = s.x - o[0], dy = s.y - o[1], dz = s.z - o[2];
        const dl = Math.hypot(dx, dy, dz) || 1;
        if (dl < 4.2 && (dx * fx0 + dy * fy0 + dz * fz0) / dl > cosCone) {
          pushShipAway(g, s, dx / dl, dz / dl, (1 - dl / 4.2) * 0.6);
          s.extSpinBoost = (s.extSpinBoost || 0) + 2;
          pushed++;
        }
      }
      for (let i = 0; i < 16; i++) {
        const a = rng.range(-0.45, 0.45), r = rng.range(0.1, 0.55);
        const px = o[0] + d[0] * r + Math.cos(a * 3) * rng.range(-0.25, 0.25);
        const py = o[1] + d[1] * r + rng.range(-0.25, 0.25);
        const pz = o[2] + d[2] * r + rng.range(-0.25, 0.25);
        fx(g, px, py, pz, rng.range(0.12, 0.3), i % 3 === 0 ? C.yellow : C.white, 0.55, SHAPE.puff);
      }
      burst(g, [o[0] + d[0] * 0.7, o[1] + d[1] * 0.7, o[2] + d[2] * 0.7], C.yellow, 26);
      return done({ pushed, text: 'ACHOO!' });
    }
    case 'champagne':
      spawnBall(g, wtype, o, d, def, { speed: 8.0, radius: 0.15, gravity: 5.2, life: 4, restFloor: 0.3, restWall: 0.4, restTarget: 0.3, push: 0.25, pop: 0.2, color: [0.2, 0.7, 0.35], style: 0, behavior: 'champagne', damage: 0 });
      return done();
    case 'icecreambar': {
      ext.timeWarp = { kind: 'brainfreeze', age: 0, duration: 5, scale: 0.35 };
      setFilter(g, 'brainfreeze', 5);
      for (let i = 0; i < 3; i++) {
        const bx = o[0] + d[0] * (0.34 + i * 0.06), bz = o[2] + d[2] * (0.34 + i * 0.06);
        addTimer(g, i * 0.14, 'chomp', { color: [1.0, 0.65, 0.78], x: bx, z: bz });
        fx(g, o[0] + d[0] * (0.3 + i * 0.06), o[1] + d[1] * (0.3 + i * 0.06) - 0.2, o[2] + d[2] * (0.3 + i * 0.06), 0.11, [1.0, 0.7, 0.8], 0.9, SHAPE.puff);
      }
      return done({ duration: 5, bites: 3 });
    }
    case 'heartbreaker': {
      const tgt = pickAimTarget(g, o, d, false);
      if (tgt && tgt.kind === 'planet') {
        tgt.obj.extSulk = { age: 0, duration: 5, seed: rng.range(0, 10), emit: 0 };
        for (const p of g.planets) {
          if (p === tgt.obj) continue;
          const dx = p.x - tgt.obj.x, dz = p.z - tgt.obj.z, d2 = Math.hypot(dx, dz);
          if (d2 > 0.01 && d2 < 2.4) pushPlanet(g, p, dx / d2, 0.15, dz / d2, (1 - d2 / 2.4) * 1.5);
        }
        fx(g, tgt.point[0], tgt.point[1], tgt.point[2], 0.3, C.pink, 0.9, SHAPE.heart);
        burst(g, tgt.point, C.pink, 18);
        beam(g, [o[0], o[1] - 0.1, o[2]], tgt.point, C.pink, 0.03, 0.3);
      }
      return done({ hit: !!tgt });
    }
    case 'frisbee':
      spawnPattern(g, wtype, o, d, def, { mode: 'disc', speed: 8.2, life: 3.2, radius: 0.17, color: C.lime, color2: C.gold, style: 5, behavior: 'frisbee', returning: false, returnAge: 0, bounces: 0, maxAmmo: def.ammo, maxDist: 4.2 });
      return done();
    case 'cloudnine': {
      ext.cloudSea = { age: 0, duration: 20, seed: rng.range(0, 10), emit: 0 };
      fx(g, groundAhead(g, o, d, 1.2)[0], floorY + 0.15, groundAhead(g, o, d, 1.2)[2], 0.5, C.white, 0.7, SHAPE.puff);
      return done({ duration: 20 });
    }
    case 'hailstorm':
      ext.weather = { kind: 'hailstorm', age: 0, duration: 20, items: [], acc: 0, seed: rng.range(0, 10) };
      return done({ duration: 20 });
    case 'frograin':
      ext.weather = { kind: 'frograin', age: 0, duration: 20, items: [], acc: 0, seed: rng.range(0, 10), croakTimer: 0 };
      return done({ duration: 20 });
    case 'puppy': return applyExtMakeover(g, wtype, 'puppy', 20, done);
    case 'risingdragon': {
      const tgt = pickAimTarget(g, o, d, true);
      if (tgt) {
        addTimer(g, 0.16, 'dragonStrike', { target: tgt.obj, targetKind: tgt.kind, color: color.slice() });
        burst(g, tgt.point, C.fire, 16);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU;
          fx(g, tgt.point[0] + Math.cos(a) * 0.3, tgt.point[1] - 0.4 - i * 0.02, tgt.point[2] + Math.sin(a) * 0.3, 0.11, i % 2 ? C.orange : C.fire, 0.85, SHAPE.glow);
        }
      }
      return done({ hit: !!tgt });
    }
    case 'yoyo': {
      const target = pickAimTarget(g, o, d, true);
      spawnPattern(g, wtype, o, d, def, {
        mode: 'rope', speed: 10, life: 4.5, radius: 0.14, color, color2: C.gold, behavior: 'yoyo',
        ropeKind: 'yoyo', swingTime: 0.9, orbitRadius: 1.0, target: target ? target.obj : null, targetKind: target ? target.kind : null,
        origin: [o[0], o[1] - 0.25, o[2]], state: 'travel', swingAge: 0, angle: Math.atan2(d[0], d[2]), reelFrom: null,
      });
      return done();
    }
    case 'bubblebreeze':
      ext.weather = { kind: 'bubblebreeze', age: 0, duration: 20, items: [], acc: 0, seed: rng.range(0, 10) };
      return done({ duration: 20 });
    case 'wormhole': {
      const gp = groundAhead(g, o, d, 1.6);
      ext.wormholes.push({ x1: -1.8, x2: 1.8, z: clamp(gp[2], -3.0, 1.6), y: clamp(o[1] - 0.35, 1.0, 1.9), age: 0, duration: 20, seed: rng.range(0, 10) });
      fx(g, -1.8, floorY + 1.2, gp[2], 0.4, C.cyan, 0.85, SHAPE.ring);
      fx(g, 1.8, floorY + 1.2, gp[2], 0.4, C.pink, 0.85, SHAPE.ring);
      return done({ duration: 20 });
    }
    case 'wobbletop': {
      const tgt = pickAimTarget(g, o, d, true);
      if (tgt) {
        ext.wobble = { target: tgt.obj, kind: tgt.kind, age: 0, duration: 4, baseTiltX: tgt.obj.tiltX || 0, baseTiltZ: tgt.obj.tiltZ || 0, baseSpin: tgt.obj.spin || 0, seed: rng.range(0, 10) };
        fx(g, tgt.point[0], tgt.point[1], tgt.point[2], 0.3, color, 0.85, SHAPE.glow);
        fx(g, tgt.obj.x, tgt.obj.y, tgt.obj.z, 0.4, C.gold, 0.8, SHAPE.ring);
      }
      return done({ hit: !!tgt });
    }
    case 'congaline':
      ext.conga = { age: 0, duration: 20, seed: rng.range(0, 10), emit: 0 };
      return done({ duration: 20 });
    case 'descent': {
      ext.descent = { age: 0, duration: 6, seed: rng.range(0, 10) };
      for (const p of g.planets) { p.vy = Math.min(p.vy || 0, -2.2); p.extDescending = true; }
      return done({ duration: 6 });
    }
    case 'mapletree': {
      const gp = groundAhead(g, o, d, 1.8);
      ext.trees.push({ kind: 'maple', x: gp[0], y: floorY, z: gp[2], age: 0, duration: 20, seed: rng.range(0, 10), emit: 0, items: [] });
      fx(g, gp[0], gp[1] + 0.6, gp[2], 0.4, C.red, 0.8, SHAPE.puff);
      return done({ duration: 20 });
    }
    case 'karaoke': {
      applyExtMakeover(g, wtype, 'karaoke', 20, () => {});
      ext.karaoke = { age: 0, duration: 20, noteTimer: 0, seed: rng.range(0, 10) };
      setFilter(g, 'karaoke', 20);
      return done({ duration: 20 });
    }
    case 'pixelate': {
      const tgt = pickAimTarget(g, o, d, true);
      if (tgt) {
        tgt.obj.extLook = { kind: 'pixel', seed: rng.range(0, 100) };
        beam(g, [o[0], o[1] - 0.1, o[2]], tgt.point, C.cyan, 0.03, 0.3);
        burst(g, tgt.point, C.cyan, 18);
      }
      return done({ hit: !!tgt });
    }
    case 'misterjelly': {
      const tgt = pickAimTarget(g, o, d, true);
      if (tgt) {
        tgt.obj.extJelly = { age: 0, duration: 3, baseY: tgt.obj.y, baseX: tgt.obj.x, baseZ: tgt.obj.z, seed: rng.range(0, 10), color: [0.55, 1.0, 0.75], kind: tgt.kind };
        beam(g, [o[0], o[1] - 0.15, o[2]], tgt.point, [0.55, 1.0, 0.75], 0.05, 0.35);
        burst(g, tgt.point, [0.55, 1.0, 0.75], 16);
      }
      return done({ hit: !!tgt });
    }
    case 'butterflyswarm': {
      const tgt = pickAimTarget(g, o, d, true) || (g.planets[0] ? { kind: 'planet', obj: g.planets[0] } : null) || (g.ships[0] ? { kind: 'ship', obj: g.ships[0] } : null);
      if (tgt) {
        tgt.obj.extButterfly = { age: 0, duration: 4, baseY: tgt.obj.y, seed: rng.range(0, 10), emit: 0 };
        ext.butterfly = { target: tgt.obj, kind: tgt.kind, age: 0, duration: 4, seed: rng.range(0, 10) };
      }
      return done({ target: tgt ? tgt.obj : null });
    }
    case 'kaiju':
    case 'samurai': {
      const tgt = pickAimTarget(g, o, d, false);
      if (!tgt || tgt.kind !== 'planet') return done({ hit: false, target: null });
      const side = rng.sign();
      const sx = side > 0 ? 2.55 : -2.55;
      ext.actors.push({ kind: wtype === 'kaiju' ? 'kaiju' : 'samurai', x: sx, y: floorY, z: tgt.obj.z, baseZ: tgt.obj.z, target: tgt.obj, age: 0, duration: 1.9, strikeTime: 0.7, struck: false, side, color: wtype === 'kaiju' ? [0.3, 0.75, 0.35] : [0.78, 0.82, 0.9], seed: rng.range(0, 10), yaw: side > 0 ? -Math.PI / 2 : Math.PI / 2 });
      fx(g, sx, floorY + 0.5, tgt.obj.z, 0.5, C.white, 0.6, SHAPE.puff);
      return done({ hit: true, target: tgt.obj });
    }
    case 'donutworld': {
      let count = 0;
      for (const p of g.planets) {
        if (count >= 4) break;
        p.extLook = { kind: 'donut', seed: rng.range(0, 100) };
        count++;
        burst(g, [p.x, p.y, p.z], C.pink, 12);
        fx(g, p.x, p.y, p.z, p.radius * 1.7, C.pink, 0.6, SHAPE.ring);
      }
      return done({ transformed: count });
    }
    case 'gumballshower': {
      ext.shower = { kind: 'gumball', age: 0, spawnDuration: 5, total: 0, items: [], acc: 0, seed: rng.range(0, 10) };
      return done({ duration: 5 });
    }
    case 'vaporwave': {
      setFilter(g, 'vaporwave', 10);
      return done({ duration: 10 });
    }
    case 'fastforward': {
      ext.timeWarp = { kind: 'fastforward', age: 0, duration: 10, scale: 1.75 };
      setFilter(g, 'speedlines', 10);
      return done({ duration: 10, scale: 1.75 });
    }
    case 'bigbang': {
      const created = [];
      const maxP = Math.max(g.maxPlanets || 4, 5);
      const slots = Math.max(0, maxP - g.planets.length);
      const center = [0, 1.35, -1.2];
      for (let i = 0; i < slots; i++) {
        const a = (i / Math.max(1, slots)) * TAU + 0.4;
        const rr = 0.95 + (i % 2) * 0.35;
        const pos = [clamp(Math.cos(a) * rr + center[0], -2.2, 2.2), 1.0 + (i % 3) * 0.42, clamp(Math.sin(a) * rr + center[2], -2.8, 0.8)];
        const planet = g.createPlanet(pos);
        planet.spawnTime = g.time;
        g.planets.push(planet);
        created.push(planet);
      }
      const crystals = [];
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + 1.1;
        const u = spawnExtraPowerupAt(g, Math.cos(a) * 1.5, 1.1 + i * 0.35, Math.sin(a) * 1.5 - 1.0);
        if (u) crystals.push(u);
      }
      // tiny moons orbiting the freshly created planets (visual + slow orbit)
      for (const p of g.planets) {
        if (rng.next() < 0.6) ext.moons.push({ host: p, angle: randAngle(g), radius: p.radius * 1.9 + 0.12, speed: rng.range(1.2, 2.4), size: rng.range(0.035, 0.06), color: rng.next() < 0.5 ? C.grey : C.ice, y: rng.range(-0.25, 0.25) });
      }
      const bc = [o[0] + d[0] * 0.6, o[1] + d[1] * 0.6, o[2] + d[2] * 0.6];
      burst(g, bc, color, 36);
      fx(g, bc[0], bc[1], bc[2], 0.7, C.rainbow, 0.9, SHAPE.glow);
      ringFx(g, bc[0], bc[1], bc[2], 0.45, C.rainbow, 0.85);
      ext.rings.push({ x: bc[0], y: bc[1], z: bc[2], age: 0, duration: 1.2, color: color, r0: 0.3, r1: 3.0 });
      return done({ planets: created.length, crystals: crystals.length });
    }
    case 'noodlesgoose': {
      const gp = groundAhead(g, o, d, 1.25);
      const comp = { kind: 'goose', x: gp[0], y: floorY, z: gp[2], yaw: Math.atan2(o[0] - gp[0], o[2] - gp[2]), age: 0, duration: 20, alpha: 0, honkTimer: 0.4, state: 'seek', target: null, carrying: null, seed: rng.range(0, 10), step: 0, speed: 1.5, barkPulse: 0, batPulse: 0 };
      ext.companions.push(comp);
      burst(g, [comp.x, comp.y + 0.3, comp.z], C.white, 12);
      return done({ companion: comp });
    }
    case 'sushi': {
      applyExtMakeover(g, wtype, 'sushi', 20, () => {});
      spawnBall(g, wtype, o, d, def, { speed: 7.5, radius: 0.16, gravity: 6, life: 12, restFloor: 0.72, restWall: 0.7, restTarget: 0.82, push: 0.7, pop: 0.4, color: C.salmon, style: 1, behavior: 'basketball', damage: 0 });
      return done();
    }
    case 'volcano': {
      const tgt = pickAimTarget(g, o, d, false);
      const gp = tgt ? [tgt.obj.x, tgt.obj.z] : [groundAhead(g, o, d, 2.2)[0], groundAhead(g, o, d, 2.2)[2]];
      ext.volcano = { x: clamp(gp[0], -2.4, 2.4), y: floorY, z: clamp(gp[1], -3.6, 2.1), age: 0, duration: 12, seed: rng.range(0, 10), emit: 0, bombTimer: 0.4, bombs: 0 };
      burst(g, [ext.volcano.x, floorY + 0.4, ext.volcano.z], C.fire, 24);
      return done({ duration: 12 });
    }

    // ======================================================= Wave 3 ========
    case 'ricochetblaster':
      spawnLinear(g, wtype, o, d, def, { speed: 22, life: 2.2, radius: 0.06, color, style: 2, behavior: 'ricochet', maxBounces: 1 });
      return done();
    case 'peppershotgun': {
      const { rx, ry, rz, wx, wy, wz } = orbitalBasis(d);
      for (let i = 0; i < 7; i++) {
        const a = randAngle(g), rad = Math.sqrt(rng.next()) * 0.115;
        const dir = [d[0] + rx * Math.cos(a) * rad + wx * Math.sin(a) * rad, d[1] + ry * Math.cos(a) * rad + wy * Math.sin(a) * rad, d[2] + rz * Math.cos(a) * rad + wz * Math.sin(a) * rad];
        const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
        dir[0] /= l; dir[1] /= l; dir[2] /= l;
        spawnLinear(g, wtype, o, d, def, { dir, speed: 21, life: 0.5, radius: 0.04, color: i % 2 ? C.dark : C.red, style: 0, behavior: 'pepper', damage: 1 });
      }
      return done({ pellets: 7 });
    }
    case 'porcupineshotgun': {
      for (let volley = 0; volley < 4; volley++) {
        for (let i = 0; i < 5; i++) {
          const { rx, ry, rz, wx, wy, wz } = orbitalBasis(d);
          const a = randAngle(g), rad = Math.sqrt(rng.next()) * 0.16;
          const dir = [d[0] + rx * Math.cos(a) * rad + wx * Math.sin(a) * rad, d[1] + ry * Math.cos(a) * rad + wy * Math.sin(a) * rad, d[2] + rz * Math.cos(a) * rad + wz * Math.sin(a) * rad];
          const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
          dir[0] /= l; dir[1] /= l; dir[2] /= l;
          addTimer(g, volley * 0.03, 'quillShot', { o: o.slice(), d: dir, color: color.slice(), index: volley * 5 + i });
        }
      }
      return done({ quills: 20 });
    }
    case 'sewingmachinegun':
      spawnLinear(g, wtype, o, d, def, { speed: 24, life: 0.9, radius: 0.045, color, style: 2, behavior: 'needle', trail: 1, damage: 1 });
      return done();
    case 'chopsticklasers':
      spawnPattern(g, wtype, o, d, def, { mode: 'chopstick', speed: 12, life: 1.0, radius: 0.075, color: C.white, color2: C.red });
      return done({ bolts: 2 });
    case 'netlasers':
      spawnPattern(g, wtype, o, d, def, { mode: 'net', speed: 6.8, life: 0.85, radius: 0.12, color: C.lime, color2: C.cyan, damage: 1 });
      return done();
    case 'coilspring':
      spawnPattern(g, wtype, o, d, def, { mode: 'coilspring', speed: 6.8, life: 1.25, radius: 0.1, color: C.orange, color2: C.gold });
      return done();
    case 'pulsarpower': {
      const types = ['Radio', 'X-Ray', 'Gamma'];
      const idx = ext.pulsarIndex || 0;
      const type = types[idx % 3];
      ext.pulsarIndex = (idx + 1) % 3;
      const palette = [[[0.45, 0.7, 1.0], [0.2, 0.4, 1.0]], [[0.85, 0.55, 1.0], [0.5, 0.9, 1.0]], [[1.0, 0.9, 0.35], [1.0, 0.55, 0.15]]][idx % 3];
      const center = [o[0] + d[0] * 0.5, o[1] + d[1] * 0.5, o[2] + d[2] * 0.5];
      const p = spawnPattern(g, wtype, center, d, def, { mode: 'pulsar', speed: 8.5, life: 1.3, radius: 0.3, color: palette[0], style: 2, damage: PLANET_HP, pulsarType: type, beamColor: palette[1], beamAngle: 0 });
      p.x = center[0]; p.y = center[1]; p.z = center[2];
      fx(g, center[0], center[1], center[2], 0.45, palette[0], 0.9, SHAPE.glow);
      burst(g, center, palette[0], 18);
      return done({ pulsarType: type, pulsarIndex: idx % 3 });
    }
    case 'bellows': {
      spawnLinear(g, wtype, o, d, def, { speed: 5.2, life: 0.95, radius: 0.26, color: C.smoke, style: 3, behavior: 'smokering', damage: 0, friction: 0.2 });
      for (let i = 0; i < 4; i++) fx(g, o[0] + d[0] * 0.32 + rng.range(-0.08, 0.08), o[1] + d[1] * 0.32 + rng.range(-0.06, 0.1), o[2] + d[2] * 0.32 + rng.range(-0.08, 0.08), rng.range(0.06, 0.11), C.smoke, 0.5, SHAPE.ring);
      return done();
    }
    case 'torpedoes': {
      const { rx, ry, rz, wx, wy, wz } = orbitalBasis(d);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU, off = 0.13;
        const target = pickExtTarget(g, o, d, true, i, 4);
        const p = spawnHoming(g, wtype, o, d, def, {
          x: o[0] + d[0] * 0.2 + rx * Math.cos(a) * off + wx * Math.sin(a) * off,
          y: o[1] + d[1] * 0.2 + ry * Math.cos(a) * off + wy * Math.sin(a) * off,
          z: o[2] + d[2] * 0.2 + rz * Math.cos(a) * off + wz * Math.sin(a) * off,
          speed: 3.8, maxSpeed: 9.5, accel: 6.2, turn: 5.6, life: 4.0, radius: 0.11,
          color: [0.98, 0.82, 0.2], style: 0, behavior: 'torpedo', target: target ? target.obj : null, targetKind: target ? target.kind : null, maxAmmo: def.ammo,
        });
        p.trailKind = 'bubble';
      }
      return done({ torpedoes: 4 });
    }
    case 'dartboarddarts': {
      const { rx, ry, rz, wx, wy, wz } = orbitalBasis(d);
      for (let i = 0; i < 3; i++) {
        const a = Math.PI / 2 + (i / 3) * TAU, off = 0.09;
        const po = [o[0] + rx * Math.cos(a) * off + wx * Math.sin(a) * off, o[1] + ry * Math.cos(a) * off + wy * Math.sin(a) * off, o[2] + rz * Math.cos(a) * off + wz * Math.sin(a) * off];
        spawnLinear(g, wtype, po, jitterDir(g, d, 0.015), def, { speed: 18, life: 0.8, radius: 0.06, color: i === 0 ? C.gold : i === 1 ? C.red : C.lime, style: 2, behavior: 'dart', damage: 1 });
      }
      return done({ darts: 3 });
    }
    case 'marshmallowmelter': {
      for (let i = 0; i < 2; i++) {
        spawnSticky(g, wtype, o, jitterDir(g, d, 0.14), def, { speed: 7.5, radius: 0.12, gravity: 1.8, timer: 1.2, behavior: 'marshmallow', color: [1.0, 0.93, 0.86], style: 0, life: 5 });
      }
      return done();
    }
    case 'slipperyeel': {
      spawnBall(g, wtype, o, d, def, { speed: 5.4, radius: 0.11, gravity: 1.6, life: 3.2, restFloor: 0.7, restWall: 0.7, restTarget: 0.7, push: 1.7, pop: 0.15, color: [0.32, 0.78, 0.85], style: 1, behavior: 'eel', damage: 1, wigglePhase: randAngle(g), slimeTimer: 0 });
      return done();
    }
    case 'meteorcluster': {
      const { rx, ry, rz, wx, wy, wz } = orbitalBasis(d);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU, spread = 0.14;
        const dir = [d[0] + rx * Math.cos(a) * spread + wx * Math.sin(a) * spread, d[1] + ry * Math.cos(a) * spread + wy * Math.sin(a) * spread + 0.04, d[2] + rz * Math.cos(a) * spread + wz * Math.sin(a) * spread];
        const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
        dir[0] /= l; dir[1] /= l; dir[2] /= l;
        spawnLinear(g, wtype, o, dir, def, { speed: 14, life: 1.0, radius: 0.12, color: C.fire, style: 0, behavior: 'meteor', gravity: 2.5, trail: 1, damage: 1, explodeRadius: 1.6 });
      }
      return done({ meteors: 5 });
    }
    case 'pumpkin':
      spawnBall(g, wtype, o, d, def, { speed: 7.8, radius: 0.24, gravity: 6, life: 5, restFloor: 0.5, restWall: 0.55, restTarget: 0.5, push: 0.6, pop: 0.3, color: [1.0, 0.5, 0.08], style: 1, behavior: 'pumpkin', damage: PLANET_HP });
      return done();
    case 'bubblegumbomb':
      spawnSticky(g, wtype, o, d, def, { speed: 8.5, radius: 0.14, gravity: 3.0, timer: 2.2, behavior: 'bubblegum', color: C.pink, style: 1, life: 7 });
      return done();
    case 'beachball':
      spawnBall(g, wtype, o, d, def, { speed: 6.4, radius: 0.29, gravity: 2.2, life: 6, restFloor: 0.95, restWall: 0.88, restTarget: 0.92, push: 1.5, pop: 0.5, color: [0.3, 0.75, 1.0], style: 1, behavior: 'beachball', damage: 0 });
      return done();
    case 'tattoogun': {
      for (let i = 0; i < 2; i++) {
        spawnLinear(g, wtype, o, jitterDir(g, d, 0.1), def, { speed: 14, life: 0.42, radius: 0.065, color, style: 2, behavior: 'tattoo', damage: 0 });
      }
      return done();
    }
    case 'repulsor': {
      let pushed = 0;
      for (const p of g.planets) {
        const dx = p.x - o[0], dy = p.y - o[1], dz = p.z - o[2];
        const dl = Math.hypot(dx, dy, dz) || 1;
        if (dl < 6.0) { pushPlanet(g, p, dx / dl, Math.abs(dy / dl) + 0.25, dz / dl, (1 - dl / 6.0) * 2.4); pushed++; }
      }
      for (const s of g.ships) {
        const dx = s.x - o[0], dz = s.z - o[2]; const dl = Math.hypot(dx, dz) || 1;
        if (dl < 6.0) { pushShipAway(g, s, dx / dl, dz / dl, (1 - dl / 6.0) * 0.9); pushed++; }
      }
      for (const u of g.powerups) {
        const dx = u.x - o[0], dy = u.y - o[1], dz = u.z - o[2]; const dl = Math.hypot(dx, dy, dz) || 1;
        if (dl < 6.0) {
          u.x = clamp(u.x + (dx / dl) * 0.5, -2.5, 2.5);
          u.y = clamp(u.y + (dy / dl) * 0.35, floorY + 0.4, floorY + 2.6);
          u.z = clamp(u.z + (dz / dl) * 0.5, -3.7, 2.2);
        }
      }
      if (g.projectiles && g.projectiles.bullets) {
        for (const b of g.projectiles.bullets) {
          const dx = b.x - o[0], dy = b.y - o[1], dz = b.z - o[2];
          if (Math.hypot(dx, dy, dz) < 3.2) { b.vx = -b.vx; b.vy = Math.abs(b.vy) * 0.5 + 0.4; b.vz = -b.vz; }
        }
      }
      for (const p of ext.projectiles) {
        if (typeof p.vx === 'number') {
          const dx = p.x - o[0], dy = p.y - o[1], dz = p.z - o[2];
          if (Math.hypot(dx, dy, dz) < 3.2) { p.vx = -p.vx * 0.8; p.vy = Math.abs(p.vy) * 0.6 + 0.5; p.vz = -p.vz * 0.8; }
        }
      }
      const pos = [o[0] + d[0] * 0.6, o[1] + d[1] * 0.6, o[2] + d[2] * 0.6];
      fx(g, pos[0], pos[1], pos[2], 0.65, C.cyan, 0.9, SHAPE.glow);
      ringFx(g, pos[0], pos[1], pos[2], 0.4, C.ice, 0.9, 18, 0.02);
      ext.rings.push({ x: pos[0], y: pos[1], z: pos[2], age: 0, duration: 0.7, color: C.cyan, r0: 0.3, r1: 2.8 });
      burst(g, pos, C.cyan, 32);
      return done({ pushed });
    }
    case 'coralreef':
      spawnLinear(g, wtype, o, d, def, { speed: 7.6, life: 1.6, radius: 0.16, gravity: 2.0, color: [1.0, 0.5, 0.65], style: 0, behavior: 'decorate', decorKind: 'coral', duration: 20, damage: 0 });
      return done();
    case 'balllightning': {
      const gp = groundAhead(g, o, d, 1.4);
      const p = spawnLinear(g, wtype, [gp[0], floorY + 0.35, gp[2]], [d[0], 0.01, d[2]], def, { speed: 2.2, life: 5.0, radius: 0.3, color: C.cyan, style: 3, behavior: 'balllightning', damage: 0 });
      p.zapTimer = 0.3; p.origin = [gp[0], floorY + 0.35, gp[2]]; p.radius = 0.3;
      burst(g, [p.x, p.y, p.z], C.cyan, 20);
      return done();
    }
    case 'burp': {
      for (let i = 0; i < 5; i++) {
        spawnBubble(g, wtype, o, jitterDir(g, d, 0.16), { behavior: 'burp', speed: rng.range(2.0, 3.2), life: rng.range(1.4, 2.2), radius: rng.range(0.14, 0.22), color: [0.8, 0.9, 0.45], push: 0.45 });
      }
      return done({ bubbles: 5 });
    }
    case 'fizzysoda':
      spawnBall(g, wtype, o, d, def, { speed: 7.6, radius: 0.14, gravity: 5, life: 4, restFloor: 0.45, restWall: 0.5, restTarget: 0.45, push: 0.4, pop: 0.2, color: [0.3, 0.68, 1.0], style: 1, behavior: 'fizzysoda', damage: 1 });
      return done();
    case 'energygel': {
      ext.overdrive = { age: 0, duration: 8 };
      setFilter(g, 'neon', 8);
      const pos = [o[0] + d[0] * 0.5, o[1] + d[1] * 0.5, o[2] + d[2] * 0.5];
      fx(g, pos[0], pos[1], pos[2], 0.4, color, 0.9, SHAPE.glow);
      burst(g, pos, color, 18);
      return done({ duration: 8 });
    }
    case 'matchmakerarrow':
      spawnLinear(g, wtype, o, d, def, { speed: 15, life: 1.0, radius: 0.09, color: C.rose, style: 2, behavior: 'matchmaker', damage: 1 });
      return done();
    case 'chakram':
      spawnPattern(g, wtype, o, d, def, { mode: 'disc', speed: 9.2, life: 2.2, radius: 0.21, color: C.fire, color2: C.teal, style: 2, behavior: 'chakram', returning: false, returnAge: 0, bounces: 0, maxAmmo: def.ammo, maxDist: 3.6, flaming: true });
      return done();
    case 'trampolinefloor': {
      ext.trampoline = { age: 0, duration: 20, bounce: 0 };
      const gp = groundAhead(g, o, d, 1.2);
      fx(g, gp[0], gp[1] + 0.05, gp[2], 0.5, C.red, 0.7, SHAPE.ring, 0, 0.4);
      return done({ duration: 20 });
    }
    case 'snowglobe':
      ext.weather = { kind: 'snowglobe', age: 0, duration: 20, items: [], acc: 0, seed: rng.range(0, 10) };
      return done({ duration: 20 });
    case 'candyrain':
      ext.weather = { kind: 'candyrain', age: 0, duration: 20, items: [], acc: 0, seed: rng.range(0, 10) };
      return done({ duration: 20 });
    case 'dinoworlds': return applyExtMakeover(g, wtype, 'dino', 20, done);
    case 'meteorfist': {
      const p = spawnLinear(g, wtype, o, d, def, { speed: 13, life: 1.4, radius: 0.22, color: C.fire, style: 0, behavior: 'meteorfist', trail: 1, damage: 1, push: 1.8 });
      burst(g, [o[0] + d[0] * 0.3, o[1] + d[1] * 0.3, o[2] + d[2] * 0.3], C.fire, 10);
      fx(g, p.x, p.y, p.z, 0.3, C.fire, 0.9, SHAPE.glow);
      return done();
    }
    case 'lasso': {
      const target = pickAimTarget(g, o, d, true);
      spawnPattern(g, wtype, o, d, def, {
        mode: 'rope', speed: 9, life: 4.5, radius: 0.17, color, color2: C.orange, behavior: 'lasso',
        ropeKind: 'lasso', swingTime: 1.2, orbitRadius: 1.45, target: target ? target.obj : null, targetKind: target ? target.kind : null,
        origin: [o[0], o[1] - 0.1, o[2]], state: 'travel', swingAge: 0, angle: Math.atan2(d[0], d[2]), reelFrom: null,
      });
      return done();
    }
    case 'kitestorm':
      ext.weather = { kind: 'kitestorm', age: 0, duration: 20, items: [], acc: 0, seed: rng.range(0, 10) };
      return done({ duration: 20 });
    case 'kaleidoscope':
      setFilter(g, 'kaleidoscope', 10);
      // mirrored copies of every planet as drifting sprites for the 10 s duration
      ext.kaleidoscope = { age: 0, duration: 10, copies: g.planets.map((p) => ({ planet: p, phase: rng.range(0, TAU), ring: rng.range(0.7, 1.3) })) };
      return done({ duration: 10 });
    case 'tornadotot': {
      const tgt = pickAimTarget(g, o, d, true);
      if (tgt) {
        ext.tornado = { target: tgt.obj, kind: tgt.kind, age: 0, duration: 4, baseX: tgt.obj.x, baseY: tgt.obj.y, baseZ: tgt.obj.z, seed: rng.range(0, 10), emit: 0 };
        fx(g, tgt.point[0], tgt.point[1], tgt.point[2], 0.3, C.cyan, 0.85, SHAPE.ring);
        burst(g, tgt.point, C.cyan, 16);
      }
      return done({ hit: !!tgt });
    }
    case 'breakdancebattle':
      ext.breakdance = { age: 0, duration: 20, beatTimer: 0, seed: rng.range(0, 10) };
      for (const p of g.planets) {
        if (p.extDance) continue;
        p.extDance = { baseX: p.x, baseY: p.y, baseZ: p.z, baseTiltZ: p.tiltZ, baseSpin: p.spin, seed: rng.range(0, 10), style: Math.floor(rng.next() * 3) };
      }
      return done({ duration: 20 });
    case 'bungeejump':
      ext.bungee = { age: 0, duration: 20, seed: rng.range(0, 10) };
      for (const p of g.planets) p.extBungeeBaseY = p.y;
      return done({ duration: 20 });
    case 'willowtree': {
      const gp = groundAhead(g, o, d, 1.8);
      ext.trees.push({ kind: 'willow', x: gp[0], y: floorY, z: gp[2], age: 0, duration: 20, seed: rng.range(0, 10), emit: 0, items: [] });
      fx(g, gp[0], gp[1] + 0.6, gp[2], 0.4, C.green, 0.8, SHAPE.puff);
      return done({ duration: 20 });
    }
    case 'planettalentshow':
      ext.talentshow = { age: 0, duration: 20, spotlightIndex: 0, timer: 0, seed: rng.range(0, 10) };
      return done({ duration: 20 });
    case 'lowpoly': {
      const tgt = pickAimTarget(g, o, d, true);
      if (tgt) {
        tgt.obj.extLook = { kind: 'lowpoly', seed: rng.range(0, 100) };
        beam(g, [o[0], o[1] - 0.1, o[2]], tgt.point, [0.7, 0.95, 1.0], 0.03, 0.3);
        burst(g, tgt.point, [0.7, 0.95, 1.0], 18);
        fx(g, tgt.point[0], tgt.point[1], tgt.point[2], 0.35, [0.7, 0.95, 1.0], 0.85, SHAPE.star);
      }
      return done({ hit: !!tgt });
    }
    case 'misterbubbles': {
      const tgt = pickAimTarget(g, o, d, true);
      if (tgt) {
        tgt.obj.extBubble = { age: 0, duration: 3, baseY: tgt.obj.y, baseX: tgt.obj.x, baseZ: tgt.obj.z, seed: rng.range(0, 10), phase: rng.range(0, TAU), kind: tgt.kind };
        beam(g, [o[0], o[1] - 0.1, o[2]], tgt.point, C.bubble, 0.05, 0.35);
        burst(g, tgt.point, C.bubble, 16);
      }
      return done({ hit: !!tgt });
    }
    case 'fireflylanterns': {
      const tgt = pickAimTarget(g, o, d, true) || (g.planets[0] ? { kind: 'planet', obj: g.planets[0] } : null) || (g.ships[0] ? { kind: 'ship', obj: g.ships[0] } : null);
      if (tgt) {
        ext.firefly = { target: tgt.obj, kind: tgt.kind, age: 0, duration: 15, seed: rng.range(0, 10) };
        burst(g, [tgt.obj.x, tgt.obj.y, tgt.obj.z], C.lime, 14);
      }
      return done({ target: tgt ? tgt.obj : null });
    }
    case 'origamiworld': {
      let count = 0;
      for (const p of g.planets) {
        if (count >= 4) break;
        p.extLook = { kind: 'origami', seed: rng.range(0, 100) };
        count++;
        burst(g, [p.x, p.y, p.z], C.white, 12);
      }
      return done({ transformed: count });
    }
    case 'luckycatshower': {
      ext.shower = { kind: 'luckycat', age: 0, spawnDuration: 5, total: 0, items: [], acc: 0, seed: rng.range(0, 10) };
      return done({ duration: 5 });
    }
    case 'comicpanel':
      setFilter(g, 'comic', 10);
      fx(g, o[0] + d[0] * 0.7, o[1] + d[1] * 0.7, o[2] + d[2] * 0.7, 0.45, C.yellow, 0.95, SHAPE.star, rng.range(0, 6));
      return done({ duration: 10 });
    case 'pausebutton': {
      ext.timeWarp = { kind: 'pause', age: 0, duration: 5, scale: 0 };
      setFilter(g, 'pause', 5);
      return done({ duration: 5, scale: 0 });
    }
    case 'slotmachine': {
      // Spawns a real 3D slot machine (EXTOBJ kind 8) on the floor in front of
      // the player. It pulls its lever and spins three reels that stop one by
      // one on 7-7-7 (~2.45 s); the jackpot payout (planet reroll + shuffle +
      // 3 bonus crystals) fires when the third reel lands, in updateSlotMachine.
      const gp = groundAhead(g, o, d, 1.15);
      const x = clamp(gp[0], -2.4, 2.4), z = clamp(gp[2], -3.5, 2.1);
      ext.slotMachine = {
        x, y: floorY, z,
        yaw: Math.atan2(o[0] - x, o[2] - z) || 0,
        age: 0, duration: SLOT_MACHINE.duration, seed: rng.range(0, 10),
        paid: false, stops: 0, rerolled: 0, jackpot: 0, crystals: 0, emit: 0,
      };
      fx(g, x, floorY + 1.0, z, 0.5, C.gold, 0.85, SHAPE.star, rng.range(0, 6));
      burst(g, [x, floorY + 0.8, z], C.gold, 14);
      return done({ slotMachine: true, x, z });
    }
    case 'purrcycat': {
      const gp = groundAhead(g, o, d, 1.25);
      const comp = { kind: 'cat', x: gp[0], y: floorY, z: gp[2], yaw: Math.atan2(o[0] - gp[0], o[2] - gp[2]), age: 0, duration: 20, alpha: 0, honkTimer: 0.4, state: 'seek', target: null, carrying: null, seed: rng.range(0, 10), step: 0, speed: 1.6, barkPulse: 0, batPulse: 0 };
      ext.companions.push(comp);
      burst(g, [comp.x, comp.y + 0.3, comp.z], [0.95, 0.95, 0.98], 12);
      return done({ companion: comp });
    }
    case 'pizzaparty': {
      applyExtMakeover(g, wtype, 'pizza', 20, () => {});
      spawnBall(g, wtype, o, d, def, { speed: 7.5, radius: 0.16, gravity: 6, life: 12, restFloor: 0.72, restWall: 0.7, restTarget: 0.82, push: 0.7, pop: 0.4, color: [1.0, 0.72, 0.25], style: 1, behavior: 'basketball', damage: 0 });
      return done();
    }
    case 'meteorstrike': {
      const tgt = pickAimTarget(g, o, d, true);
      let gx, gz;
      if (tgt) { gx = tgt.obj.x; gz = tgt.obj.z; } else { const gp = groundAhead(g, o, d, 2.2); gx = gp[0]; gz = gp[2]; }
      gx = clamp(gx, -2.5, 2.5); gz = clamp(gz, -3.7, 2.2);
      ext.meteorStrike = { x: gx, y: floorY + 3.2, z: gz, age: 0, impactTime: 0.6, duration: 10, impacted: false, radius: 3.2, seed: rng.range(0, 10), emit: 0 };
      return done({ x: gx, z: gz });
    }
    default: {
      // Never a no-op: fall back to a generic glowing bolt.
      spawnLinear(g, wtype, o, d, def, { speed: 14, life: 0.9, radius: 0.09, color, style: 2, behavior: 'laser' });
      return done();
    }
  }
}

// __UPDATE_SECTION__
