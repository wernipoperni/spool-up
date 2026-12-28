// Airbus A380-800: four Engine Alliance GP7200 under very wide wings, a strong APU, two passenger decks.
(F => {
  'use strict';
  const { clamp, mix, smooth, Rng, NoiseBank, Tone, Emitter, Turbofan, Apu, Burst, roarOf } = F;

  // Sources: EASA type certificate IM.E.026 (100 % N1 = 2,467 rpm, 100 % N2 = 10,998 rpm, limits 111 and 118.75 %, ground idle at least
  // 19.2 and 63.4 %); fan with 24 hollow swept blades, 2.96 m, stages 1-5-9-2-6 (enginealliance.com, GE); masters 1 + 2, then 3 + 4, idle
  // N1 21 %, N2 64 %, EGT 370 degrees (FlyByWire A380X start guide); two at a time because the APU is that strong (pilots on PPRuNe).
  // The core is a smaller GE90 core, so its compressor has the same blades. Estimated: booster and turbine blade counts, take-off N1,
  // speeds for fuel and starter cutout, exhaust speed (from thrust and airflow), APU speed.
  // Hum of the young flame after a film of a Korean Air A380 (same engine) being started: a single line, 83 to 108 Hz within 14 s, then 95 Hz at idle.
  const GP7200 = {
    rpm1: 2467, rpm2: 10998, idle2: 0.64, max1: 1.0, max2: 1.09,
    map: [[0, 0], [0.12, 0.012], [0.25, 0.04], [0.45, 0.105], [0.64, 0.21], [0.78, 0.39], [0.90, 0.63], [1.0, 0.85], [1.09, 1.0]],
    // swept blades: the shocks stay weak and merge early, a round purr far below the blade tone instead of a rasp
    fan: { blades: 24, dia: 2.96, grow: 1.0, orders: (k, r) => k >= 24 ? (k % 24 ? -25 : -7 - k / 8) : -15 + 13 * Math.max(Math.exp(-Math.pow(Math.log2(k / 5) / 0.55, 2)), Math.exp(-Math.pow(Math.log2(k / 12) / 0.30, 2)) * 0.75) + r.next() * 5 },
    booster: 84, core: { blades: [28, 38], mix: [1, 0.45] }, turbine: [98, 112, 146], gear: 41,
    starter: { ratio: 5.6, blades: 12, teeth: 29 }, motor: 0.27, motorTau: 5.6, cutout: 0.55, minFuel: 0.18, lightDelay: 3.0,
    spool: 0.0205, accel: 0.088, decel: 0.080, leverCurve: 0.62, fanLag: 0.85, coast: 10, drag: 0.075, egt: [375, 880],
    jet: { speed: 300, peak: [31, 33], hump: [1.05, 1.05], peak2: 66, finePeak: 95, shift: [0.0, 0.0] },
    // the dark hum: slides up, settles a little lower at idle and stays there, only power covers it
    howl: { from: 0.18, to: 0.90, haze: 0.13, pitch: [[0.18, 68], [0.30, 82], [0.45, 95], [0.59, 108], [0.64, 96], [0.90, 118]], over: [1, 0.10, 0.05, 0.02, 0, 0] },
    lv: { fan: 0.066, buzz: 0.074, booster: 0.013, core: 0.0075, shaft: 0.016, inlet: 0.025, starter: 0.0105, growl: 0.043, fine: 0.020, jet: 0.110, turbine: 0.012, light: 0.145, abBang: 0, howl: 0 /* set in step() */ },
  };

  F.planes.a380 = sim => {
    const sr = sim.sr, rng = new Rng(380), wayOut = roarOf(126), E = o => new Emitter(sr, o), tones = n => Array.from({ length: n }, () => new Tone(sr, rng));
    const PLACE = [[-0.5, 25.7], [7, 14.9], [7, -14.9], [-0.5, -25.7]], off = [[0, 0, 1], [-9, 47, 1.013], [7, -38, 0.989], [-4, 21, 1.021]]; // no two engines hum alike
    const eng = PLACE.map((_, i) => new Turbofan(sim, Object.assign({}, GP7200, { rpm1: 2467 + off[i][0], rpm2: 10998 + off[i][1], spool: 0.0205 * (1 + [0, 0.05, -0.03, 0.04][i]), lv: Object.assign({}, GP7200.lv), howl: Object.assign({}, GP7200.howl, { pitch: GP7200.howl.pitch.map(([x, f]) => [x, f * off[i][2]]) }) })));
    const apu = new Apu(sim, { rpm: 27000 / 4, blades: [62, 71], level: 0.105 });
    const inletDir = x => 0.10 + 0.90 * smooth(-0.35, 0.55, x) * (1 - 0.35 * smooth(0.8, 1, x)), nozzleDir = x => 0.55 - 0.35 * x;
    // seat at a left window: engines 1 and 2 in front outside, the right pair behind the whole width of the cabin; the cockpit is far ahead of it all
    const seat = (g, lp, az, spread, lfe, s) => ({ cabin: { g: g * (s > 0 ? 1 : 0.62), lp: lp * (s > 0 ? 1 : 0.72), az, spread, lfe, wet: 0.25 }, cockpit: { g: g * 0.30, lp: lp * 0.7, az: Math.PI + az * 0.25, spread: 0.6, lfe: lfe * 0.5, wet: 0.1 } });
    const em = [], jets = [];
    for (const [x, y] of PLACE) {
      const s = Math.sign(y), far = Math.abs(y) > 20 ? 0.7 : 1, h = far < 1 ? 3.6 : 2.7; // the wings bend upwards
      em.push(E({ name: 'inlet', pos: [x + 1, y, h], size: 3.0, lfe: 0.12, wet: 0.17, dir: inletDir, inside: seat(0.50 * far, 380, (far < 1 ? 1.25 : 0.85) * s, 0.30, 0.10, s) }),
        E({ name: 'nozzle', pos: [x - 5.5, y, h], size: 2.4, lfe: 0.30, wet: 0.17, dir: nozzleDir, inside: seat(0.78 * far, 430, (far < 1 ? 1.6 : 1.35) * s, 0.40, 0.42, s) }));
      jets.push({ pos: [x - 17, y, h], size: 9, lfe: 0.32, wet: 0.26, big: wayOut.big, fine: wayOut.fine, inside: seat(0.74 * far, 300, (far < 1 ? 2.1 : 2.35) * s, 0.7, 0.42, s) });
    }
    const tail = E({ name: 'apu', pos: [-38, 0, 8], size: 1.4, lfe: 0.06, wet: 0.2, dir: x => 0.85 - 0.15 * x, inside: { cabin: { g: 0.12, lp: 600, az: Math.PI, spread: 0.5 } } });
    // most of the air passes round the core and leaves cool and slow: one soft wide rush along the whole wing
    const stream = E({ name: 'cold stream', pos: [-3, 0, 3], size: 46, lfe: 0.16, wet: 0.2, dir: x => 0.9 - 0.1 * x, inside: { cabin: { g: 0.42, lp: 520, az: 1.4, spread: 0.85, lfe: 0.12 }, cockpit: { g: 0.10, lp: 420, az: Math.PI, spread: 0.8 } } });
    const air = E({ name: 'airframe', pos: [0, 0, 6], size: 40, lfe: 0.1, wet: 0.1, dir: () => 1, inside: { cabin: { g: 0.85, lp: 1200, az: 0, spread: 1 }, cockpit: { g: 1.4, lp: 2900, az: 0, spread: 1 } } });
    const cabin = E({ name: 'cabin', outside: false, inside: { cabin: { g: 1, lp: 8000, az: 0, spread: 1, lfe: 0.07, wet: 0.2 }, cockpit: { g: 0.85, lp: 9000, az: 0, spread: 1, lfe: 0.04, wet: 0.1 } } });
    const bell = E({ name: 'bell', outside: false, inside: { cabin: { g: 1, lp: 9000, az: 0, spread: 0.35, wet: 0.7 }, cockpit: { g: 0.5, lp: 5000, az: 0, spread: 0.2, wet: 0.4 } } });
    const under = E({ name: 'under the floor', pos: [-3, 0, 2.2], size: 10, lfe: 0.38, wet: 0.1, dir: () => 1, inside: { cabin: { g: 1, lp: 1000, az: 0, spread: 0.8, lfe: 0.5 }, cockpit: { g: 0.32, lp: 480, az: Math.PI, spread: 0.6, lfe: 0.4 } } });
    em.push(tail, stream, air, cabin, bell, under);

    const packs = new NoiseBank(sr, rng, 80, 9000, 1.3, 1.1), rush = new NoiseBank(sr, rng, 45, 3600, 1.3, 1.1), wind = new NoiseBank(sr, rng, 35, 8000, 1.2, 1.1), roll = new NoiseBank(sr, rng, 25, 1200, 1.2, 1.2), bump = new Burst(sr, rng), thud = new Burst(sr, rng), hum = tones(3), pump = tones(4), flapT = tones(3);
    const master = [false, false, false, false], going = [false, false, false, false], calm = [0, 0, 0, 0];
    let ignition = false, reverse = false, flow = 0, bleed = true, flapWant = 0, flap = 0, flapRun = 0, brake = 0, count = 0, ring = [], hyd = false, hydN = 0, joint = 0, gearBang = 0;
    return {
      emitters: em, jets, firstView: 'front', engines: eng, apu,
      flyby: { from: 950, to: 1400, speed: 80, height: 100, side: 0, slant: 0.12, climb: 0.12, ref: 66 },
      views: {
        front: { trim: -1.5, at: [36, 0, 0], ref: 29, facing: Math.PI },
        beside: { at: [2, 42, 0], ref: 19, facing: -Math.PI / 2 },
        behind: { at: [-95, 46, 0], ref: 66, facing: -0.44 },
        cabin: { inside: true }, cockpit: { inside: true },
        runway: { at: [500, 82, 0], ref: 66, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      trim: -2,
      perf: { accel: 2.35, vr: 78, climb: 11, vmax: 150 },
      thrust: () => eng.reduce((a, e) => a + Math.pow(e.n1, 2.2) * (1 - 1.35 * e.rev), 0) / 4,
      brakes: () => brake,
      control(n, v) {
        const i = +n.slice(-1) - 1, k = n.slice(0, -1);
        if (n === 'throttle') for (const e of eng) e.set = clamp(v, 0, 1);
        else if (n === 'reverse') reverse = !!v && (reverse || eng.every(e => !(e.set > 0.05)));
        else if (n === 'apu') apu.on = !!v;
        else if (n === 'ignition') ignition = !!v;
        else if (n === 'bleed') bleed = !!v;
        else if (n === 'brake') brake = v;
        else if (n === 'flaps') flapWant = clamp(v, 0, 1);
        else if (n === 'hydraulics') hyd = !!v;
        else if (n === 'chime') this.chime(v);
        else if (n === 'warm') { apu.on = ignition = true; apu.n = 1; eng.forEach((e, k) => { master[k] = going[k] = true; calm[k] = 1; e.warm(); }); }
        else if (eng[i]) { if (k === 'fuel') master[i] = !!v; else if (k === 'throttle') eng[i].set = clamp(v, 0, 1); }
      },
      airSource: i => apu.ready || eng.some((e, k) => k !== i && e.running),
      // The computer on the engine does the start. With the selector at "IGN START" the master switch is all it needs: it opens the
      // air valve, waits for 20 % N2, sparks and adds fuel. Too fast from before or no air: it waits. Air gone too early: it gives up.
      fadec(e, i) {
        if (!master[i]) { e.fuel = e.starter = going[i] = false; return; }
        const pressure = this.airSource(i);
        if (!going[i] && ignition && pressure && !e.lit && e.n2 < 0.30) { going[i] = e.starter = true; e.click.hit(0.05, 1100, 2, 0.001, 0.03); }
        if (going[i] && e.starter && !pressure) e.fuel = e.starter = going[i] = false;
        if (going[i] && e.n2 > 0.20) e.fuel = true;
      },
      levers() { eng.forEach((e, i) => { const inner = i === 1 || i === 2; e.revWant = reverse && inner ? 1 : 0; e.lever = reverse && !inner ? 0 : e.set || 0; }); }, // only engines 2 and 3 can reverse, 1 and 4 stay at idle then
      settle() { this.levers(); for (const e of eng) e.settle(); },
      chime(kind) { ring.push({ t: 0, f: 523 }); if (kind > 1) ring.push({ t: -0.6, f: 415 }); },
      step(dt, s) {
        this.levers(); eng.forEach((e, i) => { this.fadec(e, i); e.step(dt, s); calm[i] += clamp((e.running ? 1 : 0) - calm[i], -dt / 5, dt / 5); e.o.lv.howl = mix(0.088, 0.036, calm[i]); }); // it hums loudest while it labours up to idle
        apu.want = 0.2 + 0.4 * eng.filter(e => e.starter).length; apu.step(dt);
        const src = apu.ready || eng.some(e => e.running), busy = eng.some(e => e.starter); // the packs give way while an engine starts
        flow += ((src && bleed && !busy ? 1 : 0) - flow) * dt / (busy ? 0.9 : 3.5); hydN += ((hyd ? 1 : 0) - hydN) * dt * 1.2;
        const d = clamp(flapWant - flap, -dt / 14, dt / 14), run = Math.abs(d) > 1e-7 ? 1 : 0; flap += d; if (flapRun > 0.5 && !run) thud.hit(0.07, 58, 1, 0.005, 0.09, 0.5); flapRun += (run - flapRun) * dt * 3.5;
        // twenty main wheels, two groups of them behind each other: every joint of the concrete thumps twice
        if (s.motion === 'roll' && s.speed > 3) { const j0 = joint; joint += s.speed * dt / 7.5; if (joint > 1) joint -= 1; if (joint < j0 || (j0 < 0.42 && joint >= 0.42)) bump.hit((joint < j0 ? 0.055 : 0.04) * clamp(s.speed / 60, 0.15, 1), joint < j0 ? 41 : 48, 1.1, 0.005, 0.055, 0.6); }
        if (s.gearUp > 0.98 && !gearBang) { gearBang = 1; thud.hit(0.17, 46, 1, 0.007, 0.14, 0.5); } if (s.gearUp < 0.5) gearBang = 0;
      },
      render(len, s) {
        for (let i = 0; i < 4; i++) { jets[i].now = eng[i].now; eng[i].render(len, em[i * 2].buf, em[i * 2 + 1].buf); }
        apu.render(len, tail.buf);
        const v = s.fly ? 0.6 : s.speed / 86, c = cabin.buf, u = under.buf;
        if ((count++ & 7) === 0) {
          const push = Math.sqrt(eng.reduce((a, e) => a + Math.pow(e.n1, 3.2) * (1 + 0.8 * e.rev), 0) / 4), at = 95 + 75 * push; // moving faster it also gets brighter, but never shrill: seen from behind the A380 is the darkest of them all
          rush.shape(f => 0.100 * push * Math.exp(-0.17 * Math.pow(Math.log2(f / at), 2)) / (1 + Math.pow(f / 1100, 1.5)));
          packs.shape(f => (0.0011 + 0.0115 * flow) * Math.exp(-0.17 * Math.pow(Math.log2(f / 340), 2)) / (1 + Math.pow(f / 4200, 2)));
          wind.shape(f => 0.026 * v * v * Math.exp(-0.13 * Math.pow(Math.log2(f / 320), 2)));
          roll.shape(f => (s.motion === 'roll' ? 0.050 * clamp(v, 0, 1.2) : 0) * Math.exp(-0.25 * Math.pow(Math.log2(f / 65), 2)) + s.gearUp * (1 - s.gearUp) * 0.11 * Math.exp(-0.25 * Math.pow(Math.log2(f / 120), 2)));
        }
        rush.add(stream.buf, 1, len); packs.add(c, 1, len); wind.add(air.buf, 1, len); roll.add(u, 1, len); bump.add(u, len); thud.add(u, len);
        hum[0].add(c, 400, 0.0013, 0.04, len); hum[1].add(c, 96, 0.0024 + 0.0018 * flow, 0.1, len); hum[2].add(c, 192, 0.0013 * flow, 0.1, len);
        // two electric pumps for 5,000 psi, not quite equally fast, so they throb against each other
        pump[0].add(u, 388 * hydN + 8, 0.015 * hydN, 0.06, len); pump[1].add(u, 393 * hydN + 8, 0.012 * hydN, 0.06, len); pump[2].add(u, 776 * hydN + 8, 0.005 * hydN, 0.08, len); pump[3].add(u, 129 * hydN + 8, 0.012 * hydN, 0.05, len);
        flapT[0].add(u, 60 + 95 * flapRun, 0.029 * flapRun, 0.12, len); flapT[1].add(u, 150 + 237 * flapRun, 0.018 * flapRun, 0.10, len); flapT[2].add(u, 300 + 475 * flapRun, 0.007 * flapRun, 0.12, len);
        for (const r of ring) for (let j = 0; j < len; j++) { r.t += 1 / sr; if (r.t > 0) { const a = 0.05 * (1 - Math.exp(-r.t * 700)), w = 6.283185 * r.f * r.t; bell.buf[j] += a * (Math.sin(w) * Math.exp(-r.t * 2.4) + 0.22 * Math.sin(2 * w) * Math.exp(-r.t * 5) + 0.12 * Math.sin(4.1 * w) * Math.exp(-r.t * 12)); } }
        if (ring.length && ring[0].t > 3) ring.shift();
      },
      state: () => ({ engines: eng.map((e, i) => Object.assign(e.state(), { master: master[i] })), apu: { n: apu.n * 100, ready: apu.ready, on: apu.on }, ignition, flaps: flap, flapsRun: flapRun, hydraulics: hydN, packs: flow, brake, reverse }),
    };
  };
})(FlightSound);
