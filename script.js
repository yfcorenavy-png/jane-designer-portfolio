/* ═══════════════════════════════════════════════
   WorldQuant Foundry — script.js
═══════════════════════════════════════════════ */

// ── UTILITY: DPR-aware canvas resize ──────────
function dprResize(canvas, ctx, cssW, cssH) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width  = cssW * dpr;
  canvas.height = cssH * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return dpr;
}

// ── NAV STATE ─────────────────────────────────
(function() {
  const navHero = document.getElementById('nav-hero');
  const navPill = document.getElementById('nav-pill');
  const hero    = document.getElementById('hero');

  function update() {
    const heroBottom = hero.getBoundingClientRect().bottom;
    if (heroBottom < 80) {
      navHero.classList.add('hidden');
      navPill.classList.add('visible');
    } else {
      navHero.classList.remove('hidden');
      navPill.classList.remove('visible');
    }
  }
  window.addEventListener('scroll', update, { passive: true });
  update();
})();

// ── HERO CANVAS: FLOW + MOUSE REPULSION + SPIRAL
(function() {
  const canvas = document.getElementById('hero-canvas');
  const ctx    = canvas.getContext('2d');
  let W, H, rotation = 0;

  // ── Mouse tracking ────────────────────────────
  const mouse = { x: -9999, y: -9999, active: false };
  const REPEL_RADIUS = 120;   // px — scatter range
  const REPEL_FORCE  = 5.5;   // push strength

  window.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
    mouse.active = true;
  });
  window.addEventListener('mouseleave', () => { mouse.active = false; });

  // ── Flow particles (fine dots) ────────────────
  const FLOW = [];
  const FLOW_COUNT = 700;

  function mkParticle() {
    const baseAngle = (Math.random() - 0.5) * 0.8 + 0.1;
    const speed     = Math.random() * 0.35 + 0.08;
    // Size biased toward very small — matches reference fine-dot aesthetic
    const sizeSeed  = Math.random();
    const size      = sizeSeed < 0.7
      ? Math.random() * 0.8 + 0.3          // 70% tiny:  0.3–1.1 px
      : Math.random() * 1.4 + 1.0;         // 30% medium: 1.0–2.4 px
    return {
      x:    Math.random() * (W || window.innerWidth),
      y:    Math.random() * (H || window.innerHeight),
      vx:   Math.cos(baseAngle) * speed,
      vy:   Math.sin(baseAngle) * speed,
      dvx:  0,
      dvy:  0,
      size,
      // Low base alpha — subtle grey, matches reference
      alpha: Math.random() * 0.22 + 0.06,
    };
  }

  function buildFlow() {
    FLOW.length = 0;
    for (let i = 0; i < FLOW_COUNT; i++) FLOW.push(mkParticle());
  }

  function updateFlow() {
    for (const p of FLOW) {
      if (mouse.active) {
        const dx   = p.x - mouse.x;
        const dy   = p.y - mouse.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < REPEL_RADIUS && dist > 0.1) {
          const force = (1 - dist / REPEL_RADIUS) * REPEL_FORCE;
          p.dvx += (dx / dist) * force;
          p.dvy += (dy / dist) * force;
        }
      }
      // Damp displacement — spring back to flow path
      p.dvx *= 0.86;
      p.dvy *= 0.86;
      p.x   += p.vx + p.dvx;
      p.y   += p.vy + p.dvy;
      if (p.x > W + 20)  p.x = -20;
      if (p.x < -20)     p.x = W + 20;
      if (p.y > H + 20)  p.y = -20;
      if (p.y < -20)     p.y = H + 20;
    }
  }

  function drawFlow() {
    for (const p of FLOW) {
      // When repelled, slightly brighten — but stay subtle
      const dispSpeed  = Math.sqrt(p.dvx * p.dvx + p.dvy * p.dvy);
      const brightBoost = Math.min(dispSpeed * 0.06, 0.25);
      const a  = Math.min(p.alpha + brightBoost, 0.55);
      const sz = p.size * (1 + Math.min(dispSpeed * 0.04, 0.5));

      ctx.beginPath();
      ctx.arc(p.x, p.y, sz, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(190,190,190,${a})`;
      ctx.fill();
    }
  }

  // ── Spiral dots (foreground) ──────────────────
  const DOTS = [];
  const ARMS = 3, PER_ARM = 260;

  function buildDots() {
    DOTS.length = 0;
    for (let a = 0; a < ARMS; a++) {
      for (let i = 0; i < PER_ARM; i++) {
        const t      = i / PER_ARM;
        const angle  = (a / ARMS) * Math.PI * 2 + t * Math.PI * 6;
        const radius = t * 0.45;
        DOTS.push({
          x: Math.cos(angle) * radius,
          y: Math.sin(angle) * radius * 0.4,
          z: (1 - t) * 0.3 + Math.sin(angle * 0.5) * 0.1,
          size:  (1 - t) * 3.5 + 0.6,
          alpha: (1 - t) * 0.9 + 0.08,
        });
      }
    }
    for (let i = 0; i < 140; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r     = 0.35 + Math.random() * 0.2;
      DOTS.push({
        x: Math.cos(angle) * r,
        y: Math.sin(angle) * r * 0.5 + (Math.random() - 0.5) * 0.2,
        z: Math.random() * 0.1,
        size:  Math.random() * 1.8 + 0.4,
        alpha: Math.random() * 0.25 + 0.05,
      });
    }
  }

  function project(x, y, z, rotY) {
    const cosR = Math.cos(rotY), sinR = Math.sin(rotY);
    const rx   = x * cosR - z * sinR;
    const rz   = x * sinR + z * cosR;
    const sc   = 1.2 / (rz + 1.5);
    const cx   = W * 0.58, cy = H * 0.47;
    const r    = Math.min(W, H) * 0.42;
    return { sx: cx + rx * r * sc, sy: cy + y * r * sc * 0.85, sz: rz, scale: sc };
  }

  function drawSpiral(t) {
    rotation += 0.0018;
    const projected = DOTS.map(d => ({ ...d, ...project(d.x, d.y, d.z, rotation) }))
                          .sort((a, b) => a.sz - b.sz);
    for (const d of projected) {
      if (d.sx < -10 || d.sx > W + 10 || d.sy < -10 || d.sy > H + 10) continue;
      const pulse = Math.sin(t * 0.0008 + d.x * 5 + d.y * 3) * 0.12 + 0.88;
      const s     = Math.max(d.size * d.scale * 1.6 * pulse, 0.5);
      ctx.beginPath();
      ctx.arc(d.sx, d.sy, s, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(190,190,190,${d.alpha * pulse})`;
      ctx.fill();
    }
  }

  // ── Main loop ─────────────────────────────────
  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    updateFlow();
    drawFlow();
    drawSpiral(t);
    requestAnimationFrame(draw);
  }

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    dprResize(canvas, ctx, W, H);
    buildFlow();
    buildDots();
  }

  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(draw);
})();

// ── PILLAR CANVAS ANIMATIONS (DPR + Animated) ─
document.querySelectorAll('.pillar__canvas').forEach(canvas => {
  const pattern = canvas.dataset.pattern;
  const ctx     = canvas.getContext('2d');
  let W, H, raf;

  function resize() {
    W = canvas.offsetWidth;
    H = canvas.offsetHeight;
    dprResize(canvas, ctx, W, H);
  }

  function draw(ts) {
    const t = ts * 0.001; // seconds
    ctx.clearRect(0, 0, W, H);

    if (pattern === 'dots') {
      // ── Rippling dot grid ──────────────────────
      const cols = 24, rows = 20;
      const gx = W / (cols - 1), gy = H / (rows - 1);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x  = c * gx;
          const y  = r * gy;
          const cx_ = c / (cols - 1) - 0.5;
          const cy_ = r / (rows - 1) - 0.5;
          const dist = Math.sqrt(cx_ * cx_ + cy_ * cy_);
          const ripple = Math.sin(dist * 10 - t * 2.2) * 0.18 + 0.82;
          const alpha = Math.max(0, (1 - dist * 1.7) * ripple * 0.9 + 0.07);
          const size  = Math.max((1 - dist * 1.5) * 3.8 * ripple + 0.6, 0.5);
          ctx.beginPath();
          ctx.arc(x, y, size, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255,255,255,${alpha})`;
          ctx.fill();
        }
      }

    } else if (pattern === 'wave') {
      // ── Flowing wave rows ───────────────────────
      const WAVES = 7, cols = 36;
      for (let wv = 0; wv < WAVES; wv++) {
        const baseY = (wv / (WAVES - 1)) * H;
        const amp   = H * 0.07;
        const phase = wv * 0.9;
        for (let c = 0; c < cols; c++) {
          const u    = c / (cols - 1);
          const x    = u * W;
          const wave = Math.sin(u * Math.PI * 4 + phase - t * 1.4) * amp;
          const y    = baseY + wave;
          if (y < -4 || y > H + 4) continue;
          const edgeFade = Math.sin(u * Math.PI) * 0.8 + 0.2;
          const wvFade   = Math.sin((wv / (WAVES - 1)) * Math.PI) * 0.75 + 0.12;
          const a    = edgeFade * wvFade * 0.75;
          ctx.beginPath();
          ctx.arc(x, y, 2.4 * edgeFade, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(0,40,50,${a})`;
          ctx.fill();
        }
      }

    } else if (pattern === 'radial') {
      // ── Rotating radial burst ───────────────────
      const cx   = W * 0.5, cy = H * 0.5;
      const LINES = 30;
      const MAX_R = Math.min(W, H) * 0.46;
      const rot   = t * 0.35;

      // Center target rings
      for (let ring = 0; ring < 3; ring++) {
        const r = ring * 6 + 3;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(0,0,0,${0.7 - ring * 0.2})`;
        ctx.lineWidth = ring === 0 ? 2 : 1;
        ctx.stroke();
      }

      for (let i = 0; i < LINES; i++) {
        const angle = (i / LINES) * Math.PI * 2 + rot;
        const DOTS  = 22;
        for (let d = 0; d < DOTS; d++) {
          const tf = d / (DOTS - 1);
          const r  = (tf * 0.88 + 0.05) * MAX_R;
          const x  = cx + Math.cos(angle) * r;
          const y  = cy + Math.sin(angle) * r;
          const pulse = Math.sin(tf * Math.PI * 3 - t * 2.5 + i * 0.35) * 0.2 + 0.8;
          const a  = (1 - tf * 0.55) * pulse * 0.7;
          const s  = Math.max((1 - tf * 0.4) * 3.2 * pulse, 0.5);
          ctx.beginPath();
          ctx.arc(x, y, s, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(0,0,0,${a})`;
          ctx.fill();
        }
      }

    } else if (pattern === 'pill') {
      // ── Pulsing concentric oval rings ───────────
      const cx    = W * 0.5, cy = H * 0.5;
      const RINGS = 6;
      for (let ring = 0; ring < RINGS; ring++) {
        const tf    = ring / (RINGS - 1);
        const scale = 0.22 + tf * 0.72;
        const rx    = W * scale * 0.44;
        const ry    = H * scale * 0.38;
        const pulse = Math.sin(t * 1.6 - ring * 0.7) * 0.08 + 0.92;
        const a     = (1 - tf * 0.55) * 0.45 * pulse;
        const DOTS  = Math.floor(70 + tf * 80);
        for (let i = 0; i < DOTS; i++) {
          const angle = (i / DOTS) * Math.PI * 2;
          const x = cx + Math.cos(angle) * rx * pulse;
          const y = cy + Math.sin(angle) * ry * pulse;
          ctx.beginPath();
          ctx.arc(x, y, 1.8, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(0,0,0,${a})`;
          ctx.fill();
        }
      }
      // Center dash lines (like the reference)
      const lineH = H * 0.28;
      for (let i = 0; i < 4; i++) {
        const y = cy - lineH / 2 + (i / 3) * lineH;
        const w = 22 - i * 2;
        ctx.fillStyle = `rgba(0,0,0,0.3)`;
        ctx.fillRect(cx - w / 2, y - 1, w, 2);
      }
    }

    raf = requestAnimationFrame(draw);
  }

  new ResizeObserver(() => {
    cancelAnimationFrame(raf);
    resize();
    raf = requestAnimationFrame(draw);
  }).observe(canvas);

  resize();
  raf = requestAnimationFrame(draw);
});

// (noise canvas section removed with those pages)

// ── INVESTORS PARTICLE CLOUD (DPR-aware) ──────
(function() {
  const canvas = document.getElementById('investors-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let W, H;
  const DOTS = [];

  function buildDots() {
    DOTS.length = 0;
    const N = 320;
    for (let i = 0; i < N; i++) {
      const t  = i / N;
      const arms  = 2;
      const arm   = i % arms;
      const angle = (arm / arms) * Math.PI * 2 + t * Math.PI * 10;
      const r     = t * 0.46;
      DOTS.push({
        angle, r,
        ox: (Math.random() - 0.5) * 28 * (1 - t),
        oy: (Math.random() - 0.5) * 28 * (1 - t),
        size:  (1 - t) * 3.5 + 0.5,
        alpha: (1 - t) * 0.55 + 0.04
      });
    }
  }

  function resize() {
    W = canvas.offsetWidth;
    H = canvas.offsetHeight;
    dprResize(canvas, ctx, W, H);
    buildDots();
  }

  let rot = 0;
  function draw() {
    ctx.clearRect(0, 0, W, H);
    rot += 0.003;
    const cx = W * 0.44, cy = H * 0.5;
    const sc = Math.min(W, H) * 0.46;
    for (const d of DOTS) {
      const a = d.angle + rot;
      const x = cx + Math.cos(a) * d.r * sc + d.ox;
      const y = cy + Math.sin(a) * d.r * sc * 0.45 + d.oy;
      ctx.beginPath();
      ctx.arc(x, y, d.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(170,170,170,${d.alpha})`;
      ctx.fill();
    }
    requestAnimationFrame(draw);
  }

  new ResizeObserver(resize).observe(canvas.parentElement);
  resize();
  requestAnimationFrame(draw);
})();

// ── PARTNERS 3D TERRAIN (perspective projection) ─
(function() {
  const canvas = document.getElementById('partners-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let W, H, t = 0;

  function resize() {
    W = canvas.offsetWidth;
    H = canvas.offsetHeight;
    dprResize(canvas, ctx, W, H);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    t += 0.005;

    const COLS = 95, ROWS = 58;

    // ── Camera & projection ──────────────────────
    const camY   = -H * 0.22;
    const fov    = H * 0.72;        // softer perspective → dots stay small near camera
    const scrX   = W * 0.68;
    const scrY   = H * 0.58;

    // ── Terrain world extents ────────────────────
    const gridW  = W * 0.66;
    const gridD  = H * 1.1;

    const pts = [];

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const u = c / (COLS - 1);
        const v = r / (ROWS - 1);

        const x3 = (u - 0.46) * gridW;
        const z3 = (0.05 + v * 0.95) * gridD;

        // ── Terrain height ────────────────────────
        const hill = 200 * Math.exp(
          -Math.pow(u - 0.50, 2) * 4.2
          -Math.pow(v - 0.40, 2) * 5.8
        );
        const ridge = 80 * Math.exp(
          -Math.pow(u - 0.74, 2) * 6.5
          -Math.pow(v - 0.18, 2) * 8.5
        );
        const waves =
          Math.sin(u * Math.PI * 7.0 + t * 0.8) * 16 +
          Math.sin(v * Math.PI * 4.8 - u * Math.PI * 2.5 + t * 0.55) * 20 +
          Math.sin((u * 2.0 + v) * Math.PI * 7.5 + t * 1.2) * 8;

        const y3 = hill + ridge + waves;

        // ── Perspective projection ────────────────
        if (z3 <= 0) continue;
        const sc  = fov / z3;
        const sx  = scrX + x3 * sc;
        const sy  = scrY - (y3 - Math.abs(camY)) * sc;

        if (sx < -40 || sx > W + 40 || sy < -40 || sy > H + 40) continue;

        // ── Dot appearance: fine & small ──────────
        const nearness   = v;
        const peakBright = (hill + ridge) / 240;
        // Hard cap size at 1.6px — keep everything fine
        const size  = Math.min(Math.max(sc * 0.9, 0.3), 1.6);
        const alpha = Math.min(0.06 + nearness * 0.38 + peakBright * 0.28, 0.72);

        pts.push({ sx, sy, sz: z3, size, alpha });
      }
    }

    pts.sort((a, b) => b.sz - a.sz);

    for (const p of pts) {
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, p.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(205,205,205,${p.alpha})`;
      ctx.fill();
    }

    requestAnimationFrame(draw);
  }

  new ResizeObserver(resize).observe(canvas.parentElement);
  resize();
  requestAnimationFrame(draw);
})();

// (cta-canvas and sectors removed with those pages)

// ── SCROLL REVEAL ─────────────────────────────
(function() {
  const EASE = 'cubic-bezier(0.16,1,0.3,1)';

  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.style.opacity   = '1';
        e.target.style.transform = 'translateY(0)';
        io.unobserve(e.target); // fire once only
      }
    });
  }, { threshold: 0.12 });

  function hide(el, delay) {
    el.style.opacity    = '0';
    el.style.transform  = 'translateY(28px)';
    el.style.transition = `opacity 0.75s ${delay}s ${EASE}, transform 0.75s ${delay}s ${EASE}`;
  }

  // ── Section content groups: stagger direct children ──
  [
    '.investors__left',
    '.partners__content',
    '.ethos__header-left',
    '.ethos__header-right',
  ].forEach(sel => {
    const container = document.querySelector(sel);
    if (!container) return;
    Array.from(container.children).forEach((child, i) => {
      hide(child, i * 0.11);
      io.observe(child);
    });
  });

  // ── Investor cards: stagger in sequence ──
  document.querySelectorAll('.investor-card').forEach((el, i) => {
    hide(el, i * 0.13);
    io.observe(el);
  });

  // ── Pillars: stagger left→right ──
  document.querySelectorAll('.pillar').forEach((el, i) => {
    hide(el, i * 0.1);
    io.observe(el);
  });

  // ── Pillar titles + footer text within each pillar ──
  document.querySelectorAll('.pillar__title, .pillar__num, .pillar__text').forEach(el => {
    hide(el, 0.15);
    io.observe(el);
  });

  // ── Partners section children ──
  document.querySelectorAll('.partners__heading, .partners__rule, .partners__body').forEach((el, i) => {
    hide(el, i * 0.1);
    io.observe(el);
  });
})();

// ── BUTTON HOVER: DOT + TEXT FLIP ────────────
(function () {
  document.querySelectorAll('.bracket-btn').forEach(btn => {
    const text = btn.textContent.trim();
    const face =
      '<span class="btn-face">' +
        '<span class="btn-dot"></span>' +
        '<span class="btn-word">' + text + '</span>' +
      '</span>';
    btn.innerHTML =
      '<span class="btn-clip">' +
        '<span class="btn-faces">' +
          face + face +
        '</span>' +
      '</span>';
  });
})();

// (sector keyboard removed with sectors page)
