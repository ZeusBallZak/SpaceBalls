// Blocky spaceship demolition tests: `node tests/ship-debris.test.mjs`
import assert from 'node:assert/strict';
import { createRng } from '../src/rng.js';
import { createFractureLibrary } from '../src/fracture.js';
import { createShipFractureLibrary, SHIP_PIECE_SCALE } from '../src/ship-fracture.js';
import { SHIP_BUILDERS } from '../src/ship-geometry.js';
import { SHIP_TYPES, shipModelMatrix } from '../src/ships.js';
import { DebrisSystem } from '../src/debris.js';
import { Game } from '../src/game.js';
import { RoomMap } from '../src/room-map.js';
import { quatFromMat4, quatToMat4 } from '../src/math.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

const libRng = createRng(0x5ba11c);
const shipLib = createShipFractureLibrary(libRng);
const planetLib = createFractureLibrary(createRng(77), { patternCount: 2, pieces: 14, freq: 2 });
const geoms = SHIP_BUILDERS.map((b) => b());

function fakeShip(type, overrides = {}) {
  const dir = overrides.dir || [0, 0, -1];
  const l = Math.hypot(...dir) || 1;
  return {
    type,
    def: SHIP_TYPES[type],
    x: 0.2,
    y: 1.5,
    z: -1.8,
    dx: dir[0] / l,
    dy: dir[1] / l,
    dz: dir[2] / l,
    fx: dir[0] / l,
    fy: dir[1] / l,
    fz: dir[2] / l,
    speed: 0.5,
    roll: 0.25,
    ...overrides,
  };
}

function insideBlock(cx, cy, cz, def, margin = 1e-4) {
  for (let a = 0; a < 3; a++) {
    const c = [cx, cy, cz][a];
    const lo = def.centroid[a] - def.half[a] - margin;
    const hi = def.centroid[a] + def.half[a] + margin;
    if (c < lo || c > hi) return false;
  }
  return true;
}

// ------------------------------------------------------- blocky patterns ---

test('ship demolition patterns are rectilinear blocks (not organic Voronoi shards) that tile each ship', () => {
  assert.equal(shipLib.patterns.length, 3);
  for (let t = 0; t < 3; t++) {
    const pat = shipLib.patterns[t];
    const g = geoms[t];
    assert.ok(pat.chunks.length >= 16 && pat.chunks.length <= 40, `ship ${t}: ${pat.chunks.length} blocks`);
    assert.equal(pat.vertexCount, pat.chunks.length * 36, 'every block is a 36-vertex box (12 triangles)');
    assert.equal(pat.positions.length, pat.vertexCount * 3);
    assert.equal(pat.normals.length, pat.vertexCount * 3);
    assert.equal(pat.colors.length, pat.vertexCount * 3);
    assert.equal(pat.glows.length, pat.vertexCount);

    let glowBlocks = 0;
    let nextVertex = 0;
    let maxHalf = 0;
    const bmin = [Infinity, Infinity, Infinity];
    const bmax = [-Infinity, -Infinity, -Infinity];
    for (const c of pat.chunks) {
      assert.equal(c.firstVertex, nextVertex);
      assert.equal(c.vertexCount, 36);
      nextVertex += c.vertexCount;
      assert.ok(c.half.every((h) => h > 0), 'box half extents positive');
      assert.ok(c.radius > 0.02 && c.radius < 0.3, `block radius ${c.radius}`);
      assert.ok(Math.abs(c.radius - Math.hypot(c.half[0], c.half[1], c.half[2])) < 1e-9);
      assert.ok(Math.abs(c.volume - 8 * c.half[0] * c.half[1] * c.half[2]) < 1e-12);
      assert.ok(c.color.every((v) => v >= 0 && v <= 1), 'colour in range');
      assert.ok(c.glow === 0 || c.glow === 1);
      if (c.glow) glowBlocks++;
      maxHalf = Math.max(maxHalf, ...c.half);
      for (let a = 0; a < 3; a++) {
        bmin[a] = Math.min(bmin[a], c.centroid[a] - c.half[a]);
        bmax[a] = Math.max(bmax[a], c.centroid[a] + c.half[a]);
      }

      // Every vertex of the block sits on a corner of its axis-aligned box,
      // and every face normal is exactly one of the six axis directions.
      for (let v = c.firstVertex; v < c.firstVertex + c.vertexCount; v++) {
        const x = pat.positions[v * 3], y = pat.positions[v * 3 + 1], z = pat.positions[v * 3 + 2];
        assert.ok(Math.abs(Math.abs(x) - c.half[0]) < 1e-5, 'box corner x');
        assert.ok(Math.abs(Math.abs(y) - c.half[1]) < 1e-5, 'box corner y');
        assert.ok(Math.abs(Math.abs(z) - c.half[2]) < 1e-5, 'box corner z');
        const nx = pat.normals[v * 3], ny = pat.normals[v * 3 + 1], nz = pat.normals[v * 3 + 2];
        const manhattan = Math.abs(nx) + Math.abs(ny) + Math.abs(nz);
        assert.ok(Math.abs(manhattan - 1) < 1e-6, `normal is axis-aligned (${nx},${ny},${nz})`);
        const maxAxis = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz));
        assert.ok(Math.abs(maxAxis - 1) < 1e-6, 'normal has one axis component = 1');
      }
    }
    assert.equal(nextVertex, pat.vertexCount);
    assert.ok(glowBlocks >= 1, `ship ${t}: engines / lamps become glowing blocks (${glowBlocks})`);
    assert.ok(maxHalf < 0.15, `ship ${t}: blocks stay chunky and small (largest half extent ${maxHalf.toFixed(3)} m)`);

    // The union of block bounding boxes matches the ship's own bounds.
    const gmin = [Infinity, Infinity, Infinity];
    const gmax = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < g.count; i++) {
      for (let a = 0; a < 3; a++) {
        const v = g.positions[i * 3 + a];
        gmin[a] = Math.min(gmin[a], v);
        gmax[a] = Math.max(gmax[a], v);
      }
    }
    for (let a = 0; a < 3; a++) {
      assert.ok(Math.abs(bmin[a] - gmin[a]) < 1e-4, `block bounds cover ship min axis ${a}`);
      assert.ok(Math.abs(bmax[a] - gmax[a]) < 1e-4, `block bounds cover ship max axis ${a}`);
    }

    // Every vertex of the original ship mesh lies inside at least one block.
    let uncovered = 0;
    for (let i = 0; i < g.count; i++) {
      const vx = g.positions[i * 3], vy = g.positions[i * 3 + 1], vz = g.positions[i * 3 + 2];
      if (!pat.chunks.some((c) => insideBlock(vx, vy, vz, c))) uncovered++;
    }
    assert.equal(uncovered, 0, `ship ${t}: all ${g.count} ship vertices are covered by blocks`);
    console.log(
      `      ${SHIP_TYPES[t].id}: ${pat.chunks.length} blocks (${glowBlocks} glowing), max half extent ${maxHalf.toFixed(3)} m`
    );
  }
});

// -------------------------------------------------------- shatterShip ------

test('shatterShip spawns blocky chunks at the rotated ship-local block positions with the ship orientation', () => {
  const r = createRng(11);
  const debris = new DebrisSystem({ fractures: planetLib, shipFractures: shipLib, rng: r });
  for (let type = 0; type < 3; type++) {
    debris.clear();
    const ship = fakeShip(type, { x: 0.3, y: 1.6, z: -2.1, dir: [0.6, 0, -0.8], roll: 0.3 });
    const pat = shipLib.patterns[type];
    const added = debris.shatterShip(ship, [0, 0, -1]);
    assert.equal(added, pat.chunks.length);
    assert.equal(debris.chunks.length, added);

    // Expected orientation = rotation part of shipModelMatrix(ship).
    const model = shipModelMatrix(ship);
    const q0 = quatFromMat4(model);
    let outward = 0;
    for (let i = 0; i < added; i++) {
      const c = debris.chunks[i];
      const def = pat.chunks[i];
      assert.equal(c.kind, 'ship');
      assert.equal(c.pattern, type);
      assert.equal(c.chunk, i);
      // local centroid -> world via the ship basis (columns of shipModelMatrix)
      const lc = def.centroid;
      const ex = ship.x + model[0] * lc[0] + model[4] * lc[1] + model[8] * lc[2];
      const ey = ship.y + model[1] * lc[0] + model[5] * lc[1] + model[9] * lc[2];
      const ez = ship.z + model[2] * lc[0] + model[6] * lc[1] + model[10] * lc[2];
      assert.ok(Math.hypot(c.x - ex, c.y - ey, c.z - ez) < 1e-4, 'block spawns at its rotated ship-local position');
      // orientation matches the ship at the moment of destruction
      const dotQ = Math.abs(c.q[0] * q0[0] + c.q[1] * q0[1] + c.q[2] * q0[2] + c.q[3] * q0[3]);
      assert.ok(dotQ > 1 - 1e-6, 'block orientation matches the ship basis');
      // quatToMat4(q) rotates local offsets the same way as the ship basis
      const qm = quatToMat4(c.q);
      const ox = lc[0], oy = lc[1], oz = lc[2];
      assert.ok(Math.abs(qm[0] * ox + qm[4] * oy + qm[8] * oz - (ex - ship.x)) < 1e-4);
      assert.ok(Math.abs(qm[1] * ox + qm[5] * oy + qm[9] * oz - (ey - ship.y)) < 1e-4);
      assert.ok(Math.abs(qm[2] * ox + qm[6] * oy + qm[10] * oz - (ez - ship.z)) < 1e-4);

      // rigid-body fields: physics pieces are spawned at 50% of the pattern
      // block size (halved render scale, halved collider radius, 1/8 mass)
      assert.equal(SHIP_PIECE_SCALE, 0.5);
      assert.equal(c.baseSize, SHIP_PIECE_SCALE);
      assert.equal(c.size, SHIP_PIECE_SCALE);
      assert.ok(Math.abs(c.radius - def.radius * SHIP_PIECE_SCALE) < 1e-9, 'collider radius is halved');
      assert.ok(c.radius > def.radius * 0.49 && c.radius < def.radius * 0.51);
      assert.ok(Math.abs(c.mass - Math.max(def.volume * SHIP_PIECE_SCALE ** 3, 1e-5)) < 1e-9, 'mass scales with the halved volume');
      assert.ok(c.mass > 0);
      assert.ok(c.maxLife >= 3.4 && c.maxLife <= 4.4);
      assert.equal(c.glow, def.glow);
      assert.ok(Math.hypot(c.wx, c.wy, c.wz) > 3, 'blocks tumble fast');
      const rx = c.x - ship.x, ry = c.y - ship.y, rz = c.z - ship.z;
      outward += (c.vx * rx + c.vy * ry + c.vz * rz) / (Math.hypot(rx, ry, rz) || 1);
    }
    assert.ok(outward > 0, `ship ${type}: net radial momentum is outward (${outward.toFixed(2)})`);
  }
});

test('spaceship physics pieces are 50% smaller than the pattern blocks (render scale, collider and mass)', () => {
  assert.equal(SHIP_PIECE_SCALE, 0.5);
  const debris = new DebrisSystem({ fractures: planetLib, shipFractures: shipLib, rng: createRng(7) });
  debris.shatterShip(fakeShip(0), [0, 0, -1]);
  const pat = shipLib.patterns[0];
  assert.equal(debris.chunks.length, pat.chunks.length);
  let maxPieceRadius = 0;
  let maxBlockRadius = 0;
  for (let i = 0; i < debris.chunks.length; i++) {
    const c = debris.chunks[i];
    const def = pat.chunks[i];
    maxPieceRadius = Math.max(maxPieceRadius, c.radius);
    maxBlockRadius = Math.max(maxBlockRadius, def.radius);
    // the rendered box is boxGeometry * c.size = half-sized in every axis
    assert.equal(c.size, 0.5, 'render scale is 50%');
    assert.ok(Math.abs(c.size * def.half[0] - 0.5 * def.half[0]) < 1e-12);
    assert.ok(Math.abs(c.radius - 0.5 * def.radius) < 1e-12, 'collider radius is 50%');
  }
  assert.ok(maxPieceRadius < maxBlockRadius * 0.51, `pieces are smaller than the full blocks (${maxPieceRadius.toFixed(3)} vs ${maxBlockRadius.toFixed(3)} m)`);
  // shrinking during fade starts from the halved size and never grows
  const dt = 1 / 60;
  let maxSeen = 0;
  for (let i = 0; i < 420; i++) {
    debris.update(dt, { floorY: -5, roomMap: null, onImpact: null });
    for (const c of debris.chunks) maxSeen = Math.max(maxSeen, c.size);
  }
  assert.ok(maxSeen <= 0.5 + 1e-9, `size never exceeds 50% (${maxSeen})`);
  assert.equal(debris.chunks.length, 0);
});

test('shatterShip adds shot momentum, inherits the ship flight velocity and scales with blast power', () => {
  function meanAlong(chunks, dir) {
    const l = Math.hypot(...dir) || 1;
    let s = 0;
    for (const c of chunks) s += (c.vx * dir[0] + c.vy * dir[1] + c.vz * dir[2]) / l;
    return s / chunks.length;
  }
  // Same seed each time so only the parameter under test changes.
  const make = (shipOverrides, rayDir, power) => {
    const debris = new DebrisSystem({ fractures: planetLib, shipFractures: shipLib, rng: createRng(99) });
    const ship = fakeShip(1, { dx: 1, dy: 0, dz: 0, fx: 1, fy: 0, fz: 0, roll: 0, speed: 0, ...shipOverrides });
    debris.shatterShip(ship, rayDir, { power });
    return debris.chunks;
  };
  const shot = [0, 0, -1];
  // speed 0, no shot -> no net drift along the shot axis
  const idle = make({ speed: 0 }, [0, 0, 0], 1);
  const shotOnly = make({ speed: 0 }, shot, 1);
  const flightOnly = make({ speed: 1.0 }, [0, 0, 0], 1);
  const both = make({ speed: 1.0 }, shot, 1);
  const strong = make({ speed: 1.0 }, shot, 1.45);

  assert.ok(Math.abs(meanAlong(idle, shot)) < 0.25, 'no net drift without a shot direction');
  assert.ok(meanAlong(shotOnly, shot) > 0.25, `shot momentum pushes blocks along the shot (${meanAlong(shotOnly, shot).toFixed(2)})`);
  // inherited flight velocity: heading +X at 1.0 m/s -> ~0.55 m/s carried along X
  const fx = meanAlong(flightOnly, [1, 0, 0]);
  assert.ok(fx > 0.35 && fx < 0.8, `blocks inherit ~55% of the ship velocity (${fx.toFixed(2)} m/s along +X)`);
  assert.ok(meanAlong(both, shot) > meanAlong(shotOnly, shot) * 0.9, 'shot + flight combine');
  assert.ok(meanAlong(strong, shot) > meanAlong(both, shot) * 1.1, 'annihilator 1.45x power throws blocks harder');
});

test('ship blocks follow planet-debris physics: fly apart, fall, bounce on the floor, fade and get culled', () => {
  const r = createRng(21);
  const debris = new DebrisSystem({ fractures: planetLib, shipFractures: shipLib, rng: r });
  const ship = fakeShip(0, { x: 0, y: 1.6, z: -1.8, dir: [1, 0, 0], roll: 0 });
  debris.shatterShip(ship, [0, 0, -1]);
  const initial = debris.chunks.map((c) => ({ x: c.x, y: c.y, z: c.z, baseSize: c.baseSize }));
  assert.ok(debris.chunks.length >= 16);

  let impacts = 0;
  let maxStrength = 0;
  const onImpact = (x, y, z, palette, strength) => {
    impacts++;
    maxStrength = Math.max(maxStrength, strength);
    assert.ok(Number.isFinite(x + y + z));
    assert.ok(Array.isArray(palette) && palette.length > 0);
  };
  const dt = 1 / 72;
  let t = 0;
  let minY = Infinity;
  let minSizeDuringFade = 1;
  let sawFade = false;
  let maxLife = Math.max(...debris.chunks.map((c) => c.maxLife));
  while (t < maxLife + 0.2) {
    debris.update(dt, { floorY: 0, roomMap: null, onImpact });
    t += dt;
    for (const c of debris.chunks) {
      minY = Math.min(minY, c.y - c.radius * 0.3);
      if (c.age > c.maxLife - 0.9) {
        sawFade = true;
        minSizeDuringFade = Math.min(minSizeDuringFade, c.size / c.baseSize);
      }
      assert.ok(Number.isFinite(c.x + c.y + c.z + c.q[0] + c.q[1] + c.q[2] + c.q[3]));
    }
    if (t > 0.8) {
      // spread & gravity checks at ~0.8 s (sampled once)
      if (!debris._checked800 && debris.chunks.length > 0) {
        debris._checked800 = true;
        let spread0 = 0;
        let spread1 = 0;
        for (let i = 0; i < initial.length; i++) {
          const c = debris.chunks[i];
          spread0 += Math.hypot(initial[i].x - ship.x, initial[i].z - ship.z);
          spread1 += Math.hypot(c.x - ship.x, c.z - ship.z);
        }
        assert.ok(spread1 > spread0 * 1.4, `blocks spread apart (${spread0.toFixed(2)} -> ${spread1.toFixed(2)})`);
        const avgY = debris.chunks.reduce((s, c) => s + c.y, 0) / debris.chunks.length;
        assert.ok(avgY < ship.y - 0.05, `gravity pulls the blocks down (${avgY.toFixed(2)} vs ${ship.y})`);
      }
    }
  }
  assert.ok(minY > -0.02, `a block sank below the floor: ${minY}`);
  assert.ok(impacts > 0, 'floor impacts fire the impact callback with dust palette');
  assert.ok(maxStrength > 0.15 && maxStrength <= 1);
  assert.ok(sawFade && minSizeDuringFade < 0.7, `blocks shrink while fading (min ${minSizeDuringFade.toFixed(2)})`);
  assert.equal(debris.chunks.length, 0, 'all blocks culled after their lifetime');
});

test('ship blocks bounce off mapped room geometry and mix with planet chunks without blowing up', () => {
  const r = createRng(33);
  const debris = new DebrisSystem({ fractures: planetLib, shipFractures: shipLib, rng: r });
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
    for (let z = -2.4; z <= -0.8; z += v) setOccupied(x, -0.04, z);
  }
  for (let x = 0.32; x <= 0.56; x += v) {
    for (let y = 0.8; y <= 1.8; y += v) {
      for (let z = -1.9; z <= -1.6; z += v) setOccupied(x, y, z);
    }
  }
  // planet chunks + ship blocks together
  const planet = { id: 1, type: 3, x: 0, y: 1.4, z: -1.5, radius: 0.15, tiltX: 0.3, tiltZ: -0.2, spin: 1.1, seed: 42 };
  debris.shatter(planet, [0, 0, -1], { palette: [[1, 0.5, 0.1]] });
  const planetChunks = debris.chunks.length;
  assert.ok(planetChunks >= 10);
  const ship = fakeShip(2, { x: 0, y: 1.4, z: -1.5, dir: [1, 0, 0], roll: 0, speed: 0 });
  debris.shatterShip(ship, [0, 0, -1]);
  assert.ok(debris.chunks.length > planetChunks);
  const shipChunks = debris.chunks.filter((c) => c.kind === 'ship');
  assert.equal(shipChunks.length, shipLib.patterns[2].chunks.length);

  // Run 0.5 s of mixed physics: everything stays finite and keeps separation.
  for (let i = 0; i < 36; i++) {
    debris.update(1 / 72, { floorY: 0, roomMap: room, onImpact: () => {} });
    for (const c of debris.chunks) {
      assert.ok(Number.isFinite(c.x + c.y + c.z + c.vx + c.vy + c.vz + c.wx + c.wy + c.wz));
    }
  }

  // Isolate one ship block hurled straight at the wall along +x.
  debris.clear();
  debris.shatterShip(fakeShip(0, { x: 0, y: 1.2, z: -1.75, dir: [1, 0, 0], roll: 0, speed: 0 }), [0, 0, 0]);
  debris.chunks.length = 1;
  const block = debris.chunks[0];
  block.x = 0;
  block.y = 1.2;
  block.z = -1.75;
  block.vx = 2.2;
  block.vy = 0;
  block.vz = 0;
  block.wx = block.wy = block.wz = 0;
  block.q = [0, 0, 0, 1];
  const r0 = block.radius;
  let hits = 0;
  let maxX = -Infinity;
  let minVxAfter = Infinity;
  for (let i = 0; i < 70 && debris.chunks.length > 0; i++) {
    debris.update(1 / 72, {
      floorY: 0,
      roomMap: room,
      onImpact: () => {
        hits++;
      },
    });
    maxX = Math.max(maxX, block.x);
    minVxAfter = Math.min(minVxAfter, block.vx);
    const pen = room.collideSphere(block.x, block.y, block.z, r0 * 0.8);
    assert.equal(pen, null, 'ship block must not overlap room geometry');
  }
  assert.ok(maxX < 0.32 - r0 * 0.7, `block penetrated the wall: max x ${maxX.toFixed(3)}, r ${r0.toFixed(3)}`);
  assert.ok(minVxAfter < -0.1, `block bounced back off the wall (min vx ${minVxAfter.toFixed(2)})`);
  assert.ok(hits > 0, 'ship block impacts fire the impact callback');
});

test('no ship debris when no ship fracture library is supplied', () => {
  const debris = new DebrisSystem({ fractures: planetLib, rng: createRng(5) });
  assert.equal(debris.shatterShip(fakeShip(0), [0, 0, -1]), 0);
  assert.equal(debris.chunks.length, 0);
});

// ------------------------------------------------------ game integration ---

test('Game.destroyShip breaks a real ship into blocky physics debris (blaster, machine gun and annihilator)', () => {
  const rng = createRng(4242);
  const effects = {
    particles: [], beams: [],
    reset() { this.particles.length = 0; this.beams.length = 0; },
    spawnExplosion() {}, spawnDust() {}, spawnColorBurst() {}, addBeam() {}, addParticle() {},
  };
  const audio = { shoot() {}, explode() {}, pickup() {}, missile() {}, hit() {}, minigun() {}, shotgun() {} };
  const debris = new DebrisSystem({ fractures: planetLib, shipFractures: shipLib, rng });
  const explosions = { sprites: [], clear() {}, spawn() {} };
  const game = new Game({ rng, effects, audio, debris, explosions });
  const placement = {
    floorY: 0, roomMap: null, hitCandidates: [],
    bounds: { minX: -1.2, maxX: 1.2, minY: 0.9, maxY: 2.1, minZ: -3.4, maxZ: -1.5 },
    samplePoint: (r) => [r.range(-1.2, 1.2), r.range(0.9, 2.1), r.range(-3.4, -1.5)],
  };
  const HEAD = [0, 1.6, 0.4];
  const ray = { origin: HEAD.slice(), dir: [0, 0, -1] };
  const ctx = { headPos: HEAD, floorY: 0, aimRays: [], placement, allowSpawn: false };

  function placeShip(type, x, y, z, dir = [1, 0, 0]) {
    game.spawnShip({ headPos: HEAD, floorY: 0, placement });
    const s = game.ships[game.ships.length - 1];
    s.type = type;
    s.def = SHIP_TYPES[type];
    s.boundR = s.def.boundR;
    s.startX = s.x = x;
    s.startY = s.y = y;
    s.startZ = s.z = z;
    const l = Math.hypot(...dir);
    s.dx = s.fx = dir[0] / l;
    s.dy = s.fy = dir[1] / l;
    s.dz = s.fz = dir[2] / l;
    s.speed = 0.4;
    s.travelled = 0;
    s.length = 100;
    s.roll = 0;
    s.wobbleAmp = 0;
    return s;
  }

  // --- blaster destroys a Dart at (0, 1.6, -1.8)
  game.reset();
  game.setStars([]);
  placeShip(0, 0, 1.6, -1.8);
  const res = game.fire(ray, 'test');
  assert.equal(res.ship, true);
  assert.equal(res.destroyed, true);
  assert.equal(game.ships.length, 0);
  const dartBlocks = shipLib.patterns[0].chunks.length;
  assert.equal(debris.chunks.length, dartBlocks, 'ship hull became blocky chunks');
  assert.ok(debris.chunks.every((c) => c.kind === 'ship' && c.pattern === 0));
  // blocks spawn around the ship position
  for (const c of debris.chunks) {
    assert.ok(Math.hypot(c.x, c.y - 1.6, c.z + 1.8) < 0.45, 'block spawns on the ship');
  }
  assert.equal(game.score, SHIP_TYPES[0].score);

  // --- annihilator destroys a planet and a Cruiser: Voronoi planet shards + blocky ship blocks
  game.reset();
  game.setStars([]);
  const p = game.createPlanet([-0.6, 1.6, -2.0]);
  p.spawnTime = -100;
  p.scaleMul = 1;
  game.planets.push(p);
  placeShip(1, 0.5, 1.5, -2.2, [0, 0, -1]);
  game.setWeapon('annihilator');
  const ares = game.fire(ray, 'test');
  assert.equal(ares.planetsHit, 1);
  assert.equal(ares.shipsHit, 1);
  const planetChunks = debris.chunks.filter((c) => c.kind === 'planet');
  const shipChunks = debris.chunks.filter((c) => c.kind === 'ship');
  assert.ok(planetChunks.length >= 14, 'planet still breaks into Voronoi shards');
  assert.equal(shipChunks.length, shipLib.patterns[1].chunks.length, 'cruiser breaks into its blocky pattern');
  assert.ok(shipChunks.every((c) => c.pattern === 1));

  // --- machine gun destroys a Saucer: blocky debris from the saucer pattern
  game.reset();
  game.setStars([]);
  placeShip(2, 0, 1.6, -1.6);
  game.setWeapon('machinegun');
  game.fire(ray, 'test');
  game.update(0.2, ctx);
  assert.equal(game.shipsDestroyed, 1);
  assert.equal(debris.chunks.length, shipLib.patterns[2].chunks.length);
  assert.ok(debris.chunks.every((c) => c.kind === 'ship' && c.pattern === 2));
  assert.ok(debris.chunks.some((c) => c.glow === 1), 'glowing saucer dome/pod blocks included');

  // --- the debris physics system can advance the ship blocks after all this
  for (let i = 0; i < 60; i++) debris.update(1 / 60, { floorY: 0, roomMap: null, onImpact: () => {} });
  for (const c of debris.chunks) assert.ok(Number.isFinite(c.x + c.y + c.z));
});

console.log(`\n${passed} blocky ship debris tests passed.`);
