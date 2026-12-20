// Landing page tests: `node tests/landing.test.mjs`
// Original space-themed title page: custom vector SPACEBALLS lettering
// (no external fonts/images) over a procedural animated starfield + planet.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
const js = fs.readFileSync(path.join(root, 'src', 'landing.js'), 'utf8');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

test('landing page uses a procedural starry space backdrop canvas + nebula layers', () => {
  const landingStart = html.indexOf('id="landing"');
  assert.ok(landingStart >= 0, 'landing section exists');
  const landing = html.slice(landingStart, html.indexOf('id="xr-overlay"'));
  assert.ok(landing.includes('<canvas id="space-bg"'), 'dedicated space background canvas inside #landing');
  assert.ok(landing.includes('class="space-nebula"') && landing.includes('class="space-vignette"'), 'nebula + vignette layers');
  assert.ok(landing.includes('class="space-scan"'), 'subtle scanline overlay');
  assert.ok(landing.includes('class="landing-bar"') && landing.includes('SECTOR 7G'), 'mission-style top bar');
  assert.ok(html.includes('<script type="module" src="./src/landing.js"></script>'), 'landing backdrop module loaded');
  // no external assets / fonts / libraries anywhere in the page
  assert.ok(!/fonts\.googleapis|fonts\.gstatic|@font-face|url\(\s*['"]?https?:/i.test(html + css), 'no external fonts or images');
  assert.ok(!/<img\b/i.test(html), 'no raster image tags');
  assert.ok(!/https?:\/\//.test(landing), 'no external URLs in the landing markup');
});

test('SPACEBALLS title is an original custom vector display font (SVG strokes, not a system font)', () => {
  // the title heading contains an SVG wordmark with aria-label SPACEBALLS
  assert.ok(/<h1 class="title" aria-label="SPACEBALLS">/.test(html), 'accessible title heading');
  const svgStart = html.indexOf('<svg class="logo"');
  const svgEnd = html.indexOf('</svg>', svgStart);
  assert.ok(svgStart > 0 && svgEnd > svgStart, 'custom logo SVG present');
  const svg = html.slice(svgStart, svgEnd);
  assert.ok(svg.includes('viewBox="0 0 940 190"'), 'wordmark viewBox');
  // original glyph skeletons S, P, A, C, E, B, L (reused to spell SPACEBALLS)
  for (const id of ['sbS', 'sbP', 'sbA', 'sbC', 'sbE', 'sbB', 'sbL']) {
    assert.ok(svg.includes(`<g id="${id}">`), `glyph ${id} defined`);
  }
  // SPACEBALLS = S P A C E B A L L S -> 10 glyph draws in the main layer
  const mainStart = svg.indexOf('<g class="logo-glyphs"');
  const mainEnd = svg.indexOf('</g>', mainStart);
  const main = svg.slice(mainStart, mainEnd);
  const useMatches = [...main.matchAll(/<use href="#(sb[A-Z])" x="(\d+)"/g)];
  const uses = useMatches.map((m) => m[1]);
  assert.deepEqual(uses, ['sbS', 'sbP', 'sbA', 'sbC', 'sbE', 'sbB', 'sbA', 'sbL', 'sbL', 'sbS'], 'spells SPACEBALLS in order');
  assert.equal(uses.length, 10);
  const xs = useMatches.map((m) => Number(m[2]));
  assert.deepEqual(xs, [0, 96, 192, 288, 384, 480, 576, 672, 768, 864], 'letters evenly advanced');
  // gradient-filled stroke layers, extruded depth, orbit ring, sheen mask, star details
  assert.ok(svg.includes('id="sbLogoFill"'));
  assert.ok(css.includes('.logo-glyphs') && css.includes('stroke: url(#sbLogoFill)'), 'gradient stroke on main glyph layer');
  assert.ok(css.includes('stroke: url(#sbLogoDepth)'), 'extruded depth stroke layer');
  assert.ok(svg.includes('class="logo-depth"') && svg.includes('class="logo-glyphs"'), 'depth + main glyph layers');
  assert.ok(svg.includes('class="logo-orbit"') && svg.includes('<ellipse'), 'planetary orbit accent');
  assert.ok(svg.includes('class="logo-details"') && svg.includes('<path d="M134 42'), 'star sparkle detail inside the lettering');
  assert.ok(svg.includes('mask="url(#sbLogoMask)"') && svg.includes('class="logo-sheen"'), 'animated specular sheen masked to lettering');
  assert.ok(css.includes('.title') && css.includes('drop-shadow') && css.includes('@keyframes logoFloat'), 'glow + floating logo animation');
  assert.ok(css.includes('@keyframes logoSheen') && css.includes('@keyframes twinkleStar'), 'sheen + sparkle twinkle animations');
  // no generic text-based title remains
  assert.ok(!/<h1[^>]*>SPACE<span>BALLS<\/span><\/h1>/.test(html));
  assert.ok(html.includes('YOUR ROOM') && html.includes('IS NOW THE ARENA'), 'space tagline');
});

test('landing.js draws layered stars, shooting stars, a ringed planet and pauses when hidden / reduced motion', () => {
  assert.ok(js.includes("getElementById('space-bg')") && js.includes("getElementById('landing')"));
  assert.ok(js.includes('buildStars') && js.includes('drawStars'), 'layered star field');
  assert.ok(js.includes('spawnMeteor') && js.includes('drawMeteors'), 'shooting stars');
  assert.ok(js.includes('drawRingedPlanet') && js.includes('ellipse('), 'ringed planet');
  assert.ok(js.includes('drawSmallPlanet'), 'distant secondary planet');
  assert.ok(js.includes('pointermove') && js.includes('pointer.x'), 'pointer parallax');
  assert.ok(js.includes('requestAnimationFrame') && js.includes('cancelAnimationFrame'), 'animated loop with pause');
  assert.ok(js.includes('MutationObserver') && js.includes("classList.contains('hidden')"), 'pauses while landing is hidden during gameplay');
  assert.ok(js.includes("prefers-reduced-motion: reduce"), 'respects reduced motion');
  assert.ok(js.includes("addEventListener('resize', resize)") && js.includes('devicePixelRatio'), 'HiDPI resize support');
  assert.ok(js.includes('createRadialGradient') && js.includes('createLinearGradient'), 'procedural gradients (no images)');
  assert.ok(!/new Image|\.png|\.jpg|\.webp|https?:\/\//.test(js), 'fully procedural: no image assets or network requests');
});

test('landing layout stays responsive and keeps all functional hooks + weapon copy', () => {
  for (const id of ['btn-xr', 'support-msg', 'error-msg', 'launch-gate']) {
    assert.ok(html.includes(`id="${id}"`), `#${id} preserved (launch gate)`);
  }
  // Intro screen and desktop preview are disabled: the marketing landing is
  // hidden by default and the compact #launch-gate handles direct MR launch.
  assert.ok(/<section id="landing" class="landing hidden" aria-hidden="true" hidden>/.test(html), 'landing/intro is hidden by default');
  assert.ok(!html.includes('btn-preview') && !html.includes('btn-leave-preview'), 'no desktop preview buttons');
  for (const phrase of ['Nuke', 'nuclear mushroom cloud', 'blinding flash, fireball, rising stem and rolling cap', 'Dumpling', 'turns every planet and spaceship into a dumpling', 'fires bouncing dumplings that knock planets around like basketballs', 'Charlie', 'bulldog', 'chases after planets', 'barks at them and makes them shake with fear and run away', 'Power Spray', 'high-pressure water gun', 'washes planets clean of their stripes', 'spaceships clean of their rust', 'Fan', 'blows planets, spaceships and other objects away', 'blades spin faster', 'Star Power', 'yellow, green or red sun', 'explode instantly', 'Super Shotgun', '4 shotgun shots for a single ammo', 'Sinewavenator', 'sine wave', 'green circles', 'Dual Lasers', 'two parallel laser bolts side by side', 'Quad Laser', 'four purple-white laser bolts in a square formation', 'bouncing banana', 'basketball', 'streaking comet', 'flamethrower', 'sticky bomb', 'watermelon', 'purple paint airbrush', 'gravity-well imploder', 'spore-spreading mushroom', 'chain-lightning bolt', 'shattering beer bottle', 'protein bar', 'Cupid', 'boomerang', 'flood', 'snowfall', 'rain shower', 'Kitty', 'Roodooken', 'Come Over Here', 'autumn Wind', 'Rift', 'Spin', 'Dance', 'Ascension', 'Sakura', 'Disco', 'Triple Missile', 'swimming fish and dolphins', 'Glitch', 'Mister Freeze', 'Buzz Swarm', 'Roboto', 'Cube World', 'Abundance', 'Annihilator']) {
    assert.ok(html.includes(phrase), `landing copy mentions ${phrase}`);
  }
  // feature-rich rewrite: stats pills + six feature cards covering the whole game
  const landing = html.slice(html.indexOf('id="landing"'), html.indexOf('id="xr-overlay"'));
  const featureStart = landing.indexOf('class="features"');
  const featureBlock = landing.slice(featureStart, landing.indexOf('</main>', featureStart));
  assert.equal((featureBlock.match(/class="feature"/g) || []).length, 6, 'six feature cards');
  for (const title of ['Real-room WebXR', '32 living worlds', '156-weapon arsenal', 'Patrol spaceships', 'Physics playground', 'Living ambience']) {
    assert.ok(featureBlock.includes(title), `feature card: ${title}`);
  }
  for (const phrase of ['32</b> planet types', '156</b> weapons', '3</b> ship classes', '100%</b> procedural']) {
    assert.ok(landing.includes(phrase), `stats pill: ${phrase}`);
  }
  assert.ok(landing.includes('Dart, Bulwark and Orbiter') && landing.includes('Voronoi chunks') && landing.includes('Depth sensing') && landing.includes('generative music'), 'cards describe worlds, ships, occlusion, physics and audio');
  assert.ok(landing.includes('Dual Lasers that fire two parallel laser bolts side by side with 100 ammo'), 'landing copy includes Dual Lasers (two parallel bolts, 100 ammo)');
  assert.ok(landing.includes('a 100-ammo Dual Lasers that fires two parallel laser bolts side by side'), 'feature card mentions Dual Lasers');
  assert.ok(landing.includes('a Quad Laser that fires four purple-white laser bolts in a square formation'), 'landing lede + feature card mention Quad Laser');
  assert.ok(landing.includes('a Super Shotgun that fires 4 shotgun shots for a single ammo'), 'landing lede + feature card mention Super Shotgun');
  assert.ok(landing.includes('a Sinewavenator whose projectiles weave in a sine wave and leave green circles'), 'landing lede + feature card mention Sinewavenator');
  assert.ok(landing.includes('a Star Power that fires a giant glowing yellow, green or red sun that makes anything it hits explode instantly'), 'landing lede + feature card mention Star Power');
  assert.ok(landing.includes('a Fan that you hold and that blows planets, spaceships and other objects away as its blades spin faster'), 'landing lede + feature card mention Fan');
  assert.ok(landing.includes('a Power Spray high-pressure water gun that washes planets clean of their stripes and spaceships clean of their rust'), 'landing lede + feature card mention Power Spray');
  assert.ok(landing.includes('a Charlie the bulldog that chases after planets, barks at them and makes them shake with fear and run away'), 'landing lede + feature card mention Charlie');
  assert.ok(landing.includes('a Dumpling that turns every planet and spaceship into a dumpling and fires bouncing dumplings that knock planets around like basketballs'), 'landing lede + feature card mention Dumpling');
  assert.ok(landing.includes('a Nuke that sets off a full nuclear mushroom cloud with a blinding flash, fireball, rising stem and rolling cap'), 'landing lede + feature card mention Nuke');
  assert.ok(landing.includes('Hunt crystals for 155 powerups'), 'landing copy shows 155 powerups');
  assert.ok(landing.includes('spore-spreading mushroom') && landing.includes('mushroom colonies'), 'landing copy includes the mushroom weapon');
  assert.ok(landing.includes('chain-lightning bolt') && landing.includes('chain lightning'), 'landing copy includes the lightning weapon');
  assert.ok(landing.includes('harmless fart clouds') && landing.includes('fart clouds'), 'landing copy includes the fart weapon');
  assert.ok(landing.includes('shattering beer bottle') && landing.includes('beer bottles'), 'landing copy includes the beer bottle weapon');
  assert.ok(landing.includes('three-bite protein bar') && landing.includes('blue filter'), 'landing copy includes the protein bar + blue filter');
  assert.ok(landing.includes("Cupid's love arrow") && landing.includes('floating hearts'), 'landing copy includes Cupid + love hearts');
  assert.ok(landing.includes("Cupid's love arrow"), 'feature card mentions Cupid');
  assert.ok(landing.includes('painted wooden boomerang') && landing.includes('comes right back to you'), 'landing copy includes the returning boomerang');
  assert.ok(landing.includes('returning painted boomerang'), 'feature card mentions the boomerang');
  assert.ok(landing.includes('fills the bottom half of the room') && landing.includes('glossy ocean waves'), 'landing copy includes the flood');
  assert.ok(landing.includes('20-second snowfall') && landing.includes('20-second rain shower'), 'landing copy includes the 20-second snow + rain');
  assert.ok(landing.includes('room-filling flood') && landing.includes('20-second snowfall and rain showers'), 'feature card mentions the weather weapons');
  assert.ok(landing.includes('20-second Kitty makeover') && landing.includes('differently colored metallic anime cat-head world'), 'landing copy includes the 20-second Kitty makeover');
  assert.ok(landing.includes('20-second metallic anime-cat Kitty makeover'), 'feature card mentions the 20-second Kitty');
  assert.ok(landing.includes('Roodooken electric fireball') && landing.includes('knocks planets back on every hit and explodes them after 3 hits'), 'landing copy includes the Roodooken');
  assert.ok(landing.includes('planet-shoving Roodooken fireball that explodes a planet after 3 hits'), 'feature card mentions the Roodooken');
  assert.ok(landing.includes('Come Over Here spear-chain') && landing.includes('reels planets and spaceships in to explode at your feet'), 'landing copy includes Come Over Here');
  assert.ok(landing.includes('autumn Wind that blows leaves across the room from one direction for 20 seconds'), 'landing copy includes the autumn Wind');
  assert.ok(landing.includes('a Come Over Here spear-chain') && landing.includes('autumn Wind leaves'), 'feature card mentions Come Over Here + Wind');
  assert.ok(landing.includes('a Rift that tears a jagged black-and-purple hole in space') && landing.includes('swallows planets and spaceships into its shrinking void'), 'landing copy includes Rift');
  assert.ok(landing.includes('a space-swallowing Rift'), 'feature card mentions Rift');
  assert.ok(landing.includes('a Spin that spins a planet or spaceship faster and faster until it flattens into a disc and pops into particles'), 'landing copy includes Spin');
  assert.ok(landing.includes('a space-flattening Spin'), 'feature card mentions Spin');
  assert.ok(landing.includes('a Dance that drops a synth drum and bass beat and gets every planet bouncing to it'), 'landing copy includes Dance');
  assert.ok(landing.includes('a beat-dropping Dance'), 'feature card mentions Dance');
  assert.ok(landing.includes('an Ascension where light beams from the sky make every planet float up and vanish above the ceiling'), 'landing copy includes Ascension');
  assert.ok(landing.includes('a sky-beam Ascension'), 'feature card mentions Ascension');
  assert.ok(landing.includes('a Sakura that grows a big cherry blossom tree with pink petals slowly drifting down'), 'landing copy includes Sakura');
  assert.ok(landing.includes('a petal-drifting Sakura'), 'feature card mentions Sakura');
  assert.ok(landing.includes('a 20-second Disco makeover that turns every planet into a spinning mirror-ball disco ball while coloured light cones sweep the room to a disco groove'), 'landing copy includes the 20-second Disco');
  assert.ok(landing.includes('a 20-second mirror-ball Disco'), 'feature card mentions the 20-second Disco');
  assert.ok(landing.includes('a Triple Missile volley that launches three homing missiles in a tight circle formation'), 'landing copy includes Triple Missile');
  assert.ok(landing.includes('a triple-missile volley'), 'feature card mentions Triple Missile');
  assert.ok(landing.includes('fills the bottom half of the room with glossy ocean waves, swimming fish and dolphins'), 'landing copy includes the flood fish + dolphins');
  assert.ok(landing.includes('room-filling flood with swimming fish and dolphins'), 'feature card mentions the flood creatures');
  assert.ok(landing.includes('a Glitch dart that turns a planet 90 degrees on a random axis and corrupts it with a glitching video filter'), 'landing copy includes Glitch');
  assert.ok(landing.includes('a glitch-filter Glitch'), 'feature card mentions Glitch');
  assert.ok(landing.includes('a Mister Freeze icy beam that freezes a planet or spaceship in place, grows icicles downward from its middle to its base and then shatters it into ice shards'), 'landing copy includes Mister Freeze');
  assert.ok(landing.includes('a Mister Freeze ray that freezes a target in place under growing icicles and shatters it into ice shards'), 'feature card mentions Mister Freeze');
  assert.ok(landing.includes('a Buzz Swarm whose flock of bees flies to the target planet or spaceship, stings it until it turns lime green and explodes'), 'landing copy includes Buzz Swarm');
  assert.ok(landing.includes('a Buzz Swarm of bees that stings a target lime green and explodes'), 'feature card mentions Buzz Swarm');
  assert.ok(landing.includes('a Roboto robot that enters from your left or right side, rockets to the target planet and punches it so it explodes'), 'landing copy includes Roboto entering from the side');
  assert.ok(landing.includes('a Roboto mecha that enters from your side and punches a target planet so it explodes'), 'feature card mentions Roboto side entry');
  assert.ok(landing.includes('a Cube World makeover that morphs planets into cubes'), 'landing copy includes Cube World');
  assert.ok(landing.includes('a Cube World makeover where planets morph into cubes'), 'feature card mentions Cube World');
  assert.ok(landing.includes('an Abundance shower of gold coins with environment-map reflections that rain from the sky for 5 seconds, bounce off planets and pile up on the floor'), 'landing copy includes Abundance');
  assert.ok(landing.includes('an Abundance gold-coin shower that piles up on the floor and bounces off planets'), 'feature card mentions Abundance');
  // no irrelevant measurements such as "cm" / centimetres on the title page
  assert.ok(!/\bcm\b|centimet/i.test(landing), 'no centimetre measurements anywhere on the landing page');
  assert.ok(!/30–60|20–60/.test(landing), 'no raw size ranges on the landing page');
  assert.ok(css.includes('.title-stats') && css.includes('.space-bg') && css.includes('.space-nebula') && css.includes('.title-stage') && css.includes('.feature-top'));
  assert.ok(css.includes('@keyframes nebulaDrift') && css.includes('@media (prefers-reduced-motion: reduce)'), 'nebula motion + reduced-motion CSS');
  assert.ok(css.includes('@media (max-width: 820px)'), 'mobile responsive rules');
  assert.ok(css.includes('max-height: 880px') && css.includes('max-height: 980px') && css.includes('max-height: 760px'), 'short desktop viewport rules keep title + footer on screen');
});

console.log(`\n${passed} landing page tests passed.`);
