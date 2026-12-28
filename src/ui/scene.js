// Brings the aircraft of the night view to life: takes what the sound code reports 30 times a second, works out
// where the aircraft is right now, moves the camera like somebody with a long lens and hands both to the FlightView.
(() => {
  'use strict';
  const { mix, clamp, M4 } = Geo, C0 = 340, DEG = Math.PI / 180, EYE = 1.7, LAG = 0.045;
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  // how far beside you a fly-by passes: straight overhead nobody could turn round fast enough
  const beside = height => Math.max(30, height * 0.6);

  class FlightScene {
    constructor(cv) { this.cv = cv; this.view = new FlightView(cv); this.quality = 9e6; this.slow = 0; this.log = []; this.off = null; this.t = 0; this.still = matchMedia('(prefers-reduced-motion: reduce)').matches; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.dead = true; }); }
    // at: where you stand beside the runway, as the sound code counts (metres along, metres to the left)
    load(id, at) { if (this.id !== id) this.view.load(id); this.id = id; this.vr = this.view.m.vr; this.at = at; this.log.length = 0; this.off = null; this.ready = true; }

    // one report of the sound code; now = clock of the page in seconds
    hear(s, now) {
      const L = this.log, e = s.engines; if (L.length && s.t < L[L.length - 1].t) { L.length = 0; this.off = null; }
      const o = now - s.t; this.off = this.off === null || Math.abs(o - this.off) > 0.25 ? o : this.off + (o - this.off) * 0.05;
      L.push({ t: s.t, place: s.place, speed: s.speed, rise: s.rise, gear: s.gearUp, sweep: s.sweep || 0, ab: e.reduce((a, x) => a + (x.ab || 0), 0) / e.length, n1: e.reduce((a, x) => a + x.n1, 0) / e.length / 100, air: s.motion === 'air' ? 1 : 0, path: s.path }); if (L.length > 240) L.shift();
    }

    // report at any time, worked out between two real ones
    at_(t) {
      const L = this.log, n = L.length; if (L[n - 1].path) return Object.assign({}, L[n - 1]); /* a fly-by follows its formula, also in the moment before the first report */ let k = n - 1; while (k > 1 && L[k - 1].t > t) k--; const b = L[k], a = L[Math.max(0, k - 1)]; if (a === b || a.path !== b.path && !(a.path && b.path)) return b;
      const f = clamp((t - a.t) / Math.max(1e-6, b.t - a.t), 0, 3), g = Math.min(1, f), q = { path: b.path, air: b.air, place: a.place.map((v, i) => v + (b.place[i] - v) * f) }; for (const x of ['speed', 'rise', 'gear', 'sweep', 'ab', 'n1']) q[x] = mix(a[x], b[x], g); return q;
    }

    // the aircraft at a time: place in the world of the picture, attitude, everything that moves on it
    where(t) {
      const q = this.at_(t), m = this.view.m, f = q.path; if (f && f.speed > C0) q.sweep = 1;
      if (f) { // flat past you, then climbing away
        const d = (t - f.t0) * f.speed - f.from, w = 40 + f.height * 0.4, up = f.climb * (d + Math.sqrt(d * d + w * w) - w) / 2, slope = f.climb * (1 + d / Math.sqrt(d * d + w * w)) / 2, side = f.side * Math.cos(f.slant), along = d - f.side * Math.sin(f.slant);
        const lift = Math.min(11, 1.6 * (278 / f.speed) ** 2); return Object.assign(q, { p: [along, f.height + up + m.ground, -side], pitch: Math.atan(slope) / DEG + lift, bank: -Math.sign(side || 1) * mix(3, 22, smooth(-420, -20, along)) * (1 - 0.6 * smooth(300, 1100, along)) * (f.speed > C0 ? 0.4 : 1), runway: -side, ab: q.ab });
      }
      const x = q.place[0] - this.at[0], z = this.at[1], nose = 8 * smooth(this.vr * 0.86, this.vr * 1.0, q.speed), slope = q.air ? Math.atan2(q.rise, Math.max(20, q.speed)) / DEG : 0, a = nose * mix(1, 0.4, smooth(this.vr, this.vr * 2, q.speed)), push = q.speed < 1 ? -0.7 * q.n1 * (0.4 + 0.6 * q.ab) * (1 - q.speed) : 0;
      return Object.assign(q, { p: [x, q.place[2] + m.ground - m.wheels * Math.sin((a + push) * DEG), z], pitch: slope + a + push, bank: 0, runway: z });
    }

    // the eye stands still, the lens follows a little late and zooms
    camera(t, o) {
      const T = this.where(t - LAG).p, eye = [0, EYE, 0], d = [T[0], T[1] - EYE, T[2]], r = Math.hypot(...d), flat = Math.hypot(d[0], d[2]);
      const tall = 27 + 0.05 * r, fov = clamp(2 * Math.atan(tall / 2 / r) / DEG, 2.6, 58);
      // the ground stays in the picture as long as it can; the aircraft then flies in the upper part
      const el = Math.atan2(d[1], flat) / DEG, low = fov * 0.20 * (1 - smooth(0.6, 1.1, (el - 1) / fov)) * smooth(0, 0.2, el / fov), aim = el - low + fov * 0.10 * (1 - smooth(0, 0.2, el / fov)), az = Math.atan2(d[2], d[0]) / DEG;
      // when the thunder arrives, the hands shake
      const back = this.travel(t, r), past = this.where(t - (back || 0)), dist = back * C0, loud = back === null ? 0 : Math.min(1.3, Math.pow(60 / Math.max(30, dist), 0.9)) * past.n1 * (0.25 + 0.75 * past.ab), S = this.still ? 0 : fov / 45 * (0.22 * loud), W = this.still ? 0 : fov / 45 * 0.16;
      let a = (az + S * (Math.sin(t * 83) + Math.sin(t * 131 + 1)) * 0.5 + W * (Math.sin(t * 1.1) + Math.sin(t * 2.3 + 2) * 0.5)) * DEG, e = (aim + S * (Math.sin(t * 97 + 1) + Math.sin(t * 149)) * 0.5 + W * (Math.sin(t * 1.4 + 1) + Math.sin(t * 2.9) * 0.4)) * DEG;
      // the bang itself: one hard knock against the camera
      const f = past.path, hit = f && f.bang && !this.still ? t - f.bang : -1; if (hit >= 0 && hit < 1.5) { const k = Math.exp(-hit * 6.5) * fov / 45 * DEG; e += k * 3.4 * Math.sin(hit * 46); a += k * 2.2 * Math.sin(hit * 61 + 0.5); }
      return Object.assign(o, { eye, look: [eye[0] + 100 * Math.cos(e) * Math.cos(a), eye[1] + 100 * Math.sin(e), eye[2] + 100 * Math.cos(e) * Math.sin(a)], fov, away: r, ink: mix(1, 0.6, smooth(45, 130, tall)) }); // finer lines while it is small
    }

    // how long the sound heard now was on its way; null = the aircraft is faster than its sound, and nothing has arrived yet
    travel(t, r) {
      const q = this.where(t), f = q.path; if (f && f.speed > C0) { const A = f.speed * f.speed - C0 * C0, b = q.p[0] * f.speed, w = b * b - A * (q.p[0] ** 2 + (q.p[1] - EYE) ** 2 + q.p[2] ** 2); return b <= 0 || w < 0 ? null : (b - Math.sqrt(w)) / A; }
      let back = r / C0; for (let k = 0; k < 4; k++) back = Math.hypot(...this.where(t - back).p) / C0; return back;
    }

    // everything the FlightView needs for one picture at sound time t
    shot(t) {
      const q = this.where(t), flick = 1 + 0.03 * Math.sin(t * 57) + 0.03 * Math.sin(t * 83.7);
      return this.camera(t, { pose: M4.mul(M4.move(...q.p), M4.mul(M4.rotZ(q.pitch * DEG), M4.rotX(q.bank * DEG))), sweep: q.sweep, gear: q.path ? 1 : q.gear, ab: q.ab * flick, cone: q.path && q.speed > C0 ? 0.92 + 0.10 * Math.sin(t * 13) + 0.08 * Math.sin(t * 31.7) : 0, t, runway: q.runway, lift: 1.8, speed: q.speed, height: Math.max(0, q.p[1] - this.view.m.ground) });
    }

    size() {
      const cv = this.cv, cw = cv.clientWidth, ch = cv.clientHeight; if (!cw || !ch) return false; const k = Math.min(2 * Math.max(1, devicePixelRatio / 1.5), Math.sqrt(this.quality / (cw * ch))); this.k = k; this.view.size(Math.round(cw * k), Math.round(ch * k)); return true;
    }

    // now: clock of the page; late: how long the sound needs from here to the speakers
    frame(dt, now, late = 0.05) {
      if (this.dead || !this.ready || this.log.length < 2 || !this.size()) return null; if (!document.hasFocus()) this.slow = 0; else if (dt > 0.024) this.slow += dt; else this.slow = Math.max(0, this.slow - dt * 0.5); if (this.slow > 1.2 && this.quality > 1.5e6) { this.quality *= 0.6; this.slow = 0; }
      const o = this.shot(now - this.off - Math.max(0.04, late)); o.k = this.k * 1.25; this.view.draw(o); return o;
    }
  }
  FlightScene.beside = beside;
  window.FlightScene = FlightScene;
})();
