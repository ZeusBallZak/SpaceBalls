// Asset loading gate.
//
// The game must not launch until every asset is ready. `AssetLoader` collects
// named, weighted tasks, runs them all concurrently, reports a monotonic 0..1
// progress value to listeners (feeding the circular loading overlay) and
// resolves `ready` once every task has settled. A task that fails counts as
// settled so a missing optional asset can never hang the loading screen (the
// audio system falls back to synthesized sounds in that case).

export class AssetLoader {
  constructor() {
    this.tasks = [];
    this.progress = 0; // 0..1
    this.finished = false;
    this._total = 0;
    this._started = false;
    this._listeners = new Set();
    this._resolve = null;
    this.ready = null;
  }

  // Register a task. `run(report)` may return a promise and call
  // `report(fraction 0..1)` to report partial progress; when its promise
  // settles the task is counted as 100 % done.
  add(name, weight, run) {
    const w = Number.isFinite(weight) && weight > 0 ? weight : 1;
    this.tasks.push({ name, weight: w, done: 0, run: run || (() => {}) });
    this._total += w;
    return this;
  }

  onProgress(fn) {
    if (typeof fn !== 'function') return () => {};
    this._listeners.add(fn);
    try {
      fn(this.progress);
    } catch (_) {
      /* listener errors must never break loading */
    }
    return () => this._listeners.delete(fn);
  }

  percent() {
    return Math.round(this.progress * 100);
  }

  _emit() {
    for (const fn of Array.from(this._listeners)) {
      try {
        fn(this.progress);
      } catch (_) {
        /* ignore */
      }
    }
  }

  _recompute() {
    let done = 0;
    for (const t of this.tasks) done += t.weight * t.done;
    this.progress = this._total > 0 ? Math.min(1, done / this._total) : 1;
    this._emit();
  }

  // Starts all tasks (idempotent) and returns the `ready` promise resolving
  // with 1 when every task has settled.
  start() {
    if (this._started) return this.ready;
    this._started = true;
    this.ready = new Promise((resolve) => {
      this._resolve = resolve;
      if (this.tasks.length === 0) {
        this.progress = 1;
        this.finished = true;
        this._emit();
        this._resolve(1);
        return;
      }
      let remaining = this.tasks.length;
      const settle = () => {
        remaining--;
        if (remaining <= 0 && !this.finished) {
          this.progress = 1;
          this.finished = true;
          this._emit();
          this._resolve(1);
        }
      };
      for (const t of this.tasks) {
        const report = (frac) => {
          const f = Math.max(0, Math.min(1, Number(frac) || 0));
          if (f > t.done) {
            t.done = f;
            this._recompute();
          }
        };
        Promise.resolve()
          .then(() => t.run(report))
          .catch(() => {})
          .then(() => {
            t.done = 1;
            this._recompute();
            settle();
          });
      }
    });
    return this.ready;
  }

  // True when every task has settled.
  get loaded() {
    return this.finished;
  }
}
