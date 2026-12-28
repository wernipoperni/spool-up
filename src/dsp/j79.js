// General Electric J79 with afterburner, the engine of the F-104 and the F-4: one single shaft with 17 compressor stages behind movable guide vanes.
// Also here: the cart that blows the air for its starter.
//
// Measured in films of both aircraft: the whistle is five blade rows, 21, 24, 27, 30 and 33 to a turn, 100 % = 7,460 rpm. At idle (67 to 68 %) 21, 27 and
// 30 stand 12 to 20 dB above the noise around them; above 80 % only 21 stays strong. While it starts and runs down 39, 50 and 62 to a turn come through too.
// The whole course of the start (10 % 9 s after the air, 16 % at 20 s, 34 % at 37 s, idle at 54 s) and of the run-down (45 % after 9 s, 24 % after 24 s).
// 17 + 3 stages, 10 flame tubes, 77 kg of air a second, 5.3 m long: Wikipedia (J79). Air turbine starter, fuel at 10 to 12 %, two igniters, air off at 40 to 45 %,
// idle 67 %: 916-starfighter.de (Q&A), F-4E manual by Heatblur, which also gives the nozzle: 7/8 open at idle, 1/4 at full dry thrust. Exhaust speeds in the
// aircraft files are worked out from thrust and air. Estimated: thrust over rpm, how fast it speeds up from idle, the steps of the afterburner, noise of the air starter.
(F => {
  'use strict';
  const { clamp, mix, smooth, db, Rng, Wander, NoiseBank, Tone, Turbofan, Burst, lerp } = F;
  const hill = (f, mid, w) => Math.exp(-w * Math.pow(Math.log2(f / mid), 2));

  // n2 is the shaft here, n1 the share of full breathing: the same shaft at 67 % moves very little air, the vanes are almost shut
  const BASE = {
    rpm1: 7460, rpm2: 7460, idle2: 0.675, max1: 1, max2: 1, quick: 1.2,
    map: [[0, 0], [0.10, 0.02], [0.20, 0.055], [0.30, 0.10], [0.40, 0.15], [0.50, 0.205], [0.60, 0.26], [0.675, 0.31], [0.75, 0.41], [0.80, 0.50], [0.85, 0.61], [0.90, 0.745], [0.95, 0.88], [1, 1]],
    fan: { blades: 21, dia: 0.76 }, booster: 0, core: { blades: [], mix: [] }, turbine: [], gear: 1, starter: { ratio: 1, blades: 1, teeth: 1 },
    motor: 0.24, motorTau: 17, cutout: 0.42, minFuel: 0.10, lightDelay: 2.2, spool: 0.02, accel: 0.13, decel: 0.12, leverCurve: 0.8, fanLag: 0.3, coast: 1, drag: 0.041,
    steps: [0, 0.22, 0.48, 0.74, 1], tear: [0.13, 0.12, 0.30],
  };
  const LV = { fan: 0, buzz: 0, booster: 0, core: 0, shaft: 0, inlet: 0, starter: 0, turbine: 0, howl: 0 }; // the rows below take the place of these
  const CLIMB = [[0.10, 0.0100], [0.30, 0.0105], [0.40, 0.0135], [0.46, 0.019], [0.52, 0.028], [0.60, 0.039], [0.70, 0.040]]; // measured: speed-up per second while it starts
  // blade rows: [blades, dB at idle, while it starts, from 80 % on]
  const ROWS = [[21, 2, 4, 2], [24, -12, -7, -7], [27, -3, 8, -11], [30, -4, 7, -13], [33, -12, -1, -12], [39, -17, 7, -26], [50, -20, 1, -30], [62, -17, 6, -28]];

  class J79 extends Turbofan {
    constructor(sim, o) {
      super(sim, Object.assign({}, BASE, o, { lv: Object.assign({}, LV, o.lv) })); const sr = sim.sr, r = this.rng, W = s => new Wander(r, sr, s);
      this.rows = ROWS.map(() => new Tone(sr, r)); this.breath = new NoiseBank(sr, r, 220, 9000, 1.6, 1.8); this.gas = new NoiseBank(sr, r, 60, 9000, 1.2, 1.2); this.rip = [W(0.017), W(0.075), W(0.9)]; this.turns = 0; this.n = 0; this.at = 0; this.held = 0;
      this.shaft = [new Tone(sr, r), new Tone(sr, r)]; this.thump = new Burst(sr, r); this.whoosh = new Burst(sr, r);
    }

    step(dt, sim) {
      const o = this.o, x = clamp((this.n2 - 0.15) / (o.idle2 - 0.15), 0, 1), helped = this.starter && this.n2 < o.motor ? (o.motor - this.n2) / o.motorTau * this.air : 0;
      o.spool = Math.max(0.001, lerp(CLIMB, this.n2) * o.quick - helped) / (0.5 + 0.9 * x - 0.35 * x * x * x); // Turbofan's own curve is for two shafts
      super.step(dt, sim);
      this.n1 += (lerp(o.map, this.n2) * (this.lit ? 1 : 0.6) - this.n1) * Math.min(1, dt * 7); this.turns += this.n2 * dt * 8;
    }

    // the afterburner lights step by step, every step a shove; gives back how far it may fill now
    light(want, dt) {
      const S = this.o.steps; if (want <= 0.02 || !this.running) { this.at = 0; return want <= 0.02 ? 0 : S[1]; }
      if (!this.abLit) { this.at = 1; this.held = 0; return S[1]; }
      while (this.at > 1 && S[this.at - 1] >= want) this.at--;
      if (want > S[this.at] && this.ab >= S[this.at] - 0.01 && (this.held += dt) > 0.22) { this.at++; this.held = 0; const g = this.o.lv.kick; this.thump.hit(g, 36 + 7 * this.at, 0.8, 0.02, 0.18, 0.35); this.whoosh.hit(g * 0.75, 130 + 60 * this.at, 0.5, 0.03, 0.28); }
      return Math.min(want, S[this.at]);
    }

    render(len, inlet, nozzle) {
      super.render(len, inlet, nozzle);
      const o = this.o, lv = o.lv, r = this.n2, f = r * o.rpm2 / 60, h = this.heat, x = this.n1, low = 1 - smooth(0.44, 0.665, r), high = smooth(0.70, 0.83, r), g = lv.rows * Math.pow(Math.min(r / 0.675, 1.2), 1.25) * (0.55 + 0.45 * h);
      ROWS.forEach(([n, idle, start, power], i) => this.rows[i].add(inlet, f * n, g * db(mix(mix(idle, start, low), power, high)), 0.34, len));
      const q = lv.shake * Math.pow(x, 2.4) * h * (1 + 0.5 * this.ab); this.shaft[0].add(nozzle, f, q, 0.6, len); this.shaft[1].add(nozzle, f * 2, q * 0.8, 0.7, len);
      // Nothing cool wraps this jet: it meets the still air bare and tears it in short jerks.
      const v = this.now, hard = smooth(0.35, 0.95, x), [ta, tb, tt] = o.tear, a = this.rip[0].step(), b = this.rip[1].step(), rip = Math.exp(clamp(ta * hard * a + tb * hard * b + 0.06 * this.rip[2].step(), -0.6, 0.24)), lit = smooth(0, 0.5, this.ab);
      if ((this.n++ & 7) === 0) {
        const top = f * 27, rush = this.air * smooth(0, 0.06, r), idle = 1 - 0.55 * smooth(0.55, 0.95, x);
        // the air between the vanes hisses in the same range as the blades whistle; with more power a wider rush
        this.breath.shape(z => lv.breath * (Math.pow(r / 0.675, 1.5) * (0.5 + 0.5 * h) * idle * (hill(z, top, 1.5) + 0.42 * hill(z, top * 0.55, 0.55) + 0.55 * hill(z, top * 1.9, 0.9)) + 0.8 * low * h * hill(z, Math.max(1150, f * 27), 1.6) + (lv.air || 0.5) * rush * hill(z, 2600, 0.5)));
        this.gas.shape(z => lv.dry * h * Math.pow(x, 0.8) * (1 - smooth(0.4, 0.9, x)) * (hill(z, 130, 0.22) + 0.35 * hill(z, 1100, 0.3)) + lv.rasp * v[1] * (0.35 + 0.65 * hard) * hill(z, o.rasp - 500 * lit, 0.30));
      }
      v[0] *= rip; v[1] *= rip * rip; v[5] *= 1 + 0.2 * a * hard; v[7] *= 0.75 + 0.25 * hard;
      this.breath.add(inlet, 1, len); this.gas.add(nozzle, clamp(1 + tt * 1.5 * a * hard, 0.2, 2.5), len); this.thump.add(nozzle, len); this.whoosh.add(nozzle, len);
    }

    // the leaves of the nozzle: wide open at idle, almost shut at full dry thrust, open again for the flame
    get leaves() { return clamp((this.lit ? mix(0.875, 0.25, smooth(0.70, 0.97, this.n2)) : 1) + 0.72 * this.ab, 0, 1); }
    state() { return Object.assign(super.state(), { nozzle: this.leaves * 100 }); }
  }

  // A small gas turbine on wheels. It only idles until somebody wants air; then it screams up, and the hose fills.
  // o: { hz: its lowest line at full speed, idle: share of it, up and wind: seconds to idle and from there to full speed, lines: [[multiple of hz, dB idling, dB at full speed, haze]], level, noise }
  class AirCart {
    constructor(sim, o) { const sr = sim.sr, r = this.r = new Rng(sim.rng.next() * 1e6 | 0); this.o = o; this.n = 0; this.on = false; this.want = 0; this.t = o.lines.map(() => new Tone(sr, r)); this.bank = new NoiseBank(sr, r, 50, 9000, 1.2, 1.2); this.pop = new Burst(sr, r); this.count = 0; this.lit = 0; }
    get ready() { return this.on && this.n > this.o.idle * 0.97; }
    get blows() { return this.on && this.n > 0.94; }
    step(dt) {
      const o = this.o, goal = !this.on ? 0 : this.want ? 1 : o.idle;
      if (!this.on) { this.lit = 0; this.n = Math.max(0, this.n - (this.n * 0.28 + 0.01) * dt); }
      else if (this.n < o.idle * 0.985) { this.n += dt / o.up * o.idle * (this.n < o.idle * 0.3 ? 0.7 : 1.25); if (!this.lit && this.n > o.idle * 0.3) { this.lit = 1; this.pop.hit(o.level * 3, 95, 0.7, 0.03, 0.18); } }
      else this.n += clamp((goal - this.n) * 3, -(1 - o.idle) / 5, (1 - o.idle) / o.wind * mix(0.7, 1.35, smooth(o.idle, 1, this.n))) * dt;
    }
    render(len, out) {
      const o = this.o, n = this.n; if (n < 0.004) return; const up = smooth(o.idle, 1, n), g = o.level * Math.min(1, n / o.idle) ** 1.5 * mix(0.6, 1, up); // it changes from a hum with many lines to a scream with few
      o.lines.forEach(([m, a, b, haze], i) => this.t[i].add(out, o.hz * m * n, g * db(mix(a, b, up)), haze, len));
      if ((this.count++ & 7) === 0) this.bank.shape(f => g * o.noise * (0.35 + 0.65 * this.lit) * (hill(f, 70, 0.8) * mix(1, 0.4, up) + (0.55 + 1.1 * up) * hill(f, 1500 * n + 300, 0.42)));
      this.bank.add(out, 1, len); this.pop.add(out, len);
    }
  }

  Object.assign(F, { J79, AirCart });
})(FlightSound);
