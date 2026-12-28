// Boeing 747-400: four General Electric CF6-80C2, never quite in tune with each other, heard from the ground and from the hump.
(F => {
  'use strict';
  const { clamp, smooth, Rng, NoiseBank, Tone, Emitter, Turbofan, Apu, Burst, roarOf } = F;

  // Sources: EASA type certificate E.240 (3,854 rpm = 117.5 % N1, 11,055 rpm = 112.5 % N2, idle not below 6,050 rpm N2, EGT 960 °C);
  // fan 38 blades, 2.36 m, 4 booster, 14 compressor, 2 + 5 turbine stages (Flight International 1987, Aircraft Commerce 48);
  // start order 4, 3, then 2 and 1 together, packs off by hand (quotes from the 747-400 flight crew manual on pilot forums); fuel at 15 % N2.
  // Estimated: blade counts behind the fan, idle N1, starter cut-out, light-up time, speed of the jet.
  // The moan while it starts and the soft hum at idle: measured in films of four starts of this engine (747, 767, MD-11). It sets in with the flame between
  // 120 and 170 Hz, one clear line, climbs to about 260 Hz and fades out just before idle, where a hum around 340 Hz remains.
  const CF6 = {
    rpm1: 3280, rpm2: 9827, idle2: 0.62, max1: 1.10, max2: 1.09,
    map: [[0, 0], [0.12, 0.012], [0.25, 0.042], [0.45, 0.118], [0.62, 0.245], [0.75, 0.42], [0.85, 0.62], [0.93, 0.80], [1.0, 0.94], [1.05, 1.03], [1.09, 1.10]],
    fan: { blades: 38, dia: 2.36, grow: 1.25 },
    booster: 84, core: { blades: [36, 26], mix: [1, 0.7] }, turbine: [104, 118, 138], gear: 47, clatter: 3,
    starter: { ratio: 6.6, blades: 13, teeth: 29 }, motor: 0.245, motorTau: 5.4, cutout: 0.48, minFuel: 0.175, lightDelay: 2.2,
    spool: 0.0225, accel: 0.100, decel: 0.085, leverCurve: 0.66, fanLag: 0.65, coast: 8, drag: 0.080, egt: [425, 885],
    jet: { speed: 365, peak: [50, 54], hump: [0.72, 0.72], peak2: 150, finePeak: 380, shift: [0.06, 0.06] },
    howl: { from: 0.17, to: 0.56, rest: 0.15, haze: 0.13, cold: 0.02, pitch: [[0.18, 124], [0.24, 146], [0.30, 166], [0.36, 186], [0.42, 204], [0.48, 224], [0.53, 250], [0.57, 288], [0.62, 338]], over: [1, 0.13, 0.05, 0.02, 0, 0] },
    lv: { fan: 0.043, buzz: 0.176, booster: 0.013, core: 0.018, shaft: 0.022, inlet: 0.042, starter: 0.022, growl: 0.054, fine: 0.092, jet: 0.092, turbine: 0.042, light: 0.17, abBang: 0, howl: 0.17 },
  };
  // The rough saw of the CF6: many shaft tones close together, none of them leading. Every engine has its own set of blades and so its own grain.
  const SAW = { 1: -10, 2: -6, 3: -4, 4: -2, 5: 2, 6: 0, 7: -2, 8: 2, 9: 0, 11: 2, 13: 3, 16: 0, 17: -4, 19: -1, 22: -3, 24: -2, 27: -6, 30: -6, 33: -8, 38: -8, 41: -12, 46: -14, 57: -18, 76: -22 };
  const saw = k => SAW[k] !== undefined ? SAW[k] : k > 78 ? -26 - k * 0.07 : -17 - k * 0.08;

  F.planes.b747 = sim => {
    const sr = sim.sr, rng = new Rng(747), wayOut = roarOf(131), E = o => new Emitter(sr, o), tones = n => Array.from({ length: n }, () => new Tone(sr, rng));
    const AT = [[1.0, 21.2, 3.2], [9.5, 11.9, 2.6], [9.5, -11.9, 2.6], [1.0, -21.2, 3.2]], TUNE = [0, 7, -5, 3]; // rpm apart: at idle the fans beat about once a second
    const eng = AT.map((_, i) => { const own = new Rng(31 + i * 17), off = Array.from({ length: 160 }, () => own.next() * 5); return new Turbofan(sim, Object.assign({}, CF6, { rpm1: 3280 + TUNE[i], rpm2: 9827 + [0, 22, -35, 13][i], spool: CF6.spool * [1, 1.06, 1.02, 0.96][i], fan: Object.assign({}, CF6.fan, { orders: k => saw(k) + (k % 38 ? off[k] : 0) }) })); });
    for (const e of eng) e.saw = [e.saw[1], ...e.saw.slice(1)]; // the saw sets in as a saw, not as a bare whistle at the blade tone
    for (const e of eng) { e.hunt.set(sr, 7); e.hunt.b *= 0.3; } // the governor wanders slowly and little: the beating slows down, stops and comes back
    const apu = new Apu(sim, { rpm: 33000 / 4, blades: [50, 59], level: 0.085 });
    const inletDir = x => 0.10 + 0.90 * smooth(-0.35, 0.55, x) * (1 - 0.35 * smooth(0.85, 1, x)), nozzleDir = x => 0.55 - 0.38 * x;
    // the hump sits ahead of the inlets: up there you hear the saw more than the jets
    const seat = (g, lp, az, spread, lfe) => ({ cabin: { g, lp, az, spread, lfe, wet: 0.22 }, cockpit: { g: g * 0.34, lp: lp * 0.75, az: Math.sign(az) * 2.6, spread: 0.6, lfe: lfe * 0.6, wet: 0.1 } });
    const em = [], jets = [];
    AT.forEach(([x, y, z], i) => {
      const s = Math.sign(y), far = i % 3 ? 1 : 0.62; // the outer ones are further from the seat
      em.push(E({ name: 'inlet', pos: [x, y, z], size: 2.4, lfe: 0.10, wet: 0.18, dir: inletDir, shade: () => 3800, /* the lining of the inlet swallows the shrill end */ inside: seat(0.84 * far, 620, (i % 3 ? 1.35 : 1.75) * s, 0.42, 0.12) }),
        E({ name: 'nozzle', pos: [x - 6.5, y, z], size: 1.8, lfe: 0.26, wet: 0.18, dir: nozzleDir, inside: seat(0.88 * far, 380, 2.0 * s, 0.50, 0.40) }));
      jets.push({ pos: [x - 17, y, z], size: 8, lfe: 0.30, wet: 0.25, big: wayOut.big, fine: wayOut.fine, inside: seat(0.66 * far, 260, 2.5 * s, 0.70, 0.42) });
    });
    const room = (cabin, cockpit) => ({ cabin, cockpit });
    const tail = E({ name: 'apu', pos: [-37.5, 0, 8], size: 1.3, lfe: 0.05, wet: 0.2, dir: x => 0.85 - 0.15 * x, inside: { cabin: { g: 0.07, lp: 500, az: Math.PI, spread: 0.6 } } });
    const belly = E({ name: 'packs', pos: [6, 0, 1.4], size: 5, lfe: 0.04, wet: 0.2, dir: () => 1 });
    const air = E({ name: 'airframe', pos: [0, 0, 5], size: 30, lfe: 0.12, wet: 0.1, dir: () => 1, inside: room({ g: 1.1, lp: 2000, az: 0, spread: 1 }, { g: 1.5, lp: 3200, az: 0, spread: 1 }) });
    const cabin = E({ name: 'cabin', outside: false, inside: room({ g: 1, lp: 9000, az: 0, spread: 1, lfe: 0.06, wet: 0.2 }, { g: 0.9, lp: 9000, az: 0, spread: 1, lfe: 0.04, wet: 0.1 }) });
    const under = E({ name: 'gear and flaps', pos: [-2, 0, 2], size: 14, lfe: 0.35, wet: 0.12, dir: () => 1, inside: room({ g: 0.7, lp: 800, az: 2.6, spread: 0.8, lfe: 0.5 }, { g: 0.45, lp: 600, az: Math.PI, spread: 0.6, lfe: 0.4 }) });
    em.push(tail, belly, air, cabin, under);

    const hiss = new NoiseBank(sr, rng, 90, 11000, 1.3, 1.1), vent = new NoiseBank(sr, rng, 120, 11000, 1.2, 1.1), wind = new NoiseBank(sr, rng, 40, 9000, 1.3, 1.1), roll = new NoiseBank(sr, rng, 25, 1200, 1.2, 1.2), hum = tones(3), spinner = tones(2), flapT = tones(2), bump = new Burst(sr, rng), thud = new Burst(sr, rng);
    let flow = 0, bleed = false, flapWant = 0, flap = 0, flapRun = 0, brake = 0, count = 0, joint = 0, gearBang = 0;
    const self = {
      emitters: em, jets, firstView: 'front', engines: eng, apu,
      // Landing, low over a beach: gear and flaps out, four fans howling at part power. Full power is what the take-off is for.
      flyby: { from: 820, to: 800, speed: 76, height: 34, side: 0, slant: 0.10, climb: 0, ref: 64 },
      views: {
        front: { trim: -1.5, at: [35, 0, 0], ref: 27, facing: Math.PI },
        beside: { at: [3, 34, 0], ref: 15.5, facing: -Math.PI / 2 },
        behind: { at: [-80, 40, 0], ref: 62, facing: -0.46 },
        cabin: { inside: true }, cockpit: { inside: true },
        runway: { at: [500, 78, 0], ref: 72, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      trim: -4,
      perf: { accel: 2.5, vr: 82, climb: 10, vmax: 150 },
      thrust: () => eng.reduce((a, e) => a + Math.pow(e.n1 / 1.10, 2.2) * (1 - 1.35 * e.rev), 0) / 4,
      brakes: () => brake,
      control(n, v) {
        const i = +n.slice(-1) - 1, k = n.slice(0, -1);
        if (n === 'throttle') for (const e of eng) e.lever = clamp(v, 0, 1);
        else if (n === 'reverse') for (const e of eng) e.revWant = v && (e.lever < 0.06 || e.revWant) ? 1 : 0;
        else if (n === 'apu') apu.on = !!v;
        else if (n === 'bleed') bleed = !!v;
        else if (n === 'brake') brake = v;
        else if (n === 'flaps') flapWant = clamp(v, 0, 1);
        else if (n === 'warm') { apu.on = bleed = true; apu.n = 1; for (const e of eng) e.warm(); }
        else if (eng[i]) {
          if (k === 'starter') eng[i].starter = !!v && self.airSource(i);
          else if (k === 'fuel') eng[i].fuel = !!v; else if (k === 'throttle') eng[i].lever = clamp(v, 0, 1);
        }
      },
      airSource: i => apu.ready || eng.some((e, k) => k !== i && e.running),
      settle() { for (const e of eng) e.settle(); },
      step(dt, s) {
        const busy = eng.filter(e => e.starter).length;
        eng.forEach((e, i) => {
          if (e.starter && !self.airSource(i)) e.starter = false;
          // unlike in the 777 nobody turns the packs off for you: left on, they eat the air of the starters and the cores turn slowly
          e.o.motor = bleed ? 0.168 : busy > 1 ? 0.232 : CF6.motor; e.o.motorTau = bleed ? 8.5 : CF6.motorTau; e.o.minFuel = bleed ? 0.13 : CF6.minFuel;
          const ask = e.lever; if (e.revWant) e.lever = Math.min(ask, 0.6); // the levers reach less far in reverse
          e.step(dt, s); e.lever = ask; if (e.revWant && e.lever > 0.06 && e.rev < 0.02 && e.n1 > 0.5) e.revWant = 0;
        });
        apu.want = busy ? 1 : bleed ? 0.6 : 0.2; apu.step(dt);
        const src = apu.ready || eng.some(e => e.running);
        flow += ((src && bleed ? busy ? 0.55 : 1 : 0) - flow) * dt / (bleed ? 2.4 : 0.9);
        const d = clamp(flapWant - flap, -dt / 11, dt / 11); flap += d; flapRun += ((Math.abs(d) > 1e-7 ? 1 : 0) - flapRun) * dt * 5;
        if (s.motion === 'roll' && s.speed > 3) { joint += s.speed * dt / 7.5; if (joint > 1) { joint -= 1; const g = 0.05 * clamp(s.speed / 60, 0.15, 1); bump.hit(g, 44, 1.2, 0.004, 0.05, 0.6); } }
        if (s.gearUp > 0.98 && !gearBang) { gearBang = 1; thud.hit(0.18, 48, 1, 0.006, 0.13, 0.5); } if (s.gearUp < 0.5) gearBang = 0;
      },
      render(len, s) {
        eng.forEach((e, i) => { jets[i].now = e.now; e.render(len, em[i * 2].buf, em[i * 2 + 1].buf); });
        apu.render(len, tail.buf);
        const pace = s.fly ? s.fly.f.speed : 76, hang = 0.046 * Math.pow(Math.min(pace, 105) / 76, 2.5) * (pace > 105 ? 0.35 : 1); // too fast for wheels and flaps: they are in
      const v = s.fly ? 0.7 : s.speed / 86, c = cabin.buf, bellHz = (f, mid, w) => Math.exp(-w * Math.pow(Math.log2(f / mid), 2));
        if ((count++ & 7) === 0) {
          hiss.shape(f => (0.0011 + 0.014 * flow) * bellHz(f, 460, 0.16) / (1 + Math.pow(f / 5200, 2))); vent.shape(f => 0.012 * flow * bellHz(f, 1500, 0.20));
          wind.shape(f => 0.030 * v * v * bellHz(f, 380, 0.13));
          roll.shape(f => (s.motion === 'roll' ? 0.045 * clamp(v, 0, 1.2) : 0) * bellHz(f, 72, 0.25) + (s.fly ? hang * bellHz(f, 105, 0.18) : 0) + s.gearUp * (1 - s.gearUp) * 0.10 * bellHz(f, 140, 0.25));
        }
        hiss.add(c, 1, len); vent.add(belly.buf, 1, len); wind.add(air.buf, 1, len); roll.add(under.buf, 1, len); bump.add(under.buf, len); thud.add(under.buf, len);
        hum[0].add(c, 400, 0.0016, 0.04, len); hum[1].add(c, 112, 0.0022 + 0.002 * flow, 0.1, len); hum[2].add(c, 224, 0.0014 * flow, 0.1, len);
        spinner[0].add(belly.buf, 3150 * (0.3 + 0.7 * flow), 0.0035 * flow, 0.10, len); spinner[1].add(belly.buf, 3390 * (0.3 + 0.7 * flow), 0.0025 * flow, 0.12, len); // the fans inside the packs
        flapT[0].add(under.buf, 140 + 190 * flapRun, 0.030 * flapRun, 0.10, len); flapT[1].add(under.buf, 380 + 470 * flapRun, 0.016 * flapRun, 0.12, len);
      },
      state: () => ({ engines: eng.map(e => e.state()), apu: { n: apu.n * 100, ready: apu.ready, on: apu.on }, flaps: flap, packs: flow, bleed, brake, reverse: eng.some(e => e.revWant) }),
    };
    return self;
  };
})(FlightSound);
