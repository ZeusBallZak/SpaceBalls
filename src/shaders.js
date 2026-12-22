// All GLSL ES 3.00 shaders used by SpaceBalls.

// ------------------------------------------------------------ desktop bg ---
export const BACKGROUND_VS = `#version 300 es
precision highp float;
out vec2 vNdc;
void main() {
  vec2 p = vec2(float((gl_VertexID == 1) ? 3 : -1), float((gl_VertexID == 2) ? 3 : -1));
  vNdc = p;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

export const BACKGROUND_FS = `#version 300 es
precision highp float;
in vec2 vNdc;
uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
out vec4 outColor;

void main() {
  vec4 farP = uInvViewProj * vec4(vNdc, 1.0, 1.0);
  vec3 dir = normalize(farP.xyz / farP.w - uCamPos);

  float h = clamp(dir.y, -1.0, 1.0);
  vec3 sky = mix(vec3(0.035, 0.02, 0.10), vec3(0.008, 0.006, 0.035), smoothstep(-0.1, 0.75, h));
  // warm/violet horizon glow
  sky += vec3(0.16, 0.07, 0.30) * exp(-abs(dir.y + 0.05) * 9.0) * 0.8;
  sky += vec3(0.05, 0.09, 0.25) * exp(-abs(dir.y - 0.45) * 5.0) * 0.35;

  vec3 col = sky;

  // procedural floor grid (simulated room floor at y = 0)
  if (dir.y < -0.0005) {
    float t = (-uCamPos.y) / dir.y;
    vec3 hitp = uCamPos + dir * t;
    vec2 g = hitp.xz;
    vec2 grid = abs(fract(g - 0.5) - 0.5) / max(fwidth(g), vec2(1e-5));
    float line = 1.0 - min(min(grid.x, grid.y), 1.0);
    float fade = exp(-t * 0.16);
    float horizon = 1.0 - smoothstep(-0.10, -0.001, dir.y);
    vec3 floorCol = mix(vec3(0.020, 0.016, 0.052), vec3(0.035, 0.028, 0.09), fade);
    col = mix(col, floorCol, horizon * 0.9);
    col += vec3(0.32, 0.24, 0.72) * line * fade * horizon * 0.7;
    // center marker rings around origin
    float rr = length(g);
    float ring = 1.0 - smoothstep(0.0, 0.03, abs(fract(rr * 0.5) - 0.5) * 2.0);
    col += vec3(0.28, 0.22, 0.62) * ring * fade * horizon * 0.35;
  }

  outColor = vec4(col, 1.0);
}`;

// --------------------------------------------------------------- planets ---
export const PLANET_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aCut; // 0 = planet surface facet, 1 = fracture face
layout(location = 3) in vec3 aPlanetPos; // planet-local position (chunks only)

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform float uCubeMorph; // Cube World: 0 = sphere, 1 = flat-shaded cube (0.84 half-extent)

out vec3 vObjPos;
out vec3 vWorldPos;
out vec3 vWorldNormal;
out float vCut;
out vec3 vPlanetPos;

void main() {
  vec3 spherePos = aPosition;
  // Cube World cubifies the unit sphere by projecting every vertex onto the
  // surface of a cube along the max-abs axis; normals snap to flat face normals.
  float cm = max(max(abs(spherePos.x), abs(spherePos.y)), abs(spherePos.z));
  vec3 cubePos = spherePos / max(cm, 1e-5) * 0.84;
  vec3 cubeN = abs(spherePos.x) >= abs(spherePos.y) && abs(spherePos.x) >= abs(spherePos.z)
    ? vec3(sign(spherePos.x), 0.0, 0.0)
    : (abs(spherePos.y) >= abs(spherePos.z) ? vec3(0.0, sign(spherePos.y), 0.0) : vec3(0.0, 0.0, sign(spherePos.z)));
  float morph = clamp(uCubeMorph, 0.0, 1.0);
  vec3 objPos = mix(spherePos, cubePos, morph);
  vec3 objNormal = normalize(mix(aNormal, cubeN, morph));
  vObjPos = spherePos;
  vCut = aCut;
  vPlanetPos = aPlanetPos;
  vec4 wp = uModel * vec4(objPos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * objNormal;
  gl_Position = uViewProj * wp;
}`;

// ---------------------------------------------------------------------------
// Planet fragment shaders are composed from shared source pieces and split
// into several small programs: one for the legacy planet types 0..7 and one
// per sci-fi pattern-family group (PLANET_SCI_GROUPS below). A single shader
// containing all 32 looks compiles extremely slowly on the ANGLE D3D11/HLSL
// backend (tens of seconds of frozen main thread); the smaller programs
// compile in parallel via KHR_parallel_shader_compile instead.
// ---------------------------------------------------------------------------

const PLANET_FS_HEAD = `#version 300 es
precision highp float;

in vec3 vObjPos;
in vec3 vWorldPos;
in vec3 vWorldNormal;
in float vCut;
in vec3 vPlanetPos;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uHighlight;
uniform float uSeed;
uniform int uType;
uniform float uDamage; // 0 = pristine, 1 = about to shatter
uniform float uHit;    // short white flash right after taking a hit
uniform float uPaint;  // airbrush purple paint coverage 0..1 (cosmetic)
uniform float uClean;  // Power Spray washing 0..1: all stripes/patterns washed away, glossy clean surface
// data-driven sci-fi planet look (types 8..31, see PLANET_TYPES in game.js)
uniform vec3 uCol0;    // primary / base colour
uniform vec3 uCol1;    // highlight / secondary colour
uniform vec3 uCol2;    // dark / accent / rock colour
uniform vec3 uCol3;    // glow / cloud / energy colour
uniform int uPattern;  // pattern family: 1 dunes, 2 ice, 3 molten, 4 meadow,
                       // 5 savannah, 6 alpine, 7 bioluminescent, 8 ocean,
                       // 9 swamp, 10 gas bands, 11 rocky, 12 forest, 13 storm,
                       // 14 watermelon rind (weapon / debris chunks),
                       // 15 basketball leather (Basketball weapon ball)
uniform float uGlow;   // emissive strength (0 = none)

out vec4 outColor;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float vnoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i);
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

float fbm(vec3 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amp * vnoise(p);
    p = p * 2.03 + vec3(11.3, 7.7, 5.1);
    amp *= 0.5;
  }
  return sum;
}

`;

const PLANET_INTERIOR_LEGACY = `// Material of freshly exposed fracture faces (the planet's interior) for the
// legacy planet types 0..7.
vec3 interiorColor(vec3 p, float sd, int type, out vec3 emit) {
  float n1 = fbm(p * 4.5 + sd * 2.3);
  float n2 = fbm(p * 11.0 + sd * 0.7);
  emit = vec3(0.0);

  if (type == 0) {
    // Terra: hot rocky mantle with magma veins
    vec3 rock = mix(vec3(0.28, 0.13, 0.07), vec3(0.66, 0.32, 0.14), n1);
    float veins = smoothstep(0.60, 0.78, n2);
    rock = mix(rock, vec3(1.0, 0.48, 0.14), veins * 0.75);
    emit = vec3(1.0, 0.42, 0.1) * veins * 0.35;
    return rock;
  }
  if (type == 1 || type == 4) {
    // Gas giants: dense swirling interior bands
    float bands = 0.5 + 0.5 * sin(p.y * 11.0 + n1 * 5.0);
    vec3 c = mix(vec3(0.48, 0.24, 0.12), vec3(0.95, 0.62, 0.34), bands);
    c = mix(c, vec3(1.0, 0.85, 0.55), smoothstep(0.6, 0.85, n2) * 0.4);
    emit = vec3(1.0, 0.5, 0.2) * 0.10;
    return c;
  }
  if (type == 2) {
    // Ice: crystalline interior
    vec3 c = mix(vec3(0.22, 0.46, 0.72), vec3(0.82, 0.95, 1.0), n1);
    c += vec3(0.3, 0.45, 0.6) * smoothstep(0.72, 0.9, n2);
    emit = c * 0.12;
    return c;
  }
  if (type == 3) {
    // Lava: molten interior
    vec3 c = mix(vec3(0.95, 0.28, 0.03), vec3(1.0, 0.86, 0.4), n1);
    emit = c * 1.25;
    return c;
  }
  if (type == 5) {
    // Desert: banded sandstone interior
    vec3 c = mix(vec3(0.3, 0.13, 0.07), vec3(0.74, 0.4, 0.2), n1);
    c = mix(c, vec3(0.9, 0.62, 0.4), smoothstep(0.55, 0.85, n2) * 0.45);
    emit = vec3(0.9, 0.4, 0.15) * 0.06;
    return c;
  }
  if (type == 6) {
    // Moon: grey rock with bright mineral flecks
    vec3 c = mix(vec3(0.24, 0.24, 0.3), vec3(0.58, 0.57, 0.62), n1);
    c = mix(c, vec3(0.92, 0.86, 0.68), smoothstep(0.7, 0.86, n2) * 0.55);
    return c;
  }
  // Toxic: glowing green-yellow interior
  vec3 c = mix(vec3(0.25, 0.4, 0.08), vec3(0.86, 0.84, 0.3), n1);
  c = mix(c, vec3(0.75, 0.45, 0.1), smoothstep(0.5, 0.8, n2) * 0.5);
  emit = vec3(0.55, 0.8, 0.2) * 0.16;
  return c;
}

`;

const PLANET_INTERIOR_SCI = `
// Data-driven interior for the sci-fi planet types 8..31: rocky mantle from the
// planet palette with veins glowing in the accent colour.
vec3 interiorColor(vec3 p, float sd, int type, out vec3 emit) {
  float n1 = fbm(p * 4.5 + sd * 2.3);
  float n2 = fbm(p * 11.0 + sd * 0.7);

  if (uPattern == 14) {
    // Watermelon flesh: juicy red pulp with lighter glossy highlights and
    // sparse dark seeds on the ripped-open faces (rind stays green outside).
    vec3 flesh = mix(vec3(0.66, 0.06, 0.09), uCol2, 0.55 + 0.45 * n1);
    flesh = mix(flesh, vec3(0.97, 0.34, 0.36), smoothstep(0.5, 0.86, n2) * 0.5);
    vec3 q = p * 7.5 + sd * 0.7;
    float seed = smoothstep(0.82, 0.95, hash31(floor(q) + 3.0)) * (1.0 - smoothstep(0.08, 0.36, length(fract(q) - 0.5)));
    flesh = mix(flesh, uCol3, seed * 0.92);
    emit = flesh * 0.06;
    return flesh;
  }

    // Data-driven interiors (sci-fi types 8..31): rocky mantle from the planet
    // palette with veins glowing in the accent colour (stronger for molten /
    // energy worlds via uGlow).
    vec3 dc = mix(uCol2 * 0.75, uCol0, 0.3 + 0.55 * n1);
    dc = mix(dc, uCol1, smoothstep(0.55, 0.85, n2) * 0.45);
    float veins = smoothstep(0.56, 0.8, n2);
    dc = mix(dc, uCol3, veins * 0.65);
    emit = uCol3 * veins * (0.12 + uGlow * 0.8);
    return dc;
}
`;

const PLANET_FS_SETUP = `void main() {
  // Outer faces of debris chunks sample the planet-local position so their
  // surface pattern lines up with the intact planet at the moment it breaks;
  // fracture faces (and normal spheres, which have no aPlanetPos) use the
  // chunk-local position.
  vec3 p = (vCut < 0.5 && dot(vPlanetPos, vPlanetPos) > 1e-8)
    ? normalize(vPlanetPos)
    : normalize(vObjPos);
  float sd = uSeed * 13.7;
  vec3 surf = vec3(0.5);
  vec3 emissive = vec3(0.0);

`;

const PLANET_SURFACE_LEGACY = `  if (uType == 0) {
    // Terra: oceans, continents, clouds, polar ice
    float h = fbm(p * 1.7 + sd);
    float land = smoothstep(0.50, 0.55, h);
    vec3 ocean = mix(vec3(0.015, 0.09, 0.32), vec3(0.05, 0.34, 0.70), smoothstep(0.30, 0.52, h));
    float veg = fbm(p * 4.5 + sd * 2.0);
    vec3 ground = mix(vec3(0.14, 0.40, 0.15), vec3(0.55, 0.50, 0.27), smoothstep(0.35, 0.65, veg));
    surf = mix(ocean, ground, land);
    float ice = smoothstep(0.78, 0.90, abs(p.y) + (fbm(p * 5.0) - 0.5) * 0.16);
    surf = mix(surf, vec3(0.92, 0.96, 1.0), ice);
    float clouds = smoothstep(0.56, 0.72, fbm(p * 3.0 + vec3(sd, 0.0, uTime * 0.012)));
    surf = mix(surf, vec3(1.0), clouds * 0.72);
  } else if (uType == 1) {
    // Gas giant with banding and a great storm
    float warp = fbm(p * 2.0 + sd);
    float lat = p.y * 7.0 + warp * 1.8;
    float band = sin(lat * 2.0 + sin(p.y * 14.0) * 0.5);
    vec3 c1 = vec3(0.85, 0.62, 0.38);
    vec3 c2 = vec3(0.98, 0.92, 0.80);
    vec3 c3 = vec3(0.60, 0.31, 0.17);
    surf = mix(c1, c2, smoothstep(-0.5, 0.6, band));
    surf = mix(surf, c3, smoothstep(0.35, 0.9, fbm(vec3(p.x * 3.0, p.y * 9.0, p.z * 3.0) + sd)) * 0.6);
    vec3 sp = normalize(vec3(0.72, -0.28, 0.63));
    float spotD = length((p - sp) * vec3(1.0, 2.2, 1.0));
    float storm = smoothstep(0.30, 0.05, spotD);
    surf = mix(surf, vec3(0.86, 0.32, 0.16), storm * 0.9);
    float swirl = fbm(p * 8.0 + sd);
    surf *= 0.86 + 0.28 * swirl;
  } else if (uType == 2) {
    // Ice world with fracture lines
    float n = fbm(p * 3.0 + sd);
    vec3 base = mix(vec3(0.52, 0.78, 0.95), vec3(0.90, 0.97, 1.0), n);
    float ridge = 1.0 - abs(2.0 * fbm(p * 4.5 + sd * 3.0) - 1.0);
    float cracks = smoothstep(0.86, 0.98, ridge);
    surf = mix(base, vec3(0.18, 0.46, 0.78), cracks * 0.85);
    float glint = smoothstep(0.75, 0.9, fbm(p * 10.0));
    surf += vec3(0.28, 0.42, 0.52) * glint * 0.6;
    emissive = surf * 0.10;
  } else if (uType == 3) {
    // Lava world
    float n = fbm(p * 2.6 + sd);
    float crack = fbm(p * 3.4 + sd * 1.7 + vec3(n * 1.4));
    float lava = smoothstep(0.52, 0.66, crack);
    vec3 rock = mix(vec3(0.06, 0.035, 0.045), vec3(0.24, 0.11, 0.08), n);
    vec3 hot = mix(vec3(1.0, 0.32, 0.04), vec3(1.0, 0.86, 0.36), smoothstep(0.60, 0.78, crack));
    surf = mix(rock, hot, lava);
    emissive = hot * lava * 1.25;
  } else if (uType == 4) {
    // Pastel ringed gas giant
    float warp = fbm(p * 2.2 + sd);
    float lat = p.y * 6.0 + warp * 1.4;
    float band = sin(lat * 2.4 + 0.6);
    vec3 c1 = vec3(0.92, 0.80, 0.62);
    vec3 c2 = vec3(0.98, 0.94, 0.86);
    vec3 c3 = vec3(0.82, 0.62, 0.52);
    surf = mix(c1, c2, smoothstep(-0.6, 0.5, band));
    surf = mix(surf, c3, smoothstep(0.5, 0.95, fbm(p * vec3(2.0, 6.0, 2.0) + sd)));
    float n2 = fbm(p * 6.0 + sd * 2.0);
    surf *= 0.9 + 0.2 * n2;
  } else if (uType == 5) {
    // Rust desert world
    float n = fbm(p * 2.2 + sd);
    float n2 = fbm(p * 5.5 + sd * 2.0);
    vec3 c1 = vec3(0.72, 0.30, 0.13);
    vec3 c2 = vec3(0.90, 0.55, 0.30);
    vec3 c3 = vec3(0.38, 0.16, 0.10);
    surf = mix(c1, c2, n);
    surf = mix(surf, c3, smoothstep(0.5, 0.8, n2) * 0.6);
    float cap = smoothstep(0.82, 0.93, abs(p.y) + (n2 - 0.5) * 0.12);
    surf = mix(surf, vec3(0.95, 0.93, 0.90), cap);
  } else if (uType == 6) {
    // Cratered moon
    float n = fbm(p * 2.0 + sd);
    float n2 = fbm(p * 6.0 + sd * 3.0);
    vec3 base = mix(vec3(0.42, 0.42, 0.47), vec3(0.78, 0.76, 0.73), n);
    float maria = smoothstep(0.50, 0.42, fbm(p * 1.5 + sd * 0.7));
    base = mix(base, vec3(0.26, 0.27, 0.33), maria * 0.75);
    float c = abs(fbm(p * 8.0 + sd * 4.0) - 0.5);
    base = mix(base, vec3(0.86, 0.85, 0.83), smoothstep(0.035, 0.0, c) * 0.5);
    surf = base * (0.85 + 0.3 * n2);
  } else if (uType == 7) {
    // Toxic clouds
    float w = fbm(p * 2.0 + sd);
    float lat = p.y * 5.0 + w * 2.4 + sin(p.x * 3.0 + uTime * 0.15) * 0.3;
    float band = sin(lat * 2.2);
    vec3 c1 = vec3(0.45, 0.70, 0.15);
    vec3 c2 = vec3(0.90, 0.88, 0.35);
    vec3 c3 = vec3(0.75, 0.45, 0.10);
    surf = mix(c1, c2, smoothstep(-0.5, 0.6, band));
    surf = mix(surf, c3, smoothstep(0.45, 0.8, fbm(p * vec3(3.0, 6.0, 3.0) + sd * 1.3)) * 0.55);
    emissive = surf * 0.08;
  }
`;

const PLANET_SCI_PREFIX = `
  {
    // ---- Data-driven sci-fi planet families (types 8..31): palette colours
    // uCol0 (base), uCol1 (highlight), uCol2 (dark/rock), uCol3 (glow/cloud)
    // combined by the pattern family id uPattern (1..13).
    int pat = uPattern;
    vec3 col = uCol0;
    vec3 em = vec3(0.0);
    float sd2 = sd * 1.7;

`;

const PLANET_SCI_BRANCHES = {
  1: `if (pat == 1) {
      // --- DUNES: wind-carved sand ripples (Arrakis, Tatooine, Vulcan)
      float warp = fbm(p * 1.6 + sd);
      float along = p.x * 1.3 + p.z * 1.1 + p.y * 0.4;
      float dune = sin((along + warp * 1.4) * 22.0 + sin(p.y * 9.0) * 0.8);
      float crest = smoothstep(0.55, 0.95, dune);
      float h = fbm(p * 3.1 + sd2 + vec3(warp));
      col = mix(uCol2, uCol0, smoothstep(0.22, 0.5, h));
      col = mix(col, uCol1, crest * 0.55);
      if (uType == 9) {
        // Tatooine: rocky flats, canyon shadows and sun-bleached patches
        float flats = smoothstep(0.52, 0.7, fbm(p * 4.2 + sd));
        col = mix(col, uCol2 * 0.9, flats * 0.55);
        col = mix(col, uCol1, smoothstep(0.68, 0.82, fbm(p * 7.0 + sd * 2.0)) * 0.3);
      } else if (uType == 24) {
        // Vulcan: dark volcanic ridges with glowing fissures
        float rdg = 1.0 - abs(2.0 * fbm(p * 3.4 + sd * 1.3) - 1.0);
        col = mix(col, uCol2, smoothstep(0.72, 0.95, rdg) * 0.75);
        em = uCol3 * smoothstep(0.9, 0.995, rdg) * (0.7 + uGlow);
      }
    }`,
  2: `if (pat == 2) {
      // --- ICE: snow drifts, wind streaks and blue crevasses (Hoth)
      float n = fbm(p * 2.6 + sd);
      float drift = fbm(vec3(p.x * 2.0, p.y * 5.0, p.z * 2.0) + sd * 1.3);
      col = mix(uCol2, uCol0, smoothstep(0.3, 0.6, n));
      col = mix(col, uCol1, smoothstep(0.5, 0.82, drift) * 0.75);
      float crevasse = smoothstep(0.84, 0.97, 1.0 - abs(2.0 * fbm(p * 4.4 + sd * 2.1) - 1.0));
      col = mix(col, uCol3, crevasse * 0.45);
      em = col * 0.07;
    }`,
  3: `if (pat == 3) {
      // --- MOLTEN: dark crust split by glowing lava rivers (Mustafar, Crematoria)
      float n = fbm(p * 2.4 + sd);
      float crack = fbm(p * 3.2 + sd2 + vec3(n * 1.5));
      float lava = smoothstep(0.5, 0.64, crack);
      vec3 rock = mix(uCol2 * 0.6, uCol2 * 1.55, n);
      vec3 hot = mix(uCol0, uCol1, smoothstep(0.58, 0.8, crack));
      if (uType == 27) {
        // Crematoria: blue-black scorched crust, thin red fires
        rock = mix(uCol2, uCol3 * 0.55, n * 0.6);
        lava = smoothstep(0.58, 0.71, crack);
      }
      col = mix(rock, hot, lava);
      em = hot * lava * (0.7 + uGlow * 0.7);
      col += uCol0 * smoothstep(0.7, 0.95, crack) * 0.25;
    }`,
  4: `if (pat == 4) {
      // --- MEADOW: lush rolling grasslands, lakes, braided rivers and drifting
      // soft clouds (Naboo Lake Country) — purely organic
      float n = fbm(p * 2.0 + sd);
      float n2 = fbm(p * 4.6 + sd2);
      float land = smoothstep(0.46, 0.56, n);
      vec3 water = mix(uCol2 * 0.8, uCol2 * 1.9 + vec3(0.0, 0.05, 0.08), smoothstep(0.42, 0.62, n2));
      vec3 grass = mix(uCol0, uCol1, smoothstep(0.36, 0.78, n2));
      col = mix(water, grass, land);
      float blooms = smoothstep(0.62, 0.86, fbm(p * 7.2 + sd * 1.7)) * land;
      col = mix(col, uCol1 * 1.12, blooms * 0.35);
      if (uType == 12) {
        // Naboo: braided silver-blue rivers winding through the meadows
        float river = 1.0 - abs(2.0 * fbm(p * 3.1 + sd * 1.3 + vec3(n)) - 1.0);
        col = mix(col, uCol3 * 0.92, smoothstep(0.92, 0.99, river) * 0.55);
      }
      float clouds = smoothstep(0.56, 0.8, fbm(p * 3.0 + vec3(sd, 0.0, uTime * 0.012)));
      col = mix(col, uCol3, clouds * 0.6);
      em = col * 0.06;
    }`,
  5: `if (pat == 5) {
      // --- SAVANNAH: sun-baked golden plains, winding riverbeds and scattered
      // groves under thin clouds (Dantooine Prairie) — purely organic
      float n = fbm(p * 1.9 + sd);
      float n2 = fbm(p * 5.2 + sd2);
      col = mix(uCol2, uCol0, smoothstep(0.28, 0.66, n));
      col = mix(col, uCol1, smoothstep(0.45, 0.85, n2) * 0.6);
      float river = 1.0 - abs(2.0 * fbm(p * 2.8 + sd * 1.3 + vec3(n)) - 1.0);
      float water = smoothstep(0.9, 0.985, river);
      col = mix(col, uCol3, water * 0.55);
      float groves = smoothstep(0.62, 0.84, fbm(p * 6.5 + sd * 2.1 + vec3(n2)));
      col = mix(col, uCol0 * 0.5 + uCol2 * 0.7, groves * 0.4);
      if (uType == 13) {
        // Dantooine: scattered dark acacia-like groves on the open prairie
        float grove = smoothstep(0.68, 0.86, fbm(p * 9.0 + sd * 2.6));
        col = mix(col, uCol2 * 0.85, grove * 0.45);
      }
      float cloud = smoothstep(0.6, 0.84, fbm(p * 3.2 + vec3(sd, 0.0, uTime * 0.01)));
      col = mix(col, uCol3, cloud * 0.4);
      em = col * 0.05;
    }`,
  6: `if (pat == 6) {
      // --- ALPINE: snow-capped mountain ridges, forested valleys, glacial lakes
      // and swirling clouds (Alderaan Alps) — purely organic
      float n = fbm(p * 2.0 + sd);
      float ridge = 1.0 - abs(2.0 * fbm(p * 3.2 + sd * 1.4 + vec3(n * 0.8)) - 1.0);
      float peaks = smoothstep(0.64, 0.9, ridge + (n - 0.5) * 0.28);
      float slopes = smoothstep(0.36, 0.64, n);
      col = mix(uCol2, uCol0, slopes);
      float snow = smoothstep(0.62, 0.92, peaks + abs(p.y) * 0.18);
      col = mix(col, uCol1, snow);
      float tarn = 1.0 - smoothstep(0.34, 0.48, n + 0.1 * fbm(p * 6.0 + sd2));
      col = mix(col, uCol3, tarn * 0.6);
      if (uType == 14) {
        // Alderaan: forested lower slopes around the alpine tarns
        float forest = smoothstep(0.5, 0.7, fbm(p * 5.4 + sd * 1.8)) * (1.0 - snow);
        col = mix(col, uCol2 * 1.15, forest * 0.35);
      }
      float cloud = smoothstep(0.6, 0.84, fbm(vec3(p.x * 2.6, p.y * 3.4, p.z * 2.6) + vec3(sd, 0.0, uTime * 0.012)));
      col = mix(col, vec3(0.96, 0.98, 1.0), cloud * 0.5);
      em = col * 0.06;
    }`,
  7: `if (pat == 7) {
      // --- BIOLUMINESCENT: glowing flora clusters on a dark jungle world
      // (Pandora, Felucia)
      float n = fbm(p * 2.3 + sd);
      float n2 = fbm(p * 5.5 + sd * 2.0);
      col = mix(uCol2, uCol0, smoothstep(0.28, 0.7, n));
      col = mix(col, uCol1, smoothstep(0.48, 0.85, n2) * 0.55);
      vec3 q = p * 9.0 + sd;
      vec3 cid = floor(q);
      vec3 f = fract(q) - 0.5;
      float rnd = hash31(cid * 1.7 + sd);
      float spot = (1.0 - smoothstep(0.08, 0.4, length(f))) * step(0.6, rnd);
      col = mix(col, uCol3, spot * 0.8);
      em = uCol3 * spot * (0.5 + uGlow * 0.7);
      if (uType == 21) {
        // Felucia: swirling fungal veins and spore light
        float swirl = 1.0 - abs(2.0 * fbm(p * 3.6 + sd * 1.4) - 1.0);
        float vein = smoothstep(0.86, 0.98, swirl);
        col = mix(col, uCol1, vein * 0.55);
        em += uCol3 * vein * 0.6;
      }
    }`,
  8: `if (pat == 8) {
      // --- OCEAN: storm-swept water world with bright swells and cloud bands
      // (Kamino, Solaris)
      float flow = fbm(p * 2.2 + sd + vec3(0.0, uTime * 0.012, 0.0));
      float detail = fbm(p * 5.0 + sd2 + flow);
      col = mix(uCol2, uCol0, smoothstep(0.25, 0.62, flow));
      col = mix(col, uCol1, smoothstep(0.5, 0.84, detail) * 0.6);
      float swell = 1.0 - abs(2.0 * fbm(vec3(p.x * 3.0, p.y * 1.5, p.z * 3.0) + sd + flow) - 1.0);
      if (uType == 23) {
        // Solaris: vast shimmering ocean with violet swells
        float eddy = fbm(p * 1.6 + vec3(flow) + sd);
        col = mix(col, uCol3, smoothstep(0.55, 0.85, eddy) * 0.4);
        col = mix(col, uCol1, smoothstep(0.74, 0.96, swell) * 0.55);
      } else {
        // Kamino: towering white storm-cloud bands
        col = mix(col, uCol3, smoothstep(0.6, 0.86, swell) * 0.55);
      }
      float cloud = smoothstep(0.6, 0.86, fbm(vec3(p.x * 2.4, p.y * 5.0, p.z * 2.4) + sd + vec3(uTime * 0.01)));
      col = mix(col, uCol3, cloud * (uType == 16 ? 0.5 : 0.22));
      em = col * 0.08;
    }`,
  9: `if (pat == 9) {
      // --- SWAMP: murky bogs, moss and low mist (Dagobah)
      float n = fbm(p * 2.0 + sd);
      float n2 = fbm(p * 5.2 + sd * 2.1);
      col = mix(uCol2, uCol0, smoothstep(0.3, 0.68, n));
      col = mix(col, uCol1, smoothstep(0.5, 0.82, n2) * 0.55);
      float bog = smoothstep(0.58, 0.86, fbm(vec3(p.x * 4.0, p.y * 2.0, p.z * 4.0) + sd * 1.6));
      col = mix(col, uCol2 * 0.7, bog * 0.45);
      col = mix(col, uCol3, smoothstep(0.62, 0.9, fbm(vec3(p.x * 1.8, p.y * 4.0, p.z * 1.8) + sd)) * 0.32);
    }`,
  10: `if (pat == 10) {
      // --- GAS BANDS: striped gas / cloud giants with storms and glowing
      // bands (Bespin, Gallifrey, Altair IV, Oa, Saturnia)
      float warp = fbm(p * 2.0 + sd);
      float lat = p.y * (uType == 31 ? 5.5 : 6.8) + warp * 1.7;
      float band = sin(lat * 2.2 + sin(p.y * 13.0 + sd) * 0.5);
      col = mix(uCol0, uCol1, smoothstep(-0.55, 0.55, band));
      col = mix(col, uCol2, smoothstep(0.38, 0.9, fbm(vec3(p.x * 3.0, p.y * 9.0, p.z * 3.0) + sd)) * 0.6);
      float swirl = fbm(p * 8.0 + sd);
      col *= 0.86 + 0.28 * swirl;
      vec3 sp = normalize(vec3(0.7, -0.25, 0.65));
      float spotD = length((p - sp) * vec3(1.0, 2.2, 1.0));
      float storm = smoothstep(0.3, 0.05, spotD);
      col = mix(col, uCol3, storm * 0.75);
      if (uType == 26) {
        // Gallifrey: burnt orange with silver cloud bands
        col = mix(col, uCol3, smoothstep(0.6, 0.9, fbm(p * 5.0 + sd * 1.2)) * 0.32);
      } else if (uType == 29) {
        // Altair IV: eerie violet cloud wisps
        col = mix(col, uCol3, smoothstep(0.55, 0.9, fbm(p * 4.0 + sd2)) * 0.32);
      } else if (uType == 30) {
        // Oa: emerald energy bands glowing from within
        float hi = smoothstep(0.45, 0.9, fbm(vec3(p.x * 2.0, p.y * 8.0, p.z * 2.0) + sd * 2.0));
        col = mix(col, uCol3, hi * 0.45);
        em = uCol3 * hi * (0.25 + uGlow * 0.7);
      }
    }`,
  11: `if (pat == 11) {
      // --- ROCKY: cratered, windswept rock worlds (Geonosis, LV-426)
      float n = fbm(p * 2.2 + sd);
      float n2 = fbm(p * 6.0 + sd * 3.0);
      col = mix(uCol2, uCol0, smoothstep(0.25, 0.68, n));
      col = mix(col, uCol1, smoothstep(0.52, 0.86, n2) * 0.55);
      float c = abs(fbm(p * 8.5 + sd * 4.0) - 0.5);
      float crater = smoothstep(0.05, 0.0, c);
      col = mix(col, uCol1, crater * 0.45);
      float dust = smoothstep(0.55, 0.9, fbm(vec3(p.x * 2.0, p.y * 5.0, p.z * 2.0) + sd * 1.6));
      col = mix(col, uCol3, dust * (uType == 28 ? 0.36 : 0.2));
    }`,
  12: `if (pat == 12) {
      // --- FOREST: forested continents, seas and clouds (Endor, Yavin IV)
      float h = fbm(p * 1.8 + sd);
      float land = smoothstep(0.46, 0.54, h);
      float hn = fbm(p * 3.0 + sd2);
      vec3 sea = mix(uCol2 * 0.8, uCol2 * 1.45, hn);
      vec3 trees = mix(uCol0, uCol1, smoothstep(0.35, 0.75, fbm(p * 5.0 + sd * 2.0)));
      if (uType == 25) {
        // Yavin IV: dense multi-layered jungle canopy braided by wide rivers
        float canopy = fbm(p * 7.5 + sd * 2.4);
        trees = mix(uCol0 * 0.8, uCol1, smoothstep(0.32, 0.8, canopy));
        trees = mix(trees, uCol2, smoothstep(0.55, 0.8, fbm(p * 12.0 + sd)) * 0.35);
        float river = 1.0 - abs(2.0 * fbm(p * 2.6 + sd * 1.2) - 1.0);
        sea = mix(sea, uCol3, smoothstep(0.55, 0.85, river));
      }
      col = mix(sea, trees, land);
      float cloud = smoothstep(0.58, 0.76, fbm(p * 3.0 + vec3(sd, 0.0, uTime * 0.012)));
      col = mix(col, uCol3, cloud * (uType == 25 ? 0.35 : 0.55));
    }`,
  13: `if (pat == 13) {
      // --- STORM: brooding ocean of thick rolling storm clouds lit from within
      // by soft glowing lightning pockets (Exegol) — organic, no line webs
      float n = fbm(p * 2.0 + sd);
      float n2 = fbm(p * 4.4 + sd2 + vec3(n * 1.2));
      col = mix(uCol2, uCol0, smoothstep(0.25, 0.7, n));
      col = mix(col, uCol1, smoothstep(0.45, 0.85, n2) * 0.6);
      float cloud = smoothstep(0.55, 0.82, fbm(vec3(p.x * 2.4, p.y * 5.0, p.z * 2.4) + sd + vec3(0.0, 0.0, uTime * 0.015)));
      col = mix(col, uCol1 * 1.3, cloud * 0.35);
      float pocket = smoothstep(0.72, 0.92, fbm(p * 3.4 + sd * 1.9 + vec3(n2 * 1.4)));
      col = mix(col, uCol3, pocket * 0.55);
      em = uCol3 * pocket * (0.25 + uGlow * 0.9);
    }`,
  14: `if (pat == 14) {
      // --- WATERMELON RIND: light green skin with jagged dark-green natural
      // stripes wrapping around the melon (used by the thrown watermelon and
      // its Voronoi rind chunks; cut faces turn red in interiorColor)
      float n = fbm(p * 2.2 + sd);
      float n2 = fbm(p * 5.0 + sd2);
      float lon = atan(p.z, p.x);
      float wobble = sin(p.y * 9.0 + n * 3.0) * 1.5 + n2 * 2.4 + sin(p.y * 21.0 + n2 * 5.0) * 0.5;
      float stripes = sin(lon * 8.0 + wobble);
      float stripe = smoothstep(0.12, 0.62, stripes + (n2 - 0.5) * 0.45);
      vec3 rind = mix(uCol0, mix(uCol0, uCol1, 0.35), smoothstep(0.3, 0.8, n2));
      rind *= 0.9 + 0.18 * n;
      col = mix(rind, uCol1, stripe * 0.92);
      // pale waxy highlights on the light green bands
      col = mix(col, uCol0 * 1.22, smoothstep(0.62, 0.9, n2) * (1.0 - stripe) * 0.35);
      em = col * 0.03;
    }`,
  15: `if (pat == 15) {
      // --- BASKETBALL: pebbled orange leather with black curved seams (used by
      // the Basketball weapon's flying ball, pseudo type 101)
      float n = fbm(p * 5.0 + sd);
      float pebble = fbm(p * 22.0 + sd2);
      vec3 leather = mix(uCol3 * 0.9, uCol0, 0.55 + 0.45 * n);
      leather = mix(leather, uCol2, smoothstep(0.55, 0.9, pebble) * 0.35);
      // seams: equator + meridian great circles + two curved side loops
      float w = 0.034 + 0.012 * (n - 0.5);
      float seam = 0.0;
      seam = max(seam, 1.0 - smoothstep(w * 0.5, w * 1.7, abs(p.y)));
      seam = max(seam, 1.0 - smoothstep(w * 0.5, w * 1.7, abs(p.x)));
      float loopDist = abs(p.z) - (0.48 - 0.16 * p.x * p.x);
      seam = max(seam, 1.0 - smoothstep(w * 0.5, w * 1.7, abs(loopDist) * 0.9));
      col = mix(leather, uCol1, seam * 0.95);
      col += uCol2 * smoothstep(0.72, 0.95, pebble) * 0.12;
      em = col * 0.03;
    }`,
};

const PLANET_SCI_ASSIGN = `
    surf = col;
    emissive = em;
  }
`;

const PLANET_FS_TAIL = `  // Exposed fracture faces show the planet's interior material.
  if (vCut > 0.5) {
    vec3 cutEmit;
    surf = interiorColor(p, sd, uType, cutEmit);
    emissive = cutEmit;
  }

  // Accumulated damage: glowing fissures spread across the surface as the
  // planet loses hit points (uDamage = 1 - hp / maxHp).
  float dmg = clamp(uDamage, 0.0, 1.0);
  if (dmg > 0.001) {
    float ridge = 1.0 - abs(2.0 * fbm(p * 3.1 + sd * 1.9) - 1.0);
    float cracks = smoothstep(0.89 - dmg * 0.13, 0.985, ridge) * (0.3 + 0.7 * dmg);
    surf = mix(surf, vec3(0.05, 0.03, 0.025), cracks * 0.85);
    emissive += vec3(1.0, 0.5, 0.15) * cracks * (0.65 + 0.5 * dmg);
  }

  vec3 N = normalize(vWorldNormal);
  vec3 L = normalize(vec3(0.35, 0.70, 0.55));
  vec3 V = normalize(uCamPos - vWorldPos);
  float ndl = dot(N, L);
  float diff = max(ndl, 0.0);
  float wrap = clamp((ndl + 0.45) / 1.45, 0.0, 1.0);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);

  vec3 col = surf * (0.18 + 0.92 * diff + 0.34 * wrap) + emissive;

  // Power Spray clean wash (uClean 0..1): every stripe/band/spot/pattern gone,
  // leaving a smooth polished planet in its own palette colours + clean gloss.
  float cleanK=clamp(uClean,0.0,1.0);
  if(cleanK>0.001){
    float cg=smoothstep(-0.85,0.85,p.y+0.12*sin(p.x*2.0+sd)+0.06*p.z);
    vec3 clean=mix(uCol0*0.94,uCol1*1.06,cg);
    clean=mix(clean,uCol2,0.10+0.08*smoothstep(0.0,1.0,p.x*0.5+0.5));
    float cspec=pow(max(dot(N,normalize(L+V)),0.0),46.0);
    vec3 cleanCol=clean*(0.20+0.92*diff+0.34*wrap)+vec3(0.86,0.95,1.0)*cspec*0.24+clean*fres*0.30;
    col=mix(col,cleanCol,cleanK);
  }

  // Airbrush purple paint overlay (0 = clean, 1 = fully painted): blotchy
  // glossy purple coats more and more of the surface as uPaint rises.
  if (uPaint > 0.001) {
    float pn = fbm(p * 4.5 + sd * 1.7 + vec3(uTime * 0.015));
    float pn2 = fbm(p * 9.5 + sd * 2.3);
    float pth = 1.02 - uPaint * 1.0;
    float pcover = smoothstep(pth, pth + 0.16, pn + pn2 * 0.25);
    vec3 paint = mix(vec3(0.42, 0.08, 0.74), vec3(0.8, 0.3, 1.0), pn2);
    paint *= 0.34 + 0.78 * (0.18 + 0.92 * diff + 0.34 * wrap);
    col = mix(col, paint, pcover * 0.94);
  }

  if (uType == 2) col += vec3(0.25, 0.5, 0.7) * fres * 0.8;
  else if (uType == 1 || uType == 4 || uType == 7) col += surf * fres * 0.45;
  else if (uType >= 8 && uPattern == 8) col += vec3(0.3, 0.55, 0.85) * fres * 0.7;
  else if (uType >= 8 && uPattern == 6) col += vec3(0.55, 0.72, 0.88) * fres * 0.35;
  else if (uType >= 8 && uPattern == 10) col += surf * fres * 0.45;
  else col += surf * fres * 0.18;

  // targeting highlight: pulsing cyan rim
  col += vec3(0.35, 0.85, 1.0) * fres * uHighlight * (0.9 + 0.35 * sin(uTime * 8.0));
  col += vec3(0.25, 0.7, 1.0) * uHighlight * 0.08;

  // brief impact flash when a shot lands without destroying the planet
  col += vec3(1.0, 0.93, 0.82) * uHit * 0.4;

  outColor = vec4(col, 1.0);
}`;

// Legacy planet shader (types 0..7, dedicated hand-written looks).
export const PLANET_FS =
  PLANET_FS_HEAD + PLANET_INTERIOR_LEGACY + PLANET_FS_SETUP + PLANET_SURFACE_LEGACY + PLANET_FS_TAIL;

// Data-driven sci-fi pattern families (types 8..31) grouped into programs.
// pattern 1 dunes, 2 ice, 3 molten, 4 meadow, 5 savannah, 6 alpine, 7 bio,
// 8 ocean, 9 swamp, 10 gas bands, 11 rocky, 12 forest, 13 storm,
// 14 watermelon rind (Watermelon weapon + its debris chunks, not a planet),
// 15 basketball leather (Basketball weapon ball, pseudo type 101).
export const PLANET_SCI_GROUPS = [
  { key: 'scifi-desert-ice', patterns: [1, 2, 3, 4] },
  { key: 'scifi-machine-life', patterns: [5, 6, 7] },
  { key: 'scifi-ocean-gas', patterns: [8, 9, 10] },
  { key: 'scifi-rock-forest-storm', patterns: [11, 12, 13, 14, 15] },
];

function buildSciFiFs(patterns) {
  const chain = patterns.map((p, i) => (i === 0 ? '' : ' else ') + PLANET_SCI_BRANCHES[p]).join('');
  return (
    PLANET_FS_HEAD + PLANET_INTERIOR_SCI + PLANET_FS_SETUP +
    PLANET_SCI_PREFIX + chain + PLANET_SCI_ASSIGN +
    PLANET_FS_TAIL
  );
}

// All planet shader programs: index 0 = legacy types 0..7, indices 1..4 =
// the sci-fi pattern groups in PLANET_SCI_GROUPS order.
export const PLANET_PROGRAMS = [
  { key: 'legacy', patterns: [], source: PLANET_FS },
  ...PLANET_SCI_GROUPS.map((g) => ({ key: g.key, patterns: g.patterns, source: buildSciFiFs(g.patterns) })),
];

// Which planet shader program renders a given planet type / pattern family.
export function planetProgramIndex(type, pattern) {
  if (type < 8 || !pattern) return 0;
  for (let i = 0; i < PLANET_SCI_GROUPS.length; i++) {
    if (PLANET_SCI_GROUPS[i].patterns.indexOf(pattern) >= 0) return i + 1;
  }
  return 0;
}

// ----------------------------------------------------------------- rings ---
export const RING_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec2 vUv;
out vec3 vWorldPos;
out vec3 vWorldNormal;

void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  vUv = aUv;
  gl_Position = uViewProj * wp;
}`;

export const RING_FS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vWorldPos;
in vec3 vWorldNormal;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uSeed;
uniform float uHighlight;

out vec4 outColor;

float h1(float n) {
  return fract(sin(n * 127.1 + uSeed * 17.0) * 43758.5453);
}
float n1(float x) {
  float i = floor(x);
  float f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(h1(i), h1(i + 1.0), f);
}

void main() {
  float r = vUv.x;
  float a = vUv.y;

  float bands = n1(r * 18.0) * 0.6 + n1(r * 47.0 + 5.0) * 0.4;
  vec3 base = mix(vec3(0.85, 0.72, 0.52), vec3(0.98, 0.93, 0.82), bands);
  base = mix(base, vec3(0.70, 0.55, 0.42), n1(r * 9.0 + 2.0) * 0.5);

  // gaps (Cassini-style divisions)
  float gap1 = smoothstep(0.012, 0.03, abs(r - 0.62));
  float gap2 = smoothstep(0.006, 0.018, abs(r - 0.30));
  float alpha = (0.55 + 0.35 * bands) * gap1 * gap2;
  alpha *= smoothstep(0.0, 0.06, r) * (1.0 - smoothstep(0.86, 1.0, r));

  vec3 col = base * (0.82 + 0.22 * sin(a * 6.28318 * 3.0 + uSeed * 10.0));
  col += vec3(0.35, 0.85, 1.0) * uHighlight * 0.35;

  // premultiplied alpha output
  outColor = vec4(col * alpha, alpha);
}`;

// -------------------------------------------------------------- kitty planet
// Kitty makeover material: a vivid mirror-metallic car-paint sphere (coloured
// basecoat, tinted softbox environment reflection, clearcoat mirror reflection
// from the equirectangular studio env map, metallic flakes and fresnel rim)
// wrapped in a repeating pattern of glossy anime cat heads (cream fur, ink
// outline, triangle ears with pink inner ears, big sparkling anime eyes, pink
// nose, "w" mouth, blush cheeks and whiskers) anchored to the planet's object
// space so they spin with the planet.
export const KITTY_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;

void main() {
  vObjPos = aPosition;
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  gl_Position = uViewProj * wp;
}`;

export const KITTY_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;

uniform vec3 uCamPos;
uniform vec3 uColor;
uniform float uTime;
uniform float uKittySeed;
uniform float uHit;
uniform float uHighlight;
uniform sampler2D uEnvMap;

out vec4 outColor;

const float PI = 3.14159265;

vec2 dirToEquirect(vec3 d) {
  d = normalize(d);
  float u = atan(d.z, d.x) / (2.0 * PI) + 0.5;
  float v = asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5;
  return vec2(u, v);
}

float hash31(vec3 p) {
  p = fract(p * 1031.0);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float sdTriangle(vec2 p, vec2 p0, vec2 p1, vec2 p2) {
  vec2 e0 = p1 - p0, e1 = p2 - p1, e2 = p0 - p2;
  vec2 v0 = p - p0, v1 = p - p1, v2 = p - p2;
  vec2 pq0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);
  vec2 pq1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);
  vec2 pq2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(pq0, pq0), s * (v0.x * e0.y - v0.y * e0.x)),
                   vec2(dot(pq1, pq1), s * (v1.x * e1.y - v1.y * e1.x))),
                   vec2(dot(pq2, pq2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 R = reflect(-V, N);
  float ndv = max(dot(N, V), 0.0);
  float fres = pow(1.0 - ndv, 3.0);

  // ---- mirror-metallic car-paint base with environment mapping ----
  vec3 envSoft = textureLod(uEnvMap, dirToEquirect(R), 1.7).rgb;
  vec3 envSharp = textureLod(uEnvMap, dirToEquirect(R), 0.0).rgb;
  vec3 L = normalize(vec3(0.35, 0.85, 0.45));
  vec3 H = normalize(L + V);
  float diff = max(dot(N, L), 0.0);
  float spec = pow(max(dot(N, H), 0.0), 96.0);
  float flake = hash31(floor(vObjPos * 95.0 + uKittySeed * 13.0));

  vec3 metal = uColor * (0.22 + 0.62 * diff);
  metal += uColor * envSoft * (0.85 + 0.4 * fres);
  metal = mix(metal, envSoft, 0.2 + 0.45 * fres);
  metal += envSharp * (0.22 + 0.6 * fres);
  metal += vec3(1.0, 0.96, 0.92) * spec * 0.95;
  metal += uColor * pow(flake, 7.0) * 0.55 * (0.4 + fres);
  metal += uColor * fres * (0.3 + 0.2 * sin(uTime * 3.0 + uKittySeed));

  // ---- repeating anime cat heads in object space (3x fewer / 3x larger tiles) ----
  // Original tiling was vec2(4.0, 2.0); dividing both frequencies by 3
  // (KITTY_TILE_REDUCTION) makes every cat head three times bigger.
  vec3 n0 = normalize(vObjPos);
  float lon = atan(n0.z, n0.x);
  float lat = asin(clamp(n0.y, -1.0, 1.0));
  vec2 cuv = vec2(lon / PI, lat / PI + 0.5); // isotropic angular scale: x[-1,1], y[0,1]
  vec2 g = cuv * vec2(4.0 / 3.0, 2.0 / 3.0);
  vec2 id = floor(g);
  vec2 q = fract(g) - 0.5;
  float rnd = hash31(vec3(id, uKittySeed));
  float rnd2 = hash31(vec3(id.yx + 7.3, uKittySeed + 3.1));
  if (rnd > 0.5) q.x = -q.x; // mirror every other cat for variety
  float tilt = (rnd - 0.5) * 0.24;
  float ct = cos(tilt), st = sin(tilt);
  q = mat2(ct, -st, st, ct) * q;
  q *= 1.0 + (rnd2 - 0.5) * 0.08;
  vec2 m = vec2(abs(q.x), q.y); // left/right mirror

  float dHead = length((q - vec2(0.0, -0.03)) * vec2(1.0, 0.92)) - 0.29;
  float dEar = sdTriangle(m, vec2(0.33, 0.05), vec2(0.07, 0.16), vec2(0.27, 0.37));
  float dInner = sdTriangle(m, vec2(0.285, 0.11), vec2(0.145, 0.175), vec2(0.26, 0.3));
  float dFace = min(dHead, dEar);
  float aa = fwidth(dFace) * 1.1 + 0.0035;

  vec3 ink = vec3(0.07, 0.04, 0.12);
  vec3 fur = mix(vec3(1.0, 0.97, 0.93), vec3(1.0, 0.87, 0.91), rnd2 * 0.5);
  if (rnd2 > 0.82) fur = vec3(0.82, 0.93, 1.0); // occasional pale-blue kitty
  vec3 earPink = vec3(1.0, 0.46, 0.66);

  float catCover = 1.0 - smoothstep(-aa, aa, dFace - 0.026); // inflated ink silhouette
  float furFill = 1.0 - smoothstep(-aa, aa, dFace - 0.002);
  float innerEar = 1.0 - smoothstep(-aa, aa, dInner);
  float stripe = (1.0 - smoothstep(0.018, 0.04, abs(q.x)))
    * smoothstep(-0.03, 0.04, q.y) * (1.0 - smoothstep(0.14, 0.22, q.y)) * furFill;

  vec3 catCol = ink;
  catCol = mix(catCol, fur, furFill);
  catCol = mix(catCol, earPink, innerEar * 0.95 * furFill);
  catCol = mix(catCol, mix(uColor, vec3(1.0), 0.35), stripe * 0.8);

  // blush cheeks
  float dBlush = length((m - vec2(0.205, -0.12)) * vec2(1.0, 1.55)) - 0.052;
  catCol = mix(catCol, vec3(1.0, 0.48, 0.62), (1.0 - smoothstep(-aa, aa, dBlush)) * 0.6 * furFill);

  // big glossy anime eyes (ink rim, coloured iris, pupil, two white sparkles)
  vec2 e = m - vec2(0.125, -0.025);
  float dEye = length(e * vec2(1.0, 0.82)) - 0.087;
  float eyeMask = (1.0 - smoothstep(-aa, aa, dEye)) * furFill;
  catCol = mix(catCol, vec3(0.05, 0.03, 0.09), eyeMask);
  vec3 irisCol = mix(vec3(0.1, 0.58, 0.98), vec3(0.96, 0.32, 0.78), rnd2);
  irisCol = mix(irisCol, vec3(1.0, 0.78, 0.2), step(0.66, rnd2));
  vec2 ep = e - vec2(0.0, -0.014);
  float dIris = length(ep * vec2(1.0, 0.85)) - 0.064;
  catCol = mix(catCol, irisCol, (1.0 - smoothstep(-aa, aa, dIris)) * 0.96 * eyeMask);
  float dPupil = length(ep * vec2(1.0, 1.4)) - 0.032;
  catCol = mix(catCol, vec3(0.04, 0.02, 0.08), (1.0 - smoothstep(-aa, aa, dPupil)) * 0.95 * eyeMask);
  float dHi1 = length(e - vec2(-0.026, 0.036));
  float dHi2 = length(e - vec2(0.028, -0.032));
  float highlights = max(1.0 - smoothstep(0.0, 0.03, dHi1), 1.0 - smoothstep(0.0, 0.016, dHi2));
  catCol = mix(catCol, vec3(1.0), highlights * eyeMask);

  // pink nose
  float dNose = length((q - vec2(0.0, -0.088)) * vec2(0.72, 1.35)) - 0.022;
  catCol = mix(catCol, vec3(0.98, 0.3, 0.48), (1.0 - smoothstep(-aa, aa, dNose)) * 0.95 * furFill);

  // little "w" cat mouth: two mirrored lower semicircle arcs
  vec2 mq = vec2(m.x - 0.028, q.y + 0.128);
  float mouthArc = abs(length(mq) - 0.028) - 0.007;
  float mouthMask = (1.0 - smoothstep(-aa * 0.7, aa * 0.7, mouthArc))
    * step(q.y, -0.127) * step(m.x, 0.062) * furFill;
  catCol = mix(catCol, ink, mouthMask * 0.92);

  // whiskers (extend slightly past the cheeks into the cell margin)
  float wY1 = q.y + 0.015 + (m.x - 0.31) * 0.22;
  float wY2 = q.y + 0.08 + (m.x - 0.31) * 0.06;
  float whiskD = min(abs(wY1), abs(wY2)) - 0.0065;
  float whiskMask = (1.0 - smoothstep(-aa * 0.7, aa * 0.7, whiskD))
    * step(0.295, m.x) * step(m.x, 0.455);
  catCol = mix(catCol, ink, whiskMask * 0.88);

  float coverage = clamp(max(catCover, whiskMask), 0.0, 1.0);
  vec3 col = mix(metal, catCol, coverage);
  // glossy clearcoat varnish over the decals + hit flash / aim highlight
  col += envSharp * (0.1 + 0.18 * fres) * coverage;
  col += vec3(1.0) * spec * 0.35 * coverage;
  col = mix(col, vec3(1.0, 0.96, 0.98), clamp(uHit, 0.0, 1.0) * 0.5);
  col += vec3(1.0, 0.95, 0.85) * clamp(uHighlight, 0.0, 1.0) * fres * 0.45;
  outColor = vec4(col, 1.0);
}`;

// ------------------------------------------------------------- autumn leaf
// Procedural maple-like autumn leaf for the Wind weapon: a five-lobed SDF
// silhouette with a tapered stem, darker radial veins and warm per-leaf
// autumn colours, output with premultiplied alpha.
export const LEAF_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec4 aColor;

uniform mat4 uViewProj;

out vec2 vUv;
out vec4 vColor;

void main() {
  vUv = aUv;
  vColor = aColor;
  gl_Position = uViewProj * vec4(aPosition, 1.0);
}`;

export const LEAF_FS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec4 vColor;

out vec4 outColor;

const float PI = 3.14159265;

// Five-lobed maple-like leaf half-width in polar coordinates (ang = 0 is up,
// ±PI is the stem end, which is cut shorter).
float leafRadius(float ang) {
  float lobes = 0.5 + 0.17 * cos(ang * 5.0) + 0.04 * cos(ang * 10.0);
  float bottomCut = mix(0.45, 1.0, 1.0 - smoothstep(1.2, 2.9, abs(ang)));
  return lobes * bottomCut;
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  vec2 s = vec2(p.x * 1.35, p.y * 0.95);
  float r = length(s);
  if (r > 1.0) discard;
  float ang = atan(s.x, s.y);
  float R = leafRadius(ang);
  float edge = fwidth(r) * 1.2 + 0.012;
  float fill = 1.0 - smoothstep(R - edge, R + edge, r);

  // curved stem reaching below the leaf
  float sx = p.x + 0.055 * sin((p.y + 0.9) * 2.6);
  float stemMask = (1.0 - smoothstep(0.018, 0.034, abs(sx)))
    * smoothstep(-0.93, -0.88, p.y) * (1.0 - smoothstep(-0.12, -0.04, p.y));
  float mask = max(fill, stemMask * (1.0 - fill));
  if (mask < 0.02) discard;

  // radial veins along the five lobes + darker central midrib
  float lobeAlign = pow(max(cos(ang * 5.0), 0.0), 18.0);
  float midrib = pow(max(cos(ang), 0.0), 22.0);
  float vein = max(midrib, lobeAlign * 0.72) * smoothstep(0.07, 0.18, r) * (1.0 - smoothstep(R * 0.84, R, r));

  vec3 base = vColor.rgb;
  vec3 col = base * (0.88 + 0.3 * (1.0 - clamp(r / max(R, 0.01), 0.0, 1.0)));
  col = mix(col, base * 0.55, vein * 0.62);
  col += vec3(1.0, 0.85, 0.35) * pow(max(cos(ang), 0.0), 8.0) * (1.0 - smoothstep(0.0, R, r)) * 0.14;
  col = mix(col, base * 0.55, stemMask * (1.0 - fill));
  float a = mask * vColor.a;
  if (a < 0.008) discard;
  outColor = vec4(col * a, a); // premultiplied alpha
}`;

// ------------------------------------------------------------------- rift
// Black-and-purple dimensional tear (inspired by the purple rifts of Ratchet &
// Clank: Rift Apart): a jagged, vertically stretched rip in space with a
// pitch-black swirling void interior, dark violet nebula wisps and star glints,
// an electric violet/magenta/white-hot glowing rim, racing crackles, thin side
// cracks and a soft purple outer halo. uOpen animates the tear ripping open and
// sealing shut (0 = closed, 1 = fully open). Drawn premultiplied on a
// camera-facing quad positioned by uCenter / uRight / uUp / uSize.
export const RIFT_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPosition; // quad corner (-1..1)
layout(location = 1) in vec2 aUv;

uniform mat4 uViewProj;
uniform vec3 uCenter;
uniform vec3 uRight;
uniform vec3 uUp;
uniform float uSize;

out vec2 vUv;

void main() {
  vec3 wp = uCenter + uRight * (aPosition.x * uSize) + uUp * (aPosition.y * uSize);
  vUv = aUv;
  gl_Position = uViewProj * vec4(wp, 1.0);
}`;

export const RIFT_FS = `#version 300 es
precision highp float;

in vec2 vUv;

uniform float uTime;
uniform float uOpen;
uniform float uSeed;

out vec4 outColor;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i);
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

float fbm(vec3 p) {
  return 0.55 * noise3(p) + 0.3 * noise3(p * 2.03 + 7.1) + 0.15 * noise3(p * 4.1 + 3.7);
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float t = uTime;
  float open = clamp(uOpen, 0.0, 1.0);
  float openVis = smoothstep(0.0, 0.12, open);
  float yScale = 0.9 * (0.2 + 0.8 * open);
  float y = p.y / yScale;
  float env = max(0.0, 1.0 - abs(y));

  // jagged ripped boundary: narrow pointed tips, wide middle, noisy torn edges
  float n1 = fbm(vec3(p.y * 3.6 + uSeed * 2.3, uSeed * 5.1, t * 0.28)) - 0.5;
  float n2 = noise3(vec3(p.y * 9.0, uSeed * 3.7 + t * 0.55, 1.7)) - 0.5;
  float baseW = 0.30 * pow(env, 0.72);
  float jag = (n1 * 1.15 + n2 * 0.45) * smoothstep(0.0, 0.42, env);
  float w = max(0.0, (baseW + jag * 0.42) * (0.25 + 0.75 * open));
  float dHoriz = abs(p.x) - w;
  float dVert = abs(p.y) - yScale;
  float dTear = max(dHoriz, dVert); // negative inside the rip
  float inside = 1.0 - smoothstep(-0.015, 0.015, dTear);

  // thin secondary crack peeling away from the right edge of the tear
  float crack1 = pow(max(0.0, 1.0 - abs(p.y - 0.35 - 0.25 * n1) * 7.0), 6.0)
    * smoothstep(0.02, 0.2, p.x - w) * (1.0 - smoothstep(0.16, 0.34, p.x - w))
    * step(0.0, p.x) * step(0.12, env);

  // outer purple aura + bright jagged rim + racing electric crackles
  float dOut = max(dTear, 0.0);
  float halo = exp(-dOut * 13.0) * (0.55 + 0.45 * openVis);
  float rimNoise = 0.75 + 0.25 * sin(p.y * 19.0 + t * 6.5 + uSeed * 3.0 + n1 * 6.0);
  float rimBand = exp(-abs(dTear + 0.012) * 36.0) * rimNoise;
  float arcPos = sin(p.y * 23.0 + t * 9.0 + uSeed * 4.0) * 0.026;
  float arcMask = exp(-abs(dTear + arcPos) * 30.0);
  float arcNoise = smoothstep(0.35, 0.85, noise3(vec3(p.y * 6.0 + uSeed, floor(t * 11.0) * 0.37, uSeed * 2.0)));
  float arc = arcMask * arcNoise * (0.55 + 0.45 * sin(p.y * 37.0 - t * 13.0 + uSeed));

  // pitch-black void with slow dark purple nebula wisps and a few star glints
  vec2 vp = p / vec2(max(w, 0.04), yScale);
  float swirl = fbm(vec3(vp * 1.8, t * 0.16 + uSeed));
  float swirl2 = fbm(vec3(vp * 3.7 + 4.0, -t * 0.22 + uSeed * 1.9));
  float wisp = smoothstep(0.48, 0.8, swirl * 0.62 + swirl2 * 0.38);
  vec3 voidCol = mix(vec3(0.004, 0.0, 0.012), vec3(0.1, 0.012, 0.2), wisp * 0.5);
  float star = pow(noise3(vec3(floor(vp * 26.0), floor(t * 1.4) + uSeed)), 14.0);
  voidCol += vec3(0.72, 0.5, 1.0) * star * 0.85 * smoothstep(0.85, 0.2, length(p * vec2(0.95, 1.05)));

  // rim colours: electric violet -> magenta -> white-hot line
  vec3 violet = vec3(0.5, 0.14, 1.0);
  vec3 magenta = vec3(0.95, 0.3, 1.0);
  vec3 hot = vec3(0.97, 0.85, 1.0);
  vec3 rimCol = mix(violet, magenta, 0.5 + 0.5 * sin(p.y * 10.0 - t * 4.5 + uSeed * 5.0));
  rimCol = mix(rimCol, hot, clamp(rimBand * 0.9 + arc * 0.8, 0.0, 1.0));

  float glowMix = clamp(rimBand * 0.95 + arc * 1.0 + halo * 0.35 + crack1 * 0.7, 0.0, 1.0);
  float edgeGlow = clamp(rimBand * 0.85 + arc * 1.1 + crack1 * 0.75 + halo * 0.55, 0.0, 1.0) * openVis;
  vec3 col = mix(voidCol, rimCol, glowMix);
  float alpha = clamp(inside * openVis + edgeGlow * (1.0 - inside), 0.0, 1.0);
  alpha *= smoothstep(0.0, 0.08, open);
  if (alpha < 0.006) discard;
  outColor = vec4(col * alpha, alpha); // premultiplied alpha
}`;

// ------------------------------------------------------------------- spin
// Hypnotic spinning vortex billboard for the Spin weapon: a fast-rotating
// spiral whirl in mint-jade / cyan / white with a hot core, curved speed
// streaks and a bright ring. uAngle rotates the whole vortex (radians);
// uSquash flattens the billboard vertically so it reads like a spinning top
// and follows the target as it flattens into a disc; uAlpha fades it in/out.
// Premultiplied alpha on a camera-facing quad positioned by uCenter/uRight/uUp.
export const SPIN_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPosition; // quad corner (-1..1)
layout(location = 1) in vec2 aUv;

uniform mat4 uViewProj;
uniform vec3 uCenter;
uniform vec3 uRight;
uniform vec3 uUp;
uniform float uSize;
uniform float uSquash;

out vec2 vUv;

void main() {
  vec3 wp = uCenter + uRight * (aPosition.x * uSize) + uUp * (aPosition.y * uSize * uSquash);
  vUv = aUv;
  gl_Position = uViewProj * vec4(wp, 1.0);
}`;

export const SPIN_FS = `#version 300 es
precision highp float;

in vec2 vUv;

uniform float uTime;
uniform float uAngle;
uniform float uAlpha;
uniform float uSeed;
uniform vec3 uColor;

out vec4 outColor;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float ang = atan(p.y, p.x);
  float t = uTime;

  // spiral arms wrapping out from the centre and whipping around with uAngle
  float swirl = ang * 2.0 + r * 7.0 - uAngle + uSeed;
  float arms = 0.5 + 0.5 * sin(swirl * 1.5);
  float arms2 = 0.5 + 0.5 * sin(ang * 3.0 - r * 11.0 - uAngle * 1.7 + uSeed * 2.0);
  float spiral = pow(arms, 3.0) * smoothstep(0.08, 0.45, r) * (1.0 - smoothstep(0.7, 1.0, r));
  spiral += pow(arms2, 5.0) * 0.55 * smoothstep(0.2, 0.5, r) * (1.0 - smoothstep(0.75, 1.0, r));

  // radial speed streaks whipping around the rim
  float streakPhase = ang * 9.0 + uAngle * 2.0 + r * 3.0;
  float streaks = pow(0.5 + 0.5 * sin(streakPhase), 12.0)
    * smoothstep(0.25, 0.55, r) * (1.0 - smoothstep(0.8, 1.0, r));

  // bright central core, a breathing ring and a soft outer glow
  float core = exp(-r * r * 22.0);
  float ringR = 0.46 + 0.05 * sin(uAngle * 0.7 + uSeed);
  float ring = exp(-pow((r - ringR) * 9.0, 2.0)) * 0.55;
  float glow = exp(-r * 3.2) * 0.45;

  float edge = 1.0 - smoothstep(0.78, 1.0, r);
  float flicker = 0.92 + 0.08 * sin(t * 18.0 + uSeed);
  vec3 hot = vec3(1.0, 1.0, 1.0);
  vec3 col = uColor * (spiral * 1.15 + ring * 0.9 + glow)
    + mix(uColor, hot, 0.65) * (core * 1.4 + streaks * 0.8)
    + hot * core * 0.35;
  float alpha = clamp((spiral * 0.85 + streaks * 0.8 + core * 1.0 + ring * 0.35 + glow * 0.5) * edge * flicker * uAlpha, 0.0, 1.0);
  if (alpha < 0.006) discard;
  outColor = vec4(col * alpha, alpha); // premultiplied alpha
}`;

// -------------------------------------------------------------- ascension
// Light beams from the sky for the Ascension weapon: soft-edged vertical
// pillars with a white-hot core, wide lavender glow, drifting volumetric
// streaks, sparkling dust motes falling through the beam and a bright landing
// flare where the beam touches the planet. Geometry is a camera-facing ribbon
// (pos3 + uv2 + color4, same layout as the weather quads); vUv.y = 0 at the
// planet and 1 at the top of the beam above the ceiling. Premultiplied alpha.
export const ASCENSION_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec4 aColor;

uniform mat4 uViewProj;

out vec2 vUv;
out vec4 vColor;

void main() {
  vUv = aUv;
  vColor = aColor;
  gl_Position = uViewProj * vec4(aPosition, 1.0);
}`;

export const ASCENSION_FS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec4 vColor;

uniform float uTime;
uniform float uSeed;

out vec4 outColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  float x = vUv.x * 2.0 - 1.0; // -1..1 across the beam
  float y = vUv.y;             // 0 = planet end, 1 = top above the ceiling
  float t = uTime;

  // column profile: bright narrow core + wide soft glow
  float core = exp(-x * x * 34.0);
  float glow = exp(-x * x * 4.5);

  // drifting volumetric streaks and shimmer down the pillar
  float streak = 0.72 + 0.28 * sin(x * 17.0 + y * 5.0 - t * 2.6 + uSeed) * sin(x * 7.0 - y * 11.0 + t * 1.7 + uSeed * 2.0);

  // vertical fade: strongest near the planet, dissolving into the sky at the top
  float along = (1.0 - smoothstep(0.55, 1.0, y)) * (0.35 + 0.65 * smoothstep(0.0, 0.1, y));

  // bright landing flare where the beam touches the planet
  float flare = exp(-y * 18.0) * exp(-x * x * 9.0) * 1.1;

  // sparkling dust motes drifting down inside the beam (soft round glints)
  vec2 mp = vec2(x * 5.5 + uSeed * 0.7, y * 10.0 - t * 1.3 + uSeed * 0.3);
  vec2 mf = fract(mp) - 0.5;
  float mh = hash21(floor(mp));
  float motes = smoothstep(0.9, 1.0, mh) * smoothstep(0.3, 0.03, length(mf)) * glow * 1.3;

  float a = clamp((core * 0.85 + glow * 0.32) * streak * along + flare + motes, 0.0, 1.0) * vColor.a;
  if (a < 0.006) discard;
  vec3 col = mix(vColor.rgb, vec3(1.0), clamp(core * 0.75 + flare * 0.6 + motes, 0.0, 1.0));
  outColor = vec4(col * a, a); // premultiplied alpha
}`;

// ----------------------------------------------------------------- sakura
// Big procedural cherry blossom tree (Sakura weapon): a vertex-coloured mesh
// with a per-vertex blossom flag (0 = bark, 1 = blossoms). Blossom vertices
// sway gently in the breeze in the vertex shader; the fragment shader shades
// bark as matte streaked wood and blossoms as soft, wrapped-light fluffy pink
// clusters with sunlit flecks. Drawn with SRC_ALPHA blending so uAlpha can
// fade the tree out at the end of its lifetime.
export const SAKURA_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aBlossom;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform float uTime;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vColor;
out vec3 vObjPos;
out float vBlossom;

void main() {
  vec3 pos = aPosition;
  // gentle breeze sway of the blossom crown (stronger higher up)
  if (aBlossom > 0.5) {
    float h = clamp(pos.y / 2.3, 0.0, 1.0);
    pos.x += sin(uTime * 1.3 + pos.z * 2.1 + pos.y * 1.7) * 0.022 * h;
    pos.z += cos(uTime * 1.1 + pos.x * 1.9 + pos.y * 1.3) * 0.018 * h;
  }
  vec4 wp = uModel * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  vColor = aColor;
  vObjPos = pos;
  vBlossom = aBlossom;
  gl_Position = uViewProj * wp;
}`;

export const SAKURA_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vColor;
in vec3 vObjPos;
in float vBlossom;

uniform float uAlpha;
uniform float uTime;

out vec4 outColor;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 L = normalize(vec3(0.35, 0.85, 0.4));
  float ndl = dot(N, L);
  vec3 col = vColor;
  if (vBlossom > 0.5) {
    // soft fluffy blossoms: wrapped diffuse + warm pink backlight + fine
    // blossom flecks scattered through the crown
    float light = 0.58 + 0.42 * clamp(ndl * 0.6 + 0.5, 0.0, 1.0);
    col *= light;
    float fleck = fract(sin(dot(floor(vObjPos * 95.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    col += vec3(0.1, 0.04, 0.07) * smoothstep(0.72, 0.97, fleck);
    col += vec3(0.16, 0.07, 0.1) * (0.2 + 0.16 * sin(uTime * 1.6 + vObjPos.x * 3.0 + vObjPos.z * 2.4));
    // soft rim lift for a fluffy, backlit look
    float rim = pow(1.0 - abs(N.y), 2.0);
    col += vec3(0.12, 0.06, 0.09) * rim;
    col = mix(col, vec3(1.0, 0.87, 0.93), 0.08);
  } else {
    // matte bark with subtle vertical streaks and a soft upward light wrap
    float light = 0.34 + 0.66 * max(ndl, 0.0);
    float streak = 0.86 + 0.14 * sin(vObjPos.y * 46.0 + sin(vObjPos.x * 30.0 + vObjPos.z * 27.0) * 1.5);
    col *= light * streak;
  }
  col = col / (1.0 + col * 0.12);
  outColor = vec4(col, clamp(uAlpha, 0.0, 1.0));
}`;

// Sakura falling petals: camera-facing billboard quads (pos3 + uv2 + color4 in
// the shared WEATHER_FLOATS layout) with a notched cherry-petal silhouette,
// pale-to-pink gradient, radiating veins, a central crease and a soft gloss.
// Premultiplied alpha so petals blend over AR passthrough and the desktop view.
export const SAKURA_PETAL_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec4 aColor;

uniform mat4 uViewProj;

out vec2 vUv;
out vec4 vColor;

void main() {
  vUv = aUv;
  vColor = aColor;
  gl_Position = uViewProj * vec4(aPosition, 1.0);
}`;

export const SAKURA_PETAL_FS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec4 vColor;

out vec4 outColor;

void main() {
  // petal coordinates: x in [-1, 1], y in [-1 (base) .. 1 (notched tip)]
  vec2 p = vUv * 2.0 - 1.0;
  // width profile: narrow base, widest ~55% up, rounded top
  float w = 0.6 * sqrt(max(0.0, 1.0 - p.y * p.y)) * (0.55 + 0.45 * smoothstep(-1.0, 0.45, p.y));
  float d = abs(p.x) - w;
  // rounded notch cut into the tip (heart-like cherry petal)
  float notch = 0.34 - length(vec2(p.x * 0.9, p.y - 1.02));
  d = max(d, notch);
  float aa = 0.06;
  float shape = 1.0 - smoothstep(-aa, aa, d);
  if (shape < 0.02) discard;

  // pale base → rich pink body, with deeper veins fanning out from the base
  vec3 deepC = vColor.rgb * vec3(0.84, 0.66, 0.76);
  vec3 lightC = mix(vColor.rgb, vec3(1.0, 0.95, 0.97), 0.42);
  float grad = smoothstep(-0.9, 0.85, p.y);
  vec3 col = mix(deepC, lightC, grad * 0.82 + 0.14);
  float crease = exp(-abs(p.x) * 16.0) * 0.55;
  float fan = abs(sin(atan(p.x, p.y + 1.2) * 5.0));
  float veins = smoothstep(0.955, 1.0, 1.0 - fan) * smoothstep(-0.75, 0.55, p.y) * 0.28;
  col = mix(col, deepC * 0.85, clamp(crease + veins, 0.0, 1.0));
  // soft gloss on the upper half
  col += vec3(0.09, 0.07, 0.08) * smoothstep(0.15, 0.75, p.y) * max(0.0, 1.0 - abs(p.x) / max(w, 0.06));

  float a = shape * vColor.a;
  if (a < 0.006) discard;
  outColor = vec4(col * a, a); // premultiplied alpha
}`;

// ------------------------------------------------------------------ disco
// Disco ball planet (Disco weapon makeover). The sphere's object space is cut
// into staggered latitude rings of flat mirror tiles (ROWS x COLS, like a real
// mirror ball covered in little square facets). Every tile has its own centre
// direction with a small random facet tilt; the view ray is reflected about
// that flat facet normal and sampled from the equirectangular studio
// environment map (uEnvMap) — FAKE environment-map reflections only, never a
// render of the actual scene. Coloured spotlight glints run around the ball,
// bright tiles twinkle with white-hot star flares, tile bevels catch a prism
// rim and dark grout separates the facets. uHit / uHighlight keep the normal
// hit flash and aim highlight working.
export const DISCO_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;

void main() {
  vObjPos = aPosition;
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  gl_Position = uViewProj * wp;
}`;

export const DISCO_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;

uniform mat4 uModel;
uniform vec3 uCamPos;
uniform vec3 uColor;
uniform float uTime;
uniform float uDiscoSeed;
uniform float uHit;
uniform float uHighlight;
uniform sampler2D uEnvMap;

out vec4 outColor;

const float PI = 3.14159265;
const float TAU = 6.2831853;
const float ROWS = 11.0;
const float COLS = 20.0;

vec2 dirToEquirect(vec3 d) {
  d = normalize(d);
  float u = atan(d.z, d.x) / TAU + 0.5;
  float v = asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5;
  return vec2(u, v);
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  float ndv = max(dot(N, V), 0.0);

  // ---- object-space mirror-tile grid: staggered rings of flat facets ----
  vec3 n0 = normalize(vObjPos);
  float lat = asin(clamp(n0.y, -1.0, 1.0)); // -PI/2 (south) .. PI/2 (north)
  float lon = atan(n0.z, n0.x);             // -PI .. PI
  float v = lat / PI + 0.5;                 // 0 .. 1
  float rowF = v * ROWS;
  float row = floor(rowF);
  float fv = fract(rowF);
  float u = lon / TAU + 0.5;                // 0 .. 1
  float colF = u * COLS + mod(row, 2.0) * 0.5; // stagger every other ring
  float tcol = floor(colF);
  float fu = fract(colF);

  // tile-local coords in [-0.5, 0.5], dark grout between tiles, bevel rim
  vec2 tc = vec2(fu - 0.5, fv - 0.5);
  float edge = min(min(fu, 1.0 - fu), min(fv, 1.0 - fv));
  float seam = smoothstep(0.035, 0.1, edge); // 0 in the grout, 1 on the mirror
  float bevel = 1.0 - smoothstep(0.05, 0.3, edge);

  // tile ids + stable per-tile random values
  vec2 tileId = vec2(tcol, row);
  float r1 = hash21(tileId + uDiscoSeed * 3.17);
  float r2 = hash21(tileId + vec2(7.3, 2.1) + uDiscoSeed * 1.31);
  float r3 = hash21(tileId + vec2(1.7, 9.4) + uDiscoSeed * 2.03);

  // centre direction of this tile on the sphere (object space) + a small
  // random facet tilt so every mirror catches the light differently
  float tileLat = ((row + 0.5) / ROWS - 0.5) * PI;
  float tileLon = ((tcol - mod(row, 2.0) * 0.5 + 0.5) / COLS - 0.5) * TAU;
  float cl = cos(tileLat);
  vec3 tileN = vec3(cl * cos(tileLon), sin(tileLat), cl * sin(tileLon));
  tileN = normalize(tileN + vec3(r1 - 0.5, r2 - 0.5, r3 - 0.5) * 0.26);

  // flat mirror: reflect the view ray about the tile normal in world space
  vec3 tileW = normalize(mat3(uModel) * tileN);
  vec3 R = reflect(-V, tileW);

  // fake reflections from the studio environment map (never real scene
  // reflections): a sharp sample for the mirror + a soft sample for glow
  vec3 envSharp = textureLod(uEnvMap, dirToEquirect(R), 0.0).rgb;
  vec3 envSoft = textureLod(uEnvMap, dirToEquirect(R), 1.8).rgb;
  float lum = dot(envSharp, vec3(0.299, 0.587, 0.114));

  // coloured spotlight glints: hue runs around the ball and drifts over time
  float hue = fract(lon / TAU + 0.5 + 0.08 * sin(uTime * 0.7 + row * 1.3) + (r2 - 0.5) * 0.12);
  vec3 rainbow = 0.55 + 0.45 * cos(TAU * (hue + vec3(0.0, 0.33, 0.67)));
  vec3 mirror = envSharp * (0.82 + 0.28 * r3);
  mirror = mix(mirror, mirror * rainbow, 0.5);
  mirror += envSoft * 0.18 * mix(vec3(1.0), rainbow, 0.6);

  // twinkling sparkle: bright tiles flash white-hot with a small star flare
  float twinkle = 0.5 + 0.5 * sin(uTime * 6.0 + r1 * 19.0 + row * 1.7);
  float bright = smoothstep(0.42, 0.95, lum + r3 * 0.22);
  float flare = pow(twinkle, 3.0) * bright;
  mirror += vec3(1.0, 0.97, 0.92) * flare * (0.85 + 1.6 * exp(-dot(tc, tc) * 46.0));

  // planet-colour tint + prismatic bevel rim + dark grout between the tiles
  mirror = mix(mirror, mirror * (0.8 + 0.45 * uColor), 0.22);
  mirror += mix(vec3(1.0), rainbow, 0.5) * bevel * 0.3 * (0.4 + 0.6 * twinkle);
  vec3 col = mix(vec3(0.035, 0.035, 0.055), mirror, seam);

  // prismatic fresnel rim + hit flash / aim highlight
  col += mix(vec3(1.0), rainbow, 0.65) * pow(1.0 - ndv, 3.0) * 0.38;
  col = mix(col, vec3(1.0), clamp(uHit, 0.0, 1.0) * 0.5);
  col += vec3(1.0, 0.95, 0.85) * clamp(uHighlight, 0.0, 1.0) * pow(1.0 - ndv, 2.0) * 0.45;

  // soft highlight compression so glints stay white instead of clipping hard
  col = col / (1.0 + col * 0.22);
  outColor = vec4(col, 1.0);
}`;

// Disco light cones: soft volumetric shafts of coloured spotlight. Geometry is
// the unit cone from buildLightCone() (apex at the origin, opening along -Y);
// the fragment shader brightens where the cone faces the camera, fades to
// nothing at the silhouette, is hottest near the lamp (y = 0), drifts with
// streaks and adds a soft landing pool at the wide base (y = 1). Premultiplied
// alpha.
export const DISCO_BEAM_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vLocalPos;

void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  vLocalPos = aPosition;
  gl_Position = uViewProj * wp;
}`;

export const DISCO_BEAM_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vLocalPos;

uniform vec3 uCamPos;
uniform vec3 uColor;
uniform float uAlpha;
uniform float uTime;
uniform float uSeed;

out vec4 outColor;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  // volumetric shaft: brightest where the cone shell faces the viewer
  float facing = abs(dot(N, V));
  float core = pow(facing, 2.4);
  // y: 0 at the spotlight apex (local y = 0) .. 1 at the wide base (local -1)
  float y = clamp(-vLocalPos.y, 0.0, 1.0);
  float source = exp(-y * 2.2) * 0.9 + 0.16; // hot near the lamp
  float landing = exp(-pow((y - 1.0) * 4.5, 2.0)) * 0.42; // pool where it lands
  float angle = atan(vLocalPos.x, vLocalPos.z);
  float streak = 0.78 + 0.22 * sin(y * 24.0 - uTime * 3.4 + sin(angle * 3.0 + uSeed * 4.0) * 1.6);
  float a = clamp(core * (source + landing) * streak, 0.0, 1.0) * uAlpha;
  if (a < 0.004) discard;
  vec3 col = mix(uColor, vec3(1.0), clamp(core * 0.32 + landing * 0.55, 0.0, 0.75));
  outColor = vec4(col * a, a); // premultiplied alpha
}`;

// ---------------------------------------------------------- flood fauna ----
// Fish and dolphins swimming in the Flood weapon's water (one program for both
// meshes). Geometry carries positions, normals and a single "pattern" float
// (1 = pigment colour uColor, ~0.07 = pale belly, 0.3–0.44 = darker fins,
// negative = dark eye). The vertex shader adds a tail-beat sway toward the tail
// (local z < 0.25); the fragment shader does soft directional lighting plus a
// wet glossy specular highlight and a cool fresnel sheen. SRC_ALPHA blending
// with uAlpha so creatures fade out as the water sinks away.
export const FAUNA_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aPattern;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform float uTime;
uniform float uWiggle;
uniform float uWiggleAmp;
uniform float uSeed;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out float vPattern;

void main() {
  vec3 pos = aPosition;
  // swimming tail-beat: the further back along the body, the more it sways
  float tail = smoothstep(0.25, -0.5, pos.z);
  pos.x += sin(uTime * uWiggle + uSeed + pos.z * 3.5) * uWiggleAmp * tail;
  vec4 wp = uModel * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  vPattern = aPattern;
  gl_Position = uViewProj * wp;
}`;

export const FAUNA_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in float vPattern;

uniform vec3 uCamPos;
uniform vec3 uColor;
uniform float uAlpha;

out vec4 outColor;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.3, 0.85, 0.4));
  float ndl = max(dot(N, L), 0.0);
  vec3 col = mix(vec3(0.96, 0.95, 0.9), uColor, clamp(vPattern, 0.0, 1.0));
  if (vPattern < -0.5) col = vec3(0.03, 0.03, 0.045); // dark eyes
  col *= 0.48 + 0.52 * ndl;
  // wet sheen: glossy specular + cool fresnel rim
  vec3 H = normalize(L + V);
  col += vec3(1.0) * pow(max(dot(N, H), 0.0), 42.0) * (0.22 + 0.35 * clamp(vPattern, 0.0, 1.0));
  col += vec3(0.45, 0.6, 0.75) * pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.25;
  outColor = vec4(col, clamp(uAlpha, 0.0, 1.0));
}`;

// ------------------------------------------------------------------ glitch
// Glitch weapon planet (video-filter look). Planets hit by a Glitch dart are
// drawn with GLITCH_VS/FS: a procedurally generated "broadcast" planet surface
// in the planet's own palette, run through a corrupted-video filter —
// horizontal tearing bands, RGB channel split, flickering corrupt pixel
// blocks, scanlines, a rolling brightness bar and static noise. uGlitch is the
// filter strength (base + decaying burst after each hit); uHit / uHighlight
// keep the normal hit flash and aim highlight working.
export const GLITCH_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;

void main() {
  vObjPos = aPosition;
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  gl_Position = uViewProj * wp;
}`;

export const GLITCH_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;

uniform vec3 uCamPos;
uniform vec3 uCol0;
uniform vec3 uCol1;
uniform vec3 uCol2;
uniform vec3 uCol3;
uniform float uSeed;
uniform float uTime;
uniform float uGlitch;
uniform float uHit;
uniform float uHighlight;

out vec4 outColor;

// hash for arbitrary (including integer) inputs: fract(p * 1031) collapses to
// 0 for integer pixels, so multiply by small non-integer constants instead.
float hash31(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i);
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

float fbm(vec3 p) {
  return 0.55 * noise3(p) + 0.3 * noise3(p * 2.03 + 5.1) + 0.15 * noise3(p * 4.1 + 1.7);
}

// procedural "broadcast" planet surface in spherical coordinates (lon, lat)
vec3 surface(float lon, float lat, float seed) {
  vec3 d = vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon));
  float bands = 0.5 + 0.5 * sin(lat * 9.0 + fbm(d * 3.0 + seed) * 5.0);
  float land = smoothstep(0.42, 0.62, fbm(d * 3.6 + seed * 1.7));
  vec3 col = mix(uCol1, uCol0, bands);
  col = mix(col, uCol2, land * 0.85);
  float polar = smoothstep(0.72, 0.96, abs(sin(lat)));
  col = mix(col, uCol3, polar * 0.6);
  float light = 0.55 + 0.55 * clamp(dot(normalize(vWorldNormal), normalize(vec3(0.35, 0.85, 0.45))), 0.0, 1.0);
  return col * light;
}

void main() {
  vec3 n0 = normalize(vObjPos);
  float lon = atan(n0.z, n0.x);
  float lat = asin(clamp(n0.y, -1.0, 1.0));
  float g = uGlitch;
  vec2 fc = gl_FragCoord.xy;
  float t = uTime;
  float stepT = floor(t * 9.0);

  // ---- horizontal tearing bands (VHS tracking / datamosh slices) ----
  float row = floor(fc.y / 11.0);
  float tearSel = hash31(vec3(row, stepT, uSeed));
  float shift = (tearSel > 0.7 ? (hash31(vec3(row + 7.0, stepT, 4.2)) - 0.5) * 1.4 : 0.0) * g;
  float slip = hash31(vec3(floor(fc.y / 37.0), stepT * 1.7, 2.0));
  shift += (slip > 0.55 ? sin(t * 40.0 + row) * 0.4 : 0.0) * g;

  // ---- RGB split (chromatic aberration / channel slip) ----
  float ca = (0.02 + 0.05 * g) * (0.6 + 0.8 * hash31(vec3(stepT, 4.0, uSeed)));
  vec3 cR = surface(lon + shift + ca, lat + ca * 0.4, uSeed);
  vec3 cG = surface(lon + shift, lat, uSeed);
  vec3 cB = surface(lon + shift - ca, lat - ca * 0.4, uSeed);
  vec3 col = vec3(cR.r, cG.g, cB.b);

  // ---- flickering corrupt pixel blocks ----
  vec2 blockSize = vec2(7.0 + 3.0 * sin(t * 3.0), 7.0);
  vec2 cell = floor(fc / blockSize);
  float blockRnd = hash31(vec3(cell, floor(t * 12.0) * 1.3 + uSeed));
  float corrupt = step(1.0 - 0.09 * g, blockRnd);
  float cHue = hash31(vec3(cell + 9.0, 3.7));
  vec3 ccol = mix(vec3(0.1, 1.0, 0.85), vec3(1.0, 0.15, 0.85), step(0.33, cHue));
  ccol = mix(ccol, vec3(0.85, 1.0, 0.15), step(0.66, cHue));
  col = mix(col, ccol * (0.55 + 0.6 * hash31(vec3(cell + 3.3, 8.1))), corrupt * 0.88);

  // ---- scanlines + rolling brightness bar + static ----
  float scan = 0.82 + 0.18 * sin(fc.y * 2.1 + t * 24.0);
  float roll = 0.88 + 0.3 * smoothstep(0.86, 1.0, sin(fc.y * 0.045 - t * 5.0 + uSeed));
  float staticN = hash31(vec3(fc * 0.7, floor(t * 30.0) * 5.3 + uSeed));
  col *= scan * roll;
  col += vec3(0.75, 0.95, 1.0) * (staticN - 0.5) * 0.22 * g;
  col += vec3(0.1, 0.9, 0.75) * smoothstep(0.94, 1.0, sin(fc.y * 0.9 + t * 60.0)) * 0.12 * g;

  // brighter, slightly blown-out CRT look
  col = mix(col, col * 1.35 + vec3(0.03, 0.07, 0.08), 0.35 * g);
  col = mix(col, vec3(1.0), clamp(uHit, 0.0, 1.0) * 0.45);
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  col += vec3(1.0, 0.95, 0.85) * clamp(uHighlight, 0.0, 1.0) * pow(1.0 - max(dot(N, V), 0.0), 2.0) * 0.4;
  outColor = vec4(col, 1.0);
}`;

// Glitch dart: small camera-facing "corrupted data" billboard — a horizontal
// flickering bar of glitch-teal / white pixels with RGB split and scanline
// jitter. Premultiplied alpha on the shared camera-facing billboard quad.
export const GLITCH_BOLT_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPosition;
layout(location = 1) in vec2 aUv;

uniform mat4 uViewProj;
uniform vec3 uCenter;
uniform vec3 uRight;
uniform vec3 uUp;
uniform float uSize;

out vec2 vUv;

void main() {
  vec3 wp = uCenter + uRight * (aPosition.x * uSize) + uUp * (aPosition.y * uSize * 0.55);
  vUv = aUv;
  gl_Position = uViewProj * vec4(wp, 1.0);
}`;

export const GLITCH_BOLT_FS = `#version 300 es
precision highp float;

in vec2 vUv;

uniform float uTime;
uniform float uSeed;

out vec4 outColor;

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float t = uTime;
  float stepT = floor(t * 24.0 + uSeed);
  // horizontal glitch slices: each row strip can jump sideways or vanish
  float row = floor((p.y * 0.5 + 0.5) * 7.0);
  float rnd = hash21(vec2(row, stepT));
  float shift = (rnd - 0.5) * 0.7;
  float px = p.x + shift;
  float on = step(0.22, rnd);
  // core bar + RGB-split ghosts
  float bar = smoothstep(1.0, 0.2, abs(p.y)) * smoothstep(1.0, 0.65, abs(px));
  float hot = exp(-abs(p.y) * 5.0) * exp(-abs(px) * 2.4);
  vec3 col = mix(vec3(0.0, 0.95, 0.85), vec3(1.0), hot);
  col.r += 0.35 * exp(-abs(px - 0.35) * 4.0) * bar;
  col.b += 0.35 * exp(-abs(px + 0.35) * 4.0) * bar;
  // pixel noise specks
  float speck = step(0.82, hash21(floor(vUv * vec2(14.0, 7.0)) + stepT));
  col += vec3(0.8, 1.0, 1.0) * speck * 0.6;
  float a = clamp((bar * 0.55 + hot * 0.85 + speck * 0.5 * bar) * on, 0.0, 1.0);
  if (a < 0.01) discard;
  outColor = vec4(col * a, a); // premultiplied alpha
}`;

// ------------------------------------------------------------------ ice
// Mister Freeze solid geometry: hanging icicles grown on a frozen target and
// the faceted crystal shards it bursts into. Lit frosted-ice material with a
// crisp specular glint, bright fresnel rim, internal frosty veins and a
// pale-blue core, blended with standard alpha so the shards read as glassy
// ice against the room. uColor tints each icicle/shard; uSeed varies veins
// and uAlpha fades the shards out at the end of their life.
export const ICE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;

void main() {
  vObjPos = aPosition;
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  gl_Position = uViewProj * wp;
}`;

export const ICE_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;

uniform vec3 uCamPos;
uniform vec3 uColor;
uniform float uTime;
uniform float uAlpha;
uniform float uSeed;

out vec4 outColor;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.35, 0.85, 0.45));
  float ndl = max(dot(N, L), 0.0);
  float ndv = max(dot(N, V), 0.0);
  float fres = pow(1.0 - ndv, 2.2);

  // internal frosty veins / trapped-air cracks in object space
  float streak = sin(vObjPos.y * 19.0 + vObjPos.x * 8.0 + vObjPos.z * 6.0 + uSeed * 2.3 + sin(uTime * 1.7 + uSeed) * 0.25);
  float veins = smoothstep(0.55, 0.92, 0.5 + 0.5 * streak);
  // tiny crystalline glints that drift slowly as the shard tumbles
  float sparkle = pow(max(0.0, sin(vObjPos.y * 27.0 + vObjPos.x * 15.0 + uSeed * 5.0 + uTime * 1.8) * 0.5 + 0.5), 8.0);

  vec3 deep = uColor * vec3(0.24, 0.44, 0.74);
  vec3 lit = mix(deep, uColor, 0.16 + 0.82 * ndl);
  lit = mix(lit, vec3(0.86, 0.96, 1.0), clamp(fres * 0.62 + veins * 0.24, 0.0, 0.88));

  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 52.0);
  lit += vec3(1.0, 1.0, 1.0) * spec * 1.35;
  lit += uColor * sparkle * 0.32;

  float alpha = clamp(uAlpha * (0.84 + 0.16 * fres), 0.0, 1.0);
  outColor = vec4(lit, alpha);
}`;

// Mister Freeze beam: camera-facing additive ribbon growing from the player to
// the frozen target. Bright white-cyan core, frosted glow halo, crystalline
// shards racing along its length, pulsing frost flow, bright attachment
// flares at both ends and sparkling crackles. Same vertex layout as the
// lightning ribbon (pos3 + uv2 + color3 + seed1); alpha stays 0 for additive
// AR passthrough.
export const FREEZE_BEAM_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aSeed;

uniform mat4 uViewProj;

out vec2 vUv;
out vec3 vColor;
out float vSeed;

void main() {
  vUv = aUv;
  vColor = aColor;
  vSeed = aSeed;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

export const FREEZE_BEAM_FS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vColor;
in float vSeed;

uniform float uTime;

out vec4 outColor;

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = abs(vUv.y);
  float core = pow(max(0.0, 1.0 - v), 3.2);
  float glow = pow(max(0.0, 1.0 - v), 1.2);

  // crystalline facets racing from the player (u=0) to the target (u=1)
  float flow = sin(u * 68.0 - uTime * 24.0 + vSeed * 13.0 + v * 6.0);
  float shards = smoothstep(0.42, 0.95, 0.5 + 0.5 * flow);
  float pulse = 0.82 + 0.18 * sin(u * 23.0 - uTime * 30.0 + vSeed * 7.0);
  float ends = exp(-u * 12.0) + exp(-(1.0 - u) * 12.0);

  vec3 col = vec3(0.9, 0.98, 1.0) * core * (0.85 + 0.35 * ends) * pulse;
  col += vColor * glow * (0.62 + 0.28 * ends) * (0.85 + 0.3 * shards);
  col += vec3(0.8, 0.95, 1.0) * core * shards * 0.35;

  // sparkling frost crackles along the beam
  float spark = step(0.93, hash21(vec2(floor(u * 40.0 + uTime * 6.0), floor((vUv.y * 0.5 + 0.5) * 6.0) + vSeed)));
  col += vec3(0.9, 1.0, 1.0) * spark * glow * 0.32;

  // additive light; alpha left untouched for AR passthrough
  outColor = vec4(col * 1.05, 0.0);
}`;

// ------------------------------------------------------------ buzz swarm
// Buzz Swarm bee: pos3 + normal3 + pattern1 (0 = body, 1 = wing, 2 = eye).
// Wings flutter rapidly in the vertex shader; the fragment shader paints a
// fuzzy yellow/black striped abdomen, dark eyes and translucent veined wings.
// Drawn with standard SRC_ALPHA blending so the wings stay see-through.
export const BEE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aPattern;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform float uTime;
uniform float uSeed;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;
out float vPattern;

void main() {
  vec3 p = aPosition;
  vPattern = aPattern;
  if (aPattern > 0.5 && aPattern < 1.5) {
    // wings flap around their root; the two sides move out of phase
    float flap = sin(uTime * 58.0 + uSeed * 6.3 + sign(p.x) * 1.5);
    float spread = abs(p.x);
    p.y += flap * spread * 0.55;
    p.x *= 0.82 + 0.18 * cos(uTime * 58.0 + uSeed * 6.3);
  }
  vec4 wp = uModel * vec4(p, 1.0);
  vObjPos = p;
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  gl_Position = uViewProj * wp;
}`;

export const BEE_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;
in float vPattern;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uSeed;
uniform float uAlpha;

out vec4 outColor;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.35, 0.9, 0.25));
  float ndl = 0.45 + 0.55 * max(dot(N, L), 0.0);
  vec3 col;
  float alpha = uAlpha;

  if (vPattern > 0.5 && vPattern < 1.5) {
    // translucent veined wing membrane
    float veins = 0.62 + 0.38 * sin(vObjPos.z * 46.0 + vObjPos.x * 28.0 + uSeed);
    col = mix(vec3(0.72, 0.88, 1.0), vec3(1.0), ndl * 0.8 + 0.2) * veins;
    col += vec3(0.5, 0.7, 0.9) * pow(1.0 - max(dot(N, V), 0.0), 2.0) * 0.25;
    alpha *= 0.55;
  } else if (vPattern >= 1.5) {
    col = vec3(0.025, 0.025, 0.035);
  } else {
    // fuzzy yellow abdomen with black bands along local z
    float band = fract(vObjPos.z * 5.5 + 0.42);
    float stripe = smoothstep(0.40, 0.47, band) * (1.0 - smoothstep(0.88, 0.95, band));
    float fuzz = 0.86 + 0.14 * sin(vObjPos.x * 38.0 + vObjPos.y * 31.0 + vObjPos.z * 24.0 + uSeed);
    vec3 yellow = vec3(0.98, 0.78, 0.06);
    vec3 black = vec3(0.06, 0.055, 0.045);
    col = mix(yellow, black, stripe) * ndl * fuzz;
    float spec = pow(max(dot(N, normalize(L + V)), 0.0), 26.0);
    col += vec3(1.0, 0.96, 0.8) * spec * 0.35;
  }
  outColor = vec4(col, alpha);
}`;

// Buzz Swarm lime-green target tint: a slightly larger sphere drawn over a
// planet or spaceship while a bee flock is stinging it. Blends a bubbling,
// fresnel-rimmed lime-green wash over the target as uAlpha ramps up.
export const BUZZ_LIME_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;

void main() {
  vObjPos = aPosition;
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  gl_Position = uViewProj * wp;
}`;

export const BUZZ_LIME_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;

uniform vec3 uCamPos;
uniform vec3 uColor;
uniform float uTime;
uniform float uAlpha;
uniform float uSeed;

out vec4 outColor;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 1.8);
  vec3 n = normalize(vObjPos);
  // angry bubbling / stinging hue variation over the target surface
  float bubbles = 0.5 + 0.5 * sin(n.x * 14.0 + uTime * 6.0 + uSeed) * sin(n.y * 12.0 - uTime * 5.0 + n.z * 11.0);
  vec3 deep = uColor * vec3(0.25, 0.55, 0.08);
  vec3 col = mix(deep, uColor, 0.35 + 0.45 * bubbles + 0.35 * fres);
  col += vec3(0.65, 1.0, 0.22) * fres * 0.55;
  float alpha = clamp(uAlpha * (0.62 + 0.30 * fres + 0.05 * bubbles), 0.0, 0.93);
  outColor = vec4(col, alpha);
}`;

// ---------------------------------------------------------------- roboto
// Roboto mecha: pos3 + normal3 + colour3 + part1. Part 1 is the big right
// punching arm, slid forward along local +Z by uArm * 0.36 in the vertex
// shader (negative = wind-up pull-back, +1 = full punch reach). Part 2 marks
// emissive pieces (glowing visor eyes, chest core, thruster exhaust) which
// pulse in the fragment shader; all other armour gets a glossy metallic
// key/fill/fresnel/specular finish.
export const ROBOTO_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aPart;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform float uArm;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vColor;
out float vPart;
out vec3 vObjPos;

void main() {
  vec3 p = aPosition;
  if (aPart > 0.5 && aPart < 1.5) {
    p.z += uArm * 0.36;
  }
  vec4 wp = uModel * vec4(p, 1.0);
  vObjPos = p;
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  vColor = aColor;
  vPart = aPart;
  gl_Position = uViewProj * wp;
}`;

export const ROBOTO_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vColor;
in float vPart;
in vec3 vObjPos;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uAlpha;
uniform float uSeed;

out vec4 outColor;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.35, 0.85, 0.45));
  vec3 base = vColor;
  vec3 col;

  if (vPart > 1.5) {
    // emissive visor / chest core / thruster glow
    float pulse = 0.85 + 0.15 * sin(uTime * 7.0 + uSeed + vObjPos.y * 5.0);
    col = base * (1.2 + 0.35 * pulse) + vec3(0.35, 0.7, 0.9) * 0.25;
  } else {
    float ndl = 0.42 + 0.58 * max(dot(N, L), 0.0);
    float fill = 0.22 * max(dot(N, normalize(vec3(-0.5, 0.2, 0.6))), 0.0);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 42.0);
    col = base * (ndl + fill) * 0.95;
    col += vec3(1.0, 0.98, 0.92) * spec * 0.55;
    col += vec3(0.55, 0.75, 1.0) * fres * 0.32;
    col *= 0.86 + 0.14 * smoothstep(-0.8, 0.6, N.y);
  }
  outColor = vec4(col, uAlpha);
}`;

// --------------------------------------------------------------- Charlie ---
// Charlie the bulldog: pos3 + normal3 + colour3 + part1. Parts: 0 body,
// 1 lower jaw + underbite teeth, 2 tongue (both hinge open with uBark),
// 3 stubby tail (wags side to side with uWag), 4 glossy eyes / wet nose,
// 5 gold collar tag.

export const CHARLIE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aPart;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform float uBark;
uniform float uWag;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vColor;
out float vPart;
out vec3 vObjPos;

void main() {
  vec3 p = aPosition;
  if (aPart > 0.5 && aPart < 2.5) {
    // lower jaw + tongue hinge open when Charlie barks
    float open = clamp(uBark, 0.0, 1.0);
    p.y -= open * 0.12 * (0.55 + 0.45 * smoothstep(0.35, 0.78, p.z));
    p.z += open * 0.035;
  } else if (aPart > 2.5 && aPart < 3.5) {
    // stubby tail wags side to side
    p.x += uWag * 0.16 * smoothstep(0.60, 0.84, p.y);
  }
  vec4 wp = uModel * vec4(p, 1.0);
  vObjPos = p;
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  vColor = aColor;
  vPart = aPart;
  gl_Position = uViewProj * wp;
}`;

export const CHARLIE_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vColor;
in float vPart;
in vec3 vObjPos;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uAlpha;
uniform float uSeed;

out vec4 outColor;

float charlieHash(vec3 p) {
  return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.35, 0.85, 0.45));
  vec3 base = vColor;
  vec3 col;

  if (vPart > 3.5 && vPart < 4.5) {
    // glossy wet nose + dark eyes
    float spec = pow(max(dot(N, normalize(L + V)), 0.0), 64.0);
    col = base * (0.32 + 0.68 * max(dot(N, L), 0.0)) + vec3(1.0, 0.98, 0.92) * spec * 1.1;
  } else if (vPart > 4.5) {
    // gold collar tag
    float ndl = 0.45 + 0.55 * max(dot(N, L), 0.0);
    float spec = pow(max(dot(N, normalize(L + V)), 0.0), 28.0);
    col = base * ndl * 1.05 + vec3(1.0, 0.92, 0.6) * spec * 0.9;
  } else {
    // short fawn/brindle fur: soft wrapped diffuse, subtle brindle streaks,
    // rim fresnel and a gentle warm bounce from the floor.
    float ndl = 0.40 + 0.60 * max(dot(N, L), 0.0);
    float wrap = 0.18 * max(dot(N, normalize(L + N * 0.6)), 0.0);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 2.2);
    float streak = 0.5 + 0.5 * sin(vObjPos.y * 82.0 + sin(vObjPos.z * 26.0 + vObjPos.x * 17.0 + uSeed) * 1.7);
    float grain = charlieHash(floor(vObjPos * 34.0) + uSeed);
    base *= 0.88 + 0.10 * streak + 0.06 * grain;
    base = mix(base, base * vec3(1.10, 0.94, 0.78), smoothstep(0.55, 1.0, vObjPos.y) * 0.22);
    col = base * (ndl + wrap) + vec3(0.30, 0.22, 0.16) * fres * 0.35;
    col += vec3(1.0, 0.86, 0.66) * 0.06 * max(-N.y, 0.0);
  }
  outColor = vec4(col, uAlpha);
}`;

// -------------------------------------------------------------- Dumpling ---
// Dumpling weapon: plump pleated soup-dumpling (bao) shader for the
// buildDumpling() mesh — used for the flying dumpling projectiles, for every
// spaceship and every planet turned into a dumpling by the makeover. Object-
// space dough: pale steamed skin, golden toasted bottom, 13 pleat grooves
// spiralling into the gathered top knot, moist sheen, fresnel rim and flour
// dusting speckles. uSeed varies the dough; uHighlight / uHit are gameplay
// feedback.

export const DUMPLING_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;

void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  vObjPos = aPosition;
  gl_Position = uViewProj * wp;
}`;

export const DUMPLING_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uSeed;
uniform float uHighlight;
uniform float uHit;

out vec4 outColor;

float dHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float dNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = dHash(i);
  float n100 = dHash(i + vec3(1.0, 0.0, 0.0));
  float n010 = dHash(i + vec3(0.0, 1.0, 0.0));
  float n110 = dHash(i + vec3(1.0, 1.0, 0.0));
  float n001 = dHash(i + vec3(0.0, 0.0, 1.0));
  float n101 = dHash(i + vec3(1.0, 0.0, 1.0));
  float n011 = dHash(i + vec3(0.0, 1.0, 1.0));
  float n111 = dHash(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

void main() {
  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.35, 0.82, 0.45));
  vec3 H = normalize(L + V);
  vec3 op = vObjPos;

  float h = clamp((op.y + 0.68) / 1.72, 0.0, 1.0);
  float top = clamp((op.y + 0.06) / 0.98, 0.0, 1.0);
  float az = atan(op.z, op.x);
  float pleat = cos((az + top * top * 0.85) * 13.0);
  float upper = smoothstep(0.06, 0.55, top);
  float groove = smoothstep(0.10, 0.85, -pleat) * upper;
  float ridge = 0.72 + 0.28 * smoothstep(-0.85, 0.65, pleat);

  // pale steamed dough, lighter toward the pleated crown, golden toasted base
  vec3 dough = mix(vec3(0.95, 0.85, 0.67), vec3(0.99, 0.92, 0.78), smoothstep(0.25, 0.85, top));
  dough = mix(dough, vec3(0.99, 0.90, 0.68), top * 0.18);
  dough = mix(dough, vec3(0.84, 0.63, 0.36), smoothstep(0.42, 0.0, h) * 0.62);
  // soft flour mottling + gathered top knot slightly darker / translucent
  dough *= 0.93 + 0.12 * dNoise(op * 8.0 + uSeed);
  dough = mix(dough, vec3(0.91, 0.74, 0.48), smoothstep(0.86, 1.0, top) * 0.35);

  float ndl = 0.34 + 0.66 * max(dot(N, L), 0.0);
  float wrap = 0.22 * max(dot(N, normalize(L + N * 0.5)), 0.0);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.5);
  float spec = pow(max(dot(N, H), 0.0), 44.0);
  float ao = mix(1.0, ridge, upper);

  vec3 col = dough * (ndl + wrap) * ao;
  col = mix(col, col * vec3(0.70, 0.55, 0.38), groove * 0.62);
  // moist dumpling sheen + soft rim light
  col += vec3(1.0, 0.97, 0.88) * spec * (0.30 + 0.22 * upper) * (0.94 + 0.06 * sin(uTime * 2.0 + uSeed));
  col += vec3(1.0, 0.93, 0.80) * fres * 0.20;
  col += vec3(1.0, 0.84, 0.55) * 0.10 * max(-N.y, 0.0);
  // flour dusting speckles
  float flour = smoothstep(0.84, 0.97, dNoise(op * 27.0 + uSeed * 1.7));
  col = mix(col, vec3(1.0, 0.98, 0.93), flour * 0.38);
  // gameplay feedback: aim highlight + white hit flash
  col = mix(col, col * 1.24 + vec3(0.10, 0.09, 0.05), clamp(uHighlight, 0.0, 1.0) * 0.35);
  col += vec3(1.0, 0.96, 0.84) * uHit * 0.55;
  outColor = vec4(col, 1.0);
}`;

// ----------------------------------------------------------------- Nuke ----
// Nuclear mushroom cloud shader (NUKE_VS/FS) for the Nuke weapon's four
// procedural meshes (toroidal cap, billowing stem, ground-surge ring, Wilson
// condensation ring). VS billows vertices with rolling noise (cap swirls,
// stem boils upward, base surge ripples). FS renders the formation stages
// from the research: white-hot fireball → yellow/orange/dark-red incandescent
// fire → dark dusty smoke with white steam condensation and glowing embers →
// drifting ash; uMode = 1 is the additive fireball / ionized-air glow halo.

export const NUKE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform float uTime;
uniform float uAge;
uniform float uPart; // 0 cap, 1 stem, 2 base surge, 3 condensation ring
uniform float uBillow; // vertex displacement amplitude (mesh units)
uniform float uSeed;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;
out vec2 vUv;
out float vPart;

void main() {
  vec3 p = aPosition;
  vec3 n = aNormal;
  float t = uTime + uAge * 0.35;
  if (uPart < 0.5) {
    // Toroidal cap: rolling boiling billows around the tube + slow swirl.
    float u = aUv.x * 6.2831853;
    float v = aUv.y * 6.2831853;
    float n1 = sin(u * 5.0 + v * 2.0 + t * 1.4 + uSeed);
    float n2 = sin(u * 9.0 - v * 4.0 - t * 1.1 + uSeed * 1.7);
    float n3 = sin(v * 6.0 + u * 3.0 + t * 1.9);
    float n4 = sin(u * 15.0 + v * 7.0 - t * 2.3 + uSeed * 0.7);
    float disp = (n1 * 0.45 + n2 * 0.30 + n3 * 0.25 + n4 * 0.16) * uBillow;
    p += n * disp;
    float swirl = sin(t * 0.6 + aUv.y * 6.2831853 + uSeed) * 0.05;
    float cs = cos(swirl), sn = sin(swirl);
    p.xz = vec2(cs * p.x - sn * p.z, sn * p.x + cs * p.z);
  } else if (uPart < 1.5) {
    // Stem: upward-boiling billows and a gentle chimney sway.
    float u = aUv.x * 6.2831853;
    float v = aUv.y;
    float n1 = sin(u * 4.0 + v * 9.0 - t * 2.2 + uSeed);
    float n2 = sin(u * 7.0 - v * 15.0 + t * 2.8 + uSeed * 2.1);
    float n3 = sin(v * 21.0 - t * 3.3 + u * 2.0);
    float disp = (n1 * 0.42 + n2 * 0.28 + n3 * 0.22) * uBillow * (0.35 + 0.65 * sin(v * 3.14159));
    p += n * disp;
    p.x += sin(v * 4.5 + t * 0.8 + uSeed) * 0.055 * v * v;
    p.z += cos(v * 3.7 + t * 0.7 + uSeed * 1.3) * 0.05 * v * v;
  } else if (uPart < 2.5) {
    // Base surge: lumpy dust ring rolling outward over the floor.
    float u = aUv.x * 6.2831853;
    float v = aUv.y * 6.2831853;
    float disp = (sin(u * 9.0 + t * 2.1 + uSeed) * 0.5
      + sin(u * 17.0 - v * 3.0 - t * 2.7) * 0.3
      + sin(v * 5.0 + u * 5.0 + t * 1.6) * 0.25) * uBillow;
    p += n * disp;
    p.y = max(p.y, 0.02);
  } else {
    // Wilson condensation ring: thin wavering ripple.
    p += n * sin(aUv.x * 31.4 + t * 2.4 + aUv.y * 7.0) * uBillow;
  }
  vec4 wp = uModel * vec4(p, 1.0);
  vObjPos = p;
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * n;
  vUv = aUv;
  vPart = uPart;
  gl_Position = uViewProj * wp;
}`;

export const NUKE_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;
in vec2 vUv;
in float vPart;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uAge;
uniform float uHeat;   // incandescence 1 → 0 (white-hot → yellow → orange → dark red → smoke)
uniform float uSteam;  // white water-vapour condensation 0..1
uniform float uSmoke;  // dark dust / debris darkness 0..1
uniform float uAlpha;  // overall fade
uniform float uSeed;
uniform float uPart;   // 0 cap, 1 stem, 2 base surge, 3 condensation ring
uniform float uMode;   // 0 cloud, 1 additive glow halo
uniform vec3 uGlowColor;
uniform float uGlowStrength;

out vec4 outColor;

float nHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float nNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = nHash(i);
  float n100 = nHash(i + vec3(1.0, 0.0, 0.0));
  float n010 = nHash(i + vec3(0.0, 1.0, 0.0));
  float n110 = nHash(i + vec3(1.0, 1.0, 0.0));
  float n001 = nHash(i + vec3(0.0, 0.0, 1.0));
  float n101 = nHash(i + vec3(1.0, 0.0, 1.0));
  float n011 = nHash(i + vec3(0.0, 1.0, 1.0));
  float n111 = nHash(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

float nFbm(vec3 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amp * nNoise(p);
    p = p * 2.03 + vec3(7.1, 3.7, 5.3);
    amp *= 0.5;
  }
  return sum / 0.9375;
}

void main() {
  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.35, 0.85, 0.42));
  vec3 op = vObjPos;

  // Additive glow halo pass (fireball / ionized-air aura).
  if (uMode > 0.5) {
    float rim = pow(1.0 - abs(dot(N, V)), 2.2);
    float n = nFbm(op * 3.2 + vec3(uSeed, -uTime * 0.25, uSeed * 0.5));
    float glow = (0.22 + 0.78 * n) * (0.28 + 0.92 * rim);
    outColor = vec4(uGlowColor * uGlowStrength * glow, 1.0);
    return;
  }

  float part = vPart;
  float t = uTime;
  float speed = part < 0.5 ? 0.16 : (part < 1.5 ? 0.30 : 0.20);
  // Billowing cloud density: two fbm octave sets scrolling upward / boiling.
  vec3 np = op * (part < 0.5 ? 4.2 : (part < 1.5 ? 4.8 : 5.2)) + vec3(uSeed, -t * speed, uSeed * 0.6);
  float f1 = nFbm(np);
  float f2 = nFbm(np * 2.3 + vec3(4.7, -t * speed * 1.6, 1.9));
  float billow = clamp(f1 * 0.65 + f2 * 0.35, 0.0, 1.0);

  // Wilson condensation ring: pale blue-white wispy vapour, no fire.
  if (part > 2.5) {
    vec3 wisp = mix(vec3(0.70, 0.79, 0.89), vec3(0.98, 0.99, 1.0), billow);
    float wl = 0.45 + 0.55 * max(dot(N, L), 0.0);
    outColor = vec4(wisp * wl, uAlpha * (0.30 + 0.52 * billow));
    return;
  }

  float diff = max(dot(N, L), 0.0);
  float wrap = 0.5 + 0.5 * dot(N, L);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.2);
  float under = clamp(0.5 - N.y * 0.5, 0.0, 1.0);
  float heat = clamp(uHeat, 0.0, 1.0);

  // Albedos: dark charcoal-brown fire smoke; tan-grey dust in stem/base; pale
  // steam condensation (early white cloud, later evaporating).
  vec3 ash = mix(vec3(0.15, 0.12, 0.10), vec3(0.43, 0.36, 0.31), billow);
  vec3 dust = mix(vec3(0.30, 0.24, 0.19), vec3(0.64, 0.54, 0.43), billow);
  vec3 steam = mix(vec3(0.62, 0.66, 0.70), vec3(0.96, 0.96, 0.94), billow);
  float stem = (part > 0.5 && part < 1.5) ? 1.0 : 0.0;
  float base = (part > 1.5) ? 1.0 : 0.0;
  vec3 albedo = mix(ash, dust, clamp(0.25 + stem * 0.35 + base * 0.55 + uSmoke * 0.15, 0.0, 1.0));
  float steamMix = clamp(uSteam * (0.32 + 0.68 * billow) * (base > 0.5 ? 0.6 : 1.0), 0.0, 1.0);
  albedo = mix(albedo, steam, steamMix);
  // Late dispersed cloud cools to paler dusty grey.
  float late = smoothstep(6.0, 13.0, uAge);
  albedo = mix(albedo, vec3(0.46, 0.44, 0.43) * (0.72 + 0.5 * billow), late * 0.55);

  // Fire: white-hot core → yellow → orange → dark red incandescent veins.
  float core = part < 0.5
    ? 0.62 + 0.38 * (1.0 - abs(vUv.y * 2.0 - 1.0))
    : (stem > 0.5 ? 0.35 + 0.65 * (1.0 - vUv.y) : 0.42);
  float ember = smoothstep(0.32, 0.82, 1.0 - billow + heat * 0.30);
  float inc = heat * (0.58 + 0.55 * billow) * (0.62 + 0.58 * core) + heat * ember * 0.35;
  vec3 fireRed = vec3(0.62, 0.08, 0.015);
  vec3 fireOrange = vec3(1.0, 0.32, 0.04);
  vec3 fireYellow = vec3(1.0, 0.78, 0.22);
  vec3 fireWhite = vec3(1.0, 0.97, 0.88);
  vec3 fireCol = mix(fireRed, fireOrange, smoothstep(0.10, 0.40, inc));
  fireCol = mix(fireCol, fireYellow, smoothstep(0.40, 0.75, inc));
  fireCol = mix(fireCol, fireWhite, smoothstep(0.75, 1.05, inc));

  // Lit smoke with warm fireball underglow and crevice shading.
  float lit = 0.30 + 0.55 * diff + 0.20 * wrap;
  vec3 smokeCol = albedo * lit * (0.72 + 0.45 * billow);
  smokeCol += fireOrange * heat * under * 0.50 * (1.0 - 0.4 * billow);
  smokeCol *= 1.0 - 0.35 * fres;
  smokeCol *= 0.68 + 0.32 * smoothstep(0.15, 0.80, billow);

  vec3 col = mix(smokeCol, fireCol * 1.45 + smokeCol * 0.22, clamp(inc * 0.92, 0.0, 1.0));

  // Early white-hot fireball flashes brighter than 1 and clips to white.
  col += vec3(1.0, 0.94, 0.80) * pow(heat, 6.0) * 0.55 * (0.4 + 0.6 * billow);
  outColor = vec4(col, uAlpha);
}`;

// ------------------------------------------------------------ abundance
// Abundance gold coin: pos3 + normal3, metallic gold sampled from the studio
// equirectangular environment map with Fresnel, sharp specular and embossed
// coin relief (raised rim, inner ring and 5-point star) computed in the coin's
// local XZ face plane. uSeed rotates the emblem per coin; uAlpha fades the pile.
export const COIN_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;

void main() {
  vObjPos = aPosition;
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  gl_Position = uViewProj * wp;
}`;

export const COIN_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;

uniform vec3 uCamPos;
uniform sampler2D uEnvMap;
uniform float uTime;
uniform float uAlpha;
uniform float uSeed;

out vec4 outColor;

const float PI = 3.14159265;

vec2 dirToEquirect(vec3 d) {
  d = normalize(d);
  return vec2(atan(d.z, d.x) / (2.0 * PI) + 0.5, asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);

  // embossed coin relief in the local face plane (XZ; thin axis is Y)
  vec2 q = vObjPos.xz;
  float r = length(q);
  float ang = atan(q.y, q.x) + uSeed * 0.37;
  float rim = smoothstep(0.82, 0.86, r) * (1.0 - smoothstep(0.95, 0.99, r));
  float starR = 0.40 + 0.13 * cos(5.0 * ang);
  float star = smoothstep(starR + 0.03, starR - 0.03, r) * smoothstep(0.72, 0.68, r);
  float innerRing = smoothstep(0.64, 0.66, r) * (1.0 - smoothstep(0.70, 0.72, r));
  float relief = clamp(rim + star + innerRing * 0.6, 0.0, 1.0);
  float edge = clamp(1.0 - abs(fract(r * 9.0) - 0.5) * 2.0, 0.0, 1.0);

  vec3 Np = normalize(N + vec3(q.x, 0.0, q.y) * relief * 0.05);
  vec3 R = reflect(-V, Np);
  vec3 env = texture(uEnvMap, dirToEquirect(R)).rgb;

  vec3 gold = vec3(1.0, 0.72, 0.18);
  vec3 deep = vec3(0.55, 0.3, 0.04);
  float ndv = max(dot(Np, V), 0.0);
  float fres = pow(1.0 - ndv, 2.0);
  vec3 base = mix(deep, gold, clamp(0.35 + 0.65 * relief + 0.2 * edge, 0.0, 1.0));
  vec3 col = base * 0.62 + env * mix(vec3(1.0, 0.78, 0.32), vec3(1.0, 0.9, 0.6), relief) * (0.72 + 0.45 * relief);
  col += vec3(1.0, 0.86, 0.45) * fres * 0.55;

  vec3 L = normalize(vec3(0.35, 0.85, 0.4));
  vec3 H = normalize(L + V);
  col += vec3(1.0, 0.95, 0.8) * pow(max(dot(Np, H), 0.0), 64.0) * (0.5 + 0.5 * relief);
  col *= 0.92 + 0.08 * sin(uTime * 4.0 + uSeed);

  outColor = vec4(col, uAlpha);
}`;

// ------------------------------------------------------------- roodooken
// Street-Fighter-style energy fireball drawn as two spheres with the same
// program: uCore = 1 is the opaque white-hot 20 cm core ball; uCore = 0 is the
// larger transparent electric-blue outer sphere with an animated flowing
// plasma / electric-arc / rising-streak texture and a bright fresnel rim,
// output with premultiplied alpha so the white ball shows through the middle.
export const ROODOUKEN_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;

void main() {
  vObjPos = aPosition;
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  gl_Position = uViewProj * wp;
}`;

export const ROODOUKEN_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;

uniform vec3 uCamPos;
uniform vec3 uColor;
uniform float uTime;
uniform float uCore;
uniform float uSeed;

out vec4 outColor;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i);
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

float fbm(vec3 p) {
  return 0.55 * noise3(p) + 0.3 * noise3(p * 2.03 + 7.1) + 0.15 * noise3(p * 4.1 + 3.7);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 n = normalize(vObjPos);
  float ndv = max(dot(N, V), 0.0);
  float fres = pow(1.0 - ndv, 2.4);
  float t = uTime;

  if (uCore > 0.5) {
    // opaque white-hot core ball (20 cm diameter)
    float flow = fbm(n * 3.4 + vec3(0.0, 0.0, t * 0.6) + uSeed);
    float veins = smoothstep(0.55, 0.8, flow);
    vec3 col = vec3(1.0, 0.99, 0.98);
    col = mix(col, vec3(0.72, 0.9, 1.0), fres * 0.32); // pale-blue rim gives the sphere 3D form
    col += vec3(0.7, 0.9, 1.0) * veins * 0.12;
    col += vec3(1.0) * pow(1.0 - ndv, 1.2) * 0.18;
    outColor = vec4(col, 1.0);
    return;
  }

  // transparent electric-blue outer sphere with animated energy texture
  float flow1 = fbm(n * 4.2 + vec3(t * 0.55, -t * 0.4, t * 0.3) + uSeed);
  float flow2 = fbm(n * 7.5 + vec3(-t * 0.7, t * 0.6, -t * 0.45) + 11.3 + uSeed);
  float plasma = flow1 * 0.65 + flow2 * 0.35;
  // swirling electric arcs crawling around the sphere
  float swirl = sin(n.y * 8.0 + atan(n.z, n.x) * 3.0 + t * 3.6 + flow1 * 4.5);
  float arcs = pow(abs(swirl), 7.0);
  float bands = smoothstep(0.55, 0.9, plasma + arcs * 0.35);
  // rising flame-like energy streaks
  float streaks = smoothstep(0.62, 0.92, 0.5 + 0.5 * sin(n.y * 15.0 - t * 6.0 + flow2 * 5.0 + sin(n.x * 7.0 + t * 3.0)));

  vec3 deep = uColor * 0.45;            // deep electric blue
  vec3 mid = vec3(0.12, 0.55, 1.0);     // electric blue
  vec3 bright = vec3(0.62, 0.92, 1.0);  // hot cyan-white arcs
  vec3 col = mix(deep, mid, smoothstep(0.25, 0.75, plasma));
  col = mix(col, bright, clamp(arcs * 0.85 + bands * 0.45, 0.0, 1.0));
  col += vec3(0.85, 0.97, 1.0) * streaks * 0.5;
  col += vec3(0.3, 0.7, 1.0) * fres * 0.8;

  // clearer in the centre (white core shows through), denser/brighter at the rim and arcs
  float alpha = 0.09 + 0.52 * fres + 0.3 * arcs + 0.2 * bands + 0.14 * streaks;
  alpha = clamp(alpha * (0.78 + 0.22 * sin(t * 7.0 + uSeed)), 0.0, 0.92);
  outColor = vec4(col * alpha, alpha); // premultiplied alpha
}`;

// ------------------------------------------------------------- flood water
// Animated 3D ocean surface: the vertex shader displaces a room-sized grid
// with three travelling sine wave trains and derives analytic wave normals;
// the fragment shader renders semi-transparent deep/shallow water with sky
// fresnel, glossy sun specular, wave-crest foam and sparkle glints, clipping
// anything below the real floor so the water fills out of and sinks into it.
export const WATER_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition; // XZ grid, y = 0

uniform mat4 uViewProj;
uniform float uTime;
uniform float uLevel;

out vec3 vWorldPos;
out vec3 vNormal;
out float vWave;
out vec2 vXZ;

float waveHeight(vec2 p, float t) {
  float h = 0.052 * sin(dot(p, vec2(3.1, 1.4)) + t * 1.9);
  h += 0.034 * sin(dot(p, vec2(-2.3, 3.6)) + t * 2.5 + 1.3);
  h += 0.02 * sin(dot(p, vec2(5.2, -2.7)) + t * 3.3 + 0.4);
  return h;
}

void main() {
  vec2 p = aPosition.xz;
  float h = waveHeight(p, uTime);
  vec3 wp = vec3(p.x, uLevel + h, p.y);
  // analytic-ish normal from central differences of the wave field
  float e = 0.04;
  float hx = waveHeight(p + vec2(e, 0.0), uTime) - waveHeight(p - vec2(e, 0.0), uTime);
  float hz = waveHeight(p + vec2(0.0, e), uTime) - waveHeight(p - vec2(0.0, e), uTime);
  vNormal = normalize(vec3(-hx / (2.0 * e), 1.0, -hz / (2.0 * e)));
  vWorldPos = wp;
  vWave = h;
  vXZ = p;
  gl_Position = uViewProj * vec4(wp, 1.0);
}`;

export const WATER_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in float vWave;
in vec2 vXZ;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uFloorY;
uniform float uAlpha;

out vec4 outColor;

void main() {
  // the water fills out of the floor and subsides back down into it
  if (vWorldPos.y < uFloorY - 0.002) discard;

  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.35, 0.82, 0.42));
  vec3 H = normalize(L + V);
  float ndv = max(dot(N, V), 0.0);
  float fres = pow(1.0 - ndv, 3.0);
  float diff = max(dot(N, L), 0.0);
  float spec = pow(max(dot(N, H), 0.0), 110.0);
  float spec2 = pow(max(dot(N, H), 0.0), 22.0);

  // deep navy in the troughs, brighter cyan-teal up on the wave crests
  float crest = smoothstep(0.015, 0.095, vWave);
  vec3 deep = vec3(0.015, 0.12, 0.34);
  vec3 shallow = vec3(0.05, 0.42, 0.62);
  vec3 base = mix(deep, shallow, clamp(0.42 + vWave * 7.0, 0.0, 1.0));
  vec3 skyRefl = vec3(0.45, 0.72, 0.96);

  vec3 col = base * (0.55 + 0.55 * diff);
  col = mix(col, skyRefl, fres * 0.55);
  col += vec3(1.0, 0.96, 0.85) * (spec * 1.15 + spec2 * 0.18);

  // white foam drifting over the steep crests
  float foamNoise = 0.5 + 0.5 * sin(vXZ.x * 21.0 + uTime * 2.2) * sin(vXZ.y * 17.0 - uTime * 1.7);
  float foam = crest * smoothstep(0.45, 0.85, foamNoise + crest * 0.35);
  col = mix(col, vec3(0.9, 0.97, 1.0), foam * 0.55);

  // glossy sparkle glints sliding across the waves
  float glint = pow(max(dot(N, H), 0.0), 240.0) * (0.6 + 0.4 * sin(uTime * 6.0 + vXZ.x * 9.0 + vXZ.y * 7.0));
  col += vec3(1.0) * glint * 0.8;

  float alpha = clamp(uAlpha * (0.78 + 0.22 * fres + foam * 0.25), 0.0, 1.0);
  // soften the leading edge as the surface emerges from the real floor
  alpha *= smoothstep(0.0, 0.05, vWorldPos.y - (uFloorY - 0.002));
  outColor = vec4(col * alpha, alpha); // premultiplied alpha
}`;

// ------------------------------------------------------------- snowflakes
// Soft white snow billboards with a small six-armed crystal sparkle, drawn
// premultiplied so they blend over both the opaque desktop view and AR passthrough.
export const SNOW_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec4 aColor;

uniform mat4 uViewProj;

out vec2 vUv;
out vec4 vColor;

void main() {
  vUv = aUv;
  vColor = aColor;
  gl_Position = uViewProj * vec4(aPosition, 1.0);
}`;

export const SNOW_FS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec4 vColor;

out vec4 outColor;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float core = 1.0 - smoothstep(0.28, 0.92, r);
  float glow = exp(-r * r * 3.2) * 0.38;
  float ang = atan(p.y, p.x);
  float arms = pow(abs(cos(3.0 * ang)), 8.0) * (1.0 - smoothstep(0.22, 0.95, r)) * 0.58;
  float shape = clamp(core + glow * (1.0 - core) + arms * (0.35 + 0.65 * core), 0.0, 1.0);
  float a = shape * vColor.a;
  if (a < 0.004) discard;
  vec3 col = mix(vec3(0.76, 0.88, 1.0) * vColor.rgb, vec3(1.0), clamp(max(core, arms), 0.0, 1.0));
  outColor = vec4(col * a, a); // premultiplied alpha
}`;

// ------------------------------------------------------------- rain streaks
// Long thin bluish-white streaks falling from the sky, bright at the head and
// fading out toward the tail, with soft edges across the ribbon.
export const RAIN_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec4 aColor;

uniform mat4 uViewProj;

out vec2 vUv;
out vec4 vColor;

void main() {
  vUv = aUv;
  vColor = aColor;
  gl_Position = uViewProj * vec4(aPosition, 1.0);
}`;

export const RAIN_FS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec4 vColor;

out vec4 outColor;

void main() {
  float across = smoothstep(0.0, 0.32, vUv.x) * (1.0 - smoothstep(0.68, 1.0, vUv.x));
  float along = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.5); // bright head (vUv.y = 0)
  float a = across * (0.1 + 0.9 * along) * vColor.a;
  if (a < 0.004) discard;
  vec3 col = mix(vColor.rgb, vec3(1.0), clamp(0.45 * along + 0.22 * across, 0.0, 1.0));
  outColor = vec4(col * a, a); // premultiplied alpha
}`;

// -------------------------------------------------------------- boomerang
// Painted wooden returning boomerang: varnished ochre wood grain, turquoise
// elbow and tips, cream pinstripes, a warm red-orange band and rows of cream
// dots, shaded with diffuse + glossy specular + fresnel shimmer.
export const BOOMERANG_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec2 vUv;

void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  vUv = aUv;
  gl_Position = uViewProj * wp;
}`;

export const BOOMERANG_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec2 vUv;

uniform vec3 uCamPos;
uniform float uTime;

out vec4 outColor;

float band(float x, float c, float w) {
  float d = abs(x - c);
  return 1.0 - smoothstep(w * 0.55, w, d);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.32, 0.84, 0.44));
  vec3 H = normalize(L + V);
  float diff = max(dot(N, L), 0.0);
  float spec = pow(max(dot(N, H), 0.0), 52.0);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.6);

  float armT = abs(vUv.x * 2.0 - 1.0); // 0 at the elbow -> 1 at the tip
  float around = vUv.y;

  // streaky painted wood base
  float grain = 0.9 + 0.1 * sin(armT * 68.0 + sin(around * 31.0) * 2.2 + 1.3);
  vec3 col = mix(vec3(0.6, 0.36, 0.16), vec3(0.8, 0.54, 0.26), grain);

  // turquoise elbow and tips
  col = mix(col, vec3(0.045, 0.5, 0.54), 1.0 - smoothstep(0.14, 0.2, armT));
  col = mix(col, vec3(0.04, 0.47, 0.52), smoothstep(0.8, 0.86, armT));

  // painted bands: cream pinstripe, warm red-orange band, second cream stripe
  col = mix(col, vec3(0.97, 0.92, 0.78), band(armT, 0.235, 0.028));
  col = mix(col, vec3(0.9, 0.3, 0.12), band(armT, 0.52, 0.065));
  col = mix(col, vec3(0.97, 0.9, 0.72), band(armT, 0.625, 0.026));

  // rows of cream dots along the outer wood section
  float dotRow = length(vec2(fract(armT * 10.0 + 0.5) - 0.5, (fract(around * 4.0) - 0.5) * 0.6));
  float dots = (1.0 - smoothstep(0.1, 0.17, dotRow))
    * smoothstep(0.27, 0.31, armT) * (1.0 - smoothstep(0.72, 0.76, armT));
  col = mix(col, vec3(0.98, 0.94, 0.82), dots * 0.95);

  // glossy varnish + subtle turquoise shimmer around the rim
  vec3 lit = col * (0.42 + 0.82 * diff);
  lit += vec3(1.0, 0.96, 0.86) * spec * 0.6;
  lit += col * fres * 0.22;
  lit += vec3(0.25, 0.85, 0.9) * pow(fres, 1.4) * (0.35 + 0.15 * sin(uTime * 8.0 + armT * 9.0));
  outColor = vec4(lit, 1.0);
}`;

// ---------------------------------------------------------------- Cupid arrow
// Traditional wooden arrow with shaded vertex colours (wooden shaft, rose
// ribbon grip, golden socket, steel broadhead, ivory nock and white/rose
// feather fletchings) plus a soft rose fresnel rim so it reads as Cupid's.
export const ARROW_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vColor;

void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  vColor = aColor;
  gl_Position = uViewProj * wp;
}`;

export const ARROW_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vColor;

uniform vec3 uCamPos;
uniform float uTime;

out vec4 outColor;

void main() {
  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.35, 0.82, 0.45));
  vec3 H = normalize(L + V);
  float diff = max(dot(N, L), 0.0);
  float spec = pow(max(dot(N, H), 0.0), 46.0);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);
  // tiny pulsing Cupid shimmer on the steel/feather edges
  float pulse = 0.75 + 0.25 * sin(uTime * 9.0 + vWorldPos.x * 14.0 + vWorldPos.y * 11.0);
  vec3 col = vColor * (0.46 + 0.72 * diff);
  col += vec3(1.0, 0.96, 0.92) * spec * 0.42;
  col += vec3(1.0, 0.32, 0.54) * fres * 0.42 * pulse;
  outColor = vec4(col, 1.0);
}`;

// ----------------------------------------------------------- Cupid love hearts
// Camera-facing billboard quads with an analytic heart SDF: glossy rose fill
// plus a soft pink glow halo, premultiplied alpha.
export const HEART_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec4 aColor;

uniform mat4 uViewProj;

out vec2 vUv;
out vec4 vColor;

void main() {
  vUv = aUv;
  vColor = aColor;
  gl_Position = uViewProj * vec4(aPosition, 1.0);
}`;

export const HEART_FS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec4 vColor;

out vec4 outColor;

// Classic implicit heart: (x^2 + y^2 - 1)^3 - x^2 y^3 <= 0
// (lobes up around y ~ 0.8..1.2, cleft at top centre, point at the bottom).
float heartF(vec2 p) {
  float a = dot(p, p) - 1.0;
  return a * a * a - p.x * p.x * p.y * p.y * p.y;
}

// First-order signed-distance estimate via the implicit gradient, so the edge
// anti-aliases evenly all the way around (including the bottom point).
float heartDist(vec2 p) {
  float a = dot(p, p) - 1.0;
  float f = a * a * a - p.x * p.x * p.y * p.y * p.y;
  float gx = 6.0 * p.x * a * a - 2.0 * p.x * p.y * p.y * p.y;
  float gy = 6.0 * p.y * a * a - 3.0 * p.x * p.x * p.y * p.y;
  return f / max(length(vec2(gx, gy)), 0.15);
}

void main() {
  vec2 q = vUv * 2.0 - 1.0;
  // heart extents are ~1.13 wide and -1..1.23 tall, so zoom in (hp = q * 1.36)
  // and centre it vertically to fill the billboard quad with a little glow room
  vec2 hp = vec2(q.x * 1.36, q.y * 1.36 - 0.12);
  float d = heartDist(hp);
  float edge = fwidth(d) * 1.2 + 0.012;
  float fill = 1.0 - smoothstep(-edge, edge, d);
  float glow = exp(-max(d, 0.0) * 7.5) * 0.45;
  // never let the outer glow clip against the billboard quad edge
  float quadMask = 1.0 - smoothstep(0.72, 1.0, max(abs(q.x), abs(q.y)));
  glow *= quadMask;

  // soft roundness: brighter upper-left lobe, deeper rose lower-right
  float shade = 0.88 + 0.24 * clamp(0.25 - q.y * 0.45 - q.x * 0.2, -0.55, 0.85);
  vec3 col = vColor.rgb * shade;
  // glossy highlight blob on the upper-left lobe
  vec2 hc = (hp - vec2(-0.46, 0.62)) * vec2(1.0, 1.35);
  float hi = 1.0 - smoothstep(0.0, 0.24, length(hc));
  col += vec3(1.0, 0.93, 0.96) * hi * 0.62 * fill;
  col += vec3(1.0, 0.55, 0.72) * glow * 0.42;

  float a = clamp((fill + glow * (1.0 - fill)) * vColor.a, 0.0, 1.0);
  if (a < 0.004) discard;
  outColor = vec4(col * a, a); // premultiplied alpha
}`;

// ------------------------------------------------------------- protein bar
// First-person chocolate protein bar: uBites (0..3) carves up to three
// spherical bite marks out of the top/front edge and exposes the pale protein
// core inside the bite rim / on interior faces.
export const PROTEIN_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;

void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vObjPos = aPosition;
  vWorldNormal = mat3(uModel) * aNormal;
  gl_Position = uViewProj * wp;
}`;

export const PROTEIN_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;

uniform vec3 uCamPos;
uniform float uBites;
uniform float uTime;

out vec4 outColor;

const vec3 BITES[3] = vec3[3](
  vec3(-0.24, 0.17, 0.17),
  vec3(0.01, 0.18, 0.16),
  vec3(0.26, 0.17, 0.17)
);

float pHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float pNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = pHash(i);
  float n100 = pHash(i + vec3(1.0, 0.0, 0.0));
  float n010 = pHash(i + vec3(0.0, 1.0, 0.0));
  float n110 = pHash(i + vec3(1.0, 1.0, 0.0));
  float n001 = pHash(i + vec3(0.0, 0.0, 1.0));
  float n101 = pHash(i + vec3(1.0, 0.0, 1.0));
  float n011 = pHash(i + vec3(0.0, 1.0, 1.0));
  float n111 = pHash(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

void main() {
  // carves 0, 1, 2 or 3 circular bite marks out of the bar
  float minBite = 1e9;
  for (int i = 0; i < 3; i++) {
    if (float(i) < uBites - 0.001) {
      float d = distance(vObjPos, BITES[i]) - 0.195;
      if (d < minBite) minBite = d;
    }
  }
  if (minBite < 0.0) discard;

  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.3, 0.85, 0.5));
  vec3 H = normalize(L + V);
  float diff = max(dot(N, L), 0.0);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.2);
  float spec = pow(max(dot(N, H), 0.0), 38.0);

  // crumbly milk-chocolate coating with faint molded ridges
  float n1 = pNoise(vObjPos * 18.0);
  float n2 = pNoise(vObjPos * 44.0 + 3.0);
  vec3 choc = mix(vec3(0.25, 0.12, 0.055), vec3(0.43, 0.22, 0.1), n1 * 0.7 + n2 * 0.3);
  choc *= 0.9 + 0.1 * sin(vObjPos.x * 44.0);

  // pale protein / peanut core visible around bite rims and through bitten holes
  vec3 core = mix(vec3(0.78, 0.62, 0.36), vec3(0.95, 0.83, 0.56), n2) * (0.82 + 0.25 * n1);
  float rim = 1.0 - smoothstep(0.0, 0.065, minBite);
  float exposed = max(gl_FrontFacing ? 0.0 : 1.0, rim * 0.95);
  vec3 base = mix(choc, core, exposed);

  float gloss = mix(1.0, 0.22, exposed);
  vec3 col = base * (0.42 + 0.85 * diff) + vec3(1.0, 0.93, 0.82) * spec * 0.35 * gloss;
  col += base * fres * 0.18 + vec3(1.0, 0.9, 0.75) * pow(max(dot(N, H), 0.0), 120.0) * 0.45 * gloss;
  outColor = vec4(col, 1.0);
}`;

// ------------------------------------------------------- blue screen filter
// Full-screen premultiplied-alpha blue wash drawn after the whole scene (works
// for both the opaque desktop canvas and transparent WebXR passthrough).
export const BLUEFILTER_VS = `#version 300 es
precision highp float;

out vec2 vScreen;

void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vScreen = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export const BLUEFILTER_FS = `#version 300 es
precision highp float;

in vec2 vScreen;

uniform vec3 uColor;
uniform float uIntensity; // 0..1 filter strength
uniform float uMaxAlpha;  // peak opacity

out vec4 outColor;

void main() {
  vec2 d = vScreen - 0.5;
  float vig = 0.82 + 0.18 * smoothstep(0.15, 0.72, dot(d, d) * 2.4);
  float a = clamp(uIntensity * uMaxAlpha * vig, 0.0, 1.0);
  vec3 col = uColor * (0.9 + 0.1 * vig);
  // premultiplied alpha so the blue filter tints both the opaque desktop view
  // and the semi-transparent AR passthrough framebuffer
  outColor = vec4(col * a, a);
}`;

// ---------------------------------------------------- Ooo the colors filter --
// Full-screen 10-second animated hue filter (weapon "Ooo the colors"). A
// fullscreen triangle from gl_VertexID; fragments convert a continuously
// cycling hue (uHue 0..1 turns from the game clock) into saturated rainbow
// colour with hsv2rgb, spread across the view by a soft spatial spectrum plus
// moving bands, and output premultiplied alpha so it tints the opaque desktop
// view and the transparent AR passthrough framebuffer alike.
export const OOOCOLORS_VS = `#version 300 es
precision highp float;

out vec2 vScreen;

void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vScreen = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export const OOOCOLORS_FS = `#version 300 es
precision highp float;

in vec2 vScreen;

uniform float uHue;       // base hue in 0..1 turns (cycles across all colours)
uniform float uIntensity; // 0..1 filter strength
uniform float uMaxAlpha;  // peak opacity
uniform float uTime;      // seconds (animates the moving rainbow bands)

out vec4 outColor;

vec3 hsv2rgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}

void main() {
  vec2 d = vScreen - 0.5;
  float vig = 0.82 + 0.18 * smoothstep(0.15, 0.72, dot(d, d) * 2.4);
  // The base hue cycles through all colors; a gentle spatial spectrum and
  // drifting sine bands spread the whole rainbow across the screen.
  float h = fract(
    uHue
    + vScreen.x * 0.30
    + (1.0 - vScreen.y) * 0.16
    + 0.035 * sin(vScreen.y * 9.0 - uTime * 2.6)
  );
  vec3 col = hsv2rgb(vec3(h, 0.92, 1.0));
  float bands = 0.88 + 0.12 * sin((vScreen.x + vScreen.y) * 10.0 - uTime * 3.2);
  float a = clamp(uIntensity * uMaxAlpha * vig * bands, 0.0, 1.0);
  // premultiplied alpha so the filter tints both the opaque desktop view and
  // the semi-transparent AR passthrough framebuffer
  outColor = vec4(col * a, a);
}`;

// -------------------------------------------------------- beer bottle + glass
export const BOTTLE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;
out vec2 vUv;

void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vObjPos = aPosition;
  vUv = aUv;
  vWorldNormal = mat3(uModel) * aNormal;
  gl_Position = uViewProj * wp;
}`;

export const BOTTLE_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;
in vec2 vUv;

uniform vec3 uCamPos;
uniform float uTime;
uniform sampler2D uLabel;

out vec4 outColor;

void main() {
  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.35, 0.9, 0.4));
  vec3 H = normalize(L + V);
  float diff = max(dot(N, L), 0.0);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.6);
  float spec = pow(max(dot(N, H), 0.0), 72.0);

  float y = vObjPos.y;
  vec3 col;
  if (y > 0.862) {
    // golden crown cap
    vec3 gold = mix(vec3(0.5, 0.32, 0.07), vec3(1.0, 0.82, 0.38), 0.35 + 0.5 * diff);
    col = gold * (0.55 + 0.6 * diff) + vec3(1.0, 0.95, 0.82) * spec * 1.3 + gold * fres * 0.35;
  } else if (y > 0.14 && y < 0.46) {
    // cream paper label wrapped twice around the bottle, printed "Beer"
    float vLabel = (y - 0.14) / (0.46 - 0.14);
    // u runs clockwise around the lathe; flip it so the label reads left-to-right
    vec2 luv = vec2(fract((1.0 - vUv.x) * 2.0), 1.0 - clamp(vLabel, 0.0, 1.0));
    vec3 paper = texture(uLabel, luv).rgb;
    paper *= 0.82 + 0.2 * diff + 0.05 * sin(vUv.x * 46.0);
    col = paper + vec3(1.0, 0.98, 0.9) * fres * 0.12 + vec3(1.0, 0.95, 0.82) * spec * 0.28;
  } else {
    // dark amber-brown glass with glossy highlights and glowing rim
    vec3 glass = vec3(0.33, 0.14, 0.045);
    vec3 glow = vec3(0.92, 0.58, 0.22);
    col = glass * (0.3 + 0.82 * diff) + glow * fres * 0.6 + vec3(1.0, 0.92, 0.78) * spec * 1.35;
    float band = smoothstep(0.55, 0.9, sin(vUv.x * 18.8496 + 0.7) * 0.5 + 0.5);
    col += vec3(1.0, 0.76, 0.42) * band * 0.07 * (0.4 + 0.6 * diff);
    // faint living shimmer on the glass
    col += glow * 0.025 * (0.5 + 0.5 * sin(uTime * 2.4 + y * 14.0));
  }
  outColor = vec4(col, 1.0);
}`;

export const GLASS_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;

void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  gl_Position = uViewProj * wp;
}`;

export const GLASS_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;

uniform vec3 uCamPos;
uniform vec3 uColor;

out vec4 outColor;

void main() {
  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.35, 0.9, 0.4));
  vec3 H = normalize(L + V);
  float diff = max(dot(N, L), 0.0);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.3);
  float spec = pow(max(dot(N, H), 0.0), 64.0);
  vec3 col = uColor * (0.34 + 0.85 * diff) + uColor * fres * 0.9;
  col += vec3(1.0, 0.97, 0.9) * spec * 1.15;
  col += vec3(0.28, 0.17, 0.06) * 0.12;
  outColor = vec4(col, 1.0);
}`;

// ------------------------------------------------ mushroom (red + white spots)
export const MUSHROOM_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aPart;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;
out float vPart;

void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vObjPos = aPosition;
  vWorldNormal = mat3(uModel) * aNormal;
  vPart = aPart;
  gl_Position = uViewProj * wp;
}`;

export const MUSHROOM_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;
in float vPart;

uniform vec3 uCamPos;
uniform float uTime;

out vec4 outColor;

float mHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

vec3 mHash3(vec3 p) {
  return fract(sin(vec3(
    dot(p, vec3(127.1, 311.7, 74.7)),
    dot(p, vec3(269.5, 183.3, 246.1)),
    dot(p, vec3(113.5, 271.9, 124.6))
  )) * 43758.5453);
}

// Round white toadstool spots: 3D cellular (Voronoi) dots evaluated on the
// normalised direction over the cap dome.
float mushroomSpots(vec3 dir) {
  vec3 p = dir * 2.55;
  vec3 ip = floor(p);
  vec3 fp = fract(p);
  float best = 1e9;
  float pick = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      for (int z = -1; z <= 1; z++) {
        vec3 g = vec3(float(x), float(y), float(z));
        vec3 o = mHash3(ip + g);
        vec3 r = g + o - fp;
        float d2 = dot(r, r);
        if (d2 < best) {
          best = d2;
          pick = o.x;
        }
      }
    }
  }
  float radius = mix(0.26, 0.36, fract(pick * 7.31));
  return 1.0 - smoothstep(radius - 0.045, radius + 0.035, sqrt(best));
}

void main() {
  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.35, 0.85, 0.4));
  float diff = max(dot(N, L), 0.0);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.2);

  vec3 col;
  if (vPart > 0.5 && vPart < 1.5) {
    // classic red cap with crisp white spots
    vec3 capDir = normalize(vObjPos - vec3(0.0, 0.46, 0.0));
    float spots = mushroomSpots(capDir);
    vec3 red = mix(vec3(0.62, 0.025, 0.035), vec3(0.97, 0.13, 0.09), 0.5 + 0.5 * capDir.y);
    red *= 0.88 + 0.16 * mHash(floor(vObjPos * 42.0));
    vec3 white = vec3(0.98, 0.96, 0.9);
    vec3 base = mix(red, white, spots);
    col = base * (0.44 + 0.72 * diff) + base * rim * 0.26;
    col += vec3(1.0, 0.94, 0.9) * spots * (0.08 + 0.06 * diff);
  } else if (vPart < 0.5) {
    // cream stem with soft vertical shading
    vec3 stem = vec3(0.94, 0.89, 0.77);
    float grain = 0.92 + 0.1 * mHash(floor(vObjPos * vec3(36.0, 12.0, 36.0)));
    col = stem * grain * (0.4 + 0.72 * diff) + stem * rim * 0.16;
    col *= 0.84 + 0.2 * smoothstep(0.0, 0.2, vObjPos.y);
  } else {
    // pale gills with radial ridges under the cap
    float ang = atan(vObjPos.z, vObjPos.x);
    float ridges = 0.82 + 0.18 * sin(ang * 28.0);
    vec3 gill = vec3(0.86, 0.8, 0.66) * ridges;
    col = gill * (0.34 + 0.56 * diff) + gill * rim * 0.1;
  }
  outColor = vec4(col, 1.0);
}`;

// ----------------------------------------------------------- stars solid ---
export const STAR_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 iOffset;
layout(location = 3) in vec4 iParams; // scale, phase, spinSpeed, tilt
layout(location = 4) in vec3 iColor;

uniform mat4 uViewProj;
uniform float uTime;

// Annihilator spacetime ripple: every star rides an outward-travelling sine
// wave  y = amp * sin(k * r - phase)  (phase = omega * age, amp has envelope).
uniform vec3 uWaveOrigin;
uniform float uWaveAmp;
uniform float uWaveK;
uniform float uWavePhase;

// Imploder: uImploderMode 0 = off, 1 = straight radial spherical suction into
// uImploderOrigin (no spin), 2 = outward burst from uImploderOrigin;
// uImploderT is the 0..1 phase progress. uStarFade (0..1) scales freshly
// generated stars in after the blast.
uniform vec3 uImploderOrigin;
uniform float uImploderMode;
uniform float uImploderT;
uniform float uStarFade;

out vec3 vWorldNormal;
out vec3 vColor;
out vec3 vWorldPos;
out float vPulse;

float waveLift(vec3 p) {
  if (uWaveAmp <= 1e-5) return 0.0;
  float r = distance(p, uWaveOrigin);
  return uWaveAmp * sin(uWaveK * r - uWavePhase);
}

mat3 rotY(float a) {
  float c = cos(a), s = sin(a);
  return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
}
mat3 rotZ(float a) {
  float c = cos(a), s = sin(a);
  return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
}

void main() {
  float bob = sin(uTime * 0.8 + iParams.y * 3.0) * 0.012;
  float tw = 0.76 + 0.24 * sin(uTime * 2.2 + iParams.y * 7.0);
  vec3 starPos = iOffset;
  float scaleMul = uStarFade;
  if (uImploderMode > 0.5) {
    vec3 rel = iOffset - uImploderOrigin;
    float t = clamp(uImploderT, 0.0, 1.0);
    if (uImploderMode < 1.5) {
      // straight radial spherical suction — stars converge on the player
      // without any spin/rotation.
      float pull = t * t;
      rel = rel * (1.0 - pull);
      starPos = uImploderOrigin + rel;
      scaleMul *= max(0.02, 1.0 - pull);
    } else {
      float outT = 1.0 - (1.0 - t) * (1.0 - t);
      float grow = min(1.0, outT * 4.0);
      float fadeOut = 1.0 - smoothstep(0.6, 1.0, t);
      starPos = uImploderOrigin + rel * (2.6 * outT);
      scaleMul *= (0.02 + 0.98 * grow) * fadeOut;
    }
  }
  float s = iParams.x * (0.92 + 0.08 * sin(uTime * 1.7 + iParams.y * 5.0)) * scaleMul;
  mat3 R = rotY(uTime * iParams.z + iParams.y) * rotZ(iParams.w);
  vec3 local = R * (aPosition * s);
  vec3 center = starPos + vec3(0.0, bob + waveLift(iOffset), 0.0);
  vWorldPos = center + local;
  vWorldNormal = R * aNormal;
  vColor = iColor * tw;
  vPulse = tw;
  gl_Position = uViewProj * vec4(vWorldPos, 1.0);
}`;

export const STAR_FS = `#version 300 es
precision highp float;

in vec3 vWorldNormal;
in vec3 vColor;
in vec3 vWorldPos;
in float vPulse;

uniform vec3 uCamPos;
out vec4 outColor;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  float ndl = abs(dot(N, normalize(vec3(0.3, 0.7, 0.5))));
  float facing = max(dot(N, V), 0.0);
  vec3 col = vColor * (0.52 + 0.48 * ndl);
  col += vec3(1.0, 0.95, 0.85) * pow(facing, 6.0) * 0.6 * vPulse;
  outColor = vec4(col, 1.0);
}`;

// ------------------------------------------------------------- star glow ---
export const GLOW_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 iOffset;
layout(location = 2) in vec4 iParams;
layout(location = 3) in vec3 iColor;

uniform mat4 uViewProj;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTime;

// Annihilator spacetime ripple (matches STAR_VS so star glow follows the star).
uniform vec3 uWaveOrigin;
uniform float uWaveAmp;
uniform float uWaveK;
uniform float uWavePhase;

// Imploder star suction/burst + new-star fade-in (matches STAR_VS).
uniform vec3 uImploderOrigin;
uniform float uImploderMode;
uniform float uImploderT;
uniform float uStarFade;

out vec2 vUv;
out vec3 vColor;
out float vPulse;
out float vFade;

float waveLift(vec3 p) {
  if (uWaveAmp <= 1e-5) return 0.0;
  float r = distance(p, uWaveOrigin);
  return uWaveAmp * sin(uWaveK * r - uWavePhase);
}

void main() {
  float tw = 0.65 + 0.35 * sin(uTime * 2.2 + iParams.y * 7.0);
  vec3 starPos = iOffset;
  float scaleMul = uStarFade;
  if (uImploderMode > 0.5) {
    vec3 rel = iOffset - uImploderOrigin;
    float t = clamp(uImploderT, 0.0, 1.0);
    if (uImploderMode < 1.5) {
      // straight radial spherical suction — no spin (matches STAR_VS).
      float pull = t * t;
      rel = rel * (1.0 - pull);
      starPos = uImploderOrigin + rel;
      scaleMul *= max(0.02, 1.0 - pull);
    } else {
      float outT = 1.0 - (1.0 - t) * (1.0 - t);
      float grow = min(1.0, outT * 4.0);
      float fadeOut = 1.0 - smoothstep(0.6, 1.0, t);
      starPos = uImploderOrigin + rel * (2.6 * outT);
      scaleMul *= (0.02 + 0.98 * grow) * fadeOut;
    }
  }
  float size = iParams.x * 4.4 * (0.9 + 0.1 * tw) * scaleMul;
  float bob = sin(uTime * 0.8 + iParams.y * 3.0) * 0.012;
  vec3 world = starPos + vec3(0.0, bob + waveLift(iOffset), 0.0)
             + (uCamRight * aCorner.x + uCamUp * aCorner.y) * size;
  vUv = aCorner;
  vColor = iColor;
  vPulse = tw;
  vFade = clamp(scaleMul, 0.0, 1.0);
  gl_Position = uViewProj * vec4(world, 1.0);
}`;

export const GLOW_FS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vColor;
in float vPulse;
in float vFade;
out vec4 outColor;

void main() {
  float d = length(vUv);
  float g = pow(max(0.0, 1.0 - d), 3.0);
  float fx = pow(max(0.0, 1.0 - abs(vUv.x) * 9.0), 2.0) * pow(max(0.0, 1.0 - abs(vUv.y)), 2.0);
  float fy = pow(max(0.0, 1.0 - abs(vUv.y) * 9.0), 2.0) * pow(max(0.0, 1.0 - abs(vUv.x)), 2.0);
  float intensity = g * 0.34 + (fx + fy) * 0.22;
  // additive light: rgb adds, alpha is left to the framebuffer
  outColor = vec4(vColor * intensity * vPulse * vFade, 0.0);
}`;

// ------------------------------------- glowing thruster / comet trail ribbon ---
// Camera-facing additive ribbons built on the CPU from trail history points.
// aUv.x runs 0 at the source (spaceship thruster nozzle / comet head) to 1 at
// the end of the tail; aUv.y runs -1..1 across the ribbon. The fragment shader
// draws a white-hot core near the source that shifts into the trail colour,
// with flowing turbulence and a soft fading, slightly wispy tip.
export const TRAIL_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aSeed;

uniform mat4 uViewProj;

out vec2 vUv;
out vec3 vColor;
out float vSeed;

void main() {
  vUv = aUv;
  vColor = aColor;
  vSeed = aSeed;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

export const TRAIL_FS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vColor;
in float vSeed;

uniform float uTime;

out vec4 outColor;

void main() {
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = abs(vUv.y);

  // cross-section: white-hot core + soft glow skirt
  float core = pow(max(0.0, 1.0 - v), 3.2);
  float skirt = pow(max(0.0, 1.0 - v), 1.25) * 0.55;

  // turbulent flicker flowing backwards along the plume
  float flow = uTime * 14.0 - u * 9.0 + vSeed * 17.0;
  float n = sin(flow + sin(u * 21.0 + vSeed * 9.0) * 1.3) * 0.5 + 0.5;
  float n2 = sin(flow * 1.7 + 2.1 + v * 6.0) * 0.5 + 0.5;
  float turb = 0.72 + 0.28 * n + 0.12 * n2;

  // brightness along the trail: bright near the source, tapering to the tip
  float along = pow(max(0.0, 1.0 - u), 1.35);
  float head = exp(-u * 14.0) * 1.7; // nozzle / comet-head flare
  float pulse = 0.86 + 0.14 * sin(uTime * 27.0 + vSeed * 31.0);

  // hot white near the source, shifting into the exhaust / comet colour
  vec3 hot = mix(vec3(1.0, 0.97, 0.92), vColor, smoothstep(0.0, 0.30, u));
  vec3 col = hot * core * (along * 1.5 + head) * turb * pulse;
  col += vColor * skirt * along * turb * 0.9;

  // wispy breakup at the tail end
  float tip = smoothstep(0.78, 1.0, u);
  col *= 1.0 - tip * (0.5 + 0.5 * n2) * (0.35 + 0.65 * v);

  // additive: rgb adds, alpha is left untouched for AR passthrough
  outColor = vec4(col, 0.0);
}`;

// --------------------------------------------------------------- lightning ---
// Additive camera-facing ribbon for animated chain-lightning bolts: hot white
// core, electric blue/violet glow skirt, fast crackle flicker and travelling
// sparks along uv.x.
export const LIGHTNING_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aSeed;

uniform mat4 uViewProj;

out vec2 vUv;
out vec3 vColor;
out float vSeed;

void main() {
  vUv = aUv;
  vColor = aColor;
  vSeed = aSeed;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

export const LIGHTNING_FS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vColor;
in float vSeed;

uniform float uTime;

out vec4 outColor;

void main() {
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = abs(vUv.y);
  float core = pow(max(0.0, 1.0 - v), 3.4);
  float glow = pow(max(0.0, 1.0 - v), 1.35);

  // erratic electrical flicker (two fast incommensurate oscillators)
  float f1 = sin(uTime * 67.0 + vSeed * 31.0 + u * 17.0);
  float f2 = sin(uTime * 43.0 - vSeed * 13.0 + u * 29.0 + 1.7);
  float flicker = 0.72 + 0.28 * (0.5 + 0.5 * f1) * (0.6 + 0.4 * (0.5 + 0.5 * f2));
  // bright pulses racing from source (u=0) to target (u=1)
  float sparks = 0.6 + 0.4 * sin(u * 34.0 - uTime * 52.0 + vSeed * 21.0);
  // hot attachment flares at both ends
  float ends = exp(-u * 10.0) + exp(-(1.0 - u) * 10.0);

  vec3 hot = vec3(1.0, 0.99, 0.97);
  vec3 col = hot * core * (1.5 + 0.6 * ends) * flicker * (0.75 + 0.25 * sparks);
  col += vColor * glow * (0.85 + 0.5 * ends) * flicker;
  col += vec3(0.55, 0.35, 1.0) * glow * 0.22 * (0.5 + 0.5 * f2);

  // additive light; alpha left untouched for AR passthrough
  outColor = vec4(col, 0.0);
}`;

// ----------------------------------------------------------------- beams ---
export const BEAM_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec4 aColor;

uniform mat4 uViewProj;

out vec2 vUv;
out vec4 vColor;

void main() {
  vUv = aUv;
  vColor = aColor;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

export const BEAM_FS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec4 vColor;
out vec4 outColor;

void main() {
  float across = abs(vUv.x * 2.0 - 1.0);
  float core = pow(1.0 - across, 3.0);
  float halo = pow(1.0 - across, 1.3) * 0.35;
  vec3 col = vColor.rgb * (core * 1.5 + halo) + vec3(1.0) * core * core * 0.55;
  outColor = vec4(col * vColor.a, 0.0);
}`;

// ------------------------------------------------------ weapon powerups -----
export const POWERUP_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;
out vec3 vObjNormal;

void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  vObjPos = aPosition;
  vObjNormal = aNormal;
  gl_Position = uViewProj * wp;
}`;

// Coloured metallic car-paint material for the weapon powerup crystals, with
// per-weapon procedural material detail (see src/crystal_textures.js for the
// 156-weapon style table). Keeps the weapon colour as the paint base and layers:
//   * basecoat with "flop" (bright face-on, deeper at grazing angles),
//   * tinted metallic base reflection from an equirectangular studio env map
//     (soft mip level + broken up by tiny per-flake micro-normals),
//   * clearcoat mirror reflections of the env map's softboxes/ring lights
//     with Fresnel weighting and roughness breakup,
//   * sharp direct-light clearcoat glint + metallic flake sparkle specks,
//   * one of 15 object-space triplanar procedural detail families (wood grain,
//     brushed metal, hammered dimples, reptile scales, magma cracks, frost,
//     water/bubbles, confection swirls/sprinkles, nebula/stars, circuit traces,
//     origami facets, floral petals, fur, gem facets, energy filaments),
//   * height-gradient bump normals derived from dFdx/dFdy (no extra geometry),
//   * complementary accent tinting, thin-film iridescence and pulsing emissive
//     veins for readable, high-contrast pickups.
// Research: procedural fBm/Worley/domain-warped materials (mysimulator.uk,
// The Book of Shaders / Inigo Quilez), derivative bump mapping
// (ben3d.ca/blog/bump-maps-need-units), clearcoat/iridescence flake layering
// (4rknova.com foil-sticker), and stylized pickup readability (aigamedev.ai).
export const POWERUP_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;
in vec3 vObjNormal;

uniform vec3 uCamPos;
uniform vec3 uColor;
uniform vec3 uAccent;
uniform float uTime;
uniform float uHighlight;
uniform float uPattern;
uniform float uSeed;
uniform sampler2D uEnvMap;

out vec4 outColor;

const float PI = 3.14159265;
const float TAU = 6.2831853;

vec2 dirToEquirect(vec3 d) {
  d = normalize(d);
  float u = atan(d.z, d.x) / (2.0 * PI) + 0.5;
  float v = asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5;
  return vec2(u, v);
}

vec3 sampleEnv(vec3 d, float lod) {
  return textureLod(uEnvMap, dirToEquirect(d), lod).rgb;
}

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

vec3 hash33(vec3 p) {
  return vec3(
    hash31(p + vec3(1.7, 9.2, 3.1)),
    hash31(p + vec3(8.3, 2.8, 5.4)),
    hash31(p + vec3(4.1, 6.6, 0.9))
  );
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return v;
}

// Worley / cellular noise: distance to the nearest (F1) and second-nearest
// (F2) feature points. F1 gives domes/cells, F2-F1 gives cracks/scale ridges.
vec2 worley2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 nb = vec2(float(x), float(y));
      vec2 cell = i + nb;
      vec2 jitter = vec2(hash21(cell + 1.3), hash21(cell + 7.7));
      vec2 r = nb + jitter - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
    }
  }
  return sqrt(vec2(d1, d2));
}

struct Pat {
  float h;     // height / occlusion detail (feeds the bump normal + shading)
  float tint;  // secondary colour mix mask (blends paint toward uAccent)
  float glow;  // emissive veins / sparkles / stars
  float rough; // clearcoat roughness breakup (0 = mirror, 1 = matte)
};

Pat pat2(vec2 p, float id, float seed, float t) {
  // 0: classic metallic car-paint micro grain (bananas, chain, fallback)
  if (id < 0.5) {
    float g = fbm2(p * vec2(5.0, 2.2) + seed);
    return Pat(0.45 + 0.25 * g, g * 0.3, 0.0, 0.12);
  }
  // 1: wood - warped growth rings + elongated grain pores
  if (id < 1.5) {
    float warp = fbm2(p * 0.9 + seed * 1.7);
    float rings = sin(length(p * vec2(1.7, 0.75)) * 15.0 + warp * 6.0 + seed);
    float grain = fbm2(vec2(p.x * 15.0 + warp * 3.0, p.y * 1.8) + seed);
    float h = 0.58 * (0.5 + 0.5 * rings) + 0.42 * grain;
    return Pat(h, 0.5 + 0.5 * rings, 0.0, 0.55);
  }
  // 2: brushed metal - long anisotropic streaks + fine parallel lines
  if (id < 2.5) {
    float streak = fbm2(vec2(p.x * 26.0 + seed * 3.0, p.y * 2.0));
    float lines = 0.5 + 0.5 * sin(p.y * 42.0 + streak * 7.0 + seed);
    float h = 0.6 * lines + 0.4 * streak;
    return Pat(h, smoothstep(0.32, 0.82, streak), 0.0, 0.28);
  }
  // 3: hammered metal - dimpled Worley domes with raised rims
  if (id < 3.5) {
    vec2 w = worley2(p * 3.6 + seed);
    float dome = smoothstep(0.0, 0.55, w.x);
    float rim = 1.0 - smoothstep(0.04, 0.14, w.y - w.x);
    float h = 0.78 * dome + 0.22 * rim;
    return Pat(h, rim, 0.0, 0.35);
  }
  // 4: reptile / fish scales - staggered Worley rows with ridge edges
  if (id < 4.5) {
    vec2 q = p * vec2(3.4, 5.2);
    q.x += 0.5 * floor(q.y) + seed;
    vec2 w = worley2(q);
    float ridge = 1.0 - smoothstep(0.04, 0.13, w.y - w.x);
    float dome = smoothstep(0.0, 0.5, w.x);
    float h = 0.68 * dome + 0.32 * ridge;
    return Pat(h, ridge * 0.85 + dome * 0.3, ridge * 0.08, 0.3);
  }
  // 5: magma / ember rock - domain-warped fBm with glowing cracks
  if (id < 5.5) {
    vec2 q = p * 1.9 + seed * 2.0;
    vec2 warp = vec2(fbm2(q + vec2(1.7, 9.2)), fbm2(q + vec2(8.3, 2.8)));
    float n = fbm2(q + warp * 2.2 + vec2(t * 0.05, -t * 0.035));
    float crack = 1.0 - smoothstep(0.025, 0.085, abs(n - 0.5));
    float pulse = 0.65 + 0.35 * sin(t * 3.0 + n * 18.0);
    return Pat(n, 1.0 - crack * 0.6, crack * pulse, 0.5);
  }
  // 6: frost / ice - crystalline Worley cracks, rime and twinkling glints
  if (id < 6.5) {
    vec2 w = worley2(p * 4.4 + seed);
    float cracks = 1.0 - smoothstep(0.025, 0.1, w.y - w.x);
    float frost = fbm2(p * 11.0 + seed);
    float sparkle = smoothstep(0.84, 0.98, fbm2(p * 19.0 + w.x * 3.0 + seed));
    float h = 0.55 * frost + 0.45 * (1.0 - smoothstep(0.0, 0.3, w.x));
    return Pat(h, cracks * 0.8 + sparkle * 0.45, sparkle * 0.85 + cracks * 0.12, 0.2);
  }
  // 7: water / bubbles - drifting caustic waves + foam bubble rings
  if (id < 7.5) {
    vec2 q = p * 2.6 + vec2(seed * 1.7, seed * 0.9 + t * 0.12);
    float wave = sin(q.x * 2.4 + fbm2(q * 1.3) * 4.5 + q.y * 1.8);
    float caust = abs(wave);
    vec2 w = worley2(q * 1.7 + seed);
    float bubbles = (1.0 - smoothstep(0.04, 0.15, abs(w.x - 0.28))) + (1.0 - smoothstep(0.02, 0.07, w.y - w.x)) * 0.55;
    float h = 0.58 * (1.0 - caust) + 0.42 * bubbles;
    return Pat(h, caust * 0.55 + bubbles * 0.45, bubbles * 0.32, 0.12);
  }
  // 8: confection / food - glossy candy swirls + sprinkles / seeds
  if (id < 8.5) {
    vec2 q = p * 2.6 + seed;
    float swirl = 0.5 + 0.5 * sin(q.x * 2.8 + sin(q.y * 2.2 + seed * 3.0) * 1.6);
    vec2 sg = floor(q * 11.0);
    float rnd = hash21(sg);
    vec2 sp = fract(q * 11.0) - vec2(0.25 + 0.5 * hash21(sg + 3.1), 0.25 + 0.5 * hash21(sg + 7.7));
    float sprinkle = step(0.93, rnd) * smoothstep(0.42, 0.08, length(sp));
    float h = 0.62 * swirl + 0.38 * sprinkle;
    return Pat(h, swirl, sprinkle * 1.3, 0.16);
  }
  // 9: cosmic - domain-warped nebula clouds + sparse bright stars
  if (id < 9.5) {
    vec2 q = p * 1.9 + seed * 1.3;
    vec2 warp = vec2(fbm2(q * 0.8 + 2.1), fbm2(q * 0.8 + 7.7));
    float neb = fbm2(q * 1.3 + warp * 2.6);
    vec2 sc = q * 9.0;
    float star = step(0.955, hash21(floor(sc))) * smoothstep(0.42, 0.04, length(fract(sc) - 0.5));
    float h = 0.4 * neb + 0.6 * star;
    return Pat(h, neb, star * 1.9 + smoothstep(0.6, 0.9, neb) * 0.16, 0.18);
  }
  // 10: circuit board - grid traces, solder nodes, glowing data paths
  if (id < 10.5) {
    vec2 q = p * 4.2 + seed;
    vec2 f = fract(q);
    vec2 n = floor(q);
    float hLine = (1.0 - smoothstep(0.03, 0.085, abs(f.y - 0.5))) * step(0.5, hash21(n + vec2(floor(f.x * 2.0), 4.0)));
    float vLine = (1.0 - smoothstep(0.03, 0.085, abs(f.x - 0.5))) * step(0.5, hash21(n + vec2(9.0, floor(f.y * 2.0))));
    float trace = max(hLine, vLine);
    float node = smoothstep(0.17, 0.05, length(f - 0.5));
    float h = 0.45 + 0.4 * trace + 0.15 * node;
    return Pat(h, max(trace, node), trace * 0.85 + node * 0.55, 0.15);
  }
  // 11: origami / paper - creased triangular facets + paper fibres
  if (id < 11.5) {
    vec2 q = p * 3.4 + seed;
    vec2 f = abs(fract(q) - 0.5);
    float facet = max(max(f.x, f.y), 1.0 - (f.x + f.y));
    float crease = smoothstep(0.42, 0.5, max(f.x, f.y)) + smoothstep(0.4, 0.5, f.x + f.y) * 0.6;
    float fiber = fbm2(p * 22.0 + seed);
    float h = 0.55 * facet + 0.25 * fiber + 0.2 * crease;
    return Pat(h, clamp(crease * 0.65 + fiber * 0.35, 0.0, 1.0), 0.0, 0.6);
  }
  // 12: floral / botanical - radial petals, veins and a glowing heart
  if (id < 12.5) {
    vec2 q = p * 2.2 + seed * 1.7;
    float ang = atan(q.y, q.x);
    float rad = length(q);
    float petals = 0.5 + 0.5 * sin(ang * 7.0 + sin(rad * 4.0 + seed * 6.0) * 2.0);
    float vein = 0.5 + 0.5 * sin(ang * 28.0 + rad * 8.0);
    float center = exp(-rad * rad * 3.0);
    float h = 0.5 * petals * (1.0 - rad * 0.22) + 0.25 * vein + 0.25 * center;
    return Pat(h, petals * 0.65 + vein * 0.22, center * 0.28, 0.25);
  }
  // 13: fur / feathers - combed strands + soft undercoat noise
  if (id < 13.5) {
    vec2 q = vec2(p.x * 13.0 + fbm2(p * 2.0 + seed) * 3.0, p.y * 3.0);
    float strands = fbm2(q + seed * 4.0);
    float fine = vnoise(q * 2.6 + seed);
    float h = 0.65 * strands + 0.35 * fine;
    return Pat(h, smoothstep(0.34, 0.8, strands), 0.0, 0.55);
  }
  // 14: gem / prism - faceted Worley cells, caustic edges and glints
  if (id < 14.5) {
    vec2 q = p * 2.6 + seed;
    vec2 w = worley2(q * 1.9);
    float facet = smoothstep(0.0, 0.45, w.x);
    float edge = 1.0 - smoothstep(0.02, 0.075, w.y - w.x);
    float glint = pow(0.5 + 0.5 * sin((w.x + fbm2(q * 3.6)) * 18.0 + t * 1.4), 8.0);
    float h = 0.45 * facet + 0.35 * edge + 0.2 * glint;
    return Pat(h, edge * 0.65 + facet * 0.25, glint * 0.8 + edge * 0.12, 0.08);
  }
  // 15: energy / plasma - animated warped filaments and hot cores
  vec2 q = p * 2.4 + seed * 1.6;
  vec2 warp = vec2(fbm2(q + vec2(0.0, t * 0.06)), fbm2(q + vec2(5.2, 1.3 - t * 0.045)));
  float n = fbm2(q + warp * 2.4);
  float filament = 1.0 - smoothstep(0.015, 0.075, abs(n - 0.5));
  float core = smoothstep(0.35, 0.85, 1.0 - abs(n - 0.5) * 2.0);
  float pulse = 0.7 + 0.3 * sin(t * 5.0 + n * 16.0);
  float h = 0.5 * n + 0.5 * filament;
  return Pat(h, core * 0.5 + filament * 0.5, filament * pulse * 1.5 + core * pulse * 0.35, 0.15);
}

// Object-space triplanar blend (texture sticks to the spinning crystal, no UVs
// needed): the dominant object-axis projections are weighted by the object
// normal and their height/tint/glow/roughness fields combined.
Pat triPattern(vec3 p, float id, float seed, float t) {
  vec3 an = abs(normalize(vObjNormal));
  vec3 aw = an * an * an;
  aw /= max(aw.x + aw.y + aw.z, 1e-4);
  Pat x = pat2(p.yz, id, seed, t);
  Pat y = pat2(p.xz, id, seed + 17.3, t);
  Pat z = pat2(p.xy, id, seed + 31.7, t);
  return Pat(
    x.h * aw.x + y.h * aw.y + z.h * aw.z,
    x.tint * aw.x + y.tint * aw.y + z.tint * aw.z,
    x.glow * aw.x + y.glow * aw.y + z.glow * aw.z,
    x.rough * aw.x + y.rough * aw.y + z.rough * aw.z
  );
}

// Helpers for the 2-pixel crystal texture blur kernel.
Pat patZero() { return Pat(0.0, 0.0, 0.0, 0.0); }
void patAccum(inout Pat acc, Pat s, float w) {
  acc.h += s.h * w;
  acc.tint += s.tint * w;
  acc.glow += s.glow * w;
  acc.rough += s.rough * w;
}

void main() {
  vec3 N0 = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 paint = uColor;
  float patOn = smoothstep(0.5, 1.5, uPattern);

  // per-weapon object-space procedural material detail at 2x resolution
  // (double the pattern sampling frequency: vObjPos * 2.6), blurred by
  // 3 screen pixels (50% softer than the old 2 px blur) with an isotropic
  // 9-tap Gaussian kernel (3x3, spacing 3 px: center 0.25, edge 0.125,
  // corner 0.0625) so the pattern reads smooth instead of pixelated/noisy.
  // dFdx/dFdy of the pattern coordinate give the exact object-space footprint
  // of one screen pixel.
  const float CRYSTAL_BLUR_PX = 3.0;
  vec3 patPos = vObjPos * 2.6;
  vec3 patDx = dFdx(patPos) * CRYSTAL_BLUR_PX;
  vec3 patDy = dFdy(patPos) * CRYSTAL_BLUR_PX;
  Pat pat = patZero();
  if (uPattern > 0.5) {
    patAccum(pat, triPattern(patPos, uPattern, uSeed, uTime), 0.25);
    patAccum(pat, triPattern(patPos + patDx, uPattern, uSeed, uTime), 0.125);
    patAccum(pat, triPattern(patPos - patDx, uPattern, uSeed, uTime), 0.125);
    patAccum(pat, triPattern(patPos + patDy, uPattern, uSeed, uTime), 0.125);
    patAccum(pat, triPattern(patPos - patDy, uPattern, uSeed, uTime), 0.125);
    patAccum(pat, triPattern(patPos + patDx + patDy, uPattern, uSeed, uTime), 0.0625);
    patAccum(pat, triPattern(patPos + patDx - patDy, uPattern, uSeed, uTime), 0.0625);
    patAccum(pat, triPattern(patPos - patDx + patDy, uPattern, uSeed, uTime), 0.0625);
    patAccum(pat, triPattern(patPos - patDx - patDy, uPattern, uSeed, uTime), 0.0625);
  } else {
    pat = triPattern(patPos, uPattern, uSeed, uTime);
  }

  // Height-gradient bump normal (screen-space derivatives, no geometry cost).
  // Bump depth is 12.5% of the original strength (75% less bumpy, then 50%
  // less bumpy again).
  vec3 dpx = dFdx(vWorldPos);
  vec3 dpy = dFdy(vWorldPos);
  float dhx = dFdx(pat.h);
  float dhy = dFdy(pat.h);
  vec3 rx = cross(dpy, N0);
  vec3 ry = cross(N0, dpx);
  float det = dot(dpx, rx);
  float areaBound = length(dpx) * length(dpy);
  vec3 N = N0;
  if (areaBound > 1e-8 && abs(det) > 1e-6 * areaBound) {
    vec3 grad = (dhx * rx + dhy * ry) / det;
    grad = clamp(grad * (0.0015 + 0.00625 * patOn), vec3(-1.3), vec3(1.3));
    N = normalize(N0 - grad);
  }

  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float pint = clamp(pat.tint, 0.0, 1.0);
  float rough = clamp(pat.rough, 0.0, 0.9) * patOn;

  // Primary + complementary accent paint layered by the pattern's tint mask.
  vec3 detailCol = mix(paint, uAccent, 0.32 + 0.38 * pint);
  paint = mix(paint, detailCol, patOn * (0.45 + 0.35 * pint));
  vec3 accentGlow = mix(uAccent, vec3(1.0), 0.35);

  // metallic flakes: tiny cell-based micro-facets tilt the reflection
  vec3 cell = floor(vObjPos * 95.0 + vec3(uSeed * 1.7, uSeed * 2.3, uSeed * 0.9));
  float rnd = hash31(cell);
  vec3 jitter = hash33(cell) - 0.5;
  vec3 Nf = normalize(N + jitter * 0.24 * (0.45 + 0.55 * rnd));
  vec3 R = reflect(-V, N);
  vec3 Rf = reflect(-V, Nf);

  vec3 envCoat = sampleEnv(R, 0.0); // mirror clearcoat reflections (softboxes, ring lights)
  vec3 envFlake = sampleEnv(Rf, 1.0 + rough * 1.4); // broken-up metallic flake glints
  vec3 envSoft = sampleEnv(R, 2.2 + rough); // broad studio ambience

  float fres5 = pow(1.0 - ndv, 5.0);
  float fres2 = pow(1.0 - ndv, 2.0);

  vec3 L = normalize(vec3(0.35, 0.75, 0.55));
  vec3 H = normalize(L + V);
  float ndl = max(dot(N, L), 0.0);
  float ndh = max(dot(N, H), 0.0);

  // basecoat: rich coloured metallic paint with flop toward the edges
  float flop = mix(1.32, 0.5, pow(1.0 - ndv, 0.85));
  vec3 col = paint * (0.18 + 0.36 * ndl) * flop;

  // pattern height adds subtle crevice occlusion / ridge highlights (75% less
  // height contrast than the original 0.72..1.16 range, then 50% less again)
  col *= mix(1.0, 0.965 + 0.055 * clamp(pat.h, 0.0, 1.0), patOn);

  // metallic base reflection: soft studio light tinted by the paint colour
  float flakeMask = 0.78 + 0.38 * rnd;
  float metalFres = 0.46 + 0.54 * fres2;
  col += paint * envSoft * 1.15 * metalFres * (1.0 - 0.3 * rough);
  col += paint * envFlake * (0.36 * flakeMask) * metalFres;

  // clearcoat: sharp, mostly neutral mirror reflections + strong grazing Fresnel
  float coatFres = 0.1 + 0.9 * fres5 + 0.3 * fres2;
  col += mix(vec3(1.0), paint, 0.12) * envCoat * coatFres * 2.0 * (1.0 - 0.55 * rough);
  // broad gloss sweep from the overhead ring/softboxes, softly tinted by paint
  col += mix(paint, vec3(1.0), 0.55) * envSoft * (0.28 + 0.5 * fres2) * (1.0 - 0.35 * rough);

  // direct key-light glint (sharp clearcoat hotspot + soft sheen)
  float specSharp = pow(ndh, 140.0) * 1.55 * (1.0 - 0.6 * rough);
  float specSoft = pow(ndh, 24.0) * 0.2;
  col += vec3(1.0, 0.97, 0.9) * (specSharp + specSoft) * (0.6 + 0.4 * flakeMask);

  // metallic flake sparkle: sparse bright specks catching the studio lights
  float envLum = dot(envFlake, vec3(0.3333));
  float sparkle = smoothstep(0.9, 0.99, rnd) * (0.25 + 0.75 * fres2) * (0.3 + 0.7 * envLum);
  col += mix(paint, vec3(1.0), 0.45) * sparkle * 0.8 * (1.0 - 0.45 * rough);

  // thin-film iridescence (strongest on gem / energy / smooth patterns)
  float film = pow(1.0 - ndv, 2.0);
  vec3 irid = 0.5 + 0.5 * cos(TAU * (film * 1.2 + pint * 0.55 + vec3(0.0, 0.33, 0.67)));
  float iridAmt = (0.1 + 0.34 * patOn * (1.0 - rough)) * (0.75 + 0.25 * sin(uTime * 2.2 + uSeed * 5.0));
  col += mix(paint, irid, 0.6) * film * iridAmt;

  // pattern emissive veins / stars / circuits / sparkles
  float glowPulse = 0.72 + 0.28 * sin(uTime * 5.0 + uSeed * 11.0 + vObjPos.y * 4.0);
  col += accentGlow * clamp(pat.glow, 0.0, 2.0) * patOn * glowPulse * 0.95;

  // gentle living pulse
  col *= 0.96 + 0.04 * sin(uTime * 4.5);

  // cyan targeting highlight
  col += vec3(0.4, 0.9, 1.0) * fres2 * uHighlight * (0.75 + 0.3 * sin(uTime * 9.0));
  col += vec3(1.0, 0.97, 0.9) * fres5 * uHighlight * 0.35;

  // soft highlight compression
  col = col / (1.0 + col * 0.2);
  outColor = vec4(col, 1.0);
}`;

// ---------------------------------------------------- spaceship enemies -----
export const SHIP_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aGlow;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;
out vec3 vColor;
out float vGlow;

void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  vObjPos = aPosition;
  vColor = aColor;
  vGlow = aGlow;
  gl_Position = uViewProj * wp;
}`;

// Procedural weathered / rusty spaceship material (object-space, so the
// texture sticks to the hull): paint chipping, rust patches & speckles,
// panel seams with rivets, grime, scratches and a gritty bump normal.
export const SHIP_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;
in vec3 vColor;
in float vGlow;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uHighlight;
uniform float uPaint; // airbrush purple paint coverage 0..1 (cosmetic)
uniform float uClean; // Power Spray washing 0..1: 1 = wash away ALL rust, grime, chips and scratches
uniform mat4 uModel; // rotation part is used to orient the bump gradient

out vec4 outColor;

float sHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float sNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = sHash(i);
  float n100 = sHash(i + vec3(1.0, 0.0, 0.0));
  float n010 = sHash(i + vec3(0.0, 1.0, 0.0));
  float n110 = sHash(i + vec3(1.0, 1.0, 0.0));
  float n001 = sHash(i + vec3(0.0, 0.0, 1.0));
  float n101 = sHash(i + vec3(1.0, 0.0, 1.0));
  float n011 = sHash(i + vec3(0.0, 1.0, 1.0));
  float n111 = sHash(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

float sFbm(vec3 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amp * sNoise(p);
    p = p * 2.07 + vec3(7.3, 3.1, 9.7);
    amp *= 0.5;
  }
  return sum / 0.9375;
}

void main() {
  vec3 Nbase = normalize(vWorldNormal);
  if (!gl_FrontFacing) Nbase = -Nbase;
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.3, 0.8, 0.5));
  vec3 H = normalize(L + V);

  vec3 op = vObjPos; // ship-local metres
  vec3 base = vColor;

  // ---------------------------------------------------- material probes ----
  float nLarge = sFbm(op * 7.0 + 3.1); // broad grime / rust zones
  float nMid = sFbm(op * 19.0 + 11.7); // medium mottling & paint wear
  float nFine = sFbm(op * 58.0 + 5.3); // fine grit / rust grain
  float nMicro = sNoise(op * 150.0); // pitting

  // triplanar-style panel grid (squares 8-9 per metre ~ 11-12 cm plates)
  vec3 absN = abs(Nbase);
  vec2 uv;
  if (absN.y >= absN.x && absN.y >= absN.z) uv = vec2(op.x, op.z) * 8.5;
  else if (absN.x >= absN.z) uv = vec2(op.z, op.y) * 8.5;
  else uv = vec2(op.x, op.y) * 8.5;

  vec2 cell = fract(uv) - 0.5;
  float edgeDist = 0.5 - max(abs(cell.x), abs(cell.y)); // 0 at panel border
  float seam = 1.0 - smoothstep(0.0, 0.032, edgeDist); // dark groove
  float seamWide = 1.0 - smoothstep(0.0, 0.11, edgeDist); // grime halo around seams

  // rivets near the panel corners
  vec2 rv = abs(cell) - 0.39;
  float rivet = 1.0 - smoothstep(0.025, 0.052, length(rv));

  // ------------------------------------------------------ wear & rust ------
  float chips = smoothstep(0.57, 0.72, nMid * 0.62 + nFine * 0.48 + seam * 0.28 + rivet * 0.35);
  float under = clamp(0.5 - Nbase.y * 0.5, 0.0, 1.0); // 1 = facing the floor

  float rustField = nLarge * 0.52 + nMid * 0.30 + nFine * 0.18 + seamWide * 0.14 + rivet * 0.22 + under * 0.10 + chips * 0.12;
  // 50% less rust than the original tuning: higher thresholds roughly halve
  // the rusted area and the blend factor is slightly reduced as well.
  float rust = smoothstep(0.585, 0.725, rustField);

  vec3 rustDark = vec3(0.24, 0.105, 0.05);
  vec3 rustMid = vec3(0.55, 0.25, 0.09);
  vec3 rustBright = vec3(0.8, 0.43, 0.16);
  vec3 rustCol = mix(rustDark, rustMid, smoothstep(0.25, 0.75, nFine));
  rustCol = mix(rustCol, rustBright, smoothstep(0.6, 0.85, nMid) * 0.8);
  rustCol *= 0.86 + 0.28 * nMicro;

  vec3 metal = vec3(0.58, 0.59, 0.63) * (0.72 + 0.42 * nFine); // exposed bare alloy

  // grime darkens paint in broad blotches and near panel seams
  float grime = smoothstep(0.3, 0.85, nLarge * 0.72 + nMid * 0.28 + under * 0.18);
  base *= mix(1.0, 0.58, grime * 0.62);
  base *= 1.0 - seam * 0.62 - seamWide * 0.16;

  // fine horizontal-ish scratches / scuffs exposing bright metal
  float scratch = sNoise(vec3(op.x * 95.0, op.y * 7.0 + op.z * 3.0, op.z * 95.0));
  scratch = smoothstep(0.64, 0.72, scratch) * smoothstep(0.42, 0.7, nLarge);
  base = mix(base, metal, clamp(chips * 0.72 + scratch * 0.45, 0.0, 1.0));

  // rivets catch a bit of light metal / grime (with only a touch of rust)
  base = mix(base, mix(metal * 1.12, rustCol, 0.16), rivet * 0.85);

  // rust overlays paint, chips and seam halos (50% reduced coverage/strength)
  base = mix(base, rustCol, rust * 0.84);

  // scattered rust speckles / pitting (also halved)
  float speck = smoothstep(0.78, 0.9, nMicro) * smoothstep(0.4, 0.78, nMid);
  base = mix(base, rustCol * 0.9, speck * 0.3);
  base *= 1.0 - speck * 0.06;

  // -------------------------------------------------- bump-mapped grit ----
  float be = 0.0035;
  float b0 = sFbm(op * 30.0);
  vec3 grad = vec3(
    sFbm((op + vec3(be, 0.0, 0.0)) * 30.0) - b0,
    sFbm((op + vec3(0.0, be, 0.0)) * 30.0) - b0,
    sFbm((op + vec3(0.0, 0.0, be)) * 30.0) - b0
  ) / be;
  // panel seam grooves tilt the normal slightly as well
  grad += vec3(nMid - 0.5) * 0.8;
  vec3 N = normalize(Nbase - mat3(uModel) * grad * 0.035 * (0.5 + rust * 0.8));
  if (!gl_FrontFacing) N = -N;

  // ------------------------------------------------------------ shading ----
  float diff = max(dot(N, L), 0.0);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);
  float rough = clamp(rust * 0.75 + (1.0 - nFine) * 0.35 + seam * 0.25, 0.0, 1.0);
  float specPow = mix(46.0, 7.0, rough);
  float spec = pow(max(dot(N, H), 0.0), specPow) * mix(0.5, 0.07, rough) * (0.35 + 0.65 * diff);

  vec3 col = base * (0.36 + 0.86 * diff) + base * fres * 0.28;
  col += vec3(0.88, 0.92, 1.0) * spec;

  if (vGlow > 0.5) {
    // engine / running lights: self-lit, pulsing, slightly uneven glass/metal
    float pulse = 0.82 + 0.18 * sin(uTime * 6.5 + op.x * 34.0 + op.z * 19.0);
    col = vColor * (1.0 + 0.42 * pulse) * (0.86 + 0.28 * nFine);
    col += vec3(1.0) * 0.2 * pulse;
  }

  // Power Spray washed-clean hull (uClean 0..1): ALL rust, grime, paint chips,
  // scratches, speckles and seam dirt are washed away, leaving spotless glossy
  // factory paint with only crisp subtle panel seams; engine glow blocks keep
  // their self-lit look.
  float cleanK = clamp(uClean, 0.0, 1.0);
  if (cleanK > 0.001 && vGlow <= 0.5) {
    vec3 fresh = vColor * 1.06;
    fresh *= 1.0 - seam * 0.30 - seamWide * 0.04;
    float cDiff = max(dot(Nbase, L), 0.0);
    float cSpec = pow(max(dot(Nbase, normalize(L + V)), 0.0), 72.0) * 0.6;
    float cFres = pow(1.0 - max(dot(Nbase, V), 0.0), 2.4);
    vec3 cleanCol = fresh * (0.46 + 0.86 * cDiff) + fresh * cFres * 0.24 + vec3(0.92, 0.96, 1.0) * cSpec;
    col = mix(col, cleanCol, cleanK);
  }

  // Airbrush purple paint overlay on the hull (blotchy glossy purple; engine
  // glow blocks stay unpainted)
  if (uPaint > 0.001) {
    float ppn = sFbm(op * 14.0 + 5.0);
    float ppn2 = sFbm(op * 31.0 + 9.0);
    float pth = 1.02 - uPaint * 1.0;
    float pcover = smoothstep(pth, pth + 0.16, ppn + ppn2 * 0.25);
    vec3 paint = mix(vec3(0.42, 0.08, 0.74), vec3(0.8, 0.3, 1.0), ppn2);
    paint = paint * (0.34 + 0.8 * diff) + vec3(0.88, 0.92, 1.0) * spec * 0.8;
    float hullOnly = 1.0 - smoothstep(0.4, 0.6, vGlow);
    col = mix(col, paint, pcover * 0.94 * hullOnly);
  }

  // cyan targeting highlight
  col += vec3(0.45, 0.9, 1.0) * fres * uHighlight * (0.85 + 0.3 * sin(uTime * 9.0));
  col += vec3(0.2, 0.6, 1.0) * uHighlight * 0.06;
  outColor = vec4(col, 1.0);
}`;

// --------------------------------------------- explosion fireball sprites ---
// Animated sprite-sheet billboards (explosion fireballs AND looping flame
// tongues for the flamethrower / burning targets — same shader, two atlases).
export const FIREBALL_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 iCenter;
layout(location = 2) in vec4 iParams; // size, progress, rotBase, rotSpin
layout(location = 3) in float iAlpha;

uniform mat4 uViewProj;
uniform vec3 uCamRight;
uniform vec3 uCamUp;

out vec2 vUv;
out float vProgress;
out float vAlpha;

void main() {
  float size = iParams.x;
  float progress = iParams.y;
  float ang = iParams.z + progress * iParams.w;
  float c = cos(ang);
  float s = sin(ang);
  vec2 rc = vec2(aCorner.x * c - aCorner.y * s, aCorner.x * s + aCorner.y * c);
  vec3 world = iCenter + (uCamRight * rc.x + uCamUp * rc.y) * (size * 0.5);
  vUv = aCorner * 0.5 + 0.5;
  vProgress = progress;
  vAlpha = iAlpha;
  gl_Position = uViewProj * vec4(world, 1.0);
}`;

export const FIREBALL_FS = `#version 300 es
precision highp float;

uniform sampler2D uAtlas;
uniform float uFrames;
uniform vec2 uGrid;       // columns, rows
uniform vec2 uAtlasSize;  // pixels
uniform float uFrameSize; // pixels

in vec2 vUv;
in float vProgress;
in float vAlpha;
out vec4 outColor;

void main() {
  float f = clamp(floor(clamp(vProgress, 0.0, 0.9999) * uFrames), 0.0, uFrames - 1.0);
  float cx = mod(f, uGrid.x);
  float cy = floor(f / uGrid.x);
  // half-texel inset so linear filtering never bleeds into neighbouring frames
  vec2 local = vUv * (uFrameSize - 1.0) + 0.5;
  vec2 uv = (vec2(cx, cy) * uFrameSize + local) / uAtlasSize;
  // premultiplied RGBA atlas; per-sprite opacity fades flames in and out
  outColor = texture(uAtlas, uv) * vAlpha;
}`;

// --------------------------------------------------------- smoke trail ------
export const SMOKE_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 iCenter;
layout(location = 2) in vec4 iParams; // size, rotation, alpha, frame

uniform mat4 uViewProj;
uniform vec3 uCamRight;
uniform vec3 uCamUp;

out vec2 vUv;
out float vAlpha;
out float vFrame;

void main() {
  float size = iParams.x;
  float ang = iParams.y;
  float c = cos(ang);
  float s = sin(ang);
  vec2 rc = vec2(aCorner.x * c - aCorner.y * s, aCorner.x * s + aCorner.y * c);
  vec3 world = iCenter + (uCamRight * rc.x + uCamUp * rc.y) * (size * 0.5);
  vUv = aCorner * 0.5 + 0.5;
  vAlpha = iParams.z;
  vFrame = iParams.w;
  gl_Position = uViewProj * vec4(world, 1.0);
}`;

export const SMOKE_FS = `#version 300 es
precision highp float;

uniform sampler2D uAtlas;
uniform vec2 uGrid;       // columns, rows
uniform vec2 uAtlasSize;  // pixels
uniform float uFrameSize; // pixels

in vec2 vUv;
in float vAlpha;
in float vFrame;
out vec4 outColor;

void main() {
  float f = clamp(floor(vFrame + 0.5), 0.0, uGrid.x * uGrid.y - 1.0);
  float cx = mod(f, uGrid.x);
  float cy = floor(f / uGrid.x);
  vec2 local = vUv * (uFrameSize - 1.0) + 0.5;
  vec2 uv = (vec2(cx, cy) * uFrameSize + local) / uAtlasSize;
  vec4 t = texture(uAtlas, uv); // premultiplied smoke
  outColor = vec4(t.rgb * vAlpha, t.a * vAlpha);
}`;

// -------------------------------------------------------- spacetime wave ----
export const WAVE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObj;

void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  vObj = aPosition;
  gl_Position = uViewProj * wp;
}`;

export const WAVE_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObj;

uniform vec3 uCamPos;
uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;

out vec4 outColor;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  float facing = abs(dot(N, V));
  float rim = pow(1.0 - facing, 2.4);
  vec3 dir = normalize(vObj);

  // Interference ripples sliding across the expanding shell so the wave is
  // clearly readable even when the viewer is inside it (facing the surface).
  float phase = dir.y * 8.0 + sin(dir.x * 5.0 + uTime * 3.5) * 1.4 - uTime * 8.5;
  float bands = smoothstep(0.68, 0.98, 0.5 + 0.5 * sin(phase));
  float swirl = 0.5 + 0.5 * sin(atan(dir.z, dir.x) * 3.0 + dir.y * 6.0 - uTime * 6.0);
  float spiral = smoothstep(0.72, 0.98, swirl);
  float fine = 0.5 + 0.5 * sin(dot(dir, vec3(2.0, 3.0, 1.0)) * 22.0 - uTime * 12.0);

  vec3 col = uColor * (rim * 1.4 + bands * 0.38 + spiral * 0.2 + 0.07 + fine * 0.08);
  col += vec3(1.0, 0.95, 0.8) * (rim * rim * 0.5 + bands * 0.12);
  // additive light, alpha channel untouched for clean passthrough compositing
  outColor = vec4(col * uOpacity, 0.0);
}`;

// ------------------------------------------------------- Star Power suns ----
// Emissive animated sun sphere (uHalo = 0): turbulent fbm granulation mixing
// the sun's photosphere colour uColor with its hot uCore, limb darkening and a
// bright fresnel rim in uGlow. uHalo = 1 renders an additive outer corona shell
// (premultiplied/additive rgb, alpha 0) using the same sphere mesh slightly
// larger than the photosphere. Yellow / green / red Suns are just different
// uColor / uCore / uGlow uniforms.
export const STAR_POWER_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;

void main() {
  vObjPos = aPosition;
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  gl_Position = uViewProj * wp;
}`;

export const STAR_POWER_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;

uniform vec3 uCamPos;
uniform vec3 uColor;
uniform vec3 uCore;
uniform vec3 uGlow;
uniform float uTime;
uniform float uSeed;
uniform float uHalo;

out vec4 outColor;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i);
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

float fbm(vec3 p) {
  return 0.55 * noise3(p) + 0.3 * noise3(p * 2.03 + 7.1) + 0.15 * noise3(p * 4.1 + 3.7);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 n = normalize(vObjPos);
  float ndv = max(dot(N, V), 0.0);
  float t = uTime;

  if (uHalo > 0.5) {
    // additive outer corona: brightest at the limb, fading to the centre/edge
    float fres = pow(1.0 - ndv, 2.2);
    float streamers = 0.62 + 0.38 * sin(t * 4.6 + n.y * 9.0 + uSeed + n.x * 5.0);
    vec3 halo = mix(uColor, uGlow, 0.65) * fres * 1.35 * streamers;
    halo += uCore * pow(fres, 3.0) * 0.25;
    outColor = vec4(halo, 0.0);
    return;
  }

  // churning solar photosphere: two moving fbm layers (granulation + convection)
  float flow1 = fbm(n * 3.1 + vec3(t * 0.16, -t * 0.11, t * 0.08) + uSeed);
  float flow2 = fbm(n * 6.4 + vec3(-t * 0.21, t * 0.15, -t * 0.12) + 13.7 + uSeed);
  float gran = flow1 * 0.64 + flow2 * 0.36;
  float cells = smoothstep(0.3, 0.72, gran);
  vec3 col = mix(uColor * 0.6, uColor * 1.18, cells);
  float hot = smoothstep(0.6, 0.85, gran);
  col = mix(col, uCore, hot * 0.52 + 0.16);
  // limb darkening + hot fresnel rim (sun edge glows in its glow colour)
  col *= 0.7 + 0.4 * ndv;
  col += uGlow * pow(1.0 - ndv, 2.4) * 0.95;
  col += uCore * pow(ndv, 4.0) * 0.1;
  outColor = vec4(col, 1.0);
}`;

// ------------------------------------------------------------ handheld fan --
// First-person Fan weapon view model (pos3 + normal3 + colour3 + part1).
// Vertices with part 1 (five blades + hub) rotate around local Z by uSpin in
// the vertex shader; part 2 (LED accents) glows brighter with uSpinNorm; part
// 0 is the static handle, motor housing and steel guard cage. Glossy plastic /
// brushed steel shading with a key + fill light, specular highlight and rim.
export const FAN_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aPart;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform float uSpin;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vColor;
out float vPart;

void main() {
  vec3 p = aPosition;
  vec3 n = aNormal;
  if (aPart > 0.5 && aPart < 1.5) {
    float c = cos(uSpin);
    float s = sin(uSpin);
    p = vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
    n = vec3(c * n.x - s * n.y, s * n.x + c * n.y, n.z);
  }
  vec4 wp = uModel * vec4(p, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * n;
  vColor = aColor;
  vPart = aPart;
  gl_Position = uViewProj * wp;
}`;

export const FAN_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vColor;
in float vPart;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uSpinNorm;
uniform float uAlpha;

out vec4 outColor;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L1 = normalize(vec3(0.35, 0.72, 0.6));
  vec3 L2 = normalize(vec3(-0.6, -0.25, 0.75));
  float d1 = max(dot(N, L1), 0.0);
  float d2 = max(dot(N, L2), 0.0);
  float ndv = max(dot(N, V), 0.0);
  vec3 H = normalize(L1 + V);
  float spec = pow(max(dot(N, H), 0.0), 38.0);
  float rim = pow(1.0 - ndv, 2.2);

  vec3 col = vColor * (0.44 + 0.56 * d1 + 0.26 * d2);
  col += vec3(0.92, 0.97, 1.0) * spec * 0.55;
  col += vec3(0.16, 0.42, 0.55) * rim * 0.6;

  if (vPart > 1.5) {
    // glowing indicator LED brightens and pulses with blade speed
    float pulse = 0.75 + 0.25 * sin(uTime * 5.0);
    col = mix(vColor, vec3(0.85, 1.0, 0.98), 0.35 + 0.45 * uSpinNorm * pulse) * (0.65 + 0.75 * uSpinNorm * pulse);
  } else if (vPart > 0.5) {
    // spinning blades pick up a soft speed-glow at high spin
    col += vec3(0.55, 0.92, 0.95) * uSpinNorm * (0.1 + 0.16 * rim);
  }
  outColor = vec4(col, uAlpha);
}`;

// -------------------------------------------------------------- particles ---
export const POINT_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 aColor;
layout(location = 2) in float aSize;

uniform mat4 uViewProj;
uniform float uViewportH;
uniform float uProjY;

out vec4 vColor;

void main() {
  vec4 clip = uViewProj * vec4(aPos, 1.0);
  gl_Position = clip;
  float dist = max(clip.w, 0.05);
  gl_PointSize = clamp(aSize * uProjY * uViewportH * 0.5 / dist, 1.0, 420.0);
  vColor = aColor;
}`;

export const POINT_FS = `#version 300 es
precision highp float;

in vec4 vColor;
out vec4 outColor;

void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d = dot(c, c);
  if (d > 1.0) discard;
  float a = pow(1.0 - d, 1.8);
  // additive light
  outColor = vec4(vColor.rgb * vColor.a * a * 1.6, 0.0);
}`;

// -------------------------------------------------- depth occlusion pass ---
function depthFS({ array, float }) {
  return `#version 300 es
precision highp float;
${array ? '#define USE_ARRAY 1' : ''}
${float ? '#define USE_FLOAT 1' : ''}

uniform ${array ? 'highp sampler2DArray' : 'sampler2D'} uDepthTex;
uniform mat4 uUvTransform;
uniform mat4 uProj;
uniform float uRawToMeters;
uniform float uLayer;

in highp vec2 vNormView;
out vec4 outColor;

void main() {
  vec2 duv = (uUvTransform * vec4(vNormView, 0.0, 1.0)).xy;
  float dist = 0.0;
  if (duv.x >= 0.0 && duv.x <= 1.0 && duv.y >= 0.0 && duv.y <= 1.0) {
#ifdef USE_ARRAY
    vec4 t = texture(uDepthTex, vec3(duv, uLayer));
#else
    vec4 t = texture(uDepthTex, duv);
#endif
#ifdef USE_FLOAT
    dist = t.r * uRawToMeters;
#else
    dist = dot(t.ra, vec2(255.0, 65280.0)) * uRawToMeters;
#endif
  }
  float winZ = 1.0;
  if (dist > 0.001) {
    vec4 clip = uProj * vec4(0.0, 0.0, -dist, 1.0);
    if (clip.w > 1e-5) {
      winZ = clamp((clip.z / clip.w) * 0.5 + 0.5, 0.0, 1.0);
    }
  }
  gl_FragDepth = winZ;
  outColor = vec4(0.0);
}`;
}

const DEPTH_VS = `#version 300 es
precision highp float;
out highp vec2 vNormView;
void main() {
  vec2 ndc = vec2(float((gl_VertexID == 1) ? 3 : -1), float((gl_VertexID == 2) ? 3 : -1));
  // normalized view coordinates: origin top-left, x right, y down
  vNormView = vec2(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5);
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;

export const DEPTH_VS_SRC = DEPTH_VS;

export function depthFragSource(array, float) {
  return depthFS({ array, float });
}
