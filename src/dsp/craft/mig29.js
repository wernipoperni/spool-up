// Mikoyan MiG-29: two Klimov RD-33 with afterburner, one small turbine between them that starts both, and intakes that are shut on the ground.
(F => {
  'use strict';
  const { clamp, mix, smooth, db, Rng, Wander, NoiseBank, Tone, Lobe, LARGE, Emitter, Turbofan, Burst, lerp, roarOf, drowned } = F;

  // Sources: 4 + 9 stages, ring combustor, one turbine wheel each, bypass 0.49, 50.0 kN dry, 81.3 kN lit, 75.5 kg of air a second, 0.73 m at the front: Wikipedia (RD-33). Louvers in the
  // wing roots open when the intakes are shut, against debris: Wikipedia (MiG-29). Right engine first, idle at 70 %, doors swing down during the start and open again as the nose comes up at
  // 200 km/h, lift-off at 230: Jon Lake, How to Fly and Fight in the MiG-29. Upper intakes in use up to 200 km/h, 17.32 x 11.36 m, 15.3 t, throttle to idle before the start button: DCS MiG-29
  // manual. Starter lets go near 50 %, about ten seconds until the next engine: DCS forum. From thrust and air: exhaust at 660 and 1,040 m/s.
  // Measured in a film of one MiG-29 from start to shutdown, second by second: everything about the start and the run-down below, colour of starter, idle and ground power unit. All hazy lines
  // are one shaft at 2 : 3 : 4 : 5 : 6 : 9; two blade rows of 2 : 3 give all of them as sums. During the run-down the other shaft shows four rows at 31 : 36 : 43 : 47, turning 8.154 times
  // the starter's gear tone. Films of a ground run in afterburner and of a display: no line left at high power, 2 kHz leads close by, 250 Hz from afar.
  // Estimated: 28 and 42 blades and 11,000 rpm (only their product is measured, 2,895 Hz at idle), the doubled rows 62, 72, 86, 94 (single ones would need 29,000 rpm) with 14,880 rpm, when the
  // fuel goes in, exhaust temperatures, time and sound of the doors, how the burner lights (no steps found, so there are none).
  const RD33 = {
    rpm1: 11000, rpm2: 14880, idle2: 0.70, max1: 1.0, max2: 1.0,
    map: [[0, 0], [0.12, 0.010], [0.216, 0.050], [0.29, 0.100], [0.316, 0.1145], [0.329, 0.1243], [0.354, 0.140], [0.375, 0.1526], [0.40, 0.1677], [0.438, 0.193], [0.486, 0.2248], [0.513, 0.2435], [0.53, 0.2545], [0.58, 0.290], [0.64, 0.334], [0.70, 0.376], [0.80, 0.58], [0.89, 0.80], [1.0, 1.0]],
    fan: { blades: 28, dia: 0.73 }, booster: 0, core: { blades: [], mix: [] }, turbine: [63, 71], gear: 7,
    starter: { ratio: 1, blades: 1, teeth: 1 }, motor: 0, motorTau: 10, cutout: 0.53, minFuel: 0.20, lightDelay: 2.6,
    spool: 0.03, accel: 0.150, decel: 0.145, leverCurve: 0.7, shrill: 1.30, fanLag: 0.26, coast: 5, drag: 0.08, egt: [430, 760],
    jet: { speed: 660, peak: [165, 146, 106], hump: [0.70, 0.98], peak2: 500, finePeak: 1750, shift: [0.38, 0.92] },
    ab: { speed: 1040, gain: 7.0, delay: 0.30 },
    lv: { fan: 0, buzz: 0.010, booster: 0, core: 0, shaft: 0.005, inlet: 0.016, starter: 0, growl: 0.018, fine: 0.100, jet: 0.150, turbine: 0.006, light: 0.075, abBang: 0.34, howl: 0 },
  };
  // --- the start, all of it read from the film ---
  const CRANK = [[0, 0.034], [0.10, 0.028], [0.216, 0.0155], [0.30, 0.0140], [0.33, 0.0127], [0.365, 0.0105], [0.385, 0.0095], [0.42, 0.0060], [0.46, 0]]; // what the starter adds to the inner shaft each second
  const FLAME = [[0.30, 0], [0.385, 0.0011], [0.40, 0.005], [0.42, 0.0135], [0.438, 0.0175], [0.46, 0.0235], [0.486, 0.0260], [0.53, 0.033]]; // and what the fire adds
  // Seconds after the starter has let go, pitch of the scream: it shoots past idle and hunts for it, down, up, down, for twenty seconds.
  const SWING = [[0, 1960], [0.5, 2040], [1.5, 2199], [2.5, 2318], [3.5, 2438], [4.5, 2550], [5.5, 2668], [6.5, 2789], [7.5, 2905], [8.5, 3050], [9.2, 3095], [9.8, 3097], [10.5, 3062], [11.5, 2950], [12.5, 2856], [13.5, 2838], [14.5, 2880], [15.5, 2928], [16.5, 2934], [17.5, 2896], [18.5, 2859], [19.5, 2870],
    [20.5, 2908], [21.5, 2936], [22.5, 2908], [23.5, 2875], [24.5, 2878], [25.5, 2897], [26.5, 2914], [27.5, 2905], [29, 2885], [31, 2895]];
  const FALL1 = [[0, 0.03], [0.045, 0.035], [0.08, 0.057], [0.10, 0.075], [0.12, 0.10], [0.15, 0.145], [0.19, 0.185], [0.28, 0.17], [0.40, 0.16], [1, 0.26]], FALL2 = [[0, 0.055], [0.15, 0.063], [0.25, 0.069], [0.37, 0.079], [0.55, 0.092], [0.70, 0.103], [1, 0.12]]; // share of its speed each shaft loses in a second without fire
  const OUTER = [[42, 0], [28, -15], [56, -9], [70, -12], [84, -12], [112, -19], [126, -18]], INNER = [[62, 0], [94, -4], [72, -8], [86, -9]], GEAR = 62 / 8.154; // [per turn, dB]; the gear tone of the starter is GEAR times the inner shaft
  const IDLE_HZ = 2895, F1 = RD33.rpm1 / 60, DOORS = 200 / 3.6;
  const third = list => list.map(([f, v]) => [Math.log2(f), v]), colour = (t, f) => db(lerp(t, Math.log2(f)));
  const BREATH = third([[62, -30], [125, -26], [157, -24], [198, -24], [250, -21], [315, -21], [397, -22], [500, -20], [630, -20.6], [794, -27], [1000, -28], [1587, -26], [2000, -27], [2520, -21], [3175, -11], [4000, -12.5], [5040, -12.5], [6350, -13], [8000, -18.5], [10079, -26], [12699, -36]]); // noise between the lines at idle
  const RUSH = third([[62, -32], [99, -29], [125, -27], [198, -24], [315, -24], [397, -13], [500, -3], [630, -3.5], [794, -19], [1000, -9.7], [1260, -12.5], [1587, -9.1], [2000, -5.2], [2520, -16], [3175, -9.2], [4000, -19], [5040, -14], [6350, -16.7], [8000, -21.2], [10079, -28.5], [12699, -42]]); // the starter turbine

  class Klimov extends Turbofan {
    constructor(sim, o) {
      super(sim, Object.assign({}, RD33, o)); const sr = sim.sr, r = this.rng, T = () => new Tone(sr, r); this.outer = OUTER.map(T); this.skirt = [T(), T()]; this.inner = INNER.map(T); this.gears = [T(), T(), T()]; this.note = T(); this.surge = [0.05, 0.08].map(s => new Lobe(sr, r, LARGE, s, 0.5)); this.breath = new NoiseBank(sr, r, 62, 13000, 3, 3);
      this.tau = -1; this.pace = 1; this.drive = 0; this.wob = [new Wander(r, sr, 0.05), new Wander(r, sr, 0.6)]; this.n = 0; const hiss = this.valve.hit; this.valve.hit = (l, hz, ...a) => { if (hz < 1000) hiss.call(this.valve, l, hz, ...a); }; // no compressed air here, so no valve
    }
    warm() { super.warm(); this.tau = -1; }
    get calm() { return this.running && (this.tau < 0 || this.tau > 13.5); }

    step(dt, sim) {
      const o = this.o, n = this.n2, m = this.n1, pulled = this.starter; super.step(dt, sim); const turned = pulled && this.starter ? this.drive : 0;
      if (this.lit && pulled && !this.starter && n >= o.cutout) this.tau = 0; if (!this.lit) this.tau = -1;
      if (this.tau >= 0) { // on its own now: past idle, back, and past it again
        this.tau += dt * (this.tau < 7.5 && this.pace > 1 ? 0.65 : 1); let hz = lerp(SWING, this.tau); if (this.tau > 7.5) hz = IDLE_HZ + (hz - IDLE_HZ) * (this.pace > 1 ? 0.5 : 1);
        const k = o.map[15][1] / 0.376, over = Math.max(0, hz - IDLE_HZ) + (this.tau > 7.5 ? Math.min(0, hz - IDLE_HZ) : 0), low = Math.min(hz, this.tau > 7.5 ? IDLE_HZ : hz) / 42 / F1; let a = 0.53, b = o.idle2; for (let q = 0; q < 12; q++) { const c = (a + b) / 2; if (lerp(RD33.map, c) < low) a = c; else b = c; }
        this.n2 = b + over / 42 / F1 * 0.5; this.n1 = hz / 42 / F1 * mix(1, k, smooth(0.58, 0.70, b)); if (this.tau > 31 || this.tau > 8 && this.lever > 0.03) this.tau = -1;
      } else if (this.lit && n < o.idle2 * 0.985) {
        const v = lerp(CRANK, n) * turned + lerp(FLAME, n) * this.heat * (1 - 0.5 * this.hot) - (turned || n > 0.42 ? 0 : 0.35 * n * lerp(FALL2, n)); this.n2 = Math.min(o.idle2, n + v * this.pace * dt); this.n1 = m + (lerp(o.map, this.n2) - m) * Math.min(1, dt * 6);
      } else if (!this.lit) {
        this.n2 = Math.max(0, n + (turned ? lerp(CRANK, n) * turned * this.pace : -n * lerp(FALL2, n) - 0.0012) * dt); this.n1 = turned && m < lerp(o.map, this.n2) + 0.01 ? m + (lerp(o.map, this.n2) - m) * Math.min(1, dt * 6) : Math.max(0, m - (m * lerp(FALL1, m) + 0.0006) * dt);
      }
    }

    render(len, inlet, nozzle, turning) {
      const n1 = this.n1, n2 = this.n2, f1 = n1 * this.o.rpm1 / 60, f2 = n2 * this.o.rpm2 / 60, h = this.heat, full = smooth(0.40, 0.92, n1); super.render(len, inlet, nozzle);
      // The scream. Below half power nothing covers it; with more thrust it climbs out of reach and the roar swallows it.
      const g = 0.0400 * this.o.shrill * lerp([[0, 0], [0.05, 0.08], [0.10, 0.25], [0.15, 0.33], [0.25, 0.40], [0.30, 0.52], [0.36, 0.74], [0.42, 0.80], [0.5, 0.86], [0.65, 0.80], [0.8, 0.52], [0.92, 0.28], [1, 0.20]], n1) * (0.40 + 0.60 * h), blur = 0.10 + 0.24 * h; // without fire the lines are razor sharp
      OUTER.forEach(([k, v], i) => { const hz = f1 * k, q = g * db(v) * (1 - smooth(11000, 16000, hz)); this.outer[i].add(inlet, hz, q, Math.min(0.9, blur + (i ? 0.5 * h : 0)), len); }); // the air it is sucked through frays every line
      this.skirt[0].add(inlet, f1 * 42, g * 0.60 * h, 0.97, len); this.skirt[1].add(nozzle, f1 * 42, g * 0.34, 0.80, len);
      const c = 0.0085 * smooth(0.04, 0.22, n2) * lerp([[0, 1], [0.35, 1], [0.6, 0.55], [0.7, 0.30], [1, 0.12]], n2) * (1 - 0.45 * h); INNER.forEach(([k, v], i) => { const hz = f2 * k; this.inner[i].add(inlet, hz, c * db(v) * (1 - smooth(10000, 15000, hz)), 0.10 + 0.2 * h, len); });
      const a = 0.0034 * smooth(0.02, 0.15, n2) * (1 - 0.92 * smooth(0.45, 0.69, n2)); [[4.675, 0.7], [7.01, 1], [11.69, 0.8]].forEach(([k, v], i) => this.gears[i].add(nozzle, f2 * k, a * v, 0.10, len)); // wheels of the gearbox on top
      this.note.add(nozzle, 144 + 5 * (this.tau >= 0 ? Math.exp(-this.tau / 6) : 0) + 60 * full, 0.0066 * h * smooth(0.45, 0.62, n2) * (1 - 0.7 * full), 0.6, len); // hum under the scream, 141 to 149 Hz
      const u = 0.042 * h * smooth(0.42, 0.54, n2) * (1 - smooth(0.60, 0.695, n2)); this.surge[0].add(nozzle, 165, u * 0.7, 0.2); this.surge[1].add(nozzle, 245, u, 0.2); // while it pulls itself up to idle the fire growls
      if ((this.n++ & 7) === 0) this.breath.shape(f => 0.0300 * smooth(0.03, 0.36, n1) * (0.35 + 0.65 * h) * (1 - 0.75 * full) * colour(BREATH, clamp(f / Math.pow(Math.max(n1, 0.05) / 0.376, 0.45), 62, 12700)));
      this.breath.add(inlet, Math.exp(0.09 * this.wob[0].step() + 0.07 * this.wob[1].step()), len);
    }
  }

  // --- GTDE-117, the small gas turbine between the engines. It is there at once, a broad hot rush, and is never quiet until it is switched off ---
  const FIRST = [[0, 60], [1, 95], [1.5, 123], [2.5, 245], [3.5, 315], [4.5, 362], [5.5, 420], [15, 440], [22, 446], [26, 385], [35, 398]]; // its power turbine with the clutch, by seconds
  class Starter {
    constructor(sim, rng) { const sr = sim.sr, T = () => new Tone(sr, rng); this.t = 0; this.on = false; this.g = 0; this.warm = 0; this.rest = 99; this.pull = 0; this.pace = 1; this.count = 0; this.low = [T(), T()]; this.high = [T(), T()]; this.teeth = [T(), T(), T()]; this.rush = new NoiseBank(sr, rng, 62, 13000, 3, 3); this.puff = new Lobe(sr, rng, LARGE, 0.05, 0.4); this.boom = new Burst(sr, rng); this.boom2 = new Burst(sr, rng); this.life = [0.07, 0.7].map(s => new Wander(rng, sr, s)); }
    get n() { return this.on ? smooth(0, 5.5, this.t) : 0; }
    step(dt, on) {
      if (on && !this.on) { this.t = 0; this.pace = this.warm > 0 ? 1.35 : 1; this.boom.hit(0.060, 130, 0.6, 0.03, 0.26, 0.7); this.boom2.hit(0.045, 620, 0.5, 0.05, 0.4); } if (!on && this.on) this.warm = 150; this.on = on; // warm from the first engine it does the second in three quarters of the time
      if (on) { this.t += dt * this.pace; this.rest = 0; } else { this.rest += dt; this.warm = Math.max(0, this.warm - dt); }
      const want = on ? mix(0.80, 1, smooth(0, 6, this.t)) : 0; this.g += (want - this.g) * Math.min(1, dt * (on ? 7 : this.rest < 1.2 ? 1.6 : 0.5)); this.pull = on ? smooth(5.8, 8.0, this.t) : 0;
    }
    render(out, len, shaft) {
      const g = this.g, on = this.on ? 1 : 0, f = lerp(FIRST, this.t), pure = on * smooth(0.5, 3, this.t); if ((this.count++ & 7) === 0) this.rush.shape(hz => 0.0315 * g * colour(RUSH, hz)); if (g > 1e-4 || this.rush.g[9] > 1e-6) this.rush.add(out, Math.exp(0.11 * this.life[0].step() + 0.07 * this.life[1].step()), len);
      this.puff.add(out, 92, 0.0018 * g, 0.25); this.low[0].add(out, f, 0.0046 * on, 0.10, len); this.low[1].add(out, f * 2, 0.0014 * on, 0.16, len); this.high[0].add(out, 1125 * mix(0.6, 1, smooth(0, 2.5, this.t)), 0.0022 * pure, 0.05, len); this.high[1].add(out, 2250 * mix(0.6, 1, smooth(0, 2.5, this.t)), 0.0026 * pure, 0.05, len);
      const k = this.pull * smooth(230, 520, shaft); [[1, 0.0044], [2, 0.0040], [3, 0.0064]].forEach(([m, v], i) => this.teeth[i].add(out, shaft * m, v * k, 0.04, len)); // its gears turn with the inner shaft, clean as a flute, and stop dead with it
      this.boom.add(out, len); this.boom2.add(out, len);
    }
  }

  F.planes.mig29 = sim => {
    const sr = sim.sr, rng = new Rng(29), E = o => new Emitter(sr, o), T = () => new Tone(sr, rng), W = s => new Wander(rng, sr, s), N = (lo, hi, oct = 1.1, q = 1.2) => new NoiseBank(sr, rng, lo, hi, oct, q), hit = () => new Burst(sr, rng), hill = (f, mid, w) => Math.exp(-w * Math.pow(Math.log2(f / mid), 2));
    const lazy = RD33.map.map(([a, b], i) => [a, i === 15 ? 0.361 : i === 14 ? 0.324 : b]); // the left one idles 4 % slower: 2,780 against 2,895 Hz
    const eng = [new Klimov(sim, { map: lazy, rpm1: 10965, accel: 0.144, shrill: 0.38 }), new Klimov(sim, {})], wayOut = roarOf(131, 15, eng[0].o), gts = new Starter(sim, rng), Y = [1.05, -1.05], door = [1, 1], goes = [0, 0]; // door: 1 = the main intake is open
    const pit = (g, lp, az, spread, lfe) => ({ cockpit: { g, lp, az, spread, lfe, wet: 0.12 } }), em = [], jets = [], tear = eng.map(() => [W(0.015), W(0.06), W(0.8)]);
    eng.forEach((e, i) => {
      const s = Math.sign(Y[i]), way = drowned(x => mix(0.60 + 0.14 * smooth(-0.6, 0.6, x), 0.34 + 0.66 * smooth(-0.5, 0.5, x), door[i]), e, 3, 0); // through the slots on top it goes to all sides, through the open mouth forward
      em.push(E({ name: 'intake', pos: [1.6, Y[i] * 1.25, 2.1], size: 1.3, lfe: 0.04, wet: 0.16, dir: way, shade: x => mix(8500, 11500, door[i]), inside: pit(0.34, 2300, 2.5 * s, 0.5, 0.05) }),
        E({ name: 'nozzle', pos: [-6.7, Y[i], 1.5], size: 1.1, lfe: 0.22, wet: 0.18, dir: x => 0.46 - 0.54 * x, inside: pit(0.34, 460, 2.8 * s, 0.6, 0.35) }));
      jets.push({ pos: [-11.6, Y[i] * 1.15, 1.6], size: 5.5, lfe: 0.60, wet: 0.26, big: wayOut.big, fine: wayOut.fine, split: wayOut.split, now: new Float64Array(8), inside: pit(0.40, 270, 2.9 * s, 0.8, 0.5) });
    });
    const belly = E({ name: 'starter turbine', pos: [-1.8, 0, 1.1], size: 1.6, lfe: 0.10, wet: 0.2, dir: () => 1, inside: pit(0.46, 1500, Math.PI, 0.5, 0.12) });
    const van = E({ name: 'ground power', pos: [3.5, 7.5, 0.9], size: 1.6, lfe: 0.10, wet: 0.2, dir: () => 1, inside: pit(0.20, 900, 1.0, 0.4, 0.08) });
    const doors = E({ name: 'intake doors', pos: [2.3, 0, 1.2], size: 2.4, lfe: 0.14, wet: 0.18, dir: () => 1, inside: pit(0.7, 1200, Math.PI, 0.6, 0.2) });
    const ground = E({ name: 'ground shake', pos: [-12, 0, 1], size: 12, lfe: 0.60, wet: 0, dir: x => 0.7 - 0.3 * x, inside: pit(0.4, 200, Math.PI, 1, 0.6) });
    const gear = E({ name: 'wheels', pos: [-0.8, 0, 0.4], size: 5, lfe: 0.34, wet: 0.14, dir: () => 1, inside: pit(0.8, 900, Math.PI, 0.7, 0.35) });
    const air = E({ name: 'airframe', pos: [0, 0, 2], size: 9, lfe: 0.14, wet: 0.1, dir: () => 1, inside: pit(1.3, 3200, 0, 1, 0.15) }), pod = E({ name: 'cockpit', outside: false, inside: pit(1, 9000, 0, 0.9, 0.04) });
    em.push(belly, van, doors, ground, gear, air, pod);
    const cool = N(120, 11000), wind = N(30, 9000), roll = N(25, 1200, 1.2), skid = N(500, 5000, 2, 3), cart = N(45, 6000, 2, 2), hum = [T(), T()], diesel = [T(), T(), T(), T(), T()], shake = [new Lobe(sr, rng, LARGE, 0.12, 0.9), new Lobe(sr, rng, LARGE, 0.07, 0.6)];
    const relay = hit(), slam = [hit(), hit()], swing = [hit(), hit()], land = hit(), joint = hit(), crack = eng.map(hit); let power = false, volts = 0, brake = 0, live = 0, count = 0, was = '', squeal = 0, road = 0; const ask = [0, 0], lit = [0, 0];

    return {
      emitters: em, jets, firstView: 'beside', engines: eng,
      flyby: { from: 1350, to: 1900, speed: 264, height: 50, side: 0, slant: 0.27, climb: 0.14, ref: 62 },
      views: {
        beside: { trim: 0.5, lift: 2.5, at: [-4, 14, 0], ref: 15, facing: -Math.PI / 2 },
        front: { trim: -5, lift: 7.5, at: [18.5, 3.6, 0], ref: 16, facing: Math.PI },
        behind: { trim: 0, at: [-42, 18, 0], ref: 28, facing: -0.44 },
        cockpit: { inside: true },
        runway: { at: [330, 50, 0], ref: 52, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 9.8, vr: 66, climb: 60, vmax: 345, pays: true },
      thrust: () => eng.reduce((a, e) => a + Math.pow(e.n1, 2) * (0.615 + 0.385 * e.ab), 0) / 2 - (sim.motion === 'air' ? 9.81 / 9.8 * sim.rise / Math.max(30, sim.speed) : 0),
      brakes: () => brake,
      control(n, v) {
        const i = +n.slice(-1) - 1, k = n.slice(0, -1);
        if (n === 'throttle') for (const e of eng) e.set = clamp(v, 0, 1);
        else if (n === 'reheat') for (const e of eng) e.abSet = v;
        else if (n === 'apu') { if (!!v !== power) relay.hit(0.05, v ? 470 : 390, 1.5, 0.001, 0.035, 0.7); power = !!v; }
        else if (n === 'brake') brake = v;
        else if (n === 'warm') { power = false; ask.fill(0); eng.forEach(e => e.warm()); live = 1; door.fill(0); }
        else if (eng[i]) { if (k === 'starter') ask[i] = v && eng[i].n2 < 0.45 ? 1 : 0; else if (k === 'fuel') eng[i].fuel = !!v; else if (k === 'throttle') eng[i].set = clamp(v, 0, 1); else if (k === 'reheat') eng[i].abSet = v; }
      },
      settle(flying) { eng.forEach((e, i) => { e.tau = -1; e.lever = flying ? 1 : e.set || 0; e.abWant = flying ? 1 : e.abSet || 0; e.settle(); if (e.running) door[i] = flying ? 1 : 0; }); },
      airSource: () => volts > 0.9 || eng.some(e => e.running),
      step(dt, s) {
        volts = clamp(volts + (power ? dt / 0.8 : -dt / 0.8), 0, 1); const fed = this.airSource(), speed = s.fly ? s.fly.f.speed : s.speed;
        // one starter for two engines: whoever asks second waits until it has caught its breath, 14 seconds in the film
        const busy = eng.findIndex(e => e.starter), next = busy >= 0 ? busy : fed && (gts.rest > 14) ? [1, 0].find(i => ask[i]) : undefined;
        eng.forEach((e, i) => {
          if (busy < 0 && i === next && !e.starter) { e.starter = true; e.pace = gts.warm > 0 ? 1.35 : 1; } if (!ask[i] || !fed) e.starter = false; e.drive = e.starter ? gts.pull : 0;
          const f = s.fly && e.running; e.lever = f ? 1 : e.set || 0; e.abWant = f ? 1 : e.abSet || 0; const pulled = e.starter; e.step(dt, s); if (pulled && !e.starter || !e.starter && e.n2 >= 0.45) ask[i] = 0;
          if (e.abLit && !lit[i]) crack[i].hit(0.10, 1500, 0.5, 0.004, 0.14); lit[i] = e.abLit;
          // the door: a plate in the roof of the intake. Oil pressure of the running engine swings it down, speed swings it up again
          const want = !s.fly && speed < DOORS && s.motion !== 'air' && e.n2 > 0.42 ? 0 : e.n2 < 0.05 || speed >= DOORS || s.fly || s.motion === 'air' ? 1 : door[i] > 0.5 ? 1 : 0, d = clamp(want - door[i], -dt / 1.5, dt / 1.5); door[i] += d; const go = Math.abs(d) > 1e-6 ? 1 : 0;
          if (go && !goes[i]) swing[i].hit(0.050, 240, 0.8, 0.12, 0.45, 0.8); if (!go && goes[i]) slam[i].hit(0.10, 88 + 9 * i, 1, 0.003, 0.07, 0.5); goes[i] = go;
        });
        gts.step(dt, eng.some(e => e.starter)); live = clamp(live + (fed ? dt / 1.5 : -dt / 2), 0, 1);
        if (was === 'air' && s.motion === 'roll') { land.hit(0.40, 46, 1, 0.006, 0.15, 0.5); squeal = 1; } was = s.motion; squeal = Math.max(0, squeal - dt / 0.5);
        if (s.motion === 'roll' && s.speed > 4) { road += s.speed * dt / 11; if (road > 1) { road -= 1; joint.hit(0.055 * clamp(s.speed / 60, 0.2, 1), 50, 1.1, 0.004, 0.05, 0.6); } }
      },
      render(len, s) {
        eng.forEach((e, i) => {
          const I = em[i * 2], O = em[i * 2 + 1].buf, d = door[i], v = e.now, w = jets[i].now, [a, b, c] = tear[i], loud = smooth(0.45, 0.95, e.n1), jerk = (0.03 + 0.13 * loud) * a.step() + 0.07 * loud * b.step() + 0.05 * c.step(), rip = Math.exp(0.20 * Math.tanh(jerk / 0.20)); I.pos[0] = mix(1.6, 2.5, d); I.pos[2] = mix(2.1, 1.1, d);
          e.render(len, I.buf, O); w.set(v); w[0] *= rip; w[1] *= rip * rip; w[5] *= 1 + 0.15 * a.v * loud; crack[i].add(O, len); // little cool air around these jets: hard, short jerks, each engine by itself
        });
        const speed = s.fly ? s.fly.f.speed : s.speed, flow = speed / 100, run = eng.some(e => e.running) ? 1 : 0, force = eng.reduce((a, e) => a + Math.pow(e.n1, 3) * e.heat * (0.45 + 0.55 * e.ab), 0) / 2, pulled = eng.find(e => e.starter);
        if (force > 0.002) { const g = Math.sqrt(force) * (s.fly ? 0.7 : 1); shake[0].add(ground.buf, 36, 0.054 * g, 0.24); shake[1].add(ground.buf, 60, 0.042 * g, 0.22); }
        gts.render(belly.buf, len, pulled ? pulled.n2 * 14880 / 60 * GEAR : 0);
        if ((count++ & 7) === 0) {
          cool.shape(f => (0.004 * live + 0.015 * run) * hill(f, 1100, 0.13)); wind.shape(f => 0.028 * flow * flow * hill(f, 520, 0.13)); skid.shape(f => 0.11 * squeal * hill(f, 1350, 1.6)); roll.shape(f => (s.motion === 'roll' ? 0.055 * clamp(flow, 0, 1.2) : 0) * hill(f, 82, 0.25));
          cart.shape(f => volts * (0.0024 * hill(f, 79, 9) + 0.0012 * hill(f, 200, 0.5) + 0.0014 * hill(f, 1450, 0.7)));
        }
        if (s.view !== 'runway' && !s.fly && volts > 0) { const r = mix(0.4, 1, smooth(0, 1, volts)), b = van.buf; [[79, 0.0030], [337, 0.0010], [419, 0.0015], [1405, 0.0009], [2810, 0.0008]].forEach(([f, g], i) => diesel[i].add(b, f * r, g * volts, 0.12, len)); cart.add(b, 1, len); } // the unit in the film; it does not come along
        cool.add(pod.buf, 1, len); wind.add(air.buf, 1, len); roll.add(gear.buf, 1, len); skid.add(gear.buf, 1, len); land.add(gear.buf, len); joint.add(gear.buf, len); relay.add(van.buf, len); for (const b of [...slam, ...swing]) b.add(doors.buf, len);
        hum[0].add(pod.buf, 400, 0.0046 * live, 0.05, len); hum[1].add(pod.buf, 1200, 0.0013 * live, 0.10, len);
      },
      state: () => ({ engines: eng.map((e, i) => Object.assign(e.state(), { starter: !!ask[i] || e.starter, turned: e.starter, calm: e.calm, since: e.tau, door: door[i] })), apu: { n: volts * 100, ready: volts > 0.9, on: power }, rushing: gts.on, spool: gts.n, rest: gts.rest, brake }),
    };
  };
})(FlightSound);
