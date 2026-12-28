// V-1 flying bomb: one Argus pulse jet, a steel tube with a grid of flaps in front that fires about 48 times a second. Nothing in it turns.
(F => {
  'use strict';
  const { B, TAU, clamp, mix, smooth, db, Rng, Wander, SVF, NoiseBank, Emitter, Burst, Sim, lerp } = F;

  // Measured in films of three original engines (museum runs): the beat (47 to 50 Hz, 1 to 2 Hz sharp at first, wandering by half a hertz within seconds), its overtones, the roar between them by octave,
  // how that roar swells and dies within every single beat, how unequal the beats are, the start (39 dB within 0.1 s) and the stop (0.4 s, the beat running up from 49 to 53 Hz).
  // Start with compressed air, acetylene and one spark plug, hose and cable taken off once it is hot, afterwards it lights itself; 45 to 55 beats a second; 2.7 kN: Wikipedia (Argus As 014).
  // Steam catapult of hydrogen peroxide and a permanganate, 49 m of rail, 240 km/h needed to stay up, 640 km/h at 600 to 900 m, 8.32 x 5.37 m, 2,150 kg, heard more than 16 km away, 6,184 people killed around London,
  // fuel stops in the dive and with it the engine, which was not intended: Wikipedia (V-1 flying bomb). Speed at the end of the ramp: 320 km/h there, 370 in another source; here 360. The often quoted 580 km/h is a flying speed.
  // Prisoners of the camp Mittelbau-Dora had to build it: Smithsonian, airandspace.si.edu, "Wonder Weapons and Slave Labor". A fire-command bunker stood beside the ramp: landmarkscout.com, Val Ygot.
  // How far it can be throttled: no figure found for the Argus. A pulse jet built today (Wave Engine J-1) gives 55 to 100 % of its thrust, and its beat stays the same; the lever follows that.
  // Estimated: all loudness (no calibrated measurement found; placed by ear logic beside the Me 262), clatter of the flaps, hiss of the hose, sound of the catapult, walls of the bunker, angle of the ramp, glide.
  const LOW = 0.55, BEAT = 48.45, N = 512, LEVEL = 0.055, HARD = 5, RAIL = 49, LEAVE = 100, TILT = 6 * Math.PI / 180;
  const OVER = [0, -3, -1, -8, -7.5, -13, -14, -16, -21, -20, -20, -21]; // overtones in dB: between the film with the good bass and the one with the good near sound
  const ROAR = [[63, -13], [125, -9], [250, -0.5], [500, 7], [1000, 9.5], [2000, -1], [4000, -10.5], [8000, -13], [16000, -22]].map(([f, v]) => [Math.log2(f), v]);
  const SWELL = [3.5, 5, 4, 2.5, 1, 1, 1, 0, -2, -6, -10, -12, -13, -14, -14, -13].map(db), SWELL2 = [1.5, 1.5, 1, 1, 1, 1, 0.5, 0, -1, -2, -2.5, -3, -3, -2.5, -1.5, -0.5].map(db); // the roar over one beat, above and below 700 Hz

  // One beat as a wave. Only the strengths of the overtones are known; the phases follow from them for a blow that does everything it does as early as possible (minimum phase, by way of the cepstrum).
  const blow = tilt => {
    const lv = k => (k < 1 ? -14 : k <= 12 ? OVER[k - 1] : -21 - 1.3 * (k - 12)) + tilt(k), ln = [], c = [], out = new Float32Array(N + 1), T = 60; for (let k = 0; k <= N / 2; k++) ln.push(Math.log(db(Math.max(-75, lv(k)))));
    for (let n = 1; n < N / 2; n++) { let s = ln[0] + ln[N / 2] * (n & 1 ? -1 : 1); for (let k = 1; k < N / 2; k++) s += 2 * ln[k] * Math.cos(TAU * k * n / N); c[n] = s / N; }
    for (let k = 1; k <= T; k++) { let turn = 0; for (let n = 1; n < N / 2; n++) turn -= 2 * c[n] * Math.sin(TAU * k * n / N); const a = Math.exp(ln[k]); for (let i = 0; i < N; i++) out[i] += a * Math.cos(TAU * k * i / N + 0.75 * turn); }
    out[N] = out[0]; return out;
  };

  class Argus {
    constructor(sim) {
      const sr = this.sr = sim.sr, r = this.r = new Rng(14), K = () => new Burst(sr, r), bank = (lo, hi) => new NoiseBank(sr, r, lo, hi, 1.5, 1.3); this.o = { max1: 1 };
      this.air = this.gas = this.spark = this.fuel = this.lit = false; this.lever = 0; this.mist = 0; this.heat = 0; this.flow = 0; this.n1 = 0; this.wait = 0; this.rest = 0; this.dead = 9; this.sharp = 0; this.f = this.f0 = BEAT; this.breath = 0; this.leak = 0; this.tick = 0; this.said = ''; this.quiet = 0;
      this.wave = [blow(() => 0), blow(k => k === 3 || k === 5 ? 3 : k < 3 ? -9 : k > 12 ? 4 : -1)]; // the second one is mixed in by chance, so that no two beats have the same colour
      this.p = 0; this.g = this.gr = 0; this.a = this.b = this.h = this.m = 1; this.x = 0; this.boost = 0; this.e1 = this.e2 = 0;
      this.deep = bank(55, 340); this.mid = bank(355, 690); this.top = bank(720, 14000); this.tmp = [0, 1, 2].map(() => new Float32Array(B)); this.fresh = 0; this.soft = new SVF().set(sr, 2900, 0.62);
      this.sway = [new Wander(r, sr, 1.6), new Wander(r, sr, 0.35), new Wander(r, sr, 0.5)];
      this.last = this.lastR = 1; this.hits = new Float64Array(512); this.at = 0; this.kn = 0; this.metal = [1320, 2250, 3600, 5700].map((f, i) => new SVF().set(sr, f, 7 - i));
      this.boom = K(); this.crack = K(); this.bark = K(); this.valve = K(); this.clank = K(); this.puff = K(); this.pops = [K(), K()]; this.zap = K();
      this.jet = new NoiseBank(sr, r, 500, 12000, 1.2, 1.2); this.pipe = new NoiseBank(sr, r, 70, 420, 3, 4); this.seep = new NoiseBank(sr, r, 2500, 12000, 1, 1.4);
    }
    get plugged() { return this.air || this.gas || this.spark; }
    get running() { return this.lit && !this.plugged; } // alone, without hose and cable
    warm() { this.fuel = this.lit = true; this.air = this.gas = this.spark = false; this.heat = this.flow = 1; this.sharp = this.boost = 0; this.n1 = this.goal(); this.g = this.gr = 1; }
    settle() { this.boost = this.sharp = 0; if (this.lit) this.n1 = this.goal(); }
    goal() { return mix(LOW, 1, this.lever); }
    set(k, v) {
      v = !!v; if (this[k] === v) return; this[k] = v;
      if (k === 'air') this.valve.hit(0.020, v ? 520 : 380, 1.2, 0.001, 0.03, 0.8); else if (k === 'gas') this.valve.hit(0.010, 1400, 1.5, 0.0008, 0.015, 0.8); else if (k === 'fuel') this.valve.hit(0.018, 760, 1.4, 0.001, 0.02, 0.8);
    }
    unplug() { if (!this.plugged) return; if (this.air) this.puff.hit(0.035, 2600, 0.5, 0.006, 0.16); this.clank.hit(0.024, 1750, 3, 0.0006, 0.03, 0.8); this.air = this.gas = this.spark = false; }
    light(m) {
      this.lit = true; this.dead = 0; this.p = 1; this.f = this.f0 = BEAT + 1.7; this.sharp = 1.9; this.boost = 0.5 + 0.6 * m; this.n1 = 0.72; this.g = this.gr = 1; this.mist = 0; this.x = 0;
      this.boom.hit(0.10 * (0.6 + 0.4 * m), 58, 0.7, 0.004, 0.055, 0.35); this.bark.hit(0.075 * (0.6 + 0.4 * m), 185, 0.7, 0.002, 0.035, 0.7); this.crack.hit(0.045, 1100, 0.5, 0.0008, 0.022);
    }
    die() { this.lit = false; this.dead = 0; }
    step(dt, sim) {
      const r = this.r, up = !!sim.fly || sim.motion !== 'stand'; if (up) this.air = this.gas = this.spark = false; // the hose stays on the ground, and so does the spark
      const feed = this.air && this.gas; this.mist = this.lit ? 0 : clamp(this.mist + (this.gas ? dt / (this.air ? 1.1 : 2) : -dt / 0.7), 0, 1.2); this.rest = Math.max(0, this.rest - dt); this.quiet = Math.max(0, this.quiet - dt); if (!this.quiet) this.said = '';
      if (this.spark && (this.tick -= dt) <= 0) { this.tick = 0.011; this.zap.hit(0.0045 * (1 + 0.4 * r.next()), 4200, 1, 0.0002, 0.0016); }
      if (this.spark && !this.lit) {
        this.wait += dt; if (this.wait > 0.12 && !this.rest) {
          if (this.air && this.mist > 0.25) this.light(this.mist);
          else if (!this.air && this.mist > 0.6) { this.mist = 0; this.rest = 1.5; this.said = 'stale'; this.quiet = 5; this.pops[0].hit(0.10, 85, 0.8, 0.008, 0.09, 0.4); this.pops[1].hit(0.05, 260, 0.6, 0.01, 0.12); } // gas without fresh air: one thud, and out
          else if (this.air && this.fuel && !this.gas) { this.rest = 0.6 + 0.35 * r.next(); this.said = 'cold'; this.quiet = 3; this.pops[r.next() > 0 ? 1 : 0].hit(0.065 * (1 + 0.6 * r.next()), 130 + 40 * r.next(), 0.7, 0.006, 0.05, 0.6); } // the main fuel hardly burns in a cold tube
        }
      } else this.wait = 0;
      if (this.lit) {
        this.heat = Math.min(1, this.heat + (1.06 - this.heat) * dt / 4.5); this.sharp *= Math.exp(-dt / 5.5);
        if (!feed && !this.fuel || !this.plugged && this.heat < 0.5) { if (this.fuel) { this.said = 'early'; this.quiet = 6; } this.die(); }
      } else { this.heat = Math.max(0, this.heat - dt / 30); this.dead += dt; }
      this.flow += ((this.fuel && this.lit ? 1 : 0) - this.flow) * Math.min(1, dt / 0.18); this.breath += ((this.air ? 1 : 0) - this.breath) * Math.min(1, dt / 0.12); this.leak += ((this.gas ? 1 : 0) - this.leak) * Math.min(1, dt / 0.08);
      this.n1 += ((this.lit ? Math.max(feed ? 0.50 : 0, this.flow * this.goal()) : 0) - this.n1) * Math.min(1, dt / (this.lit ? 0.16 : 0.10)); if (!this.lit && this.dead > 0.6) this.n1 = 0;
    }
    // the next bang draws its luck: strength, colour, share of roar; and the flaps slam shut, each a hair earlier or later than its neighbor
    beat() {
      const r = this.r; this.x = 0.5 * this.x + 0.87 * r.gauss(); this.a = db(1.7 * this.x) * (1 + this.boost); this.b = 0.30 * r.gauss(); this.h = db(1.5 * r.gauss()) * (1 + 0.8 * this.boost); this.m = db(0.9 * r.gauss()) * (1 + 0.8 * this.boost); this.boost = this.boost > 0.02 ? this.boost * 0.45 : 0;
      this.jit = 1 + 0.0022 * r.gauss(); const slap = (n, from, g) => { for (let k = 0; k < n; k++) this.hits[(this.at + (from + 0.0024 * Math.abs(r.next())) * this.sr | 0) & 511] += g * (0.6 + 0.4 * r.next()); }; slap(7, 0, 1); this.open = slap;
    }
    render(len, tail, rush, grid, hose) {
      const { sr, r, tmp: [lo, mi, hi], wave: [W0, W1], hits, metal } = this, w = this.sway.map(q => q.step()), on = this.lit || this.dead < 0.6, u = this.n1;
      if ((this.fresh++ & 7) === 0) { const c = f => 0.60 * db(lerp(ROAR, Math.log2(f))); this.deep.shape(c); this.mid.shape(c); this.top.shape(c); this.jet.shape(f => 0.0025 * Math.exp(-0.30 * Math.pow(Math.log2(f / 3600), 2))); this.pipe.shape(f => 0.0018 * (Math.exp(-3 * Math.pow(Math.log2(f / 97), 2)) + 0.6 * Math.exp(-5 * Math.pow(Math.log2(f / 243), 2)))); this.seep.shape(f => 0.0009 * Math.exp(-0.6 * Math.pow(Math.log2(f / 6500), 2))); }
      if (on) {
        if (this.lit) this.f = BEAT + this.sharp + 0.30 * w[0] + 0.14 * w[1] + 0.5 * (u - 0.75); else this.f *= 1 + 0.21 * len / sr; // dying it runs faster
        const f0 = this.f0, df = (this.f - f0) / len, die = this.lit ? 1 : Math.exp(-this.dead / 0.105) * (1 - smooth(0.42, 0.55, this.dead)), g1 = (this.lit ? Math.pow(u, 1.0) : this.last * die), r1 = (this.lit ? Math.pow(u, 1.55) : this.lastR * die) * Math.exp(0.05 * w[2]); if (this.lit) { this.last = g1; this.lastR = r1; }
        lo.fill(0); mi.fill(0); hi.fill(0); this.deep.add(lo, 1, len); this.mid.add(mi, 1, len); this.top.add(hi, 1, len);
        let p = this.p, f = f0, g = this.g, q = this.gr, e1 = this.e1, e2 = this.e2, kn = this.kn; const dg = (g1 - g) / len, dq = (r1 - q) / len, quick = 1 - Math.exp(-1 / sr / 0.0005), fall = Math.exp(-1 / sr / 0.0011);
        for (let j = 0; j < len; j++) {
          f += df; g += dg; q += dq; const was = p; p += f * (this.jit || 1) / sr; if (p >= 1) { p -= 1; this.beat(); } if (was < 0.44 && p >= 0.44 && this.open) this.open(5, 0, 0.32); // under suction they open again, more softly
          const i = p * N, k = i | 0, t = i - k, y = (W0[k] + (W0[k + 1] - W0[k]) * t + this.b * (W1[k] + (W1[k + 1] - W1[k]) * t)) * this.a, z = p * 16, c = z | 0, s = z - c, n = c + 1 & 15;
          e1 += quick * ((SWELL[c] + (SWELL[n] - SWELL[c]) * (n ? s : 0)) * this.h - e1); e2 += quick * ((SWELL2[c] + (SWELL2[n] - SWELL2[c]) * (n ? s : 0)) * this.m - e2);
          const body = g * y + q * lo[j], roar = q * (mi[j] * e2 + this.soft.run(hi[j]) * e1), full = (body + roar) / (HARD * g + 1e-6), press = LEVEL / Math.sqrt(1 + full * full), v = press * roar; tail[j] += press * body; rush[j] += v; // air this loud gives way: the tallest peaks are flattened, as in the films
          const at = this.at; kn = kn * fall + hits[at]; hits[at] = 0; this.at = at + 1 & 511; const e = r.next() * kn; let m = 0; for (let b = 0; b < 4; b++) { metal[b].run(e); m += metal[b].bp * (1 - 0.13 * b); } grid[j] += 0.085 * g * m + 0.34 * v + 0.10 * press * g * y;
        }
        this.p = p; this.f0 = this.f; this.g = g1; this.gr = r1; this.e1 = e1; this.e2 = e2; this.kn = kn;
      }
      if (this.breath > 0.002) { const b = this.breath * Math.exp(0.07 * w[2]); this.jet.add(hose, b, len); this.pipe.add(tail, b, len); } // three thin jets of air, and the tube breathes with them like a bottle
      if (this.leak > 0.002) this.seep.add(hose, this.leak, len);
      this.boom.add(tail, len); this.bark.add(tail, len); this.crack.add(tail, len); for (const q of this.pops) q.add(tail, len); this.valve.add(hose, len); this.clank.add(hose, len); this.puff.add(hose, len); this.zap.add(hose, len);
    }
    state() { const n = this.n1 * 100; return { n1: n, n2: n, beat: this.lit ? this.f : 0, warmth: this.heat * 100, lever: this.lever, fuel: this.fuel, air: this.air, gas: this.gas, spark: this.spark, starter: this.plugged, lit: this.lit, running: this.running, ab: this.lit ? 0.13 * this.n1 : 0, reverser: 0, heat: this.heat, hot: 0, flow: this.n1, mist: this.mist, said: this.said }; }
  }

  F.planes.v1 = sim => {
    const sr = sim.sr, rng = new Rng(103), E = o => new Emitter(sr, o), hit = () => new Burst(sr, rng), eng = new Argus(sim), hill = (f, mid, w) => Math.exp(-w * Math.pow(Math.log2(f / mid), 2));
    const wall = (g, lp, spread, lfe, wet = 0.42) => ({ bunker: { g, lp, az: 0.45, spread, lfe, wet } }); // thick concrete and one narrow slit towards the ramp: the slit lets a little of the high part in
    const em = {
      tail: E({ name: 'tail pipe', pos: [-4.4, 0, 2.4], size: 2.6, lfe: 0.62, wet: 0.18, dir: x => 0.96 - 0.04 * x, inside: wall(0.66, 230, 0.7, 0.55) }), // far shorter than its own wave: goes everywhere alike
      rush: E({ name: 'roar', pos: [-4.8, 0, 2.4], size: 1.8, lfe: 0.14, wet: 0.20, dir: x => 0.74 - 0.26 * x, inside: wall(0.44, 950, 0.45, 0.10) }),
      grid: E({ name: 'flap grid', pos: [-0.8, 0, 2.4], size: 0.7, lfe: 0.02, wet: 0.14, dir: x => 0.22 + 0.78 * smooth(-0.4, 0.75, x), inside: wall(0.20, 1900, 0.3, 0) }),
      hose: E({ name: 'compressed air', pos: [-0.5, 0.3, 2.3], size: 0.4, lfe: 0, wet: 0.14, dir: x => 0.6 + 0.4 * smooth(-0.6, 0.5, x), inside: wall(0.45, 2200, 0.3, 0) }),
      ramp: E({ name: 'catapult', pos: [0, 0, 1.5], size: 7, lfe: 0.55, wet: 0.34 }),
      frame: E({ name: 'airframe', pos: [0, 0, 2.2], size: 5, lfe: 0.05, wet: 0.10 }),
    };
    const steam = new NoiseBank(sr, rng, 60, 12000, 1.2, 1.2), wind = new NoiseBank(sr, rng, 40, 9000, 1.2, 1.1), gust = [0.12, 0.7].map(t => new Wander(rng, sr, t)), shot = [hit(), hit(), hit(), hit()], pin = hit(), q = [0, 0, 0]; let launch = -1, gone = 9, push = 0, rise = 0, count = 0;

    // The shared core knows runways only. Here steam pushes a piston under the bomb and throws it up a ramp in one second; with the engine out it glides and is never shown to come down.
    sim.move = dt => {
      const p = sim.now; if (sim.fly || sim.motion === 'stand') { launch = -1; rise = 0; return Sim.prototype.move.call(sim, dt); }
      if (launch < 0) { if (!eng.running) { sim.motion = 'stand'; return Sim.prototype.move.call(sim, dt); } launch = 0; gone = 9; }
      const was = launch; launch += dt; const a = LEAVE * LEAVE / 2 / RAIL;
      if (sim.motion === 'roll') {
        if (was < 0.55 && launch >= 0.55) pin.hit(0.45, 75, 0.8, 0.004, 0.07, 0.5); if (launch > 0.55) sim.speed += a * dt;
        p[0] += sim.speed * Math.cos(TILT) * dt; p[2] += sim.speed * Math.sin(TILT) * dt;
        if (p[0] > RAIL * Math.cos(TILT)) { sim.motion = 'air'; rise = sim.speed * Math.sin(TILT); gone = 0; shot[0].hit(1.9, 42, 0.7, 0.006, 0.10, 0.4); shot[1].hit(1.7, 150, 0.6, 0.002, 0.07, 0.7); shot[2].hit(1.2, 800, 0.5, 0.0008, 0.04); shot[3].hit(0.22, 2100, 0.5, 0.02, 0.55); } // piston out, tube open
      } else {
        sim.speed += (eng.lit ? 1.7 * (1 - sim.speed / 185) * eng.n1 : -0.9 * (sim.speed / 100 - 0.75)) * dt; rise += ((eng.lit ? 4 : p[2] > 45 ? -5 : 0) - rise) * dt * 0.35; p[0] += sim.speed * dt; p[2] = Math.max(6, p[2] + rise * dt);
      }
      sim.hi = (sim.hi + 1) & 2047; sim.hist.set(p, sim.hi * 3);
    };

    return {
      emitters: Object.values(em), jets: [], firstView: 'beside', engines: [eng], trim: 0,
      flyby: { from: 1500, to: 1500, speed: 177.8, height: 80, side: 0, slant: 0.26, climb: 0.01, ref: 100 },
      views: {
        beside: { at: [-2.6, 6.5, 0], ref: 6.4, facing: -Math.PI / 2 },
        front: { trim: 1.5, at: [4.6, 2.4, 0], ref: 7, facing: Math.PI },
        behind: { at: [-12, 4.4, 0], ref: 9, facing: -0.44 },
        bunker: { inside: true },
        runway: { at: [170, 60, 0], ref: 60, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 1.3, vr: LEAVE, climb: 4, vmax: 185 }, // for show, see sim.move
      thrust: () => eng.lit ? eng.n1 : 0, brakes: () => 0,
      control(n, v) {
        if (n === 'throttle') eng.lever = clamp(v, 0, 1); else if (n === 'fuel') eng.set('fuel', v); else if (n === 'starterAir') eng.set('air', v); else if (n === 'starterGas') eng.set('gas', v); else if (n === 'starterSpark') eng.set('spark', v);
        else if (n === 'unplug') { if (v) eng.unplug(); } else if (n === 'warm') eng.warm();
      },
      settle() { eng.settle(); launch = -1; gone = 9; },
      step(dt, s) {
        eng.step(dt, s); gone += dt; const on = s.motion === 'roll' && launch >= 0; push += ((on ? smooth(0, 0.5, launch) * (launch < 0.55 ? 0.35 : 1) : Math.exp(-gone / 0.5) * (gone < 6 ? 0.8 : 0)) - push) * Math.min(1, dt / 0.03);
        if (s.motion !== 'stand') { s.place(s.t - Math.max(0, em.ramp.d) / sr, q); em.ramp.pos[0] = 40 - q[0]; em.ramp.pos[2] = 4 - q[2]; } else { em.ramp.pos[0] = 0; em.ramp.pos[2] = 1.5; } // it stays where it is while the bomb leaves; seen from the moment the sound set out
      },
      render(len, s) {
        eng.render(len, em.tail.buf, em.rush.buf, em.grid.buf, em.hose.buf); const v = (s.fly ? s.fly.f.speed : s.motion === 'air' ? s.speed : 0) / 178, puff = Math.exp(0.16 * gust[0].step() + 0.12 * gust[1].step());
        if ((count++ & 7) === 0) { steam.shape(f => 0.16 * hill(f, 1500, 0.16)); wind.shape(f => 0.0056 * v * v * hill(f, 480, 0.20)); }
        if (push > 0.001) steam.add(em.ramp.buf, push, len); pin.add(em.ramp.buf, len); for (const b of shot) b.add(em.ramp.buf, len); wind.add(em.frame.buf, puff, len);
      },
      state: () => ({ engines: [eng.state()], launch, glide: sim.fly || sim.motion === 'air' ? !eng.lit : false }),
    };
  };
})(FlightSound);
