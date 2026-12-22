// SpaceBalls — WebXR mixed-reality planet shooter.
// Entry point: launch gate, direct mixed-reality XR session loop (no landing
// page), dormant desktop preview behind DESKTOP_PREVIEW_ENABLED = false.

import { createRng } from './rng.js';
import { clamp, m4perspective, m4lookAt, m4invert, m4mul } from './math.js';
import { SceneRenderer, desktopPlacementBounds } from './scene.js';
import { Effects } from './effects.js';
import { AudioFx } from './audio.js';
import { Game, PLANET_BOUND_RADIUS, WEAPONS } from './game.js';
import { RoomMap } from './room-map.js';
import { DepthSystem, makeRawReader } from './depth.js';
import {
  generateStars,
  measureSpacing,
  STAR_RAISE,
  STAR_LOWER_EXTENSION,
  starFieldMinY,
} from './stars.js';
import { createFractureLibrary } from './fracture.js';
import { createShipFractureLibrary } from './ship-fracture.js';
import { DebrisSystem } from './debris.js';
import { createFireballAtlas } from './fireball.js';
import { ExplosionSprites } from './explosions.js';
import { createFlameAtlas } from './flames.js';
import { createSmokeAtlas, SmokePuffs } from './smoke.js';
import { createEnvMap } from './env-map.js';
import { CometSystem } from './comets.js';
import { IMPLODER_STAR_FADE_TIME } from './imploder.js';
import { AssetLoader } from './loader.js';
import { AmbientMusic } from './music.js';
import { pollStandardGamepadsForCycle, pollXRControllersForCycle } from './gamepad.js';
import { XRSessionController, isImmersiveARSupported } from './xr.js';

const $ = (id) => document.getElementById(id);

const canvas = $('gl');
// Desktop preview mode is disabled: SpaceBalls launches straight into mixed
// reality only (Meta Horizon Store requirement for immersive apps). The
// desktop preview code below is kept dormant behind this flag.
const DESKTOP_PREVIEW_ENABLED = false;

const ui = {
  launchGate: $('launch-gate'),
  crosshair: $('crosshair'),
  btnXr: $('btn-xr'),
  supportMsg: $('support-msg'),
  errorMsg: $('error-msg'),
  xrOverlay: $('xr-overlay'),
  xrScore: $('xr-score'),
  xrStatus: $('xr-status'),
  xrDestroyed: $('xr-destroyed'),
  xrHint: $('xr-hint'),
  xrWeapon: $('xr-weapon'),
  btnExit: $('btn-exit'),
  desktopHud: $('desktop-hud'),
  deskScore: $('desk-score'),
  deskDestroyed: $('desk-destroyed'),
  deskWeapon: $('desk-weapon'),
  deskLoading: $('desk-loading'),
};

function rgbaCss(color, alpha = 1) {
  return `rgba(${Math.round(color[0] * 255)}, ${Math.round(color[1] * 255)}, ${Math.round(color[2] * 255)}, ${alpha})`;
}

function showError(message) {
  ui.errorMsg.textContent = message;
  ui.errorMsg.classList.remove('hidden');
}

function hideError() {
  ui.errorMsg.classList.add('hidden');
  ui.errorMsg.textContent = '';
}

// Developer hints are only appended to error messages on local dev hosts;
// hosted store builds show plain user-facing copy.
function isLocalDevHost() {
  const h = location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
}

function showFatal(message) {
  ui.supportMsg.textContent = '';
  showError(message);
  ui.btnXr.disabled = true;
  if (ui.launchGate) ui.launchGate.classList.remove('hidden');
}

// Create the WebGL2 context with XR compatibility requested up-front.
let gl = null;
try {
  gl = canvas.getContext('webgl2', {
    xrCompatible: true,
    antialias: true,
    alpha: true,
    depth: true,
    stencil: false,
    powerPreference: 'high-performance',
  });
} catch (_) {
  gl = null;
}

if (!gl) {
  showFatal(
    'WebGL2 is not available in this browser. SpaceBalls needs a WebGL2-capable browser (Meta Quest Browser, Chrome, Edge, ...).'
  );
} else {
  try {
    initApp(gl);
  } catch (err) {
    console.error(err);
    showFatal('SpaceBalls failed to start its renderer:\n' + (err && err.message ? err.message : String(err)));
  }
}

// ============================================================================

function initApp(gl) {
  const rng = createRng(0x5ba11c);

  // Star field vertical placement uses STAR_RAISE (+0.5 m) and
  // STAR_LOWER_EXTENSION (1 m lower lower-bound, for more low stars) from
  // stars.js.

  const renderer = new SceneRenderer(gl);
  const effects = new Effects();
  const audio = new AudioFx();

  // Pre-computed Voronoi fracture patterns + rigid-body debris system for
  // chunky, physics-driven planet destruction.
  const fractures = createFractureLibrary(rng, { patternCount: 3, pieces: 18, freq: 2 });
  renderer.setFractureLibrary(fractures);
  // Blocky demolition patterns (axis-aligned rectangular blocks cut from each
  // ship hull mesh) for physics-driven spaceship explosions.
  const shipFractures = createShipFractureLibrary(rng);
  renderer.setShipDebrisLibrary(shipFractures);
  const debris = new DebrisSystem({ fractures, shipFractures, rng });

  // Animated fireball texture atlas (16 frames, 4x4 grid) for camera-facing
  // explosion sprites.
  const fireballAtlas = createFireballAtlas({ frames: 16, frameSize: 128, cols: 4 });
  renderer.setFireballAtlas(fireballAtlas);
  const explosions = new ExplosionSprites({ rng });

  // Looping animated flame sprite-sheet atlas (16 frames, 4x4 grid) for the
  // flamethrower jet, ignition bursts and burning planets/spaceships.
  const flameAtlas = createFlameAtlas({ frames: 16, frameSize: 64, cols: 4 });
  renderer.setFlameAtlas(flameAtlas);

  // Homing-missile smoke trail: procedural puff atlas + world-space puff pool.
  const smokeAtlas = createSmokeAtlas({ frameSize: 64, cols: 2, rows: 2 });
  renderer.setSmokeAtlas(smokeAtlas);
  const smoke = new SmokePuffs({ rng });

  // Ambient flying comets (pure scenery, cannot be shot): glowing heads with
  // long sparkling tails crossing the room. Own RNG so they never perturb the
  // gameplay random stream.
  const comets = new CometSystem({ rng: createRng(0xc0e7e7) });

  // Procedural "space showroom" environment map for the metallic car-paint
  // powerup crystals.
  renderer.setEnvironmentMap(createEnvMap({ width: 512, height: 256 }));

  // ------------------------------------------------------ asset loading gate ---
  // Every procedural asset (fracture patterns, ship demolition patterns,
  // fireball + smoke atlases, environment map, ship meshes, ...) is built
  // synchronously above; the pre-calculated audio samples are fetched and
  // decoded asynchronously. The circular loading overlay in front of the
  // player (desktop and XR DOM overlay) tracks this loader, and neither mode
  // launches gameplay until `assets.finished` is true.
  const assets = new AssetLoader();
  assets.add('procedural', 4, (report) => {
    report(1); // already built synchronously above
  });
  assets.add('audio', 12, (report) => audio.preloadAll((fraction) => report(fraction)));
  // Planet shader programs compile asynchronously (KHR_parallel_shader_compile)
  // in the background from startup; gameplay only launches once they are ready.
  assets.add('shaders', 6, (report) => renderer.whenPlanetShadersReady((fraction) => report(fraction)));
  assets.start();

  // Ambient algorithmic music: slow-tempo, long evolving pad chords generated
  // in real time on the AudioFx context. It routes into the 50% master bus and
  // follows the mute flag; it starts when gameplay launches (after loading)
  // and stops when leaving the desktop preview / XR session.
  const music = new AmbientMusic({ rng: createRng(0x6d757369) });
  audio.attachMusic(music);

  function startAmbientMusic() {
    audio.unlock();
    if (audio.ctx && audio.master) music.start(audio.ctx, audio.master);
  }

  // Stop the music and suspend the AudioContext while the game is paused by
  // the system (Meta button / hidden XR session / background tab). The next
  // startAmbientMusic() (or audio.unlock()) resumes the context.
  function suspendAmbientAudio() {
    music.stop();
    const ctx = audio.ctx;
    if (ctx && ctx.state === 'running' && typeof ctx.suspend === 'function') {
      try {
        const p = ctx.suspend();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (_) {
        /* ignore */
      }
    }
  }

  const game = new Game({ rng, effects, audio, debris, explosions, smoke });

  function handleDebrisImpact(x, y, z, palette, strength) {
    effects.spawnDust([x, y + 0.01, z], palette, strength, rng);
  }

  // -------------------------------------------------- weapon voice lines ---
  // When a powerup is collected (or the A button cycles weapons): say the
  // weapon name with the pre-calculated female voice line. There are no
  // on-screen weapon-name billboards / callout banners.
  function announceWeapon(type) {
    const def = WEAPONS[type];
    if (!def) return;
    audio.unlock(); // make sure the audio context is running
    audio.speakWeapon(type);
  }

  // Drains weapon pickups collected by the game since the last frame — whether
  // the crystal was shot by the hitscan blaster, a shotgun pellet or a
  // machine-gun bullet — and announces each one with its voice line.
  function processCollected() {
    const types = game.drainCollected();
    if (types.length === 0) return;
    for (const type of types) announceWeapon(type);
    updateHud(true);
  }

  // --------------------------------- controller A / right-click: cycle weapons (test) ---
  // Testing shortcut: pressing the "A" button (standard gamepad button 0 /
  // Cross, or the A/X button 4 on WebXR touch controllers) — or right-clicking
  // the canvas in the desktop preview — switches to the next weapon with full
  // ammo in WEAPONS order and reverts to the blaster after the annihilator.
  const gamepadCycleState = new Map();
  const xrCycleState = new Map();

  function readGamepads() {
    try {
      return typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : null;
    } catch (_) {
      return null;
    }
  }

  function cycleWeaponFromController() {
    const type = game.cycleWeapon();
    audio.unlock();
    announceWeapon(type);
    updateHud(true);
    return type;
  }

  function pollControllerWeaponCycle() {
    let cycle = pollStandardGamepadsForCycle(readGamepads(), gamepadCycleState);
    if (app.mode === 'xr' && app.session && app.session.inputSources) {
      if (pollXRControllersForCycle(app.session.inputSources, xrCycleState)) cycle = true;
    }
    // Only switch weapons during live gameplay (not while the launch gate is
    // showing or behind the loading overlay).
    if (cycle && app.mode !== 'gate' && !app.loading) {
      cycleWeaponFromController();
      return true;
    }
    return false;
  }

  const app = {
    mode: 'gate', // 'gate' (idle, launch gate visible) | 'xr' | 'desktop' (disabled)
    session: null,
    layer: null,
    xrCtrl: null,
    depth: null,
    roomMap: null,
    floorY: 0,
    scanTime: 0,
    starsDone: false,
    starAttempts: 0,
    lastStarAttempt: 0,
    xrLastTime: 0,
    frameCount: 0,
    // Simulation-scaled world clock: advances by dt * game.timeScale, so all
    // visual shader/animation time slows 10x while Slow Motion is active.
    worldTime: 0,
    lastFire: new Map(),
    xrStats: { starCount: 0, starMin: 0, starMax: 0 },
    // star field opacity/scale for the imploder's "new stars fade in" phase
    starFade: 1,
    starRegenVersion: 0,
    errorLogs: 0,
    // asset-loading overlay state (shown in front of the player while loading)
    loading: false,
    loadingSince: 0,
    loadingShownPct: 0,
  };

  // ------------------------------------------------------ loading overlay ---

  const LOADING_RING_CIRCUMFERENCE = 2 * Math.PI * 52; // r = 52 in the SVG ring
  const LOADING_MIN_MS = 700; // keep the circular loader visible at least this long

  // Updates the circular progress ring + percentage counter in the desktop
  // loading overlay. In XR the same ring is drawn by the renderer as a
  // camera-locked WebGL HUD (see `loading` in renderView), fed from
  // app.loadingShownPct, so it stays in front of the player on every view.
  function paintLoading(pct) {
    const clamped = Math.max(0, Math.min(100, pct));
    const offset = LOADING_RING_CIRCUMFERENCE * (1 - clamped / 100);
    const el = ui.deskLoading;
    if (!el) return;
    const fill = el.querySelector('.loading-fill');
    if (fill) fill.style.strokeDashoffset = offset.toFixed(2);
    const num = el.querySelector('.loading-num');
    if (num) num.textContent = String(Math.round(clamped));
  }

  // Shows the desktop loading overlay for the given mode ('desktop' | 'xr' | null).
  function showLoadingOverlay(mode, visible) {
    if (ui.deskLoading) ui.deskLoading.classList.toggle('hidden', !(visible && mode === 'desktop'));
  }

  // Eases the displayed percentage toward the real asset progress and returns
  // true once every asset is loaded AND the overlay has been shown long enough
  // to read (the caller then hides it and launches the game).
  function updateLoadingOverlay() {
    const nowMs = performance.now();
    const target = assets.progress * 100;
    if (app.loadingShownPct < target) {
      app.loadingShownPct = Math.min(
        target,
        app.loadingShownPct + Math.max(1.2, (target - app.loadingShownPct) * 0.22)
      );
    } else if (app.loadingShownPct > target) {
      app.loadingShownPct = target;
    }
    if (assets.finished && nowMs - app.loadingSince >= LOADING_MIN_MS) {
      app.loadingShownPct = 100;
      paintLoading(100);
      return true;
    }
    paintLoading(app.loadingShownPct);
    return false;
  }

  // Begins the asset-loading gate for a mode: overlay in front of the player,
  // percentage starting at 0 %, gameplay held until every asset is ready.
  function beginLoading(mode) {
    app.loading = true;
    app.loadingSince = performance.now();
    app.loadingShownPct = 0;
    paintLoading(0);
    showLoadingOverlay(mode, true);
  }

  function endLoading(mode) {
    app.loading = false;
    showLoadingOverlay(mode, false);
  }

  function logXrError(err) {
    if (app.errorLogs < 5) {
      app.errorLogs++;
      console.warn('[SpaceBalls] XR depth error:', err);
    }
  }

  // ------------------------------------------------------------------- HUD ---

  let lastHudPaint = 0;

  function xrStatusText() {
    if (!app.roomMap) return 'Starting headset tracking…';
    const stats = app.xrStats;
    if (!app.starsDone) {
      return `Scanning room… ${app.roomMap.freeVolume.toFixed(1)} m³ mapped`;
    }
    const parts = [];
    if (app.depth && app.depth.enabled) {
      parts.push('Occlusion ON');
      if (app.depth.usage === 'cpu-optimized') {
        parts.push(`room ${app.roomMap.freeVolume.toFixed(1)} m³`);
      }
    } else {
      parts.push('Depth unavailable · occlusion off');
    }
    if (stats.starCount > 0) {
      const lo = Math.round(stats.starMin * 100);
      const hi = Math.round(stats.starMax * 100);
      parts.push(`${stats.starCount} stars · ${lo}–${hi} cm spacing`);
    } else {
      parts.push('0 stars');
    }
    return parts.join(' · ');
  }

  function updateHud(force = false) {
    const now = performance.now();
    if (!force && now - lastHudPaint < 140) return;
    lastHudPaint = now;

    const score = String(game.score);
    if (ui.xrScore.textContent !== score) ui.xrScore.textContent = score;
    if (ui.deskScore.textContent !== score) ui.deskScore.textContent = score;
    const blasted = `${game.destroyed} blasted`;
    if (ui.xrDestroyed.textContent !== blasted) ui.xrDestroyed.textContent = blasted;
    if (ui.deskDestroyed.textContent !== blasted) ui.deskDestroyed.textContent = blasted;

    // weapon / powerup indicator (both HUDs)
    const w = game.getWeaponInfo();
    if (w.active) {
      const xrLabel = `${w.name.toUpperCase()} · ${w.ammo} LEFT`;
      const deskLabel = `${w.name} ×${w.ammo}`;
      if (ui.xrWeapon.textContent !== xrLabel) ui.xrWeapon.textContent = xrLabel;
      if (ui.deskWeapon.textContent !== deskLabel) ui.deskWeapon.textContent = deskLabel;
      ui.xrWeapon.style.color = rgbaCss(w.color, 1);
      ui.xrWeapon.style.borderColor = rgbaCss(w.color, 0.65);
      ui.xrWeapon.style.boxShadow = `0 0 22px ${rgbaCss(w.color, 0.4)}`;
      ui.deskWeapon.style.color = rgbaCss(w.color, 1);
      ui.deskWeapon.style.borderColor = rgbaCss(w.color, 0.65);
      ui.deskWeapon.style.boxShadow = `0 0 16px ${rgbaCss(w.color, 0.35)}`;
      ui.xrWeapon.classList.remove('hidden');
      ui.deskWeapon.classList.remove('hidden');
    } else {
      ui.xrWeapon.classList.add('hidden');
      ui.deskWeapon.classList.add('hidden');
    }

    if (app.mode === 'xr' && app.xrCtrl) {
      const status = xrStatusText();
      if (ui.xrStatus.textContent !== status) ui.xrStatus.textContent = status;
      const hint = app.xrCtrl.hasControllers
        ? 'Aim with your controller · Pull trigger to fire · Shoot glowing crystals for weapon powerups · Look around to map your room'
        : 'Aim with your gaze · Tap or pinch to fire · Shoot glowing crystals for weapon powerups · Look around to map your room';
      if (ui.xrHint.textContent !== hint) ui.xrHint.textContent = hint;
    }
  }

  // --------------------------------------------------------- XR: stars scan ---

  // Builds a fresh star field for the current XR room map (or a fallback field
  // around the player when no CPU depth map is available).
  function buildXrStarField() {
    const map = app.roomMap;
    const ctrl = app.xrCtrl;
    if (!map || !ctrl) return null;

    const fy = app.floorY;
    const hp = ctrl.headPos;

    if (map.freeCount > 60) {
      // Stars live in the observed free air of the real room. The lower bound
      // is the raised-floor-minus-1m bound clamped to the ACTUAL room floor
      // (row centres start at floorY + STAR_FLOOR_MARGIN), so the star field's
      // floor sits right at the real floor instead of 50-100 cm above it.
      const bounds = {
        minX: -3.2,
        maxX: 3.2,
        minY: Math.max(fy + 0.2 + STAR_RAISE - STAR_LOWER_EXTENSION, starFieldMinY(fy)),
        maxY: fy + 2.75 + STAR_RAISE,
        minZ: -3.2,
        maxZ: 3.2,
      };
      const avoid = game.planets.map((p) => ({ x: p.x, y: p.y, z: p.z, r: p.boundR + 0.06 }));
      const isFree = (x, y, z, clearance) => {
        if (y < fy + 0.04) return false; // never below the actual floor
        const dx = x - hp[0];
        const dy = y - hp[1];
        const dz = z - hp[2];
        if (dx * dx + dy * dy + dz * dz < 0.45 * 0.45) return false;
        // Strict observed-free voxels, or (near the floor, where the early
        // scan is sparse) relaxed observed air: own voxel free, nothing
        // occupied within the clearance box.
        if (map.isFree(x, y, z, clearance)) return true;
        return typeof map.isAir === 'function' && map.isAir(x, y, z, clearance);
      };
      return generateStars({ rng, isFree, bounds, avoid, clearance: 0.07 });
    }
    // No CPU depth map (GPU-only depth sensing, or depth unsupported):
    // scatter a fallback field around the player. Depth occlusion still
    // hides any star that ends up behind a real surface.
    const bounds = {
      minX: hp[0] - 2.6,
      maxX: hp[0] + 2.6,
      minY: Math.max(fy + 0.35 + STAR_RAISE - STAR_LOWER_EXTENSION, starFieldMinY(fy)),
      maxY: fy + 2.5 + STAR_RAISE,
      minZ: hp[2] - 2.6,
      maxZ: hp[2] + 2.6,
    };
    return generateStars({
      rng,
      isFree: (x, y, z) => {
        if (y < fy + 0.04) return false; // never below the actual floor
        const dx = x - hp[0];
        const dy = y - hp[1];
        const dz = z - hp[2];
        return dx * dx + dy * dy + dz * dz > 0.55 * 0.55;
      },
      bounds,
      clearance: 0.05,
    });
  }

  // Default simulated-room star field for the desktop preview.
  function buildDesktopStarField(hp) {
    // Simulated room star field: organic random stars spaced 30-60 cm in 3D through the free air,
    // lifted 50 cm higher in the room, with the lower bound extended 1 m lower
    // but clamped to the ACTUAL floor (starFieldMinY(0)): the lowest row sits
    // just above the floor grid (about 5-19 cm) and never below it.
    const bounds = {
      minX: -2.6,
      maxX: 2.6,
      minY: Math.max(0.25 + STAR_RAISE - STAR_LOWER_EXTENSION, starFieldMinY(0)),
      maxY: 2.6 + STAR_RAISE,
      minZ: -3.3,
      maxZ: 0.95,
    };
    return generateStars({
      rng,
      isFree: (x, y, z) => {
        if (y < 0.04) return false; // never below the simulated floor (y = 0)
        const dx = x - hp[0];
        const dy = y - hp[1];
        const dz = z - hp[2];
        if (dx * dx + dy * dy + dz * dz < 0.6 * 0.6) return false;
        return true;
      },
      bounds,
      clearance: 0.05,
    });
  }

  // Uploads a star field to the renderer + game (powerup placement) and updates
  // the XR spacing stats. With fade=true the new stars grow/fade in from 0.
  function installStarField(field, fade = false) {
    if (!field) return;
    renderer.setStars(field);
    game.setStars(field.points);
    const sp = measureSpacing(field.points);
    app.xrStats.starCount = field.count;
    app.xrStats.starMin = sp.min;
    app.xrStats.starMax = sp.max;
    if (fade) app.starFade = 0;
  }

  // Imploder aftermath: once the old stars have been blasted outward,
  // Game.starRegenVersion bumps -> generate a fresh default star field and
  // fade it in over IMPLODER_STAR_FADE_TIME.
  function syncImploderVisuals(dt) {
    if (app.starFade < 1) app.starFade = Math.min(1, app.starFade + dt / IMPLODER_STAR_FADE_TIME);
    if (game.starRegenVersion !== app.starRegenVersion) {
      app.starRegenVersion = game.starRegenVersion;
      if (app.mode === 'desktop') {
        installStarField(buildDesktopStarField([0, 1.6, 0.4]), true);
      } else if (app.mode === 'xr') {
        installStarField(buildXrStarField(), true);
      }
      app.starFade = 0;
    }
  }

  function maybeGenerateStars() {
    if (app.starsDone) return;
    const map = app.roomMap;
    const ctrl = app.xrCtrl;
    if (!map || !ctrl) return;

    const ready = app.scanTime > 1.5 && (map.freeCount > 120 || app.scanTime > 3.5);
    if (!ready) return;
    if (app.starAttempts > 0 && app.scanTime - app.lastStarAttempt < 1.0) return;
    app.lastStarAttempt = app.scanTime;
    app.starAttempts++;

    const field = buildXrStarField();
    if (!field) return;
    // Scan still young and sparse: retry in a moment for a fuller sky.
    if (map.freeCount > 60 && field.count < 40 && app.scanTime < 7 && app.starAttempts < 7) return;

    installStarField(field);
    app.starsDone = true;
    updateHud(true);
  }

  // ---------------------------------------------------------- XR: placement ---

  function xrPlacement(ctrl) {
    const map = app.roomMap;
    const fy = app.floorY;
    const useMap = !!(map && map.freeCount > 60);
    // The usable room volume extends down to the ACTUAL floor level (the old
    // +0.45 m lower bound made the room's floor sit ~50 cm above the real one,
    // out of step with the floor-anchored star field). validSpot()/powerup
    // clearance still keep planets and crystals from clipping into the floor.
    const bounds = {
      minX: -3.0,
      maxX: 3.0,
      minY: fy + 0.25,
      maxY: fy + 2.45,
      minZ: -3.0,
      maxZ: 3.0,
    };
    return {
      floorY: fy,
      roomMap: useMap ? map : null,
      hitCandidates: ctrl.hitCandidates,
      samplePoint: useMap ? (r) => map.sampleFreePoint(r, PLANET_BOUND_RADIUS, bounds) : null,
      bounds: null,
    };
  }

  // ------------------------------------------------------------- XR: firing ---

  function doFire(ray, source) {
    if (app.loading) return; // game not launched yet: assets still loading
    audio.unlock(); // controller trigger is a user gesture: resume audio if needed
    const res = game.fire(ray, 'xr');
    processCollected(); // immediate announcement for hitscan pickups
    if (source && app.xrCtrl) {
      const strong = res.hit || res.hitCount > 0 || !!res.collected || res.weapon === 'annihilator';
      app.xrCtrl.pulse(source, strong ? 0.85 : 0.25, strong ? 80 : 22);
    }
    updateHud(true);
  }

  function handleXRSelect(ray, source) {
    if (app.mode !== 'xr' || app.loading || xrPaused) return;
    const key = source || 'gaze';
    const last = app.lastFire.get(key);
    const iv = Math.max(0.05, game.getFireInterval());
    if (last !== undefined && app.scanTime - last < iv * 0.95) return;
    app.lastFire.set(key, app.scanTime);
    doFire(ray, source);
  }

  // ----------------------------------------------------------- XR: frame loop ---

  function onXRFrame(time, frame) {
    const ctrl = app.xrCtrl;
    if (!ctrl || app.mode !== 'xr' || !app.session) return;
    app.session.requestAnimationFrame(onXRFrame);
    if (xrPaused) {
      // Session hidden by the system (Meta button / system menu): skip the
      // simulation and input; music/audio are already stopped. The first frame
      // after resume starts with a fresh dt.
      app.xrLastTime = 0;
      return;
    }

    let pose = null;
    try {
      pose = frame.getViewerPose(ctrl.refSpace);
    } catch (_) {
      pose = null;
    }
    if (!pose) return;

    const dt = app.xrLastTime ? clamp((time - app.xrLastTime) / 1000, 0, 0.05) : 0.016;
    app.xrLastTime = time;
    app.frameCount++;
    ctrl.updateFrame(frame, pose);

    if (!app.roomMap) {
      app.floorY = ctrl.hasFloor ? 0 : ctrl.headPos[1] - 1.6;
      app.roomMap = new RoomMap({ floorY: app.floorY });
    }
    app.scanTime += dt;

    // --- room mapping from CPU depth frames
    const views = pose.views;
    let mapView = null;
    for (const v of views) {
      if (v.eye === 'left') {
        mapView = v;
        break;
      }
    }
    if (!mapView && views.length > 0) mapView = views[0];

    const depth = app.depth;
    if (
      depth &&
      depth.enabled &&
      depth.usage === 'cpu-optimized' &&
      mapView &&
      (!app.starsDone || app.frameCount % 2 === 0)
    ) {
      const entry = depth.acquire(frame, mapView);
      if (entry && entry.kind === 'cpu') {
        try {
          const reader = makeRawReader(entry.info, depth.format);
          app.roomMap.addDepthFrame(mapView, entry.info, reader);
        } catch (err) {
          logXrError(err);
        }
      }
    }

    // Gamepad / XR controller "A" button: cycle to the next weapon (testing).
    pollControllerWeaponCycle();

    if (app.loading) {
      // Wait until ALL assets have loaded before launching the game. The
      // circular loading overlay in the XR DOM overlay sits right in front of
      // the player; the room scan above keeps accumulating behind it.
      if (updateLoadingOverlay()) {
        endLoading('xr');
        startAmbientMusic();
        app.xrLastTime = 0; // fresh dt on the first gameplay frame
        updateHud(true);
      }
    } else {
      maybeGenerateStars();

      // --- game simulation (dt is scaled by game.timeScale; Slow Motion's own
      // 20 s timer counts in real seconds inside game.update)
      game.update(dt, {
        headPos: ctrl.headPos,
        floorY: app.floorY,
        aimRays: ctrl.aimRays,
        // Head gaze direction: the field of view used by the "respawn planets
        // in view when none are visible" rule (independent of controller aim).
        viewDir: ctrl.headDir,
        placement: xrPlacement(ctrl),
        renderTime: app.worldTime,
      });
      const worldDt = dt * game.timeScale;
      app.worldTime += worldDt;
      syncImploderVisuals(worldDt);
      effects.update(worldDt);
      explosions.update(worldDt);
      smoke.update(worldDt);
      comets.update(worldDt, {
        headPos: ctrl.headPos,
        floorY: app.floorY,
        roomMap: app.roomMap && app.roomMap.occupiedCount > 20 ? app.roomMap : null,
        bounds: {
          minX: ctrl.headPos[0] - 1.25,
          maxX: ctrl.headPos[0] + 1.25,
          minY: app.floorY + 0.65,
          maxY: app.floorY + 2.15,
          minZ: ctrl.headPos[2] - 1.9,
          maxZ: ctrl.headPos[2] + 0.6,
        },
        effects,
      });
      debris.update(worldDt, {
        floorY: app.floorY,
        roomMap: app.roomMap && app.roomMap.occupiedCount > 20 ? app.roomMap : null,
        onImpact: handleDebrisImpact,
      });

      // keep firing while the trigger is held (weapon-dependent fire rate)
      const fireIv = Math.max(0.05, game.getFireInterval());
      for (const ray of ctrl.triggeredRays()) {
        const key = ray.source;
        const last = app.lastFire.get(key);
        if (last === undefined || app.scanTime - last >= fireIv) {
          app.lastFire.set(key, app.scanTime);
          doFire(ray, ray.source);
        }
      }
      // Announce any powerups collected this frame (e.g. by bullets / pellets).
      processCollected();
    }

    // --- render both eyes (or the single mono view)
    const layer = app.layer;
    if (!layer) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
    gl.disable(gl.SCISSOR_TEST);
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    for (const view of views) {
      const vp = layer.getViewport(view);
      if (!vp) continue;
      gl.viewport(vp.x, vp.y, vp.width, vp.height);

      // 1) real-world occlusion pre-pass: real depth -> framebuffer depth buffer
      if (depth && depth.enabled) {
        const entry = depth.acquire(frame, view);
        if (entry) {
          try {
            depth.renderOcclusion(entry, view);
          } catch (err) {
            logXrError(err);
          }
        }
      }

      // 2) virtual scene with normal depth testing
      const viewMatrix = view.transform.inverse.matrix;
      const camPos = [
        view.transform.position.x,
        view.transform.position.y,
        view.transform.position.z,
      ];
      const viewProj = m4mul(view.projectionMatrix, viewMatrix);
      renderer.renderView({
        viewProj,
        viewMatrix,
        projMatrix: view.projectionMatrix,
        camPos,
        viewportH: vp.height,
        viewportW: vp.width,
        time: app.worldTime,
        planets: game.planets,
        effects,
        aimBeams: game.aimBeams,
        debris: debris.chunks,
        explosions: explosions.sprites,
        flames: game.flames.sprites,
        powerups: game.powerups,
        bananas: game.projectiles.bananas,
        watermelons: game.projectiles.watermelons,
        mushrooms: game.projectiles.mushrooms,
        beerBottles: game.projectiles.beerBottles,
        glassShards: game.glassShards,
        cupidArrows: game.projectiles.cupidArrows,
        loveHearts: game.loveHearts,
        boomerangs: game.projectiles.boomerangs,
        roodookens: game.projectiles.roodookens,
        suns: game.projectiles.suns,
        comeOverHereSpears: game.projectiles.comeOverHereSpears,
        flood: game.flood,
        snow: game.snow,
        rain: game.rain,
        wind: game.wind,
        rift: game.rift,
        riftBolts: game.projectiles.riftBolts,
        spin: game.spin,
        spinBolts: game.projectiles.spinBolts,
        glitchBolts: game.projectiles.glitchBolts,
        freezes: game.freezes,
        iceShards: game.iceShards,
        buzzSwarms: game.buzzSwarms,
        robotos: game.robotos,
        charlies: game.charlies,
        nukes: game.nukes,
        abundance: game.abundance,
        dance: game.dance,
        ascension: game.ascension,
        sakura: game.sakura,
        disco: game.disco,
        // Camera-locked loading HUD ring (drawn in NDC for each eye): stays in
        // front of the player through any head rotation until loading hits 100%.
        loading: app.loading ? { progress: Math.max(0, Math.min(1, app.loadingShownPct / 100)) } : null,
        proteinBar: game.proteinBar,
        fan: game.fan,

        ext: game.ext,
        oooColors: game.oooColors,
        stickies: game.projectiles.stickies,
        stickyShards: game.projectiles.stickyShards,
        basketballs: game.projectiles.basketballs,
        shotBeams: game.shotBeams,
        smoke: smoke.puffs,
        wave: game.wave,
        imploder: game.imploder,
        starFade: app.starFade,
        lightningArcs: game.lightningArcs,
        ships: game.ships,
        // ambient scenery comets + weapon comets share the exact same comet
        // model (glowing halo head + glowing ribbon tail + sparkles)
        comets: comets.comets.concat(game.projectiles.comets),
      });
    }

    updateHud();
  }

  // ------------------------------------------------------- XR: session start ---

  async function enterXR() {
    if (app.mode === 'xr' || app.xrStarting) return;
    app.xrStarting = true;
    audio.unlock();
    hideError();
    let ctrl = null;
    try {
      ctrl = new XRSessionController({
        gl,
        overlayEl: ui.xrOverlay,
        onSelect: handleXRSelect,
        onEnd: handleXREnd,
        onVisibility: handleXRVisibility,
      });
      const session = await ctrl.start();

      app.xrCtrl = ctrl;
      app.session = session;
      app.layer = ctrl.layer;
      app.mode = 'xr';
      xrPaused = false;
      xrWasRunningMusic = false;
      xrStartedAt = performance.now();
      app.depth = new DepthSystem(gl);
      if (!app.depth.attachSession(session)) app.depth.enabled = false;

      app.roomMap = null;
      app.floorY = 0; // real value is derived on the first frame (local-floor vs local)
      app.scanTime = 0;
      app.starsDone = false;
      app.starAttempts = 0;
      app.lastStarAttempt = 0;
      app.xrLastTime = 0;
      app.frameCount = 0;
      app.worldTime = 0;
      app.lastFire = new Map();
      app.xrStats = { starCount: 0, starMin: 0, starMax: 0 };
      app.errorLogs = 0;

      effects.reset();
      comets.reset();
      game.reset();
      game.setStars([]);
      renderer.setStars({ data: new Float32Array(0), count: 0 });
      app.starFade = 1;
      app.starRegenVersion = game.starRegenVersion;

      ui.launchGate.classList.add('hidden');
      ui.desktopHud.classList.add('hidden');
      ui.crosshair.classList.add('hidden');
      ui.xrOverlay.classList.remove('hidden');
      document.body.classList.add('in-xr');
      app.xrStarting = false;
      // Circular loading overlay in front of the player until every asset is
      // ready; gameplay is held in onXRFrame while app.loading is true.
      beginLoading('xr');
      updateHud(true);

      session.requestAnimationFrame(onXRFrame);
    } catch (err) {
      app.xrStarting = false;
      console.error(err);
      if (ctrl) {
        try {
          await ctrl.end();
        } catch (_) {
          /* ignore */
        }
      }
      app.mode = 'gate';
      app.xrCtrl = null;
      app.session = null;
      app.layer = null;
      app.depth = null;
      app.roomMap = null;
      endLoading('xr');
      music.stop();
      document.body.classList.remove('in-xr');
      ui.xrOverlay.classList.add('hidden');
      ui.desktopHud.classList.add('hidden');
      showLaunchGate('Starting mixed reality failed.');
      ui.btnXr.disabled = false; // allow a retry (e.g. after granting permissions)
      // User-facing copy everywhere; technical detail + local dev tip only on
      // localhost dev hosts.
      const detail = err && err.message ? String(err.message) : String(err);
      const devInfo = isLocalDevHost()
        ? '\n' + detail + '\nOn Quest you can also use `adb reverse tcp:8080 tcp:8080` and open http://localhost:8080.'
        : '';
      showError(
        'SpaceBalls could not start the mixed-reality session.\n' +
          'Make sure mixed reality is available on your headset, then try again.' +
          devInfo
      );
    }
  }

  let xrPaused = false;
  let xrWasRunningMusic = false;
  let xrStartedAt = 0;

  // Horizon OS pauses the app by hiding the XR session (Meta button / system
  // menu). Stop the music, suspend audio and ignore input while hidden; resume
  // the music when the session becomes visible again (VRC.Functional.2).
  function handleXRVisibility(state) {
    const hidden = state !== 'visible';
    if (hidden) {
      if (xrPaused) return;
      xrPaused = true;
      xrWasRunningMusic = app.mode === 'xr' && !app.loading;
      suspendAmbientAudio();
      if (app.xrCtrl) {
        app.xrCtrl.rays.clear();
        app.xrCtrl.pointerRays.length = 0;
        app.xrCtrl.aimRays = [];
      }
    } else if (xrPaused) {
      xrPaused = false;
      app.xrLastTime = 0; // fresh dt on the first frame after resume
      audio.unlock(); // resumes the suspended AudioContext
      if (xrWasRunningMusic && app.mode === 'xr' && !app.loading) startAmbientMusic();
      xrWasRunningMusic = false;
    }
  }

  function handleXREnd() {
    xrPaused = false;
    xrWasRunningMusic = false;
    const lived = xrStartedAt ? performance.now() - xrStartedAt : Infinity;
    xrStartedAt = 0;
    cleanupXR();
    if (lived < 2500) {
      // A healthy session stays up through the loading ring; a near-instant
      // teardown is typically a browser/OS fault (e.g. Quest Browser v150
      // ended immersive TWA sessions ~5 ms after xrBeginSession).
      showLaunchGate('The mixed-reality session closed right after starting. Update Meta Quest Browser to the latest version, then tap Enter Mixed Reality to try again.');
    } else {
      showLaunchGate('Mixed-reality session ended. Tap Enter Mixed Reality to jump back in.');
    }
    ui.btnXr.disabled = false;
  }

  function cleanupXR() {
    app.mode = 'gate';
    app.xrStarting = false;
    xrPaused = false;
    xrWasRunningMusic = false;
    endLoading('xr');
    music.stop();
    app.xrCtrl = null;
    app.session = null;
    app.layer = null;
    app.depth = null;
    app.roomMap = null;
    document.body.classList.remove('in-xr');
    ui.xrOverlay.classList.add('hidden');
    ui.desktopHud.classList.add('hidden');
    ui.crosshair.classList.add('hidden');

    effects.reset();
    comets.reset();
    game.reset();
    game.setStars([]);
    renderer.setStars({ data: new Float32Array(0), count: 0 });
    app.starFade = 1;
    app.starRegenVersion = game.starRegenVersion;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  // ----------------------------------------------------------- desktop preview ---

  const desktop = {
    yaw: 0,
    pitch: 0,
    pos: [0, 1.6, 0.4],
    keys: new Set(),
    locked: false,
    firing: false,
    lastShot: -10,
    raf: 0,
    last: 0,
  };
  let desktopPlacement = null;
  let previewCtx = null; // spawn context for the desktop preview (used at launch)

  function resizeDesktop() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(window.innerWidth * dpr));
    const h = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function startDesktop() {
    // Desktop preview is disabled: SpaceBalls launches straight into mixed
    // reality only (Meta Horizon Store requirement for immersive apps).
    if (!DESKTOP_PREVIEW_ENABLED) return;
    audio.unlock();
    hideError();
    desktopMusicPaused = false;
    app.mode = 'desktop';
    ui.launchGate.classList.add('hidden');
    ui.xrOverlay.classList.add('hidden');
    ui.desktopHud.classList.remove('hidden');
    ui.crosshair.classList.remove('hidden');
    document.body.classList.remove('in-xr');
    resizeDesktop();

    desktop.yaw = 0;
    desktop.pitch = 0;
    desktop.pos = [0, 1.6, 0.4];
    desktop.keys.clear();
    desktop.locked = document.pointerLockElement === canvas;
    desktop.firing = false;
    desktop.lastShot = -10;
    app.worldTime = 0;
    canvas.style.cursor = desktop.locked ? 'none' : 'crosshair';

    effects.reset();
    comets.reset();
    game.reset();
    game.setStars([]);
    app.starFade = 1;
    app.starRegenVersion = game.starRegenVersion;

    const hp = [0, 1.6, 0.4];
    installStarField(buildDesktopStarField(hp));

    const pb = desktopPlacementBounds();
    desktopPlacement = {
      floorY: 0,
      roomMap: null,
      hitCandidates: [],
      bounds: pb,
      samplePoint: (r) => [r.range(pb.minX, pb.maxX), r.range(pb.minY, pb.maxY), r.range(pb.minZ, pb.maxZ)],
    };

    previewCtx = { headPos: hp, floorY: 0, placement: desktopPlacement };

    // Wait for ALL assets before launching the game: the circular loading
    // overlay is shown in front of the player until the loader finishes; the
    // initial three planets are spawned in desktopFrame once loading is done.
    beginLoading('desktop');
    updateHud(true);
    desktop.last = performance.now();
    desktop.raf = requestAnimationFrame(desktopFrame);
  }

  function exitDesktop() {
    if (app.mode !== 'desktop') return;
    desktopMusicPaused = false;
    app.mode = 'gate';
    endLoading('desktop');
    music.stop();
    cancelAnimationFrame(desktop.raf);
    if (document.pointerLockElement) document.exitPointerLock();
    desktop.keys.clear();
    desktop.firing = false;
    ui.desktopHud.classList.add('hidden');
    ui.crosshair.classList.add('hidden');
    showLaunchGate('Ready to launch again.');
    canvas.style.cursor = '';

    effects.reset();
    comets.reset();
    game.reset();
    game.setStars([]);
    renderer.setStars({ data: new Float32Array(0), count: 0 });
    app.starFade = 1;
    app.starRegenVersion = game.starRegenVersion;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  function desktopFrame(now) {
    if (app.mode !== 'desktop') return;
    desktop.raf = requestAnimationFrame(desktopFrame);
    const dt = desktop.last ? Math.min(0.05, Math.max(0, (now - desktop.last) / 1000)) : 0.016;
    desktop.last = now;

    const k = desktop.keys;
    const fwd =
      (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0);
    const strafe =
      (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
    if (fwd !== 0 || strafe !== 0) {
      const sy = Math.sin(desktop.yaw);
      const cy = Math.cos(desktop.yaw);
      const fx = sy;
      const fz = -cy;
      const rx = cy;
      const rz = sy;
      const step = (1.7 * dt) / Math.hypot(fwd, strafe);
      desktop.pos[0] = clamp(desktop.pos[0] + (fx * fwd + rx * strafe) * step, -2.4, 2.4);
      desktop.pos[2] = clamp(desktop.pos[2] + (fz * fwd + rz * strafe) * step, -2.4, 2.2);
    }

    const cp = Math.cos(desktop.pitch);
    const sp = Math.sin(desktop.pitch);
    const dir = [Math.sin(desktop.yaw) * cp, sp, -Math.cos(desktop.yaw) * cp];
    const eye = desktop.pos;
    const view = m4lookAt(eye, [eye[0] + dir[0], eye[1] + dir[1], eye[2] + dir[2]], [0, 1, 0]);
    const aspect = canvas.width / Math.max(1, canvas.height);
    const proj = m4perspective((60 * Math.PI) / 180, aspect, 0.05, 80);
    const viewProj = m4mul(proj, view);
    const invViewProj = m4invert(viewProj);
    const tSec = now / 1000;
    const ray = { origin: [eye[0], eye[1], eye[2]], dir };

    // Gamepad "A" button: cycle to the next weapon (testing shortcut).
    pollControllerWeaponCycle();

    if (app.loading) {
      // Hold the game until every asset has loaded: the circular loading
      // overlay stays in front of the player the whole time (stars are already
      // rendered behind it). Once ready, launch with the initial three planets.
      if (updateLoadingOverlay()) {
        endLoading('desktop');
        startAmbientMusic();
        game.fill();
        for (let i = 0; i < 3; i++) game.spawnPlanet(previewCtx);
        desktop.last = performance.now();
        updateHud(true);
      }
    } else {
      game.update(dt, {
        headPos: ray.origin,
        floorY: 0,
        aimRays: [ray],
        // Desktop camera forward: the field of view used by the respawn rule.
        viewDir: dir,
        placement: desktopPlacement,
        renderTime: app.worldTime,
      });
      // Scale world effects + visual clock by the global simulation time scale
      // (Slow Motion sets game.timeScale = 0.1 for 10x slower time).
      const worldDt = dt * game.timeScale;
      app.worldTime += worldDt;
      syncImploderVisuals(worldDt);
      effects.update(worldDt);
      explosions.update(worldDt);
      smoke.update(worldDt);
      comets.update(worldDt, {
        headPos: ray.origin,
        floorY: 0,
        roomMap: null,
        bounds: { minX: -1.3, maxX: 1.3, minY: 0.8, maxY: 2.1, minZ: -2.55, maxZ: -1.15 },
        effects,
      });
      debris.update(worldDt, {
        floorY: 0,
        roomMap: null,
        onImpact: handleDebrisImpact,
      });

      if (desktop.firing && tSec - desktop.lastShot >= Math.max(0.05, game.getFireInterval())) {
        desktop.lastShot = tSec;
        audio.unlock();
        game.fire(ray, 'desktop');
      }
      // Announce any powerups collected this frame (hitscan or projectile hits).
      processCollected();
    }

    resizeDesktop();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.SCISSOR_TEST);
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.clearColor(0.01, 0.008, 0.03, 1);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    renderer.renderBackground({ invViewProj, camPos: eye });
    gl.clear(gl.DEPTH_BUFFER_BIT);
    renderer.renderView({
      viewProj,
      viewMatrix: view,
      projMatrix: proj,
      camPos: eye,
      viewportH: canvas.height,
      viewportW: canvas.width,
      time: app.worldTime,
      planets: game.planets,
      effects,
      aimBeams: game.aimBeams,
      debris: debris.chunks,
      explosions: explosions.sprites,
      flames: game.flames.sprites,
      powerups: game.powerups,
      bananas: game.projectiles.bananas,
      watermelons: game.projectiles.watermelons,
      mushrooms: game.projectiles.mushrooms,
      beerBottles: game.projectiles.beerBottles,
      glassShards: game.glassShards,
      cupidArrows: game.projectiles.cupidArrows,
      loveHearts: game.loveHearts,
      boomerangs: game.projectiles.boomerangs,
      roodookens: game.projectiles.roodookens,
      suns: game.projectiles.suns,
      comeOverHereSpears: game.projectiles.comeOverHereSpears,
      flood: game.flood,
      snow: game.snow,
      rain: game.rain,
      wind: game.wind,
      rift: game.rift,
      riftBolts: game.projectiles.riftBolts,
      spin: game.spin,
      spinBolts: game.projectiles.spinBolts,
      glitchBolts: game.projectiles.glitchBolts,
      freezes: game.freezes,
      iceShards: game.iceShards,
      buzzSwarms: game.buzzSwarms,
      robotos: game.robotos,
      charlies: game.charlies,
      nukes: game.nukes,
      abundance: game.abundance,
      dance: game.dance,
      ascension: game.ascension,
      sakura: game.sakura,
      disco: game.disco,
      proteinBar: game.proteinBar,
      fan: game.fan,

      ext: game.ext,
      oooColors: game.oooColors,
      stickies: game.projectiles.stickies,
      stickyShards: game.projectiles.stickyShards,
      basketballs: game.projectiles.basketballs,
      shotBeams: game.shotBeams,
      smoke: smoke.puffs,
      wave: game.wave,
      imploder: game.imploder,
      starFade: app.starFade,
      lightningArcs: game.lightningArcs,
      ships: game.ships,
      comets: comets.comets.concat(game.projectiles.comets),
    });

    updateHud();
  }

  // ------------------------------------------------------------------ events ---

  // Desktop preview entry points (Desktop Preview button / Leave preview) are
  // removed and startDesktop() is disabled: direct mixed-reality launch only.
  // The gate button retries / restarts the mixed-reality session.
  ui.btnXr.addEventListener('click', () => {
    if (app.mode === 'xr' || app.xrStarting) return;
    hideError();
    ui.btnXr.disabled = true;
    showLaunchGate('Starting mixed reality…');
    enterXR();
  });
  ui.btnExit.addEventListener('click', () => {
    if (app.xrCtrl) app.xrCtrl.end();
  });

  canvas.addEventListener('click', () => {
    if (app.mode !== 'desktop' || desktop.locked) return;
    audio.unlock();
    try {
      const p = canvas.requestPointerLock && canvas.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (_) {
      /* ignore */
    }
  });

  // Desktop-preview testing shortcut: right-click cycles to the next weapon
  // through the same helper as the gamepad / XR "A" button. Suppress the
  // browser context menu in the desktop preview so right-click reaches the
  // game; works whether or not the pointer is locked, and is ignored while the
  // launch gate is showing or the loading overlay is up.
  canvas.addEventListener('contextmenu', (e) => {
    if (app.mode === 'desktop') e.preventDefault();
  });

  canvas.addEventListener('mousedown', (e) => {
    if (app.mode !== 'desktop') return;
    if (e.button === 2) {
      e.preventDefault();
      if (!app.loading) cycleWeaponFromController();
      return;
    }
    if (!desktop.locked) return;
    if (e.button === 0) {
      audio.unlock();
      desktop.firing = true;
      desktop.lastShot = -10;
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) desktop.firing = false;
  });

  window.addEventListener('mousemove', (e) => {
    if (app.mode !== 'desktop' || document.pointerLockElement !== canvas) return;
    // Left/right mouse movement swapped: horizontal look is inverted (X is
    // added instead of subtracted); vertical look is unchanged.
    desktop.yaw += e.movementX * 0.0022;
    desktop.pitch -= e.movementY * 0.0022;
    desktop.pitch = clamp(desktop.pitch, -1.3, 1.3);
  });

  document.addEventListener('pointerlockchange', () => {
    desktop.locked = document.pointerLockElement === canvas;
    if (app.mode === 'desktop') {
      canvas.style.cursor = desktop.locked ? 'none' : 'crosshair';
    }
    if (!desktop.locked) desktop.firing = false;
  });

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'm') {
      audio.setMuted(!audio.muted);
      return;
    }
    if (app.mode === 'desktop') {
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        desktop.keys.add(k);
        e.preventDefault();
      }
    } else if (app.mode === 'gate' && k === 'enter' && !ui.btnXr.disabled) {
      ui.btnXr.click();
    }
  });

  window.addEventListener('keyup', (e) => {
    desktop.keys.delete(e.key.toLowerCase());
  });

  window.addEventListener('blur', () => {
    desktop.keys.clear();
    desktop.firing = false;
  });

  let desktopMusicPaused = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      desktop.keys.clear();
      desktop.firing = false;
      if (app.mode === 'desktop' && !app.loading) {
        desktopMusicPaused = true;
        suspendAmbientAudio();
      }
    } else if (desktopMusicPaused) {
      desktopMusicPaused = false;
      if (app.mode === 'desktop') startAmbientMusic();
    }
  });

  window.addEventListener('resize', () => {
    if (app.mode === 'desktop') resizeDesktop();
  });

  // ------------------------------------------------------------- feature check ---

  // Loaded over plain http://<lan-ip>, WebXR is unavailable because the
  // context is not secure. Ask the dev server for its HTTPS URL and show it.
  async function showHttpsHint() {
    const base = 'WebXR needs a secure context (HTTPS or localhost). ';
    try {
      const res = await fetch('/api/info', { cache: 'no-store' });
      if (res.ok) {
        const info = await res.json();
        if (info && Array.isArray(info.httpsUrls) && info.httpsUrls.length > 0) {
          ui.supportMsg.textContent = base + 'Open the HTTPS address on your headset: ';
          info.httpsUrls.forEach((u, i) => {
            if (i > 0) ui.supportMsg.append(' · ');
            const a = document.createElement('a');
            a.href = u;
            a.textContent = u;
            a.rel = 'noopener';
            ui.supportMsg.append(a);
          });
          ui.supportMsg.append('. Accept the certificate warning once.');
          return;
        }
      }
    } catch (_) {
      /* fall through to the generic hint */
    }
    ui.supportMsg.textContent =
      base +
      'Serve this folder over HTTPS (npm start also serves https://<your-ip>:8443), or on Quest run `adb reverse tcp:8080 tcp:8080` and open http://localhost:8080.';
  }

  // ------------------------------------------------ launch gate & offline ---
  // There is no landing/intro page: #launch-gate is the only 2D screen and is
  // shown while starting, when mixed reality cannot start, or after the player
  // exits the session. Meta's WebXR PWA guide: an immersive app
  // (`horizonOSAppMode: "immersive"`) must call navigator.xr.requestSession()
  // right after page load, with no 2D landing page. Meta's guide checks the
  // Digital Goods service (`window.getDigitalGoodsService`) to confirm PWA
  // scope; it is only exposed to PWAs installed from the Meta Horizon Store
  // (including ALPHA/BETA channels), so installed TWAs — including
  // adb-sideloaded signed APKs — are also detected from their launch signals:
  // standalone/fullscreen display mode or the `android-app://` TWA referrer.
  // All three signals are checked by the inline bootstrap in index.html and
  // by the startup routine below. In a regular browser tab the gate offers
  // the Enter Mixed Reality button (the tap supplies the user activation
  // requestSession needs there).
  function showLaunchGate(status) {
    if (status !== undefined) ui.supportMsg.textContent = status;
    ui.launchGate.classList.remove('hidden');
  }

  // Offline notice (VRC.Functional.7): the shell, audio and textures are
  // served from the web, so tell the user when a connection is required.
  function showOfflineNotice() {
    showError(
      'SpaceBalls needs an internet connection to load. Reconnect to the internet and it will start automatically.'
    );
  }

  let launchPending = false;

  // Installed-app (TWA) detection: a Trusted Web Activity launch sets the
  // document referrer to android-app://<package> and applies standalone (or
  // fullscreen) display mode. A regular browser tab reports display-mode
  // "browser" and an empty/http referrer.
  function isStandaloneDisplay() {
    try {
      const mm = window.matchMedia;
      if (typeof mm !== 'function') return false;
      return mm('(display-mode: standalone)').matches || mm('(display-mode: fullscreen)').matches;
    } catch (_) {
      return false;
    }
  }
  function isTwaReferrer() {
    return typeof document.referrer === 'string' && document.referrer.indexOf('android-app://') === 0;
  }
  function isInstalledWebApp() {
    return isStandaloneDisplay() || isTwaReferrer();
  }

  // Store-installed PWA detection (Meta WebXR PWA guide): the Digital Goods
  // service is exposed to PWAs installed from the Meta Horizon Store
  // (including ALPHA / BETA channels). Desktop Chromium can expose it too, so
  // callers also require immersive-ar support / installed-app signals.
  function isStoreInstalledPwa() {
    return typeof window.getDigitalGoodsService === 'function';
  }

  // Starts the mixed-reality session immediately (no landing-page tap).
  function launchIntoMR() {
    launchPending = false;
    if (!navigator.onLine) {
      launchPending = true;
      ui.btnXr.disabled = true;
      showLaunchGate('Waiting for an internet connection…');
      showOfflineNotice();
      return;
    }
    hideError();
    ui.btnXr.disabled = true; // no double taps while the session starts
    showLaunchGate('Starting mixed reality…');
    enterXR();
  }

  window.addEventListener('online', () => {
    if (launchPending) {
      launchIntoMR();
    } else if (app.mode === 'gate' && !ui.errorMsg.classList.contains('hidden')) {
      hideError();
    }
  });

  (async () => {
    // Branded splash/gate while checking support and starting the session.
    showLaunchGate('Starting mixed reality…');
    if (!window.isSecureContext) {
      await showHttpsHint();
      return;
    }
    if (!navigator.xr) {
      showLaunchGate('Mixed reality needs a WebXR headset browser. Open SpaceBalls in Meta Quest Browser on Meta Quest 3 / 3S.');
      return;
    }
    if (isInstalledWebApp()) {
      // Installed TWA / WebXR PWA (store-installed or adb-sideloaded):
      // request the immersive-ar session immediately after page load, with no
      // feature-detection await before requestSession — Meta's WebXR PWA
      // guide. In immersive app mode the launch itself is the user activation
      // (and Horizon OS grants requestSession without a gesture).
      launchIntoMR();
      return;
    }
    const arOk = await isImmersiveARSupported();
    if (!arOk) {
      showLaunchGate('No mixed-reality headset detected. Open SpaceBalls in Meta Quest Browser on Meta Quest 3 / 3S.');
      return;
    }
    if (isStoreInstalledPwa()) {
      // Store-installed WebXR PWA that did not report standalone display mode:
      // auto-enter once immersive-ar support is confirmed.
      launchIntoMR();
      return;
    }
    // Regular browser tab on a headset: ask for a tap so requestSession gets
    // its user activation (the gate is the only 2D screen; there is no landing page).
    showLaunchGate('Ready for mixed reality. Tap Enter Mixed Reality to start.');
    ui.btnXr.disabled = false;
  })();

  // ------------------------------------------------------- service worker ---
  // Caches the app shell + audio (sw.js) for the installed PWA and repeat
  // browser visits. Best-effort and only possible on HTTPS / localhost.
  if ('serviceWorker' in navigator) {
    const registerServiceWorker = () => {
      try {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      } catch (_) {
        /* ignore */
      }
    };
    if (document.readyState === 'complete') registerServiceWorker();
    else window.addEventListener('load', registerServiceWorker, { once: true });
  }
}
