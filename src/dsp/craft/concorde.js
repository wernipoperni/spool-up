// Aerospatiale/BAC Concorde: four Rolls-Royce/Snecma Olympus 593 Mk 610 with reheat, in two pairs under the wing.
(F => {
  'use strict';
  const { clamp, mix, smooth, lerp, Rng, Wander, SVF, NoiseBank, Tone, Lobe, LARGE, Emitter, Turbofan, Burst, roarOf, drowned } = F;

  // Sources: heritageconcorde.com (7 + 7 compressor stages, one turbine each, 1.212 m, 4.04 m; reheat with one spray ring and one
  // flame holder, lights above 81 % N1; engine 4 held at 88 % N1 until 60 knots; visor and nose 0 / 5 / 12.5 degrees), Wikipedia (186 kg/s,
  // 139 kN dry, 169 kN with reheat: divided, the jet leaves at 750 and 910 m/s, far faster than the F101 without afterburner),
  // crews on pprune.org (start 3, 2 on ground air before the push-back, then 4, 1 with air from the neighbour; others tell 3, 4, 2, 1).
  // Estimated: shaft speeds, blade counts, idle, EGT, light-up speed, pitch of the howl, the diesel of the air cart, how long nose
  // and visor take.
  const OLYMPUS = {
    rpm1: 6500, rpm2: 8530, idle2: 0.65, max1: 1.0, max2: 1.0,
    map: [[0, 0], [0.10, 0.012], [0.25, 0.05], [0.30, 0.075], [0.45, 0.17], [0.65, 0.34], [0.78, 0.53], [0.90, 0.765], [0.955, 0.885], [1.0, 1.0]],
    // little rasp and most of it low, around 700 and 1,400 Hz: with the blade tone in front (4 kHz) it only hissed
    fan: { blades: 37, dia: 1.2, blades2: 53, grow: 1.0, orders: (k, r) => k >= 37 ? (k % 37 ? -22 : -12) : -14 + 11 * Math.max(Math.exp(-Math.pow(Math.log2(k / 6.5) / 0.4, 2)), Math.exp(-Math.pow(Math.log2(k / 13) / 0.32, 2)) * 0.9) + r.next() * 6 }, booster: 0, core: { blades: [43, 59], mix: [1, 0.55] }, turbine: [86, 97], gear: 41,
    starter: { ratio: 6.4, blades: 13, teeth: 27 }, motor: 0.27, motorTau: 6.0, cutout: 0.50, minFuel: 0.15, lightDelay: 1.5,
    spool: 0.034, accel: 0.080, decel: 0.080, leverCurve: 0.75, fanLag: 0.45, coast: 8, drag: 0.085, egt: [410, 770],
    jet: { speed: 750, peak: [112, 84, 70], hump: [0.60, 0.80], peak2: 370, finePeak: 1050, shift: [0.30, 0.46] }, // more than this in reheat blunts the crackle again
    ab: { speed: 910, gain: 6, delay: 0.5 },
    // hollow like a bottle you blow across: mostly odd overtones, from the first flame up to half power
    howl: { from: 0.17, to: 0.93, pitch: [[0.17, 96], [0.30, 132], [0.45, 172], [0.65, 224], [0.80, 282], [0.93, 350]], over: [1, 0.10, 0.46, 0.07, 0.22, 0.04] },
    lv: { fan: 0.036, buzz: 0.030, booster: 0, core: 0.009, shaft: 0.006, inlet: 0.034, starter: 0.045, growl: 0.034, fine: 0.033, jet: 0.106, turbine: 0.014, light: 0.170, abBang: 0.42, howl: 0.007 },
  };

  // The tearing of a very fast jet: dense showers of short rips, like strong cloth. A grain on top of the roar, no hiss of its own.
  class Rip {
    constructor(sr, rng) { this.sr = sr; this.r = rng; this.f = new SVF(); this.e = 0; this.a = 0; this.w = new Wander(rng, sr, 0.09); this.l = 0; }
    add(out, level, hz, len) {
      if (level < 1e-6 && this.l < 1e-6) return; const sr = this.sr, r = this.r, k = Math.exp(-1 / sr / 0.0045), rise = 1 - Math.exp(-1 / sr / 0.0004), odds = 110 * Math.exp(0.8 * this.w.step()) / sr, dl = (level - this.l) / len;
      this.f.set(sr, hz, 0.8); let e = this.e, a = this.a, l = this.l;
      for (let j = 0; j < len; j++) { l += dl; if (Math.abs(r.next()) < odds) e += 0.3 + Math.abs(r.next()) * 1.2; e *= k; a += rise * (e - a); this.f.run(r.next() * a * l * 7); out[j] += this.f.lp * 0.6 + this.f.bp * 0.4; }
      this.e = e; this.a = a; this.l = level;
    }
  }

  // The hollow howl is mostly breath: noise in a long pipe that is closed at one end, so only the odd overtones answer.
  class Hollow {
    constructor(sr, rng) { this.sr = sr; this.r = rng; this.f = [0, 1, 2].map(() => new SVF()); this.g = 0; this.w = new Wander(rng, sr, 0.35); this.v = new Wander(rng, sr, 0.08); }
    add(out, hz, level, len) {
      level *= Math.exp(0.22 * this.w.step() + 0.12 * this.v.step()); if (level < 1e-6 && this.g < 1e-6) return; const sr = this.sr, [a, b, c] = this.f, Q = 11, f = hz * (1 + 0.012 * this.w.v), m = Math.sqrt(3 * Q * sr / Math.PI / Math.max(f, 30)), dg = (level - this.g) / len; let g = this.g;
      a.set(sr, f, Q); b.set(sr, f * 3.02, Q * 1.6); c.set(sr, f * 5.05, Q * 2);
      for (let j = 0; j < len; j++) { g += dg; const x = this.r.next() * m * g; a.run(x); b.run(x); c.run(x); out[j] += a.bp + 0.34 * b.bp + 0.13 * c.bp; }
      this.g = level;
    }
  }

  // Ground air cart: a big eight-cylinder diesel turning a screw compressor, a hose as thick as a leg to the aircraft.
  class Cart {
    constructor(sim) {
      const sr = this.sr = sim.sr, rng = this.rng = new Rng(593); this.on = false; this.n = 0; this.lit = 0; this.want = 0; this.load = 0; this.rest = false; this.p = 0; this.k = 0; this.e = 0; this.a = 0; this.count = 0;
      this.own = Array.from({ length: 8 }, () => 1 + 0.28 * rng.next()); // no cylinder is like the other
      this.pipe = [new SVF().set(sr, 78, 1.1), new SVF().set(sr, 210, 1.0), new SVF().set(sr, 1500, 0.6)]; this.screw = [0, 1, 2].map(() => new Tone(sr, rng)); this.bank = new NoiseBank(sr, rng, 90, 9000, 0.9, 0.9); this.hum = new Tone(sr, rng); this.pop = new Burst(sr, rng); this.hiss = new Burst(sr, rng); this.w = new Wander(rng, sr, 0.25); this.hunt = new Wander(rng, sr, 0.8);
    }
    get ready() { return this.lit === 1 && (this.n > 0.95 || this.rest); }
    step(dt) {
      const was = this.n;
      if (this.on && !this.lit) { this.n += clamp(0.12 - this.n, 0, 0.06) * dt * 3 + dt * 0.010; if (this.n > 0.12) { this.lit = 1; this.pop.hit(0.10, 60, 0.7, 0.01, 0.16, 0.6); } }
      else if (this.on) this.n += clamp(((this.rest ? 0.42 : 1.02) - 0.03 * this.load - this.n) * 1.6, -0.10, this.n < 0.36 ? 0.11 : 0.14) * dt; // with an engine running nobody needs it, it ticks over
      else { if (this.lit) this.hiss.hit(0.08, 2300, 0.4, 0.03, 0.8); this.lit = 0; this.n = Math.max(0, this.n - (0.22 * this.n + 0.03) * dt); }
      if (was < 0.9 && this.n >= 0.9) this.hiss.hit(0.05, 1500, 0.5, 0.15, 0.5); // the hose fills
      this.load += (this.want * (this.lit ? 1 : 0) - this.load) * dt * 2.5;
    }
    render(len, out) {
      const n = this.n; if (n < 0.004) return; const sr = this.sr, r = this.rng, f = n * 1900 / 60 * (1 + 0.012 * this.hunt.step()), g =(this.lit ? 0.110 : 0.045) * (0.45 + 0.55 * n) * (1 + 0.6 * this.load) * Math.exp(0.10 * this.w.step()), dp = f * 4 / sr, fall = Math.exp(-1 / sr / 0.0048), rise = 1 - Math.exp(-1 / sr / 0.0008), [x, y, z] = this.pipe;
      for (let j = 0; j < len; j++) {
        this.p += dp; if (this.p >= 1) { this.p -= 1 + 0.22 * r.next(); this.k = (this.k + 1) & 7; this.e += this.own[this.k] * (1 + 0.40 * r.next()); } // each bang a little early or late
        this.e *= fall; this.a += rise * (this.e - this.a); const q = this.a * g; x.run(q); y.run(q); z.run(r.next() * q); out[j] += x.bp * 0.9 + y.bp * 0.8 + z.bp * 0.30;
      }
      this.hum.add(out, 190 + 900 * n, this.lit ? 0 : 0.012, 0.15, len); // electric starter of the cart
      const s = this.lit * n * n * (0.35 + 0.8 * this.load) * 0.008; this.screw[0].add(out, f * 17.4, s, 0.22, len); this.screw[1].add(out, f * 34.8, s * 0.8, 0.26, len); this.screw[2].add(out, f * 52.2, s * 0.4, 0.3, len);
      if ((this.count++ & 7) === 0) this.bank.shape(q => this.lit * n * (0.0035 + 0.009 * this.load) * Math.exp(-0.12 * Math.pow(Math.log2(q / 1000), 2))); this.bank.add(out, 1, len); this.pop.add(out, len); this.hiss.add(out, len);
    }
  }

  F.planes.concorde = sim => {
    const sr = sim.sr, rng = new Rng(207), wayOut = roarOf(143, 14, OLYMPUS), E = o => new Emitter(sr, o), Y = [5.8, 4.1, -4.1, -5.8]; // 1 to 4, from the left wing to the right
    const eng = Y.map((y, i) => new Turbofan(sim, Object.assign({}, OLYMPUS, { rpm1: 6500 + [0, 19, -14, 8][i], rpm2: 8530 + [0, -23, 17, 9][i], spool: 0.034 * (1 + [0, 0.04, -0.04, 0.02][i]), howl: Object.assign({}, OLYMPUS.howl, { pitch: OLYMPUS.howl.pitch.map(([a, b]) => [a, b * [1, 1.013, 0.99, 1.021][i]]) }) })));
    const cart = new Cart(sim), inletDir = x => 0.17 + 0.83 * smooth(-0.35, 0.5, x), nozzleDir = x => 0.55 - 0.45 * x;
    // seat over the front of the wing, the engines behind and below; the cockpit is 35 m in front of them
    const seat = (g, lp, az, spread, lfe) => ({ cabin: { g, lp, az, spread, lfe, wet: 0.22 }, cockpit: { g: g * 0.55, lp: lp * 0.7, az: Math.PI + (az > 0 ? -0.25 : 0.25), spread: 0.6, lfe: lfe * 0.6, wet: 0.1 } });
    const em = [], jets = [];
    for (const y of Y) {
      const s = Math.sign(y);
      em.push(E({ name: 'inlet', pos: [4, y, 2.6], size: 1.8, lfe: 0.04, wet: 0.16, dir: drowned(inletDir, eng[Y.indexOf(y)], 11), inside: seat(0.34, 900, 2.0 * s, 0.40, 0.05) }),
        E({ name: 'nozzle', pos: [-10.5, y, 2.7], size: 1.3, lfe: 0.20, wet: 0.18, dir: nozzleDir, inside: seat(0.40, 460, 2.6 * s, 0.50, 0.30) }));
      jets.push({ pos: [-18, y * 1.1, 2.8], size: 8, lfe: 0.38, wet: 0.28, big: wayOut.big, fine: wayOut.fine, split: wayOut.split, inside: seat(0.42, 300, 2.8 * s, 0.75, 0.45) });
    }
    const hose = E({ name: 'air cart', pos: [15, 10, 1.3], size: 2.5, lfe: 0.10, wet: 0.2, dir: () => 1, inside: { cabin: { g: 0.18, lp: 420, az: 0.9, spread: 0.4, lfe: 0.1 }, cockpit: { g: 0.14, lp: 420, az: 2.7, spread: 0.4, lfe: 0.1 } } });
    const air = E({ name: 'airframe', pos: [10, 0, 4], size: 26, lfe: 0.12, wet: 0.1, dir: () => 1, inside: { cabin: { g: 0.9, lp: 1500, az: 0, spread: 1 }, cockpit: { g: 1.4, lp: 3600, az: 0, spread: 0.9 } } });
    const pod = E({ name: 'cabin', outside: false, inside: { cabin: { g: 1, lp: 7000, az: 0, spread: 1, lfe: 0.04 }, cockpit: { g: 1.3, lp: 9000, az: 0, spread: 0.9, lfe: 0.04, wet: 0.12 } } });
    const nose = E({ name: 'nose', pos: [37, 0, 3.6], size: 2, lfe: 0.12, wet: 0.2, dir: () => 1, inside: { cabin: { g: 0.10, lp: 500, az: 0, spread: 0.3, lfe: 0.1 }, cockpit: { g: 1.1, lp: 4200, az: 0, spread: 0.35, lfe: 0.35, wet: 0.15 } } });
    const under = E({ name: 'gear', pos: [2, 0, 1], size: 8, lfe: 0.35, wet: 0.1, dir: () => 1, inside: { cabin: { g: 0.9, lp: 900, az: 0, spread: 0.8, lfe: 0.5 }, cockpit: { g: 1.2, lp: 1100, az: 0, spread: 0.7, lfe: 0.5 } } });
    const ground = E({ name: 'ground shake', pos: [-20, 0, 1], size: 24, lfe: 0.60, wet: 0, dir: x => 0.7 - 0.3 * x, inside: { cabin: { g: 0.55, lp: 200, az: Math.PI, spread: 1, lfe: 0.6 }, cockpit: { g: 0.3, lp: 200, az: Math.PI, spread: 1, lfe: 0.6 } } });
    em.push(hose, air, pod, nose, under, ground);

    const T = () => new Tone(sr, rng), four = f => [0, 1, 2, 3].map(f), rip = four(() => new Rip(sr, rng)), hollow = four(() => new Hollow(sr, rng)), whine = four(T), shake = [new Lobe(sr, rng, LARGE, 0.12, 0.9), new Lobe(sr, rng, LARGE, 0.07, 0.6)];
    const cool = new NoiseBank(sr, rng, 120, 11000, 1.2, 1.1), wind = new NoiseBank(sr, rng, 30, 9000, 1.2, 1.1), roll = new NoiseBank(sr, rng, 25, 1200, 1.2, 1.2), oil = new NoiseBank(sr, rng, 150, 5000, 1, 1.1), hum = [T(), T()], pump = [T(), T(), T()], clunk = new Burst(sr, rng), lock = new Burst(sr, rng), bump = new Burst(sr, rng);
    // Standing still the square intakes swallow the air in gusts: what comes out in front never stays even.
    const gust = four(() => [new Wander(rng, sr, 0.9), new Wander(rng, sr, 0.16)]), suck = [1, 1, 1, 1], breathe = (i, y, len) => { const to = Math.exp(0.13 * (gust[i][0].step() + gust[i][1].step()) * smooth(0.25, 0.8, eng[i].n1)), d = (to - suck[i]) / len; let g = suck[i]; for (let j = 0; j < len; j++) { g += d; y[j] *= g; } suck[i] = to; };
    let brake = 0, count = 0, flow = 0, droop = 0, deg = 0, visor = 0, run = 0, joint = 0;
    // nose lever: 0 all up, 1/3 visor down, 2/3 nose at 5 degrees for take-off, 1 = 12.5 degrees for landing
    const nosing = dt => {
      const wantV = droop > 0.17 ? 1 : 0, wantN = droop > 0.83 ? 12.5 : droop > 0.5 ? 5 : 0, v0 = visor, n0 = deg; // going down the visor is first, going up the nose
      if (wantV > visor) visor = Math.min(1, visor + dt / 4); else { deg += clamp((visor > 0.99 ? wantN : 0) - deg, -dt * 1.9, dt * 1.9); if (deg < 0.01 && wantV < visor) visor = Math.max(0, visor - dt / 4); }
      const move = v0 !== visor || n0 !== deg, there = (a, b, at) => a !== b && (a - at) * (b - at) <= 0 && Math.abs(a - at) > 1e-9; // reaches or passes a lock
      if (there(v0, visor, 0) || there(v0, visor, 1)) { clunk.hit(0.10, 95, 1.0, 0.003, 0.07, 0.5); lock.hit(0.05, 1300, 2, 0.001, 0.03); }
      if (there(n0, deg, 0) || there(n0, deg, 5) || there(n0, deg, 12.5)) { clunk.hit(0.20, 52, 0.9, 0.004, 0.12, 0.5); lock.hit(0.08, 760, 2, 0.001, 0.05); }
      run += ((move ? 1 : 0) - run) * dt * 7;
    };
    return {
      emitters: em, jets, firstView: 'beside', engines: eng, apu: cart,
      flyby: { from: 1150, to: 1900, speed: 145, height: 85, side: 0, slant: 0.15, climb: 0.11, ref: 75 },
      views: {
        beside: { trim: 3.5, lift: 1.5, at: [-13, 27, 0], ref: 25, facing: -Math.PI / 2 },
        front: { trim: -2.5, lift: 6, at: [29, 9, 0], ref: 29, facing: Math.PI },
        behind: { at: [-88, 34, 0], ref: 52, facing: -0.42 },
        cabin: { inside: true }, cockpit: { inside: true },
        runway: { at: [430, 65, 0], ref: 65, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 3.9, vr: 101, climb: 19, vmax: 250 },
      thrust: () => eng.reduce((a, e) => a + Math.pow(e.n1, 2) * (0.82 + 0.18 * e.ab), 0) / 4,
      brakes: () => brake,
      control(n, v) {
        const i = +n.slice(-1) - 1, k = n.slice(0, -1), set = (e, x) => { e.set = clamp(x, 0, 1); };
        if (n === 'throttle') for (const e of eng) set(e, v);
        else if (n === 'reheat') for (const e of eng) e.abSet = v;
        else if (n === 'apu') cart.on = !!v;
        else if (n === 'brake') brake = v;
        else if (n === 'nose') droop = clamp(v, 0, 1);
        else if (n === 'warm') for (const e of eng) e.warm(); // once they run nobody needs the cart
        else if (eng[i]) { if (k === 'starter') eng[i].starter = !!v && this.airSource(i); else if (k === 'fuel') eng[i].fuel = !!v; else if (k === 'throttle') set(eng[i], v); else if (k === 'reheat') eng[i].abSet = v; }
      },
      settle(flying) { for (const e of eng) { e.lever = flying ? 1 : e.set || 0; e.abWant = flying ? 1 : e.abSet || 0; e.settle(); } },
      // the cart, or a neighbour that already runs
      airSource: i => cart.ready || eng.some((e, k) => k !== i && e.running),
      step(dt, s) {
        // Below 60 knots the air rolling off the wing shakes the blades of engine 4: the real one is held at 88 % N1 until then.
        const slow = !s.fly && s.motion !== 'air' && s.speed < 31;
        eng.forEach((e, i) => { const f = s.fly && e.running; e.lever = f ? 1 : Math.min(e.set || 0, i === 3 && slow ? 0.832 : 1); e.abWant = f ? 1 : e.abSet || 0; if (e.starter && !this.airSource(i)) e.starter = false; e.step(dt, s); if (e.spark.on && !e.spark.t) e.spark.level = 0.26; }); // sparks as usual would drown in the diesel
        const n = eng.filter(e => e.running).length, awake = n > 0, busy = eng.some(e => e.starter); cart.rest = n > 1; cart.want = busy && n < 2 ? 1 : 0.12; cart.step(dt); // the first two on the cart, the other two on their neighbours
        nosing(dt); flow += ((awake && !busy ? 1 : 0) - flow) * dt / 3;
        if (s.motion === 'roll' && s.speed > 3) { joint += s.speed * dt / 7.5; if (joint > 1) { joint -= 1; bump.hit(0.06 * clamp(s.speed / 60, 0.15, 1.2), 44, 1.2, 0.004, 0.06, 0.6); } }
      },
      render(len, s) {
        let force = 0;
        for (let i = 0; i < 4; i++) {
          const e = eng[i], out = em[i * 2 + 1].buf; jets[i].now = e.now; e.render(len, em[i * 2].buf, out); breathe(i, em[i * 2].buf, len);
          const x = e.heat * Math.pow(e.n1, 3); rip[i].add(out, Math.max(0, x * (0.030 + 0.006 * e.ab) - 0.0015), 900 + 250 * e.ab, len); force += x * x * (0.45 + 0.55 * e.ab) / 4;
          hollow[i].add(out, lerp(e.o.howl.pitch, e.n2), 0.0135 * smooth(0.15, 0.24, e.n2) * (1 - smooth(0.80, 0.94, e.n2)) * Math.max(e.heat, 0.25 * e.air), len);
          whine[i].add(out, e.n2 * e.o.rpm2 / 60 * e.o.starter.ratio * e.o.starter.blades, 0.022 * e.air * clamp(0.3 + 3 * e.n2, 0, 1), 0.10, len); // the starter hangs below the engine, you hear it from the side too
        }
        const g = Math.sqrt(force) * (s.fly ? 0.7 : 1); shake[0].add(ground.buf, 31, 0.115 * g, 0.24); shake[1].add(ground.buf, 52, 0.070 * g, 0.22);
        cart.render(len, hose.buf);
        const v = s.fly ? 1.5 : s.speed / 100, c = pod.buf;
        if ((count++ & 7) === 0) {
          cool.shape(f => (0.0012 + 0.013 * flow) * Math.exp(-0.15 * Math.pow(Math.log2(f / 620), 2))); wind.shape(f => 0.030 * v * v * (s.view === 'cockpit' ? mix(0.55, 1.4, visor) : 1) * Math.exp(-0.12 * Math.pow(Math.log2(f / 430), 2)));
          roll.shape(f => (s.motion === 'roll' ? 0.045 * clamp(v, 0, 1.2) : 0) * Math.exp(-0.25 * Math.pow(Math.log2(f / 75), 2))); oil.shape(f => 0.012 * run * Math.exp(-0.25 * Math.pow(Math.log2(f / 900), 2)));
        }
        cool.add(c, 1, len); wind.add(air.buf, 1, len); roll.add(under.buf, 1, len); bump.add(under.buf, len);
        hum[0].add(c, 400, 0.0024 * flow, 0.03, len); hum[1].add(c, 1200, 0.0007 * flow, 0.04, len);
        oil.add(nose.buf, 1, len); clunk.add(nose.buf, len); lock.add(nose.buf, len);
        const w = 150 + 330 * run - deg * 3; pump[0].add(nose.buf, w, 0.030 * run, 0.10, len); pump[1].add(nose.buf, w * 2, 0.014 * run, 0.12, len); pump[2].add(nose.buf, w * 4.5, 0.008 * run, 0.15, len);
      },
      state: () => ({ engines: eng.map(e => e.state()), apu: { n: Math.min(100, cart.n * 100 / 0.96), ready: cart.ready, on: cart.on }, nose: deg, visor, noseMoves: run > 0.3, brake }),
    };
  };
})(FlightSound);
