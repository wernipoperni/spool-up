// Any aircraft piston engine with its propeller, worked out from the inside.
//
// Nothing here is a recorded or drawn "engine sound". Every cylinder really breathes in, burns, pushes the
// crankshaft and blows out through its exhaust pipe, 48,000 steps a second. The bark, the lumpy idle and
// the stumbling start come out of that by themselves. An aircraft describes its engine with the options below;
// what it leaves out is a Rolls-Royce Merlin, fitted to its own displacement and speed where that matters.
(F => {
  'use strict';
  const { B, TAU, clamp, mix, smooth, Rng, Wander, OnePole, SVF, NoiseBank, Steepen, Tone } = F;
  const N = 1440, G = 1.32, RG = 287, CV = RG / (G - 1), CP = CV + RG, PA = 101325;
  const REF = 160, HISS = 0.10; // buffers: 1 = 160 pascals one metre away
  const swept = (bore, stroke) => Math.PI / 4 * bore * bore * stroke, MERLIN = swept(0.1372, 0.1524);

  // V-12 from text: cylinder counted from the propeller, A = right bank, B = left bank (seen from the pilot)
  const vee = (text, spacing = 0.155) => text.split(' ').map((c, i, all) => [((all.length / 2 + 1) / 2 - parseInt(c)) * spacing, c.endsWith('A') ? 1 : 0]);
  // Radials: cylinder 1 on top, counted clockwise as the pilot sees it; two rows: odd numbers behind, even ones in front.
  // where(cylinder, clock 0..1) -> [exhaust side, pipe]
  const ROUND = { 7: [1, 3, 5, 7, 2, 4, 6], 9: [1, 3, 5, 7, 9, 2, 4, 6, 8], 14: [1, 10, 5, 14, 9, 4, 13, 8, 3, 12, 7, 2, 11, 6], 18: [1, 12, 5, 16, 9, 2, 13, 6, 17, 10, 3, 14, 7, 18, 11, 4, 15, 8] };
  const radial = (n, where) => ROUND[n].map((c, i) => { const [side, pipe] = where(c, (c - 1) / n); return [0, side, i * 720 / n, pipe]; });

  const USUAL = {
    bore: 0.1372, stroke: 0.1524, rod: 0.256, cr: 6.0,       // metres, compression ratio
    order: vee('1A 6B 4A 3B 2A 5B 6A 1B 3A 4B 5A 2B'),        // in firing order: [metres forward of the middle, exhaust side, crank degrees 0..720 (left out = even), collector]
    exhaust: [108, 372], intake: [329, 592],                  // valves: opens, closes in degrees after firing, open area in square metres
    ignite: [22, 62], heat: 1.92e6,                           // degrees before the top and degrees the fire lasts, joules per kilogram of charge
    stub: 0.36, pipe: { c: 640, rho: 0.34 }, collectors: null, // own pipe of a cylinder in metres (number, list or (i) => m); collectors: [{ side, at, length, area }]
    rated: 3000, leak: 0.0185,                                // rpm at take-off; air past the closed throttle, sets the idle
    governor: [1800, 3000],                                   // rpm of the lever's ends, null = fixed pitch
    blower: { max: 2.46, shape: x => 1 + 1.6 * x * x, ratio: 5.79, tones: [[16, 0.6, 0.12], [29, 0.35, 0.2], [1, 0.35, 0.05]] }, // bar, bar over speed, turns per crank turn, [tones per turn, share, haze]
    pop: 1, rough: 1,                                         // flames in the pipes on a closed throttle, 0 = none; unevenness
    prop: { blades: 4, diameter: 3.28, ratio: 0.477, coarse: 2.6, rate: 0.55, pitch: 0 },
    gears: [[21, 0.010, 0.1, 1], [42, 0.005, 0.1, 1], [34, 0.006, 0.12, 0]], metal: [1240, 2150, 3380, 4870, 6900], // [teeth per crank turn, strength, haze, louder under load]; ring of the block in Hz
    starter: { speed: 13, tones: null },                      // tones null = electric motor, see MOTOR; otherwise hz(w, engine) and [tones per hz, strength, haze]
    wind: { whistles: [[1180, 0.014, 0.35], [1530, 0.008, 0.4]] }, // Hz and strength at 150 m/s; null = another engine of this aircraft does it
    torn: null, // [strength at full load, middle in Hz, dull above Hz, loudness of the whole row at full load]: noise of the gas that tears as every puff leaves the pipe
    treble: [6500, 9500], deep: [170, 0.7], crack: [0.4, 4.2], // softness of the mouths, extra bass below Hz, steepness of the pulses at idle and full power
    level: { exhaust: 1, hiss: 1, valves: 1, gears: 1, blower: 1, starter: 1, prop: 1, swish: 1, wind: 1 },
  };
  // The electric starter of a Merlin, measured on the recording of a Merlin 66/266 at the Temora Aviation Museum (Wikimedia Commons, RR_Merlin_66-266.ogg):
  // a calm hum at 610 Hz that hardly cares about the single compressions, about as strong as everything else of the motor together and some 20 dB
  // below the barking engine. When the engine catches, it sinks to 575 Hz and is gone; it never climbs with the engine.
  const MOTOR = { level: 0.0046, hz: 610, sink: 0.06, pulse: 3, haze: 0.22, lines: [[1, 1], [0.5, 0.17], [1.5, 0.2], [2, 0.32], [2.5, 0.22]], colour: [-15, -15, -19, -13, -14, -18, -26] }; // lines: times hz, strength; colour: noise in dB per octave from 140 Hz
  const settings = o => {
    const p = Object.assign({}, USUAL, o); for (const k of ['pipe', 'blower', 'prop', 'starter', 'wind', 'level']) p[k] = o[k] === null ? null : Object.assign({}, USUAL[k], o[k]);
    const n = p.order.length, one = swept(p.bore, p.stroke), pace = p.pace = p.rated / 3000, flow = p.flow = one / MERLIN * pace, size = p.size = n * one / (12 * MERLIN); // all three are 1 for a Merlin
    p.full = p.rated * 314 / 3000; if (!p.idle) p.idle = 80 * pace; if (!p.valves && p.valves !== 0) p.valves = 2 * n;
    p.exhaust = [p.exhaust[0], p.exhaust[1], p.exhaust[2] || 0.0021 * flow]; p.intake = [p.intake[0], p.intake[1], p.intake[2] || 0.0021 * flow]; if (!p.pipe.area) p.pipe.area = 0.0026 * flow;
    if (!p.light) p.light = [110 * pace, 300 * pace, 0.55];
    if (!p.friction) p.friction = [150 * size, 1.05 * size, 60 * size, 0.0055 * size]; if (!p.inertia) p.inertia = 5.2 * size;
    // a propeller that takes just what the engine gives at take-off: measured torque of 27 litres over boost, less friction
    const pull = (bar, w) => 1400 * Math.pow(0.91 * bar, 0.88) - 150 - 1.05 * w - 0.0055 * w * w;
    if (!p.prop.load) p.prop.load = 0.0185 * size / (pace * pace) * (pull(Math.min(p.blower.max, p.blower.shape(1)), p.full) / pull(2.46, 314)) / (p.governor ? 1 : 1 + p.prop.coarse * p.prop.pitch);
    if (typeof p.starter.torque !== 'function') { const T = p.starter.torque === undefined ? 1150 * size : p.starter.torque, top = p.starter.speed; p.starter.torque = w => T * clamp(1 - w / top, 0, 1); }
    return p;
  };

  // volume, its slope and the two valves over one cycle; 0 = firing top dead centre, 720 degrees. Equal engines share them.
  const TABLES = {}, lift = (deg, [open, close, max]) => deg <= open || deg >= close ? 0 : max * Math.pow(Math.sin(Math.PI * (deg - open) / (close - open)), 1.15);
  const tables = o => {
    const key = [o.bore, o.stroke, o.rod, o.cr, o.exhaust, o.intake].join(); if (TABLES[key]) return TABLES[key];
    const area = Math.PI / 4 * o.bore * o.bore, VC = area * o.stroke / (o.cr - 1), r = o.stroke / 2, t = [0, 1, 2, 3].map(() => new Float64Array(N + 1));
    for (let i = 0; i <= N; i++) {
      const deg = i / N * 720, a = deg * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), q = Math.sqrt(o.rod * o.rod - r * r * s * s);
      t[0][i] = VC + area * (r * (1 - c) + o.rod - q); t[1][i] = area * (r * s + r * r * s * c / q); t[2][i] = lift(deg, o.exhaust); t[3][i] = lift(deg, o.intake);
    }
    return (TABLES[key] = t);
  };

  // Blades: a pressure pulse for each, sharper the faster the tips run. Useful for propeller turbines, too.
  class Propeller {
    constructor(sr, rng, o) {
      this.sr = sr; this.o = o; this.h = Array.from({ length: 14 }, () => ({ a: new Wander(rng, sr, 0.06), b: new Wander(rng, sr, 0.35), g: 0 })); this.pa = 0; this.swish = new NoiseBank(sr, rng, 180, 9000, 1, 1.0);
      this.blade = Array.from({ length: o.blades }, () => 1 + rng.gauss() * 0.05); this.sw = new Float32Array(B);
    }
    // shaft = turns per second of the propeller, speed of flight in m/s, load 0..1.3
    render(len, out, shaft, speed, load, g = 1, gs = 1) {
      const { sr, sw, h: P } = this, n = this.o.blades, tip = Math.hypot(shaft * Math.PI * this.o.diameter, speed) / 340, bp = shaft * n;
      const base = 0.33 * Math.pow(clamp(tip, 0, 1.05), 4.6) * load * g, fall = mix(1.5, 0.22, smooth(0.35, 0.98, tip));
      let pa = this.pa; const dp = shaft / sr;
      for (let k = 0; k < P.length; k++) { const h = P[k]; h.t = base * Math.exp(-fall * k) * Math.exp(0.20 * h.a.step() + 0.22 * h.b.step()); h.d = (h.t - h.g) / len; }
      this.swish.shape(f => Math.exp(-Math.pow(Math.log2(f / (900 + tip * 1800)), 2) * 0.28)); sw.fill(0); this.swish.add(sw, 0.030 * Math.pow(tip, 4.5) * 3 * gs, len);
      for (let j = 0; j < len; j++) {
        pa += dp; if (pa >= 1) pa -= 1; let v = 0; const w = pa * TAU, one = this.blade[(pa * n) | 0];
        for (let k = 0; k < P.length; k++) { const h = P[k]; h.g += h.d; if (h.g > 1e-6 && bp * (k + 1) < 9000) v += h.g * Math.sin(w * n * (k + 1) + k * 0.5); }
        v += Math.sin(w) * base * 0.05 + Math.sin(2 * w + 1) * base * 0.05;
        out[j] += v * one + sw[j] * (0.55 + 0.45 * Math.sin(w * n + 0.8));
      }
      this.pa = pa;
    }
  }

  class Piston {
    constructor(sim, options = {}) {
      const sr = this.sr = sim.sr, rng = this.rng = new Rng(sim.rng.next() * 1e6 | 0), o = this.o = settings(options), n = this.n = o.order.length, [VOL] = this.tab = tables(o);
      this.th = 0.13; this.w = 0; this.map = 1.013; this.thr = 0; this.want = 0; this.pitch = o.prop.pitch; this.rpmSet = o.governor ? o.governor[1] : o.rated;
      this.mags = false; this.magL = true; this.magR = true; this.fuel = true; this.starter = 0; this.prime = 0; this.warm = 0; this.lit = 0; this.canopy = 0; this.mot = 0;
      const F0 = v => new Float64Array(n).fill(v), tones = list => list.map(() => new Tone(sr, rng));
      this.m = F0(0); this.U = F0(0); this.q = F0(0); this.jit = F0(0); this.ph = F0(0); this.bias = F0(0); this.pop = F0(0); this.puff = F0(0); this.last = F0(0); this.got = F0(0);
      for (let i = 0; i < n; i++) {
        const deg = o.order[i][2]; this.ph[i] = 1 - (deg === undefined ? i / n : deg / 720);
        const V = VOL[Math.floor(((this.th + this.ph[i]) % 1) * N)]; this.m[i] = PA * V / (RG * 300); this.U[i] = this.m[i] * CV * 300; // everything at rest
        this.bias[i] = 1 + rng.gauss() * 0.035;
      }
      // Pipes: sound runs to the mouth, most of it is thrown back inverted. With collectors it first meets the other cylinders.
      const { c, area } = o.pipe, steps = m => Math.max(3, Math.round(m / c * sr)), stub = i => typeof o.stub === 'function' ? o.stub(i) : Array.isArray(o.stub) ? o.stub[i] : o.stub * (1 + (i * 7 % 6 - 2.5) * 0.03); // never all alike, or they ring as one
      this.len = Int32Array.from({ length: n }, (_, i) => steps(stub(i))); this.fw = Array.from(this.len, k => new Float64Array(k)); this.bk = Array.from(this.len, k => new Float64Array(k)); this.wi = new Int32Array(n);
      this.coll = o.collectors && o.collectors.map((q, k) => {
        const of = o.order.map((x, i) => x[3] === k ? i : -1).filter(i => i >= 0), S = q.area || area * Math.sqrt(of.length), len = steps(q.length || 1), all = of.length * area + S;
        return { of: Int32Array.from(of), side: q.side || 0, S, Z: c / S, ws: 2 * area / all, wb: 2 * S / all, fw: new Float64Array(len), bk: new Float64Array(len), len, g: 0, r: 0 };
      });
      // the mouths sit in a row: from the front or from behind their barks arrive one after the other
      const mouths = o.collectors ? o.collectors.map(q => [q.at || 0, q.side || 0]) : o.order; this.side = Int32Array.from(mouths, q => q[1]); this.along = mouths.map(q => q[0] / 340 * sr); this.um = new Float64Array(mouths.length);
      this.base = Math.ceil(Math.max(...this.along.map(Math.abs))) + 15; this.dl = new Float64Array(mouths.length).fill(this.base);
      const S = this.sides = Math.max(...this.side) + 1, per = f => Array.from({ length: S }, f);
      this.steep = per(() => new Steepen(64)); this.rms = per(() => 0.05); this.late = per(() => new Float64Array(B + 2 * this.base + 4)); this.out = per(() => new Float32Array(B)); this.deep = per(() => new OnePole().set(sr, o.deep[0])); this.ax = per(() => 0); this.vol = per(() => 4); this.top = per(() => o.treble.map(f => new OnePole().set(sr, f)));
      this.hiss = new Float64Array(S); this.hs = new Float64Array(S); this.nf = per(() => new SVF().set(sr, 1500, 0.6)); this.dc = per(() => 0); if (o.torn) { this.tr = new Rng(815); this.torn = per(() => ({ v: 0, g: 1, n: new SVF().set(sr, o.torn[1], 0.9), a: new OnePole().set(sr, o.torn[2]), b: new OnePole().set(sr, o.torn[2]) })); }
      // metal: every valve that closes knocks on the engine block
      this.metal = o.metal.map((f, i) => new SVF().set(sr, f, Math.max(4, 14 - i * 1.6))); this.knock = 0; this.vt = 0;
      this.gear = tones(o.gears); this.blower = tones(o.blower.tones); this.motor = o.starter.tones ? tones(o.starter.tones) : null; this.prop = new Propeller(sr, rng, o.prop);
      if (o.wind) { this.air = new NoiseBank(sr, rng, 60, 9000, 1, 1.0); this.whistle = tones(o.wind.whistles); }
      this.cur = { rpm: 0, flame: 0 }; this.rpmS = 0; this.trail = 0; this.popRate = 0; this.speed = 0;
    }

    control(n, v) {
      const g = this.o.governor;
      if (n === 'throttle') this.want = clamp(v, 0, 1);
      else if (n === 'rpm') { if (g) this.rpmSet = mix(g[0], g[1], clamp(v, 0, 1)); }
      else if (n === 'mags') this.mags = !!v;
      else if (n === 'magL') this.magL = !!v;
      else if (n === 'magR') this.magR = !!v;
      else if (n === 'fuel') this.fuel = !!v;
      else if (n === 'starter') this.starter = v ? 1 : 0;
      else if (n === 'prime') this.prime = Math.min(8, this.prime + 1);
      else if (n === 'canopy') this.canopy = v ? 1 : 0;
    }
    // warm and idling from one moment to the next
    run() { this.mags = true; this.starter = 0; this.w = this.o.idle; this.lit = this.warm = 1; this.map = 0.4; }
    // back on the ground after a flight with the throttle closed
    settle() { const w = this.o.idle; if (this.w > w && this.want < 0.12) { this.w = w; this.map = 0.4; this.thr = this.want; this.trail = 0; this.pitch = this.o.prop.pitch; } }
    // what page and drawing want to know
    look() { return { rpm: this.rpmS, boost: (this.map - 1.013) * 14.5, throttle: this.thr, phase: this.th * 2, flame: Math.min(1, this.cur.flame * 0.5), smoke: clamp((1 - this.lit) * (this.w > 5 ? 1 : 0), 0, 1), running: this.w * 60 / TAU > 350, starter: this.starter, pitch: this.pitch, temp: 15 + this.warm * 75 }; }

    step(dt, sim) {
      const o = this.o, rpm = this.w * 60 / TAU, rn = rpm / o.pace; this.rpmS += (rpm - this.rpmS) * 0.02; // rn = the same moment on a 3000 rpm engine
      this.thr += clamp(this.want - this.thr, -dt * 3.5, dt * 2.2);
      const x = clamp(this.w / o.full, 0.02, 1.1), a = o.leak + 0.006 * (1 - this.warm) + 1.6 * Math.pow(this.thr, 1.7);
      const top = Math.min(o.blower.max, o.blower.shape(x, this)), map = this.w < 1 ? 1.013 : top * a / (a + 0.16 * x);
      const close = map < this.map; this.map += (map - this.map) * (1 - Math.exp(-dt / (close ? 0.05 : 0.09)));
      if (rpm > 250) this.warm = Math.min(1, this.warm + dt / 25); else this.warm = Math.max(0, this.warm - dt / 240);
      this.lit += (smooth(o.light[0], o.light[1], rpm) - this.lit) * dt * o.light[2]; // every stumble helps the next cylinders to catch
      this.prime = Math.max(0, this.prime - dt * (rpm > 200 ? 0.5 : 0.01));
      // constant speed propeller: blades turn coarser as soon as the set speed is reached
      if (o.governor) { const over = (rpm - this.rpmSet) / 120; this.pitch = clamp(this.pitch + clamp(over, -1, 1) * dt * o.prop.rate, 0, 1); }
      // closing the throttle leaves rich mixture that lights up in the hot pipes
      this.trail = Math.max(this.trail * Math.exp(-dt / 1.6), close && rn > 1300 ? clamp((this.map - map) * 2.2, 0, 1) : 0);
      this.popRate = (this.trail * clamp((rn - 900) / 1200, 0, 1) * (this.mags ? 1 : 0) * smooth(1, 0.6, this.map) + (rn > 300 ? 0.02 * (1 - this.thr) * (rn < 1100 ? 1 : 0) : 0)) * o.pop;
      this.speed = sim.fly ? sim.fly.f.speed : sim.speed; this.cold = 1 - this.warm;
      this.sim = sim;
    }

    // chance that a cylinder catches, and how well it burns
    spark(i) {
      const rng = this.rng, both = (this.magL ? 1 : 0) + (this.magR ? 1 : 0), rough = this.o.rough;
      if (!this.mags || !both || (!this.fuel && this.prime < 0.5)) return 0;
      let good = 1, vary = mix(0.17, 0.035, smooth(0.35, 1.1, this.map));
      if (this.lit < 0.9) { // starting: only the primed cylinders catch, more and more of them
        const p = clamp(0.03 + this.prime * 0.075 + this.lit * 0.85 + this.warm * 0.35, 0, 0.97); if (Math.abs(rng.next()) > p) return 0; good = mix(0.75, 1, this.lit); vary = 0.24;
      } else if (this.map < 0.5 && Math.abs(rng.next()) < (0.022 + 0.03 * this.cold) * rough) return 0.12; // the odd missed beat at idle
      if (both === 1) good *= 0.94;
      return Math.max(0, good * this.bias[i] * (1 + rng.gauss() * vary * rough));
    }

    // em: the exhaust sides first, then propeller, engine block and, if this engine has the wind, the airframe
    render(len, em) {
      const { sr, rng, m, U, q, ph, jit, fw, bk, wi, um, pop, puff, last, got, out: outs, o, n: count, coll, side, sides, hiss, hs, late, base, dl } = this, [VOL, DV, EX, IN] = this.tab, lens = this.len, lv = o.level, dt = 1 / sr, inv = 1 / TAU / 2, map = Math.max(0.12, this.map) * 1e5, Ti = 335;
      const mech = em[sides + 1].buf, { c, rho, area: S } = o.pipe, Zm = c / S, mmax = 1.5 * rho * c * S, far = sr / (4 * Math.PI) / REF, Zi = 2e5 / o.flow; // far: pressure one metre away from a changing mass flow
      const start = this.starter, crank = o.starter.torque, prop = o.prop.load * (1 + o.prop.coarse * this.pitch) * (1 - clamp(this.speed / 260, 0, 0.45)), nf = this.nf, spread = mix(7, 1.5, this.thr), roar = HISS * lv.hiss;
      const [f0, f1, f2, f3] = o.friction, [early, burn] = o.ignite, J = o.inertia, heat = o.heat, cold = this.cold; let th = this.th, w = this.w, kn = this.knock, flame = 0; const inside = this.sim.views[this.sim.view].inside;
      for (let s = 0; s < sides; s++) { this.ax[s] += ((inside ? -1 : em[s].ax) - this.ax[s]) * 0.06; outs[s].fill(0); } for (let i = 0; i < dl.length; i++) dl[i] = base - this.along[i] * this.ax[side[i]];
      for (let j = 0; j < len; j++) {
        let torque = 0; for (let s = 0; s < sides; s++) hs[s] = 0;
        const deg = w * dt * 57.29578;
        for (let i = 0; i < count; i++) {
          let x = th + ph[i]; x -= Math.floor(x); const k = x * N, a = k | 0, t = k - a;
          const V = VOL[a] + (VOL[a + 1] - VOL[a]) * t, dV = DV[a] + (DV[a + 1] - DV[a]) * t;
          let mi = m[i], u = U[i]; const p = (G - 1) * u / V, T = u / (mi * CV);
          if (last[i] < 0.9 && x >= 0.9) { q[i] = this.spark(i) * mi * heat; jit[i] = Math.round(rng.gauss() * spread); } // the next power stroke draws its luck
          last[i] = x;
          const xa = (((x > 0.9 ? a - N : a) + jit[i]) * 0.5 + early) / burn; // half a degree per table step
          if (xa > 0 && xa < 1 && q[i] > 0) u += q[i] * xa * xa * Math.exp(-6.9 * xa * xa * xa) * 0.3339 * (62 / burn) * deg;
          u -= p * dV * w * dt + Math.max(0, T - 420) * mi * CV * (3 + w * 0.045) * dt;
          // Exhaust valve into the pipe, solved together with the wave in it so that nothing chatters:
          // pressure left over = wave resistance * flow + valve resistance * flow squared
          const ae = EX[a] + (EX[a + 1] - EX[a]) * t, g = wi[i], back = bk[i][g]; let flow = 0;
          if (ae > 1e-7) {
            const D = p - PA - 1.86 * back, up = D > 0, r0 = up ? mi / V : rho, K = 1 / (2 * r0 * ae * ae * 0.5), Z = Zm + G * RG * T * dt / V;
            flow = 2 * D / (Z + Math.sqrt(Z * Z + 4 * K * (up ? D : -D))); const mx = 0.67 * ae * 0.7 * p / Math.sqrt(RG * T); if (flow > mx) flow = mx;
            u -= flow * CP * (up ? T : 800) * dt; mi -= flow * dt;
          }
          const ai = IN[a] + (IN[a + 1] - IN[a]) * t;
          if (ai > 1e-7) {
            const q0 = (G - 1) * u / V, D = map - q0, up = D > 0, K = 1 / (2 * (up ? map / (RG * Ti) : mi / V) * ai * ai * 0.5), Z = Zi + G * RG * T * dt / V, f = 2 * D / (Z + Math.sqrt(Z * Z + 4 * K * (up ? D : -D)));
            u += f * CP * (up ? Ti : T) * dt; mi += f * dt;
          }
          if (mi < 2e-5) mi = 2e-5; if (u < mi * CV * 220) u = mi * CV * 220;
          m[i] = mi; U[i] = u; torque += (p - PA) * dV;
          if (pop[i] > 0 || puff[i] > 1e-5) { puff[i] += 0.03 * (pop[i] - puff[i]); flow += puff[i]; pop[i] *= 0.968; if (pop[i] < 1e-3) pop[i] = 0; } // a flame needs a moment to grow
          flow /= 1 + Math.abs(flow) / mmax;
          const out = back * 0.86 + Zm * flow, arrive = fw[i][g]; fw[i][g] = out;
          if (coll) { got[i] = arrive; continue; }
          const refl = -0.72 * arrive; bk[i][g] = bk[i][g] * 0.25 + refl * 0.75; if (++wi[i] >= lens[i]) wi[i] = 0;
          const v = (arrive - refl) / Zm, d = v - um[i]; um[i] = v; const M = v / (rho * c * S), h = M > 0 ? M * M * M : 0;
          const y = j + dl[i], k0 = y | 0, fr0 = y - k0, z = late[side[i]]; z[k0] += d * (1 - fr0); z[k0 + 1] += d * fr0; hs[side[i]] += h;
        }
        if (coll) for (let k = 0; k < coll.length; k++) { // pipes that meet: one common pressure, every pipe takes its share back
          const P = coll[k], of = P.of, g = P.g, b = P.bk[g]; let sum = 0; for (let e = 0; e < of.length; e++) sum += got[of[e]];
          const pj = P.ws * sum + P.wb * b; for (let e = 0; e < of.length; e++) { const i = of[e]; bk[i][wi[i]] = pj - got[i]; if (++wi[i] >= lens[i]) wi[i] = 0; }
          const arrive = P.fw[g], refl = -0.72 * arrive; P.fw[g] = (pj - b) * 0.97; P.bk[g] = P.r = P.r * 0.25 + refl * 0.75; if (++P.g >= P.len) P.g = 0;
          const v = (arrive - refl) / P.Z, d = v - um[k]; um[k] = v; const M = v / (rho * c * P.S), h = M > 0 ? M * M * M * P.S / S : 0;
          const y = j + dl[k], k0 = y | 0, fr0 = y - k0, z = late[P.side]; z[k0] += d * (1 - fr0); z[k0 + 1] += d * fr0; hs[P.side] += h;
        }
        // the mouths as they breathe, plus the tearing sound of the hot gas jets
        let glow = 0; for (let s = 0; s < sides; s++) { hiss[s] += 0.3 * (hs[s] - hiss[s]); nf[s].run(rng.next()); outs[s][j] += late[s][j] * far + nf[s].bp * hiss[s] * roar; glow += hiss[s]; }
        flame += glow;
        // crankshaft
        const fr = (f0 + f1 * w + (cold * f2)) * (w > 0.4 ? 1 : w / 0.4), st = start ? crank(w, dt, this) : 0;
        w += (torque + st - fr - prop * w * w - f3 * w * w) / J * dt; if (w < 0) w = 0;
        th += w * dt * inv; if (th >= 1) th -= 1;
      }
      this.th = th; this.w = w; const rpm = w * 60 / TAU, rn = rpm / o.pace, load = this.map;
      if (Math.abs(rng.next()) < this.popRate * 0.11 * len / 128) { const i = Math.abs(rng.next()) * (count - 0.01) | 0; pop[i] += mix(0.15, 0.85, Math.abs(rng.next())) * clamp(rn / 1800, 0.25, 1) * (rn < 1100 ? 0.12 : 0.6) * o.flow; }
      for (let s = 0; s < sides; s++) { // exhaust side by side: exaggerate steep fronts, take out the slow drift
        const z = late[s]; z.copyWithin(0, len); z.fill(0, z.length - len);
        const b = outs[s], [t1, t2] = this.top[s], t3 = this.deep[s], low = o.deep[1]; for (let j = 0; j < len; j++) { const v = t2.run(t1.run(b[j])); b[j] = v + low * t3.run(v); } // broad mouths carry deep tones better
        let e = 0; for (let j = 0; j < len; j++) e += b[j] * b[j]; this.rms[s] += (Math.sqrt(e / len) - this.rms[s]) * 0.02; this.steep[s].run(b, mix(o.crack[0], o.crack[1], smooth(0.5, 1.8, this.map)) / Math.max(0.02, this.rms[s]));
        if (this.torn) { // It flickers with the puffs of its own row. Recordings of flying Merlins: three times per turn of the crank, never in step with the propeller blades.
          const q = this.torn[s], k = o.torn[0] * smooth(0.4, 1.6, this.map) / Math.max(0.004, this.rms[s]), g0 = q.g, g1 = q.g = mix(1, o.torn[3] || 1, smooth(0.4, 1.6, this.map)); let v = q.v;
          for (let j = 0; j < len; j++) { const a = Math.abs(b[j]); v = a > v ? v + (a - v) * 0.25 : v * 0.985; q.n.run(this.tr.next()); b[j] = (b[j] + q.b.run(q.a.run(q.n.bp * v * v * k))) * (g0 + (g1 - g0) * j / len); } q.v = v;
        }
        let d = this.dc[s]; const to = em[s].buf; // from idle to full power a real one gains 25 dB; a little less keeps the idle audible in a living room
        const g0 = this.vol[s], g1 = this.vol[s] = g0 + (2.7 * Math.pow(clamp(this.rms[s], 0.004, 0.08) / 0.0376, -0.3) - g0) * 0.01, g2 = g1 * lv.exhaust; for (let j = 0; j < len; j++) { d += 0.0011 * (b[j] - d); to[j] += (b[j] - d) * g2; } this.dc[s] = d;
      }

      // valve gear: every valve knocks once in two turns, gears whine, the blower sings
      const rate = rpm / 120 * o.valves, lvl = Math.pow(clamp(rpm / o.rated, 0, 1.1), 1.35), gv = 0.075 * lv.valves, metal = this.metal;
      this.vt += rate * len / sr; let hit = 0; while (this.vt > 1) { this.vt -= 1; hit += 1; }
      const at = hit ? Math.abs(rng.next()) * (len - 1) | 0 : -1, hv = lvl * (0.5 + Math.abs(rng.next()));
      for (let j = 0; j < len; j++) {
        kn *= 0.965; if (j === at) kn += hv * hit; const e = rng.next() * kn + (j === at ? hv * 2.5 : 0); let v = 0;
        for (let k = 0; k < metal.length; k++) { metal[k].run(e); v += metal[k].bp * (1 - k * 0.12); }
        mech[j] += v * gv;
      }
      this.knock = kn; const cr = rpm / 60;
      o.gears.forEach(([teeth, g, haze, more], k) => this.gear[k].add(mech, cr * teeth, g * lvl * (more ? 0.4 + load * 0.5 : 1) * lv.gears, haze));
      const blow = cr * o.blower.ratio, bl = Math.pow(clamp(rpm / o.rated, 0, 1.1), 3) * 0.02 * lv.blower;
      o.blower.tones.forEach(([per, g, haze], k) => this.blower[k].add(mech, blow * per, bl * g, haze));
      if (start || this.mot > 0.002) {
        this.mot += ((start ? (this.motor ? 1 : 1 - smooth(380, 620, w * 60 / TAU)) : 0) - this.mot) * 0.03; // the electric one lets go as soon as the engine runs by itself
        if (this.motor && !this.motor.length) { /* the aircraft makes the sound itself */ } else if (this.motor) { const f = o.starter.hz(w, this); o.starter.tones.forEach(([per, g, haze], k) => this.motor[k].add(mech, f * per, g * this.mot * lv.starter, haze)); }
        else {
          if (!this.whirr) { const own = new Rng(4711); this.whirr = new NoiseBank(sr, own, 140, 9000, 2, 1.3); this.hum = MOTOR.lines.map(() => new Tone(sr, own)); this.drift = new Wander(own, sr, 0.4); }
          const squeeze = 0.5 - 0.5 * Math.cos(this.th * o.order.length * TAU), g = MOTOR.level * this.mot * lv.starter * Math.pow(10, MOTOR.pulse * (squeeze - 0.5) / 20), hz = MOTOR.hz * (1 + 0.006 * this.drift.step()) * (1 - MOTOR.sink * smooth(150, 520, w * 60 / TAU));
          this.whirr.shape(f => { const x = clamp(Math.log2(f / 140), 0, 5.999), k = x | 0, c = MOTOR.colour; return g * Math.pow(10, (c[k] + (c[k + 1] - c[k]) * (x - k)) / 20); }); this.whirr.add(mech, 1, len);
          MOTOR.lines.forEach(([m, s], k) => this.hum[k].add(mech, hz * m, s * g, MOTOR.haze));
        }
      }

      this.prop.render(len, em[sides].buf, rpm / 60 * o.prop.ratio, this.speed, clamp(0.3 + this.map * 0.45, 0, 1.3), lv.prop, lv.swish); if (o.wind) this.airflow(len, em[sides + 2].buf);
      this.cur.rpm = rpm; this.cur.flame += (flame / len - this.cur.flame) * 0.2;
    }

    // wind over the airframe; at speed open gun ports and radiators whistle
    airflow(len, out) {
      const v = this.speed / 150, g = this.o.level.wind; if (v < 0.05) return;
      this.air.shape(f => 1 / (1 + Math.pow(f / 900, 1.1))); this.air.add(out, 0.030 * v * v * v * g, len);
      this.o.wind.whistles.forEach(([hz, l, haze], k) => this.whistle[k].add(out, hz * v, l * v * v * v * v * g, haze, len));
    }
  }
  Piston.vee = vee; Piston.radial = radial;
  Object.assign(F, { Piston, Propeller });
})(FlightSound);
