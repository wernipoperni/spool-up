// Rockwell B-1B Lancer: four General Electric F101-GE-102 with afterburner, side by side in two pairs.
(F => {
  'use strict';
  const { B, clamp, mix, smooth, Rng, Wander, NoiseBank, Tone, Emitter, Turbofan, Apu, Burst, roarOf, drowned } = F;

  // Sources: fan 50 blades, 1.14 m, 7,500 rpm at take-off, rated 7,996 (DTIC ADA112447, QCSEE); core speeds from NASA's QCSEE, which used the
  // F101 core; compressor blades of the CFM56, its civil brother; afterburner step +10 dB measured in the
  // Air Force hush house; two hills in the roar and the strength of the crackle as measured on the F-35.
  const F101 = {
    rpm1: 7650, rpm2: 14460, idle2: 0.76, max1: 1.0, max2: 0.98,
    map: [[0, 0], [0.12, 0.02], [0.25, 0.05], [0.44, 0.13], [0.60, 0.22], [0.76, 0.35], [0.85, 0.60], [0.92, 0.83], [0.98, 1.0]],
    // shock waves merge on their way out: hills at a half, a quarter and an eighth of the blade tone
    fan: { blades: 50, dia: 1.14, blades2: 74, grow: 1.1, orders: (k, r) => k >= 50 ? (k % 50 ? -20 : -6) : -14 + 12 * Math.max(Math.exp(-Math.pow(Math.log2(k / 25) / 0.35, 2)) * 0.7, Math.exp(-Math.pow(Math.log2(k / 12.5) / 0.45, 2)), Math.exp(-Math.pow(Math.log2(k / 6.2) / 0.4, 2)) * 0.8) + r.next() * 6 }, booster: 0, core: { blades: [38, 53], mix: [1, 0.6] }, turbine: [100, 110], gear: 33, clatter: 5,
    starter: { ratio: 4.2, blades: 13, teeth: 23 }, motor: 0.60, motorTau: 20, cutout: 0.56, minFuel: 0.17, lightDelay: 1.6,
    spool: 0.028, accel: 0.088, decel: 0.085, leverCurve: 0.7, fanLag: 0.40, coast: 6, drag: 0.10, egt: [420, 890],
    jet: { speed: 483, peak: [95, 92, 88], hump: [0.38, 0.72], peak2: 315, finePeak: 900, shift: [0.11, 0.36] },
    ab: { speed: 814, gain: 7.5, delay: 0.5 },
    lv: { fan: 0.034, buzz: 0.085, booster: 0, core: 0.010, shaft: 0.006, inlet: 0.024, starter: 0.012, growl: 0.028, fine: 0.028, jet: 0.082, turbine: 0.011, light: 0.06, abBang: 0.32, howl: 0 },
  };

  F.planes.b1b = sim => {
    const sr = sim.sr, rng = new Rng(101), wayOut = roarOf(140, 15, F101), E = o => new Emitter(sr, o), Y = [4.7, 3.0, -3.0, -4.7];
    const eng = Y.map((y, i) => new Turbofan(sim, Object.assign({}, F101, { rpm1: 7650 + [0, 23, -17, 9][i], rpm2: 14460 + [0, -31, 22, 12][i], spool: 0.028 * (1 + [0, 0.05, -0.04, 0.02][i]) })));
    const apu = [new Apu(sim, { rpm: 39000 / 4, blades: [52, 60], level: 0.034 }), new Apu(sim, { rpm: 38800 / 4, blades: [52, 60], level: 0.034 })];
    const inletDir = x => 0.08 + 0.92 * smooth(-0.3, 0.5, x), nozzleDir = x => 0.55 - 0.45 * x;
    const pit = (g, lp, az, spread, lfe) => ({ cockpit: { g, lp, az, spread, lfe, wet: 0.12 } }), em = [], jets = [];
    for (const y of Y) {
      const s = Math.sign(y);
      em.push(E({ name: 'inlet', pos: [2, y, 2.1], size: 1.4, lfe: 0.04, wet: 0.16, dir: drowned(inletDir, eng[Y.indexOf(y)], 17, 4.5), shade: () => 6500, /* the duct bends round radar baffles */ inside: pit(0.20, 1300, 2.5 * s, 0.5, 0.05) }),
        E({ name: 'nozzle', pos: [-9.5, y, 2.4], size: 1.2, lfe: 0.20, wet: 0.18, dir: nozzleDir, inside: pit(0.35, 420, 2.8 * s, 0.6, 0.3) }));
      jets.push({ pos: [-16, y * 1.15, 2.6], size: 7, lfe: 0.40, wet: 0.28, big: wayOut.big, fine: wayOut.fine, split: wayOut.split, inside: pit(0.34, 210, 3.0 * s, 0.8, 0.5) });
    }
    const apuE = [1, -1].map(s => E({ name: 'apu', pos: [-3, 3.9 * s, 1.6], size: 0.8, lfe: 0.05, wet: 0.18, dir: () => 1, inside: pit(0.22, 900, 2.6 * s, 0.4, 0.05) }));
    const air = E({ name: 'airframe', pos: [0, 0, 3], size: 18, lfe: 0.15, wet: 0.1, dir: () => 1, inside: pit(1.3, 3000, 0, 1, 0.15) });
    const pod = E({ name: 'cockpit', outside: false, inside: pit(1, 9000, 0, 0.9, 0.04) });
    const wing = E({ name: 'wing sweep', pos: [-2, 0, 3], size: 6, lfe: 0.35, wet: 0.2, dir: () => 1, inside: pit(0.5, 700, Math.PI, 0.6, 0.4) });
    em.push(...apuE, air, pod, wing);

    const cool = new NoiseBank(sr, rng, 120, 11000, 1.3, 1.1), wind = new NoiseBank(sr, rng, 30, 9000, 1.3, 1.1), hum = [new Tone(sr, rng), new Tone(sr, rng)], drive = [new Tone(sr, rng), new Tone(sr, rng)], grind = new NoiseBank(sr, rng, 60, 2500, 1.2, 1.4), clunk = new Burst(sr, rng), roll = new NoiseBank(sr, rng, 25, 1200, 1.2, 1.2);
    let sweepWant = 0, sweep = 0, sweepRun = 0, brake = 0, count = 0;
    return {
      emitters: em, jets, firstView: 'beside', engines: eng, apu,
      flyby: { from: 1250, to: 2000, speed: 265, height: 70, side: 0, slant: 0.22, climb: 0.10, ref: 75 },
      views: {
        beside: { trim: 2, lift: 5, at: [-15, 24, 0], ref: 24, facing: -Math.PI / 2 },
        front: { trim: -3.5, lift: 8.5, at: [32, 5, 0], ref: 28, facing: Math.PI },
        behind: { at: [-75, 30, 0], ref: 48, facing: -0.44 },
        cockpit: { inside: true },
        runway: { trim: 5, at: [420, 65, 0], ref: 65, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 3.6, vr: 90, climb: 24, vmax: 260 },
      thrust: () => eng.reduce((a, e) => a + Math.pow(e.n1, 2) * (0.56 + 0.44 * e.ab), 0) / 4,
      brakes: () => brake,
      control(n, v) {
        const i = +n.slice(-1) - 1, k = n.slice(0, -1), set = (e, x) => { e.set = clamp(x, 0, 1); };
        if (n === 'throttle') for (const e of eng) set(e, v);
        else if (n === 'reheat') for (const e of eng) e.abSet = v;
        else if (n === 'apu') for (const a of apu) a.on = !!v;
        else if (n === 'brake') brake = v;
        else if (n === 'warm') { for (const a of apu) { a.on = true; a.n = 1; } for (const e of eng) e.warm(); }
        else if (n === 'sweep') sweepWant = clamp(v, 0, 1);
        else if (eng[i]) { if (k === 'starter') eng[i].starter = !!v && this.airSource(i); else if (k === 'fuel') eng[i].fuel = !!v; else if (k === 'throttle') set(eng[i], v); else if (k === 'reheat') eng[i].abSet = v; }
        else if (k === 'apu' && apu[i]) apu[i].on = !!v;
      },
      settle(flying) { for (const e of eng) { e.lever = flying ? 1 : e.set || 0; e.abWant = flying ? 1 : e.abSet || 0; e.settle(); } },
      airSource: i => apu.some(a => a.ready) || eng.some((e, k) => k !== i && e.running),
      step(dt, s) {
        // it always flies past with everything it has, the levers count again afterwards
        eng.forEach((e, i) => { const f = s.fly && e.running; e.lever = f ? 1 : e.set || 0; e.abWant = f ? 1 : e.abSet || 0; if (e.starter && !this.airSource(i)) e.starter = false; e.step(dt, s); }); for (let i = 0; i < 2; i++) { apu[i].want = eng.some((e, k) => e.starter && (k < 2) === (i === 0)) ? 1 : 0.2; apu[i].step(dt); }
        const goal = s.fly ? 1 : sweepWant, d = clamp(goal - sweep, -dt / 26, dt / 26) /* the real one takes 52 s from 15 to 67.5 degrees */, run = Math.abs(d) > 1e-7 ? 1 : 0; sweep += d; if (sweepRun > 0.5 && !run) clunk.hit(0.10, 70, 1, 0.004, 0.09, 0.5); sweepRun += (run - sweepRun) * dt * 6;
      },
      render(len, s) {
        for (let i = 0; i < 4; i++) { jets[i].now = eng[i].now; eng[i].render(len, em[i * 2].buf, em[i * 2 + 1].buf); }
        apu[0].render(len, apuE[0].buf); apu[1].render(len, apuE[1].buf);
        const v = s.speed / 90 + (s.fly ? 2.2 : 0), power = apu.some(a => a.ready) || eng.some(e => e.running) ? 1 : 0;
        if ((count++ & 7) === 0) { cool.shape(f => (0.002 + 0.020 * power) * Math.exp(-0.15 * Math.pow(Math.log2(f / 700), 2))); wind.shape(f => 0.030 * v * v * Math.exp(-0.12 * Math.pow(Math.log2(f / 420), 2))); grind.shape(f => 0.022 * sweepRun * Math.exp(-0.3 * Math.pow(Math.log2(f / 240), 2))); roll.shape(f => (s.motion === 'roll' ? 0.04 * clamp(v, 0, 1.2) : 0) * Math.exp(-0.25 * Math.pow(Math.log2(f / 75), 2))); }
        cool.add(pod.buf, 1, len); wind.add(air.buf, 1, len); grind.add(wing.buf, 1, len); roll.add(wing.buf, 1, len); clunk.add(wing.buf, len);
        hum[0].add(pod.buf, 400, 0.004 * power, 0.03, len); hum[1].add(pod.buf, 800, 0.0016 * power, 0.03, len);
        drive[0].add(wing.buf, 90 + 190 * sweepRun, 0.040 * sweepRun, 0.10, len); drive[1].add(wing.buf, 240 + 505 * sweepRun, 0.018 * sweepRun, 0.12, len);
      },
      state: () => ({ engines: eng.map(e => e.state()), apu: { n: Math.max(apu[0].n, apu[1].n) * 100, ready: apu.some(a => a.ready), on: apu[0].on || apu[1].on }, sweep, brake }),
    };
  };
})(FlightSound);
