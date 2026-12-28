// Lockheed SR-71 Blackbird: two Pratt & Whitney J58 with afterburner, and the start carts with their Buick V8s.
(F => {
  'use strict';
  const { B, TAU, clamp, mix, smooth, Rng, Wander, OnePole, SVF, NoiseBank, Steepen, Tone, Emitter, Turbofan, Burst, roarOf, drowned } = F;

  // Sources: AEHS "The J58 Start Cart" and thesr71blackbird.com (two 401 cubic inch Buicks per cart, eight straight pipes each, no mufflers, belt between
  // them, 4,800 to 4,900 rpm when the J58 turns 3,200, "Buicks out" there, idle 3,950, 16 shots of TEB), AEHS "SR-71 Propulsion System" (7,400 rpm), Wikipedia
  // (9 stages, 2 turbine stages, 8 cans, 6 tubes, 136 kg/s, 111 and 151 kN; the jet speeds follow from those three numbers).
  // Estimated: blade counts, first stage 1.15 m, fuel at 1,000 rpm, exhaust temperatures, times, slip of the coupling, spectrum of the jet.
  // How the Buicks speed up during the pull (1,500 rpm at first, 2,300 after 9 s, 3,070 after 15 s, 4,860 after 24 s): measured in a film of two real starts.
  const J58 = {
    rpm1: 7400, rpm2: 7400, idle2: 0.534, max1: 1.0, max2: 1.0, map: [[0, 0], [1, 1]], // one shaft: everything turns together
    fan: { blades: 32, dia: 1.15, blades2: 41, grow: 0.5, orders: (k, r) => k >= 32 ? (k % 32 ? -20 : -9) : -15 + 9 * Math.max(Math.exp(-Math.pow(Math.log2(k / 16) / 0.3, 2)), Math.exp(-Math.pow(Math.log2(k / 5) / 0.5, 2)) * 0.9) + r.next() * 6 }, booster: 0, core: { blades: [53, 67], mix: [1, 0.5] }, turbine: [82, 96], gear: 19, clatter: 3,
    starter: { ratio: 1.52, blades: 1, teeth: 1 }, motor: 0.60, motorTau: 47, cutout: 3200 / 7400, minFuel: 0.135, lightDelay: 0.8,
    spool: 0.024, accel: 0.12, decel: 0.12, leverCurve: 0.75, fanLag: 0.05, coast: 1, drag: 0.085, egt: [250, 800],
    jet: { speed: 800, peak: [84, 78, 66], hump: [0.55, 0.80], peak2: 235, finePeak: 760, shift: [0.19, 0.50] },
    ab: { speed: 1050, gain: 8, delay: 0.7 },
    lv: { fan: 0.031, buzz: 0.078, booster: 0, core: 0.013, shaft: 0.009, inlet: 0.030, starter: 0, growl: 0.027, fine: 0.044, jet: 0.152, turbine: 0.014, light: 0.21, abBang: 0.46, howl: 0, pipe: 0.029, cell: 0.034 },
  };
  const SHOTS = 16;

  class Turbojet extends Turbofan {
    constructor(sim, o) { super(sim, o); const T = () => new Tone(this.sr, this.rng); this.pipe = [T(), T(), T()]; this.cell = [T(), T()]; this.crack = new Burst(this.sr, this.rng); this.clunk = new Burst(this.sr, this.rng); this.teb = SHOTS; this.flash = 0; }

    step(dt, sim) {
      const lit = this.lit, burner = this.abLit, pulled = this.air > 0, held = this.starter;
      this.tick = 9; // no spark plugs: this fuel only lights with a shot of TEB, and without TEB not at all
      if (!this.teb) { this.wait = 0; this.abWait = 0; }
      super.step(dt, sim); this.n1 = this.n2; this.flash = Math.max(0, this.flash - dt);
      if (this.lit && !lit) { this.teb--; this.flash = 1.25; this.crack.hit(0.10, 330, 0.7, 0.003, 0.08, 0.9); }
      if (this.abLit && !burner) { this.teb--; this.flash = 1.1; this.crack.hit(0.55, 210, 0.6, 0.0015, 0.075, 0.85); }
      if (!this.abLit && burner) this.lag = 0.1 + 0.9 * Math.abs(this.rng.next()); // the two never light at the same moment, the nose jerks
      if ((!pulled && this.air > 0) || (held && !this.starter)) { this.valve.on = false; this.clunk.hit(0.12, held ? 95 : 130, 1.2, 0.002, 0.07, 0.5); } // a steel probe goes in and out instead of a valve
    }

    render(len, inlet, nozzle, cells) {
      super.render(len, inlet, nozzle); const n = clamp(this.n2, 0, 1), v = this.now, lv = this.o.lv, h = this.heat;
      // the shared law expects a slow fan at idle; this shaft is at half speed there and yet pushes only a twentieth
      const k = mix(0.42, 1, smooth(0.56, 0.96, n)); v[0] *= k; v[1] *= k;
      // hollow tone of the long tailpipe behind the turbine, an organ pipe that the roar drowns later
      const p = lv.pipe * h * smooth(0.10, 0.45, n) * (1 - 0.95 * smooth(0.62, 0.95, n)), f = (54 + 26 * n) * (1 + 0.05 * this.gust.v); for (let i = 0; i < 3; i++) this.pipe[i].add(nozzle, f * [1, 2.03, 3.1][i], p * [1, 0.8, 0.5][i], 0.99, len);
      // the turbulence tears through the standing shock diamonds: a harsh band, strongest to the side and ahead
      const c = lv.cell * h * smooth(0.82, 1, n) * (0.45 + 0.85 * this.ab), w = 1 + 0.03 * this.growlW.v; this.cell[0].add(cells, mix(610, 500, this.ab) * w, c, 0.98, len); this.cell[1].add(cells, mix(1240, 1030, this.ab) * w, c * 0.55, 0.98, len);
      this.crack.add(nozzle, len); this.clunk.add(inlet, len);
    }

    state() { return Object.assign(super.state(), { turns: this.n2 * 7400, green: clamp(this.flash / 0.6, 0, 1), teb: this.teb }); }
  }

  // --- Buick V8, 6.6 litres ---
  // Firing order 1-2-7-8-4-5-6-3, odd numbers on the right. A bank therefore never fires evenly but at 180, 270, 180 and 90 degrees:
  // that is the burble. Every cylinder blows down through a pipe of its own, short on the outside, long under the engine.
  const BANK = [0, 1, 0, 1, 1, 0, 1, 0], N = 720, OPEN = 126, LOUD = 3.4, LIFT = new Float64Array(N + 2), PUSH = new Float64Array(N + 2);
  for (let d = 0; d <= N; d++) { LIFT[d] = d > OPEN && d < 394 ? Math.pow(Math.sin(Math.PI * (d - OPEN) / 268), 1.15) : 0; PUSH[d] = d > 180 && d < 360 ? Math.sin(Math.PI * (d - 180) / 180) : 0; }

  class V8 {
    constructor(sr, rng, outside) {
      this.sr = sr; this.r = rng; this.th = Math.abs(rng.next()); const Z = () => new Float64Array(8); this.p = Z(); this.um = Z(); this.at = new Int32Array(8); this.was = new Int32Array(8);
      this.len = BANK.map((b, i) => Math.round(sr / 48000 * (b === outside ? 40 + i * 1.3 : 78 + i * 2.1))); this.fw = this.len.map(n => new Float64Array(n)); this.bk = this.len.map(n => new Float64Array(n));
      this.side = BANK.map(b => b === outside ? 1 : 0.5); // the near row of pipes barks at you, the other one shouts to the far side
      this.good = BANK.map(() => 1 + rng.gauss() * 0.06); this.nf = new SVF().set(sr, 1150, 0.55); this.chest = new OnePole().set(sr, 110); this.hiss = 0;
    }
    // load 0..1 = how full the cylinders are, burn 0..1 = share of them that catches, pops = chance of a bang in the hot pipes
    add(out, len, rpm, load, burn, pops) {
      const { p, um, at, was, len: L, fw, bk, r, nf, side } = this, step = rpm / 120 / this.sr, blow = 1500 / this.sr, push = 0.30 * rpm / 4800 * mix(0.35, 1, load), rough = mix(0.24, 0.05, smooth(0.2, 0.7, load)); let th = this.th, hs = this.hiss;
      for (let j = 0; j < len; j++) {
        th += step; if (th >= 1) th -= 1; let y = 0, h = 0, w = 0;
        for (let i = 0; i < 8; i++) {
          let x = th - i / 8; if (x < 0) x += 1; const k = x * N, a = k | 0; let q = 0;
          if (a >= OPEN && was[i] < OPEN) { // the valve opens: what is left of the bang rushes out
            const luck = Math.abs(r.next()); p[i] = luck > burn ? (Math.abs(r.next()) < pops ? 0.9 : 0.004) : mix(0.10, 1, load) * this.good[i] * Math.max(0.1, 1 + r.gauss() * rough); }
          was[i] = a; const l = LIFT[a] + (LIFT[a + 1] - LIFT[a]) * (k - a);
          if (l > 1e-5) { q = l * Math.sqrt(p[i]); p[i] = Math.max(0, p[i] - q * blow); q += PUSH[a] * push; }
          const g = at[i], back = bk[i][g], come = fw[i][g]; fw[i][g] = back * 0.82 + q; const refl = -0.70 * come; bk[i][g] = bk[i][g] * 0.28 + refl * 0.72; if (++at[i] >= L[i]) at[i] = 0;
          const v = come - refl; y += (v - um[i]) * side[i]; um[i] = v; w += v * side[i]; if (v > 0) h += v * v * v;
        }
        hs += 0.25 * (h - hs); nf.run(r.next()); out[j] += y + this.chest.run(w) * 0.045 + nf.bp * hs * 0.05; // chest: the slow push of the gas under the cart, felt more than heard
      }
      this.th = th; this.hiss = hs;
    }
  }

  // AG-330: two of them side by side, a belt between their gearboxes, one shaft up into the jet engine
  class StartCart {
    constructor(sim, seed) {
      const sr = this.sr = sim.sr, r = this.rng = new Rng(seed), T = () => new Tone(sr, r); this.v = [new V8(sr, r, 0), new V8(sr, r, 1)]; this.rpm = [0, 0]; this.lit = [0, 0]; this.t = 0; this.on = false; this.rest = false; this.pull = false; this.load = 0.1; this.flare = [0, 0]; this.over = 0; this.idle = 0; this.sag = new Wander(r, sr, 0.35); this.slip = new Wander(r, sr, 1.6);
      this.motor = [T(), T()]; this.gear = [T(), T()]; this.buf = new Float32Array(B); this.lp = [new OnePole().set(sr, 5200), new OnePole().set(sr, 8500)]; this.deep = new OnePole().set(sr, 150); this.bark = new SVF().set(sr, 760, 0.6); this.steep = new Steepen(64); this.rms = 0.03; this.dc = 0;
    }
    get ready() { return this.on && this.t > 6 && this.lit[1] > 0; }
    get warmth() { return this.on ? clamp(this.t / 6, 0, 1) : 0; }
    // jet = speed of the jet engine's shaft, 0..1
    step(dt, pull, jet) {
      if (this.on) this.t += dt; else { this.t = 0; this.lit[0] = this.lit[1] = 0; pull = false; }
      if (this.pull && !pull) this.over = 1; this.pull = pull; this.idle = pull ? 0 : this.idle + dt; this.over = Math.max(0, this.over - dt / 1.5); const sag = this.sag.step(), slip = this.slip.step();
      this.load += ((pull ? 0.98 : this.over > 0.85 ? 0.5 : Math.max(this.flare[0], this.flare[1]) > 0.35 ? 0.45 : 0.10) - this.load) * dt * (pull ? 5 : 9);
      for (let k = 0; k < 2; k++) {
        const crank = this.on && !this.lit[k] && this.t > k * 1.3; // one after the other
        if (crank && this.t > 1.0 + k * 1.7) { this.lit[k] = 1; this.flare[k] = 1; } this.flare[k] = Math.max(0, this.flare[k] - dt / 1.3);
        // Under load the fluid coupling slips at first: they bellow at 1,500 while the jet hardly turns, later they are tied to its shaft.
        const tied = 1.52 * 7400 * jet, want = !this.lit[k] ? (crank ? 185 : 0) : pull ? tied + (1550 + 60 * sag) * clamp(1 - tied / 4860, 0, 1) + tied * ((k ? 0.006 : -0.004) + 0.003 * slip) : [830, 905][k] + 22 * sag + 260 * (1 - this.warmth) + 1500 * smooth(0.3, 1, this.flare[k]) + (this.over > 0.85 ? 4900 : 0);
        this.rpm[k] += (want - this.rpm[k]) * dt * (pull ? 2.2 : crank ? 8 : !this.lit[k] ? 3.2 : want > this.rpm[k] ? 5 : 1.5); if (want === 0 && this.rpm[k] < 60) this.rpm[k] = 0;
      }
    }
    render(len, out) {
      const [a, b] = this.rpm; if (a + b < 1 && this.rms < 1e-4) return; const y = this.buf, pull = this.pull, load = this.load; y.fill(0);
      for (let k = 0; k < 2; k++) if (this.rpm[k] > 1) { const cold = 1 - this.warmth, over = this.over > 0 && this.over < 0.85 && !pull; this.v[k].add(y, len, this.rpm[k], load, this.lit[k] ? (over ? 0.55 : pull ? 0.998 : 0.95 - 0.13 * cold) : 0, over ? 0.35 * this.over : 0.01); }
      const bark = 1.3 * load; let e = 0; for (let j = 0; j < len; j++) { const v = this.lp[1].run(this.lp[0].run(y[j])); this.bark.run(v); y[j] = v + 1.2 * this.deep.run(v) + bark * this.bark.bp; e += y[j] * y[j]; }
      this.rms += (Math.sqrt(e / len) - this.rms) * 0.02; this.steep.run(y, mix(0.6, 5, load) / Math.max(0.004, this.rms));
      const g = LOUD * mix(1.75, 1.05 * Math.pow(clamp(Math.min(a, b), 1200, 4860) / 4860, 0.25), load); let d = this.dc; for (let j = 0; j < len; j++) { d += 0.0011 * (y[j] - d); out[j] += (y[j] - d) * g; } this.dc = d; // the idle a little louder than it is, or it gets lost in a living room
      const turn = Math.min(a, b), c = this.lit.map((l, k) => !l && this.on && this.t > k * 1.3 ? 1 : 0), m = c[0] + c[1]; // starter motors labour over every compression
      const beat = 0.65 + 0.35 * Math.sin(this.v[c[0] ? 0 : 1].th * TAU * 8); this.motor[0].add(out, 440 + 12 * beat, 0.015 * m * beat, 0.5, len); this.motor[1].add(out, 1205 + 34 * beat, 0.010 * m * beat, 0.55, len);
      const s = pull ? smooth(400, 4800, turn) : 0; this.gear[0].add(out, turn / 60 * 23, 0.005 * s, 0.45, len); this.gear[1].add(out, turn / 60 * 37, 0.003 * s, 0.50, len); // right-angle gearbox, hardly audible beside the pipes
    }
  }

  F.planes.sr71 = sim => {
    const sr = sim.sr, rng = new Rng(71), wayOut = roarOf(136, 13, J58), E = o => new Emitter(sr, o), Y = [4.6, -4.6];
    const eng = Y.map((y, i) => new Turbojet(sim, Object.assign({}, J58, { rpm1: 7400 + [0, 19][i], rpm2: 7400 + [0, 19][i], spool: J58.spool * [1, 1.06][i] }))), cart = [new StartCart(sim, 330), new StartCart(sim, 401)], call = [false, false];
    let spike = 0, spikeWant = 0, spikeRun = 0, power = false, brake = 0, count = 0, lung = 0;
    // The cone narrows the way in when it moves back. The air then rushes through at the speed of sound and carries the whine back inside.
    const inletDir = x => (0.14 + 0.86 * smooth(-0.75, 0.45, x)) * (1 - 0.55 * spike * smooth(0.6, 1, Math.max(eng[0].n2, eng[1].n2))), nozzleDir = x => 0.55 - 0.45 * x, cellDir = x => 0.62 + 0.38 * x;
    const pit = (g, lp, az, spread, lfe) => ({ cockpit: { g, lp, az, spread, lfe, wet: 0.10 } }), em = [], jets = [];
    for (const y of Y) {
      const s = Math.sign(y);
      em.push(E({ name: 'inlet', pos: [1.5, y, 2.3], size: 1.6, lfe: 0.04, wet: 0.16, dir: drowned(inletDir, eng[Y.indexOf(y)], 10, 2.5), inside: pit(0.24, 1100, 2.7 * s, 0.5, 0.05) }),
        E({ name: 'nozzle', pos: [-11.3, y, 2.4], size: 1.3, lfe: 0.24, wet: 0.18, dir: nozzleDir, inside: pit(0.34, 400, 2.9 * s, 0.6, 0.3) }),
        E({ name: 'shock diamonds', pos: [-15, y, 2.4], size: 4, lfe: 0.05, wet: 0.2, dir: cellDir, inside: pit(0.20, 500, 3.0 * s, 0.7, 0.1) }),
        E({ name: 'start cart', pos: [-5, y + 1.9 * s, 0.7], size: 1.6, lfe: 0.34, wet: 0.28, dir: () => 1, inside: pit(0.32, 620, 2.6 * s, 0.5, 0.35) }));
      jets.push({ pos: [-18, y, 2.6], size: 7, lfe: 0.40, wet: 0.28, big: wayOut.big, fine: wayOut.fine, split: wayOut.split, inside: pit(0.34, 190, 3.0 * s, 0.8, 0.5) });
    }
    const air = E({ name: 'airframe', pos: [0, 0, 3], size: 16, lfe: 0.15, wet: 0.1, dir: () => 1, inside: pit(1.3, 2600, 0, 1, 0.15) });
    const suit = E({ name: 'cockpit', outside: false, inside: pit(1, 9000, 0, 0.9, 0.04) });
    em.push(air, suit);

    const cool = new NoiseBank(sr, rng, 120, 11000, 1.3, 1.1), wind = new NoiseBank(sr, rng, 30, 9000, 1.3, 1.1), breath = new NoiseBank(sr, rng, 350, 7000, 1.3, 1.2), roll = new NoiseBank(sr, rng, 25, 1200, 1.2, 1.2), hum = [new Tone(sr, rng), new Tone(sr, rng)], drive = [new Tone(sr, rng), new Tone(sr, rng)];
    const each = f => { f(0); f(1); };
    return {
      emitters: em, jets, firstView: 'beside', engines: eng, carts: cart,
      flyby: { from: 1300, to: 2000, speed: 280, height: 65, side: 0, slant: 0.18, climb: 0.10, ref: 68 },
      views: {
        beside: { trim: 1.5, lift: 2, at: [-7, -20, 0], ref: 23, facing: Math.PI / 2 }, // on the right, where the first engine is started
        front: { trim: -1, lift: 5.5, at: [30, 4, 0], ref: 26, facing: Math.PI },
        behind: { at: [-72, 28, 0], ref: 46, facing: -0.44 },
        cockpit: { inside: true },
        runway: { at: [420, 65, 0], ref: 65, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 4.6, vr: 105, climb: 34, vmax: 290 },
      thrust: () => eng.reduce((a, e) => a + Math.pow(clamp((e.n1 - 0.40) / 0.60, 0, 1), 1.6) * (0.70 + 0.30 * e.ab), 0) / 2,
      brakes: () => brake,
      control(n, v) {
        const i = +n.slice(-1) - 1, k = n.slice(0, -1), set = (e, x) => { e.set = clamp(x, 0, 1); };
        if (n === 'throttle') for (const e of eng) set(e, v);
        else if (n === 'reheat') for (const e of eng) e.abSet = v;
        else if (n === 'apu') { power = !!v; each(q => { cart[q].rest = power && eng[q].running; cart[q].on = power && !eng[q].running; if (!power) call[q] = eng[q].starter = false; }); }
        else if (n === 'brake') brake = v;
        else if (n === 'spike') spikeWant = clamp(v, 0, 1);
        else if (n === 'warm') { power = true; each(q => { eng[q].warm(); eng[q].n1 = eng[q].n2; cart[q].on = call[q] = false; cart[q].rest = true; cart[q].rpm.fill(0); }); }
        else if (eng[i]) {
          if (k === 'starter') { call[i] = !!v && power; if (!v) eng[i].starter = false; else if (power && !cart[i].on) { cart[i].on = true; cart[i].rest = false; } } // a cart that was switched off comes back when it is called
          else if (k === 'fuel') eng[i].fuel = !!v; else if (k === 'throttle') set(eng[i], v); else if (k === 'reheat') eng[i].abSet = v;
        }
      },
      settle(flying) { for (const e of eng) { e.lever = flying ? 1 : e.set || 0; e.abWant = flying ? 1 : e.abSet || 0; e.settle(); e.n1 = e.n2; if (!flying) e.teb = SHOTS; } }, // the crew fills up after every landing
      step(dt, s) {
        each(i => {
          const e = eng[i], c = cart[i], f = s.fly && e.running; e.lever = f ? 1 : e.set || 0; e.abWant = f ? 1 : e.abSet || 0;
          if (call[i] && c.ready) { call[i] = false; e.starter = true; } if (e.starter && !c.ready) e.starter = false;
          e.step(dt, s); c.step(dt, e.starter, e.n2); if (c.on && e.running && !e.starter && c.idle > 5) { c.on = false; c.rest = true; }
          if (!e.lit && e.n2 < 0.02) e.teb = SHOTS;
        });
        const d = clamp(spikeWant - spike, -dt / 5, dt / 5); spike += d; spikeRun += ((Math.abs(d) > 1e-7 ? 1 : 0) - spikeRun) * dt * 6;
        lung = (lung + dt / 4.2) % 1;
      },
      render(len, s) {
        each(i => { jets[i].now = eng[i].now; eng[i].render(len, em[i * 4].buf, em[i * 4 + 1].buf, em[i * 4 + 2].buf); cart[i].render(len, em[i * 4 + 3].buf); drive[i].add(em[i * 4].buf, [310, 317][i] * (0.4 + 0.6 * spikeRun), 0.028 * spikeRun, 0.12, len); });
        const v = s.speed / 95 + (s.fly ? 2.3 : 0), live = eng.some(e => e.running) ? 1 : 0;
        if ((count++ & 7) === 0) {
          // sealed in a pressure suit: cooling air, and your own breath in the helmet
          const q = lung < 0.36 ? Math.sin(lung / 0.36 * Math.PI) : lung > 0.46 && lung < 0.90 ? 0.6 * Math.sin((lung - 0.46) / 0.44 * Math.PI) : 0, at = lung < 0.4 ? 1900 : 900;
          cool.shape(f => (0.002 + 0.016 * live) * Math.exp(-0.15 * Math.pow(Math.log2(f / 800), 2))); breath.shape(f => 0.011 * q * Math.exp(-0.5 * Math.pow(Math.log2(f / at), 2)));
          wind.shape(f => 0.030 * v * v * Math.exp(-0.12 * Math.pow(Math.log2(f / 420), 2))); roll.shape(f => (s.motion === 'roll' ? 0.04 * clamp(v, 0, 1.2) : 0) * Math.exp(-0.25 * Math.pow(Math.log2(f / 75), 2)));
        }
        cool.add(suit.buf, 1, len); breath.add(suit.buf, 1, len); wind.add(air.buf, 1, len); roll.add(air.buf, 1, len); hum[0].add(suit.buf, 400, 0.004 * live, 0.03, len); hum[1].add(suit.buf, 1200, 0.0012 * live, 0.03, len);
      },
      state: () => ({
        engines: eng.map((e, i) => Object.assign(e.state(), { starter: e.starter || call[i] })), spike, brake,
        apu: { n: Math.min(...cart.map(c => c.rest ? 1 : c.warmth)) * 100, ready: power && cart.every(c => c.rest || c.ready), on: cart.some(c => c.on), rpm: Math.max(...cart.map(c => c.rpm[0])), pull: cart.some(c => c.pull) },
      }),
    };
  };
})(FlightSound);
