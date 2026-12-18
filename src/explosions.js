// Camera-facing explosion fireball sprites (flipbook animation of the
// procedurally generated fireball atlas in fireball.js).
//
// Every planet explosion spawns a main fireball plus two smaller, slightly
// delayed side fireballs at random offsets. The renderer draws each sprite as
// a billboard quad (facing the viewer) and advances through the atlas frames
// over the sprite's lifetime.

export class ExplosionSprites {
  constructor({ rng, maxSprites = 48 }) {
    this.rng = rng;
    this.sprites = [];
    this.maxSprites = maxSprites;
  }

  clear() {
    this.sprites.length = 0;
  }

  // pos: [x, y, z] in world metres. size: billboard width in metres (the
  // fireball inside the frame grows to roughly 90% of it). life: seconds.
  spawn(pos, { size = 1.0, life = 0.9 } = {}) {
    const rng = this.rng;
    const [x, y, z] = pos;
    const mainSize = size;
    const mainLife = life;
    this.add(x, y, z, mainSize, mainLife, 0, rng.range(0, Math.PI * 2));

    // two smaller fireballs kicking out sideways for a chunkier silhouette
    for (let i = 0; i < 2; i++) {
      const a = rng.range(0, Math.PI * 2);
      const off = size * rng.range(0.12, 0.22);
      this.add(
        x + Math.cos(a) * off,
        y + rng.range(-0.08, 0.17) * size,
        z + Math.sin(a) * off,
        size * 0.52 * rng.range(0.85, 1.15),
        life * rng.range(0.6, 0.8),
        rng.range(0.02, 0.09),
        rng.range(0, Math.PI * 2)
      );
    }
  }

  add(x, y, z, size, life, delay, rotBase) {
    if (this.sprites.length >= this.maxSprites) this.sprites.shift();
    this.sprites.push({
      x,
      y,
      z,
      size,
      life,
      delay,
      age: delay > 0 ? -delay : 0, // negative age = waiting for its delay
      rotBase,
      rotSpin: this.rng.range(-0.7, 0.7),
    });
  }

  update(dt) {
    const arr = this.sprites;
    for (let i = arr.length - 1; i >= 0; i--) {
      const s = arr[i];
      s.age += dt;
      if (s.age >= s.life) {
        arr[i] = arr[arr.length - 1];
        arr.pop();
      }
    }
  }
}
