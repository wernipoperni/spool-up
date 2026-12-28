// Hawker Siddeley Harrier GR.3: one Rolls-Royce Pegasus 103 that breathes through two short intakes and blows through four turning nozzles.
(F => {
  'use strict';
  const { clamp, mix, smooth, db, Rng, Wander, Allpass, NoiseBank, Tone, Lobe, LARGE, FINE, Emitter, Sim, Turbofan, Burst, lerp, roarOf, drowned } = F;

  // Sources: Wikipedia, Pegasus (3 fan stages and 8 high pressure stages on shafts that turn against each other, 2 + 2 turbine stages, 432 lb of air a second, 60 % of it through the
  // front nozzles, rear nozzles at about 650 C, starter turbine on top of the engine, water injection for the lift ratings) and Harrier (nozzles 0 to 98 degrees, blow-in doors, runway take-off
  // in 300 m, nozzles lowered at about 65 knots for a short one, 14.27 x 7.75 m, 6,139 kg empty, 1,176 km/h at sea level); all-aero.com (Mk 103: 21,500 lb of thrust); NASA report on the
  // YAV-8B (hover stop at 82 degrees, throttle slammed from 55 to 100 %); migflug.com (nozzles moved by one air motor, shafts and chains; puffer jets at nose, tail and wing tips);
  // artnalls.com, owner of a Sea Harrier (starter first, fuel once the engine turns, the blow-in doors are sucked open).
  // Measured in a film of XV808 starting from cold: the whole course of the start, every pitch and strength in it, colour of the starter and of the air at idle. The lines at idle fit one
  // shaft of 26.25 turns a second with fan stages of 26, 45 and 46 blades within 0.5 Hz: 26 x 1, 2, 3 = 683, 1,365, 2,048 Hz, 45 x 1, 2, 3 = 1,181, 2,363, 3,544 Hz, 46 x 1, 2 = 1,208,
  // 2,415 Hz, sums 116 = 45 + 45 + 26 and so on; all others are the first high pressure stage (4,074 Hz) plus or minus those numbers. The faint line in a film of a Sea Harrier in the hover,
  // 2,836 Hz, is then the 26 blades at 6,540 rpm: that is where 100 % = 6,500 rpm comes from. Colour of the hover: two more films. The starter is turned to 2.3 s by its motor alone, then
  // dragged up for three seconds while the igniter ticks, and lights at 5.3 s.
  // Worked out: jets of about 370 (cold) and 580 m/s (hot), thrust 1.22 times the weight at 8 t, speed at which the wing carries everything (68 m/s), nozzle angle at every speed.
  // Estimated, nothing published: speed of the high pressure shaft (only blades times speed is measured, 42 x 97 Hz), turbine blades, JPT at idle, fuel at 15 %, how fast the nozzles turn,
  // sound of their drive, of the puffers and doors, the ground sheet of the jets, every height and time of the vertical take-off.
  const PEGASUS = {
    rpm1: 6500, rpm2: 10600, idle2: 0.549, max1: 1.0, max2: 1.0,
    map: [[0, 0], [0.16, 0.008], [0.24, 0.05], [0.337, 0.122], [0.386, 0.160], [0.44, 0.186], [0.485, 0.207], [0.528, 0.230], [0.549, 0.2425], [0.65, 0.36], [0.75, 0.52], [0.85, 0.72], [0.93, 0.88], [1.0, 1.0]],
    fan: { blades: 26, dia: 1.22 }, booster: 0, core: { blades: [42, 74], mix: [1, 0.4] }, turbine: [78, 91], gear: 31,
    starter: { ratio: 5, blades: 11, teeth: 25 }, motor: 0, motorTau: 14.8, cutout: 0.337, minFuel: 0.13, lightDelay: 3.0,
    spool: 0.036, accel: 0.115, decel: 0.12, leverCurve: 0.62, fanLag: 0.36, coast: 6, drag: 0.085, egt: [430, 650],
    jet: { speed: 580, peak: [150, 118], hump: [1.9, 3.0], peak2: 820, finePeak: 2100, shift: [0.24, 0.24] },
    lv: { fan: 0, buzz: 0.016, booster: 0, core: 0, shaft: 0.005, inlet: 0.030, starter: 0, growl: 0.022, fine: 0.178, jet: 0.142, turbine: 0.007, light: 0.085, abBang: 0, howl: 0 },
  };
  // the measured lines: [times the fan shaft, times the first high pressure stage, dB against the strongest]
  const LINES = [[45, 0, 0], [52, 0, -9], [26, 0, -12], [116, 0, -14], [90, 0, -16], [135, 0, -19], [46, 0, -20], [71, 0, -23], [78, 0, -24],
    [0, 1, -1], [-26, 1, -10], [-19, 1, -13], [26, 1, -17], [78, 1, -18], [0, 2, -19], [-45, 2, -19], [45, 2, -21], [71, 1, -22], [-52, 1, -22], [52, 2, -24]];
  const IDLE_AIR = [[5.98, -15], [6.97, -13], [7.97, -11], [8.97, -9], [9.97, -7], [10.97, -7], [11.97, -2], [12.97, -3], [14, -12]]; // noise between the lines at idle, dB per octave over log2 of the pitch
  const HOVER = 82 * Math.PI / 180, STRONG = 1.22, WING = 68, G = 9.81; // hover stop, thrust over weight, speed at which the wing carries the aircraft

  // --- the starter on top of the engine: an electric motor, dragged by it a small gas turbine, and once that burns a hot rush louder than the big engine at idle ---
  const RUSH = [[62, -22], [79, -17], [99, -13], [125, -11], [157, -10], [198, -9], [250, -6], [315, 0], [397, 0], [500, -1], [630, -1], [794, -3], [1000, -6], [1260, 0], [1587, -3], [2000, -5], [2520, -7], [3175, -1], [4000, -1], [5040, -5], [6350, -5], [8000, -6], [10079, -10], [12699, -10]].map(([f, v]) => [Math.log2(f), v]);
  class GasStarter {
    constructor(sim, rng) {
      const sr = sim.sr, T = () => new Tone(sr, rng), K = () => new Burst(sr, rng); this.r = rng; this.t = 0; this.s = 0; this.hot = 0; this.lit = this.on = false; this.motor = 0; this.tick = 0; this.count = 0;
      this.hum = [T(), T(), T()]; this.whine = [T(), T(), T(), T()]; this.rush = new NoiseBank(sr, rng, 62, 13000, 3, 3.2); this.puff = new Lobe(sr, rng, LARGE, 0.05, 0.4); this.relay = K(); this.spark = K(); this.boom = K(); this.boom2 = K(); this.waft = [0.08, 0.6].map(s => new Wander(rng, sr, s));
    }
    get n() { return this.s / 2.8; }
    step(dt, on) {
      if (on && !this.on) { this.t = 0; this.relay.hit(0.05, 640, 1.3, 0.001, 0.03, 0.7); } this.on = on;
      if (on) {
        const was = this.t, t = this.t += dt; if (was < 2.3 && t >= 2.3) this.relay.hit(0.06, 900, 1.0, 0.001, 0.035, 0.8);
        if (t > 2.3 && !this.lit) this.s += (1.03 - this.s) / 0.8 * dt; // dragged along
        if (t > 2.9 && t < 9 && (this.tick -= dt) < 0) { this.tick = 0.47; this.spark.hit(0.055, 3600, 0.7, 0.0003, 0.006); }
        if (!this.lit && t > 5.35) { this.lit = true; this.boom.hit(0.085, 125, 0.6, 0.05, 0.35, 0.7); this.boom2.hit(0.05, 600, 0.5, 0.10, 0.6); }
        if (this.lit) this.s = Math.min(2.8, this.s + (0.16 + 0.13 * (this.s - 1)) * dt);
      } else { this.lit = false; this.s = Math.max(0, this.s - (this.s * 0.75 + 0.02) * dt); this.tick = 0; }
      const run = on && (!this.lit || this.t < 7) ? 1 : 0; this.motor += (run - this.motor) * dt * (run ? 9 : 1.6);
      const want = this.lit ? lerp([[1, 0.12], [1.17, 0.42], [1.49, 0.68], [2, 0.9], [2.8, 1]], this.s) : 0; this.hot += (want - this.hot) * dt * (this.lit ? 3 : 1.5);
    }
    render(out, len) {
      const m = this.motor, s = this.s, g = this.hot, f = this.t < 2.3 ? mix(652, 674, smooth(0.1, 1.6, this.t)) : mix(604, 632, smooth(2.3, 5, this.t)), k = 0.013 * m;
      this.hum[0].add(out, f * (0.2 + 0.8 * Math.min(1, m * 1.4)), k, 0.10, len); this.hum[1].add(out, f / 2, k * 0.17, 0.15, len); this.hum[2].add(out, f * 2, k * 0.20, 0.20, len);
      // blades of the small turbine: at full speed they are above everything an ear can hear
      const q = 0.010 * Math.min(1, s * 1.2) * (1 + 0.5 * g); [[2150, 0.35], [4150, 0.5], [7000, 1], [8500, 0.35]].forEach(([hz, v], i) => this.whine[i].add(out, hz * s, q * v * (1 - smooth(11000, 16000, hz * s)) * (1 - 0.9 * smooth(1.7, 2.6, s)), 0.35, len));
      if ((this.count++ & 7) === 0) this.rush.shape(hz => 0.0190 * g * db(lerp(RUSH, Math.log2(hz)))); if (g > 1e-4 || this.rush.g[5] > 1e-6) this.rush.add(out, Math.exp(0.10 * this.waft[0].step() + 0.07 * this.waft[1].step()), len);
      this.puff.add(out, 95, 0.006 * g, 0.25); for (const b of [this.relay, this.spark, this.boom, this.boom2]) b.add(out, len);
    }
  }

  F.planes.harrier = sim => {
    const sr = sim.sr, rng = new Rng(808), E = o => new Emitter(sr, o), T = () => new Tone(sr, rng), W = s => new Wander(rng, sr, s), N = (lo, hi, oct = 1.1, q = 1.2) => new NoiseBank(sr, rng, lo, hi, oct, q), hit = () => new Burst(sr, rng), hill = (f, mid, w) => Math.exp(-w * Math.pow(Math.log2(f / mid), 2)), two = f => [0, 1].map(f);
    const e = new Turbofan(sim, Object.assign({}, PEGASUS)), gts = new GasStarter(sim, rng), wayOut = roarOf(136, 10, PEGASUS);
    const pit = (g, lp, az, spread, lfe) => ({ cockpit: { g, lp, az, spread, lfe, wet: 0.12 } });
    let battery = false, brake = 0, wish = 0, angle = 0, moved = 0, kind = 'up', auto = false, tested = false, place = '', live = 0, road = 0, was = '', doors = 0, rattle = 0, count = 0;

    const under = dir => (x, y, z) => dir(x) * (1 - 0.35 * z * z);
    const em = {
      intakes: E({ name: 'intakes', pos: [3.1, 0, 1.8], size: 3.2, lfe: 0.03, wet: 0.16, dir: under(drowned(x => 0.30 + 0.48 * smooth(-0.6, 0.5, x), e, 8)), inside: pit(0.42, 1900, Math.PI, 0.7, 0.05) }),
      starter: E({ name: 'starter turbine', pos: [1.2, 0, 2.7], size: 1.4, lfe: 0.10, wet: 0.20, dir: () => 1, inside: pit(0.40, 1500, Math.PI, 0.4, 0.10) }),
      coldL: E({ name: 'front nozzle', pos: [1.0, 1.3, 1.5], size: 1.6, lfe: 0.06, wet: 0.18, dir: (x, y) => 0.55 + 0.45 * y, inside: pit(0.26, 900, 2.2, 0.4, 0.05) }),
      coldR: E({ name: 'front nozzle', pos: [1.0, -1.3, 1.5], size: 1.6, lfe: 0.06, wet: 0.18, dir: (x, y) => 0.55 - 0.45 * y, inside: pit(0.26, 900, -2.2, 0.4, 0.05) }),
      hotL: E({ name: 'rear nozzle', pos: [-1.2, 1.2, 1.4], size: 1.6, lfe: 0.22, wet: 0.18, dir: (x, y) => 0.60 - 0.20 * x + 0.30 * y, inside: pit(0.32, 420, 2.8, 0.5, 0.30) }),
      hotR: E({ name: 'rear nozzle', pos: [-1.2, -1.2, 1.4], size: 1.6, lfe: 0.22, wet: 0.18, dir: (x, y) => 0.60 - 0.20 * x - 0.30 * y, inside: pit(0.32, 420, -2.8, 0.5, 0.30) }),
      sheet: E({ name: 'jets on the ground', pos: [-0.2, 0, 0.3], size: 20, lfe: 0.75, wet: 0.16, dir: () => 1, inside: pit(0.42, 300, Math.PI, 1, 0.6) }),
      nose: E({ name: 'puffer', pos: [6.4, 0, 1.4], size: 0.6, wet: 0.2, inside: pit(0.40, 2600, 0, 0.3, 0) }), tail: E({ name: 'puffer', pos: [-8.2, 0, 1.9], size: 0.6, wet: 0.2, inside: pit(0.05, 900, Math.PI, 0.3, 0) }),
      tipL: E({ name: 'puffer', pos: [-1.6, 3.8, 1.8], size: 0.6, wet: 0.2, inside: pit(0.12, 1400, 1.9, 0.3, 0) }), tipR: E({ name: 'puffer', pos: [-1.6, -3.8, 1.8], size: 0.6, wet: 0.2, inside: pit(0.12, 1400, -1.9, 0.3, 0) }),
      wheels: E({ name: 'wheels', pos: [-0.5, 0, 0.4], size: 4, lfe: 0.30, wet: 0.12, inside: pit(0.8, 900, Math.PI, 0.7, 0.4) }),
      air: E({ name: 'airframe', pos: [0, 0, 1.8], size: 9, lfe: 0.12, wet: 0.1, inside: pit(1.2, 3200, 0, 1, 0.12) }),
      pod: E({ name: 'cockpit', outside: false, inside: pit(1, 9000, 0, 0.9, 0.04) }),
    };

    // Four jets. noz: where the nozzle sits, len: how far down the jet most of the noise is made, out: where its sheet lies once it hits the ground.
    const view = { up: 0, near: 0, c: 1, s: 0 }, at = [0, 0, 0];
    const bend = (chi, j) => { const x = Math.acos(clamp(Math.cos(chi / 57.29578) * view.c + j.uz * view.s, -1, 1)) * 57.29578; return mix(x, 98, 0.9 * view.near); }; // angle from the line of thrust instead of from the nose; on the ground the jets run out to all sides
    const jets = [[1.0, 1.25, 1.5, 3.2, 4.8, 3.0, 0], [1.0, -1.25, 1.5, 3.2, 4.8, -3.0, 0], [-1.2, 1.15, 1.4, 5.5, -6.0, 2.6, 1], [-1.2, -1.15, 1.4, 5.5, -6.0, -2.6, 1]].map(([x, y, z, l, gx, gy, hot], i) => {
      const j = { noz: [x, y, z], l, out: [gx, gy], hot, uz: 0, pos: [x, y, z], size: 5, lfe: hot ? 0.40 : 0.26, wet: 0.26, now: new Float64Array(8), life: [W(0.05), W(0.4)], inside: { cockpit: { g: hot ? 1.0 : 0.85, lp: hot ? 340 : 620, az: (hot ? 2.7 : 1.9) * Math.sign(y), spread: 0.55, lfe: hot ? 0.5 : 0.3, wet: 0.12 } } };
      j.big = (chi, v) => wayOut.big(bend(chi, j), v); j.fine = (chi, v) => wayOut.fine(bend(chi, j), v); j.split = (chi, v, o, a) => wayOut.split(bend(chi, j), v, o, a); return j;
    });

    const lines = LINES.map(T), fan = new Float32Array(128), core = new Float32Array(128), exit = new Float32Array(128), other = [211, 547].map((n, i) => new Allpass(n, i ? -0.55 : 0.55));
    const breath = N(45, 11000), sheet = N(34, 9500, 1.2, 1.1), hiss = [em.nose, em.tail, em.tipL, em.tipR].map((o, i) => ({ o, l: new Lobe(sr, rng, FINE, 0.02, 0.3), w: W(0.22 + 0.05 * i), g: 0 })), cool = N(150, 10000), wind = N(30, 9000), roll = N(30, 1200, 1.2);
    const chain = new Lobe(sr, rng, FINE, 0.015, 0.2), motor = T(), hum = [T(), T()], lap = [W(0.06), W(0.5)], shake = [new Lobe(sr, rng, LARGE, 0.12, 0.9), new Lobe(sr, rng, LARGE, 0.07, 0.6)];
    const relay = hit(), clack = [hit(), hit(), hit()], land = hit(), joint = hit(), stop = hit();

    const power = () => STRONG * e.n1 * e.n1, leverFor = n1 => { let a = 0, b = 1; for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (lerp(PEGASUS.map, mix(PEGASUS.idle2, 1, Math.pow(m, PEGASUS.leverCurve))) < n1) a = m; else b = m; } return b; };
    const lift = v => Math.min(1, (v / WING) ** 2), need = v => Math.min(HOVER, Math.atan2(1 - lift(v), 0.12 + 0.85 * (v / 300) ** 2)) * (1 - smooth(WING - 6, WING, v)); // what the wing doesn't carry yet, the nozzles have to
    const HANG = leverFor(Math.sqrt(1.005 / STRONG / Math.sin(HOVER))), AFT = [[0, 74], [12, 66], [25, 55], [40, 40], [55, 22], [68, 0]];

    // The shared core knows wheels only. With the nozzles at the hover stop it rises on its jets, hangs, then the pilot eases the lever forward and it slides away.
    const fly = { t: 0, high: 0, vz: 0, go: false };
    sim.move = dt => {
      const p = sim.now, begin = sim.motion === 'roll' && fly.t === 0 && !sim.speed; if (sim.fly || sim.motion === 'stand') { fly.t = fly.high = fly.vz = 0; fly.go = false; return Sim.prototype.move.call(sim, dt); }
      if (begin) kind = wish > 0.85 ? 'up' : wish > 0.25 ? 'short' : 'roll'; if (kind !== 'up') { fly.t += dt; return Sim.prototype.move.call(sim, dt); }
      fly.t += dt; const v = sim.speed, th = angle * HOVER, push = power(), room = (push * Math.sin(th) + lift(v) - 1) * G;
      if (p[2] > 12) fly.high += dt; if (fly.high > 5.5) fly.go = true; // it hangs there for about five seconds
      const weak = fly.go ? 1 - smooth(0.05, 0.35, push) : 0, up = smooth(35, 95, v) * 36; // without thrust height costs speed, and the pilot lowers the nose and glides
      const climb = fly.go ? mix(up, Math.min(up, -0.1 * v), weak) : clamp((17 - p[2]) * 0.55, -2, 5); fly.vz += Math.min(clamp((climb - fly.vz) * 1.5, -5, 6), room) * dt; p[2] += fly.vz * dt;
      if (p[2] <= 0) { if (fly.vz < -0.8) land.hit(0.20 * Math.min(1, -fly.vz / 3), 55, 1, 0.006, 0.12, 0.5); p[2] = 0; fly.vz = 0; } sim.motion = p[2] > 0.25 ? 'air' : 'roll';
      sim.speed = fly.go ? Math.max(0, v + (push * Math.cos(th) * G - 12 * (v / 290) ** 2 - weak * G * fly.vz / Math.max(30, v)) * dt) : 0; p[0] += sim.speed * dt; sim.gearUp = Math.min(1, sim.gearUp + (v > 45 ? dt / 6 : 0)); sim.hi = (sim.hi + 1) & 2047; sim.hist.set(p, sim.hi * 3);
    };

    const FIELD = { up: { at: [58, 22, 0], ref: 54, facing: Math.atan2(-22, -58) }, roll: { at: [230, 45, 0], ref: 60, facing: -Math.PI / 2 } };
    const self = {
      emitters: Object.values(em), jets, firstView: 'beside', engines: [e],
      // slower than any wing can carry it: 49 knots, seven eighths of the weight hang on the jets
      flyby: { from: 260, to: 340, speed: 25, height: 35, side: 0, slant: 0.18, climb: 0.03, ref: 42 },
      views: {
        beside: { trim: -1.5, at: [2, 13, 0], ref: 13, facing: -Math.PI / 2 },
        front: { trim: 1, lift: 6, at: [17, 4, 0], ref: 10.5, facing: Math.PI },
        behind: { trim: -3, at: [-26, 12, 0], ref: 19, facing: -0.44 },
        cockpit: { inside: true },
        runway: Object.assign({ trim: -2.5, fall: 1.15 }, FIELD.up), flyby: { fall: 0.85 },
      },
      perf: { accel: 10.5, vr: 70, climb: 34, vmax: 290 }, // for the take-offs on wheels: about 1 g, 300 m
      thrust: () => e.n1 * e.n1 * Math.cos(angle * HOVER), brakes: () => brake,
      control(n, v) {
        if (n === 'throttle' || n === 'throttle1') e.set = clamp(+v, 0, 1);
        else if (n === 'nozzles') wish = clamp(+v, 0, 1);
        else if (n === 'apu') { if (!!v !== battery) relay.hit(0.06, 420, 1.2, 0.001, 0.035, 0.7); battery = !!v; }
        else if (n === 'brake') brake = +v;
        else if (n === 'starter1') e.starter = !!v && battery;
        else if (n === 'fuel1') e.fuel = !!v;
        else if (n === 'warm') { battery = true; e.warm(); e.starter = false; angle = wish; live = 1; doors = 9; }
      },
      settle() { e.lever = e.set || 0; e.settle(); angle = sim.fly ? need(sim.fly.f.speed) / HOVER : wish; },
      step(dt, s) {
        const n = e.n2, o = e.o; auto = !!s.fly || s.motion !== 'stand';
        if (place !== s.view) { place = s.view; if (place === 'runway' && s.motion === 'stand') { kind = wish > 0.85 ? 'up' : wish > 0.25 ? 'short' : 'roll'; Object.assign(self.views.runway, FIELD[kind === 'up' ? 'up' : 'roll']); } } // a hovering jet is watched from close up, a rolling one from beside the runway
        self.perf.vr = kind === 'short' ? 43 : 70;

        // the lever for the power: full to get off the ground, trimmed to hang, full again to leave
        const hang = kind === 'up' && s.motion === 'air' && !fly.go && s.now[2] > 9; e.lever = Math.min(e.set || 0, hang ? HANG : 1);
        o.motor = 0.36 * smooth(1.5, 2.3, gts.s); const turned = e.starter; e.step(dt, s); if (turned) e.valve.on = false; gts.step(dt, e.starter);
        // the way up to idle follows the film, a fifth faster: quick while the starter still helps, a breath when it lets go, then slower and slower
        if (e.lit && n < o.idle2 * 0.985 && (e.lever < 0.03 || n < o.idle2 * 0.93)) e.n2 = n + Math.min(e.starter ? 0.029 : mix(0.011, 0.024, smooth(0.345, 0.40, n)), (o.idle2 * 1.004 - n) / 4.5) * (1 - 0.6 * e.hot) * dt;

        // where the nozzles go: with the lever, in the air where the speed wants them
        let goal = wish, fast = 0.95; // full travel in about a second
        if (s.fly) goal = need(s.fly.f.speed) / HOVER; else if (s.motion !== 'stand') { if (kind === 'up') { if (fly.go) { goal = lerp(AFT, s.speed) / 82; fast = 0.30; } else goal = 1; } else goal = s.motion === 'air' ? Math.min(wish, need(s.speed + 6) / HOVER) : s.speed > self.perf.vr - 2 ? wish : Math.min(wish, 0.12); }
        const old = angle, able = e.n2 > 0.4 || s.fly ? 1 : 0; angle += clamp(goal - angle, -fast * dt, fast * dt) * able; const rate = Math.abs(angle - old) / dt; if (moved > 0.2 && rate < 0.02) stop.hit(0.05, 330, 1.2, 0.002, 0.04, 0.6); moved = rate; // no air pressure, no movement
        if (e.lit && angle > 0.85) tested = true; else if (!e.lit && e.n1 < 0.03) tested = false;

        // spring doors round the intakes: while it stands still the engine sucks them open one by one
        if (e.n1 > 0.07 + 0.016 * doors && doors < 9 && e.lit) { doors++; clack[doors % 3].hit(0.022 * (1 + 0.5 * rng.next()), 520 + 260 * rng.next(), 1.6, 0.0012, 0.020, 0.7); } if (e.n1 < 0.04) doors = 0;
        live = clamp(live + (battery ? dt / 1.2 : -dt / 2), 0, 1);
        if (was === 'air' && s.motion === 'roll' && kind !== 'up') land.hit(0.3, 50, 1, 0.006, 0.14, 0.5); was = s.motion;
        if (s.motion === 'roll' && s.speed > 3) { road += s.speed * dt / 7.5; if (road > 1) { road -= 1; joint.hit(0.05 * clamp(s.speed / 60, 0.15, 1.1), 52, 1.2, 0.004, 0.05, 0.6); } }

        // where the four jets are heard from
        const th = angle * HOVER, z = s.now[2]; view.c = Math.cos(th); view.s = Math.sin(th); view.near = view.s * view.s * Math.exp(-Math.max(0, z - 1) / 12);
        const V = self.views[s.view], ear = s.fly ? null : V && V.at; for (const j of jets) {
          const [x, y, h] = j.noz, reach = Math.min(j.l, view.s > 0.05 ? (h + z) / view.s : 99); j.pos[0] = mix(x - view.c * reach, j.out[0], view.near); j.pos[1] = mix(y * 1.2, j.out[1], view.near); j.pos[2] = mix(h - view.s * reach, 0.5, view.near);
          s.place(s.t - (j.d || 0), at); const dz = 1.7 - at[2] - j.pos[2]; let dx, dy; if (ear) { dx = ear[0] - at[0] - j.pos[0]; dy = ear[1] - at[1] - j.pos[1]; } else { dx = -at[0]; dy = -at[1]; } j.uz = dz / Math.max(1, Math.hypot(dx, dy, dz));
        }
      },
      render(len, s) {
        const n1 = e.n1, n2 = e.n2, f1 = n1 * 6500 / 60, h1 = n2 * 10600 / 60 * 42, h = e.heat, full = smooth(0.35, 0.95, n1), I = em.intakes.buf, L = em.hotL.buf, R = em.hotR.buf; fan.fill(0); core.fill(0); exit.fill(0);
        e.render(len, I, exit); const lead = Math.exp(0.06 * lap[0].step() + 0.05 * lap[1].step());
        for (let j = 0; j < len; j++) { L[j] += exit[j] * 0.75; R[j] += other[1].run(other[0].run(exit[j])) * 0.75; }

        // The hollow whistle. Nothing stands in front of the fan, so its blades sing straight into the open; the two shafts turn against each other and every blade row cuts the wakes of the other.
        const a = 0.0440 * smooth(0.03, 0.20, n1) * lerp([[0.24, 1], [0.36, 1.1], [0.5, 1.1], [0.65, 1.0], [0.8, 0.7], [0.9, 0.34], [1, 0.2]], n1), b = 0.0440 * lerp([[0.05, 0], [0.12, 0.7], [0.16, 1.2], [0.24, 1.9], [0.337, 1.7], [0.45, 1.25], [0.549, 1.15], [0.65, 1.1], [0.75, 1.0], [0.85, 0.65], [0.95, 0.24], [1, 0.16]], n2), young = e.starter ? 0.3 : 0;
        LINES.forEach(([k, m, v], i) => { const hz = Math.abs(k * f1 + m * h1); lines[i].add(m ? core : fan, hz, (m ? k ? Math.min(a, b) : b : a) * db(i === 2 ? v + 13 * full : v) * (1 - smooth(13000, 17000, hz)), 0.16 + 0.25 * full + young, len); });
        const CL = em.coldL.buf, CR = em.coldR.buf; for (let j = 0; j < len; j++) { I[j] += fan[j] + core[j] * 0.8; CL[j] += core[j] * 0.45 + fan[j] * 0.25; CR[j] += core[j] * 0.45 - fan[j] * 0.25; }

        // jets: the cold pair wide and higher in pitch, the hot pair deeper and stronger. Each one lives by itself.
        const v = e.now; for (const j of jets) {
          const w = j.now, g = Math.exp(0.10 * full * j.life[0].step() + 0.09 * j.life[1].step()) * (1 - 0.22 * view.near), hot = j.hot; w.set(v); w[0] = v[0] * g * (hot ? 0.64 : 0.40); w[1] = v[1] * g * (hot ? 0.52 : 0.48);
          w[2] = v[2] * (hot ? 1 : 1.4); w[3] = v[3] * (hot ? 1 : 1.15); w[4] = v[4] * (hot ? 0.9 : 1.25); w[5] = v[5] * (hot ? 0.66 : 0.3); w[7] = hot ? 780 : 1080;
        }
        // nozzles down: the jets hit the ground and run out flat to all sides, a rumble under everything and a hiss from below
        const blow = view.near * h * (0.07 + 0.93 * Math.pow(n1, 2.6)), quake = Math.pow(n1, 5) * h * (s.fly ? 0.5 : 1);
        if ((count & 7) === 0) { sheet.shape(f => blow * (0.080 * hill(f, 62, 0.55) + 0.036 * hill(f, 230, 0.6) + 0.046 * hill(f, 3400, 0.30))); breath.shape(f => 0.0230 * db(lerp(IDLE_AIR, Math.log2(f)) - 7 * full * smooth(2500, 6000, f)) * smooth(0.02, 0.2, n1) * h * (1 + 1.6 * smooth(0.25, 0.7, n1))); }
        sheet.add(em.sheet.buf, lead, len); breath.add(I, 1, len); shake[0].add(em.sheet.buf, 40, 0.048 * quake * (0.45 + 0.55 * view.near), 0.24); shake[1].add(em.sheet.buf, 64, 0.030 * quake * (0.45 + 0.55 * view.near), 0.22);

        // air from the compressor for the puffers: only with the nozzles down, short shoves at nose, tail and wing tips keep it level
        const fed = smooth(0.2, 0.5, angle) * e.n2 * h, free = s.fly ? s.fly.f.speed < 50 : s.motion === 'air' && s.speed < 45;
        for (const q of hiss) { const x = Math.abs(q.w.step()), g = fed * (free ? 0.004 + 0.050 * smooth(0.75, 1.9, x) : 0.0025); q.g += (g - q.g) * 0.25; q.l.add(q.o.buf, 2300, q.g, 0.2); }

        // the drive of the nozzles: one air motor, shafts and chains
        const m = Math.min(1, moved); chain.add(em.coldL.buf, 1500, 0.020 * m, 0.4); motor.add(em.coldR.buf, 380 + 260 * m, 0.010 * m, 0.45, len); chain.add(em.pod.buf, 1100, 0.014 * m, 0.4); motor.add(em.pod.buf, 380 + 260 * m, 0.006 * m, 0.4, len); stop.add(em.coldL.buf, len); stop.add(em.pod.buf, len);
        gts.render(em.starter.buf, len); for (const c of clack) c.add(I, len);

        const speed = s.fly ? s.fly.f.speed : s.speed, u = speed / 95;
        if ((count++ & 7) === 4) { cool.shape(f => (0.0008 * live + 0.013 * live * h) * hill(f, 900, 0.14)); wind.shape(f => 0.020 * u * u * hill(f, 480, 0.12)); roll.shape(f => (s.motion === 'roll' ? 0.040 * clamp(u, 0, 1.2) : 0) * hill(f, 84, 0.25)); }
        cool.add(em.pod.buf, 1, len); wind.add(em.air.buf, 1, len); roll.add(em.wheels.buf, 1, len); joint.add(em.wheels.buf, len); land.add(em.wheels.buf, len); relay.add(em.pod.buf, len);
        hum[0].add(em.pod.buf, 400, 0.0030 * live, 0.05, len); hum[1].add(em.pod.buf, 1200, 0.0010 * live, 0.10, len); // the inverter behind the seat
      },
      state: () => ({ engines: [e.state()], apu: { n: battery ? 100 : 0, ready: battery, on: battery }, starting: gts.s > 0.02 || gts.on ? gts.n : 0, hot: gts.lit, spin: gts.t, nozzles: angle, stick: auto ? angle : wish, auto, tested, kind, hang: kind === 'up' && s0() ? fly.go ? 2 : 1 : 0, ear: self.views.runway.at, brake }),
    };
    const s0 = () => sim.motion === 'air' && !sim.fly;
    return self;
  };
})(FlightSound);
