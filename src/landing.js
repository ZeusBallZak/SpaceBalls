// Procedural landing-page deep-space backdrop (zero dependencies, no images).
//
// Paints the #space-bg canvas inside the landing section:
//   * three parallax layers of drifting, twinkling stars (white / ice blue /
//     warm gold / pink / violet) with occasional 4-point flares on bright ones
//   * occasional shooting stars with tapered glowing trails
//   * a stylised ringed gas giant (with lit sphere shading, banded clouds,
//     back + front rings, atmosphere glow and a tiny moon) plus a distant
//     small planet
//   * subtle pointer parallax on the star layers and planet
//   * pauses automatically whenever the landing page is hidden (gameplay) or
//     the tab is in the background; renders a static frame under
//     prefers-reduced-motion.

const canvas = document.getElementById('space-bg');
const landing = document.getElementById('landing');

if (canvas && landing) {
  const ctx = canvas.getContext('2d');
  if (ctx) initLandingBackdrop(canvas, landing, ctx);
}

function initLandingBackdrop(canvasEl, landingEl, g) {
  const TAU = Math.PI * 2;
  const reduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const STAR_COLORS = [
    '#ffffff',
    '#ffffff',
    '#d6ecff',
    '#a8d4ff',
    '#ffe7b8',
    '#ffd2f2',
    '#c7b4ff',
  ];

  const rand = (a, b) => a + Math.random() * (b - a);

  let W = 1;
  let H = 1;
  let dpr = 1;
  let stars = [];
  let meteors = [];
  let meteorTimer = rand(1.0, 2.2);
  let time = 0;
  let raf = 0;
  let last = 0;
  let running = false;
  let bigPlanet = { x: 0, y: 0, r: 60, tilt: -0.38, seed: 0.7 };
  let smallPlanet = { x: 0, y: 0, r: 24, seed: 2.1 };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  function buildStars() {
    const count = Math.round(Math.max(120, Math.min(540, (W * H) / 3300)));
    stars = [];
    for (let i = 0; i < count; i++) {
      const pick = Math.random();
      const layer = pick < 0.58 ? 0 : pick < 0.88 ? 1 : 2;
      const radius =
        layer === 0 ? rand(0.35, 0.8) : layer === 1 ? rand(0.6, 1.25) : rand(0.95, 1.9);
      const drift = rand(1.4, 3.4) * (0.45 + layer * 0.55);
      stars.push({
        x: rand(0, W),
        y: rand(0, H),
        layer,
        radius,
        alpha: layer === 2 ? rand(0.72, 1) : rand(0.32, 0.82),
        color: STAR_COLORS[(Math.random() * STAR_COLORS.length) | 0],
        phase: rand(0, TAU),
        twinkle: rand(0.6, 2.1) * (0.7 + layer * 0.25),
        vx: -drift * 0.42,
        vy: drift * 0.3,
        flare: layer === 2 && Math.random() < 0.6,
        halo: layer === 2,
      });
    }
  }

  function layoutPlanets() {
    const minDim = Math.min(W, H);
    const r = Math.max(50, Math.min(126, minDim * 0.142));
    bigPlanet = {
      x: W * (W < 720 ? 0.8 : 0.855),
      y: H * (W < 720 ? 0.115 : 0.215),
      r: W < 720 ? r * 0.74 : r,
      tilt: -0.38,
      seed: 0.7,
    };
    smallPlanet = {
      x: W * 0.08,
      y: H * (W < 720 ? 0.58 : 0.7),
      r: Math.max(14, Math.min(34, minDim * 0.036)),
      seed: 2.1,
    };
  }

  function resize() {
    W = Math.max(1, landingEl.clientWidth || window.innerWidth || 1280);
    H = Math.max(1, landingEl.clientHeight || window.innerHeight || 800);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasEl.width = Math.round(W * dpr);
    canvasEl.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildStars();
    layoutPlanets();
    if (!running) draw(0);
  }

  function spawnMeteor() {
    const fromRight = Math.random() < 0.72;
    const startX = fromRight ? rand(W * 0.35, W * 1.02) : rand(-W * 0.05, W * 0.4);
    const startY = rand(-H * 0.04, H * 0.26);
    const angle = fromRight ? rand(Math.PI * 0.72, Math.PI * 0.86) : rand(Math.PI * 0.14, Math.PI * 0.28);
    const speed = rand(520, 780);
    meteors.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed * (fromRight ? 1 : -1) * 0.62 + (fromRight ? 170 : 170),
      age: 0,
      life: rand(0.55, 0.95),
      width: rand(1.5, 2.6),
    });
  }

  function drawStars(dt) {
    for (const s of stars) {
      if (dt > 0) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.x < -8) s.x += W + 16;
        if (s.x > W + 8) s.x -= W + 16;
        if (s.y < -8) s.y += H + 16;
        if (s.y > H + 8) s.y -= H + 16;
      }
      const par = (s.layer + 0.6) * 7;
      const x = s.x + pointer.x * par;
      const y = s.y + pointer.y * par;
      const tw = 0.5 + 0.5 * Math.sin(time * s.twinkle + s.phase);
      const a = s.alpha * (0.42 + 0.58 * tw);
      const rad = s.radius * (0.86 + 0.24 * tw);

      if (s.halo) {
        const hr = rad * 6.5;
        const hg = g.createRadialGradient(x, y, 0, x, y, hr);
        hg.addColorStop(0, hexToRgba(s.color, a * 0.35));
        hg.addColorStop(1, hexToRgba(s.color, 0));
        g.fillStyle = hg;
        g.beginPath();
        g.arc(x, y, hr, 0, TAU);
        g.fill();
      }

      g.globalAlpha = a;
      g.fillStyle = s.color;
      g.beginPath();
      g.arc(x, y, rad, 0, TAU);
      g.fill();

      if (s.flare) {
        const len = rad * (4.2 + 2.2 * tw);
        g.globalAlpha = a * 0.5;
        g.strokeStyle = s.color;
        g.lineWidth = Math.max(0.6, rad * 0.42);
        g.beginPath();
        g.moveTo(x - len, y);
        g.lineTo(x + len, y);
        g.moveTo(x, y - len);
        g.lineTo(x, y + len);
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  }

  function drawMeteors(dt) {
    if (dt > 0) {
      meteorTimer -= dt;
      if (meteorTimer <= 0 && meteors.length < 2) {
        spawnMeteor();
        meteorTimer = rand(2.2, 5.2);
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.age += dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.age >= m.life) meteors.splice(i, 1);
      }
    }
    for (const m of meteors) {
      const t = m.age / m.life;
      const fade = Math.sin(Math.min(1, t) * Math.PI);
      const tailT = 0.16;
      const tx = m.x - m.vx * tailT;
      const ty = m.y - m.vy * tailT;
      const grad = g.createLinearGradient(m.x, m.y, tx, ty);
      grad.addColorStop(0, `rgba(235, 248, 255, ${0.95 * fade})`);
      grad.addColorStop(0.35, `rgba(150, 210, 255, ${0.5 * fade})`);
      grad.addColorStop(1, 'rgba(120, 160, 255, 0)');
      g.strokeStyle = grad;
      g.lineWidth = m.width;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(m.x, m.y);
      g.lineTo(tx, ty);
      g.stroke();
      g.fillStyle = `rgba(255,255,255,${0.95 * fade})`;
      g.beginPath();
      g.arc(m.x, m.y, m.width * 0.9, 0, TAU);
      g.fill();
    }
    g.lineCap = 'butt';
  }

  function drawRingedPlanet(p) {
    const bob = reduced ? 0 : Math.sin(time * 0.36 + p.seed) * p.r * 0.05;
    const x = p.x + pointer.x * 7;
    const y = p.y + bob + pointer.y * 5;
    const r = p.r;

    // soft atmosphere glow
    const glow = g.createRadialGradient(x, y, r * 0.55, x, y, r * 2.7);
    glow.addColorStop(0, 'rgba(138, 108, 255, 0.3)');
    glow.addColorStop(0.42, 'rgba(92, 96, 255, 0.12)');
    glow.addColorStop(1, 'rgba(60, 40, 200, 0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(x, y, r * 2.7, 0, TAU);
    g.fill();

    const rx = r * 1.96;
    const ry = r * 0.52;
    const ringGrad = g.createLinearGradient(-rx, 0, rx, 0);
    ringGrad.addColorStop(0, 'rgba(255, 181, 240, 0.06)');
    ringGrad.addColorStop(0.3, 'rgba(173, 214, 255, 0.55)');
    ringGrad.addColorStop(0.58, 'rgba(255, 221, 180, 0.46)');
    ringGrad.addColorStop(0.82, 'rgba(170, 150, 255, 0.34)');
    ringGrad.addColorStop(1, 'rgba(120, 100, 255, 0.05)');

    // back half of the rings
    g.save();
    g.translate(x, y);
    g.rotate(p.tilt);
    g.strokeStyle = ringGrad;
    g.lineWidth = Math.max(2, r * 0.15);
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 0.55;
    g.lineWidth = Math.max(1.2, r * 0.045);
    g.beginPath();
    g.ellipse(0, 0, rx * 1.17, ry * 1.17, 0, Math.PI, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
    g.restore();

    // planet body
    const body = g.createRadialGradient(
      x - r * 0.38,
      y - r * 0.42,
      r * 0.06,
      x + r * 0.06,
      y + r * 0.08,
      r * 1.04
    );
    body.addColorStop(0, '#f5edff');
    body.addColorStop(0.2, '#cdbaff');
    body.addColorStop(0.46, '#8172f2');
    body.addColorStop(0.76, '#3f31ab');
    body.addColorStop(1, '#120c44');
    g.fillStyle = body;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();

    // banded cloud stripes + rim light, clipped to the sphere
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.clip();
    g.translate(x, y);
    g.rotate(p.tilt * 0.65);
    const bands = [
      [-0.58, 0.1, 'rgba(255, 255, 255, 0.15)'],
      [-0.24, 0.075, 'rgba(10, 8, 62, 0.22)'],
      [0.05, 0.15, 'rgba(124, 240, 255, 0.13)'],
      [0.37, 0.085, 'rgba(255, 152, 232, 0.14)'],
      [0.64, 0.13, 'rgba(8, 6, 50, 0.28)'],
    ];
    for (const [off, h, col] of bands) {
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(0, off * r, r * 1.08, h * r, 0, 0, TAU);
      g.fill();
    }
    const rim = g.createRadialGradient(-r * 0.5, -r * 0.55, r * 0.2, 0, 0, r);
    rim.addColorStop(0.58, 'rgba(255, 255, 255, 0)');
    rim.addColorStop(0.84, 'rgba(185, 236, 255, 0.12)');
    rim.addColorStop(1, 'rgba(155, 205, 255, 0.34)');
    g.fillStyle = rim;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
    g.restore();

    // front half of the rings
    g.save();
    g.translate(x, y);
    g.rotate(p.tilt);
    g.strokeStyle = ringGrad;
    g.lineWidth = Math.max(2, r * 0.15);
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI);
    g.stroke();
    g.globalAlpha = 0.55;
    g.lineWidth = Math.max(1.2, r * 0.045);
    g.beginPath();
    g.ellipse(0, 0, rx * 1.17, ry * 1.17, 0, 0, Math.PI);
    g.stroke();
    g.globalAlpha = 1;
    g.restore();

    // tiny moon
    const mA = reduced ? 0.9 : time * 0.16 + p.seed;
    const mx = x + Math.cos(mA) * r * 2.45;
    const my = y - r * 1.05 + Math.sin(mA * 1.3) * r * 0.22;
    const mg = g.createRadialGradient(mx, my, 0, mx, my, r * 0.32);
    mg.addColorStop(0, 'rgba(255, 240, 215, 0.35)');
    mg.addColorStop(1, 'rgba(255, 220, 180, 0)');
    g.fillStyle = mg;
    g.beginPath();
    g.arc(mx, my, r * 0.32, 0, TAU);
    g.fill();
    g.fillStyle = '#ffe1b8';
    g.beginPath();
    g.arc(mx, my, Math.max(2, r * 0.075), 0, TAU);
    g.fill();
  }

  function drawSmallPlanet(p) {
    const bob = reduced ? 0 : Math.sin(time * 0.5 + p.seed) * 4;
    const x = p.x + pointer.x * 11;
    const y = p.y + bob + pointer.y * 8;
    const r = p.r;
    const glow = g.createRadialGradient(x, y, r * 0.5, x, y, r * 3.2);
    glow.addColorStop(0, 'rgba(80, 220, 255, 0.18)');
    glow.addColorStop(1, 'rgba(60, 160, 255, 0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(x, y, r * 3.2, 0, TAU);
    g.fill();
    const body = g.createRadialGradient(
      x - r * 0.4,
      y - r * 0.4,
      r * 0.08,
      x,
      y,
      r * 1.03
    );
    body.addColorStop(0, '#e6ffff');
    body.addColorStop(0.35, '#7fe3ff');
    body.addColorStop(0.75, '#2a70bc');
    body.addColorStop(1, '#0a1c48');
    g.fillStyle = body;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(180, 245, 255, 0.35)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.ellipse(x, y, r * 1.65, r * 0.42, -0.32, 0, TAU);
    g.stroke();
  }

  function draw(dt) {
    time += dt;
    const ease = dt > 0 ? Math.min(1, dt * 4) : 1;
    pointer.x += (pointer.tx - pointer.x) * ease;
    pointer.y += (pointer.ty - pointer.y) * ease;

    g.clearRect(0, 0, W, H);

    // faint diagonal galactic band
    const band = g.createLinearGradient(0, H, W, 0);
    band.addColorStop(0, 'rgba(80, 60, 220, 0)');
    band.addColorStop(0.42, 'rgba(120, 96, 255, 0.07)');
    band.addColorStop(0.58, 'rgba(255, 130, 220, 0.05)');
    band.addColorStop(1, 'rgba(80, 160, 255, 0)');
    g.fillStyle = band;
    g.fillRect(0, 0, W, H);

    drawSmallPlanet(smallPlanet);
    drawRingedPlanet(bigPlanet);
    drawStars(dt);
    drawMeteors(dt);
  }

  function frame(now) {
    if (!running) return;
    const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0.016;
    last = now;
    draw(dt);
    raf = requestAnimationFrame(frame);
  }

  function setRunning(on) {
    if (reduced) {
      if (!on) {
        running = false;
        cancelAnimationFrame(raf);
      }
      return;
    }
    if (on && !running) {
      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    } else if (!on && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
  }

  landingEl.addEventListener('pointermove', (e) => {
    const rect = landingEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointer.tx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
    pointer.ty = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
  });
  landingEl.addEventListener('pointerleave', () => {
    pointer.tx = 0;
    pointer.ty = 0;
  });

  window.addEventListener('resize', resize);

  const observer = new MutationObserver(() => {
    const hidden = landingEl.classList.contains('hidden');
    if (hidden) {
      setRunning(false);
    } else {
      resize();
      setRunning(true);
    }
  });
  observer.observe(landingEl, { attributes: true, attributeFilter: ['class'] });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) setRunning(false);
    else if (!landingEl.classList.contains('hidden')) setRunning(true);
  });

  resize();
  if (!landingEl.classList.contains('hidden')) setRunning(true);
}

function hexToRgba(hex, alpha) {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(v, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha.toFixed(3)})`;
}
