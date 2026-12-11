/* Binary neutron star merger, GW170817-like (2 x 1.4 Msun, R = 12 km).
   Inspiral follows the quadrupole chirp a ∝ (t_c - t)^(1/4); orbital frequency from Kepler.
   Display units: neutron-star radius R = 1. */
(function () {
  const K = window.SceneKit;
  const A0 = 9, AC = 2.25, TAU0 = 9, TC = 9, T_LOOP = 15.5, CI = 0.45, SI = Math.sqrt(1 - CI * CI);
  const W0 = 2 * Math.PI / 2.4;                       // display orbital frequency at a = A0
  const TM = TC - TAU0 * Math.pow(AC / A0, 4);        // contact / merger time
  const T_COLL = TM + 1.9;                            // remnant collapses to a black hole
  const GM_TOT = 2.8 * 1.32712e20, R_KM = 12;
  const DT = 1 / 240, NT = Math.ceil(T_LOOP / DT) + 2;
  const SEP = new Float32Array(NT), PH = new Float32Array(NT), HS = new Float32Array(NT);

  (function buildTables() {
    const wRem = W0 * Math.pow(A0 / AC, 1.5) * 1.1;
    let phi = 0;
    for (let k = 0; k < NT; k++) {
      const t = k * DT;
      if (t < TM) {
        const a = A0 * Math.pow((TC - t) / TAU0, 0.25);
        phi += W0 * Math.pow(A0 / a, 1.5) * DT;
        SEP[k] = a; PH[k] = phi; HS[k] = (AC / a) * Math.cos(2 * phi);   // h ∝ 1/a
      } else {
        phi += wRem * DT;
        const d = t - TM;
        let h = 0.6 * Math.exp(-d / 0.5) * Math.cos(2 * phi);           // post-merger f2 oscillation
        if (t > T_COLL) { const e = t - T_COLL; h += 0.3 * Math.exp(-e / 0.07) * Math.sin(2 * Math.PI * 14 * e); }
        SEP[k] = AC; PH[k] = phi; HS[k] = h;
      }
    }
  })();
  function at(arr, t) { if (t < 0) return 0; return arr[Math.min(NT - 1, Math.floor(t / DT))]; }
  function fGW(a) { const r = a * R_KM * 1e3; return Math.sqrt(GM_TOT / (r * r * r)) / Math.PI; }

  window.SCENES.push({
    id: 'bns',
    label: 'BNS merger',
    alt: 'Animated binary neutron star merger: two neutron stars spiral together, merge into a remnant that collapses to a black hole, and launch a kilonova, while a gravitational-wave strain trace chirps underneath.',
    caption: '<b>Fig. 1</b> A GW170817-like merger of two 1.4&nbsp;M&#9737; neutron stars. Gravitational waves carry energy away, so the orbit shrinks and the strain chirps up in frequency (f<sub>GW</sub> from Kepler\'s law for 12&nbsp;km stars). The remnant survives briefly, then collapses to a black hole while the ejecta power a kilonova: blue near the poles, red near the equator. Newtonian orbits, no hydrodynamics.',
    still: TM - 0.35,
    create: function (env) {
      const ctx = env.ctx, c = env.colors;
      const stars = K.makeStars(120);
      let W = 0, H = 0, t = 0, ejecta = [], disk = [], spawned = false;

      function reset() {
        t = 0; ejecta = []; spawned = false;
        disk = Array.from({ length: 420 }, function () {
          const r = 1.6 + 3.2 * Math.pow(Math.random(), 1.3);
          return { r: r, th: Math.random() * 6.2832, w: (2 * Math.PI / 0.9) * Math.pow(1.3 / r, 1.5) };
        });
      }

      function spawnEjecta() {
        const phm = at(PH, TM);
        for (let i = 0; i < 200; i++) {
          const arm = Math.random() < 0.5 ? 0 : Math.PI;
          const r0 = 1.1 + Math.random() * 0.5;
          ejecta.push({ r: r0, th: phm + arm + (Math.random() - 0.5) * 0.7,
                        vr: 0.8 + Math.random() * 2.2, L: r0 * (4.5 + Math.random() * 2), age: 0 });
        }
        spawned = true;
      }

      // Project an ellipsoid (three semi-axes in orbital-plane coordinates, z = spin axis)
      // onto the screen and shade it with limb darkening.
      function drawBody(x, y, axes, u, halo) {
        let cxx = 0, cxy = 0, cyy = 0;
        for (const ax of axes) {
          const v = ax[0], L = ax[1] * u;
          const sx = v[0] * L, sy = (v[1] * CI - v[2] * SI) * L;
          cxx += sx * sx; cxy += sx * sy; cyy += sy * sy;
        }
        const tr = cxx + cyy, dt2 = Math.sqrt(Math.max(0, tr * tr / 4 - (cxx * cyy - cxy * cxy)));
        const rx = Math.sqrt(tr / 2 + dt2), ry = Math.sqrt(Math.max(1e-6, tr / 2 - dt2));
        const ang = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
        K.glow(ctx, x, y, rx * halo, c.beam, 0.28);
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        const g = ctx.createRadialGradient(-rx * 0.28, -ry * 0.32, Math.min(rx, ry) * 0.05, 0, 0, rx);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.35, K.rgb(c.star));
        g.addColorStop(0.75, K.rgb(c.beam));
        g.addColorStop(1, K.rgb(K.mix(c.beam, c.sky, 0.45)));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 6.2832); ctx.fill();
        ctx.restore();
      }

      reset();
      return {
        reset: reset,
        resize: function (w, h) { W = w; H = h; },
        step: function (dt) {
          t += dt;
          if (t >= T_LOOP) reset();
          if (!spawned && t >= TM) spawnEjecta();
          // The spinning bar sheds matter from its two tips into trailing spiral arms
          if (t > TM && t < T_COLL && ejecta.length < 1400) {
            const el = 0.9 * Math.exp(-(t - TM) / 0.7) + 0.15, tip = 1.35 * (1 + el), ph = at(PH, t);
            const n = Math.max(1, Math.round(dt * 220));
            for (let i = 0; i < n; i++) {
              const arm = i % 2 ? Math.PI : 0;
              ejecta.push({ r: tip, th: ph + arm + (Math.random() - 0.5) * 0.25,
                            vr: 1.0 + Math.random() * 1.6, L: tip * (3.2 + Math.random() * 1.5), age: 0 });
            }
          }
          for (const p of ejecta) { p.r += p.vr * dt; p.th += p.L / (p.r * p.r) * dt; p.age += dt; }
          if (t > TM) for (const p of disk) p.th += p.w * dt;
        },
        render: function () {
          ctx.clearRect(0, 0, W, H);
          const stripH = K.stripH(H), skyH = H - stripH;
          const S = Math.min(K.fitW || W, skyH), cx = W * K.cx, cy = K.cyAbs != null ? K.cyAbs : skyH / 2 + 8;
          const u = S / (A0 * 1.3);
          const a = at(SEP, t), ph = at(PH, t);

          K.drawStars(ctx, stars, W, skyH, t, env.reduced, c.star);

          // Kilonova (behind everything else in the system)
          if (t > TM + 0.4) {
            const d = t - TM - 0.4;
            const rad = Math.min(S * 0.47, u * (1.5 + 2.2 * d));
            const fr = Math.exp(-d / 4) * Math.min(1, d / 0.6), fb = Math.exp(-d / 1.4) * Math.min(1, d / 0.4);
            ctx.globalCompositeOperation = 'lighter';
            ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.55);
            const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
            gr.addColorStop(0, K.rgba(c.cool, 0.05)); gr.addColorStop(0.7, K.rgba(c.cool, 0.3 * fr)); gr.addColorStop(1, K.rgba(c.cool, 0));
            ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, rad, 0, 6.2832); ctx.fill();
            ctx.restore();
            K.glow(ctx, cx, cy - rad * 0.45, rad * 0.6, c.beam, 0.3 * fb);
            K.glow(ctx, cx, cy + rad * 0.45, rad * 0.6, c.beam, 0.3 * fb);
            ctx.globalCompositeOperation = 'source-over';
          }

          const diskA = t > TM ? Math.min(1, (t - TM) / 0.8) : 0;
          const barEl = 0.9 * Math.exp(-(t - TM) / 0.7) + 0.15;
          const shrink = t > T_COLL ? Math.max(0, 1 - (t - T_COLL) / 0.25) : 1;
          const barR = 1.35 * (1 + barEl) * shrink;

          // Bound material around the remnant (later the black hole's disk), far half first
          const drawDisk = function (wantFar) {
            if (!diskA) return;
            ctx.globalCompositeOperation = 'lighter';
            for (const p of disk) {
              const y = Math.sin(p.th);
              if ((y < 0) !== wantFar) continue;
              if (t < T_COLL && p.r < barR * 0.95) continue;
              const f = (p.r - 1.6) / 3.2;
              ctx.fillStyle = K.rgb(K.mix(c.hot, c.warm, Math.min(1, f * 1.5)));
              ctx.globalAlpha = diskA * (t < T_COLL ? 0.45 : 0.7) * Math.pow(1.6 / p.r, 1.1);
              ctx.fillRect(cx + Math.cos(p.th) * p.r * u, cy + y * p.r * CI * u, 1.4, 1.4);
            }
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
          };

          if (t < TM) {
            ctx.strokeStyle = K.rgba(c.text, 0.16); ctx.setLineDash([2, 5]);
            ctx.beginPath(); ctx.ellipse(cx, cy, a / 2 * u, a / 2 * u * CI, 0, 0, 6.2832); ctx.stroke();
            ctx.setLineDash([]);
            // Tidally stretched stars: prolate along the line joining them
            const e = Math.min(0.9, 0.9 * Math.pow(AC * 1.4 / a, 3));
            const R = 0.8, lng = R * (1 + e), sh = R / Math.sqrt(1 + e);
            const ur = [Math.cos(ph), Math.sin(ph), 0], ut = [-Math.sin(ph), Math.cos(ph), 0];
            const axes = [[ur, lng], [ut, sh], [[0, 0, 1], sh]];
            const x1 = Math.cos(ph) * a / 2 * u, y1 = Math.sin(ph) * a / 2 * CI * u;
            const sA = { x: cx + x1, y: cy + y1, far: Math.sin(ph) < 0 }, sB = { x: cx - x1, y: cy - y1, far: Math.sin(ph) >= 0 };
            const order = sA.far ? [sA, sB] : [sB, sA];
            order.forEach(function (st) { drawBody(st.x, st.y, axes, u, 2.2); });
            if (K.showLabels) K.callout(order[1].x + u * 0.6, order[1].y + u * 0.6, 'Neutron star, 1.4 M☉', 'se');
          } else {
            drawDisk(true);
            if (t < T_COLL + 0.25 && barR > 0.05) {
              // Hypermassive remnant: a spinning triaxial bar, flattened along the spin axis
              const ur = [Math.cos(ph), Math.sin(ph), 0], ut = [-Math.sin(ph), Math.cos(ph), 0];
              const axes = [[ur, barR], [ut, 1.35 / (1 + barEl * 0.5) * shrink], [[0, 0, 1], 1.05 * shrink]];
              drawBody(cx, cy, axes, u, 2.4);
            }
            if (t > T_COLL) {
              const fin = Math.min(1, (t - T_COLL) / 0.6);
              const rbh = u * 0.8 * Math.min(1, (t - T_COLL) / 0.25);
              ctx.fillStyle = K.rgb(c.sky);
              ctx.beginPath(); ctx.arc(cx, cy, rbh, 0, 6.2832); ctx.fill();
              ctx.strokeStyle = K.rgba(c.hot, 0.8 * fin);
              ctx.beginPath(); ctx.arc(cx, cy, rbh * 1.05, 0, 6.2832); ctx.stroke();
            }
            drawDisk(false);
          }

          // Ejected neutron-rich matter: tidal arms, cooling from blue to amber
          if (ejecta.length) {
            ctx.globalCompositeOperation = 'lighter';
            for (const p of ejecta) {
              const al = 0.9 * Math.exp(-p.age / 3);
              if (al < 0.02) continue;
              ctx.fillStyle = K.rgb(K.mix(c.beam, c.warm, Math.min(1, p.age / 1.5)));
              ctx.globalAlpha = al;
              ctx.fillRect(cx + Math.cos(p.th) * p.r * u, cy + Math.sin(p.th) * p.r * CI * u, 1.5, 1.5);
            }
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
          }

          if (K.showLabels) {
            if (t >= TM) K.keepOut(cx, cy, u * (t < T_COLL ? 2.6 : 1.2));
            if (t >= TM + 0.3 && t < T_COLL) K.callout(cx + u * 1.6, cy + u * 0.7, 'Hypermassive remnant', 'se');
            if (t >= T_COLL + 0.4) K.callout(cx + u * 0.7, cy + u * 0.6, 'Black hole + disk', 'se');
            const e0 = ejecta[0];
            if (e0 && e0.age > 0.3 && e0.age < 2.6) {
              K.callout(cx + Math.cos(e0.th) * e0.r * u, cy + Math.sin(e0.th) * e0.r * CI * u, 'Tidal ejecta',
                        Math.cos(e0.th) > 0 ? 'ne' : 'nw');
            }
            if (t > TM + 1.4) {
              const d = t - TM - 0.4, rad = Math.min(S * 0.47, u * (1.5 + 2.2 * d));
              if (Math.exp(-d / 4) > 0.3) K.callout(cx - rad * 0.92, cy + rad * 0.12, 'Kilonova, red: equatorial ejecta', 'sw');
              if (Math.exp(-d / 1.4) > 0.25) K.callout(cx + rad * 0.18, cy - rad * 0.72, 'Kilonova, blue: polar ejecta', 'ne');
            }
          }

          // Flashes at merger and collapse
          if (t >= TM && t < TM + 0.9) K.glow(ctx, cx, cy, u * (2 + 10 * (t - TM)), c.star, 0.9 * Math.exp(-(t - TM) / 0.18));
          if (t >= T_COLL && t < T_COLL + 0.6) K.glow(ctx, cx, cy, u * (1.5 + 5 * (t - T_COLL)), c.hot, 0.7 * Math.exp(-(t - T_COLL) / 0.15));

          const stage = t < TM - 0.05 ? 'INSPIRAL' : t < TM + 0.35 ? 'MERGER' : t < T_COLL ? 'HYPERMASSIVE REMNANT'
                      : t < T_COLL + 0.7 ? 'COLLAPSE TO A BLACK HOLE' : 'KILONOVA';
          K.text(ctx, stage, 14, 12, 'left', c.text);
          K.text(ctx, '1.4 + 1.4 M☉', W - 14, 12, 'right', c.text);

          const right = t < TM ? 'f_GW ≈ ' + Math.round(fGW(a)) + ' Hz' : t < T_COLL ? 'POST-MERGER f₂' : t < T_COLL + 0.5 ? 'RINGDOWN' : '';
          K.strip(ctx, { W: W, H: H, h: stripH, colors: c, color: c.beam, bipolar: true, left: 'STRAIN h₊', right: right,
                         sample: function (x) { return at(HS, t - 3.2 * (1 - x)); } });

          K.loopFade(ctx, W, H, c.sky, t, T_LOOP);
        }
      };
    }
  });
})();
