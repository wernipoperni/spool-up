// Mikoyan-Gurevich MiG-21bis: one Tumansky R-25-300, a pure turbojet with afterburner and an emergency afterburner on top, breathing through the nose.
(F => {
  'use strict';
  const { clamp, smooth, mix, Rng, Wander, OnePole, Line, NoiseBank, Tone, Emitter, Turbofan, Burst, roarOf, drowned } = F;

  // Sources: 3 low and 5 high pressure stages, 10 flame tubes, one turbine stage each, two-stage afterburner, 40.3 kN dry, 69.6 kN lit, 97.1 kN in the
  // emergency mode, compressor at 106 % and a second fuel pump there, 4.6 m long: Wikipedia (Tumansky R-25). From general knowledge of the R-11/R-13
  // family, not looked up: 11,150 and 11,400 rpm, idle near 50 % N2, starter-generator that climbs in steps from 24 to 48 volts, two igniter flames ahead
  // of the main ring, cone moving from Mach 1.5 on, three minutes of emergency power. Exhaust 600 and 1,020 m/s worked out from thrust and about 68 kg of
  // air a second. Rotor blades seen from outside: 21, the R-13 had 24 (mig-21.de). Estimated, nothing published: the other blade counts, 0.77 m compressor face, light-up at 12 %, starter out at 34 %, its pitch, the three steps of the cone.
  const R25 = {
    rpm1: 11150, rpm2: 11400, idle2: 0.50, max1: 1.0, max2: 1.0,
    map: [[0, 0], [0.12, 0.03], [0.25, 0.10], [0.40, 0.23], [0.50, 0.34], [0.62, 0.48], [0.75, 0.67], [0.87, 0.85], [1.0, 1.0], [1.03, 1.06]],
    // a straight duct without guide vanes: the shocks of the first stage come out almost as they are, a dry rasp on the low shaft tones
    fan: { blades: 21, dia: 0.77, blades2: 31, grow: 0.95, orders: (k, r) => k >= 21 ? (k % 21 ? -18 : -5) : -12 + 11 * Math.max(Math.exp(-Math.pow(Math.log2(k / 3.2) / 0.5, 2)) * 0.8, Math.exp(-Math.pow(Math.log2(k / 7.5) / 0.4, 2)), Math.exp(-Math.pow(Math.log2(k / 14) / 0.3, 2)) * 0.9) + r.next() * 6 },
    booster: 0, core: { blades: [41, 53], mix: [1, 0.6] }, turbine: [58, 71], gear: 23, clatter: 3,
    starter: { ratio: 3, blades: 7, teeth: 19 }, motor: 0.06, motorTau: 5.0, cutout: 0.34, minFuel: 0.12, lightDelay: 1.0,
    spool: 0.034, accel: 0.120, decel: 0.135, leverCurve: 0.75, fanLag: 0.30, coast: 5, drag: 0.115, egt: [390, 680],
    jet: { speed: 600, peak: [165, 136, 98], hump: [0.58, 0.85], peak2: 520, finePeak: 1950, shift: [0.26, 0.60] },
    ab: { speed: 1110, gain: 8.2, delay: 0.35 },
    howl: { from: 0.13, to: 0.46, pitch: [[0.13, 74], [0.28, 92], [0.46, 124]], over: [1, 0.55, 0.6, 0.3, 0.3, 0.15] },
    lv: { fan: 0.041, buzz: 0.062, booster: 0, core: 0.022, shaft: 0.008, inlet: 0.086, starter: 0, growl: 0.058, fine: 0.102, jet: 0.126, turbine: 0.010, light: 0.095, abBang: 0.36, howl: 0.018 },
  };
  const FULL = 0.78, LIMIT = 180; // the normal afterburner fills this share of the scale, the rest belongs to the emergency mode and its 180 seconds
  const VOLTS = [[0, 0.06], [1.6, 0.17], [6.0, 0.30]]; // seconds after the button, and how fast the starter could turn the core then

  F.planes.mig21 = sim => {
    const sr = sim.sr, rng = new Rng(21), wayOut = roarOf(132, 15, R25), E = o => new Emitter(sr, o), T = () => new Tone(sr, rng), N = (lo, hi, oct = 1.1, q = 1.2) => new NoiseBank(sr, rng, lo, hi, oct, q), hit = () => new Burst(sr, rng), hill = (f, mid, w) => Math.exp(-w * Math.pow(Math.log2(f / mid), 2));
    const R = Object.assign({}, R25), e = new Turbofan(sim, R);
    const puff = e.valve.hit; e.valve.hit = (level, hz, ...o) => { if (hz < 1000) puff.call(e.valve, level, hz, ...o); }; // an electric starter has no hissing air valve
    const pit = (g, lp, az, spread, lfe) => ({ cockpit: { g, lp, az, spread, lfe, wet: 0.12 } });
    // the air flows around the cockpit on both sides, so the pilot sits inside the howl
    const inlet = E({ name: 'inlets', pos: [6.7, 0, 1.6], size: 1.2, lfe: 0.06, wet: 0.16, dir: drowned(x => 0.09 + 0.91 * smooth(-0.35, 0.6, x), e, 14, 1), shade: () => 7200, inside: pit(0.60, 1900, 0, 1, 0.06) });
    const nozzle = E({ name: 'nozzle', pos: [-6.9, 0, 1.6], size: 1.2, lfe: 0.20, wet: 0.18, dir: x => 0.55 - 0.45 * x, inside: pit(0.36, 460, Math.PI, 0.6, 0.3) });
    const belly = E({ name: 'starter', pos: [-2.2, 0, 1.1], size: 1.0, lfe: 0.04, wet: 0.18, dir: () => 1, inside: pit(0.42, 1300, Math.PI, 0.4, 0.05) });
    const tail = E({ name: 'brake chute', pos: [-7.6, 0, 2.3], size: 2, lfe: 0.20, wet: 0.2, dir: () => 1, inside: pit(0.8, 1100, Math.PI, 0.7, 0.3) });
    const gear = E({ name: 'wheels', pos: [-0.6, 0, 0.4], size: 4, lfe: 0.32, wet: 0.14, dir: () => 1, inside: pit(0.8, 900, Math.PI, 0.7, 0.35) });
    const air = E({ name: 'airframe', pos: [0, 0, 2], size: 8, lfe: 0.15, wet: 0.1, dir: () => 1, inside: pit(1.3, 3200, 0, 1, 0.15) });
    const pod = E({ name: 'cockpit', outside: false, inside: pit(1, 9000, 0, 0.9, 0.04) });
    const back = new Float64Array(8), jets = [{ pos: [-11, 0, 1.7], size: 5, lfe: 0.62, wet: 0.26, big: wayOut.big, fine: wayOut.fine, split: wayOut.split, now: back, inside: pit(0.42, 270, Math.PI, 0.8, 0.45) }];

    const duct = N(90, 3600, 4, 5), breath = N(500, 7000, 1.6, 2), rasp = N(500, 9000, 1.3), dry = N(300, 12000, 1.2), cool = N(120, 11000), wind = N(30, 9000), roll = N(25, 1200, 1.2), grind = N(110, 5000, 1.6, 1.8), pilotFire = N(90, 2400, 1.4), silk = N(60, 5000, 1.2), skid = N(500, 5000, 2, 3), oil = N(300, 7000, 1.5, 1.6);
    const hum = [T(), T()], pump = [T(), T()], crank = [T(), T(), T(), T()], shaft = [T(), T(), T()], skirt = [T(), T()], sing = [T(), T(), T()], ram = [T(), T()], pipe = [T(), T()];
    const tear = new Wander(rng, sr, 0.016), tear2 = new Wander(rng, sr, 0.07), swell = new Wander(rng, sr, 0.9), grit = new Wander(rng, sr, 0.03), sway = new Wander(rng, sr, 0.35), flap = new Wander(rng, sr, 0.05);
    const relay = hit(), step2 = hit(), thump = hit(), thump2 = hit(), crack = hit(), spit = [hit(), hit()], knock = hit(), pop = hit(), pop2 = hit(), land = hit(), joint = hit();
    // The air in the duct is never still. It shakes every tone on the way out: the delay trembles by 0.09 ms, the strength by 0.4.
    const loose = new Rng(73), shaky = (hz, rms) => { const a = new OnePole().set(sr, hz), b = new OnePole().set(sr, hz), g = rms / (0.577 * Math.sqrt(a.a / 4)); return () => b.run(a.run(loose.next() * g)); };
    const raw = new Float32Array(128), way = new Line(10), late = shaky(70, 0.00009 * sr), strong = shaky(75, 0.4);
    let power = 0, live = 0, pumps = 0, press = 0, fuel = 0, start = 0, since = 0, turn = 0, pilot = 0, tick = 0, set = 0, reheat = 0, boost = 0, extra = 0, used = 0, second = 0, brake = 0, burn = 0, count = 0;
    let cone = 0, coneWant = 0, hold = 0, oily = 0, chute = 0, out = 0, flown = false, was = '', squeal = 0, road = 0;

    // the lever fills the normal afterburner without steps, only the switch opens the rest
    const fill = want => want <= 0.02 ? 0 : boost && want > 0.9 ? 1 : 0.30 + (FULL - 0.30) * clamp(want, 0, 1);

    return {
      emitters: [inlet, nozzle, belly, tail, gear, air, pod], jets, firstView: 'beside', engines: [e],
      flyby: { from: 1350, to: 1900, speed: 278, height: 35, side: 0, slant: 0.26, climb: 0.13, ref: 66 },
      views: {
        beside: { trim: 1, lift: 3, at: [-7, 13, 0], ref: 15, facing: -Math.PI / 2 },
        front: { trim: -3, lift: 8.5, at: [20, 3.6, 0], ref: 16, facing: Math.PI },
        behind: { at: [-40, 16, 0], ref: 28, facing: -0.44 },
        cockpit: { inside: true },
        runway: { at: [330, 45, 0], ref: 48, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 9.2, vr: 88, climb: 42, vmax: 350, pays: true },
      // climbing costs speed and sinking gives it back; the chute pulls with the square of the speed
      thrust: () => Math.pow(e.n1, 2) * (0.48 + 0.44 * e.ab) - (sim.motion === 'air' ? 9.81 / 9.2 * sim.rise / Math.max(30, sim.speed) : 0) - (out === 1 ? 0.55 * Math.pow(sim.speed / 75, 2) : 0),
      brakes: () => Math.max(brake, out ? 0.3 : 0), // once it is out the pilot leans on the wheels a little, or idle thrust would roll it on forever
      control(n, v) {
        if (n === 'throttle' || n === 'throttle1') set = clamp(v, 0, 1);
        else if (n === 'reheat' || n === 'reheat1') reheat = v;
        else if (n === 'boost') { if (!!v !== !!boost) relay.hit(0.03, 1100, 1.6, 0.001, 0.02, 0.7); boost = v ? 1 : 0; used = 0; }
        else if (n === 'apu') { if (!!v !== !!power) relay.hit(0.045, v ? 520 : 410, 1.6, 0.001, 0.035, 0.7); power = v ? 1 : 0; }
        else if (n === 'pump') { if (!!v !== !!pumps) relay.hit(0.03, 900, 1.6, 0.001, 0.02, 0.7); pumps = v ? 1 : 0; }
        else if (n === 'fuel' || n === 'fuel1') fuel = v ? 1 : 0;
        else if (n === 'starter' || n === 'starter1') { const go = v && live > 0.95 && e.n2 < R.cutout; if (go && !start) { since = 0; step2.hit(0.10, 260, 1.4, 0.001, 0.04, 0.6); } start = go ? 1 : 0; }
        else if (n === 'cone') coneWant = v ? 1 : 0;
        else if (n === 'chute') { chute = v ? 1 : 0; if (!v && out !== 1) out = 0; }
        else if (n === 'brake') brake = v;
        else if (n === 'warm') { power = live = pumps = press = fuel = 1; start = pilot = 0; e.warm(); burn = 1; }
      },
      settle(flying) { extra = boost && (flying || reheat > 0.9) ? 1 : 0; R.max2 = 1 + 0.03 * extra; e.lever = flying ? 1 : set; e.abWant = fill(flying ? 1 : reheat); e.settle(); second = e.ab > 0.5 ? 1 : 0; },
      step(dt, s) {
        const f = s.fly && e.running;
        live = clamp(live + (power ? dt / 1.8 : -dt / 1.5), 0, 1); press = clamp(press + (pumps ? dt / 0.9 : -dt / 3), 0, 1); // the pipes hold fuel for three more seconds
        // The starter gets its voltage in steps, or it would tear at the shaft: each step a clack, and the grinding climbs again.
        if (start) {
          const k = VOLTS.filter(q => since >= q[0]).length; since += dt; const m = VOLTS.filter(q => since >= q[0]).length; R.motor = VOLTS[m - 1][1];
          if (m > k) step2.hit(0.075, 210 + 60 * m, 1.4, 0.001, 0.045, 0.6); if (!power || since > 45) start = 0;
        }
        e.starter = !!start; const pulled = e.starter;
        // two little igniter flames burn first and later set fire to the ring of ten tubes
        if (start && press > 0.5 && !e.lit && e.n2 > 0.035) { tick -= dt; if (tick <= 0) { tick = 0.085 + 0.02 * Math.abs(rng.next()); e.spark.hit(0.016, 2300, 1.3, 0.0004, 0.006); } if (!pilot && e.n2 > 0.065) { pilot = 1; spit[0].hit(0.050, 150, 0.8, 0.012, 0.10, 0.75); } }
        if (pilot && pilot < 2 && e.n2 > 0.072) { pilot = 2; spit[1].hit(0.040, 185, 0.8, 0.012, 0.10, 0.75); }
        if (e.lit && e.heat > 0.7 || !press || (!start && !e.lit)) pilot = 0;
        e.fuel = !!fuel && press > 0; if (!e.lit && !pilot) e.wait = Math.min(e.wait, 0.4); // nothing burns without them
        const hot = e.running && e.abLit && boost && (f || reheat > 0.9);
        if (hot) { if ((used += dt) > LIMIT) { boost = 0; step2.hit(0.05, 300, 1.4, 0.001, 0.04, 0.6); } }
        if (hot && !extra && e.ab > FULL - 0.02) { extra = 0.001; thump.hit(0.19, 40, 0.8, 0.018, 0.26, 0.35); thump2.hit(0.14, 175, 0.5, 0.012, 0.38); crack.hit(0.09, 1500, 0.5, 0.004, 0.16); }
        extra = clamp(extra + (hot && extra ? dt / 0.7 : -dt / 0.4), 0, 1); R.max2 = 1 + 0.03 * extra;
        e.lever = f ? 1 : set; const want = fill(f ? 1 : reheat); e.abWant = want > FULL && !extra ? FULL : want; e.step(dt, s);
        if (e.ab > 0.52 && !second) { second = 1; thump.hit(0.22, 48, 0.8, 0.02, 0.18, 0.4); } if (e.ab < 0.4) second = 0; // its second ring
        if (pulled && !e.starter) { start = 0; step2.hit(0.060, 330, 1.4, 0.001, 0.035, 0.6); }
        turn += ((start ? 1 : 0) - turn) * dt * (start ? 6 : 3.5);
        if (e.lit && !burn) { burn = 1; thump.hit(0.25, 50, 0.9, 0.05, 0.24, 0.5); thump2.hit(0.075, 112, 0.7, 0.07, 0.36); } if (!e.lit) burn = 0;
        // the cone: a push of oil, a stop, the next push
        if (hold > 0) hold -= dt; else if (live > 0.5 && Math.abs(coneWant - cone) > 0.001) {
          const d = coneWant > cone ? 1 : -1, k = cone * 3, stop = d > 0 ? Math.floor(k + 1.0001) / 3 : Math.ceil(k - 1.0001) / 3; cone += d * dt / 1.6; oily = Math.min(1, oily + dt * 14);
          if ((cone - stop) * d >= 0) { cone = clamp(stop, 0, 1); hold = 0.42; knock.hit(0.15, 128, 1.2, 0.002, 0.05, 0.5); }
        }
        if (hold > 0 || Math.abs(coneWant - cone) <= 0.001) oily = Math.max(0, oily - dt * 9);
        // the chute stays packed until the wheels are back on the runway, and is thrown off once it hangs limp
        if (s.motion === 'air') flown = true; if (s.motion === 'stand') { flown = false; out = 0; }
        if (chute && !out && flown && s.motion === 'roll' && s.speed > 14) { out = 1; pop.hit(0.42, 640, 0.6, 0.002, 0.07, 0.9); pop2.hit(0.40, 62, 0.9, 0.006, 0.15, 0.4); }
        if (out === 1 && s.speed < 4) { out = 2; knock.hit(0.05, 300, 1.2, 0.002, 0.04, 0.7); }
        if (was === 'air' && s.motion === 'roll') { land.hit(0.36, 48, 1, 0.006, 0.14, 0.5); squeal = 1; } was = s.motion; squeal = Math.max(0, squeal - dt / 0.5);
        if (s.motion === 'roll' && s.speed > 4) { road += s.speed * dt / 11; if (road > 1) { road -= 1; joint.hit(0.05 * clamp(s.speed / 60, 0.2, 1), 52, 1.1, 0.004, 0.05, 0.6); } }
      },
      render(len, s) {
        const x = e.n1, f1 = x * R.rpm1 / 60, f2 = e.n2 * R.rpm2 / 60, I = inlet.buf, O = nozzle.buf, G = belly.buf, idle = e.heat * (1 - smooth(0.45, 0.85, x)); raw.fill(0); e.render(len, raw, O);
        way.push(raw, len); for (let j = 0; j < len; j++) I[j] += way.read(j, 64 + clamp(late(), -60, 60)) * (1 + clamp(strong(), -0.9, 1.5));
        // No bypass air wraps this jet. It meets the still air naked and rips it in short, hard jerks that all speakers share.
        const v = e.now, lit = smooth(0, 0.5, e.ab), a = tear.step(), b = tear2.step(), w = swell.step(), loud = smooth(0.35, 0.95, x), jerk = (0.05 + 0.11 * loud + 0.03 * lit) * a + (0.05 + 0.08 * loud) * b + 0.05 * w, cap = 0.20 - 0.10 * extra, rip = Math.exp(jerk > 0 ? cap * Math.tanh(jerk / cap) : jerk); // no jerk goes beyond 22 %, the limiter would only flatten it
        for (let k = 0; k < 8; k++) back[k] = v[k];
        // the emergency mode comes as more jet through e.ab already, 1.5 dB louder in all; without these factors its shocks run into the limiter
        back[0] = v[0] * rip * (1 - 0.15 * extra); back[1] = v[1] * rip * rip * (1 - 0.35 * extra); back[5] = v[5] * (1 + 0.20 * a * loud); back[6] = v[6] + 0.05 * lit;
        thump.add(O, len); thump2.add(O, len); crack.add(O, len); spit[0].add(O, len); spit[1].add(O, len);
        const g = 0.020 * Math.pow(x, 2.4) * e.heat * (1 + 0.5 * e.ab); shaft[0].add(O, f1, g * 0.6, 0.6, len); shaft[1].add(O, f1 * 2, g * 0.6, 0.7, len); shaft[2].add(O, f2 + f1, g * 0.5, 0.75, len);
        const q = 0.017 * Math.pow(x, 0.8) * idle; skirt[0].add(I, f1 * 21, q, 0.97, len); skirt[1].add(I, f1 * 31, q * 0.7, 0.97, len);
        // The intake in the nose: a pipe as long as the fuselage that howls with the air rushing into it. The cone narrows the mouth and lifts the note.
        const y = sway.step(), h0 = (150 + 235 * Math.pow(x, 0.8)) * (1 + 0.012 * y) * (1 + 0.13 * cone), hw = 0.0135 * smooth(0.10, 0.32, x) * (1 - 0.35 * smooth(0.6, 1, x)) * (0.5 + 0.5 * e.heat) * Math.exp(0.16 * y) * (1 + 0.35 * cone);
        sing[0].add(I, h0, hw * 0.62, 0.62, len); sing[1].add(I, h0 * 2.03, hw * 0.50, 0.68, len); sing[2].add(I, h0 * 3.11, hw * 0.28, 0.75, len);
        // the starter: a rough grind with a thin whine above it, gone as soon as the button lets go
        const r = clamp(e.n2 / R.cutout, 0, 1.2), m = 0.75 * turn * live * (0.75 + 0.25 * r) * (1 + 0.28 * clamp(grit.step(), -2, 2)), h = 46 + 300 * r;
        crank[0].add(G, h, 0.0030 * m, 0.80, len); crank[1].add(G, h * 2.9, 0.0024 * m, 0.80, len); crank[2].add(G, h * 7.3, 0.0014 * m, 0.72, len); crank[3].add(G, 380 + 1900 * r, 0.0012 * m, 0.55, len);
        ram[0].add(I, 410 + 60 * cone, 0.021 * oily, 0.55, len); ram[1].add(I, 1230 + 180 * cone, 0.013 * oily, 0.65, len); knock.add(I, len);
        relay.add(G, len); step2.add(G, len); pop.add(tail.buf, len); pop2.add(tail.buf, len); land.add(gear.buf, len); joint.add(gear.buf, len);
        const speed = s.fly ? s.fly.f.speed : s.speed, flow = s.fly ? speed / 116 : speed / 85, ear = 0.35 + 0.65 * live, run = e.running ? 1 : 0;
        if ((count++ & 7) === 0) {
          const t = f1 * 21, c = f2 * 41, V = v[1] * (0.4 + 0.6 * loud);
          duct.shape(f => hw * 1.5 * (hill(f, h0, 14) + 0.85 * hill(f, h0 * 2.03, 14) + 0.55 * hill(f, h0 * 3.11, 14)) + 0.05 * hw * hill(f, 900, 0.2));
          breath.shape(f => 0.032 * idle * Math.pow(x, 0.7) * (hill(f, t, 5) + 0.7 * hill(f, t * 1.29, 6) + 0.6 * hill(f, c, 5)));
          rasp.shape(f => 0.19 * V * hill(f, 1900 - 500 * lit, 0.30)); // the dry tearing on top of the roar
          dry.shape(f => 0.042 * idle * Math.pow(x, 0.6) * hill(f, 2700, 0.16)); // at idle nothing but thin hot gas: a hiss
          grind.shape(f => 0.0024 * turn * live * (hill(f, 260 + 330 * r, 0.9) + 0.75 * hill(f, 1500 + 900 * r, 0.8)));
          pilotFire.shape(f => (pilot ? 0.0045 * pilot : 0) * hill(f, 420, 0.35));
          oil.shape(f => 0.036 * oily * hill(f, 1900, 0.5));
          silk.shape(f => (out === 1 ? 0.060 * clamp(speed / 70, 0, 1.3) ** 2 : 0) * hill(f, 240, 0.30));
          cool.shape(f => (0.0052 * live + 0.018 * run) * hill(f, 1200, 0.13)); wind.shape(f => 0.030 * flow * flow * hill(f, 560, 0.12)); skid.shape(f => 0.11 * squeal * hill(f, 1450, 1.6));
          roll.shape(f => (s.motion === 'roll' ? 0.055 * clamp(flow, 0, 1.2) : 0) * hill(f, 85, 0.25));
        }
        duct.add(I, 1, len); breath.add(I, 1, len); rasp.add(O, clamp(1 + 0.45 * a * loud, 0.2, 2.6), len); dry.add(O, 1, len); grind.add(G, clamp(1 + 0.4 * grit.v, 0.2, 2), len); pilotFire.add(O, 1, len); oil.add(I, 1, len);
        silk.add(tail.buf, clamp(1 + 0.6 * flap.step(), 0.1, 2.6), len); cool.add(pod.buf, 1, len); wind.add(air.buf, 1, len); roll.add(gear.buf, 1, len); skid.add(gear.buf, 1, len);
        // electricity: the gyros run up with the converter for their 400 Hz, the fuel pump hums
        hum[0].add(pod.buf, 400 * ear, 0.0052 * live, 0.05, len); hum[1].add(pod.buf, 1200 * ear, 0.0018 * live, 0.10, len); pipe[0].add(G, 400 * ear, 0.0011 * live * (1 - run), 0.5, len);
        const p = live * press * (1 - 0.8 * smooth(0.1, 0.45, e.n2)); pump[0].add(G, 172 * ear, 0.0032 * p, 0.7, len); pump[1].add(G, 516 * ear, 0.0024 * p, 0.8, len); pipe[1].add(G, 1032 * ear, 0.0010 * p, 0.8, len);
      },
      state: () => ({ engines: [Object.assign(e.state(), { starter: !!start, fuel: !!fuel })], apu: { n: live * 100, ready: live > 0.95, on: !!power }, pump: !!pumps, pilot, cone, chr: extra > 0.5, left: Math.max(0, LIMIT - used), chute: out, packed: !!chute && !out, brake }),
    };
  };
})(FlightSound);
