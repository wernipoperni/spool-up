// Boeing 777-300ER: two General Electric GE90-115B, an APU in the tail, and the cabin around you.
(F => {
  'use strict';
  const { B, clamp, mix, smooth, Rng, Wander, NoiseBank, Tone, Emitter, Turbofan, Apu, Burst, roarOf } = F;

  // Sources: EASA type certificate (speeds), fan 22 blades 3.256 m; compressor and turbine blade counts
  // from NASA's E3, the engine it descends from; shaft tones measured in a 777 cabin (ICAS 2006, 745),
  // here with the muffling of the cabin wall taken out again; roar fitted to the spectrum in the same paper.
  const GE90 = {
    rpm1: 2355, rpm2: 9332, idle2: 0.66, max1: 1.04, max2: 1.10,
    map: [[0, 0], [0.12, 0.010], [0.25, 0.035], [0.45, 0.10], [0.66, 0.22], [0.80, 0.41], [0.90, 0.62], [1.0, 0.86], [1.05, 0.95], [1.10, 1.04]],
    fan: { blades: 22, dia: 3.256, grow: 1.5, orders: { 1: -8, 2: -12, 3: -2, 4: 3, 9: 0, 11: 6, 14: -8, 18: -6, 22: 0, 25: -8, 30: -9, 33: -4, 37: -6, 40: -9, 42: -10, 44: -8, 47: -9, 55: -13, 66: -13 } },
    booster: 100, core: { blades: [28, 38], mix: [1, 0.6] }, turbine: [110, 121, 156], gear: 47,
    starter: { ratio: 7.4, blades: 11, teeth: 31 }, motor: 0.25, motorTau: 5.2, cutout: 0.64, minFuel: 0.20, lightDelay: 2.0,
    spool: 0.0200, accel: 0.098, decel: 0.085, leverCurve: 0.62, fanLag: 0.75, coast: 9, drag: 0.075, egt: [430, 930],
    jet: { speed: 330, peak: [40, 42], hump: [0.80, 0.80], peak2: 97, finePeak: 185, shift: [0.02, 0.02] },
    // the famous moan at start, measured in films of three real starts: it sets in with the flame at 110 Hz, one clear line 20 to 30 dB above everything else, climbs
    // for about 25 seconds to 225 or 235 Hz and makes the whole engine 8 to 11 dB louder; at idle a trace of it stays
    howl: { from: 0.19, to: 0.66, rest: 0.11, haze: 0.13, cold: 0.02, pitch: [[0.20, 108], [0.25, 114], [0.33, 129], [0.42, 147], [0.50, 161], [0.57, 174], [0.62, 192], [0.66, 224]], over: [1, 0.17, 0.06, 0.02, 0.008, 0] },
    lv: { fan: 0.16, buzz: 0.16, booster: 0.030, core: 0.020, shaft: 0.012, inlet: 0.075, starter: 0.016, growl: 0.050, fine: 0.095, jet: 0.120, turbine: 0.026, light: 0.09, abBang: 0, howl: 0.23 },
  };

  F.planes.b777 = sim => {
    const sr = sim.sr, rng = new Rng(77), wayOut = roarOf(128), E = o => new Emitter(sr, o);
    const eng = [new Turbofan(sim, GE90), new Turbofan(sim, Object.assign({}, GE90, { rpm1: 2349, rpm2: 9318, spool: 0.0229 }))], apu = new Apu(sim, { rpm: 38400 / 4, blades: [52, 60], level: 0.09 });
    const inletDir = x => 0.10 + 0.90 * smooth(-0.35, 0.55, x) * (1 - 0.4 * smooth(0.8, 1, x)), nozzleDir = x => 0.55 - 0.35 * x;
    // seat over the wing: engines left and right in front, their jets behind, everything through the cabin wall
    const seat = (g, lp, az, spread, lfe) => ({ cabin: { g, lp, az, spread, lfe, wet: 0.25 }, cockpit: { g: g * 0.28, lp: lp * 0.7, az: Math.PI + az * 0.25, spread: 0.6, lfe: lfe * 0.5, wet: 0.1 } });
    const em = [], jets = [];
    for (const s of [1, -1]) {
      em.push(E({ name: 'inlet', pos: [5.5, 9.6 * s, 2.9], size: 3.2, lfe: 0.10, wet: 0.16, dir: inletDir, inside: seat(0.50, 420, 1.15 * s, 0.30, 0.10) }),
        E({ name: 'nozzle', pos: [-1.5, 9.6 * s, 2.9], size: 2.4, lfe: 0.28, wet: 0.16, dir: nozzleDir, inside: seat(0.75, 480, 1.75 * s, 0.40, 0.40) }));
      jets.push({ pos: [-14, 9.6 * s, 2.9], size: 8, lfe: 0.30, wet: 0.24, big: wayOut.big, fine: wayOut.fine, inside: seat(0.55, 330, 2.35 * s, 0.65, 0.40) });
    }
    const tail = E({ name: 'apu', pos: [-43, 0, 6.2], size: 1.2, lfe: 0.05, wet: 0.2, dir: x => 0.85 - 0.15 * x, inside: { cabin: { g: 0.16, lp: 700, az: Math.PI, spread: 0.5 } } });
    const air = E({ name: 'airframe', pos: [0, 0, 5], size: 30, lfe: 0.1, wet: 0.1, dir: () => 1, inside: { cabin: { g: 1, lp: 1500, az: 0, spread: 1 }, cockpit: { g: 1.5, lp: 3200, az: 0, spread: 1 } } });
    const cabin = E({ name: 'cabin', outside: false, inside: { cabin: { g: 1, lp: 9000, az: 0, spread: 1, lfe: 0.06, wet: 0.2 }, cockpit: { g: 0.9, lp: 9000, az: 0, spread: 1, lfe: 0.04, wet: 0.1 } } });
    const bell = E({ name: 'bell', outside: false, inside: { cabin: { g: 1, lp: 9000, az: 0, spread: 0.35, wet: 0.7 }, cockpit: { g: 0.5, lp: 5000, az: 0, spread: 0.2, wet: 0.4 } } });
    const under = E({ name: 'gear and flaps', pos: [-2, 0, 2], size: 8, lfe: 0.35, wet: 0.1, dir: () => 1, inside: { cabin: { g: 1, lp: 1100, az: 0, spread: 0.8, lfe: 0.5 }, cockpit: { g: 0.35, lp: 500, az: Math.PI, spread: 0.6, lfe: 0.4 } } });
    em.push(tail, air, cabin, bell, under);

    const packs = new NoiseBank(sr, rng, 90, 11000, 1.3, 1.1), wind = new NoiseBank(sr, rng, 40, 9000, 1.3, 1.1), hum = [new Tone(sr, rng), new Tone(sr, rng), new Tone(sr, rng)], pump = [new Tone(sr, rng), new Tone(sr, rng), new Tone(sr, rng)], flapT = [new Tone(sr, rng), new Tone(sr, rng)], roll = new NoiseBank(sr, rng, 25, 1200, 1.2, 1.2), bump = new Burst(sr, rng), thud = new Burst(sr, rng);
    let flow = 0, bleed = true, flapWant = 0, flap = 0, flapRun = 0, brake = 0, count = 0, dc = 0, ring = [], hyd = false, hydN = 0, joint = 0, gearBang = 0;
    const self = {
      emitters: em, jets, firstView: 'front', engines: eng, apu,
      flyby: { from: 900, to: 1300, speed: 86, height: 95, side: 0, slant: 0.10, climb: 0.14, ref: 60 },
      views: {
        front: { trim: -4, at: [30, 0, 0], ref: 24, facing: Math.PI },
        beside: { at: [6, 24, 0], ref: 15, facing: -Math.PI / 2 },
        behind: { at: [-85, 38, 0], ref: 60, facing: -0.42 },
        cabin: { inside: true }, cockpit: { inside: true },
        runway: { at: [480, 70, 0], ref: 60, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      trim: -3,
      perf: { accel: 2.7, vr: 82, climb: 13, vmax: 150 },
      thrust: () => (Math.pow(eng[0].n1 / 1.04, 2.2) * (1 - 1.35 * eng[0].rev) + Math.pow(eng[1].n1 / 1.04, 2.2) * (1 - 1.35 * eng[1].rev)) / 2,
      brakes: () => brake,
      control(n, v) {
        const i = +n.slice(-1) - 1, k = n.slice(0, -1);
        if (n === 'throttle') for (const e of eng) e.lever = clamp(v, 0, 1);
        else if (n === 'reverse') for (const e of eng) e.revWant = v && (e.lever < 0.06 || e.revWant) ? 1 : 0;
        else if (n === 'apu') { apu.on = !!v; }
        else if (n === 'bleed') bleed = !!v;
        else if (n === 'brake') brake = v;
        else if (n === 'flaps') { flapWant = clamp(v, 0, 1); }
        else if (n === 'hydraulics') { hyd = !!v; }
        else if (n === 'chime') this.chime(v);
        else if (n === 'warm') { apu.on = true; apu.n = 1; for (const e of eng) e.warm(); }
        else if (eng[i]) {
          if (k === 'starter') { const free = this.airSource(i); eng[i].starter = !!v && free; if (!v && !eng[i].starter) eng[i].cut = false; }
          else if (k === 'fuel') eng[i].fuel = !!v; else if (k === 'throttle') eng[i].lever = clamp(v, 0, 1);
        }
      },
      // starting air comes from the APU or from an engine that already runs
      airSource: i => apu.ready || eng.some((e, k) => k !== i && e.running),
      settle() { for (const e of eng) e.settle(); },
      chime(kind) { ring.push({ t: 0, f: 585 }); if (kind > 1) ring.push({ t: -0.55, f: 495 }); },
      step(dt, s) {
        GE90.lv.howl = s.view === 'cabin' || s.view === 'cockpit' ? 0.14 : 0.23; eng.forEach((e, i) => { if (e.starter && !this.airSource(i)) e.starter = false; e.step(dt, s); }); // through the wall the start must not be louder than the take-off
        apu.want = eng.some(e => e.starter) ? 1 : 0.25; apu.step(dt);
        for (const e of eng) if (e.revWant && e.lever > 0.06 && e.rev < 0.02 && e.n1 > 0.5) e.revWant = 0;
        const src = apu.ready || eng.some(e => e.running), busy = eng.some(e => e.starter); // the packs give way while an engine starts
        flow += ((src && bleed && !busy ? 1 : 0) - flow) * dt / (busy ? 0.9 : 3.5); hydN += ((hyd ? 1 : 0) - hydN) * dt * 1.6;
        const d = clamp(flapWant - flap, -dt / 9, dt / 9); flap += d; flapRun += ((Math.abs(d) > 1e-7 ? 1 : 0) - flapRun) * dt * 5;
        if (s.motion === 'roll' && s.speed > 3) { joint += s.speed * dt / 7.5; if (joint > 1) { joint -= 1; bump.hit(0.05 * clamp(s.speed / 60, 0.15, 1), 46, 1.2, 0.004, 0.05, 0.6); } }
        if (s.gearUp > 0.98 && !gearBang) { gearBang = 1; thud.hit(0.16, 52, 1, 0.006, 0.12, 0.5); } if (s.gearUp < 0.5) gearBang = 0;
      },
      render(len, s) {
        for (let i = 0; i < 2; i++) { jets[i].now = eng[i].now; eng[i].render(len, em[i * 2].buf, em[i * 2 + 1].buf); }
        apu.render(len, tail.buf);
        const v = (s.fly ? 0.6 : s.speed / 86), slow = (count++ & 7) === 0, c = cabin.buf;
        if (slow) { packs.shape(f => (0.0012 + 0.015 * flow) * Math.exp(-0.16 * Math.pow(Math.log2(f / 420), 2)) / (1 + Math.pow(f / 5200, 2))); wind.shape(f => 0.030 * v * v * Math.exp(-0.13 * Math.pow(Math.log2(f / 380), 2))); roll.shape(f => (s.motion === 'roll' ? 0.045 * clamp(v, 0, 1.2) : 0) * Math.exp(-0.25 * Math.pow(Math.log2(f / 75), 2)) + s.gearUp * (1 - s.gearUp) * 0.10 * Math.exp(-0.25 * Math.pow(Math.log2(f / 140), 2))); }
        packs.add(c, 1, len); wind.add(air.buf, 1, len); roll.add(under.buf, 1, len); bump.add(under.buf, len); thud.add(under.buf, len);
        hum[0].add(c, 400, 0.0016, 0.04, len); hum[1].add(c, 118, 0.0022 + 0.002 * flow, 0.1, len); hum[2].add(c, 236, 0.0014 * flow, 0.1, len);
        pump[0].add(under.buf, 647 * hydN + 8, 0.012 * hydN, 0.08, len); pump[1].add(under.buf, 1294 * hydN + 8, 0.006 * hydN, 0.1, len); pump[2].add(under.buf, 533 * hydN + 8, 0.004 * hydN, 0.05, len);
        flapT[0].add(under.buf, 160 + 210 * flapRun, 0.030 * flapRun, 0.10, len); flapT[1].add(under.buf, 420 + 530 * flapRun, 0.016 * flapRun, 0.12, len);
        for (const r of ring) for (let j = 0; j < len; j++) { r.t += 1 / sr; if (r.t > 0) { const a = 0.05 * (1 - Math.exp(-r.t * 900)), w = 6.283185 * r.f * r.t; bell.buf[j] += a * (Math.sin(w) * Math.exp(-r.t * 2.1) + 0.35 * Math.sin(2.76 * w) * Math.exp(-r.t * 6) + 0.18 * Math.sin(5.4 * w) * Math.exp(-r.t * 14)); } }
        if (ring.length && ring[0].t > 3) ring.shift();
      },
      state: () => ({ engines: eng.map(e => e.state()), apu: { n: apu.n * 100, ready: apu.ready, on: apu.on }, flaps: flap, hydraulics: hydN, packs: flow, brake, reverse: eng.some(e => e.revWant) }),
    };
    return self;
  };
})(FlightSound);
