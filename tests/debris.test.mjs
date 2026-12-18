// Fracture + rigid-body debris tests: `node tests/debris.test.mjs`
import assert from 'node:assert/strict';
import { createRng } from '../src/rng.js';
import { createFractureLibrary } from '../src/fracture.js';
import { DebrisSystem } from '../src/debris.js';
import { RoomMap } from '../src/room-map.js';
import { quatToMat4, quatFromMat4, m4rotX, m4rotY, m4rotZ, m4mulChain } from '../src/math.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

function fakePlanet(overrides = {}) {
  return {
    id: 1,
    type: 3, // lava
    ringed: false,
    x: 0,
    y: 1.4,
    z: -1.5,
    radius: 0.15,
    tiltX: 0.3,
    tiltZ: -0.2,
    spin: 1.1,
    spinSpeed: 0.3,
    bobPhase: 0.4,
    bobAmp: 0.02,
    bobSpeed: 0.8,
    seed: 42,
    ...overrides,
  };
}

// --------------------------------------------------------------- quats -----
test('quaternion <-> matrix helpers agree with direct rotation matrices', () => {
  const m = m4mulChain(m4rotX(0.3), m4rotZ(-0.2), m4rotY(1.1));
  const q = quatFromMat4(m);
  const m2 = quatToMat4(q);
  for (let i = 0; i < 16; i++) {
    if (i % 4 === 3) continue;
    assert.ok(Math.abs(m[i] - m2[i]) < 1e-5, `entry ${i}: ${m[i]} vs ${m2[i]}`);
  }
});

// ------------------------------------------------------------- fracture ----
const rng = createRng(0x5ba11c);
const library = createFractureLibrary(rng, { patternCount: 3, pieces: 18, freq: 2 });

test('fracture patterns tile the unit sphere with solid convex chunks', () => {
  assert.equal(library.patterns.length, 3);
  for (const [pi, pat] of library.patterns.entries()) {
    assert.ok(pat.chunks.length >= 14, `pattern ${pi} should have many chunks, got ${pat.chunks.length}`);
    assert.equal(pat.positions.length, pat.vertexCount * 3);
    assert.equal(pat.planetPositions.length, pat.vertexCount * 3);
    assert.equal(pat.normals.length, pat.vertexCount * 3);
    assert.equal(pat.cuts.length, pat.vertexCount);
    assert.equal(pat.vertexCount % 3, 0, 'triangles');

    let totalVolume = 0;
    let cutVerts = 0;
    let outerVerts = 0;
    let nextVertex = 0;
    for (const c of pat.chunks) {
      assert.equal(c.firstVertex, nextVertex);
      assert.ok(c.vertexCount >= 12 && c.vertexCount % 3 === 0);
      nextVertex += c.vertexCount;
      assert.ok(c.volume > 1e-3, `chunk volume ${c.volume}`);
      assert.ok(c.radius > 0.2 && c.radius < 1.0, `chunk radius ${c.radius}`);
      assert.ok(Math.hypot(...c.centroid) < 0.9, 'centroid inside the unit sphere');
      totalVolume += c.volume;

      // all geometry finite, relative to centroid, and within the chunk radius
      for (let v = c.firstVertex; v < c.firstVertex + c.vertexCount; v++) {
        const x = pat.positions[v * 3], y = pat.positions[v * 3 + 1], z = pat.positions[v * 3 + 2];
        const nx = pat.normals[v * 3], ny = pat.normals[v * 3 + 1], nz = pat.normals[v * 3 + 2];
        const px = pat.planetPositions[v * 3], py = pat.planetPositions[v * 3 + 1], pz = pat.planetPositions[v * 3 + 2];
        assert.ok(Number.isFinite(x + y + z + nx + ny + nz + px + py + pz));
        const r = Math.hypot(x, y, z);
        assert.ok(r <= c.radius + 1e-5, `vertex outside chunk radius: ${r} > ${c.radius}`);
        assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-4, 'unit face normal');
        // planet-local position = chunk centroid + chunk-local vertex position
        assert.ok(Math.abs(px - (c.centroid[0] + x)) < 1e-5);
        assert.ok(Math.abs(py - (c.centroid[1] + y)) < 1e-5);
        assert.ok(Math.abs(pz - (c.centroid[2] + z)) < 1e-5);
        const pr = Math.hypot(px, py, pz);
        assert.ok(pr <= 1.0 + 1e-4 && pr >= 0, `planet-local vertex radius ${pr}`);
        // Outer surface facets come from the unit geodesic sphere.
        // (clipped edge points sit on geodesic chords, slightly inside radius 1)
        if (pat.cuts[v] < 0.5) assert.ok(pr > 0.93, `outer facet vertex should sit near the sphere, got ${pr}`);
        if (pat.cuts[v] > 0.5) cutVerts++;
        else outerVerts++;
      }
    }
    assert.equal(nextVertex, pat.vertexCount);
    // Cells partition the geodesic ball (freq 2 polyhedron volume ≈ 3.66).
    assert.ok(Math.abs(totalVolume - 3.659) < 0.05, `tiled volume ${totalVolume}`);
    assert.ok(cutVerts > 0 && outerVerts > 0, 'chunks have both surface and fracture faces');
  }
});

// --------------------------------------------------------------- debris ----
test('shatter spawns chunks at the planet position with outward momentum', () => {
  const r = createRng(11);
  const lib = createFractureLibrary(r, { patternCount: 2, pieces: 16, freq: 2 });
  const debris = new DebrisSystem({ fractures: lib, rng: r });
  const planet = fakePlanet();
  const bobY = 0.015;
  const added = debris.shatter(planet, [0, 0, -1], { bobY, palette: [[1, 0.5, 0.1]] });
  assert.ok(added >= 14, `added ${added}`);
  assert.equal(debris.chunks.length, added);

  // The chunks start exactly where the intact, rotated planet was drawn:
  // rebuild the planet rotation matrix and compare each chunk's spawn point.
  const R = m4mulChain(m4rotX(planet.tiltX), m4rotZ(planet.tiltZ), m4rotY(planet.spin));
  let outward = 0;
  for (const c of debris.chunks) {
    const pat = lib.patterns[c.pattern];
    const def = pat.chunks[c.chunk];
    const lc = def.centroid;
    const ex = planet.x + (R[0] * lc[0] + R[4] * lc[1] + R[8] * lc[2]) * planet.radius;
    const ey = planet.y + bobY + (R[1] * lc[0] + R[5] * lc[1] + R[9] * lc[2]) * planet.radius;
    const ez = planet.z + (R[2] * lc[0] + R[6] * lc[1] + R[10] * lc[2]) * planet.radius;
    assert.ok(Math.hypot(c.x - ex, c.y - ey, c.z - ez) < 1e-6, 'chunk must spawn at its rotated planet-local centroid');

    // all chunks start within the planet's bounding sphere of its centre
    const d = Math.hypot(c.x - planet.x, c.y - (planet.y + bobY), c.z - planet.z);
    assert.ok(d < 0.2, `chunk spawned too far from planet centre: ${d}`);
    // radial velocity is outward
    const ox = c.x - planet.x, oy = c.y - (planet.y + bobY), oz = c.z - planet.z;
    outward += (c.vx * ox + c.vy * oy + c.vz * oz) / (Math.hypot(ox, oy, oz) || 1);
    assert.ok(Number.isFinite(c.vx + c.vy + c.vz + c.wx + c.wy + c.wz));
    assert.ok(Math.hypot(c.wx, c.wy, c.wz) > 1.5, 'chunks tumble');
    assert.ok(c.size === planet.radius && c.baseSize === planet.radius);
    assert.equal(c.type, planet.type);
    assert.ok(Array.isArray(c.palette));
    // initial orientation equals the planet rotation quaternion
    const q = quatFromMat4(R);
    const dotQ = Math.abs(c.q[0] * q[0] + c.q[1] * q[1] + c.q[2] * q[2] + c.q[3] * q[3]);
    assert.ok(dotQ > 1 - 1e-6, 'chunk orientation should match the planet at spawn');
  }
  assert.ok(outward > 0, 'net radial momentum should be outward');
  assert.equal(added, debris.chunks.length);
});

test('chunks fly apart, fall, bounce on the floor, and are culled after their lifetime', () => {
  const r = createRng(21);
  const lib = createFractureLibrary(r, { patternCount: 2, pieces: 16, freq: 2 });
  const debris = new DebrisSystem({ fractures: lib, rng: r });
  const planet = fakePlanet({ y: 1.5 });
  debris.shatter(planet, [0, 0, -1], { bobY: 0 });

  const initial = debris.chunks.map((c) => ({ x: c.x, y: c.y, z: c.z }));
  let impacts = 0;
  let maxImpactStrength = 0;
  const onImpact = (x, y, z, palette, strength) => {
    impacts++;
    maxImpactStrength = Math.max(maxImpactStrength, strength);
    assert.ok(Number.isFinite(x + y + z));
  };

  const dt = 1 / 72;
  let minY = Infinity;
  let t = 0;
  // run 0.8 s: chunks should have spread out and be falling / bouncing
  while (t < 0.8) {
    debris.update(dt, { floorY: 0, roomMap: null, onImpact });
    for (const c of debris.chunks) {
      minY = Math.min(minY, c.y - c.radius * 0.3);
    }
    t += dt;
  }
  let spread0 = 0;
  let spread1 = 0;
  for (let i = 0; i < initial.length; i++) {
    const c = debris.chunks[i];
    assert.ok(c, 'chunks still alive at 0.8s');
    spread1 += Math.hypot(c.x - planet.x, c.z - planet.z);
    spread0 += Math.hypot(initial[i].x - planet.x, initial[i].z - planet.z);
  }
  assert.ok(spread1 > spread0 * 1.5, `chunks should spread apart (${spread0.toFixed(2)} -> ${spread1.toFixed(2)})`);
  // gravity pulls them down on average
  const avgY = debris.chunks.reduce((s, c) => s + c.y, 0) / debris.chunks.length;
  assert.ok(avgY < planet.y, `average chunk height should drop: ${avgY}`);
  // never sink meaningfully below the floor
  assert.ok(minY > -0.02, `a chunk went below the floor: ${minY}`);

  // run until 6 s total: floor impacts must have occurred and everything is gone
  while (t < 6.0) {
    debris.update(dt, { floorY: 0, roomMap: null, onImpact });
    t += dt;
  }
  assert.equal(debris.chunks.length, 0, 'all chunks should be culled after maxLife');
  assert.ok(impacts > 0, 'floor impacts should fire the onImpact callback');
  assert.ok(maxImpactStrength > 0.2 && maxImpactStrength <= 1);
});

test('chunks bounce off mapped room geometry (RoomMap voxels) instead of passing through', () => {
  const r = createRng(33);
  const lib = createFractureLibrary(r, { patternCount: 1, pieces: 12, freq: 2 });
  const debris = new DebrisSystem({ fractures: lib, rng: r });

  // Synthetic room: a floor slab and a wall column of occupied voxels.
  const room = new RoomMap({ floorY: 0 });
  const v = room.voxel;
  const setOccupied = (x, y, z) => {
    const ix = Math.floor((x - room.ox) / v);
    const iy = Math.floor((y - room.oy) / v);
    const iz = Math.floor((z - room.oz) / v);
    room.state[ix + room.nx * (iy + room.ny * iz)] = 2;
    room.occupiedCount++;
  };
  for (let x = -0.6; x <= 0.6; x += v) {
    for (let z = -2.2; z <= -0.8; z += v) {
      setOccupied(x, -0.04, z); // floor
    }
  }
  // wall block on the +x side of the planet, 0.25 m thick
  for (let x = 0.32; x <= 0.56; x += v) {
    for (let y = 0.8; y <= 1.8; y += v) {
      for (let z = -1.6; z <= -1.3; z += v) {
        setOccupied(x, y, z);
      }
    }
  }

  // One chunk hurled straight at the wall along +x.
  const planet = fakePlanet({ x: 0, y: 1.2, z: -1.45, radius: 0.15 });
  debris.shatter(planet, [1, 0, 0], { bobY: 0 });
  assert.ok(debris.chunks.length > 0);
  debris.chunks.length = 1; // isolate a single chunk (no chunk/chunk pushes)
  const ball = debris.chunks[0];
  ball.x = 0;
  ball.y = 1.2;
  ball.z = -1.45;
  ball.vx = 2.2; // straight at the wall
  ball.vy = 0;
  ball.vz = 0;
  ball.wx = ball.wy = ball.wz = 0;
  ball.q = [0, 0, 0, 1];
  const r0 = ball.radius;

  const dt = 1 / 72;
  let hits = 0;
  let maxX = -Infinity;
  let minVxAfter = Infinity;
  for (let step = 0; step < 70; step++) {
    debris.update(dt, {
      floorY: 0,
      roomMap: room,
      onImpact: () => {
        hits++;
      },
    });
    if (debris.chunks.length === 0) break;
    maxX = Math.max(maxX, ball.x);
    minVxAfter = Math.min(minVxAfter, ball.vx);
    assert.ok(Number.isFinite(ball.x + ball.y + ball.z + ball.vx + ball.vy + ball.vz));
    // at no point may the chunk's collider overlap an occupied voxel
    const pen = room.collideSphere(ball.x, ball.y, ball.z, r0 * 0.8);
    assert.equal(pen, null, `chunk overlaps room geometry at step ${step}: ${JSON.stringify(pen)}`);
  }
  // Wall front face is at x = 0.32; the chunk's centre must stay at least one
  // collider radius short of it, and it must have rebounded (vx < 0) at some point.
  assert.ok(maxX < 0.32 - r0 * 0.7, `chunk penetrated the wall: max x = ${maxX}, r = ${r0}`);
  assert.ok(minVxAfter < -0.1, `chunk should bounce back off the wall (min vx ${minVxAfter})`);
  assert.ok(hits > 0, 'wall/floor impacts should fire');
});

test('RoomMap.collideSphere reports penetration normal and depth', () => {
  const room = new RoomMap({ floorY: 0 });
  const v = room.voxel;
  // occupy a single voxel centred around (0.28, 0.36, -0.76)
  const wx = 0.3, wy = 0.3, wz = -0.7;
  const ix = Math.floor((wx - room.ox) / v);
  const iy = Math.floor((wy - room.oy) / v);
  const iz = Math.floor((wz - room.oz) / v);
  room.state[ix + room.nx * (iy + room.ny * iz)] = 2;
  const minx = room.ox + ix * v;
  const maxy = room.oy + (iy + 1) * v;

  // sphere resting on top of the voxel centre
  const top = room.collideSphere(wx, maxy + 0.05 - 0.02, wz, 0.05);
  assert.ok(top, 'expected collision on top face');
  assert.ok(top.ny > 0.99 && top.nx === 0 && top.nz === 0, `normal ${JSON.stringify(top)}`);
  assert.ok(Math.abs(top.depth - 0.02) < 1e-6, `depth ${top.depth}`);

  // sphere approaching from the left side
  const side = room.collideSphere(minx - 0.03, wy, wz, 0.05);
  assert.ok(side && side.nx < -0.99, `side: ${JSON.stringify(side)}`);
  assert.ok(Math.abs(side.depth - 0.02) < 1e-6);

  // sphere far away
  assert.equal(room.collideSphere(wx + 0.5, wy, wz, 0.05), null);

  // sphere centre inside the voxel: pushed out through the nearest face
  const inside = room.collideSphere(room.ox + (ix + 0.5) * v, room.oy + (iy + 0.5) * v, room.oz + (iz + 0.5) * v, 0.04);
  assert.ok(inside && Math.abs(inside.depth - (0.04 + v / 2)) < 1e-6);
});

console.log(`\n${passed} fracture/debris tests passed.`);
