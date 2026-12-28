// Saturn V on its launch pad: five F-1 engines, lit in three steps, held down until all of them push, and then a climb that takes ten seconds to pass the tower.
//
// Sources: Apollo by the Numbers, SP-4029, Apollo 11 (engine start command T-8.9 s, center engine burns T-6.4 s, all thrust OK T-1.6 s, yaw away from the tower T+1.7 s, pitch and roll
// T+13.2 s, Mach 1 T+66.3 s, center engine off T+135.2 s); Apollo 11 Flight Journal (swing arm ordered back at T-5:00, back at T-4:48, sequencer from T-3:07, tanks from about T-2:30, own power
// T-50 s, order 1-2-2, a hiccup of the outer engines from helium against pogo, 7.6 against about 6.5 million pounds); Wikipedia, Saturn V (steps of 0.3 s in opposite pairs, pins that brake
// the first half second, tower cleared after about 10 s); enginehistory.org, F-1 (5,488 rpm, 55,000 hp, turbine rows of 109 and 119 blades, LOX impeller with six vanes, 2 to 3 s until the
// chamber lights, order of the valves at the start and at the end, 29,250 lb a second); SP-350, chapter 6 (28,000 gallons of water a minute on the deflector from 8 s before ignition,
// 17,000 more on the tower: against the heat, not against the noise).
// Sound: Gee, Mathews, Anderson and Hart, J. Acoust. Soc. Am. 152, 1068 (2022): 203 to 204 dB sound power, octaves measured 81.5, 183 and 366 m from the platform (163.5, 155.3 and 152 dB), loudest
// 65 to 70 degrees off the plume, source 80 to 250 m below the nozzles. A film from the press site: octaves, slow rise and fall of the thunder.
// Crew debriefing Apollo 11: quiet cabin, little noise and moderate shaking before the release, severe until the tower was cleared (12 to 14 s), then much less; sways about twice a second.
// Press site 4.8 km from Pad A (Wikipedia, and its coordinates), not 5.6: the sound needs 14 s. Dust from the ceiling of the firing room: NASA on Apollo 4 (Jack King).
// Estimated: how fast the pumps spin up, thrust while the flame is young, sounds of arm, valves, water and rooms, slope of the climb between the known points, how far the loudness is folded.
(F => {
  'use strict';
  const { B, TAU, clamp, mix, smooth, db, Rng, Wander, SVF, NoiseBank, Steepen, Tone, Lobe, LARGE, FINE, Emitter, Burst, Sim, lerp } = F;
  const C0 = 340, hill = (f, mid, w) => Math.exp(-w * Math.pow(Math.log2(f / mid), 2));
  const AFTER = [0.3, 0.6, 0.3, 0.6, 0]; // the center engine first, then opposite pairs
  const PUMP = [[0, 0], [0.5, 0.03], [1.5, 0.22], [2.5, 0.40], [4.3, 0.47], [5.3, 0.74], [6.4, 0.95], [7.4, 1]], PUSH = [[2.5, 0], [2.7, 0.06], [4.3, 0.09], [5.1, 0.38], [5.9, 0.78], [6.6, 0.92], [7.4, 1]]; // over seconds since the valve opened
  // The clock of the count: most of the 187 seconds are skipped, from T-17 s on it runs true.
  const COUNT = [[0, -187], [2, -185], [5, -150], [10, -62], [12, -51], [14, -48], [17, -17]], clockAt = c => c < 17 ? lerp(COUNT, c) : c - 34;

  // Random kicks on a band of noise: cracks, spray, rattling panels
  class Kicks {
    constructor(sr, rng, hz, q, decay) { this.sr = sr; this.r = rng; this.f = new SVF().set(sr, hz, q); this.gain = Math.sqrt(q / hz * sr / 4); this.fall = Math.exp(-1 / sr / decay); this.e = 0; }
    add(out, level, rate, bed = 0, len = B) {
      if (level < 1e-6 && this.e < 1e-6) return; const { r, f, gain, fall } = this, p = rate / this.sr; let e = this.e;
      for (let j = 0; j < len; j++) { if (r.next() * 0.5 + 0.5 < p) e += level * Math.exp(0.7 * r.gauss()); e *= fall; f.run(r.next() * gain); out[j] += f.bp * (e + bed * level); }
      this.e = e;
    }
  }

  // --- F-1: oxygen rushes through, its own little burner spins up the pump, a deep burp when the chamber lights, two seconds of lazy flame, then the thrust ---
  class F1 {
    constructor(sr, k) {
      const r = this.r = new Rng(1500 + k * 41), T = () => new Tone(sr, r), K = () => new Burst(sr, r); this.k = k; this.tune = 1 + [0.004, -0.005, 0.0075, -0.0025, 0][k];
      this.go = this.lit = false; this.t = 0; this.thrust = this.pump = this.rush = this.rest = this.hot = 0;
      this.vanes = T(); this.row1 = T(); this.row2 = T(); this.oxygen = new Lobe(sr, r, FINE, 0.03, 0.3); this.burner = new Lobe(sr, r, LARGE, 0.03, 0.3); this.lazy = new Lobe(sr, r, LARGE, 0.05, 0.22); this.embers = new Kicks(sr, r, 190, 0.7, 0.035);
      this.valve = K(); this.burp = K(); this.burp2 = K(); this.bark = K(); this.end = K(); this.end2 = K();
    }
    get running() { return this.go && this.t > 6.7; }
    start(late) { this.go = true; this.t = -late; this.rest = 0; }
    poise() { this.go = this.lit = true; this.t = 40; this.thrust = this.pump = 1; this.hot = this.rush = this.rest = 0; }
    cut() {
      if (!this.go) return; const x = this.thrust; this.valve.hit(0.08, 210, 0.8, 0.004, 0.10, 0.8); if (this.lit) { this.end.hit(0.15 * x + 0.03, 36, 0.7, 0.05, 0.42, 0.4); this.end2.hit(0.09 * x + 0.02, 130, 0.5, 0.06, 0.5); this.rest = 0.3 + 0.7 * x; } this.go = this.lit = false;
    }
    step(dt) {
      const was = this.t;
      if (this.go) {
        const t = this.t += dt, at = x => was < x && t >= x;
        if (at(0)) this.valve.hit(0.13, 120, 0.8, 0.005, 0.09, 0.6); if (at(0.35)) this.bark.hit(0.09, 330, 0.6, 0.01, 0.14); // main oxygen valve; two cartridges light the burner of the pump
        if (at(2.5)) { this.lit = true; this.hot = 1; this.burp.hit(0.17, 31, 0.7, 0.035, 0.34, 0.45); this.burp2.hit(0.12, 88, 0.55, 0.02, 0.30, 0.8); this.bark.hit(0.075, 330, 0.5, 0.012, 0.20); }
        const hiccup = this.k < 4 ? 1 - 0.13 * Math.exp(-Math.pow((t - 5.6) / 0.15, 2)) : 1; this.thrust += (lerp(PUSH, t) * hiccup - this.thrust) * dt * 18; this.pump += (lerp(PUMP, t) - this.pump) * dt * 14;
      } else { this.thrust = Math.max(0, this.thrust - (this.thrust * 3.4 + 0.01) * dt); this.pump = Math.max(0, this.pump - (this.pump * 0.42 + 0.006) * dt); this.rest = Math.max(0, this.rest - dt * (0.05 + 0.10 * this.rest)); }
      this.rush += ((this.go && this.t > 0 ? 1 - smooth(2.2, 4.6, this.t) : 0) - this.rush) * dt * 6; this.hot = Math.max(0, this.hot - dt / 1.8);
    }
    render(out, len) {
      const p = this.pump * this.tune, x = this.thrust, bare = 1 - 0.75 * smooth(0.1, 0.7, x), q = 0.018 * Math.pow(this.pump, 1.3) * bare;
      this.vanes.add(out, 549 * p, q, 0.65, len); this.row1.add(out, 9970 * p, q * 0.42, 0.75, len); this.row2.add(out, 10890 * p, q * 0.36, 0.78, len);
      this.burner.add(out, 140 + 330 * p, 0.030 * Math.pow(this.pump, 1.2) * bare, 0.2); this.oxygen.add(out, 1250, 0.030 * this.rush, 0.2);
      this.lazy.add(out, 62, 0.075 * (this.lit ? 1 - smooth(0.10, 0.5, x) : 0), 0.5); this.embers.add(out, 0.05 * this.rest * this.rest, 26, 0.5, len);
      for (const b of [this.valve, this.burp, this.burp2, this.bark, this.end, this.end2]) b.add(out, len);
    }
    look() { const x = this.thrust; return { n1: x * 100, n2: this.pump * 100, turns: this.pump * 5488, kilos: x * 2653, lit: this.lit, running: this.running, starter: false, ab: this.lit ? 0.12 + 0.88 * x : 0, reverser: 0, heat: this.lit ? 1 : 0, hot: this.hot, green: this.hot, flow: x }; }
  }

  F.planes.saturnv = sim => {
    const sr = sim.sr, rng = new Rng(511), E = o => new Emitter(sr, o), K = () => new Burst(sr, rng), T = () => new Tone(sr, rng), L = (kind, a, b) => new Lobe(sr, rng, kind, a, b), W = s => new Wander(rng, sr, s);
    const eng = [0, 1, 2, 3, 4].map(k => new F1(sr, k)), PRESS = [-4610, -1500, 0], ROOM = [-4800, -1650, 0], PAD = [-77, 25, 0], CLIMB = 40 * Math.PI / 180;
    let want = false, armWant = false, arm = 0, count = null, seal = 0, water = 0, wetLeft = 0, drive = 0, drama = 0, pulse = 0, gamma = Math.PI / 2, rise = 0, mass = 0, mach = 0, seen = '', n = 0, creak = 0;

    const all = () => eng.every(e => e.running), held = () => count !== null && clockAt(count) >= 0, flying = () => !!sim.fly || sim.motion !== 'stand', far = () => !sim.fly && (sim.view === 'press' || sim.view === 'runway');

    // --- what the rocket did in the last 87 seconds. The core remembers five, but thunder from the pad is on its way for 14 and later for 50. ---
    const N = 4096, EVERY = 8, SPAN = EVERY * B / sr, past = [0, 1, 2, 3, 4].map(() => new Float64Array(N)), now5 = new Float64Array(5); let head = 0, stamp = 0; past[3].fill(Math.PI / 2);
    const note = () => { head = (head + 1) & (N - 1); stamp = sim.t; const p = sim.now; past[0][head] = p[0]; past[1][head] = p[1]; past[2][head] = p[2]; past[3][head] = gamma; past[4][head] = drive; };
    const recall = (t, out) => { const k = clamp((stamp - t) / SPAN, 0, N - 3), i = k | 0, f = k - i, a = (head - i) & (N - 1), b = (a - 1) & (N - 1); for (let c = 0; c < 5; c++) out[c] = past[c][a] + (past[c][b] - past[c][a]) * f; return out; };
    // When was the sound sent out that arrives at `t`? The rocket outruns its own sound later on, so the answer is found by halving, not by stepping.
    const sent = (t, ear) => { let lo = t - 80, hi = Math.min(t, stamp); for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; recall(m, now5); if (m + Math.hypot(now5[0] - ear[0], now5[1] - ear[1], now5[2]) / C0 > t) hi = m; else lo = m; } return (lo + hi) / 2; };
    const wipe = () => { past[0].fill(0); past[1].fill(0); past[2].fill(0); past[3].fill(Math.PI / 2); past[4].fill(drive); };
    let teller = 0; const heardAt = [0, 0, 0]; // send-out time and place of what is heard at the press site right now
    sim.place = (t, out) => { if (far()) { if (sim.t - t > 5) { out[0] = heardAt[0]; out[1] = heardAt[1]; out[2] = heardAt[2]; } else out.fill(0); } else Sim.prototype.place.call(sim, t, out); };
    // Take-off is heard from wherever you are: by the pad, at the press site, in the firing room or on board.
    sim.control = (name, v) => { if (name === 'view' && v === 'runway') return; Sim.prototype.control.call(sim, name, v); };

    const hut = (g, lp, az, spread, lfe, wet = 0.15) => ({ cabin: { g, lp, az, spread, lfe, wet } }), BACK = Math.PI, here = () => far() ? 0 : 1; // the small sounds of the pad do not reach the press site, not even as an echo
    const em = {
      pumps: E({ name: 'engines from close by', pos: [0, 0, 13], size: 14, lfe: 0.55, wet: 0.30, dir: here, inside: hut(0.10, 160, BACK, 0.7, 0.4) }),
      vents: E({ name: 'tank vents', pos: [2, 2, 62], size: 20, lfe: 0.02, wet: 0.22, dir: here, inside: hut(0.05, 700, BACK, 0.8, 0) }),
      flood: E({ name: 'water', pos: [0, 0, 6], size: 34, lfe: 0.10, wet: 0.18, dir: here }),
      tower: E({ name: 'swing arm', pos: [4, 14, 100], size: 9, lfe: 0.14, wet: 0.30, dir: here, inside: hut(0.55, 1100, 1.2, 0.4, 0.05) }),
      base: E({ name: 'hold-down arms', pos: [0, 0, 15], size: 12, lfe: 0.30, wet: 0.35, dir: here, inside: hut(0.16, 300, BACK, 0.8, 0.3) }),
      cabin: E({ name: 'command module', outside: false, inside: hut(1, 9000, 0, 0.9, 0.06) }),
      room: E({ name: 'firing room', outside: false, inside: { firing: { g: 1, lp: 9000, az: 0, spread: 0.9, lfe: 0.04, wet: 0.35 } } }),
      field: E({ name: 'where you stand', pos: [6, 2, 3], size: 7, lfe: 0.05, wet: 0.10, dir: () => 6.5 / (sim.views[sim.view].ref || 6.5) }),
    };
    // The trench under the pad splits the fire and leads it out north and south; once it is up, one long plume roars far below the nozzles.
    const jets = [1, -1].map(side => ({ side, pos: [side * 18, side * 57, 2], size: 26, lfe: 0.62, wet: 0.40, big: () => 1, fine: () => 1, now: new Float64Array(8), inside: { cabin: { g: 0.40, lp: 210, az: BACK, spread: 0.9, lfe: 0.62, wet: 0.2 }, firing: { g: 0.36, lp: 170, az: 0.4 * side, spread: 0.85, lfe: 0.60, wet: 0.45 } } }));

    const breath = new NoiseBank(sr, rng, 180, 9000, 1, 1.0), rush = new NoiseBank(sr, rng, 60, 10000, 1.2, 1.0), fans = new NoiseBank(sr, rng, 70, 7000, 1, 1.0), breeze = new NoiseBank(sr, rng, 60, 7000, 1, 1.0), slip = new NoiseBank(sr, rng, 60, 5000, 1, 1.0);
    const puff = [W(0.25), W(1.1)], slosh = [W(0.07), W(0.5)], rough = [W(0.45), W(1.6)], split = [W(0.7), W(0.7)], gust = [W(0.5), W(2.6)], wobble = W(0.4);
    const spray = new Kicks(sr, rng, 2100, 0.7, 0.005), rattle = new Kicks(sr, rng, 760, 1.3, 0.012), shake = new Kicks(sr, rng, 88, 0.8, 0.05), panes = new Kicks(sr, rng, 420, 2.2, 0.03), dust = new Kicks(sr, rng, 3300, 0.7, 0.003), crack = new Kicks(sr, rng, 520, 0.5, 0.011), helium = L(FINE, 0.05, 0.5), oil = L(LARGE, 0.05, 0.4);
    const hum = [T(), T(), T(), T()], motor = [T(), T()], clunk = [K(), K(), K()], relay = K(), tick = K(), pins = [K(), K(), K()];

    // Loudness over the angle from the nose, in dB below the lobe: 110 to 115 degrees is 65 to 70 off the plume.
    const LOUD = [[0, -19], [50, -13], [75, -6], [90, -2.6], [103, -0.6], [113, 0], [126, -0.6], [142, -1.4], [160, -2.8], [180, -4.6]], DECK = -2.6; // DECK: the same while the trench leads it off sideways
    const shapeOf = (x, y, z, slope, ear, turn = 0) => {
      const up = sim.fly ? 1 : smooth(15, 170, z), low = sim.fly ? -0.8 : 0; if (up <= 0) return db(DECK); const ex = ear[0] - x, ey = ear[1] - y, ez = 1.7 - z, r = Math.hypot(ex, ey, ez) || 1, c = Math.cos(slope);
      return db(mix(DECK, lerp(LOUD, Math.acos(clamp((ex * c * Math.cos(turn) - ey * c * Math.sin(turn) + ez * Math.sin(slope)) / r, -1, 1)) * 57.29578) + low, up));
    };
    const voice = (v, level, { peak, hump, peak2, fine, finePeak, shift, life }) => { v[0] = level; v[1] = level * fine; v[2] = peak; v[3] = hump; v[4] = finePeak; v[5] = shift; v[6] = life; v[7] = peak2; };
    const NEAR = { peak: 25, hump: 1.05, peak2: 125, fine: 0.80, finePeak: 760, shift: 2.4, life: 0.24 }, YOUNG = { peak: 40, hump: 0.9, peak2: 130, fine: 0.35, finePeak: 420, shift: 2.5, life: 0.42 }, PLAIN = { peak: 25, hump: 0.9, peak2: 100, fine: 0.10, finePeak: 260, shift: 1.2, life: 0.26 };
    const DISTANT = (d, r) => ({ peak: 23, hump: mix(1.9, 1.25, smooth(0.6, 1, d)), peak2: mix(66, 150, smooth(5500, 11000, r)), fine: 0.03, finePeak: 210, shift: mix(0.3, 0.9, smooth(6000, 12000, r)), life: 0.26 }); // as in the film: hardly anything above 400 Hz while it is loudest, more edge once it is far away

    // Straight up, past the tower in some ten seconds, then leaning over: thrust, weight and drag instead of a drawn curve.
    const LEAN = [[0, 90], [12, 90], [20, 87.5], [30, 83], [40, 77], [50, 71], [60, 65.5], [70, 60], [83, 52], [100, 42], [120, 33.5], [135, 28.5], [165, 22]];
    sim.move = dt => {
      const p = sim.now; if (sim.fly || sim.motion === 'stand') { gamma = sim.fly ? CLIMB : Math.PI / 2; rise = mach = 0; return Sim.prototype.move.call(sim, dt); }
      if (rise === 0) { if (!all() || !held()) { if (count === null || !want) sim.motion = 'stand'; sim.hi = (sim.hi + 1) & 2047; sim.hist.set(p, sim.hi * 3); return; } mass = 2.9e6; pins.forEach((b, i) => b.hit([0.9, 0.5, 0.3][i], [55, 170, 640][i], 0.7, 0.004 + 0.02 * i, [0.10, 0.16, 0.30][i], 0.8)); }
      const v = sim.speed, z = p[2], burning = eng.reduce((a, e) => a + e.thrust, 0) / 5, air = 1.22 * Math.exp(-z / 7800); rise += dt; mach = v / (340 - 45 * Math.min(1, z / 11000)); gamma = lerp(LEAN, rise) * Math.PI / 180; mass -= 13270 * burning * dt;
      const push = (33.8e6 + 4.9e6 * (1 - Math.exp(-z / 7600))) * burning * Math.min(1, 0.6 + 0.8 * rise), drag = 0.5 * air * v * v * 79 * (0.30 + 0.45 * Math.exp(-Math.pow((mach - 1.15) / 0.33, 2)));
      sim.speed = Math.max(0, v + ((push - drag) / mass - 9.81 * Math.sin(gamma)) * dt); p[0] += sim.speed * Math.cos(gamma) * dt; p[2] += sim.speed * Math.sin(gamma) * dt; if (rise > 135.2) eng[4].cut();
      sim.motion = p[2] > 105 ? 'air' : 'roll'; sim.hi = (sim.hi + 1) & 2047; sim.hist.set(p, sim.hi * 3);
    };
    // Passing: a straight line that leaves the ground, crosses right above the listener and goes on. Flatter than the real climb, or the pad itself would be the nearest point.
    sim.course = (t, out) => { const f = sim.fly.f, s = (t - sim.fly.t0) * f.speed - f.from, c = Math.cos(CLIMB) * s; out[0] = c * Math.cos(f.slant); out[1] = f.side - c * Math.sin(f.slant); out[2] = Math.max(0, f.height + s * Math.sin(CLIMB)); };
    sim.own = (f, { speed, height }) => Object.assign({}, f, { speed, height, from: height * 1.51, to: Math.min(1650, f.to * Math.sqrt(speed / f.speed)) });

    const LEVEL = 0.270, DIST = 0.165, WAIT = 2040 * B / sr, tmp = new Float64Array(5);
    // The thunder that leaves for the press site: written now, the core plays it WAIT seconds later. Its own correction for flying aircraft knows only today's speed and is taken out again.
    const post = (t, put) => { const te = sent(t, PRESS), q = recall(te, tmp), dx = q[0] - PRESS[0], ax = -dx / Math.hypot(dx, q[1] - PRESS[1], q[2]), fast = rise > 0 ? Math.min(1, (sim.speed + 35) / 260) : 0, g = db(-fast * (3.5 * (1 + ax) - 1.5 * (1 - ax))) * DIST * q[4] * shapeOf(q[0], q[1], q[2], q[3], PRESS), kind = DISTANT(q[4], Math.hypot(dx, q[1] - PRESS[1], q[2])); for (const j of jets) { voice(j.now, g, kind); if (put !== undefined) { const h = sim.past[jets.indexOf(j)]; for (let k = 0; k < 16; k++) h.set(j.now, ((sim.hi - put - k + 4096) & 2047) * 8); } } };

    const stopCount = () => { if (count !== null) relay.hit(0.06, 640, 1.4, 0.001, 0.04, 0.8); count = null; };
    return {
      emitters: Object.values(em), jets, firstView: 'beside', engines: eng, trim: 0,
      flyby: { from: 604, to: 1400, speed: 44.44, height: 400, side: 0, slant: 0.22, climb: 0.84, ref: 265 },
      views: {
        beside: { at: PAD, ref: 97, fall: 0.82, facing: -0.314 },
        press: { at: PRESS, ref: 4848, fall: 0.9, facing: 0.3146, ear: 0.3 },
        cabin: { inside: true }, firing: { inside: true },
        runway: { at: PRESS, ref: 4848, fall: 0.9, facing: 0.3146, ear: 0.3 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 2, vr: 1, climb: 60, vmax: 900 }, // for show, see sim.move
      thrust: () => eng.reduce((a, e) => a + e.thrust, 0) / 5, brakes: () => 0,
      control(name, v) {
        if (name === 'arm') { if (!!v !== armWant) { clunk[0].hit(0.16, 190, 1.1, 0.004, 0.10, 0.6); armWant = !!v; } }
        else if (name === 'fuel') { if (!!v === want) return; want = !!v; relay.hit(0.05, 900, 1.4, 0.001, 0.03, 0.8); if (!want && !flying()) { if (eng.some(e => e.go)) wetLeft = 14; for (const e of eng) e.cut(); stopCount(); } } // in flight nobody can switch them off from here
        else if (name === 'warm') { want = armWant = true; arm = seal = water = 1; count = 40; wetLeft = 30; for (const e of eng) e.poise(); drive = 1; wipe(); }
      },
      settle(up) {
        rise = mach = 0; const on = up || want; if (on) { want = armWant = true; arm = seal = 1; count = 40; water = up ? 0 : 0.5; for (const e of eng) e.poise(); } else { for (const e of eng) { e.go = e.lit = false; e.thrust = e.pump = e.rest = 0; } count = null; } drive = on ? 1 : 0; wipe(); seen = '';
      },
      step(dt, s) {
        if (n === 0) for (const r of s.roar) r.st = new Steepen(700); // waves of 40 ms: room to pile up
        // swing arm: twelve seconds, as in the log of Apollo 11
        const a0 = arm; arm += clamp((armWant ? 1 : 0) - arm, -dt / 12, dt / 12); if (arm !== a0 && (arm === 1 || arm === 0)) clunk[1].hit(0.20, 74, 0.8, 0.008, 0.16, 0.5); if (arm !== a0 && (creak -= dt) < 0) { creak = 0.35 + 0.3 * rng.next(); clunk[2].hit(0.030, 240 + 120 * rng.next(), 8, 0.02, 0.14, 0.5); }
        // the sequencer: from the firing command on, no hand touches it
        if (want && !sim.fly && rise === 0) {
          if (count === null) { if (arm > 0.98 && !eng.some(e => e.go || e.thrust > 0.02)) { count = 0; relay.hit(0.09, 700, 1.3, 0.001, 0.05, 0.7); } }
          else { const was = clockAt(count), at = x => was < x && clockAt(count) >= x; count += dt; if (at(-150) || at(-120) || at(-85)) tick.hit(0.05, 260, 1.2, 0.002, 0.07, 0.6); if (at(-50)) tick.hit(0.14, 150, 1, 0.002, 0.08, 0.6); if (at(-17)) { tick.hit(0.07, 480, 1.3, 0.001, 0.04, 0.7); wetLeft = 38; } if (at(-8.9)) eng.forEach((e, k) => e.start(AFTER[k])); }
        }
        const clock = count === null ? -999 : clockAt(count); seal += clamp((clock > -150 ? clamp((clock + 150) / 70, 0, 1) : 0) - seal, -dt / 3, dt / 1.5);
        wetLeft = Math.max(0, wetLeft - dt); water += clamp((wetLeft > 0 ? 1 : eng.some(e => e.go) ? 0.5 : 0) - water, -dt / 4, dt / 2.6); // full flow for 30 seconds, then a reduced one
        for (const e of eng) e.step(dt); drive = Math.sqrt(eng.reduce((a, e) => a + Math.pow(e.thrust, 1.9), 0) / 5);
        if (n % EVERY === 0) note(); if (seen !== s.view + !!s.fly) { seen = s.view + !!s.fly; if (far()) for (let k = 2032; k >= 0; k -= 16) post(s.t - k * B / sr + WAIT, k); else s.refill = true; }
        if (far()) { teller = sent(s.t, PRESS); recall(teller, tmp); heardAt[0] = tmp[0]; heardAt[1] = tmp[1]; heardAt[2] = tmp[2]; } else if (s.view === 'firing') teller = sent(s.t, ROOM);
        // on board: hardly anything until the release, severe until the tower is behind, then the echo from the ground is gone; faster than sound it cannot follow at all
        drama += ((rise === 0 ? 0.30 : mix(1, 0.34, smooth(10.5, 15, rise)) * (1 - 0.55 * smooth(0.85, 1.1, mach))) - drama) * dt * (rise > 0 && rise < 3 ? 3 : 1.6); pulse = (pulse + dt * (2 + 0.25 * wobble.step())) % 1;
      },
      render(len, s) {
        const z = s.now[2], up = s.fly ? 1 : smooth(15, 170, z), pad = s.fly ? 0 : 1 - smooth(30, 260, z), x = eng.reduce((a, e) => a + e.thrust, 0) / 5, swell = 0.06 * rough[0].step() + 0.07 * rough[1].step(), V = s.views[s.view], air = [gust[0].step(), gust[1].step()], young = 1 - smooth(0.25, 0.8, drive);
        const g = LEVEL * drive * Math.exp(swell); let near = 0; // near: how loud the thunder is where you are, 0 to 1
        if (far()) { post(s.t + WAIT); const q = recall(teller, tmp); near = q[4] * shapeOf(q[0], q[1], q[2], q[3], PRESS) * 4848 / Math.max(4848, Math.hypot(q[0] - PRESS[0], q[1] - PRESS[1], q[2])); const w = Math.exp(0.05 * air[0] + 0.09 * air[1]); for (const j of jets) { j.now[0] *= w; j.now[1] *= w; j.pos[0] = 0; j.pos[1] = j.side * 40; j.pos[2] = 0; } }
        else if (s.view === 'firing') { const q = recall(teller, tmp); near = q[4] * shapeOf(q[0], q[1], q[2], q[3], ROOM) * 5076 / Math.max(5076, Math.hypot(q[0] - ROOM[0], q[1] - ROOM[1], q[2])); for (const j of jets) voice(j.now, LEVEL * near * Math.exp(0.09 * air[0] + 0.09 * air[1]), PLAIN); }
        else if (s.view === 'cabin') { for (const j of jets) voice(j.now, g * drama * (1 + 0.16 * Math.sin(TAU * pulse)), PLAIN); }
        else {
          const shape = shapeOf(s.now[0], s.now[1], z, gamma, V && V.at || [0, 0, 0], s.fly ? s.fly.f.slant : 0), kind = {}; for (const k in NEAR) kind[k] = mix(NEAR[k], YOUNG[k], young);
          jets.forEach((j, i) => { j.pos[0] = j.side * 18 * (1 - up); j.pos[1] = j.side * mix(57, 5, up); j.pos[2] = Math.max(2 - z, -75 * up + 2 * (1 - up)); voice(j.now, g * shape * Math.exp(0.10 * split[i].step()), kind); });
        }

        if (pad > 0.01) {
          for (const e of eng) e.render(em.pumps.buf, len); if (pad < 1) { const b = em.pumps.buf; for (let j = 0; j < len; j++) b[j] *= pad; }
          const y = em.flood.buf, w = water * pad, ease = (1 - 0.7 * x) * Math.exp(0.14 * slosh[0].step() + 0.14 * slosh[1].step()), o = em.vents.buf, open = 1 - seal, sigh = Math.exp(0.42 * puff[0].step() + 0.38 * puff[1].step()), going = seal * open * 4;
          if ((n & 7) === 0) { breath.shape(f => hill(f, 700, 0.26)); rush.shape(f => 0.6 * hill(f, 260, 0.2) + 0.5 * hill(f, 2400, 0.28)); }
          breath.add(o, 0.0085 * open * sigh * pad, len); helium.add(o, 2600, 0.020 * going * pad, 0.2); rush.add(y, 0.022 * Math.pow(w, 1.4) * ease, len); spray.add(y, 0.010 * w * w * ease, 170);
          const move = armWant !== (arm > 0.5) || (arm > 0 && arm < 1) ? smooth(0, 0.06, Math.min(arm, 1 - arm)) * (arm > 0 && arm < 1 ? 1 : 0) : 0, t = em.tower.buf; motor[0].add(t, 59 * (1 + 0.5 * move), 0.020 * move, 0.7, len); motor[1].add(t, 236 * (1 + 0.5 * move), 0.012 * move, 0.7, len); oil.add(t, 380, 0.016 * move, 0.25); for (const c of clunk) c.add(t, len); for (const b of pins) b.add(em.base.buf, len);
        }
        if (s.view === 'cabin') { // the couches shake, the fans go on as if nothing happened
          const c = em.cabin.buf, quake = drive * drama * (1 + 0.4 * Math.sin(TAU * pulse)); if ((n & 7) === 0) { fans.shape(f => 0.0046 * hill(f, 480, 0.22)); slip.shape(f => 0.012 * hill(f, 300, 0.14)); }
          fans.add(c, 1, len); hum[0].add(c, 400, 0.0028, 0.15, len); hum[1].add(c, 1200, 0.0009, 0.2, len); tick.add(c, len); shake.add(c, 0.10 * quake, 30); rattle.add(c, 0.030 * quake * quake, 48); slip.add(c, smooth(0.45, 0.95, mach) * (1 - 0.8 * smooth(1.2, 2.2, mach)), len);
        }
        if (s.view === 'firing') { // consoles, cooling air, relays; when the thunder is there, the windows and the ceiling answer
          const c = em.room.buf; if ((n & 7) === 0) fans.shape(f => 0.0050 * hill(f, 260, 0.16)); fans.add(c, 1, len); hum[2].add(c, 120, 0.0030, 0.12, len); hum[3].add(c, 361, 0.0011, 0.2, len); tick.add(c, len); relay.add(c, len); panes.add(c, 0.085 * near * near, 16, 0.25); shake.add(c, 0.060 * near, 22); dust.add(c, 0.012 * near * near, 26);
        }
        if (V && !V.inside && V.at) { // where you stand outside: a light wind, and far away the single cracks of the thunder
          const c = em.field.buf, own = far() ? [0, 0, 0] : s.now; for (let k = 0; k < 3; k++) em.field.pos[k] = V.at[k] - own[k] + [6, 2, 3][k];
          if ((n & 7) === 0) breeze.shape(f => 0.0030 * hill(f, 420, 0.13) * Math.exp(0.30 * air[1])); breeze.add(c, far() ? 1 : 1 - smooth(20, 60, s.speed), len); if (far()) crack.add(c, 0.075 * near, 1.7);
        }
        n++;
      },
      state() {
        // The map of the page ends at 1.8 km, this story at 15: x and y are drawn to its scale. 3,700 tells the page that nothing more is to be heard.
        const p = sim.now, ear = sim.view === 'beside' ? PAD : sim.view === 'cabin' ? p : sim.view === 'firing' ? ROOM : PRESS, over = rise > ({ beside: 95, cabin: 150 }[sim.view] || 138), o = { engines: eng.map(e => e.look()), apu: { n: 100, ready: true, on: true }, sweep: 0, arm, want, clock: rise > 0 ? rise : count === null ? null : Math.min(0, clockAt(count)), held: held(), seal, water, rise, mach, x: eng.reduce((a, e) => a + e.thrust, 0) / 5, wait: far() || sim.view === 'firing' ? sim.t - teller : 0, thunder: far() || sim.view === 'firing' ? recall(teller, tmp)[4] : drive };
        if (sim.view === 'flyby' && !sim.fly) o.place = [-590, 132, 0]; // where the fly-by begins
        else if (!sim.fly) o.place = [over ? 3700 : Math.min(3590, 1750 + (p[0] - ear[0]) * 0.128), (p[1] - ear[1]) * 0.128, p[2]]; return o;
      },
    };
  };
})(FlightSound);
