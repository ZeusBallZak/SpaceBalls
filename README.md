# SpaceBalls — WebXR Mixed Reality Planet Shooter

Your room becomes the arena. SpaceBalls uses **WebXR `immersive-ar`** passthrough on a headset to place
virtual objects in your real room:

- **Planets (random 30–60 cm diameter, organic worlds)** — **32 procedural planet types** that float
  in the ambient space of your room: the original eight (Terra, Gas Giant, Ice, Lava, Ringed Giant,
  Desert, Cratered Moon, Toxic Cloud) plus **24 sci-fi archetypes** researched from classic film, TV
  and literature worlds — Arrakis Dunes, Tatooine Wastes, Hoth Ice Moon, Mustafar Magma, Naboo Lake
  Country, Dantooine Prairie, Alderaan Alps, Pandora Bioluminescent, Kamino Ocean, Dagobah Swamp,
  Bespin Gas Giant, Geonosis Red Rock, Endor Forest Moon, Felucia Fungal World, Exegol Storm World,
  Solaris Ocean, Vulcan Forge World, Yavin IV Jungle, Gallifrey Ember, Crematoria Scorch, LV-426
  Barren, Altair IV Violet, Oa Emerald and Saturnia Ringed Jewel. Every planet spawns at a **random
  size between 30 cm and 60 cm in diameter**, and **one third of the new worlds (8 of 24) plus the
  original Ringed Giant carry Saturn-like rings** that scale with the planet. All 24 new worlds are
  organic, natural biomes (no grids, panels or city lights). Shoot them for points; every 5 destroyed
  planets raises the number of planets in play (3 → 5).
- **Chunky physics destruction** — a shot planet cracks into 18 solid 3D Voronoi chunks. Outer facets keep
  the planet's surface material, ripped-open faces show a type-specific interior (magma veins on Terra,
  molten lava, crystalline ice, …). Every chunk is a rigid body: it flies apart radially plus the shot's
  momentum, tumbles in 3D, collides with the other chunks, bounces off the floor and the **mapped real
  room geometry** (tables, walls, sofas), settles, and finally shrinks away after ~4–5 seconds.
  **Spaceships** explode with the same rigid-body physics, but as a **blocky demolition**: chunky
  axis-aligned rectangular hull blocks (with glowing engine/dome blocks) instead of organic Voronoi
  shards.
- **Animated fireball explosion sprites** — at the moment of impact, camera-facing billboards play a
  procedurally generated **16-frame fireball texture atlas** (white-hot flash → turbulent orange/yellow
  fireball → cooling red smoke), with two smaller, slightly delayed side fireballs. Sprites are
  depth-tested, so the fireball is correctly hidden behind real walls, furniture and foreground chunks
  via the occlusion pre-pass. Every explosion also plays one of **4 pre-calculated fireball explosion
  sound effects** at random.
- **Armoured planets (3 hit points)** - the stock blaster, each machine gun round, each Dual Lasers
  / Quad Laser / Sinewavenator bolt and every shotgun pellet deal 1 damage, so a planet needs **3
  hits** to be destroyed (a single Dual Lasers trigger pull lands two parallel bolts for 2 damage,
  then the next pull finishes it; one Quad Laser pull puts three of its four corner bolts into a
  fresh planet and destroys it outright; one Super Shotgun pull is four full shotgun blasts = 28
  pellets). Damaged planets show glowing fissures spreading across the
  surface and flash briefly on every hit; only the third hit shatters them into chunks with the fireball
  and debris.
- **Spaceship enemies** — a second enemy class: three differently shaped ships (**Dart** delta-wing
  interceptor, **Bulwark** blocky cruiser with engine pods, **Orbiter** flying-saucer disc) slowly fly
  through your room, entering on one side, crossing the ambient space and exiting the other. They have
  pulsing engines with **glowing trailing thruster trails** (additive flame ribbons streaming behind
  every nozzle: a white-hot core fading into each ship's exhaust colour, plus ember sparkles), wear
  rusty, chipped, panelled hulls, can be shot down with any
  weapon (1 HP, **+150 points**), and explode with the same animated fireball explosion sprites at
  **half the standard planet explosion size** plus a scaled-down particle burst and a **blocky physics
  demolition**: the hull breaks into chunky rectangular rigid-body blocks **at 50% size** (engines/domes/
  lights become glowing blocks) that burst apart, tumble, bounce off the floor and room geometry and
  fade out — like planet debris, but built from axis-aligned blocks instead of organic Voronoi shards.
- **Flying comets (unshootable scenery)** — glowing-headed, long-tailed comets with sparkling tails
  periodically streak across the room (first after 2.6 s, then every 6.5–13 s, max 2 at once, crossing
  ~3 m either side of a point in front of you at 0.85–1.45 m/s). They are pure ambient scenery: they
  live outside the game state, so blaster shots, shotgun pellets, machine-gun rounds, homing missiles
  and the annihilator all pass straight through them — comets **cannot be shot**, damaged, collected or
  exploded (and they never fly through the viewer).
- **Weapon powerups every 5 seconds (max 3 on the field)** — a large (~46 cm tall) weapon crystal with a **coloured metallic
  car-paint finish** (environment-map reflections, clearcoat gloss and metallic flake sparkle in each
  weapon's own colour) spawns in the room alongside the planets (at most one every 10 s, max 2 on the
  field, each expires after 22 s). **All 155 weapon crystals have the exact same spawn weight**
  (`POWERUP_TYPES`: weight `1` each, total 155) so every powerup is equally likely — a uniform
  **1/155 ≈ 0.65%** chance per crystal, with no weapon favoured. Shoot the crystal to collect the weapon — a callout-free pickup: a **pre-calculated female voice line announces every weapon**
  (blaster, shotgun, Super Shotgun, machine gun, Dual Lasers, Quad Laser, Sinewavenator, Star Power, Fan, Power Spray, homing missiles, triple missile, flamethrower, banana, comet, watermelon, sticky
  bomb, basketball, airbrush, imploder, mushroom, lightning, fart, beer, protein bar, Cupid, Boomerang, Flood, Snow, Rain, Kitty, Roodooken, Come Over Here, Wind, Rift, Spin, Dance, Ascension, Sakura, Disco, Glitch, Mister Freeze, Buzz Swarm, Roboto, Cube World, Abundance, Ooo the colors, Slow Motion, Annihilator, Charlie, Dumpling and Nuke):
  - **Shotgun** (8 shells) — fires a spray of 7 tracer pellets in a ~13° cone; no two shots are alike.
    Each pellet deals 1 damage. Each blast plays a **pre-calculated realistic pump-action shotgun
    sound** (muzzle crack, deep boom, smoky tail and "chk-chk" rack).
  - **Super Shotgun** (8 ammo) — **just like the regular Shotgun except one ammo fires FOUR shots**:
    every trigger pull runs four complete 7-pellet shotgun blasts at once (`SUPER_SHOTGUN_SHOTS = 4`,
    `SUPER_SHOTGUN_PELLETS = 7`, `SUPER_SHOTGUN_TOTAL_PELLETS = 28`) inside the same 0.115 rad
    half-angle cone, with the identical 22 m/s speed (±14%), 0.55 s life (±10%), 0.5 s cooldown, 8
    ammo and 1-damage pellet behaviour as the regular Shotgun. One trigger pull consumes
    **1 of the crystal's 8 ammo** and spawns 28 `kind: 'pellet'` bullets (4 muzzle puffs; the first 7 pellets
    are identical to a regular Shotgun blast for the same RNG seed, and shots 2–4 are three more
    independent shotgun patterns), so 8 ammo = 32 shotgun shots = 224 pellets before reverting to
    the blaster. Every trigger pull plays `AudioFx.superShotgun()` — the pre-calculated shotgun
    sample layered four times at 0 / 45 / 90 / 135 ms with a slight pitch and gain lift per blast
    (or four staggered synthesized booms as fallback). Crystal colour super-rose, voice line
    "Super shotgun!".
  - **Machine Gun** (60 rounds) — rapid fire (~12 rounds/s) of fast tracer bullets with slight spread;
    each round deals 1 damage, so it takes **3 hits** to destroy a planet. Every round plays a
    **pre-calculated realistic minigun round** (crack, blast, thump, rotary whine); overlapping at
    ~12 rounds/s forms the continuous "brrrt".
  - **Dual Lasers** (100 ammo) — a **laser machine gun**: every trigger pull fires **two parallel
    laser bolts at the same time, exactly 12 cm apart** (centred on the aim line, ±6 cm left/right
    along the aim's right vector, `DUAL_LASERS_SPACING = 0.12`, `DUAL_LASERS_HALF_SPACING = 0.06`).
    Both bolts share the identical aim direction and speed (`DUAL_LASERS_SPEED = 36` m/s, no spread,
    `DUAL_LASERS_LIFE = 0.5` s, collision radius 0.02 m) and each deals 1 damage, so one trigger pull
    landing both bolts strips 2 of a planet's 3 hit points and the next pull destroys it (ships die to
    one bolt). The cadence is `DUAL_LASERS_COOLDOWN = 0.075` s (~13.3 pulls/s) and one trigger pull
    consumes **1 of the crystal's 100 ammo** (not 2), so a crystal is **100 trigger pulls = 200 laser
    bolts** before reverting to the blaster; the bullet pool cap (320) easily holds the 200 bolts.
    Each bolt is drawn as a twin-layer additive beam in `ProjectileSystem.getBeams()` (a wide
    laser-red outer glow `DUAL_LASERS_WIDTH = 0.036` m, 1.1 m long tracer streak, plus a narrow
    white-hot core `DUAL_LASERS_CORE_WIDTH = 0.013` m). Every trigger pull emits a muzzle puff at
    each muzzle and plays the synthesized **twin laser zap** `AudioFx.dualLasers()` (two detuned
    sawtooth + square downward glides + high-passed sizzle). Crystal colour laser red, voice line
    "Dual lasers!".
  - **Quad Laser** (100 ammo) — a **4-barrel laser machine gun** like Dual Lasers: every trigger pull
    fires **four parallel purple-white laser bolts at the same time**, at the four corners of a
    **15 cm × 15 cm square** centred on the aim line and perpendicular to the aim direction
    (`QUAD_LASER_SPACING = 0.15`, `QUAD_LASER_HALF_SPACING = 0.075`: ±7.5 cm along the aim's right
    axis and ±7.5 cm along its up axis; adjacent corners are 15 cm apart, diagonals 15√2 cm). The
    helper `quadLaserMuzzles(center, right, up, spacing = 0.15)` returns the four corners
    `(-r,-u), (+r,-u), (-r,+u), (+r,+u)`, normalising the basis vectors and falling back to +X/+Y for
    zero vectors. All four bolts share the identical aim direction and speed (`QUAD_LASER_SPEED = 36`
    m/s, no spread, `QUAD_LASER_LIFE = 0.5` s, collision radius 0.02 m) and each deals 1 damage:
    three of the four corner bolts destroy a fresh 3 HP planet in one trigger pull while the fourth
    flies on; ships die to one bolt. Cadence `QUAD_LASER_COOLDOWN = 0.075` s (~13.3 pulls/s); one
    trigger pull consumes **1 of the crystal's 100 ammo** (not 4), so a crystal is **100 trigger
    pulls = 400 laser bolts** before reverting to the blaster (the 320-bullet pool cap evicts oldest
    bullets only in impossible sustained-fire extremes; at 0.5 s life only ~7 volleys are ever alive).
    Each bolt is drawn as a twin-layer additive beam in `ProjectileSystem.getBeams()` — a wide
    electric-purple outer glow (`QUAD_LASER_BOLT_COLOR = [0.68, 0.28, 1.0]`, width
    `QUAD_LASER_WIDTH = 0.036` m, 1.1 m tracer streak) plus a narrow purple-white hot core
    (`QUAD_LASER_CORE_COLOR = [0.97, 0.91, 1.0]`, width `QUAD_LASER_CORE_WIDTH = 0.013` m) — and
    each of the four muzzles emits a muzzle puff. Every trigger pull plays the synthesized 4-barrel
    **purple-white laser chord** `AudioFx.quadLaser()` (four staggered sawtooth / square / triangle
    downward glides + high-passed sizzle). Crystal colour ultraviolet-white, voice line "Quad laser!".
  - **Sinewavenator** (12 ammo) — fires a **green projectile that weaves along a sine wave**
    perpendicular to the aim (along the aim basis' up vector):
    `lateral(distance) = SINEWAVENATOR_AMPLITUDE × sin(2π · distance / SINEWAVENATOR_WAVELENGTH + phase)`
    with `SINEWAVENATOR_AMPLITUDE = 0.28` m (±28 cm), `SINEWAVENATOR_WAVELENGTH = 1.1` m,
    `SINEWAVENATOR_SPEED = 9` m/s forward, `SINEWAVENATOR_LIFE = 0.65` s (`SINEWAVENATOR_RANGE =
    5.85` m, ~5.3 wave crests), collision radius `SINEWAVENATOR_RADIUS = 0.14` m, 1 damage, `0.36` s
    cooldown. The wave starts `SINEWAVENATOR_MUZZLE_FORWARD = 0.34` m ahead of the player and its
    weaving plane is shifted sideways by `SINEWAVENATOR_SIDE_OFFSET = 0.22` m along the aim's right
    axis — from the player's eye a wave centred exactly on the aim line would collapse into a straight
    end-on line, while this offset lets the beaded green sine curve visibly sweep in from the side
    toward the crosshair as it recedes; successive shots alternate phase by π (crest-first, then
    trough-first). Pure helpers in
    `src/sinewavenator.js`: `sinewavenatorOffset`, `sinewavenatorLateralVelocity`,
    `sinewavenatorPoint`, `sinewavenatorVelocity`. In `ProjectileSystem.updateBullets` the
    `kind: 'sinewavenator'` branch advances `dist += speed · dt`, recomputes the lateral sine offset
    and stores the exact wave velocity (so sweeps still hit targets: a wandering bolt can strike a
    planet 28 cm above the aim line on a crest). It has **no straight beam**; instead it **leaves
    green circles as the sprite texture** — `Game.emitSinewavenatorTrails()` drops green circle
    point-sprites (the particle shader's procedural circular radial sprite, `SINEWAVENATOR_CIRCLE_COLOR
    = [0.12, 0.95, 0.36]`, size `SINEWAVENATOR_TRAIL_SIZE = 0.06`) every
    `SINEWAVENATOR_TRAIL_SPACING = 0.085` m at the exact sine-curve points, lingering
    `SINEWAVENATOR_TRAIL_LIFE = 0.8` s with zero velocity, plus a bigger brighter green head circle
    (`SINEWAVENATOR_HEAD_SIZE = 0.095`). Firing plays the synthesized wobbling sine sweep
    `AudioFx.sinewavenator()` (a sine oscillator 440 ↔ 660 Hz and an octave-lower triangle 220 ↔ 330 Hz
    over a band-passed shimmer). Crystal colour wave-green, voice line "Sinewavenator!".
  - **Star Power** (3 ammo) — fires a giant glowing **Sun, 80 cm in diameter**
    (`STAR_POWER_DIAMETER = 0.8` m, collision radius `STAR_POWER_RADIUS = 0.4` m) that sails straight
    forward at `STAR_POWER_SPEED = 8` m/s for `STAR_POWER_LIFE = 1.1` s (`STAR_POWER_RANGE = 8.8` m),
    spawning `STAR_POWER_MUZZLE_FORWARD = 0.55` m ahead of the player so its 40 cm radius clears the
    camera. On **collision with any object it makes that object explode instantly**: a full 3 HP
    planet is destroyed outright in one hit (full `PLANET_HP` damage through `damagePlanet` with a
    bigger 1.55 fireball / 1.5 debris power / 1.35 explosion scale → +100, fireball, debris, explosion
    sound, no non-lethal hit pings) and a spaceship is destroyed outright (+150, blocky debris); the
    Sun bursts in its own colour. A Sun touching a powerup crystal collects it, and an unused Sun
    hitting the real floor or reaching max range fizzles harmlessly with a coloured particle burst.
    There are **three types of Suns, cycled Yellow → Green → Red** with each shot
    (`STAR_POWER_SUNS`: `Yellow Sun` photosphere `[1.0, 0.84, 0.18]` / core `[1.0, 0.98, 0.8]` /
    corona `[1.0, 0.62, 0.12]`; `Green Sun` `[0.36, 1.0, 0.3]` / `[0.88, 1.0, 0.8]` /
    `[0.12, 0.86, 0.28]`; `Red Sun` `[1.0, 0.28, 0.16]` / `[1.0, 0.86, 0.7]` / `[0.95, 0.12, 0.08]`;
    helpers `starPowerSunForIndex`, `nextStarPowerSunIndex`). Three ammo = one of each Sun per crystal;
    a fresh crystal (`setWeapon`/`reset`) starts at the Yellow Sun. Rendered in `scene.js` with the
    `STAR_POWER_VS/FS` `star-power-sun` program on the shared sphere VAO: an opaque animated fbm
    photosphere with limb darkening and a hot fresnel rim, plus a 1.24× additive corona shell
    (pulsing); the Sun slowly rotates at `STAR_POWER_ROT_SPEED = 0.9` rad/s. Cooldown 0.95 s. Every
    shot plays the synthesized radiant chord `AudioFx.starPower(typeIndex)` — a deep solar thump
    (sine 140 → 46 Hz) under three staggered rising triangle notes (Yellow: C5/E5/G5, Green:
    A4/C#5/E5, Red: G4/B4/D5) over a band-passed whoosh. Crystal colour solar amber, voice line
    "Star power!".
  - **Fan** (100 wind ticks ≈ 5.5 s held) — the player **holds a handheld fan** in the lower-right of
    the first-person view (`buildFan()` procedural mesh drawn with `FAN_VS/FS`: teal/navy handle and
    motor housing, steel guard rings + radial spokes, five spinning blades rotated in the vertex
    shader by `uSpin`, and an LED that brightens with blade speed). While the trigger is held the
    blades **spin faster and faster**: idle `FAN_SPIN_IDLE = 5` rad/s, spin-up
    `FAN_SPIN_ACCEL = 55` rad/s² per `FAN_COOLDOWN = 0.055` s wind tick, max
    `FAN_SPIN_MAX = 72` rad/s (≈ 22 ticks / 1.2 s); releasing the trigger decays spin at
    `FAN_SPIN_DECAY = 48` rad/s² after `FAN_SPIN_DECAY_DELAY = 0.18` s back to idle while held (or
    to 0 when lowered). Every wind tick blows a cone (`FAN_RANGE = 4.6` m,
    `FAN_CONE_HALF_ANGLE = 0.52` rad) in front of the player; **push strength scales with spin**
    from `FAN_PUSH_MIN = 0.35` to `FAN_PUSH_MAX = 1.0` (`fanSpinNorm`, `fanPushStrength`) and drives
    `FAN_PUSH_ACCEL = 9.5` m/s² wind acceleration (distance falloff 1 − 0.45·d/range). **Planets,
    spaceships and other objects are pushed back away from the player**: planets get wind velocity
    in their rigid-body physics (`vx/vy/vz`), spaceships accumulate fan velocity integrated into
    `ship.fanOffX/Y/Z` (applied in `updateShipPosition`), powerup crystals drift on `u.fanVx/...`,
    Star Power suns are shifted directly, and loose debris chunks get wind velocity; push direction
    blends the aim direction with the radial outward direction (`fanWindHit`). Frozen, Rift-sucked
    and Spinning targets are skipped; wind is harmless (no damage/score). Each tick emits 3 pale-blue
    wind-streak particles (`FAN_WIND_STREAK_COLOR`) and plays `AudioFx.fan(spinNorm, strength)` — a
    band-passed whoosh + triangle motor hum that rise in pitch/gain with spin. 100 ammo = 100 wind
    ticks, then reverts to the blaster; a fresh crystal starts with the fan held at idle spin.
    Crystal colour breeze blue, voice line "Fan!".
  - **Power Spray** (100 spray ticks ≈ 6 s held) — a **high-pressure water spray gun** (`0.06` s
    tick, `POWER_SPRAY_DROPLETS = 3` water droplets per tick in a tight `0.09` rad cone, 12 m/s jet
    ±12%, drag 1.4, light downward pull 0.9 m/s², 0.4 s life, collision radius 0.1 m, plus 4 fine
    water-mist puffs from the nozzle). Wherever the water lands it **sprays the object's texture
    clean** and never damages it: `planet.clean` and `ship.clean` climb **0 → 1** at
    `POWER_SPRAY_CLEAN_PER_HIT = 0.12` per droplet hit (9 hits = spotless; helpers
    `powerSprayCleanAfter`, `powerSprayPaintAfter`), and `cleanPlanet` / `cleanShip` also wash off
    airbrush paint (`POWER_SPRAY_PAINT_REMOVED = 0.25` per hit) and rinse away Kitty / Disco /
    Glitch makeovers so the clean surface shows. **Planets lose all their stripes** (and bands,
    spots, storms, cracks and every other pattern): the planet shader's `uClean` blend replaces the
    patterned surface with a smooth polished two-tone surface in the planet's own palette colours
    plus a clean gloss (uniform applied in `scene.js` from `planet.clean`, reset to 0 for debris,
    watermelons and basketballs). **Spaceships lose all the rust** (and grime, paint chips,
    scratches, speckles and seam dirt): the ship hull shader's `uClean` blend substitutes spotless
    fresh paint with crisp subtle panel seams and a glossy specular/fresnel finish (engine glow
    blocks stay self-lit). Clean water splash bursts spawn at each hit (`POWER_SPRAY_SPLASH_COLOR`);
    spraying an already spotless object keeps `clean = 1` and stays harmless. Every tick plays the
    synthesized `AudioFx.powerSpray()` high-pressure hiss + pump throb. 100 ammo = 100 spray ticks,
    then reverts to the blaster. Crystal colour pressure-wash blue, voice line "Power spray!".
  - **Homing Missiles** (4 missiles) — slow launch, then accelerates (up to 11.5 m/s, turning up to
    20 rad/s) onto the aimed **planet OR spaceship**; if its target disappears it re-acquires the
    nearest planet/spaceship. Instead of flying straight in, each missile swings onto a **tilted
    orbit around its target and spirals in** — one to two round, slightly helical loops (random
    handedness, orbit-plane tilt and bob) while it brakes to a readable ~4.5 m/s orbit speed — before
    diving in for the hit. Deals 3 damage to planets (one-hit kill) and destroys spaceships (+150,
    blocky debris, 1.2× blast power). Bursts harmlessly if it hits a wall or times out. Each launch
    plays a **pre-calculated realistic rocket launch** sound. It leaves a **dense, near-opaque grey
    smoke trail (3× the original opacity, 50% smaller puffs, now dropped twice as densely — twice as many
    smoke sprites) from launch to impact** that lingers and fades after detonation and visibly curls
    around the target.
  - **Triple Missile** (3 volleys, 3 missiles each) — the **exact same homing missile code and behaviour**
    as Homing Missiles (same 4.2 m/s launch → 11.5 m/s, 9.5 m/s² acceleration, ≤ 20 rad/s turning,
    tilted orbit + helical spiral-in, 3 damage to planets / one-hit ship kill +150, doubled-density
    smoke trail and the pre-calculated rocket launch sound), except **each trigger pull launches THREE
    homing missiles** arranged in a **circle formation** in the plane perpendicular to the aim
    direction: they sit on a circle around the launcher muzzle with **15 cm between adjacent
    missiles** (`TRIPLE_MISSILE_SPACING = 0.15`, an equilateral triangle whose radius is
    `TRIPLE_MISSILE_RADIUS = 0.15 / √3 ≈ 8.66 cm`); offsets are built from the `basisFromDir` right /
    up vectors (the up vector is normalised so the spacing is exact for any aim direction). Every
    missile gets its **own launcher smoke** (2 puffs per tube), shares the homing target picked by
    `pickHomingTarget` and flies its own homing path; one launch sound per volley. 3 volleys per
    crystal (ammo 3, 0.7 s cooldown); crystal colour rocket coral, voice line "Triple missiles!".
  - **Flamethrower** (100 fuel ticks, ~5.5 s stream) — rapid short-range fire jet (one tick every
    0.055 s) spraying two **flame blob** projectiles per tick in a 0.15 rad cone; the blobs slow down
    with drag and rise with buoyancy (effective reach ≈ 2.3–2.6 m), are drawn as **animated flame
    sprites** (no tracer beams) and **set planets and spaceships on fire** instead of dealing HP
    damage. Burning targets keep moving for **`FLAME_BURN_TIME = 2` seconds** wrapped in looping
    **animated fire sprites** (flame tongues licking around the planet sphere / ship hull, trailing
    behind flying ships), then **explode 2 s later** with the full destruction payload (Voronoi /
    blocky debris, fireball, score + explosion sound). Re-igniting an already burning target does not
    reset its countdown; other weapons can still destroy it early. Firing plays a synthesized
    flame-jet roar (band-passed noise + low-pressure wobble); the powerup crystal is deep flame
    red-orange.
  - **Banana** (3 bananas) — a research-informed procedural banana model (`buildBanana()`):
    an asymmetric crescent swept along a cubic Bezier centreline (fatter belly, slightly flatter
    cross-section, stem side curling higher than the blossom side), with the **five rounded
    longitudinal ridges** (peel facets) of a real banana visible as gentle pentagonal scalloping,
    a short **pale-green curved stem pedicel** at the +X end and a compact **dry dark-brown
    blossom nub** at the opposite end (4,680 vertices / 1,560 triangles, drawn in three tinted
    parts: yellow waxy peel, green stem, brown tip). It is **thrown at 1.5 m/s** (50% of the previous 3 m/s) **in a spinning/tumbling motion** (18 rad/s, increasing per bounce). It is a
    **one-hit kill** against any planet (full 3 damage even at 3 HP, 1.25× debris/blast power) or
    spaceship (+150, 1.25× blocky debris). On every hit it makes a cartoon spring **"boing"** sound
    (+ golden sparkle burst), **bounces off the target and aims directly at the next planet or
    spaceship it has not hit yet** (nearest unvisited target, re-aimed every frame so moving ships
    are tracked and re-acquired if the target vanishes mid-flight). **After the 3rd bounce the banana
    is deleted** (so one banana can destroy up to three targets; with no targets left after a bounce
    it spins off harmlessly and expires). Firing plays a synthesized "fwip" whoosh; the crystal is
    bright banana yellow.
  - **Comet** (3 shots) — launches a streaking comet projectile built from the **same visual model as
    the ambient scenery comets** (icy-blue `COMET_COLORS[0]` glowing head halo + white-hot nucleus,
    additive glow-ribbon tail from the shared comet `trail` history, and twinkling sparkles shed
    along the tail). It flies straight at 2.125 m/s (25% of the previous 8.5 m/s; 4.5 s lifetime, collision radius 0.16 m) and is a
    **one-shot kill**: the first planet (full 3 damage, 1.35× debris/blast power) or spaceship (+150,
    1.35× blocky debris) it touches is destroyed immediately and the comet is consumed with an icy
    sparkle burst. You carry **3 ammo** per crystal; throwing plays a synthesized icy shimmer
    whoosh + glassy chimes; the crystal is icy blue.
  - **Watermelon** (3 watermelons) — a big spinning melon **twice the size of the banana** (radius
    0.26 m = 2 × banana's 0.13 m, collision + visual) drawn with a dedicated planet-shader look:
    **green rind with jagged dark-green natural watermelon stripes** outside. It is a **one-shot
    kill** against any planet (full 3 damage, 1.3× debris/blast power) or spaceship (+150, 1.3×
    blocky debris), and **bursts on impact with the same Voronoi physics as planets** — the melon
    shatters via `DebrisSystem.shatter` into rigid-body Voronoi chunks whose outer facets keep the
    green stripey rind while their ripped-open **inside faces are juicy red flesh with dark seeds**
    (`interiorColor()` `uPattern == 14` branch), complete with gravity, floor/room bounces, chunk
    collisions and fade-out (it also splats on the floor if thrown downward). Impact plays a
    **pre-calculated realistic watermelon bursting sound** (`watermelon-burst.wav`: rind crack,
    hollow thunk, wet flesh burst, pulp gurgle, rain of juice droplets) plus red/green juice particle
    bursts. **3 ammo** per crystal, crystal colour crimson flesh red.
  - **Sticky Bomb** (3 bombs) — a compact violet bomb thrown at 9 m/s that **sticks to the first
    planet or spaceship it touches**. Once attached it rides along with its target and **counts down
    3 seconds** (`STICKY_FUSE_TIME = 3.0`; the 3D bomb and its halo blink faster and hotter as the
    fuse burns down) before detonating. **Sticky-bomb triggered explosions are twice as large as
    normal**: 2× fireball size (`2 × (0.85 + radius × 1.4)` for planets, `2 × SHIP_FIREBALL_SIZE`
    for spaceships), 2× particle-explosion scale and 2× debris blast power. Each blast sprays
    glowing hot **fragments**: two fragments are aimed at every remaining planet/spaceship within
    `STICKY_CHAIN_RADIUS = 2.5 m`; they **collide with those objects and explode them too** with the
    same 2× explosion (which launches its own fragments, chaining through nearby objects — objects
    farther than 2.5 m from every blast are unaffected), plus a radial spray of 7 glowing shrapnel
    fragments. If the target is destroyed before the fuse ends, the stuck bomb is removed harmlessly.
    **3 ammo** per crystal, crystal colour plasma violet.
  - **Basketball** (3 basketballs) — a **harmless** bouncy basketball (pebbled orange leather with
    black curved seams, rendered with a dedicated planet-shader branch, pattern 15 / pseudo type
    101; radius 0.16 m, thrown at 7.5 m/s under 6 m/s² gravity, 12 s lifetime, rolling/tumbling as
    it flies). It **never destroys, damages or scores anything** — instead it bounces off
    planets/spaceships/floor/walls (restitution 0.82 / 0.72 / 0.7) and **knocks planets away**
    (planet impulse `0.6 × impact speed` along the shot direction + a small upward pop). Knocked
    planets are simulated with gravity: they fly, **fall and bounce off the real floor**
    (`floorY + radius`, restitution 0.55, dust puff on hard landings), bounce off the room
    walls/ceiling and **bounce off each other** (planet-planet elastic-ish collisions, restitution
    0.7), settling to rest on the floor; untouched planets stay floating exactly where they were.
    Every ball bounce (planet / ship / floor / wall) plays a synthesized rubbery **"bomp"** sound.
  - **Airbrush** (80 spray ticks) — a **harmless purple paint spray** (colour `AIRBRUSH_PAINT_COLOR`
    `[0.72, 0.16, 0.98]`, distinct from every other weapon). Each tick (0.06 s cooldown) atomises 3
    purple paint droplets in a 0.12 rad cone at 9 m/s with drag; droplets are drawn as purple mist
    particles (no tracer beams) and also puff fine spray from the nozzle. A droplet that hits **any
    planet or spaceship paints it purple**: it raises that target's `paint` coverage (0..1, clamped,
    `AIRBRUSH_PAINT_PER_HIT = 0.12` per droplet) and splashes a purple burst. It **never destroys,
    damages or scores anything** — planet/ship HP, score, debris and explosion counts are untouched no
    matter how long you spray. Paint coverage is rendered directly in the planet shaders (shared
    `uPaint` overlay, blotchy glossy purple that spreads over the surface as coverage rises) and the
    ship hull shader (paints the hull, leaves emissive engines unpainted). Firing plays a synthesized
    airy spray hiss; the crystal is purple.
  - **Imploder** (1 burst) — fires a _gravity-well implosion_. Over **2.4 s**
    (`IMPLODER_IMPLODE_TIME`) **every planet, spaceship, powerup crystal and star is sucked spherically into the
    player**: planets, spaceships and **powerup crystals** spiral inward along individual curved suction paths (rotating
    around a random tangent perpendicular to their radial, radius shrinking as `1 - t²`, scaling down
    to a tiny speck; captured crystals freeze their lifetime and bobbing) while all stars in the star field are pulled in by the star/glow vertex shaders
    **straight along their own radial lines toward the player** (spherical convergence with no
    spinning/swirling — each star keeps its exact direction and simply shrinks radially into the
    imploder origin). A translucent indigo
    suction shell contracts around the player and the world's spawns are held. At **t = 2.4 s**
    everything **explodes outwards**: every captured planet/spaceship is destroyed at the player's
    position and bursts outward along its original radial direction with strong debris/fireball
    power (normal score + blocky/Voronoi debris + fireballs); every captured **powerup crystal**
    bursts outward too — removed from the field in a coloured particle burst + small explosion
    sprite in the crystal's own colour (no score, no weapon change, no pickup announcement), and
    powerup/planet/ship spawning is held during the sequence; the old stars are blasted outward from
    the player to 2.6× their original radius and fade away, and a bright violet shockwave shell
    expands through the room over **1.2 s** (`IMPLODER_EXPLODE_TIME`). When the blast finishes,
    the app generates a **fresh default star field** (same organic 30–60 cm spacing generator and room
    bounds as normal) which **fades in smoothly** over **1.6 s** (`IMPLODER_STAR_FADE_TIME`);
    planet respawns resume right after the sequence. Firing plays a synthesized 2.4 s reverse-swell
    vacuum that cuts into a low outward blast boom, and the crystal is event-horizon indigo.
  - **Mushroom** (3 mushrooms) — a **red toadstool with white spots** (procedural cream stem + domed
    red cap with crisp white spots + ridged pale gills, shaded by the dedicated `MUSHROOM_VS/FS`
    shader). Thrown at 7 m/s with gentle gravity, tumbling spin and a soft synthesized "fwoop";
    **3 ammo** per crystal, toadstool-red crystal. When it hits a **planet** it sticks to the surface
    at the impact point (squishy "pop" + red/white spore bursts) and a **colony of mushrooms grows
    all around the planet, spreading outward from the original mushroom**: the original pops up
    immediately at the hit normal and `MUSHROOM_COLONY_COUNT = 28` mushrooms follow along a
    golden-angle spiral over `MUSHROOM_SPREAD_TIME = 2.6` s, spawning in outward waves (delay grows
    with angular distance θ from 0 to π, so nearer mushrooms appear first and the colony covers the
    whole sphere — front, back, top, bottom and both sides). Each sprout pops in with an ease-out-back
    scale over `MUSHROOM_GROW_TIME = 0.5` s and is **anchored in the planet's local object space**:
    `plantMushroom` converts the world-space impact normal through the inverse of the planet's
    current orientation (`planetOrientationMatrix`: tilt, continuous spin, Glitch turns, Dance rock,
    Spin extra spin + squash), and `mushroomOnPlanetMatrix` composes each local anchor + tangent
    basis with the planet's model transform. Mushrooms are therefore glued to the surface and
    **spin with the planet** as it spins, tilts, gets glitched, dances, bobs and scales (including
    during Imploder/Rift shrink and Mister Freeze). Up to
    `MUSHROOM_MAX_COLONIES = 3` hits are tracked per planet and `MUSHROOM_MAX_PER_PLANET = 64`
    mushrooms are drawn per planet. The mushroom is **harmless** (planet HP/score/debris/explosions
    untouched); hitting a spaceship, the floor or timing out just splats harmlessly in a red/white
    puff.
  - **Lightning** (1 strike) — fires a **chain-lightning bolt**: an **animated jagged electricity bolt**
    extends from the player to the aimed **planet or spaceship** over `LIGHTNING_EXTEND_TIME = 0.22` s
    (growing tip, crackling ~18 Hz, white-hot core + electric blue/violet additive ribbon rendered by
    `LIGHTNING_VS/FS`). When the bolt reaches its target, the target is **electrified** (electric
    flash + spore-like blue/white bursts + crackling halo pulsing around it) and starts a
    **`LIGHTNING_FUSE_TIME = 5.0` s fuse**. Immediately the struck target **extends its own
    lightning bolt to its nearest not-yet-electrified planet**; when that bolt arrives, that planet
    does the same, and so on until a linear nearest-neighbour chain has linked **every planet** in
    play (an initial spaceship target also arcs to its nearest planet, then planets continue the
    chain). Bolts follow moving targets while extending and stay crackling between linked targets.
    **After 5 seconds each electrified planet explodes** in normal Voronoi debris/fireball/score
    (+100 each; an electrified initial spaceship explodes too, +150 blocky debris) with an extra
    electric blue/white burst; planets explode in strike order ~0.22 s apart, and bolts attached to
    an exploded target are removed. Single burst reverts to the blaster; firing plays a synthesized
    electric zap, each strike a crackle, and the crystal is electric white-blue. Firing into empty
    space fizzles harmlessly.
  - **Fart** (13 trigger pulls) — a **joke non-weapon** that is completely harmless: every trigger
    press plays one of **5 pre-generated royalty-free fart sounds** at random (`audio/sfx/fart1.wav` …
    `fart5.wav`, five distinct 24-bit PCM WAV recordings — mixed mono/stereo at 24/44.1/48 kHz,
    0.65–1.88 s — played through `AudioFx.fart()` with random pitch 0.90–1.12× and gain jitter) and
    puffs **14 green gas cloud particles right in front of the player** (`FART_CLOUD_COLOR`
    toxic green, spawned around a point ~0.55 m ahead along the aim ray and slightly below it,
    radius ~0.17 m). The clouds **slowly rise and fade out**: each puff starts with upward velocity
    0.14–0.32 m/s, has a negative gravity of −0.16 m/s² (`FART_CLOUD_RISE`), gentle drag 0.35,
    lifetime 1.5–2.4 s and soft size 0.085–0.185 m; the particle renderer fades alpha
    `a × life/maxLife` and shrinks them slightly as they die. It deals **no damage, knockback,
    score or target interaction** (even when aimed directly at planets/spaceships/stars) and simply
    runs out to the blaster after 13 farts. Crystal colour toxic green, voice line "Fart!".
  - **Beer Bottle** (3 bottles) — a procedurally modelled **amber-brown glass beer bottle** with a
    golden crown cap and a **cream paper label printed "Beer"** (procedural 256×128 pixel texture with
    dark-maroon bold `Beer` lettering, gold pinstripe frame and decorative diamonds; wrapped twice
    around the bottle so it reads on both sides; shaded by `BOTTLE_VS/FS` with glossy glass
    fresnel/specular highlights and the golden cap). Thrown at 7 m/s with gentle gravity (6 m/s²),
    tumbling spin and a synthesized glass-clink/whoosh. When the bottle **collides with a planet, a
    spaceship or the real room floor** it **shatters**: **18 glass shards** (`BEER_SHARD_COUNT`,
    irregular tetrahedral slivers in amber glass + torn cream label colours) explode radially outward
    with tumbling spin, fall under gravity (7.5 m/s²) and bounce on the real floor (restitution 0.35)
    before fading; at the same time **38 golden beer liquid droplets** (`BEER_LIQUID_COUNT`) and
    **12 pale foam particles** (`BEER_FOAM_COUNT`) explode outwards with gravity/drag plus a golden
    splash burst. A planet hit deals **1 damage** (`BEER_DAMAGE`, so 3 HP → 2 HP and survives one
    bottle), a spaceship hit destroys it (+150, blocky hull debris), and a floor hit is harmless;
    shattering plays a synthesized glass smash + ringing shards + wet splash + impact thud. Crystal
    colour amber-brown, 3 ammo per crystal, voice line "Beer bottle!".
  - **Protein Bar** (1 bar) — **not really a weapon: the player eats it**. Pressing the trigger
    holds a procedurally modelled chocolate protein bar (`buildProteinBar()`, a closed box slab) in
    first-person view (world-space model matrix built from the camera basis in `scene.js`, rising
    from below the view into the lower-right and tilting up to the right). The bar is shaded by
    `PROTEIN_VS/FS`: crumbly milk-chocolate coating with molded ridges, and `uBites` (0 → 3) carves
    up to **three spherical bite marks** (`BITES[3]` at the left / middle / right of the top-front
    edge) out of the mesh with `discard`, exposing a pale protein core on the bite walls and rims.
    The three bites appear at **0.3 s, 0.7 s and 1.1 s** (`PROTEIN_BAR_BITE_TIMES`), each with a
    small bar jolt (`proteinBarKick`), a synthesized crunchy `AudioFx.proteinChomp(1..3)` and
    **6 crumb particles** per bite (4 chocolate + 2 pale core, gravity 5.5). Once the third bite has
    been shown (`PROTEIN_BAR_EAT_TIME = 1.55 s`) the bar disappears and the **whole display fades
    into a blue filter** (`BLUEFILTER_VS/FS` full-screen premultiplied blue wash drawn over
    everything; `PROTEIN_BLUE_COLOR = [0.12, 0.34, 1.0]`, peak alpha 0.62): smooth **fade-in 0.7 s
    → full strength for 10.0 s → fade-out 1.4 s** (`proteinBlueIntensity`,
    `PROTEIN_BLUE_TOTAL = 12.1 s`), with a soft synthesized whoosh (`proteinChomp(4)`). The effect
    works in desktop and WebXR (the overlay tints the passthrough framebuffer with premultiplied
    alpha), is restarted by eating another bar, is cleared on reset, lasts 13.65 s in total and is
    **completely harmless** — no projectile, damage, knockback, score or target interaction. Crystal
    colour chocolate-brown, 1 bar per crystal (`ammo: 1`, so one trigger pull), voice line
    "Protein bar!".
  - **Cupid** (1 arrow, 1 ammo) — fires a **traditional wooden arrow** (`buildCupidArrow()` +
    `ARROW_VS/FS`): wooden shaft, rose ribbon grip, golden socket, steel broadhead, ivory nock
    and three swept feather fletchings (white leading half, rose trailing half), flying at 14 m/s
    with gentle gravity (2.2 m/s²), radius 0.11 m, a slow roll and a 4 s lifetime. When the arrow
    **hits a planet**, that planet **falls in love with its nearest neighbour** (`nearestPlanet`
    — the nearest other planet by centre distance): a puff of hearts appears at the impact point
    plus **12 hearts over each planet**, a sparkling harp-like `AudioFx.cupidLove()` flourish
    plays, and the struck planet **drifts slowly toward its partner at 0.2 m/s**
    (`CUPID_MOVE_SPEED`), heading straight in until the two surfaces are **almost touching** —
    separated by only `CUPID_LOVE_GAP = 0.012 m` (centre distance = sum of radii + gap, so they
    never overlap). While the pair exists, glossy **love hearts** (procedural heart-SDF billboards
    in `HEART_VS/FS`, four rose/pink shades, soft pink glow, popping in, fluttering, rising and
    fading over 1.2–2.1 s) **spawn continuously over both planets**
    (`CUPID_HEART_INTERVAL_MIN/MAX`), with an extra 8-heart burst over each when they finally
    meet. Love overrides knockback drift (the planet's velocity is zeroed each frame); if the
    partner is destroyed, love ends and the remaining hearts fade away. The arrow is **completely
    harmless**: no damage to planets or ships, no score, no knockback; hitting a spaceship, the
    real floor or expiring just leaves a small heart puff (`CUPID_SPLAT_HEARTS`), and a planet
    with no other planet nearby only gets a few lonely hearts. Crystal colour rose-pink, **1 ammo**
    (one love arrow per crystal — reverts to the blaster immediately), voice line "Cupid!".
  - **Boomerang** (3 boomerangs) — a procedurally modelled **painted wooden returning
    boomerang** (`buildBoomerang()` + `BOOMERANG_VS/FS`): a 3D V-shaped boomerang with a
    rounded elbow and two swept, tapered, airfoil-section arms (~1.14 wide × 0.59 deep × 0.11
    thick), painted with turquoise elbow/tips, streaky ochre wood grain, cream pinstripes, a
    warm red-orange band and rows of cream dots, under glossy varnish highlights. Thrown at
    0.8 s cadence it **spins fast at 16 rad/s** and **flies a real returning-boomerang loop**
    (`boomerangOffset`, `BOOMERANG_FLIGHT_TIME = 2.2 s`, `BOOMERANG_RANGE = 2.4 m`,
    `BOOMERANG_CURVE_RATIO = 0.55`, `BOOMERANG_HOP = 0.06 m`): it heads out along the aim
    direction while curving to the **right** (max ~1.32 m lateral at quarter-loop), reaches the
    far point (2.4 m forward at half-loop), turns back around the **left** side of the loop and
    **returns to the thrower, where it is caught** with a sparkle burst and a wooden "tok" +
    chime (`AudioFx.boomerangCatch()`). In flight it banks into the turn and its V-shaped
    planform flashes past as it spins (`boomerangModelMatrix`). It **strikes targets on both
    the outbound and return legs** with swept collisions — each planet/spaceship at most once
    per throw — dealing **1 damage** to planets (`BOOMERANG_DAMAGE`) and destroying spaceships
    (+150, blocky debris); it keeps looping even after hitting or destroying targets. Hitting the
    real floor ends the flight with a clatter; reset clears boomerangs. Crystal colour turquoise,
    3 ammo per crystal, voice line "Boomerang!". Synthesized whirring throw whoosh
    (`AudioFx.boomerang()`).
  - **Flood** (1 flood) — **not really a weapon**: a harmless room-scale weather event.
    The bottom half of the room fills with **animated 3D ocean water** — a room-sized wave grid
    (`buildWaterSurface`, 96×104 quads, 7.2 × 7.9 m) displaced in `WATER_VS` by three travelling
    sine wave trains (`waveHeight`, amplitudes 5.2 / 3.4 / 2.0 cm, analytic-style wave normals) and
    shaded in `WATER_FS` with a **semi-transparent, glossy ocean look**: deep navy troughs blending
    to cyan-teal crests, sky fresnel reflection, bright sun specular + sparkle glints, and drifting
    white foam on the crests (premultiplied alpha, peak `FLOOD_PEAK_ALPHA = 0.7`). The water level is
    **relative to the real floor** (`floorY`): it starts below the floor (`FLOOD_START_DEPTH = -0.14 m`,
    clipped at floor level in the shader), eases up over **2.6 s** (`FLOOD_RISE_TIME`) to
    **1.35 m above the floor** (`FLOOD_DEPTH` = bottom half of a typical 2.7 m room), **holds for
    8.0 s** (`FLOOD_HOLD_TIME`), then **subsides back down into the floor over 3.0 s**
    (`FLOOD_FALL_TIME`) and disappears at **13.6 s** (`FLOOD_TOTAL`), fading alpha in over 0.6 s
    and out while subsiding. It plays a deep `AudioFx.flood()` water surge and is **completely
    harmless** — no damage, score, knockback or target interaction. Crystal colour deep ocean blue,
    1 flood per crystal, voice line "Flood!".
    **Swimming fish and dolphins** (`updateFloodFauna` / `createFloodCreature` /
    `swimFloodCreatures` + `buildFish` / `buildDolphin` + `FAUNA_VS/FS`): once the rising water
    is deep enough — `FISH_SPAWN_DEPTH = 0.3 m` and `DOLPHIN_SPAWN_DEPTH = 0.55 m` — small
    colourful fish (`FISH_COUNT = 18`, five tropical colours, spawned at 5/s) and dolphins
    (`DOLPHIN_COUNT = 4`, blue-grey, spawned at 1.2/s) appear **inside the water column, always
    strictly below the water surface**: no creature can spawn while the flood is subsiding or when
    the water is too shallow, and every creature's centre is clamped between the floor + min height
    and `level − clearance` (`FISH_CLEARANCE = 0.09 m`, `DOLPHIN_CLEARANCE = 0.2 m`). They swim
    in horizontal elliptical loops (radius 0.32–0.85 m fish / 0.55–1.0 m dolphins) at a fraction of
    the current water depth with gentle bobbing, pitch/roll sway, a tail-beat wiggle and a wet
    gloss; the translucent water surface is drawn after them so they look underwater. As the flood
    **subsides** the shrinking water column carries them down — they **sink with the water to the
    floor**, fade out over the last `FLOOD_FAUNA_FADE_DEPTH = 0.2 m` of water (`floodFaunaFade`)
    and **disappear towards the end** (dolphins around 12.4 s, fish around 12.8 s — both before the
    water clears at 13.6 s), removed once the water is no deeper than their clearance + floor
    margin.
  - **Snow** (1 snowfall) — **not really a weapon**: a harmless **20-second snowfall over the whole
    room** (`SNOW_DURATION = 20`). Triggering plays a soft `AudioFx.snow()` winter whisper + two
    chimes and starts with **52 prewarmed snowflakes** already drifting at every height in the room;
    new flakes are born across the whole room footprint (`WEATHER_ROOM_MIN_X/MAX_X = ±2.9 m`,
    `WEATHER_ROOM_MIN_Z/MAX_Z = -4.05..2.6 m`) at the top (`floorY + 2.95 m` + 0..0.35 m) at
    **54 flakes/s** (`SNOW_SPAWN_RATE`, capped at `SNOW_FLAKES_MAX = 460`). Flakes **fall slowly**
    at **0.32–0.62 m/s** (`SNOW_FALL_SPEED_MIN/MAX`) with gentle side-to-side flutter/sway, small
    rotation, 2.2–5.0 cm billboards in white/icy tints, and are removed when they reach the real
    floor (life 9–14 s). They are rendered as camera-facing billboards (`buildSnowQuads` +
    `SNOW_VS/FS`: soft bright core, glow and a small six-armed crystal sparkle, premultiplied
    alpha). Storm intensity eases in over 0.7 s, stays 1, and eases out over the final 1.3 s
    (`stormIntensity`); emission stops at 18.8 s so everything settles exactly at **20 s**, when
    `game.snow` becomes null and all snow disappears. Harmless (no damage/score/knockback); crystal
    colour frost white, 1 snowfall per crystal, voice line "Snow!".
  - **Rain** (1 shower) — **not really a weapon**: a harmless **20-second rain shower over the whole
    room** (`RAIN_DURATION = 20`), just like Snow. Triggering plays a two-layer `AudioFx.rain()`
    shower and starts with **70 prewarmed raindrops** already falling; new drops are born across the
    whole room footprint at the top (`floorY + 2.95 m` + 0..0.6 m) at **540 drops/s**
    (`RAIN_SPAWN_RATE`, capped at `RAIN_DROPS_MAX = 380`). Drops **fall fast** from the sky at
    **7.2–10.6 m/s** (`RAIN_SPEED_MIN/MAX`) with a slight diagonal wind slant (-0.9..-0.2 m/s in x),
    each a **0.28–0.58 m long, 7–13 mm wide rain streak** that expires on reaching the real floor
    (life 0.9–1.6 s). They are rendered as camera-facing ribbons (`buildRainQuads` +
    `RAIN_VS/FS`: bright head fading up the tail, soft edges across the streak, bluish-white tint,
    premultiplied alpha). Intensity eases in over 0.7 s, holds 1 and fades over the last 1.3 s;
    emission stops at 19.2 s so the shower ends exactly at **20 s**, when `game.rain` becomes null
    and all rain disappears. Harmless (no damage/score/knockback); Snow and Rain can even run at the
    same time; crystal colour slate storm blue, 1 shower per crystal, voice line "Rain!".
  - **Kitty** (1 makeover, 20 seconds) — **not really a weapon**: a harmless magical makeover.
    Firing it plays a cute synthesized "mew" + sparkle chimes (`AudioFx.kitty()`) and **turns
    every planet in play into a differently coloured mirror-metallic anime-cat-head planet**.
    Each planet gets its own vivid metallic car-paint colour from the 10-colour `KITTY_COLORS`
    palette (hot magenta, electric cyan, metallic violet, candy gold, emerald, coral red,
    sapphire, rose gold, lime chrome, pearl silver — `createKittyStyle` hands out sequential
    indices so all planets in play, max 5, always get different colours). The dedicated
    `KITTY_VS/FS` planet material samples the equirectangular studio environment map (`uEnvMap`)
    for soft + sharp clearcoat reflections, mixes tinted `uColor` basecoat with metallic flakes,
    sun specular and a pulsing fresnel rim, and wraps the sphere in an object-space pattern of
    **glossy anime cat heads** whose tiles repeat **3× less than the original 4 × 2 grid**
    (`KITTY_TILE_REDUCTION = 3`, `KITTY_TILES_X = 4.0 / 3.0`, `KITTY_TILES_Y = 2.0 / 3.0`,
    shader `vec2 g = cuv * vec2(4.0 / 3.0, 2.0 / 3.0)`), so **every cat head is 3× larger**:
    cream/pale-blue fur, dark ink outline, triangle ears with pink inner ears, a coloured
    forehead stripe, blush cheeks, big glossy anime eyes with coloured irises + pupils + two white
    sparkles, a pink nose, a little "w" mouth and whiskers — with every other cat mirrored/rotated
    and colour-varied. The cat faces spin and tilt with the planet's normal model matrix; ringed
    planets keep their rings, and hit flash / aim highlight still work. Kitty is **completely
    harmless** (no damage, score, knockback or projectiles). The makeover lasts
    `KITTY_DURATION = 20.0` s via `game.kitty = { age, duration }`: planets spawned during the
    20 s window also get their own kitty colour (`kittyActive`), firing again before then
    restarts the full 20 s timer with fresh palette colours, and at 20 s `updateKitty` removes
    every planet's `kitty` style (other makeovers such as Disco stay), clears `kittyActive` and
    `game.kitty` and resets `kittyNextColor = 0` so future planets spawn normal. Reset switches
    the makeover off immediately. Crystal colour bubblegum pink, 1 makeover per crystal, voice
    line "Kitty!".
  - **Roodooken** (3 fireballs) — a Street-Fighter-style energy fireball: a **white 20 cm core
    ball** (`ROODOUKEN_CORE_RADIUS = 0.10 m` diameter 0.20 m, opaque white-hot with a pale-blue
    rim and faint flowing energy veins) wrapped inside a larger **transparent electric-blue
    animated sphere** (`ROODOUKEN_AURA_RADIUS = 0.21 m`, `ROODOUKEN_VS/FS` aura branch): a
    flowing procedural plasma texture (`fbm` noise drifting with `uTime`), swirling electric arcs
    (`pow(abs(swirl), 7.0)`), rising energy streaks, cyan-white highlights, bright fresnel rim and
    pulsing alpha (clearer in the centre so the white ball shows through, denser at the rim; drawn
    premultiplied-alpha with depth writes off and a gentle breathing scale pulse, the two spheres
    spinning in opposite directions). It flies straight at **8.5 m/s** with no gravity
    (radius 0.18 m, 3 s lifetime), sheds electric-blue / white energy spark particles and plays a
    synthesized energy-surge launch sound (`AudioFx.roodooken()`). **When it hits a planet**, the
    planet is **shoved exactly 50 cm away from the player** (`ROODOUKEN_PUSH_DISTANCE = 0.5 m`)
    and takes `ROODOUKEN_DAMAGE = 1` damage: a fresh planet has 3 HP, so **three hits explode it**
    (`ROODOUKEN_HITS_TO_EXPLODE = 3` — exactly the 3 fireballs in one crystal). The push direction
    is radially outward from the player/throw origin to the planet, applied as a smooth snappy
    ease-out slide (`roodookenPushEase`, `ROODOUKEN_PUSH_TIME = 0.28 s`, cubic `1-(1-t)³`)
    queued in `planet.roodookenPushes` so simultaneous non-lethal hits stack and every shove
    moves exactly 50 cm (the lethal third hit explodes the planet instead of pushing it). Impact
    plays `AudioFx.roodookenHit()` (deep shove whomp + electric crackle) with electric-blue +
    white burst particles; non-lethal hits show damage cracks/flashes (`damagePlanet`), and the
    third hit destroys the planet with the usual explosion, Voronoi debris, +100 score and
    `AudioFx.explode()`. Hitting a spaceship, the real floor or expiring only leaves a harmless
    electric splash puff. Crystal colour electric blue, 3 fireballs per crystal, voice line
    "Roodooken!".
  - **Come Over Here** (3 spear-chains, 3 ammo) — a **Scorpion-style spear on a metal chain**. Firing it
    plays a synthesized chain-rattle + spear zip (`AudioFx.comeoverhere()`) and shoots a faceted
    steel spear head out from 22 cm in front of the player at **16 m/s** (grab radius 0.16 m, max
    chain reach `COMEOVERHERE_MAX_RANGE = 4.2 m`), trailing interlocking **metal chain links**
    (an oval-torus chain-link mesh with alternating 90° roll around the chain axis, drawn with
    the environment-mapped metallic material, plus a spiked steel spear head with side barbs at
    the tip). If the spear head hits a **planet or a spaceship** (swept collision, outbound or
    while retracting), it **locks on**: a heavy chain clank + latch sound plays
    (`AudioFx.comeoverhereGrab()`), the target is frozen (its velocities, Cupid love link and
    pending Roodooken pushes are cleared) and the chain **reels it smoothly toward the player**
    with a cubic ease-in-out over **0.7 s** (`COMEOVERHERE_PULL_TIME`) to a capture point 55 cm
    in front of the player, while the spear tip stays pinned to the grabbed surface and the chain
    visibly shortens. When it reaches the player the grabbed object **explodes**: a planet is
    destroyed at the player's feet (+100, Voronoi planet debris, fireball, explosion sound) and a
    spaceship explodes too (+150, blocky hull debris). A miss reaches 4.2 m and **retracts at
    22 m/s** with a little metallic tick; reset clears spear-chains. Crystal colour Scorpion
    yellow, **3 spear-chains (3 ammo) per crystal** (after the third the blaster returns), voice
    line "Come over here!".
  - **Wind** (1 wind storm) — **not really a weapon**: a harmless **20-second autumn wind storm**
    over the whole room. Firing it plays a soft gusty breeze + whistling tone (`AudioFx.wind()`)
    and picks **one random wind direction** (`windDirectionForAngle(random angle)`, a unit
    horizontal vector `(dx, dz)`) that **stays exactly the same for the entire 20 seconds**
    (`WIND_DURATION = 20`). **56 prewarmed autumn leaves** are already drifting through the room;
    new maple-like leaves are born across the whole room footprint at the top at **44 leaves/s**
    (`WIND_SPAWN_RATE`, capped at `WIND_LEAVES_MAX = 460`) in six warm **autumn colours**
    (`WIND_LEAF_COLORS`: orange, amber, crimson, maple brown, golden yellow, rust). Every leaf is
    **pushed slowly along the fixed wind direction** at `WIND_SPEED = 0.55 m/s` × 0.6–1.0 follow
    factor with gentle gusts (`cos`-free speed wave of ±12% along the same direction), a small
    zero-mean cross-wind flutter/sway (0.07–0.18 m/s), slow downward fall (0.16–0.34 m/s) and
    tumble rotation, vanishing when it lands on the real floor or drifts out of the room. Leaves
    are rendered as camera-facing billboards (`buildLeafQuads` + `LEAF_VS/FS`: five-lobed
    maple-like SDF silhouette, curved stem, darker radial veins, warm per-leaf colours,
    premultiplied alpha). The storm fades in over 0.8 s, holds, fades out over the final 1.4 s,
    stops emitting at 18.8 s so `game.wind` clears at exactly **20 s**, and is **completely
    harmless** (no damage/score/knockback). Crystal colour autumn-leaf orange, 1 wind storm per
    crystal, voice line "Wind!".
  - **Rift** (3 shots, 3 ammo) — fires a fast **20 m/s rift-bolt** (radius 0.14 m, up to 3.6 m) that
    **blows a hole in the fabric of space**. A jagged, vertically stretched **black-and-purple
    dimensional tear** opens in the room — visual direction researched from the purple dimensional
    rifts of *Ratchet & Clank: Rift Apart* — and hangs there for **3.15 s** (`RIFT_DURATION`:
    rips open in 0.35 s, holds 2.2 s, seals shut in 0.6 s). `RIFT_VS/FS` draws it on a
    camera-facing billboard quad as a pitch-black swirling void with dark violet nebula wisps and
    star glints, an electric violet → magenta → white-hot jagged rim, racing electric crackles, a
    thin side crack and a soft purple outer halo (`RIFT_SIZE = 1.24` — **twice as big** as the
    original 0.62, so the tear is ~2.2 m tall). **When the bolt hits a
    planet or spaceship it does not explode** — the tear opens just in front of the impact and
    **sucks the object into the hole**: over `RIFT_SUCK_TIME = 0.95 s` the target is pulled
    smoothly to the tear's centre while its **size animates to zero** (`riftSuckEase`,
    `planet.suckScale` / `ship.riftScale`, mirrored by `planetModel` and `shipModelMatrix`),
    then it is **deleted silently** — no fireball, no Voronoi shards or blocky hull debris, no
    explosion sound, no HP damage (capturing it still awards +100 for a planet / +150 for a
    spaceship and queues a replacement; a deep `AudioFx.riftSwallow()` sub-bass gulp plays, and
    the target cannot be targeted or damaged by other weapons while it is being swallowed; Cupid
    love, Roodooken pushes and velocities are cleared). A miss still tears space open where the
    bolt's range ends or on the real floor, harmless. Firing plays the synthesized detuned warp +
    fabric-rip whoosh (`AudioFx.rift()`); **one tear at a time** — a new Rift shot releases any
    half-sucked target (size restored), and reset clears the tear and bolts. Crystal colour deep
    rift-violet, **3 shots (3 ammo) per crystal** (after the third the blaster returns), voice
    line "Rift!".
  - **Spin** (3 vortex bolts, 3 ammo) — fires a fast **14 m/s mint-jade vortex bolt** (radius 0.18 m, range 3.8 m)
    that latches onto a planet or spaceship and wraps it in a **spinning vortex**
    (`SPIN_VS/FS`: a rotating spiral whirl with a hot core, ring glow and radial speed streaks,
    drawn on the shared camera-facing billboard quad; the flying bolt itself is a small spinning
    vortex). **The target is frozen in place and spins on its vertical axis faster and faster**
    (`spinRateAt`: angular speed ramps linearly from 4 rad/s to 64 rad/s over
    `SPIN_FLATTEN_TIME = 1.6 s`, total rotation 54.4 rad) while it **flattens into a disc** by
    squashing its vertical scale from 1 down to `SPIN_DISK_SCALE = 0.04` (`spinSquashAt`:
    ease-in quadratic, so it stays plump at first and rapidly flattens as the spin peaks; applied as
    a world-Y squash + world-Y extra spin in `planetModel`, and as a local-up rotation + vertical
    squash in `shipModelMatrix`; the aura billboard squashes along with it). When it is
    paper-thin it goes **"pop"** — a short synthesized bubble pop (`AudioFx.spinPop()`) and
    **just particles** (a 26-particle mint burst plus an 18-particle burst in the target's own
    primary colour) — then it is **deleted**, never exploding (no fireball, no Voronoi shards or
    blocky hull debris, no explosion sound, no HP damage; capturing it still awards +100 for a
    planet / +150 for a spaceship and queues a replacement). Cupid love, Roodooken pushes and
    velocities are cleared; while spinning it cannot be targeted, damaged or ignited by other
    weapons, and ships hold position. A miss fizzles out harmlessly at max range or on the real
    floor. Firing plays the synthesized accelerating whine + spinning whoosh (`AudioFx.spin()`);
    **one spin at a time** — a new Spin releases the old target with its shape and rotation
    restored (imploder / annihilator firing also drops the effect), and reset clears everything.
    Crystal colour bright mint-jade, **3 vortex bolts (3 ammo) per crystal** (after the third the
    blaster returns), voice line "Spin!".
  - **Dance** (1 dance party) — **not really a weapon**: a harmless **8-second party** that plays a little
    **synth drum & bass melody** and makes **every planet in the room bounce up and down to the beat**.
    Firing it starts a synthesized **174 BPM** drum & bass loop (`AudioFx.dance()`, scheduled ahead
    for the full `DANCE_DURATION = 8 s`): sine **kick** (150 → 42 Hz) on 1 and the "and" of 3,
    band-passed noise + triangle **snare** on 2 and 4, high-passed noise **hi-hats** on 8ths with
    open hats on the off-beats, a low-passed saw/square **sub-bass riff** (D2 D2 F2 C2 D2 D2 G2 E2,
    one note per beat) and an 8th-note square **lead melody** in D minor (D4 F4 A4 …). Every planet
    then dances: at `DANCE_BEAT = 60 / 174 ≈ 0.3448 s` per beat each planet hops on a **parabolic
    bounce** `danceHop(phase) = 4·p·(1 − p)` (0 on the beat, peak mid-beat) up to
    `DANCE_HOP_HEIGHT = 0.16 m` × its own amplitude (0.82–1.15 from `planet.danceAmp`) × the
    routine intensity (`danceIntensityAt`: fade in 0.6 s, hold, fade out over the last 1.2 s), plus a
    playful side-to-side **rock** `sin(2π·phase) × planet.danceTilt` (up to 0.16 rad). All planets
    hop in perfect sync ("to the beat"); newly spawned planets join in automatically and the dance
    stops on its own at 8 s. Purely visual — no damage, knockback, score or debris — rendered by
    adding `danceY` to the planet's height and `m4rotZ(danceRoll)` in `planetModel`. Crystal
    colour club-magenta, 1 dance party per crystal, voice line "Dance!".
  - **Ascension** (1 rapture) — **not really a weapon**: **light beams from the sky** hover over
    **every planet** in play, then lift each planet **straight upward** until it disappears
    **above the ceiling**. Firing it plays a rising heavenly shimmer (`AudioFx.ascension()`: an
    A-major open chord A3 C#4 E4 A4 C#5 gliding up 1.5× through an opening low-pass + airy
    band-passed sweep). The ceiling is `floorY + ASCENSION_CEILING_HEIGHT = 3.0 m` and planets
    vanish at `exitY = ceilingY + ASCENSION_EXIT_MARGIN = 3.45 m`. Every target is frozen
    (velocities, Cupid love and Roodooken pushes cleared, pending flames washed away) and marked
    `ascending`: the beams fade in over 0.35 s and **hover for `ASCENSION_HOVER_TIME = 0.9 s`**
    while the planet stays at its spot, then over `ASCENSION_RISE_TIME = 2.4 s` the planet follows
    a floaty smoothstep rise `ascensionPlanetY(age, startY, exitY)` (slow lift-off, steady glide,
    gentle settle) straight up (`ASCENSION_DURATION = 3.3 s` total). When it reaches `exitY` —
    above the ceiling — it disappears in a **burst of light particles** (24 pale lavender-white
    particles + flash) with a soft two-note chime (`AudioFx.ascensionGone()`, E6 → A6), is removed
    without ever exploding (no fireball, no Voronoi debris, no explosion sound, no HP damage), and
    still awards **+100** + a respawn slot per planet; planet spawns pause for the 3.3 s rapture.
    While ascending a planet cannot be targeted, damaged or ignited, and Spin/Rift bolts pass
    through it. Beams are drawn as one camera-facing vertical light pillar per planet
    (`buildAscensionQuads` + `ASCENSION_VS/FS`: white-hot core, wide lavender glow, drifting
    streaks, bright landing flare at the planet and soft drifting dust motes) stretching from the
    planet up to `ceilingY + ASCENSION_BEAM_TOP = +1.5 m` above the ceiling. A new Ascension
    releases the old targets where they are (imploder/annihilator firing also drops the effect);
    reset clears `game.ascension`. Crystal colour heavenly lavender-white, 1 rapture per crystal,
    voice line "Ascension!".
  - **Sakura** (1 cherry blossom tree) — **not really a weapon**: spawns a **big cherry blossom tree**
    on the real floor **2.3 m in front of the player** along the horizontal aim direction
    (`sakuraTreeSpot`, clamped to the room: x ±2.3 m, z −3.5..2.1 m; looking straight up/down falls
    back to straight ahead), with soft **pink petals slowly drifting down** from its crown. The
    procedural tree mesh (`buildSakuraTree` in `geometry.js`, built once at start-up, **~27.4k
    vertices / 9,144 triangles — double the original 13,608-vertex / 4,536-triangle face count**
    with more detail) is a gently curving 12-sided 6-segment flared brown trunk
    (`SAKURA_TRUNK_HEIGHT = 1.05 m`) splitting into six curved three-segment branches with **12
    secondary twigs**, carrying a fluffy crown of 17 high-resolution (18×11) pink blossom blobs
    plus **7 smaller detail blossom clusters** (14×9) (`SAKURA_CANOPY_RADIUS = 1.15 m`, crown top
    ~2.5 m, `SAKURA_TREE_HEIGHT = 2.3 m`), shaded by
    `SAKURA_VS/FS`: matte streaked bark vs. wrapped-light blossoms with fine lighter flecks, a
    pink rim lift and a gentle breeze sway of the blossom vertices. On firing, `AudioFx.sakura()`
    plays twinkling A-minor-pentatonic koto-like plucks (A4 C5 D5 E5 G5 A5 C6, triangle + octave
    sine) over a soft blossoming breeze swell. The tree grows in with an ease-out-back pop over
    `SAKURA_GROW_TIME = 1.4 s` (`sakuraGrowAt`), blooms for `SAKURA_DURATION = 20 s`, and fades
    out over the final `SAKURA_FADE_OUT = 2.0 s` (`sakuraAlphaAt`). **44 prewarmed petals** are
    already drifting when it appears and new petals are shed at 16/s from the crown (cap 220,
    emission stops at `SAKURA_EMIT_END = 18 s`); each petal is a rotated camera-facing billboard
    (`buildSakuraPetalQuads` + `SAKURA_PETAL_VS/FS`: notched cherry-petal silhouette, pale-to-pink
    gradient, radiating veins, central crease and soft gloss, four pastel pinks) that **falls slowly
    at 0.12–0.3 m/s** with a gentle sideways sway and tumble spin, fading as it settles onto the real
    floor. Completely **harmless** — no damage, knockback, score or debris; firing again replaces the
    tree, reset clears it. Crystal colour soft cherry-blossom pink, 1 tree per crystal, voice line
    "Sakura!".
  - **Disco** (1 disco party, 1 ammo) — **not really a weapon**: a harmless **20-second disco
    makeover**. Firing it turns **every planet into a spinning mirror-ball planet** (and every planet
    spawned during the party becomes one too), starts a looping **disco groove** and sends **six cones
    of coloured lights** sweeping through the room. The whole effect lasts
    `DISCO_DURATION = 20.0` s: the lights fade in over `DISCO_FADE_IN = 0.8` s, hold, then fade out
    over the final `DISCO_FADE_OUT = 1.0` s; at 20 s `game.disco` and `discoActive` clear, the
    makeover is removed from every planet (they return to normal, or to another makeover such as
    Kitty if one is also active), the cones vanish and no more music loops are triggered; firing
    again before then restarts the full 20 s timer with fresh planet styles. **Mirror-ball planets** (`DISCO_VS/FS`): the
    planet's object space is cut into staggered latitude rings of flat mirror tiles
    (`DISCO_TILE_ROWS = 11` × `DISCO_TILE_COLS = 20`, every other ring offset half a tile like a
    real mirror ball); each tile gets its centre direction on the sphere plus a small random facet
    tilt, the view ray is reflected about that flat facet normal (`reflect(-V, tileW)`) and sampled
    from the equirectangular **studio environment map** (`uEnvMap`, a sharp mirror sample + a soft
    glow sample — **fake environment-map reflections, never real scene reflections**), coloured
    spotlight glints run around the ball, bright tiles twinkle with white-hot star flares, tile
    bevels catch a prismatic rim and dark grout separates the facets; the planet's normal rotation,
    rings, hit flash and aim highlight keep working, and Disco takes precedence if a planet is also
    a Kitty planet. **Disco groove** (`AudioFx.disco()`): a 4-bar, 120 BPM, 8 s loop
    (`DISCO_BPM = 120`, `DISCO_LOOP_SECONDS = 8`, re-triggered by `updateDisco` at 8 s and 16 s; the
    final 16 s pass is limited to the remaining 4 s via `AudioFx.disco(seconds)` so the groove stops
    with the effect at 20 s) — stomping sine **kick on every beat** (four-on-the-floor, 150 → 48 Hz), **open
    hi-hats** on every off-beat + closed hat ticks, **handclaps** on 2 and 4, an octave-jumping
    saw/square **bassline** (A2 A2 F2 G2), staccato minor-7th **string stabs** (Am7 / Am7 / Fmaj7 /
    G7) on the off-beat eighths and a chirpy triangle + octave-sine **lead melody** in A minor.
    **Coloured light cones** (`buildDiscoBeams` + `discoBeamMatrix` + `DISCO_BEAM_VS/FS`): six
    spotlights (hot magenta, electric cyan, spotlight yellow, laser lime, tangerine, ultraviolet)
    whose apexes circle the play area 3.05 m above the real floor while each cone leans and sweeps
    (`DISCO_BEAM_TILT = 0.42` rad, `DISCO_BEAM_SWING`), length 3.1 m so their wide base lands just
    above the floor; each is the shared unit cone mesh (`buildLightCone`) drawn translucent with a
    soft volumetric core (brightest where the cone shell faces the viewer), a hot end at the lamp, a
    soft landing pool at the base and drifting streaks; lights fade in over 0.8 s and out over the
    final second. Completely **harmless** — no damage, knockback, score or debris; the party ends by
    itself after 20 s and reset clears it immediately. Crystal colour mirror-ball silver, **1 ammo**
    (one 20 s disco party per crystal, reverts to the blaster immediately), 2.0 s cooldown, voice
    line "Disco!".
  - **Glitch** (2 darts) — **not really a weapon**: fires a fast **22 m/s corrupted-data dart**
    (radius 0.14 m, range 5.5 m, drawn with `GLITCH_BOLT_VS/FS` as a flickering glitch-teal/white
    pixel bar with RGB-split ghosts, scanline jitter and pixel specks). When it hits a **planet**
    (ships are ignored — the dart passes straight through them) the planet **turns 90 degrees on a
    random axis (X, Y or Z)**: `applyGlitchHit` picks one of `GLITCH_AXES = ['x','y','z']` and a
    random sign and adds `±π/2` (`GLITCH_TURN_ANGLE`) to that axis' cumulative rotation
    (`planet.glitchRotX / glitchRotY / glitchRotZ`, applied after translation in `planetModel`),
    so repeated hits stack quarter-turns. Every hit also (re)starts a **glitching video filter**
    (`planet.glitch = { seed, age, hits, axis, sign, turn }`). Glitched planets are drawn with
    `GLITCH_VS/FS`: a procedural "broadcast" planet surface in the planet's own palette run
    through a corrupted-video filter — horizontal **tearing bands** (11 px rows with random shifts
    and sinusoidal slips), **RGB channel split**, flickering **corrupt pixel blocks** (cyan /
    magenta / lime), **scanlines**, a **rolling brightness bar** and **static noise**; the filter
    strength is `glitchIntensityAt(age)` = a persistent `GLITCH_BASE_INTENSITY = 0.7` plus an
    initial `GLITCH_BURST_INTENSITY = 0.5` spike that decays with `GLITCH_BURST_DECAY = 0.7 s`
    after each hit, so the planet keeps glitching until it is destroyed/reset. Only the hit planet
    is affected (no damage, HP loss, knockback, score or debris); Disco planets keep their Disco
    shader, Glitch beats Kitty if both are active, and the quarter-turn rotation applies whatever
    shader is drawing the planet; misses fizzle harmlessly at max range or on the floor. Firing
    plays a stuttering bit-crushed square-wave data burst (`AudioFx.glitch()`) and each hit a
    falling bit-crunch + static burst (`AudioFx.glitchHit()`). Crystal colour electric glitch
    teal, 2 darts per crystal, voice line "Glitch!".
  - **Mister Freeze** (3 freeze rays, 3 ammo) — fires an icy freeze ray at the aimed planet or
    spaceship (same nearest-hit planet/ship raycast as Lightning; a miss consumes one shot and
    fizzles harmlessly). On a hit the target's **animation is frozen in place**: planets stop
    spinning, bobbing, dancing, drifting (Cupid), sliding (Roodooken pushes), knocking back/bouncing
    and growing mushrooms; spaceships stop flying, banking, bobbing, aging their thruster trails and
    shedding exhaust sparks. An **icy beam grows from you to the target** over
    `FREEZE_BEAM_GROW_TIME = 0.35 s` (`freezeBeamGrowAt`, drawn with `FREEZE_BEAM_VS/FS` as a
    camera-facing additive white-cyan ribbon with racing crystal facets, frosted glow, sparkles and
    bright attachment flares). **Random icicles grow downward from the middle to the base of the
    frozen target**: `createFreezeIcicles(rng, radius, FREEZE_ICICLE_COUNT = 16)` places 16
    stratified random icicles on the lower hemisphere from the equator (t = 0, middle) to the bottom
    pole (t = 1, base) — random azimuth, mostly straight down with a slight outward lean, length
    0.55–1.05 × radius, width 0.075–0.125 × radius. Their start delays increase from middle
    (`freezeIcicleDelay(0)`) to base (`freezeIcicleDelay(1)`) and each eases out over
    `FREEZE_ICICLE_GROW_TIME = 0.32 s` (`freezeIcicleGrowAt`), so the middle icicles grow first and
    the base icicles last; every icicle is full length before the shatter. They are drawn with
    `buildIcicle()` + `ICE_VS/FS` and `freezeIcicleMatrix(ic, cx, cy, cz, radius)`, anchored at
    0.92 × radius from the target centre along the surface normal and pointing along the downward
    icicle direction scaled by `length · grow`. After `FREEZE_DURATION = 1.8 s` the target
    **explodes into ice shards**: `FREEZE_PLANET_SHARD_COUNT = 28` / `FREEZE_SHIP_SHARD_COUNT = 18`
    translucent faceted crystal splinters (`buildIceShard()` + `ICE_VS/FS`) burst outward, tumble,
    fall under gravity (`FREEZE_SHARD_GRAVITY = 3.6 m/s²`), bounce on the real floor and fade out
    (`FREEZE_SHARD_LIFE_MIN/MAX = 2.2/3.4 s`, `FREEZE_SHARD_BOUNCE = 0.38`); a frost particle burst
    plays, **no fireball sprite and no planet-chunk/hull debris** are spawned. Planet +100 /
    spaceship +150 with normal destroyed/pending-spawn bookkeeping. Crystal colour glacier frost,
    **3 rays (3 ammo) per crystal** (after the third the blaster returns), 1.6 s cooldown, launch sound
    `AudioFx.misterfreeze()` (glassy swept ray + crystalline partials + high-pass hiss), shatter
    sound `AudioFx.freezeShatter()` (ice crack + falling tinkle cascade + low thump), voice line
    "Mister Freeze!".
  - **Buzz Swarm** (1 swarm) — fires a **flock of 24 bees** (`BUZZ_BEE_COUNT = 24`) at the aimed
    planet or spaceship (same nearest-hit planet/ship raycast as Lightning; a miss consumes the
    crystal and fizzles harmlessly). The bees burst from around the muzzle
    (`BUZZ_SPAWN_SPREAD = 0.24 m`) and fly to the target over `BUZZ_FLY_TIME = 0.85 s` with
    smoothstep easing, individual wobble and orbit-shell endpoints; they track a moving spaceship
    all the way. On arrival (`updateBuzzSwarms`) they switch to **stinging**: the flock orbits the
    target on a shell just outside its surface (`buzzOrbitOffset`, radius × 1.03–1.24 +
    `BUZZ_ORBIT_CLEARANCE = 0.06 m`) with periodic fast inward lunge pulses. Every
    `BUZZ_STING_INTERVAL = 0.14 s` a sting lands: small lime particles flick off the surface and
    `AudioFx.buzzSting()` plays. While stung the target **turns lime green**:
    `target.lime = { age, intensity, seed }` ramps `buzzLimeIntensityAt(stingAge)` from 0 to 1 over
    `BUZZ_LIME_RAMP = 0.45 s`, and the renderer wraps the target in a pulsing lime-green
    fresnel/bubbling shell (`BUZZ_LIME_VS/FS`, slightly larger than the target) over the planet's
    normal/Disco/Glitch/Kitty material or the spaceship hull. After `BUZZ_STING_TIME = 1.7 s` of
    stinging (`BUZZ_STING_TOTAL = 2.55 s` total) the target **explodes**: lime-green particle bursts
    (`BUZZ_LIME_PALETTE`, `BUZZ_LIME_CORE`), normal planet Voronoi chunks / ship blocky hull debris
    and fireball explosion, +100 planet / +150 spaceship with normal destroyed/pending-spawn
    bookkeeping, and the swarm is removed. The flock is drawn as `BUZZ_BEE_COUNT` small procedural
    3D bees (`buildBee()`: fuzzy yellow/black striped body along +Z, four translucent fluttering
    wings, dark eyes; `BEE_VS/FS` flutters the wings in the vertex shader; `beeModelMatrix(bee)`
    orients each bee along its flight path with per-bee size 0.038–0.058 m). Crystal colour lime
    green, 1 swarm per crystal (reverts to the blaster immediately), 1.8 s cooldown, launch sound
    `AudioFx.buzz()` (three detuned band-passed sawtooth voices + wing-beat noise), voice line
    "Buzz Swarm!".
  - **Roboto** (1 robot) — **not really a gun**: enters the scene from the player's **left or right
    side** (random side each shot) as a **Gundam / Transformers-style humanoid mecha** (~1 m tall,
    `ROBOTO_SCALE = 0.45`). The entry point sits `ROBOTO_ENTRY_SIDE_MIN = 1.0` to
    `ROBOTO_ENTRY_SIDE_MAX = 1.3 m` to your left or right, `ROBOTO_ENTRY_FORWARD = 0.3 m` ahead of
    you and `ROBOTO_ENTRY_DROP = 0.22 m` below eye level (`robot.entrySide` ±1 and
    `robot.entrySideDistance`). The robot pops in there with an ease-out-back scale over
    `ROBOTO_SPAWN_TIME = 0.30 s`, then **rockets from that side to the targeted planet** over
    `ROBOTO_DASH_TIME = 0.40 s` (smoothstep dash to a standoff
    `ROBOTO_PUNCH_STANDOFF = 0.24 m` beyond the planet surface), **winds up its giant right arm**
    (`ROBOTO_ARM_WINDUP = -0.35`) during the dash, and throws a **punch at
    `ROBOTO_IMPACT_AGE = 0.82 s`**: the arm snaps forward to full extension
    (`ROBOTO_ARM_EXTEND = 0.36`, slid along local +Z by `uArm` in `ROBOTO_VS`), gold/blue impact
    bursts flash at the contact point, `AudioFx.robotoPunch()` plays, and the **planet explodes**
    with the normal destruction payload (Voronoi chunks + fireball, +100, normal
    destroyed/pending-spawn bookkeeping). **Roboto targets planets only** (the raycast ignores
    spaceships): if no planet is targeted — empty aim or only a spaceship on the ray — the shot is
    **wasted ammo** (the launch sound plays, the weapon reverts to the blaster, no robot spawns and
    the spaceship is untouched). The punch pose is held through `ROBOTO_PUNCH_END = 0.98 s`, then
    during `ROBOTO_RECOVER_TIME = 0.55 s` the mecha retracts its arm, **lifts off**
    (`ROBOTO_RECOVER_LIFT = 0.85 m`) and **fades out** (`robotoAlphaAt`) until
    `ROBOTO_TOTAL_TIME = 1.53 s`. If the planet was destroyed by something else mid-flight, the
    robot punches empty air harmlessly (no extra score or explosion). The
    procedural mecha (`buildRoboto()` + `ROBOTO_VS/FS`, attributes pos3 + normal3 + colour3 +
    part1) has glossy white/blue/red/yellow armour, big pauldrons, a yellow V-fin antenna, glowing
    cyan visor eyes and chest core, orange thruster exhaust (emissive part 2), a red shield on the
    left arm, wing binders and a huge right punching arm (part 1, thrust by `uArm`). Crystal colour
    mecha cobalt, 1 robot per crystal (reverts to the blaster immediately), 2.0 s cooldown,
    launch/transform sound `AudioFx.roboto()` (rising servo whine + power-up hum + thruster whoosh)
    and punch sound `AudioFx.robotoPunch()` (sub-bass boom + metallic clangs + crunch), voice line
    "Roboto!".
  - **Cube World** (1 makeover) — **not really a gun**: a world makeover that morphs planets into
    **cubes**, capped at **4 cubed planets** (`CUBE_WORLD_MAX_PLANETS = 4`). On firing, up to the
    first four planets currently in play each get a per-planet cube morph state
    `planet.cubeWorld = { age, delay, morph, seed }` and morph from a sphere into a **flat-shaded
    cube** over `CUBE_MORPH_TIME = 0.45 s` with smoothstep easing and a random start delay up to
    `CUBE_MORPH_STAGGER = 0.16 s`; existing cubed planets count toward the cap. Planets spawned
    afterwards start already cubed (`createCubeState(seed, 0, true)`) only until four planets have
    been cubed (`game.cubeWorldCubed`); **after 4 cube planets, new planets spawn as regular
    spheres again** (`cubeWorldActive` turns off, and firing Cube World again respects the cap when
    four cubed planets already exist). The morph happens in `PLANET_VS` via `uCubeMorph` (0 =
    sphere, 1 = cube): each unit-sphere vertex is projected onto a cube surface along its max-abs
    axis (`cubePos = spherePos / max(max(|x|,|y|,|z|), 1e-5) * 0.84`, half-extent
    `CUBE_HALF_EXTENT = 0.84`) while its normal blends to the flat face normal (`sign` of the
    dominant axis), and the sphere/cube positions + normals are mixed by `uCubeMorph`;
    `vObjPos` keeps the original sphere coordinate so the planet's own procedural surface
    shader/palette stays on every face. Cube World takes precedence over Disco, Glitch and Kitty
    (cubed planets skip those passes and are drawn in the normal planet pass; rings are hidden on
    cubed planets). Purely visual/harmless: 0 damage, 0 score, 0 debris. Crystal colour blocky
    tangerine, 1 makeover per crystal (reverts to the blaster immediately), 2.0 s cooldown,
    `AudioFx.cubeWorld()` (rising triangle morph whirr + two stepped square cube-lock blips +
    band-passed whoosh), voice line "Cube World!".
  - **Abundance** (1 shower) — **not really a gun**: a harmless **5-second golden coin shower**.
    Firing starts `game.abundance = { age, floorY, duration: ABUNDANCE_DURATION = 5.0, spawnRate:
    ABUNDANCE_SPAWN_RATE = 22, maxCoins: ABUNDANCE_MAX_COINS = 120, coins, acc, spawned, alpha,
    seed }`; for the first **5 seconds** coins spawn from above the room
    (`ABUNDANCE_SKY_HEIGHT = 3.0 m` + 0–0.45 m jitter, over `x ∈ [-2.4, 2.4]`, `z ∈ [-3.6, 2.2]`)
    at ~22/s, capped at 120. Each `createAbundanceCoin` gold coin (`ABUNDANCE_COIN_RADIUS = 0.065 m`,
    visual thickness fraction 0.22, sphere collider `ABUNDANCE_COIN_COLLIDER = 0.045 m`) starts with
    random tumbling spin and falls under `ABUNDANCE_GRAVITY = 4.2 m/s²` with air drag.
    `updateAbundance` runs up to 4 physics substeps per frame: coins **bounce off the real floor**
    (restitution 0.42; once settled they flatten to the nearest flat tilt and come to rest at
    `floorY + half thickness`), bounce off the room walls (0.35) and **bounce off planets** (sphere
    collision against the live planet centre with restitution 0.58 and a spin kick; cubes use a
    slightly larger 1.15× collision radius; harmless — no planet damage), and **collide with each
    other** (pairwise sphere collision with restitution 0.16 + half-overlap separation + friction)
    so the coins **pile up** instead of passing through each other. After the 5 s spawn window the
    shower lingers `ABUNDANCE_LINGER = 4.0 s` (`ABUNDANCE_TOTAL = 9.0 s`) while the pile settles,
    fades out over the final `ABUNDANCE_FADE_TIME = 1.0 s` (`abundanceAlphaAt`) and is then removed.
    Coins are drawn with `buildGoldCoin()` + `COIN_VS + COIN_FS`: metallic gold sampled from the studio
    environment map (`uEnvMap` = the same equirectangular showroom env map the crystals use;
    reflection vector `reflect(-V, Np)`, Fresnel, specular glint) with an **embossed 5-point star +
    raised rim and inner ring** relief computed in the coin's local face plane, per-coin `uSeed`
    emblem rotation and `uAlpha` fade. Crystal colour gold, 1 shower per crystal (reverts to the
    blaster immediately), 3.0 s cooldown, `AudioFx.abundance()` (six bright triangle coin-clink
    notes + band-passed coin-rain shimmer), voice line "Abundance!".
  - **Ooo the colors** (1 filter) — **not really a gun**: a harmless **10-second animated hue
    filter** over the whole view. Firing starts `game.oooColors = { age, hue, intensity, duration }`
    and immediately reverts to the blaster; `updateOooColors(dt)` advances `age`, computes
    `hue = oooColorsHueAt(age)` cycling continuously through every colour at
    `OOO_COLORS_HUE_RATE = 0.5` turns/s (one full rainbow per 2 s, five full colour cycles across
    the effect) and `intensity = oooColorsIntensityAt(age)`, which smoothly fades in over
    `OOO_COLORS_FADE_IN = 0.35 s`, holds at full strength and fades out over the final
    `OOO_COLORS_FADE_OUT = 0.65 s` so the filter lasts exactly `OOO_COLORS_DURATION = 10.0` s
    (`OOO_COLORS_TOTAL = 10.0`) before `game.oooColors` is cleared. The full-screen pass uses
    `OOOCOLORS_VS + OOOCOLORS_FS`: a `gl_VertexID` full-screen triangle, `uHue` / `uTime` drive a
    continuous `hsv2rgb` rainbow wash with a spatial spectrum across the screen, a slow sinusoidal
    hue ripple and drifting rainbow bands, `uIntensity` and `uMaxAlpha` (peak
    `OOO_COLORS_MAX_ALPHA = 0.48`) with a soft vignette, output premultiplied alpha so it tints both
    the opaque desktop view and the transparent AR passthrough framebuffer. Drawn in `renderView`
    after the world and before the asset loading gate finishes; firing again restarts the timer from age 0.
    Purely visual/harmless: 0 damage, 0 score, 0 debris. Crystal colour prism-orchid, 1 filter per
    crystal (reverts to the blaster immediately), 2.0 s cooldown, `AudioFx.oooColors()` (seven
    ascending bright triangle colour-wheel notes + rising band-passed shimmer), voice line
    "Ooo the colors!".
  - **Slow Motion** (1 field) — **not really a weapon**: a harmless **time-dilation field**. Firing it
    immediately reverts to the blaster and sets the global simulation variable **`game.timeScale`**
    to `SLOW_MOTION_SCALE = 0.1` — **time runs 10x slower** (`SLOW_MOTION_FACTOR = 10`) — for
    `SLOW_MOTION_DURATION = 20.0` seconds of **real time** (`game.slowMotion = { age, duration,
    timeScale }`). In `Game.update(realDt, ctx)`, `updateSlowMotion(realDt)` ages the timer in real
    seconds (so it expires after 20 real seconds and restores `timeScale = 1`) while **all
    simulation delta is `dt = realDt * this.timeScale`**: planets spin/bob 10x slower, ships,
    projectiles, particles/explosions/debris, every weapon effect and timer, spawning and shader
    animation (via the scaled `app.worldTime` render clock in `main.js`, which also scales
    `effects`, `explosions`, `smoke`, `comets` and `debris` updates) all crawl at one tenth speed.
    Firing again restarts the 20 s timer; reset restores `timeScale = 1`; the variable can also be
    set directly (e.g. `game.timeScale = 0.25`) to control simulation speed. Harmless: 0 damage,
    0 score, 0 debris. Crystal colour clockwork teal, 1 field per crystal (reverts to the blaster
    immediately), 2.0 s cooldown, `AudioFx.slowMotion()` (descending sawtooth + triangle tape-warp
    glides over a falling band-passed whoosh), voice line "Slow motion!".
  - **Annihilator** (1 burst) — one trigger pull **ripples spacetime at 5× slower speed**: a translucent
    3D wave blast expands from the player outwards over 9 seconds while every star rides an
    outward-travelling **sine wave**, bobbing smoothly up and down at full strength for **3 seconds**
    (0.3 → 3.3 s after firing, then easing out to rest by 9 s). Firing plays a **unique pre-calculated
    nuclear explosion sound** (shock-front crack, sub-bass pressure wave, closing blast roar, rolling
    stereo thunder and after-crackle — 4.6 s, only the Annihilator uses it). The burst instantly
    destroys **every planet and spaceship currently in play** with extra-power debris and a large
    fireball per planet, then reverts to the blaster.
    **Planets only spawn again after the spacetime wave has completely stopped moving** (the wave
    expires at 9 s; `ANNIHILATOR_SPAWN_PAUSE = WAVE_LIFE`) — no respawns while the stars are still
    rippling.
  - **Charlie** (1 bulldog) — **not really a gun**: spawns **Charlie**, a stocky **English bulldog**
    (`CHARLIE_SCALE = 0.45`, ≈ 50 cm tall and 60 cm long; `buildCharlie()` + `CHARLIE_VS/FS`:
    short fawn/brindle fur with a dark saddle, white chest bib and paws, big blocky head with
    cheeks/jowls, folded rose ears, protruding underbite lower jaw with teeth, lolling pink tongue,
    glossy black nose and amber eyes, a thick red collar with a gold tag, and a stubby docked tail)
    on the **real floor** `CHARLIE_SPAWN_DISTANCE = 1.25 m` in front of the player, facing the
    player (spawn point clamped inside the room). One crystal = one Charlie (`CHARLIE_AMMO = 1`,
    `CHARLIE_COOLDOWN = 2.0 s`, reverts to the blaster immediately) who stays for
    `CHARLIE_DURATION = 20.0 s` (fades in over `CHARLIE_FADE_IN = 0.25 s`, fades out over
    `CHARLIE_FADE_OUT = 1.2 s`, up to `CHARLIE_MAX_ACTIVE = 3` at once). Charlie **chases
    after the planets**: every frame he picks the nearest eligible planet and trots across the
    floor toward it at `CHARLIE_CHASE_SPEED = 0.48 m/s`, swinging round to face it at
    `CHARLIE_TURN_RATE = 7 rad/s` and stopping `CHARLIE_STOP_DISTANCE = 0.55 m` short so he can
    bark in its face (clamped inside the room). Once the planet is within
    `CHARLIE_BARK_RANGE = 2.6 m` he **barks at it**: the first bark comes after the
    `CHARLIE_FIRST_BARK = 0.3 s` timer, then every `CHARLIE_BARK_INTERVAL = 1.6 s`. On each bark
    his lower jaw, underbite teeth and tongue hinge open for `CHARLIE_BARK_PULSE = 0.36 s`
    (`uBark` in `CHARLIE_VS`), his stubby tail wags (`uWag`), five pale bark-breath puffs shoot
    from his mouth toward the planet (`emitCharlieBark(c, target)`), and `AudioFx.bark(2, 1)`
    plays; spawning plays `AudioFx.charlie()` (also a double woof; legacy fallbacks
    `audio.bark(2, 1)` then `audio.shoot()`). Every planet within
    `CHARLIE_SCARE_RADIUS = 3.2 m` hears the bark: it gets `planet.charlieFear = 1` (decaying
    linearly to 0 over `CHARLIE_FEAR_DURATION = 2.0 s` via `charlieFearAfter`), which drives
    `charlieShakeOffset` — the rendered planet **shakes out of fear**, trembling in x/y/z by up
    to `CHARLIE_SHAKE_POS = 0.035 m` and rolling by up to `CHARLIE_SHAKE_TILT = 0.18 rad` at
    ~9–11 Hz (applied in `scene.js` `planetModel`: `shake.x/y/z` on the translation and
    `danceRoll + shake.roll`). Nearby planets also **run away** horizontally from Charlie at
    `charlieFearSpeed(fear, dist)` = `(CHARLIE_SCARE_SPEED + (CHARLIE_FEAR_RUN_SPEED −
    CHARLIE_SCARE_SPEED) × fear) × charlieScareFactor(dist)`: `CHARLIE_SCARE_SPEED = 0.22 m/s`
    baseline drift rising to a panicked `CHARLIE_FEAR_RUN_SPEED = 0.62 m/s` at full fear, with
    `charlieScareFactor` falling off by `CHARLIE_SCARE_FALLOFF = 0.35` toward the radius edge
    (a planet directly above Charlie is pushed +X). Planets keep their height, are clamped inside
    the room bounds (`CHARLIE_ROOM_X` / `CHARLIE_ROOM_Z`), are flagged
    `planet.charlieScared = 1`, and stop running once Charlie leaves at 20 s; their fear quickly
    fades and their shaking stops. Completely **harmless**: no damage, score, debris or explosions;
    Charlie ignores spaceships and powerups. Barks and spawns play the pre-calculated **4.0-second** `charlie-bark.wav`
    (`BARK_GAIN = 0.85`, `pitch` as `playbackRate`, loaded by `AudioFx.loadBark()`; the synthesized
    bark remains as a fallback). Crystal colour bulldog fawn/brindle, voice line "Charlie!".
  - **Dumpling** (3 dumplings) — a **harmless bouncy dumpling gun**: each trigger pull throws a
    plump golden pleated dumpling projectile (3 per crystal, 0.5 s cooldown, `DUMPLING_AMMO = 3`,
    `DUMPLING_SPEED = 7.5 m/s`, `DUMPLING_RADIUS = 0.16 m`, `DUMPLING_GRAVITY = 6.0 m/s²`,
    `DUMPLING_LIFE = 12 s`) that **behaves exactly like the Basketball weapon** — same gravity,
    floor / planet / ship / wall bounces (`DUMPLING_FLOOR_RESTITUTION = 0.72`,
    `DUMPLING_TARGET_RESTITUTION = 0.82`, `DUMPLING_WALL_RESTITUTION = 0.7`), same planet knockback
    (`DUMPLING_PLANET_PUSH = 0.6 × impact speed`, `DUMPLING_PLANET_POP = 0.45 m/s` upward hop so
    planets fly, fall and bounce off the floor/walls/each other), same shared 8-ball bouncy
    projectile pool and expiry, and never any damage, score, debris or explosions. On every throw
    (in addition to firing the dumpling) it **turns every planet and spaceship into a dumpling** for
    `DUMPLING_DURATION = 20 s`: every planet in play gets `planet.dumpling = { seed }` and every
    spaceship gets `ship.dumpling = { seed }` (with a flour/steam burst at each), and planets and
    spaceships spawned during the makeover become dumplings too. Firing again refreshes the 20 s
    timer and restyles everything currently in play; when the timer ends all planets and ships
    return to normal (other makeovers underneath, such as Kitty or Disco, stay intact). The
    **Dumpling makeover beats every other look** (Dumpling > Cube World > Disco > Glitch > Kitty):
    planets are drawn with the procedural pleated dumpling mesh `buildDumpling()` and the planet's
    own model matrix (so they still spin, tilt, bob, dance and squash), and hide their rings and
    mushroom colonies while dumplings; spaceships are drawn as dumplings at their exact flight
    transform scaled to `boundR` (`dumplingShipModelMatrix`), so they stay fully hit-testable and
    destructible in the same spot; flying dumplings tumble with `dumplingModelMatrix`. The dumpling
    mesh is a plump soup-dumpling bun (18 × 40 grid, 4,320 vertices, ~1 unit radius, 1.72 units
    tall, flat base at y ≈ −0.68, pinched top knot at y ≈ 1.04, 13 spiral pleats) shaded by
    `DUMPLING_VS/FS`: pale steamed dough (`DUMPLING_DOUGH_COLOR`), golden toasted bottom
    (`DUMPLING_TOAST_COLOR`), dark pleat grooves, moist 44-power sheen, fresnel rim, flour dusting
    speckles, plus aim highlight and hit flash. Throwing plays the synthesized `AudioFx.dumpling()`
    doughy "fwoomp" (fallback `audio.shoot()`); bounces play `AudioFx.dumplingBounce(kind, impact)`
    (lower, rounder doughy "thwomp"; legacy fallback `audio.basketball(kind, impact)` then
    `audio.hit()`). Crystal colour golden dough, voice line "Dumpling!".
  - **Nuke** (1 mushroom cloud) — **one trigger pull detonates a full nuclear blast**. It reverts
    to the blaster immediately (`NUKE_AMMO = 1`, `NUKE_COOLDOWN = 3.0 s`) and raises a
    **nuclear mushroom cloud** at ground zero: the floor directly underneath the aimed planet or
    spaceship, otherwise `NUKE_FORWARD = 2.4 m` ahead along the aim (clamped inside the room).
    Every planet and spaceship within `NUKE_BLAST_RADIUS = 5.0 m` of ground zero is destroyed
    with oversized fireballs/debris (planet `fireballSize = 1.9`, `power = 1.8`,
    `explosionScale = 1.45`; ship `power = 1.8`, normal +100 planet / +150 ship score);
    targets beyond 5 m survive. Planet respawns hold for `NUKE_SPAWN_PAUSE = 4.0 s` while the
    cloud rises, up to `NUKE_MAX_ACTIVE = 3` clouds can coexist, and each cloud lives
    `NUKE_DURATION = 14.0 s` (`game.nukes` entries `{ id, x, y, z, age, duration, radius, seed,
    destroyed }`, aged by `updateNukes(dt)`; Slow Motion scales them with world time).
    The **mushroom-cloud animation** implements the physics/visual stages summarised from the web
    research below: **flash** (0–0.12 s blinding warm-white full-screen flash via `nukeFlashAt`,
    decaying over ~1 s, plus a 2.1 m detonation fireball, colour bursts, 26 radial floor dust/fire
    puffs and 18 rising embers) → **fireball** (0.12–1.2 s tiny white-hot incandescent ball grows
    and cools through white → yellow → orange → dark red over 5.5 s, `nukeHeatAt`; early
    blue-violet ionized-air glow `nukeIonAt` for ~2.9 s) → **rise** (1.2–4.5 s the fireball lifts
    like a hot-air balloon, `nukeCapHeightAt` 0.28 → 1.90 m; the cap flattens from a sphere into
    a toroidal vortex roll, `nukeCapSquashAt` 1.15 → 0.68; the billowing stem stretches up the
    middle and widens, `nukeStemWidthAt`; a ground-hugging base surge ring rolls outward over the
    floor, `nukeBaseRadiusAt`; and the short-lived white-blue **Wilson condensation ring**
    (`nukeCondensationAt`, peaking ~1.5 s, gone by 2.9 s) expands around the rising fireball) →
    **mushroom** (4.5–8.5 s the cap spreads laterally and stabilises at ~2.0 m, fire fades into
    dark charcoal-brown smoke with warm fireball underglow, white steam condensation and glowing
    ember cracks, `nukeSmokeAt` / `nukeSteamAt`) → **drift** (8.5–14 s the cloud disperses to
    paler dusty grey smoke, `nukeCloudAlphaAt`; cloud removed at 14 s). Four procedural meshes
    (`buildNukeCap()` thick torus R 0.62 / r 0.50 → outer radius 1.12; `buildNukeStem()` lathe
    y 0..1 with base radius 1.25, waist 0.47, flared top 1.05; `buildNukeBaseSurge()` torus R 0.74
    / r 0.34; `buildNukeCondensationRing()` thin torus R 1.0 / r 0.10; pos3 + normal3 + uv2) are
    drawn by `NUKE_VS/FS`: the vertex shader billows the cap with rolling noise + slow swirl,
    boils the stem upward with chimney sway and ripples the base surge; the fragment shader builds
    billowing density from two scrolling `nFbm` layers, a white-hot → yellow → orange → dark-red
    fire ramp, ash/dust/steam albedos, warm underglow and ember veins, plus a `uMode = 1`
    additive halo pass for the fireball glow and ionized air. `scene.js` draws stem → cap → base
    surge → Wilson ring → additive halos and the warm-white full-screen flash (`filterProg`).
    Firing plays the fully synthesized `AudioFx.nuke()` nuclear blast (flash crack, sub-bass
    105 → 26 Hz, triangle blast body 72 → 34 Hz, rolling low-passed thunder 880 → 95 Hz over
    3.4 s; **never** the Annihilator's pre-calculated nuclear sample; legacy stubs get
    `audio.shoot()` and `audio.explode()` when targets are hit). Crystal colour nuclear
    crimson, voice line "Nuke!".
  When a weapon runs out of ammo the default blaster returns. The active weapon and remaining ammo are
  shown in both the in-headset HUD and the desktop HUD.
- **Asset loading gate (no loading bar)** - SpaceBalls has no loading bar/ring overlay. The game does
  **not launch** - no planets, ships, powerups, comets or firing - until every asset has finished loading
  (all 171 pre-calculated audio WAVs fetched + decoded, procedural assets built); it then starts
  automatically. There are **no on-screen weapon-name billboards / callout banners** - weapon pickups
  and A-button cycling only play the weapon's voice line.
- **Ambient algorithmic music** — real-time generative soundtrack: slow-tempo (48 BPM) modal pads
  with 7.5–12.5 s overlapping chords, long slow attacks (2.2–3.6 s) and 3.6–5.6 s releases, detuned
  oscillator pairs through slowly LFO-swept low-pass filters, a soft sub-bass drone and sparse
  high chimes. It composes ahead on a look-ahead scheduler and **evolves continuously** — the mode
  (Aeolian / Dorian / Mixolydian / Lydian), key, scale-degree progression, voicings (smooth
  voice-leading), brightness, oscillator mix and chime density all drift over time. No audio files:
  every pad is synthesized live with Web Audio; routed through the 50 % master bus, follows the mute
  key (`M`), starts when gameplay launches and stops when leaving the preview / XR session.
- **Floating star field** — 3D golden/white/blue/pink stars scattered **organically at random in true
  3D** through the free air of your room in every direction: lifted 50 cm, with the lower bound
  extended **1 m further down** and anchored so the lowest stars sit right above the actual room floor
  (nothing below the floor; in XR mapped rooms a relaxed air test lets stars fill the near-floor band
  that strict voxel checks used to reject). **Every star's nearest neighbour is between 30 cm and
  60 cm away in any 3D direction** — each star gets its own random exclusion radius in [30, 60] cm
  during variable-radius Poisson-disk insertion, and isolated stars beyond 60 cm are pruned, giving a
  natural random spread of gaps with no lattice/grid alignment (median spacing ≈ 42 cm, hard minimum
  30 cm, maximum 60 cm).
- **Real-world occlusion** — WebXR Depth Sensing reads the real room's depth every frame. A
  full-screen pre-pass converts that depth into the headset view's projection and writes it into the
  framebuffer's depth buffer *before* anything virtual is drawn, so real walls, furniture and hands hide
  planets, stars and laser beams behind them.

Everything is plain JavaScript + WebGL2, with **zero npm dependencies**. No build step.

## Run

```powershell
cd "C:\Users\Edward David\source\SpaceBalls"
npm start
```

> **Direct mixed-reality launch (no landing page, no desktop preview):** the marketing intro page and
> its backdrop script were **removed** - `#launch-gate` is the only 2D screen. An installed TWA
> (`window.getDigitalGoodsService` exposed per Meta's WebXR PWA guide, standalone/fullscreen display
> mode, or an `android-app://` referrer) has `index.html`'s inline bootstrap request the `immersive-ar`
> session immediately on launch, and `src/main.js` / `src/xr.js` consume it, so SpaceBalls runs
> straight in mixed reality (the app-icon tap counts as user activation). In a regular browser tab on
> a headset the gate offers **Enter Mixed Reality** (the tap supplies user activation); on a browser
> without `immersive-ar` it explains that Meta Quest 3 / 3S in Meta Quest Browser is required. The
> gate also shows offline notices, session-start errors and a retry button after the session ends.
> Desktop preview is disabled (`DESKTOP_PREVIEW_ENABLED = false`). See
> [`STORE_RELEASE.md`](STORE_RELEASE.md) for the release checklist.
`npm start` launches **two** listeners and prints the addresses to use:

| Listener | Default URL | Purpose |
| --- | --- | --- |
| HTTP | `http://localhost:8080` | Served on this PC (no certificate warning); on Quest use it with `adb reverse tcp:8080 tcp:8080` (localhost is a secure context) |
| HTTPS | `https://<your-lan-ip>:8443` · `https://localhost:8443` | **Mixed reality on headsets** (WebXR needs a secure context) |

```
  Desktop preview (this PC):   http://localhost:8080

  Mixed reality (same Wi-Fi, HTTPS - required for WebXR):
    https://192.168.1.104:8443
    https://localhost:8443    (this PC, or a headset with adb reverse tcp:8443 tcp:8443)
```

The first run generates a local HTTPS certificate automatically into `./certs/` — no
OpenSSL, mkcert or npm package required (Node 18+ built-in crypto). See
[HTTPS details](#https--certificates) below.

### Scripts

| Command | What it does |
| --- | --- |
| `npm start` | HTTP `:8080` + HTTPS `:8443` |
| `npm run start:http` | HTTP only (same as `node server.js --no-https`) |
| `npm run start:https` | HTTPS only (`node server.js --https-only`) |
| `npm run certs` | (Re)generate `./certs` now (`node src/cert-gen.js --force` to force) |
| `npm run icons` | Fallback procedural icon generator (`scripts/generate-icons.mjs`). The shipped icons are the designer artwork (`icons/Designer.png` ? 192/512/512 maskable); the script skips existing icons unless run with `--force` |
| `npm test` | Logic, certificate and server integration tests (includes `tests/launch-gate.test.mjs`, `tests/pwa.test.mjs`, `tests/store-release.test.mjs`). In PowerShell use `npm.cmd test` if script execution is disabled |
| `npm run store:check -- https://spaceballsballs.netlify.app/ com.newearthgames.spaceballs "<sha256>"` | Preflight-check the deployed site (`scripts/store-release-check.mjs`): HTTPS, launch gate / no landing page, manifest + icons, `sw.js`, `privacy.html`, `/.well-known/assetlinks.json`, no leaked dev/signing files |

Environment variables: `PORT` (HTTP, default `8080`), `HTTPS_PORT` (default `8443`),
`HOST`, `HTTP=0`, `HTTPS=0`, `CERT_DIR`.

## Running on a headset

WebXR only works in a secure context. There are three ways to get one on a headset, in order of
convenience:

### 1. HTTPS over Wi‑Fi (no cable) — recommended

1. Put the headset on the **same Wi‑Fi** as the PC and start `npm start`.
2. Open the headset browser and go to the printed `https://<your-lan-ip>:8443` address.
   (If the Windows firewall prompts for Node.js, allow it on **private networks**.)
   The launch gate on the PC also shows this link when opened over plain HTTP from the LAN.
3. The first visit shows a certificate warning — tap **Advanced → Proceed**. This is expected for a
   locally generated certificate (Meta's own WebXR dev tooling works the same way). You may have to
   accept it again after the certificate is regenerated (e.g. when your LAN IP changes).
4. The page requests the mixed-reality session **automatically** (no landing page). Allow
   camera/spatial permissions, look around your room for a couple of seconds while it scans, then
   shoot. The compact launch gate's **Enter Mixed Reality** button is only needed to retry if the
   session could not start or after you exit a session.

#### Making the certificate fully trusted (optional, removes the warning)

- **On the PC (Windows):** double-click `certs\ca.pem` → *Install Certificate* → *Current User* →
  *Place all certificates in the following store* → *Trusted Root Certification Authorities*, or run
  `certutil -user -addstore Root certs\ca.pem`.
- **On the headset:** Meta Quest is Android-based. Android's *Settings → Security → Encryption &
  credentials → Install a certificate → CA certificate* can install `certs/ca.pem` (the Settings UI is
  not exposed on every Horizon OS version; push `ca.pem` with `adb push certs/ca.pem /sdcard/Download/`
  first). If that is too much trouble, just accept the warning — or use a tunnel below.
- **Tunnel with a real, trusted certificate:** Cloudflare Quick Tunnels are free, need no account and
  give a temporary public `https://…trycloudflare.com` URL:

  ```powershell
  winget install Cloudflare.cloudflared     # once
  cloudflared tunnel --url http://localhost:8080
  ```

  Open the printed `https://…trycloudflare.com` URL on the headset — no warning at all. (`ngrok http
  8080` works too.) Note the URL is public while the tunnel runs and temporary.

### 2. `adb reverse` (no certificate, USB cable)

`localhost` is always a secure context, so the plain HTTP listener is enough when forwarded over USB:

```powershell
adb reverse tcp:8080 tcp:8080
```

Then open `http://localhost:8080` in the headset browser. Run the command again after reconnecting.

### 3. Host it on a static HTTPS host

Drag the folder onto GitHub Pages, Netlify, Cloudflare Pages, Vercel, etc. — every file is static.
See [Meta Horizon Store PWA preparation](#meta-horizon-store-pwa-preparation) for the deploy ignore
files, the PWA manifest/icons/service worker and the Bubblewrap packaging steps.

### Controls

| Action | Input |
| --- | --- |
| Aim | Point a tracked controller (or your hand) — laser sight + cyan highlight shows the target. With no controllers, aim with head gaze |
| Fire | Controller trigger (`select`), pinch, or screen tap on the DOM overlay. Hold the trigger to auto-fire (0.2 s cooldown). Gaze tap also fires |
| Exit | Headset system menu, or the **Exit** chip in the in-headset overlay |
| Desktop preview (disabled) | Former dormant mode (`DESKTOP_PREVIEW_ENABLED = false`): `WASD` / arrows move, click canvas to lock the mouse and look (left/right mouse movement swapped: horizontal look axis inverted), click / hold to fire, **right-click cycles the weapon** (just like Pad A; browser context menu suppressed), `M` mutes, **Leave preview** exits |
| Next weapon (testing) | In the **desktop preview**, **right-click the canvas** to cycle weapons through the exact same path as Pad A (works locked or unlocked, ignored on the landing page / while loading, and suppresses the browser context menu). Or press the **"A" button** (`Pad A`): on a standard gamepad (Gamepad API, button 0 = A / Cross) in desktop preview, or the A / X button (index 4) on WebXR touch controllers. Each fresh press cycles **blaster → shotgun → machine gun → homing → triple missile → flamethrower → banana → comet → watermelon → sticky bomb → basketball → airbrush → imploder → mushroom → lightning → fart → beer bottle → protein bar → Cupid → boomerang → flood → snow → rain → kitty → roodooken → come over here → wind → rift → spin → dance → ascension → sakura → disco → glitch → Mister Freeze → Buzz Swarm → Roboto → Cube World → Abundance → Ooo the colors → Slow Motion → Annihilator → Charlie → Dumpling → Nuke → blaster** with full ammo, flashes the weapon name and **plays that weapon's voice-over line** (`announceWeapon(type)` → `audio.speakWeapon(type)`); holding the button does not repeat, and presses are ignored on the landing page / while loading. Implemented in `src/gamepad.js` + `src/main.js` + `Game.cycleWeapon()` |

### In-headset HUD (WebXR DOM Overlay)

The top overlay shows the score, planets blasted, and a live status line such as:

`Occlusion ON · room 21.4 m³ · 612 stars · 30–60 cm spacing`

While the room is being scanned it shows `Scanning room… X m³ mapped`. If the device/browser has no
depth sensing it says `Depth unavailable · occlusion off` and the game still works with a fallback star
field and hit-test/ambient planet placement.

## HTTPS & certificates

### Why HTTPS is needed (research summary)

- **WebXR requires a secure context.** `navigator.xr` and the session request are only exposed on
  `https://` origins (plus the `http://localhost` / `127.0.0.1` exemption). A headset opening
  `http://192.168.x.x:8080` gets no WebXR at all — the landing page detects this and displays the HTTPS
  link from `/api/info` instead.
- **Meta's guidance:** WebXR dev servers use HTTPS with a locally generated self-signed certificate;
  the docs for Meta's Immersive Web SDK say a physical headset shows its normal certificate warning,
  which you accept to continue. Meta recommends Quest 3 / 3S and the Quest Browser.
- **mkcert-style local CAs are not trusted by a headset** unless you install the root certificate on the
  device, so self-signed + accept-once is the lowest-friction path. A trusted tunnel (Cloudflare Quick
  Tunnel, ngrok) or a static HTTPS host avoids the warning entirely.
- **`adb reverse` + `localhost`** avoids certificates completely for USB-connected development.

Sources:
- Meta Horizon OS Developers — *Chapter 2: Testing Your Experience* (Immersive Web SDK):
  <https://developers.meta.com/vr/documentation/iwsdk/guides/02-testing-experience/>
- *Quest 3 WebXR Development: From Zero to Your First Scene on the Headset* (HTTPS, adb reverse,
  self-signed/tunnel options): <https://threejsresources.com/webxr/quest-3-development>
- Cloudflare — *Quick Tunnels*: <https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/>
- web.dev — *Use HTTPS for local development*: <https://web.dev/articles/how-to-use-local-https>

### What this project generates

`npm start` calls `src/cert-gen.js`, a dependency-free X.509 generator built on `node:crypto`:

- **Local CA** — `certs/ca.pem`: RSA 2048, SHA-256, `CN=SpaceBalls Local Dev CA`, `CA:TRUE`,
  `keyCertSign | cRLSign`, valid 5 years. This is the certificate you can install as trusted.
- **Leaf** — `certs/cert.pem` + `certs/key.pem` (PKCS#8, mode 600): `CN=SpaceBalls Local Server`,
  `CA:FALSE`, `digitalSignature | keyEncipherment`, EKU `serverAuth`, valid **397 days** (under the
  398-day limit browsers enforce), `notBefore` back-dated 1 day for headset clock skew.
- **SANs:** `DNS:localhost`, the machine hostname and `<hostname>.local`, plus `IP:127.0.0.1`,
  `IP:::1` and **every current LAN IPv4 address** — so `https://192.168.x.x:8443` matches the
  certificate, not just `localhost`.
- **Caching & renewal:** stored in `certs/` with `meta.json`. On each start the server verifies the
  files with `X509Certificate` (key matches cert, chain to CA, host/IP coverage, ≥ 7 days validity) and
  regenerates automatically when anything is missing, damaged, expiring, or your LAN IP changes.
- **Safety:** `certs/` is in `.gitignore` and the dev server refuses to serve `/certs/*` or dotfiles.

```
certs/
  ca.pem      local CA certificate (safe to share/install as trusted root)
  cert.pem    server leaf certificate
  key.pem     server private key (keep private)
  meta.json   generation date, expiry, covered names/addresses
```

Other useful pieces:

- `GET /api/info` on either listener returns JSON with the HTTPS URLs and LAN addresses the landing
  page uses for the "open this over HTTPS" hint.
- The server listens dual-stack (`::`) by default so `localhost` works over both IPv6 and IPv4;
  set `HOST=0.0.0.0` to restrict to IPv4.
- `node server.js --no-https` / `--https-only` control which listeners start.

## Meta Horizon Store PWA preparation

SpaceBalls is a WebXR `immersive-ar` site, so the Meta Horizon Store route is a **hosted WebXR PWA**
packaged as a Trusted Web Activity APK with Meta's Bubblewrap and submitted through the Meta Horizon
Developer Dashboard. The live host is **`https://spaceballsballs.netlify.app/`** (Android package
`com.newearthgames.spaceballs`, `netlify.toml` stages only the static PWA + `.well-known/assetlinks.json`).
The repository-side pieces are already in place:

| File | Purpose |
| --- | --- |
| `manifest.webmanifest` | Installable PWA manifest: `name`/`short_name` SpaceBalls, root `id`/`scope`/`start_url` (`/`), `display: standalone`, `orientation: landscape`, deep-space `#05030f` theme/background, `theme_color_dark: #000000`, `icons`: `icons/icon-192.png`, `icons/icon-512.png` (`any`), `icons/icon-512-maskable.png` (`maskable`) and `icons/icon-48-monochrome.png` (`monochrome`). |
| `index.html` + `style.css` | Minimal mixed-reality shell: the compact **`#launch-gate`** (the only 2D screen: icon, SPACEBALLS title, `Mixed Reality - Meta Quest 3 / 3S`, status line, error box, **Enter Mixed Reality** retry button, privacy-policy link), an inline XR bootstrap script that requests `immersive-ar` during HTML parsing for installed TWA launches (Digital Goods service / standalone display mode / `android-app://` referrer; skipped when offline or insecure), the in-headset DOM-overlay HUD (`#xr-overlay`) and the hidden dormant desktop HUD. **All landing/intro page markup, styles and `src/landing.js` were removed**; the Desktop Preview / Leave preview buttons are gone. |
| `icons/icon-*.png` | Published icons (192, 512 `any`, 512 `maskable`) rendered from the designer artwork `icons/Designer.png` (1254?1254, full-bleed, fully opaque RGBA PNGs; `Designer.png` stays in the repo as source art but is excluded from deployment). The 512 px icon also serves as the 512?512 store listing icon. `scripts/generate-icons.mjs` (`npm run icons`) is only a procedural fallback and refuses to overwrite existing icons unless `--force` is passed. |
| `sw.js` | Service worker (`spaceballs-v8-1`): precaches the app shell (HTML/CSS/manifest/privacy + all four manifest icons + every `src/*.js`; no landing.js), purges older `spaceballs-*` caches on activate, `skipWaiting()` + `clients.claim()`. Navigations and shell files are **network-first** (a deploy is picked up immediately) with a cached `index.html` fallback offline; `audio/**` is **stale-while-revalidate**; `/api/`, `/tests/`, `/.well-known/` and `sw.js` are never intercepted. **Bump `CACHE_VERSION` on every deploy.** Registered best-effort on load from `src/main.js`. |
| `privacy.html` | Store-ready privacy policy linked from the launch gate: no accounts/ads/analytics, no personal data collected, passthrough camera/depth data processed on-device and never recorded or transmitted, on-device cache explanation, hosting logs, data deletion requests (public GitHub issue tracker), children, changes and contact sections. |
| `src/main.js` | App modes `gate` / `xr` / `desktop` (dormant). **Direct mixed-reality launch**: installed TWA is detected from launch signals - `window.getDigitalGoodsService` (Meta WebXR PWA guide), `matchMedia('(display-mode: standalone)')` / `fullscreen`, or `document.referrer` starting with `android-app://` (covers the store WebXR PWA **and** adb-sideloaded signed APKs where Digital Goods may be absent) - and `launchIntoMR()` / `enterXR()` request `immersive-ar` immediately after page load with no feature-detection await and no tap. A store-installed PWA without standalone display mode is also detected via `window.getDigitalGoodsService` + confirmed `immersive-ar` support. A regular browser tab with XR support shows the gate with **Enter Mixed Reality** (tap = user activation); without XR it explains Meta Quest 3 / 3S is required. If a session closes within 2.5 s of starting, the gate shows the Quest Browser v150 instant-teardown hint. **Desktop preview disabled** (`DESKTOP_PREVIEW_ENABLED = false`, no preview buttons/listeners/params). **Offline notice** + automatic retry on `online`; friendly error copy with detail + `adb reverse` hint only on `localhost`/`127.0.0.1`; hidden-session pause via `visibilitychange`. |
| `src/xr.js` | `XRSessionController` takes an `onVisibility` callback, registers `visibilitychange` on the session (removed on `end`) and reports `session.visibilityState`. `start()` first consumes a session pre-requested by the index.html inline bootstrap (`window.__sballsXrBoot`), then falls back to its own `requestSession('immersive-ar')` attempts. Cancels viewer/controller hit-test sources on session end and drops hit-test requests that resolve after their input source disappeared. |
| `twa-manifest.json`, `app/build.gradle`, `build.gradle`, `settings.gradle`, `gradle.properties`, `gradlew`, `gradlew.bat` | Bubblewrap TWA project for `spaceballsballs.netlify.app` / `com.newearthgames.spaceballs`: `horizonOSAppMode: "immersive"`, `isMetaQuest: true`, `enableXRScene: true` (USE_SCENE), no Horizon Billing, `minSdkVersion: 32`, `maskableIconUrl` + `monochromeIconUrl`, `compileSdkVersion 34` / `targetSdkVersion 34` with `//noinspection ExpiredTargetSdkVersion`, `resValue horizonOSAppMode 'immersive'`, AGP 8.9.1 + `mavenCentral()` (no `jcenter()`), version 8. `scripts/patch-bubblewrap-project.mjs` adds the remaining Meta release-manifest entries (`installLocation="auto"`, `excludeFromRecents="true"`, `ossplash.background="passthrough-contextual"`, `supportedDevices`, `networkSecurityConfig`, `HAND_TRACKING`) after `bubblewrap update`. `.well-known/assetlinks.json` (namespace `android_app`, package `com.newearthgames.spaceballs`, SHA-256 fingerprint `1E:53:FB:50:...:54:54` of the certificate that signed ALPHA build 1 (verify against your keystore)) is deployed at the origin root. `.gradle/` build cache and keystores are git-ignored. |
| `netlify.toml` | Netlify build for `https://spaceballsballs.netlify.app/`: stages only the static PWA into `dist/` (index/style/privacy/manifest/sw, `src/`, `audio/`, four icon PNGs incl. monochrome, `.well-known/assetlinks.json`) and sets no-cache headers for `sw.js`, the manifest and assetlinks. |
| `icons/icon-48-monochrome.png`, `store_icon.png` | Monochrome 48px manifest icon (deployed) and the 512x512 store listing icon artwork (kept in repo, excluded from the public host). |
| `STORE_RELEASE.md` | Complete Meta Horizon Store release guide: deploy, preflight, organisation/app setup, keystore, Bubblewrap interactive + scripted `twa-manifest.json` (`horizonOSAppMode: "immersive"`), Gradle/manifest checks (`targetSdk 34`, `minSdk` 29?34), Digital Asset Links, sideload test, `ovr-platform-util upload-quest-build` (`--channel`, `--age-group`), DUC/age-group notes, store listing metadata + asset specs, VRC checklist, updates, security checks. |
| `scripts/store-release-check.mjs` | Zero-dependency preflight for a deployed URL (`npm run store:check -- <baseUrl> [packageName] [sha256]`): HTTPS, root gate/no-landing/desktop checks, manifest content type + JSON + start/scope + 192/512/maskable PNG icons, `sw.js`/`privacy.html`, `/.well-known/assetlinks.json` package + fingerprint, and 404 checks for dev/signing/leaked files (`server.js`, `certs/key.pem`, `tests/?`, `package.json`, `README.md`, `scripts/?`, `android.keystore`, `icons/Designer.png`). |
| `.vercelignore`, `vercel.json` | Vercel serves only the static game (also excludes the Bubblewrap/Android project files, `store_icon.png`, `manifest-checksum.txt` and `icons/Designer.png`) (dev server, tests, certs, scripts, docs, git metadata and `icons/Designer.png` ignored); headers mark `sw.js` as `no-cache` (`Service-Worker-Allowed: /`), `manifest.webmanifest` as `application/manifest+json`, and pre-configure `/.well-known/assetlinks.json`. |
| `.github/workflows/pages.yml` | Optional GitHub Pages workflow that stages only the static game (`index.html`, `style.css`, `privacy.html`, `manifest.webmanifest`, `sw.js`, `src/`, `audio/`, the four published icon PNGs, plus `.well-known/` and `CNAME` when present) and deploys it. Enable under **Settings - Pages - Source: GitHub Actions**. |
| `tests/launch-gate.test.mjs` | 3 tests: landing/intro code removed (no `#landing`, no `src/landing.js`, no landing CSS, no landing mode strings in `main.js`, no landing.js in the service-worker shell), minimal mixed-reality shell structure, launch-gate styles + balanced CSS. |
| `tests/pwa.test.mjs` | 10 tests: (incl. TWA standalone/referrer detection + instant-teardown hint) manifest + opaque PNG icon validation, `sw.js` static checks and a VM run against mock Cache Storage, store-installed PWA auto-launch / browser-tab gate / offline / pause-resume wiring, Meta-only copy, privacy page, deployment files. |
| `tests/store-release.test.mjs` | 4 tests: `store-release-check.mjs` against a mock deployed site (pass case, missing assetlinks / wrong fingerprint / leaked file failures) and release docs/config presence. |

### Packaging & publishing checklist (outside the repo)

The full step-by-step release guide lives in [`STORE_RELEASE.md`](STORE_RELEASE.md). Short version:

1. **Deploy** the static files to a public HTTPS host (Vercel: `npx.cmd vercel@latest deploy --prod --yes`;
   or enable the GitHub Pages workflow). Exclude `tests/`, `certs/`, `server.js`, `scripts/`,
   `icons/Designer.png` ? the ignore files above already do this. Verify
   `https://<domain>/manifest.webmanifest` returns valid JSON, then run
   `npm.cmd run store:check -- https://<domain> com.newearthgames.spaceballs "<SHA-256>"`.
   - GitHub Pages note: a project site serves from `https://<user>.github.io/SpaceBalls/`, while
     Digital Asset Links must live at the **origin root** (`https://<host>/.well-known/assetlinks.json`),
     so use a custom domain (`CNAME`), a `<user>.github.io` user site, or Vercel/Cloudflare Pages for
     the store package.
2. **Developer Dashboard** (<https://developers.meta.com/horizon/manage/>): create/verify the
   organisation (admin verification is fastest), accept the Developer Distribution Agreement as an org
   admin, create the app (Platform: Meta Horizon Store) and note its App ID; upload ALPHA/BETA builds
   for testing first.
3. **Package** with Meta Quest Bubblewrap (Node 18+; JDK 17 auto-downloaded on first run):
   ```powershell
   npm.cmd install --global @meta-quest/bubblewrap-cli
   mkdir C:\Users\Edward David\source\SpaceBalls-quest-pwa
   cd C:\Users\Edward David\source\SpaceBalls-quest-pwa
   bubblewrap.cmd init --manifest=https://<domain>/manifest.webmanifest --metaquest
   #   app mode: immersive | Horizon Billing: No (no IAP) | create a new keystore and back it up
   bubblewrap.cmd update
   node C:\Users\Edward David\source\SpaceBalls\scripts\patch-bubblewrap-project.mjs . --bump
   $env:BUBBLEWRAP_KEYSTORE_PASSWORD="<PW>"; $env:BUBBLEWRAP_KEY_PASSWORD="<PW>"
   bubblewrap.cmd build
   node C:\Users\Edward David\source\SpaceBalls\scripts\check-apk.mjs app-release-signed.apk   # must print 0 failed
   bubblewrap.cmd fingerprint generateAssetLinks   # host the output at https://<domain>/.well-known/assetlinks.json
   adb install app-release-signed.apk              # launch from Unknown Sources: no URL bar, straight into MR
   ```
   (In PowerShell use `npm.cmd` / `bubblewrap.cmd` if script execution is disabled; the scripted
   non-TTY `twa-manifest.json` path is in `STORE_RELEASE.md`.)
   **Use Meta's Bubblewrap CLI, not Google's:** `@bubblewrap/cli` / PWABuilder produces a legacy TWA
   (`com.google.androidbrowserhelper`, `com.oculus.pwa.*` metadata, targetSdk 36, no
   `horizonos.pwa.APP_MODE` / `com.oculus.intent.category.VR`) that Meta rejects at validation with
   *"The build you are trying to upload is not supported by our platform"*
   (`UPLOADED_BUILD_NOT_SUPPORTED`). Install `@meta-quest/bubblewrap-cli`, build a Meta Quest project
   (`--metaquest`, `isMetaQuest: true`, `horizonOSAppMode: "immersive"`), then run the patch and
   `check-apk.mjs` checks above before uploading.
   Review the generated project before
   building: `twa-manifest.json` -> `horizonOSAppMode: "immersive"`; `app/build.gradle` -> `targetSdk = 34`
   (with `//noinspection ExpiredTargetSdkVersion`), `resValue horizonOSAppMode 'immersive'` and `minSdkVersion` 29-34 (32 recommended); replace any `jcenter()` with `mavenCentral()`. Run `patch-bubblewrap-project.mjs` after `update` so the manifest gets the Meta release entries and run `check-apk.mjs` before uploading.
4. **Upload**: `ovr-platform-util upload-quest-build --app-id <id> --app-secret <secret> --apk
   app-release-signed.apk --channel ALPHA --age-group TEENS_AND_ADULTS --notes "?"` (or Meta Quest
   Developer Hub ? App Distribution ? Release Channels).
5. **Store listing**: metadata (name ? 40, short description ? 500, long description ? 1500,
   keywords), specs (single user, Touch controllers, roomscale, internet required), privacy policy URL
   (`https://<domain>/privacy.html`), IARC content rating, assets (Hero 3000?900, Covers 2560?1440 /
   1440?1440 / 1008?1440, Mini 1080?360, 512?512 icon, **five unique 2560?1440 in-headset
   screenshots**, optional trailer 30 s?2 min), copy the tested build to Production and submit for review.
6. **Updating**: deploy the website ? the wrapper loads the live URL (bump `CACHE_VERSION` in
   `sw.js`). Only wrapper changes (name, icon, app mode, billing) need a new APK upload.

### Store debugging workflow (Meta VR CLI in PowerShell, run inside the OpenCode app)

The Meta Horizon Store validation, account checks and APK debugging for this release were done **from
inside the OpenCode app using PowerShell** with **Meta VR CLI (`metavr`)** — not raw `adb` commands or
manual dashboard queries:

- **Docs search:** `metavr`'s Meta developer-docs tools (`vr_docs_search` / `vr_docs_get_page` in the
  OpenCode metavr MCP) were used to verify WebXR PWA, Bubblewrap, manifest and VRC requirements.
- **Auth / account / apps:** `metavr auth status`, `metavr store share orgs`,
  `metavr store dist apps --org <ORG_ID>` — confirmed the developer account, org and app IDs
  (`SpaceBalls` = `1541295329062888`, platform `ANDROID_6DOF`).
- **Builds / submissions:** `metavr store dist channels --app-id 1541295329062888 --json` listed the
  release channels and builds (ALPHA build 1, binary `1542285748963846`);
  `metavr store submission validate --app-id 1541295329062888` listed submission blockers.
- **APK validation:** `metavr tools install platform-utils` installed `ovr-platform-util` v211, then
  from the same PowerShell session
  `$env:APPDATA\metavr\tools\platform-utils\ovr-platform-util.exe upload-quest-build --app-id 1541295329062888 --token <metavr user token> --apk <file.apk> --channel ALPHA --validate --output-format json`
  reproduced Meta's server-side upload validation errors without uploading (`UPLOADED_BUILD_NOT_SUPPORTED`
  from Google Bubblewrap, certificate-changed, duplicate versionCode, targetSdk, missing VR category),
  and `download-quest-build --build-id 1542285748963846` downloaded the ALPHA APK for inspection.
- **Fixes + preflight:** `node scripts/check-apk.mjs <apk> --build-tools <android-sdk\build-tools\36.0.0>`
  and `node scripts/patch-bubblewrap-project.mjs <project-dir> --bump` were run in the same OpenCode
  PowerShell terminal. On Windows, use `npm.cmd` / `bubblewrap.cmd` if script execution is disabled.

## How the game works

| File | Responsibility |
| --- | --- |
| `index.html`, `style.css` | Minimal mixed-reality shell: the compact launch gate, an inline XR bootstrap script that requests `immersive-ar` immediately during HTML parsing for installed-TWA launches (before the ES module graph loads) (`#launch-gate` ? icon, SPACEBALLS title, Meta Quest 3 / 3S tagline, status, error box, Enter Mixed Reality retry button, privacy link), the in-headset DOM overlay HUD (`#xr-overlay`) and the hidden dormant desktop HUD (`#desktop-hud`). The landing/intro page markup, its styles and `src/landing.js` were removed; the gate styles live in `style.css` under the launch-gate/buttons/XR-overlay/desktop-preview sections, with responsive + reduced-motion rules. |
| `server.js` | Zero-dependency HTTP + HTTPS static server, `/api/info`, address banner |
| `src/cert-gen.js` | Dependency-free X.509 local CA + leaf certificate generator and cache/validator (`npm run certs`) |
| `src/main.js` | App state machine: launch gate → XR loop (auto-entered on load; intro screen hidden, desktop preview dormant behind `DESKTOP_PREVIEW_ENABLED = false`), HUD, placement glue, HTTPS hint; simulation-scaled `app.worldTime` render clock (`+= dt * game.timeScale`) and is passed to `game.update`/`renderView`, while external world systems (`effects`, `explosions`, `smoke`, `comets`, `debris`, `syncImploderVisuals`) update with `worldDt = dt * game.timeScale` (so Slow Motion slows the whole world); passes `fan: game.fan` to `renderView` in both XR and desktop for the held first-person Fan |
| `src/xr.js` | `immersive-ar` session request (optional hit-test, local-floor, depth-sensing, dom-overlay, hand-tracking), reference spaces, per-frame controller/gaze rays, hit-test candidate cache, haptics |
| `src/depth.js` | Depth Sensing client + **occlusion pre-pass**. Supports `gpu-optimized` opaque textures (`luminance-alpha` packed `RA`, `float32` `R32F`, 2D and 2D-array) and `cpu-optimized` buffers (uploaded as packed `R`/`A` RGBA8) |
| `src/room-map.js` | Voxel occupancy model (8 cm voxels) built from CPU depth frames: ray-marches free space, marks surfaces occupied. Used to place stars/planets only in observed free air (`isFree`, plus relaxed `isAir` — own voxel free, nothing occupied within clearance, unknown gaps tolerated — so the lower star rows reach the real floor), and for debris collision (`collideSphere`) |
| `src/stars.js` | Organic 3D star field generator: variable-radius Poisson-disk insertion (every star draws a random exclusion radius uniformly from **30–60 cm**, pair separation ≥ max of both radii → hard 30 cm minimum), spatial-hash `pruneIsolated` cleanup (no star's nearest neighbour farther than 60 cm), `maxCount` trimming with re-pruning, `measureSpacing()`, and floor-anchored vertical placement (`STAR_MIN_SPACING = 0.3`, `STAR_MAX_SPACING = 0.6`, `STAR_RAISE`, `STAR_LOWER_EXTENSION`, `STAR_FLOOR_MARGIN`, `STAR_FLOOR_OFFSET = 0.18`, `starFieldMinY(floorY)`) |
| `src/fracture.js` | Convex Voronoi fracture of the unit sphere: random seeds, geodesic polyhedron clipped by bisector planes, flat-shaded chunk triangles with surface/interior face flags |
| `src/ship-fracture.js` | Blocky spaceship demolition patterns (`buildShipBlockPattern`, `createShipFractureLibrary`, `SHIP_PIECE_SCALE = 0.5`): subdivides each `SHIP_BUILDERS` mesh, k-d partitions the hull patches into chunky axis-aligned cuboid blocks with paint colours + glowing engine/light blocks (no Voronoi) |
| `src/debris.js` | `DebrisSystem`: rigid-body chunks for planets (`shatter`, Voronoi shards) and spaceships (`shatterShip`, blocky cuboid blocks) sharing linear + angular velocity, quaternion integration, gravity, drag, floor + RoomMap + chunk/chunk collisions, rest detection, fade-out |
| `src/fireball.js` | Procedural animated fireball texture: renders a 16-frame, 4×4 sprite-sheet atlas (RGBA8, premultiplied) of a fbm-turbulent fireball flash → burn → smoke sequence |
| `src/env-map.js` | Procedural 512×256 equirectangular "space showroom" environment map (ring lights, softboxes, neon tubes) for the metallic car-paint powerup crystals |
| `src/explosions.js` | `ExplosionSprites`: camera-facing billboard sprites (main fireball + two delayed side fireballs) with lifetime/progress, rotation spin and culling |
| `src/comets.js` | `CometSystem`: ambient flying comets — spawn timer/interval/cap, crossing paths through the view / RoomMap free air that never pass through the viewer, moving heads with ageing tail history + shed sparkles, culled after their crossing. Pure scenery: no hooks into shooting/collision (`COMET_FIRST_DELAY`, `COMET_INTERVAL_*`, `COMET_TRAIL_*`, `COMET_COLORS`) |
| `src/loader.js` | `AssetLoader`: weighted async asset-loading gate — runs named tasks concurrently, reports monotonic 0..1 progress to listeners, counts failed tasks as settled (never hangs) and resolves `ready` once everything is loaded (`progress`, `percent()`, `finished`, `onProgress()`, `start()`) |
| `src/music.js` | Ambient algorithmic music: `AmbientComposer` (pure generative harmony — slow 48 BPM modal chord progression, smooth voice-leading, evolving modes/keys/timbre, sparse chimes) and `AmbientMusic` (real-time Web Audio look-ahead scheduler: long overlapping detuned pad voices with LFO-swept low-pass filters and slow envelopes, sub-bass drone, decaying chime bells, music bus into the master, mute/stop handling) |
| `src/projectiles.js` | `ProjectileSystem`: swept-collision tracer bullets (shotgun pellets, machine-gun rounds, Dual Lasers laser bolts — `kind: 'laser'` bolts drawn as a wide red glow + narrow white-hot core beam — and Quad Laser bolts — `kind: 'quadlaser'` bolts drawn as a wide purple glow + narrow purple-white hot core beam — and **Sinewavenator** sine-wave projectiles — `spawnSinewavenator` / `updateBullets` sine branch: `kind: 'sinewavenator'` bullets with a forward origin/dir/up frame, `dist`, amplitude, wavelength and phase that weave along `amplitude·sin(2π·dist/wavelength + phase)` with exact wave velocity, no straight beam, colliding via swept segments; their green circle trail is emitted by the game — and **Star Power Suns** (`spawnSun`, `updateSuns`, `this.suns`, pool cap 6: straight 8 m/s flight with a 0.4 m collision radius (80 cm diameter Sun), swept hits vs planets / powerups / ships, floor and 1.1 s lifetime expiry, per-type `Yellow Sun` / `Green Sun` / `Red Sun` colour sets and slow spin; flamethrower flame blobs with drag/buoyancy), homing missiles (planet + spaceship targeting, orbit/spiral-in/dive guidance with tilted helical loops, turn-rate steering, acceleration, target re-acquisition, room/wall collisions, adaptive-rate exhaust trail emission) **thrown bananas** (`spawnBanana`, `updateBananas`: spinning straight flight, one-hit swept collision vs planets/ships, nearest-unvisited-target re-aim, reflection/spin-out when no targets remain, deleted after 3 bounces) **comet projectiles** (`spawnComet`, `updateComets`: straight 2.125 m/s flight, ambient-comet `trail` history + width/trailLife/seed/color, one-hit swept collision vs planets/ships, consumed on impact, lifetime expiry) **watermelons** (`spawnWatermelon`, `updateWatermelons`: spinning 6 m/s straight flight at radius 0.26 m, swept collision vs planets/ships, `onWatermelonSplat` callback, floor splat, lifetime expiry), plus **sticky bombs and fragments** (`spawnStickyBomb`, `updateStickies`: straight flight, sticks to the first planet/ship hit, rides the target, 3 s fuse countdown, `onStickyExplode`; bomb removed if target dies early; `spawnStickyShard`, `updateStickyShards`: glowing fragments with drag/gravity, swept collision vs planets/ships → `onStickyShardHit`, floor/lifetime expiry, pool cap) and **basketballs** (`spawnBasketball`, `updateBasketballs`: gravity + rolling rotation, bounces off planets (reflection restitution 0.82 + planet knockback velocity + upward pop), ships (reflection only), real floor (0.72), room walls/ceiling (0.7); never calls damage/destroy callbacks; `onBasketballBounce` sound events; lifetime expiry) plus **beer bottles** (`spawnBeerBottle`, `updateBeerBottles`: tumbling amber bottle at 7 m/s with gravity 6 m/s², swept collision vs planets/ships, floor collision, calls `onBeerShatter(bottle, hitPoint, kind, normal, target, dir)` with kind planet/ship/floor/expire; pool cap 8) and **rift bolts** (`spawnRiftBolt`, `updateRiftBolts`: straight 20 m/s dark-violet bolts with swept collision vs planets/ships skipping anything already `riftSucking`, real-floor collision, range expiry; calls `onRiftBoltHit(bolt, target, kind, hitPoint)` or `onRiftBoltOpen(bolt, pos)` and consumes the bolt; pool cap 4, cleared on reset) and **spin bolts** (`spawnSpinBolt`, `updateSpinBolts`: straight 14 m/s mint-jade vortex bolts whose billboard spins at 26 rad/s, swept collision vs planets/ships skipping targets already `riftSucking` or `spinActive`, real-floor and range fizzle with no callback, calls `onSpinBoltHit(bolt, target, kind, hitPoint)` and consumes the bolt; pool cap 6, cleared on reset) and **mushrooms** (`spawnMushroom`, `updateMushrooms`: red-and-white toadstool projectile at 7 m/s with gentle gravity 2.2 m/s² and tumbling spin; swept collision vs planets calls `onMushroomHitPlanet`, ships/floor/expiry call harmless `onMushroomSplat`; pool cap 8) |
| `src/smoke.js` | Homing-missile smoke trail: procedural 2×2 atlas of dense premultiplied grey smoke puffs + `SmokePuffs` pool (spawn, drift, billow, fade, cull), with `SMOKE_OPACITY_BOOST = 3` |
| `src/wave.js` | Annihilator spacetime ripple math: wave constants (5× slower: `WAVE_SLOWDOWN = 5`, shell speed 1.5 m/s, life 9 s), sine-wave star parameters (wavelength 2.4 m, period 1.6 s, amplitude 0.11 m (halved for a subtler ripple), **`WAVE_STAR_MIN_DURATION = 3 s`** full-amplitude hold from 0.3 s to 3.3 s, release to rest by 9 s), `createWave`, `waveRadius`, `waveShellOpacity`, `waveStarEnvelope`, and `waveStarOffset` (outward-travelling sine-wave star displacement mirrored in GLSL) |
| `src/beer.js` | Beer Bottle weapon constants + procedural **"Beer" label texture**: `BEER_COLOR` (amber crystal), `BEER_GLASS_COLOR`, `BEER_LIQUID_COLOR` (golden beer), `BEER_FOAM_COLOR`, `BEER_LABEL_COLOR`, `BEER_TEXT_COLOR`, `BEER_DAMAGE = 1`, `BEER_SHARD_COUNT = 18`, `BEER_LIQUID_COUNT = 38`, `BEER_FOAM_COUNT = 12`, `BEER_SHARD_GRAVITY = 7.5`, `BEER_SHARD_FLOOR_RESTITUTION = 0.35`, label band/bounds; `createBeerLabelTexture()` builds a 256×128 RGBA cream label with dark-maroon 5×7 pixel-font **Beer** lettering, borders, gold pinstripes and diamonds (no canvas/images) |
| `src/proteinbar.js` | Protein Bar "weapon" timing helpers + constants: `PROTEIN_BAR_COLOR` (chocolate-brown crystal), `PROTEIN_BAR_BITES = 3`, `PROTEIN_BAR_BITE_TIMES = [0.3, 0.7, 1.1]`, `PROTEIN_BAR_EAT_TIME = 1.55`, `PROTEIN_BAR_CRUMBS_PER_BITE = 6`, `PROTEIN_CRUMB_COLOR`, `PROTEIN_CORE_COLOR`, `PROTEIN_BLUE_FADE_IN = 0.7`, `PROTEIN_BLUE_HOLD = 10.0`, `PROTEIN_BLUE_FADE_OUT = 1.4`, `PROTEIN_BLUE_TOTAL = 12.1`, `PROTEIN_BLUE_COLOR`, `PROTEIN_BLUE_MAX_ALPHA = 0.62`; `proteinBarBites(age)` (0→3 bites), `proteinBarKick(age)` (decaying bite jolt for the held bar) and `proteinBlueIntensity(age)` (smooth fade-in, 10 s hold, smooth fade-out) |
| `src/cupid.js` | Cupid weapon constants + helpers: `CUPID_COLOR` (rose-pink crystal), `CUPID_ARROW_SPEED = 14`, `CUPID_ARROW_RADIUS = 0.11`, `CUPID_ARROW_GRAVITY = 2.2`, `CUPID_ARROW_LIFE = 4.0`, `CUPID_LOVE_GAP = 0.012`, `CUPID_MOVE_SPEED = 0.2`, heart timing/lifetime/size constants (`CUPID_HEART_INTERVAL_MIN/MAX`, `CUPID_HEART_LIFE_MIN/MAX`, `CUPID_HEART_SIZE_MIN/MAX`, `CUPID_MAX_HEARTS = 220`, `CUPID_HIT_HEARTS = 12`, `CUPID_TOGETHER_HEARTS = 8`, `CUPID_SPLAT_HEARTS = 5`, `CUPID_HEART_COLORS` rose/pink palette); `nearestPlanet(planet, planets)` (closest other planet or null) and `cupidLoveDistance(a, b)` (radii + tiny surface gap) |
| `src/boomerang.js` | Boomerang weapon constants + pure flight-loop helpers: `BOOMERANG_COLOR` (turquoise crystal), `BOOMERANG_RANGE = 2.4`, `BOOMERANG_CURVE_RATIO = 0.55`, `BOOMERANG_FLIGHT_TIME = 2.2`, `BOOMERANG_HOP = 0.06`, `BOOMERANG_RADIUS = 0.16`, `BOOMERANG_SPIN_RATE = 16`, `BOOMERANG_DAMAGE = 1`, `BOOMERANG_MAX = 8`; `boomerangOffset(t, range, hop)` (forward `range·sin(πt)`, lateral `range·curveRatio·sin(2πt)` → right, zero, left, zero, lift `hop·sin(πt)`), `boomerangVelocityDir(t, range)` (unit loop tangent for impact directions) and `boomerangProgress(age, flightTime)` |
| `src/weather.js` | Flood / Snow / Rain "weather weapon" constants + pure timing helpers: `FLOOD_COLOR`, `FLOOD_DEPTH = 1.35`, `FLOOD_START_DEPTH = -0.14`, `FLOOD_RISE_TIME = 2.6`, `FLOOD_HOLD_TIME = 8.0`, `FLOOD_FALL_TIME = 3.0`, `FLOOD_TOTAL = 13.6`, `FLOOD_FADE_IN = 0.6`, `FLOOD_PEAK_ALPHA = 0.7`, water plane dimensions/tessellation (`FLOOD_PLANE_WIDTH = 7.2`, `FLOOD_PLANE_DEPTH = 7.9`, `FLOOD_PLANE_CENTER_Z = -0.7`, `FLOOD_GRID_X = 96`, `FLOOD_GRID_Z = 104`); `floodDepthAt(age)` (smooth rise → hold → subsiding below the floor), `floodAlphaAt(age)` and `floodPhaseAt(age)`; Flood creatures: `FISH_COLORS` (5 tropical colours), `DOLPHIN_COLORS` (3 blue-greys), `FISH_COUNT = 18`, `DOLPHIN_COUNT = 4`, `FISH_SPAWN_RATE = 5.0`, `DOLPHIN_SPAWN_RATE = 1.2`, `FISH_SPAWN_DEPTH = 0.3`, `DOLPHIN_SPAWN_DEPTH = 0.55`, `FISH_CLEARANCE = 0.09`, `DOLPHIN_CLEARANCE = 0.2`, `FISH_MIN_HEIGHT = 0.035`, `DOLPHIN_MIN_HEIGHT = 0.09`, `FLOOD_FAUNA_FADE_DEPTH = 0.2`, `FISH_ORBIT` / `DOLPHIN_ORBIT` (centre, radius, speed, size, y-fraction, bob and pitch/roll ranges); `floodFaunaFade(depth, clearance, minHeight)` (0 once the water is no deeper than clearance + floor margin, 1 at one fade-depth deeper), `floodFaunaYRange(level, floorY, clearance, minHeight)` (allowed centre heights, never above `level − clearance`) and `floodFaunaMatrix(c)` (T · Ry(yaw) · Rx(pitch) · Rz(roll) · S(size)); shared storm constants `STORM_DURATION = 20`, `STORM_FADE_IN = 0.7`, `STORM_FADE_OUT = 1.3`, whole-room bounds (`WEATHER_ROOM_MIN_X/MAX_X = ±2.9`, `WEATHER_ROOM_MIN_Z/MAX_Z = -4.05..2.6`, `WEATHER_ROOM_TOP = 2.95`), `stormIntensity(age, duration, fadeIn, fadeOut)`; Snow constants (`SNOW_COLOR`, `SNOW_DURATION = 20`, `SNOW_EMIT_END = 18.8`, `SNOW_FLAKES_MAX = 460`, `SNOW_SPAWN_RATE = 54`, `SNOW_PREWARM = 52`, fall speed 0.32–0.62 m/s, sway/size/life ranges); Rain constants (`RAIN_COLOR`, `RAIN_DURATION = 20`, `RAIN_EMIT_END = 19.2`, `RAIN_DROPS_MAX = 380`, `RAIN_SPAWN_RATE = 540`, `RAIN_PREWARM = 70`, fall speed 7.2–10.6 m/s, wind/length/width/life ranges) |
| `src/kitty.js` | Kitty makeover constants + helpers: `KITTY_COLOR` (bubblegum-pink crystal), `KITTY_DURATION = 20.0` (makeover lifetime), `KITTY_TILE_REDUCTION = 3`, `KITTY_TILES_X = 4.0 / 3.0`, `KITTY_TILES_Y = 2.0 / 3.0` (cat-head tiling 3× less than the original 4 × 2 grid → 3× larger faces), `KITTY_COLORS` (10 vivid metallic car-paint colours: hot magenta, electric cyan, metallic violet, candy gold, emerald, coral red, sapphire, rose gold, lime chrome, pearl silver — enough for every planet in play to differ), `kittyColorIndex(index)` (wraps negative/overflow indices), `kittyColorFor(index)` (copy of the palette colour) and `createKittyStyle(index, seed)` → `{ colorIndex, color:[r,g,b], seed }` per-planet makeover record |
| `src/roodooken.js` | Roodooken weapon constants + helper: `ROODOUKEN_COLOR` (electric-blue crystal), `ROODOUKEN_CORE_RADIUS = 0.1` (white 20 cm ball), `ROODOUKEN_AURA_RADIUS = 0.21` (transparent electric-blue outer sphere), `ROODOUKEN_AURA_COLOR`, `ROODOUKEN_SPEED = 8.5`, `ROODOUKEN_RADIUS = 0.18`, `ROODOUKEN_LIFE = 3.0`, `ROODOUKEN_SPIN_RATE = 5.0`, `ROODOUKEN_PUSH_DISTANCE = 0.5` (50 cm shove per hit), `ROODOUKEN_PUSH_TIME = 0.28`, `ROODOUKEN_DAMAGE = 1` (1 damage per hit), `ROODOUKEN_HITS_TO_EXPLODE = 3` (3 hits = full 3 HP -> planet explodes), `ROODOUKEN_MAX = 8`; `roodookenPushEase(t)` (cubic ease-out 0→1 for the smooth shove) |
| `src/comeoverhere.js` | "Come Over Here" spear-chain constants + helper: `COMEOVERHERE_COLOR` (Scorpion-yellow crystal), `COMEOVERHERE_SPEED = 16.0`, `COMEOVERHERE_RETRACT_SPEED = 22.0`, `COMEOVERHERE_MAX_RANGE = 4.2`, `COMEOVERHERE_RADIUS = 0.16`, `COMEOVERHERE_ANCHOR_OFFSET = 0.22`, `COMEOVERHERE_CAPTURE_DIST = 0.55`, `COMEOVERHERE_PULL_TIME = 0.7`, `COMEOVERHERE_MAX = 4`, `COMEOVERHERE_LINK_SPACING = 0.054`; `comeOverHerePullEase(t)` (smooth cubic ease-in-out 0→1 for the reel-in) |
| `src/wind.js` | Wind "weapon" constants + helpers: `WIND_COLOR` (autumn-leaf orange crystal), `WIND_DURATION = 20.0`, `WIND_FADE_IN = 0.8`, `WIND_FADE_OUT = 1.4`, `WIND_EMIT_END = 18.8`, `WIND_LEAVES_MAX = 460`, `WIND_SPAWN_RATE = 44`, `WIND_PREWARM = 56`, `WIND_SPEED = 0.55`, follow 0.6–1.0, fall speed 0.16–0.34 m/s, sway 0.07–0.18 m/s, size 0.065–0.13 m, life 8–14 s, `WIND_LEAF_COLORS` (six autumn colours: orange, amber, crimson, maple brown, golden yellow, rust); `windDirectionForAngle(angle)` (unit horizontal vector) and `windIntensityAt(age)` (fade in/out over 20 s) |
| `src/rift.js` | Rift weapon constants + helpers: `RIFT_COLOR` (deep rift-violet crystal), `RIFT_BOLT_SPEED = 20.0`, `RIFT_BOLT_RADIUS = 0.14`, `RIFT_BOLT_RANGE = 3.6`, `RIFT_BOLT_MAX = 4`, `RIFT_SIZE = 1.24` (tear billboard half-size, doubled from 0.62 → ~2.2 m tall), `RIFT_OPEN_TIME = 0.35`, `RIFT_HOLD_TIME = 2.2`, `RIFT_CLOSE_TIME = 0.6`, `RIFT_DURATION = 3.15`, `RIFT_SUCK_TIME = 0.95`, `RIFT_RIM_OFFSET = 0.12`; `riftOpenAmount(age)` (ease-out rip open → hold → smooth seal), `riftSuckEase(t)` (smooth 0→1 suction) and `riftSuckScale(t)` (size factor 1 → 0) |
| `src/spin.js` | Spin weapon constants + helpers: `SPIN_COLOR` (bright mint-jade crystal), `SPIN_SPEED = 14.0`, `SPIN_RADIUS = 0.18`, `SPIN_RANGE = 3.8`, `SPIN_BOLT_MAX = 6`, `SPIN_BOLT_SPIN = 26.0`, `SPIN_BOLT_SIZE = 0.22`, `SPIN_START_RATE = 4.0`, `SPIN_MAX_RATE = 64.0`, `SPIN_FLATTEN_TIME = 1.6` (seconds from hit to pop), `SPIN_DISK_SCALE = 0.04` (vertical scale of the flattened disc), `SPIN_AURA_SIZE = 2.3`, `SPIN_AURA_PAD = 0.18`; `spinRateAt(u)` (linearly accelerating angular speed 4 → 64 rad/s), `spinAngleAt(u, duration)` (integrated rotation angle θ = ω0·t + ½·α·t², 54.4 rad total), `spinFlattenEase(u)` (ease-in quadratic), `spinSquashAt(u)` (vertical scale 1 → 0.04) and `spinAuraAlpha(u)` (vortex aura fade in/out) |
| `src/dance.js` | Dance weapon constants + helpers: `DANCE_COLOR` (club-magenta crystal), `DANCE_BPM = 174`, `DANCE_BEAT = 60 / 174` (≈ 0.3448 s), `DANCE_DURATION = 8.0`, `DANCE_FADE_IN = 0.6`, `DANCE_FADE_OUT = 1.2`, `DANCE_HOP_HEIGHT = 0.16` (metres at the top of a hop, amplitude 1), `DANCE_SWAY = 0.16` (radians of rock); `danceIntensityAt(age)` (fade in / hold / fade out over 8 s), `danceBeatPhase(age, beat)` (0..1 inside the current beat), `danceHop(phase)` (parabolic 4p(1−p) bounce 0→1→0), `danceHopOffset(age, amp, beat)` (metres up) and `danceRollAngle(age, tilt, beat)` (rocking roll `sin(2π·phase)`) |
| `src/ascension.js` | Ascension weapon constants + helpers: `ASCENSION_COLOR` (heavenly lavender-white crystal), `ASCENSION_CEILING_HEIGHT = 3.0` (metres above the real floor), `ASCENSION_EXIT_MARGIN = 0.45` (metres above the ceiling before a planet vanishes), `ASCENSION_HOVER_TIME = 0.9`, `ASCENSION_RISE_TIME = 2.4`, `ASCENSION_DURATION = 3.3`, `ASCENSION_BEAM_FADE_IN = 0.35`, `ASCENSION_BEAM_FADE_OUT = 0.5`, `ASCENSION_BEAM_TOP = 1.5`, `ASCENSION_BEAM_WIDTH = 2.4`, `ASCENSION_BEAM_PAD = 0.16`; `ascensionBeamAlpha(age)` (beam fade in / hold / fade out), `ascensionProgress(age)` (0 during hover, linear 0..1 during the rise), `ascensionRiseEase(u)` (smoothstep ease-in-out), `ascensionPlanetY(age, startY, exitY)` (planet height over time) |
| `src/sakura.js` | Sakura weapon constants + helpers: `SAKURA_COLOR` (soft cherry-blossom pink crystal), `SAKURA_DURATION = 20.0`, `SAKURA_GROW_TIME = 1.4`, `SAKURA_FADE_OUT = 2.0`, `SAKURA_EMIT_END = 18.0`, `SAKURA_DISTANCE = 2.3` (metres ahead of the player), `SAKURA_TREE_HEIGHT = 2.3`, `SAKURA_TRUNK_HEIGHT = 1.05`, `SAKURA_CANOPY_BASE = 1.0`, `SAKURA_CANOPY_RADIUS = 1.15`, `SAKURA_PETAL_FALL_MIN/MAX = 0.12/0.3` m/s, `SAKURA_PETAL_RATE = 16`, `SAKURA_PETALS_MAX = 220`, `SAKURA_PREWARM = 44`, `SAKURA_PETAL_COLORS` (4 pastel pinks), `SAKURA_BOUNDS`; `sakuraGrowAt(age)` (ease-out-back growth 0 → 1 with a small overshoot over 1.4 s), `sakuraAlphaAt(age)` (fade in 0.25 s / hold / fade out 2 s), `sakuraTreeSpot(origin, dir, floorY)` (2.3 m along horizontal aim, straight ahead = −Z fallback, clamped to the room, on the real floor) and `sakuraModelMatrix(sakura)` (T · Ry(yaw) · S(grow)) |
| `src/disco.js` | Disco weapon constants + helpers: `DISCO_COLOR` (mirror-ball silver crystal), `DISCO_BPM = 120`, `DISCO_BEAT = 0.5`, `DISCO_BARS = 4`, `DISCO_LOOP_SECONDS = 8`, `DISCO_DURATION = 20.0`, `DISCO_FADE_IN = 0.8`, `DISCO_FADE_OUT = 1.0`, `DISCO_TILE_ROWS = 11`, `DISCO_TILE_COLS = 20`, `DISCO_BEAM_COUNT = 6`, `DISCO_BEAM_HEIGHT = 3.05`, `DISCO_BEAM_LENGTH = 3.1`, `DISCO_BEAM_RADIUS = 0.72`, `DISCO_BEAM_SPEED = 0.9`, `DISCO_BEAM_TILT = 0.42`, `DISCO_BEAM_SWING = 0.55`, `DISCO_BEAM_COLORS` (hot magenta, electric cyan, spotlight yellow, laser lime, tangerine, ultraviolet); `discoIntensityAt(age)` (0 → 1 over 0.8 s, holds, fades out over the final 1 s, 0 at 20 s), `createDiscoStyle(seed, tint)` (per-planet mirror-ball `{ seed, tint }`), `buildDiscoBeams(age, floorY, seed)` (six coloured spotlight cones: apex, unit axis pointing down into the room, length, radius, colour, seed — apexes circle the play area while each lean swings), `discoBeamMatrix(beam)` (unit cone → apex translation, −Y → axis, radius/length scale) |
| `src/glitch.js` | Glitch weapon constants + helpers: `GLITCH_COLOR` (electric glitch-teal crystal), `GLITCH_BOLT_SPEED = 22.0`, `GLITCH_BOLT_RADIUS = 0.14`, `GLITCH_RANGE = 5.5`, `GLITCH_BOLT_MAX = 6`, `GLITCH_BOLT_SIZE = 0.2`, `GLITCH_TURN_ANGLE = π/2` (90°), `GLITCH_AXES = ['x', 'y', 'z']`, `GLITCH_BASE_INTENSITY = 0.7`, `GLITCH_BURST_INTENSITY = 0.5`, `GLITCH_BURST_DECAY = 0.7`; `glitchIntensityAt(age)` (persistent base + exponentially decaying burst) and `applyGlitchHit(planet, rng)` (picks a random axis + sign, adds ±90° to `planet.glitchRotX/Y/Z`, creates/refreshes `planet.glitch` and returns it) |
| `src/misterfreeze.js` | Mister Freeze weapon constants + helpers: `FREEZE_COLOR` (glacier-frost crystal), `FREEZE_BEAM_GROW_TIME = 0.35`, `FREEZE_ICICLE_GROW_TIME = 0.32`, `FREEZE_DURATION = 1.8`, `FREEZE_ICICLE_COUNT = 16`, `FREEZE_ICICLE_MIN_LEN = 0.55`, `FREEZE_ICICLE_MAX_LEN = 1.05`, `FREEZE_ICICLE_MIN_WIDTH = 0.075`, `FREEZE_ICICLE_MAX_WIDTH = 0.125`, `FREEZE_BEAM_WIDTH = 0.02`, `FREEZE_BEAM_END_WIDTH = 0.045`, `FREEZE_BEAM_COLOR`, `FREEZE_ICE_PALETTE`, `FREEZE_ICE_CORE`, `FREEZE_PLANET_SHARD_COUNT = 28`, `FREEZE_SHIP_SHARD_COUNT = 18`, `FREEZE_SHARD_GRAVITY = 3.6`, `FREEZE_SHARD_LIFE_MIN = 2.2`, `FREEZE_SHARD_LIFE_MAX = 3.4`, `FREEZE_SHARD_BOUNCE = 0.38`; `freezeBeamGrowAt(age)` (0..1 cubic ease-out over `FREEZE_BEAM_GROW_TIME`), `freezeIcicleGrowAt(age, delay, growTime)` (0 before the delay, cubic ease-out growth), `freezeIcicleDelay(t)` (start time increasing from middle t = 0 to base t = 1; every icicle finishes before the shatter), `createFreezeIcicles(rng, radius, count)` (stratified random lower-hemisphere icicles sorted middle → base with azimuth, downward lean direction, length/width, delay, grow = 0 and seed), `freezeIcicleAnchor(cx, cy, cz, radius, ic)` (anchor on the surface at 0.92 × radius) and `freezeIcicleMatrix(ic, cx, cy, cz, radius)` (T · [u·W, −d·L·grow, v·W] · S, maps the unit icicle base to the anchor and tip along the downward direction) |
| `src/buzzswarm.js` | Buzz Swarm weapon constants + helpers: `BUZZ_COLOR` (lime-green crystal), `BUZZ_LIME_COLOR`, `BUZZ_LIME_CORE`, `BUZZ_LIME_PALETTE`, `BUZZ_BEE_COUNT = 24`, `BUZZ_FLY_TIME = 0.85`, `BUZZ_STING_TIME = 1.7`, `BUZZ_STING_TOTAL = 2.55`, `BUZZ_STING_INTERVAL = 0.14`, `BUZZ_LIME_RAMP = 0.45`, `BUZZ_BEE_SIZE = 0.05`, `BUZZ_BEE_MIN_SIZE = 0.038`, `BUZZ_BEE_MAX_SIZE = 0.058`, `BUZZ_SPAWN_SPREAD = 0.24`, `BUZZ_ORBIT_CLEARANCE = 0.06`, `BUZZ_SWARM_MAX = 8`; `buzzFlyProgress(age)`, `buzzFlyEase(t)` (smoothstep), `buzzSwarmPhaseAt(age)` ('flying' → 'stinging' → 'done'), `buzzLimeIntensityAt(stingAge)` (0 → 1 smooth ramp over `BUZZ_LIME_RAMP`), `createBuzzBees(rng, count)` (random muzzle offsets + orbit latitude/longitude/direction/speed/scale + wobble/lunge params), `buzzOrbitOffset(bee, stingAge, radius)` (orbit shell offset with inward lunge pulses) and `beeModelMatrix(bee)` (T · Ry(yaw) · Rx(pitch) · Rz(roll) · S(size), local +Z head) |
| `src/roboto.js` | Roboto weapon constants + helpers: `ROBOTO_COLOR` (mecha cobalt crystal), `ROBOTO_SCALE = 0.45`, `ROBOTO_SPAWN_TIME = 0.30`, `ROBOTO_DASH_TIME = 0.40`, `ROBOTO_WINDUP_TIME = 0.12`, `ROBOTO_PUNCH_TIME = 0.28`, `ROBOTO_RECOVER_TIME = 0.55`, `ROBOTO_IMPACT_AGE = 0.82`, `ROBOTO_PUNCH_END = 0.98`, `ROBOTO_TOTAL_TIME = 1.53`, `ROBOTO_ENTRY_SIDE_MIN/MAX = 1.0/1.3` (player's left/right side entry distance), `ROBOTO_ENTRY_FORWARD = 0.3`, `ROBOTO_ENTRY_DROP = 0.22`, `ROBOTO_PUNCH_STANDOFF = 0.24`, `ROBOTO_ARM_WINDUP = -0.35`, `ROBOTO_ARM_EXTEND = 0.36`, `ROBOTO_RECOVER_LIFT = 0.85`, `ROBOTO_MAX_ACTIVE = 6`; `robotoPhaseAt(age)` ('spawn' → 'dash' → 'punch' → 'recover' → 'done'), `robotoSpawnScaleAt(age)` (ease-out-back pop-in 0.01 → 1), `robotoDashEase(t)` (smoothstep), `robotoArmPoseAt(age)` (neutral → wind-up to negative → +1 at impact → hold → retract), `robotoRecoverLiftAt(age)`, `robotoAlphaAt(age)` (fade during lift-off) and `robotoModelMatrix(r)` (T · Ry(yaw) · Rx(pitch) · Rz(roll) · S(scale), local +Z facing/punch direction) |
| `src/cubeworld.js` | Cube World weapon constants + helpers: `CUBE_COLOR` (blocky tangerine crystal), `CUBE_MORPH_TIME = 0.45`, `CUBE_MORPH_STAGGER = 0.16`, `CUBE_HALF_EXTENT = 0.84`, `CUBE_WORLD_MAX_PLANETS = 4` (only the first 4 planets become cubes; later spawns return to regular spheres); `cubeMorphAt(age, delay, morphTime)` (smoothstep 0..1 sphere → cube) and `createCubeState(seed, delay, instant)` (`{ age, delay, morph, seed }`, instant = already-cubed planet) |
| `src/abundance.js` | Abundance weapon constants + helpers: `ABUNDANCE_COLOR` (gold crystal), `ABUNDANCE_DURATION = 5.0`, `ABUNDANCE_LINGER = 4.0`, `ABUNDANCE_TOTAL = 9.0`, `ABUNDANCE_FADE_TIME = 1.0`, `ABUNDANCE_SPAWN_RATE = 22`, `ABUNDANCE_MAX_COINS = 120`, `ABUNDANCE_SKY_HEIGHT = 3.0`, `ABUNDANCE_SKY_JITTER = 0.45`, `ABUNDANCE_AREA_HALF_X = 2.4`, `ABUNDANCE_AREA_MIN_Z = -3.6`, `ABUNDANCE_AREA_MAX_Z = 2.2`, `ABUNDANCE_COIN_RADIUS = 0.065`, `ABUNDANCE_COIN_THICKNESS = 0.22`, `ABUNDANCE_COIN_HALF_THICKNESS`, `ABUNDANCE_COIN_COLLIDER = 0.045`, `ABUNDANCE_GRAVITY = 4.2`, `ABUNDANCE_FLOOR_RESTITUTION = 0.42`, `ABUNDANCE_WALL_RESTITUTION = 0.35`, `ABUNDANCE_PLANET_RESTITUTION = 0.58`, `ABUNDANCE_COIN_RESTITUTION = 0.16`, wall bounds, `ABUNDANCE_MAX_STEP = 1/120`, `ABUNDANCE_MAX_SUBSTEPS = 4`; `abundanceAlphaAt(age)` (fade-out over the last second), `createAbundanceCoin(rng, floorY)` and `abundanceCoinModelMatrix(c)` (T · Ry · Rx · Rz · S(radius)) |
| `src/lightning.js` | Lightning chain-bolt math: `LIGHTNING_FUSE_TIME = 5.0`, `LIGHTNING_EXTEND_TIME = 0.22`, `LIGHTNING_ARC_LIFE`, `LIGHTNING_SEGMENTS = 22`, `LIGHTNING_COLOR`, `LIGHTNING_BOLT_COLOR`, `LIGHTNING_HOT_COLOR`; `lightningExtendProgress(arc)` and `lightningBoltPoints(arc, time)` (animated jagged 3D bolt extending from source to target, perpendicular jitter with fixed endpoints, reshaping ~18 Hz) |
| `src/imploder.js` | Imploder gravity-well math: `IMPLODER_IMPLODE_TIME = 2.4`, `IMPLODER_EXPLODE_TIME = 1.2`, `IMPLODER_LIFE = 3.6`, `IMPLODER_SPAWN_PAUSE`, `IMPLODER_STAR_FADE_TIME = 1.6`, `IMPLODER_SWIRL = 2.2`, `IMPLODER_STAR_BURST = 2.6`, `IMPLODER_SHELL_START_RADIUS = 4.6`, `IMPLODER_BURST_RADIUS = 6.5`, `IMPLODER_COLOR` / `IMPLODER_BURST_COLOR`; `createImploder`, `imploderTargetPosition` (per-target spherical spiral suction), `imploderStarTransform` (star suction + outward burst, mirrored in GLSL), `imploderShellRadius` / `imploderShellOpacity` |
| `src/ships.js` | Spaceship enemy definitions (`SHIP_TYPES`: Dart / Bulwark / Orbiter with HP, score, hit radius, speed range, engine exhaust offsets + `exhaustColor` + `thrusterWidth`, explosion palette), avoidance + tween constants (`SHIP_AVOID_*`, `SHIP_LATERAL_SPEED`, `SHIP_STEER_GAIN`, `SHIP_LATERAL_ACCEL`, `SHIP_TURN_RATE`, `SHIP_BANK_GAIN`, `SHIP_BANK_MAX`, `SHIP_BANK_SMOOTH`, `SHIP_TWEEN_SUBSTEP`), thruster-trail timing (`SHIP_TRAIL_LIFE`, `SHIP_TRAIL_STEP`) and ship basis / model-matrix / local-to-world helpers |
| `src/ship-geometry.js` | Procedural low-poly meshes for the three differently shaped spaceships (position, normal, colour, glow flag per vertex) |
| `src/planet-orientation.js` | Shared planet orientation matrix `planetOrientationMatrix(planet)` — the exact linear part of `SceneRenderer.planetModel` (glitch turns `Rx/Ry/Rz`, dance roll, Spin vertical squash + extra spin, tilt, continuous spin); used by the renderer's mushroom attachment transform and by `plantMushroom` (inverted) to convert world-space impact normals into planet-local object space |
| `src/game.js` | Planets (**32 procedural types**, **3 HP + damage system**), **spaceship enemies** (spawn timer, slow flight paths, thruster trail history, raycast/hit handling, `destroyShip()`), **weapon powerups** (10 s spawn timer, crystal placement, pickup, weapon state/ammo/cooldowns), scoring, respawn queue, hit-test/free-space/fallback spot selection, hitscan blaster, `fire()` for every weapon (incl. `fireImploder`: captures every planet + spaceship into `game.imploder`, updates spiral suction + target shrink, detonates them outward at 2.4 s with 2.4× debris power, holds spawns for 3.6 s and bumps `starRegenVersion` at the end so the app regenerates stars) (triggers `explosions.spawn`, `debris.shatter`, smoke trail, annihilator wave, nuclear sound; planet spawns blocked until the annihilator wave stops), **triple missile** (`fireTripleMissile`: identical to the homing missile — same `pickHomingTarget`, `spawnMissile`, smoke, audio and spiral guidance — but spawns 3 missiles on a circle around the muzzle 15 cm apart (radius `TRIPLE_MISSILE_RADIUS = 0.15 / √3`), offset along the `basisFromDir` right / up vectors with the up vector normalised; each missile gets 2 launcher smoke puffs; `audio.missile()` once per volley; 3 volleys per crystal), **flamethrower** (`fireFlamethrower`, `ignitePlanet`/`igniteShip`, burning countdown, `FLAME_BURN_TIME = 2 s`, burning explosions, `FlameSprites` jet/burn emission), **banana** (`fireBanana`, one-hit planet/ship kill via `proj.kind === 'banana'`, `onBananaBounce` → `audio.boing(bounceCount)` + golden sparkles, `onBananaExpire` poof), **comet** (`fireComet`, one-shot planet/ship kill via `proj.kind === 'comet'` with 1.35× blast power + icy sparkle burst, comet tail sparkle particles emitted each frame), **watermelon** (`fireWatermelon`, `shatterWatermelon` via `DebrisSystem.shatter` with the watermelon palette/shader look, one-shot planet/ship kill via `proj.kind === 'watermelon'`, `onWatermelonSplat` red/green juice bursts + `audio.watermelon()`, `WATERMELON_TYPE = 100`, `WATERMELON_PATTERN = 14`, `WATERMELON_PALETTE`), **sticky bomb** (`fireStickyBomb`, `STICKY_FUSE_TIME = 3 s`, `STICKY_EXPLOSION_SCALE = 2`, `STICKY_BLAST_POWER = 2`, `STICKY_CHAIN_RADIUS = 2.5 m`, `explodeStickyTarget` — destroys the target with 2× fireball/particle/debris blast and calls `spawnStickyFragments` — aimed fragments at nearby objects + radial spray; projectile `onStickyExplode`/`onStickyShardHit` callbacks continue the chain), **basketball** (`fireBasketball`, `BASKETBALL_TYPE = 101` / `BASKETBALL_PATTERN = 15` / `BASKETBALL_PALETTE`, `onBasketballBounce` → `audio.basketball(kind, impactSpeed)`, **`updatePlanetPhysics`** — knocked planets carry `vx/vy/vz`: gravity `PLANET_GRAVITY = 5.5`, bounce off the real floor `floorY + radius` (restitution 0.55, dust), room walls/ceiling (0.6) and each other (`PLANET_PLANET_RESTITUTION = 0.7`), settling to rest; basketball hits never call damage/destroy/score), `fireBeerBottle` (spawns bottle + `audio.beerThrow`), `onBeerShatter` (spawns shards + liquid burst, plays `audio.beerShatter`, deals 1 damage to planets / destroys ships, floor harmless), `spawnBeerShatter` (18 amber/cream glass shards with outward radial + normal + throw velocity, random tumbling spins, 38 golden beer droplets + 12 pale foam particles + golden splash burst), `updateGlassShards` (gravity 7.5, floor bounce restitution 0.35 with friction/spin damping, wall/ceiling limits, lifetime cleanup), `fireProteinBar` / `spawnProteinCrumbs` / `updateProteinBar` (harmless joke "weapon": starts the three-bite eating sequence, scatters 6 chocolate/core crumbs per bite with `audio.proteinChomp(1..3)`, then hides the bar, starts the blue filter with `audio.proteinChomp(4)`, tracks `blueAge` / `blueIntensity` via `proteinBlueIntensity` and clears `game.proteinBar` after 12.1 s; reset clears it), `fireCupidArrow` / `cupidStrike` / `updateCupid` / `spawnLoveHeart` / `spawnHeartAbove` / `spawnHeartBurstOver` / `spawnHeartPuff` / `updateLoveHearts` (Cupid: arrow spawn + `audio.cupid()`, nearest-planet partner selection, planets marked `planet.cupid = { partnerId, state, arrived, ... }` drift at 0.2 m/s toward `partnerId` until centre distance = radii + 0.012 m, knockback zeroed while in love, 12-heart bursts over both planets on impact + 8-heart bursts on arrival + steady per-planet heart timers, hearts flutter upward/fade and are capped at 220, love ends quietly when the partner disappears; reset clears `loveHearts`), `fireBoomerang` + `onBoomerangHit` / `onBoomerangCatch` / `onBoomerangSplat` callbacks (spawns the loop from 0.32 m in front of the player + `audio.boomerang()`, `damagePlanet(..., 1, ...)` at most once per target per throw, destroys ships, catch spawns a turquoise sparkle burst + `audio.boomerangCatch()`, floor splat plays `audio.hit()`), `fireFlood` (also resets `fish: []`, `dolphins: []`, `fishAcc`, `dolphinAcc`, `spawnedFish`, `spawnedDolphins`; `updateFlood` calls `updateFloodFauna(f, dt)`) / `fireSnow` / `fireRain` / `spawnSnowflake` / `spawnRainDrop` / `updateWeather` / `updateFlood` / `updateSnow` / `updateRain` (harmless weather "weapons": Flood starts `game.flood` below `floorY` and animates depth via `floodDepthAt` / `floodAlphaAt` up to 1.35 m then back down and clears after 13.6 s with `audio.flood()`; Snow starts `game.snow` with 52 prewarmed flakes + up to 460 flakes emitted at 54/s across the whole room, slow 0.32–0.62 m/s fall with sway/rotation, 20 s duration, `audio.snow()`; Rain starts `game.rain` with 70 prewarmed drops + up to 380 drops emitted at 540/s across the whole room, fast 7.2–10.6 m/s fall, length/width/alpha, floor expiry, 20 s duration, `audio.rain()`; `floorY` updated from `ctx.floorY` each frame; reset clears all three), `updateFloodFauna` / `createFloodCreature` / `swimFloodCreatures` (spawns up to 18 fish at 5/s once `depth ≥ FISH_SPAWN_DEPTH` and 4 dolphins at 1.2/s once `depth ≥ DOLPHIN_SPAWN_DEPTH`, during rising/holding only — never when subsiding; new creatures are placed strictly below `f.level`; each frame every creature orbits its horizontal ellipse at a fraction of the current water depth with bob / pitch / roll, y clamped to `floodFaunaYRange` = [floorY + minHeight, level − clearance], fades in over 0.25 s; when subsiding nothing spawns, the shrinking water column carries them down, `floodFaunaFade` fades them out and they are removed once the water is no deeper than clearance + floor margin, before the water clears), `fireGlitch` / `glitchPlanet` / `updateGlitch` + `onGlitchBoltHit` (spawns a 22 m/s glitch dart 34 cm ahead + `audio.glitch()`; on a planet hit calls `applyGlitchHit(planet, rng)` — random axis x/y/z + random sign, ±90° added to `glitchRotX/Y/Z`, creates/refreshes `planet.glitch = { seed, age, hits, axis, sign, turn }`, plays `audio.glitchHit()` + a teal burst; `updateGlitch` ages every glitch state each frame; harmless — no damage/score/debris), `fireMisterFreeze` / `updateFreezes` / `explodeFreezeTarget` / `spawnIceShards` / `updateIceShards` + `freezes` / `freezeNextId` / `iceShards` (Mister Freeze: 3 rays per crystal, same nearest planet/ship raycast; on hit sets `planet.frozen = true` + `freezeBobY` (holding its current bob) or `ship.frozen = true`, stops planet knockback/Cupid/Roodooken pushes and creates `{ id, target, targetKind, age, duration, beamGrowTime, beamGrow, x0/y0/z0, x1/y1/z1, cx/cy/cz, radius, icicles, seed }` with `createFreezeIcicles(rng, radius, icicleCount)`; `updateFreezes` drops rays whose target vanished, ages every ray, sets `beamGrow = freezeBeamGrowAt(age)` and each icicle's `grow = freezeIcicleGrowAt(age, delay)`, and at `age >= duration` calls `explodeFreezeTarget`: spawns 28 planet / 18 ship ice shards, two frost colour bursts, calls `destroyPlanet` / `destroyShip` with `{ ice: true, power: 1.25 }` (skips fireball sprites and `debris.shatter` / `shatterShip`, uses `FREEZE_ICE_PALETTE` and `AudioFx.freezeShatter()`, +100 / +150), with frozen planets skipped by spin/burn, planet physics, mushroom growth, Cupid, Roodooken pushes and Dance, and frozen ships skipped by `updateShips` and burning timers; `updateIceShards` applies drag, gravity, tumbling Euler angles, floor bounce and fade-out), , `fireBuzzSwarm` / `updateBuzzSwarms` / `explodeBuzzTarget` / `buzzTargetCenter` / `setBeePose` / `emitBuzzSting` + `buzzSwarms` / `buzzNextId` / `lime` (Buzz Swarm: one flock per crystal, same nearest planet/ship raycast; creates `BUZZ_BEE_COUNT` bees around the muzzle with `createBuzzBees(rng, bees)`, stores `{ id, target, targetKind, age, flyTime, stingTime, phase, bees, radius, cx/cy/cz, seed, stings, dir }`; `updateBuzzSwarms` moves the flock along smoothstep flight paths toward the live target centre (tracking flying ships), switches to `phase = 'stinging'` at `flyTime`, creates `target.lime = { age, intensity, seed }`, ramps `intensity = buzzLimeIntensityAt(stingAge)`, emits lime sting particles + `AudioFx.buzzSting()` every `BUZZ_STING_INTERVAL`, positions every bee with `buzzOrbitOffset` + jitter, and at `flyTime + stingTime` calls `explodeBuzzTarget`: two lime colour bursts + `destroyPlanet` / `destroyShip` with `{ lime: true }` (normal debris/fireball, +100/+150, `BUZZ_LIME_PALETTE` for dust), clearing `target.lime`; drops swarms whose target vanished by other means), , `fireRoboto` / `robotoImpact` / `updateRobotos` + `robotos` / `robotoNextId` (Roboto: one robot per crystal, **planet-only raycast** — spaceships are ignored, and if no planet is hit the ammo is consumed/wasted with the launch sound, no robot spawns and no score/explosion; enters from the player's left or right side with random `rng.sign()` (`entrySide` ±1) and `ROBOTO_ENTRY_SIDE_MIN/MAX = 1.0–1.3 m` lateral distance, `ROBOTO_ENTRY_FORWARD = 0.3 m`, `ROBOTO_ENTRY_DROP = 0.22 m`, stores `{ id, target, targetKind, age, spawnX/Y/Z, entrySide, entrySideDistance, anchorX/Y/Z, lastCx/Cy/Cz, radius, x/y/z, yaw/pitch/roll, scale, alpha, armPose, phase, impactDone, targetHit, seed, dir }`; `updateRobotos` tracks the planet centre, smoothstep-dashes from the side entry point to the punch standoff, faces the planet, sets `scale = ROBOTO_SCALE * robotoSpawnScaleAt(age)`, `armPose = robotoArmPoseAt(age)`, `alpha = robotoAlphaAt(age)`, lifts off with `robotoRecoverLiftAt(age)`, and at `age >= ROBOTO_IMPACT_AGE` calls `robotoImpact`: gold/blue contact bursts + `AudioFx.robotoPunch()` + `destroyPlanet` with `{ power: 1.65, fireballSize, explosionScale: 1.25 }` (normal Voronoi debris + fireball, +100; no-op if the planet vanished), then removes the robot at `ROBOTO_TOTAL_TIME`; `reset` clears `robotos` / `robotoNextId`), `fireCharlie` / `emitCharlieBark` / `updateCharlie` + `charlies` / `charlieNextId` (Charlie: one bulldog per crystal spawned on the real floor `o + horizontal(d) × 1.25` m facing the player, clamped inside the room; stores `{ id, x, y, z, yaw, age, duration, alpha, scale, barkTimer, barkPulse, barkOpen, barks, wagPhase, wag, scared, target, targetId, chasing, lastBarkTarget, lastBarkTargetId, seed }`; returns `{ fired: true, weapon: 'charlie', charlie, sourceId }`, plays `audio.charlie()` (fallbacks `audio.bark(2, 1)` then `audio.shoot()`) and consumes the 1 ammo; `emitCharlieBark(c, target = null)` spawns 5 pale breath puffs from `charlieMouthPosition` aimed at the target planet; `updateCharlie(dt)` decays every planet's `charlieFear` with `charlieFearAfter` and clears `charlieScared` every frame (even with no Charlie), then for each Charlie: ages/fades on the floor, picks the nearest eligible planet, turns toward it via `charlieTurnToward(c.yaw, atan2(dx, dz), CHARLIE_TURN_RATE × dt)`, chases it at `CHARLIE_CHASE_SPEED = 0.48 m/s` stopping `CHARLIE_STOP_DISTANCE = 0.55 m` short (clamped inside room), barks at it when within `CHARLIE_BARK_RANGE = 2.6 m` (0.3 s timer then every 1.6 s; mouth `barkOpen = charlieBarkOpenAt`, `audio.bark(2, 1)`, `emitCharlieBark(c, target)`, records `lastBarkTarget` / `lastBarkTargetId`); every planet within `CHARLIE_SCARE_RADIUS` hears the bark and gets `charlieFear = 1` + `charlieScared = 1`; planets within the radius flee horizontally at `charlieFearSpeed(fear, dist)` (0.22 m/s baseline → 0.62 m/s panicked) with `charlieScareFactor` falloff, clamped to the room bounds; `reset` clears `charlies` / `charlieNextId`), `fireDumpling` / `updateDumpling` + `dumplingActive` / `dumpling` (Dumpling: one harmless makeover + bouncy dumpling per trigger pull; `fireDumpling` spawns a `kind: 'dumpling'` bouncy projectile through `projectiles.spawnBasketball` with the exact Basketball physics constants and `{ push: BASKETBALL_PLANET_PUSH, pop: BASKETBALL_PLANET_POP, restFloor/Target/Wall }`, sets `dumplingActive = true` and `dumpling = { age: 0, duration: 20 }`, gives every planet `planet.dumpling = createDumplingStyle(seed)` and every ship `ship.dumpling = createDumplingStyle(seed)` with a `DUMPLING_STEAM_COLOR` burst at each, plays `audio.dumpling()` (fallback `audio.shoot()`) and consumes 1 of 3 ammo; returns `{ fired: true, weapon: 'dumpling', dumpling, planets, ships, sourceId }`; `spawnPlanet` / `spawnShip` apply `dumpling` while `dumplingActive`; `updateDumpling(dt)` ages the timer and at 20 s clears `dumpling`, `dumplingActive`, `planet.dumpling` and `ship.dumpling` (other makeovers untouched); `onBasketballBounce` plays `audio.dumplingBounce(kind, impactSpeed)` for `ball.kind === 'dumpling'` (fallback basketball then hit), harmless; `reset` clears `dumplingActive` / `dumpling`), `fireNuke` / `updateNukes` + `nukes` / `nukeNextId` (Nuke: one 1-ammo detonation per crystal; ground zero = floor under raycast planet/ship or `o + d × 2.4` m clamped inside the room; sets `spawnPause = 4 s` / `spawnTimer = 0.05`, drops Spin/Ascension flags, pushes `{ id, x, y, z, age: 0, duration: 14, radius: 5, seed, destroyed }` (cap 3), spawns a 2.1 m fireball, colour bursts and 26 radial dust/fire puffs + 18 rising embers, destroys every planet/ship within 5 m with fireballSize 1.9 / power 1.8 / explosionScale 1.45, plays `audio.nuke()` (fallback shoot + explode, never the Annihilator nuclear sample), consumes the 1 ammo and returns `{ fired: true, weapon: 'nuke', nuke, x, y, z, radius, planetsHit, shipsHit, hitCount, targetKind, sourceId }`; `updateNukes(dt)` ages clouds and removes them at 14 s; `reset` clears `nukes` / `nukeNextId`), `fireCubeWorld` / `updateCubeWorld` + `cubeWorldActive` / `cubeWorldCubed` / `planet.cubeWorld` (Cube World: one harmless makeover per crystal capped at `CUBE_WORLD_MAX_PLANETS = 4`; counts existing cubed planets, gives up to 4 planets in play `createCubeState(seed, rng.range(0, stagger))`, playing `AudioFx.cubeWorld()` + small cube-colour bursts; sets `cubeWorldActive = cubed < 4`; `spawnPlanet` gives future planets `createCubeState(seed, 0, true)` and increments `cubeWorldCubed` only while `cubeWorldActive` and under 4, turning `cubeWorldActive` off at 4 so later planets spawn as regular spheres; `updateCubeWorld` advances `age` and sets `morph = cubeMorphAt(age, delay)`; reset clears `cubeWorldActive` and `cubeWorldCubed`), `fireSuperShotgun` (Super Shotgun: the regular Shotgun firing path repeated `def.shots = 4` times per trigger pull — each of the four shots spawns `def.pellets = 7` `kind: 'pellet'` bullets with an independent random cone direction inside `def.spread = 0.115` rad, speed `def.speed = 22` m/s × 0.86–1.14 and life `def.life = 0.55` s × 0.9–1.1 via the same `spawnBullet` options as the Shotgun, so one trigger pull = 28 pellets; emits 4 muzzle dust puffs, plays `audio.superShotgun()` (falling back to `audio.shotgun()` then `audio.shoot()`), consumes 1 ammo and returns `{ fired: true, weapon: 'supershotgun', shots: 4, pellets: 7, totalPellets: 28, sourceId }`; 8 ammo × 4 shots = 32 shots = 224 pellets, then blaster), `fireDualLasers` (Dual Lasers: builds the muzzle centre `DUAL_LASERS_MUZZLE_FORWARD = 0.06` m ahead of the aim origin, calls `dualLaserMuzzles(center, basisFromDir(d).right, def.spacing = 0.12)` for the two parallel muzzles exactly 12 cm apart, spawns two `kind: 'laser'` bullets with identical direction `d` and speed `def.speed = 36` m/s (life 0.5 s, radius 0.02, red colour, 1.1 m tracer, 0.036 m glow width), emits a muzzle dust puff at each muzzle, calls `audio.dualLasers()` (falling back to `audio.shoot()`), consumes 1 ammo and returns `{ fired: true, weapon: 'duallasers', bolts: 2, spacing: 0.12, sourceId }`; 100 ammo → blaster after the 100th pull), `fireQuadLaser` (Quad Laser: builds the muzzle centre `QUAD_LASER_MUZZLE_FORWARD = 0.06` m ahead of the aim origin, calls `quadLaserMuzzles(center, basisFromDir(d).right, basisFromDir(d).up, def.spacing = 0.15)` for the four corners of a 15 cm × 15 cm square centred on the aim line, spawns four `kind: 'quadlaser'` bullets with identical direction `d` and speed `def.speed = 36` m/s (life 0.5 s, radius 0.02, electric-purple outer-glow colour `QUAD_LASER_BOLT_COLOR`, 1.1 m tracer, 0.036 m glow width), emits a muzzle dust puff at every corner, calls `audio.quadLaser()` (falling back to `audio.shoot()`), consumes 1 ammo and returns `{ fired: true, weapon: 'quadlaser', bolts: 4, spacing: 0.15, sourceId }`; 100 ammo → blaster after the 100th pull), `fireSinewavenator` (Sinewavenator: uses `basisFromDir(d)` for the forward/right/up axes, places the wave origin `SINEWAVENATOR_MUZZLE_FORWARD = 0.34` m ahead of the player and shifted `SINEWAVENATOR_SIDE_OFFSET = 0.22` m to the right along the aim's right axis (so the green beaded sine curve is clearly visible sweeping in from the side from the shooter's viewpoint) and spawns one `projectiles.spawnSinewavenator(waveOrigin, d, up, { speed: def.speed = 9, life: def.life = 0.65, amplitude: def.amplitude = 0.28, wavelength: def.wavelength = 1.1, phase, radius: def.radius = 0.14, damage: def.damage = 1, color: SINEWAVENATOR_CIRCLE_COLOR })`, alternating `sineWavePhase` 0 ↔ π so consecutive shots weave opposite ways; emits a muzzle dust puff + a green head circle sprite, calls `audio.sinewavenator()` (falling back to `audio.shoot()`), consumes 1 ammo and returns `{ fired: true, weapon: 'sinewavenator', phase, amplitude, wavelength, speed, sourceId }`; 12 ammo → blaster), `emitSinewavenatorTrails` (called every `Game.update` after `projectiles.update`: for each `kind: 'sinewavenator'` bullet, emits green circle point-sprites (`addParticle` with `SINEWAVENATOR_CIRCLE_COLOR = [0.12, 0.95, 0.36]`, size `SINEWAVENATOR_TRAIL_SIZE = 0.06`, alpha 1.1, zero velocity, 0.8 s life) at exact `sinewavenatorPoint` positions every `SINEWAVENATOR_TRAIL_SPACING = 0.085` m up to the bullet's current `dist`, plus a larger bright green head circle at the bullet position; reset restores `sineWavePhase = 0`), `fireStarPower` (Star Power: picks the current Sun type from `starPowerSunIndex` 0 → `Yellow Sun`, 1 → `Green Sun`, 2 → `Red Sun`, advances it with `nextStarPowerSunIndex`, spawns the Sun `STAR_POWER_MUZZLE_FORWARD = 0.55` m ahead via `projectiles.spawnSun(center, d, { typeIndex, speed: 8, life: 1.1, radius: 0.4, seed, spin })`, emits sun-coloured bursts, calls `audio.starPower(typeIndex)` (falling back to `audio.shoot()`), consumes 1 ammo and returns `{ fired: true, weapon: 'starpower', sunType, sunName, sunTypeIndex, sunColor, diameter: 0.8, radius: 0.4, sourceId }`; `setWeapon('starpower')` and `reset` restore `starPowerSunIndex = 0`; 3 ammo → blaster), `onSunHitPlanet` (destroys the planet instantly with full `PLANET_HP` damage via `damagePlanet(planet, PLANET_HP, hitPoint, dir, { fireballSize: 1.55, power: 1.5, explosionScale: 1.35 })`, plays `audio.explode()` and emits two bursts in the Sun's colours), `onSunHitShip` (instantly destroys the ship via `destroyShip(..., { power: 1.35 })` + colour bursts), `onSunHitPowerup` (collects the crystal) and `onSunExpire` (harmless coloured burst at max range or on the floor), `fireFan` (Fan: each held wind tick spins the blades up with `fanSpinStep`, updates `fan.spinNorm` / `fan.pushStrength`, calls `pushWithFanWind(origin, d, fan.pushStrength, def.cooldown)` from `FAN_MUZZLE_FORWARD = 0.45` m ahead, emits `FAN_WIND_STREAK_COUNT = 3` pale-blue wind-streak particles with drag, plays `audio.fan(fan.spinNorm, fan.pushStrength)` (falling back to `audio.shoot()`), consumes 1 ammo and returns `{ fired: true, weapon: 'fan', spin, spinNorm, strength, pushed, sourceId }`; 100 ammo → blaster), `pushWithFanWind(origin, d, strength, dt)` (tests every planet, ship, powerup, Star Power sun and loose debris chunk with `fanWindHit`: objects in the 4.6 m / 0.52 rad cone get wind acceleration `FAN_PUSH_ACCEL × strength × falloff × dt` along the blended forward+radial push direction — planets add to `vx/vy/vz`, ships accumulate `fanVx/vy/vz` (with `FAN_SHIP_PUSH_SCALE = 0.9`), powerups accumulate `fanVx/vy/vz` (`1.15`), suns shift their position directly (`FAN_SUN_PUSH_FACTOR = 0.18 × 1.4`), debris chunks add to their rigid-body velocity (`1.2`); frozen / Rift-sucked / Spinning planets and ships are skipped; returns the number of objects pushed), `updateFan(dt)` (per-frame: `fan.held = weapon.type === 'fan'`, raise the held fan into view at 5/s, decay spin at `FAN_SPIN_DECAY = 48` rad/s² after `FAN_SPIN_DECAY_DELAY = 0.18` s (to idle while held, to 0 when lowered), advance `fan.angle += spin × dt`, integrate and damp ship `fanOffX/Y/Z` (`FAN_OBJECT_DAMP = 1.8`) and powerup `x/y/z` on their fan velocities, clamped to the room bounds), `cleanPlanet(planet, hitPoint, amount)` (Power Spray: `planet.clean = powerSprayCleanAfter(planet.clean, 1, amount)` clamped 0..1, washes airbrush `paint` down by `POWER_SPRAY_PAINT_REMOVED = 0.25` per hit, clears `kitty` / `disco` / `glitch` makeovers so the clean surface shows, spawns `cleanSplash` bursts and returns the new clean value; never damages), `cleanShip(ship, hitPoint, amount)` (same for `ship.clean` + washing off `ship.paint`, returns clean; never damages), `cleanSplash(pos)` (two colour bursts in `POWER_SPRAY_SPLASH_COLOR` + near-white sparkle), `firePowerSpray` (Power Spray: from the muzzle `o + d × 0.12` m, spawns `def.droplets = 3` `kind: 'waterdrop'` bullets per 0.06 s tick in a 0.09 rad cone with speed `12 × 0.88–1.12`, life `0.4 × 0.85–1.12` s, radius 0.1, drag 1.4, `buoyancy: -0.9` (light downward pull), water-blue colour, no tracer/width, `cleanAmount: 0.12`; emits 4 fine water-mist particles; plays `audio.powerSpray()` (falling back to `audio.shoot()`); consumes 1 ammo and returns `{ fired: true, weapon: 'powerspray', droplets: 3, sourceId }`; 100 ammo → blaster), `onHitPlanet` / `onHitShip` waterdrop branches call `cleanPlanet` / `cleanShip` instead of dealing damage, `fireAbundance` / `updateAbundance` + `abundance` (5 s golden coin shower: creates the event, spawns `createAbundanceCoin` at 22/s up to 120 while `age <= duration`, then integrates gravity, wall/floor/planet/coin-coin collisions with up to 4 substeps, settles/flattens landed coins, fades via `abundanceAlphaAt`, and ends at `ABUNDANCE_TOTAL`; reset clears `abundance`), `fireSlowMotion` / `updateSlowMotion` + `timeScale` / `slowMotion` (Slow Motion: harmless 10x time-dilation field; firing sets the global simulation variable `timeScale = SLOW_MOTION_SCALE = 0.1`, creates `slowMotion = { age: 0, duration: 20, timeScale: 0.1 }`, plays `audio.slowMotion()` and a teal burst; `Game.update(realDt, ctx)` calls `updateSlowMotion(realDt)` so the 20 s timer counts REAL seconds and restores `timeScale = 1` on expiry, then scales all simulation delta with `dt = realDt * this.timeScale`; re-firing restarts the timer; reset restores `timeScale = 1` and clears `slowMotion`), `fireKitty` / `updateKitty` (harmless 20 s magical makeover: sets `kittyActive = true` and `game.kitty = { age: 0, duration: KITTY_DURATION = 20 }`, gives every planet in play a fresh `createKittyStyle` with the next palette colour index, plays `audio.kitty()`, reverts to blaster; `spawnPlanet` styles every planet spawned during the 20 s window with the next palette colour; each frame ages `game.kitty.age` and at `age >= KITTY_DURATION` clears every planet's `kitty` style (keeping other makeovers), sets `kittyActive = false`, resets `kittyNextColor = 0` and clears `game.kitty`; firing again before then restarts the 20 s timer with fresh colours; reset clears `kittyActive`, `game.kitty` and `kittyNextColor`), `fireRoodooken` / `pushPlanetFromPlayer` / `updateRoodookenPushes` / `emitRoodookenTrails` + `onRoodookenHitPlanet` / `onRoodookenSplat` callbacks (spawns the fireball from 0.36 m ahead with the player origin stored for the push direction + `audio.roodooken()`; on a planet hit calls `damagePlanet(planet, ROODOUKEN_DAMAGE = 1, hitPoint, dir)` — 3 hits on a fresh 3 HP planet explode it with debris/+100/explosion — and, if not destroyed, queues a 50 cm shove in `planet.roodookenPushes` radially away from the player, plays `audio.roodookenHit()` plus `audio.explode()` on a killing blow and spawns blue + white burst particles; `updateRoodookenPushes` slides planets with cubic ease-out over 0.28 s so each shove lands exactly 0.5 m and simultaneous non-lethal hits stack; `emitRoodookenTrails` sheds electric-blue / white sparks each 0.022 s; ships/floor/expiry only splash harmlessly with `audio.hit()`), `fireComeOverHere` + `onComeOverHereGrab` / `onComeOverHereImpact` / `onComeOverHereMiss` callbacks (spawns the spear-chain 22 cm ahead with `audio.comeoverhere()`; grab clears target velocities/Cupid/pushes, plays `audio.comeoverhereGrab()` + yellow burst; impact at the player destroys the reeled-in planet with `destroyPlanet(..., { fireballSize: 1.35, power: 1.3 })` + `audio.explode()` or spaceship with `destroyShip(..., { power: 1.3 })`; miss tick with `audio.hit()`), `fireWind` / `spawnWindLeaf` / `updateWind` (harmless 20 s autumn wind storm: picks one random fixed horizontal direction via `windDirectionForAngle`, 56 prewarmed + up to 460 leaves at 44/s in `WIND_LEAF_COLORS`, each leaf pushed along the constant wind vector × follow × ±12% gust plus zero-mean cross-wind sway, slow downward fall + rotation, removed on landing/leaving, intensity via `windIntensityAt`, `audio.wind()` on fire, reset clears `game.wind`), `fireSpin` / `startSpin` / `releaseSpinTarget` / `updateSpin` + `onSpinBoltHit` callback (fires a vortex bolt from 0.34 m ahead with `audio.spin()`; on hit freezes the planet/ship, clears velocities/Cupid love/Roodooken pushes and marks it `spinActive`, then each frame ramps `spin.speed` via `spinRateAt` from 4 to 64 rad/s, integrates `spin.angle` into `target.spinAngle`, sets `target.spinSquash = spinSquashAt(u)` so it flattens into a 0.04-thick disc over 1.6 s, then removes the planet via `removePlanet` or splices the ship from play — no `destroyPlanet`/`destroyShip`, so no fireball/debris/explosion sound; still awards +100 / +150, bumps `destroyed`/`pendingSpawns` and calls `fill()` for planets, plays `audio.spinPop()` and spawns a 26-particle mint burst + 18-particle target-colour burst; spinning targets are skipped by `raycast`/`raycastShip`/`damagePlanet`/`ignitePlanet`/`igniteShip`, ships hold position while `spinActive`, a new spin releases the old target with shape/rotation restored, imploder/annihilator drop the effect, reset clears `game.spin` and spin bolts), `fireDance` / `updateDance` / `clearDance` (harmless 8 s party: creates `game.dance` with `DANCE_DURATION`/`DANCE_BPM`/`DANCE_BEAT`, plays `audio.dance()`, then each frame sets every planet's `danceY = danceHop(phase) × DANCE_HOP_HEIGHT × planet.danceAmp × intensity` and `danceRoll = sin(2π·phase) × planet.danceTilt × intensity` from `danceIntensityAt(age)`, so all planets hop in sync on the beat; new planets join automatically; `clearDance` zeroes all offsets at 8 s, restart or reset), `fireAscension` / `releaseAscension` / `updateAscension` (rapture: snapshots all planets in play as `targets`, clears velocities/Cupid/Roodooken pushes/burn timers, marks each `ascending`, sets `spawnPause = max(spawnPause, 3.3)`, plays `audio.ascension()` and a pale burst on each planet; each frame computes `ceilingY = floorY + 3.0`, `exitY = ceilingY + 0.45`, `beamAlpha = ascensionBeamAlpha(age)`, holds planets at their start height during the 0.9 s hover then sets `y = ascensionPlanetY(age, ascendFromY, exitY)`; at age ≥ 3.3 s removes each planet via `removePlanet` — no `destroyPlanet`/`destroyShip`, so no fireball/debris/explosion sound — awards +100, bumps `destroyed`/`pendingSpawns`, calls `fill()`, plays `audio.ascensionGone()` and spawns a 24-particle light burst; while `ascending` planets are skipped by `raycast`/`damagePlanet`/`ignitePlanet` and Spin/Rift bolts, and ships hold nothing; a new Ascension or the imploder/annihilator release targets where they are; reset clears `game.ascension`), `fireSakura` / `spawnSakuraPetal` / `updateSakura` (harmless room-scale scenery: places the tree on the real floor at `sakuraTreeSpot(o, d, floorY)` with random yaw/seed, prewarms 44 petals in and below the crown, plays `audio.sakura()` and a pink burst; each frame updates `grow = sakuraGrowAt(age)` and `alpha = sakuraAlphaAt(age)`, sheds new petals at 16/s until 18 s while under the 220 cap, and moves every petal: horizontal drift `vx/vz` + sinusoidal sway `sin(age·swayFreq + phase)·swayAmp`, constant slow fall `vy` (−0.12..−0.3 m/s), spin `rot += spin·dt`, alpha fading over the last 0.8 s of life and as it settles onto the real `ctx.floorY` (petals below `floorY + 0.012` or older than their 9–14 s life are removed); `game.sakura` clears after 20 s, firing again replaces the tree, reset clears it; no damage/score/debris), `fireDisco` / `updateDisco` (harmless 20 s party makeover: sets `discoActive = true` and gives every planet `createDiscoStyle(seed, primary palette colour)`; creates `game.disco = { age, duration: DISCO_DURATION, seed, intensity, nextMusicAt: 8, loops: 0, beams }` with six cones from `buildDiscoBeams`, plays `audio.disco(DISCO_DURATION)` and a silver burst; each frame ramps `intensity = discoIntensityAt(age)` (fade in 0.8 s, hold, fade out over the final 1 s), rebuilds `beams` from `buildDiscoBeams(age, floorY, seed)` and re-triggers `audio.disco(remaining)` at every `DISCO_LOOP_SECONDS` boundary (`nextMusicAt += 8`, `loops++`, final 16 s pass limited to 4 s); at `age >= DISCO_DURATION` clears `discoActive`, `game.disco` and every planet's `disco` style; `spawnPlanet` styles planets spawned during the 20 s window as mirror balls too; reset clears `discoActive` and `game.disco`), `fireRift` / `openRiftAt` / `releaseRiftTarget` / `updateRift` + `onRiftBoltHit` / `onRiftBoltOpen` callbacks (fires a rift-bolt from 0.34 m ahead with `audio.rift()`; on hit opens a 3.15 s black-and-purple tear just ahead of the impact, freezes the planet/ship, clears velocities/Cupid love/Roodooken pushes and marks it `riftSucking`, over 0.95 s pulls it to the tear centre while `suckScale` / `riftScale` animates 1 → 0, then deletes it via `removePlanet` or splices the ship from play — no `destroyPlanet`/`destroyShip`, so no fireball/debris/explosion sound; still awards +100 / +150, bumps `destroyed` / `pendingSpawns` and calls `fill()` for planets, plays `audio.riftSwallow()` + a violet burst; a miss opens a harmless tear at max range or on the floor; a new rift releases the old target with size restored; sucked targets are skipped by `raycast`/`raycastShip`/`damagePlanet` and ships hold position while `riftSucking`; reset clears `game.rift`), `fireFart` / `spawnFartCloud` (harmless joke weapon: calls `audio.fart()`, spawns 14 green cloud particles ~0.55 m in front of the player with upward velocity, negative gravity/drag, 1.5–2.4 s life so they slowly rise and fade out), `fireLightning` (raycast aim at planet/ship, creates chain object + first bolt), `spawnLightningArc`, `nearestUnvisitedPlanet` (nearest unvisited planet chain selection), `strikeLightning` (5 s fuse + electric bursts + extends own bolt to nearest unvisited planet), `explodeLightningTarget` (planet/ship explosion + score/debris + arc cleanup), `updateLightning` (extends bolts, tracks moving endpoints, propagates chain, counts down fuses and detonates every electrified target after 5 s); `fireMushroom`, `plantMushroom` (converts the world-space impact normal into the planet's local object space through the inverse `planetOrientationMatrix` so mushrooms are attached to the surface and rotate with the planet; spherical golden-angle colony scheduling outward from that local normal: 28 mushrooms, waves delayed by angular distance θ, capped at 3 colonies / 64 mushrooms per planet), `spawnMushroomOnPlanet`, `updatePlanetMushrooms` (spawns due mushrooms + grows pop-in ages), `onMushroomHitPlanet`/`onMushroomSplat` callbacks, `damagePlanet()`, `destroyPlanet()` |
| `src/flames.js` | Procedural **animated flame sprite atlas** (`createFlameAtlas`: 16 looping 64 px frames of warm premultiplied fire tongues scrolling upward with seamless loop) + `FlameSprites` world-space billboard pool (drag/buoyancy motion, size growth, fade-in/out timers, expiry, cap, `clear`) used for the flamethrower jet, ignition bursts and burning planets/spaceships |
| `src/duallasers.js` | Dual Lasers weapon constants + helper: `DUAL_LASERS_COLOR` (laser-red crystal), `DUAL_LASERS_CORE_COLOR` (white-hot core), `DUAL_LASERS_AMMO = 100` (trigger pulls; 2 bolts each = 200 bolts), `DUAL_LASERS_COOLDOWN = 0.075`, `DUAL_LASERS_BOLTS = 2`, `DUAL_LASERS_SPACING = 0.12` (12 cm apart), `DUAL_LASERS_HALF_SPACING = 0.06` (±6 cm), `DUAL_LASERS_SPEED = 36`, `DUAL_LASERS_LIFE = 0.5`, `DUAL_LASERS_RADIUS = 0.02`, `DUAL_LASERS_TRACER = 1.1`, `DUAL_LASERS_WIDTH = 0.036`, `DUAL_LASERS_CORE_WIDTH = 0.013`, `DUAL_LASERS_MUZZLE_FORWARD = 0.06`; `dualLaserMuzzles(center, right, spacing = 0.12)` returns the two parallel muzzle positions `center ± normalised(right) × spacing/2` (exactly 12 cm apart, falling back to +X for a zero right vector) |
| `src/quadlaser.js` | Quad Laser weapon constants + helper: `QUAD_LASER_COLOR` (ultraviolet-white crystal), `QUAD_LASER_BOLT_COLOR` (electric-purple outer glow), `QUAD_LASER_CORE_COLOR` (purple-white hot core), `QUAD_LASER_AMMO = 100` (trigger pulls; 4 bolts each = 400 bolts), `QUAD_LASER_COOLDOWN = 0.075`, `QUAD_LASER_BOLTS = 4`, `QUAD_LASER_SPACING = 0.15` (15 cm × 15 cm square), `QUAD_LASER_HALF_SPACING = 0.075` (±7.5 cm right/up), `QUAD_LASER_SPEED = 36`, `QUAD_LASER_LIFE = 0.5`, `QUAD_LASER_RADIUS = 0.02`, `QUAD_LASER_TRACER = 1.1`, `QUAD_LASER_WIDTH = 0.036`, `QUAD_LASER_CORE_WIDTH = 0.013`, `QUAD_LASER_MUZZLE_FORWARD = 0.06`; `quadLaserMuzzles(center, right, up, spacing = 0.15)` returns the four corners `(-r,-u), (+r,-u), (-r,+u), (+r,+u)` of a `spacing × spacing` square centred on `center`, normalising the axes and falling back to +X right / +Y up for zero vectors |
| `src/supershotgun.js` | Super Shotgun constants: `SUPER_SHOTGUN_COLOR` (super-rose crystal), `SUPER_SHOTGUN_AMMO = 8`, `SUPER_SHOTGUN_COOLDOWN = 0.5`, `SUPER_SHOTGUN_SHOTS = 4` (four shotgun shots per ammo), `SUPER_SHOTGUN_PELLETS = 7`, `SUPER_SHOTGUN_TOTAL_PELLETS = 28`, `SUPER_SHOTGUN_SPREAD = 0.115`, `SUPER_SHOTGUN_SPEED = 22`, `SUPER_SHOTGUN_LIFE = 0.55` — identical Shotgun stats except four shots per trigger pull |
| `src/sinewavenator.js` | Sinewavenator constants + pure sine-wave helpers: `SINEWAVENATOR_COLOR` (wave-green crystal), `SINEWAVENATOR_CIRCLE_COLOR = [0.12, 0.95, 0.36]` (green circle sprite texture), `SINEWAVENATOR_AMMO = 12`, `SINEWAVENATOR_COOLDOWN = 0.36`, `SINEWAVENATOR_SPEED = 9.0`, `SINEWAVENATOR_LIFE = 0.65`, `SINEWAVENATOR_RANGE = 5.85`, `SINEWAVENATOR_RADIUS = 0.14`, `SINEWAVENATOR_DAMAGE = 1`, `SINEWAVENATOR_AMPLITUDE = 0.28`, `SINEWAVENATOR_WAVELENGTH = 1.1`, `SINEWAVENATOR_WAVENUMBER`, `SINEWAVENATOR_MUZZLE_FORWARD = 0.34`, `SINEWAVENATOR_SIDE_OFFSET = 0.22` (wave plane shifted 22 cm right so the sine curve is visible from the player's viewpoint), `SINEWAVENATOR_TRAIL_SPACING = 0.085`, `SINEWAVENATOR_TRAIL_SIZE = 0.06`, `SINEWAVENATOR_HEAD_SIZE = 0.095`, `SINEWAVENATOR_TRAIL_LIFE = 0.8`; `sinewavenatorOffset(distance, phase, amplitude, wavelength)` = `amplitude·sin(2π·distance/wavelength + phase)`, `sinewavenatorLateralVelocity(...)` (its time derivative), `sinewavenatorPoint(origin, dir, up, distance, ...)` and `sinewavenatorVelocity(...)` |
| `src/starpower.js` | Star Power constants + helpers: `STAR_POWER_COLOR` (solar-amber crystal), `STAR_POWER_AMMO = 3`, `STAR_POWER_COOLDOWN = 0.95`, `STAR_POWER_DIAMETER = 0.8` (80 cm), `STAR_POWER_RADIUS = 0.4` (80 cm diameter), `STAR_POWER_SPEED = 8.0`, `STAR_POWER_LIFE = 1.1`, `STAR_POWER_RANGE = 8.8`, `STAR_POWER_MUZZLE_FORWARD = 0.55`, `STAR_POWER_ROT_SPEED = 0.9`, `STAR_POWER_SUNS` (three Sun definitions: `Yellow Sun` / `Green Sun` / `Red Sun` with `color` photosphere, `core` and `glow` corona colours), `STAR_POWER_SUN_COUNT = 3`; `starPowerSunForIndex(index)` wraps 0 → Yellow, 1 → Green, 2 → Red; `nextStarPowerSunIndex(index)` cycles 0 → 1 → 2 → 0 |
| `src/fan.js` | Fan weapon constants + pure helpers: `FAN_COLOR` (breeze-blue crystal), `FAN_AMMO = 100`, `FAN_COOLDOWN = 0.055`, `FAN_SPIN_IDLE = 5.0`, `FAN_SPIN_MAX = 72.0`, `FAN_SPIN_ACCEL = 55.0`, `FAN_SPIN_DECAY_DELAY = 0.18`, `FAN_SPIN_DECAY = 48.0`, `FAN_RANGE = 4.6`, `FAN_CONE_HALF_ANGLE = 0.52`, `FAN_CONE_COS`, `FAN_PUSH_MIN = 0.35`, `FAN_PUSH_MAX = 1.0`, `FAN_PUSH_ACCEL = 9.5`, `FAN_SHIP_PUSH_SCALE = 0.9`, `FAN_POWERUP_PUSH_SCALE = 1.15`, `FAN_SUN_PUSH_SCALE = 1.4`, `FAN_SUN_PUSH_FACTOR = 0.18`, `FAN_DEBRIS_PUSH_SCALE = 1.2`, `FAN_OBJECT_DAMP = 1.8`, `FAN_MUZZLE_FORWARD = 0.45`, `FAN_WIND_STREAK_COUNT = 3`, `FAN_WIND_STREAK_COLOR`, `FAN_WIND_STREAK_LIFE = 0.28`; `fanSpinNorm(spin)` (0 idle → 1 max), `fanPushStrength(spin)` (0.35 → 1.0), `fanSpinStep(spin)` (one tick spin-up), `fanSpinDecay(spin, dt, idle)`, `fanWindHit(origin, dir, x, y, z, range, cosHalf)` (cone test returning distance, cosine, distance falloff and blended forward+radial push direction, or null) |
| `src/powerspray.js` | Power Spray constants + helpers: `POWER_SPRAY_COLOR` (pressure-wash blue crystal), `POWER_SPRAY_WATER_COLOR = [0.55, 0.85, 1.0]`, `POWER_SPRAY_SPLASH_COLOR = [0.78, 0.95, 1.0]`, `POWER_SPRAY_AMMO = 100`, `POWER_SPRAY_COOLDOWN = 0.06`, `POWER_SPRAY_DROPLETS = 3`, `POWER_SPRAY_SPREAD = 0.09`, `POWER_SPRAY_SPEED = 12.0`, `POWER_SPRAY_LIFE = 0.4`, `POWER_SPRAY_RADIUS = 0.1`, `POWER_SPRAY_DRAG = 1.4`, `POWER_SPRAY_GRAVITY = 0.9`, `POWER_SPRAY_CLEAN_PER_HIT = 0.12`, `POWER_SPRAY_PAINT_REMOVED = 0.25`, `POWER_SPRAY_MIST_PARTICLES = 4`; `powerSprayCleanAfter(clean, hits, perHit)` and `powerSprayPaintAfter(paint, hits, perHit)` clamp to 0..1 |
| `src/slowmotion.js` | Slow Motion constants + helper: `SLOW_MOTION_COLOR` (clockwork-teal crystal), `SLOW_MOTION_DURATION = 20.0` (real seconds), `SLOW_MOTION_FACTOR = 10` (10x slower), `SLOW_MOTION_SCALE = 0.1` (the `game.timeScale` value while active); `slowMotionTimeScaleAt(age, duration, scale)` returns 0.1 while age is inside [0, 20 s) and normal scale 1 at/after 20 s |
| `src/charlie.js` | Charlie weapon constants + helpers: `CHARLIE_COLOR` (bulldog fawn/brindle crystal), `CHARLIE_AMMO = 1`, `CHARLIE_COOLDOWN = 2.0`, `CHARLIE_DURATION = 20.0`, `CHARLIE_FADE_IN = 0.25`, `CHARLIE_FADE_OUT = 1.2`, `CHARLIE_SPAWN_DISTANCE = 1.25`, `CHARLIE_SCALE = 0.45`, `CHARLIE_CHASE_SPEED = 0.48`, `CHARLIE_TURN_RATE = 7.0`, `CHARLIE_STOP_DISTANCE = 0.55`, `CHARLIE_BARK_RANGE = 2.6`, `CHARLIE_BARK_INTERVAL = 1.6`, `CHARLIE_FIRST_BARK = 0.3`, `CHARLIE_BARK_PULSE = 0.36`, `CHARLIE_SCARE_RADIUS = 3.2`, `CHARLIE_SCARE_SPEED = 0.22`, `CHARLIE_FEAR_RUN_SPEED = 0.62`, `CHARLIE_FEAR_DURATION = 2.0`, `CHARLIE_SCARE_FALLOFF = 0.35`, `CHARLIE_SHAKE_POS = 0.035`, `CHARLIE_SHAKE_TILT = 0.18`, `CHARLIE_ROOM_X = [-2.8, 2.8]`, `CHARLIE_ROOM_Z = [-4.0, 2.5]`, `CHARLIE_MAX_ACTIVE = 3`, `CHARLIE_MOUTH_LOCAL = [0, 0.68, 0.76]`, `CHARLIE_JAW_DROP = 0.12`; `charlieScareFactor(distance, radius, falloff)` (linear falloff, 0 at/beyond the radius), `charlieFearSpeed(fear, distance, ...)` (0.22 → 0.62 m/s blend with fear × falloff), `charlieFearAfter(fear, dt, duration)` (linear fear decay to 0 over 2 s), `charlieTurnToward(current, target, maxStep)` (shortest-path yaw turn), `charlieShakeOffset(fear, time, seed)` (deterministic fear tremble `{ x, y, z, roll }`), `charlieAlphaAt`, `charlieBarkOpenAt`, `charlieModelMatrix(c)` (T · Ry · S), `charlieMouthPosition(c)` |
| `src/dumpling.js` | Dumpling weapon constants + helpers: `DUMPLING_COLOR` (golden dough crystal), `DUMPLING_AMMO = 3`, `DUMPLING_COOLDOWN = 0.5`, `DUMPLING_SPEED = 7.5`, `DUMPLING_RADIUS = 0.16`, `DUMPLING_GRAVITY = 6.0`, `DUMPLING_LIFE = 12.0`, `DUMPLING_DURATION = 20.0`, `DUMPLING_SHIP_SCALE = 1.05`, `DUMPLING_PROJECTILE_SCALE = 1.0`, `DUMPLING_DOUGH_COLOR = [0.96, 0.87, 0.70]`, `DUMPLING_TOAST_COLOR = [0.84, 0.63, 0.36]`, `DUMPLING_STEAM_COLOR = [1.0, 0.97, 0.90]`, `DUMPLING_PLANET_PUSH = 0.6`, `DUMPLING_PLANET_POP = 0.45`, `DUMPLING_FLOOR_RESTITUTION = 0.72`, `DUMPLING_TARGET_RESTITUTION = 0.82`, `DUMPLING_WALL_RESTITUTION = 0.7`; `createDumplingStyle(seed)`, `dumplingModelMatrix(b)` (T · Ry · Rx · Rz · S(radius)), `dumplingShipModelMatrix(ship)` (ship flight matrix scaled by `boundR × 1.05`) |
| `src/nuke.js` | Nuke weapon constants + pure animation profiles: `NUKE_COLOR` (nuclear crimson crystal), `NUKE_AMMO = 1`, `NUKE_COOLDOWN = 3.0`, `NUKE_DURATION = 14.0`, `NUKE_BLAST_RADIUS = 5.0`, `NUKE_SPAWN_PAUSE = 4.0`, `NUKE_FORWARD = 2.4`, `NUKE_MAX_ACTIVE = 3`, `NUKE_CAP_RADIUS = 0.78`, `NUKE_INITIAL_HEIGHT = 0.28`, `NUKE_RISE_HEIGHT = 1.62`, `NUKE_STEM_RADIUS = 0.28`, `NUKE_BASE_RADIUS = 0.85`, `NUKE_RING_RADIUS = 0.62`, `NUKE_FIRE_COLOR = [1.0, 0.44, 0.10]`, `NUKE_ION_COLOR = [0.34, 0.30, 1.0]`, `NUKE_FLASH_COLOR = [1.0, 0.96, 0.86]`, `NUKE_SMOKE_COLOR`, `NUKE_STEAM_COLOR`, `NUKE_PHASES`; pure functions `nukePhaseAt(age)` (flash → fireball → rise → mushroom → drift → done), `nukeFlashAt(age)`, `nukeHeatAt(age)` (incandescence 1 → 0 at 5.5 s), `nukeIonAt(age)` (blue-violet ionized air), `nukeCapScaleAt`, `nukeCapSquashAt`, `nukeCapHeightAt`, `nukeStemHeightAt`, `nukeStemWidthAt`, `nukeBaseRadiusAt`, `nukeBaseAlphaAt`, `nukeCondensationAt` / `nukeCondensationScaleAt` / `nukeCondensationHeightAt` (Wilson ring), `nukeSmokeAt`, `nukeSteamAt`, `nukeCloudAlphaAt` |
| `src/scene.js` | WebGL2 renderer: instanced 3D stars + additive glow billboards (with spacetime wave lift), procedural planet shader (fracture interior + damage cracks + hit flash), **rigid-body debris chunks**, **spaceship meshes**, **glowing thruster & comet trail ribbons** (camera-facing additive flame ribbons built from trail history), **comet head halos**, **powerup crystals + halos**, **spinning watermelons drawn with the planet watermelon-rind shader** (pseudo type 100 / pattern 14, reuse of the sphere VAO + green stripey shader branch; their Voronoi chunks use the same shader for the rind and the red-flesh interior for torn faces), **sticky bombs + glowing fragments** (car-paint spheres via the sphere VAO: violet-flying / orange-red flashing bombs with blink rate increasing as the fuse burns down, hot pulsing fragments, and pulsing halos for both), **spinning basketballs drawn with the planet basketball-leather shader** (pseudo type 101 / pattern 15, sphere VAO, rolling rotation from the ball velocity), **annihilator wave shells**, **imploder contracting suction / expanding blast shells**, **animated chain-lightning ribbon bolts** (`lightningProg` + dynamic camera-facing ribbon quads built per frame from `lightningBoltPoints`, additive blend, depth-tested) and **electrified crackling target halos** (pulsing electric blue glow around planets/ships with `lightningTimer > 0`), **Beer Bottle projectiles + glass shards** (`bottleProg` + `BOTTLE_VS/FS` sampled with the procedural `Beer` label texture on a lathed amber glass bottle mesh with golden cap; `glassProg` + `GLASS_VS/FS` drawing tumbling amber/cream tetrahedral shards that shrink away near end of life), **first-person Protein Bar + blue screen filter** (`proteinProg` + `PROTEIN_VS/FS` drawing the box bar VAO with `uBites` 0..3 carving the bite marks at the lower-right of the view via `firstPersonProteinBarMatrix` — camera-basis pose that rises into view and jolts per bite; `filterProg` + `BLUEFILTER_VS/FS` full-screen premultiplied blue wash drawn after the whole scene at `proteinBar.blueIntensity` using `emptyVao`), **first-person handheld Fan** (`fanProg` + `FAN_VS/FS` + `fanVao` built by `buildFan()`: drawn after the Protein Bar in its own cleared depth buffer when `fan.raise > 0.02`, with `firstPersonFanMatrix(viewMatrix, camPos, fan, time)` placing it in the lower-right camera space, rising with `fan.raise` and shaking subtly with `fan.spinNorm`; `uSpin = fan.angle` rotates the five blade/hub vertices around local Z in `FAN_VS`, `uSpinNorm` brightens the LED + blade speed-glow, alpha = `min(1, raise × 1.25)`), **Cupid arrows + love-heart billboards** (`arrowProg` + `ARROW_VS/FS` drawing `buildCupidArrow()` with `cupidArrowModelMatrix` orienting local -Z along the arrow velocity and rolling the feathers; `heartProg` + `HEART_VS/FS` drawing up to 256 camera-facing quads built per frame in `buildHeartQuads` from `game.loveHearts`, premultiplied alpha, depth-tested with depth writes off), **boomerangs** (`boomerangProg` + `BOOMERANG_VS/FS` drawing the V-shaped mesh VAO with `boomerangModelMatrix`: fast `rotY(spin)`, loop-aware bank `rotZ(-side·0.42·cos(2πt))`, a mid-flight pitch tilt and 0.52 scale so the painted planform flashes clearly while it loops), **Flood ocean surface + Snow billboards + Rain ribbons** (`waterProg` + `WATER_VS/FS` drawing the 96×104 wave-grid VAO built by `buildWaterSurface`, uniforms `uLevel` / `uFloorY` / `uAlpha` / `uTime`, premultiplied semi-transparent blending over the scene with depth-test on and depth writes off; `snowProg` + `SNOW_VS/FS` drawing up to 512 camera-facing flake quads built per frame in `buildSnowQuads`; `rainProg` + `RAIN_VS/FS` drawing up to 440 camera-facing streak ribbons built per frame in `buildRainQuads`, widened perpendicular to the view direction, premultiplied alpha), **Flood fish & dolphins** (`faunaProg` + `FAUNA_VS/FS`: `fishMesh` / `dolphinMesh` VAOs built by `buildFish()` / `buildDolphin()` (pos3 + normal3 + pattern1); drawn right before the translucent Flood ocean surface so the water tints them — only when `flood.fish` or `flood.dolphins` is non-empty — with model = `floodFaunaMatrix(c)`, uniforms `uViewProj`, `uCamPos`, `uTime`, `uModel`, `uColor`, `uAlpha`, `uSeed`, `uWiggle` (7.5 fish / 3.6 dolphin), `uWiggleAmp` (0.055 / 0.04), SRC_ALPHA blending), **Kitty makeover planets** (`kittyProg` + `KITTY_VS/FS`: planets with `planet.kitty` skip the normal planet shader and draw with the sphere VAO + normal `planetModel` matrix, uploading per-planet `uColor` + `uKittySeed`, hit flash, highlight and the studio `envTex` as `uEnvMap` for the mirror-metallic anime-cat-head material; ringed Kitty planets keep their rings), **Roodooken fireballs** (`roodookenProg` + `ROODOUKEN_VS/FS` reusing the sphere VAO: first an opaque white core sphere at scale `ROODOUKEN_CORE_RADIUS` = 0.10 m (20 cm ball), then the transparent electric-blue animated aura sphere at scale `ROODOUKEN_AURA_RADIUS` = 0.21 m with a gentle breathing pulse, premultiplied alpha blending and depth writes off, the two spheres spinning in opposite directions), **Star Power Suns** (`starPowerProg` + `STAR_POWER_VS/FS` on the shared sphere VAO: each `suns` entry (80 cm diameter, scale 0.4 m) draws an opaque animated fbm photosphere sphere with limb darkening and a hot fresnel rim in its photosphere/core/glow colours, then a 1.24× pulsating additive corona shell with `uHalo = 1`, additive `ONE, ONE` blending and depth writes off; yellow, green and red Suns only differ by their `uColor` / `uCore` / `uGlow` uniforms), **Come Over Here metal chain + spear head** (interlocking oval-torus chain-link mesh `buildChainLink()` and barbed steel spear-head mesh `buildSpearHead()` drawn with the env-mapped metallic `powerupProg` in steel colours: links placed every `COMEOVERHERE_LINK_SPACING` along the chain with alternating 90° roll, tip spear head aligned to the chain with its tip at the spear position), **autumn Wind leaves** (`leafProg` + `LEAF_VS/FS` drawing up to 512 camera-facing leaf quads built per frame in `buildLeafQuads` from `game.wind.leaves`, premultiplied alpha), **Rift tears + rift-bolts** (`riftProg` + `RIFT_VS/FS` on a camera-facing quad VAO: the opened tear is drawn at `rift.x/y/z` with `uSize` pulsing around `RIFT_SIZE × (0.72 + 0.28 × open)` and `uOpen` animating the rip opening/sealing, plus each in-flight bolt as a small flying rip; premultiplied alpha, depth-tested with depth writes off; planets shrink by `suckScale` in `planetModel`), **Spin vortexes** (`spinProg` + `SPIN_VS/FS` on the shared camera-facing `billboardQuadVao`: each in-flight spin bolt draws a small spinning gyro vortex (`SPIN_BOLT_SIZE = 0.22`, `uSquash = 0.62`, `uAngle = bolt.angle`), and a spinning target gets a vortex aura at its centre sized `radius × SPIN_AURA_SIZE + SPIN_AURA_PAD` that pulses, fades via `spinAuraAlpha` and squashes with `target.spinSquash`; premultiplied alpha, depth-tested with depth writes off; `planetModel` inserts `m4scale(1, squash, 1)` + `m4rotY(spinAngle)` before the planet tilt/spin so the planet rotates around world-vertical and flattens into a horizontal disc), **Dance bounce + Ascension sky beams** (`planetModel` adds `planet.danceY` to the planet's height and `m4rotZ(planet.danceRoll)` for the beat-synced hop and rock; `ascensionProg` + `ASCENSION_VS/FS` draws one camera-facing vertical light pillar per ascending planet from `buildAscensionQuads(ascension, camPos)` into `this.ascensionBatch` (`makeQuadBatch(MAX_ASCENSION_BEAMS = 16)`, pos3 + uv2 + color4, alpha `ascension.beamAlpha`), extending from just below the planet's centre (`p.y − radius × 0.35`) up to `ceilingY + ASCENSION_BEAM_TOP`, half-width `radius × ASCENSION_BEAM_WIDTH + ASCENSION_BEAM_PAD`, widened horizontally perpendicular to the view direction; uniform `uTime` + `uSeed`, premultiplied alpha), **Sakura cherry blossom tree + falling petals** (the tree mesh from `buildSakuraTree()` is uploaded once as pos3 + normal3 + colour3 + blossom-flag attributes (`this.sakuraTreeMesh`) and drawn after the ships with `sakuraTreeProg` + `SAKURA_VS/FS` (uniforms `uModel` = `sakuraModelMatrix(sakura)`, `uTime`, `uAlpha` = `sakura.alpha`, SRC_ALPHA blending so the tree can fade out); petals are camera-facing rotated quads built per frame in `buildSakuraPetalQuads(sakura, viewMatrix)` into `this.petalBatch` (`makeQuadBatch(MAX_SAKURA_PETALS = 240)`) and drawn in the transparent section with `sakuraPetalProg` + `SAKURA_PETAL_VS/FS`, premultiplied alpha, depth-tested with depth writes off), **Disco mirror-ball planets + coloured light cones** (`discoProg` + `DISCO_VS/FS` draws every planet with `planet.disco` using the sphere VAO and the normal `planetModel` matrix — uniforms `uViewProj`, `uCamPos`, `uModel`, `uTime`, `uColor` = planet tint, `uDiscoSeed`, `uHit`, `uHighlight`, and the studio `envTex` as `uEnvMap` on texture unit 0; **no framebuffer / render-to-texture** — the planet pass skips disco planets (`asDisco`), Kitty planets that are also disco are drawn by the Disco pass, normal planets unchanged; `discoBeamProg` + `DISCO_BEAM_VS/FS` draws each of `game.disco.beams` with the shared unit cone VAO `this.discoBeamVao` built by `buildLightCone()` and `discoBeamMatrix(b)` for the model, uniforms `uViewProj`, `uCamPos`, `uTime`, `uModel`, `uColor`, `uAlpha` (intensity × 0.62), `uSeed`, premultiplied alpha, depth-tested with depth writes off), **Glitch video-filter planets + darts** (`planetModel` applies `m4rotX(planet.glitchRotX || 0)`, `m4rotY(glitchRotY)` and `m4rotZ(glitchRotZ)` right after the translation so the 90° turns happen around world X / Y / Z; the normal planet pass skips glitch planets (`asGlitch`; precedence Disco > Glitch > Kitty), the Kitty pass skips them too, and `glitchProg` + `GLITCH_VS/FS` draws every remaining `planet.glitch` planet with the sphere VAO + `planetModel` matrix and uniforms `uViewProj`, `uCamPos`, `uTime`, `uModel`, `uCol0..uCol3` (planet palette), `uSeed`, `uGlitch` = `glitchIntensityAt(planet.glitch.age)`, `uHit`, `uHighlight`; in-flight darts are drawn as small camera-facing billboards with `glitchBoltProg` + `GLITCH_BOLT_VS/FS` (`GLITCH_BOLT_SIZE = 0.2`, `uCenter` / `uSize` / `uSeed`), **Buzz Swarm lime shell + bees** (`buzzLimeProg` + `BUZZ_LIME_VS/FS`: planets/ships with `lime.intensity > 0.004` get a slightly larger sphere (planet `radius × scaleMul × suckScale × 1.045` at its bob/dance/frozen centre; ship `boundR × 1.08`) with `uColor = BUZZ_LIME_COLOR`, `uAlpha = intensity`, `uSeed`, depth-tested SRC_ALPHA blending with depth writes off; then `beeProg` + `BEE_VS/FS` + `beeMesh` from `buildBee()` draws every bee of each swarm with `beeModelMatrix(b)`, `uTime`, `uSeed` and SRC_ALPHA blending so the fluttering wings stay translucent), **Cube World cubed planets + Abundance gold coins** (normal planet pass computes `asCube = !!planet.cubeWorld`, skips cubed planets in the Kitty/Disco/Glitch passes and uploads `uCubeMorph = planet.cubeWorld ? planet.cubeWorld.morph || 0 : 0` for every planet so `PLANET_VS` morphs the sphere mesh into a cube; rings are skipped on cubed planets and debris chunks upload `uCubeMorph = 0`; `coinProg` + `COIN_VS + COIN_FS` + `coinMesh` from `buildGoldCoin()` draws every `abundance.coins` coin with `abundanceCoinModelMatrix(c)`, binds the studio `envTex` to `uEnvMap` for environment-mapped gold reflections, and passes `uAlpha = abundance.alpha`, `uSeed` and `uTime`), **Roboto mechas** (`robotoProg` + `ROBOTO_VS/FS` + `robotoMesh` built by `buildRoboto()` with pos3 + normal3 + colour3 + part1; drawn after the ships/Buzz Swarm passes with `uViewProj`, `uCamPos`, `uTime`, `uModel = robotoModelMatrix(r)`, `uArm = r.armPose` (slides part-1 punching-arm vertices forward along local +Z by `uArm * 0.36`), `uAlpha`, `uSeed`, SRC_ALPHA blending with depth writes so the armour slab self-occludes correctly), **Charlie bulldogs** (`charlieProg` + `CHARLIE_VS/FS` + `charlieMesh` built by `buildCharlie()` with pos3 + normal3 + colour3 + part1; drawn right after the Roboto pass with `uViewProj`, `uCamPos`, `uTime`, `uModel = charlieModelMatrix(c)`, `uBark = c.barkOpen` (hinges the lower jaw + tongue open), `uWag = c.wag` (wags the stubby tail), `uAlpha`, `uSeed`, SRC_ALPHA blending with depth writes), **Charlie fear shake** (`planetModel` adds `charlieShakeOffset(planet.charlieFear || 0, time, planet.seed || 0)` position jitter (`shake.x/y/z`) and roll (`danceRoll + shake.roll`) to frightened planets so they visibly tremble when they hear Charlie's bark), **Dumpling makeover** (`dumplingProg` + `DUMPLING_VS/FS` + `dumplingMesh` built by `buildDumpling()` with pos3 + normal3; planets with `planet.dumpling` skip the normal / Cube / Kitty / Disco / Glitch planet passes, their rings and their mushroom colonies, and are drawn after the Glitch pass with `uModel = planetModel(planet, time)`, `uSeed`, `uHighlight`, `uHit`; Dumpling beats every other look; ships with `ship.dumpling` skip the hull pass and draw the dumpling mesh after ship debris with `uModel = dumplingShipModelMatrix(ship)`, `uSeed`, `uHighlight`, `uHit`; flying `basketballs` entries with `b.kind === 'dumpling'` skip the basketball sphere pass and draw the dumpling mesh in a separate pass with `uModel = dumplingModelMatrix(b)`), **Nuke mushroom clouds** (`nukeProg` + `NUKE_VS/FS` + four VAOs `nukeCapMesh` / `nukeStemMesh` / `nukeBaseMesh` / `nukeRingMesh` built by `buildNukeCap()` / `buildNukeStem()` / `buildNukeBaseSurge()` / `buildNukeCondensationRing()` with pos3 + normal3 + uv2; drawn after Star Power and before Come Over Here: stem (dusty, hot early, steam later), toroidal cap (heat → fireball → spread), ground surge ring and translucent Wilson condensation ring, then additive fireball and blue-violet ionized-air glow passes over the cap mesh; a warm-white full-screen flash via `filterProg` uses `nukeFlashAt(age)` with `NUKE_FLASH_COLOR` and `uMaxAlpha = 0.9`), **Mister Freeze icy beams + icicles + ice shards** (`freezeBeamProg` + `FREEZE_BEAM_VS/FS`: `freezeBeamData` / `freezeBeamVao` ribbons built by `buildFreezeBeams(camPos, freezes, time)` — 6 camera-facing additive quads per active ray growing from `x0,y0,z0` toward `x1,y1,z1` by `beamGrow`, widening from `FREEZE_BEAM_WIDTH` to `FREEZE_BEAM_END_WIDTH` with end flares; `iceProg` + `ICE_VS/FS` with `icicleMesh` from `buildIcicle()` and `iceShardMesh` from `buildIceShard()`: icicles drawn per `freeze.icicles` entry with `freezeIcicleMatrix(ic, f.cx, f.cy, f.cz, f.radius)` and `uColor` / `uAlpha` / `uSeed`, ice shards drawn with `T(x,y,z) · Rx(rx) · Ry(ry) · Rz(rz) · S(size)`, colour, fading `uAlpha` and seed; `planetModel` holds `planet.freezeBobY` while `planet.frozen` so frozen planets stop bobbing with their spin; both passes are depth-tested with SRC_ALPHA blending), **red-and-white mushroom toadstools** (instanced-by-draw mushroom mesh: `mushroomOnPlanetMatrix` composes each mushroom's local object-space anchor + tangent basis with `planetOrientationMatrix` + planet translation/scale, so attached colonies spin with the planet surface, tilt, glitch turns, dance rock, Spin squash, bob and scale, with ease-out-back sprout growth + flying thrown mushrooms tumbling in flight), **instanced fireball sprite billboards**, **looping animated flame sprite billboards** (flamethrower jet / burning targets, separate atlas + 8-float instance layout with per-sprite alpha), **smoke trail billboards**, rings, additive beams (including projectile tracers/missiles), particles, desktop background |
| `src/shaders.js` | All GLSL ES 3.00 shaders: composed planet shader programs (`PLANET_PROGRAMS`: legacy types 0–7 + four sci-fi pattern-family groups, see *32 planet types*) with surface + fracture-interior + damage-hit materials, ship hull/glow shader with procedural rust/wear/panel/bump texturing, glowing trail ribbon (`TRAIL_VS/FS`: white-hot core → exhaust colour, flowing turbulence, wispy tip), powerup crystal, fireball/flame billboard flipbook (`FIREBALL_VS/FS` with `iAlpha` per-sprite opacity), smoke puff billboard, spacetime wave shell, mushroom toadstool shader (`MUSHROOM_VS/FS`: red cap with procedural Voronoi white spots, cream stem, ridged gills), chain-lightning bolt ribbon shader (`LIGHTNING_VS/FS`: hot white core, electric blue/violet glow, fast flicker + travelling sparks), beer bottle shader (`BOTTLE_VS/FS`: amber glass gloss/fresnel, golden crown cap, cream "Beer" label sampled twice around the body), glass shard shader (`GLASS_VS/FS`: glossy fresnel glass with per-shard colour), protein bar shader (`PROTEIN_VS/FS`: crumbly milk-chocolate slab, `uBites`-driven spherical bite carving with `discard`, pale protein core on inner bite walls/rims), blue screen filter shader (`BLUEFILTER_VS/FS`: `gl_VertexID` full-screen triangle, premultiplied blue wash with `uColor` / `uIntensity` / `uMaxAlpha` and vignette), Cupid arrow shader (`ARROW_VS/FS`: per-vertex wood/steel/rose/ivory colours with diffuse, specular and rose-fresnel shimmer), love-heart billboard shader (`HEART_VS/FS`: implicit heart curve `(x² + y² - 1)³ - x²y³` with gradient-normalised SDF edge anti-aliasing, glossy highlight, soft pink glow and premultiplied alpha), boomerang shader (`BOOMERANG_VS/FS`: UV-painted turquoise elbow/tips, ochre wood grain, cream pinstripes, red-orange band and cream dot rows, with glossy varnish specular + fresnel shimmer), flood ocean water shader (`WATER_VS/FS`: three travelling sine wave trains displacing a room-sized grid in the vertex shader with derived wave normals; semi-transparent deep/shallow blue water, sky fresnel, glossy sun specular + sparkle glints, drifting white crest foam, floor clipping and premultiplied alpha), snowflake billboard shader (`SNOW_VS/FS`: soft bright core + glow + six-armed crystal sparkle, premultiplied), rain streak shader (`RAIN_VS/FS`: bright leading head fading up the tail with soft streak edges, premultiplied), Kitty planet shader (`KITTY_VS/FS`: mirror-metallic car-paint with tinted + mirrored environment-map reflections, clearcoat highlights, metallic flakes and fresnel rim; object-space pattern of glossy anime cat heads tiling 3× less than the original 4 × 2 grid (`vec2(4.0 / 3.0, 2.0 / 3.0)` → 3× larger faces) with ink outline, triangle ears + pink inner ears, big sparkling anime eyes, pink nose, "w" mouth, blush and whiskers, plus hit flash / aim highlight), Roodooken fireball shader (`ROODOUKEN_VS/FS`: `uCore > 0.5` draws the opaque white-hot 20 cm core ball with pale-blue rim; otherwise the transparent electric-blue outer sphere with animated flowing `fbm` plasma, swirling electric arcs, rising energy streaks, cyan-white highlights, fresnel rim, pulsing opacity and premultiplied alpha), **Star Power sun shader** (`STAR_POWER_VS/FS`: pos3 + normal3 on the sphere VAO → `vWorldPos`, `vWorldNormal`, `vObjPos`; `uHalo > 0.5` renders an additive outer corona (`fres = pow(1 − ndv, 2.2)`, flickering streamers, `uColor`/`uGlow`/`uCore`, alpha 0), otherwise the opaque photosphere mixes two moving 3D fbm layers into granulation cells and hot spots between `uColor` and `uCore`, applies limb darkening `0.7 + 0.4·ndv`, a `uGlow` fresnel rim and a `uCore` centre highlight; `uTime`, `uSeed`, `uCamPos`, `uColor`, `uCore`, `uGlow`), **handheld fan shader** (`FAN_VS/FS`: pos3 + normal3 + colour3 + part1; `FAN_VS` rotates part-1 blade/hub vertices and normals around local Z by `uSpin = cos/sin` matrix; `FAN_FS` shades glossy plastic/steel with key + fill diffuse, 38-power specular, cool fresnel rim, `uSpinNorm`-driven LED pulse/glow for part 2 and soft speed-glow on spinning blades, output `vec4(col, uAlpha)`), **Power Spray `uClean` washing in the planet + ship shaders** (`PLANET_FS` declares `uniform float uClean` and blends `col = mix(col, cleanCol, cleanK)` where `cleanCol` is a smooth polished two-tone gradient from the planet's `uCol0..uCol3` palette plus a 46-power specular and clean fresnel — every stripe, band, spot, storm, crack and pattern disappears as `uClean → 1`; `SHIP_FS` declares `uniform float uClean` and for hull vertices (`vGlow <= 0.5`) blends `col = mix(col, cleanCol, cleanK)` where `cleanCol = fresh × (0.46 + 0.86·diff) + fres·0.24 + 72-power specular` from `vColor × 1.06` with only subtle panel seams — ALL rust, grime, paint chips, scratches, speckles and seam dirt are gone at `uClean = 1`; engine glow blocks stay self-lit), autumn leaf shader (`LEAF_VS/FS`: five-lobed maple-like SDF silhouette with curved stem, radial veins, warm per-leaf colours and premultiplied alpha), Rift tear shader (`RIFT_VS/FS`: hash/value-noise + 3-octave fbm; jagged hourglass tear boundary with pointed tips and torn noisy edges, pitch-black void interior with swirling purple nebula wisps and star glints, electric violet/magenta/white-hot rim band, racing arc crackles, thin secondary side crack, soft purple outer halo; `uOpen` animates the tear ripping open and sealing; premultiplied alpha), Spin vortex shader (`SPIN_VS/FS`: squashed camera-facing billboard quad (`uCenter`/`uRight`/`uUp`/`uSize`/`uSquash`); fragment shader builds a rotating spiral (two spiral-arm harmonics driven by `uAngle`), radial speed streaks, a hot central core, a breathing ring and a soft outer glow, coloured by `uColor` with white-hot highlights, edge-faded and flickering, multiplied by `uAlpha`; premultiplied alpha, `discard` outside the unit circle), Ascension light-beam shader (`ASCENSION_VS/FS`: world-space ribbon quads (pos3 + uv2 + color4 → `uViewProj`); fragments build a vertical pillar with `x = vUv.x·2−1`, `y = vUv.y`: narrow white-hot `core = exp(−x²·34)` + wide lavender `glow = exp(−x²·4.5)`, drifting volumetric `streak` shimmer, vertical `along` fade toward the sky, a bright landing `flare = exp(−y·18)·exp(−x²·9)·1.1` where the beam touches the planet, and soft round `motes` (hash-selected glints with radial falloff falling through the beam); premultiplied alpha), **Sakura tree shader** (`SAKURA_VS/FS`: vertex-coloured mesh with a per-vertex `aBlossom` flag; blossom vertices sway in the breeze in the VS (`pos.x += sin(uTime·1.3 + …)·0.022·h`), the FS shades blossoms with wrapped diffuse (`0.58 + 0.42·clamp(ndl·0.6 + 0.5)`), fine lighter flecks (`floor(vObjPos·95)` hash), pink rim lift and `uAlpha`; bark gets matte streaked wood `sin(vObjPos.y·46)`), **Sakura petal shader** (`SAKURA_PETAL_VS/FS`: pos3 + uv2 + color4 billboards; notched cherry-petal silhouette from a teardrop width profile `0.6·√(1−y²)·(0.55 + 0.45·smoothstep(−1, 0.45, y))` minus a tip notch circle, pale-base → pink gradient, central crease + 5 radiating veins, soft gloss, premultiplied alpha), **Disco mirror-ball planet shader** (`DISCO_VS/FS`: object-space spherical grid with `ROWS = 11` × `COLS = 20` staggered rings (`colF = u * COLS + mod(row, 2.0) * 0.5`), tile-local `tc` + edge/grout `seam = smoothstep(0.035, 0.1, edge)` + `bevel`; per-tile hash values `r1..r3`, tile centre direction from `tileLat`/`tileLon` plus random facet tilt, world facet normal `mat3(uModel) * tileN`, `R = reflect(-V, tileW)`, `envSharp = textureLod(uEnvMap, dirToEquirect(R), 0.0)` + soft `envSoft` (1.8) — only env-map samples, **no real scene reflections**; hue-cycling coloured glints (`rainbow`), twinkling white-hot `flare` + tile-centre star, prismatic bevel rim, dark grout mix, rainbow fresnel rim, `uHit` flash + `uHighlight` rim, soft highlight compression), **Disco light-cone shader** (`DISCO_BEAM_VS/FS`: unit cone mesh; `facing = abs(dot(N, V))`, `core = pow(facing, 2.4)` soft volumetric shaft, `y = clamp(-vLocalPos.y, 0, 1)` from lamp apex to wide base, `source` hot near the lamp, `landing` pool at the base, drifting `streak` shimmer, `uColor` mixed to white in the core, premultiplied alpha), **Flood fauna shader** (`FAUNA_VS/FS`: pos3 + normal3 + pattern1; VS adds a tail-beat sway toward the tail (`tail = smoothstep(0.25, -0.5, pos.z)`, `pos.x += sin(uTime·uWiggle + uSeed + pos.z·3.5)·uWiggleAmp·tail`); FS mixes a pale belly with `uColor` by `vPattern`, paints eyes dark when `vPattern < -0.5`, applies soft directional light (`0.48 + 0.52·ndl`), a wet 42-power specular highlight and a cool fresnel sheen, alpha = `uAlpha`), **Glitch planet shader** (`GLITCH_VS/FS`: integer-safe `hash31` + value noise + fbm, palette `surface(lon, lat, seed)`; horizontal tearing bands on 11 px rows (`row = floor(fc.y / 11.0)`, random row shift + sinusoidal slip), RGB channel split (three surface samples, `vec3(cR.r, cG.g, cB.b)`), flickering corrupt 7 px pixel blocks (cyan / magenta / lime block colours), scanlines (`0.82 + 0.18·sin(fc.y·2.1 + t·24)`), a rolling brightness bar, static noise + interference lines, a blown-out CRT lift, hit flash + highlight), **Glitch dart shader** (`GLITCH_BOLT_VS/FS`: camera-facing 0.55-squashed billboard; 7 horizontal slices with random time-quantised sideways jumps / dropouts, glitch-teal → white core bar, red/blue RGB ghosts, pixel specks, premultiplied alpha), **Buzz bee shader** (`BEE_VS/FS`: pos3 + normal3 + pattern1; VS flutters wing vertices (pattern 1) around their root with `sin(uTime * 58.0 + uSeed * 6.3 + sign(p.x) * 1.5)`; FS paints a fuzzy yellow/black striped abdomen along local z, dark eyes (pattern 2) and translucent veined wings (alpha × 0.55), soft directional light + 26-power spec), **Buzz lime shell shader** (`BUZZ_LIME_VS/FS`: sphere wrapped around a stung target with 1.8-power fresnel rim, pulsing bubbling lime pattern, deep/lime colour mix and `alpha = clamp(uAlpha * (0.62 + 0.30 * fres + 0.05 * bubbles), 0.0, 0.93)`), **Planet cube-morph vertex shader** (`PLANET_VS` + `uCubeMorph`: max-abs cube projection to half-extent 0.84, flat face-normal blend, position/normal mix; keeps `vObjPos` sphere mapping), **Abundance coin shader** (`COIN_VS + COIN_FS`: pos3 + normal3; metallic gold from `uEnvMap` equirectangular reflection `texture(uEnvMap, dirToEquirect(reflect(-V, Np)))`, Fresnel + 64-power specular, embossed raised rim / inner ring / 5-point star relief in local XZ, `uSeed` emblem rotation, `uTime` shimmer and `uAlpha`), **Ooo the colors filter shader** (`OOOCOLORS_VS/FS`: `gl_VertexID` full-screen triangle; `uHue` cycles continuously through all colours via a `hsv2rgb` colour-wheel conversion, spatial spectrum `vScreen.x * 0.30 + (1.0 - vScreen.y) * 0.16` + moving sine hue ripple, drifting rainbow bands, `uIntensity` / `uMaxAlpha` vignette, `uTime`, premultiplied alpha), **Roboto mecha shader** (`ROBOTO_VS/FS`: pos3 + normal3 + colour3 + part1; VS slides part 1 (punching arm) forward by `uArm * 0.36` along local +Z; FS renders glossy white/blue/red/yellow armour with key/fill light, 42-power specular, 2.4-power fresnel rim and an emissive pulsing visor/chest core/thrusters for part 2, output `vec4(col, uAlpha)`), **Charlie bulldog shader** (`CHARLIE_VS/FS`: pos3 + normal3 + colour3 + part1; VS hinges parts 1/2 (lower jaw + underbite teeth and tongue) open by `uBark` (y drop 0.12, z push 0.035) and wags part 3 (stubby tail) sideways by `uWag` (x shift 0.16); FS renders short fawn/brindle fur with wrapped diffuse, procedural streaks + hash grain, warm floor bounce and 2.2-power fresnel rim, glossy 64-power nose/eyes for part 4, gold 28-power collar tag for part 5, output `vec4(col, uAlpha)`), **Dumpling shader** (`DUMPLING_VS/FS`: pos3 + normal3; VS standard model/viewProj transform; FS object-space dough with `uCamPos` / `uTime` / `uSeed` / `uHighlight` / `uHit`: 13 pleats from `cos((az + top² × 0.85) × 13)`, dark groove + ridge AO, pale steamed dough → lighter pleated crown → golden toasted bottom, value-noise mottling, gathered top-knot tint, moist 44-power sheen, fresnel rim, flour speckles, highlight boost and white hit flash, output `vec4(col, 1.0)`), **Nuke mushroom-cloud shader** (`NUKE_VS/FS`: pos3 + normal3 + uv2; VS declares `uModel` / `uViewProj` / `uTime` / `uAge` / `uPart` / `uBillow` / `uSeed` and billows the cap torus (four rolling sines + swirl in XZ), boils the stem upward with chimney sway, ripples the ground surge and wavering Wilson ring; FS declares `uCamPos` / `uTime` / `uAge` / `uHeat` / `uSteam` / `uSmoke` / `uAlpha` / `uSeed` / `uPart` / `uMode` / `uGlowColor` / `uGlowStrength`, computes two-layer scrolling `nFbm` billowing density, Wilson-ring pale blue-white vapour branch, ash/dust/steam albedos, white-hot → yellow → orange → dark-red incandescent fire ramp, warm underglow + ember cracks, `uMode = 1` additive glow halo with fresnel rim, output `vec4(col, uAlpha)`), **Ice crystal shader** (`ICE_VS/FS`: pos3 + normal3, model/viewProj; lit frosted-ice material with soft directional light, 52-power white specular glint, 2.2-power fresnel rim, procedural internal frosty veins and slowly drifting crystalline sparkles in object space, `uColor` / `uTime` / `uAlpha` / `uSeed`, output `vec4(lit, alpha)`), **Mister Freeze beam shader** (`FREEZE_BEAM_VS/FS`: pos3 + uv2 + color3 + seed1 additive camera-facing ribbon; white-cyan 3.2-power core + 1.2-power glow halo, racing crystalline facets `sin(u·68 − t·24)`, pulsing frost flow, attachment flares at both ends, sparkling `hash21` crackles, `vec4(col * 1.05, 0.0)` additive output), stars/glow with wave lift, beams, points, desktop background, and the four depth occlusion variants |
| `src/effects.js`, `src/audio.js` | Explosion flash/sparks, impact dust puffs, coloured pickup bursts, beams, synthesized WebAudio SFX (shoot, pickup chime, hit), **voice-line loader/player** (`VOICE_LINES` — one pre-recorded line for every weapon: blaster, shotgun, supershotgun, machinegun, duallasers, quadlaser, sinewavenator, starpower, fan, powerspray, homing, triplemissile, flamethrower, banana, comet, watermelon, stickybomb, basketball, airbrush, imploder, mushroom, lightning, fart, beer, proteinbar, cupid, boomerang, flood, snow, rain, kitty, roodooken, comeoverhere, wind, rift, spin, dance, ascension, sakura, disco, glitch, misterfreeze, buzzswarm, roboto, cubeworld, abundance, ooocolors, slowmotion, annihilator, charlie, dumpling, nuke; `loadVoices`, `speakWeapon`), synthesized `basketball()` rubber bounce, synthesized `airbrush()` spray hiss, `imploder()` reverse-swell + boom, `mushroom()` throw "fwoop" / `mushroom('pop')` squishy splat, `lightning()` electric zap / `lightningHit()` crackle, synthesized `beerThrow()` glass clink/whoosh and `beerShatter()` glass smash + ringing shards + wet splash + thud, synthesized `proteinChomp(kind)` (0 = wrapper crinkle ticks, 1..3 = crunchy bites with rising pitch + low chomp thump, 4 = soft blue-filter whoosh), synthesized `cupid()` bowstring twang + arrow whoosh and `cupidLove()` sparkling 5-note harp arpeggio, synthesized `boomerang()` whirring throw (falling triangle whirr + sweeping band-passed whoosh) and `boomerangCatch()` wooden tok + chime, synthesized `flood()` deep water surge (sub rumble + swelling low-passed noise), `snow()` airy winter whisper + two falling icicle chimes, `rain()` two-layer shower (band-passed patter + highpass hiss), `kitty()` cute pitch-gliding "mew" (2 oscillators) + three makeover sparkle chimes, synthesized `roodooken()` energy-surge launch (saw + square pitch drops + sweeping band-passed blast) and `roodookenHit()` shove whomp + electric crackle, synthesized `comeoverhere()` metallic chain zip/rattle (triangle twang + thump + band-passed whoosh) and `comeoverhereGrab()` heavy chain clank (square + triangle + high-passed clatter), synthesized `rift()` space-tearing launch (two detuned gliding warp oscillators + sweeping band-passed fabric-rip whoosh) and `riftSwallow()` deep vacuum drop (sine sub-bass 82 → 26 Hz + low-passed swirling gulp), synthesized `spin()` accelerating whine (sawtooth 140 → 1240 Hz through a rising band-pass) + spinning band-passed whoosh and `spinPop()` bubble pop (pitch-dropping 720 → 140 Hz sine) + short high-passed click, synthesized `dance()` (a little 174 BPM synth drum & bass melody scheduled ahead for the full 8 s: sine kick 150 → 42 Hz, band-passed noise + triangle snare, high-passed noise hi-hats, low-passed saw/square sub-bass riff D2 D2 F2 C2 D2 D2 G2 E2 and an 8th-note square lead melody D4 F4 A4 …), synthesized `ascension()` (rising heavenly A-major shimmer: five sine/triangle chord voices A3 C#4 E4 A4 C#5 gliding up 1.5× through an opening low-pass + airy band-passed sweep) and `ascensionGone()` (two-note E6 → A6 sine twinkle per vanished planet), synthesized `sakura()` (gentle blossoming breeze + twinkling A-minor-pentatonic koto-like plucks A4 C5 D5 E5 G5 A5 C6 — triangle + octave sine per note through a low-pass — over a slow band-passed wind swell), synthesized `disco()` (a 4-bar, 120 BPM, 8 s disco groove scheduled ahead: four-on-the-floor sine kick 150 → 48 Hz on every beat, open hi-hats on the off-beats + closed hat ticks, handclaps on 2 and 4, octave-jumping saw/square bassline A2 A2 F2 G2, staccato sawtooth minor-7th string stabs Am7 / Am7 / Fmaj7 / G7 on the off-beat eighths and a triangle + octave-sine lead melody in A minor), synthesized `glitch()` (bit-crushed data burst: ten 42 ms square-wave chirps stepping between random pitches + three band-passed static bursts) and `glitchHit()` (three falling square bit-crunch blips + a high-passed hiss burst), synthesized `misterfreeze()` (glassy swept sine freeze ray 1320 → 420 Hz + four crystalline triangle partials + high-pass cold hiss) and `freezeShatter()` (high-pass ice crack + seven falling glassy triangle tinkles + low sine thump), synthesized `buzz()` (angry bee swarm: three detuned band-passed sawtooth voices with wobbling pitch + band-passed wing-beat noise) and `buzzSting()` (two quick falling band-passed sawtooth stings + tiny flutter noise tick), synthesized `roboto()` (rising band-passed sawtooth servo whine + triangle power-up hum + band-passed thruster whoosh) and `robotoPunch()` (155 → 42 Hz sine boom + two falling triangle metal-clang partials + low-passed crunch), synthesized `cubeWorld()` (rising band-passed triangle morph whirr + two stepped square cube-lock blips + band-passed geometric whoosh) and `abundance()` (six sparkling triangle coin-clink notes + band-passed coin-rain shimmer), synthesized `oooColors()` (seven ascending bright triangle colour-wheel notes + rising band-passed shimmer), synthesized `dualLasers()` (twin laser-machine-gun zap: a sawtooth and a square downward glide, one per barrel, over a quick high-passed noise sizzle), synthesized `quadLaser()` (4-barrel purple-white laser chord: four staggered, detuned sawtooth / square / triangle downward glides over a quick high-passed noise sizzle), `superShotgun()` (four staggered shotgun blasts from one trigger pull: the pre-calculated `shotgun-blast.wav` layered at 0 / 45 / 90 / 135 ms with slight pitch/gain lift, or four staggered `playSynthShotgun(offset)` booms), synthesized `sinewavenator()` (wobbling sine-wave sweep: a sine oscillator gliding back and forth 440 ↔ 660 Hz and an octave-lower triangle 220 ↔ 330 Hz over a rising band-passed shimmer), synthesized `starPower(typeIndex)` (deep solar thump sine 140 → 46 Hz under three staggered rising triangle chord notes — Yellow C5/E5/G5, Green A4/C#5/E5, Red G4/B4/D5 — over a band-passed shimmer), synthesized `fan(spinNorm, strength)` (band-passed wind whoosh + triangle motor hum, both rising in pitch and gain with blade spin), synthesized `powerSpray()` (sharp high-pressure water-jet tick: bright band-pass noise hiss through a 2.2 kHz high-pass, filter sweeping 5200 → 3000 Hz, plus a short 118 → 92 Hz triangle pressure-pump throb), `bark(barks = 2, pitch = 1)` / `charlie()` (plays the pre-calculated 4.0-second `charlie-bark.wav` through `BARK_GAIN = 0.85` with `pitch` as `playbackRate`; falls back to synthesized woofs: sawtooth growl 150 → 69 Hz through a band-pass formant 620 → 320 Hz + breath noise 1100 → 450 Hz when a noise buffer exists; `barks` clamped 1–3), synthesized `dumpling()` (soft doughy throw: sine falling 230 → 115 Hz + band-pass whoosh 760 → 360 Hz) and `dumplingBounce(kind, impact)` (lower rounder doughy bounce: sine base×1.9 → base → base×0.68 with base floor/wall 66, planet 78, ship 92 Hz + low-passed puff 720 → 240 Hz, gain scales with impact), synthesized `nuke()` (fully synthesized nuclear detonation: high-passed flash crack at 1800 Hz, sine sub-bass 105 → 26 Hz, triangle blast body 72 → 34 Hz, long low-passed thunder rumble 880 → 95 Hz over 3.4 s), synthesized `slowMotion()` (descending sawtooth + triangle tape-warp glides over a falling band-passed whoosh), synthesized `wind()` gusty breeze (low-passed swell + rustling band-passed leaves + soft whistling sine), and **fart sound loader/player** (`FART_FILES` 5 WAVs, `loadFarts`, `fart` random pick with pitch/gain jitter, `playSynthFart` fallback, `FART_GAIN = 0.95`), synthesized `flame()` / `banana()` / `boing()` / `comet()` effects, **watermelon-burst sample loader/player** (`WATERMELON_FILE`, `loadWatermelon`, `watermelon`, `WATERMELON_GAIN = 1.0`) with synthesized fallback (`playSynthWatermelon`), **explosion-sample loader/player** (`EXPLOSION_FILES`, `loadExplosions`, `explode`) with synthesized fallback (`playSynthExplosion`), the **homing-missile launch sample loader/player** (`MISSILE_FILE`, `loadMissile`, `missile`) with synthesized fallback (`playSynthMissile`) — played by the homing missile only, plus the **minigun and shotgun weapon-sound loaders/players** (`MINIGUN_FILE`/`SHOTGUN_FILE`, `loadMinigun`/`loadShotgun`, `minigun`/`shotgun`) with synthesized fallbacks (`playSynthMinigun`/`playSynthShotgun`), and the **Annihilator nuclear-explosion loader/player** (`NUCLEAR_FILE`, `loadNuclear`, `nuclear`, `NUCLEAR_GAIN = 0.85`) with synthesized fallback (`playSynthNuclear`); also `sampleFiles()` and `preloadAll(onProgress)` which preload all 171 sample files (156 voice lines + 4 explosions + 5 weapon SFX + 5 fart sounds) for the circular loading screen |
| `audio/voice/*.wav` | **Pre-calculated female voice lines** for all one hundred fifty-six weapons: `blaster.wav`, `shotgun.wav`, `supershotgun.wav`, `machinegun.wav`, `duallasers.wav`, `quadlaser.wav`, `sinewavenator.wav`, `starpower.wav`, `fan.wav`, `powerspray.wav`, `homing.wav`, `triplemissile.wav`, `flamethrower.wav`, `banana.wav`, `comet.wav`, `watermelon.wav`, `stickybomb.wav`, `basketball.wav`, `airbrush.wav`, `imploder.wav`, `mushroom.wav`, `lightning.wav`, `fart.wav`, `beer.wav`, `proteinbar.wav`, `cupid.wav`, `boomerang.wav`, `flood.wav`, `snow.wav`, `rain.wav`, `kitty.wav`, `roodooken.wav`, `comeoverhere.wav`, `wind.wav`, `rift.wav`, `spin.wav`, `dance.wav`, `ascension.wav`, `sakura.wav`, `disco.wav`, `glitch.wav`, `misterfreeze.wav`, `buzzswarm.wav`, `roboto.wav`, `cubeworld.wav`, `abundance.wav`, `ooocolors.wav`, `slowmotion.wav`, `annihilator.wav`, `charlie.wav`, `dumpling.wav`, `nuke.wav` (16-bit mono PCM, 22.05 kHz, ~1.2–1.6 s each) |
| `audio/sfx/explosion1.wav` … `explosion4.wav` | **4 pre-calculated fireball explosion sound effects** (16-bit stereo PCM, 44.1 kHz, 1.6–2.4 s): deep planetary boom, sharp cannon crack, long fireball roar, double-thump with debris rain |
| `audio/sfx/fart1.wav` … `fart5.wav` | **5 pre-calculated royalty-free fart sounds** (five distinct 24-bit PCM WAV recordings: mono/stereo, 24/44.1/48 kHz, 0.65–1.88 s, audible and unclipped). Played at random by the Fart weapon only |
| `scripts/generate-farts.mjs` | Optional dependency-free offline **research-informed flatulence synthesizer** (`node scripts/generate-farts.mjs`) that can regenerate `fart1.wav` … `fart5.wav` from a physically-inspired flatus model (flapping sphincter reed, pulsed turbulence noise, rectal/anal-canal resonances, wet bubbles, sputter dropouts). The current `audio/sfx/fart*.wav` files are the royalty-free replacements, not the synth output — do not run the script unless you want to overwrite them |
| `scripts/generate-voice.ps1` | Regenerates the 156 voice WAVs with Windows SAPI (female en-US voice, e.g. Microsoft Zira Desktop), including `supershotgun.wav` ("Super shotgun!"), `duallasers.wav` ("Dual lasers!"), `quadlaser.wav` ("Quad laser!"), `sinewavenator.wav` ("Sinewavenator!"), `starpower.wav` ("Star power!"), `fan.wav` ("Fan!") and `powerspray.wav` ("Power spray!") and `charlie.wav` ("Charlie!") and `dumpling.wav` ("Dumpling!") and `nuke.wav` ("Nuke!") |
| `scripts/generate-explosions.mjs` | Dependency-free offline synthesizer that renders the 4 explosion WAVs (`node scripts/generate-explosions.mjs`) |
| `audio/sfx/missile-launch.wav` | **Pre-calculated realistic missile launch sound** (16-bit stereo PCM, 44.1 kHz, 1.8 s): igniter crack + ignition thump, propellant fwoosh, burning rocket-motor roar with ~48 Hz flutter, receding exhaust hiss, propellant crackles. Played by the homing missile weapon only |
| `scripts/generate-missile.mjs` | Dependency-free offline synthesizer (layered filters/noise/oscillators) that renders `missile-launch.wav` (`node scripts/generate-missile.mjs`) |
| `audio/sfx/minigun-shot.wav` | **Pre-calculated realistic minigun round** (16-bit stereo PCM, 44.1 kHz, 0.3 s): firing-pin/bolt click, supersonic muzzle crack, saturated blast, low thump, ~72 Hz rotary-action whine, short tail. Played by the machine gun only (overlapping rounds at 0.085 s cadence give the continuous "brrrt") |
| `audio/sfx/shotgun-blast.wav` | **Pre-calculated realistic pump-action shotgun blast** (16-bit stereo PCM, 44.1 kHz, 1.15 s): hard muzzle crack, huge low boom, dense mid gas blast, smoky tail with room bounces, and the pump-action "chk-chk" at ~0.42 s / ~0.58 s. Played by the shotgun only |
| `scripts/generate-minigun.mjs`, `scripts/generate-shotgun.mjs` | Dependency-free offline synthesizers that render the minigun and shotgun WAVs (`node scripts/generate-minigun.mjs`, `node scripts/generate-shotgun.mjs`) |
| `audio/sfx/nuclear-explosion.wav` | **Pre-calculated unique nuclear explosion sound for the Annihilator** (16-bit stereo PCM, 44.1 kHz, **4.6 s**, 77% of energy below 120 Hz): shock-front double crack, huge saturated sub-bass pressure wave (88 → 21 Hz + 34 → 17 Hz), closing low-pass blast roar with billowing turbulence, four stereo-panned rolling thunder echo layers and sparse after-crackle sparks. Only `Game.fireAnnihilator()` plays it |
| `scripts/generate-nuclear.mjs` | Dependency-free offline synthesizer that renders `nuclear-explosion.wav` (`node scripts/generate-nuclear.mjs`) |
| `audio/sfx/watermelon-burst.wav` | **Pre-calculated realistic watermelon bursting sound** (16-bit stereo PCM, 44.1 kHz, 1.25 s, peak 0.89): crisp rind crack/smack transient, hollow body thunk, wet juicy flesh burst (gloop + splatter bands), gurgling amplitude-modulated pulp, 115 tiny pitched juice "plip" droplets panned wide in stereo, soft rind-clatter ticks and a fading wet tail. Played only when a thrown watermelon bursts on impact |
| `scripts/generate-watermelon.mjs` | Dependency-free offline synthesizer that renders `watermelon-burst.wav` (`node scripts/generate-watermelon.mjs`) |
| `audio/sfx/charlie-bark.wav` | **Pre-calculated Charlie the bulldog bark** (16-bit stereo PCM, 44.1 kHz, **exactly 4.0 s** / 176,400 frames / 705,600 data bytes, peak 0.88, RMS 0.087, stereo width 0.038): double "woof-woof!" bark (two chesty falling-pitch growls with body/bark/breath formants), a low rumbling growl tail and soft fading panting breaths; played by every Charlie bark/spawn via `AudioFx.bark()` / `charlie()` (falls back to the synthesized bark when not loaded) |
| `scripts/generate-charlie-bark.mjs` | Dependency-free offline synthesizer that renders the 4-second `charlie-bark.wav` (`node scripts/generate-charlie-bark.mjs`) |
| `index.html`, `style.css` | Minimal mixed-reality shell: launch gate, in-headset DOM overlay HUD, hidden dormant desktop HUD with score/weapon chips and hint. Loading bar/ring overlay removed (`#desk-loading`, loading CSS, and the WebGL `LOADING_VS/FS` HUD ring are gone). All weapon-name billboards / callout banners were deleted (no `#xr-announce` / `#desk-announce`, no `.weapon-announce` CSS; no `#xr-loading`). |
| `src/math.js`, `src/geometry.js`, `src/gl.js`, `src/rng.js` | Math, procedural meshes (sphere, ring, star, crystal, **`buildBanana()`** asymmetric Bezier crescent with five rounded peel ridges, green stem pedicel, dark blossom nub + per-part ranges, **`buildBeerBottle()`** lathed amber glass bottle, **`buildGlassShard()`**, **`buildProteinBar()`** 1.0 × 0.28 × 0.42 box slab, **`buildCupidArrow()`** wooden arrow with steel broadhead + white/rose feather fletchings (per-vertex colours), **`buildBoomerang()`** V-shaped painted wooden boomerang (swept airfoil arms + rounded elbow, UVs for the painted bands), **`buildWaterSurface()`** 96×104 tiled ocean grid covering the room footprint for the Flood shader, **`buildChainLink()`** oval-torus metal chain link and **`buildFish()`** (low-poly vertex-patterned fish: 10 × 10 body lathe, tail fan, dorsal + pectoral fins, dark hexagon eyes, pattern attribute 1 = pigment / ~0.08 = pale belly / 0.38–0.44 = fins / −1 = eye), **`buildDolphin()`** (16 × 12 body with girth key profile, rostrum, swept dorsal fin, horizontal tail flukes, pectoral flippers, dark eyes), **`buildIcicle()`** (unit hanging icicle for Mister Freeze: 8-segment, three-ring taper from radius 1 at y = 0 to a sharp tip at y = −1 with outward normals and a tip cap — 120 vertices), **`buildIceShard()`** (unit faceted crystal splinter for the Mister Freeze shatter burst: 5-sided elongated asymmetric crystal along local Y from −1 to +1 with flat-shaded bottom spike, belt facets and top spike — 60 vertices), **`buildBee()`** (unit Buzz Swarm bee: 8-segment striped body lathe along local +Z with stinger tail at −Z and head cap at +Z, four translucent flutter wings and two dark hexagonal eyes; pattern 0 body / 1 wing / 2 eye — 444 vertices), **`buildRoboto()`** (Gundam / Transformers-style unit humanoid mecha: flat-shaded armoured boxes and V-fin prisms — white/blue/red/yellow-white torso and limbs, head with yellow V-fin and glowing cyan visor, cyan chest core, big pauldrons, red left-arm shield, wing binders + glowing thrusters, blocky legs/feet and a large right punching arm reaching forward along local +Z; attributes pos3 + normal3 + colour3 + part1 where 0 = body / 1 = punching arm / 2 = emissive glow — 4,944 vertices), **`buildCharlie()`** (stocky English bulldog for Charlie: flat-shaded fawn/brindle boxes plus triangular rose-ear prisms — broad barrel torso with dark saddle, pale chest bib/belly, four short legs with pale paws and toes, big blocky skull, heavy brow, cheeks/jowls, pale muzzle snout, glossy black nose and amber eyes, folded ears, dark mouth interior, upper fangs, protruding underbite lower jaw (part 1) with four sticking-up teeth, pink lolling tongue (part 2), thick red collar with gold tag (part 5), stubby docked tail (part 3), glossy eye/nose part 4; attributes pos3 + normal3 + colour3 + part1 — 2,136 vertices), **`buildDumpling()`** (plump pleated soup dumpling for the Dumpling weapon: parametric 18 × 40 lat/lon grid with smooth accumulated normals — round belly radius ~1.0, flattened base at y ≈ −0.68, 13 spiral pleats gathering into a pinched top knot at y ≈ 1.04, ~1.72 units tall — 4,320 vertices; attributes pos3 + normal3), **`buildNukeCap()` / `buildNukeStem()` / `buildNukeBaseSurge()` / `buildNukeCondensationRing()`** (Nuke mushroom-cloud meshes, pos3 + normal3 + uv2: thick cap torus R 0.62 / r 0.50 → outer radius 1.12 with 0.12 dimple, 48 × 28 grid = 8,064 vertices; stem lathe y 0..1 with base radius 1.25 → waist 0.47 → flared top 1.05, 18 × 30 grid = 3,240 vertices; ground-surge torus R 0.74 / r 0.34, 40 × 20 grid = 4,800 vertices; thin Wilson condensation ring torus R 1.0 / r 0.10, 44 × 12 grid = 3,168 vertices), **`buildGoldCoin()`** (unit beveled gold coin for Abundance: radius 1 in the local XZ plane, thin axis Y, flat top/bottom faces, chamfered bevels + cylindrical rim, unit normals — 480 vertices), **`buildFan()`** (first-person handheld fan view model: teal/navy handle with grip ribs, power button and glowing LED, motor housing cylinder + accent ring, steel guard cage — outer rim torus, three rear + two front guard rings, 8 rear + 6 front radial spokes — and five pitched blades + spinning hub cap; pos3 + normal3 + colour3 + part1 where part 0 = static body, 1 = spinning blades/hub, 2 = LED), **`buildSpearHead()`** barbed steel spear head with socket collar for Come Over Here, mushroom, basketball, star and comet meshes), GL helpers, seeded RNG |

### Depth Sensing negotiation

The session is requested with:

```js
optionalFeatures: ['hit-test', 'local-floor', 'depth-sensing', 'dom-overlay', 'hand-tracking'],
depthSensing: {
  usagePreference: ['cpu-optimized', 'gpu-optimized'],
  dataFormatPreference: ['luminance-alpha', 'float32'],
}
```

- **CPU depth** is preferred because the raw depth buffer is also used to map the room's free air for
  star/planet placement. The same data is packed into a texture for the GPU occlusion pre-pass.
- **GPU depth** (if the runtime only offers that) is used directly for occlusion; room mapping falls back
  to hit-test placement + an ambient star field (stars behind real surfaces are still hidden by the depth
  pre-pass).
- **No depth** → the session still runs without occlusion.
- If the full session request fails, the app retries without depth-sensing.

### Occlusion pre-pass (per eye, every frame)

1. Clear colour (transparent) + depth.
2. Disable colour writes, `depthFunc(ALWAYS)`, draw a full-screen triangle with a shader that:
   - maps each colour-view pixel to depth-buffer UVs with `normDepthBufferFromNormView`,
   - decodes real depth in metres (`dot(tex.ra, vec2(255, 65280)) * rawValueToMeters` for
     `luminance-alpha`, `tex.r * rawValueToMeters` for `float32`),
   - projects `-dist` through the view projection and writes the resulting window depth to
     `gl_FragDepth` (invalid depth → far plane 1.0).
3. Re-enable colour writes and render the virtual scene with normal `LESS` depth testing. Anything
   behind real geometry fails the depth test; additive glows/beams use `blendFuncSeparate(ONE, ONE, ZERO, ONE)`
   so framebuffer alpha stays 0 for clean passthrough compositing.

### Planet sizing

- Every planet (ringed or not) spawns with a **random radius between 0.15 m and 0.30 m** — a random
  diameter between **30 cm and 60 cm** (`PLANET_RADIUS_MIN`, `PLANET_RADIUS_MAX`,
  `Game.pickPlanetRadius()`), so planets vary in size across the room and between respawns.
- Ringed planets use the same random size range; the ring spans radius 1.22–1.76 × the sphere radius
  and is tilted so it reads clearly, so the ring scales with the planet.
- Each planet stores its own `radius` and `boundR` (= radius): projectile/missile collisions and the
  hitscan blaster's aim-assist sphere (`radius + 8 mm`) follow the actual size; placement clearance
  (`validSpot` / `findSpot` room-map free-space checks, hit-test offset, floor margin) uses the
  radius picked for the spawn; fireball size and fracture debris chunks scale with it too.

### Planet spawn spacing

- `PLANET_SEPARATION = 1.0` m keeps every planet currently in play at least 1 m from every other
  planet (3D centre distance).
- `Game.recordPlanetSpawn(planet)` appends each newly spawned planet's position to
  `planetSpawnHistory`, trimmed to the last `PLANET_SPAWN_HISTORY = 4` planet spawns. `spawnPlanet`
  calls it on every successful spawn (initial spawns, respawns and Annihilator replacements).
- `validSpot` rejects any candidate position closer than `PLANET_HISTORY_CLEARANCE = 1.0` m to any
  of those last 4 spawn positions — **even if those planets have since been destroyed** — so the
  next planet always spawns at least 1 m away from the last 4 planets and respawns never pile up
  in the same spot. `reset()` clears the history. Placement searches were widened (24 hit-test /
  32 free-space / 96 fallback candidates) so a valid 1 m-clear spot is still found reliably.

### Field-of-view planet respawns

- New rule: whenever **no planet is inside the player's field of view**, the game unspawns up to
  **3 planets from behind the player** and respawns them inside the field of view.
- FOV constants: `VIEW_HALF_FOV_H = 0.74` rad (≈42.4° to each side → ~85° wide, matching the desktop
  camera's 16:10 horizontal FOV), `VIEW_HALF_FOV_V = 0.52` rad (≈29.8° up/down → ~60° tall, matching
  its vertical FOV), `VIEW_RELOCATE_COUNT = 3`, `VIEW_RELOCATE_COOLDOWN = 0.35` s. Respawn samples use
  85% of each half-angle (≈36° / 25°), so new planets always appear comfortably inside the screen.
- View direction: `Game.update()` reads `ctx.viewDir` — `src/main.js` passes the **desktop camera
  forward** (`dir`) and the **XR head gaze** (`ctrl.headDir`). Callers without `viewDir` fall back to
  the primary aim ray (`ctx.aimRays[0].dir`); with neither (unit-test contexts) the rule is a no-op.
- Detection: `planetInView()` tests azimuth/elevation against the FOV half-angles (plus the planet's
  angular radius so a planet overlapping the edge counts) and requires a positive forward distance
  (planets behind the view plane are never "in view").
- Relocation: `relocatePlanetsIntoView()` picks up to 3 planets outside the view, **planets behind
  the player (negative forward distance) first** (most deeply behind first, then off-view planets to
  the sides), unspawns them silently (no explosion, debris, score or `destroyed` change), and respawns
  fresh planets via `findViewSpot()` — rejection sampling inside the view cone (~85% of each half
  angle) at 1.05–2.5 m (fallback 0.85–3.3 m) from the head, accepting only spots where the planet's
  full angular radius still fits inside 95% of the horizontal and vertical half-angles (so a large,
  close planet never pokes out of the screen). New planets obey the normal spacing
  rules: `PLANET_SEPARATION`, 1 m `planetSpawnHistory` clearance, floor/ceiling margins, stars,
  powerup clearance, `roomMap.isFree` in mapped rooms, and stay inside the room box in desktop preview.
  They use the normal `spawnPlanetAt()` path (pop-in animation, Kitty/Disco/Dumpling/Cube World
  makeovers, spawn-history recording) and inherit the extended arsenal's active 20 s makeovers.
- Safety: planets busy with another weapon's sequence (`frozen`, `riftSucking`, `spinActive`,
  `ascending`, `ascended`, `lime`) are skipped. If fewer than 3 in-view spots can be found, the
  unreplaced planets are put back, so the planet count and `pendingSpawns` never change. Relocation is
  skipped while spawning is held (`ctx.allowSpawn === false`, `spawnPause > 0`, an active Annihilator
  `wave` or `imploder` sequence). `viewRelocateCooldown` throttles retries for `0.35` s so an empty
  view with no free space (e.g. facing a wall in a mapped room) does not retry every frame;
  `viewRelocated` counts how many planets have been respawned in view since the last reset.
- Tests: `tests/view-respawn.test.mjs` (15 tests) — 3-for-3 relocation when the view is empty, no
  action when one planet is visible, 5→3 preference for behind planets, busy-planet skips, spawn
  pauses/waves, aim-ray fallback and no-view no-op, angular FOV edge cases, all view directions,
  cooldown throttling, failed-placement restore + retry, spacing/clearance/room-map constraints,
  makeover inheritance, pendingSpawns preservation, legacy contexts and main/README wiring.

### 32 planet types

The original eight types (indices 0–7) keep their names, spawn slots and dedicated hand-written
legacy `PLANET_FS` shader branches unchanged (`pattern: 0`). The 24 new organic sci-fi worlds
(indices 8–31) were chosen from a web survey of classic science-fiction planets and exoplanet
archetypes (Dune's Arrakis; Star Wars' Tatooine, Hoth, Mustafar, Dagobah, Endor, Kamino, Bespin,
Geonosis, Felucia, Exegol, Naboo, Dantooine, Alderaan and Yavin IV; Avatar's Pandora; Lem's Solaris;
Alien's LV-426; Forbidden Planet's Altair IV; Star Trek's Vulcan; Doctor Who's Gallifrey; The
Chronicles of Riddick's Crematoria; Green Lantern's Oa; plus the ringed jewel world Saturnia) and are
rendered data-driven from `PLANET_TYPES` (in `src/game.js`). All look designs are **organic natural
biomes** — the earlier grid-like crystal lattice, machine-panel and city-light worlds (Krypton,
Cybertron, Coruscant, Magrathea) were removed and replaced by Naboo Lake Country, Dantooine Prairie,
Alderaan Alps and Yavin IV Jungle, and the Exegol storm world uses soft rolling storm clouds instead
of lightning-line webs.

**Rings:** exactly **one third of the 24 new worlds (8)** carry Saturn-like rings — Tatooine Wastes,
Hoth Ice Moon, Bespin Gas Giant, Solaris Ocean, Gallifrey Ember, Altair IV Violet, Oa Emerald and
Saturnia Ringed Jewel (plus the legacy Ringed Giant, 9 ringed worlds in total).

| Index | Planet | Pattern family | Notes |
|---|---|---|---|
| 0–7 | Terra, Gas Giant, Ice World, Lava World, Ringed Giant (ringed), Desert World, Cratered Moon, Toxic Cloud | legacy `0` | original dedicated shader branches |
| 8–9 | Arrakis Dunes, Tatooine Wastes (ringed) | 1 dunes | wind-carved sand ripples; Tatooine adds rocky flats |
| 10 | Hoth Ice Moon (ringed) | 2 ice | snow drifts, wind streaks, blue crevasses |
| 11, 27 | Mustafar Magma, Crematoria Scorch | 3 molten | dark crust split by glowing lava; Crematoria blue-black scorch |
| 12 | Naboo Lake Country | 4 meadow | rolling green grasslands, lakes, braided rivers, soft clouds |
| 13 | Dantooine Prairie | 5 savannah | golden plains, winding riverbeds, acacia-like groves |
| 14 | Alderaan Alps | 6 alpine | snow-capped mountain ridges, forested valleys, glacial tarns |
| 15, 21 | Pandora Bioluminescent, Felucia Fungal World | 7 bioluminescent | glowing flora clusters / fungal veins |
| 16, 23 | Kamino Ocean, Solaris Ocean (ringed) | 8 ocean | storm clouds / violet shimmering swells |
| 17 | Dagobah Swamp | 9 swamp | murky bogs, moss, low mist |
| 18, 26, 29, 30, 31 | Bespin Gas Giant (ringed), Gallifrey Ember (ringed), Altair IV Violet (ringed), Oa Emerald (ringed), Saturnia Ringed Jewel (ringed) | 10 gas bands | striped giants with storms |
| 19, 28 | Geonosis Red Rock, LV-426 Barren | 11 rocky | cratered, windswept rock and dust |
| 20, 25 | Endor Forest Moon, Yavin IV Jungle | 12 forest | forested continents, seas and clouds; Yavin IV adds a dense multi-layer jungle canopy braided by wide rivers |
| 22 | Exegol Storm World | 13 storm | brooding rolling storm clouds lit from within by soft glowing pockets |

Every type carries a four-colour palette (`[base, highlight, dark/rock, glow/cloud]`), a `pattern`
family id (1–13) and an emissive `glow` strength; the renderer uploads them as `uCol0..uCol3`,
`uPattern` and `uGlow` so the shader needs no extra per-type branches. Debris chunks copy the planet's
`pattern` (as `lookPattern`, keeping `chunk.pattern` for the fracture pattern index), `glow` and
palette, and `interiorColor()` uses a data-driven rocky-mantle material with
accent-coloured glowing veins for all types ≥ 8. Spawn weights cover all 34 planet types (sum 100: the
original eight total 42, the 24 sci-fi worlds 58).

**Five shader programs, compiled asynchronously.** The planet fragment shader is composed in
`src/shaders.js` from shared source pieces (`PLANET_FS_HEAD`, `PLANET_FS_SETUP`, `PLANET_FS_TAIL`,
the two `interiorColor` variants and the 13 pattern branches) and split into `PLANET_PROGRAMS`:
index 0 is the legacy shader for types 0–7, and indices 1–4 are sci-fi pattern groups
(`PLANET_SCI_GROUPS`: dunes/ice/molten/meadow, savannah/alpine/bioluminescent, ocean/swamp/gas bands,
rocky/forest/storm/**watermelon rind/basketball leather**). Pattern 14 is the Watermelon weapon look
(green stripey rind outside; its `interiorColor()` `uPattern == 14` branch paints torn chunk faces
red flesh with dark seeds) and pattern 15 is the Basketball weapon look (pebbled orange leather with
black curved seams, pseudo type 101); neither is a planet type. `planetProgramIndex(type, pattern)` picks the program; the renderer binds it
per planet and per debris chunk (`usePlanetProg` + `setPlanetLook`). Splitting keeps every program
small — a single shader carrying all 34 looks froze the landing page for over a minute on ANGLE
D3D11/HLSL where noise-heavy shaders compile slowly. `createProgramAsync()` (`src/gl.js`) uses
**`KHR_parallel_shader_compile`** and polls `COMPLETION_STATUS_KHR` from a 24 ms timer
(`whenPlanetShadersReady()`), so the driver compiles the planet programs on worker threads while
the landing page stays responsive; browsers without the extension fall back to synchronous builds.

### Planet destruction physics

When a shot connects, `DebrisSystem.shatter()` replaces the intact planet with solid pieces:

1. **Fracture** (`src/fracture.js`, pre-computed at start-up): three patterns, each splitting a
   frequency-2 geodesic sphere (80 outer facets) into **18 convex Voronoi cells**. Seeds are scattered
   through the unit ball; each cell is produced by clipping the base polyhedron with the perpendicular
   bisector planes to every other seed. Every cell is a closed convex polyhedron, and the cells tile
   the whole sphere (their volumes sum to the geodesic polyhedron volume, 3.659 ≈ 87% of 4π/3).
   Geometry is stored relative to each chunk's volume centroid with flat per-face normals; each vertex
   is flagged `cut` (0 = outer planet facet, 1 = fresh fracture face). A second position attribute keeps
   the planet-local coordinates so outer facets sample the **exact surface pattern** the intact planet
   was showing at the moment of impact; fracture faces use a separate `interiorColor()` material per
   planet type (e.g. Terra mantle with glowing magma veins, molten lava, crystalline ice, banded gas
   giant interior, lunar rock with mineral flecks).
2. **Rigid bodies** (`src/debris.js`): each chunk spawns at the same world transform the rendered planet
   had (including tilt, spin and bob), then gets:
   - an outward radial velocity (0.55–1.45 m/s × size factor) plus 0.35–1.05 m/s of momentum along the
     shot direction plus random jitter, so pieces blast ahead of the shot;
   - a random tumble axis at 2.5–8 rad/s, integrated with quaternion kinematics (`quatIntegrate`);
   - gravity (−3.0 m/s²), linear/angular drag, and a spherical collider sized from the chunk's extent;
   - life of 4–5 s, shrinking away smoothly over the final 0.9 s.
3. **Collisions** (sub-stepped at ≤ 12.5 ms to prevent tunnelling):
   - **floor plane** at `floorY` (always active, restitution 0.42, friction 0.84);
   - **mapped real room**: occupied 8 cm RoomMap voxels (floor, walls, furniture detected by depth
     sensing) via `RoomMap.collideSphere()` — sphere vs voxel AABB with push-out, bounce
     (restitution 0.34) and tangential friction — so debris realistically bounces off your table or
     wall and settles on real surfaces;
   - **chunk vs chunk**: mass-weighted overlap separation and impulse response (restitution 0.22),
     with resting chunks acting as static obstacles;
   - slow chunks on horizontal support settle to rest; strong impacts trigger small dust puffs.
4. **Rendering** (`src/scene.js`): each chunk is drawn with the planet shader using
   `model = T(position) · R(orientation quaternion) · S(planetRadius)`; debris is opaque and depth-tested,
   so it is also correctly occluded by real objects through the depth pre-pass.

### Explosion sprites & the animated fireball texture

- **Texture atlas** (`src/fireball.js`, generated once at start-up — no image files): `createFireballAtlas()`
  renders 16 frames of 128×128 px into a 512×512 RGBA8 atlas (4×4 grid, premultiplied alpha). Each
  frame `t ∈ [0, 1)` is evaluated per pixel from 3D value-noise fbm advected outward and evolving over
  time:
  - a white-hot core flash at `t ≈ 0` (`exp(-r²)` spike),
  - an expanding fireball (`R = 0.26 + 0.66·(1 − (1 − t)^2.4)`) with a noise-displaced ragged
    silhouette and hot/cool turbulent pockets,
  - a temperature colour ramp (dark ember → deep red → orange → yellow → white-hot) cooled over time,
  - late-stage blend into dark smoke with alpha fading out, and a transparent border so the quad edge
    is invisible.
  Frame order: bottom-up rows in the atlas match GL texture space; generation takes ~0.2 s once.
- **Sprites** (`src/explosions.js`): every hit spawns a main fireball (billboard width
  `0.85 + 1.4 × planetRadius` m, life 0.9 s) plus two smaller side fireballs at random offsets with
  0.02–0.09 s delays and 0.6–0.8× lifetimes for a fuller burst silhouette. Each sprite has a random
  start rotation and a slow ±0.7 rad spin over its life.
- **Rendering** (`FIREBALL_VS/FS` + `SceneRenderer`): instanced camera-facing quads built from the
  camera's right/up vectors (`viewMatrix` rows), with an instanced dynamic buffer of
  `center(3) · size · progress · rotBase · rotSpin · alpha`. The fragment shader picks the atlas frame
  `floor(progress × 16)`, samples it with a half-texel inset to avoid bleeding between frames and
  multiplies by the per-sprite `alpha` fade. Sprites use premultiplied alpha blending
  (`ONE, ONE_MINUS_SRC_ALPHA`, alpha treated the same) with depth testing on and depth writes off, so
  they composite cleanly over passthrough and are occluded by real geometry and opaque chunks in front
  of them.
- **Animated flame sprites** (`src/flames.js` + the same billboard program): a second **looping**
  atlas (16 frames, 4×4, 64 px) of procedural flame tongues — swaying centreline, tapering width,
  seamlessly upward-scrolling cross-faded turbulence, warm orange-gold ramp with a small bright core
  and transparent borders — is drawn in a dedicated 960-sprite instanced pass (`flameVao`,
  `flameInstBuf`, `setFlameAtlas`) right after the fireballs. Every sprite advances through the atlas
  at `FLAME_ATLAS_FPS = 20` frames/s (`progress = fract(frameOffset + age × FPS / 16 × loopRate)`),
  grows from `size` to `sizeEnd`, and fades in/out via per-sprite alpha. **Flamethrower sprite
  density is doubled (2× sprite count):** flying flame blobs shed a sprite trail every **0.025 s**
  (was 0.05 s; ~143 live sprites after 1 s of stream vs ~70 before), the nozzle spawns **4** flame
  sprites per tick (was 2), ignition bursts spawn **12** puffs (was 6), and burning planets/spaceships
  emit flame tongues around their surface every **0.014 s / 0.013 s** (was 0.028 s / 0.026 s) until
  they explode. The sprite pool (`FLAME_MAX_SPRITES` in `flames.js` and `MAX_FLAME_SPRITES` in
  `scene.js`) was raised from 480 to **960** to hold the denser trail.

### Weapon powerups, crystals & projectiles

**Spawning** (`Game.update`): `powerupTimer` starts at `POWERUP_INTERVAL = 5` s. When it expires and
fewer than 3 powerups are on the field, `spawnPowerup(ctx)` places a crystal using the same room-aware
logic as planets (WebXR hit-test anchors → observed free-space voxels → ambient fallback, with
clearance from walls and stars) and resets the timer to 5 s. **Planet exclusion:** a powerup never
spawns within `POWERUP_PLANET_CLEARANCE = 1.0` m (3D distance) of any planet, and symmetrically new
planets also keep at least 1 m from existing powerups — so crystals and planets can never collide or
overlap. If the field is already full (`MAX_POWERUPS_ON_FIELD = 3`), that tick is skipped and the timer restarts, so the next attempt happens 5 seconds later; a placement failure retries after 1 s. Powerups bob, spin and vanish after
`POWERUP_LIFETIME = 22` s (shrinking over the last 1.5 s).

**Equal spawn odds**: `POWERUP_TYPES` gives every one of the 48 weapon crystals `weight: 1`
(total 155), and `pickPowerupType()` draws uniformly over the list — each powerup has exactly a
**1/155 (≈0.65%)** spawn chance, so the shotgun and machine gun are no more common than any other
weapon. Covered by `tests/powerup-spawn.test.mjs`.

**Weapons** (`WEAPONS` in `src/game.js`):

| Type | Powerup colour | Ammo | Fire interval | Behaviour |
| --- | --- | --- | --- | --- |
| Blaster (default) | cyan | ∞ | 0.20 s | Hitscan beam, **1 damage** per shot → 3 shots destroy a planet (or collects a powerup) |
| Shotgun | orange | 8 shells | 0.50 s | 7 pellets, cone half-angle 0.115 rad, 22 m/s, 0.55 s life, **1 damage each** |
| Super Shotgun | super-rose | 8 ammo (4 shots = 28 pellets per ammo) | 0.50 s | **Just like the Shotgun, but ONE ammo fires FOUR shots**: 4 × 7-pellet blasts in the same 0.115 rad cone with the same 22 m/s / 0.55 s / 1-damage pellets (independent random spread per shot → 28 pellets per trigger pull); 8 trigger pulls = 32 shots = 224 pellets then reverts to the blaster; `AudioFx.superShotgun()` layers the shotgun sample four times at 0 / 45 / 90 / 135 ms |
| Machine Gun | lime | 60 rounds | 0.085 s | 1 bullet per shot, 0.014 rad spread, 30 m/s, 0.5 s life, **1 damage each → 3 hits** |
| Dual Lasers | laser red | 100 ammo (200 bolts) | 0.075 s | **2 parallel laser bolts fired at the same time, exactly 12 cm apart (±6 cm from the aim line)**, identical direction/speed (36 m/s, no spread), 0.5 s life, **1 damage each → two bolts from one pull deal 2 damage**; 100 trigger pulls per crystal, then reverts to the blaster; twin-layer beams (red glow + white-hot core) and synthesized `AudioFx.dualLasers()` twin zap |
| Quad Laser | ultraviolet white | 100 ammo (400 bolts) | 0.075 s | **4 parallel purple-white laser bolts fired at the same time at the corners of a 15 cm × 15 cm square (±7.5 cm right/up from the aim line)**, identical direction/speed (36 m/s, no spread), 0.5 s life, **1 damage each → three corner bolts destroy a fresh 3 HP planet in one pull**; 100 trigger pulls per crystal, then reverts to the blaster; twin-layer beams (electric-purple glow + purple-white hot core) and synthesized `AudioFx.quadLaser()` 4-barrel chord |
| Star Power | solar amber | 3 Suns (Yellow, Green, Red) | 0.95 s | **80 cm diameter Sun** (`STAR_POWER_DIAMETER = 0.8`, radius `STAR_POWER_RADIUS = 0.4` m, collision radius 0.4 m) launched at 8 m/s for 1.1 s (8.8 m range); **explodes anything it hits instantly** (full 3 HP planet destroyed in one hit +100 with bigger fireball/debris/explosion; ship destroyed +150); three Sun types cycle **Yellow → Green → Red** per shot (one of each Sun per 3-ammo crystal), each with its own photosphere/core/corona colours; touching a powerup collects it; floor/range expiry harmless coloured burst; rendered as an animated `STAR_POWER_VS/FS` photosphere + additive corona; synthesized `AudioFx.starPower(typeIndex)` chord per Sun type |
| Power Spray | pressure-wash blue | 100 spray ticks | 0.06 s | **High-pressure water spray gun**: 3 water droplets per tick in a 0.09 rad cone (12 m/s jet, drag 1.4, light gravity 0.9, 0.4 s life, radius 0.1) + water mist; water cleans instead of damaging — `planet.clean` / `ship.clean` climb 0 → 1 at 0.12 per hit (9 hits = spotless), washing away airbrush paint and Kitty/Disco/Glitch makeovers too; **planets lose all stripes/patterns** (planet shader `uClean` → smooth polished palette surface), **spaceships lose all rust/grime/chips/scratches** (ship shader `uClean` → spotless fresh paint); clean-water splash bursts; harmless; synthesized `AudioFx.powerSpray()` hiss + pump throb per tick |
| Fan | breeze blue | 100 wind ticks | 0.055 s | **Handheld fan held in first person** (`buildFan()` + `FAN_VS/FS`, five blades spinning via `uSpin`): while the trigger is held the fan spins up from `FAN_SPIN_IDLE = 5` to `FAN_SPIN_MAX = 72` rad/s (`FAN_SPIN_ACCEL = 55` rad/s² per 0.055 s tick); each tick blows a 4.6 m / 0.52 rad wind cone whose push strength grows with spin (`FAN_PUSH_MIN = 0.35` → `FAN_PUSH_MAX = 1.0`, `FAN_PUSH_ACCEL = 9.5` m/s²), **pushing planets, spaceships, powerup crystals, Star Power suns and debris chunks back away from the player** (radial + forward push, distance falloff, ship `fanOff` displacement applied in flight); spin decays at 48 rad/s² after release; 3 wind-streak particles + synthesized `AudioFx.fan(spinNorm)` whir per tick |
| Sinewavenator | wave green | 12 ammo | 0.36 s | **Sinusoidal green projectile**: flies forward at `SINEWAVENATOR_SPEED = 9` m/s along the aim while weaving ±`SINEWAVENATOR_AMPLITUDE = 0.28` m along the aim's up axis with `SINEWAVENATOR_WAVELENGTH = 1.1` m (`lateral = amplitude·sin(2π·distance/wavelength + phase)`), 0.65 s life (5.85 m range), collision radius 0.14 m, **1 damage**; successive shots alternate phase by π; **leaves green circle point-sprites** (`SINEWAVENATOR_CIRCLE_COLOR`, size 0.06, every 0.085 m along the exact sine curve, 0.8 s life) plus a bigger green head circle; no straight beam; synthesized `AudioFx.sinewavenator()` wobbling sine sweep |
| Homing Missiles | pink | 4 missiles | 0.55 s | Launch at 4.2 m/s, accelerate 9.5 m/s² to 11.5 m/s, turn ≤ 20 rad/s; locks the **planet or spaceship** closest to the aim ray, swings into a tilted orbit and **spirals in with round helical loops** (braking to ~4.2–4.8 m/s in orbit) before diving in; **3 damage** to planets, one-hit ship kill (+150, 1.2× debris power); dense smoke trail |
| Triple Missile | rocket coral | 3 volleys | 0.70 s | **Triple homing volley** using the exact same homing missile code/behaviour as Homing Missiles (4.2 → 11.5 m/s, 9.5 m/s² accel, ≤ 20 rad/s turn, tilted orbit + helical spiral-in, 3 damage to planets, one-hit ship kill +150, dense smoke trail, pre-calculated rocket launch sound) — each trigger pull launches **3 homing missiles on a circle formation** perpendicular to the aim direction with **15 cm between adjacent missiles** (`TRIPLE_MISSILE_SPACING = 0.15`, circle radius `0.15 / √3 ≈ 8.66 cm`); each missile has its own launcher smoke (2 puffs per tube), shares the picked homing target and flies its own homing path; one launch sound per volley; 3 volleys per crystal |
| Flamethrower | flame red-orange | 100 ticks | 0.055 s | 2 flame blobs per tick, 0.15 rad cone, 7.4 m/s launch, exponential drag 2.0 + buoyancy 1.0, 0.52 s life (≈ 2.3–2.6 m reach), collision radius 0.15 m; **ignites planets/spaceships instead of damaging HP** — burning targets explode **2 s (`FLAME_BURN_TIME`) after ignition** with normal debris/fireball/score; animated flame sprite jet + burning flames; synthesized flame-jet roar |
| Banana | bright yellow | 3 bananas | 0.60 s | Spinning throw at **1.5 m/s** (50% of the previous 3 m/s; spin 18 rad/s, +12% speed and +10% spin per bounce), collision radius 0.13 m, 8 s life; **one-hit destroys any planet (full 3 damage) or spaceship** (1.25× debris/blast power); on every hit it **"boings"**, sparkles, bounces off and **aims directly at the nearest unvisited planet/spaceship**; **deleted after the 3rd bounce**; rendered as a glossy procedural golden-yellow banana mesh (4,680 vertices: asymmetric Bezier crescent body with five rounded longitudinal peel ridges, pale-green stem pedicel, dark-brown blossom nub; three tinted draw parts) with a warm halo; synthesized "fwip" throw whoosh + spring "boing" on each bounce |
| Comet | icy blue | 3 shots | 0.80 s | Straight streaking flight at **2.125 m/s** (25% of the previous 8.5 m/s), collision radius 0.16 m, 4.5 s life, comet trail (`trailLife` 0.45 s, ribbon width 0.16 m) + sparkles; **same halo + ribbon trail model as the ambient scenic comets** (icy-blue `COMET_COLORS[0]`); **one-shot kill** on the first planet (full 3 damage, 1.35× debris/blast) or spaceship (+150, 1.35× blocky debris); consumed on impact with an icy sparkle burst; synthesized icy shimmer whoosh + chimes |
| Watermelon | crimson flesh red | 3 watermelons | 0.75 s | **Twice the banana's size** (radius 0.26 m = 2 × 0.13 m), spinning 6 m/s throw (spin 11 rad/s), 6 s life; **one-shot kill** on any planet (full 3 damage, 1.3× debris/blast) or spaceship (+150, 1.3× blocky debris); **explodes on impact with the same Voronoi physics as planets** (`DebrisSystem.shatter`) into green-rind/red-flesh chunks (pattern 14 + `interiorColor()` watermelon branch) with red/green juice bursts, also splats on the floor; **pre-calculated realistic watermelon bursting sound** (`watermelon-burst.wav`, rind crack + thunk + wet splatter + gurgle + juice droplets); crystal colour crimson |
| Sticky Bomb | plasma violet | 3 bombs | 0.70 s | Thrown at 9 m/s (spin 12 rad/s, collision radius 0.12 m); **sticks to the first planet or spaceship hit** and rides along with it, **3 s fuse** (`STICKY_FUSE_TIME`), blinking faster/hotter as it counts down; detonation is **2× normal size** (2× fireball: `2 × (0.85 + r × 1.4)` planet / `2 × SHIP_FIREBALL_SIZE` ship; 2× particle scale; 2× debris blast power); sprays glowing **fragments** — 2 aimed fragments per remaining planet/ship within `STICKY_CHAIN_RADIUS = 2.5 m` that **collide with those objects and chain-explode them** with the same 2× blast (their own fragments continue the chain) + 7 radial spray fragments; removed harmlessly if the target dies before the fuse; crystal colour plasma violet |
| Basketball | burnt orange | 3 basketballs | 0.50 s | **Harmless bouncy ball** (radius 0.16 m, 7.5 m/s throw, 6 m/s² gravity, 12 s life, rolling rotation); **never destroys/damages/scores** — bounces off planets (restitution 0.82 + knocks them away at `0.6 × impact` + 0.45 m/s pop), off spaceships (reflection only), off the **real floor** (0.72) and room walls/ceiling (0.7); knocked planets then fly under gravity (5.5 m/s²), **fall and bounce off the real floor** (`floorY + radius`, restitution 0.55 + dust), off walls (0.6) and **off each other** (planet-planet bounces, restitution 0.7), settling on the floor; rubber "bomp" sound on every bounce |
| Mushroom | toadstool red | 3 mushrooms | 0.65 s | Red cap with white spots (cream stem + pale ridged gills, `MUSHROOM_VS/FS`); thrown at 7 m/s with gentle gravity 2.2 m/s², spin 8 rad/s, radius 0.15 m, 4 s life; on planet impact the hit normal is converted into the planet's local object space so mushrooms are **attached to the surface and spin with the planet** as it spins (`planetOrientationMatrix` + planet model, including tilt, glitch turns, dance, Spin squash and bob), and spawns a colony of **28 mushrooms growing all around the planet outward from the original mushroom** (`MUSHROOM_SPREAD_TIME = 2.6 s`, delay increases with angular distance θ from 0 → π; `MUSHROOM_GROW_TIME = 0.5 s` ease-out-back pop-in; max 3 colonies / 64 mushrooms per planet); **harmless** (no HP/score/debris); ship/floor/expiry splat in a red/white puff; synthesized "fwoop" + squishy pop |
| Imploder | event-horizon indigo | 1 burst | 0.90 s | **Spherical implosion then outward blast**: 2.4 s suction pulls **all planets, spaceships, powerup crystals and stars** into the player (planets/ships/powerup crystals on spiral paths, shrinking targets; stars sucked straight radially inward with no spin via the star/glow shaders, contracting indigo shell); at 2.4 s everything explodes outward — targets destroyed with outward 2.4× debris/fireball blast, powerup crystals burst in their own colour and are removed (no score/weapon change), stars flung out to 2.6× radius and faded, expanding violet shockwave shell for 1.2 s; planet/ship/powerup spawns held for the 3.6 s sequence; then a fresh default star field fades in over 1.6 s; synthesized reverse-swell + boom |
| Airbrush | purple | 80 ticks | 0.06 s | 3 purple paint droplets per tick in a 0.12 rad cone, 9 m/s with drag 1.6, 0.4 s life, radius 0.10 m, coverage +0.12 per droplet hit; **purely cosmetic — never destroys, damages or scores**; paints any planet or spaceship purple (`planet.paint` / `ship.paint` 0..1 via `uPaint` in the planet + ship shaders); purple mist particles + synthesized spray hiss |
| Lightning | electric white-blue | 1 strike | 1.00 s | Chain-lightning: animated jagged bolt extends player → aimed planet/spaceship in 0.22 s (`LIGHTNING_EXTEND_TIME`), target gets a 5 s fuse (`LIGHTNING_FUSE_TIME`) and immediately fires its own bolt to its nearest unvisited planet; that planet repeats until every planet is linked (initial ship also arcs to nearest planet); after 5 s every electrified target explodes (planets Voronoi debris/score, ship blocky debris), bolts follow targets and crackle until cleanup; electric halos pulse on electrified targets; synthesized zap + crackle |
| Fart | toxic green | 13 trigger pulls | 0.45 s | **Joke non-weapon / completely harmless**: each press plays a random one of 5 pre-generated royalty-free fart WAVs (`FART_FILES`, `AudioFx.fart`, pitch 0.90–1.12×, gain jitter, synth fallback) and puffs 14 green gas cloud particles right in front of the player (`FART_CLOUD_COLOR`, ~0.55 m ahead, radius 0.17 m) that slowly rise (vy 0.14–0.32 m/s, negative gravity −0.16 m/s², drag 0.35) and fade out over 1.5–2.4 s (`a × life/maxLife`); no damage/knockback/score/target interaction |
| Beer Bottle | amber-brown | 3 bottles | 0.65 s | Tumbling amber glass bottle with golden crown cap + cream "Beer" paper label (procedural 256×128 lettering texture wrapped twice around the body); thrown at 7 m/s with gravity 6 m/s², radius 0.16 m, spin 5.5 rad/s, 8 s life; **shatters on planets, spaceships and the real room floor** into 18 tumbling amber/cream glass shards (outward explode, gravity 7.5 m/s², floor bounce 0.35) + 38 golden beer droplets + 12 pale foam particles + golden splash burst; 1 damage to planets, destroys spaceships (+150, blocky debris), harmless on floor; synthesized clink/whoosh + glass-smash/splash |
| Protein Bar | chocolate-brown | 1 bar | 1.60 s | **Joke non-weapon / completely harmless**: the player **eats the bar in 3 visible bites** in first-person view (`buildProteinBar()` + `PROTEIN_VS/FS`); bites appear at 0.3 / 0.7 / 1.1 s carving three spherical bite marks (`uBites` 0→3) with pale protein core exposed, each with a bar jolt + crunch sound + 6 chocolate/core crumb particles; after the 3rd bite (1.55 s) the bar vanishes and the **whole display fades into a blue filter** (`BLUEFILTER_VS/FS`, premultiplied blue wash, fade-in 0.7 s → hold 10.0 s → fade-out 1.4 s, 12.1 s total) with a soft whoosh; no projectile, damage, knockback, score or target interaction |
| Cupid | rose-pink | 1 arrow (1 ammo) | 0.75 s | **Traditional wooden arrow** (`buildCupidArrow()` + `ARROW_VS/FS`: wood shaft, rose ribbon grip, gold socket, steel broadhead, ivory nock, white/rose feather fletchings) at 14 m/s with gentle gravity 2.2 m/s², radius 0.11 m, slow roll, 4 s life; **when it hits a planet, that planet falls in love with its nearest neighbour** (`nearestPlanet`), gets a heart puff at the impact point + 12 hearts over each planet immediately, then **drifts slowly at 0.2 m/s** until the two surfaces are **almost touching** (`CUPID_LOVE_GAP = 0.012 m`, never overlapping) with an extra 8-heart burst over each on arrival; **love hearts** (`HEART_VS/FS` heart-SDF billboards in four rose/pink shades with a soft glow) keep floating up, fluttering, rotating and fading over **both** planets while the pair exists (`CUPID_HEART_INTERVAL_MIN/MAX`, max 220 hearts); love zeroes knockback and ends if the partner is destroyed; completely harmless — 0 damage/score to planets, ships/floor/expiry only puff a few hearts; synthesized bow twang + whoosh, 5-note harp arpeggio when a pair forms |
| Boomerang | turquoise | 3 boomerangs | 0.80 s | **Painted 3D wooden returning boomerang** (`buildBoomerang()` + `BOOMERANG_VS/FS`: V-shaped swept airfoil arms + rounded elbow, turquoise/ochre/cream/red painted bands + dots, glossy varnish); spins at **16 rad/s** and flies a closed **returning loop** (`range 2.4 m`, `flightTime 2.2 s`, `curveRatio 0.55`, `hop 0.06 m`, collision radius 0.16 m): forward + curving right to ~1.32 m lateral at ¼ loop, far point 2.4 m forward at ½ loop, back around the left side and **caught at the thrower** (sparkle + tok/chime); **swept collisions on both legs, each planet/ship at most once per throw**: 1 damage to planets (`BOOMERANG_DAMAGE`), destroys spaceships (+150, blocky debris), keeps looping after hits; floor hit ends the flight with a clatter; synthesized whirring whoosh |
| Flood | deep ocean blue | 1 flood | 1.50 s | **Harmless weather "weapon"**: fills the bottom half of the room with animated 3D ocean water — a 96×104 wave grid (`buildWaterSurface`) displaced in `WATER_VS` by three sine wave trains with derived wave normals, shaded in `WATER_FS` as semi-transparent glossy water (navy troughs → cyan crests, sky fresnel, sun specular + glints, white crest foam, premultiplied alpha, peak 0.7); level relative to `floorY`: starts -0.14 m below floor, eases up over 2.6 s to **1.35 m above the floor** (half of a 2.7 m room), holds 8.0 s, then subsides back down into the floor over 3.0 s and disappears at 13.6 s; 0 damage/score; deep `AudioFx.flood()` surge; **swimming fish and dolphins** — `FISH_COUNT = 18` colourful fish (spawned at 5/s once depth ≥ 0.3 m) and `DOLPHIN_COUNT = 4` blue-grey dolphins (1.2/s once depth ≥ 0.55 m) appear strictly below the water surface (clamped to [floor + min height, level − clearance]), loop around elliptical paths at a fraction of the current depth with bob / pitch / roll and tail-beat wiggle (`buildFish` / `buildDolphin` + `FAUNA_VS/FS`, drawn before the translucent water); when the flood subsides they sink with the shrinking water column to the floor, fade out over the last 0.2 m and disappear before the water clears at 13.6 s; never spawn while subsiding or above the water level; 0 damage/score |
| Snow | frost white | 1 snowfall | 1.00 s | **Harmless weather "weapon"**: soft snowflakes **fall slowly over the whole room for 20 s** (`SNOW_DURATION = 20`); 52 prewarmed flakes across the room + 54 new flakes/s from `floorY + 2.95 m` (cap 460), slow fall 0.32–0.62 m/s with gentle sway/flutter and rotation; camera-facing `SNOW_VS/FS` billboards with a six-armed crystal glint; intensity fades in 0.7 s / out 1.3 s; emission stops at 18.8 s and `game.snow` clears at exactly 20 s; 0 damage/score; `AudioFx.snow()` whisper + chimes |
| Rain | slate storm blue | 1 shower | 1.00 s | **Harmless weather "weapon"**: fast rain streaks **fall from the sky over the whole room for 20 s** (`RAIN_DURATION = 20`); 70 prewarmed drops + 540 new drops/s from `floorY + 2.95 m` (cap 380), fast fall 7.2–10.6 m/s with slight diagonal wind slant, 0.28–0.58 m long / 7–13 mm wide camera-facing streak ribbons (`buildRainQuads` + `RAIN_VS/FS`), expire on reaching the real floor; fades in 0.7 s / out 1.3 s; emission stops at 19.2 s and `game.rain` clears at exactly 20 s; can run alongside snow; 0 damage/score; `AudioFx.rain()` two-layer shower |
| Kitty | bubblegum pink | 1 makeover | 1.20 s | **Harmless magical makeover lasting 20 seconds** (`KITTY_DURATION = 20.0`; firing again restarts the timer; at 20 s planets return to normal, `kittyActive`/`game.kitty` clear and the palette resets): turns **every planet in play** (and every planet spawned during the 20 s window) into a **differently coloured mirror-metallic anime-cat-head planet** — each planet gets the next colour from the 10-colour `KITTY_COLORS` palette (all planets in play differ), rendered by `KITTY_VS/FS` with equirect environment-map reflections, tinted metallic basecoat, clearcoat highlights, flakes and fresnel rim, wrapped in an object-space pattern of glossy anime cat heads tiling **3× less / 3× larger** than the original 4×2 grid (`KITTY_TILE_REDUCTION = 3`, `vec2(4.0 / 3.0, 2.0 / 3.0)`: ink outline, cream/pale-blue fur, triangle ears + pink inner ears, coloured forehead stripe, blush, big sparkling anime eyes, pink nose, "w" mouth, whiskers); ringed planets keep their rings, hit flash + aim highlight still work; 0 damage/score/projectiles; cute synthesized "mew" + 3 chimes |
| Roodooken | electric blue | 3 fireballs | 0.70 s | **Street-Fighter-style energy fireball**: opaque **white 20 cm core ball** (`ROODOUKEN_CORE_RADIUS = 0.10 m`) inside a **transparent electric-blue animated sphere** (`ROODOUKEN_AURA_RADIUS = 0.21 m`, `ROODOUKEN_VS/FS`: flowing `fbm` plasma, electric arcs, rising streaks, cyan-white highlights, fresnel rim, pulsing premultiplied alpha, breathing pulse, counter-rotating spheres); flies straight at 8.5 m/s with no gravity (radius 0.18 m, 3 s life), sheds electric-blue/white sparks, `AudioFx.roodooken()` launch; **on hitting a planet it deals 1 damage and shoves it exactly 50 cm away from the player** (`ROODOUKEN_PUSH_DISTANCE = 0.5 m`, `ROODOUKEN_DAMAGE = 1`, radial direction from thrower to planet, snappy cubic ease-out over 0.28 s via `planet.roodookenPushes` on non-lethal hits, simultaneous hits stack, `AudioFx.roodookenHit()` + blue/white burst); **three hits explode a fresh 3 HP planet** (`ROODOUKEN_HITS_TO_EXPLODE = 3`: explosion, Voronoi debris, +100 score, `AudioFx.explode()`); ships/floor/expiry only splash |
| Come Over Here | Scorpion yellow | 3 spear-chains (3 ammo) | 1.50 s | **Scorpion-style spear on a metal chain**: fires a steel spear head at 16 m/s from 22 cm ahead (grab radius 0.16 m, max reach 4.2 m) trailing interlocking metallic chain links (oval-torus links with alternating 90° roll + barbed spear head, env-mapped steel material); on hitting a **planet or spaceship** it locks on (`AudioFx.comeoverhereGrab()`), freezes it (clears velocities, Cupid love, Roodooken pushes) and **reels it smoothly to the player in 0.7 s** (cubic ease-in-out; spear tip pinned to the surface) to a capture point 55 cm ahead, where the object **explodes** (planet: +100, Voronoi debris, fireball, explosion sound; ship: +150, blocky debris); a miss reaches 4.2 m and retracts at 22 m/s; synthesized chain rattle/zip launch |
| Wind | autumn-leaf orange | 1 wind storm | 1.00 s | **Harmless weather "weapon"**: fills the room with **autumn leaves** pushed slowly by a wind from **one random direction that stays exactly the same for 20 seconds** (`WIND_DURATION = 20`); 56 prewarmed + up to 460 maple-like leaves (six autumn colours) spawned across the whole room at 44/s, pushed at 0.55 m/s × 0.6–1.0 follow factor + small zero-mean cross-wind sway, slow fall 0.16–0.34 m/s with tumble, removed on landing/leaving; camera-facing `LEAF_VS/FS` maple-leaf billboards with stem/veins; fades in 0.8 s / out 1.4 s and clears exactly at 20 s; 0 damage/score; `AudioFx.wind()` soft gusty breeze |
| Rift | deep rift-violet | 3 shots (3 ammo) | 1.60 s | **Blows a hole in the fabric of space**: fires a fast 20 m/s rift-bolt (radius 0.14 m, range 3.6 m) that opens a jagged **black-and-purple dimensional tear** in the room (`RIFT_VS/FS` camera-facing billboard: pitch-black swirling void with purple nebula wisps + star glints, electric violet → magenta → white-hot rim, racing crackles, side crack, purple halo; `RIFT_SIZE = 1.24` — twice as big as the original 0.62, ~2.2 m tall; opens 0.35 s, holds 2.2 s, seals 0.6 s, 3.15 s total). **Planets and spaceships hit do not explode** — they are pulled into the tear while their size animates smoothly to zero (`riftSuckEase`, 0.95 s; `suckScale` / `riftScale`), then **deleted silently** (no fireball, no debris, no explosion sound, no HP damage; +100 / +150 capture score, `AudioFx.riftSwallow()` sub-bass gulp); uncatchable by other weapons mid-suck; a miss tears space open at max range or on the real floor; one tear at a time (new Rift releases the old target); synthesized fabric-rip launch `AudioFx.rift()` |
| Spin | mint-jade | 3 vortex bolts (3 ammo) | 1.40 s | **Spins the target faster and faster until it flattens into a disc and pops**: fires a 14 m/s mint-jade vortex bolt (radius 0.18 m, range 3.8 m; flying billboard spins at 26 rad/s) that latches onto a planet or spaceship and wraps it in a rotating spiral vortex aura (`SPIN_VS/FS`); the target freezes in place and spins around its vertical axis with angular speed ramping linearly from 4 → 64 rad/s over 1.6 s (`spinRateAt`, 54.4 rad total; world-Y spin in `planetModel` / local-up spin in `shipModelMatrix`) while its vertical scale eases from 1 down to a 0.04-thick disc (`spinSquashAt`, ease-in quadratic; aura squashes along); Cupid love, Roodooken pushes and velocities cleared and it cannot be targeted, damaged or ignited mid-spin; at full flatten it goes **pop** (`AudioFx.spinPop()`) with **only particles** (26-particle mint burst + 18-particle target-colour burst) and is deleted — no explosion, fireball or debris (capture still scores +100 / +150; no HP damage); misses fizzle harmlessly at max range or on the floor; one spin at a time (a new Spin releases the old target with shape restored); synthesized accelerating whine launch `AudioFx.spin()` |
| Dance | club-magenta | 1 dance party | 1.50 s | **Harmless party "weapon"**: plays a little **synth drum & bass melody** (174 BPM, 8 s: sine kick, snare + noise, hi-hats, low-passed saw/square sub-bass riff and square lead melody, `AudioFx.dance()`) and makes **every planet bounce up and down to the beat** — parabolic hop 0 → 0.16 m × planet amplitude (0.82–1.15) → 0 per beat (0.3448 s) with a playful ±0.16 rad rock, all in perfect sync, fading in over 0.6 s and out over the last 1.2 s; newly spawned planets join in; purely visual (no damage/knockback/score/debris); rendered via `danceY` + `danceRoll` in `planetModel`; crystal colour club-magenta |
| Ascension | heavenly lavender-white | 1 rapture | 2.00 s | **Harmless rapture "weapon"**: **light beams from the sky hover over every planet** (3.3 s `ASCENSION_VS/FS` camera-facing pillars: white-hot core, lavender glow, drifting streaks, landing flare, soft dust motes) then lift every planet **straight upward**: 0.9 s hover, then a 2.4 s floaty smoothstep ascent from its spot to `floorY + 3.0 m + 0.45 m` (above the ceiling); planets vanish there in a **burst of light particles** + soft E6 → A6 chime (`AudioFx.ascensionGone()`), removed without exploding (no fireball/debris/explosion sound/HP damage; +100 and a respawn slot each, spawns paused for the 3.3 s rapture); ascending planets cannot be targeted, damaged or ignited and Spin/Rift bolts pass through; a new Ascension releases the old targets; rising A-major shimmer glide `AudioFx.ascension()`; crystal colour heavenly lavender-white |
| Sakura | cherry-blossom pink | 1 cherry blossom tree | 2.00 s | **Harmless room-scale scenery "weapon"**: spawns a **big cherry blossom tree** on the real floor **2.3 m in front of the player** (horizontal aim, clamped to the room, straight ahead = −Z fallback) with **pink petals slowly drifting down** — procedural ~27.4k-vertex mesh (`buildSakuraTree`, doubled face count: 12-sided 6-segment curved flared brown trunk 1.05 m, six three-segment branches + 12 secondary twigs, 17 high-res 18×11 blossom blobs + 7 smaller detail clusters, crown ~2.3 m wide × top ~2.5 m) shaded by `SAKURA_VS/FS` (streaked bark; wrapped-light blossoms with flecks, rim lift and breeze sway); grows in with an ease-out-back pop over 1.4 s, blooms 20 s and fades out over the last 2 s; 44 prewarmed petals + 16 new petals/s (cap 220, emission ends at 18 s) drawn as rotated notched-petal billboards (`buildSakuraPetalQuads` + `SAKURA_PETAL_VS/FS`, four pastel pinks, veins + crease + gloss) falling slowly at 0.12–0.3 m/s with sideways sway and tumble, fading as they settle onto the floor; 0 damage/score/debris; synthesized pentatonic koto plucks + breeze `AudioFx.sakura()`; crystal colour cherry-blossom pink |
| Disco | mirror-ball silver | 1 disco party (1 ammo) | 2.00 s | **Harmless party makeover lasting 20 seconds** (`DISCO_DURATION = 20.0`, lights fade out over the final 1 s; at 20 s the makeover, cones and groove clear and planets return to normal): turns **every planet into a spinning mirror-ball disco ball** — `DISCO_VS/FS` cuts the sphere into 11 × 20 staggered rings of flat mirror tiles (staggered by half a tile, random facet tilt per tile), reflects the view ray off each facet into the **studio environment map** (sharp mirror + soft glow samples — fake env-map reflections, never real scene reflections), with rainbow spotlight glints, white-hot twinkling flares, prismatic bevels + fresnel rim and dark grout; planet rotation, rings, hit flash and aim highlight still work; planets spawned afterwards get their own seed/tint; Disco wins over Kitty if both are active; plays a looping 4-bar **120 BPM disco groove** (`AudioFx.disco()`: four-on-the-floor kick, open/closed hats, handclaps, octave bass A2 A2 F2 G2, Am7/Fmaj7/G7 string stabs, lead melody; re-triggered every 8 s); sends **six cones of coloured lights** (magenta, cyan, yellow, lime, tangerine, violet) sweeping the room via `DISCO_BEAM_VS/FS` + `buildLightCone` + `discoBeamMatrix` (apexes circling 3.05 m above the floor, cones leaning/swinging down to just above the floor, soft volumetric shafts with landing pools); 0 damage/score/debris; crystal colour mirror-ball silver |
| Glitch | electric glitch teal | 2 darts | 0.80 s | **Corrupts a planet's video feed**: fires a 22 m/s corrupted-data dart (radius 0.14 m, range 5.5 m; `GLITCH_BOLT_VS/FS` flickering glitch-teal/white pixel bar with RGB-split ghosts and scanline jitter); when it hits a **planet** (ships are ignored — the dart passes straight through) the planet **turns 90 degrees on a random axis (X, Y or Z)**: `applyGlitchHit` picks a random axis + sign and adds ±π/2 to `planet.glitchRotX / glitchRotY / glitchRotZ` (applied after translation in `planetModel`), so hits accumulate; every hit (re)starts a persistent **glitching video filter** drawn by `GLITCH_VS/FS` — palette procedural planet surface + horizontal tearing bands, RGB channel split, flickering corrupt cyan/magenta/lime pixel blocks, scanlines, rolling brightness bar and static noise (strength `glitchIntensityAt(age)` = base 0.7 + decaying 0.5 burst over 0.7 s); 0 damage/score/debris; Disco > Glitch > Kitty shader precedence, rotation applies to any shader; misses fizzle harmlessly; synthesized bit-crushed launch `AudioFx.glitch()` + hit crunch `AudioFx.glitchHit()`; 2 darts per crystal |
| Mister Freeze | glacier frost | 3 rays (3 ammo) | 1.60 s | **Freezes a planet or spaceship in place, then shatters it into ice shards**: an icy freeze ray at the aimed target (nearest-hit planet/ship raycast; misses consume the crystal and fizzle). On hit the target's **animation is frozen in place** — planets stop spinning, bobbing, dancing, drifting (Cupid), sliding (Roodooken), knocking back/bouncing and growing mushrooms; spaceships stop flying, banking, bobbing, aging thruster trails and shedding exhaust. An **icy beam grows from the player to the target** over `FREEZE_BEAM_GROW_TIME = 0.35 s` (`FREEZE_BEAM_VS/FS` additive white-cyan ribbon with frosted glow, racing crystal facets, sparkles and end flares). **16 random icicles** (`FREEZE_ICICLE_COUNT`) **grow downward from the middle (equator) to the base (bottom pole)** of the target: `createFreezeIcicles` makes stratified random lower-hemisphere icicles sorted middle → base (random azimuth, downward with a slight outward lean, length 0.55–1.05 × radius, width 0.075–0.125 × radius); `freezeIcicleDelay` starts middle icicles first and base icicles last, each easing out over `FREEZE_ICICLE_GROW_TIME = 0.32 s` (`freezeIcicleGrowAt`), all full length before the shatter; drawn via `buildIcicle()` + `ICE_VS/FS` + `freezeIcicleMatrix`. After `FREEZE_DURATION = 1.8 s` the target **explodes into ice shards**: 28 planet / 18 ship faceted translucent crystal splinters (`buildIceShard()` + `ICE_VS/FS`) burst outward, tumble, fall under gravity, bounce on the real floor and fade out; frost particle burst + `AudioFx.freezeShatter()` (crystal crack + falling tinkles + low thump); **no fireball sprite and no planet-chunk/hull debris**; +100 planet / +150 spaceship; launch `AudioFx.misterfreeze()`; 3 rays (3 ammo) per crystal |
| Buzz Swarm | lime green | 1 swarm | 1.80 s | **Flock of bees**: fires `BUZZ_BEE_COUNT = 24` procedural bees (`buildBee()` + `BEE_VS/FS`) from around the muzzle at the aimed planet/spaceship (same nearest-hit raycast; misses consume the crystal harmlessly). The flock flies to the target over `BUZZ_FLY_TIME = 0.85 s` with smoothstep flight and wobble (tracking moving ships), then switches to **stinging**: bees orbit outside the target surface (`buzzOrbitOffset`, radius × 1.03–1.24 + 0.06 m) with inward lunge pulses; every `BUZZ_STING_INTERVAL = 0.14 s` a sting pulse emits lime particles + `AudioFx.buzzSting()`. The target **turns lime green** while stung: `target.lime = { age, intensity, seed }` with `buzzLimeIntensityAt(stingAge)` ramping to 1 over `BUZZ_LIME_RAMP = 0.45 s`, drawn as a pulsing lime fresnel/bubbling shell (`BUZZ_LIME_VS/FS`) over the planet/ship. After `BUZZ_STING_TIME = 1.7 s` of stinging (`BUZZ_STING_TOTAL = 2.55 s`) the target **explodes** with lime-green bursts (`BUZZ_LIME_PALETTE`), normal debris + fireball, +100 planet / +150 spaceship; 1 swarm per crystal, 1.8 s cooldown, launch `AudioFx.buzz()` |
| Roboto | mecha cobalt | 1 robot | 2.00 s | **Gundam / Transformers-style robot punch**: a ~1 m procedurally modelled humanoid mecha (`buildRoboto()` + `ROBOTO_VS/FS`: white/blue/red/yellow armour, V-fin, cyan visor/chest core, shield, wing binders, thrusters, giant right punching arm) **enters the scene from the player's left or right side** (random side, `ROBOTO_ENTRY_SIDE_MIN/MAX = 1.0–1.3 m` laterally, 0.3 m ahead, 0.22 m below eye level), pops in over 0.30 s, rockets from the side to the targeted **planet** over 0.40 s, winds up and throws a giant punch at 0.82 s (arm slides forward via `uArm`; gold/blue contact bursts + `AudioFx.robotoPunch()`), and the planet **explodes** (normal Voronoi debris + fireball, +100); **planet-only targeting — no planet (empty aim or a spaceship) wastes the ammo and spawns no robot**; holds the punch to 0.98 s, retracts the arm, lifts off 0.85 m and fades out by 1.53 s; if the planet vanished mid-flight the punch hits empty air harmlessly; launch `AudioFx.roboto()`; 1 robot per crystal |
| Cube World | blocky tangerine | 1 makeover | 2.00 s | **Morphs planets into cubes (max 4)**: harmless world makeover; up to the first 4 planets in play get `cubeWorld = { age, delay, morph, seed }` and morph from sphere to flat-shaded cube over `CUBE_MORPH_TIME = 0.45 s` (+0–0.16 s stagger), future planets spawn already cubed only until **4 cube planets** exist (`CUBE_WORLD_MAX_PLANETS = 4`, `cubeWorldCubed`), then **new planets spawn as regular spheres again**; `PLANET_VS` cubifies the sphere mesh via `uCubeMorph` (max-abs projection to half-extent 0.84 + flat face normals) while keeping each planet's own surface shader/palette; Cube World beats Disco/Glitch/Kitty, rings hidden; 0 damage/score/debris; `AudioFx.cubeWorld()`; 1 crystal |
| Abundance | gold | 1 shower | 3.00 s | **5-second golden coin shower**: gold coins with environment-map reflections (`buildGoldCoin()` + `COIN_VS + COIN_FS`, `uEnvMap` studio env map, embossed star + rim relief, `uSeed`) fall from above the room at ~22/s (cap 120) for `ABUNDANCE_DURATION = 5.0 s`; physics integration (up to 4 substeps) with gravity 4.2 m/s², floor bounce + flatten/settle, wall bounce, planet bounce (harmless, restitution 0.58), and pairwise coin-coin collision so they pile up; pile lingers `ABUNDANCE_LINGER = 4.0 s` (`ABUNDANCE_TOTAL = 9.0 s`), fades out over the final second and ends; 0 damage/score; 1 crystal |
| Slow Motion | clockwork teal | 1 field | 2.00 s | **Harmless 10x time-dilation field**: sets the global `game.timeScale` variable to 0.1 for `SLOW_MOTION_DURATION = 20.0` seconds of real time (`game.slowMotion = { age, duration, timeScale }`, `updateSlowMotion(realDt)`); simulation dt = realDt × timeScale, and main.js scales `app.worldTime` + world effects with `game.timeScale`, so planets, ships, projectiles, particles, debris, weather/weapon effects and shader animations all run 10x slower; firing again restarts the 20 s timer, reset restores `timeScale = 1`, and the variable can be set directly; 0 damage/score/debris; `AudioFx.slowMotion()` tape-warp glide + whoosh; 1 crystal |
| Annihilator | gold | 1 burst | 0.70 s | Spacetime ripple wave (stars at full sine-wave strength for **3 s**, whole wave lasts 9 s) + instantly destroys every planet/spaceship currently in play (power 1.45 debris, 1.45 m fireballs, beams + shock burst), reverts to blaster, **planet spawns stay paused until the wave has completely stopped moving (9 s)**, unique **nuclear explosion** sound |
| Charlie | bulldog fawn | 1 bulldog | 2.00 s | **Harmless English bulldog that chases and barks at planets**: spawns Charlie on the real floor 1.25 m ahead (`CHARLIE_SCALE = 0.45`, `CHARLIE_DURATION = 20 s`, fade in 0.25 s / fade out 1.2 s, max 3 at once). Chases the nearest planet at `CHARLIE_CHASE_SPEED = 0.48 m/s`, turning at 7 rad/s and stopping `CHARLIE_STOP_DISTANCE = 0.55 m` short; barks a double "woof-woof!" at it when within `CHARLIE_BARK_RANGE = 2.6 m` (first after 0.3 s, then every 1.6 s; mouth via `uBark`, tail via `uWag`, 5 breath puffs aimed at the planet, `AudioFx.bark(2, 1)`; spawn `AudioFx.charlie()`). Every planet within 3.2 m hears the bark: `charlieFear = 1` (decays over 2 s) makes it **shake with fear** (`charlieShakeOffset`: ±3.5 cm jitter + ±0.18 rad roll in `planetModel`) and **run away** at `charlieFearSpeed` (0.22 m/s baseline → 0.62 m/s panicked, falloff 0.35, clamped to room bounds); harmless — no damage/score/debris/explosions; `buildCharlie()` mesh, `CHARLIE_VS/FS` shader, plays the pre-calculated 4.0-second `charlie-bark.wav` (synth fallback); voice line "Charlie!" |
| Dumpling | golden dough | 3 dumplings | 0.50 s | **Harmless bouncy dumpling + world makeover**: fires pleated dumpling projectiles with the exact Basketball physics (3 ammo, 7.5 m/s, gravity 6, radius 0.16 m, 12 s life, floor/target/wall restitution 0.72/0.82/0.7, planet knockback push 0.6 · impact + pop 0.45, shared 8-projectile pool, never damages/scores) and turns **every planet and spaceship into a dumpling** for 20 s (`planet.dumpling` / `ship.dumpling`, new spawns included, refreshable; Dumpling beats Cube/Disco/Glitch/Kitty; planets lose rings + mushroom colonies while dumplings); `buildDumpling()` plump 13-pleat bun mesh + `DUMPLING_VS/FS` dough shader (pale steamed skin, toasted bottom, pleat grooves, moist sheen, flour speckles); planets drawn via `planetModel`, ships via `dumplingShipModelMatrix`, projectiles via `dumplingModelMatrix`; synthesized `AudioFx.dumpling()` throw + `dumplingBounce()`; voice "Dumpling!" |
| Nuke | nuclear crimson | 1 mushroom cloud | 3.00 s | **Nuclear detonation + mushroom cloud**: detonates at ground zero (floor under aimed planet/ship else 2.4 m ahead), destroys planets/ships within 5 m (power 1.8, fireballSize 1.9, scale 1.45), pauses spawns 4 s, cloud lives 14 s; stages flash → fireball → rise → mushroom → drift/fade; 4 procedural meshes (`buildNukeCap()` torus 1.12 outer, `buildNukeStem()` lathe 1.25 base → 0.47 waist → 1.05 top, `buildNukeBaseSurge()` torus 1.08, `buildNukeCondensationRing()` Wilson ring 1.10) + `NUKE_VS/FS` billow/boil/ripple + fbm fire (white-hot → yellow → orange → dark red → ash/dust/steam smoke) + additive fireball/ionized-air glow + full-screen flash; synthesized `AudioFx.nuke()` (never the Annihilator nuclear sample); voice "Nuke!" |

**Spaceship enemies** (`src/ships.js`, `src/ship-geometry.js`):
- Three ship classes cycle in order: `0 Dart` (delta wing, twin fins, twin orange engines), `1 Bulwark`
  (blocky hull + bridge tower + two side engine pods with teal thrusters), `2 Orbiter` (wide flat purple
  disc with a glowing cyan dome, four pink rim pods and an underside emitter). Meshes are built once at
  start-up from `SHIP_BUILDERS` (flat-shaded triangles with per-vertex base colour and a glow flag) and
  drawn with `SHIP_VS/FS` (two-sided lighting, pulsing emissive engine/lights, cyan highlight when aimed
  at).
- **Weathered, rusty hull texture** (`SHIP_FS`, procedural in ship-local object space so it sticks to
  the moving hull): multi-octave value-noise fbm drives broad grime blotches, medium paint wear and fine
  grit; **rust patches** (tuned to half the original coverage/strength) blend a dark→orange→bright
  rust colour ramp over the paint (heavier on downward-facing surfaces, around panel seams and rivets)
  plus sparse rust speckles; **chipped
  paint** and diagonal **scratches** expose bare alloy metal; a triplanar-style **panel grid**
  (~11–12 cm plates) with dark seam grooves, grime halos and corner **rivets** breaks up the flat faces;
  a finite-difference fbm gradient perturbs the normal for gritty **bump detail**, and specular response
  varies from shiny metal to rough rust. Engines/running lights stay self-lit with a pulsing, slightly
  uneven glow.
- **Spawn & flight**: the first ship appears `SHIP_FIRST_DELAY = 5` s after start; subsequent ships spawn
  every `SHIP_INTERVAL_MIN..SHIP_INTERVAL_MAX = 11–16` s while fewer than `MAX_SHIPS = 2` are in the
  room. Each ship picks a slow straight path (`SHIP_PATH_HALF = 3.2` m either side of a crossing point
  in the room's free space — room-mapped free voxels in XR, the view volume in the desktop preview) and
  flies at `0.36–0.72 m/s` (class dependent) with a gentle lateral wobble and bank roll. It enters from
  outside the room, crosses the ambient space, exits the far side and is removed after its 6.4 m path
  (about 9–18 s). Exhaust sparkles are emitted behind the engines.
- **Glowing trailing thruster trails**: every engine nozzle records its world-space position each frame
  (`ship.trails`, one history per `def.exhaust` nozzle, newest first with ages in seconds, pruned past
  `SHIP_TRAIL_LIFE = 0.8` s, capped at 96 points). The renderer turns each history into a camera-facing
  additive ribbon (`SceneRenderer.buildTrails` → `TRAIL_VS/FS`): full width `def.thrusterWidth` at the
  nozzle (Dart 8.5 cm, Bulwark 14 cm, Orbiter 13 cm) with an extra nozzle flare, tapering to 26 % at
  the tip; the fragment shader draws a white-hot core at the nozzle that shifts into the ship's
  `exhaustColor` (orange / teal / cyan), with flowing turbulence, a pulsing head flare and a wispy
  fading tip. Because the history is world-space, the trail curves with the ship when it banks or
  steers around planets and powerup crystals, is depth-tested (occluded by real walls in XR) and leaves
  AR alpha untouched.
  Glowing ember particles (`SHIP_TRAIL_STEP = 0.055` s) still shed around the plumes.
- **Planet & powerup avoidance**: while flying, a ship checks for **planets and weapon powerup crystals**
  inside the corridor ahead of its base line (`SHIP_AVOID_LOOKAHEAD = 2.2` m ahead, within
  `SHIP_AVOID_VERTICAL = 0.95` m vertically) — both use exactly the same steering. If one is in the way
  it chooses a pass side (away from the obstacle relative to its current position, with side hysteresis
  keyed by kind + id — `'p<id>'` for planets, `'u<id>'` for powerups — so the two separate id counters
  can never be confused for each other) and smoothly bends a lateral offset from the straight line so
  it passes at least `SHIP_AVOID_RADIUS = 0.9` m from the obstacle's centre — the steering weight ramps
  in over the look-ahead, holds while passing, then eases back to the centre line over
  `SHIP_AVOID_RETURN = 1.3` m behind it. The most imminent obstacle in the corridor wins; planets and
  powerups spawned/expiring/destroyed mid-flight are handled dynamically, and ships pass powerup
  crystals untouched (they never collect or destroy them).
- **Tweened path / smooth turning**: instead of stepping the offset at a fixed sideways speed (which
  made heading snap when steering started, stopped or reversed), the lateral path is tweened:
  `ship.offset` and its sideways speed `ship.latVel` are integrated in substeps of at most
  `SHIP_TWEEN_SUBSTEP = 12.5 ms`; the target sideways speed is proportional to the remaining offset
  (`SHIP_STEER_GAIN = 2.4` /s), clamped to `SHIP_LATERAL_SPEED = 0.62` m/s, and its change is limited
  to `SHIP_LATERAL_ACCEL = 0.9` m/s² — so every course change is an acceleration-limited S-curve with
  continuous velocity and no corners. The hull heading (`fx/fy/fz`) is tweened toward the **exact
  tangent of the actual path** — base velocity + sideways speed + analytic derivatives of the wobble
  and vertical bob — with `nlerp` clamped to `SHIP_TURN_RATE = 2.6` rad/s, so the nose swings
  smoothly through every turn (nose and thruster trails follow the real motion). Finally the ship
  **banks into its turns**: roll eases exponentially (`SHIP_BANK_SMOOTH = 3.4` /s) toward the idle
  sway plus `−sidewaysSpeed × SHIP_BANK_GAIN (0.55)` clamped to `SHIP_BANK_MAX = 0.34` rad, leaning
  into the bend and leveling smoothly afterwards. A planet popping in right ahead turns the ship at a
  limited, continuous rate (measured: max heading step 0.025 rad/frame at 60 fps, sideways speed change
  at the 0.015 m/s-per-frame acceleration limit, bank up to 0.33 rad, then back to level).
- **Shooting**: ships are valid targets for the blaster (hitscan), shotgun pellets, machine-gun bullets
  and the annihilator; aiming highlights them and the laser sight snaps to them. They have 1 HP, so any
  hit destroys them: **+150 points**, `destroyed`/`shipsDestroyed` counters increase, no planet spawn
  queue change. The explosion uses the **same `ExplosionSprites` animated fireball** with
  `size = SHIP_FIREBALL_SIZE = 0.5 × (0.85 + 0.15 × 1.4) = 0.53 m` (exactly half the original 30 cm
  planet fireball width — planets now vary 30–60 cm and scale their fireball with their radius — same
  0.9 s flipbook) and a 0.5× scaled particle burst (`spawnExplosion(...,
  0.5)`); ships never drop Voronoi planet shards — they use the blocky demolition below.
- **Blocky physics demolition** (`src/ship-fracture.js` + `DebrisSystem.shatterShip`): instead of
  organic Voronoi cells, each ship breaks into **axis-aligned rectangular blocks** cut from its own
  hull mesh. At start-up `createShipFractureLibrary()` builds one pattern per ship type:
  1. every triangle of the ship mesh is bisected along its longest edge until all edges are ≤ 7.5 cm,
     producing small colour-tagged hull patches;
  2. hull patches are partitioned k-d style (largest leaf split along its longest axis at the jittered
     median) into a target of ~14–26 leaves; glowing patches (engines, windows, the saucer dome, rim
     pods, emitter) are clustered by proximity separately so each light/engine part becomes its own
     compact glowing block;
  3. each leaf becomes a solid box: its AABB (minimum thickness 1.2 cm so wings/fins still get chunky
     bricks), flat-shaded 36-vertex box geometry relative to its centroid, area-weighted average paint
     colour with a small per-block brightness variation, and a glow flag. All cuts are axis-aligned —
     every face normal is exactly ±X / ±Y / ±Z.
  Block counts: Dart **21** (1 glowing), Bulwark **30** (4 glowing), Orbiter **34** (10 glowing).
  **Physics pieces are spawned 50% smaller** (`SHIP_PIECE_SCALE = 0.5`): the patterns describe
  full-size hull blocks, but every physics chunk gets `baseSize = size = 0.5` (render scale 0.5 → the
  boxes are half as wide in every axis), a halved collider `radius = def.radius × 0.5`, and mass scaled
  by volume (`def.volume × 0.5³`). Fading shrinks from 0.5 → 0, never above 0.5.
  `Game.destroyShip()` calls `debris.shatterShip(ship, dir, { power })` (annihilator power 1.45): blocks
  spawn at their rotated ship-local positions with the ship's exact orientation, get an outward radial
  burst, shot-direction momentum, 55% of the ship's flight velocity and random tumble, then run through
  the **same rigid-body physics as planet chunks** (gravity, drag, floor / RoomMap / chunk-chunk
  collisions, resting, 3.4–4.4 s lifetime, 0.9 s fade + shrink). They are drawn with the existing
  `SHIP_VS/FS` hull shader (so each block keeps the weathered/rusty panelled ship look, and glowing
  blocks stay emissive), via `SceneRenderer.setShipDebrisLibrary()` and a per-block
  `T(pos) · R(quat) · S(size)` model matrix in the spaceship pass. Floor/room impacts emit coloured dust
  from the ship palette.

**Collecting**: hitscan blaster shots and every projectile test powerups (sphere radius 0.28 m) before
planets; a hit removes the crystal, plays the pickup chime, bursts coloured particles, sets
`game.weapon` to the crystal's type with full ammo and plays the matching voice line (no on-screen
weapon-name billboard or callout banner). Running out of ammo automatically reverts to the blaster. The HUD chips
(`#xr-weapon`, `#desk-weapon`) show `NAME · n LEFT` in the powerup colour.

**Crystal visuals**: a faceted elongated-octahedron gem (`buildCrystal` in `geometry.js`) rendered as
**coloured metallic car paint** using an environment map (`POWERUP_VS/FS`), keeping each weapon's own
colour (orange / lime / pink / gold) as the paint base, plus an additive halo billboard in the same
colour reusing the star glow shader with a separate dynamic instance buffer. Crystals are **twice their
original size** (`POWERUP_RADIUS = 0.22` m, shootable `POWERUP_BOUND_RADIUS = 0.28` m → roughly 46 cm
tall × 35 cm wide; the halo was enlarged to match). They are depth-tested and therefore occluded by
real walls via the depth pre-pass, and they highlight when aimed at (laser sight snaps to them).

- **Environment map** (`src/env-map.js`, generated at start-up — no image files): `createEnvMap()`
  procedurally renders a 512×256 equirectangular RGBA "space showroom" environment, bottom-up so
  `v = asin(dir.y)/π + 0.5`. Contents: dark blue-violet space ambience with a soft violet horizon and
  dark floor bounce; a bright warm overhead **ring light** (showroom strip); a thinner cool rim-light
  arc lower down; two large softbox panels (warm key upper-left, cool fill upper-right); cyan and
  magenta **neon tubes** on the left/right; and a small intense warm key spot. It is horizontally
  periodic (no seam at u=0/1) and uploaded by `SceneRenderer.setEnvironmentMap()` as a mipmapped
  texture (`LINEAR_MIPMAP_LINEAR`, `REPEAT` in U, `CLAMP_TO_EDGE` in V).
- **Car-paint shader**: reflection vector `R = reflect(−V, N)` mapped to equirect UVs; three mip levels
  are sampled — `lod 0` sharp mirror clearcoat (softbox/ring reflections), `lod 1` metallic flake
  glints through tiny per-cell micro-facet normals (`hash33` over object-space cells ≈ 2–3 mm flakes),
  and `lod 2.2` broad tinted studio ambience. Layers: basecoat `paint · (0.18 + 0.36·Ndl) · flop`
  (flop brightens face-on facets and deepens grazing ones); **tinted metallic base reflection**
  (`paint · envSoft + paint · envFlake · flakes`, Fresnel-weighted); **clearcoat** mirror reflection
  `mix(white, paint, 0.12) · envCoat · (0.1 + 0.9·(1−N·V)^5 + 0.3·(1−N·V)^2) · 2.0` plus a broad
  gloss sweep; sharp direct key-light glint; sparse metallic **flake sparkle** specks; a gentle
  living pulse; cyan targeting highlight; soft highlight compression. Flat crystal facets make the
  reflections pop from facet to facet as the crystal spins, like metallic paint on a faceted gem.

**Annihilator spawn pause (until the wave stops)**: `fireAnnihilator()` sets
`game.spawnPause = ANNIHILATOR_SPAWN_PAUSE = WAVE_LIFE` (9 s, the full spacetime wave lifetime). While
`spawnPause > 0` **or the wave (`game.wave`) is still active**, `Game.update()` still queues the
destroyed planets in `pendingSpawns` but blocks the planet spawn timer; only once the wave has
completely stopped moving (expired at 9 s, stars at rest, `wave === null`) does the timer restart at
0.05 s and the planets repopulate (0.22 s apart). Previously this was a fixed 3 s pause that ended
while the wave was still rippling. Powerups, projectiles, spaceships and debris are unaffected.

**Weapon voice lines (no on-screen billboards)**: every successful `collectPowerup()` — whether the
crystal was hit by the hitscan blaster or by a shotgun pellet / machine-gun bullet inside the
projectile simulation — pushes the weapon type onto `game.collectedEvents`. `processCollected()`
(called after every `game.update`/`game.fire` in both the XR and desktop loops, and immediately
after an XR shot) drains that queue and runs `announceWeapon(type)` for each pickup, so no pickup
can be missed or announced twice. `announceWeapon(type)` is now **voice-only**: it calls
`audio.unlock()` and `audio.speakWeapon(type)` — all weapon-name billboards / on-screen callout
banners (`#xr-announce`, `#desk-announce`, the `.weapon-announce` CSS card and its `weaponPop`
animation) were deleted, and the regular weapon chip (`#xr-weapon`, `#desk-weapon`) refreshes as
usual.

**Global audio volume**: all sound — voices, explosions, weapons, chimes, synth effects and samples —
runs through the AudioFx master bus into the audio destination, whose gain is **50 %**
(`MASTER_GAIN = 0.5`). (It was already set to 0.5 / 50 %, not 100 %, so no audible change was needed;
the level is now an explicit exported constant and covered by a test.) `M` toggles mute on top of it.

`AudioFx.unlock()` (first user gesture) fetches and decodes `audio/voice/<type>.wav` into
`AudioBuffer`s; `speakWeapon()` plays the matching buffer through a dedicated voice gain (1.5× into the
master bus), routing through the same mute flag as the other SFX. Loading is retry-friendly: only
missing lines are fetched, `voiceLoading` resets when a load finishes, and if a line failed earlier
`speakWeapon()` re-fetches just that line on pickup and plays it as soon as it arrives. `audio.unlock()`
is also called on every trigger pull/fire so a suspended AudioContext is resumed on a user gesture.
The WAVs are pre-calculated with Windows SAPI's female voice **Microsoft Zira Desktop (en-US)** via
`scripts/generate-voice.ps1` — **every weapon has its own line**: "Blaster!", "Shotgun!",
"Shotgun!", "Super shotgun!", "Machine gun!", "Dual lasers!", "Quad laser!", "Sinewavenator!", "Star power!", "Fan!", "Power spray!", "Homing missiles!", "Flamethrower!", "Banana!", "Comet!", "Watermelon!",
"Sticky bomb!", "Basketball!", "Airbrush!", "Imploder!" and "Annihilator!".
The gamepad **"A" button** weapon cycle calls the same `announceWeapon(type)` path, so cycling through
weapons with A announces each weapon with its voice line (including "Blaster!" when wrapping back to
the default weapon) and refreshes the HUD weapon chip — with no on-screen billboard.

**Explosion sound effects (pre-calculated)**: `scripts/generate-explosions.mjs` renders four distinct
fireball-explosion WAVs offline (16-bit stereo PCM, 44.1 kHz, peak normalised to −1 dBFS, 60 ms fade
out). Each is built from physical-ish layers: a saturated sub-bass boom with downward pitch glide
(plus a second detuned sub layer), a broadband blast noise whose low-pass cutoff collapses from
~4–8 kHz down to ~140–330 Hz with a two-stage decay, a short bright crack/snap transient, a turbulent
low-mid "fireball" roar with sweeping bandpass whoosh and slow random billow modulation, and sparse
crackling debris pops decaying through the tail. Stereo channels use independent noise seeds.

| File | Character | Duration | Peak RMS |
| --- | --- | --- | --- |
| `explosion1.wav` | Deep planetary boom: heavy sub drop, broad blast, smoky tail | 2.2 s | 0.89 |
| `explosion2.wav` | Sharp cannon crack: bright snap, tight punchy body, short tail | 1.6 s | 0.89 |
| `explosion3.wav` | Fireball roar: long billowing flame whoosh with rolling turbulence | 2.4 s | 0.89 |
| `explosion4.wav` | Double thump + debris rain: first pop, deeper second boom, crackle | 2.2 s | 0.89 |

At unlock, `AudioFx.loadExplosions()` fetches and decodes all four files into `AudioBuffer`s.
`AudioFx.explode()` picks one at random, applies a small random playback-rate shift (0.94×–1.06×) for
extra variety and plays it through the explosion bus at `EXPLOSION_GAIN = 0.675` (halved from 1.35 into
the master bus → **50% quieter** explosion effects). Every explosion event uses this path — planets
(including annihilator bursts), spaceships and missile impacts. If no sample is loaded yet, it falls
back to the original synthesized boom/noise explosion, which is routed through the same halved
explosion bus. Regenerate the files with `node scripts/generate-explosions.mjs`.

**Missile launch sound (pre-calculated, homing missile only)**: `scripts/generate-missile.mjs` renders
`audio/sfx/missile-launch.wav` (16-bit stereo PCM, 44.1 kHz, 1.8 s, peak 0.89, RMS 0.176) offline from
layered rocket-launch components — a sharp igniter snap and tight low ignition thump (150 → 48 Hz), a
fast band-pass propellant "fwoosh", a broadband rocket-motor roar whose low-pass cutoff closes over
time (≈4.3 kHz → 700 Hz) with turbulent ~48 Hz flutter and a descending exhaust resonance, a fading
high-frequency exhaust hiss, and sparse propellant crackles. The spectrum is broadband (≈25% energy
below 150 Hz, ≈22% above 2 kHz) and darkens as the missile departs. `AudioFx.missile()` — called only
by `Game.fireHoming()` — plays the decoded buffer with a small random pitch shift (0.97×–1.03×)
through `MISSILE_GAIN = 1.0` into the master bus; if the WAV has not loaded yet it retries the fetch
and falls back to the old synthesized launch whoosh. No other weapon calls `AudioFx.missile()`.
Regenerate with `node scripts/generate-missile.mjs`.

**Minigun & shotgun sounds (pre-calculated)**:
- `scripts/generate-minigun.mjs` → `audio/sfx/minigun-shot.wav` (16-bit stereo PCM, 44.1 kHz, 0.3 s,
  peak 0.89, RMS 0.184): one round of a multi-barrel rotary cannon — firing-pin tick and metallic
  barrel clack, fast supersonic muzzle crack, tanh-saturated mid muzzle blast, heavy descending low
  thump (168 → 52 Hz), a short rotary-action whine (narrow ~1.26 / 1.93 kHz resonances chopped at
  ~72 Hz barrel rotation) and a low-passed exhaust tail. Broadband: 35% of energy below 150 Hz, 23%
  above 2 kHz, tight 60–100 ms body. `AudioFx.minigun()` — called only by `Game.fireMachineGun()` —
  plays the sample with per-round pitch (0.94×–1.06×) and gain (0.92×–1.06×) jitter at
  `MINIGUN_GAIN = 0.8`, so the machine gun's 0.085 s cadence layers overlapping rounds into a live
  "brrrt". Falls back to a synthesized noise/thump pop (`playSynthMinigun`).
- `scripts/generate-shotgun.mjs` → `audio/sfx/shotgun-blast.wav` (16-bit stereo PCM, 44.1 kHz,
  1.15 s, peak 0.89, RMS 0.193): hard bright muzzle crack, huge saturated low boom (122 → 36 Hz plus
  sub pressure), roiling wide mid-band gas blast, low-passed smoky tail with early room reflections,
  and a two-event pump-action "chk-chk" at ~0.42 s and ~0.58 s (metallic slide scrape + clack with
  barrel-ring resonances, slightly right of centre). 69% of energy below 150 Hz with a real 8% above
  2 kHz; the crack is bright at the muzzle and the tail goes dark. `AudioFx.shotgun()` — called only
  by `Game.fireShotgun()` — plays the sample with a 0.95×–1.05× pitch / 0.95×–1.05× gain shift at
  `SHOTGUN_GAIN = 1.0`. Falls back to a synthesized boom (`playSynthShotgun`).
- Neither loader re-fetches once loaded; both are retried on the next unlock/fire attempt after a
  failed fetch. Blaster (and the Annihilator's firing zap) still use the generic synthesized
  `AudioFx.shoot()` sound; see below for the Annihilator's own nuclear explosion.

**Nuclear explosion sound (pre-calculated, Annihilator only)**: `scripts/generate-nuclear.mjs` renders
`audio/sfx/nuclear-explosion.wav` (16-bit stereo PCM, 44.1 kHz, **4.6 s**, peak 0.89, RMS 0.238, stereo
width 0.099) — a large-yield nuclear air burst, deliberately distinct from the short 1.6–2.4 s
`explosion1..4` fireball effects:
- **t = 0 shock-front crack**: razor-sharp double snap (high-passed crack + band-passed bright burst,
  ~11 ms decay) over a dense low-passed blast punch;
- **sub-bass pressure wave**: two tanh-saturated descending sine sweeps (88 → 21 Hz and 34 → 17 Hz)
  plus a slow 26 → 14 Hz swell with a long chest-thumping decay (~76% of the energy lies below 120 Hz);
- **main blast roar**: broadband noise whose low-pass cutoff closes from ~5.5 kHz to ~160 Hz over ~3 s,
  with slow billowing turbulence + a ~35 Hz rumble flutter;
- **rolling thunder echoes**: four delayed low-passed rumble layers at 0.30 s, 0.68 s, 1.15 s and 1.8 s
  with swell LFOs and long decays, panned alternately left/right (`pan −0.55 / +0.6 / −0.4 / +0.45`) so
  the thunder rolls around the listener;
- **after-crackle sparks**: sparse bright ticks of debris/ionisation in the tail.
`AudioFx.loadNuclear()` fetches/decodes it once on unlock (retry after failure); `AudioFx.nuclear()` —
called **only** by `Game.fireAnnihilator()` — plays it with a tiny random pitch shift (0.985×–1.015×)
through `NUCLEAR_GAIN = 0.85` into the master bus (fallback: synthesized deep sub boom + low-passed roar,
`playSynthNuclear`). The Annihilator no longer layers the generic `explode()` sample; every other weapon
never calls `nuclear()`. Regenerate with `node scripts/generate-nuclear.mjs`.

**Projectiles** (`src/projectiles.js`):
- Bullets move in straight lines and use **swept segment-vs-sphere collision** against planets
  (`boundR + bullet radius`, where `boundR` is the planet's random 0.15–0.30 m radius) and powerups
  each frame, so fast rounds never tunnel through planets of any size (30–60 cm).
  Their tracers are short additive beams (pos → pos − dir × tracer length) rendered through the existing
  beam pipeline.
- **Dual Lasers bolts** (`kind: 'laser'`) use the same swept bullet physics and callbacks, but
  `getBeams()` emits two beams per bolt: a wide red outer glow (`width = 0.036`) and a narrow
  white-hot core (`DUAL_LASERS_CORE_WIDTH = 0.013`, `DUAL_LASERS_CORE_COLOR`), both spanning the
  1.1 m tracer streak — so each trigger pull visibly draws two parallel twin-layer laser beams
  12 cm apart.
- **Quad Laser bolts** (`kind: 'quadlaser'`) use the same swept bullet physics and callbacks, but
  `getBeams()` emits two beams per bolt: a wide electric-purple outer glow (`width = 0.036`,
  `QUAD_LASER_BOLT_COLOR = [0.68, 0.28, 1.0]`) and a narrow purple-white hot core
  (`QUAD_LASER_CORE_WIDTH = 0.013`, `QUAD_LASER_CORE_COLOR = [0.97, 0.91, 1.0]`), both spanning the
  1.1 m tracer streak — so each trigger pull visibly draws four twin-layer laser beams at the corners
  of a 15 cm × 15 cm square.
- **Super Shotgun pellets** are ordinary `kind: 'pellet'` bullets — `fireSuperShotgun` simply runs the
  Shotgun firing loop four times per trigger pull, so all 28 pellets share the regular Shotgun's
  swept collision, 1-damage hits, orange tracers (`tracer: 0.42`, `width: 0.016`) and lifespan.
- **Sinewavenator projectiles** (`kind: 'sinewavenator'`) are spawned by
  `ProjectileSystem.spawnSinewavenator(x, y, z, dir, up, opts)` with a stored wave frame
  (`ox/oy/oz`, forward axis `dx/dy/dz`, perpendicular weave axis `ux/uy/uz`, `dist`, `speed`,
  `amplitude`, `wavelength`, `phase`, `trailDist`, `trailCount`). Each frame `updateBullets` advances
  `dist += speed · dt` and recomputes position/velocity exactly:
  `x = origin + dir·dist + up·amplitude·sin(2π·dist/wavelength + phase)` (and its time derivative for
  velocity), then runs the normal swept segment-vs-sphere collision against planets, powerups and
  ships. Their `tracer = 0`, `width = 0`, so `getBeams()` emits no straight beam — the visible path is
  the **green circle point-sprite trail** (`Game.emitSinewavenatorTrails()`: evenly spaced
  `SINEWAVENATOR_TRAIL_SIZE = 0.06` green circle sprites at every `SINEWAVENATOR_TRAIL_SPACING = 0.085`
  m along the sine curve plus a larger `SINEWAVENATOR_HEAD_SIZE = 0.095` bright green circle at the
  head; the particle shader draws each point as a procedural circular radial sprite texture).
- **Star Power Suns** live in `ProjectileSystem.suns` (pool cap 6) and are spawned by
  `spawnSun(x, y, z, dir, opts)` with `kind: 'sun'`, the chosen `typeIndex` / `type` / `name`
  (`yellow` / `green` / `red`), its `colors` / `coreColor` / `glowColor`, forward velocity at
  `STAR_POWER_SPEED = 8` m/s, `radius = 0.4` m, `diameter = 0.8` m (80 cm), `life = 1.1` s (8.8 m
  range), `spin`, `spinRate` and `seed`. Each frame `updateSuns` advances straight-line motion, spins
  the Sun, expires it with `onSunExpire` after 1.1 s or when its bottom touches the real floor, and
  runs swept segment-vs-sphere collision with radius `s.radius = 0.4` m against planets, powerups and
  ships; the nearest hit fires `onSunHitPlanet` / `onSunHitPowerup` / `onSunHitShip` and consumes the
  Sun.
- `game.shotBeams` (from `ProjectileSystem.getBeams()`) is drawn by the scene renderer in the additive
  beam pass alongside aim lasers and effect beams.

**Dual Lasers sound (synthesized)**: `AudioFx.dualLasers()` — called only by `Game.fireDualLasers()`
with a legacy-stub fallback to `audio.shoot()` — schedules two short laser-zap oscillators (a
sawtooth gliding 2400 → 520 Hz and a slightly detuned square gliding 1860 → 390 Hz, ~0.11–0.12 s)
plus an optional high-passed noise sizzle (3.2 kHz, 0.06 s). It respects `muted`, works with or
without `noiseBuffer` and swallows Web Audio errors.

**Quad Laser sound (synthesized)**: `AudioFx.quadLaser()` — called only by `Game.fireQuadLaser()` with
a legacy-stub fallback to `audio.shoot()` — schedules four staggered, slightly detuned laser-zap
oscillators (sawtooth 2800 → 600 Hz, square 2240 → 470 Hz, sawtooth 3120 → 680 Hz, triangle
1680 → 340 Hz, delayed 0 / 6 / 12 / 18 ms, ~0.10–0.12 s each) plus an optional high-passed noise
sizzle (3.6 kHz, 0.08 s). It respects `muted`, works with or without `noiseBuffer` and swallows
Web Audio errors.

**Super Shotgun sound (sample layering)**: `AudioFx.superShotgun()` — called only by
`Game.fireSuperShotgun()` (with legacy fallbacks to `audio.shotgun()` then `audio.shoot()`) — plays the
pre-calculated `shotgun-blast.wav` four times at delays `0 / 45 / 90 / 135` ms with per-blast jittered
pitch (`0.93–1.07 × (1 + 0.025·i)`) and gain (`0.60–0.70 × SHOTGUN_GAIN`), each routed into the
master bus. If the sample is not loaded yet (or playback throws) it retries `loadShotgun()` and calls
`playSynthShotgun(offset)` four times at the same offsets. It respects `muted` and swallows Web Audio
errors.

**Sinewavenator sound (synthesized)**: `AudioFx.sinewavenator()` — called only by
`Game.fireSinewavenator()` with a legacy-stub fallback to `audio.shoot()` — schedules two wave
oscillators: a `sine` gliding 440 → 660 → 440 → 660 → 440 → 660 Hz over 0.36 s and an octave-lower
`triangle` gliding 220 → 330 → 220 → 330 → 220 → 330 Hz over 0.38 s, plus an optional band-passed
noise shimmer (1200 → 2600 Hz, 0.36 s). It respects `muted`, works with or without `noiseBuffer` and
swallows Web Audio errors.

**Star Power sound (synthesized)**: `AudioFx.starPower(typeIndex = 0)` — called only by
`Game.fireStarPower()` with the current Sun type index and a legacy-stub fallback to `audio.shoot()`
— schedules a deep solar thump (`sine` 140 → 46 Hz, 0.5 s) plus three staggered `triangle` chord
notes rising 1.5× over ~0.4 s: Yellow Sun C5/E5/G5 (523.25 / 659.25 / 783.99 Hz), Green Sun
A4/C#5/E5 (440 / 554.37 / 659.25 Hz), Red Sun G4/B4/D5 (392 / 493.88 / 587.33 Hz), and an optional
band-passed shimmer (700 → 2600 Hz, 0.36 s). It respects `muted`, works with or without
`noiseBuffer` and swallows Web Audio errors.

**Fan sound (synthesized)**: `AudioFx.fan(spinNorm = 0, strength = 0.35)` — called on every held Fan
wind tick by `Game.fireFan()` with the current spin norm and push strength (legacy-stub fallback to
`audio.shoot()`) — schedules a short band-passed noise whoosh whose filter sweeps upward
(360 + 900·spinNorm → 500 + 1250·spinNorm Hz, 0.1 s) and a `triangle` motor/blade hum
(68 + 150·spinNorm → 82 + 175·spinNorm Hz, 0.09 s); both gains rise with spin and strength, so the
overlapping 0.055 s ticks build from a soft idle whir into a full-speed fan roar. Works with or
without `noiseBuffer`, respects `muted` and swallows Web Audio errors.

**Power Spray sound (synthesized)**: `AudioFx.powerSpray()` — called on every spray tick by
`Game.firePowerSpray()` (legacy-stub fallback to `audio.shoot()`) — schedules a sharp high-pressure
water-jet hiss: a band-pass noise burst (`Q = 0.7`) sweeping 5200 + 0–900 → 3000 + 0–500 Hz through
a 2.2 kHz high-pass, gain 0.16–0.20 for 0.15 s, plus a short `triangle` pressure-pump throb
(118–128 → 92 Hz, 0.13 s). Overlapping 0.06 s ticks form a forceful spray roar. Works with or
without `noiseBuffer`, respects `muted` and swallows Web Audio errors.

**Charlie bark sound (pre-calculated 4-second WAV + synth fallback)**:
`audio/sfx/charlie-bark.wav` — generated offline by `scripts/generate-charlie-bark.mjs`
(`node scripts/generate-charlie-bark.mjs`) — is a **16-bit stereo 44.1 kHz PCM WAV exactly 4.0
seconds long** (176,400 frames, 705,600 data bytes, 705,644 bytes including the 44-byte header;
peak 0.88, RMS 0.087, stereo width 0.038). It contains a double "woof-woof!" bark (two chesty,
falling-pitch growls with body/bark/breath formants and breath noise, soft-clipped for bulldog
grit), a low rumbling growl tail and soft panting breaths that fade to silence by 3.95 s (the final
40 ms are exact digital silence). `AudioFx.loadBark()` fetches and decodes it during
preload/`unlock()` (loaded state `barkBuffer` / `barkLoaded`, retried on demand after a
failure). `AudioFx.bark(barks = 2, pitch = 1)` (called by `Game.updateCharlie()` on every bark at
a planet in range) and `AudioFx.charlie()` (called by `Game.fireCharlie()` when Charlie spawns)
play the loaded WAV through `BARK_GAIN = 0.85` with `pitch` mapped to `playbackRate` (clamped
0.5–2×); legacy stub fallback: `audio.bark(2, 1)` then `audio.shoot()`. If the WAV has not
loaded yet, `bark()` calls `loadBark()` to retry and uses the synthesized fallback: per woof a
`sawtooth` oscillator 150 × pitch Hz → 69 Hz through a band-pass formant sweeping 620 → 320 Hz
(gain peak 0.16) plus a band-passed breath-noise burst 1100 → 450 Hz (peak 0.09) when
`noiseBuffer` exists, woofs spaced 0.215 s apart and `barks` clamped 1–3. Respects `muted` and
swallows Web Audio errors.

**Dumpling sound (synthesized)**: `AudioFx.dumpling()` — called by `Game.fireDumpling()` on
every throw (legacy-stub fallback to `audio.shoot()`) — schedules a soft doughy "fwoomp": a
`sine` oscillator falling 230 → 115 Hz over 0.13 s (gain peak 0.17, 0.18 s) plus, when
`noiseBuffer` exists, a band-pass (`Q = 0.8`) airy whoosh sweeping 760 → 360 Hz (peak gain 0.075,
0.12 s). Bounces play `AudioFx.dumplingBounce(kind, impact)` — called by `onBasketballBounce` for
`ball.kind === 'dumpling'` (fallback `audio.basketball(kind, impact)` then `audio.hit()`) — a lower,
rounder "thwomp": a `sine` falling base × 1.9 → base → base × 0.68 over 0.16 s (base 66 Hz for floor
and wall, 78 Hz for planet, 92 Hz for ship; gain 0.42 × strength, strength = clamp(impact / 5,
0.25, 1.15)) plus a `lowpass` dough puff sweeping 720 → 240 Hz (peak gain 0.11 × strength, 0.1 s).
Works with or without `noiseBuffer`, respects `muted` and swallows Web Audio errors.

**Nuke sound (synthesized)**: `AudioFx.nuke()` — called once per Nuke firing by
`Game.fireNuke()` (legacy-stub fallback: `audio.shoot()`, plus `audio.explode()` when targets
are hit; **never** the Annihilator's pre-calculated nuclear sample) — schedules a fully synthesized
nuclear blast: a blinding-flash crack (high-passed noise at 1800 Hz, peak gain 0.34, 0.16 s), a
sub-bass pressure drop (`sine` 105 → 26 Hz over 1.3 s, peak gain 0.52), a deep `triangle` blast
body (72 → 34 Hz over 0.9 s, peak gain 0.22) and, when `noiseBuffer` exists, a long rolling
thunder rumble (low-pass sweeping 880 → 95 Hz over 3.4 s, gain 0.46 → 0.16 → fade, 4 s). Works
with or without `noiseBuffer`, respects `muted` and swallows Web Audio errors.

### Nuke mushroom-cloud animation research

The Nuke cloud animation (`src/nuke.js` profiles + `NUKE_VS/FS`) is based on web research:

- **Wikipedia — "Mushroom cloud"** (Physics / Description / Condensation effects):
  https://en.wikipedia.org/wiki/Mushroom_cloud — the fireball rises like a hot-air balloon;
  atmospheric drag and cooling turn the sphere into a violently rotating **toroidal vortex**; a
  Rayleigh–Taylor instability pushes the bottom into an inverted cup and **afterwinds** suck air,
  dirt and debris up the central **stem**; the incandescent core cools from white-hot through
  yellow and dark red to non-incandescent smoke; condensed water vapour and dust form the cloudy
  smoke; **Wilson condensation rings** are short-lived white vapour shells around/above the
  fireball; ionized air produces an early **blue-violet glow**; the cloud flattens as it reaches
  stabilization and finally disperses.
- **Atomic Archive — "The Mushroom Cloud"**:
  https://www.atomicarchive.com/science/effects/mushroom-cloud.html — afterwinds draw ground dust
  and debris into the stem; early cloud colours are red/reddish-brown (nitrogen oxides) then turn
  white from condensation before becoming dark smoke; the cloud stabilises and spreads laterally.
- **Los Alamos National Laboratory — "Anatomy of a mushroom cloud"**:
  https://lanl.gov/media/publications/national-security-science/2019-winter/anatomy-of-a-mushroom-cloud
  — the rising fireball pulls air, water vapour and debris down into the stem while vaporized
  material condenses and spreads to form the cap.
- **Practical VFX breakdowns** (Blender Artists "mushroom cloud" thread
  https://blenderartists.org/t/mushroom-cloud/344615 and Unity volumetric nuclear-explosion notes
  https://reddit.com/r/Unity3D/comments/tg0jlp/fully_volumetric_nuclear_explosion): model the
  crown as a **donut/torus** with fire/animated noise rolling around its outside, a rising
  billowing column for the stem, and a ground skirt.

How each stage maps into the game (ages in seconds):

| Stage | Age | Visual / code |
| --- | --- | --- |
| Flash | 0 – 0.12 | `nukeFlashAt` full-screen warm-white flash, 2.1 m detonation fireball, colour bursts, 26 radial floor dust/fire puffs + 18 rising embers |
| Fireball | 0.12 – 1.2 | white-hot `nukeHeatAt` 1 → 0 over 5.5 s (white → yellow → orange → dark red), blue-violet `nukeIonAt` glow, cap torus grows from a small ball (`nukeCapScaleAt`) |
| Rise | 1.2 – 4.5 | cap rises 0.28 → ~1.9 m (`nukeCapHeightAt`) and flattens 1.15 → 0.68 (`nukeCapSquashAt`); billowing stem stretches up (`nukeStemHeightAt` / `nukeStemWidthAt`); base surge rolls outward (`nukeBaseRadiusAt` / `nukeBaseAlphaAt`); Wilson ring blooms and expands (`nukeCondensationAt` / `nukeCondensationScaleAt` / `nukeCondensationHeightAt`) |
| Mushroom | 4.5 – 8.5 | cap spreads/stabilises at ~2.0 m; fire fades into dark charcoal smoke with warm underglow, white steam condensation and glowing ember cracks (`nukeSmokeAt` / `nukeSteamAt`) |
| Drift | 8.5 – 14 | cloud disperses to paler dusty grey smoke and fades out (`nukeCloudAlphaAt`), removed at 14 s |

### Homing-missile targeting & spiral guidance (`src/projectiles.js`, `src/game.js`)

- **Targeting**: `Game.pickHomingTarget(origin, dir)` considers **both planets and spaceships** and
  locks the one with the highest cosine to the aim ray (the aimed ship wins over an off-axis planet).
  `ProjectileSystem.nearestTarget()` also searches planets + ships, so if the locked target is
  destroyed mid-flight (or a ship flies in after launch with no lock) the missile re-acquires the
  nearest planet/spaceship and re-initialises its orbit for the new target. Missiles collide (swept)
  with planets and ships alike; a ship hit calls `onHitShip`, which destroys it (+150, half-size
  fireball, blocky debris at 1.2× power, extra smoke puffs at the hit point).
- **Flight path** — each missile is a rigid body with a heading steered toward a computed *desired
  heading* at `MISSILE_TURN_RATE = 20 rad/s`, accelerating at 9.5 m/s² up to 11.5 m/s. Let `d` be the
  distance to the target, `g` the unit vector toward it, `radial = −g` (outward), and let the missile
  have a random **orbit plane normal** `n` (unit vector, roughly perpendicular to the launch heading
  plus a random tilt of ±0.45 along the heading), random **handedness** `orbitSign = ±1`, and tangent
  `t = normalize(n × radial) · orbitSign`:
  - **Approach** (`d ≥ spiralEntry + MISSILE_BLEND_DISTANCE`): desired heading = `g` (pure pursuit).
  - **Curved swing-in** (`d` between entry and entry + 1.1 m): the inward fraction `f` eases from 1
    to `spiralInward` (0.17–0.21) with a smoothstep, so the missile arcs sideways onto the orbit
    instead of hitting head-on.
  - **Spiral** (from `spiralEntry = targetRadius + 0.7–0.9 m` inward): desired heading =
    `normalize(f·g + √(1−f²)·t + n·helix)` — mostly tangential (round the target in the tilted orbit
    plane) with a small fixed inward fraction `f = 0.17–0.21`, so each loop shrinks (radius decays
    `dr/ds = −f`); the `n`-component `helix = sin(helixPhase)·helixAmp(0.22–0.38)` bob at
    `helixRate = 6–10 rad/s` makes the loops a 3D coil rather than a flat circle. While in the orbit
    band the missile brakes at 14 m/s² to a random **orbit speed of 4.2–4.8 m/s**, keeping the loops
    tight and readable.
  - **Dive** (`d ≤ targetRadius + MISSILE_DIVE_MARGIN = +0.13 m`): over the last 0.25 m the inward
    fraction returns to 1 and the missile accelerates straight into the target for the hit.
  Result (planet 2.6 m away, `diveR = 0.28 m`): ~1.0–1.5 full turns around the target, ~6–8 m of path
  (2.3× a straight shot), 0.25–1.5 m of out-of-plane helical spread (tilted orbit + bob), and impact
  after ~1.3–1.8 s. Different missiles get different orbit planes, handedness, entry radius, inward
  fraction, speeds and helix parameters, so a salvo of four missiles carves four different loops.
  Moving ships are tracked every frame (12/12 hits in simulation for ships moving ±X, ±Z at
  0.4–0.6 m/s; shots aimed away from the target still curve round and hit in 1.0–1.9 s).
- Missiles detonate harmlessly with a small fireball if they hit mapped room geometry
  (`RoomMap.collideSphere`) or time out after 6 s, and emit orange exhaust particles + smoke puffs + a
  pink/white glowing body beam while flying.

### Planet hit points & damage

- Each planet spawns with `hp = maxHp = PLANET_HP = 3`. `Game.damagePlanet(planet, damage, hitPoint,
  dir, opts)` subtracts damage:
  - `hp <= 0` → `destroyPlanet()` (chunks, fireball, debris, score, respawn queue);
  - otherwise → `hitFlash = 1`, a small dust burst, the `audio.hit()` impact tick, and the planet stays.
- Damage sources: blaster hit = 1, shotgun pellet = 1, machine-gun round = 1, homing missile =
  `MISSILE_DAMAGE = 3` (one-hit kill), annihilator = instant destroy.
- Visual feedback in the planet shader: `uDamage = 1 − hp/maxHp` grows glowing fissures over the
  surface (ridged fbm cracks that darken the surface and add orange emissive glow), and `uHit` (the
  hit flash, decaying at 2.4/s) adds a brief warm white flash. Debris chunks always render with
  `uDamage = 0, uHit = 0`.

### Homing-missile smoke trail

- `createSmokeAtlas()` (`src/smoke.js`) generates a 2×2 atlas of 64 px grey smoke puffs
  (RGBA8, premultiplied alpha, fbm-shaped puffs with transparent borders, dense core `0.76 + 0.24·noise`
  for a solid look) once at start-up; it is uploaded via `renderer.setSmokeAtlas()`.
- **Opacity**: `SMOKE_OPACITY_BOOST = 3` — every puff's alpha is multiplied by 3 and clamped to 0.98,
  so the trail is three times more opaque and reads as thick, barely transparent smoke.
- **Trail size (50% smaller)**: `MISSILE_TRAIL_SCALE = 0.5` halves every missile-trail puff
  (launch, in-flight, impact/expiry puffs). Each puff starts at ~3.5–5.5 cm (launch puffs 3 → 11 cm)
  and billows up to ~14–20 cm instead of the previous 7.5–10.5 cm → 28–40 cm. Opacity stays at the
  boosted near-opaque level.
- `SmokePuffs` keeps up to 1200 world-space puffs (renderer `MAX_SMOKE = 1280`). Each puff drifts
  slowly upward/sideways, rotates, fades in quickly and out over 1.4–2.0 s.
- Emission (doubled density): `fireHoming()` and each missile tube in `fireTripleMissile()` spawn the
  first puffs right at the launcher; while flying, the missile calls `onTrail` with
  `MISSILE_TRAIL_SPACING = 0.035` m (halved from 0.07 m) and interval
  `clamp(0.035 / speed, 0.008, 0.05)` s (`MISSILE_TRAIL_MIN/MAX_INTERVAL`), i.e. about **120–125 puffs
  per second per missile** instead of ~60 — twice as many smoke sprites along the whole path. When one
  frame spans several intervals, the missile emits every puff that came due and interpolates each
  puff's position along that frame's flight segment, so Homing Missiles and all three Triple Missile
  rockets share the denser trail at any speed (`src/projectiles.js`). Detonation adds a few extra
  puffs. The puffs are independent of the missile, so the full trail lingers after the missile is gone
  and then fades away.
- Rendering: instanced camera-facing quads (`SMOKE_VS/FS`, dynamic buffer of
  `center · size · rotation · alpha · frame`), premultiplied-alpha blending (`ONE, ONE_MINUS_SRC_ALPHA`),
  depth test on / depth writes off → occluded by real walls via the depth pre-pass and by opaque
  chunks/planets.

### Asset loading gate (no loading bar overlay)

The game waits for **all assets** before launching:

- **`AssetLoader`** (`src/loader.js`) collects weighted tasks, runs them concurrently and reports a
  monotonic 0..1 progress (`percent()` → 0–100). In `main.js` three tasks are registered right after the
  procedural assets are built:
  - `procedural` (weight 4, completes immediately): Voronoi fracture library, ship demolition
    patterns, fireball + smoke atlases, environment map, ship meshes, stars, ...
  - `audio` (weight 12): `AudioFx.preloadAll(onProgress)` fetches and decodes **all 171 pre-calculated
    sample files** — 156 voice lines (one per weapon), 4 explosion WAVs, missile launch, minigun round,
    shotgun blast, the Annihilator nuclear explosion, the watermelon burst and 5 fart sounds. Progress
    advances as each sample decodes (156/171 after the voices, 160/171 after the explosions, ... → 171/171; `files.length, 171` and `voiceBuffers.size, 156`). A missing/failed sample is counted as settled
    (its synthesized fallback is used) so loading can never hang; it is retried on demand later.
    `preloadAll` returns a shared promise and reports the current fraction to late listeners.
  - `shaders` (weight 6): `renderer.whenPlanetShadersReady(onProgress)` waits for the five
    asynchronously compiled planet shader programs (see *32 planet types* above). Compilation starts
    with the WebGL context at page load and proceeds in the background even before the player clicks
    Desktop Preview / Enter Mixed Reality; progress advances as each program finishes, and the task
    always settles (compile errors are logged and a compiled program is used as fallback) so loading
    can never hang. Without `KHR_parallel_shader_compile` the programs are built synchronously.
- **Loading gate** (`main.js`, `scene.js`): there is **no loading bar/ring overlay** (DOM or WebGL).
  `beginLoading()` sets `app.loading = true` and `endLoading()` clears it. In XR, `onXRFrame` keeps
  accumulating the room depth scan but skips star generation, `game.update`, effects, firing
  (`doFire`/`handleXRSelect` are guarded) and `processCollected` while `app.loading`; once
  `assets.finished` becomes true it calls `endLoading()`, resets `xrLastTime`, and gameplay starts on
  the next frame. In desktop mode `desktopFrame` similarly waits for `assets.finished`, then calls
  `endLoading()`, `game.fill()` and spawns the initial three planets.
- **`AmbientComposer`** (pure algorithm, seeded RNG, unit-testable):
  - **Slow tempo**: `MUSIC_TEMPO_BPM = 48` (beat = 1.25 s); each pad chord lasts
    `MUSIC_CHORD_BEATS = 6–10` beats → **7.5–12.5 s** (40 chords ≈ 6.6 minutes).
  - **Harmony**: modal chord roots move through the scale by weighted degrees
    (tonic-heavy, no immediate repeats); chord tones = root, third, fifth + optional seventh/ninth.
  - **Long pads with voice-leading**: four voices in fixed register windows (bass C1–B2 … high E4–G5)
    each pick the chord tone nearest their previous note (max leap ≤ 12 semitones; typically 0–4), so
    chords glide into each other; the top voice occasionally lifts an octave for shimmer. A sub-bass
    sine drone plays the chord root.
  - **Evolution over time**: every 4–7 chords the mode moves to a different one (Aeolian → Dorian →
    Mixolydian → Lydian), every 7–12 chords the key drifts by ±2/3/5 semitones within C2–A2 (clamped
    33–45). A slow brightness cycle plus jitter changes the filter cutoff (≈ 360–1900 Hz), resonance,
    LFO rate (0.035–0.085 Hz) and depth, oscillator mix (triangle + sawtooth blend), detune (4–9
    cents), attack (2.2–3.6 s) and release (3.6–5.6 s), and the density of sparse high chimes
    (MIDI 72–91 chord tones, exponential decay 2.4–4.8 s, 0–3 per chord). Over 80 chords: all 4 modes,
    9 root keys, 45 unique voicings, 105 chimes, brightness range 0.65, cutoff range ≈ 1012 Hz.
- **`AmbientMusic`** (real-time player): a look-ahead scheduler (`MUSIC_LOOKAHEAD = 6 s`,
  `MUSIC_TICK_MS = 200 ms` interval) keeps calling `composer.nextChord()` and scheduling voices just
  ahead of `AudioContext.currentTime`, so the piece is generated in real time forever.
  - **Crackle / pop guards**: audio events are never scheduled in the past — if a tick runs late
    (main-thread stall or background-tab timer throttling), the chord's start time is clamped to
    `now + 0.05 s` instead of placing gain ramps/oscillator starts in the past (the 6 s look-ahead
    makes that very unlikely, and late chords then fade in smoothly from 0.0001). Finished
    oscillators/LFOs are pruned from the tracking `Set` during `tick()` so long sessions do not leak
    nodes or hit GC hitches. `stop()` fades the music bus with a fast 50 ms time constant and cuts
    sources only after ~0.35 s (effectively −80 dB); if `start()` is called again before the fade
    finishes (quick leave/re-enter preview), the leftover fading sources are hard-stopped at the
    restart instant while the bus is still near zero so old chords cannot pop back in.
    (Offline 300 s render check: peak 0.083, RMS 0.0195, max sample-to-sample jump 0.0084, zero
    clipped samples; real-time `AudioWorklet` capture over 42 s: max jump 0.0039.)
  - Each pad voice = triangle + sawtooth oscillator pair (detuned for chorus) → low-pass
    `BiquadFilter` modulated by its own slow sine LFO (`lfoGain → filter.frequency`) → gain envelope
    (0.0001 → level over the slow attack → hold → linear release to 0.0001 at chord end + release,
    overlapping the next chord) → `StereoPanner` → music bus gain (`MUSIC_GAIN = 0.22`) → the game's
    master bus (50 % global volume).
  - Sub-bass sine drone with its own slow swell; chimes are sine/triangle partial stacks (1×, 2.005×,
    3.01× the note) with short attack and exponential decay.
  - `start(ctx, destination)` fades the music bed in over 2.2 s and is idempotent; `setMuted(bool)`
    fades the music bus to silence / back (called by `AudioFx.setMuted()` via `audio.attachMusic(music)`,
    so the `M` mute key also mutes the music); `stop()` clears the scheduler, fades out and stops all
    sources. In `main.js` the music starts when the loading gate finishes and gameplay launches (both
    desktop preview and XR) and stops on leaving the preview / ending, cleaning up or failing an XR
    session. If no AudioContext is available `start()` simply returns false.

### Ambient flying comets (unshootable)

`CometSystem` (`src/comets.js`, own RNG seed `0xc0e7e7` so it never perturbs gameplay randomness) adds
purely decorative comets that streak through the world:

- **Spawn**: first comet `COMET_FIRST_DELAY = 2.6` s after entering the preview / XR session, then one
  every `COMET_INTERVAL_MIN..MAX = 6.5–13` s, with at most `MAX_COMETS = 2` active (the spawn timer
  waits for a free slot when the cap is reached). Each comet picks a random crossing point inside the
  active region (desktop preview: the visible view box `x ±1.3`, `y 0.8–2.1`, `z −2.55…−1.15`; XR: a
  box around the player's head above the floor), a random mostly-horizontal direction with a gentle
  climb/dive (`elev −0.26…0.34 rad`), and a path `±COMET_HALF_PATH (3 m × 0.85–1.2)` either side of
  that point. Paths that come closer than `COMET_HEAD_CLEARANCE = 0.8` m to the viewer are rejected so
  a comet never flies through your face. In depth-mapped rooms the crossing point is required to be
  observed free air (`RoomMap.isFree(..., COMET_MAP_CLEARANCE = 0.3 m)`) for the first 18 attempts,
  then falls back to the plain bounds so sparse scans still get comets (occlusion hides any that pass
  behind real walls).
- **Flight**: speed `0.85–1.45 m/s`, straight line, travelling the full 2 × half-path in ~4–8.5 s and
  then despawning. Each comet keeps a `trail` history (newest first, aged in seconds, pruned past
  `COMET_TRAIL_LIFE = 0.95` s → a tail ~1–1.5 m long) and sheds glowing sparkles along its tail (via
  `effects.addParticle`, drag 0.8, no gravity, tinted between the comet colour and white).
- **Looks**: four icy/warm palettes (`COMET_COLORS`: icy blue, golden, violet-white, mint). The tail is
  drawn with the same additive ribbon shader as the ship thrusters (narrow head flaring into a wider,
  fading tail with a white-hot core), the head gets a soft coloured halo plus a small white-hot
  nucleus from the glow billboard pass (reusing `GLOW_VS/FS`), and the particles add twinkling dust.
  Depth-tested against the scene and real walls.
- **Cannot be shot**: comets are NOT part of `Game` — they are not in `planets`, `ships` or `powerups`,
  and `raycast`, `raycastPowerup`, `raycastShip`, `pickHomingTarget`, bullets, homing missiles and
  the annihilator never reference them. Every weapon therefore passes straight through comets: no hit,
  no score, no damage, no explosion — verified by tests firing the blaster, shotgun, machine gun,
  homing missile (at a planet behind the comet) and annihilator straight through a comet on the aim
  line while the comet keeps flying unharmed.
- **Wiring** (`main.js`): `comets.update(dt, { headPos, floorY, roomMap, bounds, effects })` runs in
  both the XR and desktop frame loops, `comets.reset()` on entering/leaving preview or XR, and
  `renderView` receives `comets: comets.comets.concat(game.projectiles.comets)` so the ambient
  scenery comets and the **Comet weapon projectiles** share the exact same ribbon + halo + sparkle
  rendering path. Unlike the ambient comets, weapon comets are ordinary gameplay projectiles
  (`ProjectileSystem.comets`, `kind: 'comet'`) that collide with planets and spaceships — see the
  Comet weapon above.

### Annihilator spacetime ripple & 3D wave blast

- `fireAnnihilator()` calls `createWave(ray.origin)` → `game.wave` expands from the player outwards.
  **The animation is 5× slower** (`WAVE_SLOWDOWN = 5`): `WAVE_SPEED = 1.5 m/s` (was 7.5 m/s) up to
  7.5 m (reached after 5 s) and `WAVE_LIFE = 9.0 s` (was 1.8 s).
- **3D wave blast**: `SceneRenderer` draws two translucent additive shells — the main front at
  `radius = waveRadius(wave)` and a trailing ripple shell at 80 % radius — using the existing sphere
  mesh with `WAVE_VS/FS`. The fragment shader combines a fresnel rim, moving interference bands
  (`sin(dir.y·8 + … − time·8.5)`), a spiral swirl and a fine shimmer, opacity eased in/out via
  `waveShellOpacity()`. Additive blending with untouched alpha keeps passthrough clean.
- **Stars ride sine waves moving up and down at full strength for 3 seconds**: every star follows an
  outward-travelling sine wave

  ```
  y(t) = origin.y + A(t) · sin(k·r − ω·t)
  r    = distance(star, origin)
  k    = 2π / WAVE_SINE_WAVELENGTH     (wavelength 2.4 m)
  ω    = 2π / WAVE_SINE_PERIOD         (period 1.6 s per star)
  A(t) = WAVE_AMP · waveStarEnvelope(t)   (WAVE_AMP = 0.11 m)
  ```

  Crests move outward at `ω / k = wavelength / period = 1.5 m/s` — the same speed as the 3D wave
  shell — so the stars ripple like concentric sine waves rolling through the room. Each star rises
  and dips symmetrically between +0.11 m and −0.11 m (half the original ±0.22 m, so the ripple reads
  as a subtler, less vertical shimmer), completing one full up/down cycle every 1.6 s.
  **Duration**: `waveStarEnvelope` ramps in over `WAVE_STAR_ATTACK = 0.3 s`, holds **full amplitude
  for `WAVE_STAR_MIN_DURATION = 3 s`** (from 0.3 s to `WAVE_STAR_HOLD_END = 3.3 s` after firing — was
  4 s / hold end 5.2 s), and then eases smoothly to zero by the end of the wave's 9 s life; the stars
  stop moving entirely when the wave expires (`wave === null`). `STAR_VS` and `GLOW_VS` receive
  `uWaveOrigin / uWaveAmp / uWaveK / uWavePhase` (`uWaveAmp = amp · envelope`, `uWaveK = k`,
  `uWavePhase = ω · age`) so star glow billboards follow the lift exactly. The same formula is exported
  as `waveStarOffset(wave, x, y, z)` and `waveStarEnvelope(wave)` in `src/wave.js` and unit-tested.
- **Planet respawns wait for the wave to stop**: `ANNIHILATOR_SPAWN_PAUSE = WAVE_LIFE = 9 s`, and
  `Game.update()` blocks planet spawns while `spawnPause > 0` **or `this.wave` is still active**; the
  first planet pops out right after the wave expires (`wave === null` at age 9 s).

### Star field height (room floor level)

Star placement uses constants from `src/stars.js`: `STAR_RAISE = 0.5` m (the earlier +50 cm lift),
`STAR_LOWER_EXTENSION = 1.0` m (the "1 m lower" extension that adds more stars), and
**`STAR_FLOOR_MARGIN = 0.12` m** with `starFieldMinY(floorY) = floorY + 0.12 − 0.18` (i.e. −0.06 m
at floorY = 0) — the lower generation bound below the floor so random stars can fill right down to
the `isFree` guard `y ≥ floorY + 0.04`. Every path uses
`minY = Math.max(<old bound − 1 m>, starFieldMinY(floorY))` and the `isFree` guard, so the star
field's floor is always the **actual room floor** — never 50–100 cm above it and never below it.
The lowest star in the desktop preview field sits at ~0.04–0.1 m above the floor:

| Path | Original vertical range | After +0.5 m raise (regression: floor ~0.7–1.0 m too high) | Now (floor-anchored) |
| --- | --- | --- | --- |
| XR with mapped room | floor + 0.20 … 2.75 m | floor + 0.70 … 3.25 m (lowest stars at floor + 0.85) | floor **+ 0.04** … floor + 3.25 m (only in observed air) |
| XR fallback (no CPU depth map) | floor + 0.35 … 2.50 m | floor + 0.85 … 3.00 m | floor **+ 0.04** … floor + 3.00 m |
| Desktop preview mock room | 0.25 … 2.60 m | 0.75 … 3.10 m (lowest star 0.750 m) | **+ 0.04** … **3.10 m** (lowest star 0.041 m, none under the floor grid) |

**Why the room floor had crept up:** after the +50 cm raise the lowest stars were at floor + 0.85 m.
Dropping the bound 1 m alone did not fix the XR mapped-room path, because:
1. the lower band just above the floor needed a full clearance box of *observed-free* voxels — but the
   early depth scan leaves sparse/unknown voxels just above the floor (rays stop ~13 cm short of the
   floor), so strict `RoomMap.isFree()` rejected almost the whole lower band and the star floor stayed
   0.5–1.0 m above the real floor;
2. in the desktop preview / XR fallback the old lower bound spilled below the floor plane.

Fixes: generation bounds now start at `starFieldMinY(floorY)` clamped by `Math.max` so the floor is
the real floor (with the `isFree` guard rejecting anything below floor + 0.04); and the mapped-room
star test accepts either strict `map.isFree(...)` or the new
relaxed `RoomMap.isAir(x, y, z, clearance)` — the point's own voxel must be observed **free** and no
**occupied** voxel may lie within the clearance box, while unknown gaps nearby are tolerated. Stars
still cannot appear in walls/furniture (occupied) or unscanned space (own voxel unknown). In a
synthetic early forward-only depth scan this raises the stars in the lowest 0.5 m from 2 → 28, and in
a full look-around scan from 38 → 135; the XR placement bounds lower bound also drops from
`floorY + 0.45` to `floorY + 0.25` (fallback planet/powerup heights start at floor + 0.45) so the
whole usable room volume reaches the actual floor. The **physics floor** itself was never moved: the
debris floor plane is `floorY` (`app.floorY = 0` with `local-floor`, `headPos[1] − 1.6` in the `local`
fallback) — the same actual-floor level as before.

The horizontal bounds, 30–60 cm organic neighbour-spacing guarantee and head-exclusion sphere are
unchanged, so the lower stars keep the same spacing guarantee. With the organic generator the desktop
preview floor-anchored field has ~617 stars (vs ~506 for the raised-only lower bound, +198 stars in
the newly opened 1 m lower band), lowest star ~0.041 m above the floor, ~60 stars in the lowest 25 cm,
spacing 0.305–0.596 m; the large room-box test field has ~917 stars, spacing 0.314–0.599 m (median
≈ 0.417 m, mean ≈ 0.428 m, std dev ≈ 0.064 m, with both tight 30–38 cm and wide 46–60 cm gaps).

## Tests & diagnostics

```powershell
npm test   # runs all 69 test suites: loader, landing, music, planets, logic, gamepad-cycle, debris, explosions, weapons, powerup-spawn, supershotgun, sinewavenator, starpower, fan, powerspray, charlie, dumpling, nuke, duallasers, quadlaser, every weapon suite (incl. beer, protein bar, Cupid, Boomerang, Flood/Snow/Rain weather, Kitty, Roodooken, Come Over Here + Wind + Rift + Spin + Dance + Ascension + Sakura + Disco + Glitch + Mister Freeze + Buzz Swarm + Roboto + Cube World + Abundance + Ooo the colors + Slow Motion + Quad Laser + Super Shotgun + Sinewavenator + Star Power + Fan + Power Spray + Charlie + Dumpling + Nuke), sakura, disco, triplemissile, floodfauna, glitch, misterfreeze, buzzswarm, roboto, cubeworld, abundance, ooocolors, slowmotion, charlie, dumpling, nuke, hud, fx, ships, ship-debris, comets, env-map, voice, sfx, missile, weapon-sfx, nuclear, cert and server
```

- **Planet type tests** (`tests/planets.test.mjs`) — exactly 32 `PLANET_TYPES` with unique names,
  valid four-colour RGB palettes (channels 0..1), pattern families 0..13 and glow strengths 0..1;
  original eight names/order preserved with `pattern: 0` and only the ringed giant ringed among them;
  **exactly one third of the 24 new worlds (8: Tatooine Wastes, Hoth Ice Moon, Bespin Gas Giant,
  Solaris Ocean, Gallifrey Ember, Altair IV Violet, Oa Emerald, Saturnia Ringed Jewel) are ringed**
  (9 ringed worlds in total); all 13 organic pattern families used by the new types; the 24 researched
  sci-fi names are present while the removed grid worlds (Krypton, Cybertron, Coruscant, Magrathea)
  are gone; all 34 planet palettes are distinct; 6000 spawn picks cover every one of the 32 types with no
  type dominating (each between 1% and 10%); `createPlanet` copies palette/pattern/glow and gives
  every planet a **random radius in 0.15–0.30 m** (30–60 cm diameter, mean ≈ 0.22 m / 45 cm; ringed
  planets spread over the same range) with `boundR === radius`, and the optional forced radius clamps
  to 30–60 cm; a separate test verifies the hitscan **aim-assist sphere follows the planet radius**
  (a 30 cm planet 0.22 m off-axis is missed, a 60 cm planet is hit); `DebrisSystem.shatter` chunks
  carry the planet's palette, `lookPattern` (the shader pattern family, separate from the fracture
  pattern index in `chunk.pattern`) and glow (legacy planets default to lookPattern 0 / glow 0.15);
  the planet look is split into five small `PLANET_PROGRAMS` (legacy + four `PLANET_SCI_GROUPS`),
  each carrying exactly its own pattern branches, every program declaring `uCol0..uCol3` / `uPattern`
  / `uGlow` and staying under 12k chars; the legacy program keeps types 0–7 without sci-fi branches
  while the sci-fi programs carry the data-driven `interiorColor()`; the shader has the organic
  MEADOW / SAVANNAH / ALPINE families, type-specific tweaks for Naboo (12), Dantooine (13), Alderaan
  (14), Yavin IV (25), Vulcan (24), Crematoria (27) and Saturnia (31), and no remaining grid-like
  panel-seam / city-light / crystal-lattice code; every planet type maps via `planetProgramIndex` to
  the program implementing its pattern; `scene.js` selects the program per planet/chunk
  (`planetProgFor`) and sets the look uniforms, `createProgramAsync` + `KHR_parallel_shader_compile`
  polling lives in `gl.js`, the loading gate has a `shaders` task waiting on `whenPlanetShadersReady`,
  and `tests/shader-check.html` compiles every planet program plus the occlusion/trail shaders.

- **Landing page tests** (`tests/landing.test.mjs`) — procedural starry backdrop canvas + nebula/
  vignette/scanline layers + mission top bar, no external fonts/images/URLs; custom `SPACEBALLS`
  vector wordmark (accessible `<h1 aria-label>`; original glyph skeletons S/P/A/C/E/B/L reused to
  spell all 10 letters in order at 96-unit advances; gradient stroke main layer, extruded depth
  layer, orbit accent, P/B counter star details, masked sheen, floating glow, sparkle twinkles);
  `src/landing.js` implements star layers, shooting stars, ringed + distant planets, pointer
  parallax, rAF pause/resume via `MutationObserver` on the landing `.hidden` class, visibility
  pause, reduced-motion support, HiDPI resize, procedural gradients only; responsive layout keeps
  all functional IDs (`btn-xr`, `btn-preview`, `support-msg`, `error-msg`), weapon copy and
  short-viewport/mobile breakpoints; feature-rich rewrite checks assert the stats pills
  (32 planet types / 156 weapons / 3 ship classes / 100% procedural), exactly six feature cards
  (Real-room WebXR, 32 living worlds, 156-weapon arsenal, Patrol spaceships, Physics playground,
  Living ambience), including Mister Freeze, Buzz Swarm, Roboto, Cube World, Abundance, Ooo the colors and Glitch copy and that the landing page contains no irrelevant measurements (`cm` /
  centimetres / raw size ranges). Verified visually at 1280×800, 1440×900 desktop and 390×844
  mobile (ringed planet, twinkling starfield, custom title, glass launch deck, stats strip,
  6 cards + footer fit; desktop preview still launches and pauses the backdrop).
- **Loading gate tests** (`tests/loader.test.mjs`) — `AssetLoader` weighted monotonic progress,
  idempotent `start()`, listener notifications, failed tasks counted as settled, empty loader and
  `percent()` rounding; `AudioFx.preloadAll` fetches + decodes all 171 sample files exactly once with
  monotonic progress from 0 to 1 (156/171 after voices), shared promise on repeat calls, late listeners
  notified with 1, failure tolerance without hanging + retry on demand, and immediate completion when
  Web Audio is unavailable; the loading bar/ring UI is absent from `index.html`/`style.css`/`main.js`/
  `scene.js`/`shaders.js`; `main.js` still registers the procedural + audio + shaders tasks, starts the
  loader at startup, calls `beginLoading()`, guards firing while loading, and only launches desktop
  planets / XR `game.update` once `assets.finished` is true.
- **Ambient music tests** (`tests/music.test.mjs`) — composer writes slow (48 BPM), long (7.5–12.5 s)
  four-voice pad chords with chord tones in scale, bounded voice-leading (≤ 12 semitones), sub drone
  on the chord root, slow attack/long release, slow filter LFO and sparse high chimes; the music
  evolves (4 modes, 9 roots, 6 degrees, 45/80 unique voicings, brightness range 0.65, cutoff range
  ≈ 1012 Hz, 105 chimes) and is deterministic per seed; `AmbientMusic` on a fake Web Audio graph
  schedules detuned oscillator pairs → LFO-swept low-pass filters → slow envelopes → stereo panners →
  music bus into the master, with chime bells; as the fake clock advances new chords keep appearing
  spaced 7.5–12.5 s with the look-ahead honoured and modes changing; mute fades the bus to/from
  `MUSIC_GAIN`, stop clears the scheduler and stops every source, no AudioContext returns false;
  crackle guards: 6 s look-ahead, a late tick (chord due in the past) shifts the chord to
  `now + 0.05 s` with every new oscillator starting at or after that future time, finished sources
  are pruned from the tracking Set, `stop()` uses a fast ≤ 0.1 s fade time constant and a quick
  stop→start restart hard-stops leftover fading sources at the restart instant;
  `AudioFx.setMuted` propagates to attached music, and `main.js` starts music right after the loading
  gate in desktop + XR and stops it on exit/cleanup.
- **Logic tests** — matrix math, organic star spacing (30–60 cm nearest-neighbour guarantee in true
  3D with and without carved-out holes; random non-lattice spread verified: min ≥ 0.30, max ≤ 0.60,
  mean/median mid-band, std dev > 0.045, real shares of tight 30–38 cm and wide 46–60 cm gaps, and
  isotropic nearest-neighbour directions along X/Y/Z), voxel room-map free/occupied logic, the 1 m
  lower star-field extension (506 → 704 stars in the preview volume, +198 in the new lower band,
  spacing 0.321–0.600 m), the floor-anchored star field (`starFieldMinY(0) = -0.06`, lowest star at
  0.041 m above the floor vs 0.750 m for the raised-only bounds, 60 stars below 25 cm, none below the
  floor, spacing 0.305–0.596 m), and
  `RoomMap.isAir` (accepts a sparsely scanned free voxel just above the floor where strict `isFree`
  fails, rejects unknown space, occupied voxels inside the clearance box and occupied own voxels).
- **Fracture & debris tests** — Voronoi chunks tile the unit sphere with valid volumes/radii and both
  surface + fracture faces; quaternion ↔ matrix helpers; shatter spawns chunks at the rotated planet
  positions with outward momentum and tumbling; chunks spread apart, fall, bounce on the floor, fire
  impact callbacks and are culled after their lifetime; a chunk hurled at a synthetic RoomMap wall
  rebounds without ever overlapping occupied voxels; `RoomMap.collideSphere` normal/depth checks.
- **Fireball & explosion tests** — atlas layout (16 frames, 4×4 RGBA), every frame has visible fire and
  transparent corners, frame 0 is a white-hot flash, mid frames are orange/yellow with peak energy,
  later frames cool and fade, the burning area expands, `ExplosionSprites` spawns a main + two delayed
  side fireballs with correct lifetimes, expires them and respects its live-sprite cap.
- **Powerup spawn fairness tests** (`tests/powerup-spawn.test.mjs`) - all 37 collectible crystals
  have identical `weight: 1` (sum 155, exactly 1/155 ≈ 0.65% each) with one crystal per powerup weapon;
  40,000 picks across seeds land within equal-odds bounds; 80,000 picks confirm shotgun and machine
  gun are no more frequent than any other powerup.
- **Flamethrower & flame sprite tests** (`tests/flamethrower.test.mjs`) - fifth powerup weapon
  definition (name, 100 fuel ticks, 0.055 s stream cadence, 2.0 s burn time, distinct flame red-orange
  crystal colour; equal powerup weights (1 each, 48 total), flamethrower picked ~0.65% of 4000 picks);
  **doubled flame sprite density** (143 live sprites after 1 s of stream vs ~70 before; jet emission
  interval 0.05 → 0.025 s, muzzle sprites 2 → 4 per tick, burning-planet emit interval 0.028 → 0.014,
  burning-ship 0.026 → 0.013, ignition burst 6 → 12; `FLAME_MAX_SPRITES` / `MAX_FLAME_SPRITES`
  raised 480 → 960);
  procedural flame atlas (16 frames 4×4 64 px, premultiplied alpha invariant, transparent borders,
  every frame has warm r>g>b fire, consecutive frames animate, loop midpoint differs most, last frame
  wraps smoothly back to the first); `FlameSprites` pool (drag slows velocity, buoyancy lifts, sizeEnd
  default, frame phase, expiry culling, max-sprite cap, clear); flame projectile physics (exponential
  drag + rise, short reach 1.7–2.6 m, no tracer beams, regular bullets unchanged); full gameplay with
  a real planet — the flamethrower sprays its flame blobs, the planet ignites at 0.3 s with burnTimer
  2.0 s while keeping full HP and emitting continuous fire sprites, survives until the 2 s mark and
  explodes at 2.0 s (+100 score, debris shatter, fireball, explosion sound); the same for a spaceship
  (ignites, keeps flying burning for 2 s, then explodes with blocky debris, +150, one explosion
  sound); later flame hits do not reset the timer, 3 blaster hits can still kill a burning planet
  early without a duplicate explosion, `reset()` clears flames/projectiles/weapon; fuel runs out after
  100 ticks and reverts to the blaster; wiring checks for the scene flame pass, `setFlameAtlas`,
  `iAlpha` shader support, `createFlameAtlas` in `main.js`, both render paths passing `flames`,
  `AudioFx.flame()` and `shader-check.html` compiling the billboard shader.
- **Comet weapon tests** (`tests/comet-weapon.test.mjs`) — seventh powerup weapon defined (3 ammo,
  0.8 s cooldown, 2.125 m/s (25% of the previous 8.5 m/s), 0.16 m radius, 4.5 s life, trail width/life matching the ambient comet
  ribbon model, crystal colour equal to `COMET_COLORS[0]` and distinct from every other weapon; 8
  crystal types with equal weights (1 each, sum 155) and a ~0.65% comet pick rate over 4000 picks);
  `ProjectileSystem` comet behaviour (straight flight, growing aged trail pruned at `trailLife`,
  expiry, one-hit planet callback, consumed on the first impact so a second planet behind is
  untouched); full game integration (3 shots kill 3 full-HP planets for 300 points with 1.35× blast
  power, tail sparkle particles shed during flight, launch sound per shot, weapon reverts to blaster
  after the 3rd shot; spaceship one-shot kill +150 with blocky debris; missed comet fizzles out
  without explosion); wiring checks for `fireComet`, `spawnComet`/`updateComets`, the comet trail
  data (`trail`, `trailLife`, `width`, `color`, `seed`), both render paths merging ambient + weapon
  comets (`comets.comets.concat(game.projectiles.comets)`), shared halo/ribbon rendering, synthesized
  `AudioFx.comet()` and the landing page mention.
- **Watermelon weapon tests** (`tests/watermelon.test.mjs`) — eighth powerup weapon defined
  (Watermelon, 3 ammo, 0.75 s cooldown, radius 0.26 m = **exactly 2 × banana radius 0.13 m**,
  6 m/s, spin 11 rad/s, crystal colour crimson flesh red distinct from every other weapon;
  `WATERMELON_TYPE = 100`, `WATERMELON_PATTERN = 14`, palette 4 colours with green rind, darker
  green stripes, red flesh (R-dominant) and dark seeds; 12 equal-weight crystal types,
  watermelon picked ~8.3% of 4000 picks); shader look (pattern 14 lives in the last sci-fi program,
  `if (pat == 14)` rind branch with `atan(p.z, p.x)` natural stripes and dark-green `uCol1` mix,
  `if (uPattern == 14)` interior branch rendering red flesh + seeds on cut faces, program still
  < 12k chars); `ProjectileSystem` watermelons (straight 6 m/s spinning flight, expiry, one-hit
  planet callback + `onWatermelonSplat` callback, second planet behind untouched, floor splat when
  thrown downward); real Voronoi physics check (DebrisSystem `shatter` with the watermelon look
  produces ≥ 14 rigid-body chunks with `kind: 'planet'`, `type: 100`, `lookPattern: 14`,
  watermelon palette, chunk `size`/`baseSize` = 0.26, tumbling, floor bounces, culled after their
  4–5 s lifetime); full game integration (3 watermelons destroy 3 full-HP planets for 300 points,
  3 planet shatters + 3 watermelon Voronoi bursts + 3 watermelon-bursting sounds, red [0.92,0.16,0.2]
  and green [0.16,0.48,0.2] juice bursts, blast power 1.05 melon / 1.3 target, reverts to blaster
  after shot 3; spaceship one-shot +150 with blocky debris + melon burst; floor impact bursts with
  no score); pre-calculated `audio/sfx/watermelon-burst.wav` check (PCM 16-bit stereo 44.1 kHz,
  1.25 s, peak 0.89, RMS 0.099, stereo juice droplets, distinct) + `AudioFx.watermelon()` playback,
  mute, `loadWatermelon()` fetch/decode-once; wiring for `fireWatermelon`, `shatterWatermelon`,
  `spawnWatermelon`/`updateWatermelons`, scene watermelon block (`planetProgFor(100, 14)`,
  `m4rotY(w.spin)`), both views receiving `watermelons`, shader branches, audio sample and landing
  page mention.
- **Sticky Bomb weapon tests** (`tests/stickybomb.test.mjs`) — ninth powerup weapon defined (Sticky
  Bomb, 3 ammo, 0.7 s cooldown, 3 s fuse, 9 m/s, radius 0.12 m, spin 12 rad/s, plasma-violet crystal
  distinct from every other weapon; 12 equal-weight crystal types, sticky bomb ~8.3% pick rate;
  constants `STICKY_FUSE_TIME = 3.0`, `STICKY_EXPLOSION_SCALE = 2.0`, `STICKY_BLAST_POWER = 2.0`,
  `STICKY_CHAIN_RADIUS = 2.5`, 2 aimed fragments per nearby target, 7 spray fragments);
  `ProjectileSystem` sticky bomb (straight 9 m/s flight, expiry when missed, sticks on the first
  planet surface hit, fuse starts at 3.0 s, rides a moving target, detonates exactly 3.0 s after
  sticking, removed harmlessly if the target is destroyed early); sticky fragments (swept collision
  with planets/ships → `onStickyShardHit`, consumed on hit, expiry, floor stop, pool cap); full game
  chain reaction on planets (3 s countdown, planet A destroyed with 2× fireball `2 × (0.85 + r ×
  1.4)` = 2.26 m, 2× debris power 2.0, 2× particle explosion scale; fragments spawn 2 aimed per
  nearby B/C + 7 spray; aimed fragments velocity points straight at B and C; chain-explosions
  destroy B and C with the same 2× size/power; far planet outside 2.5 m survives; score 300,
  3 explosion sounds, fragments expire); spaceship chain (sticks to a ship, 2× ship fireball
  2 × 0.53 = 1.06 m + 2× ship particle scale 1.0, chain-explodes a nearby planet; score 150 + 100);
  early blaster kill removes the stuck bomb without detonation; ammo exhaustion reverts to blaster;
  wiring checks for `fireStickyBomb`, `explodeStickyTarget`, `spawnStickyFragments`,
  `spawnStickyBomb`/`updateStickies`, `spawnStickyShard`/`updateStickyShards`, scene sticky bomb +
  fragment drawing (sphere VAO, powerup shader, countdown blink, halos), both views receiving
  `stickies`/`stickyShards`, the `stickybomb.wav` voice line, landing page and README mentions.
- **Basketball weapon tests** (`tests/basketball.test.mjs`) — tenth powerup weapon defined
  (Basketball, 3 ammo, 0.5 s cooldown, radius 0.16 m, 7.5 m/s, gravity 6 m/s², 12 s life,
  burnt-orange crystal distinct from every other weapon; constants `BASKETBALL_TYPE = 101`,
  `BASKETBALL_PATTERN = 15`, palette orange leather / black seams / highlight / dark pebble; 10
  crystal types, equal weights (1 each), basketball picked ~8.3% of 4000 picks); shader look (pattern 15 in
  the last sci-fi program: `if (pat == 15)` pebbled leather + black curved seam code, program
  still < 12k chars); `ProjectileSystem` basketball (gravity drop, repeated damped floor bounces
  with restitution 0.72, never sinks below radius, rolling rotation, expiry; planet collision
  reflects the ball while knocking the planet away with `push × impact` + upward pop and **no**
  damage; ship collision reflects the ball and leaves the ship untouched); full game integration
  (knocks planet A 2.5 m, A bumps planet B which moves ~1.9 m, A falls to the real floor and
  bounces back up, min y never below radius, bounce sounds for planet/floor/ship, **0 score, 0
  destroyed, 0 explosions, 0 debris, 0 HP lost** across the whole sequence; 3 throws revert to
  blaster); wiring checks for `fireBasketball`, `updatePlanetPhysics`, `spawnBasketball`/
  `updateBasketballs`, planet knockback, shader branch, scene basketball drawing (sphere VAO,
  `planetProgFor(101, 15)`, rolling rotations), both views receiving `basketballs`, synthesized
  `AudioFx.basketball()`, `basketball.wav` voice line, landing page and README mentions.
- **Airbrush + rebalanced speed tests** (`tests/airbrush.test.mjs`) — purple Airbrush weapon definition
  (80 ticks, 0.06 s cooldown, 3 droplets, 0.40 s paint colour), 156 weapons / 155 crystal types,
  equal weights (1 each, sum 155), uniform ~0.65% pick rate; comet speed `2.125 m/s` (25% of 8.5) and banana speed
  `1.5 m/s` (50% of 3) in `WEAPONS` and the `ProjectileSystem` defaults; firing spawns non-tracer
  `paint` droplets (ammo consumed, hiss plays, no beam); paint droplets cover a planet (`paint` 0→1,
  clamped) and a spaceship with **0 HP lost, 0 score, 0 explosions, 0 debris** even after dozens of
  extra spray hits, plus purple splash bursts; missed droplets expire; every planet program (legacy +
  4 sci-fi groups) and the ship shader declare `uPaint` with a purple coverage overlay, and
  `scene.js` uploads `planet.paint` / `ship.paint`; `airbrush.wav` voice line + `AudioFx.airbrush()`
  synthesized spray hiss; README/index mentions.
- **Imploder weapon tests** (`tests/imploder.test.mjs`) — single-burst indigo weapon definition
  (ammo 1, 0.9 s cooldown, implode/explode times), 156 weapons / 155 crystals, equal weights (1 each,
  sum 155), ~0.65% pick rate, distinct crystal colour, `imploder.wav` voice line + `AudioFx.imploder()`;
  math helpers (accelerating `t²` pull, per-target spherical spiral to the exact player origin
  with scale → 0.04, **stars sucked straight radially along their original direction with zero
  spin/swirl** (verified collinear cross product at every step) + shrink, ease-out outward burst
  from the origin to 2.6× radius then vanish, contracting suction shell, expanding blast shell,
  opacities 0 at the end);
  full game integration (fire consumes ammo + reverts to blaster, captures 2 planets + 1 ship,
  every frame pulls every target closer to the player and shrinks it, ship is frozen, nothing is
  destroyed/scored during suction, at 2.4 s all targets are within 6 cm of the player at ~0.05
  scale, the blast destroys everything with score + Voronoi/blocky debris thrown outward along each
  target's original radial + explosions/sounds, the blast lasts 1.2 s then `imploder = null` and
  `starRegenVersion` bumps once); spawns held through the sequence, planets respawn afterwards,
  empty-world firing still plays both bursts and regenerates stars; powerup crystals are captured
  just like planets (`powerupsHit`, `kind: 'powerup'` targets), frozen (lifetime + bob), pulled
  closer every frame and shrunk to < 0.06 m / < 0.1 scale at the player, then at detonation both
  are removed with `destroyedPowerups = 2`, a 26-particle burst in each crystal's own colour + a
  small explosion sprite, with no score, no pickup chime/announcement and no weapon change;
  shader checks (`STAR_VS` /
  `GLOW_VS` imploder origin/mode/T + `uStarFade`, no star rotation/swirl, straight radial
  `rel = rel * (1.0 - pull)` suction, 2.6× burst, fade-out smoothstep,
  glow `vFade`), `scene.js` uniforms + shells + halo reset, `main.js` desktop/XR star field
  builders + fade-in wiring, `shipModelMatrix` imploder shrink, and the loading progress counts.
- **Mushroom weapon tests** (`tests/mushroom.test.mjs`) — 3-ammo red toadstool weapon definition
  (speed 7 m/s, gravity 2.2, radius 0.15 m, 4 s life, spin 8 rad/s, colonyCount 28, spreadTime 2.6 s,
  growTime 0.5 s), 156 weapons / 155 crystals, equal weights (1 each, sum 155), distinct toadstool-red
  crystal colour, `mushroom.wav` voice line + `AudioFx.mushroom()`; `buildMushroom()` mesh (unit
  normals, 0.82 height, 0.46 cap radius, stem/cap/gill parts) and `MUSHROOM_VS/FS` shader (red cap
  0.97/0.13/0.09, white spots 0.98/0.96/0.9, Voronoi spot pattern, cream stem, gill ridges);
  `ProjectileSystem` (7 m/s flight, gravity, spin, planet hit callback, harmless ship/floor/expiry
  splats); full game (fire consumes ammo, throw sound, hits planet fast, original mushroom appears
  immediately at impact normal θ = 0 with red + white spore bursts, colony grows monotonically and
  spreads outward — max/mean θ increase over time — all 34 mushrooms grow in covering front/back
  and every side with unit normals, planet takes 0 damage/score/debris/explosions, extra hits add
  colonies capped at 3 / 64 mushrooms, reset clears); surface-attachment + spin test
  (`mushroomOnPlanetMatrix` base point, local +Y outward axis and tangent basis match
  `SceneRenderer.planetModel` applied to the local object-space anchor for tilted/spinning planets
  plus glitch turns, dance rock, Spin extra spin + squash, frozen bob and `suckScale` shrink;
  advancing the planet's spin moves the base around the planet while the local-space offset stays
  constant and the outward axis turns with the surface; sprout growth goes 0 → full size;
  `plantMushroom` converts the world +Z hit normal through the inverse `planetOrientationMatrix`
  so the original mushroom lands on the impact side and rotates away as the planet spin advances);
  scene renders planet colonies + flying mushrooms via the mushroom shader (`mushroomOnPlanetMatrix`
  exported and composed from `planetOrientationMatrix` + planet translation/scale), main passes
  `mushrooms` in both views, shader-check compiles `mushroom-red-spots`, landing page + README
  mention the mushroom (object-space attachment + spin with the planet).
- **Lightning weapon tests** (`tests/lightning.test.mjs`) — 1-ammo chain-lightning weapon definition
  (fuse 5.0 s, extend 0.22 s, electric white-blue crystal distinct from every weapon, 156 weapons /
  155 crystals, equal weights 1 each sum 155, `lightning.wav` voice + `AudioFx.lightning()` /
  `lightningHit()`); `lightningBoltPoints` math (partial extension tip halfway, exact endpoints,
  jagged perpendicular offsets, reshaping over time, struck full-length, zero-length empty); full
  game chain test (aimed planet P0 hit first, bolt reaches after 0.22 s, 5 s fuse starts;
  nearest-neighbour chain P0→P1→P3→P2 verified with arc from/to refs; all bolts follow targets;
  planets stay alive full HP until 5 s after being struck; P0 explodes at +5.0 s with debris/score,
  chained planets explode in order, all 4 destroyed = 400 pts, bolts cleaned; electric bursts +
  crackles); initial spaceship target test (ship electrified, bolt endpoint tracks moving ship,
  ship arcs to nearest planet, chain continues, ship + 2 planets explode, +350 score/blocky ship
  debris); miss fizzles harmlessly + reset clears arcs; scene/shaders checks (LIGHTNING_VS/FS
  core/glow/flicker/sparks, lightningProg/buildLightning dynamic ribbon buffers, electrified target
  halos, both views receive `lightningArcs`, shader-check `lightning-bolt-ribbon`, landing + README
  mentions).
- **Fart weapon tests** (`tests/fart.test.mjs`) — harmless 13-ammo toxic-green crystal weapon
  definition (cloudCount 14, cloud life 1.5–2.4 s, cloudRise 0.16, equal weights 1 each sum 155,
  voice line `fart.wav` + `AudioFx.fart()`/`playSynthFart`, 5 distinct `FART_FILES`); all 5
  royalty-free WAVs verified (valid PCM/float RIFF WAV at 16/24/32-bit, mono/stereo, 8-96 kHz,
  0.15-5 s, audible peak > 0.05, not clipped, non-silent rms > 0.01, pairwise distinct waveforms;
  current files are 24-bit PCM, mono/stereo, 24/44.1/48 kHz, 0.65-1.88 s); `loadFarts` fetch/decode once + `fart()` random
  selection cycles through all 5 buffers with pitch jitter 0.90-1.12×, mute silences, synth
  fallback + retry when buffers missing; firing test (ammo decrements, `audio.fart()` called every
  press, 14 green particles spawned in front of the player within the aim cone, all green, vy > 0,
  negative gravity, soft translucent size/alpha, lifetime in range; `effects.update` rises and
  counts life down for fade-out and clouds vanish after maxLife; planet HP/score/debris/explosions
  untouched even after repeated farts and when aiming up; 13 farts revert to blaster); wiring
  checks (`fireFart`/`spawnFartCloud`, audio loader, generator script, voice, landing page + README).
- **Beer Bottle weapon tests** (`tests/beer.test.mjs`) — 3-ammo amber-glass weapon definition
  (speed 7 m/s, radius 0.16, gravity 6, spin 5.5, life 8 s; 156 weapons / 155 crystals, equal weights
  1 each sum 155, distinct amber-brown crystal, `beer.wav` voice + `AudioFx.beerThrow()` /
  `beerShatter()`); procedural 256×128 RGBA "Beer" label texture (cream paper, dark maroon border
  and bold 5×7 pixel-font Beer lettering, opaque, ample ink pixels + wide stroke span);
  `buildBeerBottle()` lathe mesh (unit normals, height 0.9, radius ~0.215, UVs 0..1) and
  `buildGlassShard()` (unit normals); `BOTTLE_VS/FS` label wrapping twice around the body and
  flips UV for left-to-right reading, amber glass, golden cap; `GLASS_VS/FS` glossy shards;
  `ProjectileSystem` bottle flight under gravity/tumble and planet/ship/floor shatter callbacks;
  full game planet hit (bottle consumed, 1 damage → HP 2, survives, 18 glass shards in amber +
  torn cream label colours with outward velocity/tumble, 38 golden liquid + 12 pale foam particles
  exploding outward, shards fall/bounce and expire, liquid expires; 0 score/debris for one bottle);
  floor hit (harmless, shards + liquid burst, shards bounce on the real floor, expire); spaceship
  hit (destroyed +150, blocky ship debris, shards + liquid burst); 3 throws revert to blaster;
  reset clears glass shards; scene/wiring checks (bottle + glass programs, VAOs, label texture,
  renderView draws both, main passes `beerBottles` + `glassShards` in both views, shader-check
  compiles `beer-bottle-label` + `glass-shards`, landing + README mentions).
- **Protein Bar weapon tests** (`tests/proteinbar.test.mjs`) — 1-ammo harmless chocolate-brown
  "weapon" definition (cooldown 1.6 s, bites 3, eatTime 1.55 s, blueHold 10 s, colour distinct from
  every other weapon; 156 weapons / 155 crystals, equal weights 1 each sum 155, uniform pick rate;
  `proteinbar.wav` voice line + `AudioFx.proteinChomp()`, order in `WEAPONS` /
  `cycleWeapon()`); timing helpers (bites 0→1→2→3 at 0.3 / 0.7 / 1.1 s, never more than 3;
  blue intensity 0 → smooth 0.7 s fade-in → exactly 1.0 through the 10 s hold → smooth 1.4 s
  fade-out → 0, total 12.1 s; `proteinBarKick` jolts per bite and decays); `buildProteinBar()`
  box mesh (36 verts = 6 faces × 2 tris, unit axis-aligned normals, bounds 1.0 × 0.28 × 0.42);
  `PROTEIN_VS/FS` (`uBites`, `BITES[3]` at left / middle / right of the top-front edge,
  progressive `discard`, pale core on inner walls / rims, chocolate coating) and
  `BLUEFILTER_VS/FS` (`gl_VertexID` fullscreen triangle, `uIntensity`, `uMaxAlpha`, premultiplied
  alpha); full game timeline test (fire consumes the single bar and reverts to blaster, no
  projectile/shot/score; wrapper rustle `proteinChomp(0)`; bar starts intact and visible; each bite
  arrives within 0.02 s of 0.3 / 0.7 / 1.1 s with the bar still visible and no blue; 18 crumb
  particles = 3 bites × 6 with chocolate + pale core colours; after 1.55 s the bar hides, the blue
  filter starts with `proteinChomp(4)` and reaches full strength for ~10 s before fading out and
  clearing `game.proteinBar` at ~13.65 s; audio call log `[0,1,2,3,4]`; 0 damage/score/kills;
  crumbs expire; second bar during blue restarts the sequence; reset clears it; a single huge time
  step completes cleanly); audio synthesis test (wrapper ticks ×3, each bite 3 noise bursts + 1 low
  thump, blue whoosh = sub sweep + noise sweep, mute silences, safe without a context); wiring
  checks (`fireProteinBar` / `spawnProteinCrumbs` / `updateProteinBar`, scene bar VAO + protein
  and filter programs + `firstPersonProteinBarMatrix` + `uBites` / `uIntensity` / `uMaxAlpha`
  uniforms + fullscreen filter triangle via `emptyVao`, main passes `proteinBar` in both views,
  shader-check compiles `protein-bar-bites` + `blue-screen-filter`, landing + README mentions).
- **Cupid weapon tests** (`tests/cupid.test.mjs`) — 1-ammo rose-pink Cupid definition (cooldown
  0.75 s, speed 14 m/s, radius 0.11, gravity 2.2, life 4 s, loveSpeed 0.2 m/s, colour distinct from
  every other weapon; 156 weapons / 155 crystals, equal weights 1 each sum 155, uniform pick rate;
  `cupid.wav` voice line + `AudioFx.cupid()` / `cupidLove()`, order before the boomerang/annihilator,
  `cycleWeapon()` reaches Cupid); helpers (`nearestPlanet` picks the closest other planet,
  ignores itself, returns null without a partner; `cupidLoveDistance` = radii + 0.012 m gap);
  `buildCupidArrow()` mesh (unit normals, tip at z=-0.46, nock at z=+0.345, wood shaft + steel
  broadhead + rose ribbon + gold socket + white/rose feather fletchings, colours 0..1);
  `ARROW_VS/FS` per-vertex colours + diffuse/specular/rose fresnel and `HEART_VS/FS` implicit
  heart-SDF with gradient anti-aliasing, highlight, glow and premultiplied alpha; `ProjectileSystem`
  arrow flight under gravity/roll, swept planet hit, harmless ship/floor/expiry splats and pool
  cap 8; full game test (fire spawns 1 arrow, consumes the single ammo and reverts to the blaster, plays bow twang; arrow hits the aimed
  planet A; A picks nearest neighbour B rather than farther C; 0 HP lost, 0 score/debris/explosions;
  at least 12 hearts pop over each of A and B plus impact puff, all rose/pink from
  `CUPID_HEART_COLORS` with valid sizes/lifetimes and upward velocity; A drifts straight toward B
  at <= 0.2 m/s averaging ~0.2 m/s, never faster, monotonically closer, B stays put, C untouched;
  after ~2.2 s A stops beside B with centre distance = radii + 0.012 m, surface gap ≈ 0.012 m and
  > 0 (almost touching, not overlapping); extra heart bursts on arrival; pair stays put; clearing
  hearts and running 1 s respawns hearts over BOTH planets and existing hearts rise; removing B
  clears `A.cupid` and all hearts expire after 3 s; reset clears hearts + arrows); single planet
  (lonely hearts, no pairing/love chord, hearts expire), spaceship (survives, 5-heart puff),
  floor (heart puff) and expiry (4 s fizzle + heart puff) all harmless; the single arrow reverts
  to the blaster (ammo 1 → blaster with infinite ammo); knocked planet's velocity is zeroed by love and it still ends almost touching; audio
  synthesis (bow = 2 oscillators + 1 noise, love = 5 notes × 2 partials, mute silent); wiring
  checks (`fireCupidArrow` / `cupidStrike` / `updateCupid` / `updateLoveHearts`, arrow VAO +
  `cupidArrowModelMatrix`, heart billboard VAO/VBO + `buildHeartQuads`, both views receive
  `cupidArrows` + `loveHearts`, shader-check `cupid-arrow` + `love-heart`, landing 156 weapons
  + Cupid/floating hearts, README + package test chain).
- **Boomerang weapon tests** (`tests/boomerang.test.mjs`) — 3-ammo turquoise painted-wood weapon
  definition (cooldown 0.8 s, range 2.4 m, flightTime 2.2 s, hop 0.06 m, radius 0.16 m,
  spinRate 16 rad/s, damage 1, colour distinct from every other weapon; 156 weapons / 155 crystals,
  equal weights 1 each sum 155, uniform pick rate; `boomerang.wav` voice line + `AudioFx.boomerang()`
  / `boomerangCatch()`, order after Cupid and before Flood, `cycleWeapon()` reaches it);
  path math (`boomerangOffset`: origin → quarter loop forward √2/2·range and +curve to the right →
  half loop range forward, 0 lateral, +hop → three-quarter loop −curve to the left → loops back to
  origin; clamped outside [0, 1]; `boomerangVelocityDir` unit tangents: forward-right at launch,
  sideways-left at the far turn, backward at the left extreme; `boomerangProgress` clamping);
  `buildBoomerang()` V-shaped 3D mesh (>1500 triangles, unit normals, UVs 0..1 covering both arms +
  elbow, symmetric wingspan ~1.14 m × depth ~0.59 m × thickness ~0.11 m) and `BOOMERANG_VS/FS`
  painted bands / dots / wood grain / glossy specular + fresnel; `ProjectileSystem` closed-loop
  flight (matches the analytic loop at ¼, ½, ¾ time, spin increases every frame, caught at the
  throw origin at 2.2 s), hits two planets on the outbound and return legs (each exactly once,
  impact tangents unit), ship hit, floor splat ends the flight without a catch, pool cap 8 +
  `clear()`; full game test (fire spawns one spinning boomerang in front of the player, 1 ammo,
  boomerang whirr plays; complete loop returns/caught after ~2.2 s with right + left + far-point
  extremes recorded; outbound planet P1 and return-leg planet P2 each take exactly 1 damage
  (3→2 HP, survive), planet outside the loop untouched; 0 score/debris/explosions; 2 hit ticks,
  1 catch chime, catch sparkle particles; second throw with a 1-HP planet destroys it for +100,
  Voronoi debris + explosion sound while the boomerang still returns; outbound spaceship hit
  destroys it (+150, blocky debris) and still catches; 3 throws revert to blaster; aiming down
  splats on the floor with a clatter and no catch, harmless; reset clears in-flight boomerangs);
  audio synthesis (whirr = 1 oscillator + 1 noise, catch = 2 oscillators, mute silent); wiring
  checks (`fireBoomerang` + hit/catch/splat callbacks, `spawnBoomerang` / `updateBoomerangs`,
  scene boomerang program/VAO/`boomerangModelMatrix` spin + bank, both views receive
  `boomerangs`, shader-check `boomerang-spin`, landing 156 weapons + painted wooden boomerang,
  README + package test chain).
- **Flood / Snow / Rain weather tests** (`tests/weather.test.mjs`) — definitions for all three
  harmless 1-ammo weather "weapons" (names, cooldowns 1.5/1.0/1.0 s, distinct deep-blue / frost-white
  / slate-blue crystal colours, 156 weapons / 155 crystals, equal weights 1 each sum 155, uniform pick
  rate, cycle order Boomerang → Flood → Snow → Rain → Kitty → Roodooken → Come Over Here → Wind → Rift → Spin → Dance → Ascension → Sakura → Disco → Glitch → Mister Freeze → Buzz Swarm → Roboto → Cube World → Abundance → Ooo the colors → Slow Motion → Annihilator → Charlie → Dumpling → Nuke, `flood.wav` / `snow.wav` /
  `rain.wav` voice lines + `AudioFx.flood()` / `snow()` / `rain()`); flood timing
  (`FLOOD_DEPTH = 1.35 m` = bottom half of a 2.7 m room, start below the floor -0.14 m, smoothstep rise
  over 2.6 s to peak depth, 8.0 s hold at exactly 1.35 m, 3.0 s smoothstep fall back below the floor,
  total 13.6 s, monotonic rise/hold/fall, alpha 0 → 1 by 0.6 s → 1 during hold → 0 at 13.6 s, phase
  rising/holding/subsiding/done); storm timing (Snow and Rain durations exactly 20 s, emission ends
  before 20 s, `stormIntensity` 0 → smooth 0.7 s fade-in → 1 through the middle → smooth 1.3 s
  fade-out → 0 at exactly 20 s); water mesh + shaders (`buildWaterSurface` = 97×105 vertices,
  96×104×6 indices, covers the room width/depth, flat source grid; `WATER_VS` three sine wave trains
  + derived wave normals + `uLevel`/`uTime`; `WATER_FS` floor clipping, sky fresnel, glossy
  specular + glints, crest foam, premultiplied alpha; `SNOW_VS/FS` six-armed snowflake;
  `RAIN_VS/FS` head-to-tail gradient); full Flood game test (fire reverts to blaster, surge sound,
  state starts at floorY + (-0.14), alpha 0, rising; mid-rise water between 0 and 1.35 m and fully
  faded in at 0.7 alpha; holding at exactly floorY + 1.35 m / 0.7 alpha; holds steady; subsides
  monotonically in level and alpha; `game.flood` becomes null after ~13.6 s; planet/ship untouched,
  0 damage/score/debris/explosions, 0 projectiles; negative XR floor -1.2 m peaks at 0.15 m; restart
  resets; reset clears); full Snow game test (prewarmed 52 flakes within room bounds, slow fall
  0.32–0.62 m/s, white/icy tints, sizes/lives; at 4 s 52 < flakes ≤ 460, intensity 1, flakes spread
  across the whole room width/depth and all heights, tracked flake falls slowly and drifts gently;
  at 19 s emission stopped and intensity fading; state clears at exactly ~20 s and stays null;
  harmless; restart/reset); full Rain game test (70 prewarmed drops with fast 7.2–10.6 m/s fall,
  streak length/width, >5× faster than snow; at 4 s drops ≤ 380, intensity 1, whole-room spread and
  all heights, tracked drop falls fast; at 19.4 s emission stopped + fading; clears at exactly
  ~20 s; harmless; Snow + Rain coexist; reset clears all); audio synthesis (flood = 1 sub
  oscillator + 1 noise, snow = 2 chimes + 1 whisper noise, rain = 2 noise layers, mute silent);
  wiring checks (`fireFlood` (also resets `fish: []`, `dolphins: []`, `fishAcc`, `dolphinAcc`, `spawnedFish`, `spawnedDolphins`; `updateFlood` calls `updateFloodFauna(f, dt)`) / `fireSnow` / `fireRain` / `spawnSnowflake` / `spawnRainDrop` /
  `updateWeather` / `updateFlood` / `updateSnow` / `updateRain`, water VAO +
  `buildWaterSurface` + snow/rain quad batches + `buildSnowQuads` / `buildRainQuads`, both
  views receive `flood` + `snow` + `rain`, shader-check `flood-water` + `snowflakes` +
  `rain-streaks`, landing 156 weapons + flood/snow/rain copy, README + package test chain).
- **Kitty weapon tests** (`tests/kitty.test.mjs`) — 1-ammo harmless bubblegum-pink 20-second makeover
  definition (cooldown 1.2 s, paletteSize 10, duration `KITTY_DURATION = 20.0`,
  `KITTY_TILE_REDUCTION = 3`, `KITTY_TILES_X = 4.0 / 3.0`, `KITTY_TILES_Y = 2.0 / 3.0` = exactly 3×
  less tiling than the original 4 × 2 grid, colour distinct from every other weapon; 156 weapons /
  155 crystals, equal weights 1 each sum 155, uniform pick rate; `kitty.wav` voice line +
  `AudioFx.kitty()`, cycle order Rain → Kitty → Roodooken → Come Over Here → Wind → Rift → Spin → Dance → Ascension → Sakura → Disco → Glitch → Mister Freeze → Buzz Swarm → Roboto → Cube World → Abundance → Ooo the colors → Slow Motion → Annihilator → Charlie → Dumpling → Nuke); palette test (10 vivid/pearl
  pairwise-distinct metallic colours in 0..1, wrapping `kittyColorIndex` for positive/overflow/
  negative indices, `kittyColorFor` and `createKittyStyle` return fresh copies that never corrupt
  the palette, first 5 planets get 5 different colours); shader checks (`KITTY_VS` attributes/
  uniforms/object-space varyings; `KITTY_FS` environment map sampling `uEnvMap` + `uColor` +
  metallic flakes + fresnel + hit flash/highlight + shimmer; cat-head tiling reduced 3× —
  `vec2 g = cuv * vec2(4.0 / 3.0, 2.0 / 3.0);` and the old `vec2(4.0, 2.0)` tiling is gone;
  SDF triangle ears + pink inner ears, round head, blush, big anime eyes with iris/pupil/two white
  sparkles, pink nose, "w" mouth arcs, whiskers, mirrored pairs, cat decals mixed over the metal);
  full game makeover test (firing Kitty with 3 planets including one ringed returns
  `{ planets: 3 }`, consumes the single ammo → blaster, plays the mew/chimes, spawns no
  projectiles, sets `kittyActive`, `game.kitty = { age: 0, duration: 20 }` and `kittyNextColor = 3`;
  planets 1–3 get colour indices 0/1/2 with matching copied palette colours and finite seeds, all
  three colours different; planet positions/types/palettes/HP/ring flag untouched; harmless 0
  score/destroyed/debris/explosions/hits, ship intact; firing again hands out indices 3/4/5 still
  all different; styles persist through updates; destroying a kitty planet still gives normal
  +100/debris while other planets keep their styles); spawned-after-Kitty test (firing with no
  planets activates kitty mode + timer; the next 3 planets spawned by `spawnPlanet` automatically
  get colour indices 0/1/2; reset turns kitty mode + timer off and resets the palette so new
  planets spawn with `kitty: null` and the next makeover restarts at index 0; 5 planets in play
  get indices 0–4, 6th wraps); 20-second duration test (timer starts age 0 / duration 20, effect
  still active at 10 s and just before 20 s, a planet spawned mid-makeover becomes a kitty planet;
  crossing 20 s clears `game.kitty`, `kittyActive`, every planet's `kitty` style and resets
  `kittyNextColor` to 0; planets survive harmless at full HP with 0 score/destroyed/debris/
  explosions; planets spawned after 20 s are normal; firing again starts a fresh 20 s timer at
  age 0 and palette colour 0; re-firing after 10 s restarts the timer to age 0 with fresh colours
  and ends 20 s after the restart; reset clears an active timer immediately); long-run test
  (normal blaster shot still damages a kitty planet 3→2 HP with kitty style surviving, hit tick
  plays, no weather side effects, killing it gives +100/debris and leaves other kitty planets
  intact); audio synthesis (kitty = 2 mew oscillators + 3 sparkle chimes, no noise, mute silent);
  wiring checks (scene `kitty-planet` program, normal draw skip for `planet.kitty`, dedicated
  kitty pass with `uEnvMap` bound to `envTex`, `uColor`/`uKittySeed`/`uHit`/`uHighlight`, sphere
  VAO + `planetModel`; game `fireKitty` / `updateKitty` / `createKittyStyle` / `kittyActive` /
  `game.kitty` timer / `spawnPlanet` styling / 20 s cleanup + reset; kitty constants; audio voice +
  synth; shader-check `kitty-planet`; landing 156 weapons + 20-second Kitty makeover copy; README
  + package test chain).
- **Roodooken weapon tests** (`tests/roodooken.test.mjs`) — 3-ammo electric-blue fireball definition
  (cooldown 0.7 s, speed 8.5 m/s, radius 0.18 m, life 3 s, spinRate 5 rad/s, pushDistance 0.5 m,
  damage 1, hitsToExplode 3, colour distinct from every other weapon; 156 weapons / 155 crystals,
  equal weights 1 each sum 155, uniform pick rate; `roodooken.wav` voice line +
  `AudioFx.roodooken()` / `roodookenHit()`, order after Kitty and before Come Over Here,
  cycleWeapon reaches Roodooken); constants (`ROODOUKEN_CORE_RADIUS = 0.10 m` = 20 cm ball,
  `ROODOUKEN_AURA_RADIUS = 0.21 m` > core radius, electric-blue aura colour, push time 0.28 s,
  `ROODOUKEN_DAMAGE = 1`, `ROODOUKEN_HITS_TO_EXPLODE = 3` = `PLANET_HP` = 3-ammo crystal) and
  `roodookenPushEase` (0→1 monotonic cubic ease-out, fast initial shove, 100 slices sum to exactly
  50 cm); shader checks (`ROODOUKEN_VS` attributes/uniforms/varyings; `ROODOUKEN_FS` `uCore > 0.5`
  opaque white core ball, else transparent electric-blue animated sphere: `fbm` noise flow + arcs
  + rising streaks driven by `uTime`, cyan-white palette, fresnel rim, pulsing premultiplied
  alpha); `ProjectileSystem` (straight 8.5 m/s flight with zero gravity, spin, origin stored,
  swept planet hit callback + consumed, ship/floor splat, expiry, pool cap 8, `clear()`); full game
  50 cm + 3-hit explosion test (fire costs 1 of 3 ammo, plays launch sound, spawns fireball with
  player origin; flight sheds electric-blue + white spark trail particles; on first hit the
  fireball is consumed, planet drops to 2 HP with `hitFlash`, `audio.roodookenHit()` +
  `audio.hit()` play, one 0.5 m push is queued along -Z away from the player; the shove animates
  monotonically with snappy ease-out first step ~4 cm, largest step first, taking ~0.28 s (34
  frames) and moving the planet from z=-1.9 to exactly z=-2.4 (50 cm); non-lethal: 0
  score/debris/explosions, ship untouched; second throw pushes another 50 cm to z=-2.9 and drops
  the planet to 1 HP; third throw consumes the last fireball, reverts to blaster and the third hit
  explodes the planet — HP ≤ 0, removed from play, +100 score, destroyed 1, Voronoi debris,
  explosion + `audio.explode()`, impact sound on every hit, no generic tick on the lethal hit, no
  shove queued on the lethal hit; stacked two fireballs push 100 cm total to z=-3.0 and deal 2
  damage leaving 1 HP, then the third fireball from the same crystal finishes it off; reset clears
  in-flight fireballs); off-axis hit test (pushed radially along player → planet direction by
  exactly 50 cm, distance from player +50 cm, also deals 1 damage leaving 2 HP and the planet
  alive, no score/explosion); spaceship / floor / expiry harmless splash ticks + particles (no
  push sound, no damage/debris/score, ship survives); audio synthesis (launch = 2 oscillators + 1
  noise, hit = 1 oscillator + 1 noise, mute silent); wiring checks (scene `roodooken` program,
  sphere VAO, `uCore` 1.0/0.0 passes, core scale 0.10 m + pulsing aura scale 0.21 m, both views
  receive `roodookens`, game `fireRoodooken` / `pushPlanetFromPlayer` / `updateRoodookenPushes` /
  `emitRoodookenTrails` + callbacks + `roodookenPushes` on planets + `damagePlanet(...,
  ROODOUKEN_DAMAGE, ...)` with push only on non-lethal hits and explosion on the lethal third hit,
  weapon definition damage + hitsToExplode, projectiles `spawnRoodooken` / `updateRoodookens`,
  audio voice + synths, shader-check `roodooken-fireball`, landing 156 weapons + knock-back / 3-hit
  explosion copy (no `cm` measurements on the landing page), README + package test chain).
- **Come Over Here weapon tests** (`tests/comeoverhere.test.mjs`) — 3-ammo Scorpion-yellow
  spear-chain definition (cooldown 1.5 s, speed 16 m/s, maxRange 4.2 m, radius 0.16 m, pullTime
  0.7 s, colour distinct from every other weapon; 156 weapons / 155 crystals, equal weights 1 each
  sum 155, uniform pick rate; `comeoverhere.wav` voice line + `AudioFx.comeoverhere()` /
  `comeoverhereGrab()`, order Roodooken → Come Over Here → Wind → Rift → Spin → Dance → Ascension → Sakura → Disco → Glitch → Mister Freeze → Buzz Swarm → Roboto → Cube World → Abundance → Ooo the colors → Slow Motion → Annihilator → Charlie → Dumpling → Nuke); pull helper
  (`comeOverHerePullEase` smooth cubic ease-in-out 0→1) and meshes (`buildChainLink()` oval-torus
  link >500 triangles with unit normals, outer length ~0.11 m × height ~0.07 m × tube ~0.018 m;
  `buildSpearHead()` unit normals, tip at z=-0.22, ±0.088 barbs, socket collar to z=+0.078);
  `ProjectileSystem` state machine (miss extends to exactly 4.2 m then retracts at 22 m/s and
  calls `onComeOverHereMiss` once; planet grab saves hit point, switches to `pulling`, reels it
  monotonically to the capture point 0.55 m ahead of the anchor over ~0.7 s, then
  `onComeOverHereImpact` fires and the chain is removed; spaceship grab/pull/impact; target
  destroyed mid-pull aborts with no impact; pool cap 4 + `clear()`); full game planet test
  (fire consumes 1 of 3 ammo and leaves Come Over Here active with 2 shots, chain rattle launch sound, chain anchor 22 cm ahead
  of the player, extending phase, grabs the aimed planet in ~0.11 s, chain clank + burst
  particles, grab clears pre-existing Cupid love, Roodooken pushes and knockback velocity; the
  planet slides smoothly toward the player (monotonic, >20 frames, max step < 0.12 m, ~0.7 s)
  with the spear tip pinned to the surface facing the player; at the capture point the planet
  explodes: +100, `destroyed = 1`, Voronoi debris, fireball spawned at the reeled-in position,
  explosion sound, no miss tick; the other planet is untouched; reset clears in-flight chains;
  separate 3-shot check: ammo 3 → 2 → 1 → third shot reverts to blaster with infinite ammo and
  three spear-chains in flight); spaceship test (grabbed with chain clank, reeled monotonically to the capture point, destroyed
  for +150 with blocky debris + explosion sound) and miss test (extends 4.2 m, retracts, one
  metallic tick, off-line planet untouched, 0 score/debris/explosions); audio synthesis (launch
  = 2 oscillators + 1 noise, grab = 2 oscillators + 1 noise, mute silent); wiring checks (scene
  chain-link + spear-head VAOs drawn with env-mapped metallic `powerupProg` in steel colours,
  alternating 90° link roll along the chain, both views receive `comeOverHereSpears`, game
  `fireComeOverHere` + grab/impact/miss callbacks + love/push override + destroyPlanet/
  destroyShip calls, projectiles `spawnComeOverHereSpear` / `updateComeOverHere`, audio voice +
  synths, landing 156 weapons + Come Over Here copy, README + package test chain).
- **Wind weapon tests** (`tests/wind.test.mjs`) — 1-ammo autumn-leaf orange weather definition
  (cooldown 1.0 s, duration 20 s, leavesMax 460; 156 weapons / 155 crystals, equal weights 1 each
  sum 155, uniform pick rate; `wind.wav` voice line + `AudioFx.wind()`, order Come Over Here →
  Wind → Rift → Spin → Dance → Ascension → Sakura → Disco → Glitch → Mister Freeze → Buzz Swarm → Roboto → Cube World → Abundance → Ooo the colors → Slow Motion → Annihilator → Charlie → Dumpling → Nuke; `WIND_LEAF_COLORS` six distinct warm autumn colours red > green > blue,
  slow fall/wind constants); helpers (`windDirectionForAngle` unit horizontal vector at
  0/π/2/π and sampled angles; `windIntensityAt` 0 → fade-in 0.8 s → 1 → fade-out 1.4 s → 0 at
  exactly 20 s; `LEAF_VS/FS` five-lobed maple leaf SDF, stem, radial veins, premultiplied
  alpha); full game Wind test (fire consumes ammo, plays wind sound, picks an angle in 0..2π
  with unit `(dx, dz)` direction reported in the result, starts with 56 prewarmed autumn leaves
  across the room with valid colours/slow fall/follow/sway/size/life; at 4 s intensity is 1,
  leaves > 56 and ≤ 460, cover the whole room width/depth and all heights, all colours valid;
  over an 8-frame sample every tracked leaf is pushed along the fixed wind direction (min
  along-wind speed > 0.2 m/s, max below the slow wind cap, mean 0.28–0.57 m/s), cross-wind
  flutter stays small, all keep falling slowly and most rotate; over 1 s the mean drift is
  ~0.3–0.55 m exactly along the wind with ~0 net cross-wind drift; wind `dx`/`dz`/`angle`
  remain strictly identical the whole time; at 19 s emission has stopped, no new leaves appear
  and intensity fades; `game.wind` clears at ~20 s and stays null; harmless — planet/ship
  intact, 0 damage/score/debris/explosions/hits; restart resets age/leaves; reset clears wind);
  random-direction test (16 seeds give ≥8 distinct wind angles spreading around ≥3 quadrants,
  each direction stays fixed through 3 s of updates); audio synthesis (wind = 1 whistling
  oscillator + 2 noise layers, mute silent); wiring checks (scene `autumn-leaf` program +
  `leafBatch` + `buildLeafQuads(wind, viewMatrix)`, both views receive `wind`, game
  `fireWind` / `updateWind` / `spawnWindLeaf` + fixed `w.dx`/`w.dz` + reset, audio voice + synth,
  shader-check `autumn-leaf`, landing 156 weapons + Wind copy, README + package test chain).
- **Rift weapon tests** (`tests/rift.test.mjs`) — 3-ammo deep rift-violet Rift definition (cooldown
  1.6 s, speed 20 m/s, radius 0.14 m, range 3.6 m, tear duration 3.15 s = open 0.35 s + hold 2.2 s +
  close 0.6 s, suck time 0.95 s, `RIFT_SIZE = 1.24` = twice the original 0.62 tear billboard size,
  colour distinct from every other weapon; 156 weapons / 155 crystals,
  equal weights 1 each sum 155, uniform pick rate ~1/155; `rift.wav` voice line + `AudioFx.rift()` /
  `riftSwallow()`, order Wind → Rift → Spin → Dance → Ascension → Sakura → Disco → Glitch → Mister Freeze → Buzz Swarm → Roboto → Cube World → Abundance → Ooo the colors → Slow Motion → Annihilator → Charlie → Dumpling → Nuke); timing helpers (`riftOpenAmount` ease-out rip
  open → hold 1 → smooth seal → 0, `riftSuckEase`, `riftSuckScale` 1 → 0); `RIFT_VS/FS` shader
  checks (noise/fbm, jagged hourglass tear boundary, pitch-black void + purple wisps + star glints,
  violet/magenta/hot rim palette, halo/rim/arc crackles, side crack, `uOpen` scaling, premultiplied
  alpha); ProjectileSystem rift-bolt tests (straight flight, planet and ship hits, max-range miss,
  floor tear, skipping targets already being swallowed, pool cap 4, reset clear); full-game planet
  test (fire consumes 1 of 3 ammo + sound and leaves Rift active with 2 shots, bolt spawns 34 cm ahead, tear opens in front of the planet with
  the target's Cupid/pushes/velocities cleared, planet pulled monotonically into the tear while
  `suckScale` animates 1 → 0.5 at half-way → 0 over ~0.95 s, untargetable/undamageable mid-suck,
  deleted with NO debris/fireball/explosion sound/hits, +100 score, `riftSwallow` once, tear stays
  open, seals at 3.15 s and never swallows anything else, unrelated planet/ship untouched, reset
  clears the tear; separate 3-shot check: ammo 3 → 2 → 1 → third shot reverts to blaster with
  infinite ammo); full-game ship test (ship pulled in + `shipModelMatrix` shrinks by `riftScale`,
  deleted with no blocky debris/explosion, +150, tear seals; miss opens a harmless tear at max range
  that lasts ~3.15 s; floor tear; reset mid-suck); edge-case test (target vanishing mid-suck leaves
  the tear open with no score; a new rift releases the old half-sucked target with size restored so
  only the new target is swallowed); audio synthesis test (2 warp oscillators + 1 noise whoosh,
  swallow 1 sub oscillator + 1 noise, mute silent); wiring (scene rift program/quad/uniforms,
  `suckScale` + `riftScale`, both views receive `rift`/`riftBolts`, game methods/callbacks/
  `removePlanet` without `destroyPlanet`, projectiles, audio, shader-check `rift-tear`, landing
  156 weapons + Rift copy, README + package test chain).
- **Spin weapon tests** (`tests/spin.test.mjs`) — 3-ammo mint-jade Spin definition (cooldown 1.4 s,
  speed 14 m/s, radius 0.18 m, range 3.8 m, flattenTime 1.6 s, startRate 4 rad/s, maxRate 64 rad/s,
  diskScale 0.04, colour distinct from every other weapon; 156 weapons / 155 crystals, equal weights 1
  each sum 155, uniform pick rate ~1/155; `spin.wav` voice line + `AudioFx.spin()` / `spinPop()`,
  order Rift → Spin → Dance → Ascension → Sakura → Disco → Glitch → Mister Freeze → Buzz Swarm → Roboto → Cube World → Abundance → Ooo the colors → Slow Motion → Annihilator → Charlie → Dumpling → Nuke); timing helpers (`spinRateAt` linear 4 → 64 rad/s, `spinAngleAt`
  analytic integral 54.4 rad total with growing per-step deltas, `spinFlattenEase` ease-in
  quadratic, `spinSquashAt` 1 → 0.76 at half-way → 0.04 exact disc scale, `spinAuraAlpha` fade in
  8% / out 15%); `SPIN_VS/FS` shader checks (squashable billboard, `atan` polar vortex, rotating
  spiral-arm harmonics, speed streaks, hot core + ring + glow, `uColor` tint, premultiplied alpha);
  ProjectileSystem spin-bolt tests (14 m/s straight flight, 26 rad/s billboard spin, planet and ship
  hits, skipping already-`spinActive` or `riftSucking` planets/ships, max-range and floor fizzles
  with no callback, pool cap 6, `clear()`); full-game planet test (fire consumes 1 of 3 ammo, plays
  spin sound and leaves Spin active with 2 bolts; bolt spawns 34 cm ahead, hit starts `game.spin`
  with the target's Cupid/pushes/velocities cleared,
  every frame speed rises and per-frame rotation grows, `spinAngle` integrates speed, `spinSquash`
  falls monotonically following `spinSquashAt` to the 0.04 disc, mid sample ~34 rad/s and ~0.76
  thickness, late sample ≤ 0.25, untargetable/undamageable/unignitable mid-spin, pop after ~1.6 s:
  mint burst + target-colour burst ≥ 44 particles, pop sound once, deleted with NO debris/fireball/
  explosion sound/hits, +100 score, unrelated planet/ship untouched, nothing further happens, reset
  clears the spin; separate 3-shot check: ammo 3 → 2 → 1 → third shot reverts to blaster with
  infinite ammo and three vortex bolts in flight); full-game ship test (ship held in place, `shipModelMatrix` right/back basis
  rotated around up by `spinAngle`, up basis scaled by `spinSquash`, orthogonal basis, horizontal
  size unchanged, vertical size scaled, popped with no blocky debris/explosion, +150; miss fizzles
  at 3.8 m with no spin/pop; floor shot fizzles; reset mid-spin clears without a pop); edge-case test
  (target removed mid-spin → effect dropped quietly with no pop/score; a second Spin releases the
  old target with `spinSquash` 1 and `spinAngle` 0 restored so only the new target pops); audio
  synthesis test (spin = 1 sawtooth osc + 1 noise whoosh, spinPop = 1 sine osc + 1 noise click, mute
  silent); wiring (scene spin program / shared billboard quad / uniforms / `planetModel` world-Y
  squash + spin, `shipModelMatrix` rotation + squash, `m4scale(sx, sy, sz)`, both views receive
  `spin`/`spinBolts`, game methods/callbacks/`removePlanet` without `destroyPlanet`/`destroyShip`,
  projectiles, audio, shader-check `spin-vortex`, landing 156 weapons + Spin copy, README + package
  test chain).
- **Dance weapon tests** (`tests/dance.test.mjs`) — 1-ammo club-magenta Dance definition (cooldown
  1.5 s, duration 8 s, bpm 174, colour distinct from every other weapon; 156 weapons / 155 crystals,
  equal weights 1 each sum 155, uniform pick rate ~1/155; `dance.wav` voice line + `AudioFx.dance()`,
  order Spin → Dance → Ascension → Sakura → Disco → Glitch → Mister Freeze → Buzz Swarm → Roboto → Cube World → Abundance → Ooo the colors → Slow Motion → Annihilator → Charlie → Dumpling → Nuke); timing helpers (`danceIntensityAt` fade-in 0.6 s /
  hold / fade-out 1.2 s, `danceBeatPhase` 0..1 at 174 BPM = 60/174 s per beat, 23.2 beats in 8 s,
  `danceHop` parabolic 4p(1−p) 0→1→0, `danceHopOffset` 0.16 m × amplitude × intensity,
  `danceRollAngle` sin(2π·phase) leaning both ways); full-game dance test (fire consumes ammo,
  plays `audio.dance()`, creates `game.dance` with age 0 / duration 8 / bpm 174 / beat 60/174 /
  hopHeight 0.16, magenta burst, single shot reverts to blaster; frame-by-frame: intensity follows
  `danceIntensityAt`, every planet's `danceY` and `danceRoll` follow the formulas, all planets hop
  in perfect sync (normalised ratio equal to 1e-9), hops reach > 0.12 m but never exceed
  0.16 m × max amp, planets land back at rest, hop peaks occur one beat apart (174 BPM), rocks both
  ways; world position/hp untouched, no score/damage/debris/explosions, ships have no dance
  offsets; a planet added mid-dance joins on the next update; routine ends at 8 s with all offsets
  zeroed and stays settled); restart test (firing again resets age/intensity to the fade-in;
  reset clears the party and offsets; empty dance still plays the melody and ends at 8 s); audio
  synthesis test (115 oscillators + 67 noise voices scheduled across the full 8 s, sine kick
  150 → 42 Hz, triangle snare, saw/square bass lines at 73.42 Hz, square lead at 293.66 Hz, all
  four oscillator types, works without a noise buffer, mute silent, errors swallowed); wiring
  (`planetModel` `danceY`/`danceRoll`, renderView accepts `dance`, both views receive it, game
  methods + planet fields, audio + voice, landing 156 weapons + Dance copy, README + package test
  chain).
- **Ascension weapon tests** (`tests/ascension.test.mjs`) — 1-ammo heavenly lavender-white
  Ascension definition (cooldown 2.0 s, ceilingHeight 3.0, exitMargin 0.45, hoverTime 0.9,
  riseTime 2.4, duration 3.3, colour distinct from every other weapon; 156 weapons / 155 crystals,
  equal weights 1 each sum 155, uniform pick rate ~1/155; `ascension.wav` voice line +
  `AudioFx.ascension()` / `ascensionGone()`, order Dance → Ascension → Sakura → Disco → Glitch → Mister Freeze → Buzz Swarm → Roboto → Cube World → Abundance → Ooo the colors → Slow Motion → Annihilator → Charlie → Dumpling → Nuke); timing helpers
  (`ascensionBeamAlpha` fade-in 0.35 s / hold / fade-out 0.5 s, `ascensionProgress` 0 during hover
  then linear, `ascensionRiseEase` smoothstep with gentle lift-off + settle, `ascensionPlanetY`
  constant during hover → passes the ceiling → exactly exitY at 3.3 s, monotonic); `ASCENSION_VS/FS`
  shader checks (pos3 + uv2 + color4 ribbon, `uViewProj`, `uTime`, `uSeed`, `hash21`, core
  exp(−x²·34) + glow exp(−x²·4.5), drifting streak, `along` top fade, landing flare, soft round
  dust motes, premultiplied alpha); full-game rapture test (fire consumes ammo + plays shimmer,
  creates `game.ascension` with age 0 / duration 3.3 / hover 0.9 / rise 2.4 / ceilingY 3.0 /
  exitY 3.45 / targets = all planets / total 2, clears velocities/Cupid/Roodooken pushes/burn
  timers, sets `ascending`, `spawnPause = 3.3`, pale burst per planet; frame-by-frame: beamAlpha
  follows the helper, planets hover at their start spot during the first 0.9 s and are
  untargetable/undamageable/unignitable, then rise monotonically following `ascensionPlanetY`
  without drifting sideways, half-way at half of the rise, higher planet crosses the ceiling
  first, still targeted/in play until the end; rapture finishes after ~3.3 s / 396 frames: both
  planets removed at exitY 3.45 (> 3.0 ceiling), `ascended` true + `ascending` false, +200 score,
  destroyed 2, respawn queue filled to maxPlanets, `ascensionGone` twice, NO debris/fireball/
  explosion sound/hits, ≥ 48 light-burst particles only, ship untouched with no ascending flags;
  spawns disabled → no respawn; then with spawning enabled the pause counts down and new planets
  spawn after > 3 s); floor-relative test (ctx floorY 0.5 → ceiling 3.5, exit 3.95, planet crosses
  the raised ceiling and vanishes at 3.95; no-planets fire still plays the shimmer, creates an
  empty state that clears on the first update with no chime/spawn pause); edge-case test (a second
  Ascension releases old targets and lifts from their current height; a target removed mid-rise is
  dropped quietly and only the remaining planet chimes; Spin and Rift bolts skip ascending
  planets); audio synthesis test (5 sine/triangle chord voices A3 C#4 E4 A4 C#5 each gliding to
  1.5× + 1 noise sweep, `ascensionGone` = 2 sine notes 1318.5 Hz → 1760 Hz, works without noise
  buffer, mute silent, errors swallowed); wiring (scene `ascension-beam` program +
  `MAX_ASCENSION_BEAMS` batch + `buildAscensionQuads` + beam uniforms, renderView accepts
  `ascension`, both views receive `ascension` + `dance`, game methods + guards +
  `removePlanet` without `destroyPlanet`/`destroyShip`, projectiles skip `p.ascending`, audio +
  voice, shader-check `ascension-beam`, landing 156 weapons + Ascension copy, README + package test
  chain).
- **Sakura weapon tests** (`tests/sakura.test.mjs`) — 1-ammo cherry-blossom-pink Sakura definition
  (cooldown 2.0 s, duration 20 s, height 2.3 m, petalRate 16, colour distinct from every other
  weapon; 156 weapons / 155 crystals, equal weights 1 each sum 155, uniform pick rate ~1/155;
  `sakura.wav` voice line + `AudioFx.sakura()`, order Ascension → Sakura → Disco → Glitch → Mister Freeze → Buzz Swarm → Roboto → Cube World → Abundance → Ooo the colors → Slow Motion → Annihilator → Charlie → Dumpling → Nuke); helper
  tests (`sakuraGrowAt` ease-out-back pop with overshoot then exactly 1, `sakuraAlphaAt` fade-in
  0.25 s / hold / fade-out 2 s, `sakuraTreeSpot` 2.3 m ahead on the real floor, +X/−X aim, straight
  up/down falls back to −Z, diagonal normalised, clamped to the room bounds, `sakuraModelMatrix`
  T·Ry·S(grow)); procedural tree mesh test (`buildSakuraTree` = 27,432 vertices / 9,144 triangles —
  double the original 13,608 vertices / 4,536 triangles — with finer 18×11 blobs, extra detail
  clusters and secondary twigs; unit normals, colours 0..1, blossom flags 0/1 with both more
  detailed bark (1,944 > 1,800) and a pink-dominant crown (25,488 > 24,000, ≥ ±1.0 m wide, top
  ~2.5 m, hangs to ~1.0 m, < 2.7 m so it fits a 3 m room), deterministic); shader checks
  (`SAKURA_VS/FS` attributes + breeze sway + wrapped blossom lighting + flecks + bark streaks +
  alpha, `SAKURA_PETAL_VS/FS` teardrop profile + tip notch + crease/veins + premultiplied alpha);
  full-game bloom test (fire consumes ammo + plays `audio.sakura()`, tree at (0, floorY, −1.9),
  duration 20 / grow 0 / alpha 0, yaw + seed, 44 prewarmed pink petals inside the crown with slow
  fall speeds 0.12–0.30 m/s and 9–14 s life, burst particles, single shot reverts to blaster;
  frame-by-frame: grow/alpha follow their helpers, ease-out-back peak between 1 and 1.15, new
  petals shed at ~16/s, petal count always ≤ 220, tracked petal falls exactly at its constant slow
  speed with sideways sway, petals stay above the floor, half faded at 19 s, gone at 20 s; harmless
  — planets untouched, 0 score/damage/debris/explosions); floor + aim + restart test (raised floor
  0.6 → tree roots at 0.6, +X aim clamped to x = 2.3, petals settle on the raised floor and fade,
  a petal dropped just above the floor is removed on reaching it, firing again replaces the tree
  with a fresh prewarm, reset clears it, empty room works); audio synthesis test (14 oscillators =
  7 pentatonic notes × triangle + octave sine, 1 breeze noise swell, start times spread over ~1.1 s,
  works without noise buffer, mute silent, errors swallowed); wiring (scene mesh + petal batch +
  programs + uniforms, renderView accepts `sakura`, both views receive it, game methods + weapon +
  powerup entry, geometry builder, audio + voice, shader-check `sakura-tree` + `sakura-petal`,
  landing 156 weapons + Sakura copy, README + package test chain).
- **Disco weapon tests** (`tests/disco.test.mjs`) — 1-ammo mirror-ball-silver Disco definition
  (only 1 ammo, cooldown 2.0 s, bpm 120, loopSeconds 8, duration `DISCO_DURATION = 20.0`, fadeOut
  `DISCO_FADE_OUT = 1.0`, beams 6; colour distinct from every other weapon; 156 weapons / 42
  crystals, equal weights 1 each sum 155, uniform pick rate ~1/155; `disco.wav` voice line +
  `AudioFx.disco()`, order Sakura → Disco → Glitch → Mister Freeze → Buzz Swarm → Roboto → Cube
  World → Abundance → Ooo the colors → Slow Motion → Annihilator → Charlie → Dumpling → Nuke); helper tests (`discoIntensityAt` 0 → 1 over
  0.8 s, holds through 19 s, monotonic fade-out over the final second (0.5 at 19.5 s) and 0 at 20 s
  and after; `createDiscoStyle` seed + tint copy / silver fallback; `buildDiscoBeams`: six cones
  with unit downward axes tilted by `atan(DISCO_BEAM_TILT)`, apexes 3.05 m above the floor on the
  ring, bases landing just above the floor, six distinct saturated colours, apexes circling + lean
  axes swinging over time, floorY-relative; `discoBeamMatrix`: apex translation, local (0,−1,0) →
  apex + axis × length, radius-long perpendicular X/Z basis, straight-down beam fallback;
  `buildLightCone`: 90 vertices, apex at origin, base ring y = −1 radius 1, unit outward normals);
  shader checks (`DISCO_VS/FS`: 11 × 20 staggered tile grid, seam/bevel, per-tile hash + tile centre
  direction + random facet tilt, `reflect(-V, tileW)`, exactly two `textureLod(uEnvMap …)` samples
  and no other texture fetch — fake env-map reflections only, rainbow glints, twinkle/flare, bevel +
  fresnel rim, grout mix, hit flash + highlight; `DISCO_BEAM_VS/FS`: facing/core volumetric shaft,
  source/landing/streak, premultiplied output); full-game 20 s makeover test (fire consumes the
  single ammo + plays `audio.disco(20)` and reverts to the blaster, applies `planet.disco` styles
  with each planet's primary palette tint, creates `game.disco` with age 0 / duration 20 /
  intensity 0 / nextMusicAt 8 / loops 0 / six beams, silver burst; frame-by-frame through the first
  loop: intensity follows the helper, beams match `buildDiscoBeams(age, 0, seed)` exactly, point
  down, keep their colours, apexes sweep > 3 m per loop and lean axes swing; planets untouched
  (position, HP, 0 score/damage/debris/explosions); groove re-triggered at 8 s (12 s requested) and
  16 s (final 4 s requested) (`loops` 1 → 2); a planet spawned mid-disco becomes a mirror ball with
  its own seed/tint; then through the fade-out: lights fall below full strength over the final
  second and at 20 s `game.disco` / `discoActive` clear, `A.disco` / `B.disco` / the spawn become
  null, no fourth groove call fires, and a planet spawned afterwards is normal; reset still clears an
  active party immediately); restart + coexistence test (cones on a raised floor 0.5 → apex y 3.55;
  firing again restarts the full 20 s age/intensity/loop with fresh styles; Kitty + Disco both set
  on a planet and the scene gives Disco precedence (`asDisco` / `asKitty`); when the restarted Disco
  ends at 20 s the planet keeps its Kitty makeover; empty-room fire still plays the groove + six
  cones and a planet spawned afterwards becomes a disco ball until the 20 s party ends); audio
  synthesis test (exactly 200 oscillator voices + 56 noise voices for the full 8 s loop, all four
  oscillator types, 16 sine kicks landing every 0.5 s (150 → 48 Hz), octave bass roots/octaves, 12
  stabs with C4, triangle lead A5 880 Hz, last sixteenth at step 63 → schedules the full 8 s loop;
  `fx.disco(4)` truncated final pass schedules 100 oscillator + 28 noise voices all starting inside
  the 4 s window, `fx.disco(0)` schedules nothing; works without noise buffer, mute silent, errors
  swallowed); wiring (scene programs + light-cone mesh + disco planet pass binding `envTex` with
  `uEnvMap` and no framebuffer/texture creation + beam pass with `discoBeamMatrix`/uniforms/
  drawArrays, renderView accepts `disco`, both views receive it, game fire dispatch/methods/fields/
  planet field, 20 s lifetime + makeover cleanup + remaining-duration music triggers, geometry
  `buildLightCone`, audio duration-limited synth + voice, shader-check `disco-planet` +
  `disco-beam`, landing 156 weapons + 20-second Disco copy, README + package test chain).
- **Triple Missile weapon tests** (`tests/triplemissile.test.mjs`) — 3-ammo rocket-coral Triple
  Missile definition (cooldown 0.7 s, missiles 3, spacing 0.15, turnAngle, colour distinct from
  every other weapon; right after Homing Missiles in `WEAPONS`; 156 weapons / 155 crystals, equal
  weights 1 each sum 155, uniform pick rate; `triplemissile.wav` voice line + reused
  `AudioFx.missile()`, cycle homing → triplemissile → flamethrower); circle-formation test (one
  trigger pull spawns 3 missiles; each at `TRIPLE_MISSILE_RADIUS = 0.15/√3` from the muzzle centre
  with its offset perpendicular to the aim, pairwise distances exactly 15 cm for straight and
  diagonal aim, one at +right / upper-left / lower-right for a forward shot; identical homing
  launch properties + orbit state, same picked target, 6 launch smoke puffs, one launch sound);
  homing-behaviour test (missiles steer/spiral in, destroy the target (+100, debris, explosion),
  ammo 3 → 2 → 1 → blaster after 3 volleys, one launch sound per volley; untargeted volley of 3
  expires cleanly after 6 s); wiring (dispatch, `fireTripleMissile` uses `pickHomingTarget` +
  `spawnMissile`, constants, powerup entry, `spawnMissile` returns the missile, voice mapping,
  landing 156 weapons + Triple Missile copy, README + package test chain).
- **Flood fauna tests** (`tests/floodfauna.test.mjs`) — helper tests (`floodFaunaFade` 0 at the
  floor margin → 1 one fade-depth deeper, monotonic; `floodFaunaYRange` top always `level −
  clearance` / floor + min height, collapsed column clamps to the floor margin; `floodFaunaMatrix`
  T·Ry·Rx·Rz·S orthonormal columns scaled by size, forward +Z rotated by yaw); mesh tests
  (`buildFish`: > 600 vertices, unit normals, pigment / pale belly / fins / dark eyes pattern
  values, nose +Z, tail fan −Z, compact proportions, deterministic; `buildDolphin`: > 1000
  vertices, rostrum +Z, flukes −Z, wide flukes/flippers, tall dorsal fin, belly below, pattern
  values, deterministic); shader checks (`FAUNA_VS/FS` attributes, tail-beat sway, pigment mix,
  dark eyes, soft light, wet specular + fresnel, alpha); full flood lifecycle test (nothing
  before the water rises; fish spawn only at depth ≥ 0.3 m and dolphins only at depth ≥ 0.55 m,
  never while subsiding; every frame every creature stays strictly below the water surface
  (`y + clearance ≤ level`) and above the floor, within the water footprint, valid colour/size/
  alpha; full school of 18 fish + 4 dolphins during the hold; fish orbit and turn; as the flood
  subsides a tracked fish sinks with the water (sinking checked) down near the floor, alpha drops
  below 1, dolphins vanish first (~12.4 s) then fish (~12.8 s) — both towards the end before the
  water clears at 13.6 s; harmless — planets untouched, 0 score/debris/explosions); raised-floor +
  restart + reset test (creatures stay above the 0.8 m floor and below the raised surface; full
  school; restart replaces the flood with empty fish/dolphin pools; reset clears everything);
  wiring (scene builds fish + dolphin meshes with the pattern attribute, `faunaProg` + FAUNA
  shader, per-creature `floodFaunaMatrix` + wiggle/colour/alpha uniforms, fish + dolphins drawn
  before the translucent Flood ocean surface, game flood state + `updateFloodFauna` /
  `createFloodCreature` / `swimFloodCreatures` depth gates + clamping + fade, weather helpers,
  shader-check `flood-fauna`, README + package test chain).
- **Glitch weapon tests** (`tests/glitch.test.mjs`) — 2-ammo electric-teal Glitch definition
  (cooldown 0.8 s, speed 22, radius 0.14, range 5.5, turnAngle π/2, colour distinct from every
  other weapon; 156 weapons / 155 crystals, equal weights 1 each sum 155, uniform pick rate;
  `glitch.wav` voice line + `AudioFx.glitch()` / `glitchHit()`, order Disco → Glitch →
  Annihilator); helper tests (`glitchIntensityAt` = base 0.7 + 0.5·e^(−age/0.7) settling to 0.7;
  `applyGlitchHit` with forced rng picks x/y/z and ±1, adds exactly ±π/2 to only that axis'
  accumulator, keeps seed, increments hits, refreshes age; 400 random hits cover all three axes
  and both signs with every turn ±90° and accumulators whole quarter-turns; matrix checks confirm
  a true quarter turn: the axis stays fixed, perpendicular unit vectors map onto each other); shader
  checks (`GLITCH_VS/FS` attributes/uniforms uCamPos/uCol0..3/uSeed/uTime/uGlitch/uHit/uHighlight,
  integer-safe hash31, palette `surface`, 11 px tearing rows, RGB split `vec3(cR.r, cG.g, cB.b)`,
  corrupt 7 px pixel blocks with cyan/magenta/lime colours, scanlines, rolling bar, static, hit +
  highlight; `GLITCH_BOLT_VS/FS` billboard quad, 7 glitch slices, glitch-teal → white bar, RGB
  ghosts, specks, premultiplied alpha); ProjectileSystem glitch darts (22 m/s straight, planet
  hit callback + consumed, ships ignored — passes through and hits the planet behind, range 5.5
  and floor fizzles, pool cap 6, clear); full-game test (fire plays `audio.glitch()`, ammo 2 → 1
  and stays glitch, dart spawns 34 cm ahead; passing through a ship in front, hits the planet:
  exactly one of glitchRotX/Y/Z = ±90° on random axis (others 0), `planet.glitch` = { seed, age 0,
  hits 1, axis, sign, turn }, rotation is a true quarter turn (axis fixed, dot of turned
  perpendicular vector = 0), planet unmoved with full HP, 0 score/debris/explosions, teal burst,
  glitchHit sound once, ship + other planet untouched; filter age advances, burst decays to the
  base, persists; second dart hits again — hits 2, another ±90° on its chosen axis, total
  |rotations| = π, same seed, burst age reset, then ammo exhausted → blaster; reset gives fresh
  planets; empty-room dart fizzles with no hit sound); audio synthesis test (glitch = 10 square
  chirps every 42 ms + 3 static bursts, glitchHit = 3 falling square blips + 1 hiss, works
  without noise buffer, mute silent, errors swallowed); wiring (scene `planetModel` glitch
  rotations, `asGlitch` skip + precedence, Kitty pass skip, glitch planet pass with every uniform
  + `glitchIntensityAt(planet.glitch.age)`, glitch dart billboard pass, renderView accepts
  `glitchBolts`, both views receive them, game dispatch/methods/callback/planet fields, weapon +
  powerup entry, projectiles, audio + voice, shader-check `glitch-planet` + `glitch-bolt`,
  landing 156 weapons + Glitch copy, README + package test chain).
- **Mister Freeze weapon tests** (`tests/misterfreeze.test.mjs`) — 3-ammo glacier-frost Mister Freeze
  definition (cooldown 1.6 s, beamGrowTime 0.35, duration 1.8, icicleCount 16, colour distinct from
  every other weapon; 156 weapons / 155 crystals, equal weights 1 each sum 155, uniform pick rate;
  `misterfreeze.wav` voice line + `AudioFx.misterfreeze()` / `freezeShatter()`; order Glitch →
  Mister Freeze → Buzz Swarm → Roboto → Cube World → Abundance → Ooo the colors → Slow Motion → Annihilator → Charlie → Dumpling → Nuke); helper tests (`freezeBeamGrowAt` monotonic cubic ease-out to 1 at
  0.35 s; `freezeIcicleGrowAt` 0 before delay then eases to 1; `freezeIcicleDelay` increasing
  middle → base with every icicle finishing before the shatter; `createFreezeIcicles` returns 16
  stratified random lower-hemisphere icicles sorted middle → base, unit normals/downward unit
  directions, length/width bounds, deterministic same-seed; `freezeIcicleAnchor` at 0.92 × radius;
  `freezeIcicleMatrix` maps the unit base to the anchor, unit tip to anchor + direction · length ·
  grow, unit radius to width, and `grow` scales the length); mesh + shader checks (`buildIcicle()`
  120 vertices, unit normals, top ring radius 1 at y = 0, sharp tip at y = −1, deterministic;
  `buildIceShard()` 60 vertices, unit facet normals, elongated −1..+1 narrow splinter, distinct
  facets, deterministic; `ICE_VS/FS` attributes/uniforms/frosty veins/fresnel/specular/alpha;
  `FREEZE_BEAM_VS/FS` ribbon attributes, core + glow, racing crystal facets, sparkles, additive
  output); audio synthesis test (misterfreeze = 1 sine sweep + 4 triangle partials + 1 high-pass
  hiss; freezeShatter = 7 triangle tinkles + 1 low sine thump + 1 high-pass crack; works without a
  noise buffer, mute silent, errors swallowed); full-game planet test (fire consumes 1 of 3 ammo,
  plays the launch sound and leaves Mister Freeze active with 2 shots, creates one freeze with beam
  from the player to the planet centre and 16 icicles; re-firing does not stack (still consumes 1
  of 3 ammo); planet spin/bob/position frozen; beam grows, middle icicles
  grow before base ones, all full length before the shatter; crossing 1.8 s destroys the planet for
  +100, spawns 28 tumbling ice shards that fall/fade away, frost burst, `AudioFx.freezeShatter()`,
  and **zero** `debris.shatter`, fireball `explosions.spawn` or `audio.explode`; miss consumes 1 of
  3 ammo harmlessly; separate 3-shot check: ammo 3 → 2 → 1 → third shot reverts to blaster with
  infinite ammo); spaceship test (flying ship's position, heading, bank roll, flight progress,
  age and thruster-trail samples all stay frozen for the full freeze; icicles middle → base; then
  +150, 18 ice shards, no hull debris/fireball, freezeShatter sound, other ship untouched); wiring
  (scene `buildIcicle()` / `buildIceShard()`, `ice-crystal` + `freeze-beam` programs, meshes and
  beam buffers, `planetModel` frozen-bob hold, `freezeIcicleMatrix` + uniforms, shard tumble/fade,
  `buildFreezeBeams`, renderView `freezes` / `iceShards`, both views in main.js, game dispatch +
  methods + freeze guards + ice destruction options, powerup entry, audio synths + voice, shader
  checks `ice-crystal` / `freeze-beam`, landing 156 weapons + Mister Freeze copy, README + package
  test chain).
- **Buzz Swarm + spawn rules tests** (`tests/buzzswarm.test.mjs`) — 1-ammo lime-green Buzz Swarm
  definition (cooldown 1.8 s, bees 24, flyTime 0.85, stingTime 1.7, colour distinct from every
  other weapon; 156 weapons / 155 crystals, equal weights 1 each sum 155, uniform pick rate;
  `buzzswarm.wav` voice line + `AudioFx.buzz()` / `buzzSting()`, order Mister Freeze → Buzz Swarm → Roboto → Cube World → Abundance →
  Annihilator); helper tests (`buzzFlyProgress`, smoothstep `buzzFlyEase`, `buzzSwarmPhaseAt`
  flying → stinging → done, `buzzLimeIntensityAt` smooth ramp 0 → 1 over 0.45 s;
  `createBuzzBees` deterministic 24-bee flock with spawn offsets inside 0.24 m, sizes 0.038–0.058 m,
  random orbit directions/latitudes/speeds; `buzzOrbitOffset` stays outside the target surface and
  orbits on the shell with inward lunges; `beeModelMatrix` places origin at the bee, scales length
  by size and points local +Z along yaw/pitch headings); mesh + shader checks (`buildBee()` 444
  vertices, unit normals, pattern values 0 body / 1 wing / 2 eye, all three present, wings spread
  past |x| 0.5, stinger tail −0.66 to head cap 0.57, deterministic; `BEE_VS/FS` wing flutter,
  yellow/black stripes, translucent wings, dark eyes; `BUZZ_LIME_VS/FS` fresnel/bubbling lime shell
  and alpha formula); audio synthesis test (buzz = 3 detuned sawtooth voices + band-passed wing
  noise; buzzSting = 2 sawtooth stings + flutter tick; works without a noise buffer, mute silent,
  errors swallowed); full-game planet test (fire plays buzz, consumes crystal, spawns 24 bees from
  the muzzle, re-fire does not stack, bees close in during 0.85 s flight with no lime yet, stinging
  starts and lime intensity ramps to 1 over 0.45 s, sting pulses/particles/audio land, planet stays
  full HP until the end, then explodes for +100 with normal Voronoi debris + fireball + lime bursts
  and swarm removed; miss consumes crystal harmlessly); moving-spaceship test (ship keeps flying,
  bees track it, ship turns lime green, then explodes for +150 with blocky hull debris + fireball,
  side planet untouched); planet spawn history test (last `PLANET_SPAWN_HISTORY = 4` positions kept
  and trimmed; 8 consecutive `spawnPlanet` calls with each planet removed immediately each stay
  ≥ `PLANET_HISTORY_CLEARANCE = 1.0 m` from the previous 4 positions; `validSpot` rejects 0.9/0.95 m
  and accepts 1.05 m from a history point with no planets in play; reset clears history);
  powerup cadence test (`POWERUP_INTERVAL = 5 s` first spawn ~5 s and four consecutive ~5 s gaps when
  collecting each crystal; `MAX_POWERUPS_ON_FIELD = 3` max 3 at 5/10/15 s, 20 s tick skipped while
  full, collecting one does not refill before the next 5 s tick at ~25 s, then a fourth spawns,
  never more than 3 at once); wiring (scene bee mesh + lime shell for planets/ships + uniforms,
  both main views receive `buzzSwarms`, game dispatch/methods/update/lime state/helpers/constants,
  `opts.lime` palette, powerup + spawn-history rules, audio/voice, shader checks `buzz-bee` /
  `buzz-lime`, landing 156 weapons + Buzz Swarm copy, README + package test chain).
- **Roboto weapon tests** (`tests/roboto.test.mjs`) — 1-ammo mecha-cobalt Roboto definition
  (cooldown 2.0 s, scale 0.45, spawnTime 0.3, dashTime 0.4, punchTime 0.28, recoverTime 0.55,
  impactAge 0.82, punchEnd 0.98, total 1.53, colour distinct from every other weapon; 156 weapons /
  155 crystals, equal weights 1 each sum 155, uniform pick rate; `roboto.wav` voice line +
  `AudioFx.roboto()` / `robotoPunch()`, order Buzz Swarm → Roboto → Cube World → Abundance → Ooo the colors → Slow Motion → Annihilator → Charlie → Dumpling → Nuke); helper tests
  (`robotoPhaseAt` spawn → dash → punch → recover → done; `robotoSpawnScaleAt` starts 0.01,
  overshoots and settles at 1; `robotoDashEase` smoothstep; `robotoArmPoseAt` neutral → wind-up
  -0.35 → +1 at impact → hold → retract; `robotoRecoverLiftAt` 0 → 0.85 m; `robotoAlphaAt` full
  through punch then fades; `robotoModelMatrix` origin/direction/scale and downward pitch);
  mesh + shader checks (`buildRoboto()` 4,944 vertices, unit normals, colour3 + part1 with parts
  0/1/2 all present, bounds feet −1.0 to V-fin 1.27, wide shoulders/shield, backpack binders
  behind, punching arm reaching past z 1.0, >= 8 armour colours incl. white/blue/red/yellow/cyan,
  deterministic; `ROBOTO_VS/FS` attributes/uniforms, arm translation `p.z += uArm * 0.36`, emissive
  pulse, specular/fresnel/alpha); audio synthesis test (roboto = sawtooth servo + triangle power hum
  + band-passed whoosh; robotoPunch = sine sub-boom + two triangle metal clangs + low-passed
  crunch; works without a noise buffer, mute silent, errors swallowed); full-game planet test
  (fire plays `AudioFx.roboto()`, reverts to blaster, spawns one robot at the player's left or
  right side: `entrySide` ±1, `entrySideDistance` within 1.0–1.3 m, spawnX = headX + side·distance,
  spawnZ = headZ − 0.3, spawnY = headY − 0.22, ~1.0–1.6 m from the player; re-fire does not stack;
  spawn pop-in scale overshoot; dash reduces distance while arm winds back; just before impact arm
  is thrusting and planet is still alive; at impact arm = 1, contact recorded, planet explodes for
  +100 with normal Voronoi debris + fireball + gold/blue bursts + `robotoPunch` sound; recovery
  retracts arm, lifts off, fades, robot removed at 1.53 s with no extra score; a missed shot (no
  planet targeted) wastes the ammo — reverts to blaster with infinite ammo, plays the sound and
  spawns no robot; target removed mid-flight → robot punches empty air harmlessly);
  side-entry + planet-only test (across seeds Roboto enters from both left (-1) and right (+1)
  sides with the matching spawn X offset; firing at a spaceship only → no planet targeted, `hit:
  false`, ammo wasted and weapon reverted to blaster, no robot spawns, launch sound plays,
  spaceship survives untouched, 0 score/debris/explosions/punch sounds even as the ship keeps
  flying); wiring (scene `buildRoboto()` mesh + `roboto-mecha` program +
  draw pass with `robotoModelMatrix` / `uArm` / `uAlpha` / `uSeed`, both main views receive
  `robotos`, game dispatch/methods/update/reset/weapon+powerup entries, audio + voice,
  shader-check `roboto-mecha`, landing 156 weapons + Roboto side-entry copy, README + package test chain).
- **Cube World weapon tests** (`tests/cubeworld.test.mjs`) — 1-ammo blocky-tangerine Cube World definition
  (cooldown 2.0 s, morphTime 0.45, stagger 0.16, colour distinct from every other weapon; 156 weapons /
  155 crystals, equal weights 1 each sum 155, uniform pick rate; `cubeworld.wav` voice line +
  `AudioFx.cubeWorld()`, order Roboto → Cube World → Abundance); helper + shader tests (`cubeMorphAt`
  0 during delay, smoothstep ramp, 1 at delay+0.45 s; `createCubeState` instant vs animated;
  `CUBE_HALF_EXTENT = 0.84`; `PLANET_VS` declares `uCubeMorph`, max-abs cube projection × 0.84, flat
  face normals, position/normal mix, keeps `vObjPos` sphere mapping); audio synthesis test
  (cubeWorld = triangle morph whirr + two square blips + band-passed whoosh; works without noise,
  mute silent, errors swallowed); full-game makeover test (fire plays cubeWorld sound, reverts to
  blaster, sets `cubeWorldActive`, gives every planet `cubeWorld = { age, delay, morph, seed }`,
  HP/score/debris unchanged, cube-colour bursts; every planet is mid-morph at 0.25 s and fully
  morph = 1 by ~0.67 s; firing again leaves existing morphs untouched; `spawnPlanet` after activation
  creates already-cubed planets; cubes still take damage normally; empty-room firing activates for
  future planets; reset turns Cube World off and new planets are spheres); 4-planet cap test (five
  planets in play → only the first 4 get cube states, 5th stays a sphere, `cubeWorldCubed = 4`,
  `cubeWorldActive = false`; empty-room fire → next 4 spawned planets are cubes with `morph = 1`
  and active turns off on the 4th, the 5th spawned planet is a regular sphere; firing again with 4
  cubed planets changes 0 and leaves the 5th a sphere; reset clears the cubed counter); wiring (scene `asCube`
  precedence over Disco/Glitch/Kitty, per-planet `uCubeMorph` uniform, cube passes skipped, debris
  uCubeMorph 0, rings hidden, game dispatch/methods/fields/spawn/reset, weapon + powerup entries,
  audio + voice, shader-check, landing 156 weapons + Cube World copy, README + package test chain).
- **Abundance weapon tests** (`tests/abundance.test.mjs`) — 1-ammo gold Abundance definition
  (cooldown 3.0 s, duration 5, spawnRate 22, maxCoins 120, colour distinct; 156 weapons / 155 crystals;
  `abundance.wav` voice line + `AudioFx.abundance()`, order Cube World → Abundance → Ooo the colors → Slow Motion → Annihilator → Charlie → Dumpling → Nuke);
  helpers + mesh + shaders (`abundanceAlphaAt` 1 until last second then monotonic fade to 0;
  `createAbundanceCoin` deterministic, wide room footprint, sky spawn 3.0–3.45 m above floor,
  downward + tumbling, size/collider/half-thickness; `abundanceCoinModelMatrix` origin/scale;
  `buildGoldCoin()` 480 vertices, unit normals, ±0.11 thickness, unit radius, top/bottom/rim faces,
  deterministic; `COIN_VS + COIN_FS` pos3+normal3, sampler `uEnvMap`, `dirToEquirect`, `reflect`,
  `texture(uEnvMap, …)`, gold colour, rim/star/inner-ring relief, `uSeed`/`uTime`/`uAlpha`;
  shader-check `abundance-coin`); audio synthesis test (abundance = 6 triangle coin-clink notes +
  band-passed shimmer; works without noise, mute silent, errors swallowed); full shower test (fire
  plays sound, reverts to blaster, creates event with duration 5/spawnRate 22/cap 120; during the
  first 5 s coins spawn from above, stay finite and never below the floor half-thickness, at
  least one in the air and one on the floor; ~100–120 coins spawned in 5 s, under cap; no spawning
  after 5 s; most coins landed by 6.5 s, some stacked/bouncing, minimum coin pair distance >
  collider; pile holds then fades during the final second, event ends at 9 s; harmless 0
  score/debris/explosions); physics tests (single coin bounces off floor with positive vy, never
  sinks, settles flat at half-thickness with zero velocity; coin dropped above a planet bounces off
  the planet without penetrating it or damaging it; falling coin collides with a landed coin and
  both stay above the floor); wiring (scene `buildGoldCoin()` coin mesh, `abundance-coin` program,
  `abundanceCoinModelMatrix`, `uEnvMap` envTex binding, `uAlpha`/`uSeed`/`uTime`, renderView
  `abundance`, both main views receive it, game dispatch/methods/update/reset/spawn gate/collision
  constants, weapon + powerup entries, audio + voice, shader-check, landing 156 weapons + Abundance
  copy, README + package test chain).
- **Ooo the colors weapon tests** (`tests/ooocolors.test.mjs`) — 1-ammo prism-orchid filter definition
  (name `Ooo the colors`, duration 10.0, hueRate 0.5, colour distinct from every other weapon;
  156 weapons / 155 crystals; 48 equal weights sum 155, uniform pick rate ~1/155; order Abundance →
  Ooo the colors → Slow Motion → Annihilator → Charlie → Dumpling → Nuke; `ooocolors.wav` voice line + `AudioFx.oooColors()`); helpers
  (`oooColorsHueAt` 0 at 0 s, 0.25/0.5/0.75 at 0.5/1.0/1.5 s, wraps every 2 s, visits all 10 colour
  bands, 0 at 10 s; `oooColorsIntensityAt` 0 at 0 s, quick monotonic fade-in to 1 by 0.35 s, holds
  full strength, monotonic fade-out over the final 0.65 s, 0 at exactly 10 s; `OOOCOLORS_VS + OOOCOLORS_FS`
  full-screen `gl_VertexID` triangle, `uHue`/`uIntensity`/`uMaxAlpha`/`uTime`, `hsv2rgb`,
  spatial spectrum, moving bands, premultiplied alpha; shader-check `ooo-colors-filter`); audio
  synthesis test (7 ascending triangle colour-wheel notes + 1 rising band-passed shimmer; works
  without noise, mute silent, errors swallowed); full-game test (fire plays sound, reverts to
  blaster, creates filter state at age/hue/intensity 0, duration 10; over the 10 s the filter fades
  in, holds full strength, hue animates every frame through all 10 colour bands, fades out and is
  removed at exactly 10 s; harmless 0 damage/score/debris/explosions; firing again restarts from
  age 0/hue 0 and also ends after 10 s; reset clears an active filter); wiring (scene
  `ooo-colors-filter` program, `renderView` consumes `oooColors`, uniforms + full-screen triangle,
  drawn before the asset loading gate finishes, main passes `oooColors` to both views, game dispatch/methods/
  update/reset/field, weapon + powerup entries, audio + voice, shaders, landing 156 weapons + 42
  powerups + Ooo the colors copy, README + package test chain).
- **Slow Motion weapon tests** (`tests/slowmotion.test.mjs`) — 1-ammo clockwork-teal time-dilation
  weapon definition (cooldown 2.0 s, duration `SLOW_MOTION_DURATION = 20.0`, timeScale
  `SLOW_MOTION_SCALE = 0.1`, factor `SLOW_MOTION_FACTOR = 10`, colour distinct from every other
  weapon; 156 weapons / 155 crystals, equal weights 1 each sum 155, uniform pick rate ~1/155; order
  Ooo the colors → Slow Motion → Annihilator → Charlie → Dumpling → Nuke; `slowmotion.wav` voice line + `AudioFx.slowMotion()`);
  helper tests (`slowMotionTimeScaleAt`: 0.1 for age in [0, 20 s), 1 before and at/after 20 s,
  custom duration/scale); audio synthesis test (2 descending sawtooth + triangle glide oscillators,
  falling band-passed noise whoosh, works without noise buffer, mute silent, errors swallowed);
  full-game test (fire sets `game.timeScale = 0.1`, creates `slowMotion = { age: 0, duration: 20,
  timeScale: 0.1 }`, plays sound + teal burst, reverts to blaster, harmless 0 damage/score/debris;
  1 real second advances world time only 0.1 s and planet spin 10x slower while the timer counts
  real seconds; at 20 real seconds only ~2 s of world time elapsed, `slowMotion` clears and
  `timeScale` returns to 1, normal speed restored; setting `game.timeScale` directly (0.25) scales
  simulation dt; re-firing after 19 s restarts age to 0 and stays active 2 s later with timeScale
  0.1; reset clears slow motion + restores timeScale 1); wiring (game dispatch/methods/dt scaling/
  timeScale field/weapon + powerup entries, main XR + desktop loops scale `worldDt = dt *
  game.timeScale`, advance `app.worldTime`, pass `renderTime: app.worldTime` to `game.update` and
  `time: app.worldTime` to both `renderView` calls, reset `app.worldTime`; audio synth + voice;
  landing 156 weapons / 155 powerups + Slow Motion copy; README + package test chain).
- **HUD tests** (`tests/hud.test.mjs`) - weapon-name billboards deleted (no `weapon-announce` /
  `xr-announce` / `desk-announce` / `weaponPop` in `index.html`, no `.weapon-announce` / `weaponPop`
  in `style.css`, `main.js` has no announcement element refs and `announceWeapon` only unlocks audio
  + speaks the voice line - no DOM access, while the weapon/ammo chips still work and all 156 voice
  lines match `WEAPONS`); loading assets bar/ring overlay deleted (no `#desk-loading` / loading CSS /
  `LOADING_VS`/`LOADING_FS` / `loadingProg` / `paintLoading` / `updateLoadingOverlay`;
  `beginLoading()`/`endLoading()` gate kept and gameplay waits for `assets.finished`).
- **Gamepad weapon-cycle tests** (`tests/gamepad-cycle.test.mjs`) — `Game.cycleWeapon()` walks
  `WEAPONS` order (blaster → shotgun → supershotgun → machinegun → duallasers → quadlaser → sinewavenator → starpower → fan → powerspray → homing → triplemissile → flamethrower → banana → comet →
  watermelon → stickybomb → basketball → airbrush → imploder → mushroom → lightning → fart → beer → proteinbar → cupid → boomerang → flood → snow → rain → kitty → roodooken → comeoverhere → wind → rift → spin → dance → ascension → sakura → disco → glitch → misterfreeze → buzzswarm → roboto → cubeworld → abundance → ooocolors → annihilator → blaster), refills ammo on every switch, wraps around and supports the backward
  direction; standard gamepad A button (index 0) edge detection via `src/gamepad.js` fires once per
  fresh press (pressed, held, analog `value > 0.5`, released, pressed again), ignores non-A buttons,
  handles multiple pads without double-cycling, forgets disconnected pads and tolerates null/buttonless
  pads; WebXR controller button 4 (A/X) edge detection works while the trigger (button 0) never
  cycles, and removed input sources are pruned; wiring checks confirm `main.js` polls in both XR and
  desktop frame loops, calls `game.cycleWeapon()` + voice announcement + HUD refresh, ignores landing/loading
  presses, and the desktop HUD hint says "Right-click / Pad A: next weapon"; a desktop-only
  right-click shortcut is wired on canvas `mousedown` (button 2): it calls the same
  `cycleWeaponFromController()` helper (cycle + `audio.unlock()` + voice line + HUD refresh), prevents
  the browser context menu only in the desktop preview, works whether or not the pointer is locked,
  ignores loading, and does not fire or request pointer lock.
- **Dual Lasers weapon tests** (`tests/duallasers.test.mjs`) — 100-ammo laser-machine-gun definition
  (name `Dual Lasers`, cooldown 0.075 s — faster than the Machine Gun — ammo 100, 2 bolts per
  trigger pull, spacing 0.12 m, speed 36 m/s, life 0.5 s, laser-red crystal colour distinct from
  every other weapon, constants `DUAL_LASERS_AMMO = 100`, `DUAL_LASERS_SPACING = 0.12`,
  `DUAL_LASERS_HALF_SPACING = 0.06`, `DUAL_LASERS_TRACER = 1.1`, outer glow/core widths; 156 weapons
  / 155 crystal types, every weight 1 summing to 48, uniform pick rate ~1/155, cycle order Machine Gun
  → Dual Lasers → Quad Laser → Sinewavenator → Star Power → Fan → Power Spray → Homing Missiles forward and backward; `duallasers.wav` voice line +
  `scripts/generate-voice.ps1` entry "Dual lasers!"); `dualLaserMuzzles` helper (default 12 cm
  spacing, ±6 cm symmetric around the aim line, non-unit right vector normalised, custom spacing,
  zero-vector fallback); projectile test (one trigger pull spawns two `kind: 'laser'` bolts at the
  same time at x = −0.06/+0.06 m and the same forward muzzle distance, exactly 12 cm apart, with
  identical 36 m/s velocity, 0.5 s life, one ammo consumed, one twin-zap sound, two muzzle puffs;
  `getBeams()` returns 4 beams = 2 layers per bolt: two wide red glows + two narrow white-hot cores
  1.1 m long; bolts stay 12 cm apart and parallel in flight and expire after 0.5 s); full-game test
  (both parallel bolts hit a planet: first pull 3 → 1 HP with two hit sounds, second pull destroys
  it +100 with debris/explosion while a leftover bolt flies on and expires; one pull kills a
  spaceship +150; 100 trigger pulls fire 200 bolts and the 100th reverts to the blaster);
  `AudioFx.dualLasers()` synthesis test (sawtooth + square oscillators, high-passed noise sizzle,
  works without `noiseBuffer`, mute silent, errors swallowed); wiring/docs test (game import,
  definition, powerup entry, dispatch, `fireDualLasers`, `kind: 'laser'`, `audio.dualLasers()`
  fallback; projectiles laser layers; audio voice/synth; landing 156 weapons / 155 powerups + Dual
  Lasers copy with no `cm`/centimetre text; README + package test chain).
- **Quad Laser weapon tests** (`tests/quadlaser.test.mjs`) — 100-ammo 4-barrel laser-machine-gun
  definition (name `Quad Laser`, cooldown 0.075 s — same cadence as Dual Lasers and faster than the
  Machine Gun — ammo 100, 4 bolts per trigger pull, spacing 0.15 m = 15 cm × 15 cm square, speed
  36 m/s, life 0.5 s, ultraviolet-white crystal colour distinct from every other weapon,
  `QUAD_LASER_AMMO = 100`, `QUAD_LASER_SPACING = 0.15`, `QUAD_LASER_HALF_SPACING = 0.075`,
  `QUAD_LASER_BOLTS = 4`, `QUAD_LASER_BOLT_COLOR` electric purple, `QUAD_LASER_CORE_COLOR`
  purple-white, `QUAD_LASER_TRACER = 1.1`, outer glow/core widths; 156 weapons / 155 crystal types,
  every weight 1 summing to 48, uniform pick rate ~1/155, cycle order Machine Gun → Dual Lasers →
  Quad Laser → Sinewavenator → Star Power → Fan → Power Spray → Homing Missiles forward and backward; `quadlaser.wav` voice line +
  `scripts/generate-voice.ps1` entry "Quad laser!"); `quadLaserMuzzles` helper (four corners
  (-r,-u), (+r,-u), (-r,+u), (+r,+u) at ±7.5 cm right/up, sides exactly 15 cm, diagonals 15√2 cm,
  area 0.0225 m², centroid on the aim line, plane perpendicular to the aim, rotated basis, non-unit
  axes normalised, custom 30 cm spacing, zero-vector fallback +X/+Y); projectile test (one trigger
  pull spawns four `kind: 'quadlaser'` bolts at the same time at the four corners (−0.075/ +0.075 m
  in x and y, same forward muzzle distance), forming a 15 cm × 15 cm square: four 15 cm sides + two
  15√2 cm diagonals + zero other pairwise distances, centroid on the aim line, identical 36 m/s
  velocity, purple outer-glow colour, 0.5 s life, one ammo consumed, one quad-laser sound, four
  muzzle puffs; `getBeams()` returns 8 beams = 2 layers per bolt: four wide purple glows + four
  narrow purple-white cores 1.1 m long; bolts keep their 15 cm square formation and parallel
  velocity in flight and expire after 0.5 s); full-game test (three of the four corner bolts destroy
  a fresh 3 HP planet in the first pull (+100, two non-lethal hit sounds, debris/explosion) while
  the fourth passes through and flies on; one pull kills a spaceship (+150) with three leftover
  bolts; 100 trigger pulls fire 400 bolts and the 100th reverts to the blaster);
  `AudioFx.quadLaser()` synthesis test (four staggered sawtooth / square / triangle oscillators,
  high-passed noise sizzle, works without `noiseBuffer`, mute silent, errors swallowed);
  wiring/docs test (game import, definition, powerup entry, dispatch, `fireQuadLaser`,
  `kind: 'quadlaser'`, `audio.quadLaser()` fallback; projectiles purple-white laser layers while
  still handling Dual Lasers; audio voice/synth; landing 156 weapons / 155 powerups + Quad Laser copy
  with no `cm`/centimetre text; README + package test chain).
- **Super Shotgun weapon tests** (`tests/supershotgun.test.mjs`) — definition identical to the regular
  Shotgun except four shots per trigger pull (name `Super Shotgun`, ammo 8, cooldown 0.5 s, shots 4,
  pellets 7, total 28 pellets, spread 0.115, speed 22, life 0.55, super-rose crystal colour distinct
  from every other weapon; 156 weapons / 155 crystal types, every weight 1 summing to 48, pick rate
  ~1/155, cycle order Shotgun → Super Shotgun → Machine Gun, `supershotgun.wav` voice line +
  `scripts/generate-voice.ps1` entry "Super shotgun!"); firing test (one trigger pull / one ammo
  spawns 28 `kind: 'pellet'` bullets with Shotgun radii/tracers/life/speed ranges and all inside the
  0.115 rad cone, the first 7 pellets identical to a regular Shotgun blast for the same RNG seed,
  shots 2–4 independent 7-pellet fans, four muzzle puffs, one `audio.superShotgun()` call and no
  `audio.shotgun()`/`audio.shoot()`; ammo 8 → 7); full-game test (one pull destroys a close planet
  with two non-lethal hit sounds before the lethal pellet +100, debris/explosion, leftover pellets
  expire, unrelated planet untouched; one pull kills a ship +150; 8 trigger pulls = 32 shots = 224
  pellets then reverts to the blaster); `AudioFx.superShotgun()` test (four staggered buffer starts
  at 0/45/90/135 ms with jittered pitch/gain, sample-missing fallback to four staggered
  `playSynthShotgun(offset)` booms, retries `loadShotgun()`, mute silent, errors swallowed);
  wiring/docs (game import, definition, powerup entry, dispatch, `fireSuperShotgun`, audio fallback
  chain; voice/sample `superShotgun()`; loader 171 assets / 156 voices; landing 156 weapons / 46
  powerups + Super Shotgun + Sinewavenator copy with no `cm`/centimetre text; README + package test
  chain).
- **Sinewavenator weapon tests** (`tests/sinewavenator.test.mjs`) — definition (name
  `Sinewavenator`, ammo 12, cooldown 0.36 s, amplitude 0.28 m, wavelength 1.1 m, speed 9 m/s, life
  0.65 s, range 5.85 m, radius 0.14 m, damage 1, wave-green crystal colour distinct from every other
  weapon, green circle colour, trail spacing 0.085 m, trail size 0.06, head size 0.095, trail life
  0.8 s; 156 weapons / 155 crystal types, weights sum 155, pick rate ~1/155, cycle order Quad Laser →
  Sinewavenator → Star Power → Fan → Power Spray → Homing Missiles, `sinewavenator.wav` voice line + script entry "Sinewavenator!");
  sine-wave helper tests (`sinewavenatorOffset` at 0 / ¼ / ½ / ¾ / 1 wavelength, phase π flips,
  custom amplitude/wavelength, arbitrary phase; `sinewavenatorLateralVelocity` max at crossing, zero
  at crest, opposite at half wavelength; `sinewavenatorPoint` and `sinewavenatorVelocity` at crest /
  trough); firing/movement test (one `kind: 'sinewavenator'` bullet spawned 34 cm ahead and 22 cm
  right at `[0.22,1.6,0.06]`, 9 m/s, 0.65 s life, radius 0.14, damage 1, zero tracer/width = no
  straight beam (`getBeams()` empty), one `audio.sinewavenator()` call, muzzle puff + green head
  circle; sampled every 1/120 s for 0.6 s: position and velocity follow the sine wave to 1e-9 within
  ±28 cm crests and troughs over 5.3 m, stays in the side-offset aim/up plane, expires at 0.65 s;
  ≥60 green circle point
  sprites at exact sine-curve points every 0.085 m, zero velocity, green dominant, long-lived, with
  crest + trough circles and evenly spaced forward positions, plus larger green head circles; second
  shot phase = π weaving the opposite way, reset restores phase 0); full-game test (three shots
  destroy a 3 HP planet +100 with one hit sound per projectile, debris/explosion, unrelated planet
  untouched; off-axis target on the +28 cm crest at forward 0.275 m is hit and loses 1 HP; one shot
  kills a ship +150; 12 ammo = 12 shots then reverts to the blaster); `AudioFx.sinewavenator()` test
  (sine 440 → 660 → 440 → 660 → 440 → 660 Hz + triangle 220 → 330 → 220 → 330 → 220 → 330 Hz
  oscillators, band-passed shimmer noise, works without noise buffer, mute silent, errors swallowed);
  wiring/docs (game import, definition, powerup entry, dispatch, `fireSinewavenator`,
  `spawnSinewavenator`, `emitSinewavenatorTrails` called in update, audio fallback; projectiles
  `spawnSinewavenator` + sine branch in `updateBullets` with wave velocity; voice/synth; loader
  171 assets / 156 voices; landing 156 weapons / 155 powerups + Sinewavenator copy with no
  `cm`/centimetre text; README + package test chain).
- **Star Power weapon tests** (`tests/starpower.test.mjs`) — definition (name `Star Power`, ammo 3,
  cooldown 0.95 s, 3 Sun types, `diameter = 0.8` m = 80 cm, `radius = 0.4` m, speed 8 m/s, life
  1.1 s, range 8.8 m, muzzle forward 0.55 m, rotation 0.9 rad/s, solar-amber crystal colour distinct
  from every other weapon; `STAR_POWER_SUNS` = `Yellow Sun` / `Green Sun` / `Red Sun` with yellow,
  green and red photosphere colours plus distinct cores/coronas; `starPowerSunForIndex` wraps
  0 → Yellow / 1 → Green / 2 → Red and `nextStarPowerSunIndex` cycles 0 → 1 → 2 → 0; 156 weapons /
  155 crystal types, weights sum 155, pick rate ~1/155, cycle order Sinewavenator → Star Power → Homing
  Missiles, `starpower.wav` voice line + script entry "Star power!"); firing test (each trigger pull
  launches one `kind: 'sun'` 80 cm Sun 55 cm ahead at `[0,1.6,-0.15]` with radius 0.4, diameter 0.8,
  speed 8, life 1.1, the Sun type's photosphere/core/corona colours, two colour bursts, the
  `audio.starPower(typeIndex)` sound; the first crystal fires Yellow → Green → Red on 3 ammo then
  reverts to the blaster; a fresh crystal resets to Yellow; reset restores Yellow); flight/expiry
  test (straight 0.4 m movement in 0.05 s at 8 m/s, spin advances, still flying at 1.05 s, expires
  after 1.1 s with a coloured particle burst and zero damage/debris/explosions); instant-explosion
  test (one Yellow Sun destroys a full 3 HP planet in one hit +100 with debris, fireball, explosion
  sound, no non-lethal hit pings, yellow colour burst, unrelated planet untouched; each of Yellow,
  Green and Red Suns destroys a fresh 3 HP planet instantly; one Sun destroys a ship +150 with
  blocky debris; the 0.4 m radius hits a planet 0.5 m off-axis (`0.4 + 0.2 = 0.6 m` reach) while a
  planet 0.7 m off-axis survives, proving the 80 cm diameter collision size); powerup pickup test
  (Sun touching a crystal collects it and is consumed); `AudioFx.starPower()` test (sine thump
  140 → 46 Hz + three triangles at Yellow 523.25/659.25/783.99, Green 440/554.37/659.25, Red
  392/493.88/587.33 Hz each rising 1.5×, band-passed shimmer noise, works without noise buffer,
  mute silent, errors swallowed); wiring/docs (game import, definition, powerup entry, dispatch,
  `fireStarPower`, `spawnSun`, `onSunHitPlanet` with full `PLANET_HP` damage, `onSunHitShip`,
  `onSunHitPowerup`, `onSunExpire`, audio fallback; projectiles `suns` pool + `spawnSun` +
  `updateSuns` + swept collision with `s.boundR + s.radius`; `STAR_POWER_VS/FS` shader + compiled
  `star-power-sun` program + photosphere & 1.24× additive corona draw pass; main passes
  `suns: game.projectiles.suns` in both XR and desktop; shader-check `star-power-sun`; voice/synth;
  loader 171 assets / 156 voices; landing 156 weapons / 155 powerups + Star Power copy (yellow, green or
  red sun / explode instantly, no `cm`/centimetre text); README + package test chain).
- **Fan weapon tests** (`tests/fan.test.mjs`) — definition (name `Fan`, ammo 100, cooldown 0.055 s,
  idle spin 5 rad/s, max spin 72 rad/s, spin accel 55 rad/s², decay delay 0.18 s, decay 48 rad/s²,
  range 4.6 m, cone half-angle 0.52 rad, pushMin 0.35, pushMax 1.0, pushAccel 9.5 m/s², ship push
  scale 0.9, powerup 1.15, sun 1.4 / factor 0.18, debris 1.2, object damping 1.8, muzzle forward
  0.45 m, 3 pale-blue wind streaks, breeze-blue crystal colour distinct from every other weapon;
  156 weapons / 155 crystal types, weights sum 155, pick rate ~1/155, cycle order Star Power → Fan →
  Homing Missiles, `fan.wav` voice line + script entry "Fan!"); helper tests (`fanSpinNorm` 0 at
  idle / 0.5 mid / 1 max, `fanPushStrength` 0.35 → 1.0 linear, `fanSpinStep` adds
  accel × cooldown per tick and clamps at max/idle, `fanSpinDecay` 48 rad/s² with idle floor,
  `fanWindHit` direct hit, distance falloff, off-axis forward+radial push, cone rejection, behind
  rejection, range limit hit/miss); held-trigger spin-up test (setWeapon holds fan, update raises
  it 0 → 0.5 → 1 and keeps idle spin, first wind tick spins up to 8.025 rad/s with strength > 0.35,
  consumes 1 ammo, plays `audio.fan(spinNorm, strength)` once, emits 3 pale-blue wind streak
  particles blowing forward; continuing to hold 30 more ticks climbs monotonically to max spin 72
  rad/s / norm 1 / strength 1.0 and uses 31 ammo; a 0.05 s pause keeps spin, > 0.18 s decays
  48 rad/s² and blade angle advances, settling back at idle while held; switching to blaster lowers
  the fan 1 → 0.5 → 0 and spins down to 0; 100 ammo ticks revert to blaster and drop the fan);
  planet push test (only the planet inside the cone is pushed; behind, far off-axis and beyond 4.6 m
  are untouched; directly-ahead planet gets -Z velocity and slides back; max-spin wind pushes
  ~2.6× harder than the first tick with velocity exactly proportional to push strength and moves
  the planet noticeably further; continuous 9-tick blowing shoves it > 0.25 m and builds -1.5 m/s
  velocity; frozen planets are skipped); ships-and-other-objects test (spaceship in cone pushed
  back via `fanOffZ` while ship behind is untouched and no damage/score/debris/explosion; powerup
  crystal blown back > 0.08 m and not collected while powerup behind untouched; Star Power sun
  shifted back; only the debris chunk in the cone gets wind velocity); `AudioFx.fan()` test
  (triangle hum 68 → 82 Hz at idle, 218 → 257 Hz at full spin, louder gains with spin/strength,
  band-passed whoosh noise, works without noise buffer, mute silent, errors swallowed);
  wiring/docs test (game import, definition, powerup entry, dispatch, `fireFan`,
  `pushWithFanWind`, `updateFan` wired into update, ship `fanOffX/Y/Z` applied in
  `updateShipPosition`, audio fallback; geometry `buildFan()` with spinning part, `FAN_VS/FS`
  blade rotation by `uSpin` + `uSpinNorm` LED glow, compiled `fan` program, `firstPersonFanMatrix`
  + first-person draw block, main passes `fan: game.fan` in both XR and desktop, shader-check
  `handheld-fan`; voice/synth; loader 171 assets / 156 voices; landing 156 weapons / 155 powerups + Fan
  copy ("a Fan that you hold and that blows planets, spaceships and other objects away as its blades
  spin faster", no `cm`/centimetre text); README + package test chain).
- **Power Spray weapon tests** (`tests/powerspray.test.mjs`) — definition (name `Power Spray`, ammo
  100, cooldown 0.06 s, droplets 3, spread 0.09 rad, speed 12 m/s, life 0.4 s, radius 0.1 m, drag
  1.4, gravity 0.9 m/s², cleanPerHit 0.12, paintRemoved 0.25, mist 4, pressure-wash blue crystal
  colour distinct from every other weapon; water `[0.55, 0.85, 1.0]`, splash `[0.78, 0.95, 1.0]`;
  `powerSprayCleanAfter` caps at 1 (9 hits = spotless), `powerSprayPaintAfter` floors at 0; 49
  weapons / 155 crystal types, weights sum 155, pick rate ~1/155, cycle order Fan → Power Spray →
  Homing Missiles, `powerspray.wav` voice line + script entry "Power spray!"); droplets/mist test
  (one tick uses 1 ammo, plays `audio.powerSpray()` once, spawns 3 `kind: 'waterdrop'` bullets with
  radius 0.1, drag 1.4, buoyancy −0.9 (light fall), tracer/width 0 (no beams), cleanAmount 0.12,
  water-blue colour, 0.4 s life ± and 12 m/s ± inside the 0.09 rad cone, 12 cm ahead; 4+ pale-blue
  mist puffs blow forward; droplets move forward fast, slow by drag, arc gently down and expire
  harmlessly); planet cleaning test (a striped gas giant with `paint = 0.8` + Kitty/Disco/Glitch
  makeovers gets `clean` +0.12 per droplet hit, kitty/disco/glitch cleared, paint reduced, zero
  damage/score/debris/explosions/hit sounds, clean-water splash bursts; repeated ticks climb clean
  monotonically to exactly 1 in a few ticks and stop there, planet still alive and harmless; extra
  spray keeps clean = 1); spaceship cleaning test (`ship.clean` climbs +0.12 per hit, ship.paint
  rinsed off, ship still flying with zero score/debris/explosions, clean reaches 1 in a few ticks
  and stays 1); ammo/pickup test (water collects a shotgun crystal it hits; 100 ticks = 300 droplets
  then reverts to the blaster); shader logic test (planet `PLANET_FS` + every `PLANET_PROGRAMS`
  source declare `uniform float uClean` and blend `col = mix(col, cleanCol, cleanK)` to the smooth
  polished palette surface; `SHIP_FS` declares `uClean` and blends to fresh clean paint
  `vColor × 1.06` only for `vGlow <= 0.5` so engines stay self-lit; scene feeds `planet.clean` /
  `ship.clean` and resets uClean to 0 for planet debris, watermelon, basketball and ship debris);
  `AudioFx.powerSpray()` test (triangle pump throb 118–128 → 92 Hz, band-pass + high-pass water-jet
  hiss noise, works without noise buffer, mute silent, errors swallowed); wiring/docs test (game
  import, definition, powerup entry, dispatch, `firePowerSpray`, `cleanPlanet`, `cleanShip`,
  `cleanSplash`, waterdrop hit branches, audio fallback; projectiles carry `cleanAmount`;
  shader-check compiles `ship-hull-weathering`; voice/synth; loader 171 assets / 156 voices; landing
  156 weapons / 155 powerups + Power Spray copy ("a Power Spray high-pressure water gun that washes
  planets clean of their stripes and spaceships clean of their rust", no `cm`/centimetre text);
  README + package test chain).
- **Charlie weapon tests** (`tests/charlie.test.mjs`) — definition (name `Charlie`, ammo 1,
  cooldown 2.0 s, duration 20 s, scale 0.45, chaseSpeed 0.48 m/s, turnRate 7 rad/s,
  stopDistance 0.55 m, barkRange 2.6 m, barkInterval 1.6 s, scareRadius 3.2 m, scareSpeed
  0.22 m/s, fearRunSpeed 0.62 m/s, fearDuration 2.0 s, bulldog fawn/brindle colour distinct from
  every other weapon; `CHARLIE_FADE_IN = 0.25`, `CHARLIE_FADE_OUT = 1.2`,
  `CHARLIE_SPAWN_DISTANCE = 1.25`, `CHARLIE_FIRST_BARK = 0.3`, `CHARLIE_BARK_PULSE = 0.36`,
  `CHARLIE_SCARE_FALLOFF = 0.35`, `CHARLIE_SHAKE_POS = 0.035`, `CHARLIE_SHAKE_TILT = 0.18`,
  `CHARLIE_MAX_ACTIVE = 3`; `charlieScareFactor`; `charlieFearSpeed` baseline → panicked run
  × falloff; `charlieFearAfter` linear decay to 0; `charlieTurnToward` shortest-path yaw turn
  + wrap across ±π; `charlieShakeOffset` deterministic trembling zero at fear 0 and scaling
  with fear; `charlieAlphaAt`, `charlieBarkOpenAt`, `charlieModelMatrix` T·Ry·S,
  `charlieMouthPosition`; 156 weapons / 155 crystal types, weights sum 155, pick rate ~1/155,
  cycle order Slow Motion → Annihilator → Charlie → Dumpling → Nuke → blaster, `charlie.wav`
  voice line + script entry "Charlie!"); spawn test (fire spawns Charlie on the real floor
  1.25 m ahead and facing the player, initial `target: null` / `chasing: false` /
  `lastBarkTarget: null`, uses 1 ammo and reverts to the blaster, plays `audio.charlie()` once,
  side-aim spawn, clamp inside the room, 3-Charlie cap replaces the oldest, audio fallbacks
  `bark(2, 1)` then `shoot()`, reset clears); chase + bark test (targets the nearest planet at
  2.80 m, starts chasing toward it at chase speed, turns toward it; barks only after chasing it
  into the 2.6 m bark range at ~0.3–0.7 s, `lastBarkTarget` = planet, `audio.bark(2, 1)` once,
  mouth opens, 5 pale breath puffs aimed at the planet, planet gets `charlieFear = 1` +
  `charlieScared = 1`, frightens it and it bolts away faster than baseline, Charlie keeps
  chasing and facing it; closer planet becomes the new target and the next 1.6 s bark is aimed
  at it; never approaches closer than stopDistance 0.55 m; no planets → no chase and no barks;
  ~13 barks over 20 s then disappears, fade-in/out alpha); fear/shake/run test (first bark sets
  `charlieFear = 1` on every planet within the scare radius — near and side planets — while a
  planet outside the radius and a frozen planet are untouched; `charlieShakeOffset` trembles
  position + roll; frightened planet runs straight away from Charlie at >1.6× baseline speed
  (~0.22 → 0.62 m/s), fear decays but stays high right after the bark, second bark refreshes
  fear to 1; harmless zero damage/score/debris/explosions/hit sounds; runs to the room wall and
  stays clamped inside while Charlie stops just short; planet directly above Charlie is pushed
  +X and keeps its height; lone planet with `charlieFear = 1` and no Charlie decays 1 → 0 over
  2 s without moving and its shake stops; after Charlie leaves at 20 s planets stop running and
  fear fades to 0); multi/collect test (powerup crystal still collected while Charlie is active,
  Charlie does not chase/bark at ships or powerups, two Charlies both chase the planet and bark,
  Slow Motion timeScale slows chasing/fleeing/barks to world time); mesh + shader test
  (`buildCharlie()` 2,136 vertices, unit normals, paws at y = 0, parts 0–5, `CHARLIE_VS`/
  `CHARLIE_FS` jaw/tail/alpha); 4-second bark WAV test (`audio/sfx/charlie-bark.wav` exists, RIFF/WAVE PCM 16-bit stereo 44.1 kHz, 176,400 frames = exactly 4.000 s, 705,600 data bytes, 705,644-byte file, peak 0.75–0.95, RMS 0.05–0.2, stereo width > 0.01, energetic double woof at the start, quiet fading panting tail and silent last 30 ms, offline generator `scripts/generate-charlie-bark.mjs` has `DURATION = 4.0`); bark WAV playback test (`AudioFx.bark()` / `charlie()` play the loaded `barkBuffer` via BufferSource with `BARK_GAIN = 0.85`, `pitch` → `playbackRate` clamped 0.5–2×, muted silent, no synth oscillators when loaded, missing WAV triggers `loadBark()` retry); `AudioFx.bark()` / `charlie()` synthesis fallback test
  (game import/definition/powerup/dispatch/fireCharlie/emitCharlieBark(c, target)/updateCharlie/
  update call/reset/audio calls, chase + target + lastBarkTarget + fear + charlieFearSpeed +
  charlieFearAfter + charlieScared, scene `planetModel` uses `charlieShakeOffset(planet.charlieFear,
  time, planet.seed)` for x/y/z jitter + roll in `danceRoll + shake.roll`, Charlie draw pass
  with uBark/uWag/uAlpha, both main views receive `charlies`, shader-check `charlie-bulldog`,
  audio voice + 4-second bark WAV + synth fallback, loader 171 assets / 156 voices, landing 156 weapons / 155 powerups +
  Charlie chase/bark/fear-shake/run-away copy, no `cm`/centimetre text, README + package test
  chain).
- **Dumpling weapon tests** (`tests/dumpling.test.mjs`) — definition (name `Dumpling`, ammo 3,
  cooldown 0.5 s, speed 7.5 m/s, radius 0.16 m, gravity 6, life 12 s, duration 20 s, golden dough
  colour distinct from every other weapon; exact Basketball physics constants equal to
  `WEAPONS.basketball` and `BASKETBALL_*`; `createDumplingStyle`, `dumplingModelMatrix`
  T·Ry·Rx·Rz·S(radius), `dumplingShipModelMatrix` ship flight basis scaled by `boundR × 1.05`
  with imploder shrink + default-radius fallback; 156 weapons / 155 crystal types, weights sum 155,
  pick rate ~1/155, cycle order Slow Motion → Annihilator → Charlie → Dumpling → Nuke → blaster,
  `dumpling.wav` voice line + script entry "Dumpling!"); firing test (spawns a `kind: 'dumpling'`
  projectile at the muzzle with 7.5 m/s velocity and exact Basketball physics parameters, plays
  `audio.dumpling()` once, uses 1 of 3 ammo, turns every planet into `planet.dumpling = { seed }`
  and every spaceship into `ship.dumpling = { seed }`, emits flour/steam bursts, starts the 20 s
  `dumpling = { age: 0, duration: 20 }` timer, keeps other makeover fields, zero damage/score,
  audio fallback to `shoot()`); ammo/refresh/lifecycle test (3 throws then blaster, makeover still
  active, firing again resets the timer and restyles everything, 20 s expiry clears planet/ship
  dumpling flags while Kitty/Disco underneath stay intact, reset clears); spawn/slow-motion test
  (planets and ships spawned during the makeover are dumplings, post-makeover spawns are normal,
  timeScale 0.1 slows the timer); Basketball-equivalence test (frame-for-frame identical ball +
  knocked-planet positions/velocities/bounce counts and identical bounce-event sequences between
  Basketball and Dumpling across 3 s of flight, identical impact speeds, zero damage/score/debris/
  explosions, harmless spaceship bounce, shared ProjectileSystem 8-ball pool, kind option + expiry);
  mesh + shader test (`buildDumpling()` 4,320 vertices, unit normals, flat base at y ≈ −0.68, top
  knot at y ≈ 1.04, ~1 unit belly radius, symmetric, scalloped pleat ring, pinched crown;
  `DUMPLING_VS/FS` pos3 + normal3, uModel/uViewProj/uCamPos/uTime/uSeed/uHighlight/uHit, 13-pleat
  groove/ridge dough shading, toasted bottom, flour speckles, opaque output); `AudioFx.dumpling()`
  / `dumplingBounce()` synthesis test (sine 230 → 115 Hz throw, band-pass 760 → 360 Hz; bounce
  bases floor/wall 66, planet 78, ship 92 Hz, strength scaling, low-pass 720 → 240 Hz; no-noise,
  mute and error safety); wiring test (game import/definition/powerup/dispatch/fireDumpling/
  updateDumpling/new-spawn application/bounce sound branch/reset; projectiles kind option;
  geometry + shaders + scene program/mesh/planet/ship/projectile passes with Dumpling precedence
  and ring/mushroom skips; main passes the shared pool; shader-check `dumpling`; audio voice +
  synths; loader 171 assets / 156 voices; landing 156 weapons / 155 powerups + Dumpling copy with no
  `cm`/centimetre text; README + package test chain).
- **Nuke weapon tests** (`tests/nuke.test.mjs`) — definition (name `Nuke`, ammo 1,
  cooldown 3 s, duration 14 s, radius 5 m, spawnPause 4 s, nuclear crimson colour distinct from
  every other weapon; constants `NUKE_BLAST_RADIUS = 5.0`, `NUKE_DURATION = 14`,
  `NUKE_FORWARD = 2.4`, `NUKE_MAX_ACTIVE = 3`, colours, phases; 156 weapons / 155 crystal types,
  weights sum 155, pick rate ~1/155, cycle order Slow Motion → Annihilator → Charlie → Dumpling →
  Nuke → blaster, `nuke.wav` voice line + script entry "Nuke!"); animation-profile test
  (`nukePhaseAt` flash → fireball → rise → mushroom → drift → done; `nukeFlashAt` peak at 0.05 s
  and gone by 1.2 s; `nukeHeatAt` 1 → 0 by 5.5 s; `nukeIonAt` early blue-violet glow gone by
  2.9 s; `nukeCapScaleAt` small fireball → expanding toroidal roll → lateral spread; squash
  1.15 → 0.68; rise 0.28 → ~1.9 → ~2.0 m; stem height/width; base surge radius/alpha; Wilson
  condensation ring bloom/peak ~1.5 s/expand/rise/gone by 2.9 s; smoke/steam/cloud alpha curves);
  firing test (aimed planet puts ground zero under it; destroys targets within 5 m — 2 planets +
  1 ship — while a planet at ~5.12 m and ship at ~5.04 m survive; fireballSize 1.9, power 1.8,
  explosionScale 1.45; +100/+150 score; Voronoi + blocky debris; 2.1 m detonation fireball;
  26 radial dust/fire puffs + 18 rising embers; colour bursts; spawnPause 4 s; 1 ammo → blaster;
  `audio.nuke()` once and never `audio.nuclear()`; cloud state `{ age: 0, duration: 14, radius: 5,
  destroyed: 3 }`; aimed ship ground zero; no-target ground zero 2.4 m ahead and clamped inside
  the room; legacy audio fallback shoot + explode; 3-cloud cap shifts oldest out); cloud lifecycle
  test (age advances with world dt, expires at 14 s, multiple clouds age independently, reset
  clears, Slow Motion scales the cloud timer); geometry + shader test (`buildNukeCap()` 8,064
  vertices torus 1.12 outer / 0.50 tube / 0.12 dimple, `buildNukeStem()` 3,240 vertices y 0..1
  with base 1.25 / waist 0.47 / top 1.05, `buildNukeBaseSurge()` 4,800 vertices torus 1.08 /
  0.34, `buildNukeCondensationRing()` 3,168 vertices torus 1.10 / 0.10; finite pos/normal/uv data
  and unit normals; `NUKE_VS` pos3 + normal3 + uv2, uModel/uViewProj/uTime/uAge/uPart/uBillow/
  uSeed, cap swirl, stem boil/sway, base ripple; `NUKE_FS` uniforms, additive glow `uMode = 1`,
  Wilson ring branch, two-layer `nFbm` billow, white-hot → yellow → orange → dark-red fire ramp,
  ash/dust/steam albedos, fire underglow and smoke blend, alpha output); `AudioFx.nuke()` synth
  test (flash crack high-pass 1800 Hz peak 0.34, sub-bass 105 → 26 Hz peak 0.52, triangle body
  72 → 34 Hz peak 0.22, rolling thunder low-pass 880 → 95 Hz gain 0.46 → 0.16, no-noise fallback,
  mute silent, errors swallowed); wiring test (game import/definition/powerup/dispatch/fireNuke/
  updateNukes/update call/reset/audio calls/no nuclear call, geometry builders, shaders, scene
  program + 4 VAOs + cloud pass + profiles + additive glow + detonation flash, main passes
  `nukes` to both views, shader-check `nuke-mushroom`, audio voice + synth, loader 171 assets / 52
  voices, landing 156 weapons / 155 powerups + Nuke copy, no `cm`/centimetre text, README with
  research + counts, package test chain).
- **Banana weapon tests** (`tests/banana.test.mjs`) — sixth powerup weapon defined (3 bananas, 0.6 s
  cooldown, 3-bounce limit, **1.5 m/s throw (50% of the previous 3 m/s)**, collision radius 0.13 m, spin rate 18 rad/s, bright yellow
  crystal colour distinct from every other weapon; 51 equal-weight crystal types (1 each, sum 155) and a
  ~0.65% banana pick rate over 4000 picks); procedural `buildBanana()` mesh (4,680 vertices / 1,560
  triangles: body 3,240 + stem 960 + blossom nub 480; unit normals, finite positions, ~0.85 long
  asymmetric upward-curving crescent, ~0.19 thick, five longitudinal peel ridges, green stem pedicel
  on the +X end, dark blossom nub on the −X end, stem side curls higher than blossom side, closed
  ends); `ProjectileSystem`
  banana behaviour (straight 1.5 m/s spinning flight, expiry, bounce chain A→B→C with one-hit removal
  per target, bounce events 1/2/3, nearest-unvisited target choice, velocity aiming directly at the
  next planet, speed-up per bounce, deletion after the third bounce via `onBananaExpire`, ship →
  planet → planet chain, re-aiming at the remaining target when the chosen one vanishes mid-flight,
  reflection/spin-out with no targets left); full game integration (one throw destroys 3 planets in
  ~1.03 s for 300 points with boings [1,2,3], golden bursts, debris and fireballs, banana deleted
  after bounce 3; a ship + 2-planet chain giving 150 + 100 + 100 with one-hit ship kill and blocky
  debris; legacy audio `hit()` fallback when `boing()` is missing; reset clears bananas); wiring
  checks for `fireBanana`, `onBananaBounce` → `audio.boing(bounceCount)`, procedural banana VAO with
  body/stem/tip ranges tinted yellow / pale-green / dark-brown, spinning `m4rotY(b.spin)` draw +
  halo, both views receiving `bananas`, synthesized `AudioFx.boing()`
  / `AudioFx.banana()` and the landing page mention.
- **Weapon & powerup tests** — swept segment/sphere collision; powerups spawn at ~10 s then no more
  often than every 10 s; uncollected powerups expire and the 2-on-field cap blocks extras; shooting a
  crystal collects it, activates the weapon and reverts to the blaster when ammo runs out; shotgun fires
  7 fanned-out pellets that kill a planet; machine gun fires fast single bullets that kill a planet and
  burns through 60 rounds; projectiles also collect powerups; homing missiles steer onto an off-axis
  planet and destroy it in a **round, spiralling 3D path** (flight 1.32 s, path 6.05 m = 2.3× straight,
  1.03 turns around the planet, orbit radius shrinking 1.12 → 0.22 m, 0.25 m helical out-of-plane
  spread, orbit speed capped below 7.5 m/s, impact inside the tight orbit band), each missile
  randomises its orbit plane/handedness/spiral parameters (both handednesses occur, orbit planes
  vary), re-acquire a new target if theirs vanishes and expire with a harmless burst when no planets
  exist; the annihilator instantly destroys all 4 spawned planets in a single burst (power 1.45 debris,
  extra fireball, reverts to blaster) without touching powerups; projectile tracer/missile beams are
  generated; after the annihilator fires the Annihilator plays its **unique nuclear explosion sound**
  exactly once (never the generic explosion sample, and no other weapon triggers `nuclear()`), and no
  planet spawns until the spacetime wave has completely stopped (still none at 8.95 s, respawn only
  after the wave expires at 9 s) before the field repopulates;
  powerup crystals spawn at the doubled size (radius 0.22 m, shootable 0.28 m); powerups are rejected
  within 1 m of any planet (0.8/0.9/0.99 m fail, 1.05 m passes, verified in 3D) and planets are
  rejected within 1 m of existing powerups; 120 live spawn attempts with 3 planets all landed ≥ 1.001 m
  from every planet; with two powerups pinned on the field, the normally spawned initial planets and
  the planets respawned after an annihilator burst were checked 1596 times against both powerups and
  never came closer than 1.03 m; every pickup queues exactly one announcement event — hitscan blaster
  and projectile (machine-gun bullet) pickups both appear, events accumulate in order until drained,
  draining is destructive and `reset()` clears leftovers; the blaster and
  machine gun each need 3 hits to destroy a planet (hit points 3 → 2 → 1 → destroyed) with hit flash
  decay and kill-only debris; a single pellet removes exactly 1 HP while a homing missile removes the
  remaining 2 HP in one hit.
- **Smoke & wave FX tests** (`tests/fx.test.mjs`) — smoke atlas is a 2×2 sheet of premultiplied grey
  puffs with transparent corners; puffs grow, fade, drift, cap and cull; a homing missile emits smoke
  at launch, keeps emitting along its whole flight to impact, leaves a lingering trail spanning start
  to finish and clears completely afterwards; `reset()` clears smoke and waves; the wave radius /
  opacity envelopes behave; star displacement matches `A · sin(k·r − ω·t)` with a 1.6 s period and
  ±0.11 m amplitude (halved from 0.22 m), wave crests travel outward at 1.5 m/s (wavelength 2.4 m, stars one wavelength
  apart move in sync), the envelope holds full strength for exactly **3 seconds** (`WAVE_STAR_MIN_DURATION
  = 3.0`, hold from 0.3 s to 3.3 s), is already easing out at 4.3 s (envelope 0.92), and reaches rest
  as the wave expires; motion is smooth frame-to-frame; firing the annihilator creates the wave at the
  player origin, it expands at 1.5 m/s (5× slower); **planet spawns stay paused for the whole wave** —
  stars are at full amplitude at 3.2 s, the wave still ripples at 4.2 s and 8.8 s with **no planets
  spawning** past the old 3 s pause, and only after the wave expires at 9 s (planets still absent at
  8.95 s) do planets start respawning (`ANNIHILATOR_SPAWN_PAUSE = WAVE_LIFE = 9 s`); smoke opacity is
  boosted 3× and clamped just below fully opaque.
- **Spaceship tests** (`tests/ships.test.mjs`) — the three ship meshes are valid (unit normals, colour
  range, emissive engine/lights) and measurably different in size/aspect/tessellation; flight helpers map
  the local nose to the flight direction; ships spawn from 5 s on, at 11–16 s intervals with at most 2
  active, cycling Dart → Bulwark → Orbiter; they move slowly (0.3–0.72 m/s), emit exhaust particles and
  leave after crossing; a single blaster hit destroys a ship (+150, half-size fireball sprite 0.53 m with
  the same 0.9 s animation, 0.5× particle burst, never Voronoi planet chunks — the ship calls
  `shatterShip()` instead); machine-gun bullets hit ships too and also produce blocky debris;
  the annihilator destroys ships and planets together (planet → Voronoi `shatter`, ship → blocky
  `shatterShip`, both with 1.45× blast power); **homing missiles target spaceships**: an aimed ship
  is locked over an off-axis planet (orbit entry radius 0.3 + 0.7–0.9 m), the missile circles the hull
  (flight 1.49 s, 0.94 turns around the ship in the test) and destroys it (+150, blocky debris at
  1.2× missile power, extra smoke, the off-axis planet untouched); a missile whose planet target
  disappears re-acquires the remaining spaceship (new orbit initialised) and destroys it, and a
  missile launched with no target locks onto a ship that appears in flight and kills it; ships never
  spawn when spawning is disabled;
  a ship with a planet directly on its trajectory steers sideways (max lateral offset 0.88 m), clears
  the planet alongside at 0.87 m, curves its heading smoothly (no per-frame jumps) and returns to its
  base line (offset → 0.001 m) after passing; **powerup avoidance** — a crystal on the trajectory is
  avoided with the same rule (max offset 0.88 m, closest alongside 0.87 m, returns to 0.001 m, crystal
  untouched, no score), a powerup 1.8 m above the path causes no steering, and a powerup + planet in
  sequence on the same path (both with numeric id 1 from their separate counters) are each cleared at
  0.87 m / 0.86 m with a smooth heading and the ship returns to the base line (offset ≈ 0.000 m);
  **tweened turning** — when a planet pops in directly
  ahead the ship turns visibly (max heading 0.80 rad from base) while the heading step stays within
  `SHIP_TURN_RATE × dt` (0.025 rad/frame at 60 fps), sideways speed changes never exceed
  `SHIP_LATERAL_ACCEL × dt` (0.015 m/s per frame) and pass through 194 intermediate eased values, the
  bank eases at < 0.05 rad/frame to 0.33 rad (within `SHIP_BANK_MAX`), always leans into the turn
  (opposite sign to sideways speed while steering), and both sideways speed and bank ease back to
  zero/level afterwards; planets far above/below the path cause no steering.
- **Blocky ship debris tests** (`tests/ship-debris.test.mjs`) — all three patterns are rectilinear
  cuboid blocks (every vertex on a box corner, every face normal exactly axis-aligned ±X/±Y/±Z, never
  arbitrary Voronoi planes), 16–40 blocks per ship with volume/radius/colour checks, at least one
  glowing engine/light block, block bounds matching the ship bounds and every original ship vertex
  covered by a block; `shatterShip` spawns blocks at their rotated ship-local positions with the
  ship's orientation quaternion, outward radial momentum, shot momentum, inherited flight velocity
  (~55% of ship speed), 1.45× annihilator power scaling and fast tumble; **physics pieces are 50%
  smaller** (`SHIP_PIECE_SCALE = 0.5`: `size`/`baseSize` 0.5, collider radius `0.5 × def.radius`,
  mass `def.volume × 0.125`, size never exceeds 0.5 while fading); blocks spread apart, fall
  under gravity, bounce on the floor without sinking, fire dust impacts, shrink while fading and are
  culled after their lifetime; they collide with mapped `RoomMap` walls and run safely mixed with
  planet chunks; `Game.destroyShip` via blaster, machine gun and annihilator produces blocky chunks
  from the destroyed ship's own pattern alongside the fireball.
- **Comet & thruster-trail tests** (`tests/comets.test.mjs`) — comets wait for the 2.6 s first delay,
  spawn at 6.5–13 s gaps with at most 2 active, start half a path before a crossing point inside the
  region, move at 0.85–1.45 m/s along a unit direction and despawn after their crossing length/time
  (7 comets in a 60 s run, gaps 8.9–12.7 s); paths never come closer than 0.8 m to the viewer and
  prefer `RoomMap.isFree(..., 0.3)` observed air (with fallback to bounds in empty maps); `reset()`
  clears comets and restarts the timer; tail history ages/prunes within 0.95 s and sparkles are shed
  along the tail with valid glowing-particle fields; **comets cannot be shot** — blaster, shotgun,
  machine gun, homing missile (locked onto a planet behind it) and annihilator all leave a comet on
  the aim line untouched with no score/damage/explosion; **spaceship thruster trails** — every nozzle
  has a world-space trail whose head sits at the nozzle, ages increase and prune at
  `SHIP_TRAIL_LIFE = 0.8` s, the tail streams behind the ship, and `thrusterWidth` is defined for all
  three ship types.
- **Environment map tests** (`tests/env-map.test.mjs`) — RGBA layout with opaque alpha; dark ambience
  mean brightness with bright white softbox pixels, warm key/ring light, cyan and magenta neon pixels
  present; longitude seam wraps cleanly (column 0 ≈ column W−1); bright overhead ring band at
  `v ≈ 0.795` standing well above the dark lower/floor rows.
- **Voice tests** — **all one hundred fifty-six weapons** have a voice line (the `VOICE_LINES` keys match
  `Object.keys(WEAPONS)` exactly, including blaster, flamethrower, banana, comet, watermelon,
  sticky bomb, basketball, airbrush, imploder, mushroom, lightning, fart, beer, protein bar, Cupid, Boomerang, Flood, Snow, Rain, Kitty, Roodooken, Come Over Here, Wind, Rift, Spin, Dance, Ascension, Sakura, Disco and Glitch); every line
  exists as a 16-bit mono PCM WAV with the expected path, speech duration/signal levels and distinct
  content; `AudioFx.speakWeapon` plays the matching buffer through the voice gain (tested for the
  newer weapons + blaster too) and respects mute; a voice line whose first fetch failed is re-fetched
  on demand when that weapon is picked up (only the missing line is fetched again) and then plays;
  A-button cycling calls `announceWeapon(type)` → `audio.speakWeapon(type)` so switching weapons by
  gamepad is voiced as well.
- **Explosion SFX tests** (`tests/sfx.test.mjs`) — four explosion WAVs exist as 44.1 kHz stereo 16-bit
  PCM, 1.6–2.4 s long, loud but unclipped (peak 0.89), with a strong decaying explosion envelope
  (head > mid > quiet tail, silent ending), stereo width, significant low-frequency (<150 Hz) boom
  energy, and pairwise distinct waveforms; `AudioFx.loadExplosions` fetches/decodes all four files;
  `AudioFx.explode` picks randomly among all four pre-calculated buffers with pitch shifts within
  0.94–1.06, falls back to the synthesized explosion when no samples are loaded, and stays silent
  when muted; the explosion bus gain is halved to `EXPLOSION_GAIN = 0.675` (50% quieter than before);
  the global master gain is `MASTER_GAIN = 0.5` (50 %) and the voice + explosion sub-buses route into
  the master bus which connects to the audio destination.
- **Nuclear explosion sound tests** (`tests/nuclear.test.mjs`) — `audio/sfx/nuclear-explosion.wav` exists
  as 44.1 kHz stereo 16-bit PCM, 4.6 s, peak 0.89, RMS 0.238, stereo width 0.099; huge shock-front onset
  and main boom, rolling thunder still strong at 1–1.5 s, rumbling at 1.8–2.8 s and 3–3.6 s, silent
  ending; 77% of energy below 120 Hz, 4% above 2 kHz, brighter blast at first than the later rumble;
  distinct from all four regular explosions (far longer, louder tail at 1.8–2.8 s, silent where they
  end); loader fetch/decode once + retry; `nuclear()` plays the sample with 0.985×–1.015× pitch through
  `NUCLEAR_GAIN`, falls back to synth, respects mute; and only the Annihilator calls it — blaster,
  shotgun, machine gun and homing never do, the Annihilator plays it even with an empty field and
  never layers the generic `explode()` sample (legacy stubs without `nuclear()` fall back to `explode`).
- **Missile sound tests** (`tests/missile.test.mjs`) — `audio/sfx/missile-launch.wav` exists as 44.1 kHz
  stereo 16-bit PCM, 1.8 s, peak 0.89, RMS 0.176, stereo width, sharp onset with gradually fading
  roar/aside tail and silent ending, broadband spectrum (≈25% <150 Hz thump, ≈22% >2 kHz hiss,
  substantial mid roar, early hiss brighter than the fading tail); `AudioFx.loadMissile` fetches/decodes
  once and retries after a failed fetch; `AudioFx.missile` plays the sample with 0.97–1.03 pitch shifts
  into `MISSILE_GAIN`, falls back to the synth whoosh when unloaded, and is silent when muted; a game
  test confirms only the homing missile weapon triggers `audio.missile()` (blaster, shotgun, machinegun
  and annihilator never do).
- **Weapon sound tests** (`tests/weapon-sfx.test.mjs`) — the minigun and shotgun WAVs exist as 44.1 kHz
  stereo 16-bit PCM with expected durations/levels/stereo width; the minigun has a sharp onset, fast
  decay, silent ending, broadband low/high energy and a persistent rotary whine band; the shotgun has
  a huge onset, long decaying dark tail, deep-boom spectrum with bright crack, and two measurable
  high-frequency pump-action clicks at ~0.42 s / ~0.58 s above the gaps; both loaders fetch/decode once
  and retry after failure; `minigun()`/`shotgun()` play the sample with jitter, synth fallback and mute
  handling; a game test confirms only the machine gun calls `audio.minigun()` (once per round) and
  only the shotgun calls `audio.shotgun()` (once per blast), with legacy stubs falling back to
  `shoot()`.
- **Certificate tests** — generated CA/leaf verify as a chain, key matches leaf, SAN covers localhost /
  127.0.0.1 / ::1 / LAN IPs, leaf validity < 398 days, certificate is reused when unchanged, and
  regenerated when the LAN IP changes, files are damaged, or `--force` is used.
- **Server tests** — spawns the real server on spare ports and verifies: HTTP + HTTPS both start,
  certs are auto-generated into the cert dir (and reused on restart), `/api/info` lists the HTTPS URLs,
  HTTPS works for `localhost` and every LAN IP when trusting the generated CA, untrusted clients are
  rejected, `/certs/*` and dotfiles return 404, and `--no-https` / `--https-only` behave correctly.

Browser diagnostics (work over HTTP and HTTPS):

- `https://localhost:8443/tests/shader-check.html` — compiles all four occlusion shader variants, the
  trail ribbon and all five planet shader programs (prints per-program compile time).
- `https://localhost:8443/tests/occlusion-check.html` — end-to-end GPU verification of the occlusion
  pre-pass with a synthetic depth map (2 m wall left, 5 m wall right, red quad at 3 m → hidden left,
  visible right).
- Desktop preview / `?preview=1` — **disabled** (the page always launches straight into mixed reality
  and shows the launch gate on browsers without `immersive-ar`). For local development without a
  headset, set `DESKTOP_PREVIEW_ENABLED = true` in `src/main.js` and restore the preview entry points.
  `tests/hud.test.mjs`, `tests/loader.test.mjs` and `tests/music.test.mjs` still cover the dormant
  desktop code paths.

## Device notes & limitations

- Full mixed reality needs a WebXR `immersive-ar` browser with passthrough. **Meta Quest 3 / 3S** in
  the Quest Browser is the primary target; Depth Sensing plus `dom-overlay` are required for occlusion
  and the in-headset HUD.
- Browser/device support for WebXR Depth Sensing is still experimental and varies (formats, GPU vs CPU
  usage, texture arrays). The game degrades gracefully at each level (GPU depth → occlusion only;
  no depth → no occlusion).
- The browser will show a certificate warning on the HTTPS URL until `certs/ca.pem` is trusted on that
  device (or you use a tunnel / static host). The trust is per device and per certificate — if your LAN
  IP changes, the certificate is regenerated and you accept it once more.
- The desktop preview (dormant / disabled by default) is a **simulation**: it renders the same
  planets, stars, scoring and effects against a virtual floor grid, with mouse/keyboard controls and
  no real depth occlusion.
- The room map is a coarse 8 cm voxel grid centred on the session start position (±4 m, up to 3 m above
  floor); very large rooms or spaces beyond that range simply receive fewer stars.

---

## Extended Arsenal — 104 new weapons (156 total)

The original 52 weapons above are **unchanged** in behaviour, order and sound.
The **104 new weapons/powerups** (concepts #53–#156) are appended after Nuke in
`WEAPONS`, `POWERUP_TYPES` (weight `1` each, **155 crystal types**, uniform
**1/155 ≈ 0.65%** spawn chance per crystal), the gamepad / right-click cycle
order, `VOICE_LINES` and the pre-calculated voice WAVs. Each one has its own
vivid, pairwise-distinct crystal colour (golden-angle hues, checked against
every original colour), its own synthesized weapon sound (`AudioFx.ext()`) and
its own spoken announcer line (`audio/voice/<key>.wav`, generated by
`scripts/generate-voice.ps1`). The loader now preloads **171 assets** = 156
voice lines + 15 SFX (4 explosions, missile, minigun, shotgun, nuclear,
watermelon, charlie-bark, 5 farts); progress reaches 156/171 after voices.

**How the 104 are implemented**

| File | Role |
| --- | --- |
| `src/extended_defs.js` | All 104 definitions (`key`, `name`, `ammo`, `cooldown`, `desc`, colour) in cycle order #53–#156; merged into `WEAPONS` after the original 52 and mapped into `POWERUP_TYPES`. |
| `src/extended.js` | `createExtState()`, `fireExtended()` dispatch for all 104 weapons (projectile/ball/bubble/sticky/homing/pattern/rope/disc spawners, makeovers, weather, filters, time warps, companions, actors) plus `spawnExtraPowerupAt()`. |
| `src/extended_update.js` | Simulation of every extended projectile (balls, linear shots, bubbles, sticky bombs, homing missiles, helix/orbit/zigzag/coil/net/chopstick/pulsar/moon/disc/rope patterns), timed events, up to 8 s of chain zaps, target hit effects, and the per-frame visual builder. |
| `src/extended_world.js` | Room-scale systems: weather (hailstorm, frog rain, candy rain, bubble breeze, kite storm, snow globe), showers (gumball, lucky cat), trees (maple, willow), volcano, meteor strike, wormholes, gravity flip, cloud nine, trampoline floor, conga line, descent, bungee jump, breakdance battle, talent show, karaoke, static cling, constellation, wobble top, tornado tot, firefly lanterns, butterfly swarm, target makeovers (puppy, dino, sushi, pizza, karaoke, donut, origami, pixel, low-poly, frost/soap coats), companions (Noodles the Goose, Purrcy the Cat) and actors (Kaiju, Samurai). |
| `src/ext_render.js` + `src/ext_shaders.js` | `EXT_SPRITE_VS/FS` (procedural billboards: bubbles, rings, puffs, stars, squares, hearts, notes, jelly), `EXTLOOK_VS/FS` (procedural makeover planets/ships with torus donut, paper-crane origami, voxel cube, faceted icosahedron and sphere meshes), `EXT_FILTER_VS/FS` (vaporwave, comic panel, kaleidoscope, brain freeze, neon overdrive, pause, karaoke, fast-forward speed lines). |
| `src/game.js` | Appends the defs to `WEAPONS` / `POWERUP_TYPES`, dispatches extended fire, runs `applyExtClock()` (time warps in real seconds) and `updateExtended()` each frame, applies Energy Gel overdrive in `getFireInterval()`. |
| `src/audio.js` | 104 new `VOICE_LINES` entries and the `AudioFx.ext(key, def)` synth: hashed five-family profiles for weapon shots plus tuned named events (goose honk, cat yowl, frog croak, kaiju chomp, samurai slice, conga/hip-hop beats, jelly pop, bubble pop, wormhole...). |

**All 104 extended weapons**

| # | Weapon | Key | Ammo | Cooldown | Effect |
| --- | --- | --- | --- | --- | --- |
| 53 | Echo Blaster | `echoblaster` | 30 | 0.25 s | Fires the normal bolt plus a delayed echo bolt 0.25 s later. |
| 54 | Bubble Shotgun | `bubbleshotgun` | 8 | 0.5 s | Seven drifting soap bubbles in a cone that bounce softly, pop into rainbow sparkles and nudge planets harmlessly. |
| 55 | Dragonbreath Shotgun | `dragonbreathshotgun` | 6 | 0.55 s | Four staggered shotgun blasts of incendiary pellets that set planets and ships ablaze. |
| 56 | Gumball Machine Gun | `gumballmachinegun` | 60 | 0.085 s | Rapid stream of bouncy colourful gumballs that ricochet and stick to planets and ships. |
| 57 | Helix Lasers | `helixlasers` | 40 | 0.14 s | Two laser bolts spiral around each other in a double helix along the aim line. |
| 58 | Orbit Lasers | `orbitlasers` | 40 | 0.16 s | Four bolts orbit a moving centre point like electrons, forming a travelling cage. |
| 59 | Zigzag Zapper | `zigzagzapper` | 12 | 0.4 s | A square-wave projectile that snaps left-right in sharp 90° zigzags and stamps lightning glyphs. |
| 60 | Moon Power | `moonpower` | 3 | 0.95 s | Cycles Crescent, Half and Full moons; hits turn planets into temporary wrecking-ball moons. |
| 61 | Vacuum | `vacuum` | 100 | 0.06 s | Held first-person vacuum that sucks planets, ships, crystals and projectiles toward the nozzle. |
| 62 | Frost Spray | `frostspray` | 100 | 0.06 s | 100 mist ticks coat planets and ships in sparkling frost for 20 s. |
| 63 | Boomerang Missiles | `boomerangmissiles` | 3 | 0.55 s | Homing missiles that hit, loop back to you, and relaunch at a new target if caught before expiring. |
| 64 | Carousel Missiles | `carouselmissiles` | 3 | 0.8 s | Five tiny missiles in a spinning pentagon, each picking a different target. |
| 65 | Frostthrower | `frostthrower` | 100 | 0.06 s | Cone of freezing mist that fills a frost meter and turns targets into shattering ice cubes. |
| 66 | Hot Potato | `hotpotato` | 3 | 0.6 s | Three tossed potatoes that accelerate with bounces and burst into knockback mash on the third bounce. |
| 67 | Asteroid | `asteroid` | 3 | 0.8 s | A tumbling rock that splits into three smaller bouncing asteroids on first impact. |
| 68 | Coconut | `coconut` | 3 | 0.75 s | A heavy one-shot coconut that splits into two bouncing coconut halves. |
| 69 | Magnet Bomb | `magnetbomb` | 1 | 1.2 s | Sticks, ticks for 3 s, magnetizes nearby planets into a cluster, then pops. |
| 70 | Bowling Ball | `bowlingball` | 3 | 0.7 s | Three heavy low-bounce balls that roll along the floor and knock planets like pins. |
| 71 | Sticker Gun | `stickergun` | 80 | 0.06 s | 80 sticker ticks that slap smiley, star, heart and googly-eye stickers onto planets and ships. |
| 72 | Gravity Flip | `gravityflip` | 1 | 2 s | Flips gravity for 6 s so planets, ships, powerups and debris drift up to the ceiling. |
| 73 | Cactus | `cactus` | 3 | 0.8 s | Thrown cacti cling to targets and bloom into flowering desert gardens for 20 s. |
| 74 | Static Cling | `staticcling` | 1 | 1.6 s | Charges up to six planets with static so they repel each other and orbit loose debris. |
| 75 | Sneeze Cloud | `sneezecloud` | 1 | 1.5 s | A giant harmless cartoon sneeze cone that blows and spins planets and ships. |
| 76 | Champagne | `champagne` | 3 | 0.7 s | Fizzing bottles pop their corks into a foam geyser that lifts nearby planets on bubbles. |
| 77 | Ice Cream Bar | `icecreambar` | 1 | 1.6 s | Three bites then a brain-freeze frost filter that slows everything for 5 s. |
| 78 | Heartbreaker | `heartbreaker` | 1 | 1 s | A cracked-heart arrow makes the target sulk, shove neighbours away and rain tiny tear clouds. |
| 79 | Frisbee | `frisbee` | 3 | 0.5 s | A spinning disc that arcs, ricochets and returns; catching it refills ammo. |
| 80 | Cloud Nine | `cloudnine` | 1 | 2 s | Fills the bottom half of the room with a soft bobbing cloud sea for 20 s. |
| 81 | Hailstorm | `hailstorm` | 1 | 1.8 s | 20 s of bouncing ice hail that gently knocks objects around. |
| 82 | Frog Rain | `frograin` | 1 | 1.8 s | 20 s of tiny frogs raining down, hopping around and croaking. |
| 83 | Puppy | `puppy` | 1 | 2 s | 20 s makeover turning planets and ships into glossy car-paint puppy-head worlds. |
| 84 | Rising Dragon | `risingdragon` | 3 | 0.8 s | A spiralling fire-dragon uppercut launches the aimed target upward for 1 damage. |
| 85 | Yo-Yo | `yoyo` | 3 | 0.9 s | A yo-yo wraps the target, reels it in, swings it around you and snaps back. |
| 86 | Bubble Breeze | `bubblebreeze` | 1 | 2 s | 20 s of iridescent bubbles drifting across the room and tickling planets upward. |
| 87 | Wormhole | `wormhole` | 1 | 2 s | Two linked rainbow portals teleport anything that enters one out the other for 20 s. |
| 88 | Wobble Top | `wobbletop` | 1 | 1.2 s | The target wobbles and precesses like a giant spinning top, knocking neighbours with its rim. |
| 89 | Conga Line | `congaline` | 1 | 2 s | 20 s of conga music: every planet forms a line and marches around the room. |
| 90 | Descent | `descent` | 1 | 2 s | Violet ceiling beams shove every planet down to bounce and roll on the floor. |
| 91 | Maple Tree | `mapletree` | 1 | 2 s | Grows a red maple tree with spinning samaras and a soft leaf pile. |
| 92 | Karaoke | `karaoke` | 1 | 2 s | 20 s makeover: planets become glossy karaoke balls with equalizer bars, music notes and a synth-pop loop. |
| 93 | Pixelate | `pixelate` | 1 | 1 s | A dart quantizes the target into chunky 8-bit pixel voxels with chiptune blips. |
| 94 | Mister Jelly | `misterjelly` | 3 | 1.4 s | A beam encases the target in a wobbling jelly mould that jiggles and releases it unharmed. |
| 95 | Butterfly Swarm | `butterflyswarm` | 1 | 1.8 s | 24 iridescent blue butterflies (Morpho / Ulysses / azure) blanket the target in flowers and lift it gently upward. |
| 96 | Kaiju | `kaiju` | 1 | 2 s | A stop-motion giant lizard stomps in and chomps the aimed planet, then wanders off. |
| 97 | Donut World | `donutworld` | 1 | 2 s | Up to four planets morph into glossy sprinkled torus donuts. |
| 98 | Gumball Shower | `gumballshower` | 1 | 3 s | 5 s of glossy car-paint gumballs raining down, bouncing and piling up on the floor. |
| 99 | Vaporwave | `vaporwave` | 1 | 2 s | 10 s synthwave filter with sunset bands, cyan-magenta shifts and VHS glow. |
| 100 | Fast Forward | `fastforward` | 1 | 2 s | 10 s timeScale 1.75: everything speeds up with orange speed lines. |
| 101 | Big Bang | `bigbang` | 1 | 2 s | A rainbow spacetime ripple instantly populates the room with planets and bonus crystals. |
| 102 | Noodles the Goose | `noodlesgoose` | 1 | 2 s | Spawns a honking goose who chases ships and crystals, stealing crystals and bringing them back. |
| 103 | Sushi | `sushi` | 3 | 0.6 s | Turns every planet and ship into a giant sushi roll for 20 s and fires bouncing nigiri like basketballs. |
| 104 | Volcano | `volcano` | 1 | 3 s | Raises a smoking volcano from the floor that erupts lava fountains, ash and lava bombs for 12 s. |
| 105 | Ricochet Blaster | `ricochetblaster` | 30 | 0.22 s | Blaster bolts bounce once off walls, floors and ceilings and keep flying. |
| 106 | Pepper Shotgun | `peppershotgun` | 8 | 0.5 s | Seven peppercorn pellets that make hit targets sneeze and recoil. |
| 107 | Porcupine Shotgun | `porcupineshotgun` | 4 | 0.6 s | Four blasts of quills that stick into targets, then burst outward after 1 s. |
| 108 | Sewing Machine Gun | `sewingmachinegun` | 50 | 0.09 s | Rapid needles that stitch planets and ships to each other with glowing thread. |
| 109 | Chopstick Lasers | `chopsticklasers` | 30 | 0.18 s | Two parallel bolts pinch together and flick the target away. |
| 110 | Net Lasers | `netlasers` | 12 | 0.35 s | Four linked bolts form an expanding square net that sweeps forward and pushes targets. |
| 111 | Coilspring | `coilspring` | 12 | 0.4 s | A corkscrew projectile spirals around the aim line leaving copper coil rings. |
| 112 | Pulsar Power | `pulsarpower` | 3 | 0.95 s | Cycles Radio, X-Ray and Gamma pulsars with twin sweeping beacon beams. |
| 113 | Bellows | `bellows` | 80 | 0.09 s | A held fireplace bellows puffing rolling smoke rings that shove planets forward. |
| 114 | Soap Spray | `soapspray` | 100 | 0.06 s | 100 suds ticks coat planets and ships in slippery squeaky soap bubbles. |
| 115 | Torpedoes | `torpedoes` | 4 | 0.55 s | Four bubble-trailing torpedoes home on targets, preferring spaceships. |
| 116 | Dartboard Darts | `dartboarddarts` | 4 | 0.5 s | Three darts in a triangle stick to the target, tick 3-2-1 and pop. |
| 117 | Marshmallow Melter | `marshmallowmelter` | 100 | 0.06 s | Sticky goo blobs cling, toast golden-brown and pop into fluff. |
| 118 | Slippery Eel | `slipperyeel` | 3 | 0.6 s | Three eels slither in S-curves across the floor, tripping planets and leaving slime. |
| 119 | Meteor Cluster | `meteorcluster` | 3 | 0.8 s | Each shot throws a cluster of five mini meteors with fire trails. |
| 120 | Pumpkin | `pumpkin` | 3 | 0.75 s | A one-shot pumpkin bursting into a jack-o-lantern flash and bouncing seeds. |
| 121 | Bubblegum Bomb | `bubblegumbomb` | 2 | 0.8 s | Sticks, inflates a huge pink bubble, then pops sticky gum over neighbours. |
| 122 | Beach Ball | `beachball` | 3 | 0.5 s | Huge light beach balls that float, bounce higher and push planets playfully. |
| 123 | Tattoo Gun | `tattoogun` | 80 | 0.06 s | 80 needle ticks draw animated glowing tattoos on planets and ships. |
| 124 | Repulsor | `repulsor` | 1 | 1.6 s | A white-blue shockwave that blasts planets away and bounces projectiles back. |
| 125 | Coral Reef | `coralreef` | 3 | 0.8 s | Thrown coral blooms into colourful reefs with anemones and tiny fish. |
| 126 | Ball Lightning | `balllightning` | 1 | 1.6 s | A slow rolling lightning orb that chain-zaps nearby planets for 5 s. |
| 127 | Burp | `burp` | 3 | 0.6 s | Giant cartoon burp bubbles float forward and pop into wobbling rings. |
| 128 | Fizzy Soda | `fizzysoda` | 3 | 0.65 s | Thrown cans burst into carbonated sprays and a bouncing bottle cap. |
| 129 | Energy Gel | `energygel` | 1 | 1.8 s | 8 s neon overdrive: all weapons fire twice as fast with speed lines. |
| 130 | Matchmaker Arrow | `matchmakerarrow` | 3 | 0.9 s | Links the hit planet to its two nearest neighbours into a spinning triangle constellation. |
| 131 | Chakram | `chakram` | 3 | 0.6 s | A flaming ring that slices targets on the way out and back. |
| 132 | Trampoline Floor | `trampolinefloor` | 1 | 2 s | The real floor becomes a giant bouncy trampoline for 20 s. |
| 133 | Snow Globe | `snowglobe` | 1 | 2 s | Shakes the room like a snow globe with swirling glitter and tiny orbiting houses. |
| 134 | Candy Rain | `candyrain` | 1 | 1.8 s | 20 s of jellybeans and lollipops raining, bouncing and piling on the floor. |
| 135 | Dino Worlds | `dinoworlds` | 1 | 2 s | 20 s makeover turning planets and ships into glossy metallic dinosaur-head worlds. |
| 136 | Meteor Fist | `meteorfist` | 3 | 0.7 s | A flame-wrapped fist rocket that punches the target back with a star impact burst. |
| 137 | Lasso | `lasso` | 3 | 0.9 s | A spinning rope lassos the target, swings it overhead and flings it away. |
| 138 | Kite Storm | `kitestorm` | 1 | 2 s | 20 s of paper kites and ribbons streaming across the room, tumbling what they catch. |
| 139 | Kaleidoscope | `kaleidoscope` | 1 | 2 s | 10 s kaleidoscope dimension of triangular mirror facets and mirrored planets. |
| 140 | Tornado Tot | `tornadotot` | 3 | 0.9 s | Spins the target into a little tornado that swirls loose objects into orbit. |
| 141 | Breakdance Battle | `breakdancebattle` | 1 | 2 s | 20 s hip-hop beat: planets spin on their heads and send beat ripples across the floor. |
| 142 | Bungee Jump | `bungeejump` | 1 | 2 s | Elastic sky cords attach to every planet so they drop, stretch, boing back up and bounce. |
| 143 | Willow Tree | `willowtree` | 1 | 2 s | Grows a weeping willow with glowing hanging vines and drifting fireflies. |
| 144 | Planet Talent Show | `planettalentshow` | 1 | 2 s | 20 s of stage curtains and spotlights while planets perform vaudeville tricks. |
| 145 | Low Poly | `lowpoly` | 1 | 1 s | A dart turns the target into a faceted low-poly crystal sculpture with chime notes. |
| 146 | Mister Bubbles | `misterbubbles` | 3 | 1.4 s | Encases the target in a giant soap bubble that floats, bounces and pops harmlessly. |
| 147 | Firefly Lanterns | `fireflylanterns` | 1 | 1.8 s | 24 glowing fireflies orbit the target as a lantern halo for 15 s. |
| 148 | Samurai | `samurai` | 1 | 2 s | An armoured samurai dashes in, slices the aimed planet in half and bows. |
| 149 | Origami World | `origamiworld` | 1 | 2 s | Up to four planets fold into crisp faceted paper cranes with flapping wings. |
| 150 | Lucky Cat Shower | `luckycatshower` | 1 | 3 s | 5 s of golden lucky cats raining, bouncing and piling up while waving their paws. |
| 151 | Comic Panel | `comicpanel` | 1 | 2 s | 10 s cel-shaded comic filter with ink outlines, halftone dots and sound effects. |
| 152 | Pause Button | `pausebutton` | 1 | 2 s | Freezes time for 5 s while your aim keeps moving. |
| 153 | Slot Machine | `slotmachine` | 1 | 2 s | Spawns a 3D slot machine that spins its reels to 7-7-7, rerolls and shuffles every planet, and pays 3 bonus crystals. |
| 154 | Purrcy the Cat | `purrcycat` | 1 | 2 s | Spawns a fluffy tuxedo cat who chases crystals, bats them toward you and yowls at ships. |
| 155 | Pizza Party | `pizzaparty` | 3 | 0.6 s | Turns every planet and ship into a pizza for 20 s and fires bouncing pizza slices. |
| 156 | Meteor Strike | `meteorstrike` | 1 | 3 s | Calls a blazing meteor from the ceiling onto the aimed spot with a smoking crater. |

**Extended arsenal tests** — `tests/extended.test.mjs` checks the full 156-weapon
registry (order, distinct colours, equal weights, voice lines and WAVs, loader
wiring, landing page and README copy) and exercises representative behaviour
for every one of the 104 added weapons; `tests/extended-visuals.test.mjs`
covers the makeover meshes, sprite visual builder, filters, companions/actors
and `AudioFx.ext()` synthesis. The shader-check page compiles the three new
programs as `ext-sprite-billboards`, `ext-makeover-looks` and
`ext-screen-filters`.

### Web research: richer procedural textures & shaders for weapons #53-#156

Before upgrading the visuals of the 104 added weapons, the following techniques were surveyed online and
then applied to `src/ext_shaders.js` and `src/ext_render.js`:

| Source | Technique | Where it is used |
| --- | --- | --- |
| MySimulator, *Procedural Textures in GLSL - noise, fBm, marble, wood, domain warping* | quintic value noise, fBm octaves, turbulence, Worley F1/F2 cells, Inigo Quilez domain warping | `fbm2` sprite clouds/flames/leaf/star; `noise3` + `fbm3` + `worley3` in `EXTLOOK_FS` for puppy fur, dino scales (F2-F1 ridges), frost cracks and origami paper grain |
| Inigo Quilez (domain warping, 2002-2013; cosine palettes) | `fbm(p + fbm(p))` warping; `0.5 + 0.5*cos(2PI*(t + vec3(0, 0.33, 0.67)))` | cloud puffs, soap-film bubble colours, kaleidoscope spectrum, neon/equalizer palettes |
| The Book of Shaders ch.7 *Shapes* + SDF references (sdStar, sdHeart, sdTriangle, sdRhombus, sdSegment, sdRoundBox) and `fwidth()` analytic antialiasing | distance-field shapes + screen-space derivative AA | `EXT_SPRITE_FS` 18 shapes: glow, ring, bubble, cloud, 5-point star, rounded voxel, heart, beamed notes, gem, jelly, spiral, flame, snowflake, bolt, diamond, crescent, leaf, blue Morpho / Ulysses butterfly; pause glyph; brain-freeze snowflakes; karaoke notes |
| Blue butterfly research: ButterflyIdentification *Ulysses* (Papilio ulysses), Blue Morpho appearance and structural-colour guides (WeAreArt, ButterflyBoogie, PMC Morpho iridescence study, BioExplorer), blue-butterfly species ID guide | Ulysses: luminous blue inner two-thirds cut off by a wide velvety black border, fine black vein lines breaking the blue into wedges, spoon-shaped hindwing tails; Morpho: brilliant structural (not pigment) iridescent blue upper wings, black edges, black body with white head spots and clubbed antennae; pearly white spots along the black margin | `EXT_SPRITE_FS` shape 17 (`SHAPE.wing`): swept forewings + round hindwings + spoon tails, electric-azure to royal-blue to deep-indigo structural blue with cyan/violet flash sweep and scale ridges, velvety black border/fringe, radiating black veins + discal cells, pearly white edge spots, dark body + head spots + clubbed antennae, folding flap animation; `updateFireflyButterfly` spawns 24 blue butterflies in a Morpho / Ulysses / azure palette with tiny structural-blue glints and a blue scatter burst |
| Thin-film interference / Fresnel iridescence references (glslop thin-film, soap-film shaders) | Fresnel term feeding a cosine spectrum with warped film thickness | soap bubble sprites and the Soap Spray makeover (`k == 6`) |
| Halftone comic shading (vidar.games, Garrett Gunnell / Unity halftone, Unity Shader Graph post-process) | four CMYK ink plates on dot grids rotated 15, 75, 0, 45 degrees; ink amount drives dot size | Comic Panel filter (`k == 1`) with paper grain, ink gutters, speed lines and BAM/ZAP starbursts |
| VHS / CRT shader references (bevy_retro_shaders, Unity-VHS-Shader, crt-fx, Godot VHS/CRT) | perspective floor grid, cosine scanlines, tracking band, RGB chroma fringe, grain | Vaporwave filter (`k == 0`), karaoke scanlines (`sin(s.y * 420.0 ...)`) |
| Flat shading from derivatives (`normalize(cross(dFdx(vW), dFdy(vW)))`) + paper crease references | faceted normals and crease highlights | low-poly crystal and origami makeovers; origami fold creases with a light catch |

**What changed in the shaders**

- **`EXT_SPRITE_VS/FS`** - new per-sprite `aExtra` seed attribute and `uTime` uniform; all shapes moved to
  SDF + fwidth antialiasing with richer interiors: glow (nested bloom + sparkles), double energy ring with
  echo pulse, thin-film soap bubble with Fresnel rim and swirls, domain-warped fbm cloud puffs, faceted
  5-point star, bevelled voxel square with checker/scanlines, exact heart SDF with ink outline, beamed
  notes, faceted gem, wobbling jelly with bubbles/caustics, rotating spiral galaxy, animated flame,
  six-armed snowflake SDF, zigzag lightning bolt, rhombus crystal, cratered crescent, veined leaf and
  flapping blue Morpho / Ulysses butterfly (18 shapes total, ids 0-17).
- **`EXTLOOK_FS`** - new 3D value noise / fbm / Worley toolkit (hash31/hash33, noise3, fbm3, worley3),
  three-light setup (key + fill + warm rim), soft filmic shoulder and upgraded looks: puppy (fur streaks,
  ears, muzzle, eyes, nose, tongue), dino (Worley scales with F2-F1 ridges, domed centres, dorsal plates),
  sushi (fat-marbled salmon band, rice grains, nori wrap, sesame), pizza (melted cheese, blisters,
  jittered 3D-cell pepperoni, crust with flour dusting, basil), karaoke ball (panels, LED equalizer ring,
  speaker grille), frost (Worley cracks + twinkling glints), soap (Fresnel thin-film interference),
  pixel (7x voxel palette grid + scanlines + blinking accent bits), low-poly (per-facet tints, prism
  caustic bands, derivative edge highlights, sparkle glints), donut (wavy icing, torus-angle sprinkles,
  sugar sparkle) and origami (paper fibre, per-facet wash, fold creases with a light catch).
- **`EXT_FILTER_FS`** - rewritten overlays: Vaporwave (striped sun, mountain ridge, perspective neon grid
  with reflections, VHS scanlines/tracking/grain/chroma fringe), Comic Panel (4 rotated CMYK halftone
  screens, paper grain, ink gutters/frame, speed lines, animated BURST layers with glyph strokes),
  Kaleidoscope (six-fold dihedral fold, spectrum rosettes, rings, star bursts, prism glints, mirror seams),
  Brain Freeze (noisy frost vignette, two Voronoi crack layers, 6-armed snowflake SDF cells), Neon
  Overdrive (segmented radial streaks with chromatic ghost, pulse rings, circuit lattice), Pause (two
  centred rounded SDF bars, rotating freeze ring with ticks, brackets, frozen motes), Karaoke (sweeping
  stage spotlights, segmented LED equalizer bars, staff lines, drifting SDF notes) and Fast Forward
  (layered speed lines, chevrons, motion rings, chromatic ghost lines).
- **Extended effects** use the new shapes where it fits: vortices/portals/tornadoes (spiral), fire, meteors
  and volcano (flame), frost coats and snow globes (snowflake), static arcs (bolt), kites and confetti
  (diamond), moons (crescent), maple leaves (leaf), blue butterflies (wing, Morpho/Ulysses style) and lollipops (spiral).
- **Renderer**: `src/ext_render.js` now uploads 17 floats per sprite vertex (adds a 4-float `aExtra`
  attribute at location 4), derives a deterministic per-sprite seed from position/shape/size and passes
  `uTime` to the sprite shader. `aExtra.y` is an optional per-sprite animation rate for puff/cloud
  textures (0 = default); Cloud Nine's cloud sea passes 0.2 so its drifting cloud texture plays 5x slower.
- **Tests**: the shader-check page compiles the upgraded programs (`ext-sprite-billboards`,
  `ext-makeover-looks`, `ext-screen-filters`), and `tests/extended-visuals.test.mjs` verifies the new
  SDF/noise/Worley/thin-film/halftone/VHS techniques, the 18 shape ids, the 17-float sprite layout and the
  README research notes.

### Stereo HUD / full-screen filter eye isolation (Vaporwave etc.)

Debug pass for Vaporwave and the other screen-space HUD effects (Comic Panel, Kaleidoscope, Brain
Freeze, Neon Overdrive, Pause, Karaoke, speed lines, blue Protein-Bar filter, Ooo the colors hue
filter, Nuke flash, plus the Protein Bar / Fan held HUD items):

- **Eye mapping verified** - the XR loop renders each `pose.views` entry with
  `layer.getViewport(view)` -> `gl.viewport(vp.x, vp.y, vp.width, vp.height)` and its own
  `view.transform.inverse.matrix` / `view.transform.position`; no array-order assumption or swap is
  made. `tests/stereo-hud-check.html` renders the real `SceneRenderer` into a side-by-side
  XRWebGLLayer-style framebuffer and verifies (a) a world beacon right of centre projects further
  right in the LEFT eye than in the RIGHT eye (correct stereo order, `beaconL=187.7 > beaconR=181.3`),
  (b) an extended `EXT_SPRITE` billboard sprite right of centre likewise projects further right in
  the LEFT eye (`spriteL=187.7 > spriteR=181.3`), and (c) the Vaporwave filter is present and
  pixel-identical in both eye viewports (`filterMaxDiff=0`). Run it with the local server +
  `%TEMP%\opencode\cdp-eval.mjs` (`http://localhost:8080/tests/stereo-hud-check.html STEREO`).
- **Billboard sprite camera basis** - `EXT_SPRITE_VS` no longer indexes a `uView` matrix in the
  vertex shader: `ext_render.js` uploads explicit per-eye `uCamRight` / `uCamUp` vectors
  (`viewMatrix[0], [4], [8]` and `[1], [5], [9]`) on every `renderView` call (left and right eye),
  matching the `uCamRight` / `uCamUp` convention used by every other billboard batch in `scene.js`.
  Sprite quad positions stay world-space (`aPos + right * UV.x * size + up * UV.y * size * stretch`)
  and project through that eye's `uViewProj`, so extended sprites, karaoke notes, comic bursts and
  other HUD-like world sprites billboard around each eye correctly instead of reusing one eye's
  basis.
- **Per-eye scissor + viewport guard** - `src/main.js` enables a scissor box for the current eye
  after the depth pre-pass (depth.js disables scissor) and passes `eye`, `viewportX/Y/W/H` into
  `renderer.renderView`. `src/scene.js` re-applies `gl.viewport` + `gl.scissor` for the eye and
  `bindFullscreenPass()` rebinds it right before every full-screen HUD/filter pass (Nuke flash, blue
  filter, Ooo the colors, extended `EXT_FILTER` Vaporwave/Comic/Kaleidoscope/...). Screen-space
  filters stay identical in both eyes (no cross-eye bleed, mirror or swap).
- **Held HUD items no longer wipe the other eye's depth** - Protein Bar and Fan are drawn in a
  cleared depth buffer. `gl.clear()` ignores the viewport and only honours the scissor box, so an
  unscissored `gl.clear(gl.DEPTH_BUFFER_BIT)` in one eye would clear the other eye's depth too.
  `clearDepthInEye()` scissor-clips the depth clear to the current eye's rectangle, and
  `renderView` disables the scissor at the end.
- **Extended filter pass** - `src/ext_render.js` re-binds `params.viewportX/Y/W/H` viewport +
  scissor before drawing `EXT_FILTER_VS/FS` and derives `uAspect` from the per-eye viewport
  (`viewportW / viewportH`).
- **Tests** - `tests/stereo-hud.test.mjs` (wired into `npm test`) asserts the per-eye loop mapping,
  viewport/scissor guards, scissored held-item depth clears and `tests/stereo-hud-check.html`
  wiring; README documents the stereo check.

### 3D spatial audio (Web Audio HRTF)

World-positioned sounds use the Web Audio 3D audio API while UI, announcer voice and weapon-shot
sounds stay non-spatial (or at the player):

- **Listener synced to the XR camera/head each frame** - `XRSessionController.updateFrame` derives
  `headUp` from the viewer quaternion (`quatRotate(headQuat, [0, 1, 0])`) alongside `headPos` and
  `headDir`; `onXRFrame` in `src/main.js` calls `audio.updateListener(ctrl.headPos, ctrl.headDir, ctrl.headUp)`
  every animation frame (the desktop loop does the same with the desktop camera). `AudioFx.updateListener`
  normalises the directions and writes `listener.positionX/Y/Z`, `forwardX/Y/Z` and `upX/Y/Z`
  (with a `setPosition` / `setOrientation` fallback for older browsers). The pose is stored before the
  `AudioContext` exists and applied when `unlock()` creates it.
- **PannerNodes: HRTF + inverse distance model** - `AudioFx._spatialOut(pos, bus)` returns the bus
  directly for non-spatial sounds, or creates a `PannerNode` with `panningModel = 'HRTF'`,
  `distanceModel = 'inverse'`, `refDistance = 1.5 m`, `maxDistance = 20 m`, `rolloffFactor = 1.15`,
  position set via `positionX/Y/Z` (or `setPosition`), connected to the bus. Methods accepting an
  optional trailing world position `[x, y, z]` (or `{x, y, z}`): `explode(pos)` /
  `playSynthExplosion(pos)` (routed through `explosionGain`), `pickup(pos)`, `hit(pos)`, `ext(key, def, pos)`,
  `freezeShatter(pos)`, `beerShatter(kind, pos)`, `boing(bounce, pos)`, `basketball(kind, impact, pos)`,
  `dumplingBounce(kind, impact, pos)`, `mushroom(kind, pos)`, `roodookenHit(pos)`,
  `comeoverhereGrab(pos)`, `boomerangCatch(pos)`, `watermelon(pos)`.
- **World-positioned callers** - planet/ship destruction (`destroyShip`, `damagePlanet` impacts,
  projectile/fireball/boomerang/beer/banana/Roodooken/sun/Buzz/Roboto/Lightning kills),
  `collectPowerup` (pickup pos), `damageTarget` in `extended.js` (destroyed target pos), and extended
  weapon effects in `src/extended_update.js` / `src/extended_world.js` (chomps, dragon roar, drinks,
  frost shatter, zap hits, magnet/rope/catch/fling/clack, jelly/bubble pops, frog croaks, meteor impact,
  slot machine reels + jackpot, conga/hip-hop/ragtime/karaoke beats, companions, Kaiju/Samurai strikes,
  quills, wormholes) now pass world positions to `audio.ext(key, {}, pos)`.
- **Non-spatial by design** - `shoot()` and all weapon fire sounds (`extSound(g, wtype, def)` calls
  `g.audio.ext(key, def)` with no position), voice lines (`playVoice` -> `voiceGain`), `missile()`,
  `nuke()`, `nuclear()`, `dance()`/`sakura()`, room-wide Nuke/Annihilator/Imploder blasts and HUD sounds
  connect straight to `master`, so they stay centred at the player.
- **Tests** - `tests/spatial-audio.test.mjs` verifies listener AudioParam/legacy updates, HRTF/inverse
  PannerNode routing for every positional helper, direct-to-master non-spatial routing, and the
  XR/desktop + game/extended caller wiring.

### 6 metallic powerup crystal styles (load-time fix)

Powerup pickups no longer generate 155 per-weapon procedural crystal materials. Every pickup now
spawns as one of exactly **6 smooth environment-mapped metallic crystal styles**:

| Index | Style key | Name | Base metal colour (uColor) | Look |
|---:|---|---|---|---|
| 0 | `gold` | Gold | `[1.0, 0.78, 0.26]` | warm polished gold |
| 1 | `silver` | Silver | `[0.86, 0.88, 0.92]` | neutral bright silver / steel |
| 2 | `blue` | Metallic Blue | `[0.14, 0.42, 0.95]` | deep metallic blue |
| 3 | `purple` | Metallic Purple | `[0.58, 0.22, 0.92]` | metallic violet/purple |
| 4 | `red` | Metallic Red | `[0.92, 0.12, 0.14]` | ruby metallic red |
| 5 | `green` | Metallic Green | `[0.14, 0.74, 0.32]` | emerald metallic green |

Each crystal is chosen **at random** (`randomCrystalStyle(rng)`, uniform 1/6) and independently
activates a random weapon from **#2-#156** (`pickPowerupType()` over the 155 `POWERUP_TYPES` entries,
all weight 1) - the 6 crystal visuals are shared across all 155 weapon activations.

- **`src/shaders.js` (`POWERUP_FS`)** - replaced the huge 15-family procedural texture shader (which
  had grown a 9-tap Gaussian blur = 9 inlined `triPattern` calls and pushed startup shader compile
  time from ~5 s to ~30 s) with a tiny (~2.3 KB) smooth environment-mapped metal shader:
  - smooth geometric normal only (`normalize(vWorldNormal)`), **no bump map, no normal-map texture,
    no procedural noise/patterns**;
  - equirectangular studio environment map (`uEnvMap`) sampled with `textureLod` at mirror (LOD 0),
    grazing (LOD 1.2) and soft studio (LOD 2.4) levels;
  - metallic Fresnel `F0 = mix(vec3(0.04), uColor, 0.94)` with `pow(1.0 - ndv, 5.0)` edge reflection;
  - tinted sharp/soft reflections + broad ambient metal tint + smooth clearcoat key-light glint;
  - the same program still renders chain links, the spear head, sticky bombs and bananas (metal-tinted
    by `uColor`), which no longer upload `uPattern` / `uSeed` / `uAccent`.
- **`src/crystal_textures.js`** - holds `CRYSTAL_STYLES` (the 6 metals), `crystalStyleForIndex`,
  `crystalStyleByKey`, `randomCrystalStyle(rng)` and deterministic fallback `crystalStyleFor(key)`.
- **`src/game.js` (`spawnPowerup`)** + **`src/extended.js` (`spawnExtraPowerupAt`)** - store
  `crystalStyle`, `crystalIndex`, `crystalColor` and set `color`/`crystalColor` to the chosen metal
  colour; `pickPowerupType()` still selects uniformly from weapons #2-#156.
- **`src/scene.js`** - uploads only `uModel`, `uColor` (crystal metal colour) and `uHighlight` per
  crystal (fallback `crystalStyleFor(type)` for manual/legacy pickups); powerup halos use
  `u.crystalColor`.
- **`src/projectile_textures.js`** - now owns its own `PROJECTILE_PATTERN_IDS` / seed hash for the
  extended weapon projectile sprites, independent of the 6 powerup crystals.
- **Tests** - `tests/crystal-textures.test.mjs` checks the 6 styles, uniform random crystal choice,
  uniform 155-weapon activation (#2-#156), random crystal + weapon spawn combination, renderer
  wiring and the tiny env-map-only `POWERUP_FS` (size cap + banned pattern/bump tokens).

### Web research: per-weapon projectile textures (#53-#156)

The 104 extended weapons (#53-#156) draw their projectiles, trails and impact billboards from the shared
`EXT_SPRITE_FS` sprite shader (plus dedicated 3D `EXTOBJ_FS` / `EXTANIMAL_FS` / `EXTPLANT_FS` meshes for
bowling/coconut/beach-ball/gumball/pumpkin/asteroid/eel/frog/fish/plant weapons, which already carry
material-specific procedural textures). To make every extended weapon's projectile read as its own
material instead of only a tinted sprite, each key in #53-#156 now carries a per-weapon procedural surface
texture overlay:

| Research source | Technique | Applied to projectiles |
| --- | --- | --- |
| MySimulator, *Procedural Textures in GLSL* (<https://www.mysimulator.uk/content/articles/procedural-textures.html>) | value noise, fBm, Worley F1/F2 cells, domain warping | `projectilePat` in `EXT_SPRITE_FS`: wood rings + grain, brushed-metal streaks, hammered dimples, staggered reptile/fish scales, magma cracks, frost cracks/rime/glints, water caustics/bubbles, confection swirls/sprinkles, nebula/stars, circuit traces, origami folds/fibres, petals/veins, combed fur, gem facets/glints, energy filaments |
| The Book of Shaders / Inigo Quilez (<https://thebookofshaders.com/>) | domain warping and cosine palettes | animated magma/energy filaments, cosmic warps, accent colour spectrum and thin-film rim tint |
| 4rknova, *Implementing a foil sticker effect* (<https://www.4rknova.com/blog/2025/08/30/foil-sticker>) | clearcoat/Fresnel/iridescence sense of layered surface + highlight | accent tint blend, roughness-controlled rim spectrum and glints |
| AI Game Dev, *Visual readability in games* (<https://aigamedev.ai/tutorials/visual-readability-in-games>) + Blacksteinn stylized weapons (<https://blacksteinn.artstation.com/blog/category/6>) | preserve silhouette/value contrast, use material storytelling + glow | overlay is applied only inside the existing SDF shape alpha (`vExtra.z > 0.5`), with contrast-preserving shading and pulsing emissive motifs |

- **`src/projectile_textures.js`** (new) - explicit `PROJECTILE_STYLES` table for all 104 extended weapon
  keys (#53-#156), mapping each to one of the 15 procedural families (`energy`, `brushed`, `circuit`,
  `cosmic`, `aqua`, `magma`, `confection`, `hammered`, `bloom`, `wood`, `frost`, `fur`, `gem`, `scale`,
  `origami`), with `projectilePatternFor(key)`, `projectileSeedFor(key)` and `projectileStyleFor(key)`
  (original 52 weapons return pattern 0 so their existing sprites stay unchanged).
- **`src/extended.js`** - `fx()` tags each sprite record with `pattern` / `patternSeed` from the active
  `ext.fxWeapon` context.
- **`src/extended_update.js`** - `updateProjectiles()` and `buildProjectileAndWeatherVis()` set
  `ext.fxWeapon = p.key` around each projectile so every projectile, trail, trail-puff, stamp and impact
  sprite gets the firing weapon's texture family, then restore the previous context.
- **`src/ext_render.js`** - writes `pattern` + `patternSeed` into the previously unused `aExtra.z` /
  `aExtra.w` sprite-vertex channels (same 17-float vertex layout, no buffer growth).
- **`src/ext_shaders.js`** - `EXT_SPRITE_FS` adds `projWorley` + `projectilePat` (15 families) and
  composites the accent tint, height occlusion/bump shading, emissive motif and rim spectrum inside the
  sprite silhouette before the premultiplied output.
- **Tests** - `tests/projectile-textures.test.mjs` verifies the 104-weapon table, original-52 isolation,
  fx/renderer/shader wiring and README research notes; `tests/shader-check.html` compiles
  `ext-sprite-billboards` (`EXT_SPRITE_VS/FS`).

### Debugging & efficiency pass

A fuzz/matrix pass (every powerup fired in many aiming/target configurations with per-frame checks on
every sprite and state field) found and fixed these issues, then trimmed per-frame work:

- **Ball Lightning** initialised its spin field from `undefined` (`undefined += dt` produced a `NaN`
  `rot`); `spawnLinear` now defaults `rot` to `0`.
- **Ice Cream Bar** scheduled its three "chomp" puffs with `g.x` / `g.z` (the game object has neither),
  so those sprites were emitted at `NaN` coordinates; the timers now carry the aimed bite spot.
- **Noodles the Goose / Purrcy the Cat** started with no `barkPulse` / `batPulse`, producing a `NaN`
  beak stretch and a `NaN` bat pulse (`Math.max(undefined, 0.6)`); both are initialised and guarded.
- **Frog Rain** decremented its croak timer inside the per-frog loop, so a full pond croaked dozens of
  times a second; the timer now ticks once per frame (about one croak every 0.8-1.6 s).
- **Comic Panel** could leave a stale `ext.comicBurst` record after its filter expired; it is cleared
  when the filter ends.
- **Frisbee / Boomerang Missiles ammo**: catching a returning shot added +1 ammo without checking the
  weapon's cap, so picking up a fresh crystal (or cycling back to the weapon) while an earlier disc was
  still in flight pushed the counter above 3 (e.g. "Frisbee x4"). Refunds now go through a shared
  `refundAmmo()` helper that never raises ammo above the weapon's starting count.
- **Pause Button** used to rebuild only projectile/weather sprites while frozen, so gardens, companions
  and other world visuals vanished for the pause; the previous frame's full sprite list is now kept
  frozen (and the renderer cache stays valid).
- **Efficiency**: sprite records are pooled and reused between frames instead of allocating hundreds of
  objects per frame; the renderer caches the built/uploaded sprite buffer by `ext.visVersion` and the
  current `ext` (in XR the second eye reuses the first eye's upload); makeover scratch arrays, quad UVs,
  weather emit rates and the camera `viewBasis` are reused/cached instead of rebuilt every frame;
  target-effect and constellation updates no longer allocate temporary arrays each frame.
- **Regression tests**: `tests/extended.test.mjs` covers the finite projectile/sprite data, the frozen
  pause visuals, the cleared comic burst and the Frog Rain croak cadence alongside the 104-weapon suite.

### 3D plant props: Maple Tree, Willow Tree, Coral Reef and Cactus

The extended arsenal's trees and gardens used to be stacks of flat billboard sprites. They are now real
vertex-coloured 3D meshes built procedurally in `src/ext_plants.js` and drawn with the `EXTPLANT`
program (`EXTPLANT_VS`/`EXTPLANT_FS` in `src/ext_shaders.js`) - the same approach used by the Sakura
cherry-blossom tree:

- **Maple Tree** (`buildMapleTreeMesh`): curving bark trunk, six main limbs with twigs and 24 lumpy
  red / orange / gold foliage clusters.
- **Willow Tree** (`buildWillowTreeMesh`): gnarled grey-bark trunk, six arching limbs and green crown
  mounds plus 18 drooping vine strands studded with leafy buds.
- **Coral Reef** (`buildCoralReefMesh`): rocky base, five branching corals with glowing tips, three sea
  fans, five anemones with tentacles and three tube sponges.
- **Cactus** (`buildCactusMesh`): ribbed column with two arms, pale spines and a pink blossom crown.
- **Renderer** (`src/ext_render.js`): `initExtRenderer` uploads the four meshes (pos3, normal3, colour3,
  material id) and `drawExtRenderer` draws `ext.trees` and `ext.gardens` with depth write/test before the
  transparent sprite pass. Growth scales mirror the world timers (trees 1 s, gardens 0.6 s) and the
  props fade out over their last 1.2 s. No RNG calls were added: placement yaw is derived from each
  prop's existing seed.
- **EXTPLANT shader materials** (`aPart`): 0 bark (matte streaks), 1 foliage / vines (wrapped diffuse,
  smooth-noise leaf clumps and crevices, sunlit flecks, rim), 2 blossom / flower / coral tips / anemones
  (soft glow + pulse), 3 cactus skin (vertical rib grooves, mottling, areole speckles, waxy sheen),
  4 coral body (smooth cellular pores, tiny speckles, bioluminescent rim). Foliage, vines, blossoms and
  coral bodies sway gently in the vertex shader (`uSway`, `uHeight`).
- **Ambience sprites kept**: falling maple samaras + leaf pile, floating maple motes, willow fireflies,
  coral fish + rising bubbles, cactus flower glow + pollen.
- **Tests**: `tests/extended-visuals.test.mjs` validates the four meshes (finite attributes, unit
  normals, material ids, heights / volumes, willow vine depth, coral / cactus material mix), the plant
  matrix helpers and the EXTPLANT shader tokens; `tests/shader-check.html` compiles `ext-plant-meshes`.

### 3D thrown / bouncing objects and the ribbed cactus

The round-ish extended projectiles that used to be stacks of 2D glow/dot sprites are now real
procedural 3D objects, built in `src/ext_objects.js` and shaded by the `EXTOBJ` program
(`EXTOBJ_VS`/`EXTOBJ_FS`, selected by `uKind` 0-8 in `src/ext_shaders.js`):

| Kind | Object (weapons) | 3D geometry | Procedural material |
|---:|---|---|---|
| 0 | Bowling Ball (`bowlingball`) | 40x28 sphere with three real indented drilled finger/thumb holes | Galaxy marble swirl from turbulence + sine bands, tiny star flecks, dark hole walls with rim glint, strong lacquer highlight + Fresnel sheen |
| 1 | Coconut (`coconut`) | Lumpy displaced ellipsoid husk (34x24) | Anisotropic coir fibre streaks in cocoa/tan/straw, dry rim fuzz, three dark germination "eyes" with raised rims |
| 2 | Cracked Coconut (`coconutHalf`) | Thick hemispherical bowl: outer husk, inner flesh, cut rim (parts 0/1/2) | Brown fibres outside, ridged wet white flesh with sheen inside, layered shell rim |
| 3 | Beach Ball (`beachball`) | 30x20 sphere | Six alternating vinyl panels, white polar caps + air valve, seam creases, plastic gloss and rim light |
| 4 | Gumball (`gumballmachinegun`, `gumballshower`) | 16x11 glossy sphere | Marbled candy swirl tinted by the projectile colour, candy specular + Fresnel rim; shower pieces fade out over 1.2 s |
| 5 | Pumpkin (`pumpkin`) | Squat 10-ribbed sphere (40x24, ribs as real section modulation) + curved woody stem | Orange rind with rib grooves, mottling, pores, sheen, carved jack-o'-lantern eyes + jagged mouth with pulsing ember glow |
| 6 | Asteroid (`asteroid`, `asteroidShard`) | Lumpy displaced rock from domain-warped value noise + ridged creases (26x18) | Layered rock palette from fBm, strata bands, dark crevices, 3D cellular impact craters with raised rims |
| 7 | Volcano (`volcano` world prop) | **Open-topped cone**: displaced basalt outer flank (32x12), descending inner crater wall (32x8), rounded irregular crater rim lip (32x3) and a molten lava pool disc at the bottom (32x3); parts 0 flank / 1 inner wall / 2 rim lip / 3 lava pool | Dark basalt strata + ash mottling, glowing lava rivulets running down the flanks, hot cracked crater walls, scorched ember-lit rim, and an animated churning lava pool visible through the open top |
| 8 | Slot Machine (`slotmachine` world prop) | **Traditional 3D cabinet**: red lacquer lower cabinet, side pillars, window frame, coin tray + slot, marquee housing with gold crown, gold marquee frame + 16 warm bulbs, glowing 777 sign face, three separate cylindrical reel drums (36 segments, symbols around the drum) and a chrome side lever with red knob. Parts 0 cabinet / 1-3 reels / 4 lever arm / 5 gold trim / 6 bulbs / 7 dark interior+tray / 8 lever knob / 9 777 sign. `EXTOBJ_VS` spins the reels (`uReelSpin` vec3) and swings the lever (`uLever`) | Red lacquer with grain + gold pinstripes and clearcoat gloss, polished gold trim, chrome lever, glossy red knob, warm chasing marquee bulbs, and cream reel strips painted with six SDF symbols per drum: red lucky **7** (at front/payline when reel angle = 0), BAR plaque, cherries, golden bell, cyan diamond, lemon with leaf. Reels spin fast and decelerate to stop left → centre → right on **7-7-7** (`src/slot_machine.js`: 4/5/6 whole turns, stops at 1.65/2.05/2.45 s); the jackpot payout (planet reroll + shuffle + 3 bonus crystals + gold burst) fires when the third reel lands, exactly like a real machine |

- **Renderer** (`src/ext_render.js`): `initExtRenderer` compiles the `ext-obj` program and uploads the
  nine meshes (pos3 + normal3 + part1); `drawExtRenderer` draws ball-mode projectiles, Gumball Shower
  pieces, the Volcano cone and the Slot Machine cabinet with depth write/test before the transparent
  sprites. Matrices are `T * Ry(yaw) * Rx(spin) * S(radius)` from `writeExtObjectMatrix` (reusing one
  scratch Float32Array); the 2D body sprites for these behaviours (and gumball shower pieces) were
  removed from `src/extended_update.js` while the physics, collisions and gameplay are untouched. The
  Volcano's old billboard `SHAPE.tri` + `SHAPE.puff` cone sprites in `src/extended_world.js` are gone:
  `ext.volcano` drives the 3D mesh (grow-out / shrink scaling + end fade) while the lava fountain, ash
  plume and lava bombs keep using sprites/balls. The Slot Machine is likewise a real 3D world prop:
  `ext.slotMachine` is spawned on the floor 1.15 m ahead of the player facing them, grows in, pulls its
  lever, spins the reels to 777, bursts gold/coin sprites during the celebration and leaves after 4.8 s
  (`src/slot_machine.js` holds the shared timing/pose helpers: `SLOT_MACHINE`, `slotReelAngles`,
  `slotShows777`, `slotLeverAmount`, `slotMachineScale`).
- **Cactus is a real ribbed 3D object like the mushroom toadstools**: `buildCactusMesh` in
  `src/ext_plants.js` now sweeps ribbed tubes along the main column and both bent arms — each section
  radius is modulated by `cos(8 * angle)` so rib crests are true surface geometry with finite-difference
  normals and baked crest/groove vertex colours — plus rounded ribbed crowns, crest-aligned areole spine
  clusters, a ruffled 8-petal pink blossom and golden centre. `EXTPLANT_FS` material 3 adds staggered
  yellow areole dots on the crests, waxy mottling, pale spine specks, a red-brown base blush and a
  cuticle sheen. (The 3D mushroom toadstools remain in `buildMushroom` / `MUSHROOM_VS/FS`.)
- **Why these and what else**: the converted set covers every extended weapon whose visual was a
  prominent solid round/rock body (bowling ball, coconut, beach ball, gumballs, pumpkin, asteroid).
  Other weapons keep their existing sprites/shaders deliberately: bubbles already use an iridescent
  thin-film billboard shader that reads well as glass, explosions/fireballs are pure effects, and the
  remaining solid candidates would add many per-frame draw calls for small visual gain — good next
  candidates if wanted later are the sticky `bubblegum` / `coconut`-style treats (3D bubblegum and
  marshmallow), `hotpotato`, torpedoes, fizzysoda cans / champagne bottles and the Lucky Cat shower
  figurines.
- **Web research used**:
  - *Procedural Textures in GLSL* (MySimulator): turbulence-driven marble (`sin(y * k + turb * m)`) and
    Inigo Quilez domain warping -> bowling-ball swirl, asteroid domain warp.
  - Bowling-ball reference (Grab3D CC0 model description): glossy shell with sky-blue marble swirl and
    three drilled grip holes with rounded rims and dark inner walls.
  - Coconut references (PicRush visual guide, CGTrader model, coir-fibre material notes): shaggy coarse
    brown coir fibres over a woody shell, three germination pores ("eyes"), hard shell protecting white
    meat -> husk fibres + eyes + bowl with thick shell and wet flesh.
  - Cactus references (robocn cactus notes, saguaro/barrel cactus guides): ribbed stems where ribs are a
    modulation of the section radius and areoles/spine clusters sit on the crests -> ribbed sweep
    geometry + crest-aligned spines/dots.
  - Asteroid references (Topicrooms procedural asteroid in BlinkScript, Urho3D forum, Blender crater
    tutorials): start from a sphere/icosahedron, displace with ridged fBm + domain warp, carve craters
    via cellular/Voronoi fields -> displaced mesh + 3D crater cells in the shader.
- **Tests**: `tests/extended-visuals.test.mjs` adds a dedicated test for the nine object meshes (finite
  attributes, unit normals, part ids, bowling-ball hole indentation, coconut-half bowl parts, pumpkin
  stem/ribs, asteroid lumpiness, volcano open-top rim radius/hollow crater/normal orientation, slot
  machine height/floor contact/reel drum axes/side lever, behaviour-to-kind mapping and object matrix
  orthonormality) plus slot machine spin helpers (lever pull, sequential reel stops, 777 rest angles,
  scale); the shader checks cover `EXTOBJ` tokens; `tests/shader-check.html` compiles `ext-3d-objects`.
  `tests/extended.test.mjs` verifies the deferred 777 jackpot payout (no reroll/crystals while spinning,
  reroll + shuffle + 3 bonus crystals once the third reel lands, prop removed after the celebration).

### 3D animals: Noodles the Goose, Purrcy the Cat, Kaiju, the Samurai and the rest

Every animal character and the Samurai actor are now real animated 3D models like Roboto and Charlie
the bulldog (whose meshes/shaders stay unchanged in `buildRoboto` / `ROBOTO_VS/FS` and
`buildCharlie` / `CHARLIE_VS/FS`). The companion goose and cat, the giant Kaiju, the armoured
Samurai, Slippery Eel, Lucky Cat Shower figurines, Frog Rain frogs and Coral Reef's tiny fish are
built in `src/ext_animals.js` and drawn by the `EXTANIMAL` program (`EXTANIMAL_VS/FS`, `uKind` 0-7):

| Kind | Animal (weapon / source) | 3D mesh | Vertex animation + procedural material |
|---:|---|---|---|
| 0 | Noodles the Goose (`noodlesgoose`) | Plump white body, curled neck + head, folded wing parts, upturned tail feathers, upper + hinged lower beak, orange legs + webbed feet, dark glossy eyes | Waddle legs + wing lift + lower beak opens on honk (`uMouth`) + neck sway (`uWalk`); feather streak/grain shading, glossy eyes, orange beak/feet |
| 1 | Purrcy the Cat (`purrcycat`) | Tuxedo cat body, chest bib, head, cone ears with pink inners, muzzle + pink nose, green eyes with slit pupils, whiskers, four legs + white paws, raised batting paw part and curling tail | Tail swishes (`uWag`/time), batting paw lifts and swipes on `batPulse`, ear twitch; blue-black fur sheen, glossy green eyes, cream/white fur |
| 2 | Kaiju (`kaiju`) | Bipedal giant lizard > 1 m tall: torso, five cream belly plates, neck, head, brow ridges, snout, amber eyes, hinged lower jaw + tongue + teeth, teal dorsal plates down the spine and tail, tiny arms, two stomping legs with ivory claws | Stop-motion walk step (`uWalk` alternates legs), jaw chomps open on `uMouth` (`chompPulse`), swaying tail; scaly noise skin + dark back stripes, banded belly, teal plates |
| 3 | Slippery Eel (`slipperyeel`) | Serpentine body tube tail-to-head, head + snout, glossy eyes, orange dorsal fin ridge, pectoral fins | Serpentine swimming wave strongest at the tail; velocity-aligned matrix (`writeExtEelMatrix` yaw + pitch); wet teal skin with dark spots, cream belly, strong glossy highlights |
| 4 | Lucky Cat Shower (`luckycatshower`) | Seated golden maneki-neko: body, chest, head, ears with pink inner, muzzle, pink nose, dark eyes, red collar ring, embossed koban coin + bell, resting paw, feet, raised waving paw part, curled tail | Raised paw waves around its shoulder (`uMouth` from `sin(time*7 + wave)`); golden ceramic mottling + gloss, cream accents, glossy red collar, embossed coin |
| 5 | Frog Rain (`frograin`) | Squat frog body, back hump, head, bulging eye bumps + glossy eyes, cream throat/belly, front legs/feet, folded back legs + webbed feet | Airborne stretch during hops; wet green mottled skin with dark spots, glossy eyes |
| 6 | Coral Reef fish (`coralreef`) | Streamlined body, tail fin, dorsal fin, pectoral fins, glossy eyes | Tail-swish swim wave; striped body + fins tinted by `uColor` (alternating gold/cyan fish circling each 3D reef) |
| 7 | Samurai (`samurai`) | Roboto-style flat-shaded humanoid ~1.75 m tall: steel-blue lacquered cuirass (`do`) with layered plates + gold `mon`, crimson `obi` sash and lacing, a three-tiered `sode` shoulder guard on each side, `kusazuri` skirt plates, hakama-clad legs with lacquered shin guards + sandals, bent left arm, raised right sword-arm holding a curved three-segment katana (hilt, gold `tsuba` + `fuchi`, blade), dark `menpo` face mask with glowing eye slits, rounded `kabuto` helmet bowl with flared three-tier `shikoro` neck guard and a golden crescent `kuwagata` crest | Marching legs + counter-swinging left arm (`uWalk` from `walkPhase`), sword arm + hilt + blade rotate around the shoulder pivot from raised overhead to a forward-down chop on `uMouth` (`armSwing` 0 -> 1 over 0.16 s at `strikeTime`), upper body bows forward around the waist on `uWag` (`bow` after `strikeTime + 0.3 s`), then `turn` (0 -> 1) spins it around with reversed-then-forward stride to march away; glossy urushi lacquer + noise grain, woven crimson silk, polished gold, indigo cloth weave, folded-steel blade with `hamon` wave + mirror sheen, pulsing eye slits |

- **Renderer** (`src/ext_render.js`): `initExtRenderer` compiles the `ext-animal` program and uploads
  the eight meshes; `drawExtRenderer` draws companions, the Kaiju and Samurai actors, eel projectiles,
  Lucky Cat Shower pieces, Frog Rain frogs and Coral Reef fish with depth write/test before the
  transparent billboard sprites. The old sprite stacks for the goose, cat, Kaiju, Samurai, eel, lucky
  cats, frogs and coral fish were removed from `src/extended_world.js` / `src/extended_update.js`; only
  their sound-effect ripples/notes, stomp rings, the Samurai's white slash ring / bow glint and smoke
  puffs (plus the flying planet halves) remain as sprites. Animation state (`walkStep`, `chompPulse`,
  `walkPhase`, `armSwing`, `bow`, `turn`, `barkPulse`/`batPulse`, eel velocity) lives on the existing gameplay
  objects, so physics, AI and all weapon behaviour are unchanged. Other characters were already 3D:
  Roboto (`buildRoboto` / `ROBOTO_VS/FS`), Charlie the dog, Buzz Swarm bees (`buildBee`), Flood
  fish/dolphins (`buildFish`/`buildDolphin`) and the Kitty / Puppy / Dino World planet makeovers (3D
  planet spheres with procedural shaders).
- **Tests**: `tests/extended-visuals.test.mjs` validates all eight meshes (finite attributes, unit
  normals, vertex colours, material parts, heights / lengths / spans, the Samurai's height, shoulder
  span, katana height, shoulder-pivot arm, grounded legs and raised left arm), the animal/eel matrix
  helpers and the `EXTANIMAL` shader tokens (including the Samurai vertex-animation and material
  branches), and checks the sprite stacks are gone from the update code; `tests/shader-check.html`
  compiles `ext-animals`; `tests/extended.test.mjs` checks the Samurai's `walkPhase` / `armSwing` /
  `bow` / `turn` animation state through approach, slice, bow, turn and exit.

### Blue butterfly texture research (Butterfly Swarm)

Web research into real blue butterflies (Blue Morpho, Ulysses swallowtail and common blue / azure)
drove a full redesign of `SHAPE.wing` (shape 17 in `EXT_SPRITE_FS`) and the Butterfly Swarm visuals:

- **Sources**:
  - ButterflyIdentification *Ulysses (Papilio ulysses)*: luminous blue over the inner two-thirds of
    both wings sharply cut off by a wide velvety black border, fine black lines along the veins breaking
    the blue into wedges, one broad spoon-shaped tail on each hindwing; the blue is structural
    (layered ridges in the scales, not pigment).
  - Blue Morpho appearance / structural colour guides (WeAreArt, ButterflyBoogie, BioExplorer, PMC
    Morpho iridescence study): brilliant iridescent blue upper wings shading through blue-violet with
    black edges, black body with small white head spots, clubbed antennae, brown underside with
    eyespots (the "flash and dazzle" resting-vs-flying switch).
  - Blue butterfly species ID guide: large Blue Morpho (iridescent blue, black margins) and small pale
    blue Spring Azure / common blue.
- **Shader (`EXT_SPRITE_FS` shape 17)**: symmetric swept forewings + rounder hindwings + spoon tails
  built from SDF lobes with `fwidth()` AA; electric-azure -> royal-blue -> deep-indigo structural blue
  with a drifting cyan/violet iridescent flash and fine scale-ridge striations; wide velvety black
  outer border and dark fringe; radiating black veins from each wing root plus discal-cell loops;
  pearly white spots along the forewing apex and hindwing margin; near-black chitin body with tiny
  white head spots; clubbed antennae; a `fold` foreshortening animates the wing flap. The old rainbow
  `spectrum()` colouring was removed from this shape.
- **Swarm (`src/extended_world.js`)**: the 24 butterflies use a blue Morpho / Ulysses / azure palette
  (`BLUE_BUTTERFLY_COLORS`), are slightly larger at 1:1 aspect, share a flap phase, carry tiny pale-blue
  structural glints on every fourth butterfly, and scatter in a blue burst.
- **Tests**: `tests/extended-visuals.test.mjs` asserts the blue-butterfly shader tokens, the blue
  palette and removal of the old rainbow palette, and the README research sources.

