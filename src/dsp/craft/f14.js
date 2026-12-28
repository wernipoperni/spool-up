// Grumman F-14B/D Tomcat: two General Electric F110-GE-400 with afterburner, almost three metres apart, no APU on board.
(F => {
  'use strict';
  const { clamp, mix, smooth, Rng, NoiseBank, Tone, Emitter, Turbofan, Apu, Burst, roarOf, drowned } = F;

  // Sources: start order, fuel at 20 %, starter out at 50 %, idle 62 to 78 % N2, EGT 500 C at idle and 890 C at most while
  // starting: F-14 checklist as in the Heatblur manual (engine_start). Three fan stages, core of the F101, bypass 0.87, 122 kg/s,
  // 1.27 m longer tail pipe: GE data sheet, Wikipedia. Wings 7.5 degrees a second: Navy fact sheet. The slow hum of two engines
  // that stand far apart: what listeners tell. Exhaust 600 and 950 m/s worked out from thrust and air flow, peak of the roar from
  // that and the nozzle width. Estimated, nothing published: 8,600 rpm (tip speed of the F404 fan it was scaled from), 14,800 rpm,
  // fan 0.97 m with 32 and 46 blades, turbine blades, share of the fuel rings.
  const F110 = {
    rpm1: 8600, rpm2: 14800, idle2: 0.70, max1: 1.0, max2: 0.97,
    map: [[0, 0], [0.12, 0.02], [0.25, 0.06], [0.44, 0.14], [0.58, 0.22], [0.70, 0.32], [0.80, 0.57], [0.89, 0.81], [0.97, 1.0]],
    // fewer and wider blades than the bomber's: the shocks stay further apart and rasp higher up, at a half and a third of the blade tone
    fan: { blades: 32, dia: 0.97, blades2: 46, grow: 1.1, orders: (k, r) => k >= 32 ? (k % 32 ? -19 : -4) : -13 + 12 * Math.max(Math.exp(-Math.pow(Math.log2(k / 16) / 0.30, 2)) * 0.95, Math.exp(-Math.pow(Math.log2(k / 10.7) / 0.35, 2)), Math.exp(-Math.pow(Math.log2(k / 5.3) / 0.4, 2)) * 0.6) + r.next() * 6 },
    booster: 0, core: { blades: [38, 53], mix: [1, 0.6] }, turbine: [92, 104], gear: 33, clatter: 5,
    starter: { ratio: 4.0, blades: 11, teeth: 17 }, motor: 0.34, motorTau: 8, cutout: 0.50, minFuel: 0.18, lightDelay: 2.2,
    spool: 0.034, accel: 0.150, decel: 0.150, leverCurve: 0.7, fanLag: 0.28, coast: 5, drag: 0.11, egt: [490, 890],
    jet: { speed: 600, peak: [140, 128, 112], hump: [0.45, 0.80], peak2: 460, finePeak: 1500, shift: [0.12, 0.43] },
    ab: { speed: 950, gain: 8.0, delay: 0.35 },
    lv: { fan: 0.056, buzz: 0.092, booster: 0, core: 0.018, shaft: 0.006, inlet: 0.036, starter: 0.034, growl: 0.052, fine: 0.060, jet: 0.112, turbine: 0.015, light: 0.085, abBang: 0.34, howl: 0 },
  };
  const RINGS = [0, 0.16, 0.44, 0.72, 1]; // the afterburner fills up from the inside out: pilot flame, then three fuel rings

  F.planes.f14 = sim => {
    const sr = sim.sr, rng = new Rng(14), wayOut = roarOf(135, 15, F110), E = o => new Emitter(sr, o), T = () => new Tone(sr, rng), Y = [1.4, -1.4], RPM = [8600, 8637];
    const eng = Y.map((y, i) => new Turbofan(sim, Object.assign({}, F110, { rpm1: RPM[i], rpm2: 14800 + [0, 26][i], spool: 0.034 * [1, 1.06][i], accel: 0.150 * [1, 0.96][i] })));
    const cart = new Apu(sim, { rpm: 28000 / 4, blades: [38, 50], level: 0.052 }), ring = eng.map(() => ({ n: 0, t: 0, thump: new Burst(sr, rng), roar: new Burst(sr, rng) }));
    const inletDir = x => 0.10 + 0.90 * smooth(-0.4, 0.5, x), nozzleDir = x => 0.55 - 0.45 * x;
    let canopy = 0, canopyWant = 0;
    // cockpit: through the glass, or through the open canopy
    const pit = (g, lp, az, spread, lfe, open = 1.5) => ({ get cockpit() { return { g: g * mix(1, open, canopy), lp: mix(lp, Math.min(12000, lp * 5 + 2500), canopy), az, spread, lfe: lfe / mix(1, open, canopy), wet: 0.12 }; } });
    const em = [], jets = [];
    for (const y of Y) {
      const s = Math.sign(y);
      em.push(E({ name: 'inlet', pos: [3.4, y * 1.35, 2.0], size: 1.1, lfe: 0.04, wet: 0.16, dir: drowned(inletDir, eng[Y.indexOf(y)], 15, 1.5), inside: pit(0.24, 1700, 2.3 * s, 0.4, 0.05, 4) }),
        E({ name: 'nozzle', pos: [-8.4, y, 2.1], size: 1.0, lfe: 0.20, wet: 0.18, dir: nozzleDir, inside: pit(0.36, 480, 2.8 * s, 0.6, 0.3, 2.2) }));
      jets.push({ pos: [-13, y * 1.15, 2.2], size: 5, lfe: 0.54, wet: 0.26, big: wayOut.big, fine: wayOut.fine, split: wayOut.split, inside: pit(0.36, 240, 2.9 * s, 0.8, 0.5, 1.7) });
    }
    const cartE = E({ name: 'air cart', pos: [4.6, 5.6, 1.0], size: 1.2, lfe: 0.05, wet: 0.18, dir: () => 1, inside: pit(0.20, 1100, 1.0, 0.4, 0.05, 4) });
    const hose = E({ name: 'air hose', pos: [-1.0, 1.6, 1.1], size: 0.8, lfe: 0.02, wet: 0.16, dir: () => 1, inside: pit(0.22, 1500, 2.6, 0.4, 0.02, 3) });
    const air = E({ name: 'airframe', pos: [0, 0, 2.5], size: 10, lfe: 0.15, wet: 0.1, dir: () => 1, inside: pit(1.3, 3200, 0, 1, 0.15, 1.6) });
    const pod = E({ name: 'cockpit', outside: false, inside: pit(1, 9000, 0, 0.9, 0.04, 0.8) });
    const wing = E({ name: 'wing sweep', pos: [-0.5, 0, 2.6], size: 4, lfe: 0.30, wet: 0.2, dir: () => 1, inside: pit(1.1, 1100, Math.PI, 0.6, 0.30, 1.1) });
    const roof = E({ name: 'canopy', pos: [5.6, 0, 3.4], size: 1.5, lfe: 0.10, wet: 0.15, dir: () => 1, inside: { cockpit: { g: 1, lp: 9000, az: Math.PI, spread: 0.45, lfe: 0.15, wet: 0.15 } } });
    em.push(cartE, hose, air, pod, wing, roof);

    const N = (lo, hi, q = 1.1) => new NoiseBank(sr, rng, lo, hi, 1.2, q), cool = N(120, 11000), wind = N(30, 9000), grind = N(60, 3000, 1.4), roll = N(25, 1200, 1.2), rush = N(200, 12000), gas = N(700, 10000);
    const hum = [T(), T()], drive = [T(), T(), T()], drone = eng.map(() => [T(), T(), T()]), clunk = new Burst(sr, rng), latch = new Burst(sr, rng), pull = new Burst(sr, rng);
    const own = new Rng(41), whirr = [0, 1, 2].map(() => new Tone(sr, own)), relay = new Burst(sr, own); // the cart's little turbine is turned by an electric motor until it burns
    let sweepWant = 1, sweep = 1, sweepRun = 0, move = 0, brake = 0, count = 0, blow = 0, crank = 0;

    // one fuel ring after the other, each with its own push
    const fill = (e, q, want, dt) => {
      if (want <= 0.02 || !e.running) { q.n = 0; return want <= 0.02 ? 0 : RINGS[1]; }
      if (!e.abLit) { q.n = 1; q.t = 0; return RINGS[1]; }
      while (q.n > 1 && RINGS[q.n - 1] >= want) q.n--;
      if (want > RINGS[q.n] && e.ab >= RINGS[q.n] - 0.01 && (q.t += dt) > 0.24) { q.n++; q.t = 0; q.thump.hit(0.26, 40 + 9 * q.n, 0.8, 0.02, 0.17, 0.35); q.roar.hit(0.20, 150 + 60 * q.n, 0.5, 0.03, 0.28); }
      return Math.min(want, RINGS[q.n]);
    };

    return {
      emitters: em, jets, firstView: 'beside', engines: eng, cart,
      // Mach 1.2 is the most it does down low (Aerospaceweb: 1,470 km/h at sea level)
      boom: { from: 1700, to: 3000, speed: 408, height: 60, side: 60, slant: 0.28, climb: 0, ref: 125, long: 19.1, loud: 1.6 },
      flyby: { from: 1350, to: 1900, speed: 278, height: 50, side: 0, slant: 0.28, climb: 0.16, ref: 60 },
      views: {
        beside: { trim: 4, lift: 3, at: [-9, 15, 0], ref: 15, facing: -Math.PI / 2 },
        front: { trim: -6, lift: 7, at: [19, 3.5, 0], ref: 17, facing: Math.PI },
        behind: { at: [-46, 19, 0], ref: 29, facing: -0.44 },
        cockpit: { inside: true },
        runway: { at: [400, 55, 0], ref: 55, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 6.2, vr: 75, climb: 45, vmax: 330 },
      thrust: () => eng.reduce((a, e) => a + Math.pow(e.n1, 2) * (0.60 + 0.40 * e.ab), 0) / 2,
      brakes: () => brake,
      control(n, v) {
        const i = +n.slice(-1) - 1, k = n.slice(0, -1), set = (e, x) => { e.set = clamp(x, 0, 1); };
        if (n === 'throttle') for (const e of eng) set(e, v);
        else if (n === 'reheat') for (const e of eng) e.abSet = v;
        else if (n === 'apu') { if (cart.on && !v) pull.hit(0.10, 1300, 0.6, 0.01, 0.35); if (v && !cart.on) relay.hit(0.10, 620, 1.4, 0.001, 0.03, 0.8); cart.on = !!v; }
        else if (n === 'brake') brake = v;
        else if (n === 'warm') for (const e of eng) e.warm();
        else if (n === 'sweep') sweepWant = clamp(v, 0, 1);
        else if (n === 'canopy') canopyWant = v ? 1 : 0;
        else if (eng[i]) { if (k === 'starter') eng[i].starter = !!v && this.airSource(i); else if (k === 'fuel') eng[i].fuel = !!v; else if (k === 'throttle') set(eng[i], v); else if (k === 'reheat') eng[i].abSet = v; }
      },
      settle(flying) { eng.forEach((e, i) => { e.lever = flying ? 1 : e.set || 0; e.abWant = flying ? 1 : e.abSet || 0; e.settle(); ring[i].n = RINGS.findIndex(r => r >= e.ab - 0.01); }); if (flying) sweep = 1; },
      // starting air comes through a hose from the cart, or from the engine that already runs
      airSource: i => cart.ready || eng.some((e, k) => k !== i && e.running),
      step(dt, s) {
        eng.forEach((e, i) => { const f = s.fly && e.running; e.lever = f ? 1 : e.set || 0; e.abWant = fill(e, ring[i], f ? 1 : e.abSet || 0, dt); if (e.starter && !this.airSource(i)) e.starter = false; e.step(dt, s); });
        cart.want = eng.some(e => e.starter) ? 1 : 0.15; cart.step(dt); crank += ((cart.on && cart.n < 0.5 ? 1 : 0) - crank) * dt * (cart.on && cart.n < 0.5 ? 9 : 0.9); blow += (Math.max(eng[0].air, eng[1].air) - blow) * dt * 5;
        // Two hydraulic motors turn the wings, so an engine has to run. The real one: 7.5 degrees a second, and in
        // flight a computer picks the angle: forward for take-off, back when it gets fast.
        const goal = s.fly ? 1 : s.view === 'runway' ? smooth(150, 300, s.speed) : sweepWant, d = eng.some(e => e.running) ? clamp(goal - sweep, -dt / 6.4, dt / 6.4) : 0, run = Math.abs(d) > 1e-7 ? 1 : 0; sweep += d;
        if (sweepRun > 0.5 && !run) clunk.hit(0.12, 85, 1, 0.004, 0.07, 0.5); sweepRun += (run - sweepRun) * dt * 9;
        const c = clamp(canopyWant - canopy, -dt / 5, dt / 5), open = Math.abs(c) > 1e-7 ? 1 : 0; canopy += c; if (move > 0.5 && !open) latch.hit(0.16, canopy > 0.5 ? 130 : 95, 1.2, 0.002, 0.05, 0.45); move += (open - move) * dt * 9;
      },
      render(len, s) {
        for (let i = 0; i < 2; i++) {
          const e = eng[i], out = em[i * 2 + 1].buf, f = e.n1 * RPM[i] / 60, x = e.n1, g = 0.030 * Math.pow(x, 3) * e.heat * (1 + 0.7 * e.ab); jets[i].now = e.now; e.render(len, em[i * 2].buf, out); ring[i].thump.add(out, len); ring[i].roar.add(out, len);
          // hum of the two fan shafts: half a turn a second apart at full power, so it swells and fades slowly
          drone[i].forEach((t, k) => t.add(out, f * (k + 1), g * [0.62, 0.8, 0.55][k], 0.08, len));
        }
        if (s.view !== 'runway' && !s.fly) { // it does not come along
          const y = cartE.buf, f = 190 + 1100 * (1 - Math.exp(-4.5 * cart.n)), g = crank * (0.8 + 0.6 * cart.n); cart.render(len, y); relay.add(y, len);
          whirr[0].add(y, f, 0.013 * g, 0.10, len); whirr[1].add(y, f * 2.63, 0.007 * g, 0.14, len); whirr[2].add(y, 96 + 90 * cart.n, 0.010 * g, 0.25, len);
        }
        pull.add(hose.buf, len);
        const v = s.speed / 85 + (s.fly ? 2.4 : 0), run = eng.some(e => e.running) ? 1 : 0, power = cart.ready || run ? 1 : 0, big = Math.max(eng[0].n2, eng[1].n2);
        if ((count++ & 7) === 0) {
          const turn = eng.reduce((a, e) => e.air > 0.5 ? Math.max(a, e.n2) : a, 0);
          cool.shape(f => (0.002 + 0.007 * power + 0.017 * run) * Math.exp(-0.13 * Math.pow(Math.log2(f / 950), 2))); wind.shape(f => 0.030 * v * v * Math.exp(-0.12 * Math.pow(Math.log2(f / 520), 2)));
          grind.shape(f => 0.022 * sweepRun * Math.exp(-0.3 * Math.pow(Math.log2(f / 420), 2))); roll.shape(f => (s.motion === 'roll' ? 0.045 * clamp(v, 0, 1.2) : 0) * Math.exp(-0.25 * Math.pow(Math.log2(f / 85), 2)));
          rush.shape(f => 0.010 * blow * Math.exp(-0.30 * Math.pow(Math.log2(f / (1500 + 3600 * turn)), 2))); gas.shape(f => 0.034 * move * Math.exp(-0.35 * Math.pow(Math.log2(f / 3400), 2)));
        }
        cool.add(pod.buf, 1, len); wind.add(air.buf, s.fly && s.fly.fast ? 0.35 : 1, len); grind.add(wing.buf, 1, len); roll.add(wing.buf, 1, len); clunk.add(wing.buf, len); rush.add(hose.buf, 1, len); gas.add(roof.buf, 1, len); latch.add(roof.buf, len);
        hum[0].add(pod.buf, 400, 0.0045 * power, 0.03, len); hum[1].add(pod.buf, 1200, 0.0012 * power, 0.03, len);
        const w = sweepRun * (0.85 + 0.15 * big); drive[0].add(wing.buf, 160 + 470 * w, 0.034 * sweepRun, 0.10, len); drive[1].add(wing.buf, 390 + 1190 * w, 0.020 * sweepRun, 0.10, len); drive[2].add(wing.buf, 52 + 60 * w, 0.030 * sweepRun, 0.12, len);
      },
      state: () => ({ engines: eng.map(e => e.state()), apu: { n: cart.n * 100, ready: cart.ready, on: cart.on }, sweep, canopy, brake }),
    };
  };
})(FlightSound);
