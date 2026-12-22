// Extended arsenal: 104 additional weapon/powerup definitions (Wave 2 and
// Wave 3), appended after the original 52 weapons. Each entry is a regular
// powerup-crystal weapon with its own name, colour, ammo, cooldown and
// description; the gameplay handlers live in src/extended.js.

export const EXTENDED_CONFIG = [
  // ----------------------------------------------------------- Wave 2 ------
  { key: 'echoblaster', name: 'Echo Blaster', ammo: 30, cooldown: 0.25, desc: 'Fires the normal bolt plus a delayed echo bolt 0.25 s later.' },
  { key: 'bubbleshotgun', name: 'Bubble Shotgun', ammo: 8, cooldown: 0.5, desc: 'Seven drifting soap bubbles in a cone that bounce softly, pop into rainbow sparkles and nudge planets harmlessly.' },
  { key: 'dragonbreathshotgun', name: 'Dragonbreath Shotgun', ammo: 6, cooldown: 0.55, desc: 'Four staggered shotgun blasts of incendiary pellets that set planets and ships ablaze.' },
  { key: 'gumballmachinegun', name: 'Gumball Machine Gun', ammo: 60, cooldown: 0.085, desc: 'Rapid stream of bouncy colourful gumballs that ricochet and stick to planets and ships.' },
  { key: 'helixlasers', name: 'Helix Lasers', ammo: 40, cooldown: 0.14, desc: 'Two laser bolts spiral around each other in a double helix along the aim line.' },
  { key: 'orbitlasers', name: 'Orbit Lasers', ammo: 40, cooldown: 0.16, desc: 'Four bolts orbit a moving centre point like electrons, forming a travelling cage.' },
  { key: 'zigzagzapper', name: 'Zigzag Zapper', ammo: 12, cooldown: 0.4, desc: 'A square-wave projectile that snaps left-right in sharp 90° zigzags and stamps lightning glyphs.' },
  { key: 'moonpower', name: 'Moon Power', ammo: 3, cooldown: 0.95, desc: 'Cycles Crescent, Half and Full moons; hits turn planets into temporary wrecking-ball moons.' },
  { key: 'vacuum', name: 'Vacuum', ammo: 100, cooldown: 0.06, desc: 'Held first-person vacuum that sucks planets, ships, crystals and projectiles toward the nozzle.' },
  { key: 'frostspray', name: 'Frost Spray', ammo: 100, cooldown: 0.06, desc: '100 mist ticks coat planets and ships in sparkling frost for 20 s.' },
  { key: 'boomerangmissiles', name: 'Boomerang Missiles', ammo: 3, cooldown: 0.55, desc: 'Homing missiles that hit, loop back to you, and relaunch at a new target if caught before expiring.' },
  { key: 'carouselmissiles', name: 'Carousel Missiles', ammo: 3, cooldown: 0.8, desc: 'Five tiny missiles in a spinning pentagon, each picking a different target.' },
  { key: 'frostthrower', name: 'Frostthrower', ammo: 100, cooldown: 0.06, desc: 'Cone of freezing mist that fills a frost meter and turns targets into shattering ice cubes.' },
  { key: 'hotpotato', name: 'Hot Potato', ammo: 3, cooldown: 0.6, desc: 'Three tossed potatoes that accelerate with bounces and burst into knockback mash on the third bounce.' },
  { key: 'asteroid', name: 'Asteroid', ammo: 3, cooldown: 0.8, desc: 'A tumbling rock that splits into three smaller bouncing asteroids on first impact.' },
  { key: 'coconut', name: 'Coconut', ammo: 3, cooldown: 0.75, desc: 'A heavy one-shot coconut that splits into two bouncing coconut halves.' },
  { key: 'magnetbomb', name: 'Magnet Bomb', ammo: 1, cooldown: 1.2, desc: 'Sticks, ticks for 3 s, magnetizes nearby planets into a cluster, then pops.' },
  { key: 'bowlingball', name: 'Bowling Ball', ammo: 3, cooldown: 0.7, desc: 'Three heavy low-bounce balls that roll along the floor and knock planets like pins.' },
  { key: 'stickergun', name: 'Sticker Gun', ammo: 80, cooldown: 0.06, desc: '80 sticker ticks that slap smiley, star, heart and googly-eye stickers onto planets and ships.' },
  { key: 'gravityflip', name: 'Gravity Flip', ammo: 1, cooldown: 2.0, desc: 'Flips gravity for 6 s so planets, ships, powerups and debris drift up to the ceiling.' },
  { key: 'cactus', name: 'Cactus', ammo: 3, cooldown: 0.8, desc: 'Thrown cacti cling to targets and bloom into flowering desert gardens for 20 s.' },
  { key: 'staticcling', name: 'Static Cling', ammo: 1, cooldown: 1.6, desc: 'Charges up to six planets with static so they repel each other and orbit loose debris.' },
  { key: 'sneezecloud', name: 'Sneeze Cloud', ammo: 1, cooldown: 1.5, desc: 'A giant harmless cartoon sneeze cone that blows and spins planets and ships.' },
  { key: 'champagne', name: 'Champagne', ammo: 3, cooldown: 0.7, desc: 'Fizzing bottles pop their corks into a foam geyser that lifts nearby planets on bubbles.' },
  { key: 'icecreambar', name: 'Ice Cream Bar', ammo: 1, cooldown: 1.6, desc: 'Three bites then a brain-freeze frost filter that slows everything for 5 s.' },
  { key: 'heartbreaker', name: 'Heartbreaker', ammo: 1, cooldown: 1.0, desc: 'A cracked-heart arrow makes the target sulk, shove neighbours away and rain tiny tear clouds.' },
  { key: 'frisbee', name: 'Frisbee', ammo: 3, cooldown: 0.5, desc: 'A spinning disc that arcs, ricochets and returns; catching it refills ammo.' },
  { key: 'cloudnine', name: 'Cloud Nine', ammo: 1, cooldown: 2.0, desc: 'Fills the bottom half of the room with a soft bobbing cloud sea for 20 s.' },
  { key: 'hailstorm', name: 'Hailstorm', ammo: 1, cooldown: 1.8, desc: '20 s of bouncing ice hail that gently knocks objects around.' },
  { key: 'frograin', name: 'Frog Rain', ammo: 1, cooldown: 1.8, desc: '20 s of tiny frogs raining down, hopping around and croaking.' },
  { key: 'puppy', name: 'Puppy', ammo: 1, cooldown: 2.0, desc: '20 s makeover turning planets and ships into glossy car-paint puppy-head worlds.' },
  { key: 'risingdragon', name: 'Rising Dragon', ammo: 3, cooldown: 0.8, desc: 'A spiralling fire-dragon uppercut launches the aimed target upward for 1 damage.' },
  { key: 'yoyo', name: 'Yo-Yo', ammo: 3, cooldown: 0.9, desc: 'A yo-yo wraps the target, reels it in, swings it around you and snaps back.' },
  { key: 'bubblebreeze', name: 'Bubble Breeze', ammo: 1, cooldown: 2.0, desc: '20 s of iridescent bubbles drifting across the room and tickling planets upward.' },
  { key: 'wormhole', name: 'Wormhole', ammo: 1, cooldown: 2.0, desc: 'Two linked rainbow portals teleport anything that enters one out the other for 20 s.' },
  { key: 'wobbletop', name: 'Wobble Top', ammo: 1, cooldown: 1.2, desc: 'The target wobbles and precesses like a giant spinning top, knocking neighbours with its rim.' },
  { key: 'congaline', name: 'Conga Line', ammo: 1, cooldown: 2.0, desc: '20 s of conga music: every planet forms a line and marches around the room.' },
  { key: 'descent', name: 'Descent', ammo: 1, cooldown: 2.0, desc: 'Violet ceiling beams shove every planet down to bounce and roll on the floor.' },
  { key: 'mapletree', name: 'Maple Tree', ammo: 1, cooldown: 2.0, desc: 'Grows a red maple tree with spinning samaras and a soft leaf pile.' },
  { key: 'karaoke', name: 'Karaoke', ammo: 1, cooldown: 2.0, desc: '20 s makeover: planets become glossy karaoke balls with equalizer bars, music notes and a synth-pop loop.' },
  { key: 'pixelate', name: 'Pixelate', ammo: 1, cooldown: 1.0, desc: 'A dart quantizes the target into chunky 8-bit pixel voxels with chiptune blips.' },
  { key: 'misterjelly', name: 'Mister Jelly', ammo: 3, cooldown: 1.4, desc: 'A beam encases the target in a wobbling jelly mould that jiggles and releases it unharmed.' },
  { key: 'butterflyswarm', name: 'Butterfly Swarm', ammo: 1, cooldown: 1.8, desc: '24 iridescent blue butterflies blanket the target in flowers and lift it gently upward.' },
  { key: 'kaiju', name: 'Kaiju', ammo: 1, cooldown: 2.0, desc: 'A stop-motion giant lizard stomps in and chomps the aimed planet, then wanders off.' },
  { key: 'donutworld', name: 'Donut World', ammo: 1, cooldown: 2.0, desc: 'Up to four planets morph into glossy sprinkled torus donuts.' },
  { key: 'gumballshower', name: 'Gumball Shower', ammo: 1, cooldown: 3.0, desc: '5 s of glossy car-paint gumballs raining down, bouncing and piling up on the floor.' },
  { key: 'vaporwave', name: 'Vaporwave', ammo: 1, cooldown: 2.0, desc: '10 s synthwave filter with sunset bands, cyan-magenta shifts and VHS glow.' },
  { key: 'fastforward', name: 'Fast Forward', ammo: 1, cooldown: 2.0, desc: '10 s timeScale 1.75: everything speeds up with orange speed lines.' },
  { key: 'bigbang', name: 'Big Bang', ammo: 1, cooldown: 2.0, desc: 'A rainbow spacetime ripple instantly populates the room with planets and bonus crystals.' },
  { key: 'noodlesgoose', name: 'Noodles the Goose', ammo: 1, cooldown: 2.0, desc: 'Spawns a honking goose who chases ships and crystals, stealing crystals and bringing them back.' },
  { key: 'sushi', name: 'Sushi', ammo: 3, cooldown: 0.6, desc: 'Turns every planet and ship into a giant sushi roll for 20 s and fires bouncing nigiri like basketballs.' },
  { key: 'volcano', name: 'Volcano', ammo: 1, cooldown: 3.0, desc: 'Raises a smoking volcano from the floor that erupts lava fountains, ash and lava bombs for 12 s.' },

  // ----------------------------------------------------------- Wave 3 ------
  { key: 'ricochetblaster', name: 'Ricochet Blaster', ammo: 30, cooldown: 0.22, desc: 'Blaster bolts bounce once off walls, floors and ceilings and keep flying.' },
  { key: 'peppershotgun', name: 'Pepper Shotgun', ammo: 8, cooldown: 0.5, desc: 'Seven peppercorn pellets that make hit targets sneeze and recoil.' },
  { key: 'porcupineshotgun', name: 'Porcupine Shotgun', ammo: 4, cooldown: 0.6, desc: 'Four blasts of quills that stick into targets, then burst outward after 1 s.' },
  { key: 'sewingmachinegun', name: 'Sewing Machine Gun', ammo: 50, cooldown: 0.09, desc: 'Rapid needles that stitch planets and ships to each other with glowing thread.' },
  { key: 'chopsticklasers', name: 'Chopstick Lasers', ammo: 30, cooldown: 0.18, desc: 'Two parallel bolts pinch together and flick the target away.' },
  { key: 'netlasers', name: 'Net Lasers', ammo: 12, cooldown: 0.35, desc: 'Four linked bolts form an expanding square net that sweeps forward and pushes targets.' },
  { key: 'coilspring', name: 'Coilspring', ammo: 12, cooldown: 0.4, desc: 'A corkscrew projectile spirals around the aim line leaving copper coil rings.' },
  { key: 'pulsarpower', name: 'Pulsar Power', ammo: 3, cooldown: 0.95, desc: 'Cycles Radio, X-Ray and Gamma pulsars with twin sweeping beacon beams.' },
  { key: 'bellows', name: 'Bellows', ammo: 80, cooldown: 0.09, desc: 'A held fireplace bellows puffing rolling smoke rings that shove planets forward.' },
  { key: 'soapspray', name: 'Soap Spray', ammo: 100, cooldown: 0.06, desc: '100 suds ticks coat planets and ships in slippery squeaky soap bubbles.' },
  { key: 'torpedoes', name: 'Torpedoes', ammo: 4, cooldown: 0.55, desc: 'Four bubble-trailing torpedoes home on targets, preferring spaceships.' },
  { key: 'dartboarddarts', name: 'Dartboard Darts', ammo: 4, cooldown: 0.5, desc: 'Three darts in a triangle stick to the target, tick 3-2-1 and pop.' },
  { key: 'marshmallowmelter', name: 'Marshmallow Melter', ammo: 100, cooldown: 0.06, desc: 'Sticky goo blobs cling, toast golden-brown and pop into fluff.' },
  { key: 'slipperyeel', name: 'Slippery Eel', ammo: 3, cooldown: 0.6, desc: 'Three eels slither in S-curves across the floor, tripping planets and leaving slime.' },
  { key: 'meteorcluster', name: 'Meteor Cluster', ammo: 3, cooldown: 0.8, desc: 'Each shot throws a cluster of five mini meteors with fire trails.' },
  { key: 'pumpkin', name: 'Pumpkin', ammo: 3, cooldown: 0.75, desc: 'A one-shot pumpkin bursting into a jack-o-lantern flash and bouncing seeds.' },
  { key: 'bubblegumbomb', name: 'Bubblegum Bomb', ammo: 2, cooldown: 0.8, desc: 'Sticks, inflates a huge pink bubble, then pops sticky gum over neighbours.' },
  { key: 'beachball', name: 'Beach Ball', ammo: 3, cooldown: 0.5, desc: 'Huge light beach balls that float, bounce higher and push planets playfully.' },
  { key: 'tattoogun', name: 'Tattoo Gun', ammo: 80, cooldown: 0.06, desc: '80 needle ticks draw animated glowing tattoos on planets and ships.' },
  { key: 'repulsor', name: 'Repulsor', ammo: 1, cooldown: 1.6, desc: 'A white-blue shockwave that blasts planets away and bounces projectiles back.' },
  { key: 'coralreef', name: 'Coral Reef', ammo: 3, cooldown: 0.8, desc: 'Thrown coral blooms into colourful reefs with anemones and tiny fish.' },
  { key: 'balllightning', name: 'Ball Lightning', ammo: 1, cooldown: 1.6, desc: 'A slow rolling lightning orb that chain-zaps nearby planets for 5 s.' },
  { key: 'burp', name: 'Burp', ammo: 3, cooldown: 0.6, desc: 'Giant cartoon burp bubbles float forward and pop into wobbling rings.' },
  { key: 'fizzysoda', name: 'Fizzy Soda', ammo: 3, cooldown: 0.65, desc: 'Thrown cans burst into carbonated sprays and a bouncing bottle cap.' },
  { key: 'energygel', name: 'Energy Gel', ammo: 1, cooldown: 1.8, desc: '8 s neon overdrive: all weapons fire twice as fast with speed lines.' },
  { key: 'matchmakerarrow', name: 'Matchmaker Arrow', ammo: 3, cooldown: 0.9, desc: 'Links the hit planet to its two nearest neighbours into a spinning triangle constellation.' },
  { key: 'chakram', name: 'Chakram', ammo: 3, cooldown: 0.6, desc: 'A flaming ring that slices targets on the way out and back.' },
  { key: 'trampolinefloor', name: 'Trampoline Floor', ammo: 1, cooldown: 2.0, desc: 'The real floor becomes a giant bouncy trampoline for 20 s.' },
  { key: 'snowglobe', name: 'Snow Globe', ammo: 1, cooldown: 2.0, desc: 'Shakes the room like a snow globe with swirling glitter and tiny orbiting houses.' },
  { key: 'candyrain', name: 'Candy Rain', ammo: 1, cooldown: 1.8, desc: '20 s of jellybeans and lollipops raining, bouncing and piling on the floor.' },
  { key: 'dinoworlds', name: 'Dino Worlds', ammo: 1, cooldown: 2.0, desc: '20 s makeover turning planets and ships into glossy metallic dinosaur-head worlds.' },
  { key: 'meteorfist', name: 'Meteor Fist', ammo: 3, cooldown: 0.7, desc: 'A flame-wrapped fist rocket that punches the target back with a star impact burst.' },
  { key: 'lasso', name: 'Lasso', ammo: 3, cooldown: 0.9, desc: 'A spinning rope lassos the target, swings it overhead and flings it away.' },
  { key: 'kitestorm', name: 'Kite Storm', ammo: 1, cooldown: 2.0, desc: '20 s of paper kites and ribbons streaming across the room, tumbling what they catch.' },
  { key: 'kaleidoscope', name: 'Kaleidoscope', ammo: 1, cooldown: 2.0, desc: '10 s kaleidoscope dimension of triangular mirror facets and mirrored planets.' },
  { key: 'tornadotot', name: 'Tornado Tot', ammo: 3, cooldown: 0.9, desc: 'Spins the target into a little tornado that swirls loose objects into orbit.' },
  { key: 'breakdancebattle', name: 'Breakdance Battle', ammo: 1, cooldown: 2.0, desc: '20 s hip-hop beat: planets spin on their heads and send beat ripples across the floor.' },
  { key: 'bungeejump', name: 'Bungee Jump', ammo: 1, cooldown: 2.0, desc: 'Elastic sky cords attach to every planet so they drop, stretch, boing back up and bounce.' },
  { key: 'willowtree', name: 'Willow Tree', ammo: 1, cooldown: 2.0, desc: 'Grows a weeping willow with glowing hanging vines and drifting fireflies.' },
  { key: 'planettalentshow', name: 'Planet Talent Show', ammo: 1, cooldown: 2.0, desc: '20 s of stage curtains and spotlights while planets perform vaudeville tricks.' },
  { key: 'lowpoly', name: 'Low Poly', ammo: 1, cooldown: 1.0, desc: 'A dart turns the target into a faceted low-poly crystal sculpture with chime notes.' },
  { key: 'misterbubbles', name: 'Mister Bubbles', ammo: 3, cooldown: 1.4, desc: 'Encases the target in a giant soap bubble that floats, bounces and pops harmlessly.' },
  { key: 'fireflylanterns', name: 'Firefly Lanterns', ammo: 1, cooldown: 1.8, desc: '24 glowing fireflies orbit the target as a lantern halo for 15 s.' },
  { key: 'samurai', name: 'Samurai', ammo: 1, cooldown: 2.0, desc: 'An armoured samurai dashes in, slices the aimed planet in half and bows.' },
  { key: 'origamiworld', name: 'Origami World', ammo: 1, cooldown: 2.0, desc: 'Up to four planets fold into crisp faceted paper cranes with flapping wings.' },
  { key: 'luckycatshower', name: 'Lucky Cat Shower', ammo: 1, cooldown: 3.0, desc: '5 s of golden lucky cats raining, bouncing and piling up while waving their paws.' },
  { key: 'comicpanel', name: 'Comic Panel', ammo: 1, cooldown: 2.0, desc: '10 s cel-shaded comic filter with ink outlines, halftone dots and sound effects.' },
  { key: 'pausebutton', name: 'Pause Button', ammo: 1, cooldown: 2.0, desc: 'Freezes time for 5 s while your aim keeps moving.' },
  { key: 'slotmachine', name: 'Slot Machine', ammo: 1, cooldown: 2.0, desc: 'Spawns a 3D slot machine that spins its reels to 7-7-7, rerolls and shuffles every planet, and pays 3 bonus crystals.' },
  { key: 'purrcycat', name: 'Purrcy the Cat', ammo: 1, cooldown: 2.0, desc: 'Spawns a fluffy tuxedo cat who chases crystals, bats them toward you and yowls at ships.' },
  { key: 'pizzaparty', name: 'Pizza Party', ammo: 3, cooldown: 0.6, desc: 'Turns every planet and ship into a pizza for 20 s and fires bouncing pizza slices.' },
  { key: 'meteorstrike', name: 'Meteor Strike', ammo: 1, cooldown: 3.0, desc: 'Calls a blazing meteor from the ceiling onto the aimed spot with a smoking crater.' },
];

// Deterministic, vibrant, pairwise-distinct crystal colours (golden-angle
// hues, four saturation/lightness bands). Verified distinct from the original
// 52 weapon colours as well.
function hslToRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r, g, b;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [r + m, g + m, b + m].map((v) => Math.round(v * 1000) / 1000);
}

export function extendedColorAt(index) {
  const h = (index * 137.508 + 23) % 360;
  const s = [0.85, 0.72, 0.92, 0.78][index % 4];
  const l = [0.6, 0.52, 0.68, 0.56][index % 4];
  return hslToRgb(h, s, l);
}

export const EXTENDED_KEYS = EXTENDED_CONFIG.map((c) => c.key);
export const EXTENDED_SET = new Set(EXTENDED_KEYS);
export const EXTENDED_DEFS = {};
for (let i = 0; i < EXTENDED_CONFIG.length; i++) {
  const c = EXTENDED_CONFIG[i];
  EXTENDED_DEFS[c.key] = {
    name: c.name,
    ammo: c.ammo,
    cooldown: c.cooldown,
    color: extendedColorAt(i),
    desc: c.desc,
    extended: true,
  };
}
export const EXTENDED_DESCRIPTIONS = Object.fromEntries(EXTENDED_CONFIG.map((c) => [c.key, c.desc]));
export const EXTENDED_NAMES = Object.fromEntries(EXTENDED_CONFIG.map((c) => [c.key, c.name]));
