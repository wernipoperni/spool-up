// Lockheed F-104G Starfighter: one General Electric J79-GE-11A in a slim tube, famous for the howl it makes at part throttle.
(F => {
  'use strict';
  const { clamp, mix, smooth, db, Rng, Wander, SVF, NoiseBank, Tone, Emitter, J79, AirCart, Burst, roarOf, drowned, lerp } = F;

  // The engine itself, its whistle, its start: see j79.js. 44.5 kN dry, 70.3 kN lit: thisdayinaviation.com, planesoffame.org; with 77 kg of air a second the
  // exhaust leaves at 580 and 895 m/s. Approach at 180 knots: globalmilitary.net and skybrary.aero. Lift-off at 190 knots: general knowledge, not looked up.
  // Howl: cool air that flows around the engine and mixes with the hot exhaust in the nozzle (916-starfighter.de, Q&A). Measured in films of a CF-104, a TF-104G
  // and flying displays: on the ground it sets in at 82 % rpm with 385 Hz, climbs with the shaft to 475 Hz at 87 %, then jumps to 650 to 705 Hz with a weak
  // line at half of that and is gone at 89 to 90 %; it makes up nearly all of the sound and lifts the total by 2 to 3 dB, the first overtone is 21 to 27 dB
  // weaker, its strength swings by 2 dB, its pitch by 0.3 %. In flight 740 to 860 Hz with lines at every half of that, the first overtone 11 dB weaker, faint
  // ahead of the aircraft and strongest behind it, at 560 to 600 km/h. Cart: 258 Hz and its multiples while it idles, up to 596 Hz within ten seconds, and a deep line at 115 Hz.
  // Estimated: the power at which it howls in flight, how the howl spreads to the sides, the steps of the afterburner, all sizes of the sources.
  const GE11 = {
    quick: 1.2, egt: [385, 590], rasp: 2100, tear: [0.12, 0.12, 0.30],
    jet: { speed: 580, peak: [172, 150, 112], hump: [0.60, 0.86], peak2: 540, finePeak: 2000, shift: [0.22, 0.52] },
    ab: { speed: 895, gain: 5.4, delay: 0.35 },
    lv: { rows: 0.024, breath: 0.0215, dry: 0.019, rasp: 0.16, shake: 0.012, growl: 0.034, fine: 0.097, jet: 0.128, light: 0.10, abBang: 0.34, kick: 0.20, air: 0.80 },
  };
  const LOW = [[0.80, 372], [0.82, 385], [0.825, 394], [0.831, 403], [0.836, 415], [0.84, 429], [0.845, 437], [0.852, 456], [0.865, 471], [0.88, 480]], HIGH = [[0.85, 640], [0.86, 650], [0.887, 671], [0.90, 705]], FAST = [[0.76, 715], [0.80, 745], [0.93, 860]];

  // Three ways to howl: the low one, the high one it jumps to, and the one in flight. [multiple of the pitch, dB]
  const MODES = [[[1, 0], [2, -24], [3, -34]], [[1, 0], [0.5, -15], [1.5, -23], [2, -20]], [[1, 0], [2, -11], [0.5, -17], [1.5, -17], [3, -19], [2.5, -24]]];
  class Howl {
    constructor(sr, rng) { const W = s => new Wander(rng, sr, s); this.sr = sr; this.r = rng; this.mode = 0; this.s = [0, 0, 0]; this.hz = [385, 650, 760]; this.t = MODES.map(m => m.map(() => new Tone(sr, rng))); this.air = MODES.map(() => new SVF()); this.g = [0, 0, 0]; this.slow = W(1.1); this.quick = W(0.05); this.pitch = W(0.45); this.shiver = W(0.05); }
    step(dt, n, ab, speed) {
      if (speed > 80) this.mode = 2; else if (this.mode === 2) this.mode = n > 0.865 ? 1 : 0; else if (n > 0.873) this.mode = 1; else if (n < 0.860) this.mode = 0;
      const want = [smooth(0.810, 0.824, n), 1 - smooth(0.886, 0.902, n), smooth(0.755, 0.80, n) * (1 - smooth(0.93, 0.965, n)) * (1 - clamp(ab * 4, 0, 1))];
      for (const k of [0, 1, 2]) { const w = k === this.mode ? want[k] : 0; this.s[k] += (w - this.s[k]) * (1 - Math.exp(-dt / (w > this.s[k] ? 0.16 : 0.24))); this.hz[k] = lerp([LOW, HIGH, FAST][k], n); }
    }
    get level() { return Math.max(...this.s); }
    render(out, level, len) {
      const a = Math.exp(0.08 * this.slow.step() + 0.04 * this.quick.step()), b = 1 + 0.0012 * this.pitch.step() + 0.0013 * this.shiver.step(), { sr } = this;
      MODES.forEach((m, k) => {
        const f = this.hz[k] * b, g = level[k] * this.s[k] * a; m.forEach(([n, v], i) => this.t[k][i].add(out, f * n, g * db(v), i ? 0.35 : 0.13, len));
        const q0 = this.g[k], q1 = this.g[k] = g * 0.16 * Math.sqrt(3 * 5 * sr / Math.PI / f), d = (q1 - q0) / len; if (q0 + q1 < 1e-6) return; // the breath that makes it, in the same pitch
        const F2 = this.air[k].set(sr, f, 5); let q = q0; for (let j = 0; j < len; j++) { q += d; F2.run(this.r.next() * q); out[j] += F2.bp; }
      });
    }
  }

  F.planes.f104 = sim => {
    const sr = sim.sr, rng = new Rng(104), E = o => new Emitter(sr, o), T = () => new Tone(sr, rng), N = (lo, hi, oct = 1.1, q = 1.2) => new NoiseBank(sr, rng, lo, hi, oct, q), hit = () => new Burst(sr, rng), hill = (f, mid, w) => Math.exp(-w * Math.pow(Math.log2(f / mid), 2));
    const e = new J79(sim, GE11), wayOut = roarOf(133, 15, e.o), howl = new Howl(sr, rng), voice = [0.068, 0.052, 0.130];
    const cart = new AirCart(sim, { hz: 596, idle: 0.433, up: 5, wind: 10, level: 0.0060, noise: 0.55, lines: [[0.193, -4, 3, 0.10], [1, -7, -7, 0.10], [2, 0, 1, 0.12], [3, 2, 3, 0.12], [4, 0, -5, 0.15], [5, -6, -5, 0.15], [6, -6, -13, 0.15], [7, -5, -15, 0.15]] });
    const pit = (g, lp, az, spread, lfe) => ({ cockpit: { g, lp, az, spread, lfe, wet: 0.12 } }), flying = s => s.fly ? s.fly.f.speed : s.motion === 'stand' ? 0 : s.speed;
    const inlet = E({ name: 'intakes', pos: [1.4, 0, 1.9], size: 1.7, lfe: 0.05, wet: 0.16, dir: drowned(x => 0.52 + 0.48 * smooth(-0.75, 0.5, x), e, 7), shade: () => 7000, inside: pit(0.34, 1900, Math.PI, 0.8, 0.05) });
    const nozzle = E({ name: 'nozzle', pos: [-7.8, 0, 1.8], size: 1.1, lfe: 0.20, wet: 0.18, dir: x => 0.42 - 0.58 * x, inside: pit(0.34, 440, Math.PI, 0.6, 0.3) });
    const moan = E({ name: 'howl', pos: [-7.6, 0, 1.8], size: 1.4, lfe: 0.03, wet: 0.24, dir: x => sim.fly ? 0.16 + 0.84 * smooth(0.75, -0.45, x) : 0.42 + 0.58 * smooth(0.8, -0.3, x), inside: pit(0.26, 900, Math.PI, 0.5, 0.03) });
    const hose = E({ name: 'air cart', pos: [-1.5, 6.4, 0.9], size: 1.3, lfe: 0.06, wet: 0.2, dir: () => 1, inside: pit(0.22, 1100, 2.2, 0.4, 0.05) });
    const gear = E({ name: 'wheels', pos: [-0.8, 0, 0.4], size: 3.5, lfe: 0.32, wet: 0.14, dir: () => 1, inside: pit(0.8, 900, Math.PI, 0.7, 0.35) });
    const air = E({ name: 'airframe', pos: [0, 0, 2], size: 8, lfe: 0.12, wet: 0.1, dir: () => 1, inside: pit(1.3, 3200, 0, 1, 0.15) });
    const pod = E({ name: 'cockpit', outside: false, inside: pit(1, 9000, 0, 0.9, 0.04) });
    const jets = [{ pos: [-12, 0, 1.9], size: 5, lfe: 0.58, wet: 0.26, big: wayOut.big, fine: wayOut.fine, split: wayOut.split, now: e.now, inside: pit(0.40, 260, Math.PI, 0.8, 0.45) }];
    const cool = N(120, 11000), wind = N(30, 9000), roll = N(25, 1200, 1.2), skid = N(500, 5000, 2, 3), hum = [T(), T()], land = hit(), joint = hit(), relay = hit();
    let crank = 0, set = 0, reheat = 0, brake = 0, live = 0, count = 0, was = '', squeal = 0, road = 0;

    return {
      emitters: [inlet, nozzle, moan, hose, gear, air, pod], jets, firstView: 'beside', engines: [e], cart,
      // the pass people remember: fast, part throttle, and the howl when it is already past
      flyby: { from: 1250, to: 1900, speed: 166.7, height: 60, side: 0, slant: 0.24, climb: 0.05, ref: 60 },
      views: {
        beside: { lift: 5, at: [-5, 12.5, 0], ref: 15, facing: -Math.PI / 2 },
        front: { lift: 8, at: [18, 3.4, 0], ref: 17, facing: Math.PI },
        behind: { at: [-40, 16, 0], ref: 28, facing: -0.44 },
        cockpit: { inside: true },
        runway: { at: [380, 48, 0], ref: 48, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 7.4, vr: 98, climb: 48, vmax: 350, pays: true },
      thrust: () => Math.pow(e.n1, 2) * (0.63 + 0.37 * e.ab) - (sim.motion === 'air' ? 9.81 / 7.4 * sim.rise / Math.max(30, sim.speed) : 0),
      brakes: () => brake,
      control(n, v) {
        if (n === 'throttle' || n === 'throttle1') set = clamp(v, 0, 1);
        else if (n === 'reheat' || n === 'reheat1') reheat = v;
        else if (n === 'apu') { if (!!v !== cart.on) relay.hit(0.05, v ? 480 : 390, 1.5, 0.001, 0.035, 0.7); cart.on = !!v; }
        else if (n === 'fuel' || n === 'fuel1') e.fuel = !!v;
        else if (n === 'starter' || n === 'starter1') crank = v && cart.ready && e.n2 < e.o.cutout ? 1 : 0;
        else if (n === 'brake') brake = v;
        else if (n === 'warm') { cart.on = false; crank = 0; e.warm(); live = 1; }
      },
      settle() { e.lever = set; e.abWant = reheat; e.settle(); }, // it flies past with the power the lever says: that decides whether it howls
      step(dt, s) {
        if (!cart.on) crank = 0; cart.want = crank; cart.step(dt); const pulled = e.starter = !!crank && (cart.blows || e.starter);
        e.lever = set; e.abWant = e.light(reheat, dt); e.step(dt, s); if (pulled && !e.starter) crank = 0; // at 42 % the air goes off
        howl.step(dt, e.running ? e.n2 : 0, e.ab, flying(s)); live = clamp(live + (cart.on || e.running ? dt / 1.5 : -dt / 2), 0, 1);
        if (was === 'air' && s.motion === 'roll') { land.hit(0.36, 50, 1, 0.006, 0.14, 0.5); squeal = 1; } was = s.motion; squeal = Math.max(0, squeal - dt / 0.5);
        if (s.motion === 'roll' && s.speed > 4) { road += s.speed * dt / 11; if (road > 1) { road -= 1; joint.hit(0.05 * clamp(s.speed / 60, 0.2, 1), 54, 1.1, 0.004, 0.05, 0.6); } }
      },
      render(len, s) {
        e.render(len, inlet.buf, nozzle.buf); howl.render(moan.buf, voice, len);
        if (s.view !== 'runway' && !s.fly) cart.render(len, hose.buf); // it does not come along
        const speed = flying(s), flow = speed / 100, run = e.running ? 1 : 0;
        if ((count++ & 7) === 0) {
          cool.shape(f => (0.004 * live + 0.016 * run) * hill(f, 1250, 0.13)); wind.shape(f => 0.024 * flow * flow * (hill(f, 900, 0.22) + 0.5 * hill(f, 220, 0.4))); skid.shape(f => 0.11 * squeal * hill(f, 1500, 1.6));
          roll.shape(f => (s.motion === 'roll' ? 0.050 * clamp(flow, 0, 1.2) : 0) * hill(f, 90, 0.25));
        }
        cool.add(pod.buf, 1, len); wind.add(air.buf, 1, len); roll.add(gear.buf, 1, len); skid.add(gear.buf, 1, len); land.add(gear.buf, len); joint.add(gear.buf, len); relay.add(hose.buf, len);
        hum[0].add(pod.buf, 400, 0.0048 * live, 0.05, len); hum[1].add(pod.buf, 1200, 0.0016 * live, 0.10, len);
      },
      state: () => ({ engines: [Object.assign(e.state(), { starter: !!crank })], apu: { n: cart.n * 100, ready: cart.ready, on: cart.on }, blows: cart.blows, howl: howl.level, tone: howl.mode, brake }),
    };
  };
})(FlightSound);
