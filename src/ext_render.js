// Renderer for the extended arsenal: procedural makeover meshes (EXTLOOK),
// camera-facing billboard sprites (EXT_SPRITE) and full-screen filters
// (EXT_FILTER). Kept separate from scene.js so the main renderer stays lean.

import { createProgram, createBuffer } from './gl.js';
import { buildSphere } from './geometry.js';
import { m4mulChain, m4scale, m4rotY, m4rotX, m4translation } from './math.js';
import { EXT_SPRITE_VS, EXT_SPRITE_FS, EXTPLANT_VS, EXTPLANT_FS, EXTOBJ_VS, EXTOBJ_FS, EXTANIMAL_VS, EXTANIMAL_FS, EXTLOOK_VS, EXTLOOK_FS, EXT_FILTER_VS, EXT_FILTER_FS } from './ext_shaders.js';
import {
  buildMapleTreeMesh, buildWillowTreeMesh, buildCoralReefMesh, buildCactusMesh,
  EXT_PLANT_INFO, extPlantYaw, writeExtPlantMatrix,
} from './ext_plants.js';
import {
  buildBowlingBallMesh, buildCoconutMesh, buildCoconutHalfMesh, buildBeachBallMesh,
  buildGumballMesh, buildPumpkinMesh, buildAsteroidMesh, buildVolcanoMesh, buildSlotMachineMesh,
  EXT_OBJECT_KIND, EXT_OBJECT_MESH, writeExtObjectMatrix,
} from './ext_objects.js';
import { slotReelAngles, slotLeverAmount, slotMachineScale } from './slot_machine.js';
import {
  buildGooseMesh, buildCatMesh, buildKaijuMesh, buildEelMesh, buildLuckyCatMesh,
  buildFrogMesh, buildCoralFishMesh, buildSamuraiMesh,
  EXT_ANIMAL, writeExtAnimalMatrix, writeExtEelMatrix,
} from './ext_animals.js';

const MAX_SPRITES = 3200;
const FLOATS_PER_VERTEX = 17; // pos3 uv2 color4 params4 extra4 (seed/params)
const FLOATS_PER_SPRITE = 6 * FLOATS_PER_VERTEX;
const QUAD_UV = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
const PLANT_MATRIX = new Float32Array(16);
const OBJ_MATRIX = new Float32Array(16);
const ANIMAL_MATRIX = new Float32Array(16);
const fract = (x) => x - Math.floor(x);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth01 = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

function meshForLook(R, kind) {
  if (kind === 'donut') return R.torus;
  if (kind === 'origami') return R.crane;
  if (kind === 'pixel') return R.cube;
  if (kind === 'lowpoly') return R.lowpoly;
  return R.sphere;
}

// --------------------------------------------------------------- geometries --
function torusMesh(R = 0.72, r = 0.3, segs = 36, tube = 16) {
  const positions = [];
  const normals = [];
  const indices = [];
  for (let i = 0; i <= segs; i++) {
    const u = (i / segs) * Math.PI * 2;
    const cu = Math.cos(u);
    const su = Math.sin(u);
    for (let j = 0; j <= tube; j++) {
      const v = (j / tube) * Math.PI * 2;
      const cv = Math.cos(v);
      const sv = Math.sin(v);
      positions.push((R + r * cv) * cu, r * sv, (R + r * cv) * su);
      normals.push(cv * cu, sv, cv * su);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < tube; j++) {
      const a = i * (tube + 1) + j;
      const b = a + tube + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint16Array(indices) };
}

function cubeMesh() {
  const faces = [
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    [[-1, 0, 0], [0, 1, 0], [0, 0, -1]],
    [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
    [[0, -1, 0], [0, 0, -1], [1, 0, 0]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
    [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
  ];
  const positions = [];
  const normals = [];
  const indices = [];
  let vi = 0;
  for (const [n, u, v] of faces) {
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [cu, cv] of corners) {
      positions.push(n[0] * 0.86 + u[0] * cu * 0.86 + v[0] * cv * 0.86, n[1] * 0.86 + u[1] * cu * 0.86 + v[1] * cv * 0.86, n[2] * 0.86 + u[2] * cu * 0.86 + v[2] * cv * 0.86);
      normals.push(n[0], n[1], n[2]);
    }
    indices.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
    vi += 4;
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint16Array(indices) };
}

// Faceted paper crane: body diamond, two raised wings, neck and tail.
function craneMesh() {
  const tris = [];
  const add = (a, b, c) => tris.push(a, b, c);
  const bodyFront = [0, 0.02, 0.95], bodyBack = [0, 0.05, -0.85];
  const left = [-0.42, -0.1, 0], right = [0.42, -0.1, 0];
  const top = [0, 0.42, 0.05], bottom = [0, -0.32, 0.05];
  add(bodyFront, top, right); add(bodyFront, left, top);
  add(bodyFront, right, bottom); add(bodyFront, bottom, left);
  add(bodyBack, right, top); add(bodyBack, top, left);
  add(bodyBack, bottom, right); add(bodyBack, left, bottom);
  // wings
  add(top, [-1.25, 1.0, -0.1], left); add(top, right, [1.25, 1.0, -0.1]);
  add(left, [-1.25, 1.0, -0.1], [-0.35, 0.08, -0.55]); add(right, [0.35, 0.08, -0.55], [1.25, 1.0, -0.1]);
  // neck + head + tail
  add(bodyFront, [0.14, 0.62, 0.95], [0, 0.08, 0.55]); add(bodyFront, [0, 0.08, 0.55], [-0.14, 0.62, 0.95]);
  add([0.14, 0.62, 0.95], [0, 0.5, 1.22], [-0.14, 0.62, 0.95]);
  add(bodyBack, [0.16, 0.5, -1.25], [-0.16, 0.5, -1.25]);
  const positions = new Float32Array(tris.length * 3);
  const normals = new Float32Array(tris.length * 3);
  for (let i = 0; i < tris.length; i += 3) {
    const a = tris[i], b = tris[i + 1], c = tris[i + 2];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    for (let k = 0; k < 3; k++) {
      positions[(i + k) * 3] = tris[i + k][0];
      positions[(i + k) * 3 + 1] = tris[i + k][1];
      positions[(i + k) * 3 + 2] = tris[i + k][2];
      normals[(i + k) * 3] = nx;
      normals[(i + k) * 3 + 1] = ny;
      normals[(i + k) * 3 + 2] = nz;
    }
  }
  const indices = new Uint16Array(tris.length);
  for (let i = 0; i < tris.length; i++) indices[i] = i;
  return { positions, normals, indices };
}

function uploadMesh(gl, mesh) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  createBuffer(gl, gl.ARRAY_BUFFER, mesh.positions);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  if (mesh.normals) {
    createBuffer(gl, gl.ARRAY_BUFFER, mesh.normals);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
  }
  createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, mesh.indices);
  gl.bindVertexArray(null);
  return { vao, count: mesh.indices.length };
}

function uploadPlantMesh(gl, mesh) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  createBuffer(gl, gl.ARRAY_BUFFER, mesh.positions);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  createBuffer(gl, gl.ARRAY_BUFFER, mesh.normals);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
  createBuffer(gl, gl.ARRAY_BUFFER, mesh.colors);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
  createBuffer(gl, gl.ARRAY_BUFFER, mesh.parts);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  return { vao, count: mesh.count };
}

function uploadObjectMesh(gl, mesh) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  createBuffer(gl, gl.ARRAY_BUFFER, mesh.positions);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  createBuffer(gl, gl.ARRAY_BUFFER, mesh.normals);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
  createBuffer(gl, gl.ARRAY_BUFFER, mesh.parts);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  return { vao, count: mesh.count };
}

export function initExtRenderer(gl, sphereMesh) {
  const R = {};
  R.spriteProg = createProgram(gl, EXT_SPRITE_VS, EXT_SPRITE_FS, 'ext-sprite');
  R.plantProg = createProgram(gl, EXTPLANT_VS, EXTPLANT_FS, 'ext-plant');
  R.objProg = createProgram(gl, EXTOBJ_VS, EXTOBJ_FS, 'ext-obj');
  R.animalProg = createProgram(gl, EXTANIMAL_VS, EXTANIMAL_FS, 'ext-animal');
  R.lookProg = createProgram(gl, EXTLOOK_VS, EXTLOOK_FS, 'ext-look');
  R.filterProg = createProgram(gl, EXT_FILTER_VS, EXT_FILTER_FS, 'ext-filter');
  // Procedural 3D meshes for the extended plants / coral reef (vertex-coloured,
  // drawn with the EXTPLANT program: maple, willow, coral reef and cactus).
  R.plantMeshes = {
    maple: uploadPlantMesh(gl, buildMapleTreeMesh()),
    willow: uploadPlantMesh(gl, buildWillowTreeMesh()),
    coral: uploadPlantMesh(gl, buildCoralReefMesh()),
    cactus: uploadPlantMesh(gl, buildCactusMesh()),
  };
  // Procedural 3D thrown / bouncing objects (EXTOBJ program): bowling ball,
  // coconut + cracked halves, beach ball, gumball, pumpkin, asteroid and the
  // open-topped Volcano cone world prop.
  R.objMeshes = {
    bowling: uploadObjectMesh(gl, buildBowlingBallMesh()),
    coconut: uploadObjectMesh(gl, buildCoconutMesh()),
    coconutHalf: uploadObjectMesh(gl, buildCoconutHalfMesh()),
    beachball: uploadObjectMesh(gl, buildBeachBallMesh()),
    gumball: uploadObjectMesh(gl, buildGumballMesh()),
    pumpkin: uploadObjectMesh(gl, buildPumpkinMesh()),
    asteroid: uploadObjectMesh(gl, buildAsteroidMesh()),
    volcano: uploadObjectMesh(gl, buildVolcanoMesh()),
    slotmachine: uploadObjectMesh(gl, buildSlotMachineMesh()),
  };
  // Procedural 3D animals + humanoid actors (EXTANIMAL program, same vertex
  // layout as plants): Noodles the Goose, Purrcy the Cat, Kaiju, Slippery Eel,
  // Lucky Cat, frogs, Coral Reef's tiny fish and the armoured Samurai.
  R.animalMeshes = {
    goose: uploadPlantMesh(gl, buildGooseMesh()),
    cat: uploadPlantMesh(gl, buildCatMesh()),
    kaiju: uploadPlantMesh(gl, buildKaijuMesh()),
    eel: uploadPlantMesh(gl, buildEelMesh()),
    luckycat: uploadPlantMesh(gl, buildLuckyCatMesh()),
    frog: uploadPlantMesh(gl, buildFrogMesh()),
    fish: uploadPlantMesh(gl, buildCoralFishMesh()),
    samurai: uploadPlantMesh(gl, buildSamuraiMesh()),
  };
  // Real UV sphere (radius 1) used by the sphere-based makeover looks (puppy,
  // dino, sushi, pizza, karaoke, frost, soap); callers may pass their own.
  R.sphere = uploadMesh(gl, sphereMesh || buildSphere(24, 18));
  R.lowpoly = uploadMesh(gl, lowPolySphere());
  R.torus = uploadMesh(gl, torusMesh());
  R.cube = uploadMesh(gl, cubeMesh());
  R.crane = uploadMesh(gl, craneMesh());
  R.emptyVao = gl.createVertexArray();
  R.spriteVao = gl.createVertexArray();
  gl.bindVertexArray(R.spriteVao);
  R.spriteVbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, R.spriteVbo);
  R.spriteData = new Float32Array(MAX_SPRITES * FLOATS_PER_SPRITE);
  gl.bufferData(gl.ARRAY_BUFFER, R.spriteData.byteLength, gl.DYNAMIC_DRAW);
  const stride = FLOATS_PER_VERTEX * 4;
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0); // world position
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 12); // quad UV
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 20); // rgba colour
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 36); // size, shape, rot, stretch
  gl.enableVertexAttribArray(4);
  gl.vertexAttribPointer(4, 4, gl.FLOAT, false, stride, 52); // per-sprite seed + params
  gl.bindVertexArray(null);
  return R;
}

function lowPolySphere() {
  // icosahedron (12 vertices, 20 flat faces) for faceted crystal planets
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map((p) => { const l = Math.hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l]; });
  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  const positions = [];
  const normals = [];
  const indices = [];
  let k = 0;
  for (const f of faces) {
    const a = v[f[0]], b = v[f[1]], c = v[f[2]];
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    let ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    let nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    for (const p of [a, b, c]) {
      positions.push(p[0], p[1], p[2]);
      normals.push(nx, ny, nz);
      indices.push(k++);
    }
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint16Array(indices) };
}

// ----------------------------------------------------------- look palettes --
const LOOK_COLORS = {
  puppy: [[0.86, 0.58, 0.32], [0.38, 0.2, 0.1]],
  dino: [[0.28, 0.68, 0.36], [0.1, 0.36, 0.2]],
  sushi: [[1.0, 0.55, 0.42], [0.95, 0.95, 0.9]],
  pizza: [[1.0, 0.82, 0.3], [0.82, 0.18, 0.12]],
  karaoke: [[1.0, 1.0, 1.0], [0.3, 0.9, 1.0]],
  frost: [[0.72, 0.9, 1.0], [1.0, 1.0, 1.0]],
  soap: [[1.0, 1.0, 1.0], [1.0, 1.0, 1.0]],
  pixel: [[0.62, 0.3, 0.95], [1.0, 0.5, 0.2]],
  lowpoly: [[0.62, 0.9, 1.0], [1.0, 0.7, 0.95]],
  donut: [[1.0, 0.5, 0.72], [0.86, 0.62, 0.34]],
  origami: [[0.95, 0.3, 0.25], [1.0, 1.0, 1.0]],
  cactus: [[0.3, 0.72, 0.36], [1.0, 0.45, 0.6]],
  coral: [[1.0, 0.5, 0.65], [0.3, 0.85, 0.85]],
};
const LOOK_KIND = { puppy: 0, dino: 1, sushi: 2, pizza: 3, karaoke: 4, frost: 5, soap: 6, pixel: 7, lowpoly: 8, donut: 9, origami: 10 };
// Exposed so the main planet pass can skip textured spheres that EXTLOOK draws.
export const EXT_LOOK_KINDS = LOOK_KIND;

// ------------------------------------------------------------------ drawing --
export function drawExtRenderer(R, params) {
  const { gl, viewProj, viewMatrix, camPos, time, ext, planets, ships, planetModel, shipModelMatrix } = params;
  if (!R || !ext) return;

  // ---- 1) procedural makeover looks for planets and ships ----------------
  // Reuse the two scratch arrays across frames/eyes to avoid per-view garbage.
  const lookPlanets = R._lookPlanets || (R._lookPlanets = []);
  lookPlanets.length = 0;
  if (planets) {
    for (const p of planets) {
      if (!p.extLook || !(p.extLook.kind in LOOK_KIND)) continue;
      if (p.dumpling) continue; // Dumpling keeps top precedence
      if (p.cubeWorld) continue;
      if (p.kitty || p.disco || p.glitch) continue;
      lookPlanets.push(p);
    }
  }
  const lookShips = R._lookShips || (R._lookShips = []);
  lookShips.length = 0;
  if (ships) {
    for (const s of ships) {
      if (!s.extLook || !(s.extLook.kind in LOOK_KIND)) continue;
      if (s.dumpling) continue;
      lookShips.push(s);
    }
  }
  if (lookPlanets.length > 0 || lookShips.length > 0) {
    const lp = R.lookProg;
    lp.use();
    gl.uniformMatrix4fv(lp.u('uViewProj'), false, viewProj);
    gl.uniform3fv(lp.u('uCamPos'), camPos);
    gl.uniform1f(lp.u('uTime'), time);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    const drawLook = (look, model, seed, highlight, hit, mesh) => {
      const kindName = look.kind;
      const cols = LOOK_COLORS[kindName] || [[1, 1, 1], [0.9, 0.8, 0.5]];
      const kind = LOOK_KIND[kindName] ?? 0;
      let m = model;
      if (kindName === 'origami') {
        // flapping wing tips + gentle fold pulse
        m = m4mulChain(model, m4rotY(Math.sin(time * 2.4 + (seed || 0)) * 0.22), m4scale(1.02 + 0.04 * Math.sin(time * 3.1 + (seed || 0)), 1, 1));
      } else if (kindName === 'donut') {
        m = m4mulChain(model, m4rotX(0.5 + 0.12 * Math.sin(time * 1.3 + (seed || 0))));
      } else if (kindName === 'pixel') {
        m = m4mulChain(model, m4scale(0.94));
      } else if (kindName === 'lowpoly') {
        m = m4mulChain(model, m4scale(1.06));
      }
      gl.uniformMatrix4fv(lp.u('uModel'), false, m);
      gl.uniform1f(lp.u('uSeed'), (seed || 0) % 97);
      gl.uniform1f(lp.u('uKind'), kind);
      gl.uniform1f(lp.u('uHighlight'), highlight || 0);
      gl.uniform1f(lp.u('uHit'), hit || 0);
      gl.uniform3f(lp.u('uColA'), cols[0][0], cols[0][1], cols[0][2]);
      gl.uniform3f(lp.u('uColB'), cols[1][0], cols[1][1], cols[1][2]);
      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    };
    for (const p of lookPlanets) {
      const look = p.extLook;
      drawLook(look, planetModel(p), look.seed ?? p.seed ?? 0, p.highlight || 0, p.hitFlash || 0, meshForLook(R, look.kind));
    }
    for (const s of lookShips) {
      const look = s.extLook;
      const m = m4mulChain(shipModelMatrix(s), m4scale((s.boundR || 0.3) * 0.98));
      drawLook(look, m, look.seed ?? s.id ?? 0, s.highlight || 0, 0, meshForLook(R, look.kind));
    }
  }

  // ---- 1b) 3D plant props: Maple / Willow trees, Coral Reef and Cactus -----
  // Real vertex-coloured 3D meshes (like the Sakura tree) drawn with depth
  // write/testing before the transparent billboards. Growth scale and fade-out
  // mirror the timers in extended_world.js (trees grow over 1 s, gardens over
  // 0.6 s, both fade over their last 1.2 s).
  const trees = ext.trees;
  const gardens = ext.gardens;
  if (R.plantProg && R.plantMeshes && ((trees && trees.length > 0) || (gardens && gardens.length > 0))) {
    const pp = R.plantProg;
    pp.use();
    gl.uniformMatrix4fv(pp.u('uViewProj'), false, viewProj);
    gl.uniform1f(pp.u('uTime'), time);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const drawPlant = (kind, x, y, z, scale, alpha, seed) => {
      const mesh = R.plantMeshes[kind];
      const info = EXT_PLANT_INFO[kind];
      if (!mesh || !info || !(mesh.count > 0) || !(alpha > 0.004)) return;
      writeExtPlantMatrix(PLANT_MATRIX, x, y, z, extPlantYaw(seed), Math.max(0.0001, scale));
      gl.uniformMatrix4fv(pp.u('uModel'), false, PLANT_MATRIX);
      gl.uniform1f(pp.u('uAlpha'), Math.min(1, alpha));
      gl.uniform1f(pp.u('uSeed'), (seed || 0) % 37);
      gl.uniform1f(pp.u('uSway'), info.sway);
      gl.uniform1f(pp.u('uHeight'), info.height);
      gl.bindVertexArray(mesh.vao);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    };
    if (trees) {
      for (const tr of trees) {
        const kind = tr.kind === 'willow' ? 'willow' : 'maple';
        drawPlant(kind, tr.x, tr.y, tr.z, smooth01(clamp01(tr.age / 1.0)), clamp01((tr.duration - tr.age) / 1.2), tr.seed);
      }
    }
    if (gardens) {
      for (const gd of gardens) {
        const kind = gd.kind === 'coral' ? 'coral' : 'cactus';
        drawPlant(kind, gd.x, gd.y, gd.z, smooth01(clamp01(gd.age / 0.6)), clamp01((gd.duration - gd.age) / 1.2), gd.seed);
      }
    }
    gl.disable(gl.BLEND);
  }

  // ---- 1c) 3D thrown / bouncing objects (EXTOBJ) ----------------------------
  // Bowling ball, coconut + cracked halves, beach ball, gumballs (gumball gun
  // balls and gumball-shower pieces), pumpkin and asteroids / shards are real
  // procedural 3D meshes with material-specific procedural textures.
  const op = R.objProg;
  if (op && R.objMeshes) {
    const projs = ext.projectiles;
    const shower = ext.shower;
    let has3D = false;
    if (projs) {
      for (const p of projs) {
        if (p.mode === 'ball' && !p.stuck && EXT_OBJECT_KIND[p.behavior] !== undefined) { has3D = true; break; }
      }
    }
    if (!has3D && shower && shower.kind === 'gumball' && shower.items && shower.items.length > 0) has3D = true;
    if (!has3D && ext.volcano) has3D = true;
    if (!has3D && ext.slotMachine) has3D = true;
    if (has3D) {
      op.use();
      gl.uniformMatrix4fv(op.u('uViewProj'), false, viewProj);
      gl.uniform3fv(op.u('uCamPos'), camPos);
      gl.uniform1f(op.u('uTime'), time);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const drawObject = (meshKey, kind, x, y, z, radius, yaw, spin, seed, colorR, colorG, colorB, alpha, reelSpin = null, lever = 0) => {
        const mesh = R.objMeshes[meshKey];
        if (!mesh || !(mesh.count > 0) || !(radius > 0.001) || !(alpha > 0.004)) return;
        writeExtObjectMatrix(OBJ_MATRIX, x, y, z, radius, yaw, spin);
        gl.uniformMatrix4fv(op.u('uModel'), false, OBJ_MATRIX);
        gl.uniform1f(op.u('uKind'), kind);
        gl.uniform1f(op.u('uSeed'), seed % 97);
        gl.uniform3f(op.u('uColor'), colorR, colorG, colorB);
        gl.uniform1f(op.u('uAlpha'), Math.min(1, alpha));
        if (reelSpin) gl.uniform3f(op.u('uReelSpin'), reelSpin[0], reelSpin[1], reelSpin[2]);
        else gl.uniform3f(op.u('uReelSpin'), 0, 0, 0);
        gl.uniform1f(op.u('uLever'), lever || 0);
        gl.bindVertexArray(mesh.vao);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
      };
      if (projs) {
        for (const p of projs) {
          if (p.mode !== 'ball' || p.stuck) continue;
          const kind = EXT_OBJECT_KIND[p.behavior];
          if (kind === undefined) continue;
          const c = p.color || [1, 1, 1];
          drawObject(EXT_OBJECT_MESH[p.behavior], kind, p.x, p.y, p.z, p.radius, p.rotY || 0, p.rot || 0, p.seed || 0, c[0], c[1], c[2], 1);
        }
      }
      if (shower && shower.kind === 'gumball' && shower.items) {
        for (const it of shower.items) {
          if (it.lucky) continue;
          const alpha = clamp01((shower.spawnDuration + 4.5 - it.age) / 1.2);
          const c = it.color || [1, 1, 1];
          drawObject('gumball', 4, it.x, it.y, it.z, it.r, it.wave || 0, it.rot || 0, it.wave || 0, c[0], c[1], c[2], alpha);
        }
      }
      // Volcano world prop: real 3D open-topped cone (grows out of the floor,
      // shrinks toward the end, then fades out with the eruption).
      if (ext.volcano) {
        const v = ext.volcano;
        const grow = smooth01(clamp01(v.age / 0.8)) * (1 - smooth01(clamp01((v.age - (v.duration - 1.5)) / 1.5)) * 0.75);
        const alpha = clamp01((v.duration - v.age) / 0.5) * clamp01(v.age / 0.2);
        if (grow > 0.004) {
          drawObject('volcano', 7, v.x, v.y, v.z, 0.64 * grow, v.seed || 0, 0, v.seed || 0, 1, 1, 1, alpha);
        }
      }
      // Slot machine world prop: traditional 3D cabinet with three reels that
      // spin (uReelSpin) and a chrome side lever (uLever) pulled then released.
      if (ext.slotMachine) {
        const sm = ext.slotMachine;
        const alpha = clamp01((sm.duration - sm.age) / 0.55) * clamp01(sm.age / 0.12);
        const scale = slotMachineScale(sm.age);
        if (scale > 0.02 && alpha > 0.004) {
          drawObject('slotmachine', 8, sm.x, sm.y, sm.z, 0.72 * scale, sm.yaw || 0, 0, sm.seed || 0,
            1, 1, 1, alpha, slotReelAngles(sm.age), slotLeverAmount(sm.age));
        }
      }
      gl.disable(gl.BLEND);
    }
  }

  // ---- 1d) 3D animals + Samurai (EXTANIMAL) ---------------------------------
  // Every animal character/prop and the Samurai actor are real animated 3D
  // meshes like Roboto / Charlie the dog: Noodles the Goose & Purrcy the Cat
  // companions, Kaiju, the Samurai, the Slippery Eel projectile, Lucky Cat
  // Shower figurines, Frog Rain frogs and the tiny fish circling Coral Reefs.
  const aa = R.animalProg;
  if (aa && R.animalMeshes) {
    const comps = ext.companions;
    const actors = ext.actors;
    const projs = ext.projectiles;
    const showerA = ext.shower;
    const weatherA = ext.weather;
    const gardensA = ext.gardens;
    const hasComp = comps && comps.length > 0;
    const hasKaiju = actors && actors.some((a) => a.kind === 'kaiju');
    const hasSamurai = actors && actors.some((a) => a.kind === 'samurai');
    const hasEel = projs && projs.some((p) => p.mode === 'ball' && !p.stuck && p.behavior === 'eel');
    const hasLucky = showerA && showerA.kind === 'luckycat' && showerA.items && showerA.items.length > 0;
    const hasFrogs = weatherA && weatherA.kind === 'frograin' && weatherA.items && weatherA.items.length > 0;
    const hasFish = gardensA && gardensA.some((gd) => gd.kind === 'coral');
    if (hasComp || hasKaiju || hasSamurai || hasEel || hasLucky || hasFrogs || hasFish) {
      aa.use();
      gl.uniformMatrix4fv(aa.u('uViewProj'), false, viewProj);
      gl.uniform3fv(aa.u('uCamPos'), camPos);
      gl.uniform1f(aa.u('uTime'), time);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const drawAnimalMesh = (meshKey, kind, alpha, seed, mouth, wag, walk, cr, cg, cb) => {
        const mesh = R.animalMeshes[meshKey];
        if (!mesh || !(mesh.count > 0) || !(alpha > 0.004)) return;
        gl.uniform1f(aa.u('uKind'), kind);
        gl.uniform1f(aa.u('uSeed'), (seed || 0) % 97);
        gl.uniform1f(aa.u('uMouth'), mouth || 0);
        gl.uniform1f(aa.u('uWag'), wag || 0);
        gl.uniform1f(aa.u('uWalk'), walk || 0);
        gl.uniform1f(aa.u('uAlpha'), Math.min(1, alpha));
        gl.uniform3f(aa.u('uColor'), cr, cg, cb);
        gl.bindVertexArray(mesh.vao);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
      };
      const drawAnimal = (meshKey, kind, x, y, z, yaw, scale, alpha, seed, mouth, wag, walk, cr, cg, cb) => {
        if (!(scale > 0.001)) return;
        writeExtAnimalMatrix(ANIMAL_MATRIX, x, y, z, yaw, scale);
        gl.uniformMatrix4fv(aa.u('uModel'), false, ANIMAL_MATRIX);
        drawAnimalMesh(meshKey, kind, alpha, seed, mouth, wag, walk, cr, cg, cb);
      };
      if (hasComp) {
        for (const c of comps) {
          const a = c.alpha ?? 1;
          const bob = Math.abs(Math.sin(c.step * 2.4)) * 0.035;
          if (c.kind === 'goose') {
            drawAnimal('goose', EXT_ANIMAL.GOOSE, c.x, c.y + bob, c.z, c.yaw || 0, 1.0, a, c.seed, Math.min(1, c.barkPulse || 0), 0, c.step * 1.35, 1, 1, 1);
          } else {
            drawAnimal('cat', EXT_ANIMAL.CAT, c.x, c.y + bob, c.z, c.yaw || 0, 0.86, a, c.seed, Math.min(1, c.batPulse || 0), Math.sin(time * 4 + (c.seed || 0) * 1.7) * 0.6, 0, 1, 1, 1);
          }
        }
      }
      if (hasKaiju) {
        for (const a of actors) {
          if (a.kind !== 'kaiju') continue;
          const alpha = clamp01((a.duration - a.age) / 0.5);
          const step = a.walkStep != null ? a.walkStep : (a.lastStep || 0);
          drawAnimal('kaiju', EXT_ANIMAL.KAIJU, a.x, a.y || 0, a.z, a.yaw || 0, 1.0, alpha, a.seed, Math.min(1, a.chompPulse || 0), 0, step * Math.PI * 0.5, 1, 1, 1);
        }
      }
      if (hasSamurai) {
        for (const a of actors) {
          if (a.kind !== 'samurai') continue;
          const alpha = clamp01((a.duration - a.age) / 0.5);
          // armSwing (0 raised katana -> 1 chopped down) drives uMouth, bow
          // drives uWag and the marching walk cycle drives the legs (uWalk).
          // After the bow, turn (0 -> 1) spins the samurai around to its
          // walking direction for the retreat.
          const swing = clamp01(a.armSwing != null ? a.armSwing : (a.age >= a.strikeTime ? 1 : 0));
          const bow = clamp01(a.bow || 0);
          const yaw = (a.yaw || 0) + clamp01(a.turn || 0) * Math.PI;
          drawAnimal('samurai', EXT_ANIMAL.SAMURAI, a.x, a.y || 0, a.z, yaw, 1.0, alpha, a.seed, swing, bow, a.walkPhase || 0, 1, 1, 1);
        }
      }
      if (hasEel) {
        for (const p of projs) {
          if (p.mode !== 'ball' || p.stuck || p.behavior !== 'eel') continue;
          const scale = (p.radius || 0.11) / 0.11;
          const col = p.color || [0.32, 0.78, 0.85];
          writeExtEelMatrix(ANIMAL_MATRIX, p.x, p.y, p.z, p.vx || 0, p.vy || 0, p.vz || 0, scale);
          gl.uniformMatrix4fv(aa.u('uModel'), false, ANIMAL_MATRIX);
          drawAnimalMesh('eel', EXT_ANIMAL.EEL, 1, p.wigglePhase || p.seed || 0, 0, 0, 0, col[0], col[1], col[2]);
        }
      }
      if (hasLucky) {
        for (const it of showerA.items) {
          if (!it.lucky) continue;
          const alpha = clamp01((showerA.spawnDuration + 4.5 - it.age) / 1.2);
          const scale = Math.max(0.5, (it.r || 0.105) / 0.105) * 0.78;
          const wave = 0.5 + 0.5 * Math.sin(time * 7 + (it.wave || 0));
          drawAnimal('luckycat', EXT_ANIMAL.LUCKYCAT, it.x, it.y - 0.225 * scale, it.z, time * 0.5 + (it.wave || 0), scale, alpha, it.wave, wave, 0, 0, 1, 1, 1);
        }
      }
      if (hasFrogs) {
        for (const it of weatherA.items) {
          const hop = it.grounded ? Math.abs(Math.sin(time * 9 + it.x * 5)) * 0.04 : 0;
          const scale = (it.r || 0.085) / 0.1;
          const y = it.y - (it.r || 0.085) + hop;
          const yaw = Math.PI / 2 - (it.yaw || 0);
          const alpha = clamp01((it.life - it.age) / 0.5);
          drawAnimal('frog', EXT_ANIMAL.FROG, it.x, y, it.z, yaw, scale, alpha, it.x * 3.1 + it.z, 0, 0, it.grounded ? 0 : 1, 1, 1, 1);
        }
      }
      if (hasFish) {
        for (const gd of gardensA) {
          if (gd.kind !== 'coral') continue;
          const gr = smooth01(clamp01(gd.age / 0.6));
          const fade = clamp01((gd.duration - gd.age) / 1.2);
          if (gr < 0.01 || fade < 0.01) continue;
          for (let k = 0; k < 4; k++) {
            const sp = 1.2 + k * 0.2;
            const a = time * sp + k * 1.7 + gd.seed;
            const x = gd.x + Math.cos(a) * 0.42 * gr;
            const y = gd.y + 0.26 + 0.08 * Math.sin(time * 3 + k);
            const z = gd.z + Math.sin(a) * 0.42 * gr;
            const yaw = Math.atan2(-Math.sin(a) * sp, Math.cos(a) * sp);
            const fishScale = 0.8 * gr * (0.85 + (k % 2) * 0.2);
            const col = k % 2 ? [1.0, 0.82, 0.25] : [0.2, 0.95, 0.95];
            drawAnimal('fish', EXT_ANIMAL.FISH, x, y, z, yaw, fishScale, fade * 0.92, k + gd.seed, 0, 0, 0, col[0], col[1], col[2]);
          }
        }
      }
      gl.disable(gl.BLEND);
    }
  }

  // ---- 2) billboard sprites ------------------------------------------------
  // The sprite list only changes when updateExtended() rebuilds it (once per
  // simulation frame), so its vertex data is cached by visVersion. In XR the
  // view is rendered twice per frame (once per eye): the second eye reuses the
  // buffer written by the first instead of re-filling and re-uploading it.
  const vis = ext.vis;
  const visVersion = typeof ext.visVersion === 'number' ? ext.visVersion : -1;
  if (vis && vis.length > 0) {
    const sp = R.spriteProg;
    const data = R.spriteData;
    const cacheHit = visVersion >= 0 && R._spriteExt === ext && R._spriteVersion === visVersion && R._spriteCount > 0;
    let count = cacheHit ? R._spriteCount : 0;
    let uploaded = false;
    if (!cacheHit) {
      for (const v of vis) {
        if (count >= MAX_SPRITES) break;
        if (!(v.size > 0.0005) || !(v.alpha > 0.004)) continue;
        const c = v.color || [1, 1, 1];
        const size = v.size;
        const shape = v.shape || 0;
        const rot = v.rot || 0;
        const stretch = v.stretch ?? 1;
        const alpha = Math.min(1, v.alpha);
        // Deterministic per-sprite seed (same sprite keeps its pattern frame to
        // frame) so shapes like snowflakes, stars, flames and bubbles vary.
        const seed = fract(Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719 + size * 41.7 + shape * 13.37 + rot * 5.11) * 43758.5453);
        const extraParam = v.param ?? 0;
        // aExtra.z / aExtra.w: per-weapon projectile texture family + seed
        // (0 when the sprite has no weapon-texture overlay).
        const pattern = v.pattern || 0;
        const patternSeed = v.patternSeed || 0;
        let o = count * FLOATS_PER_SPRITE;
        for (let k = 0; k < 6; k++) {
          data[o++] = v.x; data[o++] = v.y; data[o++] = v.z;
          data[o++] = QUAD_UV[k][0]; data[o++] = QUAD_UV[k][1];
          data[o++] = c[0]; data[o++] = c[1]; data[o++] = c[2]; data[o++] = alpha;
          data[o++] = size; data[o++] = shape; data[o++] = rot; data[o++] = stretch;
          data[o++] = seed; data[o++] = extraParam; data[o++] = pattern; data[o++] = patternSeed;
        }
        count++;
      }
      if (count > 0) uploaded = true;
      R._spriteExt = ext;
      R._spriteVersion = visVersion;
      R._spriteCount = count;
    }
    if (count > 0) {
      sp.use();
      gl.uniformMatrix4fv(sp.u('uViewProj'), false, viewProj);
      // Per-eye camera basis for the billboard quads (uploaded for every view,
      // so left and right eyes each billboard around their own eye position).
      gl.uniform3f(sp.u('uCamRight'), viewMatrix[0], viewMatrix[4], viewMatrix[8]);
      gl.uniform3f(sp.u('uCamUp'), viewMatrix[1], viewMatrix[5], viewMatrix[9]);
      gl.uniform1f(sp.u('uTime'), time);
      gl.bindVertexArray(R.spriteVao);
      if (uploaded) {
        gl.bindBuffer(gl.ARRAY_BUFFER, R.spriteVbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, count * FLOATS_PER_SPRITE));
      }
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES, 0, count * 6);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
    }
  } else if (visVersion >= 0) {
    // Nothing to draw this frame: make sure the next view/frame rebuilds.
    R._spriteExt = ext;
    R._spriteVersion = visVersion;
    R._spriteCount = 0;
  }

  // ---- 3) full-screen overlays --------------------------------------------
  const f = ext.filter;
  if (f && f.intensity > 0.004) {
    const fp = R.filterProg;
    fp.use();
    // Screen-space HUD filter (Vaporwave / Comic / Kaleidoscope / ...): re-bind
    // the current eye's viewport + scissor and draw the full-screen triangle in
    // each eye's rectangle so the overlay is identical in both eyes and can
    // never bleed into or swap with the other eye.
    const vx = Number.isFinite(params.viewportX) ? params.viewportX : 0;
    const vy = Number.isFinite(params.viewportY) ? params.viewportY : 0;
    const hasVp = params.viewportW > 0 && params.viewportH > 0;
    if (hasVp) {
      gl.viewport(vx, vy, params.viewportW, params.viewportH);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(vx, vy, params.viewportW, params.viewportH);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(fp.u('uKind'), f.kindCode ?? 0);
    gl.uniform1f(fp.u('uTime'), time);
    gl.uniform1f(fp.u('uIntensity'), f.intensity);
    gl.uniform1f(fp.u('uAspect'), hasVp ? params.viewportW / params.viewportH : 1.6);
    gl.bindVertexArray(R.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
  }
  gl.bindVertexArray(null);
}

// Exposed for the unit tests (mesh validity, look palette/kind mappings).
export const __extRenderTest = { torusMesh, lowPolySphere, cubeMesh, craneMesh, LOOK_KIND, LOOK_COLORS, MAX_SPRITES, FLOATS_PER_VERTEX };
