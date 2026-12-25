// North American P-51D Mustang with the Packard V-1650-7, an American built Merlin. The engine is worked out in piston.js,
// here come its numbers, the electric fuel system of its start, and the howl it is famous for.
(F => {
  'use strict';
  const { B, clamp, mix, smooth, Rng, Wander, SVF, Tone, Emitter, Piston, Burst, NoiseBank } = F;

  // Sources: aerofiles.com and armyaircorpsmuseum.org (North American check list: mixture in idle cut-off, booster pump, 3 to 4 seconds of primer when cold,
  // guarded starter, mixture to run as it fires), DCS P-51D manual (magnetos to BOTH after six blades, propeller 11 ft 2 in, 61 inches at 3,000 rpm), ww2aircraft.net
  // (blower 5.8 : 1), forums of key.aero, A2A and War Thunder (howl from the gun ports, above about 200 knots, changes with the angle of attack, some blame the radiator duct).
  // Estimated: nobody has published the pitch of the howl. It follows here from ports of 5 to 6 cm and tubes of about 15 cm in front of the muzzles, the moan from
  // a duct of 2 m. Also estimated: exhaust pipes 30 cm, all noises of pump, primer and starter, the exact path of the dive.
  const V1650 = {
    bore: 0.1372, stroke: 0.1524, rod: 0.256, cr: 6.0, rated: 3000, governor: [1600, 3000], order: Piston.vee('1A 6B 4A 3B 2A 5B 6A 1B 3A 4B 5A 2B', 0.155),
    stub: [0.30, 0.312, 0.291, 0.305, 0.318, 0.296, 0.309, 0.287, 0.302, 0.315, 0.293, 0.307], crack: [0.9, 5.4], treble: [6200, 9200], deep: [150, 0.8],
    blower: { max: 2.27, ratio: 5.8 }, prop: { blades: 4, diameter: 3.40, ratio: 0.479 }, // behind the open throttle 2.066 bar are left, 61 inches of mercury
    // it labours over every compression; once the engine is faster than the motor, a clutch lets go
    starter: { speed: 11.5, hz: (w, e) => (250 + 46 * Math.min(w, 13)) * (1 - 0.03 * Math.cos(e.th * 12 * F.TAU)), tones: [[1, 0.030, 0.10], [1.5, 0.014, 0.12], [3.02, 0.020, 0.14]] },
    wind: { whistles: [] },
  };

  // --- the howl ---
  // Six round holes in the leading edge, behind each a short tube that ends at the muzzle: bottles in the wind. Air streaming over the rim rolls up into eddies,
  // more per second the faster it streams. When their beat comes near the note of the tube, the tube takes over and sings, and the note leans towards the beat.
  const beat = (v, lift) => 3.05 * v * (1 + 0.10 * (lift - 1)); // eddies per second = 0.37 * 0.45 v / 0.055 m; pulling up turns the holes across the wind
  const sing = (hz, eddies) => { const x = Math.log(eddies / hz); return [hz * Math.exp(0.42 * x), Math.exp(-((x / 0.30) ** 2))]; };
  const TUBES = [[[541, 1], [503, 0.42], [607, 0.40]], [[546, 0.85], [512, 0.46], [596, 0.36]]]; // left and right wing: note, strength; the inner gun leads

  class Howl {
    constructor(sr, rng, tubes) {
      this.sr = sr; this.r = rng; this.tubes = tubes; this.t = tubes.map(() => new Tone(sr, rng)); this.high = new Tone(sr, rng); this.breath = new SVF(); this.g = 0;
      this.slow = tubes.map(() => new Wander(rng, sr, 0.9)); this.quick = new Wander(rng, sr, 0.05); this.gust = new Wander(rng, sr, 0.45);
    }
    render(len, out, v, lift, near = true) {
      const p = 0.44 * Math.pow(v / 181, 4) * Math.exp(0.16 * this.gust.step()), shake = 0.004 * this.quick.step(), e = beat(v, lift); if (v < 60) return;
      this.tubes.forEach(([hz, share], k) => { const [f, a] = sing(hz, e * (1 + 0.035 * this.slow[k].step())); this.t[k].add(out, f * (1 + shake), p * a * share, 0.16, len); });
      if (!near) return; // far away the air swallows the rest
      const [f3, a3] = sing(this.tubes[0][0] * 3.04, e * 2.4), [f1, a1] = sing(this.tubes[0][0], e); this.high.add(out, f3 * (1 + shake), p * a3 * 0.13, 0.3, len); // second kind of eddies on the next note of the tube
      this.breath.set(this.sr, f1, 7); const g1 = p * (0.25 + a1) * 0.55, dg = (g1 - this.g) / len; let g = this.g; // the air you hear in a flute
      for (let j = 0; j < len; j++) { g += dg; this.breath.run(this.r.next()); out[j] += this.breath.bp * g; } this.g = g1;
    }
  }

  // --- the dive: 160 m/s far out, 181 m/s (650 km/h) over your head, a hard pull and up again ---
  const FAST = 181, GAIN = 3.6, LOSS = 3.4, DIVE = 0.20, BEND = 180, LOW = 28, FROM = 1000, IN = 5.87, MEAN = FROM / IN;
  const way = t => t < 0 ? FAST * t + GAIN * t * t / 2 : FAST * t - LOSS * t * t / 2, pace = t => FAST - (t < 0 ? -GAIN : LOSS) * t; // t = 0 overhead
  const height = s => LOW + DIVE * (Math.hypot(s, BEND) - BEND), load = (s, v) => 1 + v * v * DIVE * BEND * BEND / Math.pow(s * s + BEND * BEND, 1.5) / 9.81; // g

  F.planes.p51 = sim => {
    const sr = sim.sr, rng = new Rng(51), E = o => new Emitter(sr, o), T = () => new Tone(sr, rng), eng = new Piston(sim, V1650), back = x => 0.72 - 0.28 * x;
    let valve = false, pump = false, mixture = false, feed = 0, hold = 0, spin = 0, hood = 0, hoodWant = 0, tick = 0, turned = 0, brake = 0, lift = 1, near = 1;
    const cockpit = o => ({ get cockpit() { return Object.assign({ g: o.g * mix(1, o.open || 1.35, hood), lp: mix(o.lp, 9000, hood), az: o.az || 0, spread: o.spread, wet: o.wet, lfe: o.lfe }); } });
    const ahead = x => 0.42 + 0.58 * smooth(-0.75, 0.55, x); // the holes look forward: it howls at you, not after you
    const em = [
      E({ name: 'stubs left', pos: [1.75, 0.5, 1.95], size: 0.9, lfe: 0.36, wet: 0.30, dir: (x, y) => back(x) * (0.62 + 0.38 * y), inside: cockpit({ g: 0.60, lp: 1900, az: 0.42, spread: 0.35 }) }),
      E({ name: 'stubs right', pos: [1.75, -0.5, 1.95], size: 0.9, lfe: 0.36, wet: 0.30, dir: (x, y) => back(x) * (0.62 - 0.38 * y), inside: cockpit({ g: 0.60, lp: 1900, az: -0.42, spread: 0.35 }) }),
      E({ name: 'propeller', pos: [3.0, 0, 1.9], size: 1.7, lfe: 0.55, wet: 0.25, dir: x => 0.45 + 0.75 * Math.sqrt(Math.max(0, 1 - x * x)), inside: cockpit({ g: 0.75, lp: 1400, az: 0, spread: 0.45 }) }),
      E({ name: 'engine block', pos: [2.0, 0, 1.8], size: 1.0, wet: 0.15, inside: cockpit({ g: 1.5, lp: 4000, az: 0, spread: 0.3, open: 1 }) }),
      E({ name: 'airframe', pos: [-1.5, 0, 1.2], size: 3, wet: 0.2, lfe: 0.15, dir: x => 0.8 + 0.3 * x, inside: cockpit({ g: 1.1, lp: 2400, az: 0, spread: 1, open: 2.4 }) }),
      ...[1, -1].map(y => E({ name: 'gun ports', pos: [0.6, 2.4 * y, 1.6], size: 1.0, wet: 0.30, dir: ahead, inside: cockpit({ g: 0.05, lp: 1200, az: 1.1 * y, spread: 0.4 }) })),
      E({ name: 'booster pump', pos: [-0.4, 1.3, 1.1], size: 0.4, wet: 0.2, lfe: 0.05, inside: cockpit({ g: 1.1, lp: 1500, az: 0.9, spread: 0.3, open: 1 }) }),
      E({ name: 'canopy crank', outside: false, inside: { cockpit: { g: 1, lp: 9000, az: -0.7, spread: 0.2, wet: 0.5 } } }),
    ];
    const howl = TUBES.map(t => new Howl(sr, rng, t)), duct = [T(), T(), T()], motor = [T(), T(), T()], spray = new NoiseBank(sr, rng, 1500, 12000, 1.3, 1.2), snap = new Burst(sr, rng), crank = new Burst(sr, rng), draw = new Wander(rng, sr, 0.25);

    // a flight path of its own instead of the straight line; everything else, travel time and Doppler shift too, follows from it
    const flyby = { from: FROM, to: 900, speed: MEAN, height: LOW, side: 0, slant: 0.30, climb: 0, ref: 26 };
    sim.course = (t, out) => { if (sim.path) return F.Sim.prototype.course.call(sim, t, out); const s = way(t - sim.fly.t0 - IN); out[0] = s * Math.cos(flyby.slant); out[1] = -s * Math.sin(flyby.slant); out[2] = height(s); };

    return {
      emitters: em, firstView: 'beside', engine: eng, flyby,
      views: {
        beside: { at: [2.4, 7, 0], ref: 7, facing: -Math.PI / 2 },
        front: { at: [13.5, 2, 0], ref: 11, facing: Math.PI },
        cockpit: { inside: true },
        runway: { at: [150, 20, 0], ref: 24, fall: 1.15, facing: -Math.PI / 2 },
        flyby: { fall: 0.80 },
      },
      perf: { accel: 4.0, vr: 45, climb: 15, vmax: 165 },
      thrust: () => clamp((eng.map - 0.45) / 1.45, 0, 1) * clamp(eng.w / 300, 0, 1),
      brakes: () => brake,
      control(n, v) {
        if (n === 'brake') brake = v; else if (n === 'valve') valve = !!v; else if (n === 'pump') pump = !!v; else if (n === 'fuelMix') mixture = !!v; else if (n === 'canopy') hoodWant = v ? 1 : 0;
        else if (n === 'prime') { hold = eng.warm > 0.4 ? 2.4 : 4; snap.hit(0.05, 1900, 2, 0.0004, 0.006, 0.7); } // one press = the switch held down as long as it needs
        else if (n === 'warm') { valve = pump = mixture = true; feed = spin = 1; eng.fuel = true; eng.run(); } else eng.control(n, v);
      },
      settle(flying) {
        eng.settle(); if (!flying) return;
        // it has been howling for a while when you start to listen: four seconds of it are already on their way through the air
        const n = Math.round(4 * sr / B); for (let k = n; k > 0; k--) for (const i of [0, 1]) { const e = em[5 + i], g = smooth(1, 0.7, k / n); e.buf.fill(0); howl[i].render(B, e.buf, sim.path ? sim.path.speed : pace(-IN - k * B / sr), 1, false); for (let j = 0; j < B; j++) e.buf[j] *= g; e.line.push(e.buf); }
      },
      step(dt, s) {
        // idle cut-off starves the engine at once, behind a closed valve it still empties the pipes
        feed = clamp(feed + (!mixture ? -dt / 0.3 : !valve ? -dt / 3 : dt / 0.2), 0, 1); eng.fuel = feed > 0.4;
        spin += ((pump ? 1 : 0) - spin) * dt * (pump ? 3 : 1.5);
        if (hold > 0) { hold -= dt; if (spin > 0.5 && valve) eng.prime = Math.min(6, eng.prime + dt * 1.02); if (hold <= 0) snap.hit(0.04, 1500, 2, 0.0004, 0.006, 0.7); } // needs the pressure of the pump
        turned = eng.starter || eng.w > 4 ? Math.min(99, turned + eng.w * dt / F.TAU * V1650.prop.ratio * 4) : 0;
        const d = clamp(hoodWant - hood, -dt / 2.4, dt / 2.4); hood += d; tick += Math.abs(d) * 15; if (tick > 1) { tick -= 1; crank.hit(0.09, 1300 + 250 * rng.next(), 3, 0.0008, 0.018, 0.8); } // the canopy runs on a hand crank
        if (s.fly && s.path) { flyby.speed = s.path.speed; lift = 1; } else if (s.fly) { const t = s.t - s.fly.t0 - IN; flyby.speed = pace(t); lift = load(way(t), flyby.speed); } else { flyby.speed = MEAN; lift = 1; }
        near = s.fly ? smooth(0, 1.8, s.t - s.fly.t0) : 1; const l = eng.o.level; l.prop = s.fly ? 0.58 * mix(0.3, 1, near) : 1; l.swish = l.wind = near; l.exhaust = s.fly ? 1.35 : 1; // the howl comes first, then the rest; at speed the pipes need more voice against the propeller
        eng.step(dt, s);
      },
      render(len) {
        eng.render(len, em); const v = eng.speed;
        if (v > 60) {
          howl.forEach((h, k) => h.render(len, em[5 + k].buf, v, lift));
          const a = 0.11 * near * Math.pow(v / 181, 4) * (1 + 0.1 * (lift - 1)); [[86, 0.8, 0.9], [171, 1, 0.8], [259, 0.6, 0.75]].forEach(([hz, g, haze], k) => duct[k].add(em[4].buf, hz * (0.75 + 0.25 * v / 181), a * g, haze, len)); // hollow moan of the radiator tunnel
        }
        const b = em[7].buf, load = hold > 0 ? 0.93 : 1, f = 118 * spin * load * (1 + 0.006 * draw.step()), l = spin * spin * (hold > 0 ? 1.25 : 1) * mix(1, 0.2, eng.lit); // works harder while the primer is open, hardly once the engine drives its own pump
        [[1, 0.012, 0.10], [7, 0.020, 0.08], [14, 0.010, 0.12]].forEach(([per, g, haze], k) => motor[k].add(b, f * per, g * l, haze, len));
        const wet = hold > 0 && valve ? spin : 0; spray.shape(q => 0.0055 * wet * Math.exp(-0.5 * Math.pow(Math.log2(q / 5200), 2))); spray.add(em[3].buf, 1, len);
        snap.add(em[3].buf, len); crank.add(em[8].buf, len);
      },
      state: () => ({
        engines: [Object.assign(eng.look(), { mp: eng.map * 29.53 })], mags: eng.mags, prime: eng.prime, priming: hold > 0, dose: eng.warm > 0.4 ? 1.9 : 3.4,
        pump: spin, blades: turned, catching: eng.lit > 0.25 && eng.w > 20, howl: eng.speed > 120, canopy: hood, brake,
      }),
    };
  };
})(FlightSound);
