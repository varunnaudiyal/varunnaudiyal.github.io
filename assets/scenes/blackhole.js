/* Black hole: Keplerian accretion disk with point-lens bending of the far side
   and Doppler boosting of the approaching side. Units of M = GM/c^2. */
(function () {
  const K = window.SceneKit;
  const R_ISCO = 6, R_OUT = 19, R_SH = Math.sqrt(27), R_E = 6.3;
  const INC = 77 * Math.PI / 180, cI = Math.cos(INC), sI = Math.sin(INC);
  const OMEGA_ISCO = 2 * Math.PI / 3.2, KW = OMEGA_ISCO * Math.pow(R_ISCO, 1.5);
  const BINS = 7;

  window.SCENES.push({
    id: 'blackhole',
    label: 'Black hole',
    alt: 'Animated black hole: a dark shadow ringed by light, with a glowing accretion disk whose far side is bent over and under the shadow by gravity.',
    caption: '<b>Fig. 1</b> A Schwarzschild black hole seen at 77&deg; from its spin axis. Light from the far side of the disk bends over and under the shadow, and the approaching side (left) is Doppler-boosted. The disk ends at the ISCO, 6&nbsp;GM/c&sup2;. Illustrative: lensing uses a point-mass approximation.',
    still: 0.1,
    create: function (env) {
      const ctx = env.ctx, c = env.colors, reduced = env.reduced;
      const N = reduced ? 3200 : 2400;
      const stars = K.makeStars(120);
      const back = document.createElement('canvas'), front = document.createElement('canvas');
      const bctx = back.getContext('2d'), fctx = front.getContext('2d');
      let W = 0, H = 0, unit = 1, t = 0, dtLast = 0, version = -1, bins = [];

      const parts = Array.from({ length: N }, function () {
        const r = R_ISCO + (R_OUT - R_ISCO) * Math.pow(Math.random(), 1.7);
        const x = (r - R_ISCO) / (R_OUT - R_ISCO);
        return { r: r, th: Math.random() * 6.2832, w: KW * Math.pow(r, -1.5),
                 lum: Math.pow(R_ISCO / r, 1.6) * (0.55 + 0.45 * Math.random()),
                 bin: Math.min(BINS - 1, Math.floor(x * BINS)) };
      }).sort(function (a, b) { return a.bin - b.bin; });

      function refreshBins() {
        bins = [];
        for (let i = 0; i < BINS; i++) {
          const f = i / (BINS - 1);
          bins.push(K.rgb(f < 0.4 ? K.mix(c.hot, c.warm, f / 0.4) : K.mix(c.warm, c.cool, (f - 0.4) / 0.6)));
        }
        version = env.version;
      }

      function fade(cx2, a) {
        cx2.globalCompositeOperation = 'destination-out';
        cx2.fillStyle = 'rgba(0,0,0,' + a + ')';
        cx2.fillRect(0, 0, W, H);
        cx2.globalCompositeOperation = 'lighter';
      }

      return {
        reset: function () { t = 0; bctx.clearRect(0, 0, W, H); fctx.clearRect(0, 0, W, H); },
        resize: function (w, h, dpr) {
          W = w; H = h;
          [back, front].forEach(function (cv) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); });
          [bctx, fctx].forEach(function (cc) { cc.setTransform(dpr, 0, 0, dpr, 0, 0); });
          unit = Math.min(K.fitW || W, H) / (2 * R_OUT + (K.fitW ? 6 : 1));
        },
        step: function (dt) {
          t += dt; dtLast = dt;
          for (const p of parts) p.th += p.w * dt;
        },
        render: function () {
          if (version !== env.version) refreshBins();
          const cx = W * K.cx, cy = K.cyAbs != null ? K.cyAbs : H / 2 - unit * 1.2;
          const trails = !reduced;
          if (trails) { fade(bctx, 0.22); fade(fctx, 0.22); }
          else {
            bctx.clearRect(0, 0, W, H); fctx.clearRect(0, 0, W, H);
            bctx.globalCompositeOperation = fctx.globalCompositeOperation = 'lighter';
          }

          let bin = -1;
          for (const p of parts) {
            if (p.bin !== bin) { bin = p.bin; bctx.fillStyle = fctx.fillStyle = bins[bin]; }
            const ct = Math.cos(p.th), st = Math.sin(p.th);
            const X = p.r * ct, Y = p.r * st;
            const los = -ct * sI * Math.sqrt(1 / p.r);
            const boost = Math.min(3.2, Math.pow(1 + 1.3 * los, 3));
            const a = Math.min(1, p.lum * boost * (trails ? 0.22 : 0.6));
            const sx = X, sy = -Y * cI;
            if (Y < 0) {
              fctx.globalAlpha = a;
              fctx.fillRect(cx + sx * unit, cy + sy * unit, 1.3, 1.3);
            } else {
              // Point-lens images with a depth-dependent Einstein radius, θ_E² ≈ 4M·D_ls,
              // so bending fades to zero at the midline and the disk stays continuous.
              const dls = Y * sI;
              const b = Math.hypot(sx, sy) || 1e-3, q = Math.sqrt(b * b + 16 * dls);
              const b1 = (b + q) / 2, b2 = (q - b) / 2;
              bctx.globalAlpha = Math.min(1, a * 1.5);
              bctx.fillRect(cx + sx / b * b1 * unit, cy + sy / b * b1 * unit, 1.3, 1.3);
              if (b2 > R_SH * 1.01) {
                bctx.globalAlpha = a * 0.55 * Math.min(1, (b2 - R_SH) / 0.6);
                bctx.fillRect(cx - sx / b * b2 * unit, cy - sy / b * b2 * unit, 1.3, 1.3);
              }
            }
          }
          bctx.globalAlpha = fctx.globalAlpha = 1;

          ctx.clearRect(0, 0, W, H);
          K.drawStars(ctx, stars, W, H, t, reduced, c.star, function (x, y) {
            return Math.hypot(x - cx, y - cy) < R_E * unit * 1.4;
          });
          K.glow(ctx, cx, cy, R_OUT * unit * 0.9, c.warm, 0.13);
          ctx.drawImage(back, 0, 0, W, H);
          ctx.fillStyle = K.rgb(c.sky);
          ctx.beginPath(); ctx.arc(cx, cy, R_SH * unit, 0, 6.2832); ctx.fill();
          const ring = ctx.createLinearGradient(cx - R_SH * unit, cy, cx + R_SH * unit, cy);
          ring.addColorStop(0, K.rgba(c.hot, 0.95)); ring.addColorStop(1, K.rgba(c.warm, 0.4));
          ctx.strokeStyle = ring; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.arc(cx, cy, R_SH * unit * 1.03, 0, 6.2832); ctx.stroke();
          ctx.lineWidth = 1;
          ctx.drawImage(front, 0, 0, W, H);

          if (K.showLabels) {
            K.keepOut(cx, cy, R_SH * unit * 1.25);
            K.tag(cx, cy - R_SH * unit * 0.3, 'Shadow');
            K.callout(cx - R_SH * unit * 0.45, cy - R_SH * unit * 1.2, 'Lensed far side of the disk', 'nw', 30);
            K.callout(cx + R_SH * unit * 0.74, cy - R_SH * unit * 0.72, 'Photon ring', 'ne', 30);
            K.callout(cx - R_OUT * unit * 0.72, cy + unit * 0.4, 'Approaching side, brighter', 'sw', 36);
            K.callout(cx + R_OUT * unit * 0.72, cy + unit * 0.4, 'Receding side, dimmer', 'se', 36);
          }
          K.text(ctx, 'i = 77°', 14, H - 12, 'left', c.text, 'bottom');
          K.text(ctx, 'r_ISCO = 6 GM/c²', W - 14, H - 12, 'right', c.text, 'bottom');
        }
      };
    }
  });
})();
