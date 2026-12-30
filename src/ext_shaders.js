// GLSL ES 3.00 shaders for the extended arsenal (104 added weapons/powerups).
// Upgraded procedural detail for #53-#156 after web research into:
//   * value noise / fBm / domain warping and Worley cellular noise
//     (MySimulator "Procedural Textures in GLSL", Inigo Quilez domain warping),
//   * signed-distance-field shapes and antialiasing with fwidth()
//     (The Book of Shaders ch.7), SDF stars/boxes/polygons,
//   * cosine palettes 0.5 + 0.5*cos(2PI*(t + phase)) (Inigo Quilez),
//   * thin-film interference / Fresnel iridescence for soap films,
//   * 4-colour CMYK halftone screens rotated 15/75/0/45 deg and cel/ink looks,
//   * VHS/CRT scanlines, chromatic fringe, grain and tracking bands,
//   * flat faceted normals from dFdx/dFdy derivatives and paper grain/creases.
//
//  - EXT_SPRITE_VS/FS : camera-facing procedural billboards with 18 SDF/noise
//    shapes (glow, ring, bubble, cloud, star, voxel, heart, note, gem, jelly,
//    spiral, flame, snowflake, bolt, diamond, crescent, leaf, butterfly wing).
//  - EXTLOOK_VS/FS    : procedural makeover looks for planets/ships (puppy fur,
//    dino scales, sushi rice/salmon/nori, pizza, karaoke ball, frost, soap film,
//    pixel voxels, low-poly crystal, donut, origami paper).
//  - EXT_FILTER_VS/FS : full-screen overlays (vaporwave, comic print,
//    kaleidoscope, brain freeze, neon overdrive, pause, karaoke, speed lines).

export const EXT_SPRITE_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUV;
layout(location = 2) in vec4 aColor;
layout(location = 3) in vec4 aParams; // size, shape, rot, stretchY
layout(location = 4) in vec4 aExtra;  // x: per-sprite seed, yzw: shape params

uniform mat4 uViewProj;
uniform vec3 uCamRight; // per-eye camera right (world space)
uniform vec3 uCamUp;    // per-eye camera up (world space)

out vec2 vUV;
out vec4 vColor;
out float vShape;
out vec4 vExtra;

void main() {
  // Billboards use the current eye's camera basis, uploaded fresh for every
  // XR view (same convention as all other billboard sprites in the scene).
  vec3 right = normalize(uCamRight);
  vec3 up = normalize(uCamUp);
  float c = cos(aParams.z);
  float s = sin(aParams.z);
  vec2 rp = vec2(aUV.x * c - aUV.y * s, aUV.x * s + aUV.y * c);
  vec3 world = aPos + right * rp.x * aParams.x + up * rp.y * aParams.x * max(0.05, aParams.w);
  vUV = aUV;
  vColor = aColor;
  vShape = aParams.y;
  vExtra = aExtra;
  gl_Position = uViewProj * vec4(world, 1.0);
}`;

export const EXT_SPRITE_FS = `#version 300 es
precision highp float;

in vec2 vUV;
in vec4 vColor;
in float vShape;
in vec4 vExtra;

uniform float uTime;

out vec4 outColor;

const float PI = 3.14159265;
const float TAU = 6.2831853;

// ------------------------------------------------------------ noise helpers ---
float hash11(float n) { return fract(sin(n) * 43758.5453123); }
float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p.yx + 19.19);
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
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return v;
}
// Inigo Quilez cosine palette
vec3 spectrum(float t) { return 0.5 + 0.5 * cos(TAU * (t + vec3(0.0, 0.33, 0.67))); }
float invSS(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }

// ------------------------------------------------------------- SDF helpers ---
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdRoundBox(vec2 p, vec2 b, float r) { return sdBox(p, b - vec2(r)) - r; }
float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
// n-pointed star SDF (n=5, m=2 gives the classic 5-point star)
float sdStar(vec2 p, float r, float n, float m) {
  float an = PI / n;
  float en = PI / m;
  vec2 acs = vec2(cos(an), sin(an));
  vec2 ecs = vec2(cos(en), sin(en));
  float bn = mod(atan(p.x, p.y), 2.0 * an) - an;
  p = length(p) * vec2(cos(bn), abs(sin(bn)));
  p -= r * acs;
  p += ecs * clamp(-dot(p, ecs), 0.0, r * acs.y / max(ecs.y, 1e-4));
  return length(p) * sign(p.x);
}
float sdTriangle(vec2 p, vec2 p0, vec2 p1, vec2 p2) {
  vec2 e0 = p1 - p0, e1 = p2 - p1, e2 = p0 - p2;
  vec2 v0 = p - p0, v1 = p - p1, v2 = p - p2;
  vec2 pq0 = v0 - e0 * clamp(dot(v0, e0) / max(dot(e0, e0), 1e-6), 0.0, 1.0);
  vec2 pq1 = v1 - e1 * clamp(dot(v1, e1) / max(dot(e1, e1), 1e-6), 0.0, 1.0);
  vec2 pq2 = v2 - e2 * clamp(dot(v2, e2) / max(dot(e2, e2), 1e-6), 0.0, 1.0);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(pq0, pq0), s * (v0.x * e0.y - v0.y * e0.x)),
                   vec2(dot(pq1, pq1), s * (v1.x * e1.y - v1.y * e1.x))),
                   vec2(dot(pq2, pq2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}
float sdRhombus(vec2 p, vec2 b) {
  vec2 q = abs(p);
  float h = clamp((-2.0 * dot(q, b) + dot(b, b)) / max(dot(b, b), 1e-6), -1.0, 1.0);
  float d = length(q - 0.5 * b * vec2(1.0 - h, 1.0 + h));
  return d * sign(q.x * b.y + q.y * b.x - b.x * b.y);
}
// Inigo Quilez heart SDF: lobes near (0, 1), tip at the origin
float sdHeart(vec2 p) {
  p.x = abs(p.x);
  if (p.y + p.x > 1.0) return sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - 0.35355339;
  float d1 = dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0));
  vec2 q = p - 0.5 * max(p.x + p.y, 0.0);
  float d2 = dot(q, q);
  return sqrt(min(d1, d2)) * sign(p.x - p.y);
}

// ------------------------------------------------------------ shape shading --
// Each shape returns straight RGB + alpha. p is the billboard coordinate in
// [-1, 1], base the sprite colour, ex.x a per-sprite hash seed.
vec4 shadeShape(vec2 p, float shape, vec4 base, vec4 ex, float t) {
  float seed = ex.x;
  float sHash = hash11(seed * 97.31 + shape * 13.7);
  float r = length(p);
  float angp = atan(p.y, p.x);
  vec3 c = base.rgb;
  vec3 rgb = c;
  float a = 0.0;

  if (shape < 0.5) {
    // 0: soft glow orb - layered bloom, hot core and a noise-modulated halo
    float core = exp(-r * r * 5.0);
    float halo = invSS(0.0, 1.0, r);
    float n = 0.85 + 0.15 * vnoise(p * 3.0 + seed * 19.0);
    float spark = pow(0.5 + 0.5 * cos(angp * 6.0 + t * 2.0 + seed * 20.0), 6.0) * invSS(0.15, 0.85, r) * 0.35;
    rgb = mix(c, vec3(1.0), core * 0.55 + spark * 0.4);
    rgb *= 0.85 + 0.3 * halo;
    a = clamp(halo * halo * 0.55 + core * 0.75 + spark * 0.25, 0.0, 1.0) * n;
  } else if (shape < 1.5) {
    // 1: energy ring - crisp double ring, specular arc, pulse echo and halo
    float w = fwidth(r) * 1.5 + 0.008;
    float ring1 = 1.0 - smoothstep(w, w * 2.4, abs(r - 0.70));
    float ring2 = 1.0 - smoothstep(w * 0.7, w * 1.9, abs(r - 0.43));
    float echo = 1.0 - smoothstep(w * 0.6, w * 1.6, abs(r - (0.84 + 0.05 * sin(t * 5.0 + seed * 6.28))));
    float halo = invSS(0.35, 1.0, r) * 0.3 * (1.0 - ring1);
    float spec = smoothstep(0.82, 1.0, cos(angp - 2.35 + sin(t * 1.7 + seed * TAU) * 0.2)) * ring1;
    float pulse = 0.75 + 0.25 * sin(t * 4.0 + seed * TAU);
    rgb = mix(c, vec3(1.0), spec * 0.85 + ring2 * 0.35 + echo * 0.3);
    a = clamp(ring1 * 0.95 + ring2 * 0.55 * pulse + echo * 0.35 * pulse + halo, 0.0, 1.0);
  } else if (shape < 2.5) {
    // 2: soap bubble - thin-film interference palette, Fresnel rim, swirls
    float edge = invSS(0.86, 1.0, r);
    float rim = edge * smoothstep(0.55, 0.86, r);
    float swirl = fbm2(p * 2.3 + vec2(seed * 17.0, t * 0.12));
    float film = 0.5 + 0.5 * sin(r * 6.5 - angp * 1.5 + swirl * 4.0 + seed * TAU);
    vec3 irid = spectrum(film * 0.55 + swirl * 0.35 + seed * 0.3 + t * 0.02);
    vec3 tint = mix(c, irid, 0.62);
    float hl = invSS(0.05, 0.34, length(p - vec2(-0.34, 0.36)));
    float hl2 = invSS(0.03, 0.16, length(p - vec2(0.42, -0.30)));
    rgb = mix(tint, vec3(1.0), clamp(hl + hl2 * 0.6, 0.0, 1.0));
    a = clamp(rim * 0.9 + edge * 0.10 + hl * 0.85 + hl2 * 0.5 + 0.05 * swirl * edge, 0.0, 1.0);
  } else if (shape < 3.5) {
    // 3: puff / cloud - domain-warped fbm blob with top-lit shading
    // ex.y > 0 scales the animated-noise speed (Cloud Nine passes 0.2 = 5x slower).
    float animRate = ex.y > 0.0 ? ex.y : 1.0;
    vec2 wq = vec2(fbm2(p * 2.1 + seed * 13.0 + 3.1), fbm2(p * 2.1 + seed * 7.7 + vec2(5.2, 1.3))) - 0.5;
    float rr = length(p + wq * 0.56);
    float body = invSS(0.42, 1.0, rr);
    float n = fbm2(p * 3.2 + seed * 9.0 + t * animRate * 0.1);
    float wisp = invSS(0.15, 1.0, rr + (n - 0.5) * 0.55);
    float top = clamp(0.5 + p.y * 0.6, 0.0, 1.0);
    rgb = mix(c * 0.72, mix(c, vec3(1.0), 0.35), top) * (0.86 + 0.28 * n);
    a = clamp(max(body * (0.8 + 0.25 * n), wisp * 0.55), 0.0, 1.0);
  } else if (shape < 4.5) {
    // 4: five-pointed star - SDF with facets, inner glow and sparkle halo
    vec2 sp = p;
    if (sHash > 0.5) sp.x = -sp.x;
    float d = sdStar(sp, 0.86, 5.0, 2.0);
    float w = fwidth(d) + 0.004;
    float body = 1.0 - smoothstep(-w, w, d);
    float facet = smoothstep(-0.05, 0.25, p.y * 0.8 + p.x * 0.35);
    float halo = exp(-max(d, 0.0) * 4.5) * 0.55;
    float glint = invSS(0.0, 0.28, length(p - vec2(-0.16, 0.2)));
    rgb = mix(c * 0.82, mix(c, vec3(1.0), 0.55), facet);
    rgb = mix(rgb, vec3(1.0), glint * 0.75);
    rgb += spectrum(seed + t * 0.1) * halo * 0.25;
    a = clamp(body + halo * (1.0 - body) * 0.7, 0.0, 1.0);
  } else if (shape < 5.5) {
    // 5: rounded voxel square - bevel, edge highlight, subtle checker dither
    float d = sdRoundBox(p, vec2(0.78), 0.12);
    float w = fwidth(d) + 0.004;
    float body = 1.0 - smoothstep(-w, w, d);
    float bevel = smoothstep(0.0, 0.26, -d) * 0.5 + 0.5;
    float edgeLight = smoothstep(-0.16, -0.02, d) * body;
    float checker = mod(floor((p.x + 1.0) * 4.0) + floor((p.y + 1.0) * 4.0), 2.0);
    float scan = 0.92 + 0.08 * sin(p.y * 28.0 + t * 2.0 + seed * 6.0);
    rgb = c * (0.78 + 0.34 * bevel) * scan;
    rgb = mix(rgb, rgb * 0.86, checker * 0.35);
    rgb = mix(rgb, vec3(1.0), edgeLight * 0.55);
    a = body;
  } else if (shape < 6.5) {
    // 6: heart - exact SDF with ink outline, glossy highlight and glow
    vec2 hp = vec2(p.x, p.y + 0.80) * 0.62;
    float d = sdHeart(hp);
    float w = fwidth(d) + 0.003;
    float body = 1.0 - smoothstep(-w, w, d);
    float outline = 1.0 - smoothstep(-w, w, abs(d + 0.055) - 0.035);
    float hl = invSS(0.0, 0.20, length((p - vec2(-0.26, 0.31)) * vec2(1.0, 0.8)));
    float halo = exp(-max(d, 0.0) * 5.0) * 0.45;
    vec3 hc = mix(c * 0.78, c, smoothstep(-0.5, 0.45, p.y));
    rgb = mix(hc, vec3(1.0), hl * 0.8);
    rgb = mix(rgb, c * 0.35, outline * 0.65 * body);
    a = clamp(body + halo * (1.0 - body) * 0.7, 0.0, 1.0);
  } else if (shape < 7.5) {
    // 7: beamed music notes - SDF heads, stems and beam with shine
    vec2 q = p + vec2(0.0, 0.05);
    float h1 = length((q - vec2(-0.28, -0.52)) * vec2(1.0, 0.78)) - 0.24;
    float h2 = length((q - vec2(0.34, -0.40)) * vec2(1.0, 0.78)) - 0.24;
    float s1 = sdSegment(q, vec2(-0.06, -0.45), vec2(-0.06, 0.55)) - 0.055;
    float s2 = sdSegment(q, vec2(0.56, -0.33), vec2(0.56, 0.67)) - 0.055;
    float beam = sdSegment(q, vec2(-0.06, 0.55), vec2(0.56, 0.67)) - 0.075;
    float d = min(min(h1, h2), min(min(s1, s2), beam));
    float w = fwidth(d) + 0.005;
    float body = 1.0 - smoothstep(-w, w, d);
    float halo = exp(-max(d, 0.0) * 6.0) * 0.45;
    float topLight = smoothstep(-0.4, 0.7, q.y);
    rgb = mix(c * 0.78, mix(c, vec3(1.0), 0.45), topLight);
    rgb = mix(rgb, spectrum(seed + q.y * 0.4 + t * 0.15), 0.22);
    rgb += vec3(1.0) * body * invSS(0.0, 0.09, abs(q.y - 0.58)) * 0.3;
    a = clamp(body + halo * (1.0 - body) * 0.7, 0.0, 1.0);
  } else if (shape < 8.5) {
    // 8: triangular gem - SDF with two facets, centre ridge and edge light
    float d = sdTriangle(p, vec2(0.0, 0.86), vec2(-0.82, -0.66), vec2(0.82, -0.66));
    float w = fwidth(d) + 0.005;
    float body = 1.0 - smoothstep(-w, w, d);
    float facet = step(0.0, p.x) * 0.5 + smoothstep(-0.1, 0.3, -p.y) * 0.35;
    float ridge = invSS(0.0, 0.07, abs(p.x)) * body;
    float edge = smoothstep(-0.10, -0.01, d) * body;
    rgb = mix(c * 0.70, mix(c, vec3(1.0), 0.35), facet);
    rgb = mix(rgb, vec3(1.0), ridge * 0.45 + edge * 0.5);
    rgb += spectrum(seed + p.y * 0.3 + t * 0.12) * 0.08;
    a = body;
  } else if (shape < 9.5) {
    // 9: wobbling jelly blob - caustic streaks, inner bubbles, gloss
    vec2 q = p + 0.085 * vec2(sin(p.y * 5.0 + t * 3.0 + seed * TAU), cos(p.x * 4.0 - t * 2.5 + seed * 24.0));
    float rj = length(q * vec2(0.92, 1.06));
    float rim = invSS(0.82, 1.0, rj) * smoothstep(0.55, 0.84, rj);
    float body = invSS(0.72, 1.0, rj);
    float n = fbm2(q * 3.4 + seed * 8.0 + t * 0.3);
    float caustic = 0.5 + 0.5 * sin(q.x * 9.0 + q.y * 7.0 + n * 6.0 + t * 1.5);
    float bubbles = 0.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      vec2 bc = vec2(sin(seed * 37.0 + fi * 2.4) * 0.42, cos(seed * 23.0 + fi * 1.9) * 0.38);
      float br = 0.07 + 0.05 * hash11(seed * 11.0 + fi * 7.0);
      bubbles += (1.0 - smoothstep(br - 0.02, br, length(q - bc)));
    }
    rgb = mix(c * 0.82, c, body) + c * caustic * 0.22;
    rgb = mix(rgb, vec3(1.0), bubbles * 0.45 + rim * 0.25);
    rgb = mix(rgb, vec3(1.0), invSS(0.0, 0.2, length(q - vec2(-0.3, 0.34))) * 0.8);
    a = clamp(body * 0.62 + rim * 0.5 + bubbles * 0.35 + 0.12 * n * body, 0.0, 1.0);
  } else if (shape < 10.5) {
    // 10: spiral galaxy / vortex - rotating arms, bright core, coloured dust
    float arms = 2.0 + floor(sHash * 2.0);
    float rot = t * 0.8 * (0.5 + seed) + seed * TAU;
    float n = fbm2(p * 2.2 + seed * 5.0 + vec2(0.0, t * 0.1));
    float spiral = 0.5 + 0.5 * sin(angp * arms - r * 9.0 + rot + n * 2.5);
    float armsMask = smoothstep(0.45, 0.95, spiral) * invSS(0.15, 1.0, r);
    float core = exp(-r * r * 9.0);
    float disk = invSS(0.05, 1.0, r) * 0.25 * (0.7 + 0.3 * vnoise(p * 6.0 + seed));
    rgb = mix(c * 0.6, mix(c, vec3(1.0), 0.55), armsMask) + vec3(1.0) * core * 0.7;
    rgb += spectrum(seed + angp * 0.1 + t * 0.2) * armsMask * 0.2;
    a = clamp(core + armsMask * 0.85 + disk, 0.0, 1.0);
  } else if (shape < 11.5) {
    // 11: flame - swaying teardrop forged from animated fbm
    vec2 q = vec2(p.x * 1.15, p.y);
    float n = fbm2(vec2(q.x * 2.6 + seed * 11.0, q.y * 2.2 - t * 2.2 + seed * 7.0));
    q.x += (n - 0.5) * 0.5 * smoothstep(-0.4, 0.9, q.y);
    float width = mix(0.62, 0.06, smoothstep(-0.65, 0.95, q.y));
    float d = abs(q.x) - width * (0.72 + 0.5 * n);
    float body = smoothstep(-0.08, 0.04, d) * invSS(0.82, 1.0, length(vec2(q.x * 0.8, q.y * 0.8)));
    float core = invSS(-0.32, 0.25, d) * invSS(-0.2, 0.8, q.y) * invSS(0.25, 0.9, length(q * vec2(1.2, 0.8)));
    vec3 hot = mix(vec3(1.0, 0.95, 0.7), c, 0.55);
    rgb = mix(c * 0.95, hot, clamp(core, 0.0, 1.0));
    rgb += vec3(1.0, 0.6, 0.2) * exp(-max(d, 0.0) * 6.0) * 0.35;
    a = clamp(body * (0.72 + 0.28 * n), 0.0, 1.0);
  } else if (shape < 12.5) {
    // 12: six-armed snowflake - folded polar capsule SDF, barbs, twinkle
    float fa = mod(atan(p.y, p.x) + seed * TAU, TAU / 6.0) - TAU / 12.0;
    vec2 rp = vec2(cos(fa), sin(fa)) * r;
    rp.y = abs(rp.y);
    float d = sdSegment(rp, vec2(0.08, 0.0), vec2(0.84, 0.0)) - 0.055;
    d = min(d, sdSegment(rp, vec2(0.42, 0.0), vec2(0.60, 0.19)) - 0.045);
    d = min(d, sdSegment(rp, vec2(0.64, 0.0), vec2(0.80, 0.17)) - 0.04);
    d = min(d, length(rp) - 0.135);
    float w = fwidth(d) + 0.006;
    float body = 1.0 - smoothstep(-w, w, d);
    float glow = exp(-max(d, 0.0) * 7.0) * 0.5;
    float twinkle = 0.8 + 0.2 * sin(t * 5.0 + seed * 12.0);
    rgb = mix(c, vec3(1.0), 0.35 + 0.35 * invSS(0.0, 0.5, r));
    a = clamp(body * twinkle + glow * (1.0 - body) * 0.7, 0.0, 1.0);
  } else if (shape < 13.5) {
    // 13: zigzag lightning bolt - polyline SDF, hot core, crackling glow
    vec2 q = p;
    if (sHash > 0.5) q.x = -q.x;
    float d = sdSegment(q, vec2(-0.10, 0.86), vec2(0.16, 0.28)) - 0.085;
    d = min(d, sdSegment(q, vec2(0.16, 0.28), vec2(-0.16, 0.14)) - 0.075);
    d = min(d, sdSegment(q, vec2(-0.16, 0.14), vec2(0.12, -0.30)) - 0.075);
    d = min(d, sdSegment(q, vec2(0.12, -0.30), vec2(-0.12, -0.86)) - 0.055);
    float w = fwidth(d) + 0.006;
    float body = 1.0 - smoothstep(-w, w, d);
    float n = vnoise(vec2(q.y * 9.0 - t * 6.0, seed * 5.0));
    float glow = exp(-max(d, 0.0) * 5.0) * (0.55 + 0.45 * n);
    rgb = mix(c, mix(c, vec3(1.0), 0.65), body);
    rgb += spectrum(seed + q.y * 0.15 + t * 0.4) * glow * 0.3;
    a = clamp(body + glow * (1.0 - body) * 0.8, 0.0, 1.0);
  } else if (shape < 14.5) {
    // 14: rhombus crystal / kite - exact rhombus SDF with gem facets
    float d = sdRhombus(p, vec2(0.66, 0.86));
    float w = fwidth(d) + 0.005;
    float body = 1.0 - smoothstep(-w, w, d);
    vec2 apex = vec2(p.x / 0.66, p.y / 0.86);
    float facet = 0.5 + 0.5 * sign(apex.x) * step(0.0, apex.y) * 0.7 + 0.2 * step(apex.x, 0.0) * step(apex.y, 0.0);
    float ridge = invSS(0.0, 0.06, abs(p.x)) * body;
    float edge = smoothstep(-0.11, -0.015, d) * body;
    rgb = mix(c * 0.68, mix(c, vec3(1.0), 0.38), clamp(facet, 0.0, 1.0));
    rgb = mix(rgb, vec3(1.0), ridge * 0.4 + edge * 0.55);
    rgb += vec3(1.0) * (1.0 - smoothstep(0.0, 0.08, length(p))) * body * 0.8;
    a = body;
  } else if (shape < 15.5) {
    // 15: crescent moon - outer disc minus offset disc, craters, soft halo
    vec2 q = p + vec2(0.06, 0.0);
    float outer = length(q) - 0.82;
    float inner = length(q - vec2(0.36, 0.10)) - 0.70;
    float d = max(outer, -inner);
    float w = fwidth(d) + 0.005;
    float body = 1.0 - smoothstep(-w, w, d);
    float cr = fbm2(p * 4.0 + seed * 9.0);
    rgb = c * (0.82 + 0.3 * cr) + vec3(1.0) * invSS(0.0, 0.72, length(p - vec2(-0.42, 0.2))) * 0.25;
    rgb += spectrum(seed + 0.1) * 0.1 * body;
    float halo = exp(-max(d, 0.0) * 4.0) * 0.45;
    a = clamp(body + halo * (1.0 - body) * 0.75, 0.0, 1.0);
  } else if (shape < 16.5) {
    // 16: leaf - vesica from two circle SDFs, midrib, ribs, per-sprite tilt
    float tilt = (sHash - 0.5) * 1.1;
    float ct = cos(tilt), st = sin(tilt);
    vec2 q = vec2(ct * p.x - st * p.y, st * p.x + ct * p.y);
    vec2 l = vec2(q.x * 1.2, q.y);
    float d = max(length(l - vec2(-0.42, 0.0)) - 0.78, length(l - vec2(0.42, 0.0)) - 0.78);
    float w = fwidth(d) + 0.005;
    float body = 1.0 - smoothstep(-w, w, d);
    float vein = invSS(0.0, 0.05, abs(l.x + sin(l.y * 9.0 + seed * 6.0) * 0.02));
    float ribs = smoothstep(0.86, 1.0, abs(sin((l.y - abs(l.x) * 0.9) * 11.0 + seed * 4.0))) * smoothstep(0.0, 0.25, abs(l.x));
    float lit = 0.82 + 0.26 * smoothstep(-0.6, 0.6, q.y - q.x * 0.4);
    rgb = c * lit;
    rgb = mix(rgb, c * 0.55, vein * 0.7 + ribs * 0.25);
    rgb += vec3(1.0) * (0.12 + 0.85 * invSS(0.04, 0.09, d)) * 0.22;
    a = body * (0.94 + 0.06 * vein);
  } else {
    // 17: butterfly wing - real blue Morpho / Ulysses style butterfly:
    // swept forewings + round hindwings with spoon tails, velvety black border,
    // radiating black wing veins, pearly white edge spots, dark body with a
    // tiny white head-spot and clubbed antennae, iridescent structural blue
    // (electric azure core -> royal blue -> violet-blue shimmer), flapping.
    float flap = 0.5 + 0.5 * sin(t * 11.0 + seed * TAU);      // 0 folded .. 1 open
    float fold = 0.48 + 0.52 * flap;                          // foreshortened wing width
    float sx = abs(p.x) / fold;
    float wy = p.y;
    // forewing: teardrop lobe swept up and outward from the thorax
    vec2 qf = vec2(sx - 0.40, wy - 0.23);
    float cf = cos(0.42), sf = sin(0.42);
    vec2 ff = vec2(qf.x * cf + qf.y * sf, -qf.x * sf + qf.y * cf);
    vec2 rf = vec2(0.42, 0.235);
    float kf = length(ff / rf);
    // hindwing: rounder lobe + Ulysses-style spoon tail
    vec2 qh = vec2(sx - 0.33, wy + 0.31);
    float ch = cos(-0.14), sh = sin(-0.14);
    vec2 hh = vec2(qh.x * ch + qh.y * sh, -qh.x * sh + qh.y * ch);
    vec2 rh = vec2(0.33, 0.31);
    float kh = length(hh / rh);
    vec2 qtail = vec2(sx - 0.52, wy + 0.63);
    float ct = cos(-0.35), st = sin(-0.35);
    vec2 tt = vec2(qtail.x * ct + qtail.y * st, -qtail.x * st + qtail.y * ct);
    float kt = length(tt / vec2(0.065, 0.22));
    float dF = (kf - 1.0) * 0.235;
    float dH = (kh - 1.0) * 0.31;
    float dT = (kt - 1.0) * 0.065;
    float dWing = min(dF, min(dH, dT));
    // dark body (thorax + tapered abdomen + head) and clubbed antennae
    float bodySdf = (length(vec2(p.x / 0.055, (p.y - 0.02) / 0.43)) - 1.0) * 0.055;
    float headSdf = length(p - vec2(0.0, 0.47)) - 0.065;
    vec2 ap = vec2(abs(p.x), p.y);
    float ant1 = sdSegment(ap, vec2(0.03, 0.50), vec2(0.13, 0.68)) - 0.014;
    float ant2 = sdSegment(ap, vec2(0.13, 0.68), vec2(0.22, 0.82)) - 0.011;
    float club = length(vec2(ap.x - 0.22, ap.y - 0.84)) - 0.032;
    float dB = min(min(bodySdf, headSdf), min(min(ant1, ant2), club));
    float dAll = min(dWing, dB);
    float aa = fwidth(dAll) + 0.004;
    float mask = 1.0 - smoothstep(-aa, aa, dAll);
    // which wing lobe are we painting (0 = hindwing, 1 = forewing)
    float sel = smoothstep(-0.03, 0.03, dH - dF);
    float kl = mix(kh, kf, sel);
    // wide velvety black outer border with a darker edge fringe
    float border = smoothstep(0.68, 0.86, kl);
    float fringe = smoothstep(0.94, 1.0, kl);
    // radiating black wing veins + discal cell loops (Morpho / Ulysses)
    float angF = atan(ff.y, ff.x + 0.40);
    float angH = atan(hh.y, hh.x + 0.34);
    float veinF = smoothstep(0.86, 0.99, abs(sin(angF * 6.0 + 0.6)));
    float veinH = smoothstep(0.86, 0.99, abs(sin(angH * 5.0)));
    float veins = mix(veinH, veinF, sel) * (1.0 - border * 0.65);
    float cellF = 1.0 - smoothstep(0.0, 0.075, abs(length(ff / vec2(0.15, 0.085)) - 1.0));
    float cellH = 1.0 - smoothstep(0.0, 0.075, abs(length(hh / vec2(0.12, 0.10)) - 1.0));
    float cells = mix(cellH, cellF, sel) * 0.55;
    // structural blue: electric azure centre -> royal blue -> deepest indigo
    // at the black border, with a drifting cyan / violet iridescent flash
    float inner = 1.0 - smoothstep(0.10, 0.80, kl);
    vec3 tint = c;
    vec3 cyanBlue = vec3(0.16, 0.72, 1.0);
    vec3 elecBlue = vec3(0.03, 0.36, 1.0);
    vec3 deepBlue = vec3(0.025, 0.075, 0.42);
    vec3 violetBlue = vec3(0.20, 0.12, 0.72);
    float hueShift = 0.5 + 0.5 * sin(t * 1.4 + seed * TAU + wy * 2.5 - sx * 1.8);
    vec3 blue = mix(deepBlue, elecBlue, smoothstep(0.0, 0.62, inner));
    blue = mix(blue, cyanBlue, smoothstep(0.55, 1.0, inner) * 0.55);
    blue = mix(blue, violetBlue, (1.0 - inner) * 0.28 + 0.16 * hueShift);
    blue = mix(blue, tint, 0.32);
    // micro scale ridges + sliding iridescence band
    float ridge = 0.5 + 0.5 * sin(ff.x * 34.0 + ff.y * 9.0 + seed * 17.0);
    float flash = 0.5 + 0.5 * sin(t * 2.3 + seed * 9.0 + wy * 3.2 - sx * 2.4);
    blue *= 0.82 + 0.17 * ridge + 0.28 * flash;
    blue += vec3(0.35, 0.65, 1.0) * pow(inner, 2.0) * 0.28;
    // pearly white spots along the black outer border (forewing apex + hindwing margin)
    float spots = 0.0;
    spots = max(spots, invSS(0.012, 0.050, length(vec2(sx - 0.69, wy - 0.47))));
    spots = max(spots, invSS(0.012, 0.048, length(vec2(sx - 0.60, wy - 0.49))));
    spots = max(spots, invSS(0.012, 0.052, length(vec2(sx - 0.75, wy - 0.35))));
    spots = max(spots, invSS(0.010, 0.042, length(vec2(sx - 0.72, wy - 0.26))));
    spots = max(spots, invSS(0.012, 0.046, length(vec2(sx - 0.50, wy + 0.55))));
    spots = max(spots, invSS(0.012, 0.050, length(vec2(sx - 0.40, wy + 0.59))));
    spots = max(spots, invSS(0.012, 0.044, length(vec2(sx - 0.58, wy + 0.44))));
    spots = max(spots, invSS(0.010, 0.044, length(vec2(sx - 0.24, wy + 0.58))));
    spots = max(spots, invSS(0.010, 0.040, length(vec2(sx - 0.63, wy + 0.30))));
    spots *= smoothstep(0.45, 0.85, kl) * (1.0 - border * 0.15);
    vec3 wingCol = mix(blue, vec3(0.02, 0.015, 0.03), border * 0.94);
    wingCol = mix(wingCol, vec3(0.012, 0.012, 0.022), clamp(veins * 0.8 + cells, 0.0, 1.0));
    wingCol = mix(wingCol, vec3(0.93, 0.96, 1.0), spots * 0.95);
    wingCol = mix(wingCol, vec3(0.015, 0.012, 0.02), fringe * 0.85);
    // near-black chitin body/antennae with a soft sheen + tiny white head spots
    float bodyGlow = 0.5 + 0.5 * sin(t * 0.9 + seed);
    vec3 bodyCol = vec3(0.035, 0.03, 0.045) + vec3(0.08, 0.09, 0.14) * bodyGlow;
    float headSpots = invSS(0.0, 0.020, length(vec2(abs(p.x) - 0.025, p.y - 0.49))) * 0.8;
    bodyCol = mix(bodyCol, vec3(0.9, 0.93, 1.0), headSpots);
    float bodySel = 1.0 - smoothstep(-0.012, 0.012, dB - dWing);
    rgb = mix(wingCol, bodyCol, bodySel);
    a = mask;
  }
  return vec4(rgb, clamp(a, 0.0, 1.0));
}

// ---- per-weapon projectile surface textures (#53-#156) ---------------------
// ex.z selects one of 15 procedural material families (same families as the
// powerup crystal textures); ex.w carries the weapon's deterministic seed.
// Coordinates are the billboard UV in [-1, 1], so the pattern rides inside the
// projectile silhouette without changing its SDF shape or readability.
vec2 projWorley(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 nb = vec2(float(x), float(y));
      vec2 cell = i + nb;
      vec2 jit = vec2(hash21(cell + 1.3), hash21(cell + 7.7));
      vec2 r = nb + jit - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
    }
  }
  return sqrt(vec2(d1, d2));
}

// returns (height/occlusion, accent tint mask, emissive glow, roughness)
vec4 projectilePat(vec2 p, float id, float seed, float t) {
  // 1: wood - warped rings + grain pores
  if (id < 1.5) {
    float warp = fbm2(p * 0.9 + seed * 1.7);
    float rings = 0.5 + 0.5 * sin(length(p * vec2(1.7, 0.75)) * 15.0 + warp * 6.0 + seed);
    float grain = fbm2(vec2(p.x * 15.0 + warp * 3.0, p.y * 1.8) + seed);
    return vec4(0.58 * rings + 0.42 * grain, rings, 0.0, 0.55);
  }
  // 2: brushed metal - anisotropic streaks + fine lines
  if (id < 2.5) {
    float streak = fbm2(vec2(p.x * 26.0 + seed * 3.0, p.y * 2.0));
    float lines = 0.5 + 0.5 * sin(p.y * 42.0 + streak * 7.0 + seed);
    return vec4(0.6 * lines + 0.4 * streak, smoothstep(0.32, 0.82, streak), 0.0, 0.28);
  }
  // 3: hammered - dimpled Worley domes with raised rims
  if (id < 3.5) {
    vec2 w = projWorley(p * 3.6 + seed);
    float dome = smoothstep(0.0, 0.55, w.x);
    float rim = 1.0 - smoothstep(0.04, 0.14, w.y - w.x);
    return vec4(0.78 * dome + 0.22 * rim, rim, 0.0, 0.35);
  }
  // 4: reptile / fish scales - staggered cells with ridge edges
  if (id < 4.5) {
    vec2 q = p * vec2(3.4, 5.2);
    q.x += 0.5 * floor(q.y) + seed;
    vec2 w = projWorley(q);
    float ridge = 1.0 - smoothstep(0.04, 0.13, w.y - w.x);
    float dome = smoothstep(0.0, 0.5, w.x);
    return vec4(0.68 * dome + 0.32 * ridge, ridge * 0.85 + dome * 0.3, ridge * 0.08, 0.3);
  }
  // 5: magma - domain-warped fBm with glowing cracks
  if (id < 5.5) {
    vec2 q = p * 1.9 + seed * 2.0;
    vec2 warp = vec2(fbm2(q + vec2(1.7, 9.2)), fbm2(q + vec2(8.3, 2.8)));
    float n = fbm2(q + warp * 2.2 + vec2(t * 0.05, -t * 0.035));
    float crack = 1.0 - smoothstep(0.025, 0.085, abs(n - 0.5));
    float pulse = 0.65 + 0.35 * sin(t * 3.0 + n * 18.0);
    return vec4(n, 1.0 - crack * 0.6, crack * pulse, 0.5);
  }
  // 6: frost - crystal cracks, rime noise and twinkling glints
  if (id < 6.5) {
    vec2 w = projWorley(p * 4.4 + seed);
    float cracks = 1.0 - smoothstep(0.025, 0.1, w.y - w.x);
    float frost = fbm2(p * 11.0 + seed);
    float sparkle = smoothstep(0.84, 0.98, fbm2(p * 19.0 + w.x * 3.0 + seed));
    return vec4(0.55 * frost + 0.45 * (1.0 - smoothstep(0.0, 0.3, w.x)), cracks * 0.8 + sparkle * 0.45, sparkle * 0.85 + cracks * 0.12, 0.2);
  }
  // 7: water / bubbles - caustic waves and foam rings
  if (id < 7.5) {
    vec2 q = p * 2.6 + vec2(seed * 1.7, seed * 0.9 + t * 0.12);
    float caust = abs(sin(q.x * 2.4 + fbm2(q * 1.3) * 4.5 + q.y * 1.8));
    vec2 w = projWorley(q * 1.7 + seed);
    float bubbles = (1.0 - smoothstep(0.04, 0.15, abs(w.x - 0.28))) + (1.0 - smoothstep(0.02, 0.07, w.y - w.x)) * 0.55;
    return vec4(0.58 * (1.0 - caust) + 0.42 * bubbles, caust * 0.55 + bubbles * 0.45, bubbles * 0.32, 0.12);
  }
  // 8: confection - candy swirls + sprinkles / seeds
  if (id < 8.5) {
    vec2 q = p * 2.6 + seed;
    float swirl = 0.5 + 0.5 * sin(q.x * 2.8 + sin(q.y * 2.2 + seed * 3.0) * 1.6);
    vec2 sg = floor(q * 11.0);
    float rnd = hash21(sg);
    vec2 sp = fract(q * 11.0) - vec2(0.25 + 0.5 * hash21(sg + 3.1), 0.25 + 0.5 * hash21(sg + 7.7));
    float sprinkle = step(0.93, rnd) * smoothstep(0.42, 0.08, length(sp));
    return vec4(0.62 * swirl + 0.38 * sprinkle, swirl, sprinkle * 1.3, 0.16);
  }
  // 9: cosmic - warped nebula + bright stars
  if (id < 9.5) {
    vec2 q = p * 1.9 + seed * 1.3;
    vec2 warp = vec2(fbm2(q * 0.8 + 2.1), fbm2(q * 0.8 + 7.7));
    float neb = fbm2(q * 1.3 + warp * 2.6);
    vec2 sc = q * 9.0;
    float star = step(0.955, hash21(floor(sc))) * smoothstep(0.42, 0.04, length(fract(sc) - 0.5));
    return vec4(0.4 * neb + 0.6 * star, neb, star * 1.9 + smoothstep(0.6, 0.9, neb) * 0.16, 0.18);
  }
  // 10: circuit - grid traces + solder nodes
  if (id < 10.5) {
    vec2 q = p * 4.2 + seed;
    vec2 f = fract(q);
    vec2 n = floor(q);
    float hLine = (1.0 - smoothstep(0.03, 0.085, abs(f.y - 0.5))) * step(0.5, hash21(n + vec2(floor(f.x * 2.0), 4.0)));
    float vLine = (1.0 - smoothstep(0.03, 0.085, abs(f.x - 0.5))) * step(0.5, hash21(n + vec2(9.0, floor(f.y * 2.0))));
    float trace = max(hLine, vLine);
    float node = smoothstep(0.17, 0.05, length(f - 0.5));
    return vec4(0.45 + 0.4 * trace + 0.15 * node, max(trace, node), trace * 0.85 + node * 0.55, 0.15);
  }
  // 11: origami / paper - triangular folds + paper fibres
  if (id < 11.5) {
    vec2 q = p * 3.4 + seed;
    vec2 f = abs(fract(q) - 0.5);
    float facet = max(max(f.x, f.y), 1.0 - (f.x + f.y));
    float crease = smoothstep(0.42, 0.5, max(f.x, f.y)) + smoothstep(0.4, 0.5, f.x + f.y) * 0.6;
    float fiber = fbm2(p * 22.0 + seed);
    return vec4(0.55 * facet + 0.25 * fiber + 0.2 * crease, clamp(crease * 0.65 + fiber * 0.35, 0.0, 1.0), 0.0, 0.6);
  }
  // 12: bloom - radial petals, veins and glowing centre
  if (id < 12.5) {
    vec2 q = p * 2.2 + seed * 1.7;
    float ang = atan(q.y, q.x);
    float rad = length(q);
    float petals = 0.5 + 0.5 * sin(ang * 7.0 + sin(rad * 4.0 + seed * 6.0) * 2.0);
    float vein = 0.5 + 0.5 * sin(ang * 28.0 + rad * 8.0);
    float center = exp(-rad * rad * 3.0);
    return vec4(0.5 * petals * (1.0 - rad * 0.22) + 0.25 * vein + 0.25 * center, petals * 0.65 + vein * 0.22, center * 0.28, 0.25);
  }
  // 13: fur / feathers - combed strands + fine undercoat
  if (id < 13.5) {
    vec2 q = vec2(p.x * 13.0 + fbm2(p * 2.0 + seed) * 3.0, p.y * 3.0);
    float strands = fbm2(q + seed * 4.0);
    float fine = vnoise(q * 2.6 + seed);
    return vec4(0.65 * strands + 0.35 * fine, smoothstep(0.34, 0.8, strands), 0.0, 0.55);
  }
  // 14: gem / prism - facets, caustic edges and glints
  if (id < 14.5) {
    vec2 q = p * 2.6 + seed;
    vec2 w = projWorley(q * 1.9);
    float facet = smoothstep(0.0, 0.45, w.x);
    float edge = 1.0 - smoothstep(0.02, 0.075, w.y - w.x);
    float glint = pow(0.5 + 0.5 * sin((w.x + fbm2(q * 3.6)) * 18.0 + t * 1.4), 8.0);
    return vec4(0.45 * facet + 0.35 * edge + 0.2 * glint, edge * 0.65 + facet * 0.25, glint * 0.8 + edge * 0.12, 0.08);
  }
  // 15: energy / plasma - animated warped filaments + hot cores
  vec2 q = p * 2.4 + seed * 1.6;
  vec2 warp = vec2(fbm2(q + vec2(0.0, t * 0.06)), fbm2(q + vec2(5.2, 1.3 - t * 0.045)));
  float n = fbm2(q + warp * 2.4);
  float filament = 1.0 - smoothstep(0.015, 0.075, abs(n - 0.5));
  float core = smoothstep(0.35, 0.85, 1.0 - abs(n - 0.5) * 2.0);
  float pulse = 0.7 + 0.3 * sin(t * 5.0 + n * 16.0);
  return vec4(0.5 * n + 0.5 * filament, core * 0.5 + filament * 0.5, filament * pulse * 1.5 + core * pulse * 0.35, 0.15);
}

void main() {
  vec4 s = shadeShape(vUV, vShape, vColor, vExtra, uTime);
  vec3 col = s.rgb;
  float a = s.a * vColor.a;
  if (a < 0.006) discard;
  float shade = 0.86 + 0.14 * (1.0 - length(vUV));
  col *= shade;
  // Per-weapon projectile surface texture overlay (weapons #53-#156): blend
  // the material family's accent, occlusion/bump shading and emissive motif
  // inside the sprite's existing SDF silhouette.
  if (vExtra.z > 0.5) {
    vec4 pat = projectilePat(vUV * 1.35, vExtra.z, vExtra.w * 0.17 + vExtra.x * 0.7, uTime);
    float pint = clamp(pat.y, 0.0, 1.0);
    float h = clamp(pat.x, 0.0, 1.0);
    vec3 accent = mix(vColor.rgb, spectrum(vExtra.w * 0.013 + vExtra.x * 0.67 + 0.1), 0.55);
    vec3 detail = mix(col, accent * (0.72 + 0.52 * h), 0.34 + 0.36 * pint);
    col = mix(col, detail, 0.56);
    col *= 0.78 + 0.38 * h;
    float rim = smoothstep(0.35, 1.0, length(vUV));
    float luma = 1.0 - clamp(pat.w, 0.0, 1.0);
    col += mix(accent, vec3(1.0), 0.35) * pat.z * (0.72 + 0.28 * sin(uTime * 4.0 + vExtra.x * 14.0));
    col += spectrum(pint + uTime * 0.1 + vExtra.x) * rim * luma * 0.16;
  }
  outColor = vec4(col * a, a);
}`;

// ------------------------------------------------------------- 3D plants ----
// Vertex-coloured 3D meshes for the extended arsenal's Maple Tree, Willow Tree,
// Coral Reef and Cactus (built in src/ext_plants.js). aPart selects a material:
// 0 bark/wood, 1 foliage/vines, 2 blossom/flower/coral tips, 3 cactus skin,
// 4 coral body. Leaves, vines, blossoms and coral sway gently in the vertex
// shader; the fragment shader adds per-material grain, flecks, ribbing, pores
// and soft bioluminescent rim light. Blended so uAlpha can fade the prop out.
export const EXTPLANT_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aPart;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform float uTime;
uniform float uSeed;
uniform float uSway;
uniform float uHeight;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vColor;
out vec3 vObjPos;
out float vPart;

void main() {
  vec3 pos = aPosition;
  // foliage / blossom / coral-tip parts sway most; coral bodies gently; wood stays firm
  float sw = (aPart > 3.5) ? 0.55 : ((aPart > 0.5 && aPart < 2.5) ? 1.0 : 0.12);
  float h = clamp(pos.y / max(uHeight, 0.1), 0.0, 1.0);
  float k = sw * uSway * h * h;
  pos.x += sin(uTime * 1.25 + pos.z * 2.1 + pos.y * 1.6 + uSeed * 2.0) * 0.028 * k;
  pos.z += cos(uTime * 1.05 + pos.x * 1.9 + pos.y * 1.3 + uSeed * 2.0) * 0.022 * k;
  vec4 wp = uModel * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  vColor = aColor;
  vObjPos = pos;
  vPart = aPart;
  gl_Position = uViewProj * wp;
}`;

export const EXTPLANT_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vColor;
in vec3 vObjPos;
in float vPart;

uniform float uAlpha;
uniform float uTime;
uniform float uSeed;

out vec4 outColor;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
// Smooth 3D value noise: gives soft organic mottling without blocky cells.
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(hash31(i), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
                mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x), f.y);
  float b = mix(mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
                mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x), f.y);
  return mix(a, b, f.z);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 L = normalize(vec3(0.38, 0.84, 0.42));
  float ndl = dot(N, L);
  vec3 col = vColor;
  float part = vPart;

  if (part < 0.5) {
    // bark / wood: matte with vertical streaks and an upward light wrap
    float light = 0.36 + 0.64 * max(ndl, 0.0);
    float streak = 0.84 + 0.16 * sin(vObjPos.y * 42.0 + sin(vObjPos.x * 27.0 + vObjPos.z * 24.0 + uSeed) * 1.7);
    col *= light * streak;
  } else if (part < 1.5) {
    // foliage / vines: wrapped diffuse, soft leafy clumps + crevices, sunlit
    // flecks and a soft rim
    float light = 0.5 + 0.5 * clamp(ndl * 0.62 + 0.5, 0.0, 1.0);
    float clump = noise3(vObjPos * 7.0 + uSeed * 2.3);
    float leaf = noise3(vObjPos * 17.0 + vec3(uSeed, -uTime * 0.12, uTime * 0.08));
    float fleck = step(0.93, hash31(floor(vObjPos * 68.0 + uSeed * 3.0)));
    col *= light * (0.8 + 0.34 * clump);
    col = mix(col, col * 0.72, smoothstep(0.55, 0.18, leaf) * 0.6);
    col += col * 0.22 * (0.5 + 0.5 * sin(uTime * 1.4 + vObjPos.x * 3.0 + vObjPos.z * 2.4 + clump * 5.0));
    col += vec3(0.22, 0.19, 0.08) * fleck * (0.4 + 0.3 * leaf);
    float rim = pow(1.0 - abs(N.y), 2.0);
    col += vColor * 0.22 * rim;
    col = mix(col, vec3(1.0), 0.05);
  } else if (part < 2.5) {
    // blossoms, cactus flowers, coral tips, anemones, sea fans: soft glow + flecks
    float light = 0.6 + 0.4 * clamp(ndl * 0.6 + 0.5, 0.0, 1.0);
    float soft = noise3(vObjPos * 11.0 + uSeed * 1.3);
    float fleck = step(0.92, hash31(floor(vObjPos * 72.0 + uSeed * 5.0)));
    float pulse = 0.5 + 0.5 * sin(uTime * 1.9 + vObjPos.y * 7.0 + uSeed * 3.0);
    col *= light * (0.86 + 0.26 * soft);
    col += vec3(0.16) * fleck * (0.45 + 0.35 * pulse);
    col += vColor * 0.22 * (0.4 + 0.4 * pulse);
    float rim = pow(1.0 - abs(N.y), 2.0);
    col += vColor * 0.25 * rim;
    col = mix(col, vec3(1.0), 0.07);
  } else if (part < 3.5) {
    // cactus skin (real ribbed geometry from src/ext_plants.js): rib crests and
    // deep grooves, soft waxy mottling, yellow areole dots on the crests, tiny
    // pale spine flecks and a waxy cuticle sheen
    float ang = atan(vObjPos.x, vObjPos.z);
    float rib = 0.5 + 0.5 * cos(ang * 8.0);
    float crest = smoothstep(0.5, 0.98, rib);
    float mottle = noise3(vObjPos * 8.0 + uSeed * 2.0);
    float fine = noise3(vObjPos * 22.0 - uSeed * 1.3);
    float light = 0.4 + 0.62 * max(ndl, 0.0) + 0.16 * (0.5 + 0.5 * max(ndl, 0.0));
    col *= light * (0.62 + 0.42 * smoothstep(0.08, 0.78, rib)) * (0.84 + 0.28 * mottle);
    col = mix(col, col * vec3(0.56, 0.7, 0.5), (1.0 - smoothstep(0.1, 0.5, rib)) * 0.62);
    // areoles: staggered yellow-brown dots sitting on the rib crests
    vec3 ap = vObjPos * vec3(36.0, 30.0, 36.0) + uSeed * 2.0;
    float areole = step(0.86, hash31(floor(ap))) * crest * (0.65 + 0.35 * fine);
    col = mix(col, vec3(0.78, 0.72, 0.38), areole * 0.6);
    // tiny pale spine specks + faint red-brown blush at the base
    float spineSpeck = step(0.965, hash31(floor(vObjPos * 64.0 + uSeed))) * crest;
    col += vec3(0.95, 0.92, 0.72) * spineSpeck * 0.55;
    col = mix(col, col * vec3(1.0, 0.86, 0.78), (1.0 - smoothstep(0.0, 0.22, vObjPos.y)) * 0.35);
    float sheen = pow(max(dot(N, normalize(L + vec3(0.0, 0.8, 0.6))), 0.0), 14.0) * 0.2;
    col += vec3(0.85, 1.0, 0.8) * sheen;
  } else {
    // coral body: smooth cellular pores, tiny speckles, wrapped diffuse and a
    // soft bioluminescent rim
    float light = 0.44 + 0.56 * clamp(ndl * 0.65 + 0.5, 0.0, 1.0);
    float pore = noise3(vObjPos * 11.0 + uSeed * 4.0);
    float pore2 = noise3(vObjPos * 25.0 - uSeed * 1.7 + vec3(0.0, uTime * 0.05, 0.0));
    float glowMask = smoothstep(0.6, 0.9, pore2) * smoothstep(0.35, 0.8, pore);
    float speck = step(0.94, hash31(floor(vObjPos * 66.0 + uSeed * 4.0)));
    col *= light * (0.78 + 0.26 * pore + 0.14 * pore2);
    col = mix(col, col * 0.76, smoothstep(0.5, 0.15, pore2) * 0.55);
    col += vColor * 0.34 * glowMask * (0.55 + 0.45 * sin(uTime * 1.7 + vObjPos.y * 5.0 + uSeed));
    col += vec3(0.9, 1.0, 1.0) * speck * 0.2;
    float rim = pow(1.0 - abs(N.y), 2.0);
    col += mix(vColor, vec3(0.6, 0.95, 1.0), 0.45) * rim * 0.22;
  }
  col = col / (1.0 + col * 0.12);
  outColor = vec4(col, clamp(uAlpha, 0.0, 1.0));
}`;

// ---------------------------------------------------- 3D thrown/bouncing objects
// Procedural 3D objects for the extended arsenal, built in src/ext_objects.js.
// uKind selects the object + procedural material:
//   0 Bowling Ball  (galaxy marble swirl, lacquer gloss, three drilled holes)
//   1 Coconut       (shaggy brown coir husk, three germination eyes)
//   2 Coconut half  (brown husk outside, wet white flesh inside, cut rim)
//   3 Beach Ball    (six vinyl panels, polar caps, air valve, gloss)
//   4 Gumball       (glossy marbled candy sphere tinted by uColor)
//   5 Pumpkin       (ribbed orange rind, woody stem, carved ember face)
//   6 Asteroid      (displaced rock with strata, crevices and impact craters)
export const EXTOBJ_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aPart;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform vec3 uReelSpin; // slot machine reel angles (parts 1-3), 0 otherwise
uniform float uLever;   // slot machine lever pull 0..1 (parts 4 + 8), 0 otherwise

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vObjPos;
out vec3 vObjNormal;
out float vPart;

void main() {
  vec3 pos = aPosition;
  vec3 nrm = aNormal;
  if (aPart > 0.5 && aPart < 3.5) {
    // Slot machine reel drums spin around their local X axis.
    float cx = aPart < 1.5 ? -0.21 : (aPart < 2.5 ? 0.0 : 0.21);
    float ang = aPart < 1.5 ? uReelSpin.x : (aPart < 2.5 ? uReelSpin.y : uReelSpin.z);
    float ca = cos(ang), sa = sin(ang);
    vec3 r = aPosition - vec3(cx, 0.66, 0.12);
    pos = vec3(cx, 0.66 + r.y * ca - r.z * sa, 0.12 + r.y * sa + r.z * ca);
    nrm = vec3(aNormal.x, aNormal.y * ca - aNormal.z * sa, aNormal.y * sa + aNormal.z * ca);
  } else if ((aPart > 3.5 && aPart < 4.5) || (aPart > 7.5 && aPart < 8.5)) {
    // Slot machine side lever arm + knob swing forward around the pivot.
    vec3 piv = vec3(0.53, 0.86, 0.0);
    vec3 r = aPosition - piv;
    float th = uLever * 1.55;
    float ca = cos(th), sa = sin(th);
    pos = piv + vec3(r.x, r.y * ca - r.z * sa, r.y * sa + r.z * ca);
    nrm = vec3(aNormal.x, aNormal.y * ca - aNormal.z * sa, aNormal.y * sa + aNormal.z * ca);
  }
  vec4 wp = uModel * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * nrm;
  vObjPos = aPosition;
  vObjNormal = aNormal;
  vPart = aPart;
  gl_Position = uViewProj * wp;
}`;

export const EXTOBJ_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vObjPos;
in vec3 vObjNormal;
in float vPart;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uKind;
uniform float uSeed;
uniform vec3 uColor;
uniform float uAlpha;

out vec4 outColor;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(hash31(i), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
                mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x), f.y);
  float b = mix(mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
                mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x), f.y);
  return mix(a, b, f.z);
}
float fbm3(vec3 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise3(p);
    p = p * 2.03 + vec3(11.3, 7.1, 3.7);
    a *= 0.5;
  }
  return v;
}
float invSS(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }

const float TAU = 6.2831853;
float sdSeg2(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float sdBox2(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float fill2(float d, float aa) { return 1.0 - smoothstep(-aa, aa, d); }

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.35, 0.86, 0.4));
  float ndl = max(dot(N, L), 0.0);
  float ndv = max(dot(N, V), 0.0);
  float rim = pow(1.0 - ndv, 2.2);
  vec3 H = normalize(L + V);
  vec3 col;
  int kind = int(uKind + 0.5);

  if (kind == 0) {
    // ---------- BOWLING BALL: galaxy marble swirl, lacquer gloss, 3 holes ----
    vec3 p = vObjPos * 2.1 + uSeed * 1.7;
    vec3 w = vec3(fbm3(p + vec3(0.0, 1.7, 4.2)), fbm3(p + vec3(5.2, 1.3, 2.8)), fbm3(p + vec3(2.1, 6.3, 1.1))) - 0.5;
    float band = sin((p.y * 1.9 + p.x * 1.1 + p.z * 0.6 + w.x * 3.6 + w.y * 2.4) * 1.9);
    float turb = abs(fbm3(p * 1.6 + w * 2.6) * 2.0 - 1.0);
    vec3 base = mix(vec3(0.028, 0.032, 0.085), vec3(0.10, 0.14, 0.38), 0.5 + 0.5 * band);
    float s1 = smoothstep(0.30, 0.86, 0.5 + 0.5 * sin(p.y * 3.1 + p.x * 1.9 + w.x * 4.6 + w.y * 2.7 + w.z * 2.2));
    base = mix(base, vec3(0.36, 0.17, 0.78), s1 * 0.78);
    float s2 = smoothstep(0.52, 0.92, 0.5 + 0.5 * sin(p.z * 3.0 - p.y * 2.2 + w.z * 5.0 + w.x * 2.0));
    base = mix(base, vec3(0.10, 0.56, 0.95), s2 * 0.62);
    float ribbon = smoothstep(0.82, 0.98, 0.5 + 0.5 * sin(p.y * 4.4 + turb * 9.0 + w.y * 5.0));
    base = mix(base, vec3(0.96, 0.42, 0.74), ribbon * 0.6);
    float star = step(0.985, hash31(floor(vObjPos * 54.0 + uSeed)));
    base += vec3(0.9, 0.92, 1.0) * star * 0.55;
    vec3 d = normalize(vObjPos);
    vec3 hA = normalize(vec3(-0.34, 0.12, 1.0));
    vec3 hB = normalize(vec3(0.34, 0.12, 1.0));
    vec3 hC = normalize(vec3(0.0, -0.42, 0.95));
    float eA = invSS(0.085, 0.150, length(d - hA));
    float eB = invSS(0.085, 0.150, length(d - hB));
    float eC = invSS(0.10, 0.180, length(d - hC));
    float hole = clamp(max(eA, max(eB, eC)), 0.0, 1.0);
    float holeRim = clamp(max(invSS(0.13, 0.165, length(d - hA)), max(invSS(0.13, 0.165, length(d - hB)), invSS(0.155, 0.2, length(d - hC)))), 0.0, 1.0) * (1.0 - hole);
    vec3 lit = base * (0.30 + 0.55 * (0.4 + 0.6 * ndl));
    float spec = pow(max(dot(N, H), 0.0), 110.0) * 1.1 + pow(max(dot(N, H), 0.0), 22.0) * 0.16;
    vec3 env = mix(vec3(0.10, 0.14, 0.3), vec3(0.75, 0.85, 1.0), clamp(V.y * 0.5 + 0.55, 0.0, 1.0));
    col = lit + vec3(1.0) * spec + env * (0.16 + 0.5 * rim);
    col = mix(col, vec3(0.012, 0.012, 0.022), hole * 0.96);
    col += vec3(0.55, 0.6, 0.8) * holeRim * (0.25 + 0.35 * rim);
  } else if (kind == 1) {
    // ---------- WHOLE COCONUT: shaggy brown coir husk + three eyes -----------
    vec3 q = vObjPos;
    float lon = atan(q.x, q.z);
    float wob = noise3(vec3(lon * 1.7, q.y * 2.4, uSeed)) - 0.5;
    float fib1 = fbm3(vec3((lon + wob * 0.5) * 5.5, q.y * 2.2 + uSeed, 1.3));
    float fib2 = noise3(vec3((lon + wob * 0.35) * 16.0, q.y * 8.0 + 2.0, 4.1));
    float fibre = clamp(fib1 * 0.7 + fib2 * 0.42, 0.0, 1.0);
    float groove = smoothstep(0.28, 0.7, fibre);
    vec3 cocoa = vec3(0.13, 0.065, 0.03);
    vec3 tanC = vec3(0.46, 0.29, 0.13);
    vec3 straw = vec3(0.68, 0.50, 0.26);
    vec3 husk = mix(cocoa, tanC, groove);
    husk = mix(husk, straw, smoothstep(0.7, 0.97, fibre) * 0.55);
    husk *= 0.86 + 0.28 * fbm3(vec3(lon * 2.2, q.y * 3.4, 7.7));
    vec3 d = normalize(q * vec3(1.0, 0.92, 1.0));
    vec3 e0 = normalize(vec3(-0.22, 0.78, 0.58));
    vec3 e1 = normalize(vec3(0.22, 0.78, 0.58));
    vec3 e2 = normalize(vec3(0.0, 0.62, 0.78));
    float eye0 = invSS(0.075, 0.115, length(d - e0));
    float eye1 = invSS(0.075, 0.115, length(d - e1));
    float eye2 = invSS(0.085, 0.125, length(d - e2));
    float eyes = clamp(max(eye0, max(eye1, eye2)), 0.0, 1.0);
    float eyeRim = clamp(max(invSS(0.11, 0.16, length(d - e0)), max(invSS(0.11, 0.16, length(d - e1)), invSS(0.12, 0.17, length(d - e2)))), 0.0, 1.0) * (1.0 - eyes);
    vec3 colC = husk * (0.38 + 0.74 * ndl) + husk * rim * 0.35;
    colC = mix(colC, vec3(0.035, 0.02, 0.012), eyes * 0.95);
    colC += vec3(0.55, 0.4, 0.22) * eyeRim * 0.22;
    colC += vec3(0.35, 0.24, 0.12) * rim * 0.25;
    col = colC;
  } else if (kind == 2) {
    // ---------- CRACKED COCONUT HALF: husk outside, white flesh inside -------
    vec3 q = vObjPos;
    if (vPart < 0.5) {
      float lon = atan(q.x, q.z);
      float wob = noise3(vec3(lon * 1.8, q.y * 2.4, uSeed + 2.0)) - 0.5;
      float fibre = clamp(fbm3(vec3((lon + wob * 0.5) * 6.0, q.y * 2.3 + uSeed, 1.3)) * 0.72 + noise3(vec3((lon + wob * 0.35) * 17.0, q.y * 8.5, 4.1)) * 0.42, 0.0, 1.0);
      vec3 husk = mix(vec3(0.12, 0.06, 0.028), vec3(0.44, 0.28, 0.125), smoothstep(0.28, 0.72, fibre));
      husk = mix(husk, vec3(0.66, 0.48, 0.25), smoothstep(0.72, 0.97, fibre) * 0.5);
      col = husk * (0.38 + 0.74 * ndl) + husk * rim * 0.3;
    } else if (vPart < 1.5) {
      float rad = length(q.xz);
      vec3 meat = mix(vec3(0.93, 0.9, 0.8), vec3(1.0, 0.98, 0.92), 0.5 + 0.5 * sin(rad * 26.0 + q.y * 9.0));
      float mott = noise3(vec3(q.x * 7.0, q.y * 7.0, q.z * 7.0 + uSeed));
      meat *= 0.9 + 0.14 * mott;
      float light2 = 0.46 + 0.62 * clamp(dot(N, normalize(vec3(0.25, 0.9, 0.3))) * 0.65 + 0.45, 0.0, 1.0);
      float wet = pow(max(dot(N, H), 0.0), 46.0) * 0.35;
      col = meat * light2 + vec3(1.0) * wet + vec3(0.2, 0.18, 0.12) * rim * 0.35;
    } else {
      col = mix(vec3(0.9, 0.86, 0.76), vec3(0.3, 0.19, 0.1), smoothstep(0.3, 0.9, length(q.xz)));
      col *= 0.55 + 0.5 * ndl;
    }
  } else if (kind == 3) {
    // ---------- BEACH BALL: six vinyl panels, white caps, seams, gloss --------
    vec3 d = vObjPos;
    float lon = atan(d.x, d.z) / 6.2831853 + 0.5;
    float u = lon * 6.0;
    float seg = floor(u);
    float f = fract(u);
    float seam = 1.0 - smoothstep(0.0, 0.035, min(f, 1.0 - f));
    vec3 a = vec3(0.93, 0.23, 0.2);
    vec3 b = vec3(0.97, 0.95, 0.89);
    vec3 c = vec3(0.99, 0.78, 0.18);
    vec3 d2 = vec3(0.13, 0.55, 0.94);
    vec3 pcol = b;
    if (seg < 0.5) pcol = a;
    else if (seg < 1.5) pcol = b;
    else if (seg < 2.5) pcol = c;
    else if (seg < 3.5) pcol = b;
    else if (seg < 4.5) pcol = d2;
    float cap = smoothstep(0.84, 0.9, abs(d.y));
    pcol = mix(pcol, vec3(0.96, 0.95, 0.92), cap * 0.9);
    float valve = invSS(0.035, 0.06, length(d.xz)) * step(0.9, d.y);
    pcol = mix(pcol, vec3(0.75, 0.75, 0.72), valve * 0.85);
    vec3 crease = pcol * (1.0 - seam * 0.35);
    float light = 0.46 + 0.62 * clamp(ndl * 0.72 + 0.4, 0.0, 1.0);
    float spec = pow(max(dot(N, H), 0.0), 64.0) * 0.75 + pow(max(dot(N, H), 0.0), 12.0) * 0.12;
    vec3 env = mix(vec3(0.15, 0.22, 0.4), vec3(0.9, 0.95, 1.0), clamp(V.y * 0.5 + 0.5, 0.0, 1.0));
    col = crease * light + vec3(1.0) * spec + env * (0.12 + 0.35 * rim);
    col += pcol * 0.12;
  } else if (kind == 4) {
    // ---------- GUMBALL: glossy candy shell with marbled swirl ---------------
    vec3 cc = uColor;
    vec3 q = normalize(vObjPos);
    float sw = sin(q.x * 5.2 + uSeed * 1.7) * sin(q.y * 6.4 + uSeed) * sin(q.z * 5.6 + 1.3);
    float swirl = smoothstep(0.2, 0.85, 0.5 + 0.5 * sw);
    vec3 base = mix(cc * 0.78, min(vec3(1.0), cc * 1.25 + 0.1), swirl);
    float spec = pow(max(dot(N, H), 0.0), 90.0) * 1.05 + pow(max(dot(N, H), 0.0), 18.0) * 0.16;
    vec3 env = mix(vec3(0.18, 0.2, 0.32), vec3(0.95, 0.97, 1.0), clamp(V.y * 0.5 + 0.55, 0.0, 1.0));
    col = base * (0.42 + 0.66 * (0.35 + 0.65 * ndl)) + vec3(1.0) * spec + env * (0.14 + 0.4 * rim);
    col += cc * 0.22 * pow(1.0 - ndv, 3.0);
  } else if (kind == 5) {
    // ---------- PUMPKIN: ribbed orange rind, woody stem, carved face ---------
    if (vPart > 0.5) {
      float fib = noise3(vec3(atan(vObjPos.x, vObjPos.z) * 9.0, vObjPos.y * 8.0, 3.0));
      vec3 stem = mix(vec3(0.22, 0.34, 0.14), vec3(0.45, 0.6, 0.25), fib);
      col = stem * (0.42 + 0.66 * ndl) + stem * rim * 0.2;
    } else {
      vec3 q = vObjPos;
      float ang = atan(q.x, q.z);
      float rib = 0.5 + 0.5 * cos(ang * 10.0);
      float ribs = smoothstep(0.18, 0.85, rib);
      vec3 orange = mix(vec3(0.72, 0.24, 0.03), vec3(1.0, 0.55, 0.1), ribs);
      orange = mix(orange, vec3(1.0, 0.72, 0.24), smoothstep(0.6, 0.98, rib) * 0.45);
      float mott = fbm3(vec3(q.x * 5.0, q.y * 3.5, q.z * 5.0 + uSeed));
      orange *= 0.82 + 0.3 * mott;
      float pores = step(0.94, hash31(floor(q * 46.0 + uSeed)));
      orange += vec3(0.35, 0.24, 0.08) * pores * 0.4;
      float face = smoothstep(0.15, 0.42, q.z);
      vec2 f2 = q.xy;
      float hL = clamp((0.24 - f2.y) / 0.18, 0.0, 1.0);
      float wL = 0.12 * hL;
      float eyeL = (1.0 - smoothstep(wL, wL + 0.016, abs(f2.x + 0.28))) * smoothstep(0.045, 0.065, f2.y) * (1.0 - smoothstep(0.225, 0.245, f2.y));
      float eyeR = (1.0 - smoothstep(wL, wL + 0.016, abs(f2.x - 0.28))) * smoothstep(0.045, 0.065, f2.y) * (1.0 - smoothstep(0.225, 0.245, f2.y));
      float mouthY = -0.2 + 0.06 * sin(f2.x * 26.0);
      float mouth = (1.0 - smoothstep(0.045, 0.07, abs(f2.y - mouthY))) * (1.0 - smoothstep(0.32, 0.38, abs(f2.x)));
      float carve = clamp(eyeL + eyeR + mouth, 0.0, 1.0) * face;
      vec3 body = orange * (0.42 + 0.7 * clamp(ndl * 0.8 + 0.35, 0.0, 1.0));
      body = mix(body, orange * 0.55, (1.0 - ribs) * 0.35);
      float sheen = pow(max(dot(N, H), 0.0), 26.0) * 0.12;
      body += vec3(1.0, 0.85, 0.6) * sheen;
      vec3 ember = vec3(1.0, 0.62, 0.18) * (0.5 + 0.28 * sin(uTime * 3.0 + f2.x * 8.0 + f2.y * 6.0));
      body = mix(body, vec3(0.06, 0.025, 0.01) + ember * 0.45, carve);
      body += vec3(0.18, 0.08, 0.02) * rim;
      col = body;
    }
  } else if (kind == 6) {
    // ---------- ASTEROID: displaced rock, ridged strata + impact craters -----
    vec3 q = vObjPos;
    vec3 d = normalize(q);
    float n1 = fbm3(q * 2.4 + uSeed * 1.3);
    float n2 = fbm3(q * 5.2 - uSeed * 0.7 + vec3(3.1, 1.7, 4.2));
    float strata = 0.5 + 0.5 * sin(q.y * 11.0 + n1 * 5.0 + q.x * 2.2);
    vec3 rockLo = vec3(0.20, 0.18, 0.17);
    vec3 rockMid = vec3(0.42, 0.37, 0.32);
    vec3 rockHi = vec3(0.62, 0.55, 0.46);
    vec3 rock = mix(rockLo, rockMid, clamp(n1 * 0.9 + strata * 0.35, 0.0, 1.0));
    rock = mix(rock, rockHi, smoothstep(0.6, 0.95, n2) * 0.35);
    vec3 cp = d * 2.3 + uSeed;
    vec3 ip = floor(cp), fp = fract(cp);
    float best = 1e9, pick = 0.0;
    for (int x = -1; x <= 1; x++) {
      for (int y = -1; y <= 1; y++) {
        for (int z = -1; z <= 1; z++) {
          vec3 g = vec3(float(x), float(y), float(z));
          vec3 o = vec3(hash31(ip + g), hash31(ip + g + 17.0), hash31(ip + g + 41.0));
          vec3 r = g + o - fp;
          float dd = dot(r, r);
          if (dd < best) { best = dd; pick = o.x; }
        }
      }
    }
    float cr = mix(0.2, 0.42, fract(pick * 9.1));
    float cd = sqrt(best);
    float bowl = 1.0 - smoothstep(cr * 0.55, cr, cd);
    float rimC = smoothstep(cr * 0.86, cr, cd) * (1.0 - smoothstep(cr, cr * 1.24, cd));
    rock *= 0.86 + 0.3 * n2;
    rock = mix(rock, rock * 0.45, bowl * (0.55 + 0.25 * fract(pick * 3.7)));
    rock += rockHi * rimC * 0.32;
    float crev = 1.0 - smoothstep(0.0, 0.12, abs(fbm3(q * 4.0 + 5.0) * 2.0 - 1.0));
    rock *= 1.0 - crev * 0.35;
    float light = 0.34 + 0.78 * ndl;
    col = rock * light + rockHi * rim * 0.18;
  } else if (kind == 7) {
    // ---------- VOLCANO: open-topped rock cone, glowing crater + lava pool ---
    vec3 q = vObjPos;
    float ang = atan(q.z, q.x);
    float hh = clamp(q.y / 1.04, 0.0, 1.0);
    float rad = length(q.xz);
    // basalt cone rock: ridged strata + ash noise + cooled crust mottling
    float n1 = fbm3(q * 3.0 + uSeed * 1.3);
    float n2 = fbm3(q * 7.5 - uSeed * 0.7 + vec3(3.1, 1.7, 4.2));
    float strata = 0.5 + 0.5 * sin(q.y * 22.0 + n1 * 5.0 + ang * 1.5);
    vec3 rockLo = vec3(0.075, 0.062, 0.06);
    vec3 rockMid = vec3(0.22, 0.17, 0.145);
    vec3 rockHi = vec3(0.40, 0.31, 0.24);
    vec3 rock = mix(rockLo, rockMid, clamp(n1 * 0.85 + strata * 0.35, 0.0, 1.0));
    rock = mix(rock, rockHi, smoothstep(0.58, 0.95, n2) * 0.45);
    float glowPulse = 0.72 + 0.28 * sin(uTime * 3.1 + ang * 4.0 + uSeed);
    vec3 emberHot = vec3(1.0, 0.42 + 0.22 * n2, 0.07);
    float light = 0.34 + 0.76 * ndl;
    if (vPart < 0.5) {
      // outer flank: dark rocky cone with glowing lava rivulets running down
      float flowNoise = fbm3(vec3(ang * 2.3, q.y * 1.1 + uTime * 0.12, uSeed * 0.63));
      float rivulet = 1.0 - smoothstep(0.0, 0.085, abs(flowNoise * 2.0 - 1.0));
      float rivMask = smoothstep(0.28, 0.72, hh) * (0.55 + 0.45 * sin(uTime * 2.3 + q.y * 7.0 + ang * 3.0));
      float riv = rivulet * rivMask;
      col = rock * light + rockHi * rim * 0.16;
      col = mix(col, emberHot * (0.85 + 0.55 * glowPulse), clamp(riv * 0.9, 0.0, 0.92));
      col += emberHot * riv * 0.35 * glowPulse;
    } else if (vPart < 1.5) {
      // inner crater wall: hot rock fading to molten magma toward the floor
      float depth = clamp((1.04 - q.y) / 0.48, 0.0, 1.0);
      float cracks = 1.0 - smoothstep(0.0, 0.11, abs(fbm3(q * 6.0 + vec3(uTime * 0.08, uSeed, 0.0)) * 2.0 - 1.0));
      float glowMask = clamp(depth * 0.85 + cracks * 0.55, 0.0, 1.0);
      col = rock * (0.42 + 0.5 * light) + rockHi * rim * 0.12;
      vec3 magma = mix(vec3(0.95, 0.22, 0.03), vec3(1.0, 0.82, 0.25), clamp(cracks * (0.35 + 0.65 * depth) + depth * 0.3, 0.0, 1.0));
      col = mix(col, magma * (0.9 + 0.55 * glowPulse), clamp(glowMask * (0.55 + 0.35 * depth), 0.0, 0.96));
    } else if (vPart < 2.5) {
      // crater rim lip: scorched rock lit from within by the lava below
      float innerEdge = 1.0 - smoothstep(0.235, 0.30, rad);
      col = rock * (0.42 + 0.72 * ndl) + rockHi * rim * 0.2;
      col = mix(col, emberHot * (0.85 + 0.4 * glowPulse), clamp(innerEdge * (0.55 + 0.25 * n2), 0.0, 0.85));
    } else {
      // lava pool at the bottom of the open crater: churning molten crust
      vec2 lp = q.xz * 13.0 + uSeed;
      float wn = fbm3(vec3(lp.x + uTime * 0.32, 0.0, lp.y - uTime * 0.24));
      float wn2 = fbm3(vec3(lp.x * 2.0 - uTime * 0.22, 4.0, lp.y * 2.0 + uTime * 0.3));
      float crust = smoothstep(0.42, 0.72, wn * 0.72 + wn2 * 0.38);
      vec3 hot = mix(vec3(1.0, 0.25, 0.02), vec3(1.0, 0.88, 0.38), clamp(wn2 * 1.25 - 0.15, 0.0, 1.0));
      vec3 lava = mix(hot, vec3(0.16, 0.055, 0.035), crust * 0.82);
      col = lava * (1.15 + 0.5 * glowPulse) + vec3(1.0, 0.6, 0.2) * 0.12 * rim;
    }
  } else {
    // ---------- SLOT MACHINE: red lacquer cabinet, gold trim, 3 reel drums ---
    // with painted symbols, glowing 777 marquee, bulbs and chrome side lever.
    vec3 p = vObjPos;
    float glossSpec = pow(max(dot(N, H), 0.0), 72.0);
    vec3 gold = vec3(1.0, 0.78, 0.24);
    if (vPart > 0.5 && vPart < 3.5) {
      // ---- reel drum: cream symbol strip + 6 symbols around the X-axis ----
      // Reel 7 sits at angle 0 (front +Z), so a full-turn landing shows 7.
      float cx = vPart < 1.5 ? -0.21 : (vPart < 2.5 ? 0.0 : 0.21);
      vec3 rel = vec3(p.x - cx, p.y - 0.66, p.z - 0.12);
      float phi = atan(rel.y, rel.z);
      float cellF = phi / (TAU / 6.0);
      float idx = mod(floor(cellF + 0.5), 6.0);
      float cyv = cellF - floor(cellF + 0.5);
      float tx = (p.x - cx) / 0.184;
      vec2 s2 = vec2(tx, cyv);
      vec3 strip = vec3(0.95, 0.92, 0.84);
      float border = smoothstep(0.43, 0.48, abs(cyv));
      strip = mix(strip, vec3(0.78, 0.10, 0.09), border * 0.88);
      vec3 symCol = vec3(0.0);
      float symMask = 0.0;
      float aaw = 0.012;
      if (idx < 0.5) {
        // lucky red 7 (top bar + diagonal stroke)
        float top = sdBox2(s2 - vec2(0.0, 0.27), vec2(0.25, 0.06));
        float diag = sdSeg2(s2, vec2(0.21, 0.27), vec2(-0.08, -0.31)) - 0.055;
        float d = min(top, diag);
        symMask = fill2(d, aaw);
        symCol = mix(vec3(0.72, 0.03, 0.04), vec3(1.0, 0.20, 0.12), smoothstep(-0.07, 0.07, -d));
      } else if (idx < 1.5) {
        // BAR plaque
        float d = sdBox2(s2, vec2(0.31, 0.13)) - 0.03;
        symMask = fill2(d, aaw);
        symCol = vec3(0.07, 0.09, 0.24);
        float barD = min(sdBox2(s2 - vec2(-0.16, 0.0), vec2(0.036, 0.075)),
                     min(sdBox2(s2, vec2(0.036, 0.075)),
                         sdBox2(s2 - vec2(0.16, 0.0), vec2(0.036, 0.075))));
        symCol = mix(symCol, vec3(0.96, 0.92, 0.80), fill2(barD, 0.01));
      } else if (idx < 2.5) {
        // pair of cherries with stems + leaf
        float c1 = length(s2 - vec2(-0.11, -0.13)) - 0.14;
        float c2 = length(s2 - vec2(0.12, -0.15)) - 0.14;
        float d = min(c1, c2);
        symCol = mix(vec3(0.72, 0.03, 0.08), vec3(1.0, 0.20, 0.22), smoothstep(0.02, -0.10, d));
        symMask = fill2(d, aaw);
        float stem = min(sdSeg2(s2, vec2(-0.10, -0.02), vec2(0.02, 0.30)),
                         sdSeg2(s2, vec2(0.11, -0.04), vec2(0.02, 0.30))) - 0.018;
        float leaf = length((s2 - vec2(0.10, 0.33)) * vec2(1.0, 2.2)) - 0.085;
        float green = fill2(min(stem, leaf), 0.012);
        symCol = mix(symCol, vec3(0.16, 0.55, 0.18), green);
        symMask = max(symMask, green);
      } else if (idx < 3.5) {
        // golden bell + clapper
        float dome = length(s2 - vec2(0.0, 0.05)) - 0.19;
        float lip = sdBox2(s2 - vec2(0.0, -0.11), vec2(0.24, 0.06));
        float d = min(dome, lip);
        float clap = length(s2 - vec2(0.0, -0.29)) - 0.055;
        symMask = fill2(min(d, clap), aaw);
        vec3 bellGold = mix(vec3(0.72, 0.45, 0.05), vec3(1.0, 0.86, 0.32), smoothstep(0.12, -0.14, d));
        symCol = mix(bellGold, vec3(0.35, 0.18, 0.02), fill2(clap, aaw) * (1.0 - fill2(d, aaw)));
      } else if (idx < 4.5) {
        // cyan diamond gem
        float d = (abs(s2.x) / 0.27 + abs(s2.y) / 0.34 - 1.0) * 0.26;
        symMask = fill2(d, aaw);
        vec3 gem = mix(vec3(0.04, 0.35, 0.72), vec3(0.35, 0.90, 1.0), smoothstep(0.02, -0.20, d));
        gem += vec3(1.0) * smoothstep(0.07, 0.0, abs(s2.x + s2.y * 0.4 + 0.06)) * 0.25;
        symCol = gem;
      } else {
        // lemon with green leaf
        float d = length((s2 - vec2(0.0, -0.03)) * vec2(1.0, 1.28)) - 0.19;
        symMask = fill2(d, aaw);
        symCol = mix(vec3(0.92, 0.70, 0.05), vec3(1.0, 0.93, 0.35), smoothstep(0.14, -0.16, d));
        float leaf = length((s2 - vec2(0.15, 0.17)) * vec2(1.6, 1.0)) - 0.075;
        float lf = fill2(leaf, 0.012);
        symCol = mix(symCol, vec3(0.16, 0.55, 0.18), lf);
        symMask = max(symMask, lf);
      }
      vec3 reelCol = mix(strip, symCol, symMask);
      float endRing = smoothstep(0.078, 0.086, abs(p.x - cx));
      reelCol = mix(reelCol, vec3(0.95, 0.72, 0.20), endRing);
      col = reelCol * (0.42 + 0.78 * ndl) + vec3(1.0) * pow(max(dot(N, H), 0.0), 48.0) * 0.35 + reelCol * rim * 0.18;
    } else if (vPart > 3.5 && vPart < 4.5) {
      // chrome lever arm
      vec3 chrome = vec3(0.76, 0.80, 0.86);
      float env = 0.55 + 0.45 * clamp(reflect(-V, N).y * 0.5 + 0.5, 0.0, 1.0);
      col = chrome * (0.34 + 0.62 * ndl) * env + vec3(1.0) * glossSpec * 0.9 + chrome * rim * 0.45;
    } else if (vPart > 4.5 && vPart < 5.5) {
      // polished gold trim: window frame, dividers, hub, marquee border, crown
      vec3 env = mix(vec3(0.25, 0.16, 0.05), vec3(1.0, 0.95, 0.75), clamp(reflect(-V, N).y * 0.5 + 0.55, 0.0, 1.0));
      col = gold * (0.38 + 0.68 * ndl) + env * (0.35 + 0.4 * rim) + vec3(1.0, 0.95, 0.8) * glossSpec * 0.85;
    } else if (vPart > 5.5 && vPart < 6.5) {
      // marquee bulbs: warm glowing chase lights
      float blink = 0.55 + 0.45 * sin(uTime * 7.0 + p.x * 26.0 + p.y * 15.0 + uSeed * 3.0);
      col = vec3(1.0, 0.84, 0.42) * (0.85 + 0.95 * blink) + vec3(1.0, 0.97, 0.85) * blink * 0.5;
    } else if (vPart > 6.5 && vPart < 7.5) {
      // dark recessed interior, feet, coin tray, coin slot, lever boss
      vec3 dark = vec3(0.05, 0.045, 0.055);
      col = dark * (0.5 + 0.6 * ndl) + vec3(0.35, 0.32, 0.30) * glossSpec * 0.4 + dark * rim * 0.2;
    } else if (vPart > 7.5 && vPart < 8.5) {
      // glossy red lever knob
      vec3 red = vec3(0.82, 0.06, 0.07);
      col = red * (0.42 + 0.72 * ndl) + vec3(1.0, 0.9, 0.85) * glossSpec * 1.1 + red * rim * 0.5;
    } else if (vPart > 8.5) {
      // glowing 777 marquee sign face
      float dx = mod(p.x + 0.36, 0.24) - 0.12;
      float dy = p.y - 1.29;
      float top = sdBox2(vec2(dx, dy - 0.045), vec2(0.068, 0.019));
      float diag = sdSeg2(vec2(dx, dy), vec2(0.055, 0.045), vec2(-0.028, -0.062)) - 0.016;
      float digit = 1.0 - smoothstep(-0.004, 0.004, min(top, diag));
      float inPanel = step(abs(p.x), 0.365) * step(1.225, p.y) * step(p.y, 1.355);
      float pulse = 0.78 + 0.22 * sin(uTime * 6.0 + uSeed);
      vec3 bg = mix(vec3(0.30, 0.015, 0.03), vec3(0.08, 0.01, 0.015), clamp(abs(p.x) * 2.0, 0.0, 1.0));
      vec3 lit = vec3(1.0, 0.82, 0.30) * (1.5 + 0.8 * pulse);
      col = mix(bg, lit, digit * inPanel) * inPanel + bg * (1.0 - inPanel) * 0.5;
      col += vec3(1.0, 0.7, 0.25) * digit * inPanel * 0.6;
    } else {
      // red lacquer cabinet body with grain, gloss and gold pinstripes
      float n = fbm3(vec3(p.x * 6.0, p.y * 9.0, p.z * 6.0 + uSeed));
      vec3 redA = vec3(0.42, 0.025, 0.035);
      vec3 redB = vec3(0.72, 0.08, 0.075);
      vec3 paint = mix(redA, redB, smoothstep(0.25, 0.8, n * 0.7 + 0.3 * (0.5 + 0.5 * sin(p.y * 26.0 + n * 4.0))));
      float front = smoothstep(0.20, 0.25, p.z);
      float stripe = front * smoothstep(0.016, 0.008, abs(p.y - 0.46)) + front * smoothstep(0.016, 0.008, abs(p.y - 1.0));
      col = paint * (0.34 + 0.72 * ndl) + vec3(1.0, 0.86, 0.9) * glossSpec * 0.55 + paint * rim * 0.35;
      col = mix(col, gold * (0.55 + 0.6 * ndl), clamp(stripe, 0.0, 1.0));
    }
  }
  col = col / (1.0 + col * 0.08);
  outColor = vec4(clamp(col, 0.0, 1.0), clamp(uAlpha, 0.0, 1.0));
}`;

// ------------------------------------------------------------- 3D animals ----
// Procedural 3D animal models for the extended arsenal, built in
// src/ext_animals.js. uKind selects the animal + material:
//   0 Noodles the Goose   1 Purrcy the Cat   2 Kaiju (giant lizard)
//   3 Slippery Eel        4 Lucky Cat        5 Frog Rain frog
//   6 Coral Reef tiny fish (tinted by uColor)
// The vertex shader animates legs/tail/paw/jaw/swim waves from uWalk, uMouth,
// uWag; the fragment shader provides fur, feathers, scales, wet eel skin,
// golden ceramic, frog spots and fish stripes.
export const EXTANIMAL_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aPart;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform float uTime;
uniform float uSeed;
uniform float uKind;
uniform float uMouth;
uniform float uWag;
uniform float uWalk;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vColor;
out vec3 vObjPos;
out vec3 vObjNormal;
out float vPart;

void main() {
  vec3 p = aPosition;
  float part = aPart;
  if (uKind < 0.5) {
    // GOOSE: waddle legs, wing lift when honking, hinged lower beak, neck sway
    if (part > 3.5 && part < 4.5) {
      p.z += sin(uWalk) * 0.028;
      p.y += max(0.0, -sin(uWalk)) * 0.018;
    } else if (part > 4.5 && part < 5.5) {
      p.z -= sin(uWalk) * 0.028;
      p.y += max(0.0, sin(uWalk)) * 0.018;
    } else if (part > 5.5 && part < 7.5) {
      float s = (part > 6.5) ? -1.0 : 1.0;
      p.x += s * uMouth * 0.036;
      p.y += uMouth * 0.045;
    } else if (part > 2.5 && part < 3.5) {
      float t = smoothstep(0.18, 0.27, p.z);
      p.y -= uMouth * 0.036 * t;
    }
    float h = smoothstep(0.24, 0.4, p.y);
    p.z += sin(uWalk * 2.0 + 0.9) * 0.012 * h + sin(uTime * 2.3 + uSeed) * 0.006 * h;
    p.x += sin(uTime * 1.9 + uSeed * 2.0) * 0.008 * h;
  } else if (uKind < 1.5) {
    // CAT: swishing tail + swinging batting paw + ear twitch
    if (part > 3.5 && part < 4.5) {
      float t = 1.0 - smoothstep(-0.36, -0.12, p.z);
      p.x += (sin(uTime * 3.4 + uSeed * 2.0 + p.z * 5.0) * 0.045 + uWag * 0.05) * t;
      p.y += sin(uTime * 2.1 + uSeed) * 0.02 * t;
    } else if (part > 4.5 && part < 5.5) {
      p.y += uMouth * 0.075;
      p.z += uMouth * 0.085;
      p.x += uMouth * 0.02;
    }
    float top = smoothstep(0.42, 0.475, p.y);
    p.x += sin(uTime * 5.0 + uSeed + p.z * 20.0) * 0.004 * top;
  } else if (uKind < 2.5) {
    // KAIJU: stop-motion stomping legs, chomping lower jaw, swaying tail
    if (part > 4.5 && part < 5.5) {
      float sw = sin(uWalk);
      p.y += max(0.0, sw) * 0.07;
      p.z += sw * 0.06;
    } else if (part > 5.5 && part < 6.5) {
      float sw = -sin(uWalk);
      p.y += max(0.0, sw) * 0.07;
      p.z += sw * 0.06;
    } else if (part > 3.5 && part < 4.5) {
      float t = smoothstep(0.26, 0.52, p.z);
      p.y -= uMouth * 0.11 * t;
      p.z -= uMouth * 0.025 * t;
    }
    float tail = 1.0 - smoothstep(-1.1, -0.25, p.z);
    p.x += sin(uTime * 2.4 + uSeed + p.z * 3.4) * 0.1 * tail;
    p.y += sin(uTime * 1.7 + uSeed) * 0.015 * tail;
  } else if (uKind < 3.5) {
    // EEL: serpentine swimming wave, strongest toward the tail
    float tail = 1.0 - smoothstep(-0.34, 0.22, p.z);
    float w = uTime * 11.0 + uSeed * 2.0 - p.z * 16.0;
    p.x += sin(w) * 0.065 * (0.25 + 0.75 * tail);
    p.y += cos(w * 0.7) * 0.012 * tail;
  } else if (uKind < 4.5) {
    // LUCKY CAT: raised paw waves around its shoulder pivot
    if (part > 3.5 && part < 4.5) {
      float a = (uMouth - 0.5) * 0.55;
      float ca = cos(a), sa = sin(a);
      vec2 q = vec2(p.x - 0.095, p.y - 0.255);
      p.x = 0.095 + q.x * ca - q.y * sa;
      p.y = 0.255 + q.x * sa + q.y * ca;
    }
  } else if (uKind < 5.5) {
    // FROG: stretch a little when airborne in a hop
    float air = clamp(uWalk, 0.0, 1.0);
    p.y += air * 0.02 * smoothstep(0.0, 0.5, p.y);
    if (p.z < -0.03) p.z -= air * 0.025 * (1.0 - smoothstep(-0.09, -0.03, p.z));
  } else if (uKind < 6.5) {
    // FISH: gentle tail swish
    float tail = 1.0 - smoothstep(-0.11, 0.02, p.z);
    p.x += sin(uTime * 12.0 + uSeed * 3.0 + p.z * 22.0) * 0.03 * tail;
  } else {
    // SAMURAI: marching legs, raised katana arm chopping forward at the
    // strike, then a respectful bow of the upper body after the slash.
    if (part > 7.5 && part < 8.5) {
      float a = sin(uWalk) * 0.3;
      float ca = cos(a), sa = sin(a);
      vec2 q = vec2(p.y - 0.63, p.z);
      p.y = 0.63 + q.x * ca - q.y * sa;
      p.z = q.x * sa + q.y * ca;
    } else if (part > 8.5 && part < 9.5) {
      float a = -sin(uWalk) * 0.3;
      float ca = cos(a), sa = sin(a);
      vec2 q = vec2(p.y - 0.63, p.z);
      p.y = 0.63 + q.x * ca - q.y * sa;
      p.z = q.x * sa + q.y * ca;
    } else if (part > 9.5 && part < 10.5) {
      float a = sin(uWalk) * 0.24;
      float ca = cos(a), sa = sin(a);
      vec2 q = vec2(p.y - 0.95, p.z - 0.02);
      p.y = 0.95 + q.x * ca - q.y * sa;
      p.z = 0.02 + q.x * sa + q.y * ca;
    }
    // Sword arm + hilt + katana blade (parts 4, 5, 7) rotate around the right
    // shoulder pivot (0.30, 0.92, 0.02): raised overhead (uMouth 0) -> chopped
    // down and forward (uMouth 1).
    if ((part > 3.5 && part < 5.5) || (part > 6.5 && part < 7.5)) {
      float a = mix(-0.55, 1.95, clamp(uMouth, 0.0, 1.0));
      float ca = cos(a), sa = sin(a);
      vec2 q = vec2(p.y - 0.92, p.z - 0.02);
      p.y = 0.92 + q.x * ca - q.y * sa;
      p.z = 0.02 + q.x * sa + q.y * ca;
    }
    // Bow: everything above the legs leans forward around the waist (uWag).
    if (part < 7.5 && uWag > 0.001) {
      float a = clamp(uWag, 0.0, 1.0) * 0.42;
      float ca = cos(a), sa = sin(a);
      vec2 q = vec2(p.y - 0.7, p.z);
      p.y = 0.7 + q.x * ca - q.y * sa;
      p.z = q.x * sa + q.y * ca;
    }
  }
  vec4 wp = uModel * vec4(p, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  vColor = aColor;
  vObjPos = p;
  vObjNormal = aNormal;
  vPart = part;
  gl_Position = uViewProj * wp;
}`;

export const EXTANIMAL_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vColor;
in vec3 vObjPos;
in vec3 vObjNormal;
in float vPart;

uniform vec3 uCamPos;
uniform vec3 uColor;
uniform float uTime;
uniform float uSeed;
uniform float uKind;
uniform float uAlpha;

out vec4 outColor;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(hash31(i), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
                mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x), f.y);
  float b = mix(mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
                mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x), f.y);
  return mix(a, b, f.z);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.35, 0.85, 0.45));
  float ndl = max(dot(N, L), 0.0);
  float ndv = max(dot(N, V), 0.0);
  float rim = pow(1.0 - ndv, 2.2);
  vec3 H = normalize(L + V);
  float sH = max(dot(N, H), 0.0);
  vec3 base = vColor;
  vec3 col;
  int kind = int(uKind + 0.5);

  if (kind == 0) {
    // ---- GOOSE: soft white feathers, orange beak/feet, glossy dark eyes -----
    if (vPart > 1.5 && vPart < 2.5) {
      col = base * (0.3 + 0.45 * ndl) + vec3(1.0) * pow(sH, 90.0) * 1.2;
    } else if (vPart > 0.5 && vPart < 1.5) {
      col = base * (0.45 + 0.62 * ndl) + vec3(1.0, 0.86, 0.6) * pow(sH, 36.0) * 0.4 + base * rim * 0.18;
    } else if (vPart > 2.5 && vPart < 3.5) {
      col = base * (0.45 + 0.6 * ndl) + vec3(1.0, 0.86, 0.6) * pow(sH, 30.0) * 0.35;
    } else {
      float streak = 0.5 + 0.5 * sin(vObjPos.y * 88.0 + sin(vObjPos.z * 24.0 + vObjPos.x * 17.0 + uSeed) * 2.0);
      float grain = hash31(floor(vObjPos * 42.0) + uSeed);
      base *= 0.9 + 0.08 * streak + 0.05 * grain;
      float wrap = 0.16 * max(dot(N, normalize(L + N * 0.6)), 0.0);
      col = base * (0.44 + 0.58 * ndl + wrap) + vec3(0.78, 0.85, 0.98) * rim * 0.3 + vec3(1.0, 0.92, 0.8) * 0.05 * max(-N.y, 0.0);
    }
  } else if (kind == 1) {
    // ---- CAT: tuxedo fur, glossy green eyes, pink nose ----------------------------------
    if (vPart > 2.5 && vPart < 3.5) {
      col = base * (0.55 + 0.45 * ndl) + base * 0.22 + vec3(1.0, 1.0, 0.82) * pow(sH, 80.0) * 1.2;
    } else if (vPart > 1.5 && vPart < 2.5) {
      col = base * (0.5 + 0.55 * ndl) + vec3(1.0) * pow(sH, 26.0) * 0.3 + rim * 0.12;
    } else if (vPart > 0.5 && vPart < 1.5) {
      float streak = 0.5 + 0.5 * sin(vObjPos.y * 84.0 + sin(vObjPos.z * 26.0 + vObjPos.x * 18.0 + uSeed) * 1.8);
      base *= 0.9 + 0.1 * streak;
      col = base * (0.45 + 0.6 * ndl + 0.14 * max(dot(N, normalize(L + N * 0.6)), 0.0)) + rim * 0.14 + vec3(1.0, 0.95, 0.86) * 0.05 * max(-N.y, 0.0);
    } else {
      float streak = 0.5 + 0.5 * sin(vObjPos.y * 82.0 + sin(vObjPos.x * 30.0 + vObjPos.z * 25.0 + uSeed) * 1.6);
      base *= 0.9 + 0.14 * streak;
      col = base * (0.5 + 0.7 * ndl) + base * rim * 0.5 + vec3(0.26, 0.32, 0.46) * (pow(sH, 18.0) * 0.32 + rim * 0.45);
    }
  } else if (kind == 2) {
    // ---- KAIJU: scaly green body, banded belly, teal plates, amber eyes --------------
    if (vPart > 2.5 && vPart < 3.5) {
      col = base * (0.55 + 0.5 * ndl) + vec3(1.0, 0.86, 0.5) * pow(sH, 70.0) * 1.1 + base * 0.18;
    } else if (vPart > 6.5) {
      col = base * (0.45 + 0.62 * ndl) + vec3(1.0) * pow(sH, 40.0) * 0.5 + rim * 0.2;
    } else if (vPart > 1.5 && vPart < 2.5) {
      float ridge = 0.5 + 0.5 * sin(vObjPos.z * 90.0 + vObjPos.y * 30.0);
      col = base * (0.42 + 0.58 * ndl) * (0.86 + 0.18 * ridge) + vec3(0.55, 0.95, 1.0) * rim * 0.28;
    } else if (vPart > 0.5 && vPart < 1.5) {
      float band = 0.5 + 0.5 * sin(vObjPos.y * 92.0);
      col = base * (0.5 + 0.52 * ndl) * (0.84 + 0.2 * band) + vec3(1.0, 0.95, 0.82) * rim * 0.18;
    } else {
      float sc = noise3(vObjPos * vec3(25.0, 17.0, 25.0) + uSeed);
      float ridge = 0.5 + 0.5 * sin(vObjPos.y * 64.0 + sc * 6.0 + vObjPos.z * 18.0);
      base *= 0.8 + 0.24 * sc + 0.12 * ridge;
      float stripe = smoothstep(0.55, 0.9, 0.5 + 0.5 * sin(vObjPos.z * 22.0 + vObjPos.y * 4.0));
      base = mix(base, base * 0.58, stripe * 0.32 * (1.0 - smoothstep(-0.2, 0.4, vObjNormal.y)));
      col = base * (0.4 + 0.66 * ndl) + vec3(0.22, 0.42, 0.22) * rim * 0.22;
    }
  } else if (kind == 3) {
    // ---- EEL: wet teal skin with spots, cream belly, glossy highlights ---------------
    if (vPart > 1.5 && vPart < 2.5) {
      col = base * (0.25 + 0.45 * ndl) + vec3(1.0) * pow(sH, 100.0) * 1.3;
    } else {
      float belly = 1.0 - smoothstep(-0.55, 0.1, vObjNormal.y);
      vec3 skin = mix(vColor, uColor * 1.08, 0.5);
      float sp = smoothstep(0.6, 0.82, noise3(vObjPos * 34.0 + uSeed * 2.0));
      skin = mix(skin, skin * 0.42 + vec3(0.02, 0.08, 0.06), sp * (1.0 - belly) * 0.7);
      base = mix(skin, vec3(0.9, 0.92, 0.72), belly * 0.85);
      float shimmer = 0.5 + 0.5 * sin(vObjPos.z * 64.0 + uTime * 5.0 + uSeed);
      col = base * (0.42 + 0.6 * ndl + 0.12 * shimmer) + vec3(0.82, 0.97, 1.0) * (pow(sH, 56.0) * 0.8 + pow(sH, 12.0) * 0.16) + vec3(0.5, 0.9, 1.0) * rim * 0.3;
    }
  } else if (kind == 4) {
    // ---- LUCKY CAT: gold ceramic, cream accents, red collar, koban coin --------------
    if (vPart > 4.5 && vPart < 5.5) {
      col = base * (0.3 + 0.5 * ndl) + vec3(1.0) * pow(sH, 90.0) * 1.15;
    } else if (vPart > 5.5 && vPart < 6.5) {
      col = base * (0.5 + 0.55 * ndl) + vec3(1.0) * pow(sH, 30.0) * 0.3;
    } else if (vPart > 3.5 && vPart < 4.5) {
      col = base * (0.45 + 0.6 * ndl) + vec3(1.0, 0.9, 0.55) * pow(sH, 44.0) * 0.8 + vec3(1.0, 0.82, 0.4) * rim * 0.28;
    } else if (vPart > 2.5 && vPart < 3.5) {
      float emb = 0.86 + 0.14 * sin(vObjPos.y * 130.0 + vObjPos.x * 70.0);
      col = base * emb * (0.5 + 0.6 * ndl) + vec3(1.0, 0.92, 0.6) * pow(sH, 46.0) * 0.95 + vec3(1.0, 0.85, 0.5) * rim * 0.35;
    } else if (vPart > 1.5 && vPart < 2.5) {
      col = base * (0.45 + 0.6 * ndl) + vec3(1.0, 0.85, 0.8) * pow(sH, 34.0) * 0.45 + base * rim * 0.12;
    } else if (vPart > 0.5 && vPart < 1.5) {
      col = base * (0.5 + 0.55 * ndl) + vec3(1.0) * pow(sH, 30.0) * 0.28 + rim * 0.12;
    } else {
      float mott = noise3(vObjPos * 20.0 + uSeed);
      base *= 0.86 + 0.26 * mott;
      col = base * (0.45 + 0.62 * ndl) + vec3(1.0, 0.9, 0.55) * pow(sH, 50.0) * 0.85 + vec3(1.0, 0.82, 0.4) * rim * 0.24;
    }
  } else if (kind == 5) {
    // ---- FROG: wet green skin with dark spots, cream throat, glossy eyes ------------
    if (vPart > 1.5 && vPart < 2.5) {
      col = base * (0.25 + 0.45 * ndl) + vec3(1.0) * pow(sH, 95.0) * 1.25;
    } else if (vPart > 0.5 && vPart < 1.5) {
      col = base * (0.46 + 0.56 * ndl) + vec3(1.0, 0.97, 0.8) * rim * 0.14;
    } else {
      float spot = smoothstep(0.8, 0.95, noise3(vObjPos * 48.0 + uSeed * 2.0));
      float mott = noise3(vObjPos * 18.0 + uSeed);
      base *= 0.84 + 0.24 * mott;
      base = mix(base, base * 0.42, spot * 0.75);
      col = base * (0.42 + 0.62 * ndl) + vec3(0.85, 1.0, 0.8) * (pow(sH, 38.0) * 0.42 + rim * 0.22);
    }
  } else if (kind == 6) {
    // ---- FISH: striped body + fins tinted by uColor ----------------------------------
    if (vPart > 1.5 && vPart < 2.5) {
      col = base * (0.25 + 0.4 * ndl) + vec3(1.0) * pow(sH, 90.0) * 1.2;
    } else if (vPart > 0.5 && vPart < 1.5) {
      vec3 fin = mix(vColor, uColor, 0.35);
      col = fin * (0.5 + 0.52 * ndl) + vec3(1.0, 0.95, 0.85) * rim * 0.18;
    } else {
      float band = 0.5 + 0.5 * sin(vObjPos.z * 125.0 + uSeed * 2.0);
      vec3 body = mix(uColor, vec3(1.0, 0.97, 0.88), smoothstep(0.6, 0.92, band) * 0.65);
      body = mix(body, body * 0.5, (1.0 - smoothstep(-0.7, 0.0, vObjNormal.y)) * 0.22);
      col = body * (0.46 + 0.6 * ndl) + vec3(1.0) * pow(sH, 46.0) * 0.55 + vec3(0.85, 0.95, 1.0) * rim * 0.22;
    }
  } else {
    // ---- SAMURAI: lacquered steel-blue armour like Roboto's mecha plates,
    // crimson odoshi lacing, polished gold crest/medallions, glowing eye
    // slits and a folded katana blade with a bright hamon wave. Part ids:
    // 0 lacquer plates, 1 gold crest, 2 crimson lacing, 3 dark iron/cloth,
    // 4 katana blade, 5 gold hilt fittings, 6 glowing eye slit, 7 sword arm,
    // 8 left leg, 9 right leg, 10 left arm.
    if (vPart > 5.5 && vPart < 6.5) {
      float pulse = 0.85 + 0.15 * sin(uTime * 6.0 + uSeed);
      col = base * (1.15 + 0.35 * pulse) + vec3(0.4, 0.7, 0.95) * 0.3;
    } else if (vPart > 3.5 && vPart < 4.5) {
      float hamon = 0.5 + 0.5 * sin(vObjPos.y * 64.0 + sin(vObjPos.z * 28.0 + uSeed) * 1.6);
      vec3 steel = mix(vec3(0.58, 0.72, 0.92), vec3(1.0, 1.0, 1.0), smoothstep(0.4, 0.9, hamon));
      col = steel * (0.42 + 0.62 * ndl) + vec3(0.9, 0.97, 1.0) * pow(sH, 90.0) * 1.35 + vec3(0.55, 0.8, 1.0) * rim * 0.35;
    } else if ((vPart > 4.5 && vPart < 5.5) || (vPart > 0.5 && vPart < 1.5)) {
      float glint = 0.82 + 0.18 * sin(vObjPos.y * 90.0 + uSeed * 2.0);
      col = base * glint * (0.42 + 0.66 * ndl) + vec3(1.0, 0.9, 0.55) * pow(sH, 52.0) * 0.95 + vec3(1.0, 0.82, 0.4) * rim * 0.3;
    } else if (vPart > 1.5 && vPart < 2.5) {
      float weave = 0.5 + 0.5 * sin(vObjPos.y * 150.0 + vObjPos.x * 90.0);
      col = base * (0.84 + 0.18 * weave) * (0.46 + 0.6 * ndl) + vec3(1.0, 0.72, 0.66) * pow(sH, 26.0) * 0.28 + base * rim * 0.16;
    } else {
      float bright = max(base.r, max(base.g, base.b));
      float cloth = 1.0 - smoothstep(0.26, 0.42, bright);
      if (cloth > 0.5) {
        // dark indigo cloth sleeves, hakama, sandals and iron joints
        float weave = hash31(floor(vObjPos * 110.0) + uSeed);
        base *= 0.84 + 0.22 * weave;
        col = base * (0.44 + 0.62 * ndl) + vec3(0.42, 0.56, 0.85) * rim * 0.24;
      } else {
        // glossy urushi lacquer plates (do, sode, shikoro, kusazuri, shin guards)
        float grain = noise3(vObjPos * 24.0 + uSeed);
        base *= 0.9 + 0.14 * grain;
        col = base * (0.36 + 0.68 * ndl) + vec3(1.0, 0.98, 0.94) * pow(sH, 62.0) * 0.9 + vec3(0.6, 0.8, 1.0) * rim * 0.32;
      }
    }
  }
  col = col / (1.0 + col * 0.08);
  outColor = vec4(clamp(col, 0.0, 1.0), clamp(uAlpha, 0.0, 1.0));
}`;

// ------------------------------------------------------------- makeover look
export const EXTLOOK_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vN;
out vec3 vW;
out vec3 vL;

void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vW = w.xyz;
  vL = aPos;
  vN = mat3(uModel) * aNormal;
  gl_Position = uViewProj * w;
}`;

export const EXTLOOK_FS = `#version 300 es
precision highp float;

in vec3 vN;
in vec3 vW;
in vec3 vL;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uSeed;
uniform float uKind;
uniform float uHighlight;
uniform float uHit;
uniform vec3 uColA;
uniform vec3 uColB;

out vec4 outColor;

const float TAU = 6.2831853;

// ------------------------------------------------------------ noise helpers ---
// Dave Hoskins style hash (no trig, good distribution in 3D)
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p.yx + 19.19);
  return fract(p.x * p.y);
}
float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i);
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  return mix(mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
             mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y), u.z);
}
float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise3(p);
    p = p * 2.07 + vec3(13.1, 7.7, 5.3);
    a *= 0.5;
  }
  return v;
}
// Worley / cellular noise: x = F1 (nearest), y = F2 (second nearest)
vec2 worley3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float f1 = 8.0;
  float f2 = 8.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      for (int z = -1; z <= 1; z++) {
        vec3 g = vec3(float(x), float(y), float(z));
        vec3 o = hash33(i + g);
        vec3 rv = g + o - f;
        float d = dot(rv, rv);
        if (d < f1) { f2 = f1; f1 = d; }
        else if (d < f2) { f2 = d; }
      }
    }
  }
  return sqrt(vec2(f1, f2));
}
vec3 spectrum(float t) { return 0.5 + 0.5 * cos(TAU * (t + vec3(0.0, 0.33, 0.67))); }
float invSS(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }
vec2 rot2(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

void main() {
  vec3 n = normalize(vN);
  vec3 fn = normalize(cross(dFdx(vW), dFdy(vW)));
  vec3 vdir = normalize(uCamPos - vW);
  vec3 L = normalize(vec3(0.45, 0.85, 0.55));
  vec3 p = normalize(vL);
  float lon = atan(p.z, p.x);
  int k = int(uKind + 0.5);
  vec3 base = uColA;
  vec3 acc = uColB;
  float gloss = 0.75;
  float rim = pow(1.0 - max(dot(n, vdir), 0.0), 3.0);

  if (k == 0) {
    // PUPPY: fbm fur streaks, ear patches, cream muzzle, glossy nose/tongue,
    // dark eyes with sparkle highlights, full car-paint clearcoat.
    float fur = fbm3(p * vec3(9.0, 4.5, 9.0) + uSeed);
    vec3 brown = mix(uColA * 0.9, uColB, 0.35 + 0.25 * fur);
    brown *= 0.86 + 0.28 * fur;
    // The face is drawn on BOTH the +Z and -Z hemispheres (|p.z|), so the
    // spinning planet always shows a puppy face toward the player.
    vec3 pf = vec3(p.x, p.y, abs(p.z));
    float earL = invSS(0.35, 0.58, length(pf - normalize(vec3(-0.64, 0.60, 0.45))));
    float earR = invSS(0.35, 0.58, length(pf - normalize(vec3(0.64, 0.60, 0.45))));
    vec3 earCol = uColB * (0.72 + 0.2 * fur);
    base = mix(brown, earCol, clamp(earL + earR, 0.0, 1.0) * 0.95);
    float muzzle = invSS(0.30, 0.62, length(pf - normalize(vec3(0.0, -0.22, 0.94))));
    float brow = invSS(0.10, 0.24, length(pf - normalize(vec3(-0.30, 0.32, 0.90)))) + invSS(0.10, 0.24, length(pf - normalize(vec3(0.30, 0.32, 0.90))));
    base = mix(base, vec3(0.99, 0.95, 0.86) * (0.94 + 0.08 * fur), muzzle * 0.9);
    base = mix(base, uColB * 0.9, clamp(brow, 0.0, 1.0) * 0.45);
    float eye = invSS(0.07, 0.115, length(pf - normalize(vec3(-0.34, 0.26, 0.90)))) + invSS(0.07, 0.115, length(pf - normalize(vec3(0.34, 0.26, 0.90))));
    base = mix(base, vec3(0.05, 0.04, 0.06), clamp(eye, 0.0, 1.0));
    float glint = invSS(0.0, 0.036, length(pf - normalize(vec3(-0.31, 0.30, 0.93)))) + invSS(0.0, 0.036, length(pf - normalize(vec3(0.37, 0.30, 0.93))));
    base = mix(base, vec3(1.0), clamp(glint, 0.0, 1.0) * 0.9);
    float nose = invSS(0.07, 0.17, length(pf - normalize(vec3(0.0, -0.02, 1.0))));
    base = mix(base, vec3(0.06, 0.05, 0.06), nose);
    float tongue = invSS(0.06, 0.17, length(pf - normalize(vec3(0.0, -0.42, 0.88)))) * invSS(-0.45, -0.32, p.y);
    base = mix(base, vec3(1.0, 0.45, 0.52), tongue * 0.9);
    gloss = 1.0;
  } else if (k == 1) {
    // DINO WORLDS: Worley scale cells (F2-F1 ridges), per-cell colour, dome
    // shading, dorsal plates and dark stripes, metallic car-paint sheen.
    vec3 wp = p * 4.6 + uSeed * 0.37;
    vec2 w = worley3(wp);
    float interior = smoothstep(0.0, 0.2, w.y - w.x);
    float edge = 1.0 - interior;
    float cellH = hash31(floor(wp) + 0.5);
    vec3 scaleA = mix(uColA, uColB, 0.25 + 0.65 * cellH);
    float dome = (1.0 - smoothstep(0.0, 0.42, w.x)) * interior;
    base = mix(mix(uColA, uColB, 0.35) * 0.45, scaleA, interior);
    base *= 0.82 + 0.35 * dome;
    base = mix(base, uColB * 0.45, edge * 0.55);
    float plate = smoothstep(0.78, 0.95, abs(p.y)) * smoothstep(0.2, 0.6, abs(sin(lon * 6.0 + uSeed)));
    base = mix(base, uColB * 0.55, plate * 0.7);
    base += spectrum(cellH + uTime * 0.05) * edge * 0.08;
    gloss = 0.92;
  } else if (k == 2) {
    // SUSHI: salmon band with fat marbling, rice grains (Worley dots), nori
    // wrap with fibrous texture, toasted sesame seeds.
    float grain = fbm3(p * vec3(14.0, 22.0, 14.0) + uSeed);
    float band = abs(fract(p.y * 2.1 + 0.5 + uSeed * 0.013) - 0.5);
    float salmonMask = invSS(0.36, 0.54, band);
    float fat = 0.5 + 0.5 * sin(p.y * 60.0 + sin(lon * 3.0 + uSeed) * 2.2 + grain * 5.0);
    float marbling = smoothstep(0.55, 0.92, fat);
    vec3 salmon = mix(vec3(1.0, 0.40, 0.28), vec3(1.0, 0.62, 0.48), grain * 0.8);
    salmon = mix(salmon, vec3(1.0, 0.88, 0.80), marbling * 0.6);
    salmon *= 0.9 + 0.18 * fbm3(p * 30.0 + 3.0);
    vec2 ric = worley3(p * 19.0 + uSeed);
    float riceGrain = invSS(0.12, 0.45, ric.x);
    vec3 rice = mix(vec3(0.82, 0.80, 0.74), vec3(1.0, 0.99, 0.95), riceGrain * 0.8 + grain * 0.2);
    rice *= 0.9 + 0.12 * grain;
    base = mix(rice, salmon, salmonMask);
    vec3 fp = fract(p * 16.0 + 0.5) - 0.5;
    float sesame = step(0.93, hash31(floor(p * 16.0 + 0.5) + 7.0)) * invSS(0.18, 0.34, length(fp));
    base = mix(base, vec3(0.98, 0.90, 0.68), sesame * 0.85 * salmonMask);
    float na = abs(lon + 0.9 + uSeed);
    float nori = invSS(0.24, 0.31, na) * invSS(0.82, 0.95, abs(p.y));
    vec3 noriCol = vec3(0.035, 0.11, 0.07) * (0.75 + 0.6 * fbm3(p * 26.0 + 5.0));
    base = mix(base, noriCol, nori);
    gloss = 0.86;
  } else if (k == 3) {
    // PIZZA: mottled melted cheese, blistered bubbles, jittered pepperoni
    // discs with rims/oil, herb flecks and a golden crust with flour dusting.
    float melt = fbm3(p * 5.2 + uSeed);
    float bubbles = smoothstep(0.62, 0.82, fbm3(p * 11.0 + uSeed * 1.7));
    vec3 cheese = mix(vec3(0.98, 0.76, 0.24), vec3(1.0, 0.88, 0.42), melt);
    cheese = mix(cheese, vec3(1.0, 0.94, 0.62), bubbles * 0.55);
    vec3 cp = p * 2.6 + uSeed * 0.11;
    vec3 ci = floor(cp);
    float pep = 0.0;
    float pepRim = 0.0;
    float pepGloss = 0.0;
    for (int x = -1; x <= 1; x++) {
      for (int y = -1; y <= 1; y++) {
        for (int z = -1; z <= 1; z++) {
          vec3 g = vec3(float(x), float(y), float(z));
          vec3 h = hash33(ci + g + uSeed * 0.7);
          if (h.x > 0.5) {
            vec3 center = ci + g + 0.5 + (h - 0.5) * 0.4;
            vec3 dv = cp - center;
            float dist = length(dv);
            float rr = 0.26 + 0.07 * h.y;
            pep = max(pep, invSS(rr - 0.03, rr, dist));
            pepRim = max(pepRim, smoothstep(rr - 0.09, rr - 0.02, dist) * invSS(rr, rr + 0.02, dist));
            pepGloss = max(pepGloss, invSS(0.0, rr * 0.7, length(dv - vec3(-0.06, 0.06, 0.02))));
          }
        }
      }
    }
    vec3 pepCol = mix(vec3(0.78, 0.14, 0.10), vec3(0.92, 0.28, 0.16), melt);
    pepCol = mix(pepCol, vec3(0.50, 0.07, 0.05), pepRim * 0.7);
    pepCol += vec3(0.35, 0.2, 0.1) * pepGloss * 0.5;
    base = mix(cheese, pepCol, pep);
    float crust = smoothstep(0.78, 0.92, abs(p.y) + (melt - 0.5) * 0.08);
    vec3 crustCol = mix(vec3(0.86, 0.60, 0.30), vec3(0.68, 0.42, 0.18), melt);
    crustCol = mix(crustCol, vec3(1.0, 0.95, 0.86), pow(noise3(p * 24.0 + uSeed), 2.0) * 0.25);
    base = mix(base, crustCol, crust);
    vec3 bf = fract(p * 14.0 + 0.5) - 0.5;
    float basil = step(0.94, hash31(floor(p * 14.0 + uSeed) + 3.0)) * invSS(0.2, 0.36, length(bf));
    base = mix(base, vec3(0.14, 0.45, 0.16), basil * (1.0 - crust) * 0.85);
    gloss = 0.82;
  } else if (k == 4) {
    // KARAOKE BALL: glossy colour panels, LED equalizer ring around the
    // equator, speaker grille dots on the back, rainbow edge glints.
    float panel = floor((lon + 3.14159265) / TAU * 8.0) + floor((p.y + 1.0) * 3.0) * 4.0;
    vec3 disco = spectrum(fract(panel * 0.11 + uSeed * 0.01 + uTime * 0.04));
    float seam = smoothstep(0.035, 0.0, abs(fract((lon + 3.14159265) / TAU * 8.0) - 0.5));
    base = mix(vec3(0.035, 0.04, 0.08), disco, 0.62 + 0.25 * sin(p.y * 6.0 + uTime * 1.5));
    base = mix(base, vec3(0.02, 0.02, 0.05), seam * 0.7);
    float eqZone = invSS(0.07, 0.11, abs(p.y)) * smoothstep(0.2, 0.45, p.z + 0.35);
    float barId = floor((lon + 3.14159265) / TAU * 28.0);
    float barT = fract((lon + 3.14159265) / TAU * 28.0);
    float barPulse = 0.55 + 0.45 * sin(uTime * 5.0 + barId * 1.7 + uSeed);
    float seg = step(0.32, barT) * step(barT, 0.68) * step(abs(p.y), 0.02 + 0.16 * abs(sin(uTime * 4.2 + barId * 0.9 + uSeed * 3.0)));
    float led = seg * eqZone;
    vec3 ledCol = spectrum(barId / 28.0 + uTime * 0.25);
    base = mix(base, ledCol * (1.2 + 0.6 * barPulse), led);
    float grille = step(0.82, length(fract(p * 22.0) - 0.5)) * invSS(-0.3, 0.1, p.z);
    base *= 1.0 - grille * 0.45;
    base += spectrum(panel * 0.07 + uSeed + uTime * 0.08) * seam * 0.14;
    gloss = 1.0;
  } else if (k == 5) {
    // FROST: crystalline Worley cracks, icy cell variation, twinkling glints.
    vec3 wp = p * 5.5 + uSeed * 0.7;
    vec2 w = worley3(wp);
    float crack = 1.0 - smoothstep(0.0, 0.11, w.y - w.x);
    float colH = hash31(floor(wp) + 2.0);
    base = mix(vec3(0.64, 0.84, 1.0), vec3(0.95, 0.99, 1.0), colH * 0.6 + fbm3(p * 9.0 + uSeed) * 0.4);
    base = mix(base, vec3(1.0), crack * 0.85);
    vec3 gp = floor(p * 28.0 + uSeed);
    float sp = step(0.955, hash31(gp)) * invSS(0.0, 0.5, length(fract(p * 28.0) - 0.5));
    float tw = 0.6 + 0.4 * sin(uTime * 7.0 + hash31(gp + 5.0) * 40.0);
    base += vec3(1.0) * sp * tw * 0.9;
    gloss = 0.95;
    rim = pow(1.0 - max(dot(n, vdir), 0.0), 2.0);
  } else if (k == 6) {
    // SOAP FILM: view-dependent thin-film interference palette (Fresnel cos
    // palette), swirling film thickness (domain-warped fbm), bubble crests.
    float swirl = fbm3(p * 2.6 + vec3(0.0, uTime * 0.12, uSeed));
    float flow = fbm3(p * 5.0 - vec3(uTime * 0.07, 0.0, uSeed * 1.3));
    float fres = pow(1.0 - clamp(dot(n, vdir), 0.0, 1.0), 2.2);
    float film = fres * 1.6 + swirl * 1.4 + flow * 0.6 + uSeed * 0.37;
    vec3 irid = spectrum(film * 0.42 + uTime * 0.03);
    base = mix(irid, vec3(1.0), 0.12 + 0.25 * flow);
    base *= 0.82 + 0.4 * fres;
    vec2 bw = worley3(p * 6.0 + swirl * 2.0);
    base += spectrum(film + 0.2) * (1.0 - smoothstep(0.0, 0.25, bw.x)) * 0.25;
    gloss = 1.0;
    rim = fres * 1.2;
  } else if (k == 7) {
    // PIXELATE: 7x voxel grid with per-voxel palette, grid grooves, 8-bit
    // scanlines, blinking accent voxels and flat derivative normals.
    vec3 cellP = floor(p * 7.0 + 0.5) / 7.0;
    vec3 cellH = hash33(cellP * 23.0 + uSeed);
    vec3 vox = mix(uColA, uColB, step(0.5, cellH.x));
    vox = mix(vox, vec3(1.0, 0.92, 0.45), step(0.9, cellH.y) * 0.8);
    vox = mix(vox, vec3(0.1, 0.95, 1.0), step(cellH.z, 0.08));
    vec3 f = abs(fract(p * 7.0 + 0.5) - 0.5);
    float edge = max(max(f.x, f.y), f.z);
    float grid = smoothstep(0.44, 0.5, edge);
    vox *= 0.78 + 0.35 * (1.0 - edge * 1.2);
    vox = mix(vox, vec3(0.02, 0.02, 0.06), grid * 0.85);
    vox *= 0.9 + 0.1 * step(0.5, fract(p.y * 22.0));
    vox += vec3(0.5, 1.0, 0.9) * step(0.985, cellH.x) * (0.5 + 0.5 * sin(uTime * 9.0 + cellH.z * 30.0)) * 0.6;
    base = vox;
    n = fn;
    gloss = 0.15;
    rim = 0.25;
  } else if (k == 8) {
    // LOW POLY: faceted icosahedron with per-facet tints, prism caustic bands,
    // white facet-edge highlights and sparkle glints.
    vec3 fh = hash33(floor(fn * 5.5 + 17.0) + uSeed * 0.13);
    vec3 facetCol = mix(uColA, uColB, 0.25 + 0.6 * fh.x);
    facetCol = mix(facetCol, spectrum(fh.y + uTime * 0.06 + dot(fn, vdir) * 0.2), 0.28);
    float caustic = 0.5 + 0.5 * sin(dot(vL, vec3(7.0, 5.0, 6.0)) + uSeed * 3.0 + uTime * 0.9 + fh.z * 4.0);
    facetCol += spectrum(caustic * 0.6 + uSeed) * 0.12 * smoothstep(0.2, 0.9, dot(fn, vdir));
    float edge = clamp(length(fwidth(fn)) * 1.6, 0.0, 1.0);
    facetCol = mix(facetCol, vec3(1.0), edge * 0.55);
    vec3 gp = floor(vL * 40.0);
    float glint = step(0.93, hash31(gp + uSeed)) * (0.5 + 0.5 * sin(uTime * 8.0 + hash31(gp) * 40.0));
    facetCol += vec3(1.0) * glint * 0.5;
    base = facetCol;
    n = fn;
    gloss = 0.95;
    rim = pow(1.0 - max(dot(n, vdir), 0.0), 2.5);
  } else if (k == 9) {
    // DONUT: golden dough, wavy glossy pink icing, rainbow sprinkles drawn in
    // torus-angle space, sugar sparkle and a soft rim.
    float ang = atan(p.z, p.x);
    float doughN = fbm3(p * 8.0 + uSeed);
    vec3 dough = mix(vec3(0.80, 0.55, 0.28), vec3(0.94, 0.74, 0.45), doughN);
    float drip = 0.06 * sin(ang * 9.0 + uSeed * 2.0) + 0.04 * sin(ang * 17.0 + 1.3);
    float icing = smoothstep(-0.06, 0.03, p.y + 0.02 + drip);
    vec3 icingCol = mix(vec3(1.0, 0.40, 0.66), vec3(1.0, 0.62, 0.82), doughN);
    icingCol = mix(icingCol, vec3(1.0, 0.35, 0.58), smoothstep(0.35, 0.8, sin(ang * 3.0 + uSeed)) * 0.35);
    base = mix(dough, icingCol, icing);
    vec2 suv = vec2(ang * 4.2, p.y * 5.5 + 0.5);
    vec2 sc = floor(suv * 3.0);
    vec2 sf = fract(suv * 3.0) - 0.5;
    float sh = hash21(sc + vec2(uSeed, 3.0));
    vec2 soff = (vec2(hash21(sc + 1.3), hash21(sc + 2.1)) - 0.5) * 0.45;
    float sprinkle = step(0.55, sh) * invSS(0.16, 0.26, length(sf - soff));
    vec3 spCol = spectrum(sh * 3.0 + 0.1);
    base = mix(base, spCol, sprinkle * icing * 0.95);
    float sugar = step(0.93, hash31(floor(p * 32.0 + uSeed))) * icing * (0.5 + 0.5 * sin(uTime * 6.0 + ang * 10.0));
    base += vec3(1.0) * sugar * 0.45;
    gloss = 0.95;
    rim = pow(1.0 - max(dot(n, vdir), 0.0), 2.0) * 0.7;
  } else if (k == 10) {
    // ORIGAMI: fibrous paper grain, per-facet wash, crisp fold creases with a
    // light catch beside them, soft angular normals and warm rim.
    float grain = fbm3(p * 26.0 + uSeed * 1.3);
    float fiber = noise3(p * vec3(48.0, 10.0, 48.0) + uSeed);
    vec3 paper = mix(vec3(0.95, 0.94, 0.90), uColA, 0.30 + 0.16 * hash31(floor(fn * 6.0) + uSeed));
    paper *= 0.88 + 0.16 * grain + 0.06 * fiber;
    float f1 = abs(fract(dot(vL, vec3(6.0, 4.0, 7.0)) + uSeed * 1.7) - 0.5);
    float crease = 1.0 - smoothstep(0.0, 0.035, f1);
    float catchL = smoothstep(0.035, 0.06, f1) * (1.0 - smoothstep(0.06, 0.1, f1));
    paper *= 1.0 - crease * 0.22;
    paper += vec3(1.0) * catchL * 0.12;
    paper = mix(paper, uColA, smoothstep(0.55, 0.95, 1.0 - max(dot(fn, vdir), 0.0)) * 0.35);
    base = paper;
    n = normalize(mix(fn, normalize(vN), 0.22));
    gloss = 0.22;
    rim = pow(1.0 - max(dot(n, vdir), 0.0), 2.0) * 0.5;
  }

  // ------------------------------------------------------------- lighting ---
  float diff = max(dot(n, L), 0.0) * 0.78 + 0.30;
  vec3 L2 = normalize(vec3(-0.6, 0.25, 0.5));
  float fill = max(dot(n, L2), 0.0) * 0.16;
  vec3 H = normalize(L + vdir);
  float specPow = mix(10.0, 84.0, gloss);
  float spec = pow(max(dot(n, H), 0.0), specPow) * gloss;
  float rimK = mix(0.2, 0.55, gloss);
  vec3 col = base * (diff + fill) + vec3(1.0, 0.97, 0.92) * spec * 0.85 + rim * rimK * mix(acc, vec3(1.0), 0.45);
  col = col / (1.0 + col * 0.12);
  col = mix(col, vec3(1.0), clamp(uHit, 0.0, 1.0) * 0.65);
  col += uHighlight * 0.18;
  outColor = vec4(col, 1.0);
}`;

// ------------------------------------------------------------- screen filter
export const EXT_FILTER_VS = `#version 300 es
precision highp float;

out vec2 vScreen;

void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vScreen = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export const EXT_FILTER_FS = `#version 300 es
precision highp float;

in vec2 vScreen;

uniform float uKind;
uniform float uTime;
uniform float uIntensity;
uniform float uAspect;

out vec4 outColor;

const float TAU = 6.2831853;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p.yx + 19.19);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return v;
}
// Inigo Quilez cosine palette (RGB phase shifted by 1/3 cycle)
vec3 spectrum(float h) { return 0.55 + 0.45 * cos(TAU * (h + vec3(0.0, 0.33, 0.67))); }
float invSS(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }
float hash11(float n) { return fract(sin(n * 127.1) * 43758.5453); }
vec2 rot(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdRoundBox(vec2 p, vec2 b, float r) { return sdBox(p, b - vec2(r)) - r; }
float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
float sdStar(vec2 p, float r, float n, float m) {
  float an = 3.14159265 / n;
  float en = 3.14159265 / m;
  vec2 acs = vec2(cos(an), sin(an));
  vec2 ecs = vec2(cos(en), sin(en));
  float bn = mod(atan(p.x, p.y), 2.0 * an) - an;
  p = length(p) * vec2(cos(bn), abs(sin(bn)));
  p -= r * acs;
  p += ecs * clamp(-dot(p, ecs), 0.0, r * acs.y / max(ecs.y, 1e-4));
  return length(p) * sign(p.x);
}

// Comic action burst: x = fill mask, y = ink outline ring, z = glyph strokes.
vec3 burstLayer(vec2 s, vec2 bc, float n, float ph, float t, float asp) {
  float pulse = fract(t * 0.28 + ph);
  float on = smoothstep(0.0, 0.08, pulse) * invSS(0.55, 0.8, pulse);
  vec2 bd = vec2((s.x - bc.x) * asp, s.y - bc.y);
  float ba = atan(bd.y, bd.x);
  float br = 0.085 + 0.028 * cos(ba * n + ph * 6.0 + t * 0.6);
  float mask = (1.0 - smoothstep(br - 0.008, br, length(bd))) * on;
  float ring = ((1.0 - smoothstep(br + 0.018, br + 0.028, length(bd))) - (1.0 - smoothstep(br - 0.004, br + 0.004, length(bd)))) * on;
  vec2 gl = rot(bd, ph * 3.0) / (br + 0.001);
  float glyph = step(abs(gl.y - 0.32 * sin(gl.x * 13.0 + ph * 9.0) * (1.0 - abs(gl.x) * 1.4)), 0.11) * step(abs(gl.x), 0.62);
  return vec3(mask, ring, glyph * mask);
}

void main() {
  vec2 s = vScreen;
  vec2 d = s - 0.5;
  d.x *= uAspect;
  float r = length(d);
  float a = atan(d.y, d.x);
  int k = int(uKind + 0.5);
  vec3 col = vec3(0.0);
  float alpha = 0.0;

  if (k == 0) {
    // VAPORWAVE: striped sunset sun, mountain ridge, perspective neon grid,
    // VHS scanlines, tracking band, grain and a subtle chroma fringe.
    float y = s.y;
    float hz = 0.58;
    vec3 sky = mix(vec3(0.10, 0.03, 0.32), vec3(0.95, 0.22, 0.62), smoothstep(0.45, hz, y));
    sky = mix(sky, vec3(1.0, 0.58, 0.20), smoothstep(hz - 0.16, hz + 0.01, y));
    float haze = fbm2(vec2(s.x * uAspect * 2.2 + uTime * 0.05, y * 3.0 - uTime * 0.03));
    sky += vec3(0.35, 0.12, 0.6) * (haze - 0.45) * 0.35 * smoothstep(0.35, hz, y);
    vec2 sunC = vec2(0.5, hz + 0.13);
    vec2 sd = vec2((s.x - sunC.x) * uAspect, y - sunC.y);
    float sr = length(sd);
    float sun = invSS(0.185, 0.19, sr);
    float bands = step(0.42, fract((y - sunC.y + 0.2) * 95.0 + uTime * 0.35));
    float cut = mix(1.0, bands, smoothstep(0.02, 0.16, sunC.y - y));
    vec3 sunCol = mix(vec3(1.0, 0.86, 0.25), vec3(1.0, 0.32, 0.62), smoothstep(0.02, 0.2, sr));
    col = sky;
    col = mix(col, sunCol * cut, sun);
    col += vec3(1.0, 0.32, 0.65) * exp(-sr * 5.5) * 0.35;
    // distant mountain ridge silhouette
    float ridge = hz + 0.015 + 0.045 * fbm2(vec2(s.x * 5.0, 3.7)) + 0.012 * vnoise(vec2(s.x * 19.0, 1.3));
    float mount = invSS(ridge + 0.004, ridge - 0.002, y) * step(hz - 0.01, y);
    col = mix(col, vec3(0.09, 0.03, 0.22), mount * 0.85);
    if (y < hz) {
      float depth = (hz - y) + 0.001;
      float wz = 1.0 / depth;
      vec2 gp = vec2((s.x - 0.5) * uAspect * wz * 0.9, wz * 0.9 - uTime * 1.6);
      vec2 gf = abs(fract(gp) - 0.5);
      float gline = smoothstep(0.46, 0.5, max(gf.x, gf.y));
      vec3 floorCol = mix(vec3(0.17, 0.03, 0.34), vec3(0.05, 0.0, 0.16), smoothstep(0.0, 0.6, y / hz));
      floorCol = mix(floorCol, vec3(0.95, 0.25, 0.85), gline * 0.85);
      float refl = exp(-abs(s.x - 0.5) * uAspect * 7.5) * (0.35 + 0.35 * fbm2(vec2(s.x * 30.0, y * 40.0 - uTime * 2.0)));
      floorCol += vec3(1.0, 0.45, 0.55) * refl;
      float fog = smoothstep(0.0, 0.12, depth);
      floorCol = mix(vec3(0.98, 0.38, 0.55), floorCol, 0.35 + 0.65 * fog);
      col = floorCol;
    }
    col *= 0.86 + 0.14 * sin(s.y * 520.0 + uTime * 2.0);
    float tracking = 1.0 - smoothstep(0.0, 0.035, abs(s.y - fract(uTime * 0.07) * 1.2 + 0.1));
    col += vec3(0.5, 0.9, 1.0) * tracking * 0.12;
    col += (hash21(s * vec2(640.0, 360.0) + floor(uTime * 30.0)) - 0.5) * 0.06;
    float fringe = 1.0 - smoothstep(0.0, 0.035, abs(fract(s.x * 3.0 + sin(s.y * 7.0) * 0.1) - 0.5));
    col = mix(col, col.gbr, fringe * 0.1);
    a = uIntensity * (0.40 + 0.18 * smoothstep(0.15, 0.75, r));
  } else if (k == 1) {
    // COMIC PANEL: four rotated CMYK halftone screens (C 15, M 75, Y 0, K 45
    // degrees) printed on paper, ink gutters/frame, corner speed lines and
    // animated BAM / ZAP starbursts with hand-inked glyph strokes.
    float grain = fbm2(s * 60.0);
    vec3 paper = vec3(0.97, 0.93, 0.80) * (0.9 + 0.14 * grain);
    float shade = 0.5 + 0.5 * sin(s.y * 9.0 + s.x * 5.0 + uTime * 0.4);
    vec3 inkTarget = mix(vec3(0.10, 0.55, 0.95), vec3(0.98, 0.35, 0.72), shade);
    vec3 cmyk = vec3(1.0 - inkTarget.r, 1.0 - inkTarget.g, 1.0 - inkTarget.b) * 0.52;
    cmyk = clamp(cmyk, 0.0, 0.8);
    float K = (1.0 - max(cmyk.r, max(cmyk.g, cmyk.b))) * 0.34;
    cmyk -= vec3(K);
    vec2 sp = s * vec2(uAspect * 58.0, 58.0);
    vec2 rp = rot(sp, 0.2618);
    float pc = 0.5 * (sin(rp.x) + sin(rp.y));
    float cCover = invSS(2.0 * cmyk.r - 0.08, 2.0 * cmyk.r + 0.08, pc);
    rp = rot(sp, 1.3090);
    float pm = 0.5 * (sin(rp.x) + sin(rp.y));
    float mCover = invSS(2.0 * cmyk.g - 0.08, 2.0 * cmyk.g + 0.08, pm);
    rp = rot(sp, 0.0);
    float py = 0.5 * (sin(rp.x) + sin(rp.y));
    float yCover = invSS(2.0 * cmyk.b - 0.08, 2.0 * cmyk.b + 0.08, py);
    rp = rot(sp, 0.7854);
    float pk = 0.5 * (sin(rp.x) + sin(rp.y));
    float kCover = invSS(2.0 * K - 0.08, 2.0 * K + 0.08, pk);
    vec3 printed = paper;
    printed -= vec3(0.05, 0.30, 0.42) * cCover * 0.75;
    printed -= vec3(0.42, 0.08, 0.22) * mCover * 0.70;
    printed -= vec3(0.05, 0.12, 0.52) * yCover * 0.65;
    printed -= vec3(0.20) * kCover * 0.65;
    col = printed;
    float gutterX = 1.0 - smoothstep(0.008, 0.016, abs(s.x - 0.5));
    float gutterY = 1.0 - smoothstep(0.010, 0.02, abs(s.y - 0.52));
    vec2 qd = abs(s - 0.5);
    float maxq = max(qd.x, qd.y);
    float frame = step(0.47, maxq) * (1.0 - smoothstep(0.0, 0.006, abs(maxq - 0.48)));
    col = mix(col, vec3(0.045, 0.035, 0.06), clamp(gutterX + gutterY + frame, 0.0, 1.0) * 0.92);
    float sl = step(0.86, hash21(vec2(floor(a * 42.0), 4.0))) * smoothstep(0.18, 0.55, r);
    col = mix(col, vec3(0.08, 0.06, 0.1), sl * 0.6);
    vec3 b1 = burstLayer(s, vec2(0.30, 0.66), 9.0, 0.0, uTime, uAspect);
    vec3 b2 = burstLayer(s, vec2(0.72, 0.30), 11.0, 0.5, uTime, uAspect);
    col = mix(col, vec3(1.0, 0.86, 0.18), b1.x);
    col = mix(col, vec3(1.0, 0.36, 0.24), b2.x);
    col = mix(col, vec3(0.05, 0.04, 0.08), clamp(b1.y + b2.y, 0.0, 1.0));
    col = mix(col, vec3(0.05, 0.04, 0.08), clamp(b1.z + b2.z, 0.0, 1.0) * 0.85);
    col *= 0.94 + 0.08 * grain;
    a = uIntensity * 0.44;
  } else if (k == 2) {
    // KALEIDOSCOPE: six-fold dihedral mirror fold driving layered spectrum
    // rosettes, concentric rings, warped noise, star bursts, prism glints and
    // triangular mirror facet seams.
    float rr = length(d);
    float sector = TAU / 6.0;
    float ang = atan(d.y, d.x) + uTime * 0.1;
    float fa = mod(ang, sector) - sector * 0.5;
    vec2 kp = vec2(cos(fa), sin(fa)) * rr;
    float fnorm = fa / (sector * 0.5);
    float rosette = 0.5 + 0.5 * cos(fnorm * TAU + rr * 26.0 - uTime * 1.6 + sin(kp.x * 9.0 + uTime) * 0.8);
    float rings = 0.5 + 0.5 * sin(rr * 52.0 - uTime * 2.4 + sin(fa * 12.0 + rr * 10.0) * 1.5);
    float warp = fbm2(kp * 7.0 + vec2(uTime * 0.15, uTime * 0.05));
    float star = invSS(0.60, 0.66, rr / (0.55 + 0.34 * abs(cos(fa * 3.0 + rr * 6.0 - uTime * 0.7)) + 0.08));
    vec3 kcol = spectrum(fract(rr * 0.65 + fnorm * 0.18 + rosette * 0.22 + uTime * 0.04));
    kcol *= 0.42 + 0.55 * rosette + 0.25 * rings + 0.22 * warp;
    kcol = mix(kcol, spectrum(fnorm * 0.5 + rr * 0.4 + uTime * 0.07) * 1.25, star * 0.65);
    vec2 sg = floor(kp * 26.0 + vec2(uTime * 2.0, 0.0));
    float glint = step(0.9, hash21(sg)) * (0.5 + 0.5 * sin(uTime * 6.0 + hash21(sg + 3.0) * 30.0));
    kcol += vec3(1.0) * glint * 0.6;
    float seam = 1.0 - smoothstep(0.0, 0.025, abs(fnorm) - 0.975);
    float facets = 1.0 - smoothstep(0.0, 0.035, abs(sin(kp.x * 17.0 + abs(kp.y) * 17.0 + uTime * 0.3)));
    kcol = mix(kcol, vec3(0.04, 0.02, 0.10), clamp(seam * 0.8 + facets * 0.35, 0.0, 1.0));
    float mirrorLine = 1.0 - smoothstep(0.0, 0.02, abs(sin(ang * 3.0)));
    kcol = mix(kcol, vec3(0.03, 0.02, 0.08), mirrorLine * 0.5);
    col = kcol;
    a = uIntensity * (0.34 + 0.20 * smoothstep(0.08, 0.7, r));
  } else if (k == 3) {
    // BRAIN FREEZE: noisy frost vignette, two Voronoi crystal-crack layers
    // and six-armed snowflake SDFs scattered in hashed screen cells.
    float edge = smoothstep(0.26, 0.74, r + 0.07 * fbm2(vec2(a * 2.2, uTime * 0.25)) + 0.03 * sin(a * 18.0));
    vec2 fp = s * vec2(uAspect, 1.0) * 9.0;
    vec2 ip = floor(fp);
    vec2 ff = fract(fp);
    float f1 = 8.0;
    float f2 = 8.0;
    for (int yy = -1; yy <= 1; yy++) {
      for (int xx = -1; xx <= 1; xx++) {
        vec2 g = vec2(float(xx), float(yy));
        vec2 o = vec2(hash21(ip + g), hash21(ip + g + 17.3));
        vec2 rv = g + o - ff;
        float dd = dot(rv, rv);
        if (dd < f1) { f2 = f1; f1 = dd; }
        else if (dd < f2) { f2 = dd; }
      }
    }
    float crack = 1.0 - smoothstep(0.0, 0.14, sqrt(f2) - sqrt(f1));
    vec2 fp2 = rot(fp, 0.6) * 1.7 + 3.1;
    ip = floor(fp2);
    ff = fract(fp2);
    float f1b = 8.0;
    float f2b = 8.0;
    for (int yy = -1; yy <= 1; yy++) {
      for (int xx = -1; xx <= 1; xx++) {
        vec2 g = vec2(float(xx), float(yy));
        vec2 o = vec2(hash21(ip + g + 4.0), hash21(ip + g + 27.3));
        vec2 rv = g + o - ff;
        float dd = dot(rv, rv);
        if (dd < f1b) { f2b = f1b; f1b = dd; }
        else if (dd < f2b) { f2b = dd; }
      }
    }
    float crack2 = 1.0 - smoothstep(0.0, 0.12, sqrt(f2b) - sqrt(f1b));
    vec2 cell = floor(s * vec2(uAspect, 1.0) * 7.0);
    vec2 cf = fract(s * vec2(uAspect, 1.0) * 7.0) - 0.5;
    float hs = hash21(cell);
    float flake = 0.0;
    if (hs > 0.62) {
      vec2 q = rot(cf, floor(hs * 6.0) * 1.0472 + uTime * 0.1);
      float fa6 = mod(atan(q.y, q.x), 1.0472) - 0.5236;
      vec2 rq = vec2(cos(fa6), sin(fa6)) * length(q);
      rq.y = abs(rq.y);
      float d = sdSegment(rq, vec2(0.02, 0.0), vec2(0.30, 0.0)) - 0.022;
      d = min(d, sdSegment(rq, vec2(0.14, 0.0), vec2(0.21, 0.07)) - 0.017);
      d = min(d, sdSegment(rq, vec2(0.23, 0.0), vec2(0.29, 0.06)) - 0.015);
      flake = (1.0 - smoothstep(-0.01, 0.012, d)) * smoothstep(0.62, 0.72, hs);
    }
    vec3 ice = mix(vec3(0.62, 0.86, 1.0), vec3(1.0), crack * 0.9 + crack2 * 0.5);
    ice = mix(ice, vec3(1.0), flake * 0.95);
    col = ice;
    a = uIntensity * clamp(edge * 0.62 + crack * 0.22 * edge + flake * 0.5 + 0.07, 0.0, 0.9);
  } else if (k == 4) {
    // NEON OVERDRIVE: segmented radial speed streaks with chromatic ghost,
    // thin light filaments, pulse rings, sparks and a neon circuit lattice.
    float t = uTime;
    float sa = (a / TAU + 0.5) * 84.0;
    float id = floor(sa);
    float af = abs(fract(sa) - 0.5);
    float h = hash21(vec2(id, 5.0));
    float dash = fract(r * (2.2 + h * 2.0) - t * (1.2 + h * 1.6));
    float streak = invSS(0.03, 0.30, af) * smoothstep(0.35, 0.9, dash) * step(0.38, h) * smoothstep(0.05, 0.35, r);
    vec3 neon = mix(vec3(1.0, 0.25, 0.85), vec3(0.25, 0.95, 1.0), fract(id * 0.37 + t * 0.25));
    neon = mix(neon, vec3(0.72, 1.0, 0.28), step(0.8, h));
    // chromatic ghost: the same thin streaks shifted in angle and speed
    float saR = ((a + 0.012) / TAU + 0.5) * 84.0;
    float idR = floor(saR);
    float afR = abs(fract(saR) - 0.5);
    float hR = hash21(vec2(idR, 5.0));
    float dashR = fract(r * (2.2 + hR * 2.0) - t * (1.5 + hR * 1.4));
    float streakR = invSS(0.03, 0.30, afR) * smoothstep(0.35, 0.9, dashR) * step(0.38, hR) * smoothstep(0.08, 0.4, r);
    float pulse = pow(0.5 + 0.5 * sin(r * 26.0 - t * 7.0), 5.0);
    vec2 hg = abs(fract(rot(d, 0.5236) * 16.0) - 0.5);
    float circuit = (1.0 - smoothstep(0.0, 0.035, abs(hg.x - hg.y))) * 0.35 * smoothstep(0.12, 0.5, r);
    float speck = step(0.985, hash21(floor(s * vec2(180.0, 120.0)) + floor(t * 12.0))) * 0.7;
    vec3 colN = neon * (streak * 1.25 + pulse * 0.35);
    colN += vec3(1.0, 0.3, 0.6) * streakR * 0.35 * (1.0 - streak);
    colN += vec3(0.3, 0.95, 1.0) * circuit * (0.35 + 0.25 * pulse);
    colN += vec3(1.0, 0.85, 0.45) * pulse * 0.22;
    colN += vec3(0.85, 1.0, 0.95) * speck;
    col = colN;
    a = uIntensity * clamp(streak * 0.8 + streakR * 0.25 * (1.0 - streak) + pulse * 0.4 + circuit + speck * 0.6, 0.0, 0.86);
  } else if (k == 5) {
    // PAUSE: cool frosted veil, one centred pause glyph (two rounded bars),
    // rotating freeze ring with tick marks, corner brackets and frozen motes.
    vec2 pc = vec2((s.x - 0.5) * uAspect, s.y - 0.5);
    vec3 dim = mix(vec3(0.03, 0.05, 0.13), vec3(0.08, 0.14, 0.30), smoothstep(0.2, 0.8, r));
    float frostBand = 0.5 + 0.5 * sin(s.y * 160.0 + sin(s.x * 9.0) * 1.5);
    dim += vec3(0.1, 0.18, 0.3) * frostBand * 0.06;
    float b1 = sdRoundBox(pc - vec2(-0.105, 0.0), vec2(0.052, 0.17), 0.028);
    float b2 = sdRoundBox(pc - vec2(0.105, 0.0), vec2(0.052, 0.17), 0.028);
    float bd = min(b1, b2);
    float bars = 1.0 - smoothstep(-0.004, 0.004, bd);
    float barsHalo = exp(-max(bd, 0.0) * 22.0) * 0.55;
    float rring = length(pc);
    float ringD = abs(rring - 0.27);
    float ring = (1.0 - smoothstep(0.006, 0.012, ringD)) * 0.55;
    float arcAng = atan(pc.y, pc.x) + uTime * 0.8;
    float arc = (1.0 - smoothstep(0.012, 0.02, ringD)) * step(0.35, fract(arcAng / TAU));
    float ticks = (1.0 - smoothstep(0.004, 0.008, abs(mod(atan(pc.y, pc.x) + 0.2618, 0.5236) - 0.2618))) * step(0.235, rring) * step(rring, 0.29) * 0.45;
    vec2 aq = abs(s - 0.5);
    float maxq = max(aq.x, aq.y);
    float brackets = (1.0 - smoothstep(0.004, 0.008, abs(maxq - 0.44))) * step(0.46, maxq) * 0.65;
    vec2 fcp = s * vec2(uAspect, 1.0) * 36.0;
    vec2 fc = floor(fcp);
    float spark = step(0.955, hash21(fc)) * invSS(0.06, 0.24, length(fract(fcp) - 0.5)) * (0.4 + 0.6 * hash21(fc + 9.0)) * smoothstep(0.2, 0.55, r);
    vec3 glyphCol = vec3(0.84, 0.95, 1.0);
    col = dim + glyphCol * bars + vec3(0.35, 0.7, 1.0) * barsHalo + glyphCol * (ring + arc + ticks + brackets) * 0.7 + vec3(0.7, 0.9, 1.0) * spark * 0.5;
    a = uIntensity * clamp(0.55 + bars * 0.45 + ring * 0.3 + brackets * 0.3 + spark * 0.4, 0.0, 1.0);
  } else if (k == 6) {
    // KARAOKE: sweeping stage spotlights, segmented LED equalizer bars with
    // glowing tops, staff lines and drifting SDF music notes.
    float t = uTime;
    float beam1 = pow(max(0.0, 1.0 - abs(fract(s.x * 1.2 + s.y * 0.55 - t * 0.25) - 0.5) * 4.2), 2.0) * smoothstep(0.0, 0.9, s.y);
    float beam2 = pow(max(0.0, 1.0 - abs(fract(s.x * 1.3 - s.y * 0.5 + t * 0.22 + 0.3) - 0.5) * 4.2), 2.0) * smoothstep(0.0, 0.9, s.y);
    float beam3 = pow(max(0.0, 1.0 - abs(fract(s.x * 1.1 + s.y * 0.75 - t * 0.18 + 0.6) - 0.5) * 4.6), 2.0) * smoothstep(0.0, 0.9, s.y);
    vec3 wash = (vec3(0.95, 0.22, 0.72) * beam1 + vec3(0.2, 0.85, 1.0) * beam2 + vec3(1.0, 0.82, 0.25) * beam3) * 0.55;
    vec3 kcol = spectrum(s.x * 0.6 + s.y * 0.2 + t * 0.12) * 0.34 + wash;
    float barsN = 22.0;
    float bi = floor(s.x * barsN);
    float bf = fract(s.x * barsN);
    float bh = 0.09 + 0.24 * abs(sin(t * 5.5 + bi * 1.7)) * (0.6 + 0.4 * hash21(vec2(bi, 3.0))) + 0.06 * hash21(vec2(bi, floor(t * 5.5)));
    float inBar = step(0.16, bf) * step(bf, 0.84);
    float seg = step(0.30, fract(s.y * 34.0));
    float bar = inBar * seg * step(s.y, bh) * (1.0 - smoothstep(bh - 0.015, bh, s.y));
    vec3 barCol = spectrum(bi / barsN + t * 0.2);
    kcol = mix(kcol, barCol * 1.35, bar);
    kcol += barCol * exp(-abs(s.y - bh) * 42.0) * inBar * 0.55;
    float staff = (1.0 - smoothstep(0.0, 0.008, abs(fract(s.y * 26.0) - 0.5) - 0.47)) * 0.25 * smoothstep(0.35, 0.5, s.y) * invSS(0.9, 1.0, s.y);
    kcol += spectrum(s.x + t * 0.1) * staff * 0.35;
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      float nx = fract(0.12 + fi * 0.19 + sin(t * 0.5 + fi * 2.1) * 0.06 + t * 0.02 * (fi - 2.0));
      float ny = fract(0.25 + fi * 0.17 + t * (0.07 + fi * 0.02));
      vec2 np = vec2((s.x - nx) * uAspect, s.y - ny);
      np = rot(np, sin(t * 0.9 + fi * 1.7) * 0.35);
      float d = length((np - vec2(-0.018, -0.032)) * vec2(1.0, 0.78)) - 0.024;
      d = min(d, sdSegment(np, vec2(0.004, -0.026), vec2(0.004, 0.05)) - 0.006);
      d = min(d, sdSegment(np, vec2(0.004, 0.05), vec2(0.036, 0.024)) - 0.008);
      float note = 1.0 - smoothstep(-0.004, 0.006, d);
      float fade = smoothstep(0.0, 0.15, ny) * invSS(0.75, 1.0, ny);
      kcol = mix(kcol, spectrum(fi * 0.22 + t * 0.3) * 1.6, note * fade);
    }
    kcol *= 0.82 + 0.18 * sin(s.y * 420.0 + t * 3.0);
    col = kcol;
    a = uIntensity * clamp(0.24 + 0.28 * smoothstep(0.05, 0.65, r) + bar * 0.35 + staff * 0.2, 0.0, 0.9);
  } else {
    // FAST FORWARD: layered anime speed lines scrolling outward, chevrons,
    // motion-blur rings, chromatic ghost lines and warm white/orange palette.
    float t = uTime;
    float sect = floor(a * 44.0 / TAU + 0.5);
    float h = hash21(vec2(sect, 7.0));
    float inner = 0.16 + 0.22 * hash21(vec2(sect, 2.0));
    float dash = fract(r * (1.1 + h * 0.7) - t * (1.6 + h * 1.8) + h * 7.0);
    float lineMask = smoothstep(0.42, 0.98, dash) * step(0.44, h);
    float width = 0.55 + 0.45 * sin(a * 22.0 + h * 20.0);
    float streak = lineMask * smoothstep(inner, inner + 0.2, r) * (0.65 + 0.35 * width);
    float h2 = hash21(vec2(sect, 13.0));
    float dash2 = fract(r * (2.0 + h2 * 1.5) - t * (2.8 + h2 * 2.0));
    float thin = smoothstep(0.72, 0.98, dash2) * step(0.7, h2) * smoothstep(0.12, 0.35, r);
    vec3 hot = mix(vec3(1.0, 0.95, 0.82), vec3(1.0, 0.58, 0.18), step(0.5, fract(h * 3.0 + t * 0.4)));
    vec3 colS = hot * (streak + thin * 0.7);
    float chev = abs(fract(r * 3.2 - t * 2.2) - 0.5);
    float chevMask = (1.0 - smoothstep(0.0, 0.05, abs(chev - 0.22))) * smoothstep(0.35, 0.55, r) * 0.35;
    colS += vec3(1.0, 0.86, 0.55) * chevMask * step(0.5, fract(a * 12.0 / TAU + 0.25));
    float rings = pow(0.5 + 0.5 * sin(r * 18.0 - t * 9.0), 6.0) * smoothstep(0.2, 0.7, r) * 0.3;
    colS += vec3(1.0, 0.5, 0.15) * rings;
    float ghost = step(0.6, hash21(vec2(sect + 3.0, 9.0))) * smoothstep(0.6, 0.98, fract(r * (1.3 + h * 1.1) - t * (2.0 + h * 1.6) + 0.4)) * smoothstep(0.25, 0.5, r);
    colS += vec3(1.0, 0.35, 0.1) * ghost * 0.4;
    col = colS;
    a = uIntensity * clamp(streak * 0.85 + thin * 0.6 + chevMask * 0.6 + rings * 0.55 + ghost * 0.35, 0.0, 0.95);
  }

  float outA = clamp(a, 0.0, 1.0);
  outColor = vec4(col * outA, outA);
}`;
