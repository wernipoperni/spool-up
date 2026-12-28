// Shared sound tools. Plain JavaScript without any browser parts, so the same code runs live in the
// page's audio thread and silently in tools/render.py.
//
// Way of a sound: a plane fills the short buffers of its emitters (inlet, jet, exhaust stubs ...).
// Every emitter has a place on the aircraft. The Sim carries its sound through the air to the listener
// (travel time, Doppler, echo from the ground, air absorption) or through the wall into the cabin,
// spreads it over the five speakers, adds deep bass for the subwoofer and keeps the level in bounds.
(g => {
  'use strict';
  const B = 128, TAU = Math.PI * 2, C0 = 340;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const db = v => Math.pow(10, v / 20);
  const effort = e => smooth(0.5, 0.88, e.n1 / e.o.max1); // how hard a jet works: 0 idle, 1 full thrust
  // sound over distance: 1 / r in truth; `fall` below 1 keeps far away aircraft audible in a quiet room
  const fade = (ref, r, fall) => r > ref && fall ? Math.pow(ref / r, fall) : ref / r;

  class Rng { // fast noise, -1..1
    constructor(seed) { this.s = (seed * 2654435761) | 0 || 1; }
    next() { let x = this.s; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.s = x; return x * 4.656612873077393e-10; }
    gauss() { return (this.next() + this.next() + this.next()) * 1.0; } // unit variance
  }

  // slow random wander around 0 with standard deviation 1; one step per block
  class Wander {
    constructor(rng, sr, seconds) { this.r = rng; this.v = rng.gauss(); this.set(sr, seconds); }
    set(sr, seconds) { this.a = Math.exp(-B / sr / seconds); this.b = Math.sqrt(1 - this.a * this.a); }
    step() { return (this.v = this.v * this.a + this.r.gauss() * this.b); }
  }

  class OnePole { // low pass
    constructor() { this.z = 0; this.a = 1; }
    set(sr, hz) { this.a = 1 - Math.exp(-TAU * Math.min(hz, sr * 0.45) / sr); return this; }
    run(x) { return (this.z += this.a * (x - this.z)); }
  }

  class SVF { // state variable filter, all outputs; stable while being swept
    constructor() { this.a = 0; this.b = 0; this.lp = this.bp = this.hp = 0; this.set(48000, 1000, 0.707); }
    set(sr, hz, q) {
      const w = Math.tan(Math.PI * clamp(hz, 5, sr * 0.46) / sr), k = 1 / q;
      this.k = k; this.d = 1 / (1 + w * (w + k)); this.g1 = w; this.g2 = w * this.d; return this;
    }
    run(x) {
      const v3 = x - this.b, v1 = this.d * this.a + this.g2 * v3, v2 = this.b + this.g1 * v1;
      this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b;
      this.lp = v2; this.bp = v1 * this.k; this.hp = x - this.k * v1 - v2;
      return v2;
    }
  }

  // Noise with any spectrum: one band-pass per octave step, each fed by its own noise and each slowly
  // breathing by itself. That breathing is what separates moving air from a hissing radio.
  class NoiseBank {
    constructor(sr, rng, lo = 22, hi = 16000, perOct = 1.5, q = 1.35) {
      this.sr = sr; this.rng = rng; this.f = [];
      for (let f = lo; f <= hi; f *= Math.pow(2, 1 / perOct)) this.f.push(f);
      const n = this.n = this.f.length;
      this.s = this.f.map(f => new SVF().set(sr, f, q));
      // white noise through a band-pass gets louder with its width: level everything to rms 1
      this.norm = this.f.map(f => { const w = Math.PI * f / sr; return Math.sqrt(3) / Math.sqrt(Math.tan(Math.min(w, 1.45)) * Math.PI / 2 / q * 1.0); });
      this.w = this.f.map(f => new Wander(rng, sr, clamp(14 / f, 0.018, 0.5)));
      this.g = new Float64Array(n); this.t = new Float64Array(n); this.life = 0.16;
    }
    // spec(f) = wanted rms of the band around f
    shape(spec) { for (let i = 0; i < this.n; i++) this.t[i] = spec(this.f[i]); }
    add(out, gain = 1, len = B) {
      for (let i = 0; i < this.n; i++) {
        const target = this.t[i] * this.norm[i] * Math.exp(this.life * this.w[i].step() - this.life * this.life) * gain;
        let q = this.g[i]; const dq = (target - q) / len; this.g[i] = target;
        if (target < 1e-7 && q < 1e-7) continue;
        const s = this.s[i], k = s.k, d = s.d, g1 = s.g1, g2 = s.g2; let a = s.a, b = s.b, x = this.rng.s;
        for (let j = 0; j < len; j++) {
          x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
          const v3 = x * 4.656612873077393e-10 - b, v1 = d * a + g2 * v3, v2 = b + g1 * v1;
          a = 2 * v1 - a; b = 2 * v2 - b; q += dq; out[j] += v1 * k * q;
        }
        s.a = a; s.b = b; this.rng.s = x;
      }
    }
  }

  // Loud sound changes its own shape on the way: pressure peaks run faster than troughs until steep
  // fronts stand in the wave. That is what makes afterburners crackle and exhaust pulses crack.
  // Exact solution (Hopf and Lax): every point is reached first by one parabola of the summed wave.
  // The result comes `reach` samples late; no peak may be shifted further than that.
  class Steepen {
    constructor(reach = 240) { const n = this.n = B + 2 * reach; this.w = reach; this.x = new Float64Array(n); this.h = new Float64Array(n); this.v = new Int32Array(n + 1); this.z = new Float64Array(n + 1); this.k = 0; }
    // shift: how many samples a pressure of 1 runs ahead
    run(buf, shift) {
      const { x, h, v, z, n, w } = this; x.copyWithin(0, B); x.set(buf, n - B);
      let kap = this.k += (shift - this.k) * 0.08;
      if (kap < 0.02) { for (let i = 0; i < B; i++) buf[i] = x[w + i]; return; }
      let top = 0; for (let i = 0; i < n; i++) { const a = x[i] < 0 ? -x[i] : x[i]; if (a > top) top = a; } if (kap * top > w * 0.9) kap = w * 0.9 / top;
      const c = 0.5 / kap; let sum = 0, k = 0;
      for (let i = 0; i < n; i++) { sum += i ? 0.5 * (x[i] + x[i - 1]) : x[0]; h[i] = sum - c * i * i; }
      v[0] = 0; z[0] = -1e30;
      for (let q = 1; q < n; q++) {
        let s; for (;;) { const r = v[k]; s = (h[r] - h[q]) / (2 * c * (q - r)); if (s <= z[k] && k > 0) k--; else break; }
        v[++k] = q; z[k] = s;
      }
      for (let i = 0, j = 0; i < B; i++) {
        const t = w + i; while (j < k && z[j + 1] <= t) j++;
        const s = v[j], lo = s > 0 ? s - 1 : 0, hi = s < n - 1 ? s + 1 : n - 1, el = lo - t - kap * x[lo], em = s - t - kap * x[s], eh = hi - t - kap * x[hi]; let y = x[s];
        if (el <= 0 && em >= 0 && em > el) y = x[lo] - el / (em - el) * (x[s] - x[lo]); else if (em <= 0 && eh >= 0 && eh > em) y = x[s] - em / (eh - em) * (x[hi] - x[s]);
        buf[i] = y;
      }
    }
  }

  // Noise with one of the two spectra every jet follows (Tam, Golebiowski, Seiner 1996).
  // poles and zeros as multiples of the peak frequency; both fit the published curves within 0.6 dB
  const LARGE = { p: [1.4551, 1.4551, 1.4551, 43.9758], z: 8.2414, w: Math.pow(10, 0.271) }, FINE = { p: [0.0411, 0.2086, 3.2066, 13.318], z: 0.0708, w: Math.pow(10, 0.642) };
  class Lobe {
    constructor(sr, rng, kind, quick, slow) { this.sr = sr; this.r = rng; this.k = kind; this.s = new Float64Array(6); this.c = new Float64Array(5); this.g = 0; this.w1 = new Wander(rng, sr, quick); this.w2 = new Wander(rng, sr, slow); }
    // adds noise of strength `level` with its peak at `hz`; life = restlessness in nepers
    add(out, hz, level, life) {
      if (level < 1e-7 && this.g < 1e-7) { this.g = 0; return; }
      const { c, s, k } = this, q = TAU * hz / this.sr, co = 2 * Math.cos(q); let m = 1; const mag = a => 1 - a * co + a * a;
      for (let i = 0; i < 4; i++) { c[i] = Math.exp(-q * k.p[i]); m /= mag(c[i]); } c[4] = Math.exp(-q * k.z); m *= mag(1) * mag(c[4]);
      const target = level * Math.exp(life * (0.8 * this.w1.step() + 0.6 * this.w2.step()) - life * life * 0.5) / Math.sqrt(m * k.w * hz * 2 / 3 / this.sr);
      let g = this.g; const dg = (target - g) / B; this.g = target;
      const a0 = c[0], a1 = c[1], a2 = c[2], a3 = c[3], b1 = c[4]; let x0 = s[0], y0 = s[1], y1 = s[2], y2 = s[3], y3 = s[4], x = this.r.s;
      for (let j = 0; j < B; j++) {
        x ^= x << 13; x ^= x >>> 17; x ^= x << 5; const w = x * 4.656612873077393e-10, n0 = w - x0 + a0 * y0, n1 = n0 - b1 * y0 + a1 * y1; x0 = w; y0 = n0; y1 = n1; y2 = n1 + a2 * y2; y3 = y2 + a3 * y3;
        g += dg; out[j] += y3 * g;
      }
      s[0] = x0; s[1] = y0; s[2] = y1; s[3] = y2; s[4] = y3; this.r.s = x;
    }
  }

  // Echo from a meadow, s = sine of the angle at which the sound hits it. At a flat angle grass turns the wave around above a few hundred hertz: 250 to 500 Hz
  // die away and everything higher comes through, concrete would do the opposite. These numbers follow the exact solution (spherical wave over
  // Delany-Bazley ground, 200 kPa s/m2) within 0.5 dB per octave; the echo is weaker than there, because a jet is a long source, and far away turbulent air scatters it. Checked against films of eight take-offs.
  const meadow = s => ({ fc: Math.min(15000, 3800 * s * (1 + 8 * s * s + 440 * s ** 4)), strength: mix(mix(0.12, 0.50, smooth(0.008, 0.055, s)), 0.42, smooth(0.15, 0.4, s)), lp: mix(14000, 2600, smooth(0.12, 0.3, s)) });
  const turnOf = (fc, sr) => { const w = Math.tan(Math.PI * fc / sr); return (w - 1) / (w + 1); };

  // The roar of all jets as it arrives at one speaker. Every speaker gets its own turbulence with the
  // same character: that is how it is around you outdoors, and only so the crackle stays sharp.
  class Roar {
    constructor(sr, seed) { const r = this.r = new Rng(seed); this.sr = sr; this.a = new Lobe(sr, r, LARGE, 0.035, 0.4); this.b = new Lobe(sr, r, LARGE, 0.02, 0.25); this.c = new Lobe(sr, r, FINE, 0.03, 0.5); this.d = new Lobe(sr, r, FINE, 0.05, 0.5); this.st = new Steepen(240); this.t = new Float64Array(B); this.u = new Float64Array(B); this.level = 0; this.f = [new OnePole(), new OnePole(), new OnePole()]; this.shim = new Wander(r, sr, 0.5); this.line = new Line(11); this.e = new OnePole(); this.gap = -1; this.gg = 0; this.x1 = this.y1 = 0; }
    // m: big = strength of the large turbulence, hump = its second hill, fine = small turbulence, peak and finePeak in Hz,
    //    shift = shock formation in ms per standard deviation, life, cut = treble limit of the air, gap = detour over the ground in samples, ground = its strength,
    //    soft = grass: where it turns the phase in Hz, 0 = hard, lp = treble limit of the echo
    add(out, m) {
      const { t, u, f, sr } = this, sum = Math.hypot(m.big, m.fine), l0 = this.level, l1 = sum; this.level = l1; t.fill(0); u.fill(0);
      if (l0 + l1 > 1e-6) {
        // the whole wave steepens, large and small turbulence together; a thin smooth bed stays on top
        const q = 1 / (sum + 1e-12), h = m.big * q / Math.sqrt(1 + m.hump * m.hump), share = (m.big * q) ** 2; this.a.add(t, m.peak, h, m.life); this.b.add(t, m.peak2, h * m.hump, m.life * 1.2); this.c.add(t, m.finePeak, m.fine * q, m.life * 0.7);
        for (let j = 0; j < B; j++) { const x = t[j]; t[j] = x + 0.07 * share * (x * x - 1); }
        this.st.run(t, m.shift * share * sr / 1000); this.d.add(t, 1100, 0.055, m.life * 0.7); const d = (l1 - l0) / B; for (let j = 0; j < B; j++) t[j] *= l0 + d * j;
      }
      const cut = m.cut * Math.exp(0.12 * this.shim.step()); f[0].set(sr, cut); f[1].set(sr, cut * 1.7); for (let j = 0; j < B; j++) u[j] = f[1].run(f[0].run(t[j]));
      if (m.ground > 0.01 || this.gg > 0.01) {
        this.line.push(u); this.e.set(sr, m.soft ? m.lp : 2600); if (this.gap < 0) this.gap = m.gap; let g = this.gap, q = this.gg; const dg = (m.gap - g) / B, dq = (m.ground - q) / B;
        if (m.soft) { const k = turnOf(m.soft, sr); let x1 = this.x1, y1 = this.y1; for (let j = 0; j < B; j++) { g += dg; q += dq; const x = this.e.run(this.line.read(j, g + 3)); y1 = k * (x - y1) + x1; x1 = x; u[j] += q * y1; } this.x1 = x1; this.y1 = y1; }
        else for (let j = 0; j < B; j++) { g += dg; q += dq; u[j] += q * this.e.run(this.line.read(j, g + 3)); }
        this.gap = m.gap; this.gg = m.ground;
      }
      for (let j = 0; j < B; j++) out[j] += u[j]; return u;
    }
  }

  // One turn of a rotor as a table: every blade a little different, like real ones.
  // Reading it at the shaft position gives the right mixture of blade tone and shaft tones.
  class RotorTable {
    constructor(size = 4096) { this.n = size; this.t = new Float32Array(size + 1); }
    // teeth(blade) -> {pos: offset in blade spacings, amp}; saw-tooth shocks with a soft edge
    shocks(blades, rng, unevenPos, unevenAmp) {
      const n = this.n, t = this.t; t.fill(0);
      const p = [], a = [];
      for (let b = 0; b < blades; b++) { p.push((b + rng.next() * unevenPos) / blades); a.push(Math.max(0.05, 1 + rng.next() * unevenAmp)); }
      for (let b = 0; b < blades; b++) {
        const s = p[b], e = b + 1 < blades ? p[b + 1] : p[0] + 1, i0 = Math.floor(s * n), i1 = Math.floor(e * n);
        for (let i = i0; i < i1; i++) t[((i % n) + n) % n] = a[b] * (1 - 2 * (i - i0) / (i1 - i0));
      }
      let m = 0; for (let i = 0; i < n; i++) m += t[i]; m /= n; for (let i = 0; i < n; i++) t[i] -= m;
      t[n] = t[0]; return this;
    }
    at(phase) { const x = (phase - Math.floor(phase)) * this.n, i = x | 0; return this.t[i] + (this.t[i + 1] - this.t[i]) * (x - i); }
  }

  // Tone of a blade row. Turbulence never lets it stand still: pitch and level tremble,
  // and `haze` smears it into a narrow band the way a jet's mixing layer does.
  class Tone {
    constructor(sr, rng) { this.sr = sr; this.r = rng; this.p = Math.abs(rng.next()); this.g = 0; this.w1 = new Wander(rng, sr, 0.05); this.w2 = new Wander(rng, sr, 0.3); this.n1 = 0; this.n2 = 0; this.hz = 0; }
    add(out, hz, level, haze = 0.15, len = B) {
      const target = hz > this.sr * 0.45 ? 0 : level * Math.exp(0.22 * this.w1.step() + 0.16 * this.w2.step());
      if (target < 1e-7 && this.g < 1e-7) { this.p = (this.p + hz * len / this.sr) % 1; this.hz = hz; this.g = 0; return; }
      const dg = (target - this.g) / len, h0 = this.hz || hz, dh = (hz - h0) / len; let p = this.p, q = this.g, f = h0, a = this.n1, b = this.n2, x = this.r.s;
      const bw = 1 - Math.exp(-TAU * (12 + haze * 160) / this.sr), kk = haze * Math.sqrt(1.5 * (2 - bw) / bw), steady = Math.sqrt(1 - haze * haze), inv = 1 / this.sr;
      for (let j = 0; j < len; j++) {
        x ^= x << 13; x ^= x >>> 17; x ^= x << 5; a += bw * (x * 4.656612873077393e-10 - a);
        x ^= x << 13; x ^= x >>> 17; x ^= x << 5; b += bw * (x * 4.656612873077393e-10 - b);
        p += f * inv; f += dh; q += dg; if (p >= 1) p -= 1;
        const w = p * TAU; out[j] += q * (Math.sin(w) * (steady + a * kk) + Math.cos(w) * b * kk);
      }
      this.p = p; this.g = target; this.hz = hz; this.n1 = a; this.n2 = b; this.r.s = x;
    }
  }

  class Line { // delay line, power of two
    constructor(bits) { this.b = new Float32Array(1 << bits); this.m = (1 << bits) - 1; this.w = 0; }
    push(buf, len = B) { for (let j = 0; j < len; j++) this.b[(this.w + j) & this.m] = buf[j]; this.w = (this.w + len) & this.m; }
    // sample `back` samples before position i (i counted from the start of the newest block)
    read(i, back) {
      const x = this.w - B + i - back, k = Math.floor(x), t = x - k, b = this.b, m = this.m;
      const y0 = b[(k - 1) & m], y1 = b[k & m], y2 = b[(k + 1) & m], y3 = b[(k + 2) & m];
      const c1 = 0.5 * (y2 - y0), c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3, c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
      return ((c3 * t + c2) * t + c1) * t + y1;
    }
  }

  // --- speakers: 0 L, 1 R, 2 C, 3 LFE, 4 SL, 5 SR; bearing in radians, left positive ---
  const RING = [[0, 2], [30, 0], [110, 4], [250, 5], [330, 1], [360, 2]].map(([a, c]) => [a * Math.PI / 180, c]);
  // spread 0 = a point, 1 = all around
  // A lone centre speaker would shrink an engine to a point: more than half of its share goes left and right.
  const OPEN = 0.58;
  function pan(az, spread, out) {
    out.fill(0); az = ((az % TAU) + TAU) % TAU;
    for (let i = 0; i < 5; i++) {
      const [a, ca] = RING[i], [b, cb] = RING[i + 1];
      if (az >= a && az <= b) { const t = (az - a) / (b - a) * Math.PI / 2; out[ca] += Math.cos(t) ** 2; out[cb] += Math.sin(t) ** 2; break; }
    }
    const s = clamp(spread, 0, 1), side = out[2] * OPEN / 2; out[2] *= 1 - OPEN; out[0] += side; out[1] += side;
    out[0] = Math.sqrt(out[0] * (1 - s) + s * 0.23); out[1] = Math.sqrt(out[1] * (1 - s) + s * 0.23);
    out[2] = Math.sqrt(out[2] * (1 - s) + s * 0.1); out[4] = Math.sqrt(out[4] * (1 - s) + s * 0.22); out[5] = Math.sqrt(out[5] * (1 - s) + s * 0.22);
  }

  // Emitter options:
  //   pos     [forward, left, up] in metres from the aircraft's reference point
  //   dir     (forward, left, up) = direction towards the listener seen from the aircraft -> level
  //   lfe     share for the subwoofer channel, wet = share for the echo, size = apparent width in metres
  //   inside  { viewName: { g, lp, az, spread } } how it gets into the cockpit or cabin (left out = silent there)
  //   shade   (forward, left, up) -> treble limit in Hz for listeners the aircraft itself stands in front of
  //   outside false for sounds that exist only indoors
  const FAR = 261000 - B * 2; // samples a sound may be on its way, beyond that the tones are faded out
  class Emitter {
    constructor(sr, o) {
      Object.assign(this, { pos: [0, 0, 0], dir: () => 1, lfe: 0, wet: 0.25, size: 1, inside: {}, outside: true, shade: null }, o); this.ax = 0;
      this.buf = new Float32Array(B); this.line = new Line(this.outside ? 18 : 8);
      this.d = -1; this.d2 = -1; this.gn = new Float64Array(6); this.g = new Float64Array(6); this.gw = 0; this.gl = 0; this.gd = 0; this.gr = 0;
      this.a1 = new OnePole(); this.a2 = new OnePole(); this.a3 = new OnePole(); this.cut = 18000;
    }
  }

  class Allpass { constructor(len, k) { this.b = new Float32Array(len); this.i = 0; this.k = k; }
    run(x) { const y = this.b[this.i], v = x + y * this.k; this.b[this.i] = v; if (++this.i === this.b.length) this.i = 0; return y - v * this.k; } }

  // five independent versions of one sound, so a wide source really surrounds you
  class Decorrelate {
    constructor(sr) { const p = [[211, 547, 1087], [263, 613, 997], [149, 431, 877], [313, 691, 1201], [283, 733, 1129]]; this.a = p.map(r => r.map((n, i) => new Allpass(Math.round(n * sr / 48000), i & 1 ? -0.55 : 0.55))); }
    run(i, x) { const a = this.a[i]; return a[2].run(a[1].run(a[0].run(x))); }
  }

  // echo of the place: 8 lines feeding each other (Hadamard matrix)
  class Room {
    constructor(sr, ms, t60, damp) {
      this.l = ms.map(m => new Float32Array(Math.max(8, Math.round(m * sr / 1000)))); this.i = new Int32Array(8); this.z = new Float64Array(8); this.v = new Float64Array(8);
      this.fb = ms.map(m => Math.pow(10, -3 * m / 1000 / t60)); this.a = 1 - Math.exp(-TAU * damp / sr); this.hp = 0; this.hk = 1 - Math.exp(-TAU * 25 / sr);
    }
    clear() { for (const l of this.l) l.fill(0); this.z.fill(0); this.hp = 0; }
    run(x) { // fills this.v, returns nothing
      const v = this.v, l = this.l;
      this.hp += this.hk * (x - this.hp); x -= this.hp;
      for (let k = 0; k < 8; k++) { this.z[k] += this.a * (l[k][this.i[k]] - this.z[k]); v[k] = this.z[k] * this.fb[k]; }
      for (let h = 1; h < 8; h <<= 1) for (let k = 0; k < 8; k += h << 1) for (let q = k; q < k + h; q++) { const a = v[q], b = v[q + h]; v[q] = a + b; v[q + h] = a - b; }
      for (let k = 0; k < 8; k++) { v[k] *= 0.35355339; l[k][this.i[k]] = v[k] + x; if (++this.i[k] === l[k].length) this.i[k] = 0; }
    }
  }

  // The switches under your hand: small dry knocks made of a few damped vibrations.
  //        [vibrations in Hz], seconds they last, strength, second knock after, its share
  const KNOCK = {
    toggle: [[2350, 3900, 6100], 0.006, 0.055, 0.021, 0.55], button: [[1500, 2700], 0.007, 0.038, 0.07, 0.4], knob: [[2900, 5200], 0.003, 0.03, 0, 0],
    detent: [[780, 1900, 3300], 0.009, 0.07, 0.012, 0.5], heavy: [[210, 420, 930, 1700], 0.028, 0.13, 0.05, 0.6], guard: [[1200, 2600, 4400], 0.012, 0.05, 0.09, 0.8], pump: [[160, 340, 900], 0.03, 0.09, 0.32, 0.8],
  };
  class Panel {
    constructor(sr) { this.sr = sr; this.on = []; this.r = new Rng(5); }
    hit(kind) { const k = KNOCK[kind]; if (!k || this.on.length > 6) return; const v = 1 + this.r.next() * 0.06; this.on.push({ k, t: 0, v, h: kind === 'pump' ? 0.03 : 0 }); }
    add(D) {
      for (const o of this.on) { const [f, d, g, gap, more] = o.k;
        for (let j = 0; j < B; j++) {
          const t = o.t; o.t += 1 / this.sr; let y = 0;
          for (const [a, w] of gap ? [[t, 1], [t - gap, more]] : [[t, 1]]) if (a > 0 && a < d * 12) for (let i = 0; i < f.length; i++) y += w * Math.sin(TAU * f[i] * o.v * a) * Math.exp(-a / d * (1 + i * 0.5)) / (1 + i * 0.4);
          y *= g * (1 - Math.exp(-t * 6000)); if (o.h) y += this.r.next() * o.h * Math.exp(-(((t - 0.17) / 0.08) ** 2)); D[0][j] += y * 0.45; D[1][j] += y * 0.45; D[2][j] += y * 0.6;
        } }
      if (this.on.length && this.on[0].t > 0.7) this.on.shift();
    }
  }

  // The bang of an aircraft that is faster than its own sound. It drags a cone of squeezed air along; where the cone sweeps over you, the pressure
  // jumps up at the nose, sinks below normal and jumps back at the tail. Strength over distance and length: Carlson, NASA TP-1122 (1978), equations 1
  // and 2, with the shape factor of the F-14 from its figure 4: about 5,000 Pa at 80 m, no loudspeaker comes near that. So close by the wave is as
  // long as the aircraft. An F-4 at Mach 1.26 and 95 feet: 144 psf, 6,900 Pa (Nixon and others, 1968). The two smaller jumps in between, from the
  // intakes and the wings, are estimated: they only grow together with the outer ones further away.
  class Boom {
    constructor(sr, f, t0, h, seed) {
      const { speed: V, slant, side, height, from, long } = f, r = new Rng(seed), fc = Math.cos(slant), fs = -Math.sin(slant), late = Math.sqrt(V * V - C0 * C0) / (V * C0), lean = Math.sqrt(V * V / (C0 * C0) - 1);
      const P = [[0, 0], [0, 1], [0.36, 0.30], [0.36, 0.62], [0.70, -0.22], [0.70, 0.02], [1, -0.95], [1, 0]], n = Math.round(1.06 * long / V * sr), at = u => { if (u <= 0 || u >= 1) return 0; let k = P.length - 1; while (P[k - 1][0] > u || P[k][0] === P[k - 1][0]) k--; return mix(P[k - 1][1], P[k][1], (u - P[k - 1][0]) / (P[k][0] - P[k - 1][0])); };
      this.sr = sr; this.wave = new Float32Array(n + 6); for (let i = 0; i < n + 6; i++) { let y = 0; for (let q = -8; q <= 8; q++) y += at((i - 3 + q * 0.25) / n) * (9 - Math.abs(q)) / 81; this.wave[i] = y; }
      // when the cone reaches a place, how far that is from the flight path, and where on the path the sound came from
      const reach = (x, y, z) => { const a = x * fc + (y - side) * fs, D = Math.hypot((y - side) * fc - x * fs, height - z); return { t: t0 + (from + a - long * 0.52) / V + D * late, D, s: a - D / lean }; };
      const you = reach(0, 0, h), soil = reach(0, 0, -h), az = Math.atan2(you.s * fs + side, you.s * fc), loud = D => Math.pow(you.D / D, 0.75); this.t = you.t; this.list = [];
      const put = (t, g, az, spread, lfe, wet, cut) => this.list.push({ n: Math.round(t * sr), g, az, spread, lfe, wet, a: new OnePole().set(sr, cut), b: new OnePole().set(sr, cut * 1.7) });
      put(you.t, 1, az, 0.62, 0.85, 0.35, 21000); put(soil.t, 0.7 * loud(soil.D), az, 0.62, 0.5, 0.2, 2600);
      // It comes back from everything the cone sweeps over afterwards: hangars and tower beyond the runway, then woods and hills all around. First from behind, in the end from far ahead.
      const back = (x, y, size, cut) => { const q = reach(x, y, 4), d = Math.hypot(x, y); put(q.t + d / C0, loud(q.D) * size / d, Math.atan2(y, x), 0.25, 0.5, 0.4, cut); };
      const L = side * fc + 210, u = side * fs; for (const [a, size] of [[190, 26], [250, 26], [310, 26], [96, 12]]) back((a - u) * fc - L * fs, (a - u) * fs + L * fc, size, 3200);
      for (let k = 0; k < 90; k++) { const w = r.next() * Math.PI, d = 260 * Math.pow(9, (r.next() + 1) / 2); back(d * Math.cos(w), d * Math.sin(w), (30 + 0.05 * d) * (0.6 + 0.4 * r.next()), clamp(420000 / d, 160, 1500)); }
    }
    add(t, D, E, turn, gain) {
      const now = Math.round(t * this.sr), W = this.wave, pg = this.pg || (this.pg = new Float64Array(6));
      for (const q of this.list) {
        const i0 = now - q.n; if (i0 <= -B || i0 > W.length + 1500) continue; pan(q.az - turn, q.spread, pg);
        const g = q.g * gain, [a, b, c, , x, y] = pg;
        for (let j = Math.max(0, -i0); j < B; j++) { const i = i0 + j, v = q.b.run(q.a.run(i < W.length ? W[i] : 0)) * g; D[0][j] += v * a; D[1][j] += v * b; D[2][j] += v * c; D[4][j] += v * x; D[5][j] += v * y; D[3][j] += v * q.lfe; E[j] += v * q.wet; }
      }
    }
  }

  const planes = {};

  class Sim {
    constructor(sr, id, opt = {}) {
      this.sr = sr; this.rng = new Rng(opt.seed || 11); this.t = 0;
      this.format = opt.format || '5.1'; this.volume = opt.volume === undefined ? 1 : opt.volume; this.gain = this.volume; this.sub = opt.sub === undefined ? 1 : opt.sub; this.subNow = this.sub;
      this.plane = planes[id](this); this.em = this.plane.emitters;
      this.views = this.plane.views; this.view = opt.view || this.plane.firstView; this.next = null; this.fade = 1;
      this.fly = null; this.motion = 'stand'; this.speed = 0; this.now = [0, 0, 0]; this.gearUp = 0; this.rise = 0;
      this.hist = new Float64Array(3 * 2048); this.hi = 0; this.lead = 0; // where the aircraft was, one entry per block; blocks still to be worked out before a flyby starts
      this.dry = [0, 1, 2, 3, 4, 5].map(() => new Float32Array(B)); this.wide = new Float32Array(B); this.wet = new Float32Array(B);
      this.pg = new Float64Array(6);
      // jets: { pos, size, big(angle), fine(angle), wet, lfe, inside, now: Float64Array(8) }, see Turbofan.render for the eight numbers
      this.jets = this.plane.jets || []; this.past = this.jets.map(() => new Float32Array(8 * 2048)); this.roar = [0, 1, 2, 4, 5].map((c, i) => new Roar(sr, 90 + i * 17)); this.mean = [0, 1, 2, 3, 4].map(() => new Float64Array(10));
      this.say = { big: 0, hump: 0, fine: 0, peak: 100, peak2: 300, finePeak: 900, shift: 0, life: 0.2, cut: 16000, gap: 0, ground: 0, soft: 0, lp: 2600 };
      this.panel = new Panel(sr);
      this.dec = new Decorrelate(sr);
      this.field = new Room(sr, [61, 73, 89, 101, 127, 149, 173, 197], 2.4, 1500);
      this.hull = new Room(sr, [5.3, 6.7, 7.9, 9.7, 11.3, 13.1, 15.1, 17.9], 0.22, 3500);
      this.lf = [new SVF().set(sr, 95, 0.54), new SVF().set(sr, 95, 1.31), new SVF().set(sr, 17, 0.707)]; this.lo = new OnePole().set(sr, 70); // two speakers: the steep filter turns the wave over near 95 Hz and would take bass away when it is mixed back in
      this.env = 0; this.comp = 1; this.look = [0, 1, 2, 3, 4, 5].map(() => new Float32Array(B)); this.lim = 1;
      this.meter = new Float64Array(6); this.head = null; this.small = opt.small ? 1 : 0; // small = the speakers of a laptop or a phone
    }

    control(name, v) {
      if (name === 'view') { if (this.views[v]) this.next = v !== this.view || this.home || this.fly ? v : null; }
      else if (name === 'format') { if (this.t < 0.05) this.format = v; else this.turnTo = v; } // while it sounds, the change hides in a short dip
      else if (name === 'volume') this.volume = v; else if (name === 'sub') this.sub = v; else if (name === 'small') this.small = v ? 1 : 0;
      else if (name === 'click') this.panel.hit(v);
      else if (name === 'follow') this.follow = !!v; // while it flies, the listener turns towards what the eyes see
      else if (name === 'flyby') { if (!this.fly) { this.next = 'flyby'; this.path = v && (v.speed || v.side || v.boom) ? v : null; } } // 1 = as the aircraft likes it, { speed in m/s, height in m, side = metres past the listener's left }, or { boom: 1 } = faster than sound
      else if (name === 'takeoff') { if (this.motion === 'stand' && !this.fly) this.motion = 'roll'; }
      else if (name === 'reset') { if (this.motion !== 'stand') { this.home = true; this.next = this.next || this.view; } }
      else this.plane.control(name, v);
    }

    state() {
      return Object.assign({ view: this.view, t: this.t, meter: Array.from(this.meter), fly: this.fly ? this.fly.where : null, motion: this.motion, speed: this.fly ? this.fly.f.speed : this.speed, place: Array.from(this.now), leaving: !!this.next, gearUp: this.gearUp, rise: this.rise, path: this.fly ? Object.assign({ t0: this.fly.t0, bang: this.fly.boom ? this.fly.boom.t : null }, this.fly.f) : null }, this.plane.state());
    }

    switchView() {
      const v = this.next, landed = v !== 'flyby' && (this.home || !!this.fly); this.next = null;
      if (this.home || v === 'flyby') { this.home = false; this.motion = 'stand'; this.speed = 0; this.gearUp = 0; this.now.fill(0); this.hist.fill(0); }
      if (v === 'flyby') { this.back = this.view; this.view = 'flyby'; const q = this.path, f = q && q.boom && this.plane.boom ? this.plane.boom : q ? Object.assign(q.speed ? this.own(this.plane.flyby, q) : Object.assign({}, this.plane.flyby), q.side ? { side: q.side } : {}) : this.plane.flyby; this.fly = { t0: this.t, f, fast: f.speed > C0, len: f.from / f.speed + f.to / f.speed, where: 0 }; }
      else { this.view = v; if (this.fly) { this.fly = null; this.now.fill(0); this.hist.fill(0); } }
      if (this.fly) { let s = 0; const p = this.now; for (let k = 0; k < 40; k++) { this.course(this.t - s, p); s = Math.min(FAR / this.sr, Math.hypot(p[0], p[1], p[2]) / C0); } this.lead = Math.min(2040, Math.ceil(s * this.sr / B) + 4); this.course(this.t, p); } else this.lead = 0;
      for (const e of this.em) e.d = -1;
      // no old echo at the new place, and after a flight the engines are already back at what the levers say
      this.field.clear(); this.hull.clear();
      if (landed) { for (const e of this.em) e.line.b.fill(0); for (const p of this.past) p.fill(0); }
      if ((landed || this.fly) && this.plane.settle) this.plane.settle(!!this.fly);
    }

    // It was already flying before we started to listen, so up to five seconds of its sound are on their way. They are worked out in the short
    // silence while the place changes, ten times as fast as they play. Without them you would hear the engine as it stood on the ground, and then a jump.
    ahead(out) {
      const dt = B / this.sr, n = Math.min(10, this.lead); this.lead -= n; this.fly.t0 = this.t + dt;
      for (let i = 0; i < n; i++) { this.plane.step(dt, this); for (const e of this.em) e.buf.fill(0); this.plane.render(B, this); for (const e of this.em) if (e.outside) e.line.push(e.buf); }
      for (const b of this.dry) b.fill(0); this.master(out, 0); this.t += dt; if (this.lead) return; this.refill = true; if (this.fly.fast) this.fly.boom = new Boom(this.sr, this.fly.f, this.fly.t0, 1.7, 5);
      for (let k = 0; k < 2048; k++) { const i = ((this.hi - k + 4096) & 2047) * 3; this.course(this.t - (k + 1) * dt, this.hist.subarray(i, i + 3)); }
    }

    // moves the aircraft on by one block: standing, rolling down the runway, climbing or flying past
    move(dt) {
      const p = this.now, perf = this.plane.perf || { accel: 3, vr: 75, climb: 8, vmax: 140 };
      if (this.fly) this.course(this.t, p);
      else if (this.motion !== 'stand') {
        const push = this.plane.thrust ? this.plane.thrust() : 0, air = this.motion === 'air';
        const drag = (this.speed / perf.vmax) ** 2 * perf.accel + (air ? perf.accel * 0.15 : this.speed > 0.3 ? 0.12 + (this.plane.brakes ? this.plane.brakes() * 3.2 : 0) : 0);
        // Too little thrust to climb: height costs speed, and the pilot lowers the nose and glides, ten metres on for every metre down. perf.pays: its thrust() pays for the climb already.
        const weak = air && !perf.pays ? 1 - smooth(0.05, 0.35, push) : 0; this.speed = Math.max(0, this.speed + (push * perf.accel - drag - weak * 9.81 * this.rise / Math.max(30, this.speed)) * dt); p[0] += this.speed * dt;
        if (!air && this.speed > perf.vr) { this.motion = 'air'; this.rise = 0; }
        if (air) {
          const up = perf.climb * clamp((this.speed - perf.vr * 0.8) / (perf.vr * 0.3), -0.6, 1.4); this.rise += (mix(up, Math.min(up, -0.1 * this.speed), weak) - this.rise) * dt * 0.45;
          p[2] = Math.max(0, p[2] + this.rise * dt); if (weak && p[2] <= 0) this.rise = Math.max(0, this.rise); this.gearUp = Math.min(1, this.gearUp + (p[2] > 12 ? dt / 7 : 0));
          if (p[2] <= 0 && this.speed < perf.vr * 0.9) this.motion = 'roll';
        }
      }
      this.hi = (this.hi + 1) & 2047; this.hist.set(p, this.hi * 3);
    }

    // position at an earlier time, for sound that is still on its way
    place(t, out) {
      const k = clamp((this.t - t) * this.sr / B, 0, 2040), i = k | 0, f = k - i, h = this.hist, a = ((this.hi - i + 4096) & 2047) * 3, b = ((this.hi - i - 1 + 4096) & 2047) * 3;
      for (let c = 0; c < 3; c++) out[c] = h[a + c] + (h[b + c] - h[a + c]) * f;
    }

    // where the listener looks: ahead, or after the aircraft with the small delay of a turning head
    facing(V) {
      if (!this.follow || V.inside || (!this.fly && this.motion === 'stand')) return V.facing || 0;
      const q = this.place(this.t - 0.045, this._l || (this._l = [0, 0, 0])) || this._l, ear = this.fly ? [0, 0] : V.at || [0, 0]; return Math.atan2(q[1] - ear[1], q[0] - ear[0]);
    }

    // the listener's own speed and height: slower takes longer, higher starts further away; sound that is on its way for more than five seconds is not kept
    own(f, { speed, height }) {
      const k = Math.sqrt(speed / f.speed), far = Math.sqrt(Math.max(1, 1780 * 1780 - height * height));
      return Object.assign({}, f, { speed, height, from: Math.min(far, Math.max(f.from * k, height * 3)), to: Math.min(far * 0.94, Math.max(f.to * k, height * 3)) });
    }

    // Faster than sound: nothing is heard until the cone arrives, from then on two moments at once, one from further and further back. x, y, z = where
    // it is now, seen from the listener. Gives the travel times in seconds, the later moment first, or null.
    two(x, y, z, fc, fs) {
      const V = this.fly.f.speed, a = V * V - C0 * C0, b = V * (x * fc + y * fs), q = b * b - a * (x * x + y * y + z * z), T = this._t || (this._t = [0, 0]); if (b <= 0 || q < 0) return null;
      const w = Math.sqrt(q); T[0] = Math.max((b - w) / a, 1 / C0); T[1] = (b + w) / a; return T;
    }

    // flying past: straight line, from behind over the listener's head
    course(t, out) {
      const f = this.fly.f, s = (t - this.fly.t0) * f.speed - f.from;
      out[0] = s * Math.cos(f.slant); out[1] = -s * Math.sin(f.slant) + f.side; out[2] = f.height + Math.max(0, s) * f.climb;
    }

    process(out, n) {
      if (this.lead) return this.ahead(out);
      const sr = this.sr, dt = B / sr, V = this.views[this.view] || this.views.flyby;
      this.move(dt); this.plane.step(dt, this);
      for (const e of this.em) e.buf.fill(0);
      this.plane.render(B, this); for (let i = 0; i < this.jets.length; i++) { const p = this.past[i], v = this.jets[i].now; if (this.refill) for (let q = 0; q < p.length; q += 8) p.set(v, q); else p.set(v, this.hi * 8); } this.refill = false; // before a flyby starts it has been roaring for a while

      // short fade around every change of place
      const f0 = this.fade; if (this.next) { this.fade = Math.max(0, this.fade - dt / 0.12); } else this.fade = Math.min(1, this.fade + dt / 0.25);
      for (const b of this.dry) b.fill(0); this.wide.fill(0); this.wet.fill(0);
      if (V.inside) this.indoors(); else this.outdoors(V);
      if (this.jets.length) this.thunder(V); if (this.fly && this.fly.boom) this.fly.boom.add(this.t, this.dry, this.wet, this.facing(V), this.fly.f.loud); this.panel.add(this.dry);

      // wide part and echo
      const room = V.inside ? this.hull : this.field, wg = V.wet === undefined ? 1 : V.wet, D = this.dry, rv = room.v;
      for (let j = 0; j < B; j++) {
        const w = this.wide[j]; room.run(this.wet[j] * wg);
        D[0][j] += this.dec.run(0, w) * 0.5 + rv[0] * 0.5; D[1][j] += this.dec.run(1, w) * 0.5 + rv[1] * 0.5; D[2][j] += this.dec.run(2, w) * 0.3 + rv[2] * 0.22;
        D[4][j] += this.dec.run(3, w) * 0.5 + rv[3] * 0.62; D[5][j] += this.dec.run(4, w) * 0.5 + rv[4] * 0.62;
        const l = this.format === '5.1' ? this.lf[1].run(this.lf[0].run(D[3][j])) : this.lo.run(D[3][j]); this.lf[2].run(l); this.subNow += (this.sub - this.subNow) * 0.001; D[3][j] = this.lf[2].hp * this.subNow;
      }
      this.master(out, f0);
      if (this.next && this.fade <= 0) this.switchView();
      this.t += dt;
      if (this.fly) { this.fly.where = (this.t - this.fly.t0) / this.fly.len; if (this.fly.where >= 1 && !this.next) this.next = this.back; }
    }

    outdoors(V) {
      const sr = this.sr, p = this._p || (this._p = [0, 0, 0]), pg = this.pg, D = this.dry, fly = this.fly, moving = !!fly || this.motion !== 'stand';
      const ear = V.at || [0, 0, 0], h = V.ear || 1.7, ref = fly ? fly.f.ref : V.ref, turn = this.facing(V), soft = moving || this.view === 'runway';
      const fc = fly ? Math.cos(fly.f.slant) : 1, fs = fly ? -Math.sin(fly.f.slant) : 0;
      for (const e of this.em) {
        if (!e.outside) continue;
        e.line.push(e.buf);
        // find the moment the sound heard now was sent out
        let back = e.d < 0 ? 0 : e.d / sr, x = 0, y = 0, z = 0, r = 1;
        if (fly && fly.fast) {
          this.place(this.t, p); x = p[0] + e.pos[0] * fc - e.pos[1] * fs; y = p[1] + e.pos[0] * fs + e.pos[1] * fc; z = p[2] + e.pos[2] - h; const T = this.two(x, y, z, fc, fs); if (!T) { e.d = -1; e.age = 0; continue; }
          back = T[0]; x -= fc * fly.f.speed * back; y -= fs * fly.f.speed * back; r = Math.max(1, Math.hypot(x, y, z)); e.age += B / sr;
        } else for (let k = 0; k < (moving ? 4 : 1); k++) {
          if (moving) this.place(this.t - back, p); else p.fill(0);
          if (fly) { x = p[0] + e.pos[0] * fc - e.pos[1] * fs; y = p[1] + e.pos[0] * fs + e.pos[1] * fc; z = p[2] + e.pos[2] - h; }
          else { x = p[0] + e.pos[0] - ear[0]; y = p[1] + e.pos[1] - ear[1]; z = p[2] + e.pos[2] - h; }
          r = Math.max(1, Math.hypot(x, y, z)); back = r / C0;
        }
        const d = Math.min(back * sr, FAR), zg = z + 2 * h, rg = Math.max(1, Math.hypot(x, y, zg)), d2 = Math.min(rg / C0 * sr, FAR);
        // angle between the nose and the way to the listener
        const ax = -(x * fc + y * fs) / r, ay = -(y * fc - x * fs) / r, dir = e.dir(ax, ay, -z / r), level = dir * fade(ref, r, V.fall) * (1 - smooth(FAR * (fly && ax > 0 ? 0.5 : 0.86), FAR * 0.99, back * sr)) * (fly && fly.fast ? smooth(0, 0.06, e.age) : 1); e.ax = ax; // what comes from too far away to be kept swells in slowly
        const az = Math.atan2(y, x) - turn, el = Math.asin(clamp(z / r, -1, 1));
        const spread = clamp(e.size / r * 0.9 + Math.max(0, el - 0.35) * 0.75, 0, 0.92);
        pan(az, spread * 0.55, pg);
        const wideShare = Math.sqrt(spread) * 0.75, dryShare = Math.sqrt(1 - wideShare * wideShare);
        const first = e.d < 0; if (first) { e.d = d; e.d2 = d2; }
        const k = 1 / B, cut = Math.min(e.shade ? e.shade(ax, ay) : 19000, clamp(26000 / (1 + r / 55), 900, 19000));
        e.a1.set(sr, cut); e.a2.set(sr, cut * 1.6); e.a3.set(sr, clamp(5200 - r * 2, 700, 5200));
        const g0 = e.g, g1 = e.gn; for (let c = 0; c < 6; c++) g1[c] = pg[c] * dryShare * level;
        const lf = e.lfe * level, wd = wideShare * level, wt = e.wet * Math.min(dir * ref / Math.max(r, ref), 1.2), grass = soft ? meadow(zg / rg) : null, gr = 0.7 / (1 + e.size * 0.35) * r / rg * (soft ? Math.min(1, grass.strength / 0.42) : 1); // big sources blur their own echo
        if (first) { g0.set(g1); e.gl = lf; e.gd = wd; e.gw = wt; e.gr = gr; }
        const dd = (d - e.d) * k, dd2 = (d2 - e.d2) * k, ln = e.line; let a = e.d, b = e.d2;
        const c0 = (g1[0] - g0[0]) * k, c1 = (g1[1] - g0[1]) * k, c2 = (g1[2] - g0[2]) * k, c4 = (g1[4] - g0[4]) * k, c5 = (g1[5] - g0[5]) * k;
        let q0 = g0[0], q1 = g0[1], q2 = g0[2], q4 = g0[4], q5 = g0[5], ql = e.gl, qd = e.gd, qw = e.gw; const dl = (lf - ql) * k, dw = (wd - qd) * k, dt = (wt - qw) * k;
        const L = D[0], R = D[1], C = D[2], S = D[3], X = D[4], Y = D[5], W = this.wide, E = this.wet, turned = soft ? turnOf(grass.fc, sr) : 0; let x1 = e.x1 || 0, y1 = e.y1 || 0;
        for (let j = 0; j < B; j++) {
          a += dd; b += dd2;
          let echo = e.a3.run(ln.read(j, b + 3)); if (soft) { y1 = turned * (echo - y1) + x1; x1 = echo; echo = y1; }
          const raw = ln.read(j, a + 3), v = e.a2.run(e.a1.run(raw)) + echo * gr;
          q0 += c0; q1 += c1; q2 += c2; q4 += c4; q5 += c5; ql += dl; qd += dw; qw += dt;
          L[j] += v * q0; R[j] += v * q1; C[j] += v * q2; X[j] += v * q4; Y[j] += v * q5; S[j] += v * ql; W[j] += v * qd; E[j] += v * qw;
        }
        e.x1 = x1; e.y1 = y1; e.d = d; e.d2 = d2; g0.set(g1); e.gl = lf; e.gd = wd; e.gw = wt;
      }
    }

    // All jets together, worked out per speaker: how loud and of what character the turbulence is that
    // arrives from there. Jet noise shows no Doppler shift (measured on fighters), only its strength,
    // direction and delay follow the aircraft.
    thunder(V) {
      const sr = this.sr, p = this._q || (this._q = [0, 0, 0]), pg = this.pg, M = this.mean, fly = this.fly, moving = !!fly || this.motion !== 'stand', K = [0, 1, 2, 4, 5], v8 = this._v || (this._v = new Float64Array(8)), cut5 = this._c || (this._c = new Float64Array(5));
      const ear = V.at || [0, 0, 0], h = V.ear || 1.7, ref = fly ? fly.f.ref : V.ref, turn = this.facing(V), fc = fly ? Math.cos(fly.f.slant) : 1, fs = fly ? -Math.sin(fly.f.slant) : 0;
      for (const m of M) m.fill(0); let all = 0, gap = 0, far = 0, wet = 0, lfe = 0, lp = 0, flat = 0;
      for (let i = 0, many = this.jets.length; i < many * (fly && fly.fast ? 2 : 1); i++) {
        const J = this.jets[i % many], hist = this.past[i % many]; let big = 1, fine = 1, az, spread, r = 1, w1 = J.wet, w2 = J.lfe, cut = 16000, dg = 0, sine = 1;
        if (V.inside) {
          const w = J.inside[this.view]; if (!w) continue; for (let k = 0; k < 8; k++) v8[k] = J.now[k];
          big = fine = w.g; az = w.az; spread = w.spread; cut = w.lp; w1 = w.wet || 0.2; if (w.lfe !== undefined) w2 = w.lfe;
        } else {
          let back = J.d || 0, x = 0, y = 0, z = 0;
          if (fly && fly.fast) {
            this.place(this.t, p); x = p[0] + J.pos[0] * fc - J.pos[1] * fs; y = p[1] + J.pos[0] * fs + J.pos[1] * fc; z = p[2] + J.pos[2] - h; const T = this.two(x, y, z, fc, fs); if (!T) continue;
            back = T[i < many ? 0 : 1]; if (back * sr > FAR * 0.99) continue; x -= fc * fly.f.speed * back; y -= fs * fly.f.speed * back; r = Math.max(1, Math.hypot(x, y, z));
          } else for (let k = 0; k < (moving ? 4 : 2); k++) {
            if (moving) this.place(this.t - back, p); else p.fill(0);
            if (fly) { x = p[0] + J.pos[0] * fc - J.pos[1] * fs; y = p[1] + J.pos[0] * fs + J.pos[1] * fc; } else { x = p[0] + J.pos[0] - ear[0]; y = p[1] + J.pos[1] - ear[1]; } z = p[2] + J.pos[2] - h;
            r = Math.max(1, Math.hypot(x, y, z)); back = r / C0;
          }
          J.d = back; const q = clamp(back * sr / B, 0, 2040) | 0, at = ((this.hi - q + 4096) & 2047) * 8; for (let k = 0; k < 8; k++) v8[k] = hist[at + k];
          const ax = clamp(-(x * fc + y * fs) / r, -1, 1), chi = Math.acos(ax) * 57.29578, el = Math.asin(clamp(z / r, -1, 1));
          // flying makes the noise ahead stronger and the noise behind weaker
          const air = clamp(this.motion === 'stand' && !fly ? 0 : (fly ? fly.f.speed : this.speed) / 260, 0, 1), flight = db(air * (3.5 * (1 + ax) - 1.5 * (1 - ax))), level = fade(ref, r, V.fall) * flight * (i < many ? 1 : 1 - smooth(FAR * 0.5, FAR * 0.99, back * sr));
          fine = J.fine(chi, v8) * level; if (J.split) { J.split(chi, v8, cut5, air); cut5[0] *= level; cut5[1] *= level; fine *= cut5[4]; } else big = J.big(chi, v8) * level; az = Math.atan2(y, x) - turn; spread = clamp(0.30 + J.size / r * 0.8 + Math.max(0, el - 0.3) * 0.7, 0, 0.92); cut = clamp(30000 / (1 + r / 90), 1500, 17000);
          const rg = Math.hypot(x, y, z + 2 * h); dg = (rg - r) / C0 * sr; sine = clamp((z + 2 * h) / Math.max(1, rg), 0, 1); w1 *= Math.min(1.2, r / ref);
        }
        pan(az, spread, pg); let e1 = (v8[0] * big) ** 2;
        if (J.split && !V.inside) { const h2 = v8[3] * v8[3], a = v8[0] * v8[0] / (1 + h2), e3 = a * cut5[0] * cut5[0], e4 = a * h2 * cut5[1] * cut5[1]; e1 = e3 + e4; v8[3] = Math.sqrt(e4 / (e3 + 1e-30)); v8[5] *= cut5[2]; v8[7] *= cut5[3]; } // the two hills of the roar go different ways
        const e2 = (v8[1] * fine) ** 2, e = e1 + e2; if (e < 1e-14) continue;
        all += e; gap += dg * e; flat += sine * e; far += r * e; wet += w1 * e; lfe += w2 * e; lp += cut * e;
        for (let c = 0; c < 5; c++) { const g = pg[K[c]] ** 2, m = M[c], a = e1 * g, b = e2 * g; m[0] += a; m[1] += b; m[2] += a * v8[2]; m[3] += a * v8[3]; m[4] += b * v8[4]; m[5] += a * v8[5]; m[6] += (a + b) * v8[6]; m[7] += a * v8[7]; }
      }
      // two speakers get two turbulences, not five mixed into each other: adding independent noise would blunt the shocks. Same energy as in fold().
      if (this.format !== '5.1') { const h = this.format === 'headphones', c = h ? 0.49 : 0.5, q = h ? 0.7225 : 0.5625; for (let k = 0; k < 8; k++) { M[0][k] += c * M[2][k] + q * M[3][k]; M[1][k] += c * M[2][k] + q * M[4][k]; M[2][k] = M[3][k] = M[4][k] = 0; } }
      const s = this.say, D = this.dry, E = this.wet, S = D[3]; if (all < 1e-13 && !this.loud) return; this.loud = all >= 1e-13;
      s.cut = all > 0 ? lp / all : 4000; s.gap = all > 0 ? clamp(gap / all, 0, 1500) : 0; s.ground = V.inside ? 0 : moving ? 0.42 : 0.22; s.soft = 0; if (!V.inside && (moving || this.view === 'runway')) { const k = meadow(all > 0 ? flat / all : 1); s.soft = k.fc; s.ground = k.strength; s.lp = k.lp; } const w = all > 0 ? wet / all : 0, l = all > 0 ? lfe / all : 0;
      for (let c = 0; c < 5; c++) {
        const m = M[c], a = m[0] + 1e-30, b = m[1] + 1e-30; s.big = Math.sqrt(m[0]); s.fine = Math.sqrt(m[1]);
        if (m[0] > 1e-15) { s.peak = clamp(m[2] / a, 22, 2000); s.hump = m[3] / a; s.shift = m[5] / a; s.peak2 = clamp(m[7] / a, 40, 4000); } if (m[1] > 1e-15) s.finePeak = clamp(m[4] / b, 60, 6000); if (a + b > 1e-15) s.life = m[6] / (a + b);
        const u = this.roar[c].add(D[K[c]], s); for (let j = 0; j < B; j++) { S[j] += u[j] * l; E[j] += u[j] * w * 0.6; }
      }
    }

    indoors() {
      const sr = this.sr, pg = this.pg, D = this.dry;
      for (const e of this.em) {
        const w = e.inside[this.view]; if (e.outside) e.line.push(e.buf); e.d = -1;
        if (!w) continue;
        pan(w.az || 0, (w.spread || 0) * 0.6, pg); e.a1.set(sr, w.lp || 16000); e.a2.set(sr, (w.lp || 16000) * 1.3);
        const ws = Math.sqrt(w.spread || 0) * 0.75, ds = Math.sqrt(1 - ws * ws), g = w.g === undefined ? 1 : w.g;
        const q0 = pg[0] * ds * g, q1 = pg[1] * ds * g, q2 = pg[2] * ds * g, q4 = pg[4] * ds * g, q5 = pg[5] * ds * g, ql = (w.lfe === undefined ? e.lfe : w.lfe) * g, qd = ws * g, qw = (w.wet === undefined ? 0.35 : w.wet) * g;
        const L = D[0], R = D[1], C = D[2], S = D[3], X = D[4], Y = D[5], W = this.wide, E = this.wet, b = e.buf;
        for (let j = 0; j < B; j++) {
          const v = e.a2.run(e.a1.run(b[j]));
          L[j] += v * q0; R[j] += v * q1; C[j] += v * q2; X[j] += v * q4; Y[j] += v * q5; S[j] += v * ql; W[j] += v * qd; E[j] += v * qw;
        }
      }
    }

    // Real engines span 70 dB from idle to afterburner. The ear closes up at such levels, so does this:
    // most of that is folded in the engines' own loudness laws, here follows a slow, gentle squeeze for the
    // very loudest moments, then a fast safety net. All speakers move together.
    master(out, f0) {
      const D = this.dry, sr = this.sr, dc = this.still || (this.still = new Float64Array(6)), kd = 1 - Math.exp(-TAU * 9 / sr); let e = 0;
      for (let c = 0; c < 6; c++) { const b = D[c]; let z = dc[c]; for (let j = 0; j < B; j++) { z += kd * (b[j] - z); b[j] -= z; } dc[c] = z; } // no constant pressure
      for (const c of [0, 1, 2, 4, 5]) { const b = D[c]; let s = 0; for (let j = 0; j < B; j++) s += b[j] * b[j]; e += s; }
      { const b = D[3]; let s = 0; for (let j = 0; j < B; j++) s += b[j] * b[j]; e += s * 0.6; }
      e /= B; const k = 1 - Math.exp(-B / sr / (e > this.env ? 0.09 : 0.9)); this.env += k * (e - this.env);
      // trim (of the aircraft and of the place, in dB) sets the order at full power: a burner beats an airliner. The true gap of 20 dB and more would not fit
      // into a living room, so only the order is right. Idle is left alone.
      const lv = 10 * Math.log10(this.env + 1e-9), T = -9, over = Math.max(0, lv - T);
      const tv = (this.plane.trim || 0) + ((this.fly || !this.plane.views[this.view] ? 0 : this.plane.views[this.view].trim) || 0); this.trim = this.trim === undefined ? tv : this.trim + (tv - this.trim) * 0.04;
      const place = this.fly ? 0 : this.plane.views[this.view]; let lift = 0; if (place && place.lift) for (const e of this.plane.engines) lift = Math.max(lift, place.lift * effort(e)); // beside and ahead of the beam
      const want = db(-over * 0.5 + this.trim * smooth(-28, -12, lv) + lift), c0 = this.comp; this.comp = want;
      const st = this.format !== '5.1'; if (st) this.fold();
      const d0 = this.dip === undefined ? 1 : this.dip; let d1 = clamp(d0 + (this.turnTo ? -1 : 1) * B / sr / 0.03, 0, 1); this.dip = d1; if (this.turnTo && d1 === 0) { this.format = this.turnTo; this.turnTo = null; }
      const N = st ? 2 : 6;
      let pk = 0;
      for (let c = 0; c < N; c++) { const b = D[c]; for (let j = 0; j < B; j++) { const v = b[j] * (c0 + (want - c0) * j / B) * (f0 + (this.fade - f0) * j / B) * (d0 + (d1 - d0) * j / B); b[j] = v; const a = v < 0 ? -v : v; if (a > pk) pk = a; } }
      // look-ahead limiter: the block before this one is what goes out now
      const need = Math.min(1, 0.89 / (pk + 1e-9)), last = this.need || 1, l0 = this.lim; this.need = need;
      const u0 = this.gain, u1 = this.gain = u0 + (this.volume - u0) * 0.08; const l1 = Math.min(need, last, l0 + (1 - l0) * (1 - Math.exp(-B / sr / 0.25)), 1); this.lim = l1;
      for (let c = 0; c < 6; c++) {
        const o = out[c], h = this.look[c], b = D[c]; let m = 0;
        if (!o) continue;
        for (let j = 0; j < B; j++) { let v = c < N ? h[j] * (l0 + (l1 - l0) * j / B) : 0; v = v > 0.98 ? 0.98 : v < -0.98 ? -0.98 : v; m += v * v; o[j] = v * (u0 + (u1 - u0) * j / B); }
        h.set(b); this.meter[c] += 0.15 * (Math.sqrt(m / B) - this.meter[c]);
      }
    }

    // two speakers or headphones: the five directions are folded together, for headphones with the
    // time and level differences a head makes
    fold() {
      const D = this.dry, L = D[0], R = D[1], C = D[2], S = D[3], X = D[4], Y = D[5];
      if (this.format === 'headphones') {
        if (!this.head) { const sr = this.sr; this.head = { l: [0, 1, 2, 3].map(() => new Line(8)), f: [0, 1, 2, 3].map((q, i) => new OnePole().set(sr, i < 2 ? 1900 : 1300)), d: [0.00026 * sr, 0.00026 * sr, 0.0006 * sr, 0.0006 * sr], n: [new OnePole().set(sr, 7000), new OnePole().set(sr, 7000)] }; }
        const H = this.head; H.l[0].push(L); H.l[1].push(R); H.l[2].push(X); H.l[3].push(Y);
        for (let j = 0; j < B; j++) {
          const c = C[j] * 0.7, s = S[j] * 0.45, xl = H.f[0].run(H.l[0].read(j, H.d[0] + 2)) * 0.7, xr = H.f[1].run(H.l[1].read(j, H.d[1] + 2)) * 0.7;
          const yl = H.f[2].run(H.l[2].read(j, H.d[2] + 2)) * 0.6, yr = H.f[3].run(H.l[3].read(j, H.d[3] + 2)) * 0.6, nx = H.n[0].run(X[j]), ny = H.n[1].run(Y[j]);
          L[j] = (L[j] + xr + c + s + nx * 0.85 + yr) * 0.8; R[j] = (R[j] + xl + c + s + ny * 0.85 + yl) * 0.8;
        }
      } else for (let j = 0; j < B; j++) { const c = C[j] * 0.707 + S[j] * 0.45; L[j] = (L[j] + c + X[j] * 0.75) * 0.85; R[j] = (R[j] + c + Y[j] * 0.75) * 0.85; }
      if (this.small && this.format === 'stereo') this.laptop(L, R);
    }

    // Small speakers swallow everything below 200 Hz, and with it most of an idling piston engine. The deep part is left out, and what is
    // lost in level is given back to the rest, 9 dB at most. Jets have little down there, so nothing changes for them.
    laptop(L, R) {
      const q = this.tiny || (this.tiny = { l: [0, 1].map(k => new SVF().set(this.sr, 220, [0.54, 1.31][k])), r: [0, 1].map(k => new SVF().set(this.sr, 220, [0.54, 1.31][k])), all: 1e-9, top: 1e-9, g: 1 }); let a = 0, b = 0;
      for (let j = 0; j < B; j++) { a += L[j] * L[j] + R[j] * R[j]; q.l[0].run(L[j]); q.l[1].run(q.l[0].hp); q.r[0].run(R[j]); q.r[1].run(q.r[0].hp); L[j] = q.l[1].hp; R[j] = q.r[1].hp; b += L[j] * L[j] + R[j] * R[j]; }
      const k = 1 - Math.exp(-B / this.sr / 0.5); q.all += k * (a / B - q.all); q.top += k * (b / B - q.top);
      const g0 = q.g, g1 = q.g = clamp(Math.sqrt((q.all + 1e-12) / (q.top + 1e-12)), 1, 2.82); for (let j = 0; j < B; j++) { const g = g0 + (g1 - g0) * j / B; L[j] *= g; R[j] *= g; }
    }
  }

  g.FlightSound = { B, TAU, clamp, mix, smooth, db, effort, Rng, Wander, OnePole, SVF, NoiseBank, Steepen, RotorTable, Tone, Line, Lobe, LARGE, FINE, Roar, Boom, Allpass, Emitter, Room, Sim, planes, pan };
})(typeof globalThis !== 'undefined' ? globalThis : self);
