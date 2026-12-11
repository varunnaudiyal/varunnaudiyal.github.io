/* Shared site script: theme toggle, footer year, and the homepage pulsar. */
(function () {
  const root = document.documentElement;
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

  /* ---------- Theme toggle ---------- */
  const SUN = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const MOON = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';

  function currentTheme() {
    return root.getAttribute('data-theme') || (darkQuery.matches ? 'dark' : 'light');
  }

  function paintToggle() {
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    const dark = currentTheme() === 'dark';
    btn.innerHTML = dark ? SUN : MOON;
    btn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    btn.title = btn.getAttribute('aria-label');
  }

  const toggle = document.getElementById('theme-toggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      const next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) { /* storage unavailable */ }
      paintToggle();
      window.dispatchEvent(new Event('themechange'));
    });
  }
  darkQuery.addEventListener('change', function () {
    paintToggle();
    window.dispatchEvent(new Event('themechange'));
  });
  paintToggle();

  /* ---------- Footer year ---------- */
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Hero scenes ---------- */
  initScenes();

  function initScenes() {
    const canvas = document.getElementById('scene');
    const scenes = window.SCENES || [];
    if (!canvas || !canvas.getContext || !scenes.length) return;
    const ctx = canvas.getContext('2d');
    const chips = document.getElementById('scene-chips');
    const caption = document.getElementById('scene-caption');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const env = { ctx: ctx, colors: {}, reduced: reduced, version: 0 };
    const band = canvas.dataset.mode === 'band';
    // Arcade look (pixel rendering, pixel font, scanlines): set data-arcade="on" or "off"
    // on the element that holds the canvas (the hero band or the screen).
    const holder = canvas.closest('[data-arcade]');
    const arcade = !holder || holder.dataset.arcade !== 'off';
    const K = window.SceneKit;
    K.font = arcade ? K.PIXEL_FONT : K.SYSTEM_FONT;
    K.colors = env.colors;
    if (band) { K.hideText = true; K.showLabels = true; }
    const hud = document.getElementById('scene-hud');
    const hctx = hud ? hud.getContext('2d') : null;
    window.SceneKit.textLayer = hctx;
    function paint() {
      if (hctx) hctx.clearRect(0, 0, W, H);
      active.render();
      window.SceneKit.flushLabels();
    }
    const instances = {};
    let W = 0, H = 0, dpr = 1, active = null, activeDef = null, visible = true, last = performance.now();

    function hexToRgb(hex) {
      const h = hex.replace('#', '');
      const n = parseInt(h.length === 3 ? h.split('').map(function (ch) { return ch + ch; }).join('') : h, 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    function readColors() {
      const s = getComputedStyle(root);
      const map = { sky: '#0e1226', beam: '#9fc3ff', star: '#eef3ff', text: '#aab3d4',
                    hot: '#fff3dc', warm: '#ffa24a', cool: '#c2421c' };
      Object.keys(map).forEach(function (k) {
        env.colors[k] = hexToRgb(s.getPropertyValue('--' + (k === 'sky' || k === 'beam' || k === 'star' ? k : (k === 'text' ? 'sky-text' : 'disk-' + k))).trim() || map[k]);
      });
      env.version++;
    }

    function still() {
      active.reset();
      for (let t = 0; t < activeDef.still; t += 1 / 60) active.step(1 / 60);
      paint();
    }

    function select(id) {
      const def = scenes.find(function (sc) { return sc.id === id; }) || scenes[0];
      activeDef = def;
      if (!instances[def.id]) instances[def.id] = def.create(env);
      active = instances[def.id];
      active.resize(W, H, dpr);
      active.reset();
      canvas.setAttribute('aria-label', def.alt);
      if (caption) caption.innerHTML = def.caption;
      if (chips) chips.querySelectorAll('button').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.scene === def.id));
      });
      try { localStorage.setItem('scene', def.id); } catch (e) { /* storage unavailable */ }
      if (reduced) still(); else paint();
    }

    function resize() {
      // Labels go on a full-resolution HUD layer so they stay readable.
      const hdpr = Math.min(window.devicePixelRatio || 1, 2);
      dpr = arcade ? 0.5 : hdpr;                 // arcade: draw at half resolution, scale up crisply
      W = canvas.clientWidth; H = canvas.clientHeight;
      K.W = W; K.H = H;
      if (band) {
        // Object sits right of the text on wide screens. The data strip runs down the
        // left edge when there is an empty gutter beside the text column, else it is hidden.
        const gutter = (W - Math.min(W, 760)) / 2;
        const box = canvas.getBoundingClientRect();
        const first = document.querySelector('.band-inner > :first-child');
        const lastEl = document.querySelector('.band-inner > :last-child');
        K.stripMode = gutter >= 110 ? 'left' : 'none';
        if (W > 680 && first) {
          // Centre the object in the free space right of the text, level with the text block
          const textRight = first.getBoundingClientRect().right - box.left;
          K.fitW = W - textRight;
          K.cx = (textRight + W) / 2 / W;
          K.minX = textRight + 8;
          K.cyAbs = lastEl ? ((first.getBoundingClientRect().top + lastEl.getBoundingClientRect().bottom) / 2 - box.top) : null;
        } else {
          K.fitW = 0; K.cx = 0.5; K.minX = 0; K.cyAbs = null;
        }
        // Vertical strip: centred in the left gutter, spanning the text block
        // (top of the eyebrow line to the bottom of the scene chips).
        K.vX = (gutter + 20) / 2;   // text starts 20px inside the column
        K.vTop = first ? first.getBoundingClientRect().top - box.top : 70;
        K.vBot = lastEl ? lastEl.getBoundingClientRect().bottom - box.top : H - 22;
      }
      canvas.width = Math.max(1, Math.round(W * dpr)); canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = !arcade;
      if (hud) {
        hud.width = Math.round(W * hdpr); hud.height = Math.round(H * hdpr);
        hctx.setTransform(hdpr, 0, 0, hdpr, 0, 0);
      }
      Object.keys(instances).forEach(function (k) { instances[k].resize(W, H, dpr); });
      if (active) { if (reduced) still(); else paint(); }
    }

    if (chips) {
      chips.innerHTML = scenes.map(function (sc) {
        return '<button type="button" class="chip" data-scene="' + sc.id + '" aria-pressed="false">' + sc.label + '</button>';
      }).join('');
      chips.addEventListener('click', function (e) {
        const b = e.target.closest('button[data-scene]');
        if (b) select(b.dataset.scene);
      });
    }

    readColors();
    window.addEventListener('themechange', function () { readColors(); if (reduced && active) still(); });

    let saved = null;
    try { saved = localStorage.getItem('scene'); } catch (e) { /* storage unavailable */ }
    W = canvas.clientWidth; H = canvas.clientHeight;
    resize();
    select(saved || scenes[0].id);

    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize', resize);
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; }).observe(canvas);
    }

    if (!reduced) {
      (function loop(now) {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (visible && !document.hidden) { active.step(dt); paint(); }
        requestAnimationFrame(loop);
      })(last);
    }
  }
})();
