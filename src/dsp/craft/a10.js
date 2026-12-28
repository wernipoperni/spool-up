// Fairchild Republic A-10C: two General Electric TF34 high on the tail, a small turbine between them, and the gun the aircraft is built around.
(F => {
  'use strict';
  const { clamp, mix, smooth, db, Rng, Wander, Allpass, SVF, NoiseBank, Tone, Lobe, LARGE, Emitter, Turbofan, Burst, lerp, roarOf, drowned } = F;

  // Sources: 100 % = 7,400 and 17,820 rpm, at most 7,300 and 17,710: EASA data sheet IM.E.233 (CF34-1 and -3, the civil twin). One fan stage of 44 inches, 14 compressor and 4 fan turbine stages:
  // GE data sheets, Wikipedia (TF34). Bypass 6, 9,065 lb of thrust, 16.26 x 17.53 m, 13.8 t, 706 km/h at sea level, cruise 560 km/h, engines up there against dirt from rough strips: Wikipedia (A-10).
  // Left engine first, moving the throttle from OFF to IDLE is all it takes (air, spark and fuel come by themselves), start cycle ends at 56 % core, 550 C at idle: checklists and forum quotes of
  // the manual for the DCS simulator. Noise: 99.9 dB against 117.3 dB for the F-4 (US Air Force figures quoted by the Boise Guardian, conditions not given), F-16 nine dB louder (Air & Space Forces).
  // Gun: seven barrels, half a second to full speed, 50 rounds in the first second, then 65 a second, 1,010 m/s, bursts of one or two seconds, igniters on while it fires: Wikipedia, fourmilab.ch.
  // Measured in a film of a whole start, second by second: small turbine, flame hum, every whine, the overshoot. The lines at idle are solved within 3 Hz: 28 fan blades at 32.96 turns a second
  // (26.7 %), 30 and 38 blades in the first two core rows at 190.87 (64.3 %), everything else is 30, 38, 60 or 68 times the core plus or minus 28, 56, 84, 112 times the fan. During the start a third
  // row of 44. Film of a low pass: the howl is no single tone, it is a chord of the fan shaft, orders 12, 14, 16, 20, 22, 25, 26, 28, 30, at 5,000 rpm. Gun: comb, colour, echo from three films.
  // Worked out: tips of the fan pass Mach 1 at 78 %, jets of about 270 m/s, course of every shell (its speed loss is set so that 1,220 m take 1.2 s), its crack and its thud, Doppler of the gun.
  // Estimated: 28 % as the speed the air alone can reach, coasting down, exhaust temperature at full power, everything about full power beside the aircraft, sound of the hits and of the gun inside.
  const TF34 = {
    rpm1: 7400, rpm2: 17820, idle2: 0.6428, max1: 0.985, max2: 0.99,
    map: [[0, 0], [0.10, 0.008], [0.20, 0.036], [0.24, 0.058], [0.308, 0.100], [0.40, 0.135], [0.47, 0.157], [0.533, 0.184], [0.571, 0.202], [0.613, 0.231], [0.638, 0.258], [0.6428, 0.2673], [0.72, 0.40], [0.80, 0.57], [0.88, 0.755], [0.94, 0.89], [0.99, 0.985]],
    // the howl: strength of every shaft tone in the film, dB, the blades themselves are number 28
    fan: { blades: 28, dia: 1.118, orders: k => ({ 8: -11, 9: -13, 10: -10, 11: -12, 12: -6, 13: -14, 14: -7, 15: -16, 16: -8, 18: -13, 20: -2, 22: -7, 24: -11, 25: 0, 26: -3, 28: -2, 30: -5, 32: -17, 34: -17, 36: -17, 40: -16, 44: -14, 56: -18 }[k] || -26) },
    booster: 0, core: { blades: [], mix: [] }, turbine: [97, 113], gear: 27,
    starter: { ratio: 1, blades: 1, teeth: 1 }, motor: 0, motorTau: 10, cutout: 0.56, minFuel: 0.18, lightDelay: 0.8,
    spool: 0.02, accel: 0.095, decel: 0.10, leverCurve: 0.70, fanLag: 0.55, coast: 9, drag: 0.075, egt: [515, 830],
    jet: { speed: 270, peak: [92, 74], hump: [0.95, 1.05], peak2: 330, finePeak: 1000, shift: [0.03, 0.03] },
    lv: { fan: 0.013, buzz: 0, booster: 0, core: 0, shaft: 0.006, inlet: 0.036, starter: 0, growl: 0.010, fine: 0.070, jet: 0.155, turbine: 0.008, light: 0.026, abBang: 0, howl: 0, hum: 0.098, shout: 0.028, rows: 0.0052, breath: 0.0107 },
  };
  // --- the start, read from the film: share of full speed the core gains in a second, first on the air of the small turbine alone, then with the fire ---
  const CRANK = [[0, 0.0245], [0.08, 0.0235], [0.15, 0.0170], [0.20, 0.0120], [0.24, 0.0075], [0.28, 0], [0.45, -0.03]], CLIMB = [[0.20, 0.0120], [0.36, 0.0125], [0.42, 0.0145], [0.47, 0.0160], [0.52, 0.0185], [0.57, 0.0198], [0.61, 0.0225], [0.65, 0.0190]];
  // The hum of the young flame: one line that carries the whole engine for ten seconds, from 60 Hz up to where it frays and dissolves. Pitch by core speed, for each engine its own.
  const HUM = [[[0.222, 59.5], [0.236, 60], [0.259, 63], [0.2725, 66], [0.285, 70], [0.298, 73], [0.310, 76], [0.323, 81], [0.335, 86], [0.349, 92], [0.374, 100], [0.40, 106], [0.43, 111]],
    [[0.222, 62], [0.234, 62], [0.245, 64], [0.256, 66], [0.267, 71], [0.279, 75], [0.290, 84], [0.301, 88], [0.312, 93], [0.324, 96], [0.335, 99], [0.346, 102], [0.368, 106], [0.380, 110], [0.402, 114]]];
  const HUMS = [[0.20, 0.7], [0.235, 1], [0.335, 1], [0.352, 0.62], [0.375, 0.34], [0.41, 0.12], [0.45, 0]], FRAY = [[0.22, 0.05], [0.32, 0.08], [0.345, 0.30], [0.365, 0.62], [0.40, 0.92]];
  // the whines at idle: times the core, times 28 fan blades, dB
  const LINES = [[30, 0, 0], [30, 1, 1], [38, 0, -6.5], [30, 2, -6.5], [30, -1, -5.5], [38, -1, -8.5], [38, 1, -10], [30, 3, -12.5], [30, 4, -13], [38, 2, -15], [60, -1, -10.5], [60, 0, -15], [60, 1, -11.5]];
  const third = list => list.map(([f, v]) => [Math.log2(f), v]), colour = (t, f) => db(lerp(t, Math.log2(f)));
  const BREATH = third([[62, -22], [99, -17], [125, -13], [198, -12], [315, -13], [500, -13], [630, -10], [794, -8.5], [1000, -5.5], [1260, -3], [1587, -2.5], [2000, -1], [2520, 0], [3175, -1], [4000, -4.5], [5040, -5.5], [6350, -6.5], [8000, -8.5], [10079, -12.5], [12699, -20]]); // air at idle
  const RUSH = third([[62, -21], [99, -17], [125, -12.5], [198, -10], [250, -8], [397, -6], [500, -5], [630, -3.5], [1000, -3], [1587, -2], [2520, -2], [4000, -1], [5040, -2], [6350, -1.5], [8000, -3.5], [10079, -8.5], [12699, -13]]); // the small turbine

  class Tf34 extends Turbofan {
    constructor(sim, o) {
      super(sim, Object.assign({}, TF34, o)); const sr = sim.sr, r = this.rng, T = () => new Tone(sr, r); this.sim = sim; this.rows = LINES.map(T); this.first = T(); this.hums = [T(), T(), T()]; this.whiff = [new Lobe(sr, r, LARGE, 0.06, 0.5), new Lobe(sr, r, LARGE, 0.05, 0.4)];
      this.breath = new NoiseBank(sr, r, 62, 13000, 3, 3); this.waft = [new Wander(r, sr, 0.08), new Wander(r, sr, 0.7)]; this.phase = 1; this.pace = 1; this.n = 0; // phase: 1 = on its way to idle, 2 = shot past it, 0 = follows the lever
    }
    warm() { super.warm(); this.phase = 0; }
    settle() { super.settle(); if (this.running) this.phase = 0; }
    get calm() { return this.running && this.phase === 0; }

    step(dt, sim) {
      const o = this.o, n = this.n2, m = this.n1, idle = o.idle2; super.step(dt, sim); const pulled = this.starter;
      if (!this.lit) { this.phase = 1; if (pulled) this.n2 = Math.max(0, n + lerp(CRANK, n) * this.air * this.pace * dt); }
      else if (this.phase === 1) { const own = pulled ? 1 : smooth(0.42, 0.56, n); this.n2 = n + (lerp(CLIMB, n) * own - 0.014 * (1 - own)) * this.pace * dt; if (this.n2 >= idle * 1.0101) this.phase = 2; }
      else if (this.phase === 2) { this.n2 = n + (idle - n) * dt / 0.75; if (this.n2 - idle < 0.0003 || this.lever > 0.03) this.phase = 0; } // measured: 1 % too fast, back within three seconds
      if (pulled || this.lit && this.phase) this.n1 = m + (lerp(o.map, this.n2) - m) * Math.min(1, dt * 4);
    }

    // The voice of the A-10. The blade tips run just about as fast as sound, every blade a hair different, and instead of one tone the whole shaft sings.
    buzz(out, len, f1) { return super.buzz(out, len, f1, this.o.lv.shout * lerp([[0.36, 0], [0.46, 0.10], [0.56, 0.45], [0.66, 0.95], [0.74, 1], [0.86, 0.80], [1, 0.55]], this.n1) * (this.sim.fly ? 2.35 : 0.7) * Math.exp(0.10 * this.gust.v), 0.667); } // how far it stands out is measured in flight; standing still, with calmer air at the inlet, estimated

    render(len, inlet, nozzle) {
      const n1 = this.n1, n2 = this.n2, o = this.o, lv = o.lv, f1 = n1 * o.rpm1 / 60, f2 = n2 * o.rpm2 / 60, h = this.heat, full = smooth(0.35, 0.9, n1), young = this.lit && this.phase === 1; super.render(len, inlet, nozzle);
      const g = lv.rows * lerp([[0.05, 0], [0.15, 0.35], [0.25, 0.62], [0.45, 0.9], [0.643, 1], [0.72, 0.95], [0.82, 0.55], [0.92, 0.22], [1, 0.12]], n2), late = 0.10 + 0.90 * smooth(0.45, 0.52, n2), early = 1 + 0.7 * (1 - smooth(0.45, 0.62, n2));
      LINES.forEach(([k, b, v], i) => { const hz = Math.abs(k * f2 + b * 28 * f1); this.rows[i].add(inlet, hz, g * db(v) * (k === 38 ? early : late) * (1 - smooth(11500, 16000, hz)), 0.14 + 0.3 * full, len); });
      this.first.add(inlet, f2 * 44, lv.rows * lerp([[0.06, 0], [0.15, 0.45], [0.24, 0.8], [0.35, 0.85], [0.375, 0.3], [0.40, 0]], n2), 0.14, len);
      // flame hum with its triple
      const on = young ? Math.min(1, h * 1.8) : 0, a = lv.hum * on * lerp(HUMS, n2), w = lerp(o.hum, n2) * (1 + 0.004 * this.gust2.v), fray = lerp(FRAY, n2);
      this.hums[0].add(nozzle, w, a, fray, len); this.hums[1].add(nozzle, w * 2, a * 0.06, 0.2, len); this.hums[2].add(nozzle, w * 3, a * 0.36 * (1 - smooth(0.318, 0.345, n2)), 0.10, len);
      const push = this.air * (this.lit ? 0.55 : 1) * smooth(0, 0.1, n2 + 0.05); this.whiff[0].add(nozzle, 330, 0.0135 * push, 0.16); this.whiff[1].add(inlet, 620, 0.0085 * push, 0.16); // cold air through the engine while the small turbine turns it
      if ((this.n++ & 7) === 0) this.breath.shape(f => lv.breath * smooth(0.02, 0.267, n1) * (0.35 + 0.65 * h) * (1 - 0.55 * full) * colour(BREATH, clamp(f / Math.pow(Math.max(n1, 0.05) / 0.267, 0.3), 62, 12600)) + 0.0045 * smooth(0.35, 0.72, n1) * (1 + 0.45 * smooth(0.74, 1, n1)) * h * Math.exp(-0.55 * Math.pow(Math.log2(f / (2350 * n1 / 0.7)), 2)));
      this.breath.add(inlet, Math.exp(0.08 * this.waft[0].step() + 0.06 * this.waft[1].step()), len);
    }
  }

  // --- the small turbine high in the tail: whines that shoot up out of hearing, a hot rumble near 220 Hz as it lights, a hum that climbs from 51 to 82 Hz, then nothing but rush ---
  class Small {
    constructor(sim, rng) { const sr = sim.sr, T = () => new Tone(sr, rng), K = () => new Burst(sr, rng); this.t = 0; this.on = false; this.g = 0; this.count = 0; this.whine = [T(), T(), T()]; this.rumble = [T(), T()]; this.hum = [T(), T()]; this.line = [T(), T(), T()]; this.rush = new NoiseBank(sr, rng, 62, 13000, 3, 3); this.puff = new Lobe(sr, rng, LARGE, 0.05, 0.4); this.relay = K(); this.boom = K(); this.life = [0.07, 0.7].map(s => new Wander(rng, sr, s)); }
    get n() { return this.on ? lerp([[0, 0], [1, 0.12], [3, 0.42], [5, 0.62], [8, 0.80], [15, 0.97], [18, 1]], this.t) : Math.min(1, this.g); }
    get ready() { return this.on && this.t > 17.5; }
    step(dt, on, load) {
      if (on && !this.on) { this.t = 0; this.relay.hit(0.045, 520, 1.3, 0.001, 0.035, 0.7); } this.on = on; const was = this.t; if (on) this.t += dt; if (on && was < 1.6 && this.t >= 1.6) this.boom.hit(0.050, 150, 0.6, 0.04, 0.3, 0.7);
      const want = on ? lerp([[0, 0], [0.6, 0.03], [2, 0.10], [5, 0.30], [9, 0.66], [14, 0.92], [18, 1]], this.t) * (1 + 0.10 * load) : 0; this.g += (want - this.g) * Math.min(1, dt * (on ? 4 : 0.75));
    }
    render(out, len) {
      const g = this.g, t = this.t, on = this.on ? 1 : 0, up = 900 + 13500 * smooth(0, 9.5, t), v = 0.0060 * on * smooth(0, 1, t) * (1 - smooth(4.5, 8.5, t));
      [[1, 1], [0.62, 0.55], [0.34, 0.45]].forEach(([k, q], i) => this.whine[i].add(out, up * k, v * q * (1 - smooth(10500, 14500, up * k)), 0.22, len));
      const r = 0.034 * on * lerp([[0.9, 0], [2.2, 1], [5.5, 1], [8, 0.45], [12, 0]], t), f = lerp([[1, 210], [3, 218], [5, 232], [8, 238], [12, 246]], t); this.rumble[0].add(out, f, r, 0.45, len); this.rumble[1].add(out, f * 0.93, r * 0.5, 0.95, len);
      const a = 0.0050 * on * lerp([[7, 0], [8, 0.8], [13, 1], [15.3, 0.9], [16.6, 0]], t), w = lerp([[7.5, 51], [15.5, 82]], t); this.hum[0].add(out, w, a, 0.12, len); this.hum[1].add(out, w * 2, a * 0.12, 0.2, len);
      const s = smooth(12, 18, t) * on; this.line[0].add(out, 566, 0.0012 * s, 0.10, len); this.line[1].add(out, 1132, 0.0005 * s, 0.15, len); this.line[2].add(out, 2355, 0.0005 * s, 0.12, len);
      if ((this.count++ & 7) === 0) this.rush.shape(q => 0.0082 * g * colour(RUSH, q)); if (g > 1e-4 || this.rush.g[9] > 1e-6) this.rush.add(out, Math.exp(0.09 * this.life[0].step() + 0.06 * this.life[1].step()), len);
      this.puff.add(out, 90, 0.0026 * g, 0.25); this.relay.add(out, len); this.boom.add(out, len);
    }
  }

  // --- the gun ---
  const BURST = 2.0, SOUND = 340, SLOWS = 4500, TARGET = [76, 28], OPENS = 950; // seconds of one burst; m/s; metres; target in metres ahead of you and to your left; how far away the aircraft opens fire
  const flight = (d, v) => SLOWS / v * (Math.exp(d / SLOWS) - 1); // seconds a shell needs for d metres
  class Gun {
    constructor(sr, rng) { this.sr = sr; this.r = rng; this.on = false; this.t = 0; this.due = 0; this.k = 0; this.fired = []; this.each = Array.from({ length: 7 }, () => [1 + 0.16 * rng.next(), 1 + 0.10 * rng.next()]); this.raw = new Float32Array(128); this.smear = [[41, 0.55], [97, -0.5], [173, 0.45]].map(([n, k]) => new Allpass(Math.round(n * sr / 48000), k)); }
    fire() { if (this.on) return false; this.on = true; this.t = 0; this.due = 0.8; return true; }
    render(len, shot) { // one blast per round, a different barrel each time; fills raw
      const { raw, sr, r } = this, dt = 1 / sr; raw.fill(0);
      for (let j = 0; j < len; j++) {
        if (this.on) { this.t += dt; this.due += 65 * Math.min(1, this.t / 0.46) * dt; if (this.due >= 1) { this.due -= 1; const [a, w] = this.each[this.k = (this.k + 1) % 7]; this.fired.push({ t: -Math.abs(r.next()) * 0.0009, a: a * (1 + 0.10 * r.next()), w: 0.0019 * w }); shot(j * dt); } if (this.t > BURST) this.on = false; }
        for (const q of this.fired) { q.t += dt; if (q.t < 0) continue; const x = q.t / q.w; raw[j] += q.a * ((1 - x) * Math.exp(-x) + 0.12 * r.next() * Math.exp(-q.t / 0.0060)); }
      }
      while (this.fired.length && this.fired[0].t > 0.03) this.fired.shift();
    }
  }
  // What woods, buildings and slopes throw back: nine late copies, dull and smeared, so that the burst rolls on for two or three seconds after its hard end.
  class Echo {
    constructor(sr, rng) { this.r = rng; this.env = 0; this.size = 1 << Math.ceil(Math.log2(sr * 2.6)); this.b = new Float32Array(this.size); this.i = 0; this.left = 0; this.sr = sr; this.lp = 0; this.taps = [[0.17, 0.95], [0.30, 0.8], [0.46, 0.75], [0.67, 0.6], [0.91, 0.5], [1.22, 0.37], [1.57, 0.26], [1.98, 0.17], [2.45, 0.10]].map(([t, g]) => [Math.round(t * sr), g]); this.soft = [[1117, 0.6], [1693, -0.55], [467, 0.5]].map(([n, k]) => new Allpass(Math.round(n * sr / 48000), k)); }
    clear() { this.b.fill(0); this.left = 0; }
    add(raw, on, out, g, len) {
      if (on) this.left = this.sr * 3.4 | 0; if (this.left <= 0) return; this.left -= len; const { b, taps, soft } = this, m = this.size - 1, k = 1 - Math.exp(-2 * Math.PI * 620 / this.sr);
      for (let j = 0; j < len; j++) { const x = on ? raw[j] : 0; this.env += (Math.abs(x) - this.env) * 0.004; b[this.i] = 0.22 * x + 2.4 * this.env * this.r.next(); let v = 0; for (const [d, a] of taps) v += b[(this.i - d) & m] * a; this.i = (this.i + 1) & m; for (const q of soft) v = q.run(v); this.lp += (v - this.lp) * k; out[j] += this.lp * g; }
    }
  }
  // What arrives at the target: every shell drags its own little sonic boom along, then it hits the ground.
  class Shells {
    constructor(sr, rng) { this.sr = sr; this.r = rng; this.air = []; this.now = []; this.thud = [0, 1, 2].map(() => ({ a: new SVF().set(sr, 74, 1.1), b: new SVF().set(sr, 175, 0.9), c: new SVF().set(sr, 640, 0.55), d: new SVF().set(sr, 2600, 0.6), e: 0, dirt: 0, kick: 0 })); }
    render(t0, len, crack, ground) {
      const { sr, r } = this, dt = 1 / sr; for (const o of this.thud) o.kick = 0;
      if (this.air.length) this.air = this.air.filter(q => { if (q.at > t0 + len * dt) return true; if (q.crack) this.now.push({ t: t0 - q.at, a: q.a, w: 0.00085 * (1 + 0.15 * r.next()), gap: 0.0012 + 0.0016 * Math.abs(r.next()) }); else { const o = this.thud[q.where]; o.kick += q.a; o.e = Math.min(2.2, o.e + q.a); o.dirt = Math.min(1.5, o.dirt + 0.16 * q.a); } return false; });
      for (const q of this.now) for (let j = 0; j < len; j++) { const t = q.t += dt; if (t < 0) continue; const x = t / q.w, y = (t - q.gap) / q.w; crack[j] += q.a * ((x < 1 ? (1 - 2 * x) * Math.min(1, x * 14) : 0) + (y > 0 && y < 1 ? 0.55 * (1 - 2 * y) : 0) + 0.16 * r.next() * Math.exp(-t / 0.007)); } this.now = this.now.filter(q => q.t < 0.05);
      this.thud.forEach((o, i) => { const b = ground[i], e1 = Math.exp(-dt / 0.030), e2 = Math.exp(-dt / 0.55); let k = o.kick * 26; if (o.e < 1e-5 && o.dirt < 1e-5 && !k) return; for (let j = 0; j < len; j++) { const x = r.next(), v = x * o.e; o.a.run(k + v * 1.6); o.b.run(k * 0.6 + v * 1.4); o.c.run(v * 1.5); o.d.run(x * x * x * o.dirt); k = 0; b[j] += 0.9 * o.a.bp + 0.7 * o.b.bp + 0.55 * o.c.bp + 0.10 * o.d.bp; o.e *= e1; o.dirt *= e2; } });
    }
  }

  F.planes.a10 = sim => {
    const sr = sim.sr, rng = new Rng(1072), E = o => new Emitter(sr, o), T = () => new Tone(sr, rng), N = (lo, hi, oct = 1.1, q = 1.2) => new NoiseBank(sr, rng, lo, hi, oct, q), hit = () => new Burst(sr, rng), hill = (f, mid, w) => Math.exp(-w * Math.pow(Math.log2(f / mid), 2));
    const eng = [new Tf34(sim, { hum: HUM[0] }), new Tf34(sim, { hum: HUM[1], rpm1: 7462, rpm2: 17940, accel: 0.091 })], wayOut = roarOf(128), small = new Small(sim, rng), gun = new Gun(sr, rng), shells = new Shells(sr, rng), roll2 = new Echo(sr, rng), Y = [1.75, -1.75];
    const pit = (g, lp, az, spread, lfe) => ({ cockpit: { g, lp, az, spread, lfe, wet: 0.12 } }), em = [], jets = [], tear = eng.map(() => [new Wander(rng, sr, 0.05), new Wander(rng, sr, 0.7)]);
    eng.forEach((e, i) => {
      const s = Math.sign(Y[i]), way = x => 0.24 + 0.76 * smooth(-0.55, 0.55, x), passing = drowned(way, e, 3), beside = drowned(way, e, 9), ahead = drowned(way, e, 4); // standing still, the rush of the intakes sinks further under the jets, most of all beside them: colour of a recording at 86 % (freesound.org 456267)
      em.push(E({ name: 'fan', pos: [-1.9, Y[i], 3.0], size: 1.6, lfe: 0.05, wet: 0.16, dir: x => sim.fly ? passing(x) : mix(beside(x), ahead(x), smooth(0.3, 0.8, x)), inside: pit(0.20, 1300, 2.7 * s, 0.5, 0.05) }),
        E({ name: 'nozzle', pos: [-4.5, Y[i], 3.0], size: 1.4, lfe: 0.30, wet: 0.17, dir: x => 0.52 - 0.40 * x, inside: pit(0.24, 420, 2.9 * s, 0.6, 0.45) }));
      jets.push({ pos: [-9.5, Y[i] * 1.1, 3.0], size: 5, lfe: 0.38, wet: 0.24, big: wayOut.big, fine: wayOut.fine, now: new Float64Array(8), inside: pit(0.30, 300, 2.95 * s, 0.8, 0.5) });
    });
    const tail = E({ name: 'small turbine', pos: [-4.0, 0.2, 2.6], size: 1.3, lfe: 0.10, wet: 0.2, dir: () => 1, inside: pit(0.42, 1300, Math.PI, 0.4, 0.12) });
    const muzzle = E({ name: 'gun', pos: [8.3, 0, 1.6], size: 2.5, lfe: 0.75, wet: 0.08, dir: x => 0.72 + 0.28 * x }), frame = E({ name: 'gun in the structure', outside: false, inside: pit(1, 340, 0, 0.75, 0.9) });
    const crack = E({ name: 'shells overhead', pos: [0, 0, 0], size: 26, lfe: 0.02, wet: 0.35 }), ground = [0, 1, 2].map(k => E({ name: 'hits', pos: [0, 0, 0], size: 9, lfe: 0.30, wet: 0.30 }));
    const wheels = E({ name: 'wheels', pos: [0, 0, 0.4], size: 6, lfe: 0.30, wet: 0.14, inside: pit(0.8, 900, Math.PI, 0.7, 0.35) }), air = E({ name: 'airframe', pos: [0, 0, 2], size: 12, lfe: 0.12, wet: 0.1, inside: pit(1.2, 3000, 0, 1, 0.12) }), pod = E({ name: 'cockpit', outside: false, inside: pit(1, 9000, 0, 0.9, 0.04) });
    const back = E({ name: 'echo', pos: [0, 0, 0], size: 420, lfe: 0.30, wet: 0.6 });
    em.push(tail, muzzle, frame, crack, ...ground, back, wheels, air, pod);
    const cool = N(120, 11000), wind = N(30, 9000), roll = N(25, 1200, 1.2), skid = N(500, 5000, 2, 3), hum = [T(), T()], land = hit(), joint = hit(), dead = hit(), lock = hit(), sway = [new SVF().set(sr, 46, 2.2), new SVF().set(sr, 118, 1.6), new SVF().set(sr, 23, 1.6)];
    const want = [false, false]; let power = false, battery = false, live = 0, brake = 0, count = 0, was = '', squeal = 0, road = 0, denied = 9, run = null;

    // --- the shot: who hears what, and when ---
    const EAR = [0, 0, 1.7], P = [0, 0, 0], fixed = [crack, ...ground, back], spot = fixed.map(() => [0, 0, 0]), shot = { near: false, toward: true, far: 950, first: -99, last: -99, gun0: -99, gun1: -99, hit0: -99, aim: [0, 0, 0] };
    const ear = s => { const v = !s.fly && self.views[s.view], a = v && v.at; EAR[0] = a ? a[0] : 0; EAR[1] = a ? a[1] : 0; return EAR; }, along = s => (s.t - s.fly.t0) * s.fly.f.speed - s.fly.f.from, flying = s => !!s.fly || s.motion === 'air' && s.now[2] > 3;
    const nose = s => { const a = s.fly ? s.fly.f.slant : 0; P[0] = s.now[0] + 8.3 * Math.cos(a); P[1] = s.now[1] - 8.3 * Math.sin(a); P[2] = s.now[2] + 1.6; return P; };
    // where on its way a shell makes the crack that reaches the ear first: the cone of its shock trails behind it
    const cone = (G, W, v0, e) => { const d = Math.hypot(W[0] - G[0], W[1] - G[1], W[2] - G[2]), u = [0, 1, 2].map(k => (W[k] - G[k]) / d), a = [0, 1, 2].reduce((q, k) => q + (e[k] - G[k]) * u[k], 0), b = Math.sqrt(Math.max(4, (e[0] - G[0]) ** 2 + (e[1] - G[1]) ** 2 + (e[2] - G[2]) ** 2 - a * a)), M = v0 * Math.exp(-clamp(a, 0, d) / SLOWS) / SOUND; return { d, u, b, x: a - b / Math.sqrt(Math.max(0.2, M * M - 1)) }; };
    const open = s => {
      if (!gun.fire()) return; const e = ear(s), G = nose(s), v = s.fly ? s.fly.f.speed : s.speed, far = s.fly ? -along(s) : 0, W = shot.aim; shot.near = far > 330; shot.toward = far > 0;
      if (shot.near) { W[0] = TARGET[0]; W[1] = TARGET[1]; W[2] = 0; } else if (s.fly) { const q = along(s) + 900; W[0] = q * Math.cos(s.fly.f.slant); W[1] = -q * Math.sin(s.fly.f.slant); W[2] = 0; } else { W[0] = s.now[0] + 1100; W[1] = 0; W[2] = 0; }
      const c = cone(G, W, 1010 + v, e), k = clamp(c.x, 0, c.d); for (let q = 0; q < 3; q++) spot[0][q] = G[q] + c.u[q] * k; [[-14, 7], [2, -3], [17, 4]].forEach(([x, y], i) => { spot[i + 1][0] = W[0] + x; spot[i + 1][1] = W[1] + y; spot[i + 1][2] = 0.4; }); spot[4][0] = G[0]; spot[4][1] = G[1] + 60; spot[4][2] = 5; shot.far = Math.max(45, Math.hypot(G[0] - e[0], G[1] - e[1], G[2] - e[2])); for (const f of fixed) f.d = -1;
      shot.gun0 = s.t + Math.hypot(G[0] - e[0], G[1] - e[1], G[2] - e[2]) / SOUND; shot.gun1 = shot.gun0; shot.first = s.t + 9; shot.hit0 = s.t + c.d / 900;
    };
    const round = (s, dt) => { // one shell has left the barrel
      const e = ear(s), G = nose(s), v = 1010 + (s.fly ? s.fly.f.speed : s.speed), c = cone(G, shot.aim, v, e), t = s.t + dt, i = Math.abs(rng.next()) * 3 | 0;
      if (c.x > 0 && c.x < c.d) { const at = t + flight(c.x, v) + 0.0011 * rng.next(), Q = [0, 1, 2].map(k => G[k] + c.u[k] * c.x), far = Math.hypot(Q[0] - e[0], Q[1] - e[1], Q[2] - e[2]) / SOUND; shells.air.push({ at, crack: true, a: 0.40 * Math.pow(40 / Math.max(14, c.b), 0.75) * (1 + 0.28 * rng.next()) }); shot.first = Math.min(shot.first, at + far); shot.last = at + far; }
      shells.air.push({ at: t + flight(c.d, v) + 0.004 * rng.next(), where: Math.min(2, i), a: 0.105 * (0.7 + 0.5 * Math.abs(rng.next())) }); shot.gun1 = t + Math.hypot(G[0] - e[0], G[1] - e[1], G[2] - e[2]) / SOUND;
    };
    const stay = s => { const a = s.fly ? s.fly.f.slant : 0, fc = Math.cos(a), fs = -Math.sin(a); fixed.forEach((f, i) => { const W = spot[i], e = EAR, back = Math.hypot(W[0] - e[0], W[1] - e[1], W[2] - e[2]) / SOUND; if (s.fly) s.course(s.t - back, P); else s.place(s.t - back, P); const x = W[0] - P[0], y = W[1] - P[1]; f.pos[0] = x * fc + y * fs; f.pos[1] = -x * fs + y * fc; f.pos[2] = W[2] - P[2]; }); }; // target and shells don't fly along: worked back into the aircraft's own measure
    const phase = s => s.t > shot.gun1 + 2.2 ? '' : s.t > shot.gun1 ? 'echo' : s.t >= shot.gun0 ? 'gun' : shot.near && s.t >= shot.first ? 'shells' : shot.gun0 > 0 ? 'out' : '';

    const self = {
      emitters: em, jets, firstView: 'beside', engines: eng, trim: 0,
      flyby: { from: 1350, to: 1450, speed: 133.3, height: 60, side: 0, slant: 0.27, climb: 0.10, ref: 88 },
      views: {
        beside: { trim: -3, at: [-2.5, 14, 0], ref: 14, facing: -Math.PI / 2 },
        front: { trim: 0, lift: 2, at: [15, 4.5, 0], ref: 15, facing: Math.PI },
        behind: { trim: -6, at: [-32, 14, 0], ref: 24, facing: -0.44 },
        cockpit: { inside: true },
        runway: { trim: -3, at: [430, 45, 0], ref: 50, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85, facing: 0.30 }, // you look a little to the left, at the target
      },
      perf: { accel: 4.6, vr: 64, climb: 20, vmax: 190 },
      thrust: () => eng.reduce((a, e) => a + Math.pow(e.n1 / 0.985, 2), 0) / 2, brakes: () => brake,
      control(n, v) {
        const i = +n.slice(-1) - 1, k = n.slice(0, -1);
        if (n === 'throttle') for (const e of eng) e.lever = clamp(v, 0, 1);
        else if (n === 'apu') power = !!v;
        else if (n === 'battery') { if (v && !battery) lock.hit(0.02, 760, 1.4, 0.001, 0.03, 0.7); battery = !!v; }
        else if (n === 'brake') brake = v;
        else if (n === 'trigger') { if (!v) return; if (flying(sim)) open(sim); else { denied = 0; dead.hit(0.05, 900, 2, 0.001, 0.02, 0.6); } }
        else if (n === 'warm') { power = false; battery = true; want.fill(true); eng.forEach(e => e.warm()); live = 1; }
        else if (eng[i]) { if (k === 'throttle') eng[i].lever = clamp(v, 0, 1); else if (k === 'fuel') want[i] = !!v; }
      },
      settle(flying) { eng.forEach(e => e.settle()); run = null; gun.on = false; gun.fired.length = 0; shells.air.length = shells.now.length = 0; roll2.clear(); shot.gun0 = shot.gun1 = shot.first = shot.last = -99; },
      airSource: () => small.ready || eng.some(e => e.running && e.n2 > 0.80),
      step(dt, s) {
        // one lever does it all: from OFF to IDLE opens the air, the igniters tick, and the fuel follows once the core turns fast enough
        const pulled = eng.filter(e => e.starter).length; small.step(dt, power && (battery || small.on || eng.some(e => e.running)), pulled ? 1 : 0);
        eng.forEach((e, i) => { const go = want[i] && self.airSource() && !e.running && e.n2 < 0.55 && e.phase === 1; if (go && !e.starter && e.air < 0.01 || !go) e.starter = go; e.pace = (i ? 0.905 : 1) * (pulled > 1 ? 0.62 : 1); e.fuel = want[i] && (e.lit || e.n2 > 0.205); e.step(dt, s); });
        live = clamp(live + (battery || power && small.on || eng.some(e => e.running) ? dt / 1.5 : -dt / 2), 0, 1); denied += dt;
        // the gun run: each pass opens fire once by itself, far enough away that you hear the shells first
        if (s.fly) { if (run !== s.fly) run = s.fly; if (!run.shot && along(s) > -Math.min(OPENS, s.fly.f.from - 130)) { run.shot = true; open(s); } } if (s.t < shot.gun1 + 8) { ear(s); stay(s); }
        if (was === 'air' && s.motion === 'roll') { land.hit(0.34, 48, 1, 0.006, 0.15, 0.5); squeal = 1; } was = s.motion; squeal = Math.max(0, squeal - dt / 0.5);
        if (s.motion === 'roll' && s.speed > 4) { road += s.speed * dt / 9; if (road > 1) { road -= 1; joint.hit(0.05 * clamp(s.speed / 60, 0.2, 1), 48, 1.1, 0.004, 0.05, 0.6); } }
      },
      render(len, s) {
        eng.forEach((e, i) => { const w = jets[i].now, [a, b] = tear[i], x = smooth(0.4, 0.95, e.n1), q = Math.exp(0.05 * x * a.step() + 0.06 * x * b.step()); e.render(len, em[i * 2].buf, em[i * 2 + 1].buf); w.set(e.now); w[0] *= q; w[1] *= q; });
        small.render(tail.buf, len);
        if (gun.on || gun.fired.length) {
          gun.render(len, d => round(s, d)); const e = ear(s), G = nose(s), r = Math.max(45, Math.hypot(G[0] - e[0], G[1] - e[1], G[2] - e[2])), g = 9.8 * Math.pow(r / 950, 0.80), raw = gun.raw, [a, b, c] = sway, o = muzzle.buf, f = frame.buf; // the true gap between far and near would be 24 dB, here it is a quarter of it
          for (let j = 0; j < len; j++) { let v = raw[j]; a.run(v); b.run(v); c.run(v); f[j] += 1.05 * a.bp + 0.50 * b.bp + 0.85 * c.bp; for (const q of gun.smear) v = q.run(v); o[j] += v * g; }
          roll2.add(raw, true, back.buf, 3.2 * Math.pow(shot.far / 950, 0.80), len);
        } else roll2.add(gun.raw, false, back.buf, 3.2 * Math.pow(shot.far / 950, 0.80), len);
        if (!gun.on && !gun.fired.length && Math.abs(sway[0].b) + Math.abs(sway[2].b) > 1e-6) for (let j = 0; j < len; j++) frame.buf[j] += 1.05 * (sway[0].run(0), sway[0].bp) + 0.50 * (sway[1].run(0), sway[1].bp) + 0.85 * (sway[2].run(0), sway[2].bp);
        shells.render(s.t, len, crack.buf, ground.map(q => q.buf));
        const speed = s.fly ? s.fly.f.speed : s.speed, flow = speed / 100, on = eng.some(e => e.running) ? 1 : 0;
        if ((count++ & 7) === 0) { cool.shape(f => (0.0035 * live + 0.013 * on) * hill(f, 1000, 0.13)); wind.shape(f => 0.022 * flow * flow * hill(f, 480, 0.13)); skid.shape(f => 0.10 * squeal * hill(f, 1300, 1.6)); roll.shape(f => (s.motion === 'roll' ? 0.050 * clamp(flow, 0, 1.2) : 0) * hill(f, 80, 0.25)); }
        cool.add(pod.buf, 1, len); wind.add(air.buf, 1, len); roll.add(wheels.buf, 1, len); skid.add(wheels.buf, 1, len); land.add(wheels.buf, len); joint.add(wheels.buf, len); dead.add(air.buf, len); lock.add(pod.buf, len); hum[0].add(pod.buf, 400, 0.0036 * live, 0.05, len); hum[1].add(pod.buf, 1200, 0.0011 * live, 0.10, len);
      },
      state: () => ({ engines: eng.map((e, i) => Object.assign(e.state(), { fuel: want[i], turned: e.starter, calm: e.calm, past: e.phase === 2 })), apu: { n: small.n * 100, ready: small.ready, on: power }, battery, air: self.airSource(), gun: phase(sim), firing: gun.on, fired: !!(run && run.shot), near: shot.near, toward: shot.toward, denied, brake }),
    };
    return self;
  };
})(FlightSound);
