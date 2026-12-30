// Extended arsenal simulation + visual builder. All 104 added weapons run
// through this module; fireExtended() in src/extended.js spawns projectiles
// and state, and updateExtended() advances them every frame.

import {
  SHAPE, C, TAU, ROOM_X, ROOM_Z, ROOM_MAX_Y,
  clamp, clamp01, smooth, fx, beam, burst, ringFx, particle, explodeExt, damageTarget, pushPlanet, pushShipAway,
  targetAlive, targetRadius, orbitalBasis, spawnLinear, spawnBall, spawnBubble, spawnExtraPowerupAt,
} from './extended.js';
import { updateWorld } from './extended_world.js';

const PLANET_FULL_HP = 3;

// ------------------------------------------------------------- real-time ----
export function applyExtClock(g, realDt) {
  const ext = g.ext;
  if (!ext) return;
  if (ext.filter) {
    ext.filter.age += realDt;
    if (ext.filter.age >= ext.filter.duration) ext.filter = null;
  }
  if (ext.overdrive) {
    ext.overdrive.age += realDt;
    if (ext.overdrive.age >= ext.overdrive.duration) ext.overdrive = null;
  }
  if (ext.timeWarp) {
    const tw = ext.timeWarp;
    tw.age += realDt;
    if (tw.age >= tw.duration) {
      ext.timeWarp = null;
      g.timeScale = g.slowMotion ? g.slowMotion.timeScale : 1;
    } else {
      g.timeScale = tw.scale;
    }
  }
}

// ----------------------------------------------------------------- utils ----
function segPoint(ax, ay, az, bx, by, bz, cx, cy, cz) {
  const abx = bx - ax, aby = by - ay, abz = bz - az;
  const l2 = abx * abx + aby * aby + abz * abz;
  let t = l2 > 1e-12 ? ((cx - ax) * abx + (cy - ay) * aby + (cz - az) * abz) / l2 : 0;
  t = clamp01(t);
  const px = ax + abx * t, py = ay + aby * t, pz = az + abz * t;
  const dx = cx - px, dy = cy - py, dz = cz - pz;
  return { d2: dx * dx + dy * dy + dz * dz, t, px, py, pz };
}
function findHit(g, ax, ay, az, bx, by, bz, radius, filterFn = null) {
  let best = null;
  for (const p of g.planets) {
    if (filterFn && !filterFn(p, 'planet')) continue;
    const r = radius + (p.boundR || p.radius || 0.22);
    const s = segPoint(ax, ay, az, bx, by, bz, p.x, p.y, p.z);
    if (s.d2 <= r * r && (!best || s.t < best.t)) best = { kind: 'planet', obj: p, t: s.t, px: s.px, py: s.py, pz: s.pz };
  }
  for (const s0 of g.ships) {
    if (filterFn && !filterFn(s0, 'ship')) continue;
    const r = radius + (s0.boundR || 0.3);
    const s = segPoint(ax, ay, az, bx, by, bz, s0.x, s0.y, s0.z);
    if (s.d2 <= r * r && (!best || s.t < best.t)) best = { kind: 'ship', obj: s0, t: s.t, px: s.px, py: s.py, pz: s.pz };
  }
  return best;
}
function targetPos(t, kind) { return kind === 'planet' ? [t.x, t.y, t.z] : [t.x, t.y, t.z]; }
function norm3(x, y, z) { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }
function canHit(p, target, cooldown, time) {
  const last = p.hitTimes ? p.hitTimes.get(target) : undefined;
  if (last !== undefined && time - last < cooldown) return false;
  if (p.hitTimes) p.hitTimes.set(target, time);
  return true;
}
// Gives one unit of ammo back when a returning Frisbee is caught while the
// player still holds the weapon that fired it. The refund is capped at the
// weapon's starting ammo (recorded in p.maxAmmo at spawn time) so it can never
// push the count above its maximum - e.g. when a fresh crystal was picked up or
// the weapon was cycled back to while an earlier disc was still in flight.
// Boomerang Missiles deliberately do NOT refund ammo: one shot launches four
// homing missiles, so even one catch per volley would make the 3-shot stack
// self-sustaining (infinite ammo).
function refundAmmo(g, p) {
  const w = g.weapon;
  if (!w || w.type !== p.key || w.ammo === Infinity) return false;
  if (Number.isFinite(p.maxAmmo) && w.ammo >= p.maxAmmo) return false;
  w.ammo += 1;
  return true;
}
function spherePoint(target, u, v, scale = 1.06, spinOffset = 0) {
  const lat = (v - 0.5) * Math.PI;
  const lon = u * TAU + (target.spin || 0) + spinOffset;
  const cl = Math.cos(lat), sl = Math.sin(lat);
  const nx = Math.cos(lon) * cl, ny = sl, nz = Math.sin(lon) * cl;
  const r = (target.boundR || target.radius || target.radius * 1.0 || 0.22) * scale;
  return [target.x + nx * r, target.y + ny * r, target.z + nz * r];
}

// ------------------------------------------------------------- timers -------
function runTimer(g, t) {
  const ext = g.ext;
  const d = t.data || {};
  switch (t.kind) {
    case 'echoBolt': {
      spawnLinear(g, 'echoblaster', d.o, d.d, null, { speed: 24, life: 0.9, radius: 0.055, color: d.color, style: 2, behavior: 'laser' });
      fx(g, d.o[0] + d.d[0] * 0.2, d.o[1] + d.d[1] * 0.2, d.o[2] + d.d[2] * 0.2, 0.1, d.color, 0.8, SHAPE.ring);
      break;
    }
    case 'fireVolley': {
      const o = d.o, dir = d.d;
      const { rx, ry, rz, wx, wy, wz } = orbitalBasis(dir);
      for (let i = 0; i < (d.pellets || 7); i++) {
        const a = g.rng.range(0, TAU), rad = Math.sqrt(g.rng.next()) * 0.14;
        const v = norm3(dir[0] + rx * Math.cos(a) * rad + wx * Math.sin(a) * rad, dir[1] + ry * Math.cos(a) * rad + wy * Math.sin(a) * rad, dir[2] + rz * Math.cos(a) * rad + wz * Math.sin(a) * rad);
        spawnLinear(g, 'dragonbreathshotgun', o, v, null, { speed: 20, life: 0.55, radius: 0.04, color: i % 2 ? C.fire : C.orange, style: 0, behavior: 'incendiary', damage: 1, trail: 1 });
      }
      break;
    }
    case 'quillShot': {
      spawnLinear(g, 'porcupineshotgun', d.o, d.d, null, { speed: 18, life: 0.8, radius: 0.04, color: d.color, style: 2, behavior: 'quill', damage: 1 });
      break;
    }
    case 'chomp': {
      // Ice Cream Bar bites happen just ahead of the player where the bar was
      // aimed; data.x / data.z carry that spot (default to the room centre).
      const cx = Number.isFinite(d.x) ? d.x : 0;
      const cz = Number.isFinite(d.z) ? d.z : 0;
      fx(g, cx + g.rng.range(-0.1, 0.1), 1.1, cz + g.rng.range(-0.1, 0.1), 0.12, d.color || C.pink, 0.9, SHAPE.puff);
      if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('chomp', {}, [cx, 1.1, cz]);
      break;
    }
    case 'dragonStrike': {
      const target = d.target, kind = d.targetKind;
      if (!targetAlive(g, target, kind)) break;
      const pos = [target.x, target.y, target.z];
      // a spiralling fire-dragon column rising from the floor
      for (let i = 0; i < 18; i++) {
        const k = i / 17;
        const a = k * 9 + g.rng.range(0, 0.4);
        fx(g, pos[0] + Math.cos(a) * 0.32 * (1 - k * 0.5), Math.max(0.05, pos[1] - 0.9 + k * 1.1), pos[2] + Math.sin(a) * 0.32 * (1 - k * 0.5), 0.14 - k * 0.04, i % 2 ? C.fire : C.orange, 0.9, i === 17 ? SHAPE.star : (i > 9 ? SHAPE.flame : SHAPE.glow), a);
      }
      if (kind === 'planet') {
        pushPlanet(g, target, 0, 1, 0, 3.9);
        target.extDragonHits = (target.extDragonHits || 0) + 1;
      } else {
        pushShipAway(g, target, 0, 0.1, 0.4);
      }
      damageTarget(g, target, kind, 1, pos, [0, 1, 0.2], { fireballSize: 1.2, power: 1.2 });
      const hits = kind === 'planet' ? (target.extDragonHits || 0) : 0;
      if (hits >= 3 && targetAlive(g, target, kind)) {
        explodeExt(g, pos, 2.4, 2, { color: C.fire, push: 2.4, particles: 28, size: 1.4 });
        target.extDragonHits = 0;
      }
      if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('dragonRoar', {}, pos);
      break;
    }
    default:
      break;
  }
}

// --------------------------------------------------------------- projectiles -
function updateProjectiles(g, dt, fy, time) {
  const ext = g.ext;
  const list = ext.projectiles;
  const prevWeapon = ext.fxWeapon;
  try {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      // Tag every fx() sprite emitted by this projectile's update (trails,
      // impacts, patterns) with the firing weapon's projectile texture family.
      ext.fxWeapon = p.key;
      let keep = true;
      if (p.mode === 'ball') keep = updateBall(g, p, dt, fy, time);
      else if (p.mode === 'linear') keep = updateLinear(g, p, dt, fy, time);
      else if (p.mode === 'bubble') keep = updateBubble(g, p, dt, fy, time);
      else if (p.mode === 'sticky') keep = updateSticky(g, p, dt, fy, time);
      else if (p.mode === 'homing') keep = updateHoming(g, p, dt, fy, time);
      else keep = updatePattern(g, p, dt, fy, time);
      if (!keep) {
        const idx = list.indexOf(p);
        if (idx >= 0) list.splice(idx, 1);
      }
    }
  } finally {
    ext.fxWeapon = prevWeapon;
  }
}

// ---- ball projectiles -------------------------------------------------------
function ballTargetNormal(t, px, py, pz) {
  const dx = px - t.x, dy = py - t.y, dz = pz - t.z;
  return norm3(dx, dy, dz || 0.01);
}
function splitAsteroid(g, p, fallbackDir) {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + p.seed;
    const dx = fallbackDir ? fallbackDir[0] * 0.6 + Math.cos(a) * 0.7 : Math.cos(a) * 0.75;
    const dz = fallbackDir ? fallbackDir[2] * 0.6 + Math.sin(a) * 0.7 : Math.sin(a) * 0.75;
    spawnBall(g, p.key, [p.x, p.y, p.z], norm3(dx, 0.55, dz), null, {
      speed: 4.8 + i * 0.5, radius: 0.115, gravity: 5, life: 3.4, restFloor: 0.55, restWall: 0.55, restTarget: 0.6,
      push: 0.35, pop: 0.2, color: p.color, style: 0, behavior: 'asteroidShard', damage: 1,
    });
  }
  burst(g, [p.x, p.y, p.z], [0.6, 0.57, 0.52], 14);
}
function splitCoconut(g, p, n) {
  const sp = Math.hypot(p.vx, p.vz) || 1;
  const sideX = -p.vz / sp, sideZ = p.vx / sp;
  for (const s of [-1, 1]) {
    spawnBall(g, p.key, [p.x, p.y, p.z], norm3(sideX * s * 0.9, 0.55, sideZ * s * 0.9), null, {
      speed: 5.2, radius: 0.13, gravity: 6, life: 3.6, restFloor: 0.5, restWall: 0.55, restTarget: 0.55,
      push: 1.9, pop: 0.25, color: [0.92, 0.9, 0.84], style: 0, behavior: 'coconutHalf', damage: 1,
    });
  }
  burst(g, [p.x, p.y, p.z], C.cream, 16);
}
function pumpkinBurst(g, p, point) {
  explodeExt(g, point, 2.1, 0, { color: C.orange, push: 1.9, particles: 26, size: 1.2 });
  const cx = point[0], cy = point[1], cz = point[2];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + p.seed;
    spawnBall(g, p.key, [cx, cy, cz], norm3(Math.cos(a) * 0.8, 0.7, Math.sin(a) * 0.8), null, {
      speed: 4.6, radius: 0.055, gravity: 6, life: 2.8, restFloor: 0.45, restWall: 0.5, restTarget: 0.5,
      push: 0.25, pop: 0.2, color: [0.98, 0.93, 0.78], style: 0, behavior: 'seed', damage: 0,
    });
  }
  fx(g, cx, cy, cz, 0.55, C.gold, 0.95, SHAPE.star, p.seed);
}
function champagneBurst(g, p, point) {
  for (const q of g.planets) {
    const dx = q.x - point[0], dz = q.z - point[2];
    const d2 = Math.hypot(dx, dz);
    if (d2 < 2.4) pushPlanet(g, q, dx / (d2 || 1), 1, dz / (d2 || 1), (1 - d2 / 2.4) * 3.4);
  }
  for (let i = 0; i < 14; i++) {
    const a = g.rng.range(0, TAU), rr = g.rng.range(0.1, 0.4);
    fx(g, point[0] + Math.cos(a) * rr, point[1] + g.rng.range(0.1, 0.9), point[2] + Math.sin(a) * rr, g.rng.range(0.06, 0.14), i % 3 ? C.white : C.cream, 0.8, SHAPE.bubble);
  }
  spawnBall(g, p.key, point, [g.rng.range(-0.3, 0.3), 1, g.rng.range(-0.3, 0.3)], null, {
    speed: 5.2, radius: 0.065, gravity: 6, life: 2.6, restFloor: 0.5, restWall: 0.6, restTarget: 0.5,
    push: 0.2, pop: 0.2, color: [0.86, 0.68, 0.36], style: 0, behavior: 'cork', damage: 0,
  });
  burst(g, point, C.cream, 22);
  if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('champagnePop', {}, point);
}
function fizzBurst(g, p, point) {
  for (const q of g.planets) {
    const dx = q.x - point[0], dy = q.y - point[1], dz = q.z - point[2];
    const d2 = Math.hypot(dx, dy, dz);
    if (d2 < 2.2) pushPlanet(g, q, dx / (d2 || 1), Math.abs(dy / (d2 || 1)) + 0.8, dz / (d2 || 1), (1 - d2 / 2.2) * 2.2);
  }
  for (let i = 0; i < 12; i++) {
    const a = g.rng.range(0, TAU);
    fx(g, point[0] + Math.cos(a) * g.rng.range(0.1, 0.35), point[1] + g.rng.range(0.1, 0.6), point[2] + Math.sin(a) * g.rng.range(0.1, 0.35), g.rng.range(0.05, 0.11), C.cyan, 0.8, SHAPE.bubble);
  }
  spawnBall(g, p.key, point, [g.rng.range(-0.4, 0.4), 1, g.rng.range(-0.4, 0.4)], null, {
    speed: 6.0, radius: 0.06, gravity: 6, life: 3.0, restFloor: 0.7, restWall: 0.75, restTarget: 0.75,
    push: 0.25, pop: 0.2, color: [0.85, 0.9, 1.0], style: 1, behavior: 'cap', damage: 0,
  });
  burst(g, point, C.cyan, 18);
}
function bounceBallOffFloor(g, p, impact, time) {
  const sw = p.behavior;
  if (sw === 'asteroid') { splitAsteroid(g, p, null); return 'remove'; }
  if (sw === 'coconut') { splitCoconut(g, p, [0, 1, 0]); return 'remove'; }
  if (sw === 'pumpkin') { pumpkinBurst(g, p, [p.x, p.y - p.radius, p.z]); return 'remove'; }
  if (sw === 'champagne') { champagneBurst(g, p, [p.x, p.y - p.radius, p.z]); return 'remove'; }
  if (sw === 'fizzysoda') { fizzBurst(g, p, [p.x, p.y - p.radius, p.z]); return 'remove'; }
  if (sw === 'lavabomb') {
    explodeExt(g, [p.x, p.y - p.radius, p.z], p.explodeRadius || 1.5, 1, { color: C.fire, push: 1.7, particles: 20 });
    return 'remove';
  }
  p.bounces++;
  p.vy = impact > 0.25 ? impact * p.restFloor : 0;
  p.vx *= sw === 'bowling' ? 0.97 : 0.88;
  p.vz *= sw === 'bowling' ? 0.97 : 0.88;
  if (sw === 'hotpotato') {
    p.vx *= 1.24; p.vz *= 1.24;
    if (p.vy > 0) p.vy *= 1.3; else p.vy = 1.0 + p.bounces * 0.5;
    if (p.bounces >= 3) {
      explodeExt(g, [p.x, p.y + 0.2, p.z], 1.9, 1, { color: C.mustard, push: 2.4, particles: 24 });
      return 'remove';
    }
    fx(g, p.x, p.y - p.radius, p.z, 0.2, C.mustard, 0.8, SHAPE.ring, 0, 0.35);
  }
  if (sw === 'beachball') fx(g, p.x, p.y - p.radius, p.z, 0.3, C.blue, 0.6, SHAPE.ring, 0, 0.35);
  if (sw === 'gumball' && impact > 1.2) fx(g, p.x, p.y - p.radius, p.z, 0.12, p.color, 0.7, SHAPE.glow);
  if (sw === 'eel') fx(g, p.x, p.y - p.radius + 0.01, p.z, 0.12, p.color, 0.5, SHAPE.glow, 0, 0.3);
  return 'bounce';
}
function ballHitTarget(g, p, t, kind, point, n, dir, time) {
  const speed = Math.hypot(p.vx, p.vy, p.vz);
  const sw = p.behavior;
  const pushK = p.push * clamp(speed * 0.24 + 0.35, 0.4, 2.4);
  if (kind === 'planet') pushPlanet(g, t, n[0], Math.abs(n[1]) + 0.22, n[2], pushK);
  else pushShipAway(g, t, n[0], n[2], clamp(p.push * speed * 0.035, 0.05, 0.6));

  if (sw === 'gumball') {
    damageTarget(g, t, kind, 1, point, dir);
    p.stuck = { target: t, kind, ox: p.x - t.x, oy: p.y - t.y, oz: p.z - t.z, timer: 2.2 };
    p.vx = p.vy = p.vz = 0;
    fx(g, point[0], point[1], point[2], 0.16, p.color, 0.9, SHAPE.glow);
    return 'stuck';
  }
  if (sw === 'hotpotato') {
    if (!canHit(p, t, 0.12, time)) return 'bounce';
    damageTarget(g, t, kind, 1, point, dir);
    p.bounces = (p.bounces || 0) + 1;
    p.vx *= 1.22; p.vy = Math.max(p.vy * 1.22, 1.3 + p.bounces * 0.5); p.vz *= 1.22;
    fx(g, point[0], point[1], point[2], 0.22, C.mustard, 0.9, SHAPE.star);
    if (p.bounces >= 3) {
      explodeExt(g, point, 1.9, 1, { color: C.mustard, push: 2.4, particles: 24 });
      return 'remove';
    }
    return 'bounce';
  }
  if (sw === 'asteroid') {
    damageTarget(g, t, kind, 2, point, dir);
    splitAsteroid(g, p, norm3(p.vx, p.vy, p.vz));
    return 'remove';
  }
  if (sw === 'coconut') {
    damageTarget(g, t, kind, 3, point, dir, { fireballSize: 1.2, power: 1.25 });
    splitCoconut(g, p, n);
    return 'remove';
  }
  if (sw === 'bowling') {
    if (canHit(p, t, 0.4, time)) {
      damageTarget(g, t, kind, 1, point, dir);
      fx(g, point[0], point[1], point[2], 0.22, C.white, 0.8, SHAPE.ring);
    }
    return 'bounce';
  }
  if (sw === 'beachball') {
    fx(g, point[0], point[1], point[2], 0.2, p.color, 0.7, SHAPE.ring, 0, 0.35);
    return 'bounce';
  }
  if (sw === 'pumpkin') {
    damageTarget(g, t, kind, 3, point, dir, { fireballSize: 1.2, power: 1.25 });
    pumpkinBurst(g, p, point);
    return 'remove';
  }
  if (sw === 'eel') {
    if (canHit(p, t, 0.25, time)) {
      damageTarget(g, t, kind, 1, point, dir);
      if (kind === 'planet') { t.extTrip = 1.2; t.extTripDir = [n[0], n[2]]; }
      fx(g, point[0], point[1], point[2], 0.18, C.cyan, 0.8, SHAPE.ring);
    }
    return 'bounce';
  }
  if (sw === 'fizzysoda') {
    damageTarget(g, t, kind, 1, point, dir);
    fizzBurst(g, p, point);
    return 'remove';
  }
  if (sw === 'champagne') {
    champagneBurst(g, p, point);
    return 'remove';
  }
  if (sw === 'basketball') {
    fx(g, point[0], point[1], point[2], 0.16, p.color, 0.7, SHAPE.ring, 0, 0.4);
    return 'bounce';
  }
  if (sw === 'lavabomb') {
    explodeExt(g, point, p.explodeRadius || 1.5, 1, { color: C.fire, push: 1.7, particles: 18 });
    return 'remove';
  }
  // asteroidShard / coconutHalf / seed / cork / cap / rockshard
  if (p.damage > 0 && canHit(p, t, 0.2, time)) damageTarget(g, t, kind, p.damage, point, dir);
  if (sw === 'coconutHalf') fx(g, point[0], point[1], point[2], 0.16, C.cream, 0.7, SHAPE.puff);
  return 'bounce';
}

function updateBall(g, p, dt, fy, time) {
  const ext = g.ext;
  p.age += dt;
  if (p.age >= p.life) {
    if (p.behavior === 'asteroid') { splitAsteroid(g, p, null); }
    return false;
  }
  if (p.stuck) {
    const t = p.stuck.target, kind = p.stuck.kind;
    if (!targetAlive(g, t, kind)) return false;
    p.x = t.x + p.stuck.ox; p.y = t.y + p.stuck.oy; p.z = t.z + p.stuck.oz;
    p.stuck.timer -= dt;
    return p.stuck.timer > 0;
  }
  if (p.behavior === 'eel') {
    const sp = Math.hypot(p.vx, p.vz) || 1;
    const sideX = -p.vz / sp, sideZ = p.vx / sp;
    const w = Math.sin(time * 9 + p.wigglePhase) * 8.5;
    p.vx += sideX * w * dt; p.vz += sideZ * w * dt;
    p.slimeTimer -= dt;
    if (p.slimeTimer <= 0) {
      p.slimeTimer = 0.09;
      ext.slime.push({ x: p.x, y: fy, z: p.z, age: 0, duration: 5, r: 0.08 + p.radius * 0.3, color: [0.25, 0.7, 0.78] });
    }
    p.vy -= 1.2 * dt;
  } else if (p.behavior === 'bowling') {
    if (p.y <= fy + p.radius + 0.03) {
      const sp = Math.hypot(p.vx, p.vz) || 1;
      const sideX = -p.vz / sp, sideZ = p.vx / sp;
      p.vx += sideX * p.side * 2.6 * dt; p.vz += sideZ * p.side * 2.6 * dt;
    }
    p.vy -= p.gravity * dt;
    if (p.y > fy + p.radius + 0.01 && p.vy < -2.5) p.vy = -2.5;
  } else {
    if (p.behavior === 'beachball') p.vy += 1.6 * dt;
    p.vy -= p.gravity * dt;
  }
  if (p.hang) { p.vy *= Math.max(0, 1 - 1.8 * dt); }

  const ax = p.x, ay = p.y, az = p.z;
  const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
  p.rot += dt * (Math.hypot(p.vx, p.vz) * 2.4 + 2);

  // nearest target along the movement segment
  let hit = null;
  for (const t of g.planets) {
    const r = p.radius + (t.boundR || t.radius || 0.22);
    const s = segPoint(ax, ay, az, nx, ny, nz, t.x, t.y, t.z);
    if (s.d2 <= r * r && (!hit || s.t < hit.t)) hit = { kind: 'planet', obj: t, t: s.t, px: s.px, py: s.py, pz: s.pz, r };
  }
  for (const s0 of g.ships) {
    const r = p.radius + (s0.boundR || 0.3);
    const s = segPoint(ax, ay, az, nx, ny, nz, s0.x, s0.y, s0.z);
    if (s.d2 <= r * r && (!hit || s.t < hit.t)) hit = { kind: 'ship', obj: s0, t: s.t, px: s.px, py: s.py, pz: s.pz, r };
  }
  if (hit) {
    const t = hit.obj;
    // normal from target centre to the ball at the closest approach point
    const n = ballTargetNormal(t, hit.px, hit.py, hit.pz);
    const vn = p.vx * n[0] + p.vy * n[1] + p.vz * n[2];
    if (vn < 0) {
      p.vx -= (1 + p.restTarget) * vn * n[0];
      p.vy -= (1 + p.restTarget) * vn * n[1];
      p.vz -= (1 + p.restTarget) * vn * n[2];
    }
    p.x = t.x + n[0] * (hit.r + 0.015);
    p.y = t.y + n[1] * (hit.r + 0.015);
    p.z = t.z + n[2] * (hit.r + 0.015);
    const dir = norm3(p.vx, p.vy, p.vz);
    const res = ballHitTarget(g, p, t, hit.kind, [p.x, p.y, p.z], n, dir, time);
    if (res === 'remove') return false;
    return true;
  }

  p.x = nx; p.y = ny; p.z = nz;

  // floor bounce
  const floorContact = fy + p.radius;
  if (p.y <= floorContact) {
    p.y = floorContact;
    if (p.vy < 0) {
      const res = bounceBallOffFloor(g, p, -p.vy, time);
      if (res === 'remove') return false;
    }
  }
  // ceiling + walls
  const maxY = ROOM_MAX_Y - p.radius;
  if (p.y > maxY) { p.y = maxY; if (p.vy > 0) p.vy = -p.vy * p.restWall; }
  if (p.x < ROOM_X[0] + p.radius) { p.x = ROOM_X[0] + p.radius; if (p.vx < 0) p.vx = -p.vx * p.restWall; }
  else if (p.x > ROOM_X[1] - p.radius) { p.x = ROOM_X[1] - p.radius; if (p.vx > 0) p.vx = -p.vx * p.restWall; }
  if (p.z < ROOM_Z[0] + p.radius) { p.z = ROOM_Z[0] + p.radius; if (p.vz < 0) p.vz = -p.vz * p.restWall; }
  else if (p.z > ROOM_Z[1] - p.radius) { p.z = ROOM_Z[1] - p.radius; if (p.vz > 0) p.vz = -p.vz * p.restWall; }

  // floor friction
  if (p.y <= floorContact + 1e-3) {
    const fr = Math.max(0, 1 - (p.behavior === 'bowling' ? 0.45 : 1.5) * dt);
    p.vx *= fr; p.vz *= fr;
  }
  return true;
}

// ---- linear projectiles -----------------------------------------------------
function placeGarden(g, kind, point, duration, seed) {
  g.ext.gardens.push({ kind, x: point[0], y: point[1], z: point[2], age: 0, duration, seed: seed ?? g.rng.range(0, 10) });
  burst(g, point, kind === 'cactus' ? [0.3, 0.72, 0.36] : [1.0, 0.5, 0.65], 14);
}
function addDartToTarget(g, p, t, kind, point) {
  let group = g.ext.dartGroups.find((gr) => gr.target === t && gr.kind === kind);
  if (!group) { group = { target: t, kind, count: 0, age: 0, countdown: 0, seed: g.rng.range(0, 10) }; g.ext.dartGroups.push(group); }
  group.count++;
  if (group.count >= 3) group.countdown = 1.2;
  fx(g, point[0], point[1], point[2], 0.12, p.color, 0.9, SHAPE.tri, p.seed);
}
function linearHitTarget(g, p, t, kind, point) {
  const sw = p.behavior;
  const dir = norm3(p.vx, p.vy, p.vz);
  if (sw === 'pepper') {
    damageTarget(g, t, kind, 1, point, dir);
    if (kind === 'planet') pushPlanet(g, t, dir[0], Math.abs(dir[1]) + 0.35, dir[2], 1.6);
    else pushShipAway(g, t, dir[0], dir[2], 0.45);
    fx(g, point[0], point[1], point[2], 0.16, C.red, 0.9, SHAPE.star);
    if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('sneeze', {}, point);
    return 'remove';
  }
  if (sw === 'incendiary') {
    if (kind === 'planet') { if (typeof g.ignitePlanet === 'function') g.ignitePlanet(t, point, dir); }
    else if (typeof g.igniteShip === 'function') g.igniteShip(t, point, dir);
    damageTarget(g, t, kind, 1, point, dir);
    fx(g, point[0], point[1], point[2], 0.2, C.fire, 0.95, SHAPE.glow);
    return 'remove';
  }
  if (sw === 'needle') {
    damageTarget(g, t, kind, 1, point, dir);
    // stitch to the nearest other target within 2.6 m
    let other = null, bestD = 2.6;
    for (const p2 of g.planets) { if (p2 === t) continue; const dd = Math.hypot(p2.x - t.x, p2.y - t.y, p2.z - t.z); if (dd < bestD) { bestD = dd; other = { kind: 'planet', obj: p2 }; } }
    for (const s2 of g.ships) { if (s2 === t) continue; const dd = Math.hypot(s2.x - t.x, s2.y - t.y, s2.z - t.z); if (dd < bestD) { bestD = dd; other = { kind: 'ship', obj: s2 }; } }
    if (other) g.ext.threads.push({ a: t, aKind: kind, b: other.obj, bKind: other.kind, age: 0, duration: 8, seed: g.rng.range(0, 10) });
    fx(g, point[0], point[1], point[2], 0.14, p.color, 0.9, SHAPE.star);
    return 'remove';
  }
  if (sw === 'quill') {
    // quills stick into the target without hurting it; one second later they
    // burst outward into damaging shards that hit its neighbours
    g.ext.quills.push({ target: t, kind, age: 0, delay: 1.0, dir, color: p.color, seed: p.seed });
    fx(g, point[0], point[1], point[2], 0.12, p.color, 0.85, SHAPE.tri, p.seed);
    return 'remove';
  }
  if (sw === 'dart') {
    // darts stick harmlessly; three darts tick 3-2-1 and then pop the target
    addDartToTarget(g, p, t, kind, point);
    return 'remove';
  }
  if (sw === 'meteor') {
    explodeExt(g, point, p.explodeRadius || 1.6, 1, { color: C.fire, push: 1.3, particles: 18 });
    return 'remove';
  }
  if (sw === 'meteorfist') {
    const destroyed = damageTarget(g, t, kind, 1, point, dir);
    if (kind === 'planet') {
      pushPlanet(g, t, dir[0], Math.abs(dir[1]) + 0.4, dir[2], p.push || 1.8);
      t.extFistHits = (t.extFistHits || 0) + 1;
    } else {
      pushShipAway(g, t, dir[0], dir[2], 0.5);
    }
    fx(g, point[0], point[1], point[2], 0.34, C.gold, 0.95, SHAPE.star, p.seed);
    burst(g, point, C.fire, 16);
    if (kind === 'planet' && t.extFistHits >= 3 && targetAlive(g, t, kind)) {
      explodeExt(g, point, 2.4, 2, { color: C.fire, push: 2.6, particles: 28, size: 1.5 });
      t.extFistHits = 0;
    }
    if (!destroyed && g.audio && typeof g.audio.ext === 'function') g.audio.ext('punch', {}, point);
    return 'remove';
  }
  if (sw === 'soap') {
    if (!t.extCoat) t.extCoat = { kind: p.look || 'soap', age: 0, duration: p.duration || 20, seed: g.rng.range(0, 10) };
    else { t.extCoat.kind = p.look || 'soap'; t.extCoat.age = 0; t.extCoat.duration = p.duration || 20; }
    if (p.look === 'frost' && kind === 'planet') {
      const a = g.rng.range(0, TAU);
      pushPlanet(g, t, Math.cos(a), 0, Math.sin(a), 0.55);
      fx(g, point[0], point[1], point[2], 0.16, C.ice, 0.85, SHAPE.star, a);
    } else {
      fx(g, point[0], point[1], point[2], 0.14, C.bubble, 0.8, SHAPE.bubble);
    }
    return 'remove';
  }
  if (sw === 'frost') {
    t.extFrost = (t.extFrost || 0) + (p.frostAmount ?? 0.34);
    fx(g, point[0], point[1], point[2], 0.16, C.ice, 0.85, SHAPE.star);
    if (t.extFrost >= 1) {
      t.extFrost = 0;
      const pos = targetPos(t, kind);
      fx(g, pos[0], pos[1], pos[2], 0.34, C.ice, 0.9, SHAPE.square, 0.6);
      fx(g, pos[0], pos[1], pos[2], 0.3, C.white, 0.85, SHAPE.glow);
      burst(g, pos, C.ice, 22);
      damageTarget(g, t, kind, 3, pos, dir);
      if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('iceShatter', {}, pos);
    }
    return 'remove';
  }
  if (sw === 'sticker') {
    if (!t.extStickers) t.extStickers = [];
    if (t.extStickers.length < 28) {
      t.extStickers.push({ shape: [4, 6, 1, 2][Math.floor(g.rng.next() * 4)], color: p.color, u: g.rng.range(0.05, 0.95), v: g.rng.range(0.15, 0.85), seed: g.rng.range(0, 10) });
    }
    fx(g, point[0], point[1], point[2], 0.1, p.color, 0.9, SHAPE.star, p.seed);
    return 'remove';
  }
  if (sw === 'tattoo') {
    if (!t.extTattoos) t.extTattoos = [];
    if (t.extTattoos.length < 24) {
      t.extTattoos.push({ shape: [1, 4, 8][Math.floor(g.rng.next() * 3)], color: p.color, u: g.rng.range(0.05, 0.95), v: g.rng.range(0.2, 0.8), phase: g.rng.range(0, TAU) });
    }
    fx(g, point[0], point[1], point[2], 0.12, p.color, 0.9, SHAPE.ring, p.seed);
    return 'remove';
  }
  if (sw === 'decorate') {
    placeGarden(g, p.decorKind || 'cactus', point, p.duration || 20, p.seed);
    return 'remove';
  }
  if (sw === 'matchmaker') {
    if (kind === 'planet') {
      const others = g.planets.filter((q) => q !== t).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z)).slice(0, 2);
      const members = [t, ...others];
      if (members.length >= 2) {
        const cx = members.reduce((s, q) => s + q.x, 0) / members.length;
        const cy = members.reduce((s, q) => s + q.y, 0) / members.length;
        const cz = members.reduce((s, q) => s + q.z, 0) / members.length;
        g.ext.constellation = {
          planets: members, age: 0, duration: 10, angle: 0, cx, cy, cz,
          bases: members.map((q) => [q.x - cx, q.y - cy, q.z - cz, q.spin || 0, q.tiltZ || 0]),
        };
      }
      fx(g, point[0], point[1], point[2], 0.3, C.rose, 0.9, SHAPE.heart);
      burst(g, point, C.rose, 18);
    } else {
      damageTarget(g, t, 'ship', 1, point, dir);
    }
    return 'remove';
  }
  // laser / ricochet / echo bolts
  damageTarget(g, t, kind, p.damage ?? 1, point, dir);
  burst(g, point, p.color, 8);
  return 'remove';
}

function updateLinear(g, p, dt, fy, time) {
  const ext = g.ext;
  p.age += dt;
  p.life -= dt;
  if (p.life <= 0) {
    if (p.behavior === 'meteor') explodeExt(g, [p.x, p.y, p.z], p.explodeRadius || 1.6, 1, { color: C.fire, push: 1.3, particles: 14 });
    else if (p.behavior === 'decorate') placeGarden(g, p.decorKind || 'cactus', [p.x, fy, p.z], p.duration || 20, p.seed);
    else if (p.behavior === 'balllightning') burst(g, [p.x, p.y, p.z], C.cyan, 12);
    return false;
  }
  // smoke ring: rolls forward, expands and shoves planets
  if (p.behavior === 'smokering') {
    p.radius += dt * 0.35;
    const k = Math.max(0, 1 - p.age / 0.95);
    p.vx = p.dir[0] * p.speed * k; p.vy = p.dir[1] * p.speed * k; p.vz = p.dir[2] * p.speed * k;
    for (const t of g.planets) {
      const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
      const d3 = Math.hypot(dx, dy, dz) || 1;
      if (d3 < p.radius + t.radius + 0.15) {
        const along = (dx * p.dir[0] + dy * p.dir[1] + dz * p.dir[2]) / d3;
        if (along > 0.2) pushPlanet(g, t, p.dir[0], 0.15, p.dir[2], 1.4 * dt * 12);
      }
    }
    for (const s of g.ships) {
      const dx = s.x - p.x, dz = s.z - p.z; const d2 = Math.hypot(dx, dz) || 1;
      if (d2 < p.radius + 0.4) pushShipAway(g, s, dx / d2, dz / d2, 0.3 * dt);
    }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    fx(g, p.x, p.y, p.z, p.radius, C.smoke, 0.45 * k + 0.15, SHAPE.ring, p.seed + p.age * 2, 0.8);
    return true;
  }
  // ball lightning: slow rolling orb that chain-zaps every 0.5 s
  if (p.behavior === 'balllightning') {
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (p.x < ROOM_X[0] + 0.35 || p.x > ROOM_X[1] - 0.35) { p.vx = -p.vx; p.x = clamp(p.x, ROOM_X[0] + 0.35, ROOM_X[1] - 0.35); }
    if (p.z < ROOM_Z[0] + 0.35 || p.z > ROOM_Z[1] - 0.35) { p.vz = -p.vz; p.z = clamp(p.z, ROOM_Z[0] + 0.35, ROOM_Z[1] - 0.35); }
    p.y = (p.origin ? p.origin[1] : fy + 0.35) + Math.sin(time * 5) * 0.04;
    p.zapTimer -= dt;
    p.rot += dt * 3;
    if (p.zapTimer <= 0) {
      p.zapTimer = 0.5;
      const targets = g.planets.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < 2.8).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 3);
      for (const q of targets) {
        const key = '_zap' + (p.seed | 0);
        if (q._zapTime !== undefined && time - q._zapTime < 0.45) continue;
        q._zapTime = time;
        beam(g, [p.x, p.y, p.z], [q.x, q.y, q.z], C.cyan, 0.03, 0.09);
        for (let i = 1; i <= 4; i++) {
          const k = i / 5;
          fx(g, p.x + (q.x - p.x) * k + Math.sin(i * 7 + time * 20) * 0.07, p.y + (q.y - p.y) * k + Math.cos(i * 5 + time * 17) * 0.07, p.z + (q.z - p.z) * k, 0.08, C.ice, 0.9, SHAPE.star, time * 4 + i);
        }
        damageTarget(g, q, 'planet', 1, [q.x, q.y, q.z], norm3(q.x - p.x, 0.2, q.z - p.z));
          if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('zap', {}, [q.x, q.y, q.z]);
      }
    }
    return true;
  }

  if (p.gravity) p.vy -= p.gravity * dt;
  if (p.drag) { const f = Math.max(0, 1 - p.drag * dt); p.vx *= f; p.vy *= f; p.vz *= f; }
  const ax = p.x, ay = p.y, az = p.z;
  const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;

  // trails
  if (p.trail) {
    p.fxTimer = (p.fxTimer || 0) - dt;
    if (p.fxTimer <= 0) {
      p.fxTimer = 0.035;
      const fiery = p.behavior === 'incendiary' || p.behavior === 'meteor' || p.behavior === 'meteorfist';
      fx(g, p.x, p.y, p.z, p.radius * (fiery ? 1.7 : 1.25), fiery ? C.fire : p.color, 0.72, fiery ? SHAPE.flame : SHAPE.glow, p.rot);
    }
  }

  // target hit (projectiles with a hitSet ignore those targets, e.g. quill shards)
  const hit = findHit(g, ax, ay, az, nx, ny, nz, p.radius, (obj) => !p.hitSet || !p.hitSet.has(obj));
  if (hit) {
    const res = linearHitTarget(g, p, hit.obj, hit.kind, [hit.px, hit.py, hit.pz]);
    if (res === 'remove') return false;
  }

  p.x = nx; p.y = ny; p.z = nz;

  // floor / walls / ceiling
  let bounce = null;
  if (p.y <= fy + 0.02) { p.y = fy + 0.02; bounce = [0, 1, 0]; }
  else if (p.y > ROOM_MAX_Y - 0.02) { p.y = ROOM_MAX_Y - 0.02; bounce = [0, -1, 0]; }
  else if (p.x < ROOM_X[0] + 0.02) { p.x = ROOM_X[0] + 0.02; bounce = [1, 0, 0]; }
  else if (p.x > ROOM_X[1] - 0.02) { p.x = ROOM_X[1] - 0.02; bounce = [-1, 0, 0]; }
  else if (p.z < ROOM_Z[0] + 0.02) { p.z = ROOM_Z[0] + 0.02; bounce = [0, 0, 1]; }
  else if (p.z > ROOM_Z[1] - 0.02) { p.z = ROOM_Z[1] - 0.02; bounce = [0, 0, -1]; }
  if (bounce) {
    if (p.behavior === 'ricochet' && (p.bounces || 0) < (p.maxBounces ?? 1)) {
      p.bounces = (p.bounces || 0) + 1;
      const dot = p.vx * bounce[0] + p.vy * bounce[1] + p.vz * bounce[2];
      p.vx -= 2 * dot * bounce[0]; p.vy -= 2 * dot * bounce[1]; p.vz -= 2 * dot * bounce[2];
      p.dir = norm3(p.vx, p.vy, p.vz);
      fx(g, p.x, p.y, p.z, 0.14, p.color, 0.9, SHAPE.ring, p.seed);
      return true;
    }
    if (p.behavior === 'decorate') placeGarden(g, p.decorKind || 'cactus', [p.x, fy, p.z], p.duration || 20, p.seed);
    if (p.behavior === 'meteor') explodeExt(g, [p.x, p.y, p.z], p.explodeRadius || 1.6, 1, { color: C.fire, push: 1.3, particles: 14 });
    if (p.behavior === 'soap') burst(g, [p.x, p.y, p.z], p.look === 'frost' ? C.ice : C.bubble, 8);
    if (p.behavior === 'decorate' && p.decorKind === 'coral') burst(g, [p.x, fy + 0.1, p.z], [1.0, 0.5, 0.65], 10);
    return false;
  }
  return true;
}

// ---- bubbles ----------------------------------------------------------------
function popBubble(g, p, time) {
  if (p.behavior === 'burp') {
    fx(g, p.x, p.y, p.z, p.radius * 2.6, [0.8, 0.9, 0.45], 0.8, SHAPE.ring, p.seed + time, 0.6);
    for (const q of g.planets) {
      const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
      const d3 = Math.hypot(dx, dy, dz) || 1;
      if (d3 < 1.8) pushPlanet(g, q, dx / d3, Math.abs(dy / d3) + 0.2, dz / d3, (1 - d3 / 1.8) * 1.6);
    }
    burst(g, [p.x, p.y, p.z], [0.8, 0.9, 0.45], 10);
  } else {
    for (let i = 0; i < 5; i++) {
      const a = g.rng.range(0, TAU);
      fx(g, p.x + Math.cos(a) * p.radius * 0.6, p.y + g.rng.range(-0.1, 0.1), p.z + Math.sin(a) * p.radius * 0.6, 0.07, i % 2 ? C.bubble : C.rainbow, 0.9, SHAPE.star, a);
    }
  }
}
function updateBubble(g, p, dt, fy, time) {
  p.age += dt;
  if (p.age >= p.life) { popBubble(g, p, time); return false; }
  // drift + gentle vertical bob
  const sway = Math.sin(time * 2.2 + p.bob) * 0.25;
  const sideX = -p.baseVz, sideZ = p.baseVx;
  const sl = Math.hypot(sideX, sideZ) || 1;
  p.x += (p.baseVx + (sideX / sl) * sway) * dt;
  p.y += (p.baseVy + 0.18 + Math.cos(time * 1.9 + p.bob) * 0.12) * dt;
  p.z += (p.baseVz + (sideZ / sl) * sway) * dt;
  p.rot = time * 1.2 + p.bob;

  // targets
  for (const t of g.planets) {
    const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
    const d3 = Math.hypot(dx, dy, dz) || 1;
    if (d3 < (t.boundR || t.radius || 0.22) + p.radius) {
      pushPlanet(g, t, dx / d3, Math.abs(dy / d3) * 0.5 + 0.2, dz / d3, p.push * 1.6);
      popBubble(g, p, time);
      return false;
    }
  }
  for (const s of g.ships) {
    const dx = s.x - p.x, dz = s.z - p.z; const d2 = Math.hypot(dx, dz) || 1;
    const dy = Math.abs(s.y - p.y);
    if (d2 < (s.boundR || 0.3) + p.radius && dy < 0.5) {
      pushShipAway(g, s, dx / d2, dz / d2, p.push * 0.8);
      popBubble(g, p, time);
      return false;
    }
  }
  if (p.y < fy + p.radius || p.y > ROOM_MAX_Y - p.radius || p.x < ROOM_X[0] + p.radius || p.x > ROOM_X[1] - p.radius || p.z < ROOM_Z[0] + p.radius || p.z > ROOM_Z[1] - p.radius) {
    popBubble(g, p, time);
    return false;
  }
  fx(g, p.x, p.y, p.z, p.radius * 1.9, p.color, 0.92, SHAPE.bubble, p.rot);
  return true;
}

// ---- sticky projectiles -----------------------------------------------------
function magnetPull(g, p, dt, time) {
  for (const q of g.planets) {
    const dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z;
    const d3 = Math.hypot(dx, dy, dz) || 1;
    if (d3 < 5.0 && d3 > 0.05) {
      const f = (1 - d3 / 5.0) * 1.7 * dt;
      q.vx = 0; q.vy = 0; q.vz = 0;
      q.x += (dx / d3) * f; q.y += (dy / d3) * f; q.z += (dz / d3) * f;
    }
  }
  for (const s of g.ships) {
    const dx = p.x - s.x, dz = p.z - s.z; const d2 = Math.hypot(dx, dz) || 1;
    if (d2 < 5.0) pushShipAway(g, s, dx / d2, dz / d2, (1 - d2 / 5.0) * 0.045);
  }
  for (let i = 0; i < 3; i++) {
    const a = time * 6 + i * 2.1 + p.seed;
    fx(g, p.x + Math.cos(a) * 0.35, p.y + Math.sin(a * 1.3) * 0.25, p.z + Math.sin(a) * 0.35, 0.07, [0.9, 0.25, 0.35], 0.8, SHAPE.star, a);
  }
}
function updateSticky(g, p, dt, fy, time) {
  p.age += dt;
  if (p.age >= p.life) return false;
  if (p.state === 'fly') {
    p.vy -= p.gravity * dt;
    const ax = p.x, ay = p.y, az = p.z;
    const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
    const hit = findHit(g, ax, ay, az, nx, ny, nz, p.radius);
    const floorHit = ny <= fy + p.radius + 0.01;
    if (hit || floorHit) {
      p.state = 'stuck';
      p.vx = p.vy = p.vz = 0;
      if (hit && (!floorHit || hit.t < 1)) {
        p.target = hit.obj; p.targetKind = hit.kind;
        p.x = hit.px; p.y = hit.py; p.z = hit.pz;
        p.ox = p.x - hit.obj.x; p.oy = p.y - hit.obj.y; p.oz = p.z - hit.obj.z;
        p.hitPoint = [p.x, p.y, p.z];
      } else {
        p.y = fy + p.radius;
        p.hitPoint = [p.x, p.y, p.z];
      }
      fx(g, p.x, p.y, p.z, 0.16, p.color, 0.9, SHAPE.glow);
      if (p.behavior === 'magnetbomb' && g.audio && typeof g.audio.ext === 'function') g.audio.ext('magnet', {}, [p.x, p.y, p.z]);
      return true;
    }
    p.x = nx; p.y = ny; p.z = nz;
    fx(g, p.x, p.y, p.z, p.radius * 1.25, p.color, 0.8, SHAPE.glow, p.seed + time * 3);
    return true;
  }
  // stuck
  if (p.target && p.behavior !== 'magnetbomb') {
    if (!targetAlive(g, p.target, p.targetKind)) return false;
    p.x = p.target.x + p.ox; p.y = p.target.y + p.oy; p.z = p.target.z + p.oz;
    if (p.targetKind === 'planet') p.y += Math.sin(time * (p.target.bobSpeed || 0.8) + (p.target.bobPhase || 0)) * (p.target.bobAmp || 0);
  }
  p.timer -= dt;
  const sw = p.behavior;
  if (sw === 'magnetbomb') {
    if (p.timer > 0.7) magnetPull(g, p, dt, time);
    if (p.timer <= 0) {
      explodeExt(g, [p.x, p.y, p.z], 2.4, 3, { color: [0.9, 0.25, 0.35], push: 2.4, particles: 28, size: 1.4 });
      fx(g, p.x, p.y, p.z, 0.5, C.white, 0.9, SHAPE.ring);
      return false;
    }
    fx(g, p.x, p.y, p.z, 0.18 + 0.06 * Math.sin(time * 12), [0.9, 0.25, 0.35], 0.85, SHAPE.ring, time * 2);
    return true;
  }
  if (sw === 'bubblegum') {
    if (p.timer <= 1.4) p.inflate = clamp01(1 - p.timer / 1.4);
    fx(g, p.x, p.y, p.z, p.radius * (1 + p.inflate * 4.2), [1.0, 0.55, 0.8], 0.55 + p.inflate * 0.35, SHAPE.bubble, time);
    if (p.timer <= 0) {
      const r = 1.0 + p.inflate * 0.9;
      for (const q of g.planets) {
        const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z; const d3 = Math.hypot(dx, dy, dz) || 1;
        if (d3 < 2.3 && q !== p.target) {
          pushPlanet(g, q, dx / d3, Math.abs(dy / d3) + 0.2, dz / d3, (1 - d3 / 2.3) * 1.8);
          q.extStuck = { age: 0, duration: 1.5, color: [1.0, 0.55, 0.8] };
        }
      }
      if (p.target && targetAlive(g, p.target, p.targetKind)) damageTarget(g, p.target, p.targetKind, 1, [p.x, p.y, p.z], norm3(p.x - p.ox, 0.2, p.z - p.oz));
      burst(g, [p.x, p.y, p.z], [1.0, 0.55, 0.8], 26);
      fx(g, p.x, p.y, p.z, 0.5, [1.0, 0.7, 0.86], 0.7, SHAPE.jelly);
      return false;
    }
    return true;
  }
  if (sw === 'marshmallow') {
    // first half: creamy white; then toast golden, pop into fluff and shove neighbours
    const toasted = p.timer <= 0.6;
    fx(g, p.x, p.y, p.z, p.radius * (toasted ? 1.7 : 1.35), toasted ? C.gold : [1.0, 0.93, 0.86], 0.9, SHAPE.puff, p.seed + time);
    if (p.timer <= 0) {
      for (const q of g.planets) {
        const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z; const d3 = Math.hypot(dx, dy, dz) || 1;
        if (d3 < 1.9) pushPlanet(g, q, dx / d3, Math.abs(dy / d3) + 0.25, dz / d3, (1 - d3 / 1.9) * 1.8);
      }
      if (p.target && targetAlive(g, p.target, p.targetKind)) damageTarget(g, p.target, p.targetKind, 1, [p.x, p.y, p.z], [0, 0.2, 0.1]);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        fx(g, p.x + Math.cos(a) * 0.25, p.y + Math.sin(a * 2) * 0.15, p.z + Math.sin(a) * 0.25, 0.14, i % 2 ? C.white : C.cream, 0.85, SHAPE.puff);
      }
      burst(g, [p.x, p.y, p.z], C.cream, 16);
      return false;
    }
    return true;
  }
  return p.timer > 0;
}

// ---- homing projectiles -----------------------------------------------------
function pickNewTarget(g, p, preferShips = false) {
  let best = null, bestD = Infinity;
  const consider = (obj, kind) => {
    const d = Math.hypot(obj.x - p.x, obj.y - p.y, obj.z - p.z) - (preferShips && kind === 'ship' ? 2 : 0);
    if (d < bestD) { bestD = d; best = { obj, kind }; }
  };
  for (const s of g.ships) consider(s, 'ship');
  for (const q of g.planets) consider(q, 'planet');
  return best;
}
function updateHoming(g, p, dt, fy, time) {
  p.age += dt; p.life -= dt;
  if (p.life <= 0) { fx(g, p.x, p.y, p.z, 0.16, p.color, 0.8, SHAPE.glow); return false; }
  // trail
  p.fxTimer = (p.fxTimer || 0) - dt;
  if (p.fxTimer <= 0) {
    p.fxTimer = 0.035;
    if (p.trailKind === 'bubble') fx(g, p.x, p.y, p.z, 0.07, C.bubble, 0.7, SHAPE.bubble, p.seed + time);
    else fx(g, p.x, p.y, p.z, 0.08, p.color, 0.75, SHAPE.puff);
  }
  if (p.state === 'return') {
    const dx = p.ox - p.x, dy = p.oy - p.y, dz = p.oz - p.z;
    const d3 = Math.hypot(dx, dy, dz) || 1;
    if (d3 < 0.55) {
      fx(g, p.x, p.y, p.z, 0.2, p.color, 0.9, SHAPE.ring);
      if (p.behavior === 'boomerangMissile') {
        if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('catch', {}, [p.x, p.y, p.z]);
        if (!p.relaunched && p.life > 1.2) {
          p.relaunched = true;
          const nt = pickNewTarget(g, p, false);
          p.state = 'outbound';
          p.target = nt ? nt.obj : null; p.targetKind = nt ? nt.kind : null;
          const tgt = nt ? [nt.obj.x, nt.obj.y, nt.obj.z] : [p.x, p.y + 1, p.z - 1];
          const dir = norm3(tgt[0] - p.x, tgt[1] - p.y, tgt[2] - p.z);
          p.vx = dir[0] * 4; p.vy = dir[1] * 4; p.vz = dir[2] * 4;
          return true;
        }
      }
      return false;
    }
    const speed = Math.min(p.maxSpeed, p.speed + p.accel * p.age);
    const dir = norm3(dx, dy, dz);
    const cf = Math.min(1, p.turn * 1.6 * dt);
    p.vx += (dir[0] * speed - p.vx) * cf; p.vy += (dir[1] * speed - p.vy) * cf; p.vz += (dir[2] * speed - p.vz) * cf;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    return true;
  }
  // outbound
  if (p.targetKind && !targetAlive(g, p.target, p.targetKind)) { p.target = null; p.targetKind = null; }
  if (!p.target) {
    const nt = pickNewTarget(g, p, p.behavior === 'torpedo');
    if (nt) { p.target = nt.obj; p.targetKind = nt.kind; }
  }
  if (p.target) {
    const tx = p.target.x, ty = p.target.y + (p.targetKind === 'planet' ? Math.sin(time * p.target.bobSpeed + p.target.bobPhase) * p.target.bobAmp : 0), tz = p.target.z;
    const dx = tx - p.x, dy = ty - p.y, dz = tz - p.z;
    const d3 = Math.hypot(dx, dy, dz) || 1;
    const speed = Math.min(p.maxSpeed, p.speed + (p.accel || 6) * p.age);
    const dir = norm3(dx, dy, dz);
    const cf = Math.min(1, p.turn * dt);
    p.vx += (dir[0] * speed - p.vx) * cf; p.vy += (dir[1] * speed - p.vy) * cf; p.vz += (dir[2] * speed - p.vz) * cf;
    // corkscrew for torpedoes
    if (p.behavior === 'torpedo') {
      const sp = Math.hypot(p.vx, p.vy, p.vz) || 1;
      const side = norm3(-p.vz, 0, p.vx);
      const w = Math.sin(time * 14 + p.seed) * 2.2 * dt;
      p.vx += side[0] * w; p.vz += side[2] * w;
    }
  }
  const ax = p.x, ay = p.y, az = p.z;
  const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
  const hit = findHit(g, ax, ay, az, nx, ny, nz, p.radius, (obj, kind) => !p.hitSet.has(obj));
  if (hit) {
    p.x = hit.px; p.y = hit.py; p.z = hit.pz;
    const point = [hit.px, hit.py, hit.pz];
    const dir = norm3(p.vx, p.vy, p.vz);
    if (p.behavior === 'boomerangMissile') {
      p.hitSet.add(hit.obj);
      damageTarget(g, hit.obj, hit.kind, 1, point, dir);
      fx(g, point[0], point[1], point[2], 0.25, p.color, 0.9, SHAPE.star);
      burst(g, point, p.color, 12);
      p.state = 'return'; p.returnAge = 0;
      p.vx = -p.vx * 0.4; p.vy = Math.abs(p.vy) * 0.3 + 0.8; p.vz = -p.vz * 0.4;
      return true;
    }
    if (p.behavior === 'torpedo') {
      explodeExt(g, point, 1.35, 1, { color: C.orange, push: 1.2, particles: 18 });
      return false;
    }
    damageTarget(g, hit.obj, hit.kind, 1, point, dir);
    fx(g, point[0], point[1], point[2], 0.2, p.color, 0.9, SHAPE.star);
    burst(g, point, p.color, 12);
    return false;
  }
  p.x = nx; p.y = ny; p.z = nz;
  if (p.y < fy + 0.05) { p.y = fy + 0.05; if (p.vy < 0) p.vy = -p.vy * 0.4; }
  if (p.x < ROOM_X[0] + 0.1 || p.x > ROOM_X[1] - 0.1) { p.vx = -p.vx; p.x = clamp(p.x, ROOM_X[0] + 0.1, ROOM_X[1] - 0.1); }
  if (p.z < ROOM_Z[0] + 0.1 || p.z > ROOM_Z[1] - 0.1) { p.vz = -p.vz; p.z = clamp(p.z, ROOM_Z[0] + 0.1, ROOM_Z[1] - 0.1); }
  fx(g, p.x, p.y, p.z, p.radius * 1.5, p.color, 0.95, p.style === 0 ? SHAPE.glow : SHAPE.star, time * 4 + p.seed);
  return true;
}

// ---- pattern projectiles ----------------------------------------------------
function patternHitSimple(g, p, t, kind, point, time) {
  if (p.hitSet.has(t)) return;
  p.hitSet.add(t);
  const dir = norm3(point[0] - p.ox, point[1] - p.oy, point[2] - p.oz);
  damageTarget(g, t, kind, p.damage ?? 1, point, dir);
  burst(g, point, p.color, 8);
  fx(g, point[0], point[1], point[2], 0.18, p.color2 || p.color, 0.9, SHAPE.star, p.seed + time * 3);
  if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('zap', {}, point);
}
function attachMoon(g, p, t) {
  const r = g.rng;
  t.extMoon = {
    type: p.moonType || 'Full', idx: p.moonIdx ?? 2, age: 0, duration: 3,
    baseX: t.x, baseY: t.y, baseZ: t.z, orbit: r.range(0.72, 0.95), speed: r.range(2.3, 3.1), angle: r.range(0, TAU), bob: r.range(0, TAU),
  };
  t.vx = 0; t.vy = 0; t.vz = 0;
  const pos = [t.x, t.y, t.z];
  fx(g, pos[0], pos[1], pos[2], t.radius * 2.2, [0.86, 0.88, 0.94], 0.9, SHAPE.glow);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    fx(g, pos[0] + Math.cos(a) * t.radius * 1.6, pos[1] + Math.sin(a * 2) * 0.2, pos[2] + Math.sin(a) * t.radius * 1.6, 0.09, [0.9, 0.92, 1.0], 0.85, SHAPE.star, a);
  }
  burst(g, pos, [0.86, 0.88, 0.94], 20);
}
function updateMoonProjectile(g, p, dt, fy, time) {
  p.age += dt; p.life -= dt; p.dist += p.speed * dt;
  p.x = p.ox + p.dx * p.dist; p.y = p.oy + p.dy * p.dist; p.z = p.oz + p.dz * p.dist;
  if (p.life <= 0) { fx(g, p.x, p.y, p.z, 0.4, p.color, 0.85, SHAPE.glow); return false; }
  const pulse = 1 + 0.07 * Math.sin(time * 10 + p.seed);
  const sz = p.radius * pulse;
  fx(g, p.x, p.y, p.z, sz, [0.9, 0.92, 1.0], 0.8, SHAPE.glow);
  if (p.moonType === 'Crescent') {
    fx(g, p.x, p.y, p.z, sz * 1.35, [0.97, 0.97, 1.0], 0.98, SHAPE.crescent, 0.1);
    fx(g, p.x, p.y, p.z, sz * 1.3, [0.86, 0.88, 1.0], 0.5, SHAPE.ring, p.seed);
  } else if (p.moonType === 'Half') {
    fx(g, p.x, p.y, p.z, sz * 0.92, [0.96, 0.96, 1.0], 0.97, SHAPE.square, 0.3);
    fx(g, p.x + 0.1 * sz, p.y, p.z, sz * 0.9, [0.1, 0.1, 0.22], 0.88, SHAPE.square, 0.3);
    fx(g, p.x, p.y, p.z, sz * 1.32, [0.86, 0.88, 1.0], 0.5, SHAPE.ring, p.seed);
  } else {
    fx(g, p.x, p.y, p.z, sz, [0.97, 0.97, 1.0], 0.98, SHAPE.glow);
    for (let i = 0; i < 3; i++) fx(g, p.x + Math.cos(i * 2.1 + p.seed) * sz * 0.35, p.y + Math.sin(i * 1.7) * sz * 0.3, p.z + Math.sin(i * 2.1 + p.seed) * sz * 0.2, sz * 0.22, [0.75, 0.78, 0.86], 0.8, SHAPE.glow);
    fx(g, p.x, p.y, p.z, sz * 1.35, [0.86, 0.88, 1.0], 0.5, SHAPE.ring, p.seed);
  }
  for (const t of g.planets) {
    const r = p.radius + (t.boundR || t.radius || 0.22);
    if (Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) < r) { attachMoon(g, p, t); return false; }
  }
  for (const s of g.ships) {
    if (Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) < p.radius + (s.boundR || 0.3) + 0.05) {
      damageTarget(g, s, 'ship', 3, [s.x, s.y, s.z], norm3(p.vx, p.vy, p.vz));
      burst(g, [p.x, p.y, p.z], [0.86, 0.88, 0.94], 22);
      return false;
    }
  }
  return true;
}
function updatePulsarProjectile(g, p, dt, fy, time) {
  p.age += dt; p.life -= dt; p.dist += p.speed * dt;
  const bx = p.ox + p.dx * p.dist, by = p.oy + p.dy * p.dist, bz = p.oz + p.dz * p.dist;
  p.x = bx; p.y = by; p.z = bz;
  if (p.life <= 0) { burst(g, [bx, by, bz], p.color, 14); return false; }
  const { rx, ry, rz, wx, wy, wz } = orbitalBasis([p.dx, p.dy, p.dz]);
  const ang = p.beamAngle + time * 4.2;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const b1 = norm3(rx * ca + wx * sa, ry * ca + wy * sa, rz * ca + wz * sa);
  const a = [bx - b1[0] * 1.6, by - b1[1] * 1.6, bz - b1[2] * 1.6];
  const b = [bx + b1[0] * 1.6, by + b1[1] * 1.6, bz + b1[2] * 1.6];
  beam(g, a, b, p.beamColor || p.color, 0.045, 0.06);
  const ang2 = ang + Math.PI / 2;
  const c2 = Math.cos(ang2), s2 = Math.sin(ang2);
  const b2 = norm3(rx * c2 + wx * s2, ry * c2 + wy * s2, rz * c2 + wz * s2);
  beam(g, [bx - b2[0] * 1.1, by - b2[1] * 1.1, bz - b2[2] * 1.1], [bx + b2[0] * 1.1, by + b2[1] * 1.1, bz + b2[2] * 1.1], p.color, 0.025, 0.05);
  fx(g, bx, by, bz, p.radius * (1.1 + 0.12 * Math.sin(time * 16)), p.color, 0.95, SHAPE.glow);
  fx(g, bx, by, bz, p.radius * 0.7, C.white, 0.95, SHAPE.glow);
  fx(g, bx, by, bz, 0.1, p.color, 0.9, SHAPE.star, time * 6);
  for (const t of g.planets) {
    if (Math.hypot(t.x - bx, t.y - by, t.z - bz) < p.radius + (t.boundR || t.radius || 0.22)) {
      // twin beacon beams vaporise the target
      damageTarget(g, t, 'planet', PLANET_FULL_HP, [bx, by, bz], norm3(p.vx, p.vy, p.vz));
      burst(g, [bx, by, bz], p.color, 26);
      burst(g, [t.x, t.y, t.z], p.beamColor || p.color, 18);
      return false;
    }
  }
  for (const s of g.ships) {
    if (Math.hypot(s.x - bx, s.y - by, s.z - bz) < p.radius + (s.boundR || 0.3) + 0.04) {
      damageTarget(g, s, 'ship', 3, [bx, by, bz], norm3(p.vx, p.vy, p.vz));
      burst(g, [bx, by, bz], p.color, 24);
      return false;
    }
  }
  return true;
}

function updateDisc(g, p, dt, fy, time) {
  p.age += dt;
  const sw = p.behavior;
  p.rot = time * 15;
  const speed = Math.max(p.speed, 6.8);
  const ax = p.x, ay = p.y, az = p.z;
  if (!p.returning) {
    p.dist += p.speed * dt;
    let nx = p.ox + p.dir[0] * p.dist, ny = p.oy + p.dir[1] * p.dist, nz = p.oz + p.dir[2] * p.dist;
    let bounced = false;
    if (nx < ROOM_X[0] + p.radius) { p.ox = ROOM_X[0] + p.radius; p.oy = ny; p.oz = nz; p.dir[0] = -p.dir[0]; p.dist = 0; bounced = true; }
    else if (nx > ROOM_X[1] - p.radius) { p.ox = ROOM_X[1] - p.radius; p.oy = ny; p.oz = nz; p.dir[0] = -p.dir[0]; p.dist = 0; bounced = true; }
    else if (nz < ROOM_Z[0] + p.radius) { p.oz = ROOM_Z[0] + p.radius; p.ox = nx; p.oy = ny; p.dir[2] = -p.dir[2]; p.dist = 0; bounced = true; }
    else if (nz > ROOM_Z[1] - p.radius) { p.oz = ROOM_Z[1] - p.radius; p.ox = nx; p.oy = ny; p.dir[2] = -p.dir[2]; p.dist = 0; bounced = true; }
    if (bounced) {
      if (p.bounces < 1) { p.bounces++; fx(g, p.ox, p.oy, p.oz, 0.2, p.color, 0.85, SHAPE.ring, time * 3); }
      else p.returning = true;
      nx = p.ox; ny = p.oy; nz = p.oz;
    }
    p.x = nx; p.y = ny; p.z = nz;
    if (ny < fy + p.radius) { p.y = ny = fy + p.radius; p.returning = true; }
    if (p.dist > (p.maxDist || 4.0)) p.returning = true;
  } else {
    const dx = p.ox - p.x, dy = p.oy - p.y, dz = p.oz - p.z;
    const d3 = Math.hypot(dx, dy, dz) || 1;
    if (d3 < 0.55) {
      if (sw === 'frisbee') refundAmmo(g, p);
      fx(g, p.x, p.y, p.z, 0.24, p.color, 0.9, SHAPE.ring, time * 4);
      if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('catch', {}, [p.x, p.y, p.z]);
      return false;
    }
    const nx = p.x + (dx / d3) * speed * dt, ny = p.y + (dy / d3) * speed * dt, nz = p.z + (dz / d3) * speed * dt;
    p.x = nx; p.y = ny; p.z = nz;
  }
  // hit targets along the segment travelled this frame
  if (!p.hitTimes) p.hitTimes = new Map();
  const maxHits = sw === 'chakram' ? 2 : 1;
  const testHit = (t, kind) => {
    const r = p.radius + targetRadius(t, kind);
    const s = segPoint(ax, ay, az, p.x, p.y, p.z, t.x, t.y, t.z);
    if (s.d2 > r * r) return;
    const n = (p.hitCounts.get(t) || 0);
    if (n >= maxHits) return;
    const last = p.hitTimes.get(t);
    if (last !== undefined && time - last < 0.35) return;
    p.hitTimes.set(t, time);
    p.hitCounts.set(t, n + 1);
    const dir = norm3(p.x - ax, p.y - ay, p.z - az);
    damageTarget(g, t, kind, 1, [s.px, s.py, s.pz], dir);
    burst(g, [s.px, s.py, s.pz], p.color, 10);
    fx(g, s.px, s.py, s.pz, 0.2, p.color2, 0.9, SHAPE.star, time * 5);
    if (sw === 'chakram') fx(g, s.px, s.py, s.pz, 0.26, C.fire, 0.8, SHAPE.ring, time * 8, 0.5);
  };
  for (const t of g.planets) testHit(t, 'planet');
  for (const s of g.ships) testHit(s, 'ship');
  if (p.age > p.life) return false;
  // visuals
  if (sw === 'chakram') {
    fx(g, p.x, p.y, p.z, p.radius * 1.9, C.fire, 0.85, SHAPE.glow, p.rot);
    fx(g, p.x, p.y, p.z, p.radius * 1.65, C.gold, 0.95, SHAPE.ring, p.rot, 0.55);
    fx(g, p.x, p.y, p.z, p.radius * 1.2, C.teal, 0.9, SHAPE.ring, -p.rot, 0.55);
    fx(g, p.x, p.y, p.z, 0.12, C.white, 0.85, SHAPE.star, p.rot * 0.5);
  } else {
    fx(g, p.x, p.y, p.z, p.radius * 1.75, p.color, 0.9, SHAPE.ring, p.rot, 0.42);
    fx(g, p.x + 0.04, p.y - 0.02, p.z, p.radius * 1.1, p.color2, 0.9, SHAPE.ring, -p.rot + 0.6, 0.42);
    fx(g, p.x, p.y, p.z, p.radius * 0.55, C.white, 0.7, SHAPE.glow);
  }
  return true;
}

function updateRope(g, p, dt, fy, time) {
  p.age += dt;
  if (!p.hitTimes) p.hitTimes = new Map();
  const t = p.target, kind = p.targetKind;
  const origin = p.origin;
  if (!p.travel) p.travel = 0;
  if (p.state === 'travel') {
    if (t && targetAlive(g, t, kind)) {
      const c = targetPos(t, kind);
      const dx = c[0] - p.x, dy = c[1] - p.y, dz = c[2] - p.z;
      const d3 = Math.hypot(dx, dy, dz) || 1;
      if (d3 < targetRadius(t, kind) + 0.3) {
        p.state = 'reel'; p.reelAge = 0; p.reelFrom = [t.x, t.y, t.z];
        if (kind === 'planet') { t.vx = 0; t.vy = 0; t.vz = 0; }
        fx(g, p.x, p.y, p.z, 0.24, p.color2, 0.9, SHAPE.ring, time * 4);
        if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('ropeCatch', {}, [p.x, p.y, p.z]);
      } else {
        const sp = Math.min(p.speed, d3 / Math.max(dt, 1e-4));
        p.x += (dx / d3) * sp * dt; p.y += (dy / d3) * sp * dt; p.z += (dz / d3) * sp * dt;
      }
    } else {
      p.travel += p.speed * dt;
      p.x = p.ox + p.dx * p.travel; p.y = p.oy + p.dy * p.travel; p.z = p.oz + p.dz * p.travel;
      if (p.travel > 2.4) p.state = 'return';
    }
    if (p.age > p.life) return false;
    drawRope(g, p, time);
    return true;
  }
  if (p.state === 'return') {
    const dx = p.ox - p.x, dy = p.oy - p.y, dz = p.oz - p.z;
    const d3 = Math.hypot(dx, dy, dz) || 1;
    if (d3 < 0.4) return false;
    const sp = Math.min(p.speed, d3 / Math.max(dt, 1e-4));
    p.x += (dx / d3) * sp * dt; p.y += (dy / d3) * sp * dt; p.z += (dz / d3) * sp * dt;
    drawRope(g, p, time);
    return true;
  }
  if (!t || !targetAlive(g, t, kind)) return false;
  const pivot = [origin[0], origin[1] + 0.45, origin[2]];
  if (p.state === 'reel') {
    p.reelAge += dt;
    const k = smooth(clamp01(p.reelAge / 0.45));
    t.x = p.reelFrom[0] + (pivot[0] - p.reelFrom[0]) * k;
    t.y = p.reelFrom[1] + (pivot[1] + 0.4 - p.reelFrom[1]) * k;
    t.z = p.reelFrom[2] + (pivot[2] - p.reelFrom[2]) * k;
    if (kind === 'planet') { t.vx = 0; t.vy = 0; t.vz = 0; }
    p.x = t.x; p.y = t.y; p.z = t.z;
    drawRope(g, p, time);
    if (k >= 1) { p.state = 'swing'; p.swingAge = 0; }
    return true;
  }
  if (p.state === 'swing') {
    p.swingAge += dt;
    const total = p.swingTime;
    const ang = p.angle + (p.swingAge / total) * TAU;
    const R = p.orbitRadius;
    const tx = pivot[0] + Math.cos(ang) * R;
    const tz = pivot[2] + Math.sin(ang) * R;
    const ty = pivot[1] + 0.45 + 0.22 * Math.sin((p.swingAge / total) * TAU * 2);
    if (kind === 'planet') { t.vx = 0; t.vy = 0; t.vz = 0; }
    t.x = tx; t.y = ty; t.z = tz; p.x = tx; p.y = ty; p.z = tz;
    const tr = targetRadius(t, kind);
    for (const q of g.planets) {
      if (q === t) continue;
      const dx = q.x - tx, dz = q.z - tz;
      const d2 = Math.hypot(dx, dz) || 1;
      if (d2 < tr + q.radius + 0.4 && canHit(p, q, 0.45, time)) {
        pushPlanet(g, q, dx / d2, 0.3, dz / d2, 1.9);
        if (p.ropeKind === 'lasso') damageTarget(g, q, 'planet', 1, [q.x, q.y, q.z], norm3(dx, 0.2, dz));
        fx(g, q.x, q.y, q.z, 0.2, p.color2, 0.8, SHAPE.star, time * 6);
      }
    }
    for (const s of g.ships) {
      const dx = s.x - tx, dz = s.z - tz;
      const d2 = Math.hypot(dx, dz) || 1;
      if (d2 < tr + (s.boundR || 0.3) + 0.35) pushShipAway(g, s, dx / d2, dz / d2, 0.4);
    }
    for (let i = 1; i <= 5; i++) {
      const a2 = ang - i * 0.22;
      fx(g, pivot[0] + Math.cos(a2) * R, ty, pivot[2] + Math.sin(a2) * R, 0.09, p.color2, 0.58 - i * 0.09, SHAPE.glow);
    }
    if (p.ropeKind === 'lasso' && canHit(p, t, 0.6, time)) {
      damageTarget(g, t, kind, 1, [tx, ty, tz], norm3(-Math.sin(ang), 0.2, Math.cos(ang)));
    }
    drawRope(g, p, time);
    if (p.swingAge >= total) {
      const tx2 = -Math.sin(ang), tz2 = Math.cos(ang);
      if (p.ropeKind === 'lasso') {
        if (kind === 'planet') pushPlanet(g, t, tx2, 0.3, tz2, 4.8);
        else pushShipAway(g, t, tx2, tz2, 1.4);
        fx(g, tx, ty, tz, 0.36, p.color, 0.9, SHAPE.star);
        burst(g, [tx, ty, tz], p.color, 14);
        if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('fling', {}, [tx, ty, tz]);
      } else {
        if (kind === 'planet') { t.vx = (pivot[0] - tx) * 2.4; t.vy = 0.5; t.vz = (pivot[2] - tz) * 2.4; }
        fx(g, tx, ty, tz, 0.24, p.color2, 0.85, SHAPE.ring);
      }
      return false;
    }
    return true;
  }
  return false;
}
function drawRope(g, p, time) {
  const o = p.origin;
  const a = [o[0], o[1] + 0.3, o[2]];
  const b = [p.x, p.y, p.z];
  beam(g, a, b, p.color, 0.022, 0.06);
  // dotted twist along the rope
  for (let i = 1; i <= 6; i++) {
    const k = i / 7;
    const w = Math.sin(k * 14 + time * 12) * 0.035;
    fx(g, a[0] + (b[0] - a[0]) * k + w, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, 0.035, p.color2, 0.8, SHAPE.glow);
  }
  if (p.ropeKind === 'yoyo') {
    fx(g, b[0], b[1], b[2], p.radius * 1.7, p.color, 0.95, SHAPE.ring, time * 14, 0.65);
    fx(g, b[0], b[1], b[2], p.radius * 1.15, p.color2, 0.9, SHAPE.glow);
  } else {
    fx(g, b[0], b[1], b[2], p.radius * 1.75, p.color, 0.95, SHAPE.ring, time * 10, 0.45);
    fx(g, b[0], b[1], b[2], p.radius * 1.2, p.color2, 0.85, SHAPE.ring, -time * 10, 0.45);
  }
}

function updatePattern(g, p, dt, fy, time) {
  if (p.mode === 'disc') return updateDisc(g, p, dt, fy, time);
  if (p.mode === 'rope') return updateRope(g, p, dt, fy, time);
  if (p.mode === 'moon') return updateMoonProjectile(g, p, dt, fy, time);
  if (p.mode === 'pulsar') return updatePulsarProjectile(g, p, dt, fy, time);
  p.age += dt; p.life -= dt;
  p.dist += p.speed * dt;
  if (p.life <= 0) {
    if (p.mode === 'zigzag') burst(g, [p.x, p.y, p.z], p.color, 10);
    return false;
  }
  const { rx, ry, rz, wx, wy, wz } = orbitalBasis([p.dx, p.dy, p.dz]);
  const bx = p.ox + p.dx * p.dist, by = p.oy + p.dy * p.dist, bz = p.oz + p.dz * p.dist;
  const samples = [];
  if (p.mode === 'helix') {
    const ph = p.dist * 5.2;
    const r = 0.22;
    for (let i = 0; i < 2; i++) {
      const a = ph + i * Math.PI;
      const ox = (rx * Math.cos(a) + wx * Math.sin(a)) * r;
      const oy = (ry * Math.cos(a) + wy * Math.sin(a)) * r;
      const oz = (rz * Math.cos(a) + wz * Math.sin(a)) * r;
      samples.push({ x: bx + ox, y: by + oy, z: bz + oz, color: i === 0 ? p.color : p.color2, size: p.radius * 1.15 });
    }
    // mid-strand dots
    for (let i = 0; i < 4; i++) {
      const d2 = p.dist - i * 0.06;
      const ph2 = d2 * 5.2;
      const a = i % 2 === 0 ? ph2 : ph2 + Math.PI;
      const ox = (rx * Math.cos(a) + wx * Math.sin(a)) * r, oy = (ry * Math.cos(a) + wy * Math.sin(a)) * r, oz = (rz * Math.cos(a) + wz * Math.sin(a)) * r;
      fx(g, p.ox + p.dx * d2 + ox, p.oy + p.dy * d2 + oy, p.oz + p.dz * d2 + oz, p.radius * 0.6, i % 2 ? p.color : p.color2, 0.55 - i * 0.1, SHAPE.glow);
    }
  } else if (p.mode === 'orbit') {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + p.age * 7;
      const ox = (rx * Math.cos(a) + wx * Math.sin(a)) * 0.26;
      const oy = (ry * Math.cos(a) + wy * Math.sin(a)) * 0.26;
      const oz = (rz * Math.cos(a) + wz * Math.sin(a)) * 0.26;
      samples.push({ x: bx + ox, y: by + oy, z: bz + oz, color: i % 2 ? p.color : p.color2, size: p.radius });
    }
    fx(g, bx, by, bz, 0.14, p.color2, 0.7, SHAPE.ring, p.age * 6, 0.6);
  } else if (p.mode === 'zigzag') {
    const wave = (Math.floor((p.dist * 5) / Math.PI) % 2 === 0 ? 1 : -1) * 0.24;
    const ox = wx * wave, oy = wy * wave, oz = wz * wave;
    samples.push({ x: bx + ox, y: by + oy, z: bz + oz, color: p.color, size: p.radius * 1.2 });
    p.stampTimer = (p.stampTimer ?? 0) - dt;
    if (p.stampTimer <= 0) {
      p.stampTimer = 0.07;
      fx(g, bx, by, bz, 0.13, p.color2, 0.8, SHAPE.square, p.dist * 2, 0.8);
      fx(g, bx, by, bz, 0.1, p.color, 0.75, SHAPE.star, p.dist * 3);
    }
  } else if (p.mode === 'coilspring') {
    const ph = p.dist * 8;
    const ox = (rx * Math.cos(ph) + wx * Math.sin(ph)) * 0.24;
    const oy = (ry * Math.cos(ph) + wy * Math.sin(ph)) * 0.24;
    const oz = (rz * Math.cos(ph) + wz * Math.sin(ph)) * 0.24;
    samples.push({ x: bx + ox, y: by + oy, z: bz + oz, color: p.color, size: p.radius });
    fx(g, bx, by, bz, 0.11, p.color2, 0.55, SHAPE.ring, ph, 0.5);
    p.ringTimer = (p.ringTimer ?? 0) - dt;
    if (p.ringTimer <= 0) {
      p.ringTimer = 0.14;
      g.ext.rings.push({ x: bx, y: by, z: bz, age: 0, duration: 0.55, color: C.orange, r0: 0.2, r1: 0.26 });
    }
  } else if (p.mode === 'net') {
    const half = 0.36 + Math.max(0, p.dist - 0.3) * 0.22;
    const corners = [
      [bx + (rx + wx) * half, by + (ry + wy) * half, bz + (rz + wz) * half],
      [bx + (-rx + wx) * half, by + (-ry + wy) * half, bz + (-rz + wz) * half],
      [bx + (-rx - wx) * half, by + (-ry - wy) * half, bz + (-rz - wz) * half],
      [bx + (rx - wx) * half, by + (ry - wy) * half, bz + (rz - wz) * half],
    ];
    for (let i = 0; i < 4; i++) {
      const a = corners[i], b = corners[(i + 1) % 4];
      beam(g, a, b, i % 2 ? p.color2 : p.color, 0.022, 0.06);
      fx(g, a[0], a[1], a[2], 0.13, p.color, 0.9, SHAPE.star, time * 8 + i);
      for (let k = 1; k < 4; k++) {
        const t = k / 4;
        fx(g, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 0.05, p.color2, 0.7, SHAPE.glow);
      }
    }
    p.x = bx; p.y = by; p.z = bz;
    for (const t of g.planets) {
      if (p.hitSet.has(t)) continue;
      const ax2 = (t.x - bx) * rx + (t.y - by) * ry + (t.z - bz) * rz;
      const ay2 = (t.x - bx) * wx + (t.y - by) * wy + (t.z - bz) * wz;
      const along = (t.x - bx) * p.dx + (t.y - by) * p.dy + (t.z - bz) * p.dz;
      const rr = (t.boundR || t.radius || 0.22);
      if (Math.abs(ax2) < half + rr && Math.abs(ay2) < half + rr && Math.abs(along) < half * 0.6 + rr) {
        p.hitSet.add(t);
        damageTarget(g, t, 'planet', 1, [t.x, t.y, t.z], norm3(p.dx, 0.25, p.dz));
        pushPlanet(g, t, p.dx, 0.25, p.dz, 1.8);
        burst(g, [t.x, t.y, t.z], p.color, 10);
      }
    }
    for (const s of g.ships) {
      if (p.hitSet.has(s)) continue;
      const ax2 = (s.x - bx) * rx + (s.y - by) * ry + (s.z - bz) * rz;
      const ay2 = (s.x - bx) * wx + (s.y - by) * wy + (s.z - bz) * wz;
      const rr = s.boundR || 0.3;
      if (Math.abs(ax2) < half + rr && Math.abs(ay2) < half + rr) {
        p.hitSet.add(s);
        damageTarget(g, s, 'ship', 1, [s.x, s.y, s.z], norm3(p.dx, 0.2, p.dz));
        burst(g, [s.x, s.y, s.z], p.color, 10);
      }
    }
    return true;
  } else if (p.mode === 'chopstick') {
    const gap = 0.16 * (1 - smooth(p.age / 0.42));
    const offs = [gap, -gap];
    for (let i = 0; i < 2; i++) {
      const s = offs[i];
      samples.push({ x: bx + rx * 0 + (i === 0 ? wx : -wx) * s, y: by + (i === 0 ? wy : -wy) * s, z: bz + (i === 0 ? wz : -wz) * s, color: i === 0 ? p.color : p.color2, size: p.radius });
    }
  }
  // draw + hit-test non-net samples
  for (const s of samples) {
    const ex = p.dx * (p.radius * 2.2);
    fx(g, s.x, s.y, s.z, s.size * 1.15, s.color, 0.95, p.style === 2 ? SHAPE.glow : SHAPE.star, p.seed + time * 5);
    if (p.mode === 'chopstick') fx(g, s.x + (p.dx * 0.1), s.y + (p.dy * 0.1), s.z + (p.dz * 0.1), s.size * 0.8, p.color2, 0.55, SHAPE.glow);
    let hit = null;
    for (const t of g.planets) {
      if (Math.hypot(t.x - s.x, t.y - s.y, t.z - s.z) < s.size + (t.boundR || t.radius || 0.22)) { hit = { obj: t, kind: 'planet' }; break; }
    }
    if (!hit) {
      for (const sh of g.ships) {
        if (Math.hypot(sh.x - s.x, sh.y - s.y, sh.z - s.z) < s.size + (sh.boundR || 0.3)) { hit = { obj: sh, kind: 'ship' }; break; }
      }
    }
    if (hit) {
      if (p.mode === 'chopstick') {
        damageTarget(g, hit.obj, hit.kind, 1, [s.x, s.y, s.z], norm3(p.dx, p.dy, p.dz));
        if (hit.kind === 'planet') pushPlanet(g, hit.obj, p.dx, Math.abs(p.dy) + 0.35, p.dz, 2.6);
        else pushShipAway(g, hit.obj, p.dx, p.dz, 0.7);
        burst(g, [s.x, s.y, s.z], p.color2, 12);
        fx(g, s.x, s.y, s.z, 0.24, p.color2, 0.95, SHAPE.star, time * 6);
        if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('clack', {}, [s.x, s.y, s.z]);
        return false;
      }
      patternHitSimple(g, p, hit.obj, hit.kind, [s.x, s.y, s.z], time);
    }
  }
  return true;
}

// ============================================================ visuals =======
function hash01(i, salt = 0) {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
function drawWeatherItems(g, w, fy, time) {
  if (w.kind === 'hailstorm') {
    for (let i = 0; i < 8; i++) {
      const x = -2.5 + i * 0.72 + Math.sin(time * 0.4 + i) * 0.2;
      const z = -2.9 + (i % 3) * 1.5 + Math.cos(time * 0.3 + i * 1.7) * 0.3;
      fx(g, x, fy + 2.72 + Math.sin(time * 0.7 + i) * 0.05, z, 0.6, [0.26, 0.28, 0.36], 0.55, SHAPE.puff, i);
      fx(g, x + 0.25, fy + 2.62, z + 0.1, 0.42, [0.32, 0.34, 0.42], 0.5, SHAPE.puff, i * 1.3);
      if (i % 3 === 0) fx(g, x, fy + 2.55, z, 0.35, [0.7, 0.8, 1.0], 0.12 + 0.08 * Math.sin(time * 3 + i), SHAPE.glow);
    }
    for (const it of w.items) {
      fx(g, it.x, it.y, it.z, it.r * 2.0, it.color, 0.92, SHAPE.glow);
      fx(g, it.x, it.y, it.z, it.r * 1.5, C.white, 0.85, SHAPE.ring, it.age * 6 + it.x, 0.8);
    }
  } else if (w.kind === 'frograin') {
    // Every Frog Rain frog is a real 3D EXTANIMAL frog mesh drawn by
    // src/ext_render.js; the croak ripple rings are emitted in updateWeather.
  } else if (w.kind === 'candyrain') {
    for (const it of w.items) {
      if (it.lolli) {
        fx(g, it.x, it.y, it.z, it.r * 2.0, it.color, 0.95, SHAPE.spiral, it.rot);
        fx(g, it.x, it.y, it.z, it.r * 1.1, C.white, 0.5, SHAPE.glow, it.rot);
        fx(g, it.x, it.y - it.r * 1.8, it.z, it.r * 0.3, C.white, 0.9, SHAPE.square, it.rot, 3.4);
      } else {
        fx(g, it.x, it.y, it.z, it.r * 2.1, it.color, 0.95, SHAPE.glow, it.rot, 1.35);
        fx(g, it.x, it.y + it.r * 0.2, it.z, it.r * 1.1, C.white, 0.5, SHAPE.glow, it.rot, 0.6);
      }
    }
  } else if (w.kind === 'bubblebreeze') {
    for (const it of w.items) {
      fx(g, it.x, it.y, it.z, it.r * 2.1, it.color, 0.9, SHAPE.bubble, time + it.bob);
      fx(g, it.x, it.y, it.z, it.r * 2.3, C.rainbow, 0.4, SHAPE.ring, -time + it.bob, 0.9);
    }
  } else if (w.kind === 'kitestorm') {
    for (const it of w.items) {
      const wob = Math.sin(time * 6 + it.phase) * 0.25;
      // diamond kite sail with a gem-facet shader + cross spar + ribbon tail
      fx(g, it.x, it.y + 0.02, it.z, it.r * 2.1, it.color, 0.94, SHAPE.diamond, wob);
      fx(g, it.x, it.y + 0.02, it.z, it.r * 1.6, C.white, 0.72, SHAPE.square, 0.8 + wob, 0.16);
      const bx = it.x - Math.sign(it.vx) * it.r * 1.6, bz = it.z + Math.sin(time * 5 + it.phase) * 0.12;
      for (let k = 0; k < 6; k++) {
        fx(g, bx - Math.sign(it.vx) * k * 0.14, it.y - 0.12 - k * 0.05 + Math.sin(time * 8 + it.phase - k * 0.9) * 0.06, bz + Math.cos(time * 7 + k) * 0.06, 0.06 - k * 0.005, k % 2 ? C.gold : it.color, 0.85 - k * 0.1, SHAPE.glow);
      }
    }
  } else if (w.kind === 'snowglobe') {
    const seed = w.seed;
    // swirling snow inside the globe volume
    for (let i = 0; i < 150; i++) {
      const base = hash01(i, seed);
      const h1 = hash01(i, seed + 1), h2 = hash01(i, seed + 2), h3 = hash01(i, seed + 3);
      const ang = h1 * TAU + time * (0.25 + h2 * 0.5);
      const rad = 0.5 + h3 * 2.0;
      const x = Math.cos(ang) * rad * 1.15;
      const z = -0.75 + Math.sin(ang) * rad;
      const y = fy + 0.35 + ((base + time * (0.06 + h2 * 0.1)) % 1) * 2.4;
      fx(g, x, y, z, 0.035 + h3 * 0.05, i % 3 === 0 ? C.white : [0.82, 0.92, 1.0], 0.78, i % 4 === 0 ? SHAPE.snowflake : (i % 7 === 0 ? SHAPE.star : SHAPE.glow), ang);
    }
    // tiny orbiting houses and trees
    for (let i = 0; i < 6; i++) {
      const a = time * 0.28 + i * (TAU / 6) + seed;
      const rr = 1.75 + (i % 2) * 0.2;
      const x = Math.cos(a) * rr, z = -0.6 + Math.sin(a) * rr;
      const y = fy + 1.25 + Math.sin(a * 2 + i) * 0.35;
      const wall = i % 2 ? [0.95, 0.9, 0.82] : [0.8, 0.86, 0.95];
      fx(g, x, y, z, 0.16, wall, 0.95, SHAPE.square, 0, 1.0);
      fx(g, x, y + 0.15, z, 0.17, i % 2 ? [0.75, 0.25, 0.2] : [0.25, 0.45, 0.7], 0.95, SHAPE.tri, 0);
      fx(g, x, y - 0.03, z + 0.02, 0.05, C.gold, 0.95, SHAPE.square, 0, 1.0);
      fx(g, x, y, z, 0.28, C.white, 0.22, SHAPE.glow);
    }
    for (let i = 0; i < 7; i++) {
      const a = -time * 0.25 + i * (TAU / 7) + seed * 0.7;
      const rr = 1.45 + (i % 3) * 0.25;
      const x = Math.cos(a) * rr, z = -0.9 + Math.sin(a) * rr;
      const y = fy + 1.1 + Math.cos(a * 2 + i) * 0.4;
      fx(g, x, y - 0.1, z, 0.06, C.wood, 0.9, SHAPE.square, 0, 1.8);
      fx(g, x, y + 0.06, z, 0.16, [0.25, 0.62, 0.36], 0.92, SHAPE.tri, 0);
      fx(g, x, y + 0.02, z, 0.14, C.white, 0.5, SHAPE.puff, i);
    }
    fx(g, 0, fy + 1.5, -0.75, 2.6, [0.6, 0.8, 1.0], 0.08, SHAPE.glow);
  }
}
// Gumball Shower gumballs (EXTOBJ) and Lucky Cat Shower figurines (EXTANIMAL)
// are all real 3D meshes drawn by src/ext_render.js — no shower sprites here.
function buildProjectileAndWeatherVis(g, ext, fy, time) {
  const prevWeapon = ext.fxWeapon;
  for (const p of ext.projectiles) {
    ext.fxWeapon = p.key;
    if (p.mode === 'ball') {
      if (p.stuck) continue;
      const r = p.radius;
      // Real 3D objects / animals (EXTOBJ + EXTANIMAL programs in
      // src/ext_render.js): bowling ball, coconut + cracked coconut halves,
      // beach ball, gumballs, pumpkin, asteroids / shards and the Slippery Eel
      // no longer draw any 2D body sprites.
      if (p.behavior === 'eel' || p.behavior === 'bowling' || p.behavior === 'coconut' || p.behavior === 'coconutHalf' ||
          p.behavior === 'beachball' || p.behavior === 'gumball' || p.behavior === 'pumpkin' ||
          p.behavior === 'asteroid' || p.behavior === 'asteroidShard') continue;
      fx(g, p.x, p.y, p.z, r * 1.9, p.color, 0.95, SHAPE.glow, p.rot);
      if (p.style === 1) {
        fx(g, p.x, p.y, p.z, r * 1.8, C.white, 0.5, SHAPE.ring, p.rot, 0.85);
        fx(g, p.x, p.y, p.z, r * 1.3, [1, 1, 1], 0.35, SHAPE.glow);
      } else if (p.behavior === 'hotpotato') {
        fx(g, p.x, p.y, p.z, r * 1.3, C.mustard, 0.8, SHAPE.star, p.rot * 0.5);
        fx(g, p.x + r * 0.5, p.y + r * 0.5, p.z, r * 0.35, C.white, 0.65, SHAPE.glow);
      } else if (p.behavior === 'champagne' || p.behavior === 'fizzysoda') {
        fx(g, p.x, p.y, p.z, r * 1.2, C.gold, 0.8, SHAPE.square, p.rot, 1.7);
        fx(g, p.x + Math.sin(p.rot) * r * 0.8, p.y + r * 0.9, p.z, r * 0.5, C.cream, 0.9, SHAPE.glow);
      } else if (p.behavior === 'lavabomb') {
        fx(g, p.x, p.y, p.z, r * 2.3, C.fire, 0.9, SHAPE.glow, p.rot);
        fx(g, p.x, p.y, p.z, r * 1.7, C.yellow, 0.95, SHAPE.star, p.rot * 2);
        fx(g, p.x - p.vx * 0.02, p.y - p.vy * 0.02 - 0.05, p.z - p.vz * 0.02, r * 1.2, [0.25, 0.2, 0.18], 0.85, SHAPE.puff);
      } else if (p.behavior === 'seed' || p.behavior === 'cork' || p.behavior === 'cap' || p.behavior === 'rockshard') {
        fx(g, p.x, p.y, p.z, r * 1.8, p.color, 0.92, SHAPE.glow, p.rot);
      }
    } else if (p.mode === 'linear') {
      if (p.behavior === 'smokering' || p.behavior === 'balllightning') continue;
      const r = p.radius;
      if (p.behavior === 'quill' || p.behavior === 'quillShard') {
        fx(g, p.x + p.vx * 0.004, p.y + p.vy * 0.004, p.z + p.vz * 0.004, r * 3.4, C.white, 0.95, SHAPE.tri, Math.atan2(p.vz, p.vx) + Math.PI / 2, 0.4);
      }
      fx(g, p.x, p.y, p.z, r * (p.behavior === 'meteorfist' ? 2.6 : 1.7), p.color, 0.95, p.style === 2 || p.behavior === 'meteor' || p.behavior === 'meteorfist' ? SHAPE.glow : SHAPE.puff, p.seed + time * 3);
      if (p.style === 2 || p.behavior === 'laser' || p.behavior === 'ricochet') fx(g, p.x, p.y, p.z, r * 0.9, C.white, 0.8, SHAPE.glow);
      if (p.behavior === 'meteorfist') {
        fx(g, p.x, p.y, p.z, r * 2.3, C.fire, 0.85, SHAPE.flame, p.seed + time * 8);
        fx(g, p.x - p.dx * 0.12, p.y - p.dy * 0.12, p.z - p.dz * 0.12, r * 1.2, [0.5, 0.32, 0.22], 0.9, SHAPE.puff);
      }
      if (p.behavior === 'meteor') fx(g, p.x - p.dx * 0.15, p.y - p.dy * 0.15, p.z - p.dz * 0.15, r * 1.7, C.orange, 0.7, SHAPE.flame, p.seed + time * 4);
      if (p.behavior === 'soap') fx(g, p.x, p.y, p.z, r * 2.2, p.look === 'frost' ? C.ice : C.rainbow, 0.75, SHAPE.bubble, time * 2 + p.seed);
    }
  }
  ext.fxWeapon = prevWeapon;
  if (ext.weather) drawWeatherItems(g, ext.weather, fy, time);
}

// ============================================================ frame update ===
export function updateExtended(g, dt, realDt, ctx) {
  const ext = g.ext;
  if (!ext) return;
  if (!Array.isArray(ext.vis)) ext.vis = [];
  const vis = ext.vis;
  const fy = Number.isFinite(g.floorY) ? g.floorY : (ctx && Number.isFinite(ctx.floorY) ? ctx.floorY : 0);
  if (!(dt > 1e-7)) {
    // paused (Pause Button): simulate nothing and leave the previous frame's
    // sprite list untouched, so every visual (world effects, companions,
    // weather, projectiles...) simply stays frozen on screen instead of being
    // discarded until the pause ends.
    return;
  }
  // Recycle the previous frame's sprite records into the pool and clear the
  // list in place (same array identity, so the renderer's XR sprite cache can
  // skip rebuilding the vertex data for the second eye).
  if (vis.length > 0) {
    let pool = ext._visPool;
    if (!pool) pool = ext._visPool = [];
    for (let i = 0; i < vis.length; i++) pool.push(vis[i]);
    vis.length = 0;
  }
  ext.simTime = (ext.simTime || 0) + dt;
  const t = ext.simTime;
  for (let i = ext.timers.length - 1; i >= 0; i--) {
    const tm = ext.timers[i];
    tm.age += dt;
    if (tm.age >= tm.delay) { ext.timers.splice(i, 1); runTimer(g, tm); }
  }
  for (const p of g.planets) p._extTime = t;
  updateProjectiles(g, dt, fy, t);
  updateWorld(g, ext, dt, fy, t, ctx || {});
  buildProjectileAndWeatherVis(g, ext, fy, t);
  ext.visVersion = (ext.visVersion || 0) + 1;
}

