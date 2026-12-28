// Saab JA 37 Viggen: one Volvo RM8B with a three-stage afterburner, its own little start turbine on board, and three flaps that close behind the nozzle.
(F => {
  'use strict';
  const { clamp, smooth, Rng, Wander, OnePole, Line, NoiseBank, Tone, Emitter, Turbofan, Apu, Burst, roarOf, drowned } = F;

  // Sources: 3 fan, 3 low and 7 high pressure stages, 9 flame cans with 4 injectors each, bypass 0.97, 72.2 kN dry and 125 kN lit, 1.03 m
  // inlet, 6.23 m long: Wikipedia (Volvo RM8, Saab 37 Viggen). 8,600 and 12,250 rpm: FAA type certificate of the JT8D it was built from, with
  // the same inlet. Start turbine turned by an electric motor, start below 400 C, idle 55 to 65 % N2: checklists and notes of simulator pilots.
  // Reverser armed in flight, let go by the nose wheel: Wikipedia, The War Zone; slots in the rear fuselage, about 60 % of the dry thrust.
  // Exhaust 500 and 860 m/s worked out from thrust and about 145 kg of air a second. Estimated, nothing published: blade counts, N1 at idle,
  // speed and tone of the start turbine, starter out at 42 %, spark plugs in only two cans as in the JT8D, share of the three stages, 1.6 s for the flaps, the groan while it starts.
  const RM8 = {
    rpm1: 8600, rpm2: 12250, idle2: 0.60, max1: 1.0, max2: 1.0,
    map: [[0, 0], [0.12, 0.02], [0.25, 0.06], [0.40, 0.14], [0.50, 0.22], [0.60, 0.32], [0.72, 0.51], [0.82, 0.71], [0.91, 0.87], [1.0, 1.0]],
    // the long bent ducts keep the shrill part of the shocks inside: what gets out is a growl on the low shaft tones
    fan: { blades: 30, dia: 1.03, blades2: 43, grow: 0.95, orders: (k, r) => k >= 30 ? (k % 30 ? -22 : -7) : -12 + 12 * Math.max(Math.exp(-Math.pow(Math.log2(k / 2.6) / 0.42, 2)) * 0.8, Math.exp(-Math.pow(Math.log2(k / 6) / 0.42, 2)), Math.exp(-Math.pow(Math.log2(k / 13) / 0.35, 2)) * 0.75) + r.next() * 6 },
    booster: 0, core: { blades: [31, 44], mix: [1, 0.7] }, turbine: [76, 88], gear: 29, clatter: 4,
    starter: { ratio: 5.2, blades: 9, teeth: 23 }, motor: 0.36, motorTau: 5.2, cutout: 0.42, minFuel: 0.15, lightDelay: 1.7,
    spool: 0.036, accel: 0.125, decel: 0.130, leverCurve: 0.7, fanLag: 0.36, coast: 6, drag: 0.10, egt: [360, 640],
    jet: { speed: 500, peak: [118, 104, 82], hump: [0.52, 0.92], peak2: 390, finePeak: 1650, shift: [0.10, 0.50] },
    ab: { speed: 860, gain: 9.0, delay: 0.30 },
    howl: { from: 0.16, to: 0.52, pitch: [[0.16, 58], [0.30, 69], [0.52, 92]], over: [1, 0.7, 0.45, 0.4, 0.2, 0.2] },
    lv: { fan: 0.066, buzz: 0.125, booster: 0, core: 0.024, shaft: 0.012, inlet: 0.052, starter: 0.016, growl: 0.074, fine: 0.082, jet: 0.136, turbine: 0.020, light: 0.105, abBang: 0.36, howl: 0.026 },
  };
  const ZONE = [0, 0.30, 0.62, 1], stage = want => want <= 0.02 ? 0 : want < 0.36 ? 1 : want < 0.69 ? 2 : 3; // the lever picks a stage, there is nothing in between

  F.planes.viggen = sim => {
    const sr = sim.sr, rng = new Rng(37), wayOut = roarOf(136, 15, RM8), E = o => new Emitter(sr, o), T = () => new Tone(sr, rng), N = (lo, hi, oct = 1.1, q = 1.2) => new NoiseBank(sr, rng, lo, hi, oct, q), hit = () => new Burst(sr, rng), hill = (f, mid, w) => Math.exp(-w * Math.pow(Math.log2(f / mid), 2));
    const e = new Turbofan(sim, RM8), gts = new Apu(sim, { rpm: 9200, blades: [21, 34], level: 0.040 }); // gts: the start turbine
    const pit = (g, lp, az, spread, lfe) => ({ cockpit: { g, lp, az, spread, lfe, wet: 0.12 } });
    const inlet = E({ name: 'inlets', pos: [2.6, 0, 1.9], size: 2.2, lfe: 0.06, wet: 0.16, dir: drowned(x => 0.10 + 0.90 * smooth(-0.45, 0.5, x), e, 14, 3), shade: () => 5600, inside: pit(0.42, 1500, Math.PI, 0.7, 0.06) });
    const nozzle = E({ name: 'nozzle', pos: [-7.4, 0, 1.9], size: 1.4, lfe: 0.22, wet: 0.18, dir: x => 0.55 - 0.45 * x, inside: pit(0.38, 420, Math.PI, 0.6, 0.3) });
    const slots = E({ name: 'reverser', pos: [-6.0, 0, 1.9], size: 3, lfe: 0.20, wet: 0.2, dir: x => 0.75 + 0.25 * x, inside: pit(0.55, 620, Math.PI, 0.7, 0.35) });
    const belly = E({ name: 'start turbine', pos: [-1.0, 0, 0.9], size: 1.1, lfe: 0.04, wet: 0.18, dir: () => 1, inside: pit(0.34, 1300, Math.PI, 0.4, 0.05) });
    const gear = E({ name: 'wheels', pos: [-1.5, 0, 0.4], size: 5, lfe: 0.32, wet: 0.14, dir: () => 1, inside: pit(0.8, 900, Math.PI, 0.7, 0.35) });
    const air = E({ name: 'airframe', pos: [0, 0, 2], size: 9, lfe: 0.15, wet: 0.1, dir: () => 1, inside: pit(1.3, 3200, 0, 1, 0.15) });
    const pod = E({ name: 'cockpit', outside: false, inside: pit(1, 9000, 0, 0.9, 0.04) });
    // the one jet, and the same jet once the flaps throw it forward through the slots
    const back = new Float64Array(8), front = new Float64Array(8), jets = [
      { pos: [-13, 0, 2.1], size: 6, lfe: 0.54, wet: 0.26, big: wayOut.big, fine: wayOut.fine, split: wayOut.split, now: back, inside: pit(0.42, 250, Math.PI, 0.8, 0.45) },
      { pos: [-3.6, 0, 1.9], size: 7, lfe: 0.42, wet: 0.26, big: (chi, v) => wayOut.big(180 - chi, v), fine: chi => wayOut.fine(180 - chi), now: front, inside: pit(0.75, 480, Math.PI, 1, 0.5) }];

    const barrel = N(90, 900, 3, 4), cool = N(120, 11000), wind = N(30, 9000), roll = N(25, 1200, 1.2), grind = N(110, 5000, 1.5, 1.6), breath = N(500, 6000, 1.6, 2), blow = N(250, 9000), skid = N(500, 5000, 2, 3);
    const hum = [T(), T()], pump = [T(), T()], whine = [T(), T()], crank = [T(), T(), T()], shaft = [T(), T(), T(), T()], skirt = [T(), T()], tear = new Wander(rng, sr, 0.045), tear2 = new Wander(rng, sr, 0.16), swell = new Wander(rng, sr, 1.1);
    const relay = hit(), clutch = hit(), thump = hit(), thump2 = hit(), cans = [hit(), hit(), hit(), hit()], flap = [hit(), hit(), hit()], gasp = hit(), land = hit(), joint = hit();
    // The way in is long and bent. Its turbulent walls shake every tone on the way out, so nothing leaves as a pure line: the delay trembles by 0.14 ms, the strength by 0.4.
    const loose = new Rng(73), shaky = (hz, rms) => { const a = new OnePole().set(sr, hz), b = new OnePole().set(sr, hz), g = rms / (0.577 * Math.sqrt(a.a / 4)); return () => b.run(a.run(loose.next() * g)); };
    const raw = new Float32Array(128), duct = new Line(10), late = shaky(45, 0.00014 * sr), strong = shaky(60, 0.4);
    let power = 0, live = 0, cock = 0, pipe = 0, fuel = 0, start = 0, tried = 0, set = 0, reheat = 0, z = 0, wait = 0, armed = 0, brake = 0, count = 0, burn = 0, spread = -1, shut = 0, hiss = 0, turn = 0, was = '', squeal = 0, road = 0;

    // one stage after the other, each with its own shove
    const fill = (want, dt) => {
      const goal = e.running ? stage(want) : 0;
      if (!goal) z = 0; else if (!e.abLit) { z = 1; wait = 0; }
      else if (goal < z) z = goal;
      else if (goal > z && e.ab >= ZONE[z] - 0.01 && (wait += dt) > 0.42) { z++; wait = 0; thump.hit(0.30, 32 + 5 * z, 0.8, 0.02, 0.20, 0.35); thump2.hit(0.26, 120 + 45 * z, 0.5, 0.03, 0.34); }
      return ZONE[z];
    };
    // Compressed air slams the flaps shut one after the other and pulls them open again. Armed in the air they wait until the wheels carry weight.
    const flaps = (dt, s) => {
      const ground = !s.fly && s.motion !== 'air', want = armed && ground && e.running && (e.rev > 0.02 || e.n1 < 0.62) ? 1 : 0;
      if (want !== e.revWant) { e.revWant = want; shut = 0; hiss = 1; gasp.hit(0.10, 2100, 0.6, 0.02, 0.45); }
      while (shut < 3 && Math.abs(want - e.rev) < 1 - [0.55, 0.78, 0.995][shut]) { flap[shut].hit([0.17, 0.19, 0.24][shut] * (want ? 1 : 0.7), [105, 88, 68][shut], 0.9, 0.003, 0.075, 0.55); shut++; }
      hiss = Math.max(0, hiss - dt / 1.2);
    };

    return {
      emitters: [inlet, nozzle, slots, belly, gear, air, pod], jets, firstView: 'beside', engines: [e], gts,
      flyby: { from: 1350, to: 1900, speed: 278, height: 40, side: 0, slant: 0.24, climb: 0.14, ref: 60 },
      views: {
        beside: { trim: 2, lift: 1.5, at: [-8, 14, 0], ref: 15, facing: -Math.PI / 2 },
        front: { trim: -2.5, lift: 8, at: [17, 3.2, 0], ref: 16, facing: Math.PI },
        behind: { at: [-42, 17, 0], ref: 28, facing: -0.44 },
        cockpit: { inside: true },
        runway: { at: [330, 45, 0], ref: 48, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 8.0, vr: 69, climb: 36, vmax: 345, pays: true }, // off the ground after about 330 m, like from a road
      // climbing costs speed and sinking gives it back: with the lever at idle it glides down to the runway again
      thrust: () => Math.pow(e.n1, 2) * (0.58 + 0.42 * e.ab) * (1 - 1.6 * e.rev) - (sim.motion === 'air' ? 9.81 / 8 * sim.rise / Math.max(30, sim.speed) : 0),
      brakes: () => brake,
      control(n, v) {
        if (n === 'throttle' || n === 'throttle1') set = clamp(v, 0, 1);
        else if (n === 'reheat' || n === 'reheat1') reheat = v;
        else if (n === 'apu') { if (!!v !== !!power) relay.hit(0.045, v ? 480 : 380, 1.6, 0.001, 0.035, 0.7); power = v ? 1 : 0; }
        else if (n === 'cock') { if (!!v !== !!cock) relay.hit(0.03, 900, 1.6, 0.001, 0.02, 0.7); cock = v ? 1 : 0; }
        else if (n === 'fuel' || n === 'fuel1') fuel = v ? 1 : 0;
        else if (n === 'starter' || n === 'starter1') { start = v && live > 0.95 && e.n2 < RM8.cutout ? 1 : 0; tried = 0; }
        else if (n === 'reverse') armed = v ? 1 : 0;
        else if (n === 'brake') brake = v;
        else if (n === 'warm') { power = live = cock = pipe = fuel = 1; start = gts.n = 0; gts.on = false; e.warm(); burn = 1; }
      },
      settle(flying) { z = flying ? 3 : stage(reheat); e.lever = flying ? 1 : set; e.abWant = ZONE[z]; e.settle(); if (flying) e.rev = e.revWant = 0; },
      step(dt, s) {
        const f = s.fly && e.running;
        live = clamp(live + (power ? dt / 1.8 : -dt / 1.5), 0, 1); pipe = clamp(pipe + (cock ? dt / 0.8 : -dt / 3), 0, 1); // the pipes hold fuel for three more seconds
        // One switch runs the whole start: an electric motor turns the little turbine, it lights, then its clutch takes the engine along.
        if (start && (!power || (gts.n < 0.17 && (tried += dt) > 7))) start = 0;
        gts.on = !!start; if (!pipe) gts.n = Math.min(gts.n, 0.17); gts.want = e.starter ? 1 : 0; gts.step(dt * 1.35); gts.o.rpm = 9200 * (1 - 0.13 * gts.load);
        if (start && gts.n > 0.93 && !e.starter && e.n2 < RM8.cutout) { e.starter = true; clutch.hit(0.12, 92, 1.1, 0.003, 0.06, 0.5); }
        if (!start) e.starter = false; const pulled = e.starter;
        e.fuel = !!fuel && pipe > 0; e.lever = f ? 1 : e.rev > 0.02 ? Math.min(set, 0.88) : set; e.abWant = fill(f ? 1 : armed ? 0 : reheat, dt); flaps(dt, s); e.step(dt, s);
        if (pulled && !e.starter) { start = 0; clutch.hit(0.07, 150, 1.3, 0.002, 0.04, 0.6); }
        turn += ((start && gts.n < 0.32 ? 1 : 0) - turn) * dt * (turn > 0.5 ? 2.5 : 7);
        // Only two of the nine flame cans have a spark plug. The fire jumps through short tubes from can to can, both ways round.
        if (e.lit && !burn) { burn = 1; spread = 0; } if (!e.lit) burn = 0;
        if (spread >= 0) { const k = spread / 0.085 | 0; spread += dt; const m = spread / 0.085 | 0; if (m > k && m < 5) cans[m - 1].hit(0.085 - 0.010 * m, 62 + 13 * m, 0.8, 0.012, 0.09, 0.6); if (m > 4) spread = -1; }
        // it is flown onto the ground without flaring, so the touch-down is hard
        if (was === 'air' && s.motion === 'roll') { land.hit(0.42, 46, 1, 0.006, 0.16, 0.5); squeal = 1; } was = s.motion; squeal = Math.max(0, squeal - dt / 0.5);
        if (s.motion === 'roll' && s.speed > 4) { road += s.speed * dt / 11; if (road > 1) { road -= 1; joint.hit(0.05 * clamp(s.speed / 60, 0.2, 1), 52, 1.1, 0.004, 0.05, 0.6); } }
      },
      render(len, s) {
        const x = e.n1, r = e.rev, f1 = x * RM8.rpm1 / 60, f2 = e.n2 * RM8.rpm2 / 60, I = inlet.buf, O = nozzle.buf, S = slots.buf, G = belly.buf, idle = e.heat * (1 - smooth(0.45, 0.8, x)); raw.fill(0); e.render(len, raw, O);
        duct.push(raw, len); for (let j = 0; j < len; j++) I[j] += duct.read(j, 64 + clamp(late(), -60, 60)) * (1 + clamp(strong(), -0.9, 1.5));
        // A single engine has nobody to beat against. What keeps it alive is the jet itself: it tears like thick cloth, in jerks that all speakers share.
        const v = e.now, lit = smooth(0, 0.5, e.ab), third = Math.pow(10, -0.17 * (1 - e.ab) ** 2 * smooth(0, 0.16, e.ab)), a = tear.step(), b = tear2.step(), w = swell.step(), rip = Math.exp((0.07 + 0.13 * lit) * a + (0.05 + 0.07 * lit) * b + 0.05 * w);
        for (let k = 0; k < 8; k++) back[k] = front[k] = v[k];
        back[0] = v[0] * third * rip * (1 - 0.86 * r); back[1] = v[1] * third * rip * rip * (1 - 0.62 * r); back[5] = v[5] * (1 + 0.22 * a * lit); back[6] = v[6] + 0.05 * lit;
        front[0] = v[0] * 1.05 * r; front[1] = v[1] * 0.70 * r; front[2] = 74; front[3] = 1.05; front[4] = 1150; front[7] = 310; // broken up by the flaps: rougher, wider, no whistle
        cans.forEach(q => q.add(O, len)); thump.add(O, len); thump2.add(O, len); flap.forEach(q => q.add(S, len)); gasp.add(S, len);
        // shafts of fan and core and what they do to each other, a rough hum rather than a note
        const g = 0.026 * Math.pow(x, 2.6) * e.heat * (1 + 0.6 * e.ab); shaft[0].add(O, f1, g * 0.6, 0.5, len); shaft[1].add(O, f1 * 2, g * 0.55, 0.6, len); shaft[2].add(O, f2, g * 0.45, 0.5, len); shaft[3].add(O, f2 - f1, g * 0.6, 0.7, len);
        // wind around the blade tone, so that the whistle of the idling fan is no pure line
        const q = 0.020 * Math.pow(x, 0.8) * idle; skirt[0].add(I, f1 * 30, q, 0.97, len); skirt[1].add(I, f1 * 43, q * 0.6, 0.97, len);
        if (s.motion === 'stand' && !s.fly || gts.n > 0.01) gts.render(len, G);
        const n = gts.n, c0 = n * gts.o.rpm / 60, o = 0.0105 * n * n * (gts.lit ? 1 : 0.25); whine[0].add(G, c0 * 21, o, 0.6, len); whine[1].add(G, c0 * 34, o * 0.55, 0.7, len); // its scream sags when the clutch loads it
        const m = turn * (0.45 + 2 * gts.n), h = 60 + 900 * gts.n; crank[0].add(G, h, 0.0040 * m, 0.7, len); crank[1].add(G, h * 2.7, 0.0032 * m, 0.8, len); crank[2].add(G, h * 6.1, 0.0020 * m, 0.8, len);
        relay.add(G, len); clutch.add(G, len); land.add(gear.buf, len); joint.add(gear.buf, len);
        const flow = s.fly ? s.fly.f.speed / 116 : s.speed / 85, ear = 0.35 + 0.65 * live, run = e.running ? 1 : 0;
        if ((count++ & 7) === 0) {
          const t = f1 * 30, c = f2 * 31, V = v[0] * (1 - 0.5 * r) * (0.5 + 0.5 * smooth(0.3, 1, x));
          // The nozzle ends inside the rear fuselage, which stands around the jet like a barrel and gives it a hollow colour.
          barrel.shape(f => V * 0.20 * (hill(f, 132, 9) + 0.75 * hill(f, 268, 9) + 0.5 * hill(f, 410, 9)));
          breath.shape(f => 0.026 * idle * Math.pow(x, 0.7) * (hill(f, t, 5) + 0.6 * hill(f, c, 5)));
          grind.shape(f => 0.0042 * m * (hill(f, 420, 0.6) + 0.7 * hill(f, 1900, 0.8)));
          blow.shape(f => 0.050 * r * Math.pow(x, 1.6) * hill(f, 900, 0.16) + 0.030 * hiss * hill(f, 2600, 0.4));
          cool.shape(f => (0.0050 * live + 0.015 * run) * hill(f, 1100, 0.13)); wind.shape(f => 0.030 * flow * flow * hill(f, 520, 0.12)); skid.shape(f => 0.11 * squeal * hill(f, 1350, 1.6));
          roll.shape(f => (s.motion === 'roll' ? 0.055 * clamp(flow, 0, 1.2) : 0) * hill(f, 80, 0.25));
        }
        barrel.add(O, 1, len); breath.add(I, 1, len); grind.add(G, 1, len); blow.add(S, 1, len); cool.add(pod.buf, 1, len); wind.add(air.buf, 1, len); roll.add(gear.buf, 1, len); skid.add(gear.buf, 1, len);
        // electricity: the gyros run up, the fuel pump hums once the cock is open
        hum[0].add(pod.buf, 400 * ear, 0.0045 * live, 0.05, len); hum[1].add(pod.buf, 1200 * ear, 0.0014 * live, 0.10, len); const p = live * pipe * (1 - 0.8 * smooth(0.1, 0.5, e.n2)); pump[0].add(G, 196 * ear, 0.0034 * p, 0.7, len); pump[1].add(G, 590 * ear, 0.0024 * p, 0.8, len);
      },
      state: () => ({ engines: [Object.assign(e.state(), { starter: !!start, fuel: !!fuel })], apu: { n: live * 100, ready: live > 0.95, on: !!power }, gts: gts.n * 100, zone: e.ab > 0.02 ? z : 0, cock: !!cock, reverse: !!armed, brake }),
    };
  };
})(FlightSound);
