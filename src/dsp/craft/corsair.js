// Vought F4U-1A Corsair with the Pratt & Whitney R-2800-8W Double Wasp: 18 air-cooled cylinders in two stars, 46 litres.
// The engine itself is worked out in piston.js; here are its measures, the cartridge starter, the slow propeller and the wings.
//
// Sources: bore 146 mm, stroke 152.4 mm, two valves per cylinder (Wikipedia, R-2800); 2,000 hp, three blades of 4.06 m, coolers and
// blower intakes in the wing roots (Wikipedia, F4U); six exhaust stacks under the belly behind the cowl flaps (Hitech Creations forum);
// order of the start (DCS wiki of the F4U-1D); one cartridge per attempt, not always enough in the cold (Wikipedia, Coffman starter).
// Known, not looked up again: 2,700 rpm, 54 inHg and with water 60 inHg, compression 6.65, gear 2:1, blower 7.29:1, firing order.
// Estimated: which cylinders share a stack (three neighbours each), pipe lengths, push of the cartridge, pitch of the whistles, idle.
(F => {
  'use strict';
  const { TAU, clamp, mix, smooth, Rng, NoiseBank, Tone, Emitter, Piston, Burst, Wander } = F;
  // Three neighbours blow into one stack. In this firing order they come after 200, 200 and 320 degrees, so every pipe
  // limps in its own rhythm, and each side of the aircraft gets nine uneven beats. That is the lope of a big radial.
  const PIPES = [[1, 0.25, 1.75], [1, 0.05, 1.25], [1, -0.15, 0.80], [0, -0.15, 0.86], [0, 0.05, 1.34], [0, 0.25, 1.62]]; // side, metres forward, length: the upper ones have the longer way down
  const WASP = {
    bore: 0.146, stroke: 0.1524, rod: 0.30, cr: 6.65, rated: 2700, governor: [1200, 2700], order: Piston.radial(18, (cyl, clock) => [0, Math.floor(clock * 6 + 1e-6) % 6]),
    stub: i => 0.36 + 0.055 * (i * 7 % 9), collectors: PIPES.map(([side, at, length]) => ({ side, at, length, area: 0.0042 })), treble: [3700, 5600], deep: [110, 0.9], crack: [2.2, 5.2], torn: [10, 1100, 1300, 0.7], rough: 1.7, valves: 18, pop: 1.2, leak: 0.0172, inertia: 13, light: [20, 420, 0.6], // it takes its time until all eighteen have caught
   
    prop: { blades: 3, diameter: 4.06, ratio: 0.5, rate: 0.45 }, gears: [[33, 0.008, 0.14, 1], [66, 0.004, 0.14, 1], [18, 0.007, 0.12, 0]],
    metal: [830, 1420, 2260, 3350, 5100], // finned cylinders standing free ring lower and longer than one block
    wind: { whistles: [[705, 0.030, 0.30], [940, 0.021, 0.34], [1410, 0.010, 0.4]] }, // cooler slots in the wing roots
    level: { exhaust: 0.85, valves: 2.6, gears: 0.9, prop: 0.48, swish: 1.1 },
  };

  F.planes.corsair = sim => {
    const sr = sim.sr, rng = new Rng(4404), E = o => new Emitter(sr, o), back = x => 0.74 - 0.26 * x; // stacks point backwards
    let fuel = false, booster = false, water = 0, wet = 0, flaps = 1, foldWant = 0, fold = 0, foldRun = 0, age = 9, vented = true, heads = 0, brake = 0, count = 0, pump = 0, spray = 0;
    const eng = new Piston(sim, Object.assign({
      blower: { max: 2.26, shape: x => 1 + (1.01 + 0.23 * wet) * x * x, /* a tenth is lost at the throttle: 54 inches of mercury arrive, 60 with water */ ratio: 7.29, tones: [[14, 0.55, 0.12], [28, 0.25, 0.2], [1, 0.4, 0.05]] },
      // the cartridge: hot gas pushes a piston along a steep thread, hard at first, spent after a second and a half
      starter: { hz: w => 20 + w * 9, tones: [[1, 0.035, 0.25], [2.4, 0.022, 0.25]], torque: w => 4600 * Math.exp(-age / 0.95) * clamp(1.1 - w / 22, 0, 1) },
    }, WASP));
    const cockpit = o => ({ get cockpit() { const c = eng.canopy; return { g: o.g * mix(1, o.open || 1.35, c), lp: mix(o.lp, 9000, c), az: o.az || 0, spread: o.spread, wet: o.wet, lfe: o.lfe }; } });
    const em = [
      E({ name: 'stacks left', pos: [1.9, 0.45, 1.25], size: 1.3, lfe: 0.42, wet: 0.30, dir: (x, y) => back(x) * (0.72 + 0.28 * y), inside: cockpit({ g: 0.60, lp: 1500, az: 0.40, spread: 0.45 }) }),
      E({ name: 'stacks right', pos: [1.9, -0.45, 1.25], size: 1.3, lfe: 0.42, wet: 0.30, dir: (x, y) => back(x) * (0.72 - 0.28 * y), inside: cockpit({ g: 0.60, lp: 1500, az: -0.40, spread: 0.45 }) }),
      E({ name: 'propeller', pos: [3.9, 0, 2.3], size: 2.2, lfe: 0.45, wet: 0.25, dir: x => 0.32 + 0.88 * Math.sqrt(Math.max(0, 1 - x * x)), inside: cockpit({ g: 0.70, lp: 1200, az: 0, spread: 0.5 }) }),
      // you look straight at the cylinders from the front; from behind only through the open cowl flaps
      E({ name: 'engine', pos: [3.0, 0, 2.1], size: 1.3, wet: 0.15, dir: x => (x > 0 ? 0.85 + 0.35 * x : 0.85 + 0.35 * x * (1 - 0.7 * flaps)) * mix(0.8, 1, flaps), inside: cockpit({ g: 1.0, lp: 3000, az: 0, spread: 0.3, open: 1.1 }) }),
      E({ name: 'airframe', pos: [0.6, 0, 1.6], size: 4, wet: 0.2, dir: x => 0.8 + 0.3 * x, inside: cockpit({ g: 1.1, lp: 2400, az: 0, spread: 1, open: 2.2 }) }),
      E({ name: 'starter', pos: [2.3, 0.3, 1.8], size: 0.8, lfe: 0.60, wet: 0.55, dir: () => 1, inside: cockpit({ g: 0.9, lp: 2600, az: 0, spread: 0.35, lfe: 0.6 }) }),
      E({ name: 'wings', pos: [-0.2, 0, 1.8], size: 4.5, lfe: 0.20, wet: 0.2, dir: () => 1, inside: cockpit({ g: 0.9, lp: 3500, az: 0, spread: 0.9, open: 1.1 }) }),
    ];
    const PROP = em[2].buf, GUN = em[5].buf, WING = em[6].buf, T = () => new Tone(sr, rng), K = () => new Burst(sr, rng), tmp = new Float32Array(F.B);
    const crack = K(), blast = K(), thump = K(), clank = K(), vent = K(), clunk = K(), lock = K(), tick = K(), jet = K(), whirr = [T(), T(), T()], hyd = [T(), T()];
    const gas = new NoiseBank(sr, rng, 90, 9000, 1.3, 1.1), oil = new NoiseBank(sr, rng, 250, 7000, 1, 1.1), chop = new NoiseBank(sr, rng, 70, 3500, 1.3, 1.1), gust = [0.2, 0.2, 1.1, 1.1].map(t => new Wander(rng, sr, t)), slip = new Wander(rng, sr, 3), air = [1, 1];
    const beat = p => { const d = (p - Math.floor(p)) - 0.5; return Math.exp(-d * d * 42); }; // one blade coming past you

    const fire = () => {
      if (age < 1.6) return; if (eng.w > 45) return tick.hit(0.07, 1500, 3, 0.001, 0.02); age = 0; // running already: the breech stays shut
      vented = false; eng.control('starter', 1);
      crack.hit(0.34, 2100, 0.5, 0.0004, 0.016); blast.hit(0.38, 420, 0.6, 0.001, 0.045); thump.hit(0.55, 52, 0.9, 0.003, 0.10, 0.35); clank.hit(0.16, 1150, 7, 0.001, 0.07);
    };
    return {
      emitters: em, firstView: 'beside', engine: eng,
      flyby: { from: 560, to: 840, speed: 165, height: 30, side: 0, slant: 0.30, climb: 0.10, ref: 26 },
      views: {
        beside: { at: [2.6, 7.5, 0], ref: 7.5, facing: -Math.PI / 2 },
        front: { at: [14, 2.4, 0], ref: 11, facing: Math.PI },
        cockpit: { inside: true },
        runway: { at: [150, 22, 0], ref: 26, fall: 1.15, facing: -Math.PI / 2 },
        flyby: { fall: 0.85 },
      },
      perf: { accel: 4.0, vr: 43, climb: 15, vmax: 165 },
      thrust: () => clamp((eng.map - 0.4) / 1.43, 0, 1.12) * clamp(eng.w / 270, 0, 1),
      brakes: () => brake,
      control(n, v) {
        if (n === 'warm') { fuel = booster = true; eng.control('fuel', 1); eng.run(); heads = 1; }
        else if (n === 'starter') { if (v) fire(); else eng.control('starter', 0); }
        else if (n === 'fuel') { fuel = !!v; eng.control('fuel', v); }
        else if (n === 'booster') booster = !!v;
        else if (n === 'prime') { tick.hit(0.05, 1900, 3, 0.0008, 0.012); if (fuel && booster) { eng.control('prime', 1); spray = 0.55; } } // the primer valve only passes on what the pump delivers
        else if (n === 'water') water = v ? 1 : 0;
        else if (n === 'cowl') flaps = v ? 1 : 0;
        else if (n === 'fold') foldWant = v ? 1 : 0;
        else if (n === 'brake') brake = v;
        else eng.control(n, v);
      },
      settle: () => eng.settle(),
      step(dt, s) {
        age += dt; if (age > 1.45 && !vented) { vented = true; eng.control('starter', 0); vent.hit(0.13, 1700, 0.5, 0.03, 0.30); clank.hit(0.07, 900, 6, 0.001, 0.05); } // what is left of the gas escapes, the claw lets go
        const inject = water && eng.thr > 0.93 && eng.w > 180 ? 1 : 0; if (inject && wet < 0.01) { tick.hit(0.10, 1300, 3, 0.001, 0.02); jet.hit(0.05, 3200, 0.5, 0.05, 0.5); } wet += clamp(inject - wet, -dt / 0.5, dt / 0.9);
        // Wings fold only while it stands with little power. The page leaves both switches alone after a flight or a shutdown, so
        // the wings spread by themselves for a take-off, and the pump rests while the fuel selector is closed.
        const goal = foldWant && s.motion === 'stand' && !s.fly && eng.thr < 0.4 ? 1 : 0, d = clamp(goal - fold, -dt / 5.5, dt / 5.5), run = Math.abs(d) > 1e-6;
        if (run && foldRun < 0.05) lock.hit(0.16, 300, 2.5, 0.002, 0.05, 0.7); if (!run && foldRun > 0.6) { clunk.hit(0.34, 74, 1.1, 0.004, 0.11, 0.5); lock.hit(0.20, 480, 3, 0.001, 0.07, 0.8); }
        fold += d; foldRun += ((run ? 1 : 0) - foldRun) * dt * 6; pump += ((fuel && booster ? 1 : 0) - pump) * dt * 2.2; spray = Math.max(0, spray - dt);
        // until all eighteen have caught, petrol that missed its spark lights up in the stacks: coughs and flames
        if (eng.mags && eng.w > 6 && eng.lit > 0.03 && eng.lit < 0.75 && Math.abs(rng.next()) < dt * 3.5) eng.pop[Math.abs(rng.next()) * 17.9 | 0] += mix(0.05, 0.17, Math.abs(rng.next()));
        eng.step(dt, s); heads += ((eng.w > 40 ? 0.45 + 0.33 * clamp(eng.map - 0.4, 0, 1.7) + 0.12 * (1 - flaps) : 0) - heads) * dt / 14;
      },
      render(len) {
        // The blades beat exactly as often as the three bangs of one stack. Locked together that is one boom; drifting slowly against each other the bass breathes.
        eng.prop.pa = (eng.prop.pa + (0.045 + 0.04 * slip.step()) * len / sr + 1) % 1; const from = eng.prop.pa * 3; eng.render(len, em); const rate = eng.w / TAU * 1.5, tip = eng.w / TAU * 0.5 * Math.PI * 4.06 / 340; // blades per second, speed of their tips over sound
        const hot = Math.exp(-age / 0.55) * (vented ? 0 : 1), slow = 1 - smooth(0.42, 0.75, tip), whoop = 0.012 * Math.pow(tip / 0.2, 1.5) * slow * smooth(0.01, 0.05, tip) / (1 + tip * 3);
        if ((count++ & 3) === 0) {
          gas.shape(f => 0.115 * hot * Math.exp(-0.16 * Math.pow(Math.log2(f / (420 + 1500 * hot)), 2))); oil.shape(f => 0.012 * foldRun * Math.exp(-0.25 * Math.pow(Math.log2(f / 1300), 2)) + 0.030 * Math.min(1, spray * 5) * Math.exp(-0.6 * Math.pow(Math.log2(f / 4200), 2)));
          chop.shape(f => whoop * Math.exp(-0.30 * Math.pow(Math.log2(f / (190 + 900 * tip)), 2)));
        }
        // slow blades: every one throws a gust at you and for a moment stands between you and the pipes
        tmp.fill(0); chop.add(tmp, 1, len); const dp = rate / sr, deep = 0.36 * slow * smooth(0.02, 0.08, tip), L = em[0].buf, R = em[1].buf, M = em[3].buf; const from0 = air.slice(), to = [0, 1].map(i => air[i] = Math.exp(0.055 * gust[i].step() + 0.055 * gust[i + 2].step())); let p = from;
        for (let j = 0; j < len; j++) { p += dp; const b = beat(p); PROP[j] += tmp[j] * (0.12 + b * 1.6); const g = 1 + deep * (0.27 - b); const u = j / len; L[j] *= g * mix(from0[0], to[0], u); R[j] *= (1 + deep * (0.27 - beat(p + 0.5))) * mix(from0[1], to[1], u); M[j] *= g; }
        gas.add(GUN, 1, len); for (const q of [crack, blast, thump, clank, vent, tick, jet]) q.add(GUN, len); clunk.add(WING, len); lock.add(WING, len); oil.add(WING, 1, len);
        // electric booster pump, and the hydraulics of the wings labouring against their weight
        whirr[0].add(WING, 118 + 92 * pump, 0.0055 * pump, 0.45, len); whirr[1].add(WING, (118 + 92 * pump) * 3.02, 0.0045 * pump, 0.55, len); whirr[2].add(WING, (118 + 92 * pump) * 7.05, 0.0022 * pump, 0.60, len);
        const lift = 1 - 0.25 * Math.sin(fold * Math.PI); hyd[0].add(WING, 265 * lift + 160 * foldRun, 0.024 * foldRun, 0.16, len); hyd[1].add(WING, 790 * lift + 480 * foldRun, 0.012 * foldRun, 0.18, len);
      },
      state() {
        const e = eng.look(), smoke = age < 6 ? Math.exp(-age / 2.2) * 0.9 : 0; // powder smoke, then unburnt petrol
        return { engines: [Object.assign(e, { smoke: e.smoke + smoke, inches: eng.map * 29.53, heads: 15 + heads * 240, water: wet })], prime: eng.prime, canopy: eng.canopy, booster, pump: pump > 0.5, sweep: 0, fold, folding: foldRun > 0.2, shot: age };
      },
    };
  };
})(FlightSound);
