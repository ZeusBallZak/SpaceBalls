// Lightweight particle + beam effects. All coordinates are world metres.

export class Effects {
  constructor() {
    this.particles = [];
    this.beams = [];
    this.maxParticles = 1500;
    this.maxBeams = 80;
  }

  reset() {
    this.particles.length = 0;
    this.beams.length = 0;
  }

  addParticle(p) {
    if (this.particles.length >= this.maxParticles) return;
    this.particles.push(p);
  }

  addBeam(p0, p1, color, width, life) {
    if (this.beams.length >= this.maxBeams) this.beams.shift();
    this.beams.push({ p0, p1, color, width, life, maxLife: life });
  }

  // scale (default 1) shrinks the whole burst: spaceships explode at 0.5x.
  spawnExplosion(center, palette, rng, scale = 1) {
    const [cx, cy, cz] = center;
    const k = Math.max(0.1, scale);
    const cnt = (n) => Math.max(4, Math.round(n * Math.max(0.45, k)));
    const randDir = () => {
      // uniform direction on the sphere
      const z = rng.range(-1, 1);
      const a = rng.range(0, Math.PI * 2);
      const r = Math.sqrt(Math.max(0, 1 - z * z));
      return [r * Math.cos(a), z, r * Math.sin(a)];
    };

    // 1) flash
    this.addParticle({
      x: cx, y: cy, z: cz, vx: 0, vy: 0, vz: 0,
      size: 0.42 * k, r: 1, g: 0.96, b: 0.88, a: 1.1,
      life: 0.17, maxLife: 0.17, drag: 0, gravity: 0,
    });

    // 2) hot dust kicked off the surface (solid chunks are handled by the
    //    DebrisSystem for planets)
    const dustCount = cnt(22);
    for (let i = 0; i < dustCount; i++) {
      const d = randDir();
      const speed = rng.range(0.5, 2.4) * k;
      const col = palette[rng.int(0, palette.length - 1)];
      const life = rng.range(0.4, 0.85);
      this.addParticle({
        x: cx + d[0] * 0.05 * k, y: cy + d[1] * 0.05 * k, z: cz + d[2] * 0.05 * k,
        vx: d[0] * speed, vy: d[1] * speed, vz: d[2] * speed,
        size: rng.range(0.016, 0.042) * k,
        r: col[0], g: col[1], b: col[2], a: 1.0,
        life, maxLife: life, drag: 1.5, gravity: 0.45,
      });
    }

    // 3) white-hot fast sparks
    const sparkCount = cnt(14);
    for (let i = 0; i < sparkCount; i++) {
      const d = randDir();
      const speed = rng.range(1.4, 3.4) * k;
      const life = rng.range(0.22, 0.5);
      this.addParticle({
        x: cx, y: cy, z: cz,
        vx: d[0] * speed, vy: d[1] * speed, vz: d[2] * speed,
        size: rng.range(0.012, 0.028) * k,
        r: 1, g: rng.range(0.9, 1), b: rng.range(0.75, 1), a: 1.2,
        life, maxLife: life, drag: 2.2, gravity: 0,
      });
    }

    // 4) slow embers
    const emberCount = cnt(8);
    for (let i = 0; i < emberCount; i++) {
      const d = randDir();
      const speed = rng.range(0.15, 0.8) * k;
      const col = palette[rng.int(0, palette.length - 1)];
      const life = rng.range(0.9, 1.55);
      this.addParticle({
        x: cx + d[0] * 0.08 * k, y: cy + d[1] * 0.08 * k, z: cz + d[2] * 0.08 * k,
        vx: d[0] * speed, vy: d[1] * speed + 0.12 * k, vz: d[2] * speed,
        size: rng.range(0.02, 0.036) * k,
        r: col[0], g: col[1], b: col[2], a: 0.85,
        life, maxLife: life, drag: 0.7, gravity: 0.55,
      });
    }
  }

  // Coloured radial burst used when a weapon powerup is collected.
  spawnColorBurst(pos, color, count = 26, rng = null) {
    if (!rng) return;
    const [cx, cy, cz] = pos;
    this.addParticle({
      x: cx, y: cy, z: cz, vx: 0, vy: 0, vz: 0,
      size: 0.32, r: color[0], g: color[1], b: color[2], a: 1.0,
      life: 0.2, maxLife: 0.2, drag: 0, gravity: 0,
    });
    for (let i = 0; i < count; i++) {
      const z = rng.range(-1, 1);
      const a = rng.range(0, Math.PI * 2);
      const rr = Math.sqrt(Math.max(0, 1 - z * z));
      const speed = rng.range(0.4, 1.6);
      const life = rng.range(0.35, 0.75);
      this.addParticle({
        x: cx, y: cy, z: cz,
        vx: rr * Math.cos(a) * speed,
        vy: z * speed,
        vz: rr * Math.sin(a) * speed,
        size: rng.range(0.018, 0.042),
        r: color[0], g: color[1], b: color[2], a: 1.1,
        life, maxLife: life, drag: 2.0, gravity: 0.2,
      });
    }
  }

  // Small puff of dust / sparks when a solid chunk slams into something.
  spawnDust(pos, palette, strength = 0.6, rng = null) {
    if (!rng) return;
    const [cx, cy, cz] = pos;
    const count = 3 + Math.floor(strength * 4);
    for (let i = 0; i < count; i++) {
      const a = rng.range(0, Math.PI * 2);
      const up = rng.range(0.2, 0.9);
      const speed = rng.range(0.2, 0.7) * (0.6 + strength);
      const col = palette ? palette[Math.floor(rng.next() * palette.length)] : [0.8, 0.8, 0.8];
      const life = rng.range(0.25, 0.55);
      this.addParticle({
        x: cx,
        y: cy,
        z: cz,
        vx: Math.cos(a) * speed,
        vy: up * speed,
        vz: Math.sin(a) * speed,
        size: rng.range(0.012, 0.026),
        r: col[0],
        g: col[1],
        b: col[2],
        a: 0.7,
        life,
        maxLife: life,
        drag: 1.8,
        gravity: 0.9,
      });
    }
  }

  update(dt) {
    const parts = this.particles;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        parts[i] = parts[parts.length - 1];
        parts.pop();
        continue;
      }
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vy = p.vy * damp - p.gravity * dt;
      p.vz *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }

    const beams = this.beams;
    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].life -= dt;
      if (beams[i].life <= 0) {
        beams[i] = beams[beams.length - 1];
        beams.pop();
      }
    }
  }
}
