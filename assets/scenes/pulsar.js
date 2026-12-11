/* Pulsar: tilted magnetic dipole sweeping its beams past the line of sight. */
(function () {
  const K = window.SceneKit;
  // Spin axis tilted TILT toward the viewer; magnetic axis ALPHA from the spin axis.
  const P = 4.2, ALPHA = 0.68, TILT = 0.78, BEAM_HALF = 0.2, SIG = 0.02;
  const cT = Math.cos(TILT), sT = Math.sin(TILT), cA = Math.cos(ALPHA), sA = Math.sin(ALPHA);
  const I_PEAK = Math.exp(-(1 - Math.cos(Math.PI / 2 - TILT - ALPHA)) / SIG);

  function tilt(v) { return [v[0], v[1] * cT - v[2] * sT, v[1] * sT + v[2] * cT]; }
  function neg(v) { return [-v[0], -v[1], -v[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function frame(phi) {
    const cp = Math.cos(phi), sp = Math.sin(phi);
    const m = [sA * cp, cA, sA * sp], p = [cA * cp, -sA, cA * sp];
    return { m: tilt(m), p: tilt(p), q: tilt(cross(m, p)) };
  }
  function flux(t) {
    const mz = cA * sT + sA * Math.sin(2 * Math.PI * t / P) * cT;
    return Math.min(1, Math.exp(-(1 - mz) / SIG) / I_PEAK);
  }

  window.SCENES.push({
    id: 'pulsar',
    label: 'Pulsar',
    alt: 'Animated pulsar: a neutron star with two radio beams sweeping around its spin axis, and the pulse train they produce.',
    caption: '<b>Fig. 1</b> A pulsar\'s magnetic axis is tilted from its spin axis, so its beams sweep past us once per rotation and we see a pulse. Shown 3000&times; slower than a 1.4&nbsp;ms millisecond pulsar.',
    still: P / 4 + 0.12,
    create: function (env) {
      const ctx = env.ctx, c = env.colors;
      const stars = K.makeStars(130);
      let W = 0, H = 0, t = 0;

      function beam(cx, cy, d, Lb, Rs, I) {
        const ex = d[0], ey = -d[1], h = Math.hypot(ex, ey);
        if (h < 0.02) return;
        const ux = ex / h, uy = ey / h, px = -uy, py = ux;
        const len = Lb * h, w = Lb * Math.tan(BEAM_HALF);
        const Ex = cx + ux * len, Ey = cy + uy * len;
        const front = d[2] > 0, a = front ? 0.5 + 0.35 * I : 0.22;
        const g = ctx.createLinearGradient(cx, cy, Ex, Ey);
        g.addColorStop(0, K.rgba(c.beam, a)); g.addColorStop(1, K.rgba(c.beam, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(cx + px * Rs * 0.3, cy + py * Rs * 0.3);
        ctx.lineTo(Ex + px * w, Ey + py * w);
        ctx.quadraticCurveTo(Ex + ux * w * 0.7, Ey + uy * w * 0.7, Ex - px * w, Ey - py * w);
        ctx.lineTo(cx - px * Rs * 0.3, cy - py * Rs * 0.3);
        ctx.closePath(); ctx.fill();
      }

      return {
        reset: function () { t = 0; },
        resize: function (w, h) { W = w; H = h; },
        step: function (dt) { t += dt; },
        render: function () {
          ctx.clearRect(0, 0, W, H);
          const stripH = K.stripH(H), skyH = H - stripH;
          const S = Math.min(K.fitW || W, skyH), cx = W * K.cx, cy = K.cyAbs != null ? K.cyAbs : skyH / 2 + 4;
          const Rs = S * 0.06, Lb = S * 0.46;
          const f = frame(2 * Math.PI * t / P), I = flux(t);

          K.drawStars(ctx, stars, W, skyH, t, env.reduced, c.star);

          const ra = tilt([0, 1, 0]);
          ctx.strokeStyle = K.rgba(c.text, 0.35); ctx.setLineDash([3, 5]);
          ctx.beginPath();
          ctx.moveTo(cx - ra[0] * Lb * 1.05, cy + ra[1] * Lb * 1.05);
          ctx.lineTo(cx + ra[0] * Lb * 1.05, cy - ra[1] * Lb * 1.05);
          ctx.stroke(); ctx.setLineDash([]);

          ctx.strokeStyle = K.rgba(c.beam, 0.16);
          for (const L of [2.8 * Rs, 4.6 * Rs]) {
            for (const n of [f.p, neg(f.p), f.q, neg(f.q)]) {
              ctx.beginPath();
              for (let k = 0; k <= 48; k++) {
                const th = Math.PI * k / 48, r = L * Math.sin(th) * Math.sin(th);
                const co = Math.cos(th), si = Math.sin(th);
                const x = cx + r * (co * f.m[0] + si * n[0]), y = cy - r * (co * f.m[1] + si * n[1]);
                if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
              }
              ctx.stroke();
            }
          }

          const beams = [f.m, neg(f.m)];
          for (const d of beams) if (d[2] <= 0) beam(cx, cy, d, Lb, Rs, I);
          K.glow(ctx, cx, cy, Rs * (3 + 7 * I), c.beam, 0.35 + 0.45 * I);
          const core = ctx.createRadialGradient(cx - Rs * 0.3, cy - Rs * 0.3, Rs * 0.1, cx, cy, Rs);
          core.addColorStop(0, '#ffffff'); core.addColorStop(0.6, K.rgb(c.star)); core.addColorStop(1, K.rgb(c.beam));
          ctx.fillStyle = core;
          ctx.beginPath(); ctx.arc(cx, cy, Rs, 0, 6.2832); ctx.fill();
          for (const d of beams) if (d[2] > 0) beam(cx, cy, d, Lb, Rs, I);

          if (K.showLabels) {
            K.keepOut(cx, cy, Rs * 1.6);
            K.callout(cx + Rs * 0.75, cy + Rs * 0.75, 'Neutron star', 'se');
            K.callout(cx + ra[0] * Lb * 0.98, cy - ra[1] * Lb * 0.98, 'Spin axis', 'ne');
            const fb = f.m[2] > 0 ? f.m : neg(f.m);
            const bx = cx + fb[0] * Lb * 0.72, by = cy - fb[1] * Lb * 0.72;
            if (Math.hypot(fb[0], fb[1]) > 0.35) K.callout(bx, by, 'Radio beam', by < cy ? 'ne' : 'se');
            const fx = cx + 4.6 * Rs * f.q[0], fy = cy - 4.6 * Rs * f.q[1];
            K.callout(fx, fy, 'Magnetic field line', fx < cx ? 'sw' : 'se');
          }
          K.strip(ctx, { W: W, H: H, h: stripH, colors: c, color: c.beam, left: 'OBSERVED FLUX', right: 'P = 1.40 ms',
                         sample: function (x) { return flux(t - 2.6 * P * (1 - x)); } });
        }
      };
    }
  });
})();
