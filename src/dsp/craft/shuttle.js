// Space Shuttle on its launch pad: three RS-25 main engines and two solid boosters. The first rocket: nothing sucks in air, nothing rolls.
//
// Sources: Wikipedia, RS-25 (pumps at 35,360, 28,120, 16,185 and 5,150 rpm, nozzle 3.1 m long and 2.30 m wide, 67 to 109 %, engines start 120 ms apart from
// T-6.6 s, five launches stopped after that); Rogers report, chapter 3 (full thrust while still bolted down, the bending is released at lift-off); space.com and NASA countdown
// pages (T-5 min hydraulic power, T-16 s water, T-10 s hydrogen igniters, T-0 boosters); Shuttle systems display manual (APU 72,000 rpm, hydrazine), NASA TM on the APU
// (runs on pulses of fuel); Gee, Kellison and others, BYU, on Shuttle boosters and SLS (steep shocks, skewed change of pressure, loudest at a slant behind).
// Known, not looked up again: tank vents shut at about T-3 min, 124 s of booster thrust, tower clear after 7 s, about 10 % of throttle per second, sway of the stack back within
// some six seconds. Estimated: blade counts of the pumps, how fast the APU valves pulse, peaks of both roars (from nozzle width and speed), every level, course of the first minute.
(F => {
  'use strict';
  const { B, TAU, clamp, mix, smooth, db, Rng, Wander, SVF, NoiseBank, Steepen, Tone, Lobe, LARGE, FINE, Emitter, Burst, Sim, lerp } = F;
  const LOW = 0.67, TOP = 1.044, BURN = 124, hill = (f, mid, w) => Math.exp(-w * Math.pow(Math.log2(f / mid), 2));
  const PUMP = [[0, 0], [0.35, 0.03], [0.8, 0.20], [1.4, 0.50], [2.0, 0.74], [2.7, 0.92], [3.4, 1]], PUSH = [[1.3, 0], [1.5, 0.14], [2.2, 0.32], [2.9, 0.82], [3.6, 1]]; // over seconds since the valves opened

  // Random kicks on a band of noise: fizzing sparks, spray, rattling panels
  class Kicks {
    constructor(sr, rng, hz, q, decay) { this.sr = sr; this.r = rng; this.f = new SVF().set(sr, hz, q); this.gain = Math.sqrt(q / hz * sr / 4); this.fall = Math.exp(-1 / sr / decay); this.e = 0; }
    add(out, level, rate, bed = 0, len = B) {
      if (level < 1e-6 && this.e < 1e-6) return; const { r, f, gain, fall } = this, p = rate / this.sr; let e = this.e;
      for (let j = 0; j < len; j++) { if (r.next() * 0.5 + 0.5 < p) e += level * Math.exp(0.8 * r.gauss()); e *= fall; f.run(r.next() * gain); out[j] += f.bp * (e + bed * level); }
      this.e = e;
    }
  }

  // --- three small turbines that burn hydrazine and drive the hydraulic pumps. The fuel comes in shots: that is their chatter. ---
  class Hydraulics {
    constructor(sim) {
      const sr = sim.sr, rng = new Rng(72); this.on = false; this.clock = 0; this.load = 0;
      this.u = [0, 1, 2].map(k => ({ n: 0, at: k * 1.4, slack: [0.030, 0.024, 0.035][k], open: 0, e: 0, blast: new Lobe(sr, rng, FINE, 0.02, 0.3), low: new Lobe(sr, rng, LARGE, 0.03, 0.3), whine: [0, 1, 2].map(() => new Tone(sr, rng)), shot: new Burst(sr, rng), tune: [1, 1.013, 0.991][k] }));
    }
    get n() { return this.u.reduce((a, u) => a + Math.min(1, u.n), 0) / 3; }
    get ready() { return this.u.every(u => u.n > 0.95); }
    step(dt) {
      this.clock = this.on ? this.clock + dt : 0;
      for (const u of this.u) {
        if (this.on && this.clock > u.at) { // valve open until it is a little too fast, shut until it is a little too slow
          if (u.n > 1 + u.slack) u.open = 0; else if (u.n < 1 && !u.open) { u.open = 1; u.shot.hit(0.050, 190, 0.7, 0.004, 0.045); }
          u.n += dt * (u.open ? (u.n < 0.94 ? 0.42 * (1.14 - u.n) : 0.17) : -0.075 * (1 + this.load));
        } else { u.open = 0; u.n = Math.max(0, u.n - (u.n * 0.17 + 0.008) * dt); }
        u.e += ((u.open ? 1 : 0.10 * u.n) - u.e) * Math.min(1, dt * (u.open ? 160 : 34));
      }
    }
    render(out, len) {
      for (const u of this.u) {
        const g = u.e * (0.4 + 0.6 * u.n); u.blast.add(out, 700 + 700 * u.n, 0.028 * g, 0.2); u.low.add(out, 190, 0.026 * g, 0.2); u.shot.add(out, len);
        const w = Math.pow(u.n, 2), f = u.n * u.tune; u.whine[0].add(out, 1200 * f, 0.0085 * w, 0.8, len); u.whine[1].add(out, 588 * f, 0.0075 * w, 0.75, len); u.whine[2].add(out, 3600 * f, 0.0042 * w, 0.85, len); // turbine shaft, nine pistons of the pump, gears
      }
    }
  }

  // --- RS-25: two pumps that scream up in two seconds, then a dense, bright, even roar ---
  class RS25 {
    constructor(sim, k) {
      const sr = sim.sr, rng = this.r = new Rng(2500 + k * 37), T = () => new Tone(sr, rng), K = () => new Burst(sr, rng);
      this.k = k; this.tune = [1, 1.0065, 0.9925][k]; this.fuel = this.go = this.lit = false; this.t = 0; this.goal = 1; this.thrust = 0; this.pump = 0; this.gas = 15; this.hot = 0; this.flow = 0; this.stray = 0; this.turn = 0;
      this.scream = [0, 1, 2, 3, 4].map(T); this.air = new Lobe(sr, rng, FINE, 0.03, 0.4); this.bright = new Lobe(sr, rng, FINE, 0.04, 0.5); this.body = new Lobe(sr, rng, LARGE, 0.05, 0.5); this.gush = new Lobe(sr, rng, FINE, 0.04, 0.3);
      this.valve = K(); this.pre = K(); this.boom = K(); this.boom2 = K(); this.pops = [K(), K(), K()]; this.waft = [0.11, 0.42].map(s => new Wander(rng, sr, s)); this.now = new Float64Array(8);
    }
    get running() { return this.go && this.t > 3.5; }
    start(stray) { this.go = true; this.t = 0; this.goal = 1; this.stray = stray; this.valve.hit(0.06, 520, 1.1, 0.002, 0.05, 0.8); }
    poise(goal) { this.go = this.lit = true; this.t = 20; this.goal = this.thrust = goal; this.pump = 0.42 + 0.555 * goal; this.gas = 640; this.hot = 0; }
    step(dt, ask) {
      const r = this.r, was = this.t;
      if (this.go && !this.fuel) { this.go = this.lit = false; this.valve.hit(0.10, 300, 0.7, 0.003, 0.10, 0.8); this.pops[0].hit(0.16 * this.thrust, 75, 0.7, 0.01, 0.12, 0.5); this.pops[1].hit(0.10 * this.thrust, 420, 0.6, 0.03, 0.30); }
      if (this.go) {
        const t = this.t += dt, at = x => was < x && t >= x;
        if (at(0.55)) this.pre.hit(0.10, 230, 0.8, 0.012, 0.14, 0.7); // both preburners
        if (at(1.3)) { this.lit = true; this.hot = this.stray; const g = 0.30 * (1 + 1.5 * this.stray); this.boom.hit(g, 46, 0.7, 0.018, 0.24, 0.45); this.boom2.hit(g * 0.7, 210, 0.5, 0.02, 0.32); }
        if (t > 1.35 && t < 3.1 && r.next() * 0.5 + 0.5 < dt * 9) this.pops[++this.turn % 3].hit(0.13 * (1 + 0.6 * r.next()), 130 + 90 * r.next(), 0.6, 0.004, 0.05, 0.7);
        if (t > 5.5) this.goal += clamp(ask - this.goal, -0.12 * dt, 0.12 * dt);
        this.thrust += (lerp(PUSH, t) * this.goal - this.thrust) * dt * 14; this.pump += (lerp(PUMP, t) * (0.42 + 0.555 * this.goal) - this.pump) * dt * 12;
      } else { this.thrust = Math.max(0, this.thrust - (this.thrust * 2.6 + 0.01) * dt); this.pump = Math.max(0, this.pump - (this.pump * 0.62 + 0.004) * dt); }
      this.flow += ((this.go ? 1 : 0) - this.flow) * dt * (this.go ? 5 : 0.55); this.hot = Math.max(0, this.hot - dt / 3);
      this.gas += ((this.go ? this.t < 1 ? 15 : mix(520, 655, (this.goal - LOW) / (TOP - LOW)) + (this.t < 3 ? 160 : 0) : 15) - this.gas) * dt * (this.go ? 1.4 : 0.12);
    }
    render(out, len, shape) { // shape: how much gets out sideways while it stands or flies
      const p = this.pump, x = this.thrust, f = 589.3 * p * this.tune, g = 468.7 * p * (2 - this.tune), waft = Math.exp(0.09 * this.waft[0].step() + 0.10 * this.waft[1].step()), bare = 1 - 0.62 * smooth(0.35, 1, x); // later the roar covers the pumps
      // first stage of each big pump, their shafts, the small fuel pump
      const q = 0.040 * Math.pow(p, 1.4) * bare; this.scream[0].add(out, g * 4, q, 0.72, len); this.scream[1].add(out, f * 4, q * 0.95, 0.76, len); this.scream[2].add(out, f * 6, q * 0.6, 0.82, len); this.scream[3].add(out, f, q * 0.8, 0.6, len); this.scream[4].add(out, f * 1.83, q * 0.7, 0.7, len);
      this.air.add(out, clamp(f * 4.6, 200, 3400), q * 1.5, 0.16); this.gush.add(out, 2600, 0.022 * this.flow * (this.go ? 1 - smooth(0.2, 0.9, x) : 0.9), 0.2); // cold hydrogen before the flame, helium that cleans the pipes after it
      this.bright.add(out, 1700, 0.008 * Math.pow(x, 1.8) * waft, 0.10); this.body.add(out, 260, 0.018 * Math.pow(x, 1.8) * waft, 0.12);
      for (const b of [this.valve, this.pre, this.boom, this.boom2, ...this.pops]) b.add(out, len);
      const v = this.now, young = this.go && this.t < 3.3 ? 1 : 0; v[0] = 0.068 * Math.pow(x, 1.9) * waft * shape; v[1] = 0.036 * Math.pow(x, 1.8) * waft * shape; v[2] = 84; v[3] = 0.75; v[4] = 1800; v[5] = 0.12 * x; v[6] = 0.13 + 0.35 * young; v[7] = 380;
    }
    look(burning) { return { n1: this.thrust * 100, n2: this.pump * 100, egt: this.gas, lever: this.goal, fuel: this.fuel, starter: burning, lit: this.lit, running: this.running, ab: this.lit ? 0.05 * Math.min(1, this.thrust) : 0, reverser: 0, heat: this.lit ? 1 : 0, hot: this.hot, flow: this.thrust }; }
  }

  F.planes.shuttle = sim => {
    const sr = sim.sr, rng = new Rng(39), E = o => new Emitter(sr, o), T = () => new Tone(sr, rng), L = (kind, a, b) => new Lobe(sr, rng, kind, a, b), K = () => new Burst(sr, rng);
    const eng = [0, 1, 2].map(k => new RS25(sim, k)), power = new Hydraulics(sim), side = [0, 1.35, -1.35], arm = { left: 0, list: [] };
    let lever = 0, seal = 0, sealWant = 0, water = 0, waterWant = 0, sparks = 0, sparksWant = 0, spent = 0, burn = -1, blow = 0, refuse = 0, bend = 0, swing = 0, tick = 0, gamma = Math.PI / 2, rise = 0, count = 0, fresh = true;

    // Small sounds do not carry: every place has its own scale, this puts the pad's own noises back to their size.
    const NEAR = { beside: 1, trench: 0.9, crawlerway: 0.16, runway: 0.10 }, small = () => NEAR[sim.view] || 0.5;
    const hut = (g, lp, az, spread, lfe, wet = 0.15) => ({ cabin: { g, lp, az, spread, lfe, wet } }), BACK = Math.PI;
    const em = {
      bells: E({ name: 'main engines', pos: [0, -1, 5], size: 5, lfe: 0.22, wet: 0.20, inside: hut(0.40, 900, BACK, 0.6, 0.35) }),
      power: E({ name: 'hydraulic power units', pos: [-1.5, 0, 13], size: 2.5, lfe: 0.10, wet: 0.22, dir: small, inside: hut(0.42, 1300, BACK, 0.6, 0.12) }),
      vents: E({ name: 'tank vents', pos: [1, 1, 48], size: 3, lfe: 0.02, wet: 0.20, dir: small, inside: hut(0.12, 1500, 0, 0.7, 0) }),
      flood: E({ name: 'water', pos: [0, 0, 1], size: 26, lfe: 0.12, wet: 0.16, dir: small, inside: hut(0.10, 500, BACK, 0.9, 0.05) }),
      sparks: E({ name: 'sparklers', pos: [0, -3, 2], size: 7, lfe: 0, wet: 0.16, dir: small, inside: hut(0.03, 900, BACK, 0.6, 0) }),
      blast: E({ name: 'booster ignition', pos: [0, 6, 2], size: 14, lfe: 0.62, wet: 0.45, inside: hut(0.85, 700, BACK, 0.9, 0.6) }),
      frame: E({ name: 'structure', pos: [0, 0, 26], size: 12, lfe: 0.08, wet: 0.25, dir: small, inside: hut(1.5, 2600, 0, 0.9, 0.12) }),
      cabin: E({ name: 'cabin', outside: false, inside: hut(1, 9000, 0, 0.9, 0.05) }),
    };
    const jets = [...side.map(y => ({ y, away: -22, low: -10, lfe: 0.42, wet: 0.22, size: 9, now: null })), ...[6.35, -6.35].map(y => ({ y, away: 24, low: -26, lfe: 0.66, wet: 0.34, size: 16, now: new Float64Array(8) }))]
      .map(j => Object.assign(j, { pos: [0, j.y + j.away, 2], big: () => 1, fine: () => 1, inside: { cabin: { g: 0.62, lp: 330, az: BACK, spread: 0.85, lfe: j.lfe, wet: 0.2 } } }));

    const breath = new NoiseBank(sr, rng, 180, 11000, 1, 1.0), rush = new NoiseBank(sr, rng, 45, 9000, 1.2, 1.0), fans = new NoiseBank(sr, rng, 70, 7000, 1, 1.0), wind = new NoiseBank(sr, rng, 35, 6000, 1, 1.0), puff = [0.25, 1.1].map(t => new Wander(rng, sr, t)), slosh = [0.07, 0.5].map(t => new Wander(rng, sr, t)), rough = [0.05, 0.35].map(t => new Wander(rng, sr, t)), pant = new Wander(rng, sr, 0.09);
    const spray = new Kicks(sr, rng, 1900, 0.7, 0.006), gulp = new Kicks(sr, rng, 260, 1.6, 0.035), fizz = new Kicks(sr, rng, 4200, 0.6, 0.0022), snap = new Kicks(sr, rng, 1500, 0.7, 0.0045), rattle = new Kicks(sr, rng, 820, 1.4, 0.011), shake = new Kicks(sr, rng, 95, 0.8, 0.045), helium = L(FINE, 0.05, 0.5), pipe = L(LARGE, 0.05, 0.5), hum = [T(), T()], creak = [T(), T()];
    const clunk = K(), clunk2 = K(), hood = K(), relay = K(), blasts = [K(), K(), K(), K()], bolts = [K(), K(), K(), K()], groan = [K(), K()];

    // Thrown out most strongly at a slant behind the nozzles. In dB against standing on the pad, where a trench leads everything off sideways.
    const LOUD = [[0, -13], [50, -8], [90, -1.5], [112, 2.5], [135, 1.5], [160, -2], [180, -5]];
    const shapeOf = up => {
      const V = sim.views[sim.view], p = sim.now; if (up <= 0 || !V || V.inside) return 1;
      const ear = V.at || [0, 0, 0], x = ear[0] - p[0], y = ear[1] - p[1], z = 1.7 - p[2], r = Math.hypot(x, y, z) || 1, turn = sim.fly ? sim.fly.f.slant : 0, c = Math.cos(gamma);
      return db(up * lerp(LOUD, Math.acos(clamp((x * c * Math.cos(turn) - y * c * Math.sin(turn) + z * Math.sin(gamma)) / r, -1, 1)) * 57.29578));
    };
    const ask = () => sim.fly || sim.motion !== 'stand' ? TOP : lerp([[0, LOW], [0.75, 1], [1, TOP]], lever), good = () => eng.every(e => e.running && e.thrust > 0.6);
    const fire = () => {
      burn = 0; blasts[0].hit(1.10, 27, 0.7, 0.016, 0.34, 0.35); blasts[1].hit(0.80, 58, 0.6, 0.009, 0.24, 0.5); blasts[2].hit(0.55, 150, 0.5, 0.005, 0.16); blasts[3].hit(0.40, 620, 0.5, 0.002, 0.09);
      bolts.forEach((b, i) => b.hit(0.30 * (1 + 0.3 * rng.next()), 1100 + 700 * i, 0.6, 0.0004 + 0.0012 * i, 0.012 + 0.006 * i)); // charges that split the big nuts
    };

    // The shared core knows wheels only. A rocket goes straight up, clears the tower after seven seconds and then leans over towards the sea.
    const LEAN = [[0, 90], [8, 89], [12, 85], [20, 76], [30, 66], [40, 57], [50, 50], [70, 42], [124, 28]], GAIN = [[0, 4.6], [7, 5.6], [15, 7.2], [25, 8.0], [36, 6.5], [48, 6.0], [60, 9.5], [100, 14], [124, 11]], CLIMB = 40 * Math.PI / 180;
    sim.move = dt => {
      const p = sim.now; if (sim.fly) gamma = CLIMB; if (sim.fly || sim.motion === 'stand') { if (!sim.fly) gamma = Math.PI / 2; rise = 0; return Sim.prototype.move.call(sim, dt); }
      if (rise === 0) { if (!good()) { sim.motion = 'stand'; return Sim.prototype.move.call(sim, dt); } fire(); }
      rise += dt; gamma = lerp(LEAN, rise) * Math.PI / 180; sim.speed += lerp(GAIN, rise) * dt; p[0] += sim.speed * Math.cos(gamma) * dt; p[2] += sim.speed * Math.sin(gamma) * dt;
      sim.motion = p[2] > 105 ? 'air' : 'roll'; sim.hi = (sim.hi + 1) & 2047; sim.hist.set(p, sim.hi * 3);
    };
    // Passing: a straight line that leaves the ground, crosses right above the listener and goes on. Flatter than the real climb, or the pad itself would be the nearest point.
    sim.course = (t, out) => { const f = sim.fly.f, s = (t - sim.fly.t0) * f.speed - f.from, c = Math.cos(CLIMB) * s; out[0] = c * Math.cos(f.slant); out[1] = f.side - c * Math.sin(f.slant); out[2] = Math.max(0, f.height + s * Math.sin(CLIMB)); };
    sim.own = (f, { speed, height }) => Object.assign({}, f, { speed, height, from: height * 1.51, to: Math.min(1650, f.to * Math.sqrt(speed / f.speed)) });

    return {
      emitters: Object.values(em), jets, firstView: 'beside', engines: eng, cart: power,
      flyby: { from: 604, to: 1400, speed: 66.67, height: 400, side: 0, slant: 0.22, climb: 0.84, ref: 330 },
      views: {
        beside: { at: [62, 8, 0], ref: 64, facing: Math.PI },
        trench: { at: [13, 66, 0], ref: 50, facing: -Math.PI / 2 },
        crawlerway: { at: [-420, 60, 0], ref: 250, fall: 1, facing: -0.142 },
        cabin: { inside: true },
        runway: { at: [600, 80, 0], ref: 560, fall: 1.15, facing: -3.009 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 6, vr: 1, climb: 60, vmax: 900 }, // for show, see sim.move
      thrust: () => eng.reduce((a, e) => a + e.thrust, 0) / 3, brakes: () => 0,
      control(n, v) {
        const k = +n.slice(-1) - 1;
        if (n === 'throttle') lever = clamp(v, 0, 1);
        else if (n === 'apu') { if (!!v !== power.on) relay.hit(0.05, 700, 1.4, 0.001, 0.03, 0.8); power.on = !!v; }
        else if (n === 'vents') { if ((v ? 1 : 0) !== sealWant) { clunk2.hit(0.10, 240, 1.2, 0.002, 0.07, 0.6); if (v) hood.hit(0.05, 900, 0.6, 0.10, 0.5); } sealWant = v ? 1 : 0; }
        else if (n === 'water') { if (v && !waterWant) { clunk.hit(0.22, 85, 0.9, 0.006, 0.12, 0.5); } waterWant = v ? 1 : 0; }
        else if (n === 'sparks') { if (v && !sparksWant) { snap.e += 0.5; spent = 0; } sparksWant = v ? 1 : 0; }
        else if (n === 'starter') { if (v && burn < 0) { if (good() && sim.motion === 'stand') fire(); else { refuse = 5; relay.hit(0.08, 420, 1.4, 0.001, 0.04, 0.8); } } } // solid fuel: there is no way to switch it off
        else if (n === 'warm') { power.on = true; power.clock = 9; power.u.forEach((u, i) => { u.n = 1 + 0.01 * i; }); arm.left = 0; arm.list.length = 0; seal = sealWant; water = waterWant; burn = -1; for (const e of eng) if (e.fuel) e.poise(ask()); bend = 1; swing = 0; }
        else if (eng[k]) { if (n.slice(0, -1) === 'fuel') { eng[k].fuel = !!v; if (v && !eng[k].go) arm.left = 0.55; } }
      },
      settle(up) { burn = up ? 12 : -1; blow = up ? 1 : 0; for (const e of eng) if (e.go) { e.fuel = true; e.poise(ask()); } bend = 1; swing = 0; water = up ? 0 : waterWant; },
      step(dt, s) {
        if (fresh) { fresh = false; for (const r of s.roar) r.st = new Steepen(700); } // these waves are three times as long as those of a fighter: room to pile up
        if (s.view === 'runway' && s.motion === 'stand' && burn >= 0) burn = -1; // every launch gets new boosters
        const busy = eng.some(e => e.go), any = eng.reduce((a, e) => a + e.thrust, 0) / 3; power.load = busy ? 0.7 : 0; power.step(dt);
        // The computers wait for hydraulic power, then open the valves of engine 3, 2 and 1, 0.12 s apart.
        if (arm.left > 0 && power.ready && (arm.left -= dt) <= 0) arm.list = [2, 1, 0].filter(k => eng[k].fuel && !eng[k].go).map((k, i) => [k, i * 0.12]);
        for (const q of arm.list) if ((q[1] -= dt) <= 0 && eng[q[0]].fuel) eng[q[0]].start(sparks > 0.3 || any > 0.3 ? 0 : 1); arm.list = arm.list.filter(q => q[1] > 0);
        const want = power.ready ? ask() : null; for (const e of eng) e.step(dt, want === null ? e.goal : want); // without hydraulic power the valves stay where they are
        if (burn >= 0 && (burn += dt) > BURN) burn = -1; const b = burn < 0 ? 0 : smooth(0, 0.45, burn) * lerp([[0, 1], [22, 1.04], [52, 0.80], [80, 0.92], [112, 0.78], [118, 0.35], [124, 0]], burn); blow += (b - blow) * dt * 16;
        seal += clamp(sealWant - seal, -dt / 0.8, dt / 2.4); water += clamp(waterWant - water, -dt / 3.5, dt / 5.6); spent = sparksWant ? spent + dt : 0; const glow = sparksWant && !eng.some(e => e.t > 3 && e.go) ? 1 : 0; sparks += (glow - sparks) * dt * (glow ? 9 : 3); refuse = Math.max(0, refuse - dt);
        // The engines push off centre, so the bolted stack bends over and swings back: once within about six seconds.
        const w = TAU / 6.2; swing += (w * w * (any - bend) - 2 * 0.07 * w * swing) * dt; bend += swing * dt; tick += Math.abs(swing) * dt; if (tick > 0.11) { tick = rng.next() * 0.04; groan[(count >> 3) & 1].hit(0.075 * Math.min(1, Math.abs(swing)), 210 + 160 * rng.next(), 9, 0.012, 0.16, 0.45); }
      },
      render(len, s) {
        const z = s.now[2], up = s.fly ? 1 : smooth(6, 90, z), pad = 1 - up, wetted = water * pad, shape = shapeOf(up), damp = 1 - 0.20 * wetted, any = eng.reduce((a, e) => a + e.thrust, 0) / 3;
        for (const e of eng) e.render(em.bells.buf, len, shape * damp); if (blow > 0.01) for (let j = 0; j < len; j++) em.bells.buf[j] *= 1 - 0.80 * blow; // the ear loses them under the boosters
        const wild = Math.exp(0.10 * rough[0].step() + 0.10 * rough[1].step()) * blow * shape * damp;
        jets.forEach((j, i) => {
          j.pos[1] = j.y + j.away * pad; j.pos[2] = mix(2, j.low, up); if (i < 3) { j.now = eng[i].now; return; }
          const v = j.now; v[0] = 0.220 * wild; v[1] = 0.048 * wild; v[2] = 38; v[3] = 0.95; v[4] = 1100; v[5] = 5.0 * (1 - 0.20 * wetted); v[6] = 0.44; v[7] = 118;
        });
        for (const b of blasts) b.add(em.blast.buf, len); for (const b of bolts) b.add(em.blast.buf, len);

        if (pad > 0.01 && !s.fly) {
          power.render(em.power.buf, len); relay.add(em.power.buf, len);
          // cold oxygen boils off and breathes out of the top until the vents are shut; then helium presses on the tanks
          const o = em.vents.buf, open = 1 - seal, sigh = Math.exp(0.42 * puff[0].step() + 0.38 * puff[1].step()), going = sealWant ? seal * (1 - seal) * 4 : 0;
          if ((count & 7) === 0) { breath.shape(f => hill(f, 850, 0.28)); rush.shape(f => hill(f, 150 + 300 * water, 0.17) + 0.16 * hill(f, 2200, 0.35)); fans.shape(f => 0.0052 * hill(f, 420, 0.22)); }
          breath.add(o, 0.0070 * open * sigh * pad, len); helium.add(o, 2900, 0.026 * going, 0.2); clunk2.add(o, len); hood.add(o, len);
          const y = em.flood.buf, w = water * pad, gush = (0.80 - 0.72 * blow) * Math.exp(0.16 * slosh[0].step() + 0.16 * slosh[1].step()); // first the pipes, then the flood
          pipe.add(y, 95, 0.050 * smooth(0, 0.15, w) * (1 - 0.55 * w) * gush, 0.3); rush.add(y, 0.038 * Math.pow(w, 1.5) * gush, len); spray.add(y, 0.013 * w * w * gush, 160); gulp.add(y, 0.055 * Math.sqrt(w) * gush, 9); clunk.add(y, len);
          const q = em.sparks.buf, p = sparks * pad * (0.8 + 0.5 * clamp(pant.step() * 0.5 + 0.5, 0, 1.6)); fizz.add(q, 0.024 * p, 420, 0.25); snap.add(q, 0.055 * p, 38);
        }
        const quake = Math.min(1.4, 0.30 * any + blow), c = em.cabin.buf, h = em.frame.buf; for (const g of groan) g.add(h, len);
        if (s.view === 'cabin') { // seats, panels and lockers shake; the fans go on as if nothing happened
          fans.add(c, 1, len); hum[0].add(c, 400, 0.0032, 0.15, len); hum[1].add(c, 1200, 0.0010, 0.2, len);
          rattle.add(c, 0.030 * quake * quake, 55); shake.add(c, 0.085 * quake, 34);
        }
        if (sim.speed > 60) { const v = sim.speed / 250; if ((count & 7) === 0) wind.shape(f => 0.010 * Math.min(1, v * v) * hill(f, 420, 0.15)); wind.add(h, 1, len); }
        count++;
      },
      state: () => ({ engines: eng.map(e => e.look(burn >= 0)), apu: { n: power.n * 100, ready: power.ready, on: power.on }, sweep: 0, vents: seal, water, sparks: spent, boosters: blow, burn: Math.max(0, burn), left: burn < 0 ? 0 : BURN - burn, refused: refuse > 0, bend }),
    };
  };
})(FlightSound);
