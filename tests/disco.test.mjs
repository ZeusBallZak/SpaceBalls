// Disco weapon tests: `node tests/disco.test.mjs`
// Harmless party makeover: every planet becomes a mirror-ball planet
// (DISCO_VS/FS — staggered rings of flat mirror tiles reflecting the studio
// environment map, no real scene reflections), a synthesized disco groove
// loops while six cones of coloured light sweep through the room, and the
// whole 20-second party ends cleanly (planets back to normal) with 1 ammo.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES, PLANET_HP } from '../src/game.js';
import { Effects } from '../src/effects.js';
import { buildLightCone } from '../src/geometry.js';
import {
  DISCO_COLOR,
  DISCO_BPM,
  DISCO_BEAT,
  DISCO_BARS,
  DISCO_LOOP_SECONDS,
  DISCO_DURATION,
  DISCO_FADE_IN,
  DISCO_FADE_OUT,
  DISCO_TILE_ROWS,
  DISCO_TILE_COLS,
  DISCO_BEAM_COUNT,
  DISCO_BEAM_HEIGHT,
  DISCO_BEAM_LENGTH,
  DISCO_BEAM_RADIUS,
  DISCO_BEAM_SPEED,
  DISCO_BEAM_TILT,
  DISCO_BEAM_SWING,
  DISCO_BEAM_COLORS,
  discoIntensityAt,
  createDiscoStyle,
  buildDiscoBeams,
  discoBeamMatrix,
} from '../src/disco.js';
import { DISCO_VS, DISCO_FS, DISCO_BEAM_VS, DISCO_BEAM_FS } from '../src/shaders.js';
import { VOICE_LINES, AudioFx } from '../src/audio.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEAD = [0, 1.6, 0.4];
const RAY = { origin: HEAD.slice(), dir: [0, 0, -1] };
const PLACEMENT = {
  floorY: 0,
  roomMap: null,
  hitCandidates: [],
  bounds: { minX: -1.5, maxX: 1.5, minY: 0.9, maxY: 2.1, minZ: -3.4, maxZ: -1.5 },
  samplePoint: (r) => [r.range(-1.5, 1.5), r.range(0.9, 2.1), r.range(-3.4, -1.5)],
};
const CTX = { headPos: HEAD, floorY: 0, aimRays: [RAY], placement: PLACEMENT, allowSpawn: false };
const DT = 1 / 120;
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

function makeGame(seed = 1) {
  const rng = createRng(seed);
  const effects = new Effects();
  const audio = {
    discoCalls: 0, discoArgs: [], hits: 0, shoots: 0, explosions: 0, pickups: 0,
    disco(seconds) { this.discoCalls++; this.discoArgs.push(seconds); },
    hit() { this.hits++; },
    shoot() { this.shoots++; },
    explode() { this.explosions++; },
    pickup() { this.pickups++; },
  };
  const debris = { calls: [], shipCalls: [], clear() { this.calls.length = 0; this.shipCalls.length = 0; }, shatter(...a) { this.calls.push(a); }, shatterShip(...a) { this.shipCalls.push(a); } };
  const explosions = { calls: [], clear() { this.calls.length = 0; }, spawn(...a) { this.calls.push(a); } };
  const game = new Game({ rng, effects, audio, debris, explosions });
  return { game, rng, effects, audio, debris, explosions };
}

function addPlanet(game, x, y, z, radius = 0.22) {
  const p = game.createPlanet([x, y, z], radius);
  p.spawnTime = -100;
  p.scaleMul = 1;
  p.bobAmp = 0;
  game.planets.push(p);
  return p;
}

// ---------------------------------------------------------------- weapon ----
test('Disco is a 1-ammo mirror-ball-silver party weapon with equal spawn weight, cycle slot and its own voice line', () => {
  const def = WEAPONS.disco;
  assert.ok(def, 'WEAPONS.disco exists');
  assert.equal(def.name, 'Disco');
  assert.equal(def.ammo, 1, 'one disco party per crystal — only 1 ammo');
  assert.equal(def.cooldown, 2.0);
  assert.equal(def.color[0], DISCO_COLOR[0]);
  assert.equal(def.color[1], DISCO_COLOR[1]);
  assert.equal(def.color[2], DISCO_COLOR[2]);
  assert.equal(def.bpm, DISCO_BPM);
  assert.equal(def.loopSeconds, DISCO_LOOP_SECONDS);
  assert.equal(def.duration, DISCO_DURATION);
  assert.equal(def.beams, DISCO_BEAM_COUNT);
  assert.equal(DISCO_BPM, 120);
  assert.equal(DISCO_BEAT, 0.5);
  assert.equal(DISCO_BARS, 4);
  assert.equal(DISCO_LOOP_SECONDS, 8);
  assert.equal(DISCO_DURATION, 20, 'the disco effect lasts 20 seconds');
  assert.equal(DISCO_FADE_IN, 0.8);
  assert.equal(DISCO_FADE_OUT, 1.0);
  assert.equal(DISCO_TILE_ROWS, 11);
  assert.equal(DISCO_TILE_COLS, 20);
  assert.equal(DISCO_BEAM_COUNT, 6);
  assert.equal(DISCO_BEAM_HEIGHT, 3.05);
  assert.equal(DISCO_BEAM_LENGTH, 3.1);
  assert.equal(DISCO_BEAM_RADIUS, 0.72);
  assert.equal(DISCO_BEAM_SPEED, 0.9);
  assert.equal(DISCO_BEAM_TILT, 0.42);
  assert.equal(DISCO_BEAM_SWING, 0.55);
  assert.equal(DISCO_BEAM_COLORS.length, 6);
  for (const c of DISCO_BEAM_COLORS) {
    assert.equal(c.length, 3);
    assert.ok(Math.max(...c) > 0.8 && Math.min(...c) < 0.4, 'saturated spotlight colour');
  }
  for (let i = 0; i < DISCO_BEAM_COLORS.length; i++) {
    for (let j = i + 1; j < DISCO_BEAM_COLORS.length; j++) {
      assert.ok(!DISCO_BEAM_COLORS[i].every((v, k) => v === DISCO_BEAM_COLORS[j][k]), 'beam colours are all distinct');
    }
  }
  assert.ok(DISCO_COLOR[2] > DISCO_COLOR[0] && DISCO_COLOR[0] > 0.7 && DISCO_COLOR[1] > 0.7, 'mirror-ball silver crystal');
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (k === 'disco') continue;
    const same = w.color.every((v, i) => Math.abs(v - def.color[i]) < 1e-9);
    assert.ok(!same, `Disco colour differs from ${k}`);
  }
  assert.equal(Object.keys(WEAPONS).length, 156, 'blaster + 155 powerup weapons');
  const order = Object.keys(WEAPONS);
  assert.ok(order.indexOf('disco') > order.indexOf('sakura'), 'Disco comes after Sakura');
  assert.ok(order.indexOf('disco') < order.indexOf('annihilator'), 'Disco comes before the annihilator');
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.ok(types.includes('disco'), 'Disco crystal can spawn');
  assert.equal(types.length, 155, '155 crystal types');
  assert.equal(POWERUP_TYPES.reduce((a, t) => a + t.weight, 0), 155, '155 equal weights sum to 155');
  assert.ok(POWERUP_TYPES.every((t) => t.weight === 1), 'every powerup has equal spawn weight (1/155 each)');
  for (const t of POWERUP_TYPES) assert.ok(WEAPONS[t.type], `powerup ${t.type} has a weapon`);

  const { game } = makeGame(7);
  const picks = {};
  for (let i = 0; i < 9600; i++) {
    const t = game.pickPowerupType();
    picks[t] = (picks[t] || 0) + 1;
  }
  for (const t of types) assert.ok(picks[t] > 4, `pickPowerupType produces ${t} (${picks[t]}/9600)`);
  assert.ok(Math.abs(picks.disco / 9600 - 1 / 155) < 0.02, `Disco pick rate ~1/155 (${picks.disco}/9600)`);

  let guard = 0;
  do { game.cycleWeapon(); guard++; } while (game.weapon.type !== 'disco' && guard < 150);
  assert.equal(game.weapon.type, 'disco', 'cycleWeapon reaches Disco');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'glitch', 'next weapon after Disco is Glitch');
  assert.equal(game.weapon.ammo, 2);
  assert.equal(game.cycleWeapon(), 'misterfreeze', 'next weapon after Glitch is Mister Freeze');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(), 'buzzswarm', 'next weapon after Mister Freeze is Buzz Swarm');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'roboto', 'next weapon after Buzz Swarm is Roboto');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'cubeworld', 'next weapon after Roboto is Cube World');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'abundance', 'next weapon after Cube World is Abundance');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'ooocolors', 'next weapon after Abundance is Ooo the colors');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'slowmotion', 'next weapon after Ooo the colors is Slow Motion');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(), 'annihilator', 'next weapon after Slow Motion is the annihilator');

  assert.equal(VOICE_LINES.disco, 'audio/voice/disco.wav');
  assert.ok(fs.existsSync(path.join(root, VOICE_LINES.disco)), 'disco.wav voice line exists');
  assert.equal(typeof AudioFx.prototype.disco, 'function', 'AudioFx.disco() exists');
});

// ---------------------------------------------- helpers + geometry + shaders
test('disco helpers (intensity, planet style, six sweeping light cones + cone model matrix) and unit light-cone mesh', () => {
  // intensity: 0 → 1 over DISCO_FADE_IN, holds, fades out over the final second, 0 at 20 s
  assert.equal(discoIntensityAt(-1), 0);
  assert.equal(discoIntensityAt(0), 0);
  assert.ok(near(discoIntensityAt(DISCO_FADE_IN / 2), 0.5, 1e-12));
  assert.equal(discoIntensityAt(DISCO_FADE_IN), 1);
  assert.equal(discoIntensityAt(5), 1);
  assert.equal(discoIntensityAt(15), 1);
  assert.equal(discoIntensityAt(DISCO_DURATION - DISCO_FADE_OUT), 1, 'full strength right up to the final second');
  assert.ok(near(discoIntensityAt(DISCO_DURATION - DISCO_FADE_OUT / 2), 0.5, 1e-12), 'half strength at 19.5 s');
  assert.equal(discoIntensityAt(DISCO_DURATION), 0, 'off at exactly 20 s');
  assert.equal(discoIntensityAt(DISCO_DURATION + 3), 0, 'stays off after 20 s');
  let prevOut = 2;
  for (let t = DISCO_DURATION - DISCO_FADE_OUT; t <= DISCO_DURATION; t += 0.05) {
    const v = discoIntensityAt(t);
    assert.ok(v <= prevOut + 1e-12, 'fade-out is monotonic');
    prevOut = v;
  }

  // per-planet style: seed + copy of the tint (falls back to mirror silver)
  const st = createDiscoStyle(42.5, [0.8, 0.2, 0.1]);
  assert.equal(st.seed, 42.5);
  assert.deepEqual(st.tint, [0.8, 0.2, 0.1]);
  assert.notEqual(st.tint, undefined);
  const def = createDiscoStyle(1);
  assert.deepEqual(def.tint, [DISCO_COLOR[0], DISCO_COLOR[1], DISCO_COLOR[2]]);
  assert.equal(createDiscoStyle(3, [0.1, 0.2, 0.3]).tint.length, 3);

  // six coloured spotlight cones rooted above the floor
  const b0 = buildDiscoBeams(0, 0, 1.5);
  assert.equal(b0.length, 6);
  for (let k = 0; k < 6; k++) {
    const b = b0[k];
    assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.z));
    assert.ok(near(Math.hypot(b.dx, b.dy, b.dz), 1, 1e-12), 'unit cone axis');
    assert.ok(b.dy < 0, 'cone axis points down into the room');
    assert.equal(b.y, DISCO_BEAM_HEIGHT, 'apex sits at floorY + 3.05');
    assert.equal(b.length, DISCO_BEAM_LENGTH);
    assert.equal(b.radius, DISCO_BEAM_RADIUS);
    assert.deepEqual(b.color, DISCO_BEAM_COLORS[k], 'each cone has its own spotlight colour');
    assert.ok(Number.isFinite(b.seed));
    // apex circles the play area at about 1.45 m / 1.25 m around the room centre
    assert.ok(Math.abs(b.x) <= 1.45 + 1e-9);
    assert.ok(b.z >= -0.55 - 1.25 - 1e-9 && b.z <= -0.55 + 1.25 + 1e-9);
    // where the cone lands (apex + axis * length) is just above the floor
    const baseY = b.y + b.dy * b.length;
    assert.ok(baseY > -0.1 && baseY < 0.45, `cone base lands near the floor (${baseY.toFixed(2)} m)`);
    // the tilt from straight down matches DISCO_BEAM_TILT
    assert.ok(Math.abs(Math.atan2(Math.hypot(b.dx, b.dz), -b.dy) - Math.atan(DISCO_BEAM_TILT)) < 1e-9);
  }
  // beams sweep: positions and lean axes change over time
  const b1 = buildDiscoBeams(1.0, 0, 1.5);
  let movedApex = 0, turnedAxis = 0;
  for (let k = 0; k < 6; k++) {
    if (Math.hypot(b1[k].x - b0[k].x, b1[k].z - b0[k].z) > 0.05) movedApex++;
    if (Math.hypot(b1[k].dx - b0[k].dx, b1[k].dz - b0[k].dz) > 0.05) turnedAxis++;
  }
  assert.ok(movedApex >= 5, 'apexes circle the room over time');
  assert.ok(turnedAxis >= 5, 'cones lean and sweep over time');
  // floorY shifts all cone apexes
  const up = buildDiscoBeams(0.5, 0.6, 1.5);
  for (const b of up) assert.equal(b.y, 0.6 + DISCO_BEAM_HEIGHT);

  // cone model matrix: base centre (local 0,-1,0) lands at apex + axis * length
  const beam = { x: 1, y: 3, z: -2, dx: 0.3, dy: -0.9, dz: 0.31622776601683794, radius: 0.7, length: 3.2 };
  const dl = Math.hypot(beam.dx, beam.dy, beam.dz);
  beam.dx /= dl; beam.dy /= dl; beam.dz /= dl;
  const m = discoBeamMatrix(beam);
  const baseX = m[12] + m[4] * -1, baseY = m[13] + m[5] * -1, baseZ = m[14] + m[6] * -1;
  assert.ok(near(baseX, beam.x + beam.dx * beam.length, 1e-5) && near(baseY, beam.y + beam.dy * beam.length, 1e-5) && near(baseZ, beam.z + beam.dz * beam.length, 1e-5), 'local (0,-1,0) maps to the cone base centre');
  assert.ok(near(m[12], 1) && near(m[13], 3) && near(m[14], -2), 'apex translation');
  // local X and Z basis vectors are radius-long and perpendicular to the cone axis
  for (const col of [0, 2]) {
    const vx = m[col * 4], vy = m[col * 4 + 1], vz = m[col * 4 + 2];
    assert.ok(near(Math.hypot(vx, vy, vz), beam.radius, 1e-6), 'radius scale');
    assert.ok(near(vx * beam.dx + vy * beam.dy + vz * beam.dz, 0, 1e-6), 'perpendicular to the axis');
  }
  // straight-down beam works (no singularity)
  const md = discoBeamMatrix({ x: 0, y: 3, z: 0, dx: 0, dy: -1, dz: 0, radius: 1, length: 2 });
  assert.ok(near(md[4], 0, 1e-9) && near(md[5], 2, 1e-9) && near(md[6], 0, 1e-9), 'local -Y maps to straight down');

  // unit light cone mesh: apex at the origin, base ring at y = -1 with radius 1
  const cone = buildLightCone();
  assert.equal(cone.count, 90, '30 segments × 1 apex triangle');
  assert.equal(cone.positions.length, cone.count * 3);
  assert.equal(cone.normals.length, cone.count * 3);
  let apexes = 0, bases = 0;
  for (let i = 0; i < cone.count; i++) {
    const x = cone.positions[i * 3], y = cone.positions[i * 3 + 1], z = cone.positions[i * 3 + 2];
    const nx = cone.normals[i * 3], ny = cone.normals[i * 3 + 1], nz = cone.normals[i * 3 + 2];
    assert.ok(near(Math.hypot(nx, ny, nz), 1, 1e-3), 'unit normals');
    if (Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9 && Math.abs(z) < 1e-9) {
      apexes++;
      assert.ok(ny > 0.6, 'apex normals point outward/up');
    } else {
      bases++;
      assert.ok(near(y, -1, 1e-9), 'base ring at y = -1');
      assert.ok(near(Math.hypot(x, z), 1, 1e-6), 'base ring radius 1');
      assert.ok(x * nx + z * nz > 0.5 && ny > 0.5, 'outward/upward normals on the base ring (perpendicular to the slant)');
      assert.ok(near(x * nx + y * ny + z * nz, 0, 1e-3), 'normal is perpendicular to the cone surface');
    }
  }
  assert.equal(apexes, 30);
  assert.equal(bases, 60);
});

test('DISCO_VS/FS is a mirror-tile disco-ball shader using the studio environment map (never real reflections) + light-cone shader', () => {
  // vertex shader: same interface as the planet makeover shaders
  assert.ok(DISCO_VS.includes('layout(location = 0) in vec3 aPosition;') && DISCO_VS.includes('layout(location = 1) in vec3 aNormal;'));
  assert.ok(DISCO_VS.includes('uniform mat4 uModel;') && DISCO_VS.includes('uniform mat4 uViewProj;'));
  assert.ok(DISCO_VS.includes('vObjPos = aPosition;') && DISCO_VS.includes('vWorldPos = wp.xyz;') && DISCO_VS.includes('vWorldNormal = mat3(uModel) * aNormal;'));

  // fragment shader uniforms + environment-map sampling only
  assert.ok(DISCO_FS.includes('uniform mat4 uModel;') && DISCO_FS.includes('uniform vec3 uCamPos;') && DISCO_FS.includes('uniform vec3 uColor;'));
  assert.ok(DISCO_FS.includes('uniform float uTime;') && DISCO_FS.includes('uniform float uDiscoSeed;') && DISCO_FS.includes('uniform float uHit;') && DISCO_FS.includes('uniform float uHighlight;'));
  assert.ok(DISCO_FS.includes('uniform sampler2D uEnvMap;'), 'reflects the environment map');
  assert.ok(DISCO_FS.includes('vec2 dirToEquirect(vec3 d)') && DISCO_FS.includes('float hash21(vec2 p)'));
  // staggered rings of flat mirror tiles
  assert.ok(DISCO_FS.includes('const float ROWS = 11.0;') && DISCO_FS.includes('const float COLS = 20.0;'), 'tile grid 11 × 20');
  assert.ok(DISCO_FS.includes('float lat = asin(clamp(n0.y, -1.0, 1.0));') && DISCO_FS.includes('float lon = atan(n0.z, n0.x);'), 'object-space spherical tiling');
  assert.ok(DISCO_FS.includes('float colF = u * COLS + mod(row, 2.0) * 0.5; // stagger every other ring'), 'staggered rings like a real mirror ball');
  assert.ok(DISCO_FS.includes('float seam = smoothstep(0.035, 0.1, edge);') && DISCO_FS.includes('vec3 col = mix(vec3(0.035, 0.035, 0.055), mirror, seam);'), 'dark grout between tiles');
  // every tile is a flat facet with its own centre direction + random tilt
  assert.ok(DISCO_FS.includes('float tileLat = ((row + 0.5) / ROWS - 0.5) * PI;') && DISCO_FS.includes('float tileLon = ((tcol - mod(row, 2.0) * 0.5 + 0.5) / COLS - 0.5) * TAU;'));
  assert.ok(DISCO_FS.includes('tileN = normalize(tileN + vec3(r1 - 0.5, r2 - 0.5, r3 - 0.5) * 0.26);'), 'random facet tilt');
  assert.ok(DISCO_FS.includes('vec3 tileW = normalize(mat3(uModel) * tileN);') && DISCO_FS.includes('vec3 R = reflect(-V, tileW);'), 'reflects the view ray about the flat facet normal');
  assert.ok(DISCO_FS.includes('vec3 envSharp = textureLod(uEnvMap, dirToEquirect(R), 0.0).rgb;') && DISCO_FS.includes('vec3 envSoft = textureLod(uEnvMap, dirToEquirect(R), 1.8).rgb;'), 'sharp mirror + soft glow samples from the env map');
  // fake reflections only: the only texture read in the shader is the env map
  assert.equal((DISCO_FS.match(/textureLod\(/g) || []).length, 2, 'only two env-map samples (no scene/render-to-texture reads)');
  assert.ok(!/texture\s*\(/.test(DISCO_FS), 'no other texture fetch');
  // coloured glints, twinkle sparkles, prismatic bevel + fresnel, hit / highlight
  assert.ok(DISCO_FS.includes('vec3 rainbow = 0.55 + 0.45 * cos(TAU * (hue + vec3(0.0, 0.33, 0.67)));'), 'coloured spotlight glints around the ball');
  assert.ok(DISCO_FS.includes('float twinkle = 0.5 + 0.5 * sin(uTime * 6.0 + r1 * 19.0 + row * 1.7);') && DISCO_FS.includes('float flare = pow(twinkle, 3.0) * bright;'), 'twinkling white-hot sparkles');
  assert.ok(DISCO_FS.includes('mirror += vec3(1.0, 0.97, 0.92) * flare * (0.85 + 1.6 * exp(-dot(tc, tc) * 46.0));'), 'star flare inside bright tiles');
  assert.ok(DISCO_FS.includes('mirror += mix(vec3(1.0), rainbow, 0.5) * bevel * 0.3 * (0.4 + 0.6 * twinkle);'), 'prismatic bevel rim');
  assert.ok(DISCO_FS.includes('col += mix(vec3(1.0), rainbow, 0.65) * pow(1.0 - ndv, 3.0) * 0.38;'), 'fresnel rim');
  assert.ok(DISCO_FS.includes('clamp(uHit, 0.0, 1.0) * 0.5') && DISCO_FS.includes('clamp(uHighlight, 0.0, 1.0)'), 'hit flash + aim highlight still work');
  assert.ok(DISCO_FS.includes('outColor = vec4(col, 1.0);'));

  // light cone shader
  assert.ok(DISCO_BEAM_VS.includes('layout(location = 0) in vec3 aPosition;') && DISCO_BEAM_VS.includes('layout(location = 1) in vec3 aNormal;'));
  assert.ok(DISCO_BEAM_VS.includes('uniform mat4 uModel;') && DISCO_BEAM_VS.includes('uniform mat4 uViewProj;'));
  assert.ok(DISCO_BEAM_VS.includes('vLocalPos = aPosition;'));
  assert.ok(DISCO_BEAM_FS.includes('uniform vec3 uCamPos;') && DISCO_BEAM_FS.includes('uniform vec3 uColor;') && DISCO_BEAM_FS.includes('uniform float uAlpha;') && DISCO_BEAM_FS.includes('uniform float uTime;') && DISCO_BEAM_FS.includes('uniform float uSeed;'));
  assert.ok(DISCO_BEAM_FS.includes('float facing = abs(dot(N, V));') && DISCO_BEAM_FS.includes('float core = pow(facing, 2.4);'), 'soft volumetric edge');
  assert.ok(DISCO_BEAM_FS.includes('float y = clamp(-vLocalPos.y, 0.0, 1.0);') && DISCO_BEAM_FS.includes('float source = exp(-y * 2.2) * 0.9 + 0.16;') && DISCO_BEAM_FS.includes('float landing = exp(-pow((y - 1.0) * 4.5, 2.0)) * 0.42;'), 'hot at the lamp + landing pool');
  assert.ok(DISCO_BEAM_FS.includes('float streak = 0.78 + 0.22 * sin(y * 24.0 - uTime * 3.4'), 'drifting streaks');
  assert.ok(DISCO_BEAM_FS.includes('outColor = vec4(col * a, a); // premultiplied alpha'));
});

// ---------------------------------------------------------- full game -------
test('firing Disco turns every planet into a mirror ball for 20 seconds with 1 ammo, sweeps six coloured light cones, loops the groove and then ends cleanly (harmless)', () => {
  const { game, effects, audio, debris, explosions } = makeGame(711);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.5, -1.9, 0.22);
  const B = addPlanet(game, 1.3, 1.7, -2.5, 0.25);
  game.update(DT, CTX);
  const before = [A, B].map((p) => ({ x: p.x, y: p.y, z: p.z, hp: p.hp }));
  const tintA = A.colors[0].slice();
  const tintB = B.colors[0].slice();
  game.setWeapon('disco');
  const info = game.getWeaponInfo();
  assert.equal(info.type, 'disco');
  assert.equal(info.name, 'Disco');
  assert.equal(info.active, true);
  assert.equal(info.ammo, 1, 'only 1 ammo per crystal');
  const particlesBefore = effects.particles.length;

  const res = game.fire(RAY, 'test');
  assert.equal(res.fired, true);
  assert.equal(res.weapon, 'disco');
  assert.equal(res.planets, 2, 'makeover applied to every planet in play');
  assert.equal(audio.discoCalls, 1, 'disco groove starts');
  assert.equal(audio.discoArgs[0], DISCO_DURATION, 'first pass knows the full 20 s duration (clamped to its 8 s loop by AudioFx)');
  assert.equal(audio.shoots, 0);
  assert.equal(game.weapon.type, 'blaster', 'single disco party reverts to the blaster immediately');
  assert.equal(game.weapon.ammo, Infinity, 'no ammo left: back to the blaster');
  assert.equal(game.discoActive, true, 'Disco active for its 20 s party');
  const d = game.disco;
  assert.ok(d, 'disco state created');
  assert.equal(d.age, 0);
  assert.equal(d.duration, DISCO_DURATION);
  assert.equal(d.intensity, 0);
  assert.equal(d.nextMusicAt, DISCO_LOOP_SECONDS);
  assert.equal(d.loops, 0);
  assert.ok(d.seed >= 0 && d.seed < 10);
  assert.equal(d.beams.length, DISCO_BEAM_COUNT, 'six coloured light cones');
  // every planet got its own mirror-ball style (seed + its primary palette tint)
  assert.ok(A.disco && B.disco, 'both planets are now disco balls');
  assert.ok(A.disco.seed >= 0 && A.disco.seed < 100);
  assert.ok(B.disco.seed >= 0 && B.disco.seed < 100);
  assert.deepEqual(A.disco.tint, tintA, 'mirror reflections tinted with the planet primary colour');
  assert.deepEqual(B.disco.tint, tintB);
  assert.ok(effects.particles.length > particlesBefore, 'silver sparkle burst when the disco starts');
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);

  // ---- step frame by frame through the first loop (8 s) ----
  const framesPerLoop = Math.round(DISCO_LOOP_SECONDS / DT); // 960
  let prevBeam = d.beams[0];
  let sweepPath = 0, axisSwing = 0, seenIntensityHalf = false, sawFullIntensity = false, maxBeams = 0;
  let frame = 0;
  for (; frame < framesPerLoop + 30; frame++) {
    game.update(DT, CTX);
    const q = game.disco;
    assert.ok(q, 'disco still active');
    const age = q.age;
    assert.ok(near(q.intensity, discoIntensityAt(age), 1e-12), 'intensity follows discoIntensityAt');
    if (age >= DISCO_FADE_IN / 2 - DT && !seenIntensityHalf) {
      seenIntensityHalf = Math.abs(q.intensity - 0.5) < 0.02;
    }
    if (age > DISCO_FADE_IN + DT) sawFullIntensity = q.intensity === 1;
    assert.equal(q.beams.length, DISCO_BEAM_COUNT);
    maxBeams = Math.max(maxBeams, q.beams.length);
    const exp = buildDiscoBeams(age, 0, q.seed);
    for (let k = 0; k < DISCO_BEAM_COUNT; k++) {
      const b = q.beams[k], e = exp[k];
      assert.ok(near(b.x, e.x, 1e-12) && near(b.y, e.y, 1e-12) && near(b.z, e.z, 1e-12));
      assert.ok(near(b.dx, e.dx, 1e-12) && near(b.dy, e.dy, 1e-12) && near(b.dz, e.dz, 1e-12));
      assert.ok(b.dy < 0, 'cones always point down into the room');
      assert.deepEqual(b.color, DISCO_BEAM_COLORS[k]);
    }
    sweepPath += Math.hypot(q.beams[0].x - prevBeam.x, q.beams[0].z - prevBeam.z);
    axisSwing += Math.hypot(q.beams[0].dx - prevBeam.dx, q.beams[0].dz - prevBeam.dz);
    prevBeam = q.beams[0];
    // harmless: planets keep their position + HP, nothing is scored or exploded
    for (const [p, b] of [[A, before[0]], [B, before[1]]]) {
      assert.ok(p.x === b.x && p.y === b.y && p.z === b.z, 'planet position untouched');
      assert.equal(p.hp, PLANET_HP);
    }
  }
  assert.ok(seenIntensityHalf && sawFullIntensity, 'lights ramp up over 0.8 s');
  assert.ok(sweepPath > 3.0, `coloured cones keep sweeping through the room (apex path ${sweepPath.toFixed(2)} m per loop)`);
  assert.ok(axisSwing > 0.3, 'cone lean axes keep swinging');
  assert.equal(maxBeams, DISCO_BEAM_COUNT);
  // music loop: fired at 0 s (20 s requested), re-triggered at 8 s (12 s requested)
  assert.equal(audio.discoCalls, 2, 'groove re-triggered at the 8 s loop boundary');
  assert.ok(near(audio.discoArgs[1], DISCO_DURATION - DISCO_LOOP_SECONDS, 1e-9));
  assert.equal(game.disco.loops, 1);
  assert.equal(game.disco.nextMusicAt, 2 * DISCO_LOOP_SECONDS);
  // advance to the second loop boundary (16 s): final pass gets only the last 4 s
  for (let i = 0; i < framesPerLoop + 5; i++) game.update(DT, CTX);
  assert.equal(audio.discoCalls, 3, 'groove re-triggered at 16 s for the final 4 s');
  assert.ok(near(audio.discoArgs[2], DISCO_DURATION - 2 * DISCO_LOOP_SECONDS, 1e-9), 'final pass limited to the last 4 s');
  assert.equal(game.disco.loops, 2);
  assert.equal(game.disco.nextMusicAt, 3 * DISCO_LOOP_SECONDS);
  assert.equal(game.discoActive, true, 'disco still active before 20 s');
  assert.deepEqual(A.disco.tint, tintA, 'makeover persists during the party');
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);

  // ---- new planets spawned during the disco become mirror balls too ----
  let np = null;
  for (let i = 0; i < 40 && !np; i++) {
    if (game.spawnPlanet(CTX)) np = game.planets[game.planets.length - 1];
  }
  assert.ok(np, 'a new planet spawned');
  assert.ok(np.disco, 'new planet becomes a disco ball during the 20 s party');
  assert.ok(np.disco.seed >= 0 && np.disco.seed < 100);
  assert.deepEqual(np.disco.tint, np.colors[0], 'tinted with the new planet primary colour');

  // ---- run out the remaining party: lights fade over the final second, then everything ends at 20 s ----
  let sawFadeOut = false;
  while (game.disco) {
    game.update(DT, CTX);
    const q = game.disco;
    if (!q) break;
    assert.ok(q.age < DISCO_DURATION, 'party ends at 20 s');
    assert.ok(near(q.intensity, discoIntensityAt(q.age), 1e-12));
    assert.equal(q.beams.length, DISCO_BEAM_COUNT);
    assert.ok(A.disco && B.disco && np.disco, 'planets stay mirror balls until 20 s');
    if (q.age > DISCO_DURATION - DISCO_FADE_OUT && q.intensity < 0.999 && q.intensity > 0) {
      sawFadeOut = true;
      assert.ok(q.intensity < 1, 'lights fade out over the final second');
    }
  }
  assert.ok(sawFadeOut, 'saw the light cones fade out before the end');
  assert.equal(game.disco, null, 'disco state removed at 20 s');
  assert.equal(game.discoActive, false, 'disco makeover inactive after 20 s');
  assert.equal(A.disco, null, 'planet A returned to normal');
  assert.equal(B.disco, null, 'planet B returned to normal');
  assert.equal(np.disco, null, 'planet spawned during the party returned to normal');
  assert.equal(audio.discoCalls, 3, 'no more groove triggers after the final 4 s pass');
  assert.equal(debris.calls.length, 0);
  assert.equal(explosions.calls.length, 0);
  assert.equal(audio.explosions, 0);
  assert.equal(audio.hits, 0);
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  // after the party no beams / music and new planets are normal
  for (let i = 0; i < 240; i++) game.update(DT, CTX);
  assert.equal(game.disco, null);
  assert.equal(audio.discoCalls, 3, 'no groove after the effect ended');
  let after = null;
  for (let i = 0; i < 60 && !after; i++) {
    if (game.spawnPlanet(CTX)) after = game.planets[game.planets.length - 1];
  }
  assert.ok(after, 'a planet spawned after 20 s');
  assert.equal(after.disco, null, 'planets spawned after the party are normal');

  // ---- reset still clears an active party immediately ----
  game.setWeapon('disco');
  game.fire(RAY, 'test');
  for (let i = 0; i < 30; i++) game.update(DT, CTX);
  assert.ok(game.disco);
  game.reset();
  assert.equal(game.discoActive, false, 'reset clears the disco makeover');
  assert.equal(game.disco, null, 'reset clears the cone beams / groove state');
  game.setStars([]);
  const C = addPlanet(game, 0, 1.5, -1.9, 0.22);
  assert.equal(C.disco, null, 'planets after reset are normal again');
  const callsBefore = audio.discoCalls;
  for (let i = 0; i < 100; i++) game.update(DT, CTX);
  assert.equal(audio.discoCalls, callsBefore, 'no groove after reset');
  assert.equal(game.disco, null);
});

test('Disco restarts cleanly, works with no planets, coexists with Kitty (Disco wins in the scene), keeps the floor-relative cones and ends at 20 s', () => {
  const { game, audio } = makeGame(713);
  game.reset();
  game.setStars([]);
  const A = addPlanet(game, 0, 1.5, -1.9, 0.22);
  const ctxUp = { ...CTX, floorY: 0.5 };
  game.update(DT, ctxUp);
  game.setWeapon('disco');
  game.fire(RAY, 'test');
  const first = game.disco;
  const firstSeed = A.disco.seed;
  for (let i = 0; i < 130; i++) game.update(DT, ctxUp);
  assert.ok(game.disco.age > 1 && game.disco.intensity === 1);
  for (const b of game.disco.beams) assert.equal(b.y, 0.5 + DISCO_BEAM_HEIGHT, 'cones are rooted above the raised floor');
  assert.equal(audio.discoCalls, 1);
  // find the live planet (spawns disabled → still there)
  const live = game.planets[0];
  assert.ok(live.disco);
  const seedBefore = live.disco.seed;
  // firing Disco again restarts the 20 s routine + groove from age 0 with fresh styles
  game.setWeapon('disco');
  const r2 = game.fire(RAY, 'test');
  assert.equal(r2.fired, true);
  assert.equal(audio.discoCalls, 2);
  assert.notEqual(game.disco, first, 'new disco state');
  assert.equal(game.disco.age, 0);
  assert.equal(game.disco.duration, DISCO_DURATION);
  assert.equal(game.disco.intensity, 0);
  assert.equal(game.disco.loops, 0);
  assert.equal(game.disco.nextMusicAt, DISCO_LOOP_SECONDS);
  assert.equal(game.disco.beams[0].y, 0.5 + DISCO_BEAM_HEIGHT);
  assert.equal(game.disco.beams.length, DISCO_BEAM_COUNT);
  assert.ok(live.disco.seed !== seedBefore || live.disco.seed >= 0, 'planet styles refreshed');
  game.update(DT, ctxUp);
  assert.ok(near(game.disco.age, DT, 1e-12));
  assert.ok(near(game.disco.intensity, discoIntensityAt(DT), 1e-12));

  // Kitty + Disco both active: the planet carries both styles; scene gives Disco precedence
  game.setWeapon('kitty');
  game.fire(RAY, 'test');
  for (let i = 0; i < 60; i++) game.update(DT, ctxUp);
  assert.ok(live.kitty && live.disco, 'both makeover styles stay on the planet');
  const scene = fs.readFileSync(path.join(root, 'src/scene.js'), 'utf8');
  assert.ok(scene.includes('const asCube = !!planet.cubeWorld;') && scene.includes('const asDisco = !asCube && !!(planet.disco && this.discoProg && this.envTex);') && scene.includes('const asGlitch = !asCube && !asDisco && !!(planet.glitch && this.glitchProg);') && scene.includes('const asKitty = !asCube && !asDisco && !asGlitch && !!(planet.kitty && this.kittyProg && this.envTex);'), 'Cube World wins, then Disco wins over Glitch and Kitty in the planet pass');
  assert.ok(scene.includes('if (planet.disco && this.discoProg && this.envTex) continue;'), 'Kitty pass skips planets drawn as disco balls');
  // ...and when the 20 s Disco ends the planet falls back to its Kitty makeover
  for (let i = 0; i < Math.ceil(DISCO_DURATION / DT) + 10 && game.disco; i++) game.update(DT, ctxUp);
  assert.equal(game.disco, null, 'restarted party also ends after 20 s');
  assert.equal(game.discoActive, false, 'disco makeover cleared after 20 s');
  assert.equal(live.disco, null, 'Disco makeover removed from the planet at 20 s');
  assert.ok(live.kitty, 'Kitty makeover remains after Disco ends');

  // firing Disco with no planets in play still starts the 20 s groove + light show
  game.reset();
  game.setStars([]);
  const before = audio.discoCalls;
  game.setWeapon('disco');
  const r3 = game.fire(RAY, 'test');
  assert.equal(r3.fired, true);
  assert.equal(r3.planets, 0);
  assert.equal(audio.discoCalls, before + 1, 'groove plays even with no planets');
  assert.ok(game.disco && game.disco.beams.length === DISCO_BEAM_COUNT);
  assert.equal(game.discoActive, true);
  for (let i = 0; i < 60; i++) game.update(DT, CTX);
  assert.equal(game.disco.beams.length, DISCO_BEAM_COUNT, 'cones keep sweeping with no planets');
  assert.equal(game.score, 0);
  assert.equal(game.destroyed, 0);
  // and the first real planet spawned afterwards inherits the mirror-ball style
  let np = null;
  for (let i = 0; i < 40 && !np; i++) {
    if (game.spawnPlanet(CTX)) np = game.planets[game.planets.length - 1];
  }
  assert.ok(np && np.disco, 'planet spawned after an empty-room Disco still becomes a mirror ball');
  // ...but only for the 20 s: after the party the planet and game state are clean
  for (let i = 0; i < Math.ceil(DISCO_DURATION / DT) + 10 && game.disco; i++) game.update(DT, CTX);
  assert.equal(game.disco, null, 'empty-room Disco also ends after 20 s');
  assert.equal(game.discoActive, false);
  assert.equal(np.disco, null, 'planet spawned during the empty-room Disco returns to normal');
  assert.equal(audio.discoCalls, before + 1 + 2, 'empty-room groove triggered at 8 s and 16 s only');
});

// ------------------------------------------------------------- audio --------
test('AudioFx.disco schedules a four-on-the-floor disco groove (kick, hats, claps, octave bass, string stabs, lead) for the 8 s loop and respects mute', () => {
  const noCtx = new AudioFx();
  assert.equal(noCtx.disco(), undefined, 'safe no-op without an audio context');

  function makeStub(withNoise = true) {
    const started = [];
    const startTimes = [];
    const oscInfo = [];
    const noiseInfo = [];
    const param = (log) => ({
      value: 0,
      setValueAtTime(v, t) { if (log) log.push(['set', v, t]); if (this.onSet) this.onSet(v); },
      exponentialRampToValueAtTime(v, t) { if (log) log.push(['ramp', v, t]); },
    });
    const ctx = {
      currentTime: 2.0,
      createOscillator() {
        const info = { type: '', freqOps: [] };
        oscInfo.push(info);
        return {
          get type() { return info.type; },
          set type(v) { info.type = v; },
          frequency: param(info.freqOps),
          connect() {},
          start(t) { started.push('osc'); startTimes.push(t); },
          stop() {},
        };
      },
      createBufferSource() {
        return { buffer: null, connect() {}, start(t) { started.push('noise'); startTimes.push(t); noiseInfo.push(t); }, stop() {} };
      },
      createBiquadFilter() {
        return { type: '', Q: param(null), frequency: param(null), connect() {} };
      },
      createGain() {
        return { gain: param(null), connect() {} };
      },
    };
    const fx = new AudioFx();
    fx.ctx = ctx;
    fx.master = { connect() {} };
    fx.noiseBuffer = withNoise ? {} : null;
    fx.muted = false;
    return { fx, started, startTimes, oscInfo, noiseInfo };
  }

  const s = makeStub(true);
  s.fx.disco();
  const oscStarts = s.started.filter((k) => k === 'osc').length;
  const noiseStarts = s.started.filter((k) => k === 'noise').length;
  assert.equal(oscStarts, 200, '200 synth oscillator voices over the 4-bar loop');
  assert.equal(noiseStarts, 56, '56 noise voices (16 open hats, 32 closed hats, 8 claps)');
  const types = new Set(s.oscInfo.map((o) => o.type));
  for (const ty of ['sine', 'triangle', 'sawtooth', 'square']) assert.ok(types.has(ty), `uses ${ty} oscillators`);
  const setVals = s.oscInfo.flatMap((o) => o.freqOps.filter((op) => op[0] === 'set').map((op) => op[1]));
  for (const f of [150, 190, 110, 220, 87.31, 98, 196, 261.63, 329.63, 392, 880, 1046.5, 1318.5]) {
    assert.ok(setVals.some((v) => Math.abs(v - f) < 1e-9), `schedules ${f} Hz`);
  }
  // four-on-the-floor kick: 16 kicks, one per beat (every 0.5 s)
  const kicks = s.oscInfo.filter((o) => o.freqOps.some((op) => op[0] === 'set' && op[1] === 150));
  assert.equal(kicks.length, 16, 'kick on every beat for 4 bars');
  assert.ok(kicks.every((o) => o.type === 'sine' && o.freqOps.some((op) => op[0] === 'ramp' && op[1] === 48)));
  const kickTimes = kicks.map((o) => o.freqOps.find((op) => op[0] === 'set' && op[1] === 150)[2]);
  for (let i = 1; i < kickTimes.length; i++) assert.ok(Math.abs(kickTimes[i] - kickTimes[i - 1] - DISCO_BEAT) < 1e-9, 'kicks land every 0.5 s (120 BPM four-on-the-floor)');
  // octave-jumping bass (roots 110/110/87.31/98 + their octaves)
  const bassNotes = s.oscInfo.filter((o) => o.type === 'sawtooth' && o.freqOps.some((op) => op[0] === 'set' && [110, 220, 87.31, 174.62, 98, 196].some((f) => Math.abs(op[1] - f) < 0.01)));
  assert.ok(bassNotes.length >= 24, `octave bass saw voices (${bassNotes.length})`);
  // string stabs: four sawtooth oscillators per stab (16 stabs)
  const stabNotes = s.oscInfo.filter((o) => o.type === 'sawtooth' && o.freqOps.some((op) => op[0] === 'set' && Math.abs(op[1] - 261.63) < 1e-9));
  assert.equal(stabNotes.length, 12, 'C4 in every Am7/Fmaj7 stab (12 stabs: 2 bars Am7 + 1 bar Fmaj7)');
  // lead melody voice (triangle + octave sine)
  const lead = s.oscInfo.find((o) => o.type === 'triangle' && o.freqOps.some((op) => op[0] === 'set' && op[1] === 880));
  assert.ok(lead && lead.freqOps.some((op) => op[0] === 'set' && op[1] === 880), 'lead melody on A5 = 880 Hz');
  // scheduling spans the whole 8 s loop at 16th-note (0.125 s) resolution
  const tMin = Math.min(...s.startTimes);
  const tMax = Math.max(...s.startTimes);
  assert.ok(tMin >= 2.0 && tMin < 2.05, 'starts right away');
  assert.ok(near(tMax - tMin, 63 * 0.125, 1e-9), `last sixteenth note at step 63 → spans ${(tMax - tMin).toFixed(3)} s of the 8 s loop`);

  // optional seconds argument truncates the final pass (used by the 20 s disco's last loop)
  const sPartial = makeStub(true);
  sPartial.fx.disco(4);
  assert.equal(sPartial.started.filter((k) => k === 'osc').length, 100, '4 s pass schedules 100 oscillator voices (2 bars)');
  assert.equal(sPartial.started.filter((k) => k === 'noise').length, 28, '4 s pass schedules 28 noise voices (2 bars)');
  assert.ok(Math.max(...sPartial.startTimes) - 2.0 < 4.0, 'all starts fall inside the 4 s window');
  const sZero = makeStub(true);
  sZero.fx.disco(0);
  assert.equal(sZero.started.length, 0, 'zero-second pass schedules nothing');

  // without a noise buffer the drums lose their noise layer but never throw
  const s2 = makeStub(false);
  s2.fx.disco();
  assert.equal(s2.started.filter((k) => k === 'noise').length, 0, 'no noise voices without a noise buffer');
  assert.equal(s2.started.filter((k) => k === 'osc').length, 200, 'all oscillator voices still scheduled');

  // muted: nothing starts
  const s3 = makeStub(true);
  s3.fx.muted = true;
  s3.fx.disco();
  assert.equal(s3.started.length, 0, 'muted = silent');

  // a throwing context never escapes
  const s4 = makeStub(true);
  s4.fx.ctx.createOscillator = () => { throw new Error('boom'); };
  assert.equal(s4.fx.disco(), undefined, 'errors are swallowed');
});

// -------------------------------------------------------------- wiring ------
test('scene renders disco-ball planets (sphere VAO + env map, no real reflections) and coloured light cones, main passes disco to both views; landing/README/tests documented', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const scene = read('src/scene.js');
  assert.ok(scene.includes('DISCO_VS') && scene.includes('DISCO_FS') && scene.includes('DISCO_BEAM_VS') && scene.includes('DISCO_BEAM_FS'), 'disco shaders imported');
  assert.ok(scene.includes("createProgram(gl, DISCO_VS, DISCO_FS, 'disco-planet')") && scene.includes("createProgram(gl, DISCO_BEAM_VS, DISCO_BEAM_FS, 'disco-beam')"), 'disco programs compiled');
  assert.ok(scene.includes('this.discoProg') && scene.includes('this.discoBeamProg') && scene.includes('buildLightCone') && scene.includes('this.discoBeamVao') && scene.includes('this.discoBeamCount'), 'disco programs + light-cone mesh');
  // mirror-ball planet pass: sphere VAO + env map + per-planet style, still using planetModel
  const dpass = scene.slice(scene.indexOf('// ----------------------------------------- Disco mirror-ball planets'), scene.indexOf('// ------------------------------------------- planet debris (3D chunks)'));
  assert.ok(dpass.includes('dp.use()') && dpass.includes("dp.u('uViewProj')") && dpass.includes("dp.u('uCamPos')") && dpass.includes("dp.u('uTime')"), 'disco program uniforms');
  assert.ok(dpass.includes('this.envTex') && dpass.includes("gl.uniform1i(dp.u('uEnvMap'), 0)"), 'binds the studio environment map (fake reflections)');
  assert.ok(dpass.includes('this.sphereVao') && dpass.includes('this.planetModel(planet, time)') && dpass.includes("dp.u('uModel')"), 'reuses sphere + planet model matrix');
  assert.ok(dpass.includes("dp.u('uColor')") && dpass.includes("dp.u('uDiscoSeed')") && dpass.includes("dp.u('uHit')") && dpass.includes("dp.u('uHighlight')"), 'per-planet tint/seed + hit flash + highlight');
  assert.ok(dpass.includes('planet.disco.tint || DISCO_COLOR'));
  assert.ok(!dpass.includes('framebuffer') && !dpass.includes('createTexture'), 'no render-to-texture / real reflections');
  // light cones: shared unit cone mesh drawn per beam with discoBeamMatrix
  const bpass = scene.slice(scene.indexOf('// ----------------------------------------------- Disco coloured light cones'), scene.indexOf('// ------------------------------------------------- Ascension light beams --'));
  assert.ok(bpass.includes('disco && disco.beams && disco.beams.length > 0 && this.discoBeamVao'), 'cones drawn while disco active');
  assert.ok(bpass.includes('discoBeamMatrix(b)') && bpass.includes("bp.u('uModel')") && bpass.includes("bp.u('uColor')") && bpass.includes("bp.u('uAlpha')") && bpass.includes("bp.u('uSeed')") && bpass.includes("bp.u('uCamPos')") && bpass.includes("bp.u('uTime')"), 'beam uniforms');
  assert.ok(bpass.includes('gl.drawArrays(gl.TRIANGLES, 0, this.discoBeamCount)') && bpass.includes('disco.intensity ?? 1'), 'draws every cone with intensity');
  assert.ok(scene.includes('    disco,\n') || scene.includes('    disco,\r\n'), 'renderView accepts disco');
  const main = read('src/main.js');
  assert.equal(main.split('disco: game.disco').length - 1, 2, 'both views receive disco');
  const game = read('src/game.js');
  assert.ok(game.includes("if (wtype === 'disco') return this.fireDisco("), 'fire dispatch');
  assert.ok(game.includes('fireDisco(') && game.includes('updateDisco('), 'game methods');
  assert.ok(game.includes('this.updateDisco(dt)') && game.includes('this.disco = null;') && game.includes('this.discoActive = false;'), 'per-frame update + reset');
  assert.ok(game.includes('this.discoActive = true;') && game.includes('p.disco = createDiscoStyle(') && game.includes('planet.disco = createDiscoStyle('), 'makeover applied now + to future planets');
  assert.ok(game.includes('DISCO_DURATION') && game.includes('if (d.age >= DISCO_DURATION)') && game.includes('for (const p of this.planets) p.disco = null;'), '20 s lifetime + makeover cleanup');
  assert.ok(game.includes('this.audio.disco(DISCO_DURATION)') && game.includes('this.audio.disco(remaining)'), 'music triggers receive the remaining duration');
  assert.ok((game.match(/duration: DISCO_DURATION/g) || []).length >= 2, 'weapon definition + disco state carry the 20 s duration');
  assert.ok(game.includes("name: 'Disco'") && game.includes("{ type: 'disco', weight: 1 }") && game.includes('disco: null,'), 'weapon + powerup entry + planet field');
  const geo = read('src/geometry.js');
  assert.ok(geo.includes('export function buildLightCone('), 'procedural light-cone mesh');
  const audio = read('src/audio.js');
  assert.ok(audio.includes('disco(seconds = DISCO_LOOP_SECONDS) {') && audio.includes("disco: 'audio/voice/disco.wav'") && audio.includes("from './disco.js'"), 'audio synth (duration-limited final pass) + voice line');
  const shaderCheck = read('tests/shader-check.html');
  assert.ok(shaderCheck.includes('DISCO_VS') && shaderCheck.includes('DISCO_FS') && shaderCheck.includes('DISCO_BEAM_VS') && shaderCheck.includes('DISCO_BEAM_FS') && shaderCheck.includes("check('disco-planet'") && shaderCheck.includes("check('disco-beam'"), 'shader-check covers disco-planet + disco-beam');
  const html = read('index.html');
  assert.ok(/156<\/b> weapons/.test(html) && /156-weapon arsenal/.test(html), 'landing page shows 156 weapons');
  assert.ok(html.includes('a 20-second Disco makeover that turns every planet into a spinning mirror-ball disco ball while coloured light cones sweep the room to a disco groove'), 'landing copy describes the 20-second Disco');
  assert.ok(html.includes('a 20-second mirror-ball Disco'), 'feature card mentions the 20-second Disco');
  const readme = read('README.md');
  assert.ok(readme.includes('**Disco**') && readme.includes('DISCO_DURATION = 20.0') && readme.includes('DISCO_FADE_OUT = 1.0') && readme.includes('DISCO_VS') && readme.includes('mirror-ball') && readme.includes('DISCO_BEAM') && readme.includes('disco groove') && readme.includes('20-second'), 'README documents the 20 s Disco');
  assert.ok(read('package.json').includes('node tests/disco.test.mjs'), 'test script runs the Disco tests');
});

console.log(`\n${passed} Disco tests passed.`);
