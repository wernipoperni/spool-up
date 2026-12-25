// Boeing B-17G Flying Fortress: four Wright R-1820-97 Cyclones, nine air-cooled cylinders and 29.9 litres each, exhaust-driven
// turbochargers under the nacelles, inertia starters. The cylinders are worked out in piston.js, all 36 of them.
//
// Sources: Wikipedia, R-1820 (155.6 x 174.6 mm); FAA type certificate E-219 (propeller gear 16:9, blower 7:1, compression 6.7:1); Curtiss-Wright data
// plates at enginehistory.org (1,200 hp at 2,500 rpm); 303rd Bomb Group engine procedures (turbos off for the start, start switch held, three or four strokes
// of the primer, then mesh as well, 800 rpm at first, 45 to 46 inches for take-off); combatsim.com check list (engines 1, 2, 3, 4); FAA maintenance handbook
// (inertia starter); warbird forum (props out of step: "waaah waaah", heard from the ground). Two tapes of WWII inertia starts were measured, not used:
// one smooth line climbs to 205 Hz along 1 - exp(-t / 5 s), a second one near 350 Hz stays put, both 8 to 12 dB below the idling engine.
// Known, not looked up again: three blades of 3.53 m, firing order of a nine-cylinder radial, 12 seconds of winding up.
// Estimated: pipe lengths, swing of the flywheel, turbo lag and whistle, boost without turbo (38 inches), places of the engines, idle speed.
(F => {
  'use strict';
  const { B, TAU, clamp, mix, smooth, Rng, Wander, NoiseBank, Tone, SVF, Emitter, Piston, Burst } = F;
  const AT = [[2.9, 9.0, 2.95], [3.6, 4.6, 2.6], [3.6, -4.6, 2.6], [2.9, -9.0, 2.95]]; // propeller hubs: forward, left, up
  const TUNE = [0, 22, -14, 9], LOOSE = [0, 0.045, -0.035, 0.02]; // no crew ever gets four propellers into step: rpm apart in the air, leaking throttles at idle
  const FULL = 10.5, SWING = 330, WHINE = 215; // flywheel seen from the crankshaft in rad/s and kg m2, about 18 kJ; its note at full speed

  const CYCLONE = {
    bore: 0.1556, stroke: 0.1746, rod: 0.33, cr: 6.7, rated: 2500, governor: [1200, 2500], order: Piston.radial(9, () => [0, 0]),
    // One ring takes in all nine pipes: the top cylinders have the longest way round, so even bangs arrive unevenly. Behind it a long pipe to the turbine.
    stub: i => { const c = [1, 3, 5, 7, 9, 2, 4, 6, 8][i]; return 0.34 + 1.25 * Math.abs(1 - 2 * (((c - 1) / 9 + 0.5) % 1)) * 0.9 + 0.03 * (c % 4); }, collectors: [{ side: 0, at: 0, length: 2.5, area: 0.0088 }],
    treble: [2400, 4200], deep: [105, 0.5], crack: [1.2, 2.6], rough: 1.9, valves: 18, pop: 0.45, leak: 0.0168, inertia: 12, light: [15, 290, 0.8],
    prop: { blades: 3, diameter: 3.53, ratio: 0.5625, rate: 0.40 }, gears: [[27, 0.007, 0.5, 1], [54, 0.004, 0.55, 1], [18, 0.006, 0.45, 0]],
    metal: [690, 1240, 1980, 2950, 4600], wind: null,
    level: { exhaust: 1.05, hiss: 2.4, valves: 1.5, gears: 0.8, blower: 0.8, prop: 0.92, swish: 0.62 },
  };

  // 36 cylinders at full rate would cost half a processor on a slow computer. Behind a turbine nothing above 9 kHz is left anyway, so the
  // engines run at half the rate, two of them in every block, and are brought back up here: a new sample between every two old ones.
  const TAPS = Float64Array.from({ length: 8 }, (_, k) => { const x = k + 0.5; return Math.sin(Math.PI * x) / (Math.PI * x) * (0.5 + 0.5 * Math.cos(Math.PI * x / 8)); }), SUM = 2 * TAPS.reduce((a, b) => a + b, 0);
  class Twice {
    constructor() { this.buf = new Float32Array(B); this.ax = 0; this.x = new Float64Array(B + 16); this.y = new Float32Array(2 * B); }
    raise() {
      const { x, y } = this; x.copyWithin(0, B); x.set(this.buf, 16); this.buf.fill(0);
      for (let j = 0; j < B; j++) { const c = j + 8; let v = 0; for (let k = 0; k < 8; k++) v += TAPS[k] * (x[c - k] + x[c + 1 + k]); y[2 * j] = x[c]; y[2 * j + 1] = v / SUM; }
    }
  }

  class Cyclone {
    constructor(sim, k) {
      const sr = this.sr = sim.sr / 2, rng = this.rng = new Rng(1820 + k * 77), T = () => new Tone(sr, rng), K = () => new Burst(sr, rng);
      this.k = k; this.fly = 0; this.on = 0; this.boost = 0; this.ask = 0; this.slip = 0; this.spray = 0; this.drift = new Wander(rng, sr, 7); this.gust = [0.25, 1.2].map(t => new Wander(rng, sr, t)); this.air = 1; this.ripe = 0;
      this.eng = new Piston({ sr, rng }, Object.assign({}, CYCLONE, {
        leak: CYCLONE.leak * (1 + LOOSE[k]), blower: { max: 1.8, shape: x => 1 + (0.41 + 0.31 * this.boost) * x * x, ratio: 7, tones: [[13, 0.4, 0.5], [26, 0.2, 0.6]] },
        starter: { tones: [], torque: (w, dt) => { const t = clamp((this.fly - w) * 900, 0, 2300); this.fly = Math.max(0, this.fly - t * dt / SWING); this.slip = t * Math.max(0, this.fly - w); return t; } },
      }));
      this.out = [new Twice(), new Twice(), new Twice()]; // exhaust, propeller, engine with its starter
      this.whine = [[1, 0.50, 0.45], [2, 0.20, 0.55], [3, 0.14, 0.6], [5.12, 0.13, 0.65], [8.3, 0.10, 0.6]].map(([per, g, haze]) => ({ t: T(), per, g, haze })); this.motor = [T(), T()]; this.rasp = [new SVF(), new SVF(), new SVF()]; this.rg = 0;
      this.clunk = K(); this.clank = K(); this.rattle = K(); this.gate = K(); this.squirt = K(); this.sing = [T(), T()];
      this.chop = new NoiseBank(sr, rng, 70, 4500, 1, 1.1); this.gas = new NoiseBank(sr, rng, 45, 9000, 1, 1.0); this.tmp = new Float32Array(B); this.n = k;
    }
    mesh() {
      const e = this.eng; if (e.starter) return; if (e.w > 25 || this.fly < 0.2 * FULL) return this.clank.hit(0.05, 900, 4, 0.001, 0.03);
      const g = 0.4 + 0.6 * this.fly / FULL; e.starter = 1; this.clunk.hit(0.30 * g, 58, 1, 0.003, 0.10, 0.35); this.clank.hit(0.15 * g, 540, 5, 0.001, 0.075); this.rattle.hit(0.12 * g, 1650, 3, 0.002, 0.11);
    }
    prime() { this.eng.control('prime', 1); this.squirt.hit(0.045, 3600, 0.6, 0.03, 0.12); }
    // power: the batteries are on; ask: lever of the propellers; turbo: the dial is up
    step(dt, s, power, turbo) {
      const e = this.eng, run = e.w > 30, wind = this.on && power && !run;
      if (run && e.starter) { e.starter = 0; this.clank.hit(0.05, 700, 4, 0.001, 0.05); } // the engine has overtaken it, the claws let go
      if (!wind && e.starter && this.fly < 1) e.starter = 0;
      this.fly += wind ? (FULL - this.fly) * dt / (e.starter ? 11 : 5) : -this.fly * dt / (run ? 0.7 : 8); this.spin = (this.spin || 0) + ((wind ? 1 : 0) - (this.spin || 0)) * dt / 0.7;
      // the turbine takes its time to follow the exhaust
      const flow = e.map * e.w / 262, want = turbo ? smooth(0.45, 1.25, flow) : 0.12 * smooth(0.3, 1.2, flow); this.boost += (want - this.boost) * dt / (want > this.boost ? 1.8 : 1.1);
      if (e.mags && (e.fuel || e.prime > 0.4) && e.w > 5 && e.lit > 0.03 && e.lit < 0.8 && Math.abs(this.rng.next()) < dt * 3.2) e.pop[Math.abs(this.rng.next()) * 8.9 | 0] += mix(0.03, 0.10, Math.abs(this.rng.next())); // petrol that missed its spark burns in the ring
      // Every turn of a cold engine shakes more petrol into vapour and oil out of the lower cylinders: after a few seconds of turning it catches for sure.
      const rich = e.prime > 0.5 ? 1 : e.fuel ? 0.2 : 0; this.ripe = !e.mags || !rich || e.w < 1 ? Math.max(0, this.ripe - dt * 0.4) : Math.min(5, this.ripe + dt * rich);
      e.rpmSet = mix(1200, 2500, this.ask) + TUNE[this.k] + 5 * this.drift.step(); e.step(dt, s); if (e.lit < 0.9) e.lit = Math.max(e.lit, 0.75 * smooth(0.8, 4.5, this.ripe));
    }
    render() {
      const { eng, sr, rng, out: [X, P, M], tmp } = this, p0 = eng.prop.pa * 3, tip = eng.w / TAU * 0.5625 * Math.PI * 3.53 / 340, rate = eng.w / TAU * 1.6875, slow = 1 - smooth(0.36, 0.68, tip); eng.render(B, this.out);
      // Slow blades: each one throws a gust and for a moment stands between you and the engine.
      const whoop = 0.013 * Math.pow(tip / 0.2, 1.5) * slow * smooth(0.008, 0.04, tip) / (1 + tip * 3), deep = 0.42 * slow * smooth(0.02, 0.08, tip), a0 = this.air, a1 = this.air = (1 + 1.9 * (1 - eng.lit)) * Math.exp(0.07 * this.gust[0].step() + 0.06 * this.gust[1].step()), loose = 1 + 1.3 * (1 - smooth(60, 190, eng.w)), b = this.boost, load = clamp(eng.map * eng.w / 390, 0, 1.1);
      if ((this.n++ & 3) === 0) {
        this.chop.shape(f => whoop * Math.exp(-0.30 * Math.pow(Math.log2(f / (170 + 900 * tip)), 2)));
        // what is left of the bangs after the turbine: hot gas rushing out of the waste gate and off the wheel
        this.gas.shape(f => 0.013 * Math.pow(load, 1.3) * (Math.exp(-0.22 * Math.pow(Math.log2(f / (800 + 400 * b)), 2)) + 2.2 * Math.exp(-0.40 * Math.pow(Math.log2(f / 120), 2)) + 0.35 * b * Math.exp(-0.7 * Math.pow(Math.log2(f / 4300), 2))));
      }
      tmp.fill(0); this.chop.add(tmp, 1, B); let p = p0; const dp = rate / sr;
      for (let j = 0; j < B; j++) { p += dp; const d = p - Math.floor(p) - 0.5, w = Math.exp(-d * d * 42), g = 1 + deep * (0.27 - w); P.buf[j] += tmp[j] * (0.12 + w * 1.6); X.buf[j] *= g * (a0 + (a1 - a0) * j / B); M.buf[j] *= g * loose; } // slow and hardly loaded, everything in the engine has play and rattles
      this.gas.add(X.buf, 1, B); const ts = 350 * (0.25 + 0.75 * Math.sqrt(load)) * (0.72 + 0.28 * b); // turns of the turbine per second, up to 21,000 a minute
      this.sing[0].add(X.buf, ts * 9, 0.0042 * load * load * (0.3 + b), 0.6, B); this.sing[1].add(X.buf, ts * 14.2, 0.0026 * load * load * (0.3 + b), 0.65, B);
      this.starter(M.buf); for (const q of [this.clunk, this.clank, this.rattle, this.squirt]) q.add(M.buf, B);
      X.raise(); P.raise(); M.raise();
    }
    // Inertia starter: the flywheel climbs smoothly, a rough grind of the same colour around it. Meshed, it growls and sags.
    starter(out) {
      const x = this.fly / FULL, g = Math.pow(x, 0.9) * smooth(0.02, 0.12, x) * (this.eng.w > 30 ? 0.5 : 1), rub = clamp(this.slip / 9000, 0, 1) * this.eng.starter; this.slip = 0; if (x < 0.004 && this.rg < 1e-6 && this.spin < 0.01) return;
      const f = WHINE * x, r = this.rng; for (const h of this.whine) h.t.add(out, Math.max(8, f * h.per), 0.019 * h.g * g * (1 + 0.7 * rub), h.haze, B);
      const m = 352 * (0.55 + 0.45 * this.spin); this.motor[0].add(out, m, 0.0026 * this.spin, 0.55, B); this.motor[1].add(out, m * 3, 0.0010 * this.spin, 0.65, B);
      const [a, b, c] = this.rasp; a.set(this.sr, Math.max(60, f * 1.6), 0.9); b.set(this.sr, 260 + f * 1.9, 0.8); c.set(this.sr, 700 + f * 6, 0.7); const to = 0.017 * g * (1 + 2.6 * rub), dg = (to - this.rg) / B; let q = this.rg;
      for (let j = 0; j < B; j++) { q += dg; const n = r.next(); a.run(n); b.run(n); c.run(n); out[j] += q * (a.bp * 1.2 + b.bp + c.bp * 0.42); } this.rg = to;
    }
    warm() { const e = this.eng; e.control('fuel', 1); e.run(); this.fly = 0; }
    look() { const e = this.eng, v = e.look(); return Object.assign(v, { inches: e.map * 29.53, wheel: this.fly / FULL * 100, meshed: !!e.starter, starter: e.starter, prime: e.prime, fuel: e.fuel, turbo: this.boost, pitch: v.running ? v.pitch : -this.fly / FULL, /* the drawing turns the flywheel by it */ smoke: v.smoke * (e.mags && (e.fuel || e.prime > 0.3) ? 1 : 0.2) }); }
  }

  F.planes.b17 = sim => {
    const sr = sim.sr, rng = new Rng(17), E = o => new Emitter(sr, o), eng = AT.map((_, k) => new Cyclone(sim, k));
    let power = 0, booster = 0, turbo = 0, brake = 0, tick = 0, count = 0, juice = 0, pump = 0, sag = 0;
    for (const e of eng) e.eng.control('fuel', 0); // mixture levers in idle cut-off
    // in the cockpit the inner propellers turn an arm's length behind your shoulders; the waist gunner sits behind all four, his window is open
    const em = [], room = (k, [g, lp, lfe], [g2, lp2, lfe2]) => { const s = Math.sign(AT[k][1]), far = k % 3 ? 1 : 0.62; return { cockpit: { g: g * far, lp, az: (k % 3 ? 1.75 : 2.0) * s, spread: 0.45, lfe, wet: 0.2 }, waist: { g: g2 * far, lp: lp2, az: (k % 3 ? 0.60 : 1.0) * s, spread: 0.5, lfe: lfe2, wet: 0.25 } }; };
    AT.forEach(([x, y, z], k) => {
      em.push(E({ name: 'exhaust', pos: [x - 3.3, y, z - 0.75], size: 1.2, lfe: 0.40, wet: 0.30, dir: (x, y, z) => 0.80 - 0.18 * x + 0.22 * Math.max(0, -z), inside: room(k, [0.42, 1500, 0.40], [0.55, 2600, 0.40]) }),
        E({ name: 'propeller', pos: [x, y, z], size: 2, lfe: 0.52, wet: 0.25, dir: x => 0.46 + 0.74 * Math.sqrt(Math.max(0, 1 - x * x)), inside: room(k, [0.95, 1300, 0.5], [0.55, 1900, 0.45]) }),
        E({ name: 'engine', pos: [x - 0.9, y, z], size: 1.3, wet: 0.15, dir: x => 0.82 + (x > 0 ? 0.34 : 0.22) * x, inside: room(k, [0.55, 3800], [0.4, 3400]) }));
    });
    const hull = E({ name: 'airframe', pos: [0, 0, 2.6], size: 12, lfe: 0.06, wet: 0.15, dir: () => 1, inside: { cockpit: { g: 1, lp: 3200, az: 0, spread: 1, lfe: 0.1 }, waist: { g: 1.9, lp: 5200, az: 1.4, spread: 1, lfe: 0.15 } } });
    const floor = E({ name: 'inverter', pos: [3.5, 0, 2], size: 1, wet: 0.2, dir: () => 0.55, inside: { cockpit: { g: 2.6, lp: 5000, az: 0, spread: 0.2 }, waist: { g: 0.5, lp: 1200, az: 0, spread: 0.3 } } }); em.push(hull, floor);
    const hum = [new Tone(sr, rng), new Tone(sr, rng), new Tone(sr, rng), new Tone(sr, rng)], wind = new NoiseBank(sr, rng, 60, 7000, 1, 1.0), relay = new Burst(sr, rng);
    const engine = n => eng[+n.slice(-1) - 1], cold = () => eng.filter(e => e.eng.w < 30);
    return {
      emitters: em, firstView: 'front', engines: eng,
      flyby: { from: 640, to: 700, speed: 80.6, height: 35, side: 0, slant: 0.20, climb: 0.04, ref: 34 },
      views: {
        front: { at: [17, 3.0, 0], ref: 11, facing: Math.PI },
        beside: { at: [4.5, 16.5, 0], ref: 7.5, facing: -Math.PI / 2 },
        behind: { at: [-21, 9, 0], ref: 15, facing: -0.35 },
        cockpit: { inside: true }, waist: { inside: true },
        runway: { at: [330, 40, 0], ref: 27, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 2.6, vr: 51, climb: 6, vmax: 92 },
      thrust: () => eng.reduce((a, { eng: e }) => a + clamp((e.map - 0.4) / 1.1, 0, 1.1) * clamp(e.w / 255, 0, 1), 0) / 4,
      brakes: () => brake,
      control(n, v) {
        if (n === 'warm') { power = booster = 1; for (const e of eng) e.warm(); }
        else if (n === 'apu') { if (!!v !== !!power) relay.hit(0.10, 420, 3, 0.001, 0.03, 0.7); power = v ? 1 : 0; }
        else if (n === 'booster') booster = v ? 1 : 0;
        else if (n === 'prime') { const c = cold(), e = c.find(e => e.eng.starter) || c.find(e => e.on) || c.sort((a, b) => b.fly - a.fly || a.k - b.k)[0]; if (e && booster && power) e.prime(); } // its selector points at the engine being started
        else if (n === 'turbo') turbo = v ? 1 : 0;
        else if (n === 'brake') brake = v;
        else if (n === 'mags' || n === 'throttle') for (const e of eng) e.eng.control(n, v);
        else if (n === 'rpm') for (const e of eng) e.ask = clamp(v, 0, 1);
        else if (/^starter\d$/.test(n)) engine(n).on = v ? 1 : 0;
        else if (/^mesh\d$/.test(n)) { if (v && power) engine(n).mesh(); }
        else if (/^(fuel|throttle)\d$/.test(n)) engine(n).eng.control(n.slice(0, -1), v);
      },
      settle() { for (const e of eng) e.eng.settle(); },
      step(dt, s) {
        tick++; const up = turbo || s.motion !== 'stand' || !!s.fly; // nobody takes off without them
        for (const e of eng) if ((tick + e.k) & 1) e.step(dt * 2, s, power, up);
        juice += (power - juice) * dt * 1.6; pump += (power * booster - pump) * dt * 2.2; sag += (power * eng.reduce((a, e) => a + (e.on && e.eng.w < 30 ? 1 - 0.6 * e.fly / FULL : 0), 0) - sag) * dt * 5;
      },
      render(len, s) {
        eng.forEach((e, k) => {
          const now = (tick + e.k) & 1; if (now) { for (let c = 0; c < 3; c++) e.out[c].ax = em[k * 3 + c].ax; e.render(); }
          for (let c = 0; c < 3; c++) em[k * 3 + c].buf.set(e.out[c].y.subarray(now ? 0 : B, now ? B : 2 * B));
        });
        // the inverter makes alternating current for the instruments; a starter makes it sag like a lamp when the fridge comes on
        const f = 400 * Math.max(0.05, juice) * (1 - 0.13 * Math.min(1.6, sag)); hum[0].add(floor.buf, f, 0.0030 * juice, 0.4, len); hum[1].add(floor.buf, f * 2, 0.0016 * juice, 0.45, len);
        hum[2].add(floor.buf, 95 + 85 * pump, 0.0045 * pump, 0.4, len); hum[3].add(floor.buf, (95 + 85 * pump) * 3.1, 0.0030 * pump, 0.45, len); relay.add(floor.buf, len);
        const v = (s.fly ? s.fly.f.speed : s.speed) / 80; if ((count++ & 7) === 0) wind.shape(q => 0.026 * v * v * v / (1 + Math.pow(q / 700, 1.2))); wind.add(hull.buf, 1, len);
      },
      state: () => ({ engines: eng.map(e => e.look()), apu: { n: power * 100, ready: !!power, on: !!power }, booster: !!booster, turbo: !!turbo, brake }),
    };
  };
})(FlightSound);
