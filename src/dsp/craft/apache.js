// Boeing AH-64D Apache with two General Electric T700-GE-701C. The first helicopter: here the wings turn, and they are what you hear most.
//
// Sources: TM 1-6625-724-13&P, table 3, AH-64 frequency data (main rotor 4.8 turns and 19.3 blades a second, tail rotor 23.4, engine shaft 349, sun gear 665,
// main gearbox 2634 and 4756, tail rotor gearbox 1333, intermediate gearbox 2969, hydraulic pump 1895, generator 204, APU drive 137.5, fans 384 Hz, all at 100 %; the D model
// is held at 101 %); TM 1-1520-238-10, engine start (START, power lever to IDLE once NG rises and TGT is below 150 C, start is over at 52 % NG, both levers
// smoothly to FLY); NASA TM on the T700 (44,740 rpm, five axial stages and one centrifugal, two and two turbine stages); army manuals (power turbine 20,900 rpm,
// 851 C at most while starting); Wikipedia (tail rotor blades 55 and 125 degrees apart, rotor 14.63 m, tail rotor 2.79 m); vibrationdata.com (those four blades sound like two pairs).
// Known, not looked up again: idle near 66 % NG, blades slap when they hit the vortex of the one before: in a descent, in turns, in fast flight, loudest ahead and below.
// Estimated: blade counts in the engine, NG over power, how fast the rotor gathers way, rotor at idle (half to two thirds), shape and strength of every push of air.
(F => {
  'use strict';
  const { B, TAU, clamp, mix, smooth, Rng, Wander, NoiseBank, Tone, Lobe, LARGE, FINE, Emitter, Apu, Burst, lerp } = F;
  const TURN = 4.8, TAIL = 23.4, REF = 1.01, SWING = 2.8; // turns a second at 100 %; what the governor holds; seconds of full power stored in the turning rotor, twice
  const IDLE = 0.66, OUT = 0.52, WEAK = 0.44; // NG: idle, starter lets go, below this it cannot do without it
  const POWER = [[0.44, 0], [0.55, 0.006], [0.66, 0.0165], [0.80, 0.055], [0.86, 0.115], [0.93, 0.26], [1.0, 0.50], [1.03, 0.58]], NEEDS = POWER.map(([a, b]) => [b, a]); // NG -> power of one engine, 1 = both at 100 % torque
  const load = (nr, pitch) => nr * nr * nr * (0.13 + 0.87 * Math.pow(pitch, 1.4)); // what the rotor swallows

  // One push of air: quick rise, slower way back, nothing left over. `a` = seconds to its peak; most of its sound lies near 0.1 / a hertz.
  // Every beat, slap and buzz of both rotors is made of these.
  const PUSH = Float32Array.from({ length: 2048 }, (_, k) => { const x = k / 64, y = x / 2.2; return 1.15 * (x * Math.exp(1 - x) - y * Math.exp(1 - y) / 2.2); });
  class Pushes {
    constructor(sr) { this.dt = 1 / sr; this.on = []; }
    add(delay, level, a) { this.on.push({ t: -delay, level, k: 64 / a }); }
    render(out, len) {
      let n = 0;
      for (const q of this.on) {
        const d = this.dt * q.k; let x = q.t * q.k, j = 0; if (x < 0) { j = Math.min(len, Math.ceil(-x / d)); x += j * d; }
        for (; j < len && x < 2046; j++, x += d) { const i = x | 0; out[j] += q.level * (PUSH[i] + (PUSH[i + 1] - PUSH[i]) * (x - i)); }
        q.t += len * this.dt; if (q.t * q.k < 2046) this.on[n++] = q;
      }
      this.on.length = n;
    }
  }
  // tells when which blade comes by; places in parts of a turn
  class Ring {
    constructor(at) { this.at = at; this.p = 0; }
    run(dt, hz, pass) { const p0 = this.p, p1 = p0 + hz * dt; this.at.forEach((a, k) => { const n = Math.floor(p1 - a); if (n > Math.floor(p0 - a)) pass(k, (n + a - p0) / hz); }); this.p = p1 - Math.floor(p1); }
  }

  // --- main rotor: every blade a push of its own, a gust of air with it, and the slap when it hits a vortex ---
  class Rotor {
    constructor(sr, rng) {
      this.sr = sr; this.r = rng; this.ring = new Ring([0, 0.2535, 0.4972, 0.7515]); this.amp = [1, 0.86, 1.10, 0.93]; // no four blades are tracked perfectly
      this.beat = new Pushes(sr); this.crack = new Pushes(sr); this.air = new NoiseBank(sr, rng, 75, 9000, 1, 0.95); this.tmp = new Float32Array(B); this.count = 0;
      this.gust = [0.15, 0.7].map(t => new Wander(rng, sr, t)); this.mood = [0.8, 3.5].map(t => new Wander(rng, sr, t)); this.place = new Wander(rng, sr, 0.5); this.g = 0;
    }
    render(len, nr, pitch, slap, wind, beat, crack, wash) {
      const { r, sr, amp, tmp } = this, hz = TURN * nr, p0 = this.ring.p; if (nr < 0.002) { this.beat.render(beat, len); this.crack.render(crack, len); this.g = 0; return; }
      const breath = Math.exp(0.10 * this.gust[0].step() + 0.08 * this.gust[1].step()), mood = Math.exp(0.24 * this.mood[0].step() + 0.34 * this.mood[1].step()), where = this.place.step();
      const slow = Math.pow(nr, 0.35) * smooth(0, 0.05, nr), thump = 0.52 * (0.20 * Math.pow(nr, 1.2) + 0.90 * nr * nr * Math.pow(pitch, 1.1)), hard = 0.30 * Math.pow(nr, 2.5) * (0.12 + 0.88 * pitch * pitch + 0.45 * slap), a = 0.0022 * Math.pow(Math.max(nr, 0.05), -0.3), hit = 0.44 * slap * mood * Math.pow(nr, 4);
      this.ring.run(len / sr, hz, (k, t) => {
        const v = amp[k] * breath * (1 + 0.13 * r.gauss()), at = t + 0.0012 * (1 + r.next()) / Math.max(nr, 0.3);
        this.beat.add(at, thump * v, a * (1 + 0.10 * r.next())); this.beat.add(at + 0.0006, hard * v, 0.00085 * (1 + 0.2 * r.next()));
        // one vortex after the other: two or three slaps close together, never the same twice
        if (hit > 0.004) {
          const one = hit * (0.8 + 1.5 * (amp[k] - 1)) * Math.exp(0.32 * r.gauss()), when = at + 0.004;
          for (const [d, g] of [[0, 1], [0.0034, -0.55], [0.0061, 0.38]]) this.crack.add(when + d * (1 + 0.25 * where) + 0.0004 * r.next(), one * g * (1 + 0.3 * r.next()), 0.00020 * (1 + 0.35 * r.next() + 0.25 * d / 0.006));
          this.crack.add(when - 0.0005, one * 0.75, 0.00065 * (1 + 0.2 * r.next())); this.crack.add(when - 0.0012, one * 0.70, 0.0019 * (1 + 0.1 * r.next())); // its weight: you feel a slap as much as you hear it
        }
      });
      this.beat.render(beat, len); this.crack.render(crack, len);
      // the gust: air torn along by each blade, with the slap as a short tear in it
      if ((this.count++ & 3) === 0) { const mid = 150 + 330 * nr + 220 * pitch, top = 0.080 * ((0.84 - 0.46 * nr) * slow + nr * nr * (0.80 * pitch + 0.30 * wind)); this.air.shape(f => top * (Math.exp(-0.27 * Math.pow(Math.log2(f / mid), 2)) + 0.14 * nr * Math.exp(-0.45 * Math.pow(Math.log2(f / 2000), 2)))); }
      tmp.fill(0); this.air.add(tmp, 1, len); let p = p0 * 4; const dp = hz * 4 / sr, keep = mix(0.03, 0.16, nr), narrow = 26 + 16 * pitch, g1 = breath, dg = (g1 - this.g) / len, tear = 1.6 * slap * mood, late = 0.006 * hz * 4; let g = this.g;
      for (let j = 0; j < len; j++) { p += dp; g += dg; const n = Math.floor(p + 0.5), d = p - n, e = d - late; wash[j] += tmp[j] * g * (keep + amp[n & 3] * (Math.exp(-d * d * narrow) * 1.5 + tear * Math.exp(-e * e * 420))); }
      this.g = g1;
    }
  }

  // --- tail rotor: four blades like a pair of open scissors, so the pushes come in twos. That makes its growl. ---
  class Tail {
    constructor(sr, rng) { this.sr = sr; this.r = rng; this.ring = new Ring([0, 55 / 360 + 0.002, 0.499, 0.5 + 55 / 360]); this.amp = [1, 0.84, 0.95, 1.10]; this.push = new Pushes(sr); this.rasp = new Lobe(sr, rng, FINE, 0.03, 0.4); this.tmp = new Float32Array(B); this.e = 0; this.w = new Wander(rng, sr, 0.35); }
    render(len, nr, work, out) {
      const { r, sr, tmp } = this; if (nr < 0.002) return this.push.render(out, len); const g = 0.150 * Math.pow(nr, 2.6) * (0.42 + 0.62 * work) * Math.exp(0.16 * this.w.step()), hits = [];
      this.ring.run(len / sr, TAIL * nr, (k, t) => { const v = this.amp[k] * (1 + 0.22 * r.gauss()), at = t + 0.0004 * (1 + r.next()); this.push.add(at, g * v, 0.00058 * (1 + 0.18 * r.next())); this.push.add(at, g * 0.55 * v, 0.0015); hits.push([Math.round(t * sr), v]); }); this.push.render(out, len);
      tmp.fill(0); this.rasp.add(tmp, 620 + 700 * nr, 0.50 * g, 0.2); const fall = Math.exp(-1 / sr / (0.0030 / Math.max(nr, 0.15))); let e = this.e; // each blade tears the air
      for (let j = 0; j < len; j++) { for (const [i, v] of hits) if (i === j) e += v; e *= fall; out[j] += tmp[j] * (0.25 + 1.5 * e); } this.e = e;
    }
  }

  // --- T700: small, very fast, no big jet. Compressor scream in front, a hot rush behind. ---
  class T700 {
    constructor(sim, k) {
      const sr = this.sr = sim.sr, rng = this.rng = new Rng(700 + k * 31), T = () => new Tone(sr, rng), L = (kind, a, b) => new Lobe(sr, rng, kind, a, b), K = () => new Burst(sr, rng);
      this.k = k; this.ng = 0; this.np = 0; this.air = 0; this.starter = false; this.fuel = false; this.fly = false; this.lit = false; this.heat = 0; this.hot = 0; this.wait = 0; this.tick = 0; this.tgt = 15; this.push = 0; this.power = 0; this.ran = false;
      this.scream = [T(), T(), T()]; this.shaft = [T(), T()]; this.wheel = [T(), T()]; this.hiss = L(FINE, 0.04, 0.5); this.near = L(LARGE, 0.03, 0.3); this.growl = [L(LARGE, 0.07, 0.6), L(LARGE, 0.04, 0.4)]; this.rush = L(FINE, 0.03, 0.4); this.valveAir = L(FINE, 0.05, 0.4);
      this.pop = K(); this.pop2 = K(); this.valve = K(); this.spark = K(); this.click = K(); this.hunt = new Wander(rng, sr, 1.6); this.breath = new Wander(rng, sr, 0.10);
    }
    get running() { return this.lit && this.ng > IDLE * 0.93; }
    step(dt, supply, ask) {
      const rng = this.rng, was = this.air;
      if (this.starter && (this.ng > OUT || !supply)) { this.starter = false; this.click.hit(0.05, 950, 2, 0.001, 0.03); this.valve.hit(0.055, 2700, 0.6, 0.02, 0.35); }
      this.air = clamp(this.air + (this.starter ? dt / 0.6 : -dt / 0.4), 0, 1); if (was === 0 && this.air > 0) this.valve.hit(0.055, 1900, 0.6, 0.05, 0.5);
      if (this.starter && this.ng < 0.27) this.ng += (0.27 - this.ng) / 5.5 * dt * this.air;
      const spark = this.fuel && !this.lit && this.ng > 0.03;
      if (spark) { this.tick -= dt; if (this.tick <= 0) { this.tick = 0.42 + rng.next() * 0.03; this.spark.hit(0.032, 3300, 1.2, 0.0004, 0.006); } this.wait += dt; } else if (!this.fuel) this.wait = 0;
      if (spark && this.ng > 0.08 && this.wait > 1.7) {
        this.lit = true; this.heat = 0; this.hot = clamp((0.15 - this.ng) / 0.07, 0, 1); const g = 0.13 * (1 + 1.6 * this.hot);
        this.pop.hit(g, 58, 0.8, 0.03, 0.22, 0.55); this.pop2.hit(g * 0.65, 260, 0.6, 0.06, 0.45);
      }
      if (this.lit && (!this.fuel || this.ng < 0.05)) { this.lit = false; this.valve.hit(0.03, 380, 0.5, 0.02, 0.35); }
      this.heat = clamp(this.heat + (this.lit ? dt / 1.1 : -dt / 0.4), 0, 1); this.hot = Math.max(0, this.hot - dt / 12);
      const idle = IDLE * (1 + 0.006 * this.k); let v = 0;
      if (this.lit && this.ng < idle * 0.97) { const x = clamp((this.ng - 0.12) / (idle - 0.12), 0, 1), help = this.starter || this.ng > WEAK ? 1 : 0.05; v = 0.044 * (0.42 + 1.1 * x - 0.55 * x * x * x) * help * (1 - 0.6 * this.hot) * this.heat; this.ng += v * dt; }
      else if (this.lit) { const goal = (this.fly ? Math.max(idle, lerp(NEEDS, ask) * (1 + 0.005 * this.k)) : idle) * (1 + 0.0016 * this.hunt.step()); v = clamp((goal - this.ng) * 4, -0.30, this.ng < 0.72 ? 0.10 : 0.26); this.ng += v * dt; }
      else if (!this.starter) this.ng = Math.max(0, this.ng - (this.ng * 0.13 + 0.0022) * dt);
      this.push += (v / 0.044 - this.push) * dt * 5; this.power = this.lit ? lerp(POWER, this.ng) : 0; if (this.running) this.ran = true;
      const goal = this.lit ? lerp([[0.2, 560], [0.62, 520], [0.80, 580], [0.90, 680], [1.0, 805], [1.03, 850]], this.ng) + (this.ng < idle * 0.95 ? 170 * this.heat * smooth(0.62, 0.35, this.ng) + 60 : clamp(this.push, 0, 3) * 14) + this.hot * 330 : 15 + 20 * this.ng; this.tgt += (goal - this.tgt) * dt * (this.lit ? 1.0 : 0.06);
    }
    // the free turbine drives through a clutch like that of a bicycle: it can push the rotor, but is never dragged along
    couple(dt, nr, drives) { if (drives) this.np += (nr - this.np) * Math.min(1, dt * 8); else this.np = Math.max(0, this.np + ((this.ran ? nr * 0.15 : 0) - this.np) * dt / 7 - dt * 0.001); }
    render(len, inlet, tail) {
      const x = this.ng, f = x * 745, h = this.heat, q = Math.sqrt(clamp(this.power * 2, 0, 1.2)), young = this.lit && x < IDLE * 0.93 ? 1 : 0, b = Math.exp(0.12 * this.breath.step());
      if (x > 0.01) {
        const g = Math.pow(clamp(x / IDLE, 0, 1.2), 0.9) * (1 - 0.35 * smooth(0.8, 1, x)); // first stage, the blower of the sand separator, the gears of the accessories
        this.scream[0].add(inlet, f * 20, 0.0170 * g, 0.82, len); this.scream[1].add(inlet, f * 10.6, 0.0175 * g, 0.88, len); this.scream[2].add(inlet, f * 5.3, 0.0160 * g, 0.88, len);
        this.hiss.add(inlet, clamp(f * 5, 500, 3000), 0.011 * Math.pow(x, 2.2) + 0.005 * g, 0.12); this.near.add(inlet, clamp(f * 1.1, 160, 760), 0.012 * Math.pow(x, 2), 0.15);
      }
      if (this.air > 0.01 || this.wheel[0].g > 1e-6) { const w = this.air * (0.4 + x); this.wheel[0].add(inlet, 90 + f * 3.3, 0.0105 * w, 0.5, len); this.wheel[1].add(inlet, 200 + f * 8.1, 0.0065 * w, 0.6, len); this.valveAir.add(inlet, 1500 + 3200 * x, 0.021 * this.air, 0.15); }
      const turn = this.np * 349; this.shaft[0].add(tail, turn, 0.010 * this.np * this.np * (0.5 + q), 0.5, len); this.shaft[1].add(tail, turn * 2, 0.006 * this.np * this.np * (0.5 + q), 0.55, len);
      const low = 0.024 * h * b * (0.36 + 0.80 * q + 0.85 * young + 0.7 * this.hot + 0.10 * clamp(this.push, 0, 3));
      this.growl[0].add(tail, mix(62, 105, x), low, 0.22); this.growl[1].add(tail, mix(190, 360, x), low * 0.85, 0.18); this.rush.add(tail, mix(650, 1250, x), h * b * (0.007 + 0.027 * q), 0.13);
      for (const s of [this.click, this.valve]) s.add(inlet, len); for (const s of [this.spark, this.pop, this.pop2]) s.add(tail, len);
    }
    // the drawing knows no rotor of its own, so its speed travels in the field of the thrust reverser, too small a number to open one
    look(nr) { return { n1: this.np * 100, n2: this.ng * 100, egt: this.tgt, torque: this.running && this.np > 0.05 ? Math.min(125, this.power * 200 / Math.max(this.np, 0.3)) : 0, rotor: nr * 100, fuel: this.fuel, starter: this.starter, lit: this.lit, running: this.running, ab: 0, reverser: 0.04 * Math.min(nr, 1.1), heat: this.heat, hot: this.hot }; }
  }

  F.planes.apache = sim => {
    const sr = sim.sr, rng = new Rng(64), E = o => new Emitter(sr, o), T = () => new Tone(sr, rng), eng = [0, 1].map(k => new T700(sim, k)), rotor = new Rotor(sr, new Rng(289)), tail = new Tail(sr, new Rng(1403)), apu = new Apu(sim, { rpm: 8250, blades: [58, 87], level: 0.036 });
    let lever = 0, pitch = 0, nr = 0, hold = 0, sum = 0, wake = 0, slap = 0, brake = 0, stopper = 0, rub = 0, gears = 0, crank = 0, count = 0, ready = 0, nose = 0, rise = 0;
    const pit = (g, lp, az, spread, lfe, wet = 0.15) => ({ cockpit: { g, lp, az, spread, lfe, wet } });
    const em = {
      beat: E({ name: 'rotor beat', pos: [0, 0, 3.9], size: 1.6, lfe: 0.62, wet: 0.20, dir: (x, y, z) => 0.84 + 0.12 * x + 0.24 * Math.max(0, -z), inside: pit(0.62, 420, 0, 0.55, 0.62) }),
      slap: E({ name: 'blade slap', pos: [2.5, 1.5, 3.9], size: 0.5, lfe: 0.50, wet: 0.34, dir: (x, y, z) => 0.16 + 0.30 * smooth(-0.6, 0.2, x) + 1.9 * smooth(0.1, 1, x) + 0.25 * Math.max(0, -z), inside: pit(0.40, 1500, 0.3, 0.4, 0.4) }), // thrown far ahead, hardly backwards
      wash: E({ name: 'rotor wash', pos: [0, 0, 3.6], size: 6, lfe: 0.16, wet: 0.22, shade: () => 7000, dir: (x, y, z) => 0.80 + 0.45 * Math.max(0, -z), inside: pit(0.60, 1500, 0, 0.9, 0.2) }),
      tail: E({ name: 'tail rotor', pos: [-8.9, 0.8, 3.1], size: 1.2, lfe: 0.30, wet: 0.24, shade: () => 3600, dir: x => 0.82 - 0.24 * x, inside: pit(0.10, 500, Math.PI, 0.4, 0.1) }),
      gears: E({ name: 'gearbox', pos: [0, 0, 2.6], size: 1.2, lfe: 0.02, wet: 0.16, dir: () => 0.9, inside: pit(1.5, 5200, Math.PI, 0.5, 0.05) }),
      apu: E({ name: 'APU', pos: [-1.9, 0.5, 2.7], size: 0.7, lfe: 0.10, wet: 0.22, shade: () => 6500, dir: x => 0.9 - 0.25 * x, inside: pit(0.42, 1900, Math.PI, 0.5, 0.1) }),
      hull: E({ name: 'airframe', pos: [0, 0, 2], size: 4, lfe: 0.1, wet: 0.12, inside: pit(1.2, 3200, 0, 1, 0.1) }),
      pod: E({ name: 'cockpit', outside: false, inside: pit(1, 8000, 0, 0.8, 0.02) }),
    };
    eng.forEach((e, k) => { const s = k ? -1 : 1; e.front = E({ name: 'inlet', pos: [0.8, 1.15 * s, 2.4], size: 0.6, lfe: 0.03, wet: 0.16, dir: x => 0.30 + 0.70 * smooth(-0.4, 0.6, x), inside: pit(0.42, 2600, 2.4 * s, 0.35, 0.03) }); e.back = E({ name: 'exhaust', pos: [-2.2, 1.35 * s, 2.4], size: 0.8, lfe: 0.26, wet: 0.20, shade: () => 5000, dir: x => 0.80 - 0.42 * x, inside: pit(0.34, 700, 2.7 * s, 0.5, 0.25) }); });
    const list = [...Object.values(em), ...eng.flatMap(e => [e.front, e.back])];

    const mesh = [[665.3, 0.0130, 0.75], [1330.6, 0.0090, 0.75], [2634, 0.0075, 0.92], [4756, 0.0055, 0.90]].map(([hz, g, haze]) => ({ hz, g, haze, t: T() })), pump = [[1895, 0.0060, 0.85], [408, 0.0055, 0.6], [137.5, 0.0060, 0.6]].map(([hz, g, haze]) => ({ hz, g, haze, t: T() })), aft = [T(), T()], fans = [T(), T(), T()], motor = [T(), T()], whine = [T(), T()];
    const bed = new Lobe(sr, rng, FINE, 0.05, 0.5), blast = new Lobe(sr, rng, FINE, 0.04, 0.4), scrape = new Lobe(sr, rng, FINE, 0.05, 0.4), cool = new NoiseBank(sr, rng, 120, 9000, 1, 1.1), wind = new NoiseBank(sr, rng, 40, 7000, 1, 1.0), relay = new Burst(sr, rng), snort = new Burst(sr, rng), sigh = new Wander(rng, sr, 0.3);

    const supply = () => apu.ready || nr > 0.9, flying = () => eng.filter(e => e.fly && e.running), speed = () => sim.fly ? sim.fly.f.speed : sim.speed;
    // where the blades really stand: on the runway they stay flat until it is allowed to go, in flight the pilot decides
    const want = () => {
      if (sim.fly) { const v = sim.fly.f.speed; return clamp(0.62 - 0.012 * v + 0.00023 * v * v, 0.40, 0.95); } // least in the middle, more when it hovers and when it hurries
      if (sim.motion !== 'stand') return ready > 0 ? lever * mix(0.66, 0.90, nose) * smooth(0, 1.6, ready) : Math.min(lever, 0.06);
      return sim.view === 'runway' ? Math.min(lever, 0.06) : lever;
    };
    // blades hit vortices: slow and sinking, just when it starts to move, and in a hurry
    const rough = () => {
      const v = speed(); if (sim.fly) return 0.34 + 0.62 * smooth(42, 74, v) + 0.36 * smooth(36, 18, v);
      if (sim.motion !== 'stand') return (0.10 + 0.62 * Math.exp(-(((v - 13) / 7) ** 2)) + 0.62 * smooth(34, 68, v)) * smooth(0.2, 0.6, pitch) + wake;
      return 0.10 * pitch * pitch + wake;
    };
    const poise = () => { const n = flying().length || 1, p = load(nr, pitch) / n; for (const e of eng) if (e.running) { e.ng = e.fly ? Math.max(IDLE, lerp(NEEDS, p)) : IDLE; e.power = lerp(POWER, e.ng); e.push = 0; e.np = e.fly || nr < 0.72 ? nr : e.np; e.tgt = lerp([[0.66, 520], [0.80, 580], [0.90, 680], [1.0, 805]], e.ng); } sum = 0; };

    // A helicopter does not roll down a runway: straight up, a moment in the hover, nose down and away. The shared core only knows wheels, so this path is its own.
    sim.move = dt => {
      const p = sim.now; if (sim.fly || sim.motion === 'stand') { ready = nose = rise = 0; return F.Sim.prototype.move.call(sim, dt); }
      const go = lever > 0.35 && nr > 0.93 && eng.some(e => e.running); ready = go ? ready + dt : 0; const z = p[2];
      nose += ((go && ready > 7.5 && z > 2.5 ? 1 : 0) - nose) * dt * 0.8; const high = go ? 4.6 * smooth(1.0, 2.2, ready) + 0.055 * p[0] : 0;
      rise += (clamp((high - z) * 0.9, z > 6 ? -4.5 : -1.6, 7) - rise) * dt * 1.7; p[2] = Math.max(0, z + rise * dt); if (p[2] === 0) rise = Math.max(0, rise);
      sim.speed = Math.max(0, sim.speed + ((go ? 3.9 * nose * (1 - (sim.speed / 78) ** 2) : -1.6 - (z < 0.1 ? 0.6 + 2.4 * brake : 0)) * dt)); p[0] += sim.speed * dt; sim.motion = p[2] > 0.15 ? 'air' : 'roll';
      sim.hi = (sim.hi + 1) & 2047; sim.hist.set(p, sim.hi * 3);
    };

    return {
      emitters: list, firstView: 'beside', engines: eng, cart: apu,
      flyby: { from: 640, to: 640, speed: 72.2, height: 25, side: 0, slant: 0.22, climb: 0.03, ref: 22 },
      views: {
        beside: { at: [-0.5, 13.5, 0], ref: 10.2, facing: -Math.PI / 2 },
        under: { at: [2.6, 3.6, 0], ref: 4.6, facing: -2.4 },
        front: { at: [15, 3.5, 0], ref: 12, facing: Math.PI },
        behind: { at: [-17, 7, 0], ref: 11, facing: -0.55 },
        cockpit: { inside: true },
        runway: { at: [90, 20, 0], ref: 19, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 3.9, vr: 1, climb: 7, vmax: 78 }, // for show, see sim.move
      thrust: () => pitch * nr * nr, brakes: () => brake,
      control(n, v) {
        const e = eng[+n.slice(-1) - 1], k = n.slice(0, -1);
        if (n === 'throttle') lever = clamp(v, 0, 1);
        else if (n === 'apu') { if (v && !apu.on) { relay.hit(0.10, 620, 1.4, 0.001, 0.03, 0.8); snort.hit(0.05, 900, 0.6, 0.02, 0.25); } else if (!v && apu.on) relay.hit(0.07, 480, 1.4, 0.001, 0.03, 0.8); apu.on = !!v; }
        else if (n === 'brake') brake = v; else if (n === 'stopper') stopper = v ? 1 : 0;
        else if (n === 'warm') { for (const q of eng) { q.fuel = q.lit = q.ran = true; q.starter = false; q.heat = 1; q.ng = IDLE; } nr = eng.some(q => q.fly) ? REF : 0.63; hold = nr; pitch = want(); poise(); }
        else if (e) { if (k === 'starter') { if (!v) e.starter = false; else if (supply() && e.ng < OUT * 0.95) e.starter = true; } else if (k === 'fuel') e.fuel = !!v; else if (k === 'fly') e.fly = !!v; }
      },
      settle(up) { if (up) { nr = hold = REF; } else if (flying().length) nr = hold = REF; pitch = want(); wake = 0; slap = rough(); poise(); },
      step(dt, s) {
        const f = flying(), old = pitch; pitch += (want() - pitch) * Math.min(1, dt / 0.28); const change = (pitch - old) / dt;
        wake += ((change < 0 ? -change * 1.1 : change * 0.35) * (0.4 + pitch) - wake * 0.55) * dt; wake = clamp(wake, 0, 0.9); slap += (rough() - slap) * dt * 4;
        // governor: holds the rotor at 101 %; the collective tells it beforehand that work is coming, as in the real engine
        hold = f.length ? Math.min(REF, Math.max(hold, Math.min(nr, REF)) + dt * 0.050) : nr; const miss = hold - nr; sum = f.length ? clamp(sum + miss * dt * 1.2, -0.1, 0.25) : 0; const need = f.length ? clamp((load(hold, pitch) + 5 * miss + sum) / f.length, 0, 0.56) : 0;
        const air = supply(); for (const e of eng) e.step(dt, air, need);
        let turn = 0; for (const e of eng) { const drives = e.lit && e.power > 0 && (e.fly || nr < 0.70); if (drives) turn += Math.min(e.power * (e.fly ? 1 : smooth(0.70, 0.60, nr)) / Math.max(nr, 0.02), e.fly ? 0.75 : 0.052); e.couple(dt, nr, drives && e.ng > 0.5); }
        const grip = stopper && !eng.some(e => e.running) && nr < 0.5 ? 1 : 0; rub += (grip * smooth(0, 0.03, nr) - rub) * dt * 6; // the real one may only bite below half speed, engines off
        nr = Math.max(0, nr + (turn - load(nr, pitch) / Math.max(nr, 0.02) - (nr > 0 ? 0.0105 + 0.075 * grip : 0)) / SWING * dt);
        apu.want = eng.some(e => e.starter) ? 1 : 0.2; apu.step(dt); gears += ((apu.ready ? 1 : 0) - gears) * dt * 1.5; crank += ((apu.on && apu.n < 0.3 ? 1 : 0) - crank) * dt * (apu.on && apu.n < 0.3 ? 9 : 1.6);
      },
      render(len, s) {
        const work = clamp(eng.reduce((a, e) => a + e.power, 0), 0, 1.1), v = speed(), fast = smooth(10, 80, v); for (const e of eng) e.render(len, e.front.buf, e.back.buf);
        rotor.render(len, nr, pitch, slap, fast, em.beat.buf, em.slap.buf, em.wash.buf); tail.render(len, nr, mix(work, 0.55, fast), em.tail.buf);
        // teeth: louder under load, always with a rough bed around them
        const g = Math.pow(nr, 1.6) * (0.55 + 0.75 * work) * (1 + 0.10 * sigh.step()), box = em.gears.buf; for (const m of mesh) m.t.add(box, m.hz * nr, m.g * g, m.haze, len); bed.add(box, 300 + 1700 * nr, 0.011 * g, 0.14);
        const acc = Math.max(gears * apu.n, nr), h = Math.pow(acc, 1.4) * 0.9; for (const m of pump) m.t.add(box, m.hz * acc, m.g * h, m.haze, len); // driven by the APU while the rotor stands
        aft[0].add(em.tail.buf, 1333 * nr, 0.0060 * g, 0.55, len); aft[1].add(em.tail.buf, 2969 * nr, 0.0035 * g, 0.6, len);
        if (rub > 0.001) scrape.add(em.gears.buf, 500 + 1500 * nr, 0.05 * rub * Math.sqrt(nr), 0.25);
        // APU: started by pressure from a hydraulic tank, then a loud, hoarse little turbine
        const a = em.apu.buf; apu.render(len, a); blast.add(a, 900 + 900 * apu.n, apu.lit ? 0.014 * apu.n * apu.n * (0.8 + 0.4 * apu.load) : 0, 0.13); motor[0].add(a, 120 + 900 * apu.n, 0.012 * crank, 0.55, len); motor[1].add(a, 330 + 2500 * apu.n, 0.009 * crank, 0.6, len);
        whine[0].add(a, 3988 * apu.n, 0.0115 * apu.n * apu.n, 0.94, len); whine[1].add(a, 1512 * apu.n, 0.0100 * apu.n * apu.n, 0.92, len); relay.add(a, len); snort.add(a, len);
        const on = Math.max(gears, smooth(0.5, 0.9, nr)), pod = em.pod.buf; fans[0].add(pod, 384.5, 0.0045 * on, 0.35, len); fans[1].add(pod, 769, 0.0022 * on, 0.4, len); fans[2].add(pod, 204 * Math.max(acc, 0.05), 0.0040 * on, 0.35, len);
        if ((count++ & 7) === 0) { cool.shape(f => (0.0015 + 0.013 * on) * Math.exp(-0.14 * Math.pow(Math.log2(f / 800), 2))); wind.shape(f => 0.034 * (v / 72) ** 2 * Math.exp(-0.12 * Math.pow(Math.log2(f / 480), 2))); }
        cool.add(pod, 1, len); wind.add(em.hull.buf, 1, len);
      },
      state: () => ({ engines: eng.map(e => e.look(nr)), apu: { n: apu.n * 100, ready: apu.ready, on: apu.on }, rotor: nr * 100, pitch, slap, brake, stopper: rub, sweep: 0 }), // sweep: the page draws the rotor disc as a wing that never swings
    };
  };
})(FlightSound);
