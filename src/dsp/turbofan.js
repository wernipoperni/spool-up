// Jet engine with one fan shaft and one core shaft, driven by the numbers of the real engine.
//
// Shafts, starter, fuel and flame follow simple physics; every sound hangs on them:
//   inlet   fan tones, buzz-saw of the supersonic blade tips, compressor whine
//   nozzle  combustor growl, turbine tones smeared by the turbulent jet, fine jet noise
//   now     eight numbers about the jet's turbulence behind the nozzle; Sim.thunder makes its roar and crackle
(F => {
  'use strict';
  const { B, TAU, clamp, mix, smooth, db, Rng, Wander, OnePole, SVF, NoiseBank, RotorTable, Tone, Lobe, LARGE, FINE, effort } = F;
  const lerp = (table, x) => {
    if (x <= table[0][0]) return table[0][1];
    for (let i = 1; i < table.length; i++) if (x <= table[i][0]) { const [a, b] = table[i - 1], [c, d] = table[i]; return b + (d - b) * (x - a) / (c - a); }
    return table[table.length - 1][1];
  };

  // Where the roar of a jet goes, by angle from the nose in degrees: the big turbulence backwards at a
  // slant (loudest at 125 to 145 degrees, further forward the hotter the jet), the fine one everywhere.
  const roarOf = (loudest, front = 15, o) => {
    const law = (chi, v) => { const p = loudest - 55 * v[5]; return chi < p ? -Math.min(front, (p - chi) * 0.28) : chi < p + 22 ? 0 : -0.2 * (chi - p - 22); };
    const way = { big: (chi, v) => db(law(chi, v)), fine: chi => db(-0.09 * Math.max(0, 140 - chi)) }; if (!o) return way;
    // Jets faster than sound (o = the engine), after calibrated measurements around an F-35, 0 to 160 degrees (James, Salton, Downing 2015;
    // Reichman et al. 2018): the deep roar is a narrow beam that dies away fast beside and ahead of it. What is left there is the second hill, higher up
    // beside the jet: there 1 kHz leads and 100 Hz is 8 to 12 dB weaker. Forward its strength hangs on the pressure in the nozzle and hardly on the burner.
    const start = u => Math.min(140, 179 - Math.acos(Math.min(1, 340 / (0.7 * u))) * 57.3), dry = start(o.jet.speed), hot = o.ab ? start(o.ab.speed) : dry, [s0, s1] = o.jet.shift;
    // out: level of the deep roar and of the second hill, share of the shocks, pitch of the second hill, level of the fine noise (loudest just ahead of the beam)
    way.split = (chi, v, out, air = 0) => {
      const old = law(chi, v), on = smooth(0.35, 0.9, v[5] / s0), lit = o.ab ? clamp((v[5] - s0) / (s1 - s0), 0, 1) : 0, p = mix(dry, hot, lit), x = p - chi, y = x - 10, edge = on * lit * Math.exp(-(((x - 6) / 15) ** 2));
      out[0] = db(x > 0 ? mix(old, -23 * (1 - Math.exp(-x / 18)), on) : old);
      out[1] = db(y > 0 ? mix(old, -mix(12, 14, lit) * (1 - Math.exp(-y / mix(15, 22, lit))), on) : x > 0 ? mix(old, 0, on) : old) * db(3 * edge);
      out[2] = mix(1, Math.max(smooth(55, 92, chi), 0.5 * air), on); // no crackle ahead of a standing jet; in flight some
      out[3] = 1 + 0.9 * on * Math.exp(-(((chi - 85) / 22) ** 2)); out[4] = db(3.5 * edge - 4 * on * (1 - lit) * (1 - smooth(95, 128, chi)));
    };
    return way;
  };
  // The same measurements: at full thrust everything you hear ahead of the aircraft, whine and saw of the fan included, stays 16 dB below the beam behind it.
  // Outside only; the intakes of older jets are given about 5 dB more, because a straight duct hides the fan less (estimated).
  const drowned = (dir, e, dB, mid = 0) => x => { const n = e.n1 / e.o.max1; return dir(x) * db(-dB * effort(e) - mid * smooth(0.70, 0.86, n) * (1 - smooth(0.94, 1, n))); }; // mid: the saw is loudest shortly before full thrust, without this more lever would mean less noise ahead

  // short events: click, thump, hiss of a valve, whoomp of a flame
  class Burst {
    constructor(sr, rng) { this.sr = sr; this.r = rng; this.f = new SVF(); this.on = false; }
    hit(level, hz, q, attack, decay, noise = 1) { this.f.set(this.sr, hz, q); this.t = 0; this.level = level; this.hz = hz; this.a = attack; this.d = decay; this.noise = noise; this.p = 0; this.on = true; this.gain = Math.sqrt(q / Math.max(hz, 20) * this.sr / 4); }
    add(out, len = B) {
      if (!this.on) return; const dt = 1 / this.sr; let e = 0;
      for (let j = 0; j < len; j++) {
        const t = this.t; e = (1 - Math.exp(-t / this.a)) * Math.exp(-t / this.d); this.t += dt; this.p += this.hz * (1 + 0.8 * Math.exp(-t / this.d * 3)) * dt;
        this.f.run(this.r.next() * this.gain); out[j] += this.level * e * (this.noise * this.f.bp + (1 - this.noise) * Math.sin(this.p * TAU));
      }
      if (this.t > this.a * 5 && e < 1e-4) this.on = false;
    }
  }

  // smooths a table so that no overtone comes near the limit of the audio format
  const soften = (table, width) => {
    const n = table.n, t = table.t, w = Math.max(1, Math.round(width * n)), s = new Float32Array(n);
    for (let pass = 0; pass < 3; pass++) { let a = 0; for (let i = -w; i <= w; i++) a += t[(i + n) % n]; for (let i = 0; i < n; i++) { s[i] = a / (2 * w + 1); a += t[(i + w + 1) % n] - t[(i - w + n) % n]; } for (let i = 0; i < n; i++) t[i] = s[i]; }
    let e = 0; for (let i = 0; i < n; i++) e += t[i] * t[i]; e = Math.sqrt(e / n); for (let i = 0; i < n; i++) t[i] /= e; t[n] = t[0]; return table;
  };

  // Gives a blade table the strengths of measured shaft tones (dB, 0 = blade tone). The phases stay
  // those of real shocks, so it still rasps; tilt makes low tones stronger, as shocks merge at high speed.
  const voice = (table, blades, orders, tilt, rest, rng) => {
    const n = table.n, t = table.t, K = blades * 4, out = new Float32Array(n);
    for (let k = 1; k <= K; k++) {
      const c = Math.cos(TAU * k / n), d = Math.sin(TAU * k / n); let x = 1, y = 0, a = 0, b = 0;
      for (let i = 0; i < n; i++) { a += t[i] * x; b += t[i] * y; const z = x * c - y * d; y = y * c + x * d; x = z; }
      const known = typeof orders === 'function' ? orders(k, rng) : orders[k], full = k % blades === 0, level = known !== undefined ? known : full ? -2 - 5 * (k / blades - 1) : -17 - k * 0.06, m = db(level + rng.next() * 2.5 + (full ? 0 : rest + tilt * Math.log2(blades / k)) - 3 * Math.max(0, k / blades - 2)), q = Math.hypot(a, b) || 1;
      a *= m / q; b *= m / q; x = 1; y = 0; for (let i = 0; i < n; i++) { out[i] += a * x + b * y; const z = x * c - y * d; y = y * c + x * d; x = z; }
    }
    let e = 0; for (let i = 0; i < n; i++) e += out[i] * out[i]; e = Math.sqrt(e / n); for (let i = 0; i < n; i++) t[i] = out[i] / e; t[n] = t[0]; return table;
  };

  class Turbofan {
    // o: see b777.js and b1b.js
    constructor(sim, o) {
      this.o = o; const sr = this.sr = sim.sr, rng = this.rng = new Rng(sim.rng.next() * 1e6 | 0), T = () => new Tone(sr, rng);
      this.n1 = 0; this.n2 = 0; this.lever = 0; this.fuel = false; this.starter = false; this.air = 0; this.lit = false; this.heat = 0; this.hot = 0; this.wait = 0; this.opened = -1; this.egt = 15; this.rev = 0; this.revWant = 0; this.ab = 0; this.abWant = 0; this.abLit = 0; this.push = 0; this.stall = 0; this.cut = false;
      this.p1 = Math.abs(rng.next()); this.p2 = 0; this.tick = 0; this.count = 0; this.lag = Math.abs(rng.next()) * 0.45;
      const n = o.fan.blades; // four copies of the same fan, from almost even to badly uneven shocks; same blades, so the melody stays the same
      const seed = rng.next() * 1e6 | 0; this.saw = [0.02, 0.10, 0.26, 0.44].map(u => soften(new RotorTable(4096).shocks(n, new Rng(seed), u, u * 0.9), 0.045 / n));
      if (o.fan.orders) this.saw.forEach((t, i) => voice(t, n, o.fan.orders, [0, 0, 0, 2.2][i], [-26, -9, 0, 1][i], new Rng(seed + 7)));
      this.sawG = [0, 0, 0, 0]; this.sawW = [0, 1, 2, 3].map(() => new Wander(rng, sr, 0.12));
      this.fan = [T(), T(), T(), T()]; this.fan2 = T(); this.boost = [T(), T()]; this.core = (o.core.blades).map(T); this.hum = [T(), T(), T()]; this.turb = o.turbine.map(T); this.star = [T(), T(), T()]; this.box = [T(), T()]; this.howl = [0, 1, 2, 3, 4, 5].map(T); this.howlHz = 0;
      this.inNoise = new Lobe(sr, rng, FINE, 0.05, 0.5); this.growl = [new Lobe(sr, rng, LARGE, 0.07, 0.6), new Lobe(sr, rng, LARGE, 0.04, 0.4)];
      this.now = new Float64Array(8); this.gust = new Wander(rng, sr, 0.22); this.gust2 = new Wander(rng, sr, 1.3); this.hunt = new Wander(rng, sr, 1.8); this.growlW = new Wander(rng, sr, 0.12);
      this.pop = new Burst(sr, rng); this.pop2 = new Burst(sr, rng); this.click = new Burst(sr, rng); this.valve = new Burst(sr, rng); this.spark = new Burst(sr, rng); this.clack = new Burst(sr, rng);
      this.flutter = 0;
    }

    // skips the start: idling since a while
    warm() { const o = this.o; this.fuel = this.lit = true; this.starter = false; this.heat = 1; this.n2 = o.idle2; this.n1 = lerp(o.map, o.idle2); this.egt = 470; }

    // after a flight: at once where the lever would bring it in the end
    settle() { const o = this.o; if (!this.running) return; this.n2 = mix(o.idle2, o.max2, Math.pow(clamp(this.lever, 0, 1), o.leverCurve || 0.8)); this.n1 = lerp(o.map, this.n2); this.push = 0; this.ab = o.ab && this.lever > 0.9 ? this.abWant : 0; this.abLit = this.ab > 0.02 ? 1 : 0; this.egt = mix(o.egt[0], o.egt[1], Math.pow(clamp(this.n1 / o.max1, 0, 1), 1.6)); }

    get running() { return this.lit && this.n2 > this.o.idle2 * 0.93; }

    step(dt, sim) {
      const o = this.o, rng = this.rng, idle = o.idle2, was = this.air;
      this.speed = sim.fly ? sim.fly.f.speed : sim.speed;
      // starter: air opens, turbine pulls the core round, lets go when the flame can do it alone
      if (this.starter && (this.n2 > o.cutout || this.cut)) { this.starter = false; this.click.hit(0.05, 900, 2, 0.001, 0.03); this.valve.hit(0.05, 2600, 0.6, 0.02, 0.35); }
      this.air = clamp(this.air + (this.starter ? dt / 0.7 : -dt / 0.4), 0, 1); if (was === 0 && this.air > 0) this.valve.hit(0.06, 1800, 0.6, 0.05, 0.5);
      if (this.starter) this.n2 += (o.motor - this.n2) / o.motorTau * dt * this.air * (this.n2 < o.motor ? 1 : 0);

      // fuel and flame
      if (!this.fuel) this.opened = -1; else if (this.opened < 0) this.opened = this.n2; // how fast it turned when the tap was opened
      const spark = this.fuel && !this.lit && this.n2 > 0.03;
      if (spark) { this.tick -= dt; if (this.tick <= 0) { this.tick = 0.55 + rng.next() * 0.04; this.spark.hit(0.035, 3100, 1.2, 0.0004, 0.007); } this.wait += dt; } else if (!this.fuel) this.wait = 0;
      if (spark && this.n2 > 0.08 && this.wait > o.lightDelay * (1 + 0.12 * Math.sin(this.p1 * 9))) {
        this.lit = true; const wet = clamp((this.wait - o.lightDelay) / 3, 0, 1); this.hot = Math.max(clamp((o.minFuel - this.n2) / 0.12, 0, 1), 0.6 * clamp((o.minFuel - this.opened) / (0.6 * o.minFuel), 0, 1)); // too little air when it lights, or a puddle of fuel that came too early
        this.pop.hit(o.lv.light * (1 + this.hot * 2 + wet), 42, 0.8, 0.045, 0.30, 0.55); this.pop2.hit(o.lv.light * 0.55 * (1 + this.hot), 190, 0.6, 0.09, 0.55); this.heat = 0;
      }
      if (this.lit && (!this.fuel || this.n2 < 0.05)) { this.lit = false; this.valve.hit(o.lv.light * 0.25, 260, 0.5, 0.02, 0.4); }
      this.heat = clamp(this.heat + (this.lit ? dt / 1.4 : -dt / 0.5), 0, 1);

      // core shaft
      const top = o.max2, dry = clamp(this.lever, 0, 1), goal = this.lit ? mix(idle, top, Math.pow(dry, o.leverCurve || 0.8)) * (1 + 0.0012 * this.hunt.step()) : 0;
      let push = 0;
      if (this.lit) {
        if (this.n2 < idle * 0.97) { const x = clamp((this.n2 - 0.15) / (idle - 0.15), 0, 1), help = this.starter ? 1 : this.n2 > o.cutout * 0.85 ? 1 : 0.05; push = o.spool * (0.5 + 0.9 * x - 0.35 * x * x * x) * help * (1 - 0.6 * this.hot) * this.heat; this.n2 += push * dt; }
        else { const x = (this.n2 - idle) / (top - idle), up = o.accel * mix(0.30, 1, smooth(0, 0.42, x)), v = clamp((goal - this.n2) * 2.6, -o.decel * mix(0.35, 1, smooth(0.05, 0.6, x)), up); this.n2 += v * dt; push = v; }
      } else if (!this.starter) this.n2 = Math.max(0, this.n2 - (this.n2 * o.drag + 0.0016) * dt);
      this.push += (push / o.accel - this.push) * dt * 6;
      // fan shaft follows the gas
      const want = lerp(o.map, this.n2) * (this.lit ? 1 : 0.55), tau = want > this.n1 ? mix(3.2, o.fanLag, smooth(0.1, 0.5, this.n1)) : mix(o.coast, o.fanLag * 1.2, smooth(0.12, 0.6, this.n1));
      this.n1 = Math.max(0, this.n1 + (want - this.n1) / tau * dt - (this.n1 < 0.03 && !this.lit && !this.starter ? dt * 0.0012 : 0));
      this.hot = Math.max(0, this.hot - dt / 14);
      const egt = this.lit ? mix(o.egt[0], o.egt[1], Math.pow(clamp(this.n1 / o.max1, 0, 1), 1.6)) + this.push * 130 + this.hot * 420 + (this.n2 < idle * 0.9 ? 120 * this.heat : 0) : 15 + this.n2 * 60;
      this.egt += (egt - this.egt) * dt * (this.lit ? 0.9 : 0.05);

      this.rev += clamp(this.revWant - this.rev, -dt / 1.6, dt / 1.6);
      // afterburner: needs a core near full speed, lights with a bang, then fills up stage by stage
      const ready = this.running && this.n2 > mix(idle, top, 0.86); const wantAB = ready ? clamp(this.abWant, 0, 1) : 0;
      if (o.ab && wantAB > 0.02 && !this.abLit) { this.abWait = (this.abWait || 0) + dt; if (this.abWait > o.ab.delay + this.lag) { this.abLit = 1; this.pop.hit(o.lv.abBang, 34, 0.7, 0.03, 0.34, 0.4); this.pop2.hit(o.lv.abBang * 0.7, 120, 0.5, 0.05, 0.7); } }
      if (wantAB <= 0.02) { if (this.abLit) this.pop2.hit(o.lv.abBang * 0.22, 90, 0.5, 0.03, 0.25); this.abLit = 0; this.abWait = 0; this.lag = Math.abs(rng.next()) * 0.45; }
      this.ab += clamp((this.abLit ? Math.max(0.16, wantAB) : 0) - this.ab, -dt / 0.28, dt / (this.ab < 0.16 ? 0.16 : 1.1));
    }

    render(len, inlet, nozzle) {
      const o = this.o, sr = this.sr, lv = o.lv, n1 = this.n1, n2 = this.n2, f1 = n1 * o.rpm1 / 60, f2 = n2 * o.rpm2 / 60, x1 = n1 / o.max1, x2 = n2 / o.max2, tip = f1 * Math.PI * o.fan.dia / 340, axial = 0.08 + 0.42 * x1, rel = Math.hypot(tip, axial);

      // --- inlet ---
      if (f1 > 0.3) {
        const haze = 0.42 - 0.2 * x1, g = lv.fan * Math.pow(clamp(tip, 0, 1.4), o.fan.grow || 1.6) * (1 - 0.7 * smooth(1.0, 1.25, rel)), b = f1 * o.fan.blades;
        this.fan[0].add(inlet, b, g * 0.85, haze, len); this.fan[1].add(inlet, b * 2, g * 0.9, haze, len); this.fan[2].add(inlet, b * 3, g * 0.32, haze, len);
        if (o.fan.blades2) { const c = f1 * o.fan.blades2; this.fan2.add(inlet, c, g * 0.5, haze, len); this.fan[3].add(inlet, c + b, g * 0.35, haze, len); } else this.fan[3].add(inlet, b * 4, g * 0.36, haze, len);
        if (o.booster) { const q = lv.booster * Math.pow(x1, 0.9) * (1 - 0.75 * smooth(0.6, 1, x1)); this.boost[0].add(inlet, f1 * o.booster, q, 0.25, len); this.boost[1].add(inlet, f1 * o.booster * 1.08, q * 0.55, 0.3, len); }
        this.p1 = this.buzz(inlet, len, f1, smooth(1.0, 1.22, rel) * lv.buzz * (1 - 0.3 * smooth(1.25, 1.5, rel)), smooth(1.02, 1.42, rel));
        // low speed: loose blade roots tick as the fan turns
        if (o.clatter && f1 < 2.2 && f1 > 0.05) { this.cl = (this.cl || 0) + f1 * o.clatter * len / sr; if (this.cl > 1) { this.cl = -Math.abs(this.rng.next()) * 0.5; this.clack.hit(lv.fan * 0.10 * (0.5 + Math.abs(this.rng.next())), 1500 + 900 * this.rng.next(), 4, 0.0005, 0.012); } }
      }
      if (f2 > 0.5) {
        // compressor: each front stage its own whine; loudest at idle, where nothing covers it
        const g = lv.core * Math.pow(clamp(x2, 0, 1.1), 1.5) * (1 - 0.45 * smooth(0.75, 1, x2));
        for (let i = 0; i < this.core.length; i++) this.core[i].add(inlet, f2 * o.core.blades[i], g * o.core.mix[i], 0.10 + 0.05 * i, len);
        // one tooth of the gearbox, a trace of shaft imbalance
        this.box[0].add(inlet, f2 * o.gear, g * 0.16, 0.06, len); this.box[1].add(inlet, f2 * o.gear * 1.37, g * 0.09, 0.06, len); this.hum[0].add(nozzle, f2, lv.shaft * x2 * x2, 0.05, len); this.hum[1].add(nozzle, f1, lv.shaft * 1.2 * x1 * x1, 0.05, len);
      }
      if (this.air > 0.01 || this.star[0].g > 1e-6) { // starter turbine
        const s = f2 * o.starter.ratio, g = lv.starter * this.air * clamp(0.35 + n2 / o.cutout, 0, 1); this.star[0].add(inlet, s * o.starter.blades, g, 0.12, len); this.star[1].add(inlet, s * o.starter.teeth, g * 0.55, 0.08, len); this.star[2].add(inlet, s * 2, g * 0.25, 0.05, len);
      }
      this.inNoise.add(inlet, 700 + 1700 * x1, lv.inlet * (Math.pow(x1, 2.3) + 0.10 * x2 * x2) + lv.starter * 0.8 * this.air, 0.14);
      this.click.add(inlet, len); this.valve.add(inlet, len); this.spark.add(nozzle, len); this.clack.add(inlet, len);

      // --- nozzle: combustor, turbine, fine jet noise ---
      const h = this.heat, power = Math.pow(x1, 2.0), ab = this.ab, J = o.jet, u = J.speed * mix(0.25, 1, Math.pow(x1, 1.15)), uj = u + ab * (o.ab ? o.ab.speed - J.speed : 0), wind = Math.max(0.5, 1 - this.speed / Math.max(500, uj * 1.6));
      this.uj = uj;
      const low = lv.growl * h * (0.45 + 0.5 * power + 0.35 * clamp(this.push, 0, 1) + 0.5 * this.hot + (n2 < o.idle2 * 0.9 ? 0.45 : 0)) * Math.exp(0.10 * this.growlW.step()) * (o.ab ? 1 - 0.65 * smooth(0.6, 1, x1) : 1);
      this.growl[0].add(nozzle, mix(50, 90, x2), low * 0.7, 0.22); this.growl[1].add(nozzle, mix(150, 330, x2), low * 0.7, 0.18); // rumble of the combustor, two hills
      // Loudness laws: real jets span 45 dB from idle to afterburner, folded here to about 27.
      const v = this.now, x = u / J.speed, fill = ab <= 0 ? 0 : 0.35 * Math.min(1, ab / 0.16) + 0.65 * Math.max(0, ab - 0.16) / 0.84, air = Math.pow(wind, 3);
      this.flutter = (this.flutter + (6.1 + 1.4 * this.gust.step()) * len / sr) % 1; const shake = 1 + 0.45 * this.rev * Math.sin(this.flutter * TAU) * (0.6 + 0.4 * this.gust2.step());
      v[0] = lv.jet * Math.pow(x, 3.3) * h * db(fill * (o.ab ? o.ab.gain : 0)) * air * shake * (1 + 0.5 * this.rev); v[1] = lv.fine * Math.pow(x, 2.5) * h * db(fill * (o.ab ? o.ab.gain * 0.75 : 0)) * air * shake * (1 + 0.8 * this.rev);
      v[2] = mix(mix(J.peak[0], J.peak[1], x), J.peak[2] || 0, ab); v[3] = mix(J.hump[0], J.hump[1], ab); v[4] = J.finePeak * mix(0.55, 1, x) * (1 + 0.25 * ab); v[7] = J.peak2;
      v[5] = J.shift[0] * Math.pow(smooth(0.45, 1, x), 1.5) + fill * (J.shift[1] - J.shift[0]); v[6] = 0.17 + 0.05 * x + 0.10 * ab + 0.28 * this.rev;
      const tg = lv.turbine * (0.25 + 0.75 * x1) * (1 - 0.7 * smooth(0.55, 1, x1)) * clamp(x1 * 6, 0, 1); for (let i = 0; i < this.turb.length; i++) this.turb[i].add(nozzle, f1 * o.turbine[i], tg * (1 - i * 0.25), clamp(0.34 + 0.75 * x1, 0, 0.99), len);
      if (o.howl) this.moan(nozzle, len, f1, f2);
      this.pop.add(nozzle, len); this.pop2.add(nozzle, len);
    }

    // The shocks standing on the blade tips. No two blades are the same, so instead of one tone the
    // whole row of shaft tones appears: the rasping "circular saw" of a big fan at take-off power.
    buzz(out, len, f1, level, ragged) {
      const s = this.sawG, W = this.sawW, at = ragged * 2.999, i = at | 0, fr = at - i; let p = this.p1; const dp = f1 / this.sr;
      if (level < 1e-5 && this.sawL < 1e-5) return (p + dp * len) % 1;
      const l0 = this.sawL || 0, dl = (level - l0) / len; let l = l0; const g = [0, 0, 0, 0]; g[i] = Math.cos(fr * Math.PI / 2); g[i + 1] = Math.sin(fr * Math.PI / 2);
      const T = this.saw, d = [0, 0, 0, 0]; for (let k = 0; k < 4; k++) { g[k] *= Math.exp(0.16 * W[k].step()); d[k] = (g[k] - s[k]) / len; }
      for (let j = 0; j < len; j++) { p += dp; if (p >= 1) p -= 1; l += dl; let v = 0; for (let k = 0; k < 4; k++) { s[k] += d[k]; if (s[k] > 1e-4) v += s[k] * T[k].at(p); } out[j] += v * l; }
      this.sawL = level; return p;
    }

    // hollow moan of the flame while the engine crawls through its lower speeds; rest = the share of it that stays at idle and goes with more power
    moan(out, len, f1, f2) {
      const h = this.o.howl, x = this.n2, w = lerp(h.pitch, x) * (1 + 0.012 * this.gust2.v), g = this.o.lv.howl * smooth(h.from, h.from + 0.04, x) * Math.max(1 - smooth(h.to - 0.07, h.to, x), (h.rest || 0) * (1 - smooth(this.o.idle2 + 0.02, this.o.idle2 + 0.12, x))) * Math.max(this.heat * (this.lit ? 1 : 0.5), (h.cold || 0.13) * this.air);
      this.howlHz += (w - this.howlHz) * (Math.abs(w - this.howlHz) > 25 && this.howlHz > 0 ? 0.03 : 0.2); if (g < 1e-6 && this.howl[0].g < 1e-6) return;
      this.wail = ((this.wail || 0) + (4.3 + this.gust.v) * len / this.sr) % 1; const q = g * db(1.6 * Math.sin(this.wail * TAU) + 1.2 * this.growlW.v);
      for (let i = 0; i < 6; i++) this.howl[i].add(out, this.howlHz * (i + 1), q * h.over[i], (h.haze || 0.30) + 0.05 * i, len);
    }

    state() {
      return { n1: this.n1 * 100, n2: this.n2 * 100, egt: this.egt, lever: this.lever, fuel: this.fuel, starter: this.starter, lit: this.lit, running: this.running, ab: this.ab, reverser: this.rev, heat: this.heat, hot: this.hot, flow: this.lit ? 0.12 + Math.pow(this.n1 / this.o.max1, 2) + this.ab * 3.2 : 0, speed: this.uj };
    }
  }

  // small gas turbine in the tail that makes the starting air
  class Apu {
    constructor(sim, o) { this.o = o; const sr = this.sr = sim.sr, rng = this.rng = new Rng(sim.rng.next() * 1e6 | 0); this.n = 0; this.on = false; this.load = 0; this.want = 0; this.lit = 0; this.t = [0, 1, 2].map(() => new Tone(sr, rng)); this.bank = new NoiseBank(sr, rng, 60, 12000, 1.2, 1.1); this.pop = new Burst(sr, rng); this.count = 0; }
    step(dt) {
      if (this.on) { if (this.n < 0.18) this.n += dt * 0.045; else { if (!this.lit) { this.lit = 1; this.pop.hit(0.05, 90, 0.7, 0.03, 0.2); } this.n += clamp((1 - this.n) * 0.9, 0, 0.115) * dt; } }
      else { this.lit = 0; this.n = Math.max(0, this.n - (this.n * 0.13 + 0.006) * dt); }
      this.load += (this.want - this.load) * dt * 2.2;
    }
    get ready() { return this.n > 0.95; }
    render(len, out) {
      const o = this.o, n = this.n; if (n < 0.004) return; const f = n * o.rpm / 60, g = o.level * Math.pow(n, 2);
      this.t[0].add(out, f * o.blades[0], g * 0.11, 0.3, len); this.t[1].add(out, f * o.blades[1], g * 0.07, 0.35, len); this.t[2].add(out, f, g * 0.10, 0.05, len);
      if ((this.count++ & 7) === 0) this.bank.shape(q => g * (0.7 + 0.5 * this.load) * (this.lit ? 1 : 0.3) * 0.34 * Math.exp(-0.22 * Math.pow(Math.log2(q / 520), 2)));
      this.bank.add(out, 1, len); this.pop.add(out, len);
    }
  }

  Object.assign(F, { Turbofan, Apu, Burst, lerp, roarOf, drowned });
})(FlightSound);
