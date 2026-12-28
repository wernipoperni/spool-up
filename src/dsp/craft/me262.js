// Messerschmitt Me 262 A: two Junkers Jumo 004 B under the wings, each with a two-stroke motor in its nose that is started like a lawnmower.
(F => {
  'use strict';
  const { clamp, mix, smooth, db, Rng, Wander, SVF, NoiseBank, Tone, Lobe, LARGE, Emitter, Burst, lerp, roarOf, drowned } = F;

  // Measured, second by second, in a film of a real Me 262 with real Jumo 004 engines (museum run, 2019): the starter motor's pitch and colour, the flame hum, every whine, the noise and how all of
  // them stand to each other, from the first bang to idle. Solved there: 27 blades in the first compressor rows (54 and 81 are its overtones), 32 in another row, 61 turbine blades, idle at 3,230 rpm.
  // All numbers marked "film" are its levels in dB. Pull at the cord, coughs, and the colour of the starter alone: film of one on a bench.
  // Starter: two-stroke flat twin of 10 hp behind the nose cone, electric from the cockpit, pull handle in the nose if that fails; 8.8 kN at 8,700 rpm; eight stages, six cans, one turbine stage; a plug in
  // the nozzle that moves 40 cm; 10 to 25 hours of life; too much throttle at once overheats the turbine: Wikipedia (Junkers Jumo 004). Order of the start: starting fuel at about 800 rpm, main fuel
  // from 1,200, starter lets go at 2,000: Wikipedia (Norbert Riedel, after Schulte). The film agrees about the starter (1,930) but changes to the main fuel only at 2,040, and so do we.
  // Throttle pushed too quickly puts the fire out: a pilot in historynet.com, "Harbinger of a New Era". 6,473 kg, 12.6 x 10.6 m, 900 km/h at height: Wikipedia (Me 262).
  // Worked out: jet of about 415 m/s and a peak near 200 Hz (8.8 kN, 21 kg of air a second), so no crackle; blade tips stay slower than sound, so no buzz-saw; the starter's gear of 4.74 (its pitch
  // against the engine's speed when it lets go) and with it the engine's speed before that; the clutch slips up to 910 rpm. The lines 29 Hz beside the whines at idle: probably rotating stall.
  // Estimated, no recording of a Jumo 004 exists beyond idle: everything about full power, exhaust temperature, how fast it speeds up and runs down, the rattle at the end, the second engine's pace.
  const TOP = 8700, IDLE = 3230 / TOP, GEAR = 4.74, JUMO = { max1: 1, idle2: IDLE, jet: { speed: 415, shift: [0.05, 0.05] } }, LEVEL = -18, FRONT = 10; // film dB to ours; what more the intake needs, because it does not point at you
  // speed gained, rpm per second at a given rpm: starter alone, with the petrol flame, petrol alone, main fuel
  const CRANK = [[0, 78], [170, 90], [440, 86], [680, 72], [815, 55], [911, 42], [987, 32], [1050, 26], [1110, 0]], HELPED = [[1040, 90], [1215, 78], [1367, 69], [1513, 60], [1627, 51], [1734, 44], [1816, 35], [1886, 25], [1930, 16]];
  const PETROL = [[1200, -20], [1700, 4], [1900, 15], [1960, 13], [2036, 17], [2100, 12], [2160, 0], [3000, -60]], MAIN = [[1000, 20], [1200, 60], [2000, 30], [2050, 33], [2103, 45], [2157, 62], [2224, 74], [2301, 62], [2404, 56], [2520, 72], [2680, 78], [2800, 66], [3066, 56], [3150, 50], [3178, 30], [3198, 13], [3220, 5], [3231, 1]];
  const SLIP = [[0, 88], [60, 66], [210, 62], [395, 66], [560, 68], [715, 70], [845, 73], [911, 72]]; // turns of the starter motor per second while its clutch slips
  const UP = [[0.37, 0.024], [0.45, 0.036], [0.55, 0.06], [0.69, 0.11], [0.85, 0.14], [1, 0.10]]; // share of full speed gained in a second: slow below 6,000 rpm
  // the hum of the flame: pitch and film level by rpm
  const HUM = [[1040, 54.5], [1260, 58], [1400, 60], [1640, 66], [1830, 68], [1900, 70.5], [1930, 73.5], [2020, 76], [2404, 77.5], [2680, 84], [2940, 88], [3178, 89.5], [3225, 94], [8700, 150]], HUMS = [[1040, -15.5], [1900, -14.5], [2300, -14], [2700, -13.5], [2950, -12.5], [3130, -13], [3225, -13.5]];
  // whines: times the shaft, side line, film level at idle, kind: 0 first rows, 1 their overtones, 2 other rows, 3 side lines that vanish above idle
  const LINES = [[27, 0, -23.5, 0], [27, 1, -28, 3], [54, 0, -39, 1], [54, -1, -45, 3], [32, 0, -38, 2], [61, 0, -43, 2], [81, 0, -44, 1], [81, -1, -44.5, 3], [81, 1, -46.5, 3], [20.93, 0, -36, 2], [25.37, 0, -41, 3], [34, 0, -44, 2], [41.8, 0, -44, 2], [74.8, 0, -46, 2], [135, 0, -52, 1]];
  const YOUNG = [[[1000, -50], [1900, -34], [2020, -28], [2356, -18], [2600, -15], [2700, -13], [3000, -17], [3130, -16], [3200, -11]], [[1000, -30], [1900, -18], [2356, -14], [3000, -12], [3200, -11]], [[1000, -34], [1900, -22], [3200, -13]], [[0, -60]]]; // how far below that on the way to idle
  const DYING = [[60, -60], [300, -33], [1000, -18], [2000, -9], [3000, -5], [3230, -4]]; // and running down without a fire (estimated)
  const third = (first, list) => list.map((v, k) => [k / 3 + Math.log2(first), v]), colour = (t, f) => db(lerp(t, Math.log2(f)) + LEVEL + FRONT);
  const CLIMB = third(99.2, [-50, -47, -45, -44, -42, -55, -62, -61, -57, -56.5, -54, -51.5, -53, -53.5, -57.5, -60.5, -65, -69, -76, -81, -83, -87]), CALM = third(99.2, [-34, -34, -33.5, -34, -28.5, -34.5, -40.5, -40.5, -34.5, -34.3, -35.5, -36, -31, -31.5, -32, -33.5, -35.5, -40.5, -42.5, -44.3, -46.6, -50.3]); // noise on the way to idle and at idle

  // The starter motor. Both cylinders fire at the same moment, once per turn. Every bang is a jump that dies away on five time scales, which gives all overtones and the bite of a chainsaw.
  class Riedel {
    constructor(sr, rng) {
      this.sr = sr; this.r = rng; this.mode = ''; this.t = 0; this.f = 0; this.f0 = 0; this.p = 0; this.pulls = 0; this.g = 0; this.g0 = 0; this.late = -1; this.la = 0; this.hiss = 0; this.click = 0;
      const T = [0.0050, 0.0016, 0.0005, 0.00016, 0.00005]; this.z = T.map(() => 0); this.d = T.map(t => Math.exp(-1 / sr / t)); this.w = [0.35, 0.9, 2.6, 5.4, 9.5];
      this.hp = new SVF(); this.body = [[290, 1.1, 2.6], [620, 1.6, 0.22], [1040, 1.5, 1.5], [1640, 2.8, 1.3], [4700, 2.2, 0.42]].map(([f, q, g]) => [new SVF().set(sr, f, q), g]); this.air = new SVF().set(sr, 5200, 0.6); this.rope = new SVF().set(sr, 4300, 0.5);
      this.sway = new Wander(rng, sr, 0.25); this.cough = [0, 1, 2].map(() => new Burst(sr, rng)); this.whirr = [new Tone(sr, rng), new Tone(sr, rng)];
    }
    get busy() { return this.mode !== ''; }
    get runs() { return this.mode === 'run'; }
    go(mode) { this.mode = mode; this.t = 0; if (mode === 'pull') this.pulls++; }
    stop() { if (this.runs || this.mode === 'crank') { this.mode = 'dies'; this.t = 0; } }
    // coughs: when, and how strong, for the first pull, the second, the one that catches, and the electric motor
    step(dt, rpm) {
      if (!this.busy) return; const was = this.t, t = this.t += dt, at = x => was < x && t >= x, bang = (a, hz) => { const c = this.cough.find(c => !c.on) || this.cough[0]; c.hit(0.040 * a, hz, 0.7, 0.004, 0.055, 0.75); this.kick(a * 1.8); };
      if (this.mode === 'pull') {
        const k = Math.min(3, this.pulls), u = clamp((t - 0.10) / 0.42, 0, 1); this.f = 15 * Math.sin(Math.PI * Math.pow(u, 0.8)); this.click = t > 0.08 && t < 0.56 ? 1 : 0;
        for (const [x, a, hz] of [[[0.40, 0.55, 150]], [[0.34, 0.8, 165], [0.47, 0.6, 180], [0.71, 0.4, 140]], [[0.30, 0.9, 170], [0.39, 0.9, 190]]][k - 1]) if (at(x)) bang(a, hz);
        if (k === 3 && t > 0.46) { this.mode = 'run'; this.t = 0; this.f = 26; this.click = 0; } else if (t > 1.25) this.mode = '';
      } else if (this.mode === 'crank') { this.f = 11 * smooth(0, 0.25, t); for (const [x, a] of [[0.75, 0.6], [0.95, 0.8], [1.10, 0.9]]) if (at(x)) bang(a, 170); if (t > 1.2) { this.mode = 'run'; this.t = 0; this.f = 26; } }
      else if (this.runs) { this.pulls = 0; const want = rpm < 911 ? lerp(SLIP, rpm) : GEAR * rpm / 60; this.f += (want * (1 + 0.007 * this.sway.v) - this.f) * Math.min(1, dt / 0.16); }
      else { this.f *= Math.exp(-dt / 0.22); if (t > 0.7) { this.mode = ''; this.f = 0; } }
      this.g += ((this.runs ? 1 : this.mode === 'pull' || this.mode === 'crank' ? 0.07 : 0) - this.g) * Math.min(1, dt / (this.runs ? 0.05 : 0.07)); if (!this.busy) this.g = this.click = 0;
    }
    kick(a, left = 0) { for (let k = 0; k < 5; k++) this.z[k] += a * this.w[k] * Math.pow(this.d[k], left); this.hiss += a; }
    render(out, len) {
      this.sway.step(); for (const c of this.cough) c.add(out, len); const turning = this.mode === 'crank' ? 1 : 0, whine = 90 + 520 * smooth(0, 0.5, this.t); this.whirr[0].add(out, whine, 0.010 * turning, 0.5, len); this.whirr[1].add(out, whine * 3.1, 0.007 * turning, 0.6, len);
      const { z, d, sr, r, body, air, rope } = this; if (!this.busy && this.g0 === 0 && z[0] < 1e-6 && this.hiss < 1e-6) return;
      const f = this.f, df = (f - this.f0) / len, dg = (this.g - this.g0) / len, die = Math.exp(-1 / sr / 0.0016), loud = 0.157 * db(LEVEL), tired = 1 - 0.42 * smooth(82, 104, f); let q = this.f0, g = this.g0; this.hp.set(sr, mix(60, 1.45 * f, smooth(82, 100, f)), 0.7); body[0][0].set(sr, Math.max(290, 2 * f), 1.1); const fast = smooth(80, 95, f); body[0][1] = mix(2.6, 1.5, fast); body[1][1] = mix(0.22, -1, fast); body[2][1] = mix(1.5, 0.25, fast); body[3][1] = mix(1.3, 1.9, fast); body[4][1] = mix(0.42, 0.05, fast); // the flame's hum and the pipe swallow its middle
      for (let j = 0; j < len; j++) {
        q += df; g += dg; this.p += q / sr;
        if (this.p >= 1) { this.p -= 1; const a = g * tired * (1 + 0.10 * r.next()) * (1 + 0.05 * this.sway.v); this.kick(a, this.p / Math.max(1e-6, q / sr)); this.late = 0.030 / Math.max(q, 5) * sr; this.la = a * 0.55; }
        if (this.late > 0 && --this.late <= 0) this.kick(this.la, clamp(-this.late, 0, 1)); // the second cylinder, a hair later
        let y = 0; for (let k = 0; k < 5; k++) y += z[k] *= d[k]; this.hp.run(y); const h = this.hp.hp; let v = h; for (const [s, w] of body) { s.run(h); v += w * s.bp; }
        this.hiss *= die; air.run(r.next() * this.hiss); v += 1.9 * air.hp + 0.9 * air.bp;
        if (this.click) { const c = Math.pow(1 - this.p * 9 % 1, 3); rope.run(r.next() * c * Math.min(1, q / 12)); v += 3.6 * rope.hp + 2.6 * rope.bp; } // the cord on its pulley and the ratchet
        out[j] += loud * v;
      }
      this.f0 = f; this.g0 = this.g;
    }
  }

  class Jumo {
    constructor(sim, o) {
      const sr = this.sr = sim.sr, r = this.rng = new Rng(sim.rng.next() * 1e6 | 0), T = () => new Tone(sr, r), K = () => new Burst(sr, r); this.o = Object.assign({}, JUMO, o); this.sim = sim; this.riedel = new Riedel(sr, r);
      this.n = 0; this.lever = 0; this.fuel = false; this.petrol = false; this.lit = false; this.heat = 0; this.main = 0; this.bloom = 0; this.up = false; this.hot = 0; this.slam = 0; this.egt = 15; this.wait = 0; this.tick = 0; this.past = []; this.push = 0; this.count = 0; this.clack = 0; this.uj = 0; this.now = new Float64Array(8);
      this.lines = LINES.map(T); this.hums = [T(), T(), T(), T()]; this.deep = new Float32Array(128); this.dull = [new SVF(), new SVF()]; this.shaft = T(); this.low = new Lobe(sr, r, LARGE, 0.06, 0.5); this.choke = new Lobe(sr, r, LARGE, 0.05, 0.12); this.breath = new NoiseBank(sr, r, 99.2, 13000, 3, 3); this.rasp = new NoiseBank(sr, r, 500, 11000, 1.2, 1.2);
      this.life = [0.08, 0.7, 1.8, 0.016, 0.07].map(s => new Wander(r, sr, s)); this.pop = K(); this.pop2 = K(); this.spark = K(); this.valve = K(); this.tock = [K(), K()]; this.bang = K();
    }
    get n1() { return this.n; }
    get rpm() { return this.n * TOP; }
    get running() { return this.lit && this.up; }
    get starter() { return this.riedel.mode === 'crank' || this.riedel.runs || this.petrol && this.lit && this.main < 1; } // the buttons of the start stay down as long as this is true
    goal() { return mix(this.o.idle2, this.o.top || 1, Math.pow(clamp(this.lever, 0, 1), 0.70)); }
    warm() { this.fuel = this.lit = this.up = true; this.petrol = false; this.riedel.mode = ''; this.riedel.g = 0; this.heat = this.main = this.bloom = 1; this.n = this.o.idle2; this.egt = 560; }
    settle() { this.slam = this.hot = 0; if (this.running) this.n = this.goal(); }
    pull() { if (!this.riedel.busy && this.rpm < 900 && !this.lit) this.riedel.go('pull'); }
    crank(v) { if (!v) this.riedel.stop(); else if (!this.riedel.busy && this.rpm < 900 && !this.lit) this.riedel.go('crank'); }
    // Lever torn open while the engine is slow: more petrol than air. A push over a second or more is fine.
    set(v) { const t = this.sim.t; this.past = this.past.filter(q => t - q[0] < 0.25); const low = this.past.reduce((a, q) => Math.min(a, q[1]), this.lever); this.past.push([t, this.lever]); this.lever = v; if (this.running && !this.sim.fly && this.n < 0.62 && v - low > 0.40 && this.goal() - this.n > 0.2) { this.slam = 3.2; this.from = low; this.bang.hit(0.11, 62, 0.8, 0.02, 0.16, 0.5); } }

    step(dt, sim) {
      const R = this.riedel, idle = this.o.idle2, x = this.rpm, pace = this.o.pace || 1, r = this.rng; this.speed = sim.fly ? sim.fly.f.speed : sim.speed; R.step(dt, x); let v = 0;
      // petrol: a spray, sparks, and a flame as soon as there is enough air
      const spray = this.petrol && !this.lit && x > 300; this.wait = spray ? this.wait + dt : 0; if (spray && (this.tick -= dt) <= 0) { this.tick = 0.16 + 0.03 * r.next(); this.spark.hit(0.008, 3000, 1.2, 0.0004, 0.006); }
      if (spray && x > 1044 && this.wait > 1.4) { this.lit = true; this.heat = this.main = this.bloom = 0; this.pop.hit(0.17, 44, 0.8, 0.05, 0.34, 0.5); this.pop2.hit(0.085, 165, 0.6, 0.08, 0.50); }
      if (this.lit) {
        if (this.fuel && x > 1200) { if (this.main === 0) this.valve.hit(0.012, 1500, 0.6, 0.10, 0.6); this.main = Math.min(1, this.main + dt / 5); } else if (!this.fuel) this.main = this.petrol ? Math.max(0, this.main - dt) : 0;
        if (!this.petrol && this.main === 0 || x < 700) { this.lit = this.up = false; this.main = 0; this.valve.hit(0.05, 240, 0.5, 0.02, 0.35); }
      }
      if (R.runs && x > 1925 && this.lit) R.stop();
      this.heat = clamp(this.heat + (this.lit ? dt / 0.8 : -dt / 0.4), 0, 1);
      if (this.up && this.lit) {
        this.slam = this.slam > 0 && this.n < 0.69 && this.lever > this.from + 0.25 ? this.slam - dt : 0; if (this.slam > 0 && r.next() > 1 - dt * 9) this.bang.hit(0.07 + 0.04 * r.next(), 58 + 14 * r.next(), 0.8, 0.015, 0.12, 0.5);
        const up = lerp(UP, this.n) * (this.slam > 0 ? 0.22 : 1); v = clamp((this.goal() * (1 + 0.0011 * this.life[2].v) - this.n) * 2.2, -0.095 * mix(0.35, 1, smooth(idle, 0.6, this.n)), up);
      } else if (this.lit) { v = (this.fuel && this.main > 0 ? mix(lerp(PETROL, x), lerp(MAIN, x), Math.min(1, this.main * 5)) : R.runs ? lerp(HELPED, x) : lerp(PETROL, x)) * pace / TOP; if (R.runs && this.main > 0) v = Math.max(v, lerp(HELPED, x) * pace / TOP); if (this.n > idle * 0.990) this.up = true; }
      else if (R.runs && R.t > 0.8 && x < 1105) v = lerp(CRANK, x) * pace / TOP; else v = -(this.n * 0.095 + (this.n > 0 ? 0.0019 : 0));
      this.n = Math.max(0, this.n + v * dt); this.push += (Math.max(0, v) / 0.12 - this.push) * Math.min(1, dt * 5);
      // the last seconds on the way to idle: the hum gives way and everything else comes up
      this.bloom = clamp(this.bloom + (this.lit && this.n > idle * 0.983 ? dt / 3.2 : this.lit && this.up ? 0 : -dt / 0.7), 0, 1);
      this.hot = clamp(this.hot + (this.slam > 0 ? dt / 0.7 : -dt / 2.2), 0, 1);
      const egt = this.lit ? (this.up ? mix(560, 650, Math.pow(this.n, 1.6)) : 600 * this.heat) + 60 * clamp(this.push, 0, 1) + 330 * this.hot : 15 + 80 * this.n; this.egt += (egt - this.egt) * dt * (this.lit ? 0.9 : 0.045);
    }

    render(len, inlet, nozzle) {
      const { n, bloom, heat: h, hot, life, sim } = this, x = this.rpm, hz = n * TOP / 60, idle = this.o.idle2, over = Math.max(1, n / IDLE), full = smooth(0.42, 0.95, n), w = life.map(q => q.step()), A = db(LEVEL), fire = this.lit ? 1 : 0; this.riedel.render(inlet, len);
      // --- whines: young ones on the way up, loud ones once it idles, more with more speed ---
      const stall = bloom * (1 - smooth(0.40, 0.50, n)), gain = 15 * Math.log10(over);
      LINES.forEach(([k, side, v, kind], i) => {
        const low = fire ? lerp(YOUNG[kind], x) : kind === 3 ? -60 : lerp(DYING, x), f = k * hz + side * 0.542 * hz, a = kind === 3 ? db(v) * stall : db(v + mix(low, gain, bloom) + (kind === 2 && k === 61 ? 5 * full : 0)); this.lines[i].add(inlet, f, x < 60 ? 0 : a * A * db(FRONT) * (1 - smooth(11500, 16000, f)), 0.13 + 0.42 * full + 0.2 * (1 - fire), len);
      });
      this.shaft.add(nozzle, hz, 0.006 * n * n * h, 0.4, len);
      // --- the hum of the flame: one trembling line that carries the engine for forty seconds, dipping while the fuel changes ---
      const dip = this.main > 0 && this.main < 1 ? Math.sin(Math.PI * this.main) : 0, pitch = lerp(HUM, x) * (this.o.tune || 1) * (1 - 0.105 * dip) * (1 + 0.006 * w[1]), a = A * db(lerp(HUMS, x) - 1.5 * dip - 9 * smooth(0.40, 0.75, n) + 5 * hot) * h * (1 + 0.10 * w[0]), fray = 0.36 + 0.40 * bloom, H = this.deep.fill(0);
      this.hums[0].add(H, pitch, a * 1.22, fray, len); this.hums[1].add(H, pitch * 1.19, a * 0.30, 0.9, len); this.hums[2].add(H, pitch * 2, a * 0.27 * (1 - 0.4 * bloom), 0.5, len); this.hums[3].add(H, pitch * 3, a * 0.085, 0.6, len);
      this.low.add(H, pitch * 1.05, a * 0.34, 0.20); const [d1, d2] = this.dull; d1.set(this.sr, 260 + 240 * full, 0.6); d2.set(this.sr, 260 + 240 * full, 0.9); for (let j = 0; j < len; j++) nozzle[j] += d2.run(d1.run(H[j])); // nothing of the hum above 300 Hz
      this.choke.add(nozzle, 150, 0.050 * hot * h, 0.45); // too much fuel: it roars and chokes
      // --- air ---
      if ((this.count++ & 7) === 0) {
        const still = fire ? db(-3 * (1 - smooth(1950, 2300, x))) : 0, wake = smooth(0, 1500, x), shift = Math.pow(over, 0.55), up = Math.pow(over, 0.4); // before it idles only a breath
        this.breath.shape(f => { const q = clamp(f / shift, 99.3, 12690), d = colour(CALM, q) * up, c = still ? colour(CLIMB, q) * wake * still : 0.75 * d * Math.pow(x / 3230, 1.35); return bloom > 0 ? Math.exp(mix(Math.log(c + 1e-9), Math.log(d + 1e-9), bloom)) : c; });
        this.rasp.shape(f => 0.022 * full * h * Math.exp(-0.42 * Math.pow(Math.log2(f / 1500), 2))); // bare hot gas against cold air, dry and torn
      }
      this.breath.add(inlet, Math.exp(0.07 * w[0] + 0.05 * w[1]), len); const speedy = Math.max(0.5, 1 - this.speed / 664), lean = speedy ** 3; this.rasp.add(nozzle, lean * clamp(1 + 0.42 * w[3] + 0.22 * w[4], 0.15, 2.5), len);
      // --- the jet: slower than the later ones, thin and hot ---
      const u = mix(0.25, 1, Math.pow(n, 1.15)), v = this.now, jerk = Math.exp(full * (0.09 * w[3] + 0.07 * w[4] + 0.05 * w[1])), lv = h * lean * jerk * smooth(0.18, 0.56, n); this.uj = 415 * u;
      v[0] = 0.165 * Math.pow(u, 3.6) * lv; v[1] = 0.080 * Math.pow(u, 2.9) * lv; v[2] = mix(120, 185, u); v[3] = 0.95; v[4] = 1100 * mix(0.55, 1, u); v[5] = 0.05 * full; v[6] = 0.20; v[7] = 640;
      // --- single events, and loose blades ticking as it comes to rest ---
      if (hz > 0.12 && hz < 9 && !fire && !this.riedel.busy) { this.clack += hz * 6 * len / this.sr; if (this.clack > 1) { this.clack = -0.7 * Math.abs(this.rng.next()); const t = this.tock.find(q => !q.on); if (t) t.hit(0.008 * (0.45 + Math.abs(this.rng.next())) * smooth(9, 5, hz), 1300 + 700 * this.rng.next(), 4, 0.0006, 0.016); } }
      this.pop.add(nozzle, len); this.pop2.add(nozzle, len); this.bang.add(nozzle, len); this.spark.add(nozzle, len); this.valve.add(nozzle, len); for (const t of this.tock) t.add(inlet, len);
    }
    state() {
      const R = this.riedel, n = this.n * 100; return { n1: n, n2: n, turns: this.rpm, egt: this.egt, lever: this.lever, fuel: this.fuel, petrol: this.petrol, starter: this.starter, lit: this.lit, running: this.running, ab: 0, reverser: 0, heat: this.heat, hot: this.hot, flow: this.lit ? 0.12 + this.n * this.n : 0, speed: this.uj, riedel: R.mode, buzz: R.f, tug: R.mode === 'pull' && R.t < 0.56, pulls: R.pulls, main: this.main, choke: this.slam > 0 };
    }
  }

  F.planes.me262 = sim => {
    const sr = sim.sr, rng = new Rng(262), E = o => new Emitter(sr, o), N = (lo, hi, oct = 1.1, q = 1.2) => new NoiseBank(sr, rng, lo, hi, oct, q), hit = () => new Burst(sr, rng), hill = (f, mid, w) => Math.exp(-w * Math.pow(Math.log2(f / mid), 2));
    const eng = [new Jumo(sim, {}), new Jumo(sim, { idle2: IDLE * 0.9958, top: 0.9962, pace: 1.09, tune: 1.035 })], wayOut = roarOf(128, 12, JUMO), Y = [2.15, -2.15], em = [], jets = [], pit = (g, lp, az, spread, lfe) => ({ cockpit: { g, lp, az, spread, lfe, wet: 0.12 } });
    eng.forEach((e, i) => {
      const s = Math.sign(Y[i]); em.push(E({ name: 'intake', pos: [2.4, Y[i], 1.25], size: 0.9, lfe: 0.05, wet: 0.15, dir: drowned(x => 0.62 + 0.38 * smooth(-0.55, 0.6, x), e, 4), inside: pit(0.62, 1500, 0.75 * s, 0.35, 0.05) }),
        E({ name: 'nozzle', pos: [-1.7, Y[i], 1.25], size: 0.9, lfe: 0.34, wet: 0.16, dir: x => 0.80 - 0.20 * x, inside: pit(0.62, 420, 2.3 * s, 0.5, 0.5) }));
      jets.push({ pos: [-3.8, Y[i], 1.2], size: 3, lfe: 0.36, wet: 0.22, big: wayOut.big, fine: wayOut.fine, split: wayOut.split, now: new Float64Array(8), inside: pit(0.29, 330, 2.7 * s, 0.7, 0.45) });
    });
    const wheels = E({ name: 'wheels', pos: [0, 0, 0.4], size: 4, lfe: 0.30, wet: 0.14, inside: pit(0.8, 900, Math.PI, 0.7, 0.35) }), air = E({ name: 'airframe', pos: [0, 0, 1.6], size: 8, lfe: 0.12, wet: 0.1, inside: pit(1.2, 3000, 0, 1, 0.12) }); em.push(wheels, air);
    const wind = N(30, 9000), roll = N(25, 1200, 1.2), skid = N(500, 5000, 2, 3), land = hit(), joint = hit(); let brake = 0, count = 0, was = '', squeal = 0, road = 0;

    return {
      emitters: em, jets, firstView: 'beside', engines: eng, trim: 0,
      flyby: { from: 1350, to: 1500, speed: 194.4, height: 40, side: 0, slant: 0.26, climb: 0.10, ref: 66 },
      views: {
        beside: { at: [-0.5, 9.5, 0], ref: 7.5, facing: -Math.PI / 2 },
        front: { trim: -2, lift: 4, at: [10, 4.2, 0], ref: 5.7, facing: Math.PI },
        behind: { trim: -4, at: [-16, 7.5, 0], ref: 12, facing: -0.44 },
        cockpit: { trim: 4, lift: 3, inside: true },
        runway: { at: [560, 45, 0], ref: 48, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 2.4, vr: 57, climb: 14, vmax: 235 }, // 17.6 kN push 6.5 t: hardly a quarter of what a fighter with afterburner does
      thrust: () => eng.reduce((a, e) => a + (e.running ? e.n * e.n : 0), 0) / 2, brakes: () => brake,
      control(n, v) {
        const e = eng[+n.slice(-1) - 1], k = n.slice(0, -1);
        if (n === 'throttle') for (const q of eng) q.set(clamp(v, 0, 1)); else if (n === 'brake') brake = v; else if (n === 'warm') eng.forEach(q => q.warm());
        else if (e) { if (k === 'throttle') e.set(clamp(v, 0, 1)); else if (k === 'fuel') e.fuel = !!v; else if (k === 'ring') { if (v) e.pull(); } else if (k === 'starter') e.crank(v); else if (k === 'starterPetrol') e.petrol = !!v; }
      },
      settle() { eng.forEach(e => e.settle()); },
      step(dt, s) {
        eng.forEach(e => e.step(dt, s)); if (was === 'air' && s.motion === 'roll') { land.hit(0.32, 50, 1, 0.006, 0.14, 0.5); squeal = 1; } was = s.motion; squeal = Math.max(0, squeal - dt / 0.5);
        if (s.motion === 'roll' && s.speed > 4) { road += s.speed * dt / 9; if (road > 1) { road -= 1; joint.hit(0.05 * clamp(s.speed / 60, 0.2, 1), 50, 1.1, 0.004, 0.05, 0.6); } }
      },
      render(len, s) {
        eng.forEach((e, i) => { e.render(len, em[i * 2].buf, em[i * 2 + 1].buf); jets[i].now.set(e.now); }); const flow = (s.fly ? s.fly.f.speed : s.speed) / 100;
        if ((count++ & 7) === 0) { wind.shape(f => 0.022 * flow * flow * hill(f, 520, 0.13)); skid.shape(f => 0.10 * squeal * hill(f, 1400, 1.6)); roll.shape(f => (s.motion === 'roll' ? 0.045 * clamp(flow, 0, 1.2) : 0) * hill(f, 85, 0.25)); }
        wind.add(air.buf, 1, len); roll.add(wheels.buf, 1, len); skid.add(wheels.buf, 1, len); land.add(wheels.buf, len); joint.add(wheels.buf, len);
      },
      state: () => ({ engines: eng.map(e => e.state()), brake }),
    };
  };
})(FlightSound);
