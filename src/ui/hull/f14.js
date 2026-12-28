// Grumman F-14 Tomcat, the whole aircraft as a line drawing. x = forward, y = up, z = right wing, in metres.
// Shape taken off NASA's three-view drawing EG-0030-01 (length 19.1 m, span 19.5 m, wings 20 to 68 degrees).
(() => {
  'use strict';
  const { PI, TAU, mix, clamp, M4, Mesh } = Geo;

  // smooth curve through a table [[x, value], ...] without overshoot
  const curve = t => {
    t = t.slice().sort((a, b) => a[0] - b[0]); const n = t.length, d = [], m = [];
    for (let k = 0; k < n - 1; k++) d.push((t[k + 1][1] - t[k][1]) / (t[k + 1][0] - t[k][0]));
    for (let k = 0; k < n; k++) m.push(k === 0 ? d[0] : k === n - 1 ? d[n - 2] : d[k - 1] * d[k] <= 0 ? 0 : 2 * d[k - 1] * d[k] / (d[k - 1] + d[k]));
    return x => { if (x <= t[0][0]) return t[0][1]; if (x >= t[n - 1][0]) return t[n - 1][1]; let k = 0; while (x > t[k + 1][0]) k++; const h = t[k + 1][0] - t[k][0], s = (x - t[k][0]) / h, q = s * s, c = q * s; return t[k][1] * (2 * c - 3 * q + 1) + m[k] * h * (c - 2 * q + s) + t[k + 1][1] * (3 * q - 2 * c) + m[k + 1] * h * (c - q); };
  };
  const line = t => { t = t.slice().sort((a, b) => a[0] - b[0]); return x => { if (x <= t[0][0]) return t[0][1]; for (let k = 1; k < t.length; k++) if (x <= t[k][0]) return mix(t[k - 1][1], t[k][1], (x - t[k - 1][0]) / (t[k][0] - t[k - 1][0])); return t[t.length - 1][1]; }; };
  const pw = (c, n) => Math.sign(c) * Math.pow(Math.abs(c), 2 / n), span = (a, b, n) => Array.from({ length: n + 1 }, (_, k) => mix(a, b, k / n));

  // skin over a net of points; every cell may go to another mesh or carry another id, which draws a line between them
  const skin = (P, put, round) => {
    const nu = P.length, nv = P[0].length, N = P.map((r, i) => r.map((_, j) => {
      let a = P[Math.max(0, i - 1)][j], b = P[Math.min(nu - 1, i + 1)][j], c = P[i][round ? (j - 1 + nv - 1) % (nv - 1) : Math.max(0, j - 1)], d = P[i][round ? (j + 1) % (nv - 1) : Math.min(nv - 1, j + 1)];
      const U = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], V = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], l = Math.hypot(...n); return l > 1e-9 ? n.map(v => v / l) : [0, 1, 0];
    }));
    for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) {
      const [m, id] = put(i, j) || []; if (!m) continue; const b = m.n;
      for (const [q, r] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) m.vert(P[q][r], N[q][r], id); m.i.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  };

  const naca = (c, t) => 5 * t * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c * c * c - 0.1036 * c * c * c * c);
  const CH = [0, 0.004, 0.015, 0.04, 0.08, 0.13, 0.2, 0.3, 0.45, 0.6, 0.69, 0.73, 0.85, 1];
  // flat surface: stations along the span, each with front edge, back edge, thickness; up = direction the thickness points to
  const foil = (st, up, put) => {
    const P = st.map(({ a, b, t }) => { const c = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1e-4, at = (f, s) => { const h = naca(f, t / c) * c * s; return a.map((v, k) => mix(v, b[k], f) + up[k] * h); }; return [...CH.slice().reverse().map(f => at(f, 1)), ...CH.slice(1).map(f => at(f, -1))]; });
    const nc = CH.length - 1; skin(P, (i, j) => { const k = j < nc ? nc - 1 - j : j - nc; return put((CH[k] + CH[k + 1]) / 2, i, j < nc); });
  };

  // --- tables off the drawing ---
  const top = curve([[-7.4, 0.52], [-5.3, 0.73], [-4, 0.83], [-2.2, 0.94], [-1.1, 0.98], [-0.63, 1.02], [0.04, 1.13], [0.7, 1.26], [1.37, 1.39], [2.03, 1.53], [2.7, 1.64], [3.36, 1.73], [4.02, 1.81], [4.69, 1.83], [5.35, 1.76], [6.01, 1.56], [6.62, 1.26], [6.76, 1.21], [7.34, 1.08], [8.01, 0.88], [8.67, 0.65], [9.33, 0.34], [9.6, 0.2]]);
  const bot = curve([[9.6, 0.2], [9.33, 0.02], [8.67, -0.16], [8.01, -0.26], [7.34, -0.31], [6.68, -0.35], [6, -0.39], [2, -0.40], [1, -0.36], [-2, -0.22], [-5, -0.10], [-7.4, 0.08]]);
  const wUp = curve([[9.6, 0], [9.45, 0.12], [9.26, 0.21], [8.9, 0.34], [8.23, 0.48], [7.55, 0.58], [6.86, 0.65], [5.5, 0.73], [4.1, 0.78], [3, 0.78], [1, 0.74], [0.34, 0.68], [-0.69, 0.55], [-1.7, 0.40], [-2.4, 0.27], [-7.4, 0.21]]);
  const wLo = curve([[9.6, 0], [9.45, 0.12], [9.26, 0.21], [8.9, 0.34], [8.23, 0.48], [7.55, 0.58], [6.86, 0.65], [5.5, 0.73], [4.1, 0.78], [2, 0.80], [-5, 0.85], [-7.4, 0.8]]);
  const mid = curve([[9.6, 0.2], [9.3, 0.18], [8.67, 0.24], [8, 0.30], [7.34, 0.36], [6.7, 0.42], [5.5, 0.50], [2, 0.56], [-1, 0.55], [-7.4, 0.25]]);
  const boxy = curve([[9.6, 2], [7.5, 2.1], [6, 2.7], [2, 3], [-7.4, 3.5]]);
  const sill = line([[6.74, 1.21], [6.36, 0.99], [2.35, 1.10], [2.06, 1.52]]);
  const edge = line([[3.53, 1.80], [2.57, 1.81], [-0.99, 3.22], [-1.35, 3.24], [-1.95, 3.15], [-3.36, 2.16], [-5.1, 2.20], [-7, 2.06], [-7.85, 1.92]]);
  const deckT = curve([[3.53, 0.74], [2.6, 0.81], [1, 0.87], [-1, 0.89], [-3, 0.81], [-5, 0.66], [-6.4, 0.50], [-7.85, 0.22]]), deckE = curve([[3.53, 0.64], [2, 0.63], [-1, 0.60], [-3.4, 0.52], [-5.5, 0.34], [-7.85, 0.05]]), deckB = curve([[3.53, 0.54], [2, 0.46], [-1, 0.38], [-3.4, 0.28], [-5.5, 0.12], [-7.85, -0.08]]);
  const deckY = (x, z) => { const E = edge(x), q = Math.min(1, Math.abs(z) / E); return deckE(x) + (deckT(x) - deckE(x)) * Math.pow(1 - Math.pow(q, 3.4), 1 / 3.4); };

  const PIVOT = [-1.7, 2.6], NOZ = { x: -7.82, y: -0.165, z: 1.48, r: 0.63 };

  Hulls.f14 = () => {
    const parts = [], add = (m, o = {}) => { parts.push(Object.assign({ m, fill: 0.16, weight: 1, heat: 0, gloss: 0, turn: null }, o)); return m; };
    const both = f => [1, -1].forEach(f);

    // fuselage: one skin from the nose to the narrow spine; the part above the sill between windscreen and hump is the canopy
    const body = new Mesh(), radome = new Mesh(), glass = new Mesh(), frame = new Mesh();
    const xs = [...new Set([9.6, 9.57, 9.5, 9.4, 9.25, ...span(9.1, 7.6, 8), 7.47, 7.2, 7.0, 6.85, 6.74, 6.66, 6.58, 6.48, 6.36, 6.2, 6.0, 5.8, 5.62, 5.52, ...span(5.4, 4.4, 5), 4.33, 4.17, ...span(4.0, 2.5, 7), 2.35, 2.25, 2.16, 2.06, ...span(1.9, -7.4, 34)])], NT = 9, NB = 20;
    const ring = x => {
      const w = wUp(x), v = wLo(x), m = mid(x), h = Math.max(1e-3, top(x) - m), l = Math.max(1e-3, m - bot(x)), n = boxy(x), s = x > 2.05 && x < 6.75 ? clamp((sill(x) - m) / h, 0.02, 0.9995) : 0.7, ts = Math.acos(s), half = [];
      for (let k = 0; k <= NT; k++) half.push(ts * k / NT); for (let k = 1; k <= NB; k++) half.push(k <= 6 ? mix(ts, PI / 2, k / 6) : mix(PI / 2, PI, (k - 6) / (NB - 6)));
      const at = (a, z) => a <= PI / 2 + 1e-9 ? [x, m + h * Math.cos(a), z * w * Math.sin(a)] : [x, m + l * pw(Math.cos(a), n), z * v * pw(Math.sin(a), n)]; return [...half.map(a => at(a, 1)), ...half.slice(0, -1).reverse().map(a => at(a, -1))];
    };
    const NH = NT + NB; skin(xs.map(ring), (i, j) => {
      const x = (xs[i] + xs[i + 1]) / 2, k = j < NH ? j : 2 * NH - 1 - j; if (x > 7.47) return [radome, 0.62];
      if (k < NT && x > 2.06 && x < 6.74) { if ((x < 5.62 && x > 5.52) || (x < 4.33 && x > 4.17) || x < 2.16 || k === NT - 1) return [frame, 0.3]; return [glass, x > 5.6 ? 0.1 : x > 4.3 ? 0.4 : 0.7]; }
      return [body, 0.05];
    }, true);
    add(body, { fill: 0.17 }); add(radome, { fill: 0.21 }); add(glass, { fill: 0.045, gloss: 1, weight: 0.8 }); add(frame, { fill: 0.20, weight: 0.9 });
    // camera pod under the chin, the probe at the tip
    const chin = new Mesh(); skin(span(0, 1, 12).map(t => { const x = mix(7.93, 6.4, t), r = 0.17 * Math.pow(Math.sin(PI * Math.min(1, 0.06 + t * 0.94)), 0.55); return span(0, TAU, 14).map(a => [x, -0.36 + t * 0.03 + r * Math.cos(a), r * Math.sin(a)]); }), () => [chin, 0.4], true); add(chin, { fill: 0.15 });
    add(new Mesh().tube([[9.55, 0.2, 0], [9.95, 0.2, 0]], 0.022, 0.8, 6, 0.008), { fill: 0.4, weight: 0.4 });

    // broad back: carries the gloves in front of the wings and covers the engines
    const deck = new Mesh(), dx = [3.53, 3.3, 3.0, 2.57, 2.2, 1.8, 1.4, 1.0, 0.6, 0.2, -0.2, -0.6, -0.99, -1.15, -1.35, -1.65, -1.95, -2.3, -2.65, -3.0, -3.36, -3.8, -4.3, -5.1, -5.8, -6.5, -7, -7.5, -7.85];
    skin(dx.map(x => { const E = edge(x), e = deckE(x), u = deckT(x) - e, d = e - deckB(x); return span(0, TAU, 72).map(a => { const c = Math.cos(a), s = Math.sin(a); return [x, e + (c > 0 ? u : d) * pw(c, 3.4), E * pw(s, 3.4)]; }); }), () => [deck, 0.5], true);
    add(deck, { fill: 0.18 });
    // lines on the back: covers over the swinging wing roots, small doors, ribs of the seals
    const marks = new Mesh(), draw = (pts, r = 0.011) => both(s => { const q = []; for (let k = 0; k < pts.length - 1; k++) for (let i = 0; i < 6; i++) q.push([mix(pts[k][0], pts[k + 1][0], i / 6), mix(pts[k][1], pts[k + 1][1], i / 6)]); q.push(pts[pts.length - 1]); marks.tube(q.map(([x, z]) => [x, Math.max(deckY(x, z), Math.abs(z) < wUp(x) ? 0 : -9) + 0.004, z * s]), r, 0.9, 4); });
    draw([[-4.35, 2.1], [-1.85, 2.08], [-1.85, 0.52], [-3.26, 0.52], [-4.35, 1.17], [-4.35, 2.1]]); draw([[-0.31, 1.0], [-0.82, 1.0], [-0.82, 1.48], [-0.31, 1.48], [-0.31, 1.0]], 0.009); draw([[2.4, 1.72], [-0.2, 2.1], [-3.2, 2.12]], 0.009);
    add(marks, { fill: 0.42, weight: 0.0 });

    // engines: slanted square mouth, slowly turning round towards the back
    const nac = new Mesh(), lip = new Mesh(), duct = new Mesh(), dark = new Mesh(), S = [ // x, slant, z, half width, top, bottom, squareness, tilt
      [2.36, 1.17, 1.30, 0.50, 0.58, -0.42, 11, 0.16], [1.7, 0.85, 1.32, 0.53, 0.58, -0.47, 9, 0.15], [0.9, 0.45, 1.36, 0.59, 0.60, -0.57, 6, 0.11], [0, 0.12, 1.39, 0.65, 0.62, -0.69, 4.4, 0.06], [-1.3, 0, 1.43, 0.71, 0.64, -0.82, 3.4, 0.02], [-2.6, 0, 1.46, 0.75, 0.64, -0.91, 2.9, 0], [-3.95, 0, 1.48, 0.76, 0.64, -0.96, 2.6, 0], [-5.3, 0, 1.48, 0.75, 0.59, -0.96, 2.35, 0], [-6.6, 0, 1.48, 0.70, 0.53, -0.90, 2.15, 0], [-7.4, 0, 1.48, 0.655, 0.48, -0.82, 2, 0], [-7.82, 0, 1.48, 0.63, 0.465, -0.795, 2, 0]];
    const col = [1, 2, 3, 4, 5, 6, 7].map(c => { const f = curve(S.map((r, k) => [-k, r[c]])); return k => f(-k); }), X = curve(S.map((r, k) => [-k, r[0]]));
    const loop = (k, s, grow = 1, back = 0) => { const [sl, zc, hw, t, b, n, ti] = col.map(f => f(k)), yc = (t + b) / 2, hh = (t - b) / 2; return span(0, TAU, 64).map(a => { const u = pw(Math.cos(a), n) * hh * grow, w = pw(Math.sin(a), n) * hw * grow, y = yc + u * Math.cos(ti) + w * Math.sin(ti), z = zc + w * Math.cos(ti) - u * Math.sin(ti); return [X(-k) + sl * u / hh - back, y, z * s]; }); };
    both(s => {
      skin(span(0, 10, 40).map(k => loop(k, s)), i => [nac, i < 5 ? 0.15 : i < 30 ? 0.3 : 0.45], true); skin([loop(0, s), loop(0, s, 0.9, 0.0)], () => [lip, 0.8], true); skin([loop(0, s, 0.9), loop(0, s, 0.86, 0.5), loop(0, s, 0.8, 1.4), loop(0, s, 0.76, 2.4)], () => [duct, 0.2], true);
      const e = loop(0, s, 0.76, 2.4), c = dark.n; e.forEach(p => dark.vert(p, [1, 0, 0], 0.6)); for (let k = 1; k < e.length - 1; k++) dark.i.push(c, c + k, c + k + 1);
    });
    add(nac, { fill: 0.15 }); add(lip, { fill: 0.42 }); add(duct, { fill: 0.05, weight: 0.5 }); add(dark, { fill: 0.004, weight: 0.2 });

    // flat tail between the engines
    const tail = new Mesh(), bw = line([[-6, 1.0], [-8.3, 0.88], [-9.45, 0.52], [-9.53, 0.5]]), bt = line([[-6, 0.52], [-9.53, 0.20]]), bb = line([[-6, -0.02], [-9.53, 0.12]]);
    skin(span(-6, -9.53, 14).map(x => { const c = (bt(x) + bb(x)) / 2, h = (bt(x) - bb(x)) / 2, w = bw(x); return span(0, TAU, 32).map(a => [x, c + h * pw(Math.cos(a), 5), w * pw(Math.sin(a), 5)]); }), i => [tail, i < 8 ? 0.2 : 0.5], true); add(tail, { fill: 0.17 });

    // nozzles: overlapping petals outside, the glowing pipe inside
    const petal = new Mesh(), pipe = new Mesh(), back = new Mesh(), band = new Mesh(), put = s => M4.move(NOZ.x, NOZ.y, NOZ.z * s);
    both(s => {
      let q = band.n; band.lathe([[0.02, 0.632], [-0.2, 0.635]], 0, TAU, 48, 0.3); band.place(put(s), q);
      q = petal.n; for (let k = 0; k < 18; k++) petal.lathe([[-0.2, 0.615], [-0.62, 0.60], [-1.02, 0.545]], k / 18 * TAU, (k + 0.94) / 18 * TAU, 3, 0.08 + k % 4 * 0.21); petal.place(put(s), q);
      q = pipe.n; pipe.lathe([[-1.02, 0.545], [-1.0, 0.52], [-0.62, 0.50], [-0.2, 0.56], [0.9, 0.56]], 0, TAU, 48, 0.4); pipe.place(put(s), q);
      q = back.n; for (const r of [0.14, 0.3, 0.45]) back.lathe([[0.7, r - 0.035], [0.62, r], [0.7, r + 0.035]], 0, TAU, 40, r); back.lathe([[0.86, 0], [0.86, 0.56]], 0, TAU, 40, 0.9); back.place(put(s), q);
    });
    add(band, { fill: 0.24 }); add(petal, { fill: 0.13, warm: 0.16 }); add(pipe, { fill: 0.06, warm: 1.15, weight: 0.35 }); add(back, { fill: 0.05, warm: 2.6, weight: 0.3 });

    // the wings that swing: slats in front, flaps behind, drawn at 20 degrees
    const le = z => -0.99 - (z - 3.22) * 0.381, te = z => z < 2.5 ? mix(-3.80, -4.17, (z - 2.05) / 0.45) : -4.22 - (z - 3.36) * 0.055, tipL = line([[8.71, -3.09], [8.88, -3.16], [9.12, -3.36], [9.33, -3.77], [9.43, -4.12], [9.53, -4.54]]);
    const zs = [2.05, 2.5, 3.0, 3.36, 3.6, 4.4, 5.2, 5.6, 6.38, 7.2, 8.0, 8.68, 8.88, 9.0, 9.12, 9.23, 9.33, 9.43, 9.5, 9.53];
    both(s => { const w = new Mesh(); foil(zs.map(z => { const a = z > 8.71 ? tipL(z) : z < 2.5 ? -0.85 : le(z), b = te(z); return { a: [a, 0.60, z * s], b: [b, 0.585, z * s], t: Math.min(mix(0.30, 0.11, (z - 2.45) / 7), (a - b) * 0.1) }; }), [0, 1, 0], (c, i) => { const z = (zs[i] + zs[i + 1]) / 2; return [w, z > 8.68 ? 0.02 : c < 0.13 && z > 3.6 ? (z < 5.6 ? 0.25 : 0.32) : c > 0.73 && z > 3.36 ? (z < 6.38 ? 0.45 : 0.52) : 0.12]; });
      const from = M4.move(-PIVOT[0], 0, -PIVOT[1] * s), to = M4.move(PIVOT[0], 0, PIVOT[1] * s); add(w, { fill: 0.20, turn: v => M4.mul(to, M4.mul(M4.rotY(-v.sweep * 48 / 57.2958 * s), from)) }); });

    // tailplanes, fins with their rudders and tip pods, keels below
    const tl = line([[2.0, -4.95], [2.23, -5.08], [2.45, -5.36], [2.71, -5.76], [4.94, -8.5], [4.97, -8.75]]), tt = line([[2.02, -8.1], [2.33, -9.02], [4.53, -9.5], [4.77, -9.26], [4.97, -8.76]]), tz = [2.05, 2.23, 2.33, 2.45, 2.71, 3.2, 3.8, 4.4, 4.53, 4.65, 4.77, 4.88, 4.94, 4.97];
    const fl = line([[0.4, -4.9], [0.66, -5.27], [0.76, -5.5], [0.90, -5.75], [3.0, -8.23]]), ft = line([[0.4, -8.67], [2.79, -9.36], [3.0, -9.38]]), fy = [0.4, 0.55, 0.66, 0.76, 0.9, 1.3, 1.8, 2.3, 2.66, 2.8, 3.0];
    const hor = new Mesh(), fin = new Mesh(), keel = new Mesh(), pod = new Mesh();
    both(s => {
      foil(tz.map(z => ({ a: [tl(z), -0.07, z * s], b: [tt(z), -0.07, z * s], t: Math.min(mix(0.17, 0.05, (z - 2) / 3), (tl(z) - tt(z)) * 0.08) })), [0, 1, 0], c => [hor, c > 0.85 ? 0.35 : 0.3]);
      const fz = y => 1.45 + (y - 0.5) * 0.085, n = [0, -0.085 * s, 1]; foil(fy.map(y => ({ a: [fl(y), y, fz(y) * s], b: [ft(y), y, fz(y) * s], t: mix(0.24, 0.09, (y - 0.4) / 2.6) })), n, (c, i) => [fin, c > 0.69 && fy[i] >= 0.55 && fy[i] < 2.6 ? 0.55 : i >= 8 ? 0.75 : 0.4]);
      const z = fz(3.0) * s; skin(span(0, 1, 12).map(t => { const r = 0.105 * Math.pow(Math.sin(PI * Math.min(0.985, 0.05 + t * 0.95)), 0.5); return span(0, TAU, 12).map(a => [mix(-8.12, -9.52, t), 3.0 + r * Math.cos(a), z + r * Math.sin(a) * 0.9]); }), () => [pod, 0.9], true);
      const ky = [-0.75, -0.9, -1.1, -1.25, -1.36, -1.39], kl = line([[-0.75, -3.9], [-0.9, -4.0], [-1.39, -4.42]]), kt = line([[-0.75, -7.9], [-0.9, -7.3], [-1.39, -4.75]]); foil(ky.map(y => ({ a: [kl(y), y, (1.56 - (y + 0.75) * 0.18) * s], b: [kt(y), y, (1.56 - (y + 0.75) * 0.18) * s], t: 0.07 })), [0, 0, 1], () => [keel, 0.65]);
    });
    add(hor, { fill: 0.19 }); add(fin, { fill: 0.19 }); add(pod, { fill: 0.22 }); add(keel, { fill: 0.15 });

    // landing gear: hinged at the top, swings forward into the belly while v.gear goes from 0 (down) to 1 (up)
    const wheel = (m, x, y, z, r, w) => { const q = m.n; m.lathe([[-w / 2, r * 0.45], [-w / 2, r * 0.84], [-w * 0.36, r], [w * 0.36, r], [w / 2, r * 0.84], [w / 2, r * 0.45]], 0, TAU, 28, 0.2); m.lathe([[-w * 0.3, 0], [-w * 0.3, r * 0.45], [w * 0.3, r * 0.45], [w * 0.3, 0]], 0, TAU, 20, 0.7); m.place(M4.mul(M4.move(x, y, z), M4.rotY(PI / 2)), q); };
    const leg = (hx, hy, hz, f) => { const m = new Mesh(); f(m); add(m, { fill: 0.24, weight: 0.9, show: v => v.gear < 0.985, turn: v => { const e = clamp(v.gear * 1.15 - 0.08, 0, 1); return M4.mul(M4.move(hx, hy, hz), M4.mul(M4.rotZ(e * e * (3 - 2 * e) * 1.72), M4.move(-hx, -hy, -hz))); } }); };
    leg(4.75, -0.25, 0, m => { m.tube([[4.75, -0.25, 0], [4.45, -1.35, 0]], 0.075, 0.1, 10, 0.06); m.tube([[5.65, -0.36, 0], [4.55, -0.98, 0]], 0.035, 0.5, 8); m.tube([[4.42, -1.55, -0.3], [4.42, -1.55, 0.3]], 0.045, 0.4, 8); m.tube([[4.46, -1.3, 0], [4.42, -1.55, 0]], 0.06, 0.1, 8); for (const s of [1, -1]) wheel(m, 4.42, -1.55, 0.21 * s, 0.29, 0.17); });
    both(s => leg(-2.35, 0.1, 2.28 * s, m => { m.tube([[-2.35, 0.1, 2.28 * s], [-2.6, -1.36, 2.33 * s]], 0.105, 0.1, 12, 0.08); m.tube([[-1.35, 0.1, 2.24 * s], [-2.5, -0.78, 2.3 * s]], 0.045, 0.5, 8); m.tube([[-2.6, -1.37, 2.28 * s], [-2.6, -1.37, 2.62 * s]], 0.07, 0.4, 8); wheel(m, -2.6, -1.37, 2.55 * s, 0.47, 0.28); }));

    // lamps: left red, right green, white at the tail [place, colour, sits on the swinging wing]
    return { parts, nozzles: [1, -1].map(s => [NOZ.x - 1.02, NOZ.y, NOZ.z * s]), plume: { r: 0.50, len: 8.5 }, cone: [0.6, 7.4, 1.7, 6.3], /* cloud when it is very fast: where it begins, length, radius in front and behind; after photographs */ vr: 75, ground: 1.84, wheels: -2.6, lamps: [[[-0.95, 0.62, -3.26], [1, 0.12, 0.08], v => v > 0.104], [[-0.95, 0.62, 3.26], [0.1, 1, 0.45], v => v > 0.104], [[-3.5, 0.6, -9.3], [1, 0.12, 0.08], v => v <= 0.104], [[-3.5, 0.6, 9.3], [0.1, 1, 0.45], v => v <= 0.104], [[-9.55, 3.0, -1.66], [1, 0.95, 0.85]]] };
  };
})();
