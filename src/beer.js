// Beer Bottle weapon: constants + procedural "Beer" label texture.
//
// A thrown amber-glass beer bottle with a cream paper label printed "Beer"
// (wrapped twice around the body). On hitting a planet, spaceship or the real
// room floor it shatters into flying glass shards and a burst of liquid/foam
// particles.

export const BEER_COLOR = [0.66, 0.38, 0.14]; // amber-brown powerup crystal (distinct from every other weapon)
export const BEER_GLASS_COLOR = [0.33, 0.14, 0.045]; // dark amber bottle glass
export const BEER_LIQUID_COLOR = [0.97, 0.76, 0.22]; // golden beer liquid
export const BEER_FOAM_COLOR = [1.0, 0.95, 0.82]; // pale foam
export const BEER_LABEL_COLOR = [0.95, 0.88, 0.68]; // cream paper label
export const BEER_TEXT_COLOR = [0.32, 0.06, 0.05]; // dark maroon "Beer" lettering

export const BEER_DAMAGE = 1; // one damage on planet hit (ships have 1 HP)
export const BEER_SHARD_COUNT = 18; // glass shards exploded from the bottle
export const BEER_LIQUID_COUNT = 38; // golden liquid droplets
export const BEER_FOAM_COUNT = 12; // pale foam particles
export const BEER_SHARD_GRAVITY = 7.5;
export const BEER_SHARD_FLOOR_RESTITUTION = 0.35;

// Bottle local-space vertical label band (bottle height is 0.9 local units).
export const BEER_LABEL_Y_MIN = 0.14;
export const BEER_LABEL_Y_MAX = 0.46;

export const BEER_LABEL_WIDTH = 256;
export const BEER_LABEL_HEIGHT = 128;

// 5x7 pixel glyphs for the label lettering.
const GLYPHS = {
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  e: ['00000', '00000', '01110', '10001', '11111', '10000', '01110'],
  r: ['00000', '00000', '10110', '11001', '10000', '10000', '10000'],
};

// Builds RGBA pixel data (row 0 = top of the label) for a cream paper label
// with dark maroon borders and bold "Beer" lettering. Pure JS, no canvas or
// image files needed.
export function createBeerLabelTexture() {
  const W = BEER_LABEL_WIDTH;
  const H = BEER_LABEL_HEIGHT;
  const data = new Uint8Array(W * H * 4);
  const [cr, cg, cb] = BEER_LABEL_COLOR.map((v) => Math.round(v * 255));
  const [tr, tg, tb] = BEER_TEXT_COLOR.map((v) => Math.round(v * 255));
  const ink = (x, y, r, g, b) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const o = (y * W + x) * 4;
    data[o] = r;
    data[o + 1] = g;
    data[o + 2] = b;
    data[o + 3] = 255;
  };
  const rect = (x, y, w, h, r, g, b) => {
    for (let yy = Math.max(0, y); yy < Math.min(H, y + h); yy++) {
      for (let xx = Math.max(0, x); xx < Math.min(W, x + w); xx++) ink(xx, yy, r, g, b);
    }
  };
  // parchment fill with subtle vignette/paper grain
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const edge = Math.min(x, W - 1 - x, y, H - 1 - y);
      const shade = 0.9 + 0.1 * Math.min(1, edge / 10) + ((x * 7 + y * 13) % 5) * 0.006;
      ink(x, y, Math.round(cr * shade), Math.round(cg * shade), Math.round(cb * shade));
    }
  }
  // outer maroon frame + inner gold pinstripe
  const gold = [176, 128, 42];
  for (let i = 0; i < 5; i++) {
    rect(5 + i, 5 + i, W - 10 - 2 * i, 1, tr, tg, tb);
    rect(5 + i, H - 6 - i, W - 10 - 2 * i, 1, tr, tg, tb);
    rect(5 + i, 5 + i, 1, H - 10 - 2 * i, tr, tg, tb);
    rect(W - 6 - i, 5 + i, 1, H - 10 - 2 * i, tr, tg, tb);
  }
  rect(12, 12, W - 24, 2, gold[0], gold[1], gold[2]);
  rect(12, H - 14, W - 24, 2, gold[0], gold[1], gold[2]);
  // decorative rules above/below the word
  rect(28, 26, W - 56, 3, tr, tg, tb);
  rect(46, 34, W - 92, 1, tr, tg, tb);
  rect(28, H - 29, W - 56, 3, tr, tg, tb);
  rect(46, H - 35, W - 92, 1, tr, tg, tb);

  // draw "Beer" centered, bold 5x7 glyphs at scale 9
  const word = ['B', 'e', 'e', 'r'];
  const scale = 9;
  const gap = 10;
  const totalW = word.length * 5 * scale + (word.length - 1) * gap;
  let px = Math.round((W - totalW) / 2);
  const py = Math.round((H - 7 * scale) / 2) + 1;
  for (const ch of word) {
    const glyph = GLYPHS[ch];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] === '1') {
          rect(px + col * scale, py + row * scale, scale, scale, tr, tg, tb);
        }
      }
    }
    px += 5 * scale + gap;
  }
  // little gold diamonds left/right of the word as label ornament
  const diamond = (cx, cy, rad, r, g, b) => {
    for (let dy = -rad; dy <= rad; dy++) {
      const half = rad - Math.abs(dy);
      for (let dx = -half; dx <= half; dx++) ink(cx + dx, cy + dy, r, g, b);
    }
  };
  diamond(22, H / 2, 6, gold[0], gold[1], gold[2]);
  diamond(W - 23, H / 2, 6, gold[0], gold[1], gold[2]);

  return { width: W, height: H, data };
}
