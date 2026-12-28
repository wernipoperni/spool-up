// Lockheed Martin F-35B Lightning II: one Pratt & Whitney F135 with afterburner, a nozzle that swivels down, and a lift fan behind the cockpit on a shaft from the engine.
(F => {
  'use strict';
  const { clamp, mix, smooth, db, Rng, Wander, NoiseBank, Tone, Lobe, LARGE, FINE, Emitter, Sim, Turbofan, Burst, lerp, roarOf, drowned } = F;

  // Sources: Wikipedia, F135 (3 fan stages, 6 + 1 + 2 stages, bypass 0.56, 1.09 m at the front, 27,000 lb dry, 41,000 lb lit, 40,650 lb in the hover, 28 : 1) and Rolls-Royce LiftSystem (two
  // fans turning against each other, 1.27 m, 95 degrees of swivel in 2.5 s, clutch rubs at low engine speed only and is locked before full power). Lockheed 2005 (the integrated power package
  // feeds the starter-generator on the engine, which turns it as a motor and then becomes the generator), 2006 (one cockpit switch to "run") and 2008 (one button; all doors open and the
  // nozzle turns, only then the clutch takes hold, at full fan speed it locks). Button name and Mode 1 / Mode 4: case study of the 2022 mishap, code7700.com.
  // Measured in a film of an F-35B start: groan while it is motored, light-up, all climbing lines, the lines and colours at idle. In a film of an F-35A: how the scream climbs to idle, the
  // electric lines at 1,412 and 1,805 Hz with the engine still off, so they belong to the power package. In films of two hovers: both lines of the lift fan, their course, the colour.
  // Worked out: fan blades 20 and 38 from the ratio 0.526 of the lines, lift fan blades 24 and 28 from the ratio 7 : 6, hover at 95 % N1 from 2,480 against 2,650 Hz at full power.
  // Estimated, nothing published: 9,000 and 15,000 rpm at 100 %, 147 kg of air a second and from that the exhaust speeds, order and time of the single doors, how long the clutch rubs (all of it together about 15 seconds: Code One, 2009),
  // their sounds, sound and time of the power package, run-down, everything in the cockpit, weight (light on fuel), heights and times of the vertical take-off.
  const DATA = {
    rpm1: 9000, rpm2: 15000, idle2: 0.70, max1: 1.0, max2: 1.0,
    map: [[0, 0], [0.10, 0.030], [0.19, 0.078], [0.30, 0.15], [0.40, 0.22], [0.50, 0.31], [0.60, 0.375], [0.70, 0.434], [0.80, 0.63], [0.90, 0.84], [1.0, 1.0]],
    fan: { blades: 20, dia: 1.09 }, booster: 0, core: { blades: [], mix: [] }, turbine: [62, 70], gear: 9,
    starter: { ratio: 1, blades: 1, teeth: 1 }, motor: 0, motorTau: 10, cutout: 0.55, minFuel: 0.10, lightDelay: 1.2,
    spool: 0.03, accel: 0.135, decel: 0.130, leverCurve: 0.72, fanLag: 0.30, coast: 6, drag: 0.08, egt: [440, 900],
    jet: { speed: 780, peak: [160, 128, 100], hump: [0.75, 1.0], peak2: 460, finePeak: 1700, shift: [0.34, 0.90] },
    ab: { speed: 1150, gain: 5.7, delay: 0.35 },
    lv: { fan: 0, buzz: 0.040, booster: 0, core: 0, shaft: 0.006, inlet: 0.018, starter: 0, growl: 0.030, fine: 0.172, jet: 0.255, turbine: 0.008, light: 0.11, abBang: 0.42, howl: 0 },
  };
  // --- the start, read from the films. Everything the electric motor does to the engine hangs on one groan ---
  const GROAN = [[0, 4], [1, 26], [2, 44], [3, 56], [4, 63], [6.5, 62.8], [8.5, 58.5], [11.5, 60.6], [14, 58.5], [14.8, 52.8], [15.6, 55.6], [16.8, 53.2], [17.8, 59.6], [19, 58.3]], LIGHT = 0.19, BURN = 17.6; // step between its lines in Hz by seconds; speed of the core at 58.5 Hz; seconds until fuel goes in
  const CLIMB2 = [[0, 0.19], [1, 0.216], [2, 0.265], [3.5, 0.324], [5, 0.392], [7, 0.456], [8, 0.497], [9, 0.541], [10, 0.585], [11, 0.625], [12, 0.665], [13, 0.703], [15, 0.708], [20, 0.700]]; // both shafts by seconds after light-up
  const CLIMB1 = [[0, 0.078], [2.5, 0.13], [4, 0.185], [5, 0.229], [5.5, 0.255], [7, 0.316], [8, 0.352], [9, 0.378], [10, 0.407], [11, 0.437], [12, 0.463], [13, 0.493], [14.2, 0.500], [16, 0.472], [18, 0.444], [20, 0.434]];
  const FALL1 = [[0, 0.03], [0.05, 0.05], [0.12, 0.08], [0.25, 0.12], [0.45, 0.17], [1, 0.26]], FALL2 = [[0, 0.055], [0.2, 0.075], [0.5, 0.10], [0.7, 0.13], [1, 0.15]]; // share of its speed each shaft loses in a second without fire
  const WHINE = [[0, 1274], [3.5, 1284], [4.5, 1438], [7, 1479], [10, 1788], [12, 1800]]; // a whine that climbs into the electric line of the power package
  // --- the scream at idle: two thin lines of the first two fan stages, and three broad humps where their sums lie ---
  const THIN = [[20, -14.5], [38, -13], [10.5, -23]], HUMP = [[38, -5.5], [58, 0], [78, -6]], IDLE_N1 = 0.434;
  const third = list => list.map(([f, v]) => [Math.log2(f), v]), colour = (t, f) => db(lerp(t, Math.log2(f)));
  const FRONT = third([[62, -32], [99, -27], [157, -23], [250, -18.5], [397, -15], [630, -14.2], [1000, -13.7], [1260, -10.5], [1587, -9.6], [2000, -9], [2520, -8.5], [3175, -8.4], [4000, -8.2], [5040, -8.6], [6350, -11.6], [8000, -11.5], [10079, -16.2], [12699, -21.4]]); // idle, from ahead and beside
  const REAR = third([[62, -24], [99, -19], [125, -14], [157, -7], [198, -3.5], [250, -0.6], [397, 0], [500, -3.2], [630, -0.5], [794, -5.6], [1260, -8], [2000, -7], [3175, -8], [5040, -8], [8000, -10.6], [12699, -12]]); // idle, behind the wing
  const FIRE = third([[62, -14], [99, -14], [125, -14], [157, -9], [198, -3], [250, 1.6], [315, 4], [397, 1], [500, -4], [630, -17], [794, -24], [1000, -26], [1587, -26], [2000, -25], [2520, -20], [3175, -15], [4000, -13], [6350, -16], [8000, -14], [12699, -24]]); // the first ten seconds of the fire
  const PACK = third([[62, -20], [79, -9], [99, -13], [125, -7.5], [198, -0.4], [250, -3.3], [315, 0], [397, -6.6], [500, -5.1], [630, -1.7], [1000, -4.1], [1587, -7], [2000, -6.5], [2520, -7.4], [4000, -5], [5040, -6], [6350, -12.5], [8000, -14], [10079, -22], [12699, -24]]); // the power package close by
  const HOVER = third([[31, -18], [39, -13], [50, -9], [62, -6], [79, -3], [99, -2.2], [125, -3.6], [157, -5.5], [198, -5.6], [250, -6.4], [315, -3.4], [397, -1.7], [500, 0], [630, -2.7], [1000, -4.5], [1587, -2.3], [2000, -1.2], [2520, -1], [3175, -4.5], [4000, -10], [5040, -13], [6350, -16], [8000, -21], [12699, -30]]); // the whole aircraft hanging in the air
  const LIFTER = [[24, -0.5], [28, 1.5], [48, -11], [56, -11]], GEARED = 108.8; // blade lines of the lift fan [per turn, dB]; its turns a second at 100 % N1

  class F135 extends Turbofan {
    constructor(sim) {
      super(sim, Object.assign({}, DATA)); const sr = sim.sr, r = this.rng, T = () => new Tone(sr, r), N = q => new NoiseBank(sr, r, 62, 13000, 3, q); this.run = false; this.crank = this.tau = -1; this.mode4 = 0;
      this.thin = THIN.map(T); this.humps = HUMP.map(T); this.front = N(3); this.rear = N(4.6); this.family = [2, 3, 4, 5, 6].map(T); this.partner = T(); this.climb = [T(), T(), T(), T()]; this.whine = T(); this.motors = [T(), T(), T()]; this.hum = [T(), T(), T()]; this.flare = [0.05, 0.09].map(s => new Lobe(sr, r, LARGE, s, 0.5)); this.wob = [new Wander(r, sr, 0.06), new Wander(r, sr, 0.7)]; this.blocks = 0;
      const hiss = this.valve.hit; this.valve.hit = (l, hz, ...a) => { if (hz < 1000) hiss.call(this.valve, l, hz, ...a); }; // no compressed air here, so no valve
    }
    warm() { super.warm(); this.run = true; this.crank = this.tau = -1; }
    get late() { return this.run && !this.lit && this.crank < 0; } // the switch is at run, but it still turns too fast or nobody feeds the motor

    // One switch, the rest is done by a computer: motor, igniters, fuel. fed = the power package makes electricity
    step(dt, sim, fed) {
      const n = this.n2, m = this.n1, was = this.lit; if (!this.run) this.fuel = false; else if (!this.lit) this.fuel = this.crank > BURN; super.step(dt, sim);
      if (this.run && !was && fed) { if (this.crank < 0) { if (n < 0.19) for (this.crank = 0; lerp(GROAN, this.crank) / 58.5 * LIGHT < n && this.crank < 4;) this.crank += 0.05; } else this.crank += dt; } else this.crank = -1;
      if (this.lit && !was) { this.crank = -1; this.tau = 0; while (this.tau < 12 && lerp(CLIMB2, this.tau) < n - 0.004) this.tau += 0.05; } if (!this.lit) this.tau = -1;
      if (this.crank >= 0) { this.n2 = lerp(GROAN, this.crank) / 58.5 * LIGHT; this.n1 = m + (lerp(this.o.map, this.n2) - m) * dt * 0.5; }
      else if (this.tau >= 0) { this.tau += dt; const k = Math.min(1, dt * 3); this.n2 = n + (lerp(CLIMB2, this.tau) - n) * k; this.n1 = m + (lerp(CLIMB1, this.tau) - m) * k; if (this.tau > 21 || this.tau > 13 && this.lever > 0.03) this.tau = -1; }
      else if (!this.lit) { this.n2 = Math.max(0, n - (n * lerp(FALL2, n) + 0.0011) * dt); this.n1 = Math.max(0, m - (m * lerp(FALL1, m) + 0.0006) * dt); }
    }

    render(len, inlet, nozzle, bay) {
      const n1 = this.n1, n2 = this.n2, f1 = n1 * 150, f2 = n2 * 250, h = this.heat, full = smooth(0.52, 0.95, n1), t = this.tau, on = this.crank >= 0 ? 1 : 0, young = t >= 0 ? 1 - smooth(9, 16, t) : 0; super.render(len, inlet, nozzle);
      // The scream hangs on the fan and moves with the lever. Air that is stirred up in the bent ducts frays it into humps 300 Hz wide.
      const g = 0.0200 * lerp([[0, 0], [0.05, 0.05], [0.10, 0.12], [0.2, 0.24], [0.3, 0.44], [0.36, 0.72], [0.434, 1], [0.6, 1.25], [0.75, 1.20], [0.9, 0.85], [1, 0.70]], n1) * (0.30 + 0.70 * h), top = hz => 1 - smooth(11500, 16500, hz);
      THIN.forEach(([k, v], i) => this.thin[i].add(inlet, f1 * k, g * db(v) * 1.41 * top(f1 * k), 0.10 + 0.25 * full, len)); HUMP.forEach(([k, v], i) => this.humps[i].add(inlet, f1 * k, g * db(v) * 1.41 * h * top(f1 * k), 0.97, len));
      if ((this.blocks++ & 7) === 0) {
        const a = 0.0200 * smooth(0.04, IDLE_N1, n1) * (0.30 + 0.70 * h) * (1 + 0.5 * smooth(0.46, 0.75, n1)), s =  Math.pow(Math.max(n1, 0.05) / IDLE_N1, 0.40), b = 0.0130 * h * (t >= 0 ? smooth(0, 3, t) * (1 + 8.0 * young) : 1) * (1 - 0.4 * full);
        this.front.shape(f => a * colour(FRONT, clamp(f / s, 62, 12699))); this.rear.shape(f => b * mix(colour(REAR, f), colour(FIRE, f), young));
      }
      const life = Math.exp(0.09 * this.wob[0].step() + 0.07 * this.wob[1].step()); this.front.add(inlet, life, len); this.rear.add(nozzle, life, len);

      // motored: a groan with its whole family in even steps, and the thin notes of the electric drive over it
      const base = on ? lerp(GROAN, this.crank) : n2 / LIGHT * 58.5, q = 0.0105 * (on ? smooth(0.4, 2.6, this.crank) : 0); [[2, 0], [3, -14], [4, -4], [5, -7], [6, -13]].forEach(([k, v], i) => this.family[i].add(bay, base * k, q * db(v), 0.16, len)); this.partner.add(bay, base * 2 - 13, q * 0.16, 0.2, len);
      [[1277, 0.0024, 0], [34.4, 0.0011, 1], [2739, 0.0009, 0]].forEach(([k, v, moves], i) => this.motors[i].add(bay, moves ? base * k : k, v * (on ? smooth(1.5, 4, this.crank) : 0), 0.10, len));
      // fire: a steady hum for a few seconds, the roar over it, then the notes of the core shoot up and out of reach
      const u = t >= 0 ? 1 : 0; this.hum[0].add(nozzle, 147, 0.0360 * u * smooth(0, 0.8, t) * (1 - smooth(2.5, 6, t)), 0.12, len); this.flare[0].add(nozzle, lerp([[0, 230], [1, 254], [3, 279], [5, 305], [8, 320]], t), 0.046 * u * smooth(0, 2, t) * (1 - smooth(7, 13, t)), 0.25);
      const c = 0.0085 * u * smooth(0, 0.6, t) * (1 - smooth(8, 14, t)); [[57, 1], [117, 0.8]].forEach(([k, v], i) => this.climb[i].add(bay, f2 * k, c * v * (1 - smooth(9000, 13000, f2 * k)), 0.10, len)); this.climb[2].add(nozzle, f1 * 10, 0.0072 * u * smooth(3, 5, t) * (1 - smooth(10, 14, t)), 0.12, len);
      this.whine.add(bay, lerp(WHINE, t), 0.0046 * u * (1 - smooth(11, 13.5, t)), 0.10, len);
    }
    state() { return Object.assign(super.state(), { starter: this.crank >= 0, since: this.tau, fuel: this.run }); }
  }

  // --- the integrated power package: a gas turbine the size of a barrel that makes electricity and cold air. Its electronics whistle at two pitches and their multiples ---
  class PowerPack {
    constructor(sim, rng) { const sr = sim.sr, T = () => new Tone(sr, rng), K = () => new Burst(sr, rng); this.n = 0; this.on = this.lit = false; this.load = 0; this.g = 0; this.old = 0; this.comb = [1, 2, 3, 4, 5, 1, 2, 3, 4, 6].map(T); this.still = [194, 294, 495, 814, 846, 877, 997, 1255, 1627, 2440].map(T); this.spin = [T(), T(), T()]; this.rush = new NoiseBank(sr, rng, 62, 13000, 3, 3); this.relay = K(); this.boom = K(); this.life = [0.07, 0.8].map(s => new Wander(rng, sr, s)); this.blocks = 0; }
    get ready() { return this.n > 0.96; }
    step(dt, on, load, running) {
      if (on && !this.on) this.relay.hit(0.05, 520, 1.3, 0.001, 0.035, 0.7); this.on = on;
      if (on) { if (this.n < 0.22) this.n += dt * 0.085; else { if (!this.lit) { this.lit = true; this.boom.hit(0.045, 115, 0.6, 0.04, 0.28, 0.7); } this.n += clamp((1.004 - this.n) * 0.9, 0, 0.105) * dt; } } else { this.lit = false; this.n = Math.max(0, this.n - (this.n * 0.15 + 0.010) * dt); }
      this.load += (load - this.load) * dt * 2.5; this.g += ((this.lit ? 1 : 0) - this.g) * dt * (this.lit ? 1.5 : 2.5); this.old += (running - this.old) * dt * 0.5;
    }
    render(out, len) {
      const n = this.n, w = 0.0040 * Math.pow(n, 2.2) * (0.15 + 0.85 * this.g) * (1 + 0.28 * this.load), e = smooth(0.90, 0.985, n) * (this.on ? 1 : 0); if ((this.blocks++ & 7) === 0) this.rush.shape(f => w * colour(PACK, clamp(f / Math.pow(Math.max(n, 0.1), 0.6), 62, 12699)));
      if (w > 1e-6 || this.rush.g[9] > 1e-6) this.rush.add(out, Math.exp(0.09 * this.life[0].step() + 0.06 * this.life[1].step()), len);
      [[194, 0.0014], [294, 0.0010], [495, 0.0014], [814, 0.0016], [846, 0.0011], [877, 0.0011], [997, 0.0020], [1255, 0.0011], [1627, 0.0008], [2440, 0.0009]].forEach(([f, v], i) => this.still[i].add(out, f * mix(0.55, 1, n), v * 0.40 * n * n * (0.2 + 0.8 * this.g), 0.08, len));
      const a = mix(1805, 1800, this.old), b = mix(1412, 1439, this.old), sag = 1 - 0.004 * this.load; [[1, 0.0086], [2, 0.0022], [3, 0.0040], [4, 0.0012], [5, 0.0010]].forEach(([k, v], i) => this.comb[i].add(out, a * k * sag, v * 0.40 * e, 0.03, len)); [[1, 0.0022], [2, 0.0024], [3, 0.0026], [4, 0.0017], [6, 0.0011]].forEach(([k, v], i) => this.comb[i + 5].add(out, b * k * sag, v * 0.40 * e, 0.03, len));
      const s = 0.0020 * smooth(0.02, 0.2, n) * (1 - smooth(0.75, 0.97, n) * (this.on ? 1 : 0.4)); [[2300, 1], [6100, 0.9], [9400, 0.5]].forEach(([f, v], i) => this.spin[i].add(out, f * n, s * v, 0.12, len)); this.relay.add(out, len); this.boom.add(out, len);
    }
  }

  F.planes.f35 = sim => {
    const sr = sim.sr, rng = new Rng(35), E = o => new Emitter(sr, o), T = () => new Tone(sr, rng), W = s => new Wander(rng, sr, s), N = (lo, hi, oct = 1.1, q = 1.2) => new NoiseBank(sr, rng, lo, hi, oct, q), hit = () => new Burst(sr, rng), hill = (f, mid, w) => Math.exp(-w * Math.pow(Math.log2(f / mid), 2)), every = () => 1;
    const e = new F135(sim), pack = new PowerPack(sim, rng), wayOut = roarOf(132, 15, DATA), DOWN = Math.PI / 2, G = 9.81;
    const pit = (g, lp, az, spread, lfe) => ({ cockpit: { g, lp, az, spread, lfe, wet: 0.12 } }), under = dir => (x, y, z) => dir(x) * (1 - 0.3 * z * z);
    let battery = false, power = false, brake = 0, button = false, tested = false, mode = false, swivel = 0, slip = 0, locked = false, lift = 0, turning = 0, whir = 0, kind = 'roll', place = '', was = '', live = 0, squeal = 0, road = 0, count = 0, lit = 0; const door = [0, 0, 0, 0, 0], busy = [0, 0, 0, 0, 0]; // doors: over the lift fan, extra intakes behind it, under the lift fan, roll posts, nozzle

    const em = {
      intakes: E({ name: 'intakes', pos: [3.0, 0, 1.8], size: 2.8, lfe: 0.03, wet: 0.16, dir: under(drowned(x => 0.44 + 0.56 * smooth(-0.6, 0.4, x), e, 11)), inside: pit(0.30, 1700, Math.PI, 0.7, 0.05) }),
      nozzle: E({ name: 'nozzle', pos: [-6.6, 0, 1.6], size: 1.3, lfe: 0.24, wet: 0.18, dir: x => 0.55 - 0.45 * x, inside: pit(0.30, 420, Math.PI, 0.6, 0.35) }),
      bay: E({ name: 'engine', pos: [-2.6, 0, 1.4], size: 2, lfe: 0.20, wet: 0.18, dir: every, inside: pit(0.42, 900, Math.PI, 0.5, 0.25) }),
      pack: E({ name: 'power package', pos: [-3.4, 0.5, 2.1], size: 1.4, lfe: 0.08, wet: 0.2, dir: every, inside: pit(0.34, 1400, 2.7, 0.5, 0.10) }),
      fan: E({ name: 'lift fan', pos: [1.9, 0, 1.8], size: 3.5, lfe: 0.10, wet: 0.22, dir: every, inside: pit(0.95, 3400, Math.PI, 0.7, 0.10) }),
      hover: E({ name: 'hover', pos: [-1.2, 0, 1.0], size: 11, lfe: 0.34, wet: 0.24, dir: every, inside: pit(0.52, 800, Math.PI, 1, 0.45) }),
      sheet: E({ name: 'jets on the ground', pos: [-1.5, 0, 0.3], size: 20, lfe: 0.75, wet: 0.16, dir: every, inside: pit(0.40, 300, Math.PI, 1, 0.6) }),
      postL: E({ name: 'roll post', pos: [-0.9, 3.0, 1.3], size: 0.8, wet: 0.2, inside: pit(0.10, 1300, 2.0, 0.3, 0) }), postR: E({ name: 'roll post', pos: [-0.9, -3.0, 1.3], size: 0.8, wet: 0.2, inside: pit(0.10, 1300, -2.0, 0.3, 0) }),
      doors: E({ name: 'doors', pos: [1.6, 0, 2.0], size: 2.4, lfe: 0.16, wet: 0.2, dir: every, inside: pit(0.70, 1500, Math.PI, 0.6, 0.2) }),
      joint: E({ name: 'swivel nozzle', pos: [-5.4, 0, 1.4], size: 1.4, lfe: 0.10, wet: 0.2, dir: every, inside: pit(0.40, 700, Math.PI, 0.5, 0.1) }),
      ground: E({ name: 'ground shake', pos: [-11, 0, 1], size: 12, lfe: 0.60, wet: 0, dir: x => 0.7 - 0.3 * x, inside: pit(0.4, 200, Math.PI, 1, 0.6) }),
      wheels: E({ name: 'wheels', pos: [-0.8, 0, 0.4], size: 5, lfe: 0.34, wet: 0.14, dir: every, inside: pit(0.8, 900, Math.PI, 0.7, 0.35) }),
      air: E({ name: 'airframe', pos: [0, 0, 2], size: 9, lfe: 0.14, wet: 0.1, dir: every, inside: pit(1.2, 3200, 0, 1, 0.15) }), pod: E({ name: 'cockpit', outside: false, inside: pit(1, 9000, 0, 0.9, 0.04) }),
    };
    // One jet. Straight back it is the pattern measured round an F-35; turned down the angle counts from the jet, and near the ground it runs out to all sides.
    const view = { c: 1, s: 0, near: 0, uz: 0 }, at = [0, 0, 0], bend = chi => { if (view.s < 0.02) return chi; const x = Math.acos(clamp(Math.cos(chi / 57.29578) * view.c + view.uz * view.s, -1, 1)) * 57.29578; return mix(x, 100, 0.9 * view.near); };
    const jet = { pos: [-11.5, 0, 1.6], size: 5.5, lfe: 0.60, wet: 0.26, now: new Float64Array(8), big: (chi, v) => wayOut.big(bend(chi), v), fine: (chi, v) => wayOut.fine(bend(chi), v), split: (chi, v, o, a) => wayOut.split(bend(chi), v, o, a), inside: pit(0.52, 270, Math.PI, 0.8, 0.5) };

    const tear = [W(0.015), W(0.06), W(0.8)], sing = LIFTER.map(T), bed = N(31, 13000, 3, 3), sheet = N(34, 9500, 1.2, 1.1), swell = [W(0.10), W(0.9), W(3)], posts = [em.postL, em.postR].map(o => ({ o, l: new Lobe(sr, rng, FINE, 0.03, 0.3), w: W(0.35) })), shake = [new Lobe(sr, rng, LARGE, 0.12, 0.9), new Lobe(sr, rng, LARGE, 0.07, 0.6)];
    const actuator = [T(), T(), T()], flow = new Lobe(sr, rng, FINE, 0.02, 0.2), screw = [T(), T()], hiss = new Lobe(sr, rng, FINE, 0.02, 0.2), rub = new Lobe(sr, rng, LARGE, 0.03, 0.2), squeak = [T(), T()], cool = N(120, 11000), wind = N(30, 9000), roll = N(25, 1200, 1.2), skid = N(500, 5000, 2, 3), hum = [T(), T()];
    const relay = hit(), slam = door.map(hit), clank = hit(), clank2 = hit(), stop = hit(), land = hit(), seam = hit(), crack = hit();

    // --- hovering: thrust over weight goes with the cube of the speed, 40,650 lb at full power against 33,800 lb of aircraft ---
    const STRONG = 1.20, TOP = 1.01, WING = 72, SLOW = 200 / 3.6, BACK = 84, carry = v => Math.min(1, (v / WING) ** 2), push = () => locked ? STRONG * Math.pow(e.n1 / TOP, 3) : 0.80 * e.n1 * e.n1;
    const leverFor = n1 => { let a = 0, b = 1; for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (lerp(DATA.map, mix(DATA.idle2, 1, Math.pow(m, DATA.leverCurve))) < n1) a = m; else b = m; } return b; }, HANG = leverFor(TOP * Math.cbrt(1.004 / STRONG)), HELD = leverFor(0.88), READY = leverFor(0.60);
    const AFT = [[0, 75], [6, 72], [15, 66], [30, 54], [50, 39], [70, 23], [BACK, 10]], CALM = [[0, 90], [30, 86], [SLOW, 78]], tilt = (t, v) => lerp(t, v) / 57.29578; // nozzle by speed: picking up speed, and flying along slowly
    const fly = { t: 0, high: 0, vz: 0, go: false, back: false };
    sim.move = dt => {
      const p = sim.now, begin = sim.motion === 'roll' && fly.t === 0 && !sim.speed; if (sim.fly || sim.motion === 'stand') { fly.t = fly.high = fly.vz = 0; fly.go = fly.back = false; return Sim.prototype.move.call(sim, dt); }
      if (begin) kind = button ? 'up' : 'roll'; fly.t += dt; if (kind !== 'up') return Sim.prototype.move.call(sim, dt);
      if (!locked && !fly.go) { sim.hi = (sim.hi + 1) & 2047; sim.hist.set(p, sim.hi * 3); return; } // the fan isn't ready yet
      const v = sim.speed, k = push(), room = (k * Math.sin(swivel) + carry(v) - 1) * G; if (p[2] > 13) fly.high += dt; if (fly.high > 8) fly.go = true; if (v > BACK) fly.back = true; // it hangs there for about eight seconds
      const weak = fly.go ? 1 - smooth(0.05, 0.35, k) : 0, up = smooth(30, 95, v) * 34; // without thrust height costs speed, and the pilot lowers the nose and glides
      const climb = fly.go ? mix(up, Math.min(up, -0.1 * v), weak) : clamp((18 - p[2]) * 0.5, -2, 4.5); fly.vz += Math.min(clamp((climb - fly.vz) * 1.4, -5, 6), Math.max(room, fly.back ? 3 : -9)) * dt; p[2] = Math.max(0, p[2] + fly.vz * dt); if (p[2] <= 0) fly.vz = Math.max(0, fly.vz); sim.motion = p[2] > 0.25 ? 'air' : 'roll';
      sim.speed = fly.go ? Math.max(0, v + (k * Math.cos(swivel) * G - 11 * (v / 300) ** 2 - weak * G * fly.vz / Math.max(30, v)) * dt) : 0; p[0] += sim.speed * dt; sim.gearUp = Math.min(1, sim.gearUp + (fly.back ? dt / 6 : 0)); sim.hi = (sim.hi + 1) & 2047; sim.hist.set(p, sim.hi * 3);
    };
    const wanted = s => s.fly ? s.fly.f.speed < SLOW : kind === 'up' && s.motion !== 'stand' ? !fly.back : button, goalFor = s => s.fly ? tilt(CALM, s.fly.f.speed) : fly.go && s.motion !== 'stand' ? tilt(AFT, s.speed) : DOWN;

    const FIELD = { up: { at: [50, 21, 0], ref: 48, trim: 0, facing: Math.atan2(-21, -50) }, roll: { at: [330, 50, 0], ref: 52, trim: 0, facing: -Math.PI / 2 } };
    const self = {
      emitters: Object.values(em), jets: [jet], firstView: 'beside', engines: [e],
      flyby: { from: 1350, to: 1900, speed: 264, height: 50, side: 0, slant: 0.27, get climb() { return sim.path && sim.path.speed < SLOW ? 0.02 : 0.14; }, ref: 62 }, // slower than 200 km/h it comes hanging on its fan
      views: {
        beside: { trim: 0, lift: 2.5, at: [-0.5, 14, 0], ref: 14, facing: -Math.PI / 2 },
        front: { trim: -4, lift: 7, at: [18.5, 3.6, 0], ref: 16, facing: Math.PI },
        behind: { trim: 0, at: [-42, 18, 0], ref: 28, facing: -0.44 },
        cockpit: { inside: true },
        runway: Object.assign({ fall: 1.15 }, FIELD.roll), flyby: { fall: 0.85 },
      },
      perf: { accel: 8.8, vr: 78, climb: 55, vmax: 335, pays: true },
      thrust: () => Math.pow(e.n1, 2) * (0.66 + 0.34 * e.ab) * Math.cos(swivel) - (sim.motion === 'air' ? 9.81 / 8.8 * sim.rise / Math.max(30, sim.speed) : 0),
      brakes: () => brake,
      control(n, v) {
        if (n === 'throttle1') e.set = clamp(+v, 0, 1);
        else if (n === 'reheat1' || n === 'reheat') e.abSet = +v;
        else if (n === 'throttle') e.set = clamp(+v, 0, 1);
        else if (n === 'battery') { if (!!v !== battery) relay.hit(0.06, 420, 1.2, 0.001, 0.035, 0.7); battery = !!v; }
        else if (n === 'apu') power = !!v;
        else if (n === 'fuel1') e.run = !!v;
        else if (n === 'stovl') { if (!!v !== button) relay.hit(0.03, 900, 1.4, 0.001, 0.02, 0.7); button = !!v; }
        else if (n === 'brake') brake = +v;
        else if (n === 'warm') { battery = power = true; e.warm(); pack.n = 1; pack.lit = pack.on = true; pack.g = pack.old = 1; live = 1; self.snap(button, DOWN); }
      },
      // everything at once where it would end up
      snap(on, angle) { mode = locked = on; door.fill(on ? 1 : 0); busy.fill(0); swivel = on ? angle : 0; slip = on ? 1 : 0; lift = on ? e.n1 : 0; },
      settle() { const slow = !!sim.fly && sim.fly.f.speed < SLOW; if (!e.running) return; e.tau = -1; if (!sim.fly) kind = button ? 'up' : 'roll'; const on = sim.fly ? slow : button; e.lever = self.lever(sim, on, true); e.abWant = self.burn(sim, on); e.settle(); self.snap(on, sim.fly ? tilt(CALM, sim.fly.f.speed) : DOWN); if (on) lift = e.n1; },
      // the computer has the last word: idle while the clutch rubs, and on the ground never more than it takes to stay there
      lever(s, on, done) {
        if (s.fly) return on ? leverFor(TOP * Math.cbrt((1 - carry(s.fly.f.speed)) / STRONG)) : s.fly.f.speed < 180 ? 0.80 : 1;
        const want = e.set || 0; if (!on) return s.motion === 'stand' && swivel > 0.02 && !done ? 0 : want; if (!done) return 0; if (s.motion === 'air' && !fly.go && s.now[2] > 11) return Math.min(want, HANG); return clamp(want, READY, s.motion === 'stand' ? HELD : 1);
      },
      burn: (s, on) => on || swivel > 0.02 ? 0 : s.fly ? (s.fly.f.speed < 180 ? 0 : 1) : kind === 'up' && s.motion === 'air' ? 0 : e.abSet || 0,
      step(dt, s) {
        const fed = pack.ready || e.running, speed = s.fly ? s.fly.f.speed : s.speed, on = wanted(s);
        if (place !== s.view) { place = s.view; if (place === 'runway' && s.motion === 'stand') { kind = button ? 'up' : 'roll'; Object.assign(self.views.runway, FIELD[kind]); } } // what hangs in the air is watched from close up, what rolls from beside the runway
        pack.step(dt, battery && power || pack.on && e.n2 > 0.025 && !e.run, e.crank >= 0 ? 1 : 0, e.running ? 1 : 0); // it is the last to go, once the engine has almost stopped

        // The conversion. First all doors, one after another, then the nozzle, and only when everything stands open the clutch.
        mode = on; whir = 0; let open = true; const able = fed || e.n2 > 0.4, clear = !on && slip < 0.02 && swivel < 0.05;
        for (let i = 0; i < 5; i++) {
          const go = able ? on && (i === 0 || door[i - 1] > 0.42) ? 1 : clear && (i === 4 || door[i + 1] < 0.58) ? -1 : 0 : 0, old = door[i]; door[i] = clamp(old + go * dt / 1.7, 0, 1); const runs = door[i] !== old ? 1 : 0; whir += runs;
          if (busy[i] && !runs) slam[i].hit([0.13, 0.06, 0.08, 0.035, 0.09][i], [92, 190, 128, 260, 110][i], 1.1, 0.003, [0.09, 0.05, 0.07, 0.035, 0.08][i], 0.5); busy[i] = runs; if (door[i] < 1) open = false;
        }
        const aim = on && door[4] > 0.95 ? goalFor(s) : on ? 0 : lift > 0.24 && !s.fly && s.motion === 'stand' ? swivel : 0, before = swivel; swivel += able ? clamp(aim - swivel, -1.658 / 2.5 * dt, 1.658 / 2.5 * dt) : 0; const rate = Math.abs(swivel - before) / dt / 0.663; if (turning > 0.5 && rate < 0.02) stop.hit(0.06, 240, 1.2, 0.002, 0.05, 0.6); turning = rate; // 95 degrees in 2.5 seconds
        if (on && open && swivel > 1.4 && e.running && e.n1 < 0.56 && !locked) { slip = Math.min(1, slip + dt / 7.6); if (slip >= 1) { locked = true; tested = true; clank.hit(0.15, 74, 0.9, 0.002, 0.10, 0.45); clank2.hit(0.06, 460, 1.4, 0.001, 0.05, 0.6); } } else if (!on || !e.running) { if (locked) clank2.hit(0.05, 380, 1.2, 0.001, 0.05, 0.6); locked = false; slip = Math.max(0, slip - dt / 0.8); }
        const grip = slip * slip * (3 - 2 * slip); lift += slip > 0 && (on || locked) ? clamp(e.n1 * grip - lift, -2, 2) * Math.min(1, dt * 12) : -(lift * 0.24 + 0.004) * dt; lift = Math.max(0, lift); if (!e.lit && e.n1 < 0.03) tested = false;

        e.lever = self.lever(s, on, locked); e.abWant = self.burn(s, on); e.step(dt, s, pack.ready); if (e.abLit && !lit) crack.hit(0.12, 1400, 0.5, 0.004, 0.14); lit = e.abLit; live = clamp(live + (battery || pack.on ? dt / 1.5 : -dt / 2), 0, 1);
        if (was === 'air' && s.motion === 'roll' && kind !== 'up') { land.hit(0.40, 46, 1, 0.006, 0.15, 0.5); squeal = 1; } was = s.motion; squeal = Math.max(0, squeal - dt / 0.5); if (s.motion === 'roll' && s.speed > 4) { road += s.speed * dt / 11; if (road > 1) { road -= 1; seam.hit(0.055 * clamp(s.speed / 60, 0.2, 1), 50, 1.1, 0.004, 0.05, 0.6); } }

        // where the jet is heard from
        const z = s.now[2], V = self.views[s.view], ear = s.fly ? null : V && V.at; view.c = Math.cos(swivel); view.s = Math.sin(swivel); view.near = view.s * view.s * Math.exp(-Math.max(0, z - 1) / 12);
        const reach = Math.min(5.0, view.s > 0.05 ? (1.5 + z) / view.s : 99); jet.pos[0] = -6.5 - view.c * reach; jet.pos[2] = mix(1.6 - view.s * reach, 0.5, view.near); s.place(s.t - (jet.d || 0), at); const dz = 1.7 - at[2] - jet.pos[2], dx = ear ? ear[0] - at[0] - jet.pos[0] : -at[0], dy = ear ? ear[1] - at[1] : -at[1]; view.uz = dz / Math.max(1, Math.hypot(dx, dy, dz));
      },
      render(len, s) {
        const n1 = e.n1, I = em.intakes.buf, O = em.nozzle.buf, v = e.now, w = jet.now, [a, b, c] = tear, loud = smooth(0.45, 0.95, n1), jerk = (0.03 + 0.13 * loud) * a.step() + 0.07 * loud * b.step() + 0.05 * c.step(), rip = Math.exp(0.20 * Math.tanh(jerk / 0.20)), hot = view.s; e.render(len, I, O, em.bay.buf); crack.add(O, len);
        w.set(v); w[0] *= rip * (1 - 0.40 * hot); w[1] *= rip * rip * (1 - 0.44 * hot); w[5] *= (1 + 0.15 * a.v * loud) * (1 - 0.7 * hot);

        // The lift fan: two rows of blades that turn against each other, 24 and 28 of them at the same speed. Under them the air of the whole aircraft falling to the ground.
        const f = lift * GEARED, x = lift / 0.95, sway = Math.exp(0.05 * swell[0].step() + 0.06 * swell[1].step() + 0.05 * swell[2].step()), song = 0.0135 * smooth(0.02, 0.22, lift) * Math.pow(Math.min(1.1, x), 1.5) * (0.9 + 0.1 * sway), wash = 0.0330 * Math.pow(Math.min(1.1, x), 2.1);
        LIFTER.forEach(([k, q], i) => sing[i].add(em.fan.buf, f * k, song * db(q), 0.16, len));
        const blow = view.near * e.heat * (0.05 * n1 + 0.95 * Math.pow(n1, 2.6)), air = Math.pow(Math.max(0.05, x), 0.35);
        if ((count & 7) === 0) { bed.shape(q => wash * colour(HOVER, clamp(q / air, 31, 12699))); sheet.shape(q => blow * (0.044 * hill(q, 60, 0.55) + 0.016 * hill(q, 250, 0.6) + 0.017 * hill(q, 2600, 0.35))); }
        if (wash > 1e-6 || bed.g[9] > 1e-6) bed.add(em.hover.buf, sway, len); sheet.add(em.sheet.buf, sway, len); for (const q of posts) q.l.add(q.o.buf, 1900, 0.017 * view.s * n1 * n1 * e.heat * (1 + 0.5 * clamp(q.w.step(), -1.5, 1.5) * (s.motion === 'air' || s.fly ? 1 : 0.2)), 0.2); // bleed air under the wings keeps it level

        // doors, nozzle drive, clutch
        const r = whir ? 1 : 0, m = turning; [[430, 0.0050], [1290, 0.0024], [2150, 0.0016]].forEach(([q, g], i) => actuator[i].add(em.doors.buf, q * (0.9 + 0.1 * Math.min(2, whir)), g * r, 0.14, len)); flow.add(em.doors.buf, 1500, 0.0085 * Math.min(2, whir), 0.25);
        screw[0].add(em.joint.buf, 520 + 90 * m, 0.0075 * m, 0.16, len); screw[1].add(em.joint.buf, 1610 + 280 * m, 0.0034 * m, 0.2, len); hiss.add(em.joint.buf, 1200, 0.013 * m, 0.3);
        const bite = !locked && slip > 0 && mode ? Math.sin(Math.PI * clamp(slip * 1.02, 0, 1)) : 0; rub.add(em.fan.buf, 150 + 130 * slip, 0.024 * bite, 0.35); squeak[0].add(em.fan.buf, 610 - 260 * slip, 0.0046 * bite, 0.5, len); squeak[1].add(em.fan.buf, 1450 - 700 * slip, 0.0022 * bite, 0.6, len);
        for (const q of slam) q.add(em.doors.buf, len); clank.add(em.fan.buf, len); clank2.add(em.fan.buf, len); stop.add(em.joint.buf, len); pack.render(em.pack.buf, len);

        const force = Math.pow(n1, 3) * e.heat * (0.45 + 0.55 * e.ab), speed = s.fly ? s.fly.f.speed : s.speed, stream = speed / 100, run = e.running ? 1 : 0; if (force > 0.002) { const g = Math.pow(force, 0.8) * (s.fly ? 0.7 : 1); shake[0].add(em.ground.buf, 34, 0.052 * g, 0.24); shake[1].add(em.ground.buf, 58, 0.040 * g, 0.22); }
        if ((count++ & 7) === 4) { cool.shape(q => (0.004 * live + 0.015 * run) * hill(q, 1000, 0.13)); wind.shape(q => 0.028 * stream * stream * hill(q, 520, 0.13)); skid.shape(q => 0.11 * squeal * hill(q, 1350, 1.6)); roll.shape(q => (s.motion === 'roll' && s.speed > 0 ? 0.055 * clamp(stream, 0, 1.2) : 0) * hill(q, 82, 0.25)); }
        cool.add(em.pod.buf, 1, len); wind.add(em.air.buf, 1, len); roll.add(em.wheels.buf, 1, len); skid.add(em.wheels.buf, 1, len); land.add(em.wheels.buf, len); seam.add(em.wheels.buf, len); relay.add(em.pod.buf, len); relay.add(em.pack.buf, len);
        hum[0].add(em.pod.buf, 400, 0.0036 * live, 0.05, len); hum[1].add(em.pod.buf, 1200, 0.0010 * live, 0.10, len);
      },
      state: () => ({ engines: [Object.assign(e.state(), { lift: lift * 100 })], apu: { n: pack.n * 100, ready: pack.ready, on: battery && power }, battery, late: e.late, motored: e.crank, stovl: mode, button, doors: Array.from(door), swivel, slip, locked, lift, tested, kind: sim.view === 'runway' ? kind : button ? 'up' : 'roll', hang: kind === 'up' && sim.motion !== 'stand' && !sim.fly ? fly.back ? 3 : fly.go ? 2 : 1 : 0, ear: (sim.view === 'runway' ? self.views.runway : FIELD[button ? 'up' : 'roll']).at, brake }),
    };
    return self;
  };
})(FlightSound);
