// Synthesized UI/gameplay sound effects plus pre-calculated sample files:
// female-voice weapon announcements (every weapon), four fireball explosion
// recordings, the unique Annihilator nuclear explosion, the homing-missile
// launch, minigun rounds and the pump-action shotgun blast.

import { DANCE_BPM, DANCE_DURATION } from './dance.js';
import { DISCO_BPM, DISCO_BARS, DISCO_LOOP_SECONDS } from './disco.js';

// Pre-calculated female-voice weapon announcement lines (PCM WAV, generated
// by scripts/generate-voice.ps1) — one for EVERY weapon in WEAPONS: played when
// a powerup is collected and whenever the gamepad "A" button cycles weapons.
export const VOICE_LINES = {
  blaster: 'audio/voice/blaster.wav',
  shotgun: 'audio/voice/shotgun.wav',
  supershotgun: 'audio/voice/supershotgun.wav',
  machinegun: 'audio/voice/machinegun.wav',
  duallasers: 'audio/voice/duallasers.wav',
  quadlaser: 'audio/voice/quadlaser.wav',
  sinewavenator: 'audio/voice/sinewavenator.wav',
  starpower: 'audio/voice/starpower.wav',
  fan: 'audio/voice/fan.wav',
  powerspray: 'audio/voice/powerspray.wav',
  homing: 'audio/voice/homing.wav',
  triplemissile: 'audio/voice/triplemissile.wav',
  flamethrower: 'audio/voice/flamethrower.wav',
  banana: 'audio/voice/banana.wav',
  comet: 'audio/voice/comet.wav',
  watermelon: 'audio/voice/watermelon.wav',
  stickybomb: 'audio/voice/stickybomb.wav',
  basketball: 'audio/voice/basketball.wav',
  airbrush: 'audio/voice/airbrush.wav',
  imploder: 'audio/voice/imploder.wav',
  mushroom: 'audio/voice/mushroom.wav',
  lightning: 'audio/voice/lightning.wav',
  fart: 'audio/voice/fart.wav',
  beer: 'audio/voice/beer.wav',
  proteinbar: 'audio/voice/proteinbar.wav',
  cupid: 'audio/voice/cupid.wav',
  boomerang: 'audio/voice/boomerang.wav',
  flood: 'audio/voice/flood.wav',
  snow: 'audio/voice/snow.wav',
  rain: 'audio/voice/rain.wav',
  kitty: 'audio/voice/kitty.wav',
  roodooken: 'audio/voice/roodooken.wav',
  comeoverhere: 'audio/voice/comeoverhere.wav',
  wind: 'audio/voice/wind.wav',
  rift: 'audio/voice/rift.wav',
  spin: 'audio/voice/spin.wav',
  dance: 'audio/voice/dance.wav',
  ascension: 'audio/voice/ascension.wav',
  sakura: 'audio/voice/sakura.wav',
  disco: 'audio/voice/disco.wav',
  glitch: 'audio/voice/glitch.wav',
  misterfreeze: 'audio/voice/misterfreeze.wav',
  buzzswarm: 'audio/voice/buzzswarm.wav',
  roboto: 'audio/voice/roboto.wav',
  cubeworld: 'audio/voice/cubeworld.wav',
  abundance: 'audio/voice/abundance.wav',
  ooocolors: 'audio/voice/ooocolors.wav',
  slowmotion: 'audio/voice/slowmotion.wav',
  annihilator: 'audio/voice/annihilator.wav',
  charlie: 'audio/voice/charlie.wav',
  dumpling: 'audio/voice/dumpling.wav',
  nuke: 'audio/voice/nuke.wav',
  // Extended arsenal (104 weapons, concepts #53-#156).
  echoblaster: 'audio/voice/echoblaster.wav',
  bubbleshotgun: 'audio/voice/bubbleshotgun.wav',
  dragonbreathshotgun: 'audio/voice/dragonbreathshotgun.wav',
  gumballmachinegun: 'audio/voice/gumballmachinegun.wav',
  helixlasers: 'audio/voice/helixlasers.wav',
  orbitlasers: 'audio/voice/orbitlasers.wav',
  zigzagzapper: 'audio/voice/zigzagzapper.wav',
  moonpower: 'audio/voice/moonpower.wav',
  vacuum: 'audio/voice/vacuum.wav',
  frostspray: 'audio/voice/frostspray.wav',
  boomerangmissiles: 'audio/voice/boomerangmissiles.wav',
  carouselmissiles: 'audio/voice/carouselmissiles.wav',
  frostthrower: 'audio/voice/frostthrower.wav',
  hotpotato: 'audio/voice/hotpotato.wav',
  asteroid: 'audio/voice/asteroid.wav',
  coconut: 'audio/voice/coconut.wav',
  magnetbomb: 'audio/voice/magnetbomb.wav',
  bowlingball: 'audio/voice/bowlingball.wav',
  stickergun: 'audio/voice/stickergun.wav',
  gravityflip: 'audio/voice/gravityflip.wav',
  cactus: 'audio/voice/cactus.wav',
  staticcling: 'audio/voice/staticcling.wav',
  sneezecloud: 'audio/voice/sneezecloud.wav',
  champagne: 'audio/voice/champagne.wav',
  icecreambar: 'audio/voice/icecreambar.wav',
  heartbreaker: 'audio/voice/heartbreaker.wav',
  frisbee: 'audio/voice/frisbee.wav',
  cloudnine: 'audio/voice/cloudnine.wav',
  hailstorm: 'audio/voice/hailstorm.wav',
  frograin: 'audio/voice/frograin.wav',
  puppy: 'audio/voice/puppy.wav',
  risingdragon: 'audio/voice/risingdragon.wav',
  yoyo: 'audio/voice/yoyo.wav',
  bubblebreeze: 'audio/voice/bubblebreeze.wav',
  wormhole: 'audio/voice/wormhole.wav',
  wobbletop: 'audio/voice/wobbletop.wav',
  congaline: 'audio/voice/congaline.wav',
  descent: 'audio/voice/descent.wav',
  mapletree: 'audio/voice/mapletree.wav',
  karaoke: 'audio/voice/karaoke.wav',
  pixelate: 'audio/voice/pixelate.wav',
  misterjelly: 'audio/voice/misterjelly.wav',
  butterflyswarm: 'audio/voice/butterflyswarm.wav',
  kaiju: 'audio/voice/kaiju.wav',
  donutworld: 'audio/voice/donutworld.wav',
  gumballshower: 'audio/voice/gumballshower.wav',
  vaporwave: 'audio/voice/vaporwave.wav',
  fastforward: 'audio/voice/fastforward.wav',
  bigbang: 'audio/voice/bigbang.wav',
  noodlesgoose: 'audio/voice/noodlesgoose.wav',
  sushi: 'audio/voice/sushi.wav',
  volcano: 'audio/voice/volcano.wav',
  ricochetblaster: 'audio/voice/ricochetblaster.wav',
  peppershotgun: 'audio/voice/peppershotgun.wav',
  porcupineshotgun: 'audio/voice/porcupineshotgun.wav',
  sewingmachinegun: 'audio/voice/sewingmachinegun.wav',
  chopsticklasers: 'audio/voice/chopsticklasers.wav',
  netlasers: 'audio/voice/netlasers.wav',
  coilspring: 'audio/voice/coilspring.wav',
  pulsarpower: 'audio/voice/pulsarpower.wav',
  bellows: 'audio/voice/bellows.wav',
  soapspray: 'audio/voice/soapspray.wav',
  torpedoes: 'audio/voice/torpedoes.wav',
  dartboarddarts: 'audio/voice/dartboarddarts.wav',
  marshmallowmelter: 'audio/voice/marshmallowmelter.wav',
  slipperyeel: 'audio/voice/slipperyeel.wav',
  meteorcluster: 'audio/voice/meteorcluster.wav',
  pumpkin: 'audio/voice/pumpkin.wav',
  bubblegumbomb: 'audio/voice/bubblegumbomb.wav',
  beachball: 'audio/voice/beachball.wav',
  tattoogun: 'audio/voice/tattoogun.wav',
  repulsor: 'audio/voice/repulsor.wav',
  coralreef: 'audio/voice/coralreef.wav',
  balllightning: 'audio/voice/balllightning.wav',
  burp: 'audio/voice/burp.wav',
  fizzysoda: 'audio/voice/fizzysoda.wav',
  energygel: 'audio/voice/energygel.wav',
  matchmakerarrow: 'audio/voice/matchmakerarrow.wav',
  chakram: 'audio/voice/chakram.wav',
  trampolinefloor: 'audio/voice/trampolinefloor.wav',
  snowglobe: 'audio/voice/snowglobe.wav',
  candyrain: 'audio/voice/candyrain.wav',
  dinoworlds: 'audio/voice/dinoworlds.wav',
  meteorfist: 'audio/voice/meteorfist.wav',
  lasso: 'audio/voice/lasso.wav',
  kitestorm: 'audio/voice/kitestorm.wav',
  kaleidoscope: 'audio/voice/kaleidoscope.wav',
  tornadotot: 'audio/voice/tornadotot.wav',
  breakdancebattle: 'audio/voice/breakdancebattle.wav',
  bungeejump: 'audio/voice/bungeejump.wav',
  willowtree: 'audio/voice/willowtree.wav',
  planettalentshow: 'audio/voice/planettalentshow.wav',
  lowpoly: 'audio/voice/lowpoly.wav',
  misterbubbles: 'audio/voice/misterbubbles.wav',
  fireflylanterns: 'audio/voice/fireflylanterns.wav',
  samurai: 'audio/voice/samurai.wav',
  origamiworld: 'audio/voice/origamiworld.wav',
  luckycatshower: 'audio/voice/luckycatshower.wav',
  comicpanel: 'audio/voice/comicpanel.wav',
  pausebutton: 'audio/voice/pausebutton.wav',
  slotmachine: 'audio/voice/slotmachine.wav',
  purrcycat: 'audio/voice/purrcycat.wav',
  pizzaparty: 'audio/voice/pizzaparty.wav',
  meteorstrike: 'audio/voice/meteorstrike.wav',
};

// Four pre-calculated fireball explosion effects (16-bit stereo PCM WAV,
// 44.1 kHz, generated by scripts/generate-explosions.mjs). A random one is
// played (with a slight random pitch shift) for every explosion.
export const EXPLOSION_FILES = [
  'audio/sfx/explosion1.wav',
  'audio/sfx/explosion2.wav',
  'audio/sfx/explosion3.wav',
  'audio/sfx/explosion4.wav',
];

// Global (master) audio volume: 50% (0.5 linear gain). Every sound — voices,
// explosions, weapons, chimes, synth effects — routes through this master bus
// into the audio destination. (It was already 0.5, i.e. 50%, not 100%.)
export const MASTER_GAIN = 0.5;

// Explosion bus gain (into the 50% global master). Was 1.35; halved to 0.675
// so the explosion sound effects are 50% quieter.
export const EXPLOSION_GAIN = 1.35 * 0.5;

// Pre-calculated realistic missile launch (16-bit stereo PCM WAV, 44.1 kHz,
// generated by scripts/generate-missile.mjs). Played ONLY by the homing
// missile weapon's launch event (AudioFx.missile()).
export const MISSILE_FILE = 'audio/sfx/missile-launch.wav';
export const MISSILE_GAIN = 1.0;

// Pre-calculated realistic minigun round (single shot of the rotary cannon,
// 16-bit stereo PCM WAV, 44.1 kHz, 0.3 s; generated by
// scripts/generate-minigun.mjs). Played ONLY by the machine gun when firing
// (every 0.085 s, so the overlapping rounds form the classic "brrrt").
export const MINIGUN_FILE = 'audio/sfx/minigun-shot.wav';
export const MINIGUN_GAIN = 0.8;

// Pre-calculated realistic pump-action shotgun blast (16-bit stereo PCM WAV,
// 44.1 kHz, 1.15 s; generated by scripts/generate-shotgun.mjs). Played ONLY by
// the shotgun weapon when firing.
export const SHOTGUN_FILE = 'audio/sfx/shotgun-blast.wav';
export const SHOTGUN_GAIN = 1.0;

// Pre-calculated unique nuclear explosion (16-bit stereo PCM WAV, 44.1 kHz,
// 4.6 s; generated by scripts/generate-nuclear.mjs): double shock-front crack,
// huge saturated sub-bass pressure wave, closing low-pass blast roar with
// billowing turbulence, four rolling thunder echo layers in stereo and sparse
// after-crackle sparks. Played ONLY when the Annihilator fires.
export const NUCLEAR_FILE = 'audio/sfx/nuclear-explosion.wav';
export const NUCLEAR_GAIN = 0.85;

// Pre-calculated realistic watermelon bursting sound (16-bit stereo PCM WAV,
// 44.1 kHz, 1.25 s; generated by scripts/generate-watermelon.mjs): crisp rind
// crack, hollow body thunk, wet juicy flesh burst, gurgling pulp, a rain of
// pitched juice droplets and rind clatter. Played ONLY when a thrown
// watermelon bursts on impact.
export const WATERMELON_FILE = 'audio/sfx/watermelon-burst.wav';
export const WATERMELON_GAIN = 1.0;

// Pre-calculated Charlie the bulldog bark (16-bit stereo PCM WAV, 44.1 kHz,
// exactly 4.0 s; generated by scripts/generate-charlie-bark.mjs): double
// "woof-woof!" bark, low growl tail and fading panting breaths. Played by
// AudioFx.bark()/charlie() whenever loaded; the synthesized bark remains as a
// load fallback.
export const BARK_FILE = 'audio/sfx/charlie-bark.wav';
export const BARK_GAIN = 0.85;

// Five pre-calculated royalty-free fart sound recordings (mixed WAV formats:
// 24-bit PCM, mono/stereo, 24-48 kHz, 0.65-1.88 s). The Fart weapon picks one
// at random on every trigger press. (scripts/generate-farts.mjs is kept as an
// optional offline synthesizer fallback, but the current WAVs are the
// royalty-free replacements.)
export const FART_FILES = [
  'audio/sfx/fart1.wav',
  'audio/sfx/fart2.wav',
  'audio/sfx/fart3.wav',
  'audio/sfx/fart4.wav',
  'audio/sfx/fart5.wav',
];
export const FART_GAIN = 0.95;

export class AudioFx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.voiceGain = null;
    this.explosionGain = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.music = null;
    this.voiceBuffers = new Map();
    this.voiceLoading = null;
    this.explosionBuffers = [];
    this.explosionLoading = null;
    this.explosionLoadedUrls = new Set();
    this.missileBuffer = null;
    this.missileLoading = null;
    this.missileLoaded = false;
    this.minigunBuffer = null;
    this.minigunLoading = null;
    this.minigunLoaded = false;
    this.shotgunBuffer = null;
    this.shotgunLoading = null;
    this.shotgunLoaded = false;
    this.nuclearBuffer = null;
    this.nuclearLoading = null;
    this.nuclearLoaded = false;
    this.watermelonBuffer = null;
    this.watermelonLoading = null;
    this.watermelonLoaded = false;
    this.barkBuffer = null;
    this.barkLoading = null;
    this.barkLoaded = false;
    this.fartBuffers = [];
    this.fartLoading = null;
    this.fartLoadedUrls = new Set();
    // preload progress tracking (asset loading gate)
    this._onSampleProgress = null;
    this._preloadListeners = new Set();
    this._preloadProgress = 0;
    this._preloadPromise = null;
    this._preloadResolve = null;
    // 3D positional audio: AudioListener pose synced to the XR camera/head
    // each frame + HRTF PannerNodes (inverse distance model) for world sounds.
    this.spatialEnabled = true;
    this.spatialRefDistance = 1.5; // metres: full volume inside this radius
    this.spatialMaxDistance = 20;  // metres: sounds beyond this are silent
    this.spatialRolloff = 1.15;    // inverse distance roll-off factor
    this.listenerPos = [0, 0, 0];
    this.listenerForward = [0, 0, -1];
    this.listenerUp = [0, 1, 0];
    this.listenerUpdates = 0;
    this._spatialPanners = 0;
  }

  // ------------------------------------------------------------- 3D audio ----
  // Updates the Web Audio listener from the current camera/head pose. Modern
  // browsers expose AudioParam positionX/Y/Z + forwardX/Y/Z + upX/Y/Z; older
  // implementations fall back to listener.setPosition/setOrientation.
  updateListener(pos, forward, up) {
    if (Array.isArray(pos) && pos.length >= 3) {
      const x = Number(pos[0]), y = Number(pos[1]), z = Number(pos[2]);
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) this.listenerPos = [x, y, z];
    }
    const readDir = (v, fallback) => {
      if (!Array.isArray(v) || v.length < 3) return fallback;
      const x = Number(v[0]), y = Number(v[1]), z = Number(v[2]);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return fallback;
      const l = Math.hypot(x, y, z);
      return l > 1e-6 ? [x / l, y / l, z / l] : fallback;
    };
    this.listenerForward = readDir(forward, this.listenerForward);
    this.listenerUp = readDir(up, this.listenerUp);
    this.listenerUpdates++;
    this._applyListener();
  }

  _applyListener() {
    const ctx = this.ctx;
    if (!ctx || !ctx.listener) return;
    const L = ctx.listener;
    const p = this.listenerPos, f = this.listenerForward, u = this.listenerUp;
    try {
      if (L.positionX) {
        L.positionX.value = p[0]; L.positionY.value = p[1]; L.positionZ.value = p[2];
        if (L.forwardX) { L.forwardX.value = f[0]; L.forwardY.value = f[1]; L.forwardZ.value = f[2]; }
        if (L.upX) { L.upX.value = u[0]; L.upY.value = u[1]; L.upZ.value = u[2]; }
      } else if (typeof L.setPosition === 'function') {
        L.setPosition(p[0], p[1], p[2]);
        if (typeof L.setOrientation === 'function') L.setOrientation(f[0], f[1], f[2], u[0], u[1], u[2]);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Normalizes a world position ([x,y,z] or {x,y,z}) for spatial routing.
  _normalizeSpatialPos(pos) {
    if (!pos) return null;
    let x, y, z;
    if (Array.isArray(pos)) { x = pos[0]; y = pos[1]; z = pos[2]; }
    else if (typeof pos === 'object') { x = pos.x; y = pos.y; z = pos.z; }
    else return null;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
    return [x, y, z];
  }

  // Returns the destination node for a sound: the given bus directly for
  // non-spatial sounds (no position / spatial disabled), or a fresh HRTF
  // PannerNode (inverse distance model) connected to that bus for world sounds.
  _spatialOut(pos, bus) {
    const dest = bus || this.master;
    const p = this._normalizeSpatialPos(pos);
    if (!p || !this.spatialEnabled || !this.ctx || typeof this.ctx.createPanner !== 'function') return dest;
    try {
      const ctx = this.ctx;
      const panner = ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = this.spatialRefDistance;
      panner.maxDistance = this.spatialMaxDistance;
      panner.rolloffFactor = this.spatialRolloff;
      if ('coneInnerAngle' in panner) { panner.coneInnerAngle = 360; panner.coneOuterAngle = 360; }
      if (panner.positionX) {
        panner.positionX.value = p[0]; panner.positionY.value = p[1]; panner.positionZ.value = p[2];
      } else if (typeof panner.setPosition === 'function') {
        panner.setPosition(p[0], p[1], p[2]);
      }
      panner.connect(dest);
      this._spatialPanners++;
      return panner;
    } catch (_) {
      return dest;
    }
  }

  // Every pre-calculated audio asset file (voices, explosions, missile launch,
  // minigun, shotgun, nuclear). Used by the asset loader to wait for all
  // assets before launching the game.
  sampleFiles() {
    return [
      ...Object.values(VOICE_LINES),
      ...EXPLOSION_FILES,
      MISSILE_FILE,
      MINIGUN_FILE,
      SHOTGUN_FILE,
      NUCLEAR_FILE,
      WATERMELON_FILE,
      BARK_FILE,
      ...FART_FILES,
    ];
  }

  _notifySample() {
    if (this._onSampleProgress) {
      try {
        this._onSampleProgress();
      } catch (_) {
        /* ignore */
      }
    }
  }

  _emitPreload() {
    for (const fn of Array.from(this._preloadListeners)) {
      try {
        fn(this._preloadProgress);
      } catch (_) {
        /* ignore */
      }
    }
  }

  // Preloads ALL pre-calculated audio assets, calling onProgress(fraction
  // 0..1) as samples finish decoding. Resolves with 1 once every sample has
  // either loaded or definitively failed (failures use the synthesized
  // fallbacks, so loading can never hang). The returned promise is shared by
  // all callers; progress listeners are notified immediately with the current
  // fraction.
  preloadAll(onProgress) {
    if (typeof onProgress === 'function') {
      this._preloadListeners.add(onProgress);
      try {
        onProgress(this._preloadProgress || 0);
      } catch (_) {
        /* ignore */
      }
    }
    if (this._preloadPromise) return this._preloadPromise;
    if (!this.ctx) {
      // No AudioContext yet: unlock() creates it (and kicks the loaders). If
      // Web Audio is unavailable we still complete immediately (synth only).
      try {
        this.unlock();
      } catch (_) {
        this.ctx = null;
      }
    }
    if (!this.ctx) {
      this._preloadProgress = 1;
      this._emitPreload();
      return Promise.resolve(1);
    }
    const voiceKeys = Object.keys(VOICE_LINES);
    const groups = [
      {
        files: voiceKeys.map((k) => VOICE_LINES[k]),
        loaded: (u) => {
          const key = voiceKeys.find((k) => VOICE_LINES[k] === u);
          return !!(key && this.voiceBuffers.has(key));
        },
        run: () => this.loadVoices(),
      },
      {
        files: EXPLOSION_FILES.slice(),
        loaded: (u) => this.explosionLoadedUrls.has(u),
        run: () => this.loadExplosions(),
      },
      { files: [MISSILE_FILE], loaded: () => !!this.missileBuffer, run: () => this.loadMissile() },
      { files: [MINIGUN_FILE], loaded: () => !!this.minigunBuffer, run: () => this.loadMinigun() },
      { files: [SHOTGUN_FILE], loaded: () => !!this.shotgunBuffer, run: () => this.loadShotgun() },
      { files: [NUCLEAR_FILE], loaded: () => !!this.nuclearBuffer, run: () => this.loadNuclear() },
      { files: [WATERMELON_FILE], loaded: () => !!this.watermelonBuffer, run: () => this.loadWatermelon() },
      { files: [BARK_FILE], loaded: () => !!this.barkBuffer, run: () => this.loadBark() },
      {
        files: FART_FILES.slice(),
        loaded: (u) => this.fartLoadedUrls.has(u),
        run: () => this.loadFarts(),
      },
    ];
    const total = groups.reduce((s, g) => s + g.files.length, 0);
    const state = groups.map((g) => ({ g, attempted: false }));
    const update = () => {
      let done = 0;
      for (const st of state) {
        for (const f of st.g.files) {
          if (st.attempted || st.g.loaded(f)) done++;
        }
      }
      const p = total > 0 ? Math.min(1, done / total) : 1;
      if (p > this._preloadProgress) {
        this._preloadProgress = p;
        this._emitPreload();
      }
      if (p >= 1 && this._preloadResolve) {
        const resolve = this._preloadResolve;
        this._preloadResolve = null;
        resolve(1);
      }
    };
    this._onSampleProgress = update;
    this._preloadPromise = new Promise((resolve) => {
      this._preloadResolve = resolve;
    });
    update();
    for (const st of state) {
      Promise.resolve()
        .then(() => st.g.run())
        .catch(() => {})
        .then(() => {
          st.attempted = true;
          update();
        });
    }
    return this._preloadPromise;
  }

  unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = MASTER_GAIN; // global audio volume: 50%
        this.master.connect(this.ctx.destination);

        this.voiceGain = this.ctx.createGain();
        this.voiceGain.gain.value = 1.5; // announcer voice sits above the SFX bed
        this.voiceGain.connect(this.master);

        this.explosionGain = this.ctx.createGain();
        this.explosionGain.gain.value = EXPLOSION_GAIN; // 50% quieter explosion samples
        this.explosionGain.connect(this.master);

        const len = Math.floor(this.ctx.sampleRate * 0.6);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this._applyListener();
      } catch (_) {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.loadVoices();
    this.loadExplosions();
    this.loadMissile();
    this.loadMinigun();
    this.loadShotgun();
    this.loadNuclear();
    this.loadWatermelon();
    this.loadBark();
    this.loadFarts();
  }

  // Fetches and decodes the pre-calculated watermelon bursting WAV (Watermelon
  // weapon impact). Retried on the next unlock()/watermelon-time attempt after
  // a failure; cached once loaded.
  loadWatermelon() {
    if (!this.ctx) return Promise.resolve();
    if (this.watermelonBuffer) return Promise.resolve();
    if (this.watermelonLoading) return this.watermelonLoading;
    this.watermelonLoading = (async () => {
      try {
        const res = await fetch(WATERMELON_FILE);
        if (!res.ok) return;
        const data = await res.arrayBuffer();
        this.watermelonBuffer = await this.ctx.decodeAudioData(data);
        this.watermelonLoaded = true;
        this._notifySample();
      } catch (_) {
        /* watermelon sample unavailable: synthesized fallback is used */
      }
    })().finally(() => {
      this.watermelonLoading = null;
    });
    return this.watermelonLoading;
  }

  // Fetches and decodes the 4-second pre-calculated Charlie bark WAV. Retried
  // on the next unlock()/bark-time attempt after a failure; cached once loaded.
  loadBark() {
    if (!this.ctx) return Promise.resolve();
    if (this.barkBuffer) return Promise.resolve();
    if (this.barkLoading) return this.barkLoading;
    this.barkLoading = (async () => {
      try {
        const res = await fetch(BARK_FILE);
        if (!res.ok) return;
        const data = await res.arrayBuffer();
        this.barkBuffer = await this.ctx.decodeAudioData(data);
        this.barkLoaded = true;
        this._notifySample();
      } catch (_) {
        /* bark sample unavailable: synthesized bark fallback is used */
      }
    })().finally(() => {
      this.barkLoading = null;
    });
    return this.barkLoading;
  }

  // Fetches and decodes the pre-calculated nuclear explosion WAV (Annihilator).
  // Retried on the next unlock()/nuclear-time attempt after a failure; cached
  // once loaded.
  loadNuclear() {
    if (!this.ctx) return Promise.resolve();
    if (this.nuclearBuffer) return Promise.resolve();
    if (this.nuclearLoading) return this.nuclearLoading;
    this.nuclearLoading = (async () => {
      try {
        const res = await fetch(NUCLEAR_FILE);
        if (!res.ok) return;
        const data = await res.arrayBuffer();
        this.nuclearBuffer = await this.ctx.decodeAudioData(data);
        this.nuclearLoaded = true;
        this._notifySample();
      } catch (_) {
        /* nuclear sample unavailable: synthesized fallback is used */
      }
    })().finally(() => {
      this.nuclearLoading = null;
    });
    return this.nuclearLoading;
  }

  // Fetches and decodes the pre-calculated minigun round WAV. Retried on the
  // next unlock()/minigun-time attempt after a failure; cached once loaded.
  loadMinigun() {
    if (!this.ctx) return Promise.resolve();
    if (this.minigunBuffer) return Promise.resolve();
    if (this.minigunLoading) return this.minigunLoading;
    this.minigunLoading = (async () => {
      try {
        const res = await fetch(MINIGUN_FILE);
        if (!res.ok) return;
        const data = await res.arrayBuffer();
        this.minigunBuffer = await this.ctx.decodeAudioData(data);
        this.minigunLoaded = true;
        this._notifySample();
      } catch (_) {
        /* minigun sample unavailable: synthesized fallback is used */
      }
    })().finally(() => {
      this.minigunLoading = null;
    });
    return this.minigunLoading;
  }

  // Fetches and decodes the pre-calculated shotgun blast WAV. Retried on the
  // next unlock()/shotgun-time attempt after a failure; cached once loaded.
  loadShotgun() {
    if (!this.ctx) return Promise.resolve();
    if (this.shotgunBuffer) return Promise.resolve();
    if (this.shotgunLoading) return this.shotgunLoading;
    this.shotgunLoading = (async () => {
      try {
        const res = await fetch(SHOTGUN_FILE);
        if (!res.ok) return;
        const data = await res.arrayBuffer();
        this.shotgunBuffer = await this.ctx.decodeAudioData(data);
        this.shotgunLoaded = true;
        this._notifySample();
      } catch (_) {
        /* shotgun sample unavailable: synthesized fallback is used */
      }
    })().finally(() => {
      this.shotgunLoading = null;
    });
    return this.shotgunLoading;
  }

  // Fetches and decodes the pre-calculated missile launch WAV. A failed load is
  // retried on the next unlock()/missile-time attempt (never re-fetched once
  // loaded).
  loadMissile() {
    if (!this.ctx) return Promise.resolve();
    if (this.missileBuffer) return Promise.resolve();
    if (this.missileLoading) return this.missileLoading;
    this.missileLoading = (async () => {
      try {
        const res = await fetch(MISSILE_FILE);
        if (!res.ok) return;
        const data = await res.arrayBuffer();
        this.missileBuffer = await this.ctx.decodeAudioData(data);
        this.missileLoaded = true;
        this._notifySample();
      } catch (_) {
        /* missile sample unavailable: synthesized fallback is used */
      }
    })().finally(() => {
      this.missileLoading = null;
    });
    return this.missileLoading;
  }

  // Fetches and decodes the 4 pre-calculated fireball explosion WAV files.
  // Only missing files are fetched, and a failed load is retried on the next
  // unlock()/explode-time attempt.
  loadExplosions() {
    if (!this.ctx) return Promise.resolve();
    if (this.explosionLoading) return this.explosionLoading;
    const urls = EXPLOSION_FILES.filter((u) => !this.explosionLoadedUrls.has(u));
    if (urls.length === 0) return Promise.resolve();
    this.explosionLoading = Promise.all(
      urls.map(async (url) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const data = await res.arrayBuffer();
          const buf = await this.ctx.decodeAudioData(data);
          this.explosionBuffers.push(buf);
          this.explosionLoadedUrls.add(url);
          this._notifySample();
        } catch (_) {
          /* explosion sample unavailable: synthesized fallback is used */
        }
      })
    ).finally(() => {
      this.explosionLoading = null;
    });
    return this.explosionLoading;
  }

  // Fetches and decodes the 5 pre-calculated fart WAV files. Only missing
  // files are fetched; a failed load is retried on the next unlock()/fart call.
  loadFarts() {
    if (!this.ctx) return Promise.resolve();
    if (this.fartLoading) return this.fartLoading;
    const urls = FART_FILES.filter((u) => !this.fartLoadedUrls.has(u));
    if (urls.length === 0) return Promise.resolve();
    this.fartLoading = Promise.all(
      urls.map(async (url) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const data = await res.arrayBuffer();
          const buf = await this.ctx.decodeAudioData(data);
          this.fartBuffers.push(buf);
          this.fartLoadedUrls.add(url);
          this._notifySample();
        } catch (_) {
          /* fart sample unavailable: synthesized fallback is used */
        }
      })
    ).finally(() => {
      this.fartLoading = null;
    });
    return this.fartLoading;
  }

  // Fetches and decodes the pre-calculated speech files into AudioBuffers.
  // Missing/failed lines are retried on later calls (e.g. unlock or when a
  // weapon is picked up) without re-fetching ones that already loaded.
  loadVoices() {
    if (!this.ctx) return Promise.resolve();
    if (this.voiceLoading) return this.voiceLoading;
    const entries = Object.entries(VOICE_LINES).filter(([key]) => !this.voiceBuffers.has(key));
    if (entries.length === 0) return Promise.resolve();
    this.voiceLoading = Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const data = await res.arrayBuffer();
          const buf = await this.ctx.decodeAudioData(data);
          this.voiceBuffers.set(key, buf);
          this._notifySample();
        } catch (_) {
          /* voice line unavailable: retried on a later call */
        }
      })
    ).finally(() => {
      this.voiceLoading = null;
    });
    return this.voiceLoading;
  }

  // Says the weapon name using the matching pre-calculated voice line. If the
  // line failed to load earlier, retries fetching it and then plays it.
  speakWeapon(type) {
    if (!this.ctx) return;
    if (this.voiceBuffers.has(type)) {
      this.playVoice(type);
      return;
    }
    const waiting = this.loadVoices();
    if (waiting && typeof waiting.then === 'function') {
      waiting.then(() => this.playVoice(type));
    } else {
      this.playVoice(type);
    }
  }

  playVoice(type) {
    if (!this.ctx || this.muted) return;
    const buf = this.voiceBuffers.get(type);
    if (!buf) return;
    try {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.voiceGain || this.master);
      src.start();
    } catch (_) {
      /* ignore */
    }
  }

  // Attach the ambient music generator so it follows the global mute flag
  // (M key). The music's own bus routes into this.master.
  attachMusic(music) {
    this.music = music || null;
    if (this.music && typeof this.music.setMuted === 'function') this.music.setMuted(this.muted);
    return this.music;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.music && typeof this.music.setMuted === 'function') this.music.setMuted(this.muted);
  }

  shoot() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1500, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.11);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1800, now);
      filter.frequency.exponentialRampToValueAtTime(500, now + 0.11);
      filter.Q.value = 1.1;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.22, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.17);
    } catch (_) {
      /* ignore */
    }
  }

  // Flamethrower roar: a short band-passed noise burst fired every stream
  // tick (every 0.055 s). Overlapping bursts blend into a continuous flame
  // jet hiss with a low-pressure wobble underneath.
  flame() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(900 + Math.random() * 300, now);
        bp.frequency.exponentialRampToValueAtTime(380 + Math.random() * 160, now + 0.16);
        bp.Q.value = 0.7;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2400, now);
        lp.frequency.exponentialRampToValueAtTime(900, now + 0.18);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.16 + Math.random() * 0.05, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
        src.connect(bp);
        bp.connect(lp);
        lp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.3, 0.19);
      }
      // soft low-pressure flutter under the hiss
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(72 + Math.random() * 14, now);
      osc.frequency.exponentialRampToValueAtTime(46, now + 0.15);
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(0.07, now + 0.014);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(og);
      og.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.18);
    } catch (_) {
      /* ignore */
    }
  }

  // Thrown banana "fwip" whoosh (banana weapon launch).
  banana() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(1300, now + 0.09);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.2);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.24);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(600, now);
        bp.frequency.exponentialRampToValueAtTime(2400, now + 0.14);
        bp.Q.value = 1.2;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.master);
        src.start(now, Math.random() * 0.2, 0.18);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Comet weapon launch: icy shimmering whoosh with a sparkling high chime
  // (rising noise sweep + two quick glassy sine pings).
  comet() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(900, now);
        bp.frequency.exponentialRampToValueAtTime(4200, now + 0.25);
        bp.Q.value = 2.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.24, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.2, 0.36);
      }
      // two glassy sparkle pings
      [1568, 2093].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const t0 = now + 0.02 + i * 0.07;
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t0 + 0.22);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t0);
        osc.stop(t0 + 0.32);
      });
    } catch (_) {
      /* ignore */
    }
  }

  // Basketball bounce: rubbery "bomp" (low pitched thud + short leather slap).
  // `kind` tweaks the base pitch (floor / planet / ship / wall), `impact` the
  // bounce speed (louder for harder bounces).
  basketball(kind = 'floor', impact = 4, pos = null) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const out = this._spatialOut(pos, this.master);
      const now = ctx.currentTime;
      const strength = Math.max(0.25, Math.min(1.15, (Number(impact) || 4) / 5));
      const base = kind === 'planet' ? 95 : kind === 'ship' ? 115 : 82;
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * 2.4, now);
      osc.frequency.exponentialRampToValueAtTime(base, now + 0.055);
      osc.frequency.exponentialRampToValueAtTime(base * 0.72, now + 0.14);
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(0.5 * strength, now + 0.006);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
      osc.connect(og);
      og.connect(out);
      osc.start(now);
      osc.stop(now + 0.18);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(900 + Math.random() * 200, now);
        bp.frequency.exponentialRampToValueAtTime(380, now + 0.05);
        bp.Q.value = 1.1;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.22 * strength, now + 0.003);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(out);
        src.start(now, Math.random() * 0.2, 0.08);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Dumpling throw: soft doughy "fwoomp" — a plump falling sine (230 → 115 Hz)
  // plus an airy band-passed whoosh (760 → 360 Hz) when a noise buffer exists.
  // Plays once per Dumpling trigger pull (falls back to audio.shoot()).
  dumpling() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(230, now);
      o.frequency.exponentialRampToValueAtTime(115, now + 0.13);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(0.17, now + 0.015);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      o.connect(og);
      og.connect(this.master);
      o.start(now);
      o.stop(now + 0.19);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 0.8;
        bp.frequency.setValueAtTime(760, now);
        bp.frequency.exponentialRampToValueAtTime(360, now + 0.1);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.075, now + 0.01);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.master);
        src.start(now, Math.random() * 0.2, 0.14);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Dumpling bounce: soft doughy "thwomp" (like the basketball bounce but
  // lower, rounder and quieter) — low falling sine + short low-passed puff.
  // `kind` tweaks the base pitch (floor / planet / ship / wall), `impact` the
  // bounce speed (louder for harder bounces).
  dumplingBounce(kind = 'floor', impact = 4, pos = null) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const out = this._spatialOut(pos, this.master);
      const now = ctx.currentTime;
      const strength = Math.max(0.25, Math.min(1.15, (Number(impact) || 4) / 5));
      const base = kind === 'planet' ? 78 : kind === 'ship' ? 92 : 66;
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * 1.9, now);
      osc.frequency.exponentialRampToValueAtTime(base, now + 0.06);
      osc.frequency.exponentialRampToValueAtTime(base * 0.68, now + 0.16);
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(0.42 * strength, now + 0.008);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      osc.connect(og);
      og.connect(out);
      osc.start(now);
      osc.stop(now + 0.21);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(720, now);
        lp.frequency.exponentialRampToValueAtTime(240, now + 0.09);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.11 * strength, now + 0.004);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
        src.connect(lp);
        lp.connect(ng);
        ng.connect(out);
        src.start(now, Math.random() * 0.2, 0.12);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Nuke detonation: fully synthesized nuclear blast — a blinding flash crack
  // (high-passed noise burst), a sub-bass pressure drop (sine 105 → 26 Hz),
  // a triangle blast body (72 → 34 Hz) and a long rolling low-passed thunder
  // rumble (880 → 95 Hz over 3.4 s) when a noise buffer is available. Plays
  // once per Nuke firing (never uses the Annihilator's pre-calculated sample).
  nuke() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      if (this.noiseBuffer) {
        // blinding flash crack
        const crack = ctx.createBufferSource();
        crack.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(1800, now);
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.0001, now);
        cg.gain.exponentialRampToValueAtTime(0.34, now + 0.004);
        cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        crack.connect(hp);
        hp.connect(cg);
        cg.connect(this.master);
        crack.start(now, Math.random() * 0.2, 0.18);
        // long rolling thunder / shockwave rumble
        const rumble = ctx.createBufferSource();
        rumble.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(880, now);
        lp.frequency.exponentialRampToValueAtTime(95, now + 3.4);
        const rg = ctx.createGain();
        rg.gain.setValueAtTime(0.0001, now);
        rg.gain.exponentialRampToValueAtTime(0.46, now + 0.035);
        rg.gain.exponentialRampToValueAtTime(0.16, now + 1.1);
        rg.gain.exponentialRampToValueAtTime(0.0001, now + 4.0);
        rumble.connect(lp);
        lp.connect(rg);
        rg.connect(this.master);
        rumble.start(now, Math.random() * 0.2, 4.1);
      }
      // sub-bass pressure drop
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(105, now);
      sub.frequency.exponentialRampToValueAtTime(26, now + 1.3);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.0001, now);
      sg.gain.exponentialRampToValueAtTime(0.52, now + 0.012);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
      sub.connect(sg);
      sg.connect(this.master);
      sub.start(now);
      sub.stop(now + 2.7);
      // deep blast body
      const body = ctx.createOscillator();
      body.type = 'triangle';
      body.frequency.setValueAtTime(72, now);
      body.frequency.exponentialRampToValueAtTime(34, now + 0.9);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, now);
      bg.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
      body.connect(bg);
      bg.connect(this.master);
      body.start(now);
      body.stop(now + 1.7);
    } catch (_) {
      /* ignore */
    }
  }

  // Airbrush spray hiss: short bright airy "pfft" (band-passed noise with a
  // breathy high-pass layer). Fired every stream tick (~0.06 s) so the
  // overlapping bursts blend into a continuous airbrush spray.
  airbrush() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(4200 + Math.random() * 900, now);
        bp.frequency.exponentialRampToValueAtTime(2600 + Math.random() * 500, now + 0.1);
        bp.Q.value = 0.8;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(1800, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.14 + Math.random() * 0.04, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
        src.connect(bp);
        bp.connect(hp);
        hp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.35, 0.15);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Imploder: a 2.4 s reverse-swell vacuum (rising inhale sweep + filtered
  // noise tightening upward) that cuts into a delayed low outward blast boom
  // timed to land exactly when the implosion detonates.
  imploder() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const suck = 2.4; // matches IMPLODER_IMPLODE_TIME
      // suction: rising sub/triangle sweep + tightening band-passed noise
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(38, now);
      osc.frequency.exponentialRampToValueAtTime(260, now + suck);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(0.34, now + suck * 0.92);
      og.gain.exponentialRampToValueAtTime(0.0001, now + suck + 0.03);
      osc.connect(og);
      og.connect(this.master);
      osc.start(now);
      osc.stop(now + suck + 0.05);

      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 2.2;
        bp.frequency.setValueAtTime(180, now);
        bp.frequency.exponentialRampToValueAtTime(1600, now + suck);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.16, now + suck * 0.95);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + suck + 0.03);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.master);
        src.start(now);
        src.stop(now + suck + 0.05);
      }

      // outward blast at the detonation moment
      const t0 = now + suck;
      const boom = ctx.createOscillator();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(150, t0);
      boom.frequency.exponentialRampToValueAtTime(34, t0 + 0.75);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, t0);
      bg.gain.exponentialRampToValueAtTime(0.62, t0 + 0.012);
      bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.05);
      boom.connect(bg);
      bg.connect(this.master);
      boom.start(t0);
      boom.stop(t0 + 1.1);

      if (this.noiseBuffer) {
        const burst = ctx.createBufferSource();
        burst.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1500, t0);
        lp.frequency.exponentialRampToValueAtTime(190, t0 + 0.7);
        const bng = ctx.createGain();
        bng.gain.setValueAtTime(0.0001, t0);
        bng.gain.exponentialRampToValueAtTime(0.42, t0 + 0.01);
        bng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.95);
        burst.connect(lp);
        lp.connect(bng);
        bng.connect(this.master);
        burst.start(t0);
        burst.stop(t0 + 1.0);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Mushroom throw ("fwoop" soft airy toss) and 'pop' (squishy bulb splat when
  // it lands on a planet / ship / floor).
  mushroom(kind = 'throw', pos = null) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const out = this._spatialOut(pos, this.master);
      const now = ctx.currentTime;
      if (kind === 'pop') {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(92, now + 0.13);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.3, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.2);
        return;
      }
      // throw: round soft "fwoop" + airy whoosh
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(430, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.17);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.2, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.23);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.25);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(900, now);
        bp.frequency.exponentialRampToValueAtTime(450, now + 0.18);
        bp.Q.value = 0.9;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.11, now + 0.02);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(out);
        src.start(now, Math.random() * 0.25, 0.21);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Lightning weapon: electric zap for firing (sawtooth discharge sweep +
  // high-passed noise arc) and a short crackling pop when the bolt hits a
  // target / jumps to the next planet.
  lightning() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1500 + Math.random() * 400, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.22);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 220;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.25, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      osc.connect(hp);
      hp.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.32);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.1;
        bp.frequency.setValueAtTime(3600, now);
        bp.frequency.exponentialRampToValueAtTime(850, now + 0.26);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.32, now + 0.004);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.master);
        src.start(now, Math.random() * 0.3, 0.3);
      }
    } catch (_) {
      /* ignore */
    }
  }

  lightningHit() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1250 + Math.random() * 300, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.1);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.18, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.15);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1800;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.22, now + 0.003);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
        src.connect(hp);
        hp.connect(ng);
        ng.connect(this.master);
        src.start(now, Math.random() * 0.4, 0.12);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Rift: space-tearing launch — detuned gliding saw/sine warp + sweeping
  // band-passed fabric-rip whoosh.
  rift() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const oscs = [
        { type: 'sawtooth', f0: 110, f1: 260, f2: 64, peak: 0.09, stop: 0.42 },
        { type: 'triangle', f0: 430, f1: 190, f2: 90, peak: 0.07, stop: 0.36 },
      ];
      for (const o of oscs) {
        const osc = ctx.createOscillator();
        osc.type = o.type;
        osc.frequency.setValueAtTime(o.f0, now);
        osc.frequency.exponentialRampToValueAtTime(o.f1, now + 0.14);
        osc.frequency.exponentialRampToValueAtTime(o.f2, now + o.stop);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(o.peak, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + o.stop);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + o.stop + 0.02);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.1;
        bp.frequency.setValueAtTime(3200, now);
        bp.frequency.exponentialRampToValueAtTime(420, now + 0.42);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.15, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.25, 0.48);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Rift swallow: deep sub-bass vacuum drop + a swirling low-passed gulp as the
  // sucked-in object vanishes inside the tear.
  riftSwallow() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(82, now);
      sub.frequency.exponentialRampToValueAtTime(26, now + 0.62);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.0001, now);
      sg.gain.exponentialRampToValueAtTime(0.24, now + 0.05);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
      sub.connect(sg);
      sg.connect(this.master);
      sub.start(now);
      sub.stop(now + 0.72);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.Q.value = 1.2;
        lp.frequency.setValueAtTime(1400, now);
        lp.frequency.exponentialRampToValueAtTime(140, now + 0.55);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.13, now + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
        src.connect(lp);
        lp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.25, 0.64);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Spin: accelerating whirring throw — a sawtooth whine rising in pitch
  // through a sweeping band-pass plus a spinning band-passed whoosh.
  spin() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.4);
      osc.frequency.exponentialRampToValueAtTime(1240, now + 0.55);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.2;
      bp.frequency.setValueAtTime(500, now);
      bp.frequency.exponentialRampToValueAtTime(2400, now + 0.5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.09, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.62);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const nbp = ctx.createBiquadFilter();
        nbp.type = 'bandpass';
        nbp.Q.value = 1.4;
        nbp.frequency.setValueAtTime(700, now);
        nbp.frequency.exponentialRampToValueAtTime(2600, now + 0.5);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.1, now + 0.04);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
        src.connect(nbp);
        nbp.connect(ng);
        ng.connect(this.master);
        src.start(now, Math.random() * 0.25, 0.54);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Spin pop: the flattened target goes "pop" — a fast pitch-dropping sine
  // bubble pop with a short bright high-passed click.
  spinPop() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(720, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.3, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.18);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(900, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.14, now + 0.003);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
        src.connect(hp);
        hp.connect(ng);
        ng.connect(this.master);
        src.start(now, Math.random() * 0.25, 0.06);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Dance: a little synth drum & bass melody — 174 BPM breakbeat with kick,
  // snare + ghost-note noise, hi-hats, a low-passed saw/square sub-bass riff
  // and a chirpy square-wave lead, all scheduled ahead for DANCE_DURATION.
  dance() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + 0.03;
      const beat = 60 / DANCE_BPM;
      const step = beat / 4; // sixteenth notes
      const steps = Math.floor(DANCE_DURATION / step);
      const master = this.master;
      const envelope = (g, t, peak, attack, decay) => {
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
      };
      const kick = (t) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(150, t);
        o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
        const g = ctx.createGain();
        envelope(g, t, 0.5, 0.004, 0.2);
        o.connect(g);
        g.connect(master);
        o.start(t);
        o.stop(t + 0.26);
      };
      const snare = (t) => {
        if (this.noiseBuffer) {
          const s = ctx.createBufferSource();
          s.buffer = this.noiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.value = 0.9;
          bp.frequency.setValueAtTime(1900, t);
          const g = ctx.createGain();
          envelope(g, t, 0.2, 0.003, 0.12);
          s.connect(bp);
          bp.connect(g);
          g.connect(master);
          s.start(t, Math.random() * 0.2, 0.18);
        }
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(210, t);
        o.frequency.exponentialRampToValueAtTime(120, t + 0.07);
        const g = ctx.createGain();
        envelope(g, t, 0.15, 0.003, 0.09);
        o.connect(g);
        g.connect(master);
        o.start(t);
        o.stop(t + 0.14);
      };
      const hat = (t, open) => {
        if (!this.noiseBuffer) return;
        const s = ctx.createBufferSource();
        s.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(6500, t);
        const g = ctx.createGain();
        envelope(g, t, open ? 0.09 : 0.06, 0.002, open ? 0.12 : 0.04);
        s.connect(hp);
        hp.connect(g);
        g.connect(master);
        s.start(t, Math.random() * 0.2, open ? 0.16 : 0.07);
      };
      const bass = (t, freq, dur) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(freq, t);
        const o2 = ctx.createOscillator();
        o2.type = 'square';
        o2.frequency.setValueAtTime(freq * 0.5, t);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.Q.value = 6;
        lp.frequency.setValueAtTime(520, t);
        lp.frequency.exponentialRampToValueAtTime(150, t + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.19, t + 0.012);
        g.gain.setValueAtTime(0.19, t + Math.max(0.02, dur - 0.03));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(lp);
        o2.connect(lp);
        lp.connect(g);
        g.connect(master);
        o.start(t);
        o.stop(t + dur + 0.02);
        o2.start(t);
        o2.stop(t + dur + 0.02);
      };
      const lead = (t, freq, dur) => {
        const o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.setValueAtTime(freq, t);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2400, t);
        const g = ctx.createGain();
        envelope(g, t, 0.075, 0.008, dur);
        o.connect(lp);
        lp.connect(g);
        g.connect(master);
        o.start(t);
        o.stop(t + dur + 0.03);
      };
      // D-minor-ish bass riff (one note per beat, D2 D2 F2 C2 D2 D2 G2 E2) and
      // an 8th-note lead melody over it.
      const bassLine = [73.42, 73.42, 87.31, 65.41, 73.42, 73.42, 98.0, 82.41];
      const leadLine = [
        293.66, 349.23, 440.0, 349.23, 392.0, 440.0, 523.25, 440.0,
        349.23, 293.66, 329.63, 293.66, 392.0, 440.0, 587.33, 523.25,
      ];
      for (let i = 0; i < steps; i++) {
        const t = t0 + i * step;
        const s16 = i % 16;
        // breakbeat: kick on 1 and the "and" of 3, snare on 2 and 4
        if (s16 === 0 || s16 === 10) kick(t);
        if (s16 === 4 || s16 === 12) snare(t);
        if (s16 % 2 === 0) hat(t, false);
        if (s16 === 7 || s16 === 14) hat(t, true);
        if (s16 % 4 === 0) bass(t, bassLine[(((i / 4) | 0) % bassLine.length)], beat * 0.95);
        if (s16 % 2 === 0) lead(t, leadLine[(((i / 2) | 0) % leadLine.length)], step * 1.6);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Ascension: a heavenly rising shimmer — an open A-major chord whose voices
  // glide upward an octave-and-a-fifth through a slowly opening low-pass, with
  // a high airy sparkle sweep on top.
  ascension() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const freqs = [220, 277.18, 329.63, 440, 554.37]; // A3 C#4 E4 A4 C#5
      for (let i = 0; i < freqs.length; i++) {
        const o = ctx.createOscillator();
        o.type = i % 2 ? 'triangle' : 'sine';
        o.frequency.setValueAtTime(freqs[i], now);
        o.frequency.exponentialRampToValueAtTime(freqs[i] * 1.5, now + 2.6);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.Q.value = 0.8;
        lp.frequency.setValueAtTime(700, now);
        lp.frequency.exponentialRampToValueAtTime(4200, now + 2.4);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.06, now + 0.5 + i * 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 3.0);
        o.connect(lp);
        lp.connect(g);
        g.connect(this.master);
        o.start(now + i * 0.06);
        o.stop(now + 3.1);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.6;
        bp.frequency.setValueAtTime(900, now);
        bp.frequency.exponentialRampToValueAtTime(6000, now + 2.4);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.07, now + 0.9);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.7);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.2, 2.8);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Ascension gone: a soft two-note twinkling chime (E6 → A6) as a planet
  // vanishes above the ceiling.
  ascensionGone() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.07;
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(i === 0 ? 1318.5 : 1760, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.09, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.connect(g);
        g.connect(this.master);
        o.start(t);
        o.stop(t + 0.38);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Sakura: a gentle blossoming breeze + twinkling pentatonic koto-like plucks
  // (A minor pentatonic: A4 C5 D5 E5 G5 A5 C6), each a triangle + soft octave
  // sine through a low-pass, over a slow band-passed wind swell.
  sakura() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const notes = [440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];
      const times = [0, 0.13, 0.27, 0.44, 0.63, 0.86, 1.12];
      for (let i = 0; i < notes.length; i++) {
        const t = now + times[i];
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(notes[i], t);
        const o2 = ctx.createOscillator();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(notes[i] * 2, t);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(3200, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.085, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
        const g2 = ctx.createGain();
        g2.gain.setValueAtTime(0.22, t);
        o.connect(lp);
        o2.connect(g2);
        g2.connect(lp);
        lp.connect(g);
        g.connect(this.master);
        o.start(t);
        o.stop(t + 0.95);
        o2.start(t);
        o2.stop(t + 0.95);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 0.9;
        bp.frequency.setValueAtTime(700, now);
        bp.frequency.exponentialRampToValueAtTime(1800, now + 1.6);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.06, now + 0.7);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.2, 2.3);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Disco: a looping four-on-the-floor disco groove at 120 BPM (4 bars, 8 s per
  // call — the game re-triggers it every DISCO_LOOP_SECONDS while Disco is
  // active): stomping kick on every beat, open hi-hats on the off-beats,
  // handclaps on 2 and 4, an octave-jumping saw/square bassline (A2 A2 F2 G2),
  // staccato minor-7th string stabs on the off-beat eighths and a chirpy
  // triangle lead melody in A minor. `seconds` limits how much of the loop is
  // scheduled (used for the final truncated pass so the groove ends with the
  // 20 s disco effect); it defaults to the full 8 s loop and is clamped to it.
  disco(seconds = DISCO_LOOP_SECONDS) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const want = Number.isFinite(seconds)
        ? Math.max(0, Math.min(DISCO_LOOP_SECONDS, seconds))
        : DISCO_LOOP_SECONDS;
      if (want <= 0) return;
      const t0 = ctx.currentTime + 0.03;
      const beat = 60 / DISCO_BPM;
      const step = beat / 4; // sixteenth note = 0.125 s
      const bars = DISCO_BARS;
      const stepsPerBar = 16;
      const totalSteps = bars * stepsPerBar;
      const master = this.master;
      const envelope = (g, t, peak, attack, decay) => {
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
      };
      const kick = (t) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(150, t);
        o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
        const g = ctx.createGain();
        envelope(g, t, 0.55, 0.004, 0.22);
        o.connect(g);
        g.connect(master);
        o.start(t);
        o.stop(t + 0.28);
      };
      const hat = (t, open) => {
        if (!this.noiseBuffer) return;
        const s = ctx.createBufferSource();
        s.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(7000, t);
        const g = ctx.createGain();
        envelope(g, t, open ? 0.085 : 0.045, 0.002, open ? 0.11 : 0.035);
        s.connect(hp);
        hp.connect(g);
        g.connect(master);
        s.start(t, Math.random() * 0.2, open ? 0.15 : 0.06);
      };
      const clap = (t) => {
        if (this.noiseBuffer) {
          const s = ctx.createBufferSource();
          s.buffer = this.noiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.value = 1.1;
          bp.frequency.setValueAtTime(1500, t);
          const g = ctx.createGain();
          envelope(g, t, 0.2, 0.003, 0.11);
          s.connect(bp);
          bp.connect(g);
          g.connect(master);
          s.start(t, Math.random() * 0.2, 0.16);
        }
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(190, t);
        o.frequency.exponentialRampToValueAtTime(120, t + 0.06);
        const g = ctx.createGain();
        envelope(g, t, 0.12, 0.003, 0.08);
        o.connect(g);
        g.connect(master);
        o.start(t);
        o.stop(t + 0.12);
      };
      const bass = (t, freq, dur) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(freq, t);
        const o2 = ctx.createOscillator();
        o2.type = 'square';
        o2.frequency.setValueAtTime(freq * 0.5, t);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.Q.value = 5;
        lp.frequency.setValueAtTime(620, t);
        lp.frequency.exponentialRampToValueAtTime(170, t + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.17, t + 0.01);
        g.gain.setValueAtTime(0.17, t + Math.max(0.02, dur - 0.03));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(lp);
        o2.connect(lp);
        lp.connect(g);
        g.connect(master);
        o.start(t);
        o.stop(t + dur + 0.02);
        o2.start(t);
        o2.stop(t + dur + 0.02);
      };
      const stab = (t, freqs, dur) => {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2600, t);
        lp.frequency.exponentialRampToValueAtTime(900, t + dur);
        const g = ctx.createGain();
        envelope(g, t, 0.05, 0.006, dur);
        lp.connect(g);
        g.connect(master);
        for (const f of freqs) {
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(f, t);
          o.connect(lp);
          o.start(t);
          o.stop(t + dur + 0.04);
        }
      };
      const lead = (t, freq, dur) => {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, t);
        const o2 = ctx.createOscillator();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(freq * 2, t);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(3400, t);
        const g = ctx.createGain();
        envelope(g, t, 0.075, 0.012, dur);
        const g2 = ctx.createGain();
        g2.gain.setValueAtTime(0.18, t);
        o.connect(lp);
        o2.connect(g2);
        g2.connect(lp);
        lp.connect(g);
        g.connect(master);
        o.start(t);
        o.stop(t + dur + 0.04);
        o2.start(t);
        o2.stop(t + dur + 0.04);
      };
      // A-minor disco changes: Am7 / Am7 / Fmaj7 / G7
      const bassRoots = [110, 110, 87.31, 98]; // A2 A2 F2 G2
      const chords = [
        [220, 261.63, 329.63, 392],
        [220, 261.63, 329.63, 392],
        [174.61, 220, 261.63, 329.63],
        [196, 246.94, 293.66, 349.23],
      ];
      // lead melody (8th notes per bar, 0 = rest)
      const leadSeq = [
        [880, 0, 783.99, 880, 1046.5, 0, 880, 0],
        [659.25, 0, 783.99, 880, 1046.5, 1174.66, 1046.5, 880],
        [698.46, 0, 880, 1046.5, 1318.5, 0, 1046.5, 880],
        [783.99, 880, 987.77, 1046.5, 1174.66, 0, 1046.5, 0],
      ];
      for (let i = 0; i < totalSteps; i++) {
        if (i * step >= want - 1e-9) break; // truncated final pass
        const t = t0 + i * step;
        const bar = Math.floor(i / stepsPerBar) % bars;
        const s16 = i % stepsPerBar;
        // four-on-the-floor kick, open hats on every off-beat, claps on 2 & 4
        if (s16 % 4 === 0) kick(t);
        if (s16 % 4 === 2) hat(t, true);
        if (s16 % 2 === 1) hat(t, false);
        if (s16 === 4 || s16 === 12) clap(t);
        // octave-jumping bassline on the 8ths
        if (s16 % 2 === 0) {
          const root = bassRoots[bar % bassRoots.length];
          const octave = (s16 / 2) % 2 === 1 ? 2 : 1;
          bass(t, root * octave, step * 1.7);
        }
        // staccato string stabs on the off-beat eighths
        if (s16 % 4 === 2) stab(t, chords[bar % chords.length], 0.16);
        // chirpy lead melody on the 8ths
        if (s16 % 2 === 0) {
          const f = leadSeq[bar % leadSeq.length][(s16 / 2) % 8];
          if (f > 0) lead(t, f, step * 1.5);
        }
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Glitch: a stuttering, bit-crushed digital data-burst — a rapid sequence of
  // short square-wave chirps stepping between random pitches (buffer stutter)
  // over crackling band-passed static bursts.
  glitch() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const pitches = [180, 960, 240, 1480, 110, 720, 320, 1180, 150, 840];
      for (let i = 0; i < pitches.length; i++) {
        const t = now + i * 0.042;
        const o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.setValueAtTime(pitches[i], t);
        o.frequency.setValueAtTime(pitches[i] * (i % 2 ? 0.5 : 1.5), t + 0.02);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.075, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);
        o.connect(g);
        g.connect(this.master);
        o.start(t);
        o.stop(t + 0.045);
      }
      if (this.noiseBuffer) {
        for (let i = 0; i < 3; i++) {
          const t = now + i * 0.13;
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.value = 3.2;
          bp.frequency.setValueAtTime(2200 + i * 900, t);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.1, t + 0.005);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
          src.connect(bp);
          bp.connect(g);
          g.connect(this.master);
          src.start(t, Math.random() * 0.25, 0.11);
        }
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Glitch hit: the dart corrupts the planet — three falling square blips
  // (a "bit-crunch" pitch step) + a short bright static burst.
  glitchHit() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const freqs = [1400, 620, 260];
      for (let i = 0; i < freqs.length; i++) {
        const t = now + i * 0.055;
        const o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.setValueAtTime(freqs[i], t);
        o.frequency.exponentialRampToValueAtTime(freqs[i] * 0.4, t + 0.05);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.085, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
        o.connect(g);
        g.connect(this.master);
        o.start(t);
        o.stop(t + 0.07);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(1800, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.12, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        src.connect(hp);
        hp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.25, 0.18);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Mister Freeze: an icy freeze-ray beam — a glassy swept sine tone with a
  // cold high shimmer and a crystalline high-pass hiss as it grows.
  misterfreeze() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1320, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.34);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.12, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.4);

      const partials = [1760, 2349, 3136, 2637];
      for (let i = 0; i < partials.length; i++) {
        const t = now + i * 0.055;
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(partials[i], t);
        const og = ctx.createGain();
        og.gain.setValueAtTime(0.0001, t);
        og.gain.exponentialRampToValueAtTime(0.055, t + 0.004);
        og.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        o.connect(og);
        og.connect(this.master);
        o.start(t);
        o.stop(t + 0.16);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(2600, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
        src.connect(hp);
        hp.connect(ng);
        ng.connect(this.master);
        src.start(now, Math.random() * 0.2, 0.38);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Mister Freeze shatter: a frozen target bursting into ice shards — a bright
  // high-pass crack, a cascade of falling glassy tinkles and a low icy thump.
  freezeShatter(pos = null) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const out = this._spatialOut(pos, this.master);
      const now = ctx.currentTime;
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(2200, now);
        hp.frequency.exponentialRampToValueAtTime(4200, now + 0.22);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.2, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
        src.connect(hp);
        hp.connect(g);
        g.connect(out);
        src.start(now, Math.random() * 0.2, 0.36);
      }
      const notes = [2637, 3136, 2349, 3520, 2093, 2960, 1760];
      for (let i = 0; i < notes.length; i++) {
        const t = now + i * 0.036;
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(notes[i], t);
        o.frequency.exponentialRampToValueAtTime(notes[i] * 0.62, t + 0.13);
        const og = ctx.createGain();
        og.gain.setValueAtTime(0.0001, t);
        og.gain.exponentialRampToValueAtTime(0.085, t + 0.004);
        og.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        o.connect(og);
        og.connect(out);
        o.start(t);
        o.stop(t + 0.18);
      }
      const thump = ctx.createOscillator();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(190, now);
      thump.frequency.exponentialRampToValueAtTime(58, now + 0.24);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.0001, now);
      tg.gain.exponentialRampToValueAtTime(0.18, now + 0.01);
      tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      thump.connect(tg);
      tg.connect(out);
      thump.start(now);
      thump.stop(now + 0.3);
    } catch (_) {
      /* ignore */
    }
  }

  // Buzz Swarm launch: an angry bee swarm — three detuned buzzy sawtooth
  // voices wobbling in pitch through band-pass filters, plus a fluttering
  // wing-beat noise layer.
  buzz() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const voices = [
        { f: 185, g: 0.055, delay: 0.0 },
        { f: 223, g: 0.048, delay: 0.03 },
        { f: 268, g: 0.04, delay: 0.06 },
      ];
      for (const v of voices) {
        const t = now + v.delay;
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(v.f, t);
        osc.frequency.exponentialRampToValueAtTime(v.f * 1.12, t + 0.2);
        osc.frequency.exponentialRampToValueAtTime(v.f * 0.94, t + 0.46);
        osc.frequency.exponentialRampToValueAtTime(v.f * 1.06, t + 0.7);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 2.4;
        bp.frequency.setValueAtTime(v.f * 2.1, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(v.g, t + 0.06);
        g.gain.setValueAtTime(v.g, t + 0.24);
        g.gain.exponentialRampToValueAtTime(v.g * 0.42, t + 0.4);
        g.gain.exponentialRampToValueAtTime(v.g * 0.9, t + 0.58);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.86);
        osc.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.88);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.6;
        bp.frequency.setValueAtTime(520, now);
        bp.frequency.linearRampToValueAtTime(760, now + 0.45);
        bp.frequency.linearRampToValueAtTime(560, now + 0.85);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.075, now + 0.05);
        g.gain.exponentialRampToValueAtTime(0.03, now + 0.28);
        g.gain.exponentialRampToValueAtTime(0.07, now + 0.46);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.88);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.2, 0.9);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Buzz Swarm sting pulse: two quick angry sawtooth stings (a sharp falling
  // "bzzt") plus a tiny wing-flutter noise tick. Kept quiet because it repeats
  // around twelve times while the flock stings a target.
  buzzSting() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.065;
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(540 + i * 90, t);
        osc.frequency.exponentialRampToValueAtTime(350 + i * 40, t + 0.055);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.045, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.075);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 2.0;
        bp.frequency.setValueAtTime(880, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.03, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.2, 0.1);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Roboto launch: mecha materialises / powers up — a rising servo whine,
  // a bright mechanical power hum and a short band-passed thruster whoosh.
  roboto() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // rising servo whine
      const servo = ctx.createOscillator();
      servo.type = 'sawtooth';
      servo.frequency.setValueAtTime(170, now);
      servo.frequency.exponentialRampToValueAtTime(760, now + 0.24);
      servo.frequency.exponentialRampToValueAtTime(520, now + 0.42);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.0001, now);
      sg.gain.exponentialRampToValueAtTime(0.065, now + 0.03);
      sg.gain.exponentialRampToValueAtTime(0.035, now + 0.28);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
      const sBp = ctx.createBiquadFilter();
      sBp.type = 'bandpass';
      sBp.Q.value = 2.2;
      sBp.frequency.setValueAtTime(900, now);
      sBp.frequency.exponentialRampToValueAtTime(1900, now + 0.3);
      servo.connect(sBp);
      sBp.connect(sg);
      sg.connect(this.master);
      servo.start(now);
      servo.stop(now + 0.48);

      // mechanical power-up hum
      const hum = ctx.createOscillator();
      hum.type = 'triangle';
      hum.frequency.setValueAtTime(220, now + 0.1);
      hum.frequency.exponentialRampToValueAtTime(440, now + 0.36);
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.0001, now + 0.1);
      hg.gain.exponentialRampToValueAtTime(0.06, now + 0.16);
      hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
      hum.connect(hg);
      hg.connect(this.master);
      hum.start(now + 0.1);
      hum.stop(now + 0.46);

      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.4;
        bp.frequency.setValueAtTime(420, now);
        bp.frequency.exponentialRampToValueAtTime(1400, now + 0.28);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.085, now + 0.05);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.master);
        src.start(now, Math.random() * 0.2, 0.44);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Roboto giant punch landing: deep sub-bass boom + two bright metallic
  // clang partials + a low-passed crunch burst.
  robotoPunch() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // heavy impact boom
      const boom = ctx.createOscillator();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(155, now);
      boom.frequency.exponentialRampToValueAtTime(42, now + 0.3);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, now);
      bg.gain.exponentialRampToValueAtTime(0.34, now + 0.008);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      boom.connect(bg);
      bg.connect(this.master);
      boom.start(now);
      boom.stop(now + 0.4);

      // metallic clang partials
      const partials = [520, 785];
      for (let i = 0; i < partials.length; i++) {
        const t = now + i * 0.006;
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(partials[i], t);
        o.frequency.exponentialRampToValueAtTime(partials[i] * 0.72, t + 0.22);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.105 - i * 0.025, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
        o.connect(g);
        g.connect(this.master);
        o.start(t);
        o.stop(t + 0.28);
      }

      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1200, now);
        lp.frequency.exponentialRampToValueAtTime(280, now + 0.22);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.2, now + 0.005);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
        src.connect(lp);
        lp.connect(ng);
        ng.connect(this.master);
        src.start(now, Math.random() * 0.2, 0.32);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Cube World: blocky metamorphosis — a rising triangle morph whirr, two
  // stepped square "cube lock" blips and a band-passed geometric whoosh.
  cubeWorld() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const morph = ctx.createOscillator();
      morph.type = 'triangle';
      morph.frequency.setValueAtTime(150, now);
      morph.frequency.exponentialRampToValueAtTime(340, now + 0.34);
      const mg = ctx.createGain();
      mg.gain.setValueAtTime(0.0001, now);
      mg.gain.exponentialRampToValueAtTime(0.055, now + 0.03);
      mg.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      morph.connect(mg);
      mg.connect(this.master);
      morph.start(now);
      morph.stop(now + 0.44);

      for (let i = 0; i < 2; i++) {
        const t = now + 0.09 + i * 0.1;
        const f = i === 0 ? 520 : 760;
        const blip = ctx.createOscillator();
        blip.type = 'square';
        blip.frequency.setValueAtTime(f, t);
        blip.frequency.exponentialRampToValueAtTime(f * 0.5, t + 0.07);
        const bg = ctx.createGain();
        bg.gain.setValueAtTime(0.0001, t);
        bg.gain.exponentialRampToValueAtTime(0.035, t + 0.004);
        bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
        blip.connect(bg);
        bg.connect(this.master);
        blip.start(t);
        blip.stop(t + 0.095);
      }

      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 2.4;
        bp.frequency.setValueAtTime(480, now);
        bp.frequency.exponentialRampToValueAtTime(1600, now + 0.32);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.06, now + 0.04);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.master);
        src.start(now, Math.random() * 0.2, 0.42);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Abundance: golden coin shower — six bright falling coin-clink triangle
  // notes (a sparkling cascade) over a soft band-passed coin-rain shimmer.
  abundance() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const notes = [1568, 2093, 2637, 3136, 2349, 3520];
      for (let i = 0; i < notes.length; i++) {
        const t = now + i * 0.055;
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(notes[i], t);
        o.frequency.exponentialRampToValueAtTime(notes[i] * 0.985, t + 0.24);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.07 - i * 0.004, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        o.connect(g);
        g.connect(this.master);
        o.start(t);
        o.stop(t + 0.32);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 2.0;
        bp.frequency.setValueAtTime(3200, now);
        bp.frequency.linearRampToValueAtTime(4200, now + 0.6);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.045, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.2, 0.72);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Ooo the colors: a playful rainbow sweep — seven bright ascending triangle
  // notes (a quick colour-wheel arpeggio) over a rising band-passed shimmer.
  oooColors() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98];
      for (let i = 0; i < notes.length; i++) {
        const t = now + i * 0.06;
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(notes[i], t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.065, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
        o.connect(g);
        g.connect(this.master);
        o.start(t);
        o.stop(t + 0.34);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 2.0;
        bp.frequency.setValueAtTime(1200, now);
        bp.frequency.exponentialRampToValueAtTime(3600, now + 0.55);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.05, now + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.2, 0.68);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Slow Motion: tape-warp time-dilation sweep — a descending sawtooth glide
  // and a descending triangle sub-glide over a falling band-passed whoosh.
  slowMotion() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const voices = [
        { type: 'sawtooth', f0: 620, f1: 92, peak: 0.075, dur: 1.15 },
        { type: 'triangle', f0: 310, f1: 46, peak: 0.09, dur: 1.25 },
      ];
      for (const v of voices) {
        const o = ctx.createOscillator();
        o.type = v.type;
        o.frequency.setValueAtTime(v.f0, now);
        o.frequency.exponentialRampToValueAtTime(v.f1, now + v.dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(v.peak, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, now + v.dur);
        o.connect(g);
        g.connect(this.master);
        o.start(now);
        o.stop(now + v.dur + 0.02);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.4;
        bp.frequency.setValueAtTime(2400, now);
        bp.frequency.exponentialRampToValueAtTime(280, now + 0.9);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.05, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.2, 1.15);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Come Over Here: metallic chain rattle + spear zip as the harpoon shoots out.
  comeoverhere() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const oscs = [
        { type: 'triangle', f0: 1450, f1: 380, peak: 0.1, stop: 0.26 },
        { type: 'sine', f0: 150, f1: 70, peak: 0.13, stop: 0.24 },
      ];
      for (const o of oscs) {
        const osc = ctx.createOscillator();
        osc.type = o.type;
        osc.frequency.setValueAtTime(o.f0, now);
        osc.frequency.exponentialRampToValueAtTime(o.f1, now + o.stop);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(o.peak, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + o.stop);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + o.stop + 0.02);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.0;
        bp.frequency.setValueAtTime(2600, now);
        bp.frequency.exponentialRampToValueAtTime(900, now + 0.3);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.25, 0.36);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Come Over Here grab: heavy chain clank + latch impact.
  comeoverhereGrab(pos = null) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const out = this._spatialOut(pos, this.master);
      const now = ctx.currentTime;
      const oscs = [
        { type: 'square', f0: 320, f1: 170, peak: 0.07, stop: 0.16 },
        { type: 'triangle', f0: 840, f1: 420, peak: 0.1, stop: 0.24 },
      ];
      for (const o of oscs) {
        const osc = ctx.createOscillator();
        osc.type = o.type;
        osc.frequency.setValueAtTime(o.f0, now);
        osc.frequency.exponentialRampToValueAtTime(o.f1, now + o.stop);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(o.peak, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, now + o.stop);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + o.stop + 0.02);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 3200;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.12, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        src.connect(hp);
        hp.connect(g);
        g.connect(out);
        src.start(now, Math.random() * 0.25, 0.2);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Wind: soft gusty breeze (low-passed swell + rustling band-passed leaves)
  // with a gentle whistling tone.
  wind() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(470, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.7);
      osc.frequency.exponentialRampToValueAtTime(500, now + 1.7);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(0.035, now + 0.45);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
      osc.connect(og);
      og.connect(this.master);
      osc.start(now);
      osc.stop(now + 1.85);
      if (this.noiseBuffer) {
        const layers = [
          { type: 'lowpass', freq: 520, sweep: 900, q: 0.8, peak: 0.12 },
          { type: 'bandpass', freq: 1700, sweep: 2600, q: 0.7, peak: 0.055 },
        ];
        for (const l of layers) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const f = ctx.createBiquadFilter();
          f.type = l.type;
          f.Q.value = l.q;
          f.frequency.setValueAtTime(l.freq, now);
          f.frequency.exponentialRampToValueAtTime(l.sweep, now + 0.8);
          f.frequency.exponentialRampToValueAtTime(l.freq, now + 1.8);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(l.peak, now + 0.45);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);
          src.connect(f);
          f.connect(g);
          g.connect(this.master);
          src.start(now, Math.random() * 0.25, 1.88);
        }
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Roodooken: energy fireball launch — low pressure surge + electric whine
  // + sweeping band-passed blast whoosh.
  roodooken() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const oscs = [
        { type: 'sawtooth', f0: 185, f1: 88, peak: 0.11, stop: 0.42 },
        { type: 'square', f0: 760, f1: 260, peak: 0.045, stop: 0.34 },
      ];
      for (const o of oscs) {
        const osc = ctx.createOscillator();
        osc.type = o.type;
        osc.frequency.setValueAtTime(o.f0, now);
        osc.frequency.exponentialRampToValueAtTime(o.f1, now + o.stop);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(o.peak, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + o.stop);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + o.stop + 0.02);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 0.85;
        bp.frequency.setValueAtTime(520, now);
        bp.frequency.exponentialRampToValueAtTime(2300, now + 0.14);
        bp.frequency.exponentialRampToValueAtTime(600, now + 0.4);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.17, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.2, 0.44);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Roodooken impact: deep shove whomp + electric crackle.
  roodookenHit(pos = null) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const out = this._spatialOut(pos, this.master);
      const now = ctx.currentTime;
      const thud = ctx.createOscillator();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(140, now);
      thud.frequency.exponentialRampToValueAtTime(46, now + 0.22);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.0001, now);
      tg.gain.exponentialRampToValueAtTime(0.22, now + 0.008);
      tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      thud.connect(tg);
      tg.connect(out);
      thud.start(now);
      thud.stop(now + 0.32);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 2800;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.11, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
        src.connect(hp);
        hp.connect(g);
        g.connect(out);
        src.start(now, Math.random() * 0.25, 0.22);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Kitty: a cute synthesized "mew" (two pitch-gliding oscillators) followed
  // by three bright makeover sparkle chimes.
  kitty() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const meow = [
        { type: 'triangle', f0: 620, f1: 990, f2: 540, peak: 0.11 },
        { type: 'sine', f0: 1240, f1: 1580, f2: 1180, peak: 0.045 },
      ];
      for (const m of meow) {
        const osc = ctx.createOscillator();
        osc.type = m.type;
        osc.frequency.setValueAtTime(m.f0, now);
        osc.frequency.exponentialRampToValueAtTime(m.f1, now + 0.11);
        osc.frequency.exponentialRampToValueAtTime(m.f2, now + 0.34);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(m.peak, now + 0.03);
        g.gain.exponentialRampToValueAtTime(m.peak * 0.7, now + 0.18);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.4);
      }
      const notes = [1046.5, 1318.5, 1568.0];
      for (let i = 0; i < notes.length; i++) {
        const t0 = now + 0.16 + i * 0.07;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(notes[i], t0);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.065, t0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t0);
        osc.stop(t0 + 0.4);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Flood: a deep rising water surge — low-passed swell noise + sub rumble.
  flood() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(58, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 1.7);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(0.18, now + 0.55);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
      osc.connect(og);
      og.connect(this.master);
      osc.start(now);
      osc.stop(now + 1.95);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.Q.value = 1.1;
        lp.frequency.setValueAtTime(180, now);
        lp.frequency.exponentialRampToValueAtTime(760, now + 0.8);
        lp.frequency.exponentialRampToValueAtTime(240, now + 1.8);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.2, now + 0.6);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
        src.connect(lp);
        lp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.25, 1.92);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Snow: a soft airy winter whisper plus two gentle falling icicle chimes.
  snow() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 0.7;
        bp.frequency.setValueAtTime(1100, now);
        bp.frequency.exponentialRampToValueAtTime(1900, now + 0.7);
        bp.frequency.exponentialRampToValueAtTime(1200, now + 1.7);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.055, now + 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.75);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.25, 1.78);
      }
      const notes = [1318.5, 1760.0];
      for (let i = 0; i < notes.length; i++) {
        const t0 = now + 0.12 + i * 0.2;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(notes[i], t0);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.62);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t0);
        osc.stop(t0 + 0.65);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Rain: a steady two-layer shower — band-passed patter plus a high hiss.
  rain() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      if (!this.noiseBuffer) return;
      const layers = [
        { type: 'bandpass', freq: 1500, q: 0.55, peak: 0.13, attack: 0.3, hold: 1.5, decay: 0.6 },
        { type: 'highpass', freq: 3800, q: 0.7, peak: 0.05, attack: 0.4, hold: 1.4, decay: 0.6 },
      ];
      for (const l of layers) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const f = ctx.createBiquadFilter();
        f.type = l.type;
        f.Q.value = l.q;
        f.frequency.setValueAtTime(l.freq, now);
        const g = ctx.createGain();
        const t1 = now + l.attack;
        const t2 = t1 + l.hold;
        const t3 = t2 + l.decay;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(l.peak, t1);
        g.gain.setValueAtTime(l.peak, t2);
        g.gain.exponentialRampToValueAtTime(0.0001, t3);
        src.connect(f);
        f.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.2, l.attack + l.hold + l.decay + 0.02);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Boomerang: whirring throw whoosh — a falling triangle "whirr" plus an airy
  // band-passed noise sweep as the painted wooden boomerang leaves the hand.
  boomerang() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(225, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.09, now + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.58);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 0.9;
        bp.frequency.setValueAtTime(700, now);
        bp.frequency.exponentialRampToValueAtTime(2200, now + 0.16);
        bp.frequency.exponentialRampToValueAtTime(900, now + 0.42);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.15, now + 0.04);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.master);
        src.start(now, Math.random() * 0.25, 0.46);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Boomerang catch: a soft wooden "tok" plus a bright little caught-it chime.
  boomerangCatch(pos = null) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const out = this._spatialOut(pos, this.master);
      const now = ctx.currentTime;
      const notes = [
        { f: 520, type: 'triangle', peak: 0.13, decay: 0.12 },
        { f: 780, type: 'sine', peak: 0.075, decay: 0.2 },
      ];
      for (const n of notes) {
        const osc = ctx.createOscillator();
        osc.type = n.type;
        osc.frequency.setValueAtTime(n.f, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(n.peak, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, now + n.decay);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + n.decay + 0.02);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Cupid: bowstring twang (plucked saw/sine pitch drop) + airy arrow whoosh.
  cupid() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      // plucked string: quick falling twang with a second harmonic
      for (let i = 0; i < 2; i++) {
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? 'triangle' : 'sawtooth';
        const f0 = i === 0 ? 330 : 165;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.42, now + 0.18);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(i === 0 ? 0.2 : 0.08, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.28);
      }
      // arrow whoosh
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 0.9;
        bp.frequency.setValueAtTime(2600, now + 0.02);
        bp.frequency.exponentialRampToValueAtTime(700, now + 0.3);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.13, now + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(now + 0.02, Math.random() * 0.25, 0.36);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Cupid love flourish: sparkling ascending harp arpeggio when a planet falls
  // in love and drifts toward its nearest neighbour.
  cupidLove() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      for (let i = 0; i < notes.length; i++) {
        const t0 = now + i * 0.065;
        for (let h = 0; h < 2; h++) {
          const osc = ctx.createOscillator();
          osc.type = h === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(notes[i] * (h === 0 ? 1 : 2), t0);
          const g = ctx.createGain();
          const peak = h === 0 ? 0.085 : 0.03;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42 + i * 0.04);
          osc.connect(g);
          g.connect(this.master);
          osc.start(t0);
          osc.stop(t0 + 0.55);
        }
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Protein Bar: kind 0 = crinkly wrapper unwrap, 1..3 = crunchy bites (each
  // successive bite a little higher/tighter), 4 = soft blue-filter whoosh.
  proteinChomp(kind = 1) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      if (kind === 4) {
        // soft descending sub "whoomp" + airy rising sweep as the blue filter fades in
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(118, now);
        osc.frequency.exponentialRampToValueAtTime(58, now + 0.8);
        const og = ctx.createGain();
        og.gain.setValueAtTime(0.0001, now);
        og.gain.exponentialRampToValueAtTime(0.14, now + 0.08);
        og.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
        osc.connect(og);
        og.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.95);
        if (this.noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.Q.value = 1.2;
          lp.frequency.setValueAtTime(240, now);
          lp.frequency.exponentialRampToValueAtTime(1300, now + 0.65);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(0.09, now + 0.3);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
          src.connect(lp);
          lp.connect(g);
          g.connect(this.master);
          src.start(now, Math.random() * 0.2, 0.92);
        }
        return;
      }
      if (this.noiseBuffer) {
        if (kind === 0) {
          // three quick crinkly wrapper ticks
          for (let i = 0; i < 3; i++) {
            const t0 = now + i * 0.045;
            const src = ctx.createBufferSource();
            src.buffer = this.noiseBuffer;
            const hp = ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.value = 3200 + i * 500;
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(0.075, t0 + 0.004);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.055);
            src.connect(hp);
            hp.connect(g);
            g.connect(this.master);
            src.start(t0, Math.random() * 0.3, 0.07);
          }
          return;
        }
        // crunchy bite: three tightly spaced filtered noise crunches
        const bite = Math.max(1, Math.min(3, kind));
        const center = 680 + bite * 240;
        for (let i = 0; i < 3; i++) {
          const t0 = now + i * 0.03;
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.value = 0.9;
          bp.frequency.setValueAtTime(center + i * 280, t0);
          bp.frequency.exponentialRampToValueAtTime(center * 0.55, t0 + 0.09);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.2 - i * 0.045, t0 + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.1);
          src.connect(bp);
          bp.connect(g);
          g.connect(this.master);
          src.start(t0, Math.random() * 0.3, 0.12);
        }
      }
      if (kind >= 1) {
        // small low chomp thump under the crunch
        const thud = ctx.createOscillator();
        thud.type = 'triangle';
        const f0 = 150 + Math.min(3, kind) * 14;
        thud.frequency.setValueAtTime(f0, now);
        thud.frequency.exponentialRampToValueAtTime(68, now + 0.11);
        const tg = ctx.createGain();
        tg.gain.setValueAtTime(0.0001, now);
        tg.gain.exponentialRampToValueAtTime(0.12, now + 0.005);
        tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
        thud.connect(tg);
        tg.connect(this.master);
        thud.start(now);
        thud.stop(now + 0.17);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Beer Bottle weapon: short throw whoosh with a glassy clink on launch.
  beerThrow() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 0.8;
        bp.frequency.setValueAtTime(1700, now);
        bp.frequency.exponentialRampToValueAtTime(520, now + 0.22);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.14, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.3, 0.28);
      }
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const f = 1900 + Math.random() * 500;
      osc.frequency.setValueAtTime(f, now);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(0.075, now + 0.004);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(og);
      og.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.16);
    } catch (_) {
      /* ignore */
    }
  }

  // Beer Bottle shatter: glass smash (high-passed noise crack + ringing glass
  // partials) plus a wet beer splash and low impact thud.
  beerShatter(kind = 'hit', pos = null) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const out = this._spatialOut(pos, this.master);
      const now = ctx.currentTime;
      // low impact thud
      const thud = ctx.createOscillator();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(135, now);
      thud.frequency.exponentialRampToValueAtTime(48, now + 0.13);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.0001, now);
      tg.gain.exponentialRampToValueAtTime(0.3, now + 0.004);
      tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      thud.connect(tg);
      tg.connect(out);
      thud.start(now);
      thud.stop(now + 0.24);
      if (this.noiseBuffer) {
        // sharp glass crack
        const crack = ctx.createBufferSource();
        crack.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 2400;
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.0001, now);
        cg.gain.exponentialRampToValueAtTime(0.42, now + 0.003);
        cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        crack.connect(hp);
        hp.connect(cg);
        cg.connect(out);
        crack.start(now, Math.random() * 0.2, 0.24);
        // liquid splash
        const splash = ctx.createBufferSource();
        splash.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 0.7;
        bp.frequency.setValueAtTime(1400, now + 0.015);
        bp.frequency.exponentialRampToValueAtTime(330, now + 0.42);
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.0001, now + 0.015);
        sg.gain.exponentialRampToValueAtTime(0.18, now + 0.04);
        sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
        splash.connect(bp);
        bp.connect(sg);
        sg.connect(out);
        splash.start(now + 0.015, Math.random() * 0.25, 0.46);
      }
      // ringing glass shards
      for (let i = 0; i < 6; i++) {
        const t0 = now + Math.random() * 0.06;
        const osc = ctx.createOscillator();
        osc.type = i % 2 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(1700 + Math.random() * 4600, t0);
        osc.frequency.exponentialRampToValueAtTime(1200 + Math.random() * 2600, t0 + 0.16);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.05 + Math.random() * 0.07, t0 + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09 + Math.random() * 0.18);
        osc.connect(g);
        g.connect(out);
        osc.start(t0);
        osc.stop(t0 + 0.3);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Cartoon spring "boing" played at every banana bounce (bounce 1..3; each
  // successive bounce twangs a little higher).
  boing(bounce = 1, pos = null) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const out = this._spatialOut(pos, this.master);
      const now = ctx.currentTime;
      const base = 260 + (Math.max(1, Math.min(3, bounce | 0)) - 1) * 70;
      // twangy spring: triangle wave whose pitch wobbles via a decaying LFO
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(22, now);
      lfo.frequency.exponentialRampToValueAtTime(13, now + 0.32);
      const lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(base * 0.55, now);
      lfoGain.gain.exponentialRampToValueAtTime(1, now + 0.34);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      osc.frequency.setValueAtTime(base * 2.6, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.9, now + 0.34);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.42, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.14, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.44);
      lfo.start(now);
      lfo.stop(now + 0.44);
      // bright second harmonic pluck on top of the spring twang
      const osc2 = ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(base * 4.0, now);
      osc2.frequency.exponentialRampToValueAtTime(base * 1.8, now + 0.2);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, now);
      g2.gain.exponentialRampToValueAtTime(0.1, now + 0.008);
      g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc2.connect(g2);
      g2.connect(out);
      osc2.start(now);
      osc2.stop(now + 0.18);
    } catch (_) {
      /* ignore */
    }
  }

  // Rising chime when a weapon powerup is collected.
  pickup(pos = null) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const out = this._spatialOut(pos, this.master);
      const now = ctx.currentTime;
      const notes = [659.25, 880, 1318.5];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t0 = now + i * 0.065;
        osc.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.2, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
        osc.connect(g);
        g.connect(out);
        osc.start(t0);
        osc.stop(t0 + 0.22);
      });
    } catch (_) {
      /* ignore */
    }
  }

  // Realistic rocket-launch sound effect for homing missiles only. Plays the
  // pre-calculated missile-launch.wav (igniter snap, ignition thump, propellant
  // fwoosh, burning rocket motor roar with flutter, receding exhaust hiss and
  // crackles) with a small random pitch shift so repeated launches vary. Falls
  // back to the old synthesized launch whoosh only if the WAV has not loaded.
  missile() {
    if (!this.ctx || this.muted) return;
    if (this.missileBuffer) {
      try {
        const ctx = this.ctx;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const src = ctx.createBufferSource();
        src.buffer = this.missileBuffer;
        src.playbackRate.value = 0.97 + Math.random() * 0.06; // 0.97x .. 1.03x
        const g = ctx.createGain();
        g.gain.value = MISSILE_GAIN;
        src.connect(g);
        g.connect(this.master);
        src.start();
        return;
      } catch (_) {
        /* fall through to the synthesized launch whoosh */
      }
    }
    // Not loaded yet: retry the fetch for next time and use the synth fallback.
    this.loadMissile();
    this.playSynthMissile();
  }

  // Original synthesized launch whoosh, kept only as a load fallback.
  playSynthMissile() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.24);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(700, now);
      filter.frequency.exponentialRampToValueAtTime(1900, now + 0.24);
      filter.Q.value = 1.4;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.2, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.32);
    } catch (_) {
      /* ignore */
    }
  }

  // Dual Lasers: twin laser-machine-gun "pew" — two short, slightly detuned
  // laser zaps (bright sawtooth + square gliding down) over a quick high-passed
  // sizzle. Synthesized (no sample file); safe with or without a noise buffer.
  dualLasers() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const zaps = [
        { type: 'sawtooth', f0: 2400, f1: 520, peak: 0.085, dur: 0.11 },
        { type: 'square', f0: 1860, f1: 390, peak: 0.06, dur: 0.12 },
      ];
      for (const z of zaps) {
        const o = ctx.createOscillator();
        o.type = z.type;
        o.frequency.setValueAtTime(z.f0, now);
        o.frequency.exponentialRampToValueAtTime(z.f1, now + z.dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(z.peak, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, now + z.dur);
        o.connect(g);
        g.connect(this.master);
        o.start(now);
        o.stop(now + z.dur + 0.01);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(3200, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.055, now + 0.003);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
        src.connect(hp);
        hp.connect(ng);
        ng.connect(this.master);
        src.start(now, Math.random() * 0.1, 0.07);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Quad Laser: purple-white 4-barrel laser chord — four short, staggered,
  // slightly detuned laser zaps (sawtooth / square / triangle gliding down)
  // over a quick high-passed sizzle. Synthesized (no sample file); safe with
  // or without a noise buffer.
  quadLaser() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const zaps = [
        { type: 'sawtooth', f0: 2800, f1: 600, peak: 0.065, dur: 0.1, delay: 0.0 },
        { type: 'square', f0: 2240, f1: 470, peak: 0.05, dur: 0.11, delay: 0.006 },
        { type: 'sawtooth', f0: 3120, f1: 680, peak: 0.055, dur: 0.1, delay: 0.012 },
        { type: 'triangle', f0: 1680, f1: 340, peak: 0.07, dur: 0.12, delay: 0.018 },
      ];
      for (const z of zaps) {
        const t = now + z.delay;
        const o = ctx.createOscillator();
        o.type = z.type;
        o.frequency.setValueAtTime(z.f0, t);
        o.frequency.exponentialRampToValueAtTime(z.f1, t + z.dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(z.peak, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + z.dur);
        o.connect(g);
        g.connect(this.master);
        o.start(t);
        o.stop(t + z.dur + 0.01);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(3600, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.065, now + 0.003);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
        src.connect(hp);
        hp.connect(ng);
        ng.connect(this.master);
        src.start(now, Math.random() * 0.1, 0.09);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Sinewavenator: a wavy green "sine sweep" — a sine oscillator and an
  // octave-lower triangle oscillator wobbling back and forth between two
  // pitches (440 ↔ 660 Hz / 220 ↔ 330 Hz) over a rising band-passed shimmer.
  // Synthesized (no sample file); safe with or without a noise buffer.
  sinewavenator() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const waves = [
        { type: 'sine', notes: [440, 660, 440, 660, 440, 660], peak: 0.12, dur: 0.36 },
        { type: 'triangle', notes: [220, 330, 220, 330, 220, 330], peak: 0.07, dur: 0.38 },
      ];
      for (const w of waves) {
        const o = ctx.createOscillator();
        o.type = w.type;
        o.frequency.setValueAtTime(w.notes[0], now);
        for (let i = 1; i < w.notes.length; i++) {
          o.frequency.exponentialRampToValueAtTime(w.notes[i], now + (w.dur * i) / w.notes.length);
        }
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(w.peak, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + w.dur);
        o.connect(g);
        g.connect(this.master);
        o.start(now);
        o.stop(now + w.dur + 0.02);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.2;
        bp.frequency.setValueAtTime(1200, now);
        bp.frequency.exponentialRampToValueAtTime(2600, now + 0.3);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.045, now + 0.02);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.master);
        src.start(now, Math.random() * 0.1, 0.36);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Star Power: radiant Sun launch — a deep solar thump (sine 140 → 46 Hz)
  // under three staggered rising triangle shimmer notes (one chord per Sun
  // type: yellow C5/E5/G5, green A4/C#5/E5, red G4/B4/D5) plus an optional
  // band-passed whoosh. Synthesized (no sample file); safe with/without noise.
  starPower(typeIndex = 0) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const chords = [
        [523.25, 659.25, 783.99], // Yellow Sun: C major arpeggio
        [440.0, 554.37, 659.25], // Green Sun: A major arpeggio
        [392.0, 493.88, 587.33], // Red Sun: G major arpeggio
      ];
      const chord = chords[((Math.trunc(typeIndex) % chords.length) + chords.length) % chords.length];
      // deep solar thump
      const low = ctx.createOscillator();
      low.type = 'sine';
      low.frequency.setValueAtTime(140, now);
      low.frequency.exponentialRampToValueAtTime(46, now + 0.42);
      const lg = ctx.createGain();
      lg.gain.setValueAtTime(0.0001, now);
      lg.gain.exponentialRampToValueAtTime(0.22, now + 0.012);
      lg.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
      low.connect(lg);
      lg.connect(this.master);
      low.start(now);
      low.stop(now + 0.52);
      // radiant sun chord shimmer
      for (let i = 0; i < chord.length; i++) {
        const t = now + i * 0.025;
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(chord[i], t);
        o.frequency.exponentialRampToValueAtTime(chord[i] * 1.5, t + 0.28);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.06, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
        o.connect(g);
        g.connect(this.master);
        o.start(t);
        o.stop(t + 0.4);
      }
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.1;
        bp.frequency.setValueAtTime(700, now);
        bp.frequency.exponentialRampToValueAtTime(2600, now + 0.35);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.12, now + 0.025);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.master);
        src.start(now, Math.random() * 0.1, 0.38);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Fan: short fan-whir / wind-whoosh tick while the trigger is held. A
  // band-passed noise whoosh and a triangle motor/blade hum both rise in pitch
  // and gain with `spinNorm` (0 idle → 1 full speed), so the overlapping ticks
  // build into a rising fan roar. Synthesized; safe with or without a noise
  // buffer; respects `muted` and swallows Web Audio errors.
  fan(spinNorm = 0, strength = 0.35) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const s = Math.max(0, Math.min(1, Number(spinNorm) || 0));
      const g0 = Math.max(0.35, Math.min(1, Number(strength) || 0.35));
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 0.85;
        bp.frequency.setValueAtTime(360 + s * 900, now);
        bp.frequency.exponentialRampToValueAtTime(500 + s * 1250, now + 0.06);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.03 + 0.055 * s * g0, now + 0.01);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.master);
        src.start(now, Math.random() * 0.2, 0.1);
      }
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(68 + s * 150, now);
      o.frequency.exponentialRampToValueAtTime(82 + s * 175, now + 0.07);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(0.02 + 0.035 * s * g0, now + 0.01);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      o.connect(og);
      og.connect(this.master);
      o.start(now);
      o.stop(now + 0.09);
    } catch (_) {
      /* ignore */
    }
  }

  // Power Spray: sharp high-pressure water-jet tick — a bright high-passed
  // band-pass noise hiss whose filter sweeps down (5200 → 3000 Hz) plus a
  // short triangle pressure-pump throb (118 → 92 Hz). Synthesized; overlapping
  // ticks at 0.06 s form a forceful spray roar. Safe with or without a noise
  // buffer; respects `muted` and swallows Web Audio errors.
  powerSpray() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 0.7;
        bp.frequency.setValueAtTime(5200 + Math.random() * 900, now);
        bp.frequency.exponentialRampToValueAtTime(3000 + Math.random() * 500, now + 0.11);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(2200, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.16 + Math.random() * 0.04, now + 0.007);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
        src.connect(bp);
        bp.connect(hp);
        hp.connect(g);
        g.connect(this.master);
        src.start(now, Math.random() * 0.3, 0.15);
      }
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(118 + Math.random() * 10, now);
      o.frequency.exponentialRampToValueAtTime(92, now + 0.1);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(0.05, now + 0.01);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      o.connect(og);
      og.connect(this.master);
      o.start(now);
      o.stop(now + 0.13);
    } catch (_) {
      /* ignore */
    }
  }

  // Charlie the bulldog's bark. Plays the pre-calculated 4-second
  // charlie-bark.wav (double "woof-woof!" + low growl + fading panting;
  // pitch scales playbackRate, through BARK_GAIN) whenever it has loaded.
  // Falls back to the synthesized gruff "woof-woof!" (each woof is a low
  // sawtooth growl 150 Hz → 69 Hz through a band-pass formant sweeping
  // 620 → 320 Hz plus a short breath-noise burst 1100 → 450 Hz when a noise
  // buffer is available; `barks` = number of woofs (1–3), `pitch` scales the
  // growl). Respects `muted` and swallows Web Audio errors.
  bark(barks = 2, pitch = 1) {
    if (!this.ctx || this.muted) return;
    if (this.barkBuffer) {
      try {
        const ctx = this.ctx;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const src = ctx.createBufferSource();
        src.buffer = this.barkBuffer;
        src.playbackRate.value = Math.max(0.5, Math.min(2, Number(pitch) || 1));
        const g = ctx.createGain();
        g.gain.value = BARK_GAIN;
        src.connect(g);
        g.connect(this.master);
        src.start();
        return;
      } catch (_) {
        /* fall through to the synthesized bark */
      }
    }
    // Not loaded yet: retry the fetch for next time and use the synth fallback.
    this.loadBark();
    try {
      const ctx = this.ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const n = Math.max(1, Math.min(3, Math.round(Number(barks)) || 1));
      const base = 150 * (Number(pitch) || 1);
      for (let i = 0; i < n; i++) {
        const t = now + i * 0.215;
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(base * (i ? 0.94 : 1), t);
        o.frequency.exponentialRampToValueAtTime(base * 0.46, t + 0.15);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.1;
        bp.frequency.setValueAtTime(620, t);
        bp.frequency.exponentialRampToValueAtTime(320, t + 0.16);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.16, t + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
        o.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        o.start(t);
        o.stop(t + 0.2);
        if (this.noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const nf = ctx.createBiquadFilter();
          nf.type = 'bandpass';
          nf.Q.value = 0.9;
          nf.frequency.setValueAtTime(1100, t);
          nf.frequency.exponentialRampToValueAtTime(450, t + 0.12);
          const ng = ctx.createGain();
          ng.gain.setValueAtTime(0.0001, t);
          ng.gain.exponentialRampToValueAtTime(0.09, t + 0.01);
          ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
          src.connect(nf);
          nf.connect(ng);
          ng.connect(this.master);
          src.start(t, Math.random() * 0.2, 0.16);
        }
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Spawn sound for the Charlie weapon: a double "woof-woof!" right as
  // Charlie pops onto the floor in front of the player.
  charlie() {
    this.bark(2, 1);
  }

  // Realistic minigun round for the machine gun only. Plays the pre-calculated
  // minigun-shot.wav (bolt click + bright muzzle crack + saturated blast + low
  // thump + rotary-action whine + short tail) with per-round pitch/gain jitter
  // so a burst of overlapping rounds sounds like a live rotary cannon. Falls
  // back to a synthesized noise/thump pop only if the WAV has not loaded.
  minigun() {
    if (!this.ctx || this.muted) return;
    if (this.minigunBuffer) {
      try {
        const ctx = this.ctx;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const src = ctx.createBufferSource();
        src.buffer = this.minigunBuffer;
        src.playbackRate.value = 0.94 + Math.random() * 0.12; // 0.94x .. 1.06x
        const g = ctx.createGain();
        g.gain.value = MINIGUN_GAIN * (0.92 + Math.random() * 0.14);
        src.connect(g);
        g.connect(this.master);
        src.start();
        return;
      } catch (_) {
        /* fall through to the synthesized minigun pop */
      }
    }
    // Not loaded yet: retry the fetch for next time and use the synth fallback.
    this.loadMinigun();
    this.playSynthMinigun();
  }

  // Synthesized single-round fallback for the minigun (noise crack + low pop).
  playSynthMinigun() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      // low thump
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(170, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.055);
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(0.42, now + 0.003);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
      osc.connect(og);
      og.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.1);
      // noise crack
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1800, now);
        filter.frequency.exponentialRampToValueAtTime(650, now + 0.07);
        filter.Q.value = 0.8;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.5, now + 0.002);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
        src.connect(filter);
        filter.connect(ng);
        ng.connect(this.master);
        src.start(now);
        src.stop(now + 0.1);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Realistic pump-action shotgun blast for the shotgun weapon only. Plays the
  // pre-calculated shotgun-blast.wav (hard muzzle crack + huge low boom +
  // roiling mid blast + smoky tail + pump-action "chk-chk") with a small random
  // pitch/gain shift. Falls back to a synthesized boom only if the WAV has not
  // loaded yet.
  shotgun() {
    if (!this.ctx || this.muted) return;
    if (this.shotgunBuffer) {
      try {
        const ctx = this.ctx;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const src = ctx.createBufferSource();
        src.buffer = this.shotgunBuffer;
        src.playbackRate.value = 0.95 + Math.random() * 0.1; // 0.95x .. 1.05x
        const g = ctx.createGain();
        g.gain.value = SHOTGUN_GAIN * (0.95 + Math.random() * 0.1);
        src.connect(g);
        g.connect(this.master);
        src.start();
        return;
      } catch (_) {
        /* fall through to the synthesized shotgun boom */
      }
    }
    // Not loaded yet: retry the fetch for next time and use the synth fallback.
    this.loadShotgun();
    this.playSynthShotgun();
  }

  // Super Shotgun: four staggered shotgun blasts from one trigger pull. Plays
  // shotgun-blast.wav four times (0 / 45 / 90 / 135 ms) with a slight pitch and
  // gain lift per shot, or four staggered synthesized booms as fallback.
  superShotgun() {
    if (!this.ctx || this.muted) return;
    const offsets = [0, 0.045, 0.09, 0.135];
    if (this.shotgunBuffer) {
      try {
        const ctx = this.ctx;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        for (let i = 0; i < offsets.length; i++) {
          const src = ctx.createBufferSource();
          src.buffer = this.shotgunBuffer;
          src.playbackRate.value = (0.93 + Math.random() * 0.14) * (1 + i * 0.025);
          const g = ctx.createGain();
          g.gain.value = SHOTGUN_GAIN * (0.6 + Math.random() * 0.1);
          src.connect(g);
          g.connect(this.master);
          src.start(ctx.currentTime + offsets[i]);
        }
        return;
      } catch (_) {
        /* fall through to the synthesized shotgun booms */
      }
    }
    // Not loaded yet: retry the fetch for next time and use the synth fallback.
    this.loadShotgun();
    for (let i = 0; i < offsets.length; i++) this.playSynthShotgun(offsets[i]);
  }

  // Synthesized shotgun blast fallback (deep boom + low-passed noise blast).
  // `offset` delays the blast by that many seconds (Super Shotgun layers four).
  playSynthShotgun(offset = 0) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime + offset;
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.28);
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(0.65, now + 0.006);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
      osc.connect(og);
      og.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.52);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(3200, now);
        filter.frequency.exponentialRampToValueAtTime(240, now + 0.4);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.55, now + 0.003);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
        src.connect(filter);
        filter.connect(ng);
        ng.connect(this.master);
        src.start(now);
        src.stop(now + 0.58);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Realistic watermelon bursting on impact (Watermelon weapon only). Plays the
  // pre-calculated watermelon-burst.wav (rind crack, hollow thunk, wet juicy
  // flesh burst, pulp gurgle, juice droplets) with a small random pitch shift
  // through WATERMELON_GAIN into the master bus. Falls back to a synthesized
  // wet splat/thump only if the WAV has not loaded.
  watermelon(pos = null) {
    if (!this.ctx || this.muted) return;
    if (this.watermelonBuffer) {
      try {
        const ctx = this.ctx;
      const out = this._spatialOut(pos, this.master);
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const src = ctx.createBufferSource();
        src.buffer = this.watermelonBuffer;
        src.playbackRate.value = 0.95 + Math.random() * 0.1; // 0.95x .. 1.05x
        const g = ctx.createGain();
        g.gain.value = WATERMELON_GAIN * (0.94 + Math.random() * 0.12);
        src.connect(g);
        g.connect(out);
        src.start();
        return;
      } catch (_) {
        /* fall through to the synthesized wet splat */
      }
    }
    // Not loaded yet: retry the fetch for next time and use the synth fallback.
    this.loadWatermelon();
    this.playSynthWatermelon(pos);
  }

  // Synthesized watermelon burst fallback (low thunk + wet band-passed splat).
  playSynthWatermelon(pos = null) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this._spatialOut(pos, this.master);
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(130, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(0.5, now + 0.004);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(og);
      og.connect(out);
      osc.start(now);
      osc.stop(now + 0.18);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1700, now);
        filter.frequency.exponentialRampToValueAtTime(420, now + 0.16);
        filter.Q.value = 0.8;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.5, now + 0.003);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
        src.connect(filter);
        filter.connect(ng);
        ng.connect(out);
        src.start(now, Math.random() * 0.15, 0.28);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Unique nuclear explosion for the Annihilator only. Plays the pre-calculated
  // nuclear-explosion.wav (shock-front double crack, saturated sub-bass
  // pressure wave, closing blast roar, rolling stereo thunder echoes and
  // after-crackle) with a tiny pitch shift, through NUCLEAR_GAIN into the
  // master bus. Falls back to a synthesized deep boom only if the WAV has not
  // loaded yet.
  nuclear() {
    if (!this.ctx || this.muted) return;
    if (this.nuclearBuffer) {
      try {
        const ctx = this.ctx;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const src = ctx.createBufferSource();
        src.buffer = this.nuclearBuffer;
        src.playbackRate.value = 0.985 + Math.random() * 0.03; // 0.985x .. 1.015x
        const g = ctx.createGain();
        g.gain.value = NUCLEAR_GAIN;
        src.connect(g);
        g.connect(this.master);
        src.start();
        return;
      } catch (_) {
        /* fall through to the synthesized nuclear boom */
      }
    }
    // Not loaded yet: retry the fetch for next time and use the synth fallback.
    this.loadNuclear();
    this.playSynthNuclear();
  }

  // Synthesized nuclear blast fallback (deep sub sweep + long low rumble).
  playSynthNuclear() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      // deep sub pressure wave
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(86, now);
      osc.frequency.exponentialRampToValueAtTime(22, now + 0.6);
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(0.8, now + 0.008);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
      osc.connect(og);
      og.connect(this.master);
      osc.start(now);
      osc.stop(now + 2.7);
      // long low-passed blast roar
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(4200, now);
        filter.frequency.exponentialRampToValueAtTime(140, now + 2.8);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.7, now + 0.006);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);
        src.connect(filter);
        filter.connect(ng);
        ng.connect(this.master);
        src.start(now);
        src.stop(now + 3.7);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Short impact "tick" when a shot hits a planet without destroying it.
  // Fart weapon: plays one of the 5 pre-calculated fart sounds at random (with
  // a small random pitch/gain jitter so repeats vary) through FART_GAIN into
  // the master bus. Falls back to a short synthesized buzz if the WAVs have
  // not loaded yet (and retries fetching them).
  fart() {
    if (!this.ctx || this.muted) return;
    if (this.fartBuffers.length > 0) {
      try {
        const ctx = this.ctx;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const buf = this.fartBuffers[(Math.random() * this.fartBuffers.length) | 0];
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = 0.9 + Math.random() * 0.22; // 0.90x .. 1.12x
        const g = ctx.createGain();
        g.gain.value = FART_GAIN * (0.88 + Math.random() * 0.2);
        src.connect(g);
        g.connect(this.master);
        src.start();
        return;
      } catch (_) {
        /* fall through to synthesized fart */
      }
    }
    this.loadFarts();
    this.playSynthFart();
  }

  // Synthesized fart fallback: fluttering low sawtooth buzz + breathy noise.
  playSynthFart() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const dur = 0.38 + Math.random() * 0.35;
      const base = 80 + Math.random() * 45;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.62, now + dur);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(520, now);
      lp.frequency.exponentialRampToValueAtTime(240, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.34, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(22 + Math.random() * 9, now);
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.16;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + dur + 0.02);
      lfo.start(now);
      lfo.stop(now + dur + 0.02);
    } catch (_) {
      /* ignore */
    }
  }

  hit(pos = null) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const out = this._spatialOut(pos, this.master);
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.08);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.16, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch (_) {
      /* ignore */
    }
  }

  // Plays one of the 4 pre-calculated fireball explosion effects at random
  // (with a slight random pitch shift so repeats sound different). Falls back
  // to a synthesized explosion only if the sample files are not loaded yet.
  explode(pos = null) {
    if (!this.ctx || this.muted) return;
    if (this.explosionBuffers.length > 0) {
      try {
        const ctx = this.ctx;
      const out = this._spatialOut(pos, this.explosionGain || this.master);
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const buf = this.explosionBuffers[(Math.random() * this.explosionBuffers.length) | 0];
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = 0.94 + Math.random() * 0.12; // 0.94x .. 1.06x
        const g = ctx.createGain();
        g.gain.value = 1.0;
        src.connect(g);
        g.connect(out);
        src.start();
        return;
      } catch (_) {
        /* fall through to the synthesized explosion */
      }
    }
    this.playSynthExplosion(pos);
  }

  // Original fully-synthesized explosion used only as a load fallback. Routed
  // through the same (halved) explosion bus as the pre-calculated samples.
  playSynthExplosion(pos = null) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this._spatialOut(pos, this.explosionGain || this.master);

      // low thump
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.35);
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(0.5, now + 0.012);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.connect(og);
      og.connect(out);
      osc.start(now);
      osc.stop(now + 0.45);

      // noise burst
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2600, now);
        filter.frequency.exponentialRampToValueAtTime(260, now + 0.45);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.3, now + 0.01);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
        src.connect(filter);
        filter.connect(ng);
        ng.connect(out);
        src.start(now);
        src.stop(now + 0.55);
      }
    } catch (_) {
      /* ignore */
    }
  }

  // Extended arsenal sound effects (104 added weapons + their gameplay
  // events). Every key maps to a deterministic synthesized profile: the
  // weapon keys hash to one of five recognizable families (zap, thump, chirp,
  // whoosh, chord) and the named events (goose honk, cat yowl, frog croak,
  // kaiju chomp, samurai slice, conga/hip-hop beats...) use tuned shapes.
  ext(key, def, pos = null) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const out = this._spatialOut(pos, this.master);
      const events = {
        honk: { f0: 430, f1: 300, dur: 0.28, type: 'sawtooth', peak: 0.15, noise: 0.04 },
        happyHonk: { f0: 520, f1: 780, dur: 0.22, type: 'square', peak: 0.11, noise: 0.02 },
        yowl: { f0: 640, f1: 900, dur: 0.42, type: 'sawtooth', peak: 0.1, noise: 0.03 },
        croak: { f0: 170, f1: 105, dur: 0.16, type: 'square', peak: 0.075, noise: 0.06 },
        chomp: { f0: 220, f1: 120, dur: 0.12, type: 'triangle', peak: 0.11, noise: 0.08 },
        chompBig: { f0: 95, f1: 52, dur: 0.34, type: 'sawtooth', peak: 0.19, noise: 0.14 },
        punch: { f0: 140, f1: 58, dur: 0.16, type: 'triangle', peak: 0.17, noise: 0.12 },
        slice: { f0: 2400, f1: 420, dur: 0.2, type: 'sawtooth', peak: 0.09, noise: 0.1 },
        dragonRoar: { f0: 180, f1: 520, dur: 0.4, type: 'sawtooth', peak: 0.15, noise: 0.12 },
        zap: { f0: 1800, f1: 300, dur: 0.09, type: 'square', peak: 0.075, noise: 0.05 },
        clack: { f0: 900, f1: 380, dur: 0.09, type: 'square', peak: 0.085, noise: 0.04 },
        catch: { f0: 520, f1: 980, dur: 0.14, type: 'triangle', peak: 0.1, noise: 0.01 },
        ropeCatch: { f0: 360, f1: 700, dur: 0.12, type: 'triangle', peak: 0.09, noise: 0.04 },
        fling: { f0: 700, f1: 220, dur: 0.2, type: 'sawtooth', peak: 0.1, noise: 0.08 },
        jellyPop: { f0: 240, f1: 620, dur: 0.18, type: 'sine', peak: 0.13, noise: 0.02 },
        bubblePop: { f0: 900, f1: 1700, dur: 0.07, type: 'sine', peak: 0.11, noise: 0.02 },
        iceShatter: { f0: 3200, f1: 900, dur: 0.22, type: 'triangle', peak: 0.11, noise: 0.12 },
        sneeze: { f0: 1200, f1: 240, dur: 0.28, type: 'sawtooth', peak: 0.1, noise: 0.14 },
        champagnePop: { f0: 700, f1: 1800, dur: 0.12, type: 'sine', peak: 0.13, noise: 0.1 },
        magnet: { f0: 90, f1: 220, dur: 0.45, type: 'sawtooth', peak: 0.1, noise: 0.04 },
        quillBurst: { f0: 1600, f1: 500, dur: 0.14, type: 'square', peak: 0.085, noise: 0.06 },
        congaBeat: { f0: 150, f1: 80, dur: 0.2, type: 'sine', peak: 0.17, noise: 0.02 },
        hiphopBeat: { f0: 110, f1: 45, dur: 0.28, type: 'sine', peak: 0.19, noise: 0.02 },
        ragtime: { f0: 660, f1: 880, dur: 0.25, type: 'triangle', peak: 0.085, noise: 0.01 },
        synthPop: { f0: 880, f1: 1320, dur: 0.22, type: 'square', peak: 0.065, noise: 0.01 },
        pickupSteal: { f0: 700, f1: 1200, dur: 0.1, type: 'triangle', peak: 0.085, noise: 0.012 },
        wormhole: { f0: 300, f1: 1400, dur: 0.35, type: 'sine', peak: 0.095, noise: 0.04 },
        meteorImpact: { f0: 120, f1: 38, dur: 0.6, type: 'sawtooth', peak: 0.22, noise: 0.2 },
        slotWin: { f0: 660, f1: 1760, dur: 0.5, type: 'triangle', peak: 0.15, noise: 0.02 },
      };
      let p = events[key];
      if (!p) {
        let h = 2166136261;
        const name = String(key || def?.name || 'ext');
        for (let i = 0; i < name.length; i++) { h ^= name.charCodeAt(i); h = Math.imul(h, 16777619); }
        h >>>= 0;
        const fam = h % 5;
        const base = 180 + (h % 7) * 70;
        const dur = 0.1 + ((h >>> 3) % 5) * 0.045;
        p = {
          f0: fam === 0 ? 1800 + base * 2 : fam === 1 ? base * 0.6 : fam === 2 ? 900 + base * 1.4 : fam === 3 ? base * 0.9 : 420 + base,
          f1: fam === 0 ? 320 : fam === 1 ? 90 : fam === 2 ? 2200 : fam === 3 ? base * 0.45 : 1100 + (h % 5) * 160,
          dur,
          type: ['sawtooth', 'square', 'triangle', 'sine', 'sawtooth'][fam],
          peak: 0.08 + ((h >>> 7) % 4) * 0.014,
          noise: [0.02, 0.12, 0.06, 0.05, 0.09][fam],
          chord: fam === 4,
        };
      }
      const mkOsc = (type, f0, f1, gainPeak, dur, detune = 0) => {
        const o = ctx.createOscillator();
        o.type = type;
        o.detune.setValueAtTime(detune, now);
        o.frequency.setValueAtTime(Math.max(20, f0), now);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        o.connect(g);
        g.connect(out);
        o.start(now);
        o.stop(now + dur + 0.02);
      };
      mkOsc(p.type, p.f0, p.f1, p.peak, p.dur, 0);
      if (p.chord) mkOsc('triangle', p.f0 * 1.5, p.f1 * 1.5, p.peak * 0.55, p.dur, 7);
      if (this.noiseBuffer && p.noise > 0.005) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = p.f0 > 900 ? 'highpass' : 'bandpass';
        hp.frequency.setValueAtTime(Math.max(120, Math.min(6000, (p.f0 + p.f1) * 0.5)), now);
        hp.Q.setValueAtTime(0.9, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(p.noise, now + 0.006);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(0.35, p.dur * 0.9));
        src.connect(hp);
        hp.connect(ng);
        ng.connect(out);
        src.start(now, Math.random() * 0.15, Math.min(0.35, p.dur * 0.9));
      }
    } catch (_) {
      /* errors swallowed */
    }
  }
}
