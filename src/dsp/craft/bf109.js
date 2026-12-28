// Messerschmitt Bf 109 G with the Daimler-Benz DB 605 A: inverted V-12, 35.7 litres, direct injection, one large
// supercharger on the left behind a slipping fluid coupling, three-blade VDM propeller. The cylinders are worked out
// in piston.js; here is what only this engine has: the hand-cranked flywheel, the free-running howl of the supercharger,
// the knock of twelve injection plungers and the fuel cut on a closed throttle.
//
// Sources: Wikipedia, Daimler-Benz DB 605 and Messerschmitt Bf 109 (154 x 160 mm, 7.5/7.3:1, 2,800 rpm, 0.594:1, 1,475 PS, VDM 9-12087 of
// 3.0 m, 8.95 x 9.925 m, 530 km/h at sea level); Aircraft Engine Historical Society, V-12 firing orders (DB 605A: 1-8-5-10-3-7-6-11-2-9-4-12,
// 1 to 6 right, 7 to 12 left, from the propeller); ww2aircraft.net, a former Bf 109 G operator (crank 90 rpm, flywheel about 14,000 rpm).
// Listeners at air shows: a gruffer Merlin with more supercharger howl, brutal where the Merlin runs like a sewing machine.
// Estimated: rod length, valve timing, stub length, impeller blades and gear ratio, slip, gear teeth, flywheel energy, idle speed.
(F => {
  'use strict';
  const { TAU, clamp, mix, smooth, Emitter, Piston, Rng, Tone, NoiseBank, SVF, Wander } = F;
  const ORDER = '1A 2B 5A 4B 3A 1B 6A 5B 2A 3B 4A 6B'; // A = right bank, one cylinder every 60 degrees
  const DB605 = {
    bore: 0.154, stroke: 0.160, rod: 0.28, cr: 7.4, rated: 2800, governor: [1450, 2800], order: Piston.vee(ORDER, 0.175),
    exhaust: [112, 368], intake: [336, 598], stub: ORDER.split(' ').map(c => 0.255 + (parseInt(c) * 5 + (c.endsWith('B') ? 2 : 0)) % 6 * 0.014), // short and wide
    blower: { max: 1.55, shape: x => 1 + 0.55 * x * x, tones: [] }, // 1.42 ata behind the open throttle; its sound is made below
    prop: { blades: 3, diameter: 3.0, ratio: 0.594 }, light: [62, 250, 0.9], inertia: 9, leak: 0.0165,
    pop: 0, rough: 1.15, treble: [5800, 8600], deep: [135, 1.15], crack: [0.9, 6.2], torn: [3, 1000, 1900], level: { exhaust: 1.12 }, metal: [940, 1660, 2580, 3700, 5300],
    gears: [[35, 0.016, 0.1, 1], [70, 0.006, 0.12, 1], [27, 0.009, 0.12, 0]], starter: { tones: [] },
    wind: { whistles: [[960, 0.010, 0.4], [1390, 0.012, 0.35]] },
  };
  const WHEEL = 14000, FULL = 13, SWING = 230; // flywheel: rpm at full speed; the same seen from the crankshaft in rad/s and kg m2, about 19 kJ
  const GEAR = 10.07, BLADES = 12, TOP = 365;  // impeller: turns per crank turn without slip, blades, turns per second at full power near the ground

  F.planes.bf109 = sim => {
    const sr = sim.sr, rng = new Rng(sim.rng.next() * 1e6 | 0), E = o => new Emitter(sr, o), back = x => 0.72 + 0.28 * -x;
    let fly = 0, arm = 0, pace = 0, bite = 0, slip = 0, ignition = false, tap = true, cut = false, lever = 0, blow = 0, phase = 0, tick = 0;
    // the clutch is a pack of plates: it slips until flywheel and crankshaft turn alike
    const eng = new Piston(sim, Object.assign({}, DB605, { starter: { tones: [], torque(w, dt) { const T = clamp((fly - w) * 900, 0, 2300); fly = Math.max(0, fly - T * dt / SWING); slip = T * Math.max(0, fly - w); return T; } } }));

    const cockpit = o => ({ get cockpit() { const c = eng.canopy; return Object.assign({ g: o.g * mix(1, o.open || 1.35, c), lp: mix(o.lp, 9000, c), az: o.az || 0, spread: o.spread, wet: o.wet, lfe: o.lfe }); } });
    const em = [
      E({ name: 'stubs left', pos: [1.35, 0.5, 1.45], size: 0.9, lfe: 0.34, wet: 0.30, dir: (x, y) => back(x) * (0.62 + 0.38 * y), inside: cockpit({ g: 0.62, lp: 1900, az: 0.42, spread: 0.35 }) }),
      E({ name: 'stubs right', pos: [1.35, -0.5, 1.45], size: 0.9, lfe: 0.34, wet: 0.30, dir: (x, y) => back(x) * (0.62 - 0.38 * y), inside: cockpit({ g: 0.62, lp: 1900, az: -0.42, spread: 0.35 }) }),
      E({ name: 'propeller', pos: [2.75, 0, 1.75], size: 1.5, lfe: 0.45, wet: 0.25, dir: x => 0.45 + 0.75 * Math.sqrt(Math.max(0, 1 - x * x)), inside: cockpit({ g: 0.75, lp: 1500, az: 0, spread: 0.45 }) }),
      E({ name: 'engine block', pos: [1.6, 0, 1.75], size: 1.0, wet: 0.15, dir: () => 1, inside: cockpit({ g: 1.5, lp: 4000, az: 0, spread: 0.3, open: 1 }) }),
      E({ name: 'airframe', pos: [-0.5, 0, 1.6], size: 3, wet: 0.2, dir: x => 0.8 + 0.3 * x, inside: cockpit({ g: 1.1, lp: 2600, az: 0, spread: 1, open: 2.2 }) }),
      E({ name: 'supercharger', pos: [0.75, 0.6, 1.75], size: 0.4, wet: 0.35, dir: (x, y) => (0.62 + 0.38 * y) * (0.85 + 0.25 * x), inside: cockpit({ g: 1.2, lp: 5200, az: 0.35, spread: 0.2, open: 1.2 }) }), // the scoop on the left looks forward
      E({ name: 'flywheel', pos: [0.9, -0.35, 1.8], size: 0.5, wet: 0.35, dir: (x, y) => 0.85 - 0.15 * y, inside: cockpit({ g: 1.1, lp: 4200, az: -0.2, spread: 0.2, open: 1.1 }) }), // the crank sits on the right
    ];

    const voice = list => list.map(([per, g, haze]) => ({ t: new Tone(sr, rng), per, g, haze })), drift = new Wander(rng, sr, 1.5);
    const howl = voice([[BLADES, 0.80, 0.14], [BLADES * 2, 0.26, 0.22], [BLADES - 1, 0.24, 0.12], [BLADES + 1, 0.20, 0.12], [1, 0.34, 0.08], [3, 0.20, 0.15]]), rush = new NoiseBank(sr, rng, 220, 9000, 1, 1.0);
    const siren = voice([[1, 0.50, 0.45], [2, 0.20, 0.55], [3, 0.14, 0.6], [5.6, 0.13, 0.65], [8.7, 0.10, 0.6]]), grind = new NoiseBank(sr, rng, 180, 5000, 1, 1.2);
    const clank = [165, 410, 890, 1730].map(f => new SVF().set(sr, f, 9)), nail = [1950, 3150, 4900].map((f, i) => new SVF().set(sr, f, 9 - i * 2));

    // Supercharger: the oil in the coupling slips, so its note glides after the engine instead of being locked to it.
    const charge = (n, out) => {
      const x = blow / TOP, load = 0.45 + 0.42 * eng.map, turns = blow * (1 + 0.006 * drift.step()), ram = 1 + eng.speed / 200; if (x < 0.02) return; // in flight the scoop sings louder
      for (const h of howl) h.t.add(out, turns * h.per, 0.028 * h.g * Math.pow(x, 1.4) * load * ram, h.haze);
      rush.shape(f => Math.exp(-Math.pow(Math.log2(f / (500 + 1900 * x)), 2) * 0.35)); rush.add(out, 0.016 * Math.pow(x, 2) * load, n);
    };

    // Flywheel: a deep, rough whirr climbing to about 230 Hz, as on two tapes of wartime inertia starters; the planet gears are only a colour in it, every push on the crank is heard, and the clutch bites with a clank and a growl.
    const hand = (n, out) => {
      const x = fly / FULL; if (x < 0.004 && bite < 1e-4 && arm < 0.01) return;
      const turns = x * WHEEL / 60, push = Math.min(1, arm), rub = clamp(slip / 9000, 0, 1) * eng.starter;
      for (const h of siren) h.t.add(out, turns * h.per, 0.060 * h.g * Math.pow(x, 1.25) * (0.8 + 0.35 * push + 0.6 * rub), h.haze);
      grind.shape(f => Math.exp(-Math.pow(Math.log2(f / (380 + 1300 * x)), 2) * 0.4)); grind.add(out, 0.010 * x * (0.4 + push) + 0.085 * rub, n);
      for (let j = 0; j < n; j++) { let v = 0; const e = bite * (j ? rng.next() * 0.16 : 1); bite *= 0.9975; for (const c of clank) { c.run(e); v += c.bp; } out[j] += v * 0.75; }
    };

    // Injection: twelve plungers push petrol straight into the cylinders at 90 bar, a hard knock before every bang.
    const inject = (n, out) => {
      const step = eng.w / TAU / 2 / sr * 12, g = eng.fuel ? 0.42 * Math.pow(clamp(eng.w / eng.o.full, 0, 1.1), 0.55) : 0;
      for (let j = 0; j < n; j++) {
        phase += step; let e = tick * rng.next(); tick *= 0.955; if (phase >= 1) { phase -= 1; const v = g * (1 + 0.3 * rng.next()); tick = v; e += v * 2; }
        let y = 0; for (const f of nail) { f.run(e); y += f.bp; } out[j] += y * 0.055;
      }
    };

    const start = v => { if (v && fly > 0.5 && eng.w < 30 && !eng.starter) { eng.starter = 1; bite = 0.35 + 0.65 * fly / FULL; } else if (!v) eng.starter = 0; };
    return {
      emitters: em, firstView: 'beside', engine: eng,
      flyby: { from: 500, to: 760, speed: 145, height: 28, side: 0, slant: 0.32, climb: 0.10, ref: 36 },
      views: {
        beside: { at: [2.0, 7, 0], ref: 7, facing: -Math.PI / 2 },
        front: { at: [12.5, 2, 0], ref: 11, facing: Math.PI },
        cockpit: { inside: true },
        runway: { at: [130, 20, 0], ref: 24, fall: 1.15, facing: -Math.PI / 2 },
        flyby: { fall: 0.85 },
      },
      perf: { accel: 4.4, vr: 46, climb: 16, vmax: 160 },
      thrust: () => clamp((eng.map - 0.40) / 0.95, 0, 1) * clamp(eng.w / 280, 0, 1),
      brakes: () => sim.plane.brake || 0,
      control(n, v) {
        if (n === 'brake') this.brake = v;
        else if (n === 'warm') { eng.run(); ignition = true; fly = arm = 0; blow = eng.w / TAU * GEAR * 0.85; }
        else if (n === 'mags') { ignition = !!v; if (!v) eng.starter = 0; }
        else if (n === 'fuel') tap = !!v;
        else if (n === 'crank') arm += 1;                       // one turn of the crank handle
        else if (n === 'starter') start(v);
        else { eng.control(n, v); if (n === 'throttle') { lever = v; eng.control('rpm', Math.pow(v, 0.75)); } } // one lever: the propeller follows it by itself
      },
      settle: () => { eng.settle(); blow = eng.w / TAU * GEAR * 0.85; },
      step(dt, s) {
        const give = arm * (1 - Math.exp(-dt / 0.22)); arm -= give; fly = Math.min(FULL, fly + give * 0.108 * (FULL - fly / 1.25)); // harder and harder the faster it turns
        fly *= Math.exp(-dt / (eng.w > 40 ? 9 : 50));
        if (eng.starter && (eng.w > 32 || (fly < 0.9 && eng.w < 1))) eng.starter = 0; // the engine has run away from it, or all swing is spent
        pace += (eng.w - pace) * (1 - Math.exp(-dt / 0.12)); eng.mags = ignition && pace > 5.2; // magnetos need some speed for a spark
        if (eng.starter && eng.mags && tap) eng.prime = Math.min(8, eng.prime + dt * 0.8); // the injection pump turns with the engine and helps
        const w = eng.w * 60 / TAU; cut = lever < 0.02 && w > (cut ? 930 : 1250); eng.fuel = tap && !cut; // closed throttle: the pump delivers nothing, so nothing can pop
        const c = eng.w / TAU, aim = c * GEAR * mix(0.88, 0.777, smooth(12, 46, c)); blow += (aim - blow) * (1 - Math.exp(-dt / (aim > blow ? 0.30 : 0.85)));
        eng.step(dt, s);
      },
      render(n) { slip = 0; eng.render(n, em); charge(n, em[5].buf); hand(n, em[6].buf); inject(n, em[3].buf); },
      state() { const e = eng.look(); e.wheel = Math.round(fly / FULL * WHEEL / 100) * 100; e.mbar = Math.round(eng.map * 100) * 10; return { engines: [e], mags: ignition, prime: eng.prime, canopy: eng.canopy, cut }; },
    };
  };
})(FlightSound);
