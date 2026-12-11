/* Neutron star – black hole merger. Particles move in the Paczyński–Wiita potential
   Φ = -M / (r - 2M), which reproduces the Schwarzschild ISCO at 6M. Units of M_BH (G = c = 1).
   The loop alternates a low-mass hole (tidal disruption outside the ISCO) and a heavier
   hole (the star plunges whole). */
(function () {
  const K = window.SceneKit;
  const R0 = 22, TAU0 = 8.5, TC = 8.5, TS = 245, CI = 0.42, R_SH = Math.sqrt(27), R_ISCO = 6;
  const DT = 1 / 240;
  const CASES = [
    { kind: 'disrupt', mass: 5, nsR: 2.0, rEnd: 12, T: 13.5 },
    { kind: 'plunge', mass: 12, nsR: 1.1, rEnd: 6, T: 10.5 }
  ];
  function omegaPW(r) { return Math.sqrt(r) / ((r - 2) * r); }

  CASES.forEach(function (cs) {
    const n = Math.ceil(cs.T / DT) + 2;
    cs.R = new Float32Array(n); cs.PH = new Float32Array(n); cs.HS = new Float32Array(n);
    cs.tEnd = TC - TAU0 * Math.pow(cs.rEnd / R0, 4);
    const wRD = 2 * omegaPW(R_ISCO) * TS * 1.6;
    let phi = 0, phiEnd = 0;
    for (let k = 0; k < n; k++) {
      const t = k * DT;
      let r, h;
      if (t < cs.tEnd) {
        r = R0 * Math.pow((TC - t) / TAU0, 0.25);
        phi += omegaPW(r) * TS * DT;
        h = (R_ISCO / r) * Math.cos(2 * phi);
        phiEnd = phi;
      } else if (cs.kind === 'disrupt') {
        r = cs.rEnd;
        phi += omegaPW(r) * TS * DT;
        h = (R_ISCO / r) * Math.exp(-(t - cs.tEnd) / 0.3) * Math.cos(2 * phi);   // signal shuts off early
      } else {
        const d = t - cs.tEnd;
        r = R_ISCO - 3.5 * Math.pow(Math.min(1, d / 0.22), 2);
        phi += omegaPW(Math.max(r, 4)) * TS * DT;
        h = d < 0.22 ? 1.1 * Math.cos(2 * phi)
                     : 1.1 * Math.exp(-(d - 0.22) / 0.07) * Math.cos(2 * phi + wRD * (d - 0.22));
      }
      cs.R[k] = r; cs.PH[k] = phi; cs.HS[k] = h;
    }
  });
  function at(arr, t) { if (t < 0) return 0; return arr[Math.min(arr.length - 1, Math.floor(t / DT))]; }
  function fGW(r, mass) {
    const GM = mass * 1.32712e20, rm = r * mass * 1476.6;
    return Math.sqrt(GM / (rm * rm * rm)) / Math.PI;
  }

  window.SCENES.push({
    id: 'nsbh',
    label: 'NS–BH',
    alt: 'Animated neutron star and black hole merger: in one loop the star is torn into a stream that wraps into a disk; in the next it plunges whole into a heavier black hole. A gravitational-wave strain trace runs underneath.',
    caption: '<b>Fig. 1</b> A neutron star spiralling into a black hole. If the tidal radius lies outside the ISCO, the star is torn into a stream that wraps into a disk and the gravitational-wave signal shuts off early. If not, it plunges whole and the hole rings down. The loop alternates both outcomes. Particles orbit in a Paczyński&ndash;Wiita potential, which reproduces the ISCO at 6&nbsp;GM/c&sup2;; no self-gravity or hydrodynamics.',
    still: CASES[0].tEnd + 1.8,
    create: function (env) {
      const ctx = env.ctx, c = env.colors;
      const stars = K.makeStars(110);
      const NP = 520;
      let W = 0, H = 0, t = 0, ci = 0, cs = CASES[0], parts = [], released = false;

      function newCloud() {
        parts = Array.from({ length: NP }, function () {
          const rr = Math.sqrt(Math.random()), an = Math.random() * 6.2832;
          return { ox: rr * Math.cos(an), oy: rr * Math.sin(an), x: 0, y: 0, vx: 0, vy: 0, age: 0, dead: false };
        });
        released = false;
      }
      function reset() { t = 0; ci = 0; cs = CASES[0]; newCloud(); }

      function stretchFor(r) {
        return cs.kind === 'disrupt' ? 1 + 1.2 * Math.pow(cs.rEnd / r, 3) : 1 + 0.15 * Math.pow(R_ISCO / r, 3);
      }
      function cloudPos(p, r, ph) {
        const s = stretchFor(r), ur = [Math.cos(ph), Math.sin(ph)], ut = [-ur[1], ur[0]];
        const a = p.ox * cs.nsR * s, b = p.oy * cs.nsR / Math.sqrt(s);
        return [r * ur[0] + a * ur[0] + b * ut[0], r * ur[1] + a * ur[1] + b * ut[1]];
      }

      function release() {
        const om = omegaPW(cs.rEnd) * 0.985;
        const r = at(cs.R, t), ph = at(cs.PH, t);
        for (const p of parts) {
          const q = cloudPos(p, r, ph);
          p.x = q[0]; p.y = q[1]; p.vx = -om * q[1]; p.vy = om * q[0];
        }
        released = true;
      }

      function integrate(dtM) {
        const n = Math.ceil(dtM / 0.5), h = dtM / n;
        for (const p of parts) {
          if (p.dead) continue;
          for (let k = 0; k < n; k++) {
            const r = Math.hypot(p.x, p.y);
            if (r < 2.8) { p.dead = true; break; }
            const g = 1 / ((r - 2) * (r - 2) * r);
            p.vx -= g * p.x * h; p.vy -= g * p.y * h;
            const vr = (p.vx * p.x + p.vy * p.y) / r;              // mild radial damping stands in for
            p.vx -= 0.006 * vr * p.x / r; p.vy -= 0.006 * vr * p.y / r; // dissipation that circularises the stream
            p.x += p.vx * h; p.y += p.vy * h;
          }
        }
      }

      reset();
      return {
        reset: reset,
        resize: function (w, h) { W = w; H = h; },
        step: function (dt) {
          t += dt;
          if (t >= cs.T) { ci = 1 - ci; cs = CASES[ci]; t = 0; newCloud(); }
          if (cs.kind === 'disrupt' && !released && t >= cs.tEnd) release();
          if (released) {
            integrate(dt * TS);
            for (const p of parts) p.age += dt;
          }
        },
        render: function () {
          ctx.clearRect(0, 0, W, H);
          const stripH = K.stripH(H), skyH = H - stripH;
          const S = Math.min(K.fitW || W, skyH), cx = W * K.cx, cy = K.cyAbs != null ? K.cyAbs : skyH / 2 + 8;
          const u = S / (R0 * 2 * 1.12);
          const r = at(cs.R, t), ph = at(cs.PH, t);
          const plungeD = cs.kind === 'plunge' ? t - cs.tEnd : -1;

          K.drawStars(ctx, stars, W, skyH, t, env.reduced, c.star);

          // ISCO guide
          ctx.strokeStyle = K.rgba(c.text, 0.28); ctx.setLineDash([2, 4]);
          ctx.beginPath(); ctx.ellipse(cx, cy, R_ISCO * u, R_ISCO * u * CI, 0, 0, 6.2832); ctx.stroke();
          ctx.setLineDash([]);
          K.text(ctx, 'ISCO', cx + R_ISCO * u + 4, cy - 5, 'left', c.text);

          // Particle positions in the orbital plane
          const pts = [];
          let nsAlpha = 1;
          if (released) {
            for (const p of parts) if (!p.dead) pts.push([p.x, p.y, Math.min(1, p.age / 2)]);
          } else {
            if (plungeD > 0) nsAlpha = Math.max(0, Math.min(1, (r - 2.6) / 2));
            if (nsAlpha > 0) for (const p of parts) { const q = cloudPos(p, r, ph); pts.push([q[0], q[1], 0]); }
          }

          const drawPts = function (far) {
            ctx.globalCompositeOperation = 'lighter';
            for (const q of pts) {
              if ((q[1] < 0) !== far) continue;
              ctx.fillStyle = K.rgb(K.mix(c.beam, c.warm, q[2]));
              ctx.globalAlpha = 0.75 * nsAlpha;
              ctx.fillRect(cx + q[0] * u, cy + q[1] * CI * u, 1.6, 1.6);
            }
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
          };

          if (!released && nsAlpha > 0) {
            const nx = cx + Math.cos(ph) * r * u, ny = cy + Math.sin(ph) * r * CI * u;
            if (Math.sin(ph) < 0) K.glow(ctx, nx, ny, cs.nsR * u * 3, c.beam, 0.3 * nsAlpha);
          }
          drawPts(true);

          ctx.fillStyle = K.rgb(c.sky);
          ctx.beginPath(); ctx.arc(cx, cy, R_SH * u * 0.62, 0, 6.2832); ctx.fill();
          let ringA = 0.7;
          if (plungeD > 0.22) ringA += 0.8 * Math.exp(-(plungeD - 0.22) / 0.2);
          ctx.strokeStyle = K.rgba(c.hot, Math.min(1, ringA));
          ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.arc(cx, cy, R_SH * u * 0.64, 0, 6.2832); ctx.stroke();
          ctx.lineWidth = 1;
          if (plungeD > 0.22) K.glow(ctx, cx, cy, R_SH * u * 1.6, c.warm, 0.4 * Math.exp(-(plungeD - 0.22) / 0.3));

          if (!released && nsAlpha > 0) {
            const nx = cx + Math.cos(ph) * r * u, ny = cy + Math.sin(ph) * r * CI * u;
            if (Math.sin(ph) >= 0) K.glow(ctx, nx, ny, cs.nsR * u * 3, c.beam, 0.3 * nsAlpha);
          }
          drawPts(false);

          if (K.showLabels) {
            const rb = R_SH * u * 0.62;
            K.keepOut(cx, cy, rb * 1.15);
            K.callout(cx + rb * 0.72, cy - rb * 0.72, 'Black hole, ' + cs.mass + ' M☉', 'ne');
            K.callout(cx - R_ISCO * u, cy + 1, 'ISCO, 6 GM/c²', 'sw');
            const nx = cx + Math.cos(ph) * r * u, ny = cy + Math.sin(ph) * r * CI * u;
            if (!released && nsAlpha > 0.3) {
              K.callout(nx, ny, plungeD > 0 ? 'Plunging whole' : 'Neutron star', nx > cx ? 'ne' : 'nw');
            } else if (released) {
              const live = parts.filter(function (p) { return !p.dead; });
              if (t < cs.tEnd + 2.8 && live.length) {
                const p = live[live.length - 1];
                K.callout(cx + p.x * u, cy + p.y * CI * u, 'Tidal stream', p.x > 0 ? 'se' : 'sw');
              } else if (live.length) {
                K.callout(cx + 8.5 * u, cy + 8.5 * CI * u, 'Disk forming', 'se');
              }
            }
          }

          let stage;
          if (t < cs.tEnd) stage = 'INSPIRAL';
          else if (cs.kind === 'disrupt') stage = t < cs.tEnd + 1.2 ? 'DISRUPTION · r_t > r_ISCO' : 'STREAM WRAPS INTO A DISK';
          else stage = plungeD < 0.3 ? 'PLUNGE · r_t < r_ISCO' : 'RINGDOWN, NO DISK';
          K.text(ctx, stage, 14, 12, 'left', c.text);
          K.text(ctx, 'M_BH = ' + cs.mass + ' M☉', W - 14, 12, 'right', c.text);

          const right = t < cs.tEnd ? 'f_GW ≈ ' + Math.round(fGW(r, cs.mass)) + ' Hz'
                      : cs.kind === 'disrupt' ? 'SIGNAL SHUTS OFF' : 'RINGDOWN';
          K.strip(ctx, { W: W, H: H, h: stripH, colors: c, color: c.beam, bipolar: true, left: 'STRAIN h₊', right: right,
                         sample: function (x) { return at(cs.HS, t - 3 * (1 - x)); } });

          K.loopFade(ctx, W, H, c.sky, t, cs.T);
        }
      };
    }
  });
})();
