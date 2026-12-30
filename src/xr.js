// WebXR session management: immersive-ar session with hit-test, optional
// depth-sensing / dom-overlay, reference spaces, controller rays and
// hit-test candidate collection.

import { quatRotate } from './math.js';

export async function isImmersiveARSupported() {
  if (!navigator.xr || !window.isSecureContext) return false;
  try {
    return await navigator.xr.isSessionSupported('immersive-ar');
  } catch (_) {
    return false;
  }
}

export class XRSessionController {
  constructor({ gl, overlayEl, onSelect, onEnd, onVisibility }) {
    this.gl = gl;
    this.overlayEl = overlayEl;
    this.onSelect = onSelect;
    this.onEnd = onEnd;
    this.onVisibility = onVisibility || null;

    this.session = null;
    this.layer = null;
    this.refSpace = null;
    this.viewerSpace = null;
    this.viewerHitSource = null;
    this.controllerHitSources = new Map();
    this.hasFloor = false;

    this.rays = new Map();
    this.pointerRays = [];
    this.aimRays = [];
    this.headPos = [0, 1.6, 0];
    this.headDir = [0, 0, -1];
    this.headUp = [0, 1, 0];
    this.headQuat = [0, 0, 0, 1];
    this.hitCandidates = [];
    this.hasControllers = false;
    this.usingDepth = false;

    this._onSelectStart = (ev) => this.handleSelectStart(ev);
    this._onInputSourcesChange = () => this.refreshControllerSources();
    // Horizon OS hides the session when the user opens the system menu / Meta
    // button: report 'hidden' vs 'visible' so the game can pause cleanly.
    this._onVisibility = () => {
      const cb = this.onVisibility;
      if (cb) cb(this.session ? this.session.visibilityState : 'hidden');
    };
    this._onEnd = () => {
      const session = this.session;
      if (session) {
        try {
          session.removeEventListener('visibilitychange', this._onVisibility);
        } catch (_) {
          /* session already gone */
        }
      }
      this.cancelHitTestSources();
      const cb = this.onEnd;
      this.session = null;
      if (cb) cb();
    };
  }

  async start() {
    if (!navigator.xr) throw new Error('WebXR is not available in this browser.');
    // The DOM overlay root must be rendered for dom-overlay to work.
    if (this.overlayEl) this.overlayEl.classList.remove('hidden');

    // Everything is requested as optional so the session still starts on
    // devices that lack depth sensing, hit-testing or DOM overlays; features
    // that were not granted simply stay null.
    const base = {
      requiredFeatures: [],
      optionalFeatures: ['hit-test', 'local-floor', 'dom-overlay', 'hand-tracking'],
      domOverlay: { root: this.overlayEl },
    };
    const withDepth = {
      ...base,
      optionalFeatures: ['hit-test', 'local-floor', 'depth-sensing', 'dom-overlay', 'hand-tracking'],
      depthSensing: {
        usagePreference: ['cpu-optimized', 'gpu-optimized'],
        dataFormatPreference: ['luminance-alpha', 'float32'],
      },
    };

    let session = null;
    // Consume a session pre-requested by the inline bootstrap in index.html:
    // in an installed TWA the immersive-ar session is requested during HTML
    // parsing, before this ES module graph has loaded (Meta WebXR PWA guide).
    const boot = typeof window !== 'undefined' ? window.__sballsXrBoot : null;
    if (boot && boot.promise) {
      window.__sballsXrBoot = null; // consume once
      try {
        session = await boot.promise;
        this.usingDepth = !!boot.usingDepth;
      } catch (_) {
        session = null; // failed early request -> fall back to a fresh request below
      }
    }
    if (!session) {
      try {
        session = await navigator.xr.requestSession('immersive-ar', withDepth);
        this.usingDepth = true;
      } catch (firstErr) {
        try {
          session = await navigator.xr.requestSession('immersive-ar', base);
          this.usingDepth = false;
        } catch (secondErr) {
          throw secondErr || firstErr;
        }
      }
    }

    this.session = session;
    session.addEventListener('selectstart', this._onSelectStart);
    session.addEventListener('inputsourceschange', this._onInputSourcesChange);
    session.addEventListener('visibilitychange', this._onVisibility);
    session.addEventListener('end', this._onEnd);

    try {
      await this.gl.makeXRCompatible();
    } catch (_) {
      /* context may already be compatible */
    }

    const layer = new XRWebGLLayer(session, this.gl, {
      alpha: true,
      antialias: true,
      depth: true,
      stencil: false,
    });
    this.layer = layer;
    session.updateRenderState({ baseLayer: layer });

    // Prefer the floor-relative space; fall back to an emulated floor.
    try {
      this.refSpace = await session.requestReferenceSpace('local-floor');
      this.hasFloor = true;
    } catch (_) {
      this.refSpace = await session.requestReferenceSpace('local');
      this.hasFloor = false;
    }

    try {
      this.viewerSpace = await session.requestReferenceSpace('viewer');
      this.viewerHitSource = await session.requestHitTestSource({ space: this.viewerSpace });
    } catch (_) {
      this.viewerHitSource = null;
    }

    this.refreshControllerSources();
    return session;
  }

  cancelHitTestSources() {
    const cancel = (source) => {
      if (source && typeof source.cancel === 'function') {
        try { source.cancel(); } catch (_) { /* session already ended */ }
      }
    };
    cancel(this.viewerHitSource);
    this.viewerHitSource = null;
    for (const source of this.controllerHitSources.values()) cancel(source);
    this.controllerHitSources.clear();
  }

  refreshControllerSources() {
    const session = this.session;
    if (!session || !session.inputSources) return;
    const live = new Set();
    for (const src of session.inputSources) {
      live.add(src);
      const usable = src.targetRayMode === 'tracked-pointer' || src.targetRayMode === 'hand';
      if (usable && src.targetRaySpace && !this.controllerHitSources.has(src)) {
        this.controllerHitSources.set(src, null);
        try {
          session
            .requestHitTestSource({ space: src.targetRaySpace })
            .then((source) => {
              // The input source may have disappeared (or the session ended)
              // while the request was pending: drop/cancel the stale source.
              if (this.session === session && this.controllerHitSources.has(src)) {
                this.controllerHitSources.set(src, source);
              } else if (source && typeof source.cancel === 'function') {
                try { source.cancel(); } catch (_) { /* ignore */ }
              }
            })
            .catch(() => {});
        } catch (_) {
          /* ignore */
        }
      }
    }
    for (const src of Array.from(this.controllerHitSources.keys())) {
      if (!live.has(src)) {
        const source = this.controllerHitSources.get(src);
        this.controllerHitSources.delete(src);
        if (source && typeof source.cancel === 'function') {
          try { source.cancel(); } catch (_) { /* ignore */ }
        }
      }
    }
  }

  // Call every XR animation frame with the viewer pose.
  updateFrame(frame, pose) {
    const ref = this.refSpace;
    const tr = pose.transform;
    this.headPos = [tr.position.x, tr.position.y, tr.position.z];
    const o = tr.orientation;
    this.headQuat = [o.x, o.y, o.z, o.w];
    this.headDir = quatRotate(this.headQuat, [0, 0, -1]);
    this.headUp = quatRotate(this.headQuat, [0, 1, 0]);

    this.rays.clear();
    this.pointerRays.length = 0;

    if (this.session && this.session.inputSources) {
      for (const src of this.session.inputSources) {
        let ray = null;
        try {
          if (src.targetRaySpace) {
            const p = frame.getPose(src.targetRaySpace, ref);
            if (p) {
              const t = p.transform;
              const q = t.orientation;
              const dir = quatRotate([q.x, q.y, q.z, q.w], [0, 0, -1]);
              ray = {
                origin: [t.position.x, t.position.y, t.position.z],
                dir,
                source: src,
                mode: src.targetRayMode,
              };
            }
          }
        } catch (_) {
          ray = null;
        }
        if (ray) {
          this.rays.set(src, ray);
          if (src.targetRayMode === 'tracked-pointer' || src.targetRayMode === 'hand') {
            this.pointerRays.push(ray);
          }
        }
      }
    }

    this.hasControllers = this.pointerRays.length > 0;
    if (this.hasControllers) {
      this.aimRays = this.pointerRays.slice();
    } else {
      this.aimRays = [{ origin: this.headPos, dir: this.headDir, gaze: true }];
    }

    // Hit-test candidates for anchoring planets to real surfaces.
    const now = performance.now();
    this.collectHits(frame, this.viewerHitSource, now);
    for (const s of this.controllerHitSources.values()) {
      if (s) this.collectHits(frame, s, now);
    }
    while (this.hitCandidates.length > 0 && now - this.hitCandidates[0].t > 2500) {
      this.hitCandidates.shift();
    }
    if (this.hitCandidates.length > 64) {
      this.hitCandidates.splice(0, this.hitCandidates.length - 64);
    }
  }

  collectHits(frame, source, now) {
    if (!source) return;
    let results = null;
    try {
      results = frame.getHitTestResults(source);
    } catch (_) {
      return;
    }
    if (!results) return;
    const max = Math.min(results.length, 2);
    for (let i = 0; i < max; i++) {
      let p = null;
      try {
        p = results[i].getPose(this.refSpace);
      } catch (_) {
        p = null;
      }
      if (!p) continue;
      const t = p.transform;
      const q = t.orientation;
      const n = quatRotate([q.x, q.y, q.z, q.w], [0, 0, -1]);
      this.hitCandidates.push({
        p: [t.position.x, t.position.y, t.position.z],
        n,
        t: now,
      });
    }
  }

  getFireRay(src) {
    if (src) {
      const r = this.rays.get(src);
      if (r && (src.targetRayMode === 'tracked-pointer' || src.targetRayMode === 'hand')) return r;
      return { origin: this.headPos, dir: this.headDir, source: src, mode: src.targetRayMode };
    }
    return this.pointerRays[0] || { origin: this.headPos, dir: this.headDir, gaze: true };
  }

  handleSelectStart(ev) {
    const src = ev.inputSource || null;
    let ray = null;
    if (src) {
      const r = this.rays.get(src);
      if (r && (src.targetRayMode === 'tracked-pointer' || src.targetRayMode === 'hand')) ray = r;
    }
    if (!ray) ray = this.getFireRay(src);
    if (this.onSelect) this.onSelect(ray, src);
  }

  // Controller rays whose trigger is currently held (for auto-fire).
  triggeredRays() {
    const out = [];
    for (const ray of this.pointerRays) {
      const gp = ray.source && ray.source.gamepad;
      if (!gp || !gp.buttons || gp.buttons.length === 0) continue;
      const b = gp.buttons[0];
      if (b && (b.pressed || b.value > 0.5)) out.push(ray);
    }
    return out;
  }

  pulse(src, intensity = 0.6, duration = 60) {
    try {
      const gamepad = src && src.gamepad;
      const act = gamepad && gamepad.hapticActuators && gamepad.hapticActuators[0];
      if (act && typeof act.pulse === 'function') {
        const p = act.pulse(intensity, duration);
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (_) {
      /* haptics are best-effort */
    }
  }

  async end() {
    const session = this.session;
    if (!session) return;
    try {
      await session.end();
    } catch (_) {
      /* already ended */
    }
  }
}
