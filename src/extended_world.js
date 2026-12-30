// Extended arsenal world simulation: room-scale effects (weather, makeovers,
// filters, trees, volcano, meteor strike, wormholes, conga/descent/bungee/
// breakdance/talent show...), target-bound effects (moon wrecking ball, jelly,
// bubble, sulking, static cling, wobble top, tornado tot...) and companions /
// actors (Noodles the goose, Purrcy the cat, Kaiju, Samurai). Also builds the
// per-frame billboard sprite list consumed by src/ext_render.js.

import {
  SHAPE, C, TAU, ROOM_X, ROOM_Z, ROOM_MAX_Y,
  clamp, clamp01, smooth, fx, beam, burst, ringFx, explodeExt, damageTarget, pushPlanet, pushShipAway,
  targetAlive, targetRadius, spawnBall, spawnLinear, spawnExtraPowerupAt, orbitalBasis, jitterDir,
  slotMachinePayout,
} from './extended.js';
import { SLOT_MACHINE } from './slot_machine.js';

const PLANET_FULL_HP = 3;

function norm3(x, y, z) { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }
function pickColor(seed, palette) { return palette[Math.floor(((seed * 9301 + 49297) % 233280) / 233280 * palette.length) % palette.length]; }
function pinShip(s, x, y, z) {
  s.startX = x - s.dx * s.travelled;
  s.startY = y - s.dy * s.travelled;
  s.startZ = z - s.dz * s.travelled;
  s.x = x; s.y = y; s.z = z;
}
function moveComp(comp, tx, tz, speed, dt) {
  const dx = tx - comp.x, dz = tz - comp.z;
  const d = Math.hypot(dx, dz) || 0.0001;
  if (d > 0.04) {
    const step = Math.min(d, speed * dt);
    comp.x = clamp(comp.x + (dx / d) * step, ROOM_X[0] + 0.2, ROOM_X[1] - 0.2);
    comp.z = clamp(comp.z + (dz / d) * step, ROOM_Z[0] + 0.2, ROOM_Z[1] - 0.2);
    comp.yaw = Math.atan2(dx, dz);
    comp.step += step * 5;
  }
  return d;
}

// ============================================================ target effects ==
function updateMoonBall(g, t, dt, time) {
  const m = t.extMoon, R = t.radius || 0.22;
  m.age += dt;
  t.vx = 0; t.vy = 0; t.vz = 0;
  if (m.age >= m.duration) {
    t.x = m.baseX; t.y = m.baseY; t.z = m.baseZ;
    delete t.extMoon;
    fx(g, t.x, t.y, t.z, R * 2.2, [0.9, 0.92, 1.0], 0.8, SHAPE.ring, time * 2);
    burst(g, [t.x, t.y, t.z], [0.86, 0.88, 0.94], 14);
    return;
  }
  m.angle += m.speed * dt;
  const r = m.orbit;
  t.x = clamp(m.baseX + Math.cos(m.angle) * r, ROOM_X[0] + R, ROOM_X[1] - R);
  t.z = clamp(m.baseZ + Math.sin(m.angle) * r, ROOM_Z[0] + R, ROOM_Z[1] - R);
  t.y = m.baseY + Math.sin(m.angle * 2 + m.bob) * 0.16;
  t.spin += dt * 5;
  for (const q of g.planets) {
    if (q === t) continue;
    const dx = q.x - t.x, dy = q.y - t.y, dz = q.z - t.z;
    const d3 = Math.hypot(dx, dy, dz) || 1;
    if (d3 < R + q.radius + 0.14) {
      pushPlanet(g, q, dx / d3, Math.abs(dy / d3) + 0.25, dz / d3, 2.3);
      if (q._moonHitAt === undefined || time - q._moonHitAt > 0.45) {
        q._moonHitAt = time;
        damageTarget(g, q, 'planet', 1, [q.x, q.y, q.z], norm3(dx, 0.2, dz));
      }
      burst(g, [q.x, q.y, q.z], C.ice, 8);
    }
  }
  for (const s of g.ships) {
    if (Math.hypot(s.x - t.x, s.y - t.y, s.z - t.z) < R + (s.boundR || 0.3)) {
      damageTarget(g, s, 'ship', 1, [s.x, s.y, s.z], [0, 0.2, 0.1]);
    }
  }
  // moon overlays
  const base = [t.x, t.y, t.z + R * 0.3];
  fx(g, base[0], base[1], base[2], R * 1.9, [0.9, 0.92, 1.0], 0.6, SHAPE.ring, time * 1.5, 0.9);
  if (m.type === 'Crescent') {
    fx(g, base[0], base[1], base[2], R * 1.7, [0.97, 0.97, 1.0], 0.95, SHAPE.crescent, 0.12);
  } else if (m.type === 'Half') {
    fx(g, base[0], base[1], base[2], R * 1.3, [0.97, 0.97, 1.0], 0.95, SHAPE.square, 0.78);
    fx(g, base[0] + R * 0.44, base[1], base[2] + 0.02, R * 1.2, [0.08, 0.08, 0.18], 0.85, SHAPE.square, 0.78);
  } else {
    fx(g, base[0], base[1], base[2], R * 1.42, [0.97, 0.97, 1.0], 0.95, SHAPE.glow);
    for (let i = 0; i < 3; i++) fx(g, base[0] + Math.cos(i * 2.2 + m.bob) * R * 0.5, base[1] + Math.sin(i * 1.7) * R * 0.42, base[2] + 0.03, R * 0.28, [0.72, 0.76, 0.86], 0.85, SHAPE.glow);
  }
}
function updateJelly(g, t, kind, dt, fy, time) {
  const j = t.extJelly, R = targetRadius(t, kind);
  j.age += dt;
  const floorY = fy + R * 0.95;
  const k = smooth(clamp01(j.age / 0.9));
  if (t.extJelly.baseX === undefined) { t.extJelly.baseX = t.x; t.extJelly.baseZ = t.z; }
  const bx = j.baseX, bz = j.baseZ;
  const targetY = Math.max(floorY, j.baseY - 0.0) > j.baseY ? j.baseY : floorY + (j.baseY - floorY) * (1 - k);
  if (kind === 'planet') {
    t.vx = 0; t.vy = 0; t.vz = 0;
    t.x = bx; t.z = bz; t.y = targetY;
  } else pinShip(t, bx, targetY, bz);
  const jig = 1 + 0.08 * Math.sin(j.age * 16) * Math.exp(-j.age * 0.6);
  fx(g, t.x, t.y + R * 0.05, t.z, R * 2.0 * jig, j.color, 0.5, SHAPE.jelly, Math.sin(j.age * 9) * 0.22, 1.15);
  fx(g, t.x - R * 0.35, t.y + R * 0.45, t.z + R * 0.35, R * 0.34, C.white, 0.55, SHAPE.glow);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + j.seed + j.age * 0.35;
    fx(g, t.x + Math.cos(a) * R * 0.55, t.y + Math.sin(a * 2) * R * 0.45, t.z + Math.sin(a) * R * 0.55, R * 0.17, i % 2 ? C.red : C.gold, 0.85, SHAPE.glow);
  }
  if (j.age >= j.duration) {
    delete t.extJelly;
    fx(g, t.x, t.y, t.z, R * 1.9, j.color, 0.85, SHAPE.ring, time * 3);
    burst(g, [t.x, t.y, t.z], j.color, 16);
    if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('jellyPop', {}, [t.x, t.y, t.z]);
  }
}
function updateBubbleTrap(g, t, kind, dt, fy, time) {
  const b = t.extBubble, R = targetRadius(t, kind);
  b.age += dt;
  const x = clamp(b.baseX + Math.sin(b.age * 1.6 + b.phase) * 0.28, ROOM_X[0] + R, ROOM_X[1] - R);
  const z = clamp(b.baseZ + Math.cos(b.age * 1.3 + b.phase) * 0.26, ROOM_Z[0] + R, ROOM_Z[1] - R);
  const y = Math.min(ROOM_MAX_Y - R - 0.06, b.baseY + 0.32 + 0.14 * Math.sin(b.age * 2.5 + b.phase) + b.age * 0.22);
  if (kind === 'planet') { t.vx = 0; t.vy = 0; t.vz = 0; t.x = x; t.y = y; t.z = z; }
  else pinShip(t, x, y, z);
  fx(g, x, y, z, R * 2.35, [0.72, 0.9, 1.0], 0.5, SHAPE.bubble, time * 0.8 + b.phase);
  fx(g, x, y, z, R * 2.6, C.rainbow, 0.35, SHAPE.ring, -time * 0.5, 0.85);
  fx(g, x - R * 0.8, y + R * 0.9, z + R * 0.4, R * 0.35, C.white, 0.6, SHAPE.glow);
  if (b.age >= b.duration) {
    delete t.extBubble;
    burst(g, [x, y, z], C.bubble, 18);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      fx(g, x + Math.cos(a) * R * 1.8, y + Math.sin(a) * R * 1.2, z + Math.sin(a * 2) * R * 0.5, 0.08, C.bubble, 0.85, SHAPE.star, a);
    }
    if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('bubblePop', {}, [x, y, z]);
  }
}
function updateSulk(g, t, dt, time) {
  const sk = t.extSulk;
  sk.age += dt;
  if (sk.baseX === undefined) sk.baseX = t.x;
  t.vx = 0; t.vy = 0; t.vz = 0;
  t.x = sk.baseX + Math.sin(sk.age * 32) * 0.012;
  sk.emit -= dt;
  if (sk.emit <= 0) {
    sk.emit = 0.5;
    for (let i = 0; i < 3; i++) fx(g, t.x + g.rng.range(-t.radius, t.radius), t.y + t.radius + 0.24 + i * 0.07, t.z + g.rng.range(-t.radius, t.radius), 0.09, [0.6, 0.8, 1.0], 0.8, SHAPE.puff);
    for (const q of g.planets) {
      if (q === t) continue;
      const dx = q.x - t.x, dz = q.z - t.z;
      const d2 = Math.hypot(dx, dz) || 1;
      if (d2 < 2.2) pushPlanet(g, q, dx / d2, 0.2, dz / d2, (1 - d2 / 2.2) * 1.2);
    }
  }
  // broken heart + tear cloud above the sulking planet
  fx(g, t.x, t.y + t.radius + 0.42 + Math.sin(sk.age * 3) * 0.04, t.z, t.radius * 0.62, C.pink, 0.9, SHAPE.heart, sk.seed);
  fx(g, t.x + 0.03, t.y + t.radius + 0.42, t.z + 0.02, t.radius * 0.5, C.ink, 0.5, SHAPE.glow, sk.seed + 0.2, 1.4);
  for (let i = 0; i < 3; i++) fx(g, t.x + Math.sin(sk.age * 2 + i * 2.1) * t.radius, t.y + t.radius + 0.34, t.z + Math.cos(sk.age * 1.7 + i) * t.radius * 0.5, t.radius * 0.45, [0.72, 0.82, 0.95], 0.45, SHAPE.puff);
  if (sk.age >= sk.duration) { delete t.extSulk; t.x = sk.baseX; }
}

function updateTargetEffects(g, ext, dt, fy, time) {
  const mk = ext.makeover;
  if (mk) { mk.age += dt; if (mk.age >= mk.duration) ext.makeover = null; }
  const activeMk = ext.makeover;
  // Direct loops (instead of building a temporary planet+ship list every frame).
  for (const p of g.planets) applyTargetEffect(g, dt, fy, time, p, 'planet', activeMk);
  for (const s of g.ships) applyTargetEffect(g, dt, fy, time, s, 'ship', activeMk);
}

function applyTargetEffect(g, dt, fy, time, t, kind, activeMk) {
    if (t.extLook) {
      if (t.extLook.left !== undefined) { t.extLook.left -= dt; if (t.extLook.left <= 0) delete t.extLook; }
    } else if (activeMk) {
      const left = Math.max(0.1, activeMk.duration - activeMk.age);
      t.extLook = { kind: activeMk.kind, seed: g.rng.range(0, 100), left, duration: left };
    }
    if (t.extCoat) { t.extCoat.age += dt; if (t.extCoat.age >= t.extCoat.duration) delete t.extCoat; }
    if (t.extTrip !== undefined) { t.extTrip -= dt; if (t.extTrip <= 0) delete t.extTrip; }
    if (t.extWaddle) { t.extWaddle.age += dt; if (t.extWaddle.age >= t.extWaddle.duration) delete t.extWaddle; }
    if (t.extFrost !== undefined && t.extFrost > 0) t.extFrost = Math.max(0, t.extFrost - dt * 0.06);
    if (t.extStuck) {
      t.extStuck.age += dt;
      if (t.extStuck.age >= t.extStuck.duration) delete t.extStuck;
      else if (kind === 'planet') { t.vx = 0; t.vy = 0; t.vz = 0; }
    }
    if (t.extMoon) updateMoonBall(g, t, dt, time);
    if (t.extJelly) updateJelly(g, t, kind, dt, fy, time);
    if (t.extBubble) updateBubbleTrap(g, t, kind, dt, fy, time);
    if (t.extSulk) updateSulk(g, t, dt, time);

    // visual decorations riding the target surface
    const R = targetRadius(t, kind);
    if (t.extCoat) {
      const c = t.extCoat;
      for (let i = 0; i < 10; i++) {
        const a = i * 1.7 + c.seed + time * 0.5;
        const lat = Math.sin(i * 2.3 + c.seed) * 0.8;
        const cx = Math.cos(a) * Math.sqrt(1 - lat * lat * 0.6) * R * 1.08;
        const cz = Math.sin(a) * Math.sqrt(1 - lat * lat * 0.6) * R * 1.08;
        if (c.kind === 'frost') {
          fx(g, t.x + cx, t.y + lat * R * 0.8, t.z + cz, R * 0.32, i % 3 === 0 ? C.white : C.ice, 0.78, i % 3 === 0 ? SHAPE.snowflake : (i % 2 ? SHAPE.star : SHAPE.glow), a);
        } else {
          fx(g, t.x + cx, t.y + lat * R * 0.8, t.z + cz, R * 0.34, i % 2 ? C.bubble : C.rainbow, 0.7, SHAPE.bubble, a + time);
        }
      }
    }
    if (t.extFrost > 0.02) {
      for (let i = 0; i < 6; i++) {
        const a = i * 1.1 + time * 0.8;
        fx(g, t.x + Math.cos(a) * R * 1.12, t.y + Math.sin(a * 1.4) * R * 1.0, t.z + Math.sin(a) * R * 1.12, R * (0.18 + 0.24 * t.extFrost), C.ice, 0.68, SHAPE.snowflake, a);
      }
    }
    if (t.extStuck) {
      for (let i = 0; i < 3; i++) fx(g, t.x + Math.cos(i * 2.1) * R * 0.6, t.y + Math.sin(i * 1.3) * R * 0.5, t.z + R * 0.6, R * 1.15, t.extStuck.color, 0.8, SHAPE.jelly, time * 0.5 + i);
    }
    if (t.extTrip !== undefined) {
      fx(g, t.x, t.y + R + 0.14, t.z, R * 0.6, C.gold, 0.9, SHAPE.star, time * 12);
      fx(g, t.x, t.y, t.z, R * 1.75, C.yellow, 0.45, SHAPE.ring, time * 7, 0.55);
    }
    if (t.extWaddle) {
      fx(g, t.x, t.y, t.z, R * 1.7, C.white, 0.35, SHAPE.ring, Math.sin(time * 16) * 0.5, 0.6);
    }
    if (t.extStickers) {
      for (const s of t.extStickers) {
        const lat = (s.v - 0.5) * Math.PI;
        const lon = s.u * TAU + (t.spin || 0);
        const cl = Math.cos(lat), sl = Math.sin(lat);
        fx(g, t.x + Math.cos(lon) * cl * R * 1.1, t.y + sl * R * 1.1, t.z + Math.sin(lon) * cl * R * 1.1, R * 0.36, s.color, 0.95, s.shape, lon);
      }
    }
    if (t.extTattoos) {
      for (const tt of t.extTattoos) {
        const lat = (tt.v - 0.5) * Math.PI;
        const lon = tt.u * TAU + (t.spin || 0);
        const cl = Math.cos(lat), sl = Math.sin(lat);
        const pulse = 0.8 + 0.2 * Math.sin(time * 5 + tt.phase);
        fx(g, t.x + Math.cos(lon) * cl * R * 1.12, t.y + sl * R * 1.12, t.z + Math.sin(lon) * cl * R * 1.12, R * 0.4 * pulse, tt.color, 0.9, tt.shape, lon + time * 0.4);
      }
    }
}

// ============================================================ room systems ===
function updateStaticCling(g, ext, dt, fy, time) {
  const list = ext.staticPlanets;
  const rng = g.rng;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    if (!targetAlive(g, p, 'planet')) { list.splice(i, 1); if (p.extStatic) delete p.extStatic; continue; }
    if (!p.extStatic) { list.splice(i, 1); continue; }
    p.extStatic.age += dt;
    if (p.extStatic.age >= p.extStatic.duration) {
      delete p.extStatic;
      list.splice(i, 1);
      fx(g, p.x, p.y, p.z, p.radius * 1.9, C.cyan, 0.6, SHAPE.ring, time * 3);
      continue;
    }
    for (const q of list) {
      if (q === p) continue;
      const dx = q.x - p.x, dz = q.z - p.z;
      const d2 = Math.hypot(dx, dz) || 0.01;
      if (d2 < 1.9) {
        const f = (1 - d2 / 1.9) * 1.0 * dt;
        pushPlanet(g, p, -dx / d2, 0, -dz / d2, f);
        pushPlanet(g, q, dx / d2, 0, dz / d2, f);
      }
      if (q.id > p.id && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 2.6) {
        beam(g, [p.x, p.y, p.z], [q.x, q.y, q.z], C.cyan, 0.02, 0.05);
        for (let k = 1; k <= 3; k++) {
          const t = k / 4;
          fx(g, p.x + (q.x - p.x) * t + Math.sin(k * 5 + time * 20) * 0.08, p.y + (q.y - p.y) * t + Math.cos(k * 7 + time * 17) * 0.08, p.z + (q.z - p.z) * t, 0.085, k % 2 ? C.ice : C.white, 0.88, SHAPE.bolt, time * 8 + k);
        }
      }
    }
    for (const u of g.powerups) {
      const dx = u.x - p.x, dz = u.z - p.z;
      const d2 = Math.hypot(dx, dz) || 1;
      if (d2 < 2.3 && d2 > 0.1) {
        const ang = Math.atan2(dz, dx) + dt * 2.4;
        const rr = Math.max(targetRadius(p, 'planet') + 0.4, d2 - 0.15 * dt);
        u.x = clamp(p.x + Math.cos(ang) * rr, -2.6, 2.6);
        u.z = clamp(p.z + Math.sin(ang) * rr, -3.8, 2.3);
        u.y = clamp(p.y + 0.15 + Math.sin(ang * 2 + time) * 0.12, fy + 0.35, 2.7);
      }
    }
    // crackling sparks hugging the charged planet
    if (rng.next() < 0.4) {
      const a = rng.range(0, TAU), rr = p.radius * rng.range(1.1, 1.5);
      fx(g, p.x + Math.cos(a) * rr, p.y + rng.range(-0.7, 0.7) * p.radius, p.z + Math.sin(a) * rr, 0.06, rng.next() < 0.5 ? C.cyan : C.white, 0.85, SHAPE.star, rng.range(0, 6));
    }
    fx(g, p.x, p.y, p.z, p.radius * 1.72, C.cyan, 0.28 + 0.1 * Math.sin(time * 14 + p.seed), SHAPE.ring, time * 2, 0.9);
  }
}

function updateConstellation(g, ext, dt, time) {
  const c = ext.constellation;
  if (!c) return;
  c.age += dt;
  c.angle += dt * 0.8;
  let anyAlive = false;
  for (const p of c.planets) { if (targetAlive(g, p, 'planet')) { anyAlive = true; break; } }
  if (c.age >= c.duration || !anyAlive) {
    for (const p of c.planets) if (targetAlive(g, p, 'planet')) { p.vx = 0; p.vy = 0; p.vz = 0; }
    ext.constellation = null;
    return;
  }
  const ca = Math.cos(c.angle), sa = Math.sin(c.angle);
  for (const p of c.planets) {
    if (!targetAlive(g, p, 'planet')) continue;
    const idx = c.planets.indexOf(p);
    const b = c.bases[idx];
    if (!b) continue;
    p.vx = 0; p.vy = 0; p.vz = 0;
    p.x = clamp(c.cx + b[0] * ca - b[2] * sa, ROOM_X[0] + p.radius, ROOM_X[1] - p.radius);
    p.z = clamp(c.cz + b[0] * sa + b[2] * ca, ROOM_Z[0] + p.radius, ROOM_Z[1] - p.radius);
    p.y = c.cy + b[1] + Math.sin(c.age * 2 + idx) * 0.06;
    p.spin += dt * 1.5;
  }
  // spinning ribbon triangle
  for (let i = 0; i < c.planets.length; i++) {
    const a = c.planets[i], b = c.planets[(i + 1) % c.planets.length];
    if (!targetAlive(g, a, 'planet') || !targetAlive(g, b, 'planet')) continue;
    beam(g, [a.x, a.y, a.z], [b.x, b.y, b.z], C.rose, 0.03, 0.05);
    for (let k = 1; k < 5; k++) {
      const t = k / 5;
      const w = Math.sin(t * 10 + time * 6 + i) * 0.12;
      fx(g, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + w, a.z + (b.z - a.z) * t, 0.1, k % 2 ? C.rose : C.pink, 0.8, SHAPE.heart, time * 2 + k);
    }
  }
}

function updateWobble(g, ext, dt, time) {
  const w = ext.wobble;
  if (!w) return;
  if (!targetAlive(g, w.target, w.kind)) { ext.wobble = null; return; }
  const t = w.target;
  w.age += dt;
  const k = clamp01(w.age / w.duration);
  if (w.kind === 'planet') {
    const amp = 0.62 * Math.pow(k, 0.75) * (k > 0.86 ? 1 - smooth((k - 0.86) / 0.14) * 0.85 : 1);
    t.tiltX = w.baseTiltX + Math.sin(w.age * 7.4) * amp;
    t.tiltZ = w.baseTiltZ + Math.cos(w.age * 7.0) * amp * 0.9;
    t.spin = w.baseSpin + w.age * 9 * k;
    t.vx = 0; t.vy = 0; t.vz = 0;
    for (const q of g.planets) {
      if (q === t) continue;
      const dx = q.x - t.x, dz = q.z - t.z;
      const d2 = Math.hypot(dx, dz) || 1;
      if (d2 < t.radius + q.radius + 0.42) pushPlanet(g, q, dx / d2, 0.18, dz / d2, (1 - d2 / (t.radius + q.radius + 0.42)) * 1.5);
    }
    for (const s of g.ships) {
      const dx = s.x - t.x, dz = s.z - t.z;
      const d2 = Math.hypot(dx, dz) || 1;
      if (d2 < t.radius + (s.boundR || 0.3) + 0.3) pushShipAway(g, s, dx / d2, dz / d2, 0.25 * dt * 10);
    }
    // spinning-top rim
    fx(g, t.x, t.y + 0.02, t.z, t.radius * 1.95, C.gold, 0.65, SHAPE.ring, -t.spin, 0.32);
    fx(g, t.x, t.y - t.radius * 0.55, t.z, t.radius * 1.05, w.baseTiltX === undefined ? C.brown : C.wood, 0.85, SHAPE.tri, 0);
    fx(g, t.x, t.y, t.z, t.radius * 1.6, C.yellow, 0.3 + 0.25 * k, SHAPE.ring, w.age * 12, 0.4);
    if (k >= 1) {
      t.tiltX = w.baseTiltX; t.tiltZ = w.baseTiltZ;
      ext.wobble = null;
      fx(g, t.x, t.y, t.z, t.radius * 2.4, C.gold, 0.85, SHAPE.ring, 0, 0.25);
      for (let i = 0; i < 3; i++) fx(g, t.x + Math.sin(w.age * 3 + i * 2) * 0.15, t.y + t.radius + 0.25 + i * 0.1, t.z, 0.09, C.gold, 0.85, SHAPE.star, i * 1.2);
    }
  } else {
    const ship = t;
    if (ship.extWobbleBaseY === undefined) ship.extWobbleBaseY = ship.startY;
    ship.startY = ship.extWobbleBaseY + Math.sin(w.age * 10) * 0.22 * k;
    ship.roll = (ship.roll || 0) + Math.sin(w.age * 12) * dt * 2.2;
    fx(g, ship.x, ship.y, ship.z, 0.38, C.gold, 0.6, SHAPE.ring, w.age * 9, 0.4);
    if (k >= 1) { ext.wobble = null; }
  }
}

function updateTornado(g, ext, dt, time) {
  const tn = ext.tornado;
  if (!tn) return;
  if (!targetAlive(g, tn.target, tn.kind)) { ext.tornado = null; return; }
  const t = tn.target;
  tn.age += dt;
  const k = clamp01(tn.age / tn.duration);
  const lift = Math.sin(Math.PI * Math.min(1, k)) * 1.05;
  const wob = Math.sin(tn.age * 9) * 0.22 * Math.sin(Math.PI * k);
  const x = clamp(tn.baseX + wob, ROOM_X[0] + 0.3, ROOM_X[1] - 0.3);
  const y = Math.min(ROOM_MAX_Y - 0.35, tn.baseY + lift);
  const z = clamp(tn.baseZ + Math.cos(tn.age * 8.4) * 0.18 * Math.sin(Math.PI * k), ROOM_Z[0] + 0.3, ROOM_Z[1] - 0.3);
  if (tn.kind === 'planet') { t.vx = 0; t.vy = 0; t.vz = 0; t.x = x; t.y = y; t.z = z; t.spin += dt * 16; }
  else pinShip(t, x, y, z);
  const R = targetRadius(t, tn.kind);
  // swirl loose powerups and debris sprites around the mini tornado
  for (const u of g.powerups) {
    const dx = u.x - x, dz = u.z - z;
    const d2 = Math.hypot(dx, dz) || 1;
    if (d2 < 2.4 && d2 > 0.15) {
      const ang = Math.atan2(dz, dx) + dt * 3.0;
      const rr = Math.max(R + 0.35, d2 - dt * 0.15);
      u.x = clamp(x + Math.cos(ang) * rr, -2.6, 2.6);
      u.z = clamp(z + Math.sin(ang) * rr, -3.8, 2.3);
      u.y = clamp(y + 0.1 - Math.sin(k * Math.PI) * 0.2, fyGuard(g) + 0.35, 2.7);
    }
  }
  // funnel visuals
  for (let i = 0; i < 12; i++) {
    const tt = i / 12;
    const rr = R * (1.5 - tt * 1.05) + 0.05;
    const a = tn.age * 10 + tt * 9;
    fx(g, x + Math.cos(a) * rr, Math.max(fyGuard(g) + 0.05, y - R - tt * 1.1), z + Math.sin(a) * rr, rr * 0.85, i % 2 ? C.cyan : C.smoke, 0.45 + 0.3 * (1 - tt), SHAPE.puff, a);
  }
  fx(g, x, y, z, R * 1.8, C.cyan, 0.4, SHAPE.ring, time * 6, 0.6);
  fx(g, x, y, z, R * 1.5, C.cyan, 0.55, SHAPE.spiral, time * 3);
  if (k >= 1) {
    if (tn.kind === 'planet') { t.x = tn.baseX; t.z = tn.baseZ; t.y = Math.max(tn.baseY, fyGuard(g) + t.radius); t.vx = 0; t.vy = 0; t.vz = 0; }
    fx(g, t.x, t.y, t.z, R * 2.0, C.cyan, 0.7, SHAPE.ring, 0, 0.4);
    burst(g, [t.x, t.y, t.z], C.cyan, 14);
    ext.tornado = null;
  }
}
function fyGuard(g) { return Number.isFinite(g.floorY) ? g.floorY : 0; }

function updateFireflyButterfly(g, ext, dt, time) {
  if (ext.firefly) {
    const f = ext.firefly;
    const t = f.target;
    if (!targetAlive(g, t, f.kind)) ext.firefly = null;
    else {
      f.age += dt;
      const R = targetRadius(t, f.kind);
      if (f.age >= f.duration) {
        for (let i = 0; i < 6; i++) fx(g, t.x + Math.cos(i * 1.1) * R * 1.6, t.y + Math.sin(i * 1.7) * R * 1.4, t.z + Math.sin(i * 1.1) * R * 1.6, 0.07, C.lime, 0.7, SHAPE.glow);
        ext.firefly = null;
      } else {
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * TAU + time * (0.7 + (i % 3) * 0.25);
          const rad = R * (1.55 + 0.18 * Math.sin(i * 1.7 + f.seed));
          const yy = Math.sin(i * 2.3 + time * 2 + f.seed) * R * 1.1;
          const blink = 0.55 + 0.45 * Math.sin(time * 8 + i * 1.3);
          fx(g, t.x + Math.cos(a) * rad, t.y + yy, t.z + Math.sin(a) * rad, 0.055 + 0.02 * blink, i % 3 === 0 ? C.gold : C.lime, 0.55 + 0.4 * blink, SHAPE.glow);
        }
        fx(g, t.x, t.y, t.z, R * 3.2, [1.0, 0.95, 0.55], 0.16 + 0.05 * Math.sin(time * 5), SHAPE.glow);
      }
    }
  }
  if (ext.butterfly) {
    const b = ext.butterfly;
    const t = b.target;
    if (!targetAlive(g, t, b.kind)) { ext.butterfly = null; return; }
    b.age += dt;
    const R = targetRadius(t, b.kind);
    const k = clamp01(b.age / b.duration);
    if (t.extButterfly) {
      const lift = smooth(clamp01(b.age / 1.2)) * 0.85;
      const y = t.extButterfly.baseY + lift;
      if (b.kind === 'planet') { t.vx = 0; t.vy = 0; t.vz = 0; t.y = y; }
      else pinShip(t, t.x, y, t.z);
    }
    const scatter = Math.max(0, (b.age - (b.duration - 0.7)) / 0.7);
    // 24 real-looking blue butterflies (blue Morpho / Ulysses / azure palette);
    // SHAPE.wing draws the swept blue wings, black border + veins, pearly white
    // spots, dark body and clubbed antennae, flapping via its own fold factor.
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU + time * 2.2 + scatter * 3 * (i % 2 ? 1 : -1);
      const rad = R * (1.18 + scatter * (1.5 + (i % 4) * 0.4)) + 0.08 * Math.sin(time * 5 + i);
      const yy = Math.sin(i * 1.9 + time * 3.2) * R * 0.9 + scatter * 0.5;
      const col = BLUE_BUTTERFLY_COLORS[i % BLUE_BUTTERFLY_COLORS.length];
      const flap = 0.5 + 0.5 * Math.sin(time * 11 + i * 0.7 + b.seed);
      const bx = t.x + Math.cos(a) * rad, by = t.y + yy, bz = t.z + Math.sin(a) * rad;
      fx(g, bx, by, bz, 0.13 * (0.8 + 0.2 * flap), col, 1 - scatter * 0.75, SHAPE.wing, a + Math.PI / 2, 1.0);
      // tiny structural-blue glints flashing off a few wing scales
      if (i % 4 === 0) fx(g, bx, by, bz, 0.03, [0.55, 0.82, 1.0], 0.42 * (1 - scatter), SHAPE.star, time * 3 + i);
    }
    if (b.age >= b.duration) {
      ext.butterfly = null;
      if (t.extButterfly) delete t.extButterfly;
      burst(g, [t.x, t.y, t.z], [0.18, 0.52, 1.0], 20);
    }
  }
}

// ------------------------------------------------------------------ weather --
const WEATHER_EMIT_RATE = { snowglobe: 0, hailstorm: 0.075, frograin: 0.24, candyrain: 0.1, bubblebreeze: 0.1, kitestorm: 0.2 };
// Cloud Nine's soft cloud puffs use the animated puff shader; 0.2 plays the
// drifting cloud texture 5x slower than the default speed.
const CLOUD_NINE_ANIM = 0.2;
// Real blue-butterfly palette for Butterfly Swarm: blue Morpho electric blue,
// Ulysses luminous blue, common blue / azure, royal blue, violet-blue Morpho
// and pale spring azure (structural blues, no rainbow colours).
const BLUE_BUTTERFLY_COLORS = [
  [0.06, 0.38, 1.00], [0.10, 0.52, 1.00], [0.16, 0.62, 0.98],
  [0.10, 0.32, 0.92], [0.22, 0.30, 0.95], [0.24, 0.68, 1.00],
];

function updateWeather(g, ext, dt, fy, time) {
  const w = ext.weather;
  if (!w) return;
  const rng = g.rng;
  w.age += dt;
  if (w.age >= w.duration) {
    if (w.kind === 'frograin' || w.kind === 'hailstorm' || w.kind === 'candyrain') {
      for (const it of w.items) burst(g, [it.x, it.y, it.z], it.color || C.white, 5);
    }
    ext.weather = null;
    return;
  }
  const emitRate = WEATHER_EMIT_RATE[w.kind] || 0;
  if (emitRate > 0) {
    w.acc += dt;
    while (w.acc >= emitRate) {
      w.acc -= emitRate;
      if (w.items.length > 110) w.items.shift();
      if (w.kind === 'hailstorm') {
        w.items.push({ x: rng.range(-2.4, 2.4), y: fy + rng.range(2.5, 2.9), z: rng.range(-3.4, 2.0), vx: rng.range(-0.9, 0.9), vy: rng.range(-1.2, -0.3), vz: rng.range(-0.9, 0.9), r: rng.range(0.045, 0.07), age: 0, life: 4.5, color: [0.8, 0.93, 1.0] });
      } else if (w.kind === 'frograin') {
        w.items.push({ x: rng.range(-2.2, 2.2), y: fy + rng.range(2.4, 2.9), z: rng.range(-3.2, 1.8), vx: 0, vy: -2.2, vz: 0, r: 0.085, age: 0, life: 6.5, grounded: false, hop: rng.range(0.3, 0.9), yaw: rng.range(0, TAU), color: rng.next() < 0.5 ? [0.36, 0.8, 0.3] : [0.5, 0.88, 0.32] });
      } else if (w.kind === 'candyrain') {
        const palette = [C.pink, C.red, C.gold, C.lime, C.cyan, C.violet, C.orange];
        const lolli = rng.next() < 0.35;
        w.items.push({ x: rng.range(-2.4, 2.4), y: fy + rng.range(2.5, 2.9), z: rng.range(-3.4, 2.0), vx: rng.range(-0.5, 0.5), vy: rng.range(-1.4, -0.4), vz: rng.range(-0.5, 0.5), r: lolli ? 0.075 : 0.06, age: 0, life: 6, color: palette[Math.floor(rng.next() * palette.length)], lolli, rot: rng.range(0, TAU), rotSpeed: rng.range(-3, 3) });
      } else if (w.kind === 'bubblebreeze') {
        w.items.push({ x: ROOM_X[0] - 0.2, y: rng.range(0.5, 2.5), z: rng.range(-3.4, 2.0), vx: rng.range(0.8, 1.5), vy: rng.range(-0.05, 0.12), vz: rng.range(-0.3, 0.3), r: rng.range(0.08, 0.17), age: 0, life: 7, bob: rng.range(0, TAU), color: [0.75, 0.9, 1.0] });
      } else if (w.kind === 'kitestorm') {
        const left = rng.next() < 0.5;
        const palette = [C.red, C.gold, C.cyan, C.pink, C.violet, C.lime, C.orange];
        w.items.push({ x: left ? ROOM_X[0] - 0.25 : ROOM_X[1] + 0.25, y: rng.range(0.9, 2.5), z: rng.range(-3.3, 1.8), vx: (left ? 1 : -1) * rng.range(1.5, 2.4), vy: rng.range(-0.1, 0.2), vz: rng.range(-0.7, 0.7), r: 0.16, age: 0, life: 7, phase: rng.range(0, TAU), color: palette[Math.floor(rng.next() * palette.length)] });
      }
    }
  }
  for (let i = w.items.length - 1; i >= 0; i--) {
    const it = w.items[i];
    it.age += dt;
    if (it.age >= it.life) { w.items.splice(i, 1); continue; }
    if (w.kind === 'hailstorm') {
      it.vy -= 6.5 * dt;
      it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt;
      if (it.y < fy + it.r) { it.y = fy + it.r; it.vy = Math.abs(it.vy) > 0.8 ? -it.vy * 0.6 : 0; }
      if (it.x < ROOM_X[0] + it.r) { it.x = ROOM_X[0] + it.r; it.vx = Math.abs(it.vx); }
      else if (it.x > ROOM_X[1] - it.r) { it.x = ROOM_X[1] - it.r; it.vx = -Math.abs(it.vx); }
      if (it.z < ROOM_Z[0] + it.r) { it.z = ROOM_Z[0] + it.r; it.vz = Math.abs(it.vz); }
      else if (it.z > ROOM_Z[1] - it.r) { it.z = ROOM_Z[1] - it.r; it.vz = -Math.abs(it.vz); }
      if (it.y > ROOM_MAX_Y - it.r) { it.y = ROOM_MAX_Y - it.r; it.vy = -Math.abs(it.vy); }
      for (const q of g.planets) {
        const dx = q.x - it.x, dy = q.y - it.y, dz = q.z - it.z;
        const d3 = Math.hypot(dx, dy, dz) || 1;
        const minD = q.radius + it.r;
        if (d3 < minD) {
          const nx = dx / d3, ny = dy / d3, nz = dz / d3;
          it.x = q.x - nx * minD; it.y = q.y - ny * minD; it.z = q.z - nz * minD;
          const vn = it.vx * nx + it.vy * ny + it.vz * nz;
          if (vn < 0) { it.vx -= 1.65 * vn * nx; it.vy -= 1.65 * vn * ny; it.vz -= 1.65 * vn * nz; }
          pushPlanet(g, q, -nx, 0.1, -nz, 0.5);
          fx(g, it.x, it.y, it.z, 0.09, C.white, 0.8, SHAPE.star, it.age * 7);
        }
      }
    } else if (w.kind === 'frograin') {
      if (!it.grounded) {
        it.vy -= 6.5 * dt;
        it.y += it.vy * dt;
        if (it.y <= fy + it.r) { it.y = fy + it.r; it.vy = 0; it.grounded = true; it.hop = rng.range(0.2, 0.5); fx(g, it.x, fy + 0.03, it.z, 0.12, C.white, 0.45, SHAPE.ring, 0, 0.4); }
      } else {
        it.hop -= dt;
        if (it.hop <= 0 && it.vy <= 0.01) {
          it.hop = rng.range(0.35, 0.9);
          it.yaw = rng.range(0, TAU);
          it.vx = Math.cos(it.yaw) * rng.range(0.7, 1.4);
          it.vz = Math.sin(it.yaw) * rng.range(0.7, 1.4);
          it.vy = rng.range(1.8, 2.6);
        }
        it.vy -= 7.5 * dt;
        it.x = clamp(it.x + it.vx * dt, ROOM_X[0] + 0.2, ROOM_X[1] - 0.2);
        it.z = clamp(it.z + it.vz * dt, ROOM_Z[0] + 0.2, ROOM_Z[1] - 0.2);
        it.y += it.vy * dt;
        if (it.y <= fy + it.r) { it.y = fy + it.r; it.vy = 0; it.vx = 0; it.vz = 0; }
        for (const q of g.planets) {
          const dx = it.x - q.x, dz = it.z - q.z;
          const d2 = Math.hypot(dx, dz) || 1;
          const dy = it.y - q.y;
          if (d2 < q.radius + 0.12 && Math.abs(dy) < q.radius + 0.12) {
            const nx = dx / d2, nz = dz / d2;
            it.vx = nx * 1.4; it.vz = nz * 1.4; it.vy = 2.0;
            pushPlanet(g, q, -nx, 0.08, -nz, 0.35);
            fx(g, it.x, it.y, it.z, 0.08, C.lime, 0.75, SHAPE.glow);
          }
        }
        if (Math.abs(it.vy) < 0.05 && rng.next() < 0.004) { /* quiet pond */ }
      }
    } else if (w.kind === 'candyrain') {
      it.vy -= 6.0 * dt;
      it.rot += it.rotSpeed * dt;
      it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt;
      if (it.y < fy + it.r) {
        it.y = fy + it.r;
        if (Math.abs(it.vy) > 1.1) { it.vy = -it.vy * 0.45; it.vx *= 1.15; it.vz *= 1.15; }
        else { it.vy = 0; it.vx *= 0.82; it.vz *= 0.82; }
      }
      if (it.x < ROOM_X[0] + it.r) { it.x = ROOM_X[0] + it.r; it.vx = Math.abs(it.vx) * 0.6; }
      else if (it.x > ROOM_X[1] - it.r) { it.x = ROOM_X[1] - it.r; it.vx = -Math.abs(it.vx) * 0.6; }
      if (it.z < ROOM_Z[0] + it.r) { it.z = ROOM_Z[0] + it.r; it.vz = Math.abs(it.vz) * 0.6; }
      else if (it.z > ROOM_Z[1] - it.r) { it.z = ROOM_Z[1] - it.r; it.vz = -Math.abs(it.vz) * 0.6; }
    } else if (w.kind === 'bubblebreeze') {
      it.x += it.vx * dt;
      it.y += (it.vy + Math.sin(time * 2 + it.bob) * 0.22) * dt;
      it.z += it.vz * dt;
      let pop = it.x > ROOM_X[1] + 0.2 || it.y < fy + it.r || it.y > ROOM_MAX_Y - it.r;
      if (!pop) {
        for (const q of g.planets) {
          const dx = q.x - it.x, dy = q.y - it.y, dz = q.z - it.z;
          const d3 = Math.hypot(dx, dy, dz) || 1;
          if (d3 < q.radius + it.r + 0.16) {
            pushPlanet(g, q, 0, 1, 0, 0.75);
            if (q.vy > 0 || q.vx !== 0 || q.vz !== 0) { /* normal physics handles motion */ }
            burst(g, [it.x, it.y, it.z], C.bubble, 6);
            pop = true;
            break;
          }
        }
      }
      if (!pop) {
        for (const s of g.ships) {
          if (Math.hypot(s.x - it.x, s.z - it.z) < 0.4 && Math.abs(s.y - it.y) < 0.4) { pushShipAway(g, s, 0, 0.1, 0.03); pop = true; break; }
        }
      }
      if (pop) { w.items.splice(i, 1); for (let k = 0; k < 4; k++) fx(g, it.x + g.rng.range(-0.1, 0.1), it.y + g.rng.range(-0.1, 0.1), it.z + g.rng.range(-0.1, 0.1), 0.06, C.rainbow, 0.8, SHAPE.star, k * 1.4); }
    } else if (w.kind === 'kitestorm') {
      it.x += it.vx * dt;
      it.z = clamp(it.z + it.vz * dt + Math.sin(time * 2.4 + it.phase) * 0.5 * dt, ROOM_Z[0] + 0.2, ROOM_Z[1] - 0.2);
      it.y = clamp(it.y + Math.sin(time * 4.2 + it.phase) * 0.7 * dt, fy + 0.4, ROOM_MAX_Y - 0.2);
      if (it.x < ROOM_X[0] - 0.6 || it.x > ROOM_X[1] + 0.6) { w.items.splice(i, 1); continue; }
      for (const q of g.planets) {
        const dx = q.x - it.x, dy = q.y - it.y, dz = q.z - it.z;
        const d3 = Math.hypot(dx, dy, dz) || 1;
        if (d3 < q.radius + it.r + 0.2) {
          pushPlanet(g, q, it.vx * 0.2, 0.25, it.vz * 0.2 + 0.1, 0.75);
          q.extSpinBoost = (q.extSpinBoost || 0) + 0.6;
          if (it.lastTumble === undefined || time - it.lastTumble > 0.5) { it.lastTumble = time; fx(g, q.x, q.y, q.z, q.radius * 1.8, it.color, 0.7, SHAPE.ring, it.phase + time * 3); }
        }
      }
    }
  }
  // Frog Rain croaks once on its own timer (it used to live inside the
  // per-frog loop, so the timer ticked once per frog and croaked dozens of
  // times a second).
  if (w.kind === 'frograin' && w.items.length > 0) {
    w.croakTimer = (w.croakTimer || 0) - dt;
    if (w.croakTimer <= 0) {
      w.croakTimer = rng.range(0.8, 1.6);
      const src = w.items[Math.floor(rng.next() * w.items.length)];
        if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('croak', {}, src ? [src.x, src.y, src.z] : null);
      if (src) fx(g, src.x, src.y + 0.12, src.z, 0.07, C.yellow, 0.7, SHAPE.ring, 0, 0.5);
    }
  }
}

// ------------------------------------------------------------------ showers --
function updateShower(g, ext, dt, fy, time) {
  const sh = ext.shower;
  if (!sh) return;
  const rng = g.rng;
  sh.age += dt;
  if (sh.age < sh.spawnDuration) {
    sh.acc += dt;
    const gap = 0.11;
    while (sh.acc >= gap) {
      sh.acc -= gap;
      if (sh.items.length > 70) break;
      const palette = [C.pink, C.lime, C.blue, C.gold, C.red, C.violet, C.cyan, C.orange];
      sh.items.push({
        x: rng.range(-2.3, 2.3), y: fy + rng.range(2.6, 2.95), z: rng.range(-3.4, 2.0),
        vx: rng.range(-0.6, 0.6), vy: rng.range(-1.4, -0.2), vz: rng.range(-0.6, 0.6),
        r: sh.kind === 'gumball' ? 0.085 : 0.105, age: 0, color: palette[Math.floor(rng.next() * palette.length)],
        rot: rng.range(0, TAU), rotSpeed: rng.range(-4, 4), lucky: sh.kind === 'luckycat', wave: rng.range(0, TAU),
      });
      sh.total++;
    }
  }
  const items = sh.items;
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    it.age += dt;
    if (it.age > sh.spawnDuration + 4.5) { items.splice(i, 1); continue; }
    it.vy -= 6.5 * dt;
    it.rot += it.rotSpeed * dt;
    it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt;
    if (it.y < fy + it.r) {
      it.y = fy + it.r;
      if (Math.abs(it.vy) > 1.2) { it.vy = -it.vy * 0.55; it.vx *= 1.08; it.vz *= 1.08; }
      else { it.vy = 0; it.vx *= 0.8; it.vz *= 0.8; }
    }
    if (it.x < ROOM_X[0] + it.r) { it.x = ROOM_X[0] + it.r; it.vx = Math.abs(it.vx) * 0.6; }
    else if (it.x > ROOM_X[1] - it.r) { it.x = ROOM_X[1] - it.r; it.vx = -Math.abs(it.vx) * 0.6; }
    if (it.z < ROOM_Z[0] + it.r) { it.z = ROOM_Z[0] + it.r; it.vz = Math.abs(it.vz) * 0.6; }
    else if (it.z > ROOM_Z[1] - it.r) { it.z = ROOM_Z[1] - it.r; it.vz = -Math.abs(it.vz) * 0.6; }
  }
  // simple floor piling: separate overlapping items resting near the floor
  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    if (a.y > fy + a.r + 0.05) continue;
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      if (b.y > fy + b.r + 0.25) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      const d2 = Math.hypot(dx, dz) || 0.001;
      const minD = a.r + b.r;
      if (d2 < minD) {
        const push = (minD - d2) * 0.5;
        a.x -= (dx / d2) * push; a.z -= (dz / d2) * push;
        b.x += (dx / d2) * push; b.z += (dz / d2) * push;
      }
    }
  }
  if (sh.age > sh.spawnDuration + 4.8) ext.shower = null;
}

// -------------------------------------------------------------------- trees --
function updateTrees(g, ext, dt, fy, time) {
  const rng = g.rng;
  for (let i = ext.trees.length - 1; i >= 0; i--) {
    const tr = ext.trees[i];
    tr.age += dt;
    if (tr.age >= tr.duration) { ext.trees.splice(i, 1); continue; }
    const grow = smooth(clamp01(tr.age / 1.0));
    if (tr.kind === 'maple') {
      tr.emit -= dt;
      if (tr.emit <= 0 && grow > 0.7) {
        tr.emit = 0.3;
        if (tr.items.length < 36) tr.items.push({ x: tr.x + rng.range(-0.7, 0.7), y: tr.y + 1.45 + rng.range(-0.2, 0.2), z: tr.z + rng.range(-0.7, 0.7), vx: rng.range(-0.35, 0.35), vy: rng.range(-0.35, -0.15), vz: rng.range(-0.35, 0.35), phase: rng.range(0, TAU), age: 0, color: rng.next() < 0.5 ? [1.0, 0.3, 0.15] : [1.0, 0.55, 0.1] });
      }
      for (let k = tr.items.length - 1; k >= 0; k--) {
        const it = tr.items[k];
        it.age += dt;
        it.vy = Math.max(-0.6, it.vy - 0.25 * dt);
        it.x += (it.vx + Math.sin(time * 4 + it.phase) * 0.45) * dt;
        it.z += (it.vz + Math.cos(time * 3.3 + it.phase) * 0.35) * dt;
        it.y += it.vy * dt - 0.12 * Math.abs(Math.sin(time * 5 + it.phase)) * dt;
        if (it.y <= tr.y + 0.06) { tr.leafCount = (tr.leafCount || 0) + 1; tr.items.splice(k, 1); }
      }
    } else {
      // willow fireflies
      tr.emit += dt;
    }
    // ---- tree visuals (the 3D trunk/crown/vines are drawn by ext_render.js
    // from ext.trees via the EXTPLANT program; sprites below are ambience) ----
    if (tr.kind === 'maple') {
      // floating golden / orange motes drifting through the autumn crown
      for (let k = 0; k < 4; k++) {
        const a = time * (0.4 + (k % 2) * 0.15) + k * 1.7 + tr.seed;
        const rr = 0.45 + 0.2 * Math.sin(time * 1.1 + k * 2.2);
        const yy = 1.05 + 0.55 * (0.5 + 0.5 * Math.sin(time * 0.8 + k * 1.3));
        fx(g, tr.x + Math.cos(a) * rr * grow, tr.y + yy * grow, tr.z + Math.sin(a) * rr * grow, 0.07, k % 2 ? [1.0, 0.72, 0.25] : [1.0, 0.45, 0.16], 0.7 * grow, SHAPE.star, a);
      }
      // falling samaras / leaves
      for (const it of tr.items) {
        fx(g, it.x, it.y, it.z, 0.14, it.color, 0.95, SHAPE.leaf, time * 7 + it.phase, 0.55 + 0.35 * Math.abs(Math.sin(time * 6 + it.phase)));
      }
      // soft leaf pile
      const pile = Math.min(18, tr.leafCount || 0);
      for (let k = 0; k < pile; k++) {
        const a = k * 2.2 + tr.seed;
        fx(g, tr.x + Math.cos(a) * (0.15 + (k % 4) * 0.07), tr.y + 0.045, tr.z + Math.sin(a) * (0.15 + (k % 4) * 0.07), 0.13, k % 2 ? [1.0, 0.45, 0.12] : [0.92, 0.24, 0.14], 0.9, SHAPE.puff, a, 0.45);
      }
    } else {
      // weeping willow: fireflies weaving through the 3D hanging vines + soft glow halos
      for (let k = 0; k < 20; k++) {
        const a = time * (0.6 + (k % 3) * 0.15) + k * 0.8 + tr.seed;
        const rr = 0.45 + 0.35 * Math.sin(time * 1.3 + k);
        const yy = 0.6 + 1.15 * (0.5 + 0.5 * Math.sin(time * 1.7 + k * 2));
        fx(g, tr.x + Math.cos(a) * rr * grow, tr.y + yy * grow, tr.z + Math.sin(a) * rr * grow, 0.055 + (k % 4 === 0 ? 0.02 : 0), k % 2 ? C.gold : C.lime, 0.85 * grow, SHAPE.glow);
      }
      fx(g, tr.x, tr.y + 1.35 * grow, tr.z, 1.1 * grow, [0.85, 0.95, 0.5], 0.12, SHAPE.glow);
      fx(g, tr.x, tr.y + 0.8 * grow, tr.z, 0.8 * grow, [0.7, 0.95, 0.45], 0.1, SHAPE.glow);
    }
  }
}

// ------------------------------------------------------------------ volcano --
function updateVolcano(g, ext, dt, fy, time) {
  const v = ext.volcano;
  if (!v) return;
  const rng = g.rng;
  v.age += dt;
  if (v.age >= v.duration) {
    for (let i = 0; i < 6; i++) fx(g, v.x + rng.range(-0.3, 0.3), v.y + 0.4 + i * 0.3, v.z + rng.range(-0.3, 0.3), 0.4, C.smoke, 0.5, SHAPE.puff);
    ext.volcano = null;
    return;
  }
  const intensity = clamp01(Math.min(v.age / 0.8, (v.duration - v.age) / 1.5));
  v.bombTimer -= dt;
  if (v.bombTimer <= 0) {
    v.bombTimer = 0.42;
    v.bombs++;
    const a = rng.range(0, TAU), sp = rng.range(0.6, 1.9);
    spawnBall(g, 'volcano', [v.x + Math.cos(a) * 0.12, v.y + 0.72, v.z + Math.sin(a) * 0.12], norm3(Math.cos(a) * sp, 4.6 + rng.range(0, 1.4), Math.sin(a) * sp), null, {
      speed: 1, radius: 0.115, gravity: 7.5, life: 4.5, restFloor: 0.25, restWall: 0.4, restTarget: 0.3,
      push: 0.6, pop: 0.2, color: C.fire, style: 0, behavior: 'lavabomb', damage: 1, explodeRadius: 1.55,
    });
  }
  // The cone itself is a real 3D open-topped mesh (EXTOBJ kind 7, drawn by
  // src/ext_render.js from ext.volcano), not a billboard sprite stack.
  // lava fountain + ash plume (deterministic from time)
  const jets = 26;
  for (let i = 0; i < jets; i++) {
    const ph = (time * 1.7 + i / jets) % 1;
    const a = i * 2.4 + v.seed;
    const spread = ph * 0.75;
    const yy = v.y + 0.6 + ph * 1.5 - ph * ph * 2.2;
    if (yy < v.y + 0.1) continue;
    fx(g, v.x + Math.cos(a) * spread * 0.55, yy, v.z + Math.sin(a) * spread * 0.55, 0.15 * (1 - ph * 0.55) * intensity, i % 3 === 0 ? C.yellow : i % 3 === 1 ? C.orange : C.fire, 0.9 * intensity, i % 4 === 0 ? SHAPE.glow : (i % 4 === 1 ? SHAPE.flame : SHAPE.puff), a);
  }
  for (let i = 0; i < 8; i++) {
    const ph = (time * 0.35 + i / 8) % 1;
    fx(g, v.x + Math.sin(time * 0.9 + i * 1.7) * 0.28 * ph, v.y + 0.7 + ph * 1.9, v.z + Math.cos(time * 0.7 + i * 2.1) * 0.28 * ph, 0.3 + ph * 0.55, [0.32, 0.3, 0.32], 0.42 * (1 - ph) * intensity, SHAPE.puff, i + time * 0.3);
  }
  fx(g, v.x, v.y + 0.3, v.z, 1.9, C.fire, 0.16 * intensity, SHAPE.glow);
}

// ------------------------------------------------------------- meteor strike --
function updateMeteorStrike(g, ext, dt, fy, time) {
  const m = ext.meteorStrike;
  if (!m) return;
  const rng = g.rng;
  m.age += dt;
  if (!m.impacted) {
    const k = clamp01(m.age / m.impactTime);
    const mx = m.x + (1 - k) * 1.3, my = fy + 0.15 + (1 - k) * (m.y - fy), mz = m.z - (1 - k) * 0.9;
    for (let i = 0; i < 8; i++) {
      const kk = i / 8;
      fx(g, mx + (1 - k) * kk * 0.5, my + (1 - k) * kk * 0.7, mz - (1 - k) * kk * 0.35, 0.28 - kk * 0.2, i % 3 === 0 ? C.yellow : i % 3 === 1 ? C.fire : C.orange, 0.9 - kk * 0.4, i % 2 ? SHAPE.flame : SHAPE.puff, i);
    }
    fx(g, mx, my, mz, 0.36, C.fire, 0.95, SHAPE.glow);
    fx(g, mx, my, mz, 0.28, [0.4, 0.3, 0.26], 0.98, SHAPE.star, m.seed + k * 5);
    if (k >= 1) {
      m.impacted = true;
      const pos = [m.x, fy + 0.25, m.z];
      explodeExt(g, pos, m.radius, 3, { color: C.fire, push: 2.7, particles: 36, size: 1.7, life: 0.9 });
      fx(g, pos[0], pos[1], pos[2], 1.4, C.yellow, 0.95, SHAPE.glow);
      fx(g, pos[0], pos[1], pos[2], 1.0, C.white, 0.9, SHAPE.star, m.seed);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + m.seed, sp = rng.range(2.6, 4.6);
        spawnBall(g, 'meteorstrike', [pos[0], pos[1] + 0.2, pos[2]], norm3(Math.cos(a) * sp, 2.6 + rng.range(0, 1.8), Math.sin(a) * sp), null, {
          speed: 1, radius: 0.09, gravity: 7, life: 3.0, restFloor: 0.45, restWall: 0.5, restTarget: 0.5,
          push: 0.7, pop: 0.3, color: [0.42, 0.34, 0.3], style: 0, behavior: 'rockshard', damage: 0,
        });
      }
      if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('meteorImpact', {}, [m.x, fy + 0.25, m.z]);
    }
    return;
  }
  // crater + smoke for 10 s after impact
  const ca = m.age - m.impactTime;
  const alpha = clamp01((m.duration - ca) / 1.2) * clamp01(ca / 0.15);
  fx(g, m.x, fy + 0.026, m.z, 1.25 * (0.55 + 0.45 * clamp01(ca / 0.4)), [0.14, 0.09, 0.07], 0.88 * alpha, SHAPE.puff, 0, 0.24);
  fx(g, m.x, fy + 0.03, m.z, 0.9 * clamp01(ca / 0.4), [0.3, 0.14, 0.06], 0.6 * alpha, SHAPE.ring, 0, 0.24);
  fx(g, m.x, fy + 0.032, m.z, 0.42, C.fire, 0.35 * clamp01(1 - ca / 3) * alpha, SHAPE.glow, 0, 0.3);
  for (let i = 0; i < 6; i++) {
    const ph = (time * 0.3 + i / 6) % 1;
    fx(g, m.x + Math.sin(i * 2.1 + time * 0.6) * 0.25 * ph, fy + 0.2 + ph * 1.4, m.z + Math.cos(i * 1.7 + time * 0.5) * 0.25 * ph, 0.2 + ph * 0.4, [0.35, 0.33, 0.35], 0.3 * (1 - ph) * alpha, SHAPE.puff, i + time * 0.3);
  }
  if (ca >= m.duration) ext.meteorStrike = null;
}

// ------------------------------------------------------------- slot machine --
// 3D traditional slot machine world prop (#153). The mesh/lever/reel spin is
// rendered by EXTOBJ kind 8 from ext.slotMachine; here we run the timing:
// lever pull -> reels spin and stop left/centre/right on 7 -> 7-7-7 jackpot
// payout (planet reroll + shuffle + 3 bonus crystals) -> celebration -> leave.
function updateSlotMachine(g, ext, dt, fy, time) {
  const sm = ext.slotMachine;
  if (!sm) return;
  const rng = g.rng;
  const prevAge = sm.age;
  sm.age += dt;
  if (!sm.stops) sm.stops = 0;
  for (let i = 0; i < 3; i++) {
    const stop = SLOT_MACHINE.reelStop[i];
    if (sm.stops <= i && prevAge < stop && sm.age >= stop) {
      sm.stops = i + 1;
      // each reel landing on 7 clicks with a little gold ring at the window
      fx(g, sm.x + (i - 1) * 0.21 * 0.72, sm.y + 0.66 * 0.72, sm.z, 0.2, C.gold, 0.9, SHAPE.ring, 0, 0.95);
      fx(g, sm.x + (i - 1) * 0.21 * 0.72, sm.y + 0.66 * 0.72, sm.z, 0.13, C.yellow, 0.65, SHAPE.glow);
      if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('clack', {}, [sm.x + (i - 1) * 0.21 * 0.72, sm.y + 0.66 * 0.72, sm.z]);
    }
  }
  if (!sm.paid && sm.age >= SLOT_MACHINE.payoutTime) {
    slotMachinePayout(g, sm);
    if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('slotWin', {}, [sm.x, sm.y + 0.85, sm.z]);
  }
  if (sm.paid) {
    const t = sm.age - SLOT_MACHINE.payoutTime;
    // sparkling coin confetti around the 777 marquee + tray while it celebrates
    sm.emit = (sm.emit || 0) + dt;
    const span = 1.55;
    while (sm.emit > 0.06 && t < span) {
      sm.emit -= 0.06;
      const a = rng.range(0, TAU), sp = rng.range(0.35, 1.35);
      fx(g, sm.x + rng.range(-0.34, 0.34), sm.y + 0.8 + rng.range(0, 0.35), sm.z + 0.2,
        0.07 + rng.range(0, 0.035), rng.next() < 0.7 ? C.gold : C.yellow, 0.95, SHAPE.square, rng.range(-1.5, 1.5), 0.55);
      // arc a few coins up/out from the marquee
      if (rng.next() < 0.4) {
        fx(g, sm.x + Math.cos(a) * 0.3, sm.y + 0.85 + sp * 0.15, sm.z + 0.25 + Math.sin(a) * 0.2, 0.06, C.gold, 0.8, SHAPE.star, rng.range(0, 6));
      }
    }
    if (t < span) {
      const k = clamp01(t / span);
      fx(g, sm.x, sm.y + 0.95, sm.z, 1.15 + k * 0.4, C.gold, 0.3 * (1 - k), SHAPE.ring, time * 1.6, 1.1);
      fx(g, sm.x, sm.y + 1.0, sm.z, 0.24, C.gold, 0.55 * (1 - k), SHAPE.glow);
    }
  }
  if (sm.age >= sm.duration) {
    burst(g, [sm.x, sm.y + 0.85, sm.z], C.gold, 18);
    fx(g, sm.x, sm.y + 0.9, sm.z, 0.5, C.gold, 0.8, SHAPE.star, rng.range(0, 6));
    ext.slotMachine = null;
  }
}

// ------------------------------------------------------------ room movers ----
const CONGA_CX = 0, CONGA_CZ = -0.75, CONGA_AX = 1.85, CONGA_AZ = 1.35;
function congaPoint(u) {
  u = ((u % 1) + 1) % 1;
  const P = 4 * (CONGA_AX + CONGA_AZ);
  let d = u * P;
  if (d < 2 * CONGA_AX) return [CONGA_CX - CONGA_AX + d, CONGA_CZ - CONGA_AZ];
  d -= 2 * CONGA_AX;
  if (d < 2 * CONGA_AZ) return [CONGA_CX + CONGA_AX, CONGA_CZ - CONGA_AZ + d];
  d -= 2 * CONGA_AZ;
  if (d < 2 * CONGA_AX) return [CONGA_CX + CONGA_AX - d, CONGA_CZ + CONGA_AZ];
  d -= 2 * CONGA_AX;
  return [CONGA_CX - CONGA_AX, CONGA_CZ + CONGA_AZ - d];
}
function updateConga(g, ext, dt, time) {
  const c = ext.conga;
  if (!c) return;
  c.age += dt;
  if (c.age >= c.duration) {
    for (const p of g.planets) if (p.extConga) delete p.extConga;
    ext.conga = null;
    return;
  }
  const sorted = g.planets.slice().sort((a, b) => a.x - b.x || a.id - b.id);
  sorted.forEach((p, i) => {
    if (!p.extConga) p.extConga = { baseY: p.y, seed: g.rng.range(0, 10), index: i };
    p.extConga.index = i;
    const u = time * 0.085 - i * 0.115;
    const [tx, tz] = congaPoint(u);
    const k = Math.min(1, dt * 3.2);
    p.vx = 0; p.vy = 0; p.vz = 0;
    p.x = clamp(p.x + (tx - p.x) * k, ROOM_X[0] + p.radius, ROOM_X[1] - p.radius);
    p.z = clamp(p.z + (tz - p.z) * k, ROOM_Z[0] + p.radius, ROOM_Z[1] - p.radius);
    p.y = p.extConga.baseY + Math.abs(Math.sin(time * 5 + i * 0.9)) * 0.12;
    p.spin += dt * 2.2;
    fx(g, p.x, p.y + p.radius + 0.14, p.z, 0.1, i % 2 ? C.gold : C.red, 0.82, SHAPE.diamond, time * 4 + i);
    fx(g, p.x, p.y - p.radius * 0.4, p.z, p.radius * 1.5, i % 2 ? C.gold : C.red, 0.35, SHAPE.ring, time * 5 + i, 0.32);
  });
  c.emit -= dt;
  if (c.emit <= 0) {
    c.emit = 0.45;
    const cy = sorted.length > 0 ? sorted[0].y : 1.2;
    if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('congaBeat', {}, [CONGA_CX, cy, CONGA_CZ]);
    for (let i = 0; i < 4; i++) fx(g, g.rng.range(-1.5, 1.5), 1.5 + i * 0.2, g.rng.range(-2.2, 0.6), 0.08, [C.gold, C.pink, C.lime, C.cyan][i], 0.8, SHAPE.note, i + time);
  }
}
function updateDescent(g, ext, dt, fy, time) {
  const d = ext.descent;
  if (!d) return;
  d.age += dt;
  if (d.age >= d.duration) { ext.descent = null; return; }
  for (const p of g.planets) {
    if (p.frozen) continue;
    if (!p.extDescending) { p.extDescending = true; p.vy = Math.min(p.vy || 0, -2.4); }
    p.vy -= 6.5 * dt;
    beam(g, [p.x, ROOM_MAX_Y, p.z], [p.x, p.y + p.radius * 0.5, p.z], [0.55, 0.35, 0.95], 0.035, 0.05);
    fx(g, p.x, p.y, p.z, p.radius * 1.6, [0.55, 0.35, 0.95], 0.35, SHAPE.ring, time * 3, 0.8);
    if (p.y <= fy + p.radius + 0.02 && p.vy < -0.3) fx(g, p.x, fy + 0.03, p.z, p.radius * 1.8, [0.7, 0.5, 1.0], 0.5, SHAPE.ring, 0, 0.25);
  }
}
function updateBungee(g, ext, dt, fy, time) {
  const b = ext.bungee;
  if (!b) return;
  b.age += dt;
  if (b.age >= b.duration) {
    for (const p of g.planets) { if (p.extBungeeBaseY !== undefined) { p.y = p.extBungeeBaseY; delete p.extBungeeBaseY; } }
    ext.bungee = null;
    return;
  }
  for (const p of g.planets) {
    if (p.extBungeeBaseY === undefined) p.extBungeeBaseY = p.y;
    const base = p.extBungeeBaseY;
    p.vx = 0; p.vy = 0; p.vz = 0;
    const ph = time * 2.1 + p.seed * 0.7;
    const stretch = Math.abs(Math.sin(ph));
    p.y = Math.max(fy + p.radius, base + 0.1 - 0.55 * stretch + 0.08 * Math.cos(ph * 2));
    beam(g, [p.x, ROOM_MAX_Y, p.z], [p.x, p.y + p.radius * 0.8, p.z], [0.95, 0.85, 0.35], 0.02, 0.05);
    fx(g, p.x, p.y, p.z, p.radius * 1.55, [0.95, 0.85, 0.35], 0.3, SHAPE.ring, ph * 2, 0.8);
  }
}
function updateBreakdance(g, ext, dt, fy, time) {
  const b = ext.breakdance;
  if (!b) return;
  b.age += dt;
  if (b.age >= b.duration) {
    for (const p of g.planets) {
      if (!p.extDance) continue;
      p.x = p.extDance.baseX; p.y = p.extDance.baseY; p.z = p.extDance.baseZ;
      p.tiltZ = p.extDance.baseTiltZ; p.spin = p.extDance.baseSpin;
      delete p.extDance;
    }
    ext.breakdance = null;
    return;
  }
  const beat = time * 2.6;
  for (const p of g.planets) {
    if (!p.extDance) p.extDance = { baseX: p.x, baseY: p.y, baseZ: p.z, baseTiltZ: p.tiltZ, baseSpin: p.spin, seed: g.rng.range(0, 10), style: Math.floor(g.rng.next() * 3) };
    const d = p.extDance;
    const ph = beat + d.seed;
    p.vx = 0; p.vy = 0; p.vz = 0;
    p.x = clamp(d.baseX + Math.sin(ph * 0.5) * 0.16, ROOM_X[0] + p.radius, ROOM_X[1] - p.radius);
    p.z = clamp(d.baseZ + Math.cos(ph * 0.5 + d.seed) * 0.16, ROOM_Z[0] + p.radius, ROOM_Z[1] - p.radius);
    p.y = d.baseY + Math.abs(Math.sin(ph)) * (d.style === 0 ? 0.2 : 0.12);
    p.tiltZ = d.baseTiltZ + Math.sin(ph) * (d.style === 2 ? 0.55 : 0.3);
    p.spin = d.baseSpin + time * (d.style === 0 ? 7 : 4);
    // floor beat rings
    fx(g, p.x, fy + 0.025, p.z, p.radius * 2.0, p.colors ? p.colors[0] : C.pink, 0.35, SHAPE.ring, ph, 0.22);
    if (d.style === 0) fx(g, p.x, p.y - p.radius * 0.9, p.z, p.radius * 1.2, C.gold, 0.4, SHAPE.ring, -time * 9, 0.3);
    else if (d.style === 1) fx(g, p.x, p.y + p.radius + 0.15, p.z, 0.1, C.cyan, 0.8, SHAPE.star, ph * 2);
  }
  b.beatTimer -= dt;
  if (b.beatTimer <= 0) {
    b.beatTimer = 0.46;
    ext.rings.push({ x: 0, y: fy + 0.03, z: -0.6, age: 0, duration: 0.7, color: C.pink, r0: 0.3, r1: 2.4 });
    if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('hiphopBeat', {}, [0, fy + 0.8, -0.6]);
  }
}
function updateTalentShow(g, ext, dt, fy, time) {
  const ts = ext.talentshow;
  if (!ts) return;
  ts.age += dt;
  if (ts.age >= ts.duration) {
    for (const p of g.planets) {
      if (!p.extTalent) continue;
      p.x = p.extTalent.bx; p.y = p.extTalent.by; p.z = p.extTalent.bz; p.tiltZ = p.extTalent.btz; delete p.extTalent;
    }
    ext.talentshow = null;
    return;
  }
  ts.timer -= dt;
  if (ts.timer <= 0 && g.planets.length > 0) {
    ts.timer = 2.2;
    ts.spotlightIndex = (ts.spotlightIndex + 1) % g.planets.length;
        const sp = g.planets[ts.spotlightIndex];
        if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('ragtime', {}, sp ? [sp.x, sp.y, sp.z] : null);
  }
  // stage curtains
  for (let i = 0; i < 6; i++) {
    fx(g, ROOM_X[0] + 0.1, 0.5 + i * 0.46, 1.6, 0.5, [0.6, 0.08, 0.12], 0.85, SHAPE.puff, 0, 1.5);
    fx(g, ROOM_X[1] - 0.1, 0.5 + i * 0.46, 1.6, 0.5, [0.6, 0.08, 0.12], 0.85, SHAPE.puff, 0, 1.5);
  }
  g.planets.forEach((p, i) => {
    const active = i === ts.spotlightIndex % Math.max(1, g.planets.length);
    if (active) {
      if (!p.extTalent) p.extTalent = { bx: p.x, by: p.y, bz: p.z, btz: p.tiltZ };
      p.vx = 0; p.vy = 0; p.vz = 0;
      p.x = p.extTalent.bx; p.z = p.extTalent.bz;
      p.y = p.extTalent.by + 0.24 + Math.abs(Math.sin(time * 4)) * 0.1;
      p.tiltZ = p.extTalent.btz + Math.sin(time * 5) * 0.35;
      p.spin += dt * 3.2;
      beam(g, [p.x - 0.5, ROOM_MAX_Y, p.z + 0.3], [p.x, p.y, p.z], [1.0, 0.92, 0.6], 0.12, 0.05);
      beam(g, [p.x + 0.5, ROOM_MAX_Y, p.z + 0.3], [p.x, p.y, p.z], [1.0, 0.92, 0.6], 0.12, 0.05);
      fx(g, p.x, p.y, p.z, p.radius * 2.2, [1.0, 0.92, 0.6], 0.3, SHAPE.glow);
      // top hat + cane + juggling moons
      fx(g, p.x, p.y + p.radius + 0.16, p.z, p.radius * 0.55, C.ink, 0.95, SHAPE.square, 0, 1.1);
      fx(g, p.x + p.radius * 1.3, p.y, p.z, p.radius * 0.9, C.gold, 0.9, SHAPE.square, 0.4 + Math.sin(time * 6) * 0.4, 0.14);
      for (let k = 0; k < 3; k++) {
        const a = time * 4 + k * (TAU / 3);
        fx(g, p.x + Math.cos(a) * 0.3, p.y + p.radius + 0.34 + Math.sin(a) * 0.14, p.z, 0.075, C.ice, 0.9, SHAPE.glow);
      }
      // vaudeville accent
      fx(g, p.x, p.y + p.radius + 0.42, p.z, 0.09, [C.gold, C.pink, C.cyan][Math.floor(time * 3) % 3], 0.8, SHAPE.note, time * 4);
    } else if (p.extTalent) {
      p.x = p.extTalent.bx; p.y = p.extTalent.by; p.z = p.extTalent.bz; p.tiltZ = p.extTalent.btz;
      delete p.extTalent;
    }
  });
}
function updateKaraoke(g, ext, dt, fy, time) {
  const k = ext.karaoke;
  if (!k) return;
  k.age += dt;
  if (k.age >= k.duration) { ext.karaoke = null; return; }
  k.noteTimer -= dt;
  if (k.noteTimer <= 0) {
    k.noteTimer = 0.42;
    if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('synthPop', {}, [0, fy + 1.2, -0.8]);
    for (let i = 0; i < 3; i++) fx(g, g.rng.range(-1.8, 1.8), 1.1 + g.rng.range(0, 1.0), g.rng.range(-2.6, 0.6), 0.11, [C.pink, C.cyan, C.gold][i], 0.85, SHAPE.note, time * 2 + i);
  }
  for (const p of g.planets) {
    // equalizer bars + notes around every karaoke planet
    for (let i = 0; i < 6; i++) {
      const h = 0.12 + 0.26 * Math.abs(Math.sin(time * 5.5 + i * 1.3 + p.seed));
      const a = (i / 6) * TAU + p.spin;
      const rr = p.radius * 1.24;
      fx(g, p.x + Math.cos(a) * rr, p.y + p.radius * 0.1 + h * 0.2, p.z + Math.sin(a) * rr, p.radius * 0.28, [C.cyan, C.pink, C.lime, C.gold, C.violet, C.orange][i], 0.85, SHAPE.square, 0, h * 2.6);
    }
    if (g.rng.next() < 0.2) fx(g, p.x + g.rng.range(-p.radius, p.radius), p.y + p.radius + 0.2, p.z + g.rng.range(-p.radius, p.radius), 0.1, C.white, 0.85, SHAPE.note, time * 3);
  }
}

// ------------------------------------------------------------------ moons ----
function updateMoons(g, ext, dt, time) {
  for (let i = ext.moons.length - 1; i >= 0; i--) {
    const m = ext.moons[i];
    if (!targetAlive(g, m.host, 'planet')) { ext.moons.splice(i, 1); continue; }
    m.angle += m.speed * dt;
    const h = m.host;
    const x = h.x + Math.cos(m.angle) * m.radius;
    const y = h.y + m.y + Math.sin(m.angle * 2) * 0.08;
    const z = h.z + Math.sin(m.angle) * m.radius;
    fx(g, x, y, z, m.size * 2.1, m.color, 0.95, SHAPE.glow);
    fx(g, x, y, z, m.size * 1.25, [0.85, 0.86, 0.9], 0.95, SHAPE.glow);
  }
}

// ------------------------------------------------------------- companions ----
function updateCompanions(g, ext, dt, fy, time, ctx) {
  const rng = g.rng;
  const home = ctx && ctx.headPos ? [ctx.headPos[0], fy, ctx.headPos[2] + 0.5] : [0, fy, 0.6];
  for (let i = ext.companions.length - 1; i >= 0; i--) {
    const c = ext.companions[i];
    c.age += dt;
    if (c.age >= c.duration + 0.6) {
      if (c.carrying) { spawnExtraPowerupAt(g, home[0], home[1] + 1.1, home[2]); c.carrying = null; }
      ext.companions.splice(i, 1);
      continue;
    }
    c.alpha = clamp01(c.age / 0.3) * clamp01((c.duration + 0.6 - c.age) / 0.6);
    c.y = fy;
    c.honkTimer -= dt;
    c.scareTimer = (c.scareTimer || 0) - dt;
    if (c.barkPulse) c.barkPulse = Math.max(0, c.barkPulse - dt * 2.5);
    if (c.batPulse) c.batPulse = Math.max(0, c.batPulse - dt * 3);

    if (c.kind === 'goose') {
      if (c.carrying) {
        const d = moveComp(c, home[0], home[2], c.speed * 1.35, dt);
        c.carrying.x = c.x; c.carrying.y = fy + 0.5 + Math.sin(c.step * 2) * 0.03; c.carrying.z = c.z;
        c.carrying.spin = time * 3;
        if (d < 0.65) {
          const u = c.carrying; c.carrying = null;
          if (g.powerups.indexOf(u) >= 0) g.collectPowerup(u, [u.x, u.y, u.z]);
          if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('happyHonk', {}, [c.x, c.y, c.z]);
        }
      } else {
        let target = null, kind = null, best = 9;
        for (const u of g.powerups) { const d = Math.hypot(u.x - c.x, u.z - c.z); if (d < best) { best = d; target = u; kind = 'powerup'; } }
        if (!target) { for (const s of g.ships) { const d = Math.hypot(s.x - c.x, s.z - c.z); if (d < 6) { best = d; target = s; kind = 'ship'; break; } } }
        if (kind === 'powerup') {
          const d = moveComp(c, target.x, target.z, c.speed * 1.3, dt);
          if (d < 0.5) {
            const idx = g.powerups.indexOf(target);
            if (idx >= 0) g.powerups.splice(idx, 1);
            c.carrying = target;
            fx(g, c.x, c.y + 0.35, c.z, 0.2, C.gold, 0.85, SHAPE.star, time * 5);
            if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('pickupSteal', {}, [c.x, c.y, c.z]);
          }
        } else if (kind === 'ship') {
          const d = moveComp(c, target.x, target.z, c.speed * 1.15, dt);
          if (d < 1.3) {
            pushShipAway(g, target, (target.x - c.x) / (d || 1), (target.z - c.z) / (d || 1), 0.02);
            if (c.honkTimer <= 0) { c.honkTimer = 1.2; c.barkPulse = 1; if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('honk', {}, [c.x, c.y, c.z]); }
          }
        } else {
          c.wander = (c.wander || 0) - dt;
          if (c.wander <= 0) { c.wander = 1.4; c.wanderAngle = rng.range(0, TAU); }
          moveComp(c, c.x + Math.cos(c.wanderAngle || 0) * 2, c.z + Math.sin(c.wanderAngle || 0) * 2, c.speed * 0.5, dt);
        }
      }
      if (c.scareTimer <= 0) {
        let scared = false;
        for (const q of g.planets) {
          const dx = q.x - c.x, dz = q.z - c.z;
          const d2 = Math.hypot(dx, dz) || 1;
          if (d2 < 2.0) {
            pushPlanet(g, q, dx / d2, 0.14, dz / d2, (1 - d2 / 2.0) * 1.15);
            q.extWaddle = { age: 0, duration: 1.5, seed: rng.range(0, 10) };
            scared = true;
          }
        }
        if (scared) { c.scareTimer = 0.45; c.honkTimer = Math.min(c.honkTimer, 0.15); }
      }
      if (c.honkTimer <= 0) {
        c.honkTimer = 1.5; c.barkPulse = 1;
        if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('honk', {}, [c.x, c.y, c.z]);
        fx(g, c.x + Math.sin(c.yaw) * 0.2, c.y + 0.5, c.z + Math.cos(c.yaw) * 0.2, 0.12, C.yellow, 0.8, SHAPE.tri, c.yaw);
      }
    } else {
      // Purrcy the tuxedo cat
      let target = null, best = 9;
      for (const u of g.powerups) { const d = Math.hypot(u.x - c.x, u.z - c.z); if (d < best) { best = d; target = u; } }
      if (target) {
        const d = moveComp(c, target.x, target.z, c.speed * 1.25, dt);
        if (d < 0.95) {
          const dx = home[0] - target.x, dy = (fy + 1.25) - target.y, dz = home[2] - target.z;
          const dl = Math.hypot(dx, dy, dz) || 1;
          const step = Math.min(dl, 2.6 * dt);
          target.x = clamp(target.x + (dx / dl) * step, -2.6, 2.6);
          target.y = clamp(target.y + (dy / dl) * step, fy + 0.35, 2.7);
          target.z = clamp(target.z + (dz / dl) * step, -3.8, 2.3);
          c.batPulse = Math.max(c.batPulse || 0, 0.6);
          fx(g, target.x, target.y, target.z, 0.16, C.white, 0.7, SHAPE.ring, time * 8);
        }
      } else {
        let ship = null, bestS = 3.2;
        for (const s of g.ships) { const d = Math.hypot(s.x - c.x, s.z - c.z); if (d < bestS) { bestS = d; ship = s; } }
        if (ship) {
          moveComp(c, ship.x, ship.z, c.speed, dt);
          if (bestS < 2.6 && c.honkTimer <= 0) {
            c.honkTimer = 1.7; c.barkPulse = 1;
            if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('yowl', {}, [c.x, c.y, c.z]);
            pushShipAway(g, ship, (ship.x - c.x) / (bestS || 1), (ship.z - c.z) / (bestS || 1), 0.35);
            fx(g, c.x, c.y + 0.5, c.z, 0.16, C.pink, 0.8, SHAPE.star, time * 6);
          }
        } else {
          c.wander = (c.wander || 0) - dt;
          if (c.wander <= 0) { c.wander = 1.4; c.wanderAngle = rng.range(0, TAU); }
          moveComp(c, c.x + Math.cos(c.wanderAngle || 0) * 2, c.z + Math.sin(c.wanderAngle || 0) * 2, c.speed * 0.5, dt);
        }
      }
    }
    // ---- companion sound effects (the goose / cat themselves are 3D
    // EXTANIMAL meshes drawn by ext_render.js) ----
    drawCompanion(g, c, time);
  }
}
function drawCompanion(g, c, time) {
  // The goose and cat bodies are real 3D EXTANIMAL meshes drawn by
  // src/ext_render.js; only their sound-effect ripples / notes stay sprites.
  const a = c.alpha;
  const x = c.x, y = c.y, z = c.z;
  const fx0 = Math.sin(c.yaw), fz0 = Math.cos(c.yaw);
  if (c.kind === 'goose') {
    if ((c.barkPulse || 0) > 0.1) {
      for (let i = 0; i < 3; i++) fx(g, x + fx0 * (0.35 + i * 0.09), y + 0.4 + i * 0.05, z + fz0 * (0.35 + i * 0.09), 0.06 + 0.04 * (1 - c.barkPulse), C.yellow, a * c.barkPulse * 0.75, SHAPE.ring, 0, 0.7);
    }
  } else if ((c.barkPulse || 0) > 0.1) {
    for (let i = 0; i < 3; i++) fx(g, x + fx0 * (0.32 + i * 0.09), y + 0.36 + i * 0.05, z + fz0 * (0.32 + i * 0.09), 0.05 + 0.03 * (1 - c.barkPulse), C.pink, a * c.barkPulse * 0.8, SHAPE.note, i + time * 1.5);
  }
}

// ------------------------------------------------------------------ actors ---
function updateActors(g, ext, dt, fy, time) {
  const rng = g.rng;
  for (let i = ext.actors.length - 1; i >= 0; i--) {
    const a = ext.actors[i];
    a.age += dt;
    const t = a.target;
    const sx = a.side > 0 ? 2.55 : -2.55;
    if (a.age >= a.duration) { ext.actors.splice(i, 1); continue; }
    if (a.age < a.strikeTime) {
      let k = smooth(clamp01(a.age / a.strikeTime));
      if (a.kind === 'kaiju') k = Math.floor(k * 7) / 7; // stop-motion stomp
      const tx = t ? t.x - a.side * 0.72 : 0;
      a.x = sx + (tx - sx) * k;
      if (t) a.z = t.z;
      if (a.kind === 'samurai') a.walkPhase = (a.walkPhase || 0) + dt * 12;
      if (a.kind === 'kaiju') {
        // stomp rings on each step + stop-motion step index for the 3D kaiju
        const step = Math.floor(k * 7);
        a.walkStep = step;
        if (a.lastStep !== step) {
          a.lastStep = step;
          fx(g, a.x, fy + 0.03, a.z, 0.6, [0.7, 0.65, 0.55], 0.5, SHAPE.ring, 0, 0.25);
        }
      }
    } else {
      if (!a.struck) {
        a.struck = true;
        if (t && targetAlive(g, t, 'planet')) {
          const pos = [t.x, t.y, t.z];
          if (a.kind === 'kaiju') {
            // chomp! (chompPulse opens the 3D kaiju's hinged jaw in ext_render)
            a.chompPulse = 1;
            fx(g, pos[0], pos[1], pos[2], t.radius * 3, [0.3, 0.75, 0.35], 0.75, SHAPE.glow);
            for (let b = 0; b < 6; b++) fx(g, pos[0] + rng.range(-0.2, 0.2), pos[1] + t.radius + 0.2 + b * 0.12, pos[2], 0.18 + b * 0.04, C.smoke, 0.55, SHAPE.puff);
            damageTarget(g, t, 'planet', PLANET_FULL_HP, pos, [a.side > 0 ? -0.4 : 0.4, 0.5, 0.2], { fireballSize: 1.5, power: 1.4, explosionScale: 1.3 });
          } else {
            // samurai slice: two halves drift apart then burst
            damageTarget(g, t, 'planet', PLANET_FULL_HP, pos, [a.side > 0 ? -0.3 : 0.3, 0.25, 0.1], { fireballSize: 1.45, power: 1.35, explosionScale: 1.25 });
            fx(g, pos[0], pos[1], pos[2], t.radius * 2.6, C.white, 0.9, SHAPE.ring, -a.side * 0.5, 0.25);
            for (let k = -1; k <= 1; k += 2) {
              ext.fxItems.push({ x: pos[0], y: pos[1], z: pos[2], vx: k * 0.35 + a.side * 0.5, vy: 0.4, vz: k * 0.2, age: 0, life: 0.5, size: t.radius * 1.1, color: t.colors ? t.colors[0] : C.grey, shape: SHAPE.tri, rot: k * 0.6, rotSpeed: k * 2, gravity: 1.2, burst: 14 });
            }
          }
          if (g.audio && typeof g.audio.ext === 'function') g.audio.ext(a.kind === 'kaiju' ? 'chompBig' : 'slice', {}, [a.x, a.y || fy, a.z]);
        }
      }
      // walk / wander off after the strike
      const after = a.age - a.strikeTime;
      a.x += a.side * (a.kind === 'kaiju' ? 0.7 : 1.5) * dt;
      if (a.kind === 'samurai') {
        // Step back while bowing to the sliced planet, then turn around (see
        // `a.turn` below) and march off with a forward stride.
        a.walkPhase = (a.walkPhase || 0) + dt * (after > 0.58 ? 11 : -8);
      }
      if (a.kind === 'kaiju') a.walkStep = 7 + Math.floor(after / 0.16);
      if (a.kind === 'kaiju' && after > 0.45 && after < 0.6) {
        for (let b = 0; b < 4; b++) fx(g, a.x, fy + 0.5 + b * 0.1, a.z, 0.2, [0.75, 0.85, 0.4], 0.55, SHAPE.ring, 0, 0.8);
      }
    }
    // body visuals: both the Kaiju and the Samurai are real 3D EXTANIMAL meshes
    // drawn by ext_render.js (like Roboto); here we only advance their
    // animation state and emit the slash ring / bow glint sprite effects.
    if (a.kind === 'kaiju') {
      if (a.chompPulse > 0) a.chompPulse = Math.max(0, a.chompPulse - dt * 2.4);
    } else {
      const slash = a.age - a.strikeTime;
      // 3D samurai animation state: raised katana (armSwing 0) chops down
      // through the strike pose (1), then the samurai bows after the slash
      // and finally turns around (turn 0 -> 1) to march off.
      a.armSwing = slash <= 0 ? 0 : smooth(clamp01(slash / 0.16));
      a.bow = smooth(clamp01((slash - 0.3) / 0.25));
      a.turn = smooth(clamp01((slash - 0.58) / 0.25));
      if (slash > 0 && slash < 0.22) {
        const k = slash / 0.22;
        const ang = -1.1 + Math.min(1, slash / 0.18) * 2.3;
        fx(g, a.x + a.side * 0.7, fy + 0.55, a.z + 0.1, 0.5 * (1 - k * 0.4), C.white, 0.7 * (1 - k), SHAPE.ring, ang, 0.2);
      }
      if (slash > 0.45) {
        fx(g, a.x, fy + 0.68, a.z, 0.06, C.white, 0.7 * clamp01(1 - (slash - 0.45) / 0.5), SHAPE.glow);
      }
    }
  }
}

// ============================================================== main update ==
export function updateWorld(g, ext, dt, fy, time, ctx) {
  const rng = g.rng;

  // transient rings
  for (let i = ext.rings.length - 1; i >= 0; i--) {
    const r = ext.rings[i];
    r.age += dt;
    if (r.age >= r.duration) { ext.rings.splice(i, 1); continue; }
    const k = clamp01(r.age / r.duration);
    const rr = r.r0 + (r.r1 - r.r0) * k;
    const al = (1 - k) * 0.85 * (r.color[3] ?? 1);
    for (let s = 0; s < 12; s++) {
      const ang = (s / 12) * TAU + r.age * 0.6;
      fx(g, r.x + Math.cos(ang) * rr, r.y + Math.sin(ang * 2) * rr * 0.1, r.z + Math.sin(ang) * rr, Math.max(0.03, Math.min(0.4, rr * 0.16)), r.color, al, SHAPE.glow);
    }
  }
  // generic drifting fx items (samurai halves etc.)
  if (!ext.fxItems) ext.fxItems = [];
  for (let i = ext.fxItems.length - 1; i >= 0; i--) {
    const it = ext.fxItems[i];
    it.age += dt;
    it.vy -= (it.gravity ?? 0) * dt;
    it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt;
    it.rot += (it.rotSpeed || 0) * dt;
    if (it.age >= it.life) {
      if (it.burst) burst(g, [it.x, it.y, it.z], it.color, it.burst);
      ext.fxItems.splice(i, 1);
      continue;
    }
    const fade = clamp01(1 - it.age / it.life);
    fx(g, it.x, it.y, it.z, it.size, it.color, 0.45 + 0.5 * fade, it.shape, it.rot, 0.85);
    fx(g, it.x, it.y, it.z, it.size * 0.6, C.white, 0.3 * fade, SHAPE.glow);
  }
  // slime puddles
  for (let i = ext.slime.length - 1; i >= 0; i--) {
    const s = ext.slime[i];
    s.age += dt;
    if (s.age >= s.duration) { ext.slime.splice(i, 1); continue; }
    const al = clamp01((s.duration - s.age) / 1.5) * 0.55;
    fx(g, s.x, s.y + 0.018, s.z, s.r * 2.2, s.color, al, SHAPE.glow, 0, 0.24);
    fx(g, s.x + s.r * 0.4, s.y + 0.02, s.z + s.r * 0.2, s.r, s.color, al, SHAPE.bubble, 0, 0.24);
  }

  // sewing threads
  for (let i = ext.threads.length - 1; i >= 0; i--) {
    const th = ext.threads[i];
    th.age += dt;
    if (th.age >= th.duration || !targetAlive(g, th.a, th.aKind) || !targetAlive(g, th.b, th.bKind)) { ext.threads.splice(i, 1); continue; }
    const A = th.a, B = th.b;
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, mz = (A.z + B.z) / 2;
    let rx = A.x - mx, ry = A.y - my, rz = A.z - mz;
    const dist = Math.hypot(rx, ry, rz) || 0.01;
    const limit = Math.min(0.95, Math.max(0.4, (A.radius || 0.18) + (B.radius || 0.18) + 0.26));
    const k = Math.min(1, limit / dist);
    const ang = dt * 1.4;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const nrx = (rx * ca - rz * sa) * k, nry = ry * k, nrz = (rx * sa + rz * ca) * k;
    if (th.aKind === 'planet') { A.x = mx + nrx; A.y = my + nry; A.z = mz + nrz; A.vx = 0; A.vy = 0; A.vz = 0; }
    else pinShip(A, clamp(mx + nrx, -2.5, 2.5), Math.max(fy + 0.4, my + nry), clamp(mz + nrz, -3.7, 2.2));
    if (th.bKind === 'planet') { B.x = mx - nrx; B.y = my - nry; B.z = mz - nrz; B.vx = 0; B.vy = 0; B.vz = 0; }
    else pinShip(B, clamp(mx - nrx, -2.5, 2.5), Math.max(fy + 0.4, my - nry), clamp(mz - nrz, -3.7, 2.2));
    beam(g, [A.x, A.y, A.z], [B.x, B.y, B.z], C.lime, 0.018, 0.05);
    for (let s = 1; s < 6; s++) {
      const t2 = s / 6;
      fx(g, A.x + (B.x - A.x) * t2, A.y + (B.y - A.y) * t2 + Math.sin(t2 * 12 + time * 8) * 0.035, A.z + (B.z - A.z) * t2, 0.05, s % 2 ? C.lime : C.white, 0.82, SHAPE.square, 0.6, 2.4);
    }
  }

  // porcupine quills
  for (let i = ext.quills.length - 1; i >= 0; i--) {
    const q = ext.quills[i];
    q.age += dt;
    if (!targetAlive(g, q.target, q.kind)) { ext.quills.splice(i, 1); continue; }
    const t = q.target, R = targetRadius(t, q.kind);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.3 + time * 0.5 + q.seed;
      fx(g, t.x + Math.cos(a) * (R + 0.05), t.y + Math.sin(a * 1.7) * 0.15, t.z + Math.sin(a) * (R + 0.05), 0.075, q.color, 0.9, SHAPE.tri, a + 1.2);
    }
    if (q.age >= q.delay) {
      ext.quills.splice(i, 1);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + q.seed;
        const shard = spawnLinear(g, 'porcupineshotgun', [t.x, t.y, t.z], norm3(Math.cos(a) * 0.85, 0.25 + (k % 2) * 0.2, Math.sin(a) * 0.85), null, { speed: 6.5, life: 0.45, radius: 0.05, color: q.color, style: 2, behavior: 'quillShard', damage: 1 });
        shard.hitSet.add(t);
      }
      burst(g, [t.x, t.y, t.z], q.color, 14);
      if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('quillBurst', {}, [t.x, t.y, t.z]);
    }
  }

  // dartboard groups
  for (let i = ext.dartGroups.length - 1; i >= 0; i--) {
    const dg = ext.dartGroups[i];
    dg.age += dt;
    if (!targetAlive(g, dg.target, dg.kind)) { ext.dartGroups.splice(i, 1); continue; }
    const t = dg.target, R = targetRadius(t, dg.kind);
    for (let k = 0; k < Math.min(3, dg.count); k++) {
      const a = k * 2.1 + dg.seed;
      fx(g, t.x + Math.cos(a) * R * 0.55, t.y + 0.09 * k + R * 0.35, t.z + Math.sin(a) * R * 0.55, 0.09, k === 0 ? C.gold : k === 1 ? C.red : C.lime, 0.95, SHAPE.tri, a + 1.2);
    }
    if (dg.count >= 3) {
      dg.countdown -= dt;
      const n = Math.max(1, Math.ceil(dg.countdown / 0.4));
      fx(g, t.x, t.y + R + 0.26, t.z, 0.17 + 0.04 * n, C.gold, 0.9, SHAPE.star, time * 6);
      fx(g, t.x, t.y + R + 0.26, t.z, 0.12 + 0.03 * n, C.white, 0.9, SHAPE.star, -time * 4);
      if (dg.countdown <= 0) {
        const pos = [t.x, t.y, t.z];
        explodeExt(g, pos, 2.1, 2, { color: C.gold, push: 2.3, particles: 28, size: 1.4 });
        if (targetAlive(g, t, dg.kind)) damageTarget(g, t, dg.kind, 3, pos, [0, 0.3, 0.1]);
        ext.dartGroups.splice(i, 1);
      }
    }
  }

  // gardens (cactus / coral reef)
  for (let i = ext.gardens.length - 1; i >= 0; i--) {
    const gd = ext.gardens[i];
    gd.age += dt;
    if (gd.age >= gd.duration) { ext.gardens.splice(i, 1); continue; }
    const gr = smooth(clamp01(gd.age / 0.6));
    const fade = clamp01((gd.duration - gd.age) / 1.2);
    // The cactus / coral bodies are 3D meshes drawn by ext_render.js from
    // ext.gardens via the EXTPLANT program; sprites below are ambience only.
    if (gd.kind === 'cactus') {
      const bloom = clamp01((gd.age - 0.5) / 1.2);
      // flower glow + drifting pollen motes around the 3D cactus
      fx(g, gd.x, gd.y + 0.67 * gr, gd.z, 0.1 * bloom, [1.0, 0.42, 0.62], 0.9 * fade, SHAPE.star, gd.seed + time * 0.2);
      fx(g, gd.x, gd.y + 0.69 * gr, gd.z, 0.06 * bloom, C.gold, 0.9 * fade, SHAPE.glow);
      for (let k = 0; k < 3; k++) {
        const a = gd.seed + k * 2.1 + time * 0.5;
        const rr = 0.2 + 0.08 * k;
        fx(g, gd.x + Math.cos(a) * rr * gr, gd.y + (0.28 + 0.14 * k) * gr, gd.z + Math.sin(a) * rr * gr, 0.035, k % 2 ? C.gold : [1.0, 0.6, 0.75], 0.8 * fade * bloom, SHAPE.glow);
      }
    } else {
      // The tiny fish circling each coral reef are real 3D fish meshes drawn by
      // ext_render.js (EXTANIMAL program); only the floor glow and bubbles stay sprites.
      fx(g, gd.x, gd.y + 0.14 * gr, gd.z, 0.34 * gr, [0.2, 0.8, 0.8], 0.35 * fade, SHAPE.ring, gd.seed, 0.3);
      for (let k = 0; k < 3; k++) {
        const a = gd.seed * 2 + k * 2.1 + time * 0.4;
        const by = gd.y + ((time * 0.12 + k * 0.23) % 0.55) * gr + 0.12;
        fx(g, gd.x + Math.cos(a) * 0.16 * gr, by, gd.z + Math.sin(a) * 0.16 * gr, 0.035, C.bubble, 0.65 * fade, SHAPE.bubble, time + k);
      }
    }
  }

  updateStaticCling(g, ext, dt, fy, time);
  updateConstellation(g, ext, dt, time);
  updateWobble(g, ext, dt, time);
  updateTornado(g, ext, dt, time);
  updateFireflyButterfly(g, ext, dt, time);

  // ---- companions & actors ----
  updateCompanions(g, ext, dt, fy, time, ctx);
  updateActors(g, ext, dt, fy, time);

  // ---- gravity flip ----
  if (ext.gravityFlip) {
    const gf = ext.gravityFlip;
    gf.age += dt;
    if (gf.age >= gf.duration) {
      for (const p of g.planets) { if (p.extFlipBaseY !== undefined) { p.y = p.extFlipBaseY; delete p.extFlipBaseY; } }
      for (const u of g.powerups) { if (u.extFlipBaseY !== undefined) { u.y = u.extFlipBaseY; delete u.extFlipBaseY; } u.extFlipBaseY = undefined; }
      for (const s of g.ships) { if (s.extFlipBaseY !== undefined) { s.startY = s.extFlipBaseY; delete s.extFlipBaseY; } }
      ext.gravityFlip = null;
    } else {
      const t = gf.age / gf.duration;
      let k;
      if (t < 0.35) k = smooth(t / 0.35);
      else if (t < 0.65) k = 1;
      else k = 1 - smooth((t - 0.65) / 0.35);
      for (const p of g.planets) {
        if (p.extFlipBaseY === undefined) p.extFlipBaseY = p.y;
        const top = ROOM_MAX_Y - p.radius - 0.06;
        p.vx = 0; p.vy = 0; p.vz = 0;
        p.y = p.extFlipBaseY + Math.max(0, top - p.extFlipBaseY) * k;
        fx(g, p.x, p.y - p.radius - 0.05, p.z, p.radius * 1.4, [0.65, 0.5, 1.0], 0.3, SHAPE.ring, time * 2 + p.seed, 0.3);
      }
      for (const u of g.powerups) {
        if (u.extFlipBaseY === undefined) u.extFlipBaseY = u.y;
        u.y = u.extFlipBaseY + (fy + 2.55 - u.extFlipBaseY) * k;
      }
      for (const s of g.ships) {
        if (s.extFlipBaseY === undefined) s.extFlipBaseY = s.startY;
        s.startY = s.extFlipBaseY + 1.3 * k;
      }
    }
  }

  // ---- cloud nine ----
  if (ext.cloudSea) {
    const cs = ext.cloudSea;
    cs.age += dt;
    if (cs.age >= cs.duration) ext.cloudSea = null;
    else {
      const fade = clamp01(cs.age / 1.2) * clamp01((cs.duration - cs.age) / 1.5);
      for (let i = 0; i < 20; i++) {
        const x = -2.7 + (i % 5) * 1.35 + Math.sin(time * 0.5 + i + cs.seed) * 0.25;
        const z = -3.8 + Math.floor(i / 5) * 1.55 + Math.cos(time * 0.4 + i * 1.3) * 0.25;
        const yy = fy + 0.42 + Math.sin(time * 0.9 + i * 1.7) * 0.07;
        fx(g, x, yy, z, 0.62 + 0.1 * Math.sin(i * 2.1), i % 4 === 0 ? C.ice : C.white, 0.42 * fade, SHAPE.puff, i * 0.7, 1, CLOUD_NINE_ANIM);
        fx(g, x + 0.22, yy + 0.1, z - 0.1, 0.42, C.white, 0.38 * fade, SHAPE.puff, i * 1.3, 1, CLOUD_NINE_ANIM);
      }
      for (const p of g.planets) {
        const fc = fy + p.radius + 0.62;
        if (p.y < fc + 0.25 && p.vy < 0) {
          p.vy = -p.vy * 0.72 + 0.65;
          fx(g, p.x, fc - 0.1, p.z, p.radius * 1.9, C.white, 0.6, SHAPE.ring, 0, 0.3);
        }
      }
    }
  }

  // ---- trampoline floor ----
  if (ext.trampoline) {
    const tr = ext.trampoline;
    tr.age += dt;
    if (tr.age >= tr.duration) ext.trampoline = null;
    else {
      const fade = clamp01(tr.age / 0.8) * clamp01((tr.duration - tr.age) / 1.5);
      for (let i = 0; i < 6; i++) {
        const x = -2.35 + i * 0.94;
        const pulse = 0.5 + 0.5 * Math.abs(Math.sin(time * 2.4 + i * 0.8));
        fx(g, x, fy + 0.02, -0.75, 0.46, [0.95, 0.25, 0.3], 0.6 * fade, SHAPE.square, 0, 0.16);
        fx(g, x, fy + 0.026, -0.75, 0.38 - pulse * 0.1, [0.2, 0.55, 0.95], 0.7 * fade, SHAPE.ring, 0, 0.16);
        fx(g, x, fy + 0.03, -0.75, 0.2 + pulse * 0.18, C.white, 0.22 * fade, SHAPE.ring, 0, 0.16);
      }
      for (const p of g.planets) {
        const fc = fy + p.radius;
        // updatePlanetPhysics already bounced the planet with its normal 0.55
        // restitution; the trampoline amplifies that bounce (or kicks resting
        // planets back up) whenever the planet touches the floor.
        if (p.y <= fc + 0.035) {
          const speedUp = Math.abs(p.vy);
          if (p.vy < 0.4 || (p.vy > 0 && speedUp < 3.2)) {
            const up = Math.max(2.1, speedUp * 1.85);
            if (speedUp > 0.3 || Math.hypot(p.vx, p.vz) > 0.05) {
              p.y = fc + 0.012;
              p.vy = up;
              if (p.vx === 0 && p.vz === 0 && Math.hypot(p.vx, p.vz) < 0.01) { p.vx = g.rng.range(-0.4, 0.4); p.vz = g.rng.range(-0.4, 0.4); }
              tr.bounce++;
              fx(g, p.x, fy + 0.04, p.z, p.radius * 2.0, [0.95, 0.35, 0.35], 0.65, SHAPE.ring, 0, 0.3);
            }
          }
        }
      }
      for (const u of g.powerups) {
        if (u.extVy === undefined) u.extVy = 0;
        const fc = fy + 0.35;
        if (u.y <= fc + 0.01) { u.extVy = Math.max(2.4, Math.abs(u.extVy) * 1.05); u.y = fc + 0.02; }
        u.extVy -= 6.5 * dt;
        u.y += u.extVy * dt;
        if (u.y < fc) { u.y = fc; u.extVy = Math.abs(u.extVy) * 0.6; }
        if (u.y > fy + 2.6) { u.y = fy + 2.6; u.extVy = -Math.abs(u.extVy) * 0.4; }
      }
    }
  }

  // ---- wormholes ----
  for (let i = ext.wormholes.length - 1; i >= 0; i--) {
    const w = ext.wormholes[i];
    w.age += dt;
    if (w.age >= w.duration) { ext.wormholes.splice(i, 1); continue; }
    const fade = clamp01(w.age / 0.6) * clamp01((w.duration - w.age) / 1.5);
    // portals: vertical rainbow rings with swirling rim
    for (const [px, pal] of [[w.x1, [C.cyan, C.blue, C.violet, C.pink]], [w.x2, [C.pink, C.orange, C.gold, C.lime]]]) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU + time * (px < 0 ? 1.8 : -1.8);
        const rr = 0.46 + 0.03 * Math.sin(time * 5 + k);
        fx(g, px, w.y + Math.sin(a) * rr, w.z + Math.cos(a) * rr, 0.13, pal[k % 4], 0.85 * fade, SHAPE.glow, a);
        fx(g, px + 0.01, w.y + Math.sin(a) * rr * 0.55, w.z + Math.cos(a) * rr * 0.55, 0.09, pal[(k + 2) % 4], 0.7 * fade, SHAPE.glow, -a);
      }
      fx(g, px, w.y, w.z, 0.38 + 0.05 * Math.sin(time * 6), px < 0 ? C.cyan : C.pink, 0.55 * fade, SHAPE.glow, 0, 1.2);
      fx(g, px, w.y, w.z, 0.44, px < 0 ? C.cyan : C.pink, 0.7 * fade, SHAPE.spiral, time * (px < 0 ? 2.2 : -2.2), 1.1);
      fx(g, px, w.y, w.z, 0.62, C.white, 0.3 * fade, SHAPE.ring, time, 1.15);
    }
    const tele = (obj, kind) => {
      if (obj.extWormCooldown && obj.extWormCooldown > 0) { obj.extWormCooldown -= dt; return; }
      const near1 = Math.hypot(obj.x - w.x1, obj.y - w.y, obj.z - w.z) < 0.5;
      const near2 = Math.hypot(obj.x - w.x2, obj.y - w.y, obj.z - w.z) < 0.5;
      if (near1 || near2) {
        const toX = near1 ? w.x2 : w.x1;
        const nx = toX + (near1 ? 0.62 : -0.62);
        if (kind === 'planet') {
          obj.x = clamp(nx, ROOM_X[0] + obj.radius, ROOM_X[1] - obj.radius);
          obj.y = Math.max(fy + obj.radius, w.y);
        } else if (kind === 'ship') {
          pinShip(obj, clamp(nx, -2.5, 2.5), w.y, w.z);
        } else {
          obj.x = clamp(nx, -2.6, 2.6); obj.y = w.y;
        }
        obj.extWormCooldown = 0.9;
        burst(g, [toX, w.y, w.z], near1 ? C.pink : C.cyan, 14);
        fx(g, toX, w.y, w.z, 0.5, [1, 1, 1], 0.6, SHAPE.ring, 0, 1.2);
        if (g.audio && typeof g.audio.ext === 'function') g.audio.ext('wormhole', {}, [toX, w.y, w.z]);
      }
    };
    for (const p of g.planets) tele(p, 'planet');
    for (const s of g.ships) tele(s, 'ship');
    for (const u of g.powerups) tele(u, 'powerup');
  }

  // ---- target effects / makeovers ----
  updateTargetEffects(g, ext, dt, fy, time);

  // ---- weather / showers ----
  updateWeather(g, ext, dt, fy, time);
  updateShower(g, ext, dt, fy, time);
  updateTrees(g, ext, dt, fy, time);
  updateVolcano(g, ext, dt, fy, time);
  updateSlotMachine(g, ext, dt, fy, time);
  updateMeteorStrike(g, ext, dt, fy, time);
  updateConga(g, ext, dt, time);
  updateDescent(g, ext, dt, fy, time);
  updateBungee(g, ext, dt, fy, time);
  updateBreakdance(g, ext, dt, fy, time);
  updateTalentShow(g, ext, dt, fy, time);
  updateKaraoke(g, ext, dt, fy, time);
  updateMoons(g, ext, dt, time);

  // ---- kaleidoscope mirrored planets ----
  if (ext.kaleidoscope) {
    const kk = ext.kaleidoscope;
    kk.age += dt;
    if (kk.age >= kk.duration) { ext.kaleidoscope = null; }
    else {
      const fade = clamp01(kk.age / 0.8) * clamp01((kk.duration - kk.age) / 1.2);
      for (const cp of kk.copies) {
        if (!targetAlive(g, cp.planet, 'planet')) continue;
        const p = cp.planet;
        for (let m = 0; m < 3; m++) {
          const a = time * 0.5 + cp.phase + (m / 3) * TAU;
          const rr = 0.9 * cp.ring;
          const cols = m === 0 ? p.colors?.[0] : m === 1 ? p.colors?.[1] : p.colors?.[2] || C.cyan;
          fx(g, p.x + Math.cos(a) * rr, p.y + Math.sin(a * 1.3) * 0.5, p.z + Math.sin(a) * rr - 0.3, p.radius * 1.6, cols || C.cyan, 0.38 * fade, SHAPE.ring, a, 0.95);
          fx(g, p.x + Math.cos(a) * rr, p.y + Math.sin(a * 1.3) * 0.5, p.z + Math.sin(a) * rr - 0.3, p.radius * 1.3, cols || C.cyan, 0.3 * fade, SHAPE.glow);
        }
      }
      // prism shard sprites around the room
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU + time * 0.25;
        const rr = 1.5 + (i % 3) * 0.55;
        fx(g, Math.cos(a) * rr, 1.5 + Math.sin(i * 2.1 + time * 0.6) * 0.8, Math.sin(a) * rr - 0.6, 0.2 + 0.1 * (i % 3), [C.cyan, C.pink, C.gold, C.violet, C.lime][i % 5], 0.45 * fade, SHAPE.tri, a + i);
      }
    }
  }

  // ---- stage curtains / filters extras ----
  if (ext.makeover) {
    // subtle sparkle dust while a makeover is active
    if (rng.next() < 0.5 * dt * 60) {
      const p = g.planets[Math.floor(rng.next() * g.planets.length)];
      if (p) fx(g, p.x + rng.range(-1, 1) * p.radius, p.y + rng.range(-1, 1) * p.radius, p.z + rng.range(-1, 1) * p.radius, 0.06, C.white, 0.6, SHAPE.star, rng.range(0, 6));
    }
  }
  if (ext.overdrive && rng.next() < 0.6) {
    fx(g, rng.range(-2.4, 2.4), rng.range(0.3, 2.6), rng.range(-3.4, 2.0), rng.range(0.05, 0.11), rng.next() < 0.5 ? C.cyan : C.pink, 0.55, SHAPE.glow);
  }
  if (ext.filter && ext.filter.kind === 'comic') {
    if (!ext.comicTimer || ext.comicTimer <= 0) {
      ext.comicTimer = 0.55;
      const words = [C.yellow, C.red, C.cyan, C.pink];
      const p = g.planets[Math.floor(rng.next() * g.planets.length)];
      ext.comicBurst = { x: p ? p.x : rng.range(-1.5, 1.5), y: p ? p.y + 0.5 : rng.range(1, 2), z: p ? p.z : -1.2, color: words[Math.floor(rng.next() * words.length)], age: 0 };
    }
    ext.comicTimer -= dt;
    if (ext.comicBurst) {
      ext.comicBurst.age += dt;
      const cb = ext.comicBurst;
      if (cb.age > 0.4) ext.comicBurst = null;
      else fx(g, cb.x, cb.y + cb.age * 0.6, cb.z, 0.45, cb.color, 0.95, SHAPE.star, cb.age * 5);
    }
  } else if (ext.comicBurst) {
    // Filter ended while a comic burst was mid-life: clear the stale record so
    // nothing is left behind for the next frame check.
    ext.comicBurst = null;
  }
}
