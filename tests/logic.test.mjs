// Dependency-free logic tests: `node tests/logic.test.mjs`
import assert from 'node:assert/strict';
import { createRng } from '../src/rng.js';
import { m4invert, m4mul, m4perspective, m4lookAt, m4transformPoint, quatRotate } from '../src/math.js';
import {
  generateStars,
  measureSpacing,
  STAR_RAISE,
  STAR_LOWER_EXTENSION,
  STAR_FLOOR_MARGIN,
  starFieldMinY,
} from '../src/stars.js';
import { RoomMap } from '../src/room-map.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

// ------------------------------------------------------------------ math ---
test('mat4 inverse round-trips a perspective * lookAt matrix', () => {
  const eye = [0.3, 1.6, 0.4];
  const view = m4lookAt(eye, [0.3, 1.5, -1.0], [0, 1, 0]);
  const proj = m4perspective(Math.PI / 3, 1.6, 0.05, 80);
  const vp = m4mul(proj, view);
  const inv = m4invert(vp);
  const id = m4mul(vp, inv);
  for (let i = 0; i < 16; i++) {
    const expected = i % 5 === 0 ? 1 : 0;
    assert.ok(Math.abs(id[i] - expected) < 1e-4, `identity mismatch at ${i}: ${id[i]}`);
  }
  // A point 2 m along the camera axis should land on view-space (0, 0, -2)
  const target = [0.3, 1.5, -1.0];
  const dl = Math.hypot(target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]);
  const axisPoint = [
    eye[0] + ((target[0] - eye[0]) / dl) * 2.0,
    eye[1] + ((target[1] - eye[1]) / dl) * 2.0,
    eye[2] + ((target[2] - eye[2]) / dl) * 2.0,
  ];
  const p = m4transformPoint(view, axisPoint[0], axisPoint[1], axisPoint[2]);
  assert.ok(Math.abs(p[0]) < 1e-5 && Math.abs(p[1]) < 1e-5);
  assert.ok(Math.abs(p[2] + 2.0) < 1e-5);
});

test('quatRotate rotates -Z to -Z for identity and +X for a 90° Y rotation', () => {
  const a = quatRotate([0, 0, 0, 1], [0, 0, -1]);
  assert.ok(Math.hypot(a[0], a[1], a[2] + 1) < 1e-6);
  const s = Math.sin(Math.PI / 4);
  const b = quatRotate([0, s, 0, Math.cos(Math.PI / 4)], [0, 0, -1]);
  assert.ok(Math.abs(b[0] + 1) < 1e-5, `expected -X, got ${b}`);
});

// ---------------------------------------------------------------- stars ---
const roomBox = { minX: -3.2, maxX: 3.2, minY: 0.2, maxY: 2.75, minZ: -3.2, maxZ: 3.2 };

test('star field fills the room organically with every star 30-60 cm from its nearest neighbour', () => {
  const rng = createRng(1234);
  const field = generateStars({
    rng,
    isFree: (x, y, z) => {
      // room minus a big furniture block in one corner
      if (x > 0.8 && x < 2.4 && z > 0.2 && z < 1.8 && y < 2.0) return false;
      return true;
    },
    bounds: roomBox,
  });
  const sp = measureSpacing(field.points);
  assert.ok(field.count > 600, `expected a dense field, got ${field.count}`);
  assert.ok(sp.min >= 0.3 - 1e-9, `min spacing ${sp.min} should be >= 0.30`);
  assert.ok(sp.max <= 0.6 + 1e-9, `max spacing ${sp.max} should be <= 0.60`);
  console.log(`      ${field.count} stars, spacing ${sp.min.toFixed(3)}–${sp.max.toFixed(3)} m`);
  // no star inside the furniture block
  for (const p of field.points) {
    assert.ok(!(p.x > 0.8 && p.x < 2.4 && p.z > 0.2 && p.z < 1.8 && p.y < 2.0));
  }
});

test('star spacing is random and organic across 30-60 cm in all 3D directions (not a jittered lattice)', () => {
  const field = generateStars({
    rng: createRng(1234),
    isFree: (x, y, z) => !(x > 0.8 && x < 2.4 && z > 0.2 && z < 1.8 && y < 2.0),
    bounds: roomBox,
  });
  const pts = field.points;
  const nn = [];
  let sumAbsX = 0, sumAbsY = 0, sumAbsZ = 0;
  let pairs3D = 0;
  for (let i = 0; i < pts.length; i++) {
    let best = Infinity;
    let bx = 0, by = 0, bz = 0;
    for (let j = 0; j < pts.length; j++) {
      if (i === j) continue;
      const dx = pts[i].x - pts[j].x;
      const dy = pts[i].y - pts[j].y;
      const dz = pts[i].z - pts[j].z;
      const d = Math.hypot(dx, dy, dz);
      assert.ok(d >= 0.3 - 1e-9, `hard minimum 30 cm violated: ${d}`);
      if (d < best) {
        best = d;
        bx = dx; by = dy; bz = dz;
      }
    }
    nn.push(best);
    assert.ok(best <= 0.6 + 1e-9, `nearest neighbour beyond 60 cm: ${best}`);
    sumAbsX += Math.abs(bx) / best;
    sumAbsY += Math.abs(by) / best;
    sumAbsZ += Math.abs(bz) / best;
    // nearest neighbour uses all three axes (not confined to a plane or line)
    if (Math.abs(bx) > 0.05 && Math.abs(by) > 0.05 && Math.abs(bz) > 0.05) pairs3D++;
  }
  const mean = nn.reduce((a, b) => a + b, 0) / nn.length;
  const sd = Math.sqrt(nn.reduce((a, b) => a + (b - mean) ** 2, 0) / nn.length);
  const sorted = nn.slice().sort((a, b) => a - b);
  const q = (p) => sorted[Math.floor(p * (sorted.length - 1))];
  // random spread across the whole 30-60 cm band (not clustered near 30 or ~36)
  assert.ok(mean > 0.38 && mean < 0.48, `average nearest spacing ${mean.toFixed(3)} m should sit mid-band`);
  assert.ok(q(0.5) > 0.37 && q(0.5) < 0.48, `median spacing ${q(0.5).toFixed(3)} m`);
  assert.ok(sd > 0.045, `spacing varies organically (std dev ${sd.toFixed(3)} m)`);
  const nearMin = nn.filter((d) => d <= 0.38).length / nn.length;
  const wide = nn.filter((d) => d >= 0.46).length / nn.length;
  assert.ok(nearMin > 0.12, `a real share of tighter 30-38 cm gaps (${(nearMin * 100).toFixed(0)}%)`);
  assert.ok(wide > 0.15, `a real share of wide 46-60 cm gaps (${(wide * 100).toFixed(0)}%)`);
  // 3D isotropic: nearest-neighbour vectors point roughly equally along X, Y and Z
  const ax = sumAbsX / pts.length, ay = sumAbsY / pts.length, az = sumAbsZ / pts.length;
  for (const [name, v] of [['x', ax], ['y', ay], ['z', az]]) {
    assert.ok(v > 0.36 && v < 0.64, `nearest-neighbour directions are 3D-isotropic along ${name} (${v.toFixed(2)})`);
  }
  assert.ok(pairs3D / pts.length > 0.5, 'most nearest-neighbour links differ in all three axes');
  console.log(
    `      organic spacing: min ${sorted[0].toFixed(3)}, median ${q(0.5).toFixed(3)}, max ${sorted[sorted.length - 1].toFixed(3)}, mean ${mean.toFixed(3)}, sd ${sd.toFixed(3)}; gaps <=38cm ${(nearMin * 100).toFixed(0)}%, >=46cm ${(wide * 100).toFixed(0)}%`
  );
});

test('spacing still holds after arbitrary holes are carved out', () => {
  const rng = createRng(99);
  const field = generateStars({
    rng,
    isFree: (x, y, z) => Math.sin(x * 2.1) + Math.cos(z * 1.7) + Math.sin(y * 3.1 + x) > -0.4,
    bounds: roomBox,
  });
  const sp = measureSpacing(field.points);
  assert.ok(field.count > 200, `expected a healthy field, got ${field.count}`);
  assert.ok(sp.min >= 0.3 - 1e-9, `min spacing ${sp.min}`);
  assert.ok(sp.max <= 0.6 + 1e-9, `max spacing ${sp.max}`);
  console.log(`      ${field.count} stars, spacing ${sp.min.toFixed(3)}–${sp.max.toFixed(3)} m`);
});

test('lowering the star-field lower bound by 1 m spawns more stars, keeping 30-60 cm spacing', () => {
  assert.equal(STAR_RAISE, 0.5);
  assert.equal(STAR_LOWER_EXTENSION, 1.0);
  const make = (minY) =>
    generateStars({
      rng: createRng(4242),
      isFree: () => true,
      bounds: { minX: -2.6, maxX: 2.6, minY, maxY: 2.6 + STAR_RAISE, minZ: -3.3, maxZ: 0.95 },
      clearance: 0.05,
    });
  const oldMin = 0.25 + STAR_RAISE; // previous desktop-preview lower bound = 0.75 m
  const before = make(oldMin);
  const after = make(oldMin - STAR_LOWER_EXTENSION); // new lower bound = -0.25 m
  assert.ok(after.count > before.count + 40, `expected noticeably more stars (${before.count} -> ${after.count})`);
  const sp = measureSpacing(after.points);
  assert.ok(sp.min >= 0.3 - 1e-9, `min spacing ${sp.min}`);
  assert.ok(sp.max <= 0.6 + 1e-9, `max spacing ${sp.max}`);
  const lowerBand = after.points.filter((p) => p.y < oldMin - 1e-9);
  assert.ok(lowerBand.length > 15, `stars in the newly opened 1 m lower band: ${lowerBand.length}`);
  console.log(
    `      ${before.count} -> ${after.count} stars (+${after.count - before.count}); ${lowerBand.length} in the 1 m lower band; spacing ${sp.min.toFixed(3)}–${sp.max.toFixed(3)} m`
  );
});

test('star-field floor is anchored to the actual floor (lowest stars right above it, never below)', () => {
  assert.equal(STAR_FLOOR_MARGIN, 0.12);
  const fy = 0;
  const floorMin = starFieldMinY(fy); // lower generation bound = floor + 0.12 - 0.18
  assert.ok(Math.abs(floorMin + 0.06) < 1e-9, `starFieldMinY(0) = ${floorMin}`);
  // The "1 m lower than the raised floor" bound lies below the real floor, so
  // the floor clamp wins in every mode (here: the desktop-preview bounds).
  const boundsMin = Math.max(0.25 + STAR_RAISE - STAR_LOWER_EXTENSION, floorMin);
  assert.equal(boundsMin, floorMin);
  const previewBounds = { minX: -2.6, maxX: 2.6, minY: boundsMin, maxY: 2.6 + STAR_RAISE, minZ: -3.3, maxZ: 0.95 };
  const field = generateStars({
    rng: createRng(4242),
    isFree: (x, y, z) => y >= fy + 0.04,
    bounds: previewBounds,
    clearance: 0.05,
  });
  let lowest = Infinity;
  for (const p of field.points) {
    lowest = Math.min(lowest, p.y);
    assert.ok(p.y >= fy + 0.04, `a star fell below the floor: y=${p.y}`);
  }
  const nearFloor = field.points.filter((p) => p.y < fy + 0.25).length;
  assert.ok(lowest >= fy + 0.04, `lowest star must not sink into the floor, got ${lowest.toFixed(3)} m`);
  assert.ok(lowest < fy + 0.1, `lowest star must sit right above the floor, got ${lowest.toFixed(3)} m`);
  assert.ok(nearFloor > 30, `stars should fill the floor band (${nearFloor} below 25 cm)`);
  const sp = measureSpacing(field.points);
  assert.ok(sp.min >= 0.3 - 1e-9 && sp.max <= 0.6 + 1e-9, `spacing ${sp.min.toFixed(3)}–${sp.max.toFixed(3)}`);
  assert.ok(field.count > 450, `still a full organic field (${field.count} stars)`);

  // Regression guard: the old raised-only bounds started ~0.86 m above the
  // floor, which is what made the room's floor look 50-100 cm too high.
  const raised = generateStars({
    rng: createRng(4242),
    isFree: () => true,
    bounds: { ...previewBounds, minY: 0.25 + STAR_RAISE },
    clearance: 0.05,
  });
  const raisedLowest = Math.min(...raised.points.map((p) => p.y));
  assert.ok(raisedLowest > 0.7, `raised-only field floats above the floor (${raisedLowest.toFixed(3)} m)`);
  assert.ok(lowest < raisedLowest - 0.6, 'floor-anchored field reaches ~0.7 m lower than the raised-only field');
  console.log(
    `      ${field.count} stars, lowest ${lowest.toFixed(3)} m above floor (raised-only: ${raisedLowest.toFixed(3)} m), ${nearFloor} in the lowest 25 cm; spacing ${sp.min.toFixed(3)}–${sp.max.toFixed(3)} m`
  );
});

// -------------------------------------------------------------- room map ---
test('RoomMap.isAir accepts sparsely scanned air near the floor but rejects occupied voxels and unknown space', () => {
  const room = new RoomMap({ floorY: 0 });
  const v = room.voxel;
  const idxOf = (x, y, z) =>
    Math.floor((x - room.ox) / v) +
    room.nx * (Math.floor((y - room.oy) / v) + room.ny * Math.floor((z - room.oz) / v));
  const set = (x, y, z, val) => {
    const i = idxOf(x, y, z);
    const prev = room.state[i];
    if (prev === 1) room.freeCount--;
    else if (prev === 2) room.occupiedCount--;
    room.state[i] = val;
    if (val === 1) room.freeCount++;
    else if (val === 2) room.occupiedCount++;
  };
  // Observed floor voxels (row 2: y -0.04 .. 0.04) under a 0.6 x 0.4 m patch.
  for (let x = -0.3; x < 0.3; x += v) {
    for (let z = -0.9; z < -0.5; z += v) set(x + 0.03, -0.03, z + 0.03, 2);
  }
  // A single observed-free voxel just above the floor (row 4: y 0.12 .. 0.20),
  // everything around it still unknown - the typical early-scan situation.
  set(0.03, 0.16, -0.68, 1);
  const px = 0.03, py = 0.16, pz = -0.68;
  assert.equal(room.isFree(px, py, pz, 0.07), false, 'strict isFree needs the whole clearance box observed free');
  assert.equal(room.isAir(px, py, pz, 0.07), true, 'isAir accepts the sparsely scanned air voxel');
  // unknown voxel (never observed, e.g. behind a wall): rejected
  assert.equal(room.isAir(0.5, 0.16, -0.68, 0.07), false, 'unknown space is not air');
  // occupied voxel within the clearance box: rejected
  set(0.03, 0.16, -0.6, 2);
  assert.equal(room.isAir(px, py, pz, 0.07), false, 'an occupied voxel within clearance rejects the point');
  set(0.03, 0.16, -0.6, 0);
  assert.equal(room.isAir(px, py, pz, 0.07), true, 'air again once the obstacle is gone');
  // own voxel occupied: rejected
  set(px, py, pz, 2);
  assert.equal(room.isAir(px, py, pz, 0.07), false, 'occupied own voxel is not air');
  // out of grid: rejected
  assert.equal(room.isAir(0, 10, 0, 0.07), false, 'above the grid is not air');
});

test('RoomMap marks free space in front of a depth wall and rejects space behind it', () => {
  // Camera at origin looking down -Z, standard GL-style perspective looking down -Z.
  const proj = m4perspective(Math.PI / 3, 1.0, 0.1, 10);
  const view = {
    projectionMatrix: proj,
    transform: {
      // camera-to-world matrix: eye at (0, 1.6, 0) looking toward -Z
      matrix: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1.6, 0, 1]),
    },
  };
  const dw = 64;
  const dh = 48;
  const planeMeters = 2.0;
  const rawToMeters = 0.001;
  const info = {
    width: dw,
    height: dh,
    rawValueToMeters: rawToMeters,
    normDepthBufferFromNormView: { matrix: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]) },
  };
  const raw = Math.round(planeMeters / rawToMeters);
  const room = new RoomMap({ floorY: 0 });
  // a few frames at slightly different views (same geometry here is fine)
  for (let i = 0; i < 4; i++) room.addDepthFrame(view, info, () => raw);

  assert.ok(room.freeCount > 500, `free voxels: ${room.freeCount}`);
  assert.ok(room.occupiedCount > 100, `occupied voxels: ${room.occupiedCount}`);
  assert.ok(room.freeVolume > 3, `free volume ${room.freeVolume}`);

  // 1 m in front of the camera (y = 1.6): observed free air
  assert.equal(room.isFree(0, 1.6, -1.0, 0.08), true, 'in front of wall should be free');
  // 3 m away: behind the 2 m wall
  assert.equal(room.isFree(0, 1.6, -3.0, 0.08), false, 'behind wall should not be free');
  // far off to the side outside the camera frustum: unobserved
  assert.equal(room.isFree(3.5, 1.6, -0.2, 0.08), false, 'unobserved should not be free');
  // floor/ceiling bounds
  assert.equal(room.isFree(0, 10, -1.0, 0.08), false, 'above grid should not be free');

  // star generation over the mapped room works with roomMap.isFree
  const rng = createRng(7);
  const field = generateStars({
    rng,
    isFree: (x, y, z, c) => room.isFree(x, y, z, c),
    bounds: { minX: -2, maxX: 2, minY: 0.3, maxY: 2.5, minZ: -1.9, maxZ: 0.1 },
  });
  console.log(`      mapped room → ${field.count} stars, free volume ${room.freeVolume.toFixed(2)} m³`);
  for (const p of field.points) {
    assert.ok(p.z < -0.01 && p.z > -2.0, `star should be between camera and wall, got z=${p.z}`);
  }
});

console.log(`\n${passed} tests passed.`);
