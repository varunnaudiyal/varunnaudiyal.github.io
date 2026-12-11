/* Shared helpers for the homepage scenes. Each scene file pushes an object
   { id, label, alt, caption, still, create(env) } onto window.SCENES.
   create() returns { reset(), resize(W, H, dpr), step(dt), render() }.

   Layout switches the host sets on SceneKit:
     stripMode   'bottom' (strip under the scene), 'left' (vertical, along the left edge) or 'none'
     hideText    hide the corner labels (stage, masses, inclination)
     showLabels  draw callout labels on the objects
     font        font for canvas text; vTop = top of the vertical strip */
window.SCENES = window.SCENES || [];
window.SceneKit = (function () {
  const PIXEL_FONT = '16px "VT323", "Courier New", monospace';
  const SYSTEM_FONT = '500 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';

  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function rgb(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
  function mix(a, b, t) { return [0, 1, 2].map(function (i) { return Math.round(a[i] + (b[i] - a[i]) * t); }); }

  function makeStars(n) {
    return Array.from({ length: n }, function () {
      return { x: Math.random(), y: Math.random(), r: Math.random() * 1.1 + 0.25,
               b: Math.random() * 0.55 + 0.2, w: Math.random() * 1.4 + 0.3, ph: Math.random() * 6.28 };
    });
  }

  function drawStars(ctx, stars, W, H, t, reduced, color, skip) {
    ctx.fillStyle = rgb(color);
    for (const s of stars) {
      const x = s.x * W, y = s.y * (H - 6);
      if (skip && skip(x, y)) continue;
      ctx.globalAlpha = s.b * (reduced ? 1 : 0.7 + 0.3 * Math.sin(t * s.w + s.ph));
      ctx.beginPath(); ctx.arc(x, y, s.r, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function rawText(ctx, str, x, y, align, color, baseline) {
    ctx = api.textLayer || ctx;
    ctx.font = api.font;
    ctx.fillStyle = rgba(color, 0.9);
    ctx.textAlign = align || 'left';
    ctx.textBaseline = baseline || 'top';
    ctx.fillText(str, x, y);
    ctx.textAlign = 'left';
  }

  /* Corner labels (stage, masses, inclination) */
  function text(ctx, str, x, y, align, color, baseline) {
    if (api.hideText) return;
    rawText(ctx, str, x, y, align, color, baseline);
  }

  /* Data strip: o = { W, H, h, colors, color, sample(x in 0..1) -> value, bipolar, left, right } */
  function strip(ctx, o) {
    if (api.stripMode === 'none') return;
    if (api.stripMode === 'left') return vstrip(ctx, o);
    const y0 = o.H - o.h, pad = 14, c = o.colors;
    ctx.strokeStyle = rgba(c.text, 0.22);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, y0 + 0.5); ctx.lineTo(o.W, y0 + 0.5); ctx.stroke();
    rawText(ctx, o.left, pad, y0 + 9, 'left', c.text);
    if (o.right) rawText(ctx, o.right, o.W - pad, y0 + 9, 'right', c.text);

    const top = y0 + 30, bot = o.H - 10;
    const base = o.bipolar ? (top + bot) / 2 : bot;
    const amp = o.bipolar ? (bot - top) / 2 : bot - top;
    if (o.bipolar) {
      ctx.strokeStyle = rgba(c.text, 0.12);
      ctx.beginPath(); ctx.moveTo(pad, base + 0.5); ctx.lineTo(o.W - pad, base + 0.5); ctx.stroke();
    }
    const N = Math.max(40, Math.floor(o.W - 2 * pad));
    ctx.strokeStyle = rgb(o.color);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    let lastY = base;
    for (let i = 0; i <= N; i++) {
      const v = Math.max(-1, Math.min(1, o.sample(i / N) || 0));
      const x = pad + (o.W - 2 * pad) * i / N;
      lastY = base - v * amp;
      if (i === 0) ctx.moveTo(x, lastY); else ctx.lineTo(x, lastY);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.fillStyle = rgb(c.star);
    ctx.beginPath(); ctx.arc(o.W - pad, lastY, 2.4, 0, 6.2832); ctx.fill();
  }

  /* Vertical strip along the left edge: time runs downward, newest sample at the bottom */
  function vstrip(ctx, o) {
    ctx = api.textLayer || ctx;     // drawn above the band's shading so it stays visible
    const c = o.colors;
    const top = api.vTop, bot = Math.min(api.vBot, o.H - 10);
    const x0 = api.vX - 16, x1 = api.vX + 40;   // trace; labels sit just to its left
    const base = o.bipolar ? (x0 + x1) / 2 : x0;
    const amp = o.bipolar ? (x1 - x0) / 2 : x1 - x0;
    if (bot - top < 80) return;

    ctx.strokeStyle = rgba(c.text, 0.14);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(base + 0.5, top); ctx.lineTo(base + 0.5, bot); ctx.stroke();

    const N = Math.floor(bot - top);
    ctx.strokeStyle = rgb(o.color);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    let lastX = base;
    for (let i = 0; i <= N; i++) {
      const v = Math.max(-1, Math.min(1, o.sample(i / N) || 0));
      lastX = base + v * amp;
      const y = top + i;
      if (i === 0) ctx.moveTo(lastX, y); else ctx.lineTo(lastX, y);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.fillStyle = rgb(c.star);
    ctx.beginPath(); ctx.arc(lastX, bot, 2.4, 0, 6.2832); ctx.fill();

    // Rotated labels down the edge: name at the top, live value at the bottom
    const tl = ctx;
    tl.save();
    tl.translate(api.vX - 40, top);
    tl.rotate(Math.PI / 2);
    tl.font = api.font;
    tl.fillStyle = rgba(c.text, 0.9);
    tl.textBaseline = 'bottom';
    tl.textAlign = 'left';
    tl.fillText(o.left, 0, 0);
    if (o.right) { tl.textAlign = 'right'; tl.fillText(o.right, bot - top, 0); }
    tl.restore();
  }

  /* Callout labels. Scenes queue them during render; flushLabels() (called by the host after
     each frame) places them so they don't overlap each other, keep-out zones such as a black
     hole's shadow, the text column (minX) or the canvas edges. Each label remembers its last
     placement and keeps it while it still fits, so labels don't jump around. */
  const queue = [], zones = [], memo = {};
  function callout(x, y, label, dir, len) {
    if (api.showLabels) queue.push({ kind: 'callout', x: x, y: y, label: label, dir: dir, len: len || 22 });
  }
  /* A label written directly on an object, with no leader (e.g. inside a shadow) */
  function tag(x, y, label) {
    if (api.showLabels) queue.push({ kind: 'tag', x: x, y: y, label: label });
  }
  function keepOut(x, y, r) { if (api.showLabels) zones.push({ x: x, y: y, r: r }); }

  function rectHitsCircle(rc, z) {
    const nx = Math.max(rc[0], Math.min(z.x, rc[0] + rc[2])), ny = Math.max(rc[1], Math.min(z.y, rc[1] + rc[3]));
    return Math.hypot(nx - z.x, ny - z.y) < z.r;
  }
  function rectsHit(a, b) {
    return a[0] < b[0] + b[2] + 6 && b[0] < a[0] + a[2] + 6 && a[1] < b[1] + b[3] + 3 && b[1] < a[1] + a[3] + 3;
  }

  function flushLabels() {
    const c = api.textLayer;
    if (!c || !api.colors || !api.showLabels) { queue.length = 0; zones.length = 0; return; }
    const col = api.colors.text, Hh = 14, placed = [];
    c.font = api.font;
    c.lineWidth = 1;

    for (const q of queue) if (q.kind === 'tag') {
      const w = c.measureText(q.label).width;
      c.fillStyle = rgba(col, 0.75); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(q.label, q.x, q.y);
      placed.push([q.x - w / 2, q.y - Hh / 2, w, Hh]);
    }

    for (const q of queue) if (q.kind === 'callout') {
      const w = c.measureText(q.label).width;
      const m = memo[q.label];
      const dirs = [], lens = [];
      [m && m.dir, q.dir, 'ne', 'se', 'nw', 'sw'].forEach(function (d) { if (d && dirs.indexOf(d) < 0) dirs.push(d); });
      [m && m.len, q.len, 36, 54, 72].forEach(function (L) { if (L && lens.indexOf(L) < 0) lens.push(L); });
      let best = null;
      search:
      for (const d of dirs) for (const L of lens) {
        const dx = d.indexOf('e') >= 0 ? 1 : -1, dy = d.indexOf('s') >= 0 ? 1 : -1;
        const x1 = q.x + dx * L * 0.8, y1 = q.y + dy * L * 0.8, x2 = x1 + dx * 10;
        const rc = [dx > 0 ? x2 + 5 : x2 - 5 - w, y1 - Hh / 2, w, Hh];
        if (rc[0] < api.minX + 4 || rc[0] + rc[2] > api.W - 8 || rc[1] < 4 || rc[1] + rc[3] > api.H - 4) continue;
        if (placed.some(function (p) { return rectsHit(rc, p); })) continue;
        if (zones.some(function (z) { return rectHitsCircle(rc, z) || Math.hypot(x1 - z.x, y1 - z.y) < z.r; })) continue;
        best = { d: d, L: L, dx: dx, x1: x1, y1: y1, x2: x2, rc: rc };
        break search;
      }
      if (!best) continue;                       // no clean spot this frame: skip rather than clash
      memo[q.label] = { dir: best.d, len: best.L };
      placed.push(best.rc);
      c.strokeStyle = rgba(col, 0.6);
      c.beginPath(); c.arc(q.x, q.y, 2.5, 0, 6.2832); c.stroke();
      const ux = (best.x1 - q.x), uy = (best.y1 - q.y), ul = Math.hypot(ux, uy) || 1;
      c.beginPath(); c.moveTo(q.x + ux / ul * 2.5, q.y + uy / ul * 2.5); c.lineTo(best.x1, best.y1); c.lineTo(best.x2, best.y1); c.stroke();
      c.fillStyle = rgba(col, 0.95); c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(q.label, best.rc[0], best.y1);
    }
    c.textAlign = 'left';
    queue.length = 0; zones.length = 0;
  }

  function glow(ctx, x, y, r, color, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, a));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
  }

  /* Height reserved for the bottom strip */
  function stripH(H) { return api.stripMode === 'bottom' ? Math.max(64, Math.round(H * 0.2)) : 0; }

  /* Loop fade: darken toward the sky colour at the start and end of a loop */
  function loopFade(ctx, W, H, sky, t, T) {
    const f = Math.max(0, Math.min(1, t / 0.4, (T - t) / 0.6));
    if (f < 1) { ctx.fillStyle = rgba(sky, 1 - f); ctx.fillRect(0, 0, W, H); }
  }

  const api = { PIXEL_FONT: PIXEL_FONT, SYSTEM_FONT: SYSTEM_FONT, rgba: rgba, rgb: rgb, mix: mix,
                makeStars: makeStars, drawStars: drawStars, text: text, strip: strip, stripH: stripH,
                callout: callout, tag: tag, keepOut: keepOut, flushLabels: flushLabels, glow: glow, loopFade: loopFade,
                textLayer: null, colors: null, font: PIXEL_FONT, cx: 0.5, cyAbs: null, fitW: 0, W: 0, H: 0, minX: 0, vTop: 70, vBot: 400, vX: 60,
                stripMode: 'bottom', hideText: false, showLabels: false };
  return api;
})();
