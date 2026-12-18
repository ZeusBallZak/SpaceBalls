// Fireball atlas + explosion sprite tests: `node tests/explosions.test.mjs`
import assert from 'node:assert/strict';
import { createRng } from '../src/rng.js';
import { createFireballAtlas } from '../src/fireball.js';
import { ExplosionSprites } from '../src/explosions.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

function frameStats(atlas, f) {
  const fs = atlas.frameSize;
  const cx = (f % atlas.cols) * fs;
  const cy = Math.floor(f / atlas.cols) * fs;
  let sumLum = 0;
  let sumAlpha = 0;
  let maxLum = 0;
  let centerR = 0, centerG = 0, centerB = 0, centerA = 0;
  let nonzero = 0;
  let visible = 0;
  for (let y = 0; y < fs; y++) {
    for (let x = 0; x < fs; x++) {
      const o = ((cy + y) * atlas.width + (cx + x)) * 4;
      const r = atlas.data[o], g = atlas.data[o + 1], b = atlas.data[o + 2], a = atlas.data[o + 3];
      const lum = r + g + b;
      sumLum += lum;
      sumAlpha += a;
      if (lum > maxLum) maxLum = lum;
      if (a > 0 || lum > 0) nonzero++;
      if (a > 30) visible++;
      if (x === fs / 2 && y === fs / 2) {
        centerR = r; centerG = g; centerB = b; centerA = a;
      }
    }
  }
  return {
    frame: f,
    sumLum,
    sumAlpha,
    avgLum: sumLum / (r0(fs) * 3),
    maxLum,
    centerR, centerG, centerB, centerA,
    nonzero,
    visible,
    corner: (() => {
      const o = (cy * atlas.width + cx) * 4;
      return [atlas.data[o], atlas.data[o + 1], atlas.data[o + 2], atlas.data[o + 3]];
    })(),
  };
}
function r0(fs) {
  return fs * fs;
}

const atlas = createFireballAtlas({ frames: 16, frameSize: 64, cols: 4 });

test('fireball atlas has a 4x4 layout of 16 RGBA frames', () => {
  assert.equal(atlas.frames, 16);
  assert.equal(atlas.cols, 4);
  assert.equal(atlas.rows, 4);
  assert.equal(atlas.frameSize, 64);
  assert.equal(atlas.width, 256);
  assert.equal(atlas.height, 256);
  assert.equal(atlas.data.length, 256 * 256 * 4);
  assert.ok(atlas.data instanceof Uint8Array);
});

test('every fireball frame has visible pixels and the quad corners are transparent', () => {
  for (let f = 0; f < atlas.frames; f++) {
    const s = frameStats(atlas, f);
    assert.ok(s.nonzero > 200, `frame ${f} should contain visible fire (pixels: ${s.nonzero})`);
    assert.ok(s.sumAlpha > 0, `frame ${f} alpha`);
    assert.deepEqual(s.corner, [0, 0, 0, 0], `frame ${f} corner should be fully transparent`);
  }
});

test('fireball starts as a white-hot flash, burns orange/yellow, then cools and fades', () => {
  const s0 = frameStats(atlas, 0);
  const sMid = frameStats(atlas, 6);
  const sLate = frameStats(atlas, 11);
  const sLast = frameStats(atlas, 15);

  // frame 0: bright white-hot core (r,g,b all high, near white)
  assert.ok(s0.centerR > 200 && s0.centerG > 190 && s0.centerB > 150, `frame0 core: ${JSON.stringify(s0)}`);
  assert.ok(s0.centerA > 200, 'frame 0 core alpha');
  // mid frame: hot orange/yellow (red dominant, decent green, low blue)
  assert.ok(sMid.centerR > 200, 'mid frame red channel');
  assert.ok(sMid.centerR >= sMid.centerG && sMid.centerG > sMid.centerB, 'mid frame should be in the orange/yellow range');
  // energy peaks during the burn and decays afterwards
  assert.ok(sMid.sumLum > s0.sumLum, `fireball should grow (f0 ${s0.sumLum} -> f6 ${sMid.sumLum})`);
  assert.ok(sLate.sumLum < sMid.sumLum, 'late frame cools down');
  assert.ok(sLast.sumLum < sMid.sumLum * 0.4, 'last frame is mostly faded smoke');
  assert.ok(sLast.sumAlpha < sMid.sumAlpha * 0.4, 'last frame alpha fades out');
  // the visibly burning area grows as the fireball expands (frame 0's
  // pixels are mostly the small, very bright flash)
  const s4 = frameStats(atlas, 4);
  const s6 = frameStats(atlas, 6);
  assert.ok(s4.visible > s0.visible * 1.4, `fireball expands (${s0.visible} -> ${s4.visible})`);
  assert.ok(s6.visible > s4.visible * 1.25, `fireball keeps expanding (${s4.visible} -> ${s6.visible})`);
});

test('ExplosionSprites spawns a main fireball plus two delayed side fireballs and culls them', () => {
  const rng = createRng(77);
  const sprites = new ExplosionSprites({ rng });
  sprites.spawn([1, 1.5, -2], { size: 1.0, life: 0.9 });
  assert.equal(sprites.sprites.length, 3);
  const [main, a, b] = sprites.sprites;
  assert.equal(main.age, 0, 'main sprite starts immediately');
  assert.equal(main.life, 0.9);
  assert.equal(main.size, 1.0);
  assert.ok(main.x === 1 && main.y === 1.5 && main.z === -2);
  for (const side of [a, b]) {
    assert.ok(side.age < 0, 'side fireballs are delayed');
    assert.ok(side.size < main.size, 'side fireballs are smaller');
    assert.ok(side.life < main.life, 'side fireballs are shorter lived');
    assert.ok(Math.hypot(side.x - 1, side.z + 2) <= 0.25, 'side fireballs stay near the explosion');
  }
  assert.ok(Math.abs(main.rotSpin) <= 0.7);

  // update: delayed sprites start negative and become active after their delay
  const delay = -a.age;
  sprites.update(delay * 0.5);
  assert.ok(a.age < 0, 'still waiting at half the delay');
  sprites.update(delay * 0.5 + 1e-4);
  assert.ok(a.age >= 0, 'active after the delay');

  // after the main lifetime, everything is gone
  for (let i = 0; i < 120; i++) sprites.update(1 / 60);
  assert.equal(sprites.sprites.length, 0);

  // clear() empties immediately
  sprites.spawn([0, 1, -1]);
  sprites.spawn([0.2, 1.2, -1.2]);
  assert.equal(sprites.sprites.length, 6);
  sprites.clear();
  assert.equal(sprites.sprites.length, 0);
});

test('ExplosionSprites caps the number of live sprites', () => {
  const rng = createRng(5);
  const sprites = new ExplosionSprites({ rng, maxSprites: 5 });
  for (let i = 0; i < 6; i++) sprites.spawn([i, 1, -2]);
  assert.equal(sprites.sprites.length, 5);
});

console.log(`\n${passed} fireball/explosion tests passed.`);
