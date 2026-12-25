// Geometry for the line drawings. Engine axis = x, front of the engine on the left.
// Vertex: position 3, normal 3, id (separates neighbouring parts by a line), shade.
(() => {
  'use strict';
  const PI = Math.PI, TAU = PI * 2;
  const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // matrices, column major
  const M4 = {
    mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    one: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    move: (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]),
    rotX(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
    rotY(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
    rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
    persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
    look(e, c) {
      const n3 = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const z = n3([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), x = n3(cr([0, 1, 0], z)), y = cr(z, x);
      return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -d(x, e), -d(y, e), -d(z, e), 1]);
    },
  };

  class Mesh {
    constructor() { this.v = []; this.i = []; }
    get n() { return this.v.length / 8; }
    vert(p, n, id, ao = 1) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], id, ao); return this.n - 1; }
    // moves everything added since vertex `from`
    place(m, from = 0) {
      const v = this.v;
      for (let k = from * 8; k < v.length; k += 8) {
        const [x, y, z, a, b, c] = v.slice(k, k + 6);
        v[k] = m[0] * x + m[4] * y + m[8] * z + m[12]; v[k + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; v[k + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
        v[k + 3] = m[0] * a + m[4] * b + m[8] * c; v[k + 4] = m[1] * a + m[5] * b + m[9] * c; v[k + 5] = m[2] * a + m[6] * b + m[10] * c;
      }
      return this;
    }
    // profile [[x, r], ...] turned around x from angle a0 to a1; hard corners get their own normals
    lathe(prof, a0, a1, seg, id, ao = 1) {
      for (let s = 0; s < prof.length - 1; s++) {
        const [x0, r0] = prof[s], [x1, r1] = prof[s + 1];
        const dir = (a, b) => { const dx = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(dx, dr) || 1; return [-dr / l, dx / l]; }, own = dir(prof[s], prof[s + 1]);
        const nrm = k => {
          const nb = k ? prof[s + 2] && dir(prof[s + 1], prof[s + 2]) : s > 0 && dir(prof[s - 1], prof[s]);
          if (!nb || own[0] * nb[0] + own[1] * nb[1] < 0.8) return own;
          const m = [own[0] + nb[0], own[1] + nb[1]], l = Math.hypot(...m); return [m[0] / l, m[1] / l];
        };
        const n0 = nrm(0), n1 = nrm(1), base = this.n;
        for (let k = 0; k <= seg; k++) { const a = mix(a0, a1, k / seg), c = Math.cos(a), si = Math.sin(a); this.vert([x0, r0 * c, r0 * si], [n0[0], n0[1] * c, n0[1] * si], id, ao); this.vert([x1, r1 * c, r1 * si], [n1[0], n1[1] * c, n1[1] * si], id, ao); }
        for (let k = 0; k < seg; k++) { const b = base + k * 2; this.i.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      }
      return this;
    }
    // flat face closing a cut wall
    cap(outer, inner, ang, id) {
      const c = Math.cos(ang), s = Math.sin(ang), n = [0, -s, c], b = this.n;
      outer.forEach((o, k) => { this.vert([o[0], o[1] * c, o[1] * s], n, id); this.vert([inner[k][0], inner[k][1] * c, inner[k][1] * s], n, id); });
      for (let k = 0; k < outer.length - 1; k++) { const q = b + k * 2; this.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      return this;
    }
    // ring of twisted, slightly cambered blades
    blades({ x, r0, r1, n, c0, c1, t0, t1, camber = 0.12, sweep = 0, nu = 5, nv = 6, a0 = 0, a1 = TAU, id = 0, tip = 0.5 }) {
      for (let b = 0; b < n; b++) {
        const ang = a0 + (a1 - a0) * (b + 0.5) / n, base = this.n, P = [];
        for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) {
          const tv = v / nv, tu = u / nu - 0.5, r = mix(r0, r1, tv), ch = (Array.isArray(c1) ? c1[0] * Math.pow(Math.sin(PI * mix(c1[1], c1[2], tv)), c1[3]) : mix(c0, c1, tv)) * (tv > 0.85 ? 1 - (tv - 0.85) * tip / 0.15 * 0.3 : 1), tw = mix(t0, t1, Math.pow(tv, 0.8)), cam = camber * ch * (1 - 4 * tu * tu);
          const px = x + tu * ch * Math.cos(tw) - cam * Math.sin(tw) + sweep * Math.sin(tv * PI * 1.1) * 0.5, a = ang + (tu * ch * Math.sin(tw) + cam * Math.cos(tw)) / r;
          P.push([px, r * Math.cos(a), r * Math.sin(a), tv]);
        }
        const at = (v, u) => P[clamp(v, 0, nv) * (nu + 1) + clamp(u, 0, nu)];
        for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) {
          const p = at(v, u), a = at(v, u - 1), c = at(v, u + 1), d = at(v - 1, u), e = at(v + 1, u), U = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], V = [e[0] - d[0], e[1] - d[1], e[2] - d[2]];
          const N = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], l = Math.hypot(...N) || 1;
          this.vert(p, [N[0] / l, N[1] / l, N[2] / l], id + (b % 7) * 0.11, mix(0.35, 1, p[3]));
        }
        for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const q = base + v * (nu + 1) + u; this.i.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); }
      }
      return this;
    }
    // outline [[y, z], ...] pulled along x; closed ones get end faces (must be convex)
    extrude(poly, x0, x1, id, closed = true, ends = true) {
      const n = poly.length;
      for (let k = 0; k < (closed ? n : n - 1); k++) {
        const [y0, z0] = poly[k], [y1, z1] = poly[(k + 1) % n], l = Math.hypot(y1 - y0, z1 - z0) || 1, N = [0, (z1 - z0) / l, -(y1 - y0) / l], b = this.n;
        this.vert([x0, y0, z0], N, id); this.vert([x1, y0, z0], N, id); this.vert([x0, y1, z1], N, id); this.vert([x1, y1, z1], N, id); this.i.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
      if (closed && ends) for (const [x, s] of [[x0, -1], [x1, 1]]) { const b = this.n; poly.forEach(([y, z]) => this.vert([x, y, z], [s, 0, 0], id + 0.13)); for (let k = 1; k < n - 1; k++) this.i.push(b, b + k, b + k + 1); }
      return this;
    }
    // tube along a list of points
    tube(pts, r, id, seg = 10, r1 = r) {
      const base = this.n, m = pts.length;
      for (let k = 0; k < m; k++) {
        const a = pts[Math.max(0, k - 1)], b = pts[Math.min(m - 1, k + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), t = d.map(v => v / l), up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        const cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], u0 = cr(up, t), ul = Math.hypot(...u0), u = u0.map(v => v / ul), w = cr(t, u), R = mix(r, r1, k / (m - 1));
        for (let j = 0; j <= seg; j++) { const g = j / seg * TAU, c = Math.cos(g), s = Math.sin(g), N = [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s]; this.vert([pts[k][0] + N[0] * R, pts[k][1] + N[1] * R, pts[k][2] + N[2] * R], N, id); }
      }
      for (let k = 0; k < m - 1; k++) for (let j = 0; j < seg; j++) { const b = base + k * (seg + 1) + j; this.i.push(b, b + 1, b + seg + 1, b + 1, b + seg + 2, b + seg + 1); }
      return this;
    }
  }

  window.Geo = { PI, TAU, mix, clamp, M4, Mesh };
})();
