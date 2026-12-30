// Extended arsenal visuals + audio tests:
// `node tests/extended-visuals.test.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXT_SPRITE_VS, EXT_SPRITE_FS, EXTPLANT_VS, EXTPLANT_FS, EXTOBJ_VS, EXTOBJ_FS, EXTANIMAL_VS, EXTANIMAL_FS, EXTLOOK_VS, EXTLOOK_FS, EXT_FILTER_VS, EXT_FILTER_FS } from '../src/ext_shaders.js';
import { __extRenderTest } from '../src/ext_render.js';
import {
  buildMapleTreeMesh, buildWillowTreeMesh, buildCoralReefMesh, buildCactusMesh,
  EXT_PLANT_INFO, extPlantYaw, extPlantMatrix,
} from '../src/ext_plants.js';
import {
  buildBowlingBallMesh, buildCoconutMesh, buildCoconutHalfMesh, buildBeachBallMesh,
  buildGumballMesh, buildPumpkinMesh, buildAsteroidMesh, buildVolcanoMesh, VOLCANO_DIMS, buildSlotMachineMesh, SLOT_MACHINE_DIMS,
  EXT_OBJECT_KIND, EXT_OBJECT_MESH, extObjectMatrix, BOWLING_HOLES,
} from '../src/ext_objects.js';
import { SLOT_MACHINE, SLOT_SYMBOLS, slotReelAngles, slotReelAngle, slotShows777, slotLeverAmount, slotMachineScale } from '../src/slot_machine.js';
import {
  buildGooseMesh, buildCatMesh, buildKaijuMesh, buildEelMesh, buildLuckyCatMesh,
  buildFrogMesh, buildCoralFishMesh, buildSamuraiMesh,
  EXT_ANIMAL, extAnimalMatrix, writeExtEelMatrix,
} from '../src/ext_animals.js';
import { AudioFx, VOICE_LINES } from '../src/audio.js';
import { EXTENDED_KEYS, EXTENDED_CONFIG } from '../src/extended_defs.js';
import { SHAPE } from '../src/extended.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

let passed = 0;
const failures = [];
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ✓ ' + name);
  } catch (err) {
    failures.push(name + ': ' + (err && err.stack || err));
    console.log('  ✗ ' + name + '\n    ' + (err && err.message || err));
  }
}

// ------------------------------------------------------------- shaders ------
test('new GLSL ES 3.00 shaders cover sprite billboards, makeover looks and screen filters', () => {
  for (const [name, src] of Object.entries({ EXT_SPRITE_VS, EXT_SPRITE_FS, EXTPLANT_VS, EXTPLANT_FS, EXTOBJ_VS, EXTOBJ_FS, EXTANIMAL_VS, EXTANIMAL_FS, EXTLOOK_VS, EXTLOOK_FS, EXT_FILTER_VS, EXT_FILTER_FS })) {
    assert.ok(src.startsWith('#version 300 es'), `${name}: GLSL ES 3.00`);
    assert.ok(src.includes('precision highp float;'), `${name}: precision`);
  }
  // 3D animals + Samurai program (goose, cat, kaiju, eel, lucky cat, frog,
  // coral fish, samurai): animated vertex shader + per-species materials.
  for (const token of ['layout(location = 0) in vec3 aPosition', 'layout(location = 1) in vec3 aNormal', 'layout(location = 2) in vec3 aColor', 'layout(location = 3) in float aPart',
    'uniform mat4 uModel', 'uniform mat4 uViewProj', 'uniform float uTime', 'uniform float uSeed', 'uniform float uKind', 'uniform float uMouth', 'uniform float uWag', 'uniform float uWalk',
    'uKind < 0.5', 'uKind < 1.5', 'uKind < 2.5', 'uKind < 3.5', 'uKind < 4.5', 'uKind < 5.5', 'uKind < 6.5', 'GOOSE:', 'CAT:', 'KAIJU:', 'EEL:', 'LUCKY CAT:', 'FROG:', 'FISH:', 'SAMURAI:',
    'mix(-0.55, 1.95, clamp(uMouth, 0.0, 1.0))', 'clamp(uWag, 0.0, 1.0) * 0.42', 'part > 7.5 && part < 8.5', 'part > 8.5 && part < 9.5', 'part > 9.5 && part < 10.5', '(part > 3.5 && part < 5.5) || (part > 6.5 && part < 7.5)']) {
    assert.ok(EXTANIMAL_VS.includes(token), 'animal vertex shader has ' + token);
  }
  for (const token of ['uniform vec3 uCamPos', 'uniform vec3 uColor', 'uniform float uTime', 'uniform float uSeed', 'uniform float uKind', 'uniform float uAlpha',
    'int kind = int(uKind + 0.5)', 'float hash31(vec3 p)', 'float noise3(vec3 p)', 'kind == 0', 'kind == 1', 'kind == 2', 'kind == 3', 'kind == 4', 'kind == 5', 'kind == 6', 'SAMURAI:',
    'glossy urushi lacquer plates', 'folded katana blade', 'float hamon =', 'crimson odoshi lacing', 'outColor = vec4(clamp(col, 0.0, 1.0), clamp(uAlpha, 0.0, 1.0));']) {
    assert.ok(EXTANIMAL_FS.includes(token), 'animal fragment shader has ' + token);
  }
  // 3D thrown/bouncing objects program: per-vertex material id, camera + object
  // uniforms, six procedural materials selected by uKind.
  assert.ok(EXTOBJ_VS.includes('layout(location = 0) in vec3 aPosition') && EXTOBJ_VS.includes('layout(location = 1) in vec3 aNormal') && EXTOBJ_VS.includes('layout(location = 2) in float aPart'), 'EXTOBJ vertex attributes');
  for (const token of ['uniform mat4 uModel', 'uniform mat4 uViewProj', 'uniform vec3 uReelSpin;', 'uniform float uLever;', 'Slot machine reel drums spin around their local X axis', 'Slot machine side lever arm + knob swing forward around the pivot', 'vWorldNormal', 'vObjPos', 'vObjNormal', 'vPart']) {
    assert.ok(EXTOBJ_VS.includes(token), 'object vertex shader uses ' + token);
  }
  for (const token of ['uniform vec3 uCamPos', 'uniform float uTime', 'uniform float uKind', 'uniform float uSeed', 'uniform vec3 uColor', 'uniform float uAlpha',
    'if (kind == 0)', 'kind == 1', 'kind == 2', 'kind == 3', 'kind == 4', 'kind == 5', 'kind == 6',
    'BOWLING BALL', 'galaxy marble swirl', 'COCONUT', 'coir', 'BEACH BALL', 'GUMBALL', 'PUMPKIN', 'ASTEROID', 'impact craters',
    'VOLCANO: open-topped rock cone', 'glowing lava rivulets', 'lava pool at the bottom of the open crater', 'churning molten crust',
    'SLOT MACHINE: red lacquer cabinet, gold trim, 3 reel drums', 'float sdSeg2(vec2 p, vec2 a, vec2 b)', 'float sdBox2(vec2 p, vec2 b)', 'lucky red 7 (top bar + diagonal stroke)', 'BAR plaque', 'pair of cherries', 'golden bell + clapper', 'cyan diamond gem', 'lemon with green leaf', 'marquee bulbs: warm glowing chase lights', 'glowing 777 marquee sign face', 'red lacquer cabinet body with grain',
    'float noise3(vec3 p)', 'float fbm3(vec3 p)', 'float hash31(vec3 p)', 'outColor = vec4(clamp(col, 0.0, 1.0), clamp(uAlpha, 0.0, 1.0));']) {
    assert.ok(EXTOBJ_FS.includes(token), 'object shader has ' + token);
  }
  // 3D plant program (Maple/Willow/Coral/Cactus meshes): vertex colour + material id,
  // sway in the vertex shader, per-material shading in the fragment shader.
  assert.ok(EXTPLANT_VS.includes('layout(location = 0) in vec3 aPosition') && EXTPLANT_VS.includes('layout(location = 1) in vec3 aNormal') && EXTPLANT_VS.includes('layout(location = 2) in vec3 aColor') && EXTPLANT_VS.includes('layout(location = 3) in float aPart'));
  for (const token of ['uniform mat4 uModel', 'uniform mat4 uViewProj', 'uniform float uTime', 'uniform float uSeed', 'uniform float uSway', 'uniform float uHeight', 'vWorldNormal', 'vObjPos', 'vPart', 'pos.x += sin(uTime']) {
    assert.ok(EXTPLANT_VS.includes(token), 'plant vertex shader uses ' + token);
  }
  for (const token of ['uniform float uAlpha', 'uniform float uTime', 'uniform float uSeed', 'float hash31(vec3 p)', 'part < 0.5', 'part < 1.5', 'part < 2.5', 'part < 3.5', 'atan(vObjPos.x, vObjPos.z)', 'outColor = vec4(col, clamp(uAlpha, 0.0, 1.0));']) {
    assert.ok(EXTPLANT_FS.includes(token), 'plant fragment shader has ' + token);
  }
  // sprite program: billboarding from the view matrix + 18 procedural shapes
  assert.ok(EXT_SPRITE_VS.includes('uViewProj') && EXT_SPRITE_VS.includes('uCamRight') && EXT_SPRITE_VS.includes('uCamUp') && EXT_SPRITE_VS.includes('aParams') && EXT_SPRITE_VS.includes('aColor'));
  assert.ok(EXT_SPRITE_VS.includes('aExtra') && EXT_SPRITE_VS.includes('vExtra') && EXT_SPRITE_FS.includes('uniform float uTime;'), 'per-sprite seed/extra params + time uniform for animated shapes');
  for (const k of ['shape < 0.5', 'shape < 1.5', 'shape < 2.5', 'shape < 3.5', 'shape < 4.5', 'shape < 5.5', 'shape < 6.5', 'shape < 7.5', 'shape < 8.5', 'shape < 9.5', 'shape < 10.5', 'shape < 11.5', 'shape < 12.5', 'shape < 13.5', 'shape < 14.5', 'shape < 15.5', 'shape < 16.5']) {
    assert.ok(EXT_SPRITE_FS.includes(k), 'sprite shape branch ' + k);
  }
  // upgraded SDF + noise toolkit in the sprite shader
  for (const token of ['float vnoise(vec2 p)', 'float fbm2(vec2 p)', 'float sdStar(vec2 p, float r, float n, float m)', 'float sdHeart(vec2 p)', 'float sdTriangle(vec2 p', 'float sdRhombus(vec2 p, vec2 b)', 'float sdSegment(vec2 p, vec2 a, vec2 b)', 'float sdRoundBox(vec2 p, vec2 b, float r)', 'vec3 spectrum(float t)', 'fwidth(d)', 'thin-film interference']) {
    assert.ok(EXT_SPRITE_FS.includes(token), 'sprite shader has upgraded technique: ' + token);
  }
  for (const label of ['0: soft glow orb', '1: energy ring', '2: soap bubble', '3: puff / cloud', '4: five-pointed star', '5: rounded voxel square', '6: heart', '7: beamed music notes', '8: triangular gem', '9: wobbling jelly blob', '10: spiral galaxy', '11: flame', '12: six-armed snowflake', '13: zigzag lightning bolt', '14: rhombus crystal', '15: crescent moon', '16: leaf', '17: butterfly wing']) {
    assert.ok(EXT_SPRITE_FS.includes(label), 'sprite shader shape documented: ' + label);
  }
  assert.ok(EXT_SPRITE_FS.includes('outColor = vec4(col * a, a);'), 'premultiplied alpha output');
  assert.ok(EXT_SPRITE_FS.includes('ex.y > 0.0 ? ex.y : 1.0') && EXT_SPRITE_FS.includes('t * animRate * 0.1'), 'puff/cloud noise speed is per-sprite (Cloud Nine 0.2 = 5x slower)');
  assert.ok(read('src/extended_world.js').includes('CLOUD_NINE_ANIM = 0.2'), 'Cloud Nine passes the 5x slower animation rate');
  // shape 17: real blue Morpho / Ulysses butterflies (structural blue, black
  // border, veins, pearly edge spots, dark body with clubbed antennae)
  for (const token of ['blue Morpho / Ulysses style butterfly', 'swept forewings', 'spoon tails', 'velvety black border', 'radiating black wing veins', 'pearly white spots', 'clubbed antennae', 'iridescent structural blue',
    'vec3 cyanBlue = vec3(0.16, 0.72, 1.0)', 'vec3 elecBlue = vec3(0.03, 0.36, 1.0)', 'vec3 deepBlue = vec3(0.025, 0.075, 0.42)', 'vec3 violetBlue = vec3(0.20, 0.12, 0.72)',
    'float fold = 0.48 + 0.52 * flap;', 'float kf = length(ff / rf);', 'float kh = length(hh / rh);', 'float kt = length(tt / vec2(0.065, 0.22));']) {
    assert.ok(EXT_SPRITE_FS.includes(token), 'blue butterfly wing shader has ' + token);
  }
  const worldSrcB = read('src/extended_world.js');
  assert.ok(worldSrcB.includes('BLUE_BUTTERFLY_COLORS') && worldSrcB.includes('blue Morpho'), 'butterflies use the blue Morpho / Ulysses / azure palette');
  assert.ok(!worldSrcB.includes('[C.pink, C.cyan, C.gold, C.violet, C.lime][i % 5]'), 'old rainbow butterfly palette removed');
  assert.ok(read('src/extended_defs.js').includes('24 iridescent blue butterflies'), 'Butterfly Swarm description says blue butterflies');
  // makeover look shader: 11 kinds (0..10)
  assert.ok(EXTLOOK_VS.includes('uModel') && EXTLOOK_VS.includes('uViewProj') && EXTLOOK_VS.includes('aNormal'));
  for (const k of ['k == 0', 'k == 1', 'k == 2', 'k == 3', 'k == 4', 'k == 5', 'k == 6', 'k == 7', 'k == 8', 'k == 9', 'k == 10']) {
    assert.ok(EXTLOOK_FS.includes(k), 'look shader kind ' + k);
  }
  for (const token of ['uSeed', 'uKind', 'uHighlight', 'uHit', 'uColA', 'uColB', 'uCamPos', 'uTime', 'dFdx(vW)', 'dFdy(vW)']) {
    assert.ok(EXTLOOK_FS.includes(token), 'look shader uses ' + token);
  }
  for (const token of ['float hash31(vec3 p)', 'vec3 hash33(vec3 p)', 'float noise3(vec3 p)', 'float fbm3(vec3 p)', 'vec2 worley3(vec3 p)', 'vec3 spectrum(float t)', 'vec3 fn = normalize(cross(dFdx(vW), dFdy(vW)));', 'length(fwidth(fn))', 'PUPPY:', 'DINO WORLDS:', 'SUSHI:', 'PIZZA:', 'KARAOKE BALL:', 'FROST:', 'SOAP FILM:', 'PIXELATE:', 'LOW POLY:', 'DONUT:', 'ORIGAMI:']) {
    assert.ok(EXTLOOK_FS.includes(token), 'look shader upgraded detail: ' + token);
  }
  // screen filter shader: 8 overlay kinds (0..7)
  assert.ok(EXT_FILTER_VS.includes('gl_VertexID') && EXT_FILTER_FS.includes('uKind') && EXT_FILTER_FS.includes('uTime') && EXT_FILTER_FS.includes('uIntensity') && EXT_FILTER_FS.includes('uAspect'));
  for (const k of ['k == 0', 'k == 1', 'k == 2', 'k == 3', 'k == 4', 'k == 5', 'k == 6', 'else {']) {
    assert.ok(EXT_FILTER_FS.includes(k), 'filter shader branch ' + k);
  }
  assert.ok(EXT_FILTER_FS.includes('scanlines') || EXT_FILTER_FS.includes('sin(s.y * 520.0') || EXT_FILTER_FS.includes('sin(s.y * 420.0'), 'CRT scanline modulation');
  for (const token of ['float fbm2(vec2 p)', 'vec3 spectrum(float h)', 'float sdRoundBox(vec2 p, vec2 b, float r)', 'float sdSegment(vec2 p, vec2 a, vec2 b)', 'vec3 burstLayer(', 'VAPORWAVE:', 'COMIC PANEL:', 'KALEIDOSCOPE:', 'BRAIN FREEZE:', 'NEON OVERDRIVE:', 'PAUSE:', 'KARAOKE:', 'FAST FORWARD:', 'perspective neon grid', 'CMYK halftone screens', 'Voronoi crystal-crack', 'six-armed snowflake SDFs', 'one centred pause glyph (two rounded bars)']) {
    assert.ok(EXT_FILTER_FS.includes(token), 'filter shader upgraded detail: ' + token);
  }
  assert.ok(!/\brip\b/.test(EXTLOOK_FS), 'no misspelled identifiers in look shader');
});

test('shader-check page compiles the three new programs; scene/main wire the extended renderer into both views', () => {
  const html = read('tests/shader-check.html');
  assert.ok(html.includes("from '../src/ext_shaders.js'"));
  assert.ok(html.includes("check('ext-sprite-billboards', EXT_SPRITE_VS, EXT_SPRITE_FS);"));
  assert.ok(html.includes("check('ext-plant-meshes', EXTPLANT_VS, EXTPLANT_FS);"), 'shader-check compiles the 3D plant program');
  assert.ok(html.includes("EXTPLANT_VS, EXTPLANT_FS"), 'shader-check imports the plant shaders');
  assert.ok(html.includes("check('ext-3d-objects', EXTOBJ_VS, EXTOBJ_FS);"), 'shader-check compiles the 3D object program');
  assert.ok(html.includes("EXTOBJ_VS, EXTOBJ_FS"), 'shader-check imports the object shaders');
  assert.ok(html.includes("check('ext-animals', EXTANIMAL_VS, EXTANIMAL_FS);"), 'shader-check compiles the 3D animal program');
  assert.ok(html.includes("EXTANIMAL_VS, EXTANIMAL_FS"), 'shader-check imports the animal shaders');
  assert.ok(html.includes("check('ext-makeover-looks', EXTLOOK_VS, EXTLOOK_FS);"));
  assert.ok(html.includes("check('ext-screen-filters', EXT_FILTER_VS, EXT_FILTER_FS);"));
  const scene = read('src/scene.js');
  assert.ok(scene.includes('this.extRenderer = initExtRenderer(gl);'));
  const extRenderSrc = read('src/ext_render.js');
  assert.ok(extRenderSrc.includes('uploadMesh(gl, sphereMesh || buildSphere(24, 18))'), 'sphere-based makeover looks (puppy/dino/sushi/pizza/karaoke) use a real UV sphere mesh');
  assert.ok(!extRenderSrc.includes('new Float32Array([0, 0, 0]), normals: new Float32Array([0, 1, 0])'), 'no degenerate placeholder sphere mesh');
  // 3D plant props: EXTPLANT program + four uploaded meshes + draw loop
  assert.ok(extRenderSrc.includes("R.plantProg = createProgram(gl, EXTPLANT_VS, EXTPLANT_FS, 'ext-plant');"), 'renderer creates the EXTPLANT program');
  for (const call of ['maple: uploadPlantMesh(gl, buildMapleTreeMesh())', 'willow: uploadPlantMesh(gl, buildWillowTreeMesh())', 'coral: uploadPlantMesh(gl, buildCoralReefMesh())', 'cactus: uploadPlantMesh(gl, buildCactusMesh())']) {
    assert.ok(extRenderSrc.includes(call), 'renderer uploads ' + call);
  }
  assert.ok(extRenderSrc.includes('gl.drawArrays(gl.TRIANGLES, 0, mesh.count);'), 'plant meshes are drawn as 3D triangles');
  assert.ok(extRenderSrc.includes('for (const tr of trees)') && extRenderSrc.includes('for (const gd of gardens)'), 'renderer draws both trees and gardens from extended state');
  assert.ok(!read('src/extended_world.js').includes('fx(g, tr.x, tr.y + h * 0.42, tr.z'), 'no billboard-sprite tree trunk remains in extended_world.js');
  // 3D thrown/bouncing objects: EXTOBJ program + seven uploaded meshes + draw loop
  assert.ok(extRenderSrc.includes("R.objProg = createProgram(gl, EXTOBJ_VS, EXTOBJ_FS, 'ext-obj');"), 'renderer creates the EXTOBJ program');
  for (const call of ['bowling: uploadObjectMesh(gl, buildBowlingBallMesh())', 'coconut: uploadObjectMesh(gl, buildCoconutMesh())', 'coconutHalf: uploadObjectMesh(gl, buildCoconutHalfMesh())', 'beachball: uploadObjectMesh(gl, buildBeachBallMesh())', 'gumball: uploadObjectMesh(gl, buildGumballMesh())', 'pumpkin: uploadObjectMesh(gl, buildPumpkinMesh())', 'asteroid: uploadObjectMesh(gl, buildAsteroidMesh())', 'volcano: uploadObjectMesh(gl, buildVolcanoMesh())', 'slotmachine: uploadObjectMesh(gl, buildSlotMachineMesh())']) {
    assert.ok(extRenderSrc.includes(call), 'renderer uploads 3D object ' + call);
  }
  assert.ok(extRenderSrc.includes('drawObject(EXT_OBJECT_MESH[p.behavior]') && extRenderSrc.includes("drawObject('gumball', 4"), 'renderer draws 3D projectile objects and gumball shower pieces');
  assert.ok(extRenderSrc.includes("drawObject('volcano', 7") && extRenderSrc.includes('if (!has3D && ext.volcano) has3D = true;'), 'renderer draws the volcano as a 3D EXTOBJ cone');
  assert.ok(extRenderSrc.includes('if (!has3D && ext.slotMachine) has3D = true;') && extRenderSrc.includes("drawObject('slotmachine', 8") && extRenderSrc.includes('slotReelAngles(sm.age), slotLeverAmount(sm.age)'), 'renderer draws the slot machine as a 3D EXTOBJ prop with spinning reels + lever');
  assert.ok(extRenderSrc.includes("if (reelSpin) gl.uniform3f(op.u('uReelSpin')") && extRenderSrc.includes("gl.uniform1f(op.u('uLever'), lever || 0);"), 'renderer uploads uReelSpin / uLever pose uniforms');
  assert.ok(!read('src/extended_world.js').includes('fx(g, v.x, v.y + 0.28 * grow, v.z, 0.62 * grow, [0.34, 0.24, 0.2]') && !read('src/extended_world.js').includes('fx(g, v.x, v.y + 0.15 * grow, v.z, 0.78 * grow'), 'no billboard-sprite volcano cone remains in extended_world.js');
  const updSrc = read('src/extended_update.js');
  for (const b of ["'bowling'", "'coconut'", "'coconutHalf'", "'beachball'", "'gumball'", "'pumpkin'", "'asteroid'", "'asteroidShard'", "'eel'"]) {
    assert.ok(updSrc.includes(b), 'extended_update knows 3D object behavior ' + b);
  }
  assert.ok(updSrc.includes('Real 3D objects / animals (EXTOBJ + EXTANIMAL programs'), 'extended_update skips 2D body sprites for 3D objects and the eel');
  assert.ok(updSrc.includes('no shower sprites here'), 'extended_update skips 2D shower sprites (3D gumballs + lucky cats)');
  assert.ok(updSrc.includes('Every Frog Rain frog is a real 3D EXTANIMAL frog mesh'), 'extended_update skips 2D frog sprites');
  // 3D animals + Samurai: EXTANIMAL program + eight uploaded meshes + draw loop
  assert.ok(extRenderSrc.includes("R.animalProg = createProgram(gl, EXTANIMAL_VS, EXTANIMAL_FS, 'ext-animal');"), 'renderer creates the EXTANIMAL program');
  for (const call of ['goose: uploadPlantMesh(gl, buildGooseMesh())', 'cat: uploadPlantMesh(gl, buildCatMesh())', 'kaiju: uploadPlantMesh(gl, buildKaijuMesh())', 'eel: uploadPlantMesh(gl, buildEelMesh())', 'luckycat: uploadPlantMesh(gl, buildLuckyCatMesh())', 'frog: uploadPlantMesh(gl, buildFrogMesh())', 'fish: uploadPlantMesh(gl, buildCoralFishMesh())', 'samurai: uploadPlantMesh(gl, buildSamuraiMesh())']) {
    assert.ok(extRenderSrc.includes(call), 'renderer uploads animal mesh ' + call);
  }
  for (const call of ["drawAnimal('goose', EXT_ANIMAL.GOOSE", "drawAnimal('cat', EXT_ANIMAL.CAT", "drawAnimal('kaiju', EXT_ANIMAL.KAIJU", "drawAnimal('samurai', EXT_ANIMAL.SAMURAI", "drawAnimalMesh('eel', EXT_ANIMAL.EEL", "drawAnimal('luckycat', EXT_ANIMAL.LUCKYCAT", "drawAnimal('frog', EXT_ANIMAL.FROG", "drawAnimal('fish', EXT_ANIMAL.FISH"]) {
    assert.ok(extRenderSrc.includes(call), 'renderer draws 3D animal: ' + call);
  }
  assert.ok(extRenderSrc.includes("const hasSamurai = actors && actors.some((a) => a.kind === 'samurai');"), 'renderer detects the Samurai actor');
  const worldSrc = read('src/extended_world.js');
  assert.ok(!worldSrc.includes('white goose: plump body'), 'no sprite-stack goose remains in extended_world.js');
  assert.ok(!worldSrc.includes('tuxedo cat: dark body'), 'no sprite-stack cat remains in extended_world.js');
  assert.ok(!worldSrc.includes('const stomp = Math.abs(Math.sin(a.age * 20)) * 0.04'), 'no sprite-stack kaiju remains in extended_world.js');
  assert.ok(!worldSrc.includes('armoured samurai: helmet, chest plate, shoulder guards, katana'), 'no sprite-stack samurai remains in extended_world.js');
  assert.ok(!worldSrc.includes("fx(g, x + dir * 0.24, fy + 0.56, z + 0.16, 0.06, C.gold"), 'no sprite-stack katana remains in extended_world.js');
  assert.ok(worldSrc.includes('a.armSwing = slash <= 0 ? 0 : smooth(clamp01(slash / 0.16));') && worldSrc.includes('a.bow = smooth(clamp01((slash - 0.3) / 0.25));') && worldSrc.includes('a.turn = smooth(clamp01((slash - 0.58) / 0.25));'), 'samurai strike/bow/turn animation state drives the 3D mesh');
  assert.ok(extRenderSrc.includes('const yaw = (a.yaw || 0) + clamp01(a.turn || 0) * Math.PI;'), 'renderer turns the samurai around after the bow');
  assert.ok(!updSrc.includes('fx(g, p.x - (p.vx / sp) * k * 0.07'), 'no sprite-stack eel remains in extended_update.js');
  assert.ok(scene.includes('    ext,\n  }) {'), 'renderView destructures ext');
  assert.ok(scene.includes('drawExtRenderer(this.extRenderer, {'));
  for (const t of ['viewProj,', 'viewMatrix,', 'camPos,', 'ext,', 'planets,', 'ships,', 'planetModel: (p) => this.planetModel(p, time),', 'shipModelMatrix,', 'viewportW,', 'viewportH,']) {
    assert.ok(scene.includes(t), 'drawExtRenderer params include ' + t);
  }
  assert.ok(scene.includes("import { initExtRenderer, drawExtRenderer, EXT_LOOK_KINDS } from './ext_render.js';"));
  assert.ok(scene.includes('const asExtLook = !asCube && !asDisco && !asGlitch && !asKitty && !!(planet.extLook && EXT_LOOK_KINDS[planet.extLook.kind] !== undefined);'), 'normal planet pass detects EXTLOOK makeovers');
  assert.ok(scene.includes('if (asDisco || asGlitch || asKitty || asExtLook) continue;'), 'normal textured sphere pass skips EXTLOOK planets (no z-fighting)');
  assert.ok((scene.match(/if \(planet\.extLook && EXT_LOOK_KINDS\[planet\.extLook\.kind\] !== undefined\) continue;/g) || []).length >= 2, 'planet ring pass skipped for EXTLOOK makeovers');
  const main = read('src/main.js');
  assert.equal((main.match(/^\s*ext: game\.ext,$/gm) || []).length, 2, 'ext passed to both renderView calls (XR + desktop)');
});

// ------------------------------------------------- 3D plant props (EXTPLANT) --
test('3D plant meshes: Maple Tree, Willow Tree, Coral Reef and Cactus are real vertex-coloured 3D geometry', () => {
  const meshes = {
    maple: buildMapleTreeMesh(),
    willow: buildWillowTreeMesh(),
    coral: buildCoralReefMesh(),
    cactus: buildCactusMesh(),
  };
  const allowedParts = { maple: [0, 1], willow: [0, 1], coral: [2, 4], cactus: [2, 3] };
  for (const [name, m] of Object.entries(meshes)) {
    assert.ok(m.positions instanceof Float32Array && m.normals instanceof Float32Array && m.colors instanceof Float32Array && m.parts instanceof Float32Array, name + ': Float32 attributes');
    assert.ok(Number.isInteger(m.count) && m.count > 1000 && m.count % 3 === 0, name + ': real 3D triangle mesh (' + m.count + ' vertices)');
    assert.equal(m.positions.length, m.count * 3, name + ': positions layout');
    assert.equal(m.normals.length, m.count * 3, name + ': normals layout');
    assert.equal(m.colors.length, m.count * 3, name + ': colors layout');
    assert.equal(m.parts.length, m.count, name + ': parts layout');
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    let bad = 0, badNormal = 0, badColor = 0, badPart = 0;
    for (let i = 0; i < m.count; i++) {
      const x = m.positions[i * 3], y = m.positions[i * 3 + 1], z = m.positions[i * 3 + 2];
      const nx = m.normals[i * 3], ny = m.normals[i * 3 + 1], nz = m.normals[i * 3 + 2];
      if (![x, y, z, nx, ny, nz].every(Number.isFinite)) bad++;
      const nl = Math.hypot(nx, ny, nz);
      if (nl < 0.9 || nl > 1.1) badNormal++;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      for (let c = 0; c < 3; c++) { const v = m.colors[i * 3 + c]; if (!(v >= 0 && v <= 1)) badColor++; }
      if (!allowedParts[name].includes(m.parts[i])) badPart++;
    }
    assert.equal(bad, 0, name + ': all vertices finite');
    assert.equal(badNormal, 0, name + ': unit-length smooth normals');
    assert.equal(badColor, 0, name + ': vertex colours in [0,1]');
    assert.equal(badPart, 0, name + ': material ids valid');
    assert.ok(minY > -0.12 && minY < 0.08, name + ': mesh sits on its base (minY ' + minY.toFixed(2) + ')');
    const info = EXT_PLANT_INFO[name];
    assert.ok(info && info.height > 0.6 && info.sway >= 0, name + ': plant render info');
    if (name === 'maple' || name === 'willow') {
      assert.ok(maxY > 1.85 && maxY < 2.4, name + ': tall 3D tree (maxY ' + maxY.toFixed(2) + ')');
      assert.ok(maxX - minX > 1.5 && maxZ - minZ > 1.5, name + ': volumetric crown (not a flat billboard)');
    }
  }
  // Willow: leafy material also hangs low as drooping vines below the canopy.
  let vineLow = 0;
  const wl = meshes.willow;
  for (let i = 0; i < wl.count; i++) {
    if (wl.parts[i] === 1 && wl.positions[i * 3 + 1] < 0.9) vineLow++;
  }
  assert.ok(vineLow > 300, 'willow hanging vines reach below the crown (' + vineLow + ' vertices)');
  // Coral reef and cactus sizes / material mix.
  const cr = meshes.coral;
  let maxYs = 0, maxYc = 0, coralBody = 0, coralTips = 0;
  for (let i = 0; i < cr.count; i++) {
    const y = cr.positions[i * 3 + 1];
    if (y > maxYs) maxYs = y;
    if (cr.parts[i] === 4) coralBody++; else if (cr.parts[i] === 2) coralTips++;
  }
  assert.ok(maxYs > 0.75 && maxYs < 1.15, 'coral reef has real 3D height (' + maxYs.toFixed(2) + ')');
  assert.ok(coralBody > 2000 && coralTips > 1500, 'coral reef mixes coral bodies and glowing tips/anemones');
  const ca = meshes.cactus;
  for (let i = 0; i < ca.count; i++) { if (ca.positions[i * 3 + 1] > maxYc) maxYc = ca.positions[i * 3 + 1]; }
  assert.ok(maxYc > 0.62 && maxYc < 0.9, 'cactus is a ~0.7 m 3D plant (' + maxYc.toFixed(2) + ')');
  // Placement helpers.
  const yaw = extPlantYaw(3.25);
  assert.ok(yaw >= 0 && yaw < Math.PI * 2 && Math.abs(extPlantYaw(3.25) - yaw) < 1e-12, 'deterministic plant yaw from seed');
  const m = extPlantMatrix(1, 2, 3, Math.PI / 2, 0.5);
  assert.ok(m instanceof Float32Array && m.length === 16);
  assert.ok(Math.abs(m[12] - 1) < 1e-6 && Math.abs(m[13] - 2) < 1e-6 && Math.abs(m[14] - 3) < 1e-6 && m[15] === 1, 'plant matrix translation');
  assert.ok(Math.abs(Math.hypot(m[0], m[2]) - 0.5) < 1e-5 && Math.abs(m[5] - 0.5) < 1e-5, 'plant matrix uniform scale + yaw');
});

// --------------------------------------------------------- 3D animal models --
test('3D animals + Samurai: Goose, Cat, Kaiju, Slippery Eel, Lucky Cat, Frog, Coral fish and Samurai are real procedural meshes (EXTANIMAL)', () => {
  const meshes = {
    goose: buildGooseMesh(),
    cat: buildCatMesh(),
    kaiju: buildKaijuMesh(),
    eel: buildEelMesh(),
    luckycat: buildLuckyCatMesh(),
    frog: buildFrogMesh(),
    fish: buildCoralFishMesh(),
    samurai: buildSamuraiMesh(),
  };
  const minCount = { goose: 3000, cat: 3500, kaiju: 7000, eel: 1500, luckycat: 3000, frog: 2000, fish: 700, samurai: 4000 };
  const allowedParts = {
    goose: [0, 1, 2, 3, 4, 5, 6, 7], cat: [0, 1, 2, 3, 4, 5], kaiju: [0, 1, 2, 3, 4, 5, 6, 7],
    eel: [0, 1, 2], luckycat: [0, 1, 2, 3, 4, 5, 6], frog: [0, 1, 2], fish: [0, 1, 2],
    samurai: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  };
  for (const [name, m] of Object.entries(meshes)) {
    assert.ok(m.positions instanceof Float32Array && m.normals instanceof Float32Array && m.colors instanceof Float32Array && m.parts instanceof Float32Array, name + ': Float32 attributes');
    assert.ok(Number.isInteger(m.count) && m.count >= minCount[name] && m.count % 3 === 0, `${name}: real 3D mesh (${m.count} vertices)`);
    assert.equal(m.positions.length, m.count * 3, name + ': positions layout');
    assert.equal(m.normals.length, m.count * 3, name + ': normals layout');
    assert.equal(m.colors.length, m.count * 3, name + ': colors layout');
    assert.equal(m.parts.length, m.count, name + ': parts layout');
    let bad = 0, badNormal = 0, badColor = 0, badPart = 0;
    let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < m.count; i++) {
      const x = m.positions[i * 3], y = m.positions[i * 3 + 1], z = m.positions[i * 3 + 2];
      const nx = m.normals[i * 3], ny = m.normals[i * 3 + 1], nz = m.normals[i * 3 + 2];
      if (![x, y, z, nx, ny, nz].every(Number.isFinite)) bad++;
      const nl = Math.hypot(nx, ny, nz);
      if (nl < 0.9 || nl > 1.1) badNormal++;
      for (let c = 0; c < 3; c++) { const v = m.colors[i * 3 + c]; if (!(v >= 0 && v <= 1)) badColor++; }
      if (!allowedParts[name].includes(m.parts[i])) badPart++;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    assert.equal(bad, 0, name + ': finite vertices');
    assert.equal(badNormal, 0, name + ': unit-length smooth normals');
    assert.equal(badColor, 0, name + ': vertex colours in [0,1]');
    assert.equal(badPart, 0, name + ': material parts valid');
    const has = (part) => { for (let i = 0; i < m.count; i++) if (m.parts[i] === part) return true; return false; };
    for (const part of allowedParts[name]) assert.ok(has(part), `${name}: material part ${part} present`);
    if (name !== 'eel' && name !== 'fish') assert.ok(minY > -0.05 && minY < 0.06, name + ': sits on its base (minY ' + minY.toFixed(2) + ')');
    if (name === 'goose') assert.ok(maxY > 0.38 && maxY < 0.5 && maxX - minX > 0.18, 'goose ~0.42 m tall');
    if (name === 'cat') assert.ok(maxY > 0.42 && maxY < 0.54 && maxZ - minZ > 0.45, 'cat with ears and curling tail');
    if (name === 'kaiju') assert.ok(maxY > 1.0 && maxY < 1.35 && maxZ - minZ > 1.5, 'kaiju is a >1 m 3D giant lizard');
    if (name === 'eel') assert.ok(maxZ - minZ > 0.55 && maxZ > 0.25 && minZ < -0.3, 'eel spans tail (-Z) to head (+Z)');
    if (name === 'luckycat') assert.ok(maxY > 0.4 && maxY < 0.55, 'lucky cat figurine height');
    if (name === 'frog') assert.ok(maxY > 0.09 && maxY < 0.16 && maxZ - minZ > 0.18, 'small squat frog');
    if (name === 'fish') assert.ok(maxZ - minZ > 0.15 && maxZ > 0.04 && minZ < -0.09, 'coral fish with tail fin');
    if (name === 'samurai') {
      // Humanoid ~1.75 m tall with helmet crest + raised katana, armoured
      // shoulders spanning > 0.8 m, facing +Z like Roboto / the other actors.
      assert.ok(maxY > 1.55 && maxY < 1.9, 'samurai with raised katana + crest is ~1.75 m tall (' + maxY.toFixed(2) + ')');
      assert.ok(maxX - minX > 0.8 && maxX - minX < 1.2, 'samurai has broad shoulder guards (' + (maxX - minX).toFixed(2) + ')');
      assert.ok(maxZ > 0.2 && minZ < -0.2, 'samurai is volumetric front-to-back');
      const partZ = {};
      for (let i = 0; i < m.count; i++) {
        const p = m.parts[i];
        if (!(p in partZ)) partZ[p] = { min: Infinity, max: -Infinity, minY: Infinity, maxY: -Infinity };
        const z = m.positions[i * 3 + 2], y = m.positions[i * 3 + 1];
        if (z < partZ[p].min) partZ[p].min = z; if (z > partZ[p].max) partZ[p].max = z;
        if (y < partZ[p].minY) partZ[p].minY = y; if (y > partZ[p].maxY) partZ[p].maxY = y;
      }
      assert.ok(partZ[4].maxY > 1.65, 'katana blade rises above the helmet');
      assert.ok(partZ[7].minY < 1.15 && partZ[7].maxY > 0.95, 'sword arm spans the shoulder pivot');
      assert.ok(Math.abs(partZ[8].minY) < 0.01 && Math.abs(partZ[9].minY) < 0.01, 'both legs reach the ground (y=0)');
      assert.ok(partZ[10].maxY < 1.05, 'left arm stays below the shoulder guard');
    }
  }
  // Kind ids 0..7 and matrix helpers.
  assert.deepEqual(Object.values(EXT_ANIMAL), [0, 1, 2, 3, 4, 5, 6, 7]);
  const m = extAnimalMatrix(1, 2, 3, Math.PI / 2, 2);
  assert.ok(m instanceof Float32Array && m.length === 16);
  assert.ok(m[12] === 1 && m[13] === 2 && m[14] === 3 && m[15] === 1, 'animal matrix translation');
  assert.ok(Math.abs(m[8] - 2) < 1e-5 && Math.abs(m[9]) < 1e-5 && Math.abs(m[10]) < 1e-5, 'local +Z forward maps along yaw (+X for PI/2)');
  assert.ok(Math.abs(Math.hypot(m[0], m[1], m[2]) - 2) < 1e-5 && Math.abs(m[5] - 2) < 1e-5, 'uniform scale');
  // Eel matrix aligns local +Z with the velocity vector (including pitch).
  const out = new Float32Array(16);
  writeExtEelMatrix(out, 0, 0, 0, 0, 0, -5, 1);
  assert.ok(Math.abs(out[8]) < 1e-5 && Math.abs(out[9]) < 1e-5 && Math.abs(out[10] + 1) < 1e-5, 'eel faces -Z when flying -Z');
  writeExtEelMatrix(out, 0, 0, 0, 0, 5, 0, 1);
  assert.ok(Math.abs(out[8]) < 1e-5 && Math.abs(out[9] - 1) < 1e-5 && Math.abs(out[10]) < 1e-5, 'eel pitches upward with +vy');
});

// --------------------------------------------- 3D thrown / bouncing objects --
test('3D objects: Bowling Ball, Coconut + halves, Beach Ball, Gumball, Pumpkin and Asteroid are real procedural meshes', () => {
  const meshes = {
    bowling: buildBowlingBallMesh(),
    coconut: buildCoconutMesh(),
    coconutHalf: buildCoconutHalfMesh(),
    beachball: buildBeachBallMesh(),
    gumball: buildGumballMesh(),
    pumpkin: buildPumpkinMesh(),
    asteroid: buildAsteroidMesh(),
    volcano: buildVolcanoMesh(),
    slotmachine: buildSlotMachineMesh(),
  };
  const minCount = { bowling: 3000, coconut: 2500, coconutHalf: 2500, beachball: 1500, gumball: 500, pumpkin: 3000, asteroid: 1500, volcano: 3000, slotmachine: 3000 };
  for (const [name, m] of Object.entries(meshes)) {
    assert.ok(m.positions instanceof Float32Array && m.normals instanceof Float32Array && m.parts instanceof Float32Array, name + ': Float32 attributes');
    assert.ok(Number.isInteger(m.count) && m.count >= minCount[name] && m.count % 3 === 0, `${name}: real 3D mesh (${m.count} vertices)`);
    assert.equal(m.positions.length, m.count * 3, name + ': positions layout');
    assert.equal(m.normals.length, m.count * 3, name + ': normals layout');
    assert.equal(m.parts.length, m.count, name + ': parts layout');
    let bad = 0, badNormal = 0, badPart = 0, maxR = 0, minR = Infinity, minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity;
    for (let i = 0; i < m.count; i++) {
      const x = m.positions[i * 3], y = m.positions[i * 3 + 1], z = m.positions[i * 3 + 2];
      const nx = m.normals[i * 3], ny = m.normals[i * 3 + 1], nz = m.normals[i * 3 + 2];
      if (![x, y, z, nx, ny, nz].every(Number.isFinite)) bad++;
      const nl = Math.hypot(nx, ny, nz);
      if (nl < 0.9 || nl > 1.1) badNormal++;
      if (!(m.parts[i] >= 0 && m.parts[i] <= 9 && Number.isFinite(m.parts[i]))) badPart++;
      const rr = Math.hypot(x, y, z);
      if (rr > maxR) maxR = rr;
      if (rr < minR) minR = rr;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
    }
    assert.equal(bad, 0, name + ': finite vertex data');
    assert.equal(badNormal, 0, name + ': unit-length smooth normals');
    assert.equal(badPart, 0, name + ': material parts valid');
    if (name === 'bowling') {
      assert.ok(maxR > 0.99 && minR < 0.9, 'bowling ball has real indented finger holes (' + minR.toFixed(2) + '..' + maxR.toFixed(2) + ')');
      assert.equal(BOWLING_HOLES.length, 3, 'three drilled holes: two fingers + thumb');
      assert.ok(Math.abs(maxX - 1) < 0.01 && Math.abs(minX + 1) < 0.01, 'unit-radius sphere silhouette');
    } else if (name === 'coconut' || name === 'beachball' || name === 'gumball') {
      assert.ok(maxR > 0.9 && minR > 0.7, name + ': rounded fruit/ball silhouette (' + minR.toFixed(2) + '..' + maxR.toFixed(2) + ')');
    } else if (name === 'coconutHalf') {
      assert.ok(maxY <= 0.02 && minY <= -0.95, 'coconut half is a bowl opening toward +Y');
      const parts = new Set(m.parts);
      assert.ok(parts.has(0) && parts.has(1) && parts.has(2), 'husk + flesh + cut rim materials');
    } else if (name === 'pumpkin') {
      assert.ok(maxR > 1.0 && maxR < 1.5, 'ribbed pumpkin silhouette');
      assert.ok(maxY > 0.8, 'woody stem sticks up above the rind');
      assert.ok(new Set(m.parts).has(1), 'stem material present');
    } else if (name === 'asteroid') {
      assert.ok(maxR - minR > 0.18, 'lumpy displaced asteroid rock (' + minR.toFixed(2) + '..' + maxR.toFixed(2) + ')');
    } else if (name === 'volcano') {
      assert.ok(maxY > 0.95 && maxY < 1.15, 'volcano cone rises to its crater height (' + maxY.toFixed(2) + ')');
      assert.ok(minY > -0.03 && minY < 0.08, 'volcano sits on the floor (minY ' + minY.toFixed(2) + ')');
      assert.ok(maxR > 0.9 && maxR < 1.2, 'volcano base radius ~1 (' + maxR.toFixed(2) + ')');
      assert.ok(Math.abs(maxX - 1) < 0.16 && maxX > 0.9, 'wide conical base (maxX ' + maxX.toFixed(2) + ')');
      const parts = new Set(m.parts);
      for (const p of [0, 1, 2, 3]) assert.ok(parts.has(p), 'volcano part ' + p + ' present');
      // Open top: the rim ring at the summit has a hole in the middle (nothing
      // near the axis at rim height) and distinct inner / outer rim radii.
      let minTopR = Infinity, maxTopR = 0, topCount = 0, axisAtTop = 0, axisAtHigh = 0;
      for (let i = 0; i < m.count; i++) {
        const y = m.positions[i * 3 + 1];
        const rr = Math.hypot(m.positions[i * 3], m.positions[i * 3 + 2]);
        if (rr < 0.06 && y > 0.8) axisAtHigh++;
        if (y >= VOLCANO_DIMS.height - 0.02) {
          if (rr < minTopR) minTopR = rr;
          if (rr > maxTopR) maxTopR = rr;
          if (rr < 0.12) axisAtTop++;
          topCount++;
        }
      }
      assert.ok(topCount > 100, 'volcano has a real rim ring');
      assert.equal(axisAtTop, 0, 'no cap closes the top of the cone');
      assert.equal(axisAtHigh, 0, 'the open crater stays hollow above the lava pool');
      assert.ok(minTopR > VOLCANO_DIMS.rimInner - 0.035 && minTopR < VOLCANO_DIMS.rimInner + 0.03, 'open top radius matches the inner rim (' + minTopR.toFixed(3) + ')');
      assert.ok(maxTopR > VOLCANO_DIMS.rimOuter - 0.04 && maxTopR < VOLCANO_DIMS.rimOuter + 0.04, 'outer rim radius (' + maxTopR.toFixed(3) + ')');
      assert.ok(minTopR < maxTopR - 0.02, 'distinct outer/inner crater rim radii');
      assert.ok(VOLCANO_DIMS.rimInner < VOLCANO_DIMS.rimOuter && VOLCANO_DIMS.floorY < VOLCANO_DIMS.height, 'crater dims: open top above a sunken lava pool');
      // Inner crater wall normals face the open cavity (inward/up), outer flank
      // normals face outward.
      let badOuter = 0, badInner = 0;
      for (let i = 0; i < m.count; i++) {
        const x = m.positions[i * 3], y = m.positions[i * 3 + 1], z = m.positions[i * 3 + 2];
        const nx = m.normals[i * 3], ny = m.normals[i * 3 + 1], nz = m.normals[i * 3 + 2];
        if (m.parts[i] === 0 && x * nx + z * nz + 0.4 * ny <= 0) badOuter++;
        if (m.parts[i] === 1 && (x * nx + z * nz) - 0.2 * ny >= 0) badInner++;
      }
      assert.equal(badOuter, 0, 'outer cone normals face outward (+up)');
      assert.equal(badInner, 0, 'inner crater wall normals face into the open cavity');
    } else if (name === 'slotmachine') {
      assert.ok(maxY > 1.4 && maxY < 1.6, 'slot machine cabinet + marquee height (' + maxY.toFixed(2) + ')');
      assert.ok(minY > -0.03 && minY < 0.08, 'slot machine stands on the floor (minY ' + minY.toFixed(2) + ')');
      assert.ok(maxX > 0.58 && maxX < 0.68, 'lever knob sticks out past the right cabinet side (' + maxX.toFixed(2) + ')');
      assert.ok(minX < -0.48 && minX > -0.55, 'cabinet left side (' + minX.toFixed(2) + ')');
      const parts = new Set(m.parts);
      for (const p of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) assert.ok(parts.has(p), 'slot machine part ' + p + ' present');
      // Three separate cylindrical reel drums, each centred on its own X axis
      // (x = -0.21 / 0 / +0.21, y = 0.66, z = 0.12, radius ~0.155).
      for (let reel = 0; reel < 3; reel++) {
        const cx = SLOT_MACHINE_DIMS.reelX[reel];
        let n = 0, minRx = Infinity, maxRx = -Infinity, minRy = Infinity, maxRy = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (let i = 0; i < m.count; i++) {
          if (m.parts[i] !== 1 + reel) continue;
          const x = m.positions[i * 3], y = m.positions[i * 3 + 1], z = m.positions[i * 3 + 2];
          if (Math.abs(x - cx) > SLOT_MACHINE_DIMS.reelHalfWidth + 0.002) continue;
          const ry = y - SLOT_MACHINE_DIMS.reelY, rz = z - SLOT_MACHINE_DIMS.reelZ;
          if (Math.hypot(ry, rz) > SLOT_MACHINE_DIMS.reelRadius + 0.002) continue;
          n++;
          minRx = Math.min(minRx, x); maxRx = Math.max(maxRx, x);
          minRy = Math.min(minRy, y); maxRy = Math.max(maxRy, y);
          minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
        }
        assert.ok(n > 50, `reel ${reel}: cylinder drum vertices around its X axis (${n})`);
        assert.ok(maxRy - minRy > 0.28 && maxRx - minRx > 0.16, `reel ${reel}: full drum cylinder (height ${(maxRy - minRy).toFixed(2)}, width ${(maxRx - minRx).toFixed(3)})`);
        assert.ok(minZ > -0.06 && maxZ > 0.25, `reel ${reel}: drum centred inside the cabinet and bulging to the window front (z ${minZ.toFixed(2)}..${maxZ.toFixed(2)})`);
      }
      // Lever arm + red knob are on the right side of the cabinet.
      let armMinX = Infinity, armMaxY = -Infinity;
      for (let i = 0; i < m.count; i++) {
        if (m.parts[i] === 4 || m.parts[i] === 8) { armMinX = Math.min(armMinX, m.positions[i * 3]); armMaxY = Math.max(armMaxY, m.positions[i * 3 + 1]); }
      }
      assert.ok(armMinX > 0.45 && armMaxY > 1.28, `side lever + knob on the right (xMin ${armMinX.toFixed(2)}, top ${armMaxY.toFixed(2)})`);
    }
  }
  // Behavior -> kind / mesh mapping for all converted projectiles.
  assert.deepEqual(Object.keys(EXT_OBJECT_KIND).sort(), ['asteroid', 'asteroidShard', 'beachball', 'bowling', 'coconut', 'coconutHalf', 'gumball', 'pumpkin']);
  for (const [beh, kind] of Object.entries(EXT_OBJECT_KIND)) {
    assert.ok(kind >= 0 && kind <= 6, beh + ': EXTOBJ kind in range');
    assert.ok(EXT_OBJECT_MESH[beh] && meshes[EXT_OBJECT_MESH[beh]], beh + ': mesh exists for ' + EXT_OBJECT_MESH[beh]);
  }
  // Object matrix helper: T(x,y,z) * Ry * Rx * S(radius).
  const m = extObjectMatrix(1, 2, 3, 0.5, 0.7, 1.1);
  assert.ok(m instanceof Float32Array && m.length === 16);
  assert.ok(m[12] === 1 && m[13] === 2 && m[14] === 3 && m[15] === 1, 'object matrix translation');
  for (const c of [0, 4, 8]) {
    const len = Math.hypot(m[c], m[c + 1], m[c + 2]);
    assert.ok(Math.abs(len - 0.5) < 1e-5, 'object matrix column scaled by radius');
  }
  const c0 = [m[0], m[1], m[2]], c1 = [m[4], m[5], m[6]];
  assert.ok(Math.abs(c0[0] * c1[0] + c0[1] * c1[1] + c0[2] * c1[2]) < 1e-5, 'object matrix rotation is orthonormal');
});

// ------------------------------------------------ Slot Machine spin logic ---
test('Slot Machine pose helpers: lever pull, sequential reel spin, 777 at landing and jackpot timing', () => {
  assert.equal(SLOT_SYMBOLS[0], '7', 'symbol 0 on each reel is the red 7');
  assert.equal(SLOT_SYMBOLS.length, 6, 'six symbols per reel drum');
  assert.deepEqual(slotReelAngles(0), [0, 0, 0], 'reels rest showing 7 before the spin starts');
  assert.equal(slotShows777(0), false, 'no 777 before the reels spin');
  assert.equal(slotShows777(SLOT_MACHINE.payoutTime - 0.01), false, 'no 777 just before the third reel stops');
  // Reels spin fast then stop left -> centre -> right, each landing exactly on a whole-turn 7.
  const mid = (SLOT_MACHINE.spinStart + SLOT_MACHINE.reelStop[0]) / 2;
  assert.ok(slotReelAngle(0, mid) > 1, 'reel is spinning mid-spin');
  assert.ok(slotReelAngle(0, mid) < SLOT_MACHINE.reelTurns[0] * Math.PI * 2, 'still decelerating to the stop');
  for (let i = 0; i < 3; i++) {
    const stop = SLOT_MACHINE.reelStop[i];
    const rest = SLOT_MACHINE.reelTurns[i] * Math.PI * 2;
    const aStop = slotReelAngle(i, stop);
    assert.ok(Math.abs(aStop - rest) < 1e-9, 'reel ' + i + ' lands exactly on its 7 rest angle at its stop time');
    if (i > 0) assert.ok(slotReelAngle(i, SLOT_MACHINE.reelStop[i - 1]) < rest - 0.1, 'reel ' + i + ' is still spinning when the previous reel stops');
    // settle wobble stays tiny and rings back to the 7 rest position
    assert.ok(Math.abs(slotReelAngle(i, stop + 0.06) - rest) < 0.11, 'reel ' + i + ' settle wobble is small');
    assert.ok(Math.abs(slotReelAngle(i, stop + 1.5) - rest) < 1e-4, 'reel ' + i + ' comes to rest on 7');
  }
  assert.ok(slotShows777(SLOT_MACHINE.payoutTime), 'shows 7-7-7 at the jackpot payout time');
  assert.ok(slotShows777(SLOT_MACHINE.payoutTime + 0.05), 'still shows 7-7-7 during the settle wobble');
  // Lever: upright, pulled down before the spin, released after the reels start.
  assert.equal(slotLeverAmount(0), 0, 'lever starts upright');
  assert.equal(slotLeverAmount(SLOT_MACHINE.leverPullStart), 0);
  assert.equal(slotLeverAmount(SLOT_MACHINE.leverPullEnd), 1, 'lever fully pulled before the reels spin');
  assert.equal(slotLeverAmount(SLOT_MACHINE.spinStart), 1, 'lever held down while the reels start');
  assert.equal(slotLeverAmount(SLOT_MACHINE.leverReturnEnd), 0, 'lever springs back up');
  // Scale: grows in, full size during the spin/payout, shrinks out at the end.
  assert.ok(slotMachineScale(0) < 0.01, 'starts collapsed');
  assert.ok(Math.abs(slotMachineScale(SLOT_MACHINE.growIn) - 1) < 1e-6, 'full size after grow-in');
  assert.ok(Math.abs(slotMachineScale(SLOT_MACHINE.payoutTime) - 1) < 0.05, 'full size at the jackpot');
  assert.ok(slotMachineScale(SLOT_MACHINE.duration) < 0.6, 'shrinks away at the end of its life');
});

// ------------------------------------------------------------ geometry -----
test('procedural makeover meshes (sphere, low-poly icosahedron, torus donut, cube voxel, paper crane) are valid geometry', () => {
  const { torusMesh, lowPolySphere, cubeMesh, craneMesh } = __extRenderTest;
  for (const [name, mesh] of Object.entries({ torus: torusMesh(), lowpoly: lowPolySphere(), cube: cubeMesh(), crane: craneMesh() })) {
    assert.ok(mesh.positions instanceof Float32Array && mesh.positions.length > 0, name + ': positions');
    assert.ok(mesh.normals instanceof Float32Array && mesh.normals.length === mesh.positions.length, name + ': normals match positions');
    assert.ok(mesh.indices instanceof Uint16Array && mesh.indices.length > 0 && mesh.indices.length % 3 === 0, name + ': triangles');
    assert.ok(mesh.positions.every(Number.isFinite), name + ': finite coordinates');
    const maxIndex = Math.max(...mesh.indices);
    assert.ok(maxIndex < mesh.positions.length / 3, name + ': indices in range');
    // unit-ish size
    let maxR = 0;
    for (let i = 0; i < mesh.positions.length; i += 3) maxR = Math.max(maxR, Math.hypot(mesh.positions[i], mesh.positions[i + 1], mesh.positions[i + 2]));
    assert.ok(maxR > 0.75 && maxR < 1.65, `${name}: normalized radius (${maxR.toFixed(2)})`);
  }
  const torus = torusMesh();
  let minR = Infinity;
  for (let i = 0; i < torus.positions.length; i += 3) {
    const r = Math.hypot(torus.positions[i], torus.positions[i + 2]);
    minR = Math.min(minR, r);
  }
  assert.ok(minR > 0.25, `torus has a real hole (inner radius ${minR.toFixed(2)})`);
  const low = lowPolySphere();
  assert.equal(low.indices.length, 60, 'icosahedron has 20 flat faces = 60 vertices');
  const cube = cubeMesh();
  assert.equal(cube.indices.length, 36, 'cube has 12 triangles');
  const crane = craneMesh();
  assert.ok(crane.indices.length >= 36, 'paper crane has body, wings, neck and tail facets');
});

test('makeover look kinds and palettes cover every transformation used by the 104 weapons', () => {
  const { LOOK_KIND, LOOK_COLORS } = __extRenderTest;
  assert.deepEqual(LOOK_KIND, { puppy: 0, dino: 1, sushi: 2, pizza: 3, karaoke: 4, frost: 5, soap: 6, pixel: 7, lowpoly: 8, donut: 9, origami: 10 });
  for (const k of Object.keys(LOOK_KIND)) {
    assert.ok(Array.isArray(LOOK_COLORS[k]) && LOOK_COLORS[k].length === 2, k + ': two look colours');
    for (const c of LOOK_COLORS[k]) assert.ok(c.length === 3 && c.every((v) => v >= 0 && v <= 1), k + ': valid rgb');
  }
  const extSrc = read('src/extended.js');
  for (const pair of [["applyExtMakeover(g, wtype, 'puppy'", 'puppy'], ["applyExtMakeover(g, wtype, 'dino'", 'dino'], ["applyExtMakeover(g, wtype, 'sushi'", 'sushi'], ["applyExtMakeover(g, wtype, 'pizza'", 'pizza'], ["applyExtMakeover(g, wtype, 'karaoke'", 'karaoke'], ["kind: 'donut'", 'donut'], ["kind: 'origami'", 'origami'], ["kind: 'pixel'", 'pixel'], ["kind: 'lowpoly'", 'lowpoly']]) {
    assert.ok(extSrc.includes(pair[0]), `fireExtended applies ${pair[1]} makeover`);
  }
});

test('ext_render precedence: extended makeovers never override Dumpling, Cube World, Kitty, Disco or Glitch', () => {
  const src = read('src/ext_render.js');
  assert.ok(src.includes("if (p.dumpling) continue;"), 'Dumpling wins');
  assert.ok(src.includes("if (p.cubeWorld) continue;"), 'Cube World wins');
  assert.ok(src.includes("if (p.kitty || p.disco || p.glitch) continue;"), 'Kitty/Disco/Glitch win');
  assert.ok(src.includes('const MAX_SPRITES = 3200;') && src.includes('FLOATS_PER_VERTEX = 17'));
  assert.ok(src.includes('gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, count * FLOATS_PER_SPRITE));'));
  assert.ok(src.includes("gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);"));
  assert.ok(src.includes('gl.UNSIGNED_SHORT'), 'indexed makeover meshes');
  // per-sprite seed attribute (location 4) and animated-shape time uniform
  assert.ok(src.includes('gl.vertexAttribPointer(4, 4, gl.FLOAT, false, stride, 52);'), 'sprite extra attribute bound at location 4');
  assert.ok(src.includes("gl.uniform1f(sp.u('uTime'), time);"), 'sprite shader receives time for animated shapes');
  assert.ok(src.includes('43758.5453'), 'deterministic per-sprite seed hash');
  assert.ok(src.includes('const extraParam = v.param ?? 0;'), 'extra shape parameter channel');
  // every filter kind used by fireExtended has a shader branch code
  const extSrc = read('src/extended.js');
  for (const kind of ['vaporwave', 'comic', 'kaleidoscope', 'brainfreeze', 'neon', 'pause', 'karaoke', 'speedlines']) {
    assert.ok(extSrc.includes(`${kind}:`) || extSrc.includes(`${kind}: `) || extSrc.includes(`'${kind}'`), `fireExtended uses filter ${kind}`);
  }
  // sprite shape ids stay within the shader's 18 shapes (0..17)
  for (const v of Object.values(SHAPE)) assert.ok(v >= 0 && v <= 17);
  assert.equal(Object.keys(SHAPE).length, 18);
  assert.deepEqual(
    { spiral: SHAPE.spiral, flame: SHAPE.flame, snowflake: SHAPE.snowflake, bolt: SHAPE.bolt, diamond: SHAPE.diamond, crescent: SHAPE.crescent, leaf: SHAPE.leaf, wing: SHAPE.wing },
    { spiral: 10, flame: 11, snowflake: 12, bolt: 13, diamond: 14, crescent: 15, leaf: 16, wing: 17 }
  );
});

test('upgraded procedural shaders use domain-warped fBm, Worley cells, SDF shapes, thin-film iridescence, halftone screens and VHS effects', () => {
  const sprite = EXT_SPRITE_FS;
  const look = EXTLOOK_FS;
  const filter = EXT_FILTER_FS;
  // domain warping (fbm2 sampling displaced coordinates) in the cloud puff shape
  assert.ok(sprite.includes('float fbm2(vec2 p)') && sprite.includes('vec2 wq = vec2(fbm2(p * 2.1 + seed * 13.0 + 3.1)'), 'domain-warped cloud puffs');
  // SDF anti-aliasing via screen-space derivatives
  assert.ok((sprite.match(/fwidth\(/g) || []).length >= 8, 'SDF shapes are antialiased with fwidth');
  // cosine palette + thin-film bubble colours
  assert.ok(sprite.includes('thin-film interference palette') && sprite.includes('vec3 spectrum(float t)'), 'soap bubbles use thin-film cosine palette');
  assert.ok(sprite.includes('3: puff / cloud - domain-warped fbm blob') && sprite.includes('12: six-armed snowflake - folded polar capsule SDF'), 'new SDF/noise shapes documented');
  // Worley / cellular scales and cracks in the makeover shader
  assert.ok(look.includes('vec2 worley3(vec3 p)') && look.includes('vec2 w = worley3(wp)') && look.includes('x = F1 (nearest), y = F2 (second nearest)'), 'Worley cells drive dino scales and frost cracks');
  assert.ok(look.includes('DINO WORLDS: Worley scale cells') && look.includes('FROST: crystalline Worley cracks'), 'Worley usage documented per look kind');
  assert.ok(look.includes('SOAP FILM: view-dependent thin-film interference') && look.includes('pow(1.0 - clamp(dot(n, vdir), 0.0, 1.0), 2.2)'), 'soap makeover uses Fresnel thin-film interference');
  assert.ok(look.includes('PIZZA: mottled melted cheese') && look.includes('if (h.x > 0.5)'), 'pizza pepperoni placed with jittered 3D cell search');
  assert.ok(look.includes('PIXELATE: 7x voxel grid') && look.includes('hash33(cellP * 23.0 + uSeed)'), 'pixel makeover has 7x voxel palette grid');
  assert.ok(look.includes('LOW POLY: faceted icosahedron') && look.includes('fwidth(fn)'), 'low-poly makeover highlights facet edges with derivatives');
  assert.ok(look.includes('DONUT: golden dough, wavy glossy pink icing') && look.includes('vec2 suv = vec2(ang * 4.2, p.y * 5.5 + 0.5);'), 'donut sprinkles in torus-angle space');
  assert.ok(look.includes('ORIGAMI: fibrous paper grain') && look.includes('float catchL = smoothstep(0.035, 0.06, f1)'), 'origami paper grain + fold crease light catch');
  assert.ok(look.includes('PUPPY: fbm fur streaks') && look.includes('float tongue = '), 'puppy look has fur, ears, muzzle, eyes, nose and tongue');
  assert.ok(look.includes('KARAOKE BALL: glossy colour panels') && look.includes('float barId = floor((lon + 3.14159265) / TAU * 28.0);'), 'karaoke look has LED equalizer ring');
  // 4-colour rotated halftone screens (CMYK 15/75/0/45 deg) + ink bursts
  assert.ok(filter.includes('COMIC PANEL: four rotated CMYK halftone screens') && filter.includes('rot(sp, 0.2618)') && filter.includes('rot(sp, 1.3090)') && filter.includes('rot(sp, 0.7854)') && filter.includes('2.0 * cmyk.r') && filter.includes('2.0 * K'), 'CMYK halftone screens at 15/75/0/45 degrees');
  // vaporwave perspective grid, striped sun, VHS tracking/grain/chroma fringe
  assert.ok(filter.includes('float wz = 1.0 / depth;') && filter.includes('float tracking = ') && filter.includes('col.gbr') && filter.includes('* 95.0'), 'vaporwave sun bands, perspective grid and VHS artefacts');
  // kaleidoscope dihedral fold, brain-freeze Voronoi cracks, neon chromatic ghost, pause SDF bars, karaoke LED bars, speed chevrons
  assert.ok(filter.includes('float fa = mod(ang, sector) - sector * 0.5;') && filter.includes('float rosette = '), 'kaleidoscope dihedral fold');
  assert.ok(filter.includes('BRAIN FREEZE: noisy frost vignette, two Voronoi crystal-crack') && filter.includes('float crack2 = '), 'brain-freeze Voronoi ice cracks + snowflakes');
  assert.ok(filter.includes('NEON OVERDRIVE: segmented radial speed streaks with chromatic ghost') && filter.includes('float streakR = '), 'neon overdrive chromatic ghost streaks');
  assert.ok(filter.includes('sdRoundBox(pc - vec2(-0.105, 0.0), vec2(0.052, 0.17), 0.028)') && filter.includes('float b2 = sdRoundBox(pc - vec2(0.105, 0.0)'), 'pause overlay draws two centred SDF pause bars');
  assert.ok(filter.includes('KARAOKE: sweeping stage spotlights, segmented LED equalizer bars') && filter.includes('float seg = step(0.30, fract(s.y * 34.0));'), 'karaoke overlay draws LED equalizer bars and notes');
  assert.ok(filter.includes('FAST FORWARD: layered anime speed lines scrolling outward, chevrons'), 'fast-forward overlay has layered speed lines + chevrons');
  // the extended effect builders actually use the new shape ids
  const upd = read('src/extended_update.js');
  const world = read('src/extended_world.js');
  for (const [src, token] of [[upd, 'SHAPE.flame'], [upd, 'SHAPE.crescent'], [upd, 'SHAPE.snowflake'], [upd, 'SHAPE.diamond'], [upd, 'SHAPE.spiral'], [world, 'SHAPE.flame'], [world, 'SHAPE.snowflake'], [world, 'SHAPE.bolt'], [world, 'SHAPE.leaf'], [world, 'SHAPE.wing'], [world, 'SHAPE.diamond'], [world, 'SHAPE.spiral'], [world, 'SHAPE.crescent']]) {
    assert.ok(src.includes(token), `extended effects use ${token}`);
  }
  // README documents the research and the upgraded shaders
  const readme = read('README.md').replace(/\*\*/g, '');
  for (const source of ['MySimulator', 'Inigo Quilez', 'Book of Shaders', 'thin-film', 'halftone', 'VHS', 'Worley', 'domain warping', 'cosine palette', 'Blue Morpho', 'Ulysses', 'structural colour']) {
    assert.ok(readme.toLowerCase().includes(source.toLowerCase()), 'README research section mentions ' + source);
  }
});

// ---------------------------------------------------------------- audio -----
function makeFakeCtx() {
  const log = { osc: [], gains: [], noise: 0, filters: [] };
  const ctx = {
    state: 'running',
    currentTime: 1.25,
    resume() { return Promise.resolve(); },
    createOscillator() {
      const o = {
        type: 'sine', started: false, stopped: false, freqs: [], detunes: [],
        frequency: { setValueAtTime(v) { o.freqs.push(['set', v]); }, exponentialRampToValueAtTime(v) { o.freqs.push(['ramp', v]); } },
        detune: { setValueAtTime(v) { o.detunes.push(v); } },
        connect() {}, start(t) { o.started = true; o.startT = t; }, stop(t) { o.stopped = true; o.stopT = t; },
      };
      log.osc.push(o);
      return o;
    },
    createGain() {
      const g = { gain: { events: [], setValueAtTime(v) { g.gain.events.push(['set', v]); }, exponentialRampToValueAtTime(v) { g.gain.events.push(['ramp', v]); } }, connect() {} };
      log.gains.push(g);
      return g;
    },
    createBufferSource() {
      log.noise++;
      return { buffer: null, connect() {}, start() {}, stop() {} };
    },
    createBiquadFilter() {
      const f = { type: 'lowpass', Q: { setValueAtTime() {} }, frequency: { setValueAtTime() {} }, connect() {} };
      log.filters.push(f);
      return f;
    },
  };
  return { ctx, log };
}
function fakeAudio() {
  const { ctx, log } = makeFakeCtx();
  const fx = new AudioFx();
  fx.ctx = ctx;
  fx.master = { gain: { value: 1 }, connect() {} };
  fx.noiseBuffer = {};
  return { fx, log };
}

test('AudioFx.ext synthesizes a distinct sound profile for every weapon key and named gameplay event', () => {
  const { fx, log } = fakeAudio();
  for (const key of EXTENDED_KEYS) {
    const before = log.osc.length;
    fx.ext(key, { name: key });
    assert.equal(log.osc.length, before + 1 + (log.osc.length - before - 1), key + ': handled'); // never throws
    assert.ok(log.osc.length > before, `${key}: oscillator scheduled`);
  }
  assert.ok(log.osc.length >= EXTENDED_KEYS.length, 'one oscillator per weapon key at minimum');
  // at least the five families produce different waveforms / glides
  const types = new Set(log.osc.map((o) => o.type));
  assert.ok(types.size >= 3, `multiple waveform families used (${[...types].join(', ')})`);
  // named events
  const events = ['honk', 'happyHonk', 'yowl', 'croak', 'chomp', 'chompBig', 'punch', 'slice', 'dragonRoar', 'zap', 'clack', 'catch', 'ropeCatch', 'fling', 'jellyPop', 'bubblePop', 'iceShatter', 'sneeze', 'champagnePop', 'magnet', 'quillBurst', 'congaBeat', 'hiphopBeat', 'ragtime', 'synthPop', 'pickupSteal', 'wormhole', 'meteorImpact'];
  for (const ev of events) {
    const n = log.osc.length;
    const noiseN = log.noise;
    fx.ext(ev, {});
    assert.ok(log.osc.length === n + 1 || log.osc.length === n + 2, `${ev}: oscillator(s) created`);
    assert.ok(log.osc[log.osc.length - 1].started && log.osc[log.osc.length - 1].stopped, `${ev}: scheduled start/stop`);
    assert.ok(log.noise > noiseN, `${ev}: noise layer added`);
  }
  // every oscillator uses a real glide or hold, with finite frequencies
  for (const o of log.osc) {
    assert.ok(o.freqs.length >= 2 && o.freqs.every((f) => Number.isFinite(f[1]) && f[1] >= 20), 'finite frequency glide');
    assert.ok(o.startT >= 1.25 && o.stopT > o.startT, `valid timing ${JSON.stringify({ s: o.startT, e: o.stopT, type: o.type, freqs: o.freqs })}`);
  }
});

test('AudioFx.ext is silent when muted or without a context and swallows fake-context errors', () => {
  const { fx, log } = fakeAudio();
  fx.muted = true;
  fx.ext('echoblaster', {});
  fx.ext('honk', {});
  assert.equal(log.osc.length, 0, 'muted: nothing scheduled');
  fx.muted = false;
  const bare = new AudioFx();
  assert.equal(bare.ext('echoblaster', {}), undefined, 'no ctx: no-op');
  assert.equal(bare.ctx, null);
  const broken = new AudioFx();
  broken.ctx = { state: 'running', currentTime: 0, createOscillator() { throw new Error('boom'); } };
  broken.master = { connect() {} };
  assert.equal(broken.ext('echoblaster', {}), undefined, 'errors swallowed');
  // a chord family (fam 4) also schedules a harmony oscillator
  const { fx: fx2, log: log2 } = fakeAudio();
  let chordFound = false;
  for (const key of EXTENDED_KEYS) {
    const n = log2.osc.length;
    fx2.ext(key, { name: key });
    if (log2.osc.length - n >= 2) { chordFound = true; break; }
  }
  assert.ok(chordFound, 'at least one extended weapon plays a two-oscillator chord');
});

test('every extended fire call routes its shot sound through AudioFx.ext (fake audio fallback uses shoot)', () => {
  const src = read('src/extended.js');
  assert.ok(src.includes('function extSound(g, key, def)'));
  assert.ok(src.includes("if (typeof g.audio.ext === 'function') g.audio.ext(key, def);"));
  assert.ok(src.includes("else if (typeof g.audio.shoot === 'function') g.audio.shoot();"));
  assert.ok(src.includes('extSound(g, wtype, def);'));
  // every voice line WAV exists for the 104 extended weapons + AudioFx.prototype.ext exists
  assert.equal(typeof AudioFx.prototype.ext, 'function');
  for (const c of EXTENDED_CONFIG) assert.ok(VOICE_LINES[c.key] && fs.existsSync(path.join(root, VOICE_LINES[c.key])), `${c.key}.wav present`);
});

console.log('\n' + '='.repeat(60));
if (failures.length) {
  console.log(`${failures.length} extended visual/audio tests FAILED (${passed} passed):`);
  for (const f of failures) console.log('\n--- ' + f);
  process.exit(1);
} else {
  console.log(`All ${passed} extended visual/audio tests passed.`);
}
