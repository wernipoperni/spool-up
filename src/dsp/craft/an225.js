// Antonov An-225 Mriya: six three-shaft Progress D-18T, two APUs in the wheel fairings, 32 wheels, and a cargo hold like a hall.
(F => {
  'use strict';
  const { TAU, clamp, mix, smooth, Rng, Wander, SVF, NoiseBank, Tone, Lobe, LARGE, FINE, Room, Emitter, Turbofan, Apu, Burst, lerp, roarOf } = F;

  // Sources: buran-energia.com, engine pages (three shafts, 1 fan + 7 + 7 compressor stages, 1 + 1 + 4 turbine stages, bypass 5.6, air starter
  // on the gearbox of the high-pressure shaft, air from APU, ground or a running engine); Wikipedia D-18T (fan 2.33 m, 1,600 K before
  // the turbine) and An-225 (32 wheels, 84 m, 88.4 m, hold 43.35 x 6.4 x 4.4 m). Residents near Shannon call the An-124 a booming, humming noise.
  // Take-off speeds of the middle and the high-pressure shaft, 5,900 and 9,100 rpm: redstar.gr, page about the D-18T.
  // Estimated, no public figure found: speed of the fan (from the usual tip speed of such fans, 420 m/s) and its 33 blades, blade counts of
  // the compressors, idle, light-up and EGT figures, exhaust speed, engine places on the wing (from photos), start order.
  // The hum everybody knows: 252 Hz with 504 and 756 Hz above it, measured in two films of the An-225 (take-off 308 Hz coming, 211 Hz going; low pass 320
  // and 208 Hz) and one of the An-124, Doppler shift taken out. Which part of the engine makes it is not known, so it is set by its pitch, not by blades.
  // In here N1 is the fan, nm the middle shaft, n2 the high-pressure shaft the starter turns (N3 on the gauge).
  const D18 = {
    rpm1: 3450, rpm2: 9100, idle2: 0.70, max1: 1.0, max2: 1.0,
    map: [[0, 0], [0.12, 0.012], [0.25, 0.04], [0.45, 0.11], [0.60, 0.18], [0.70, 0.255], [0.80, 0.44], [0.90, 0.70], [1.0, 1.0]],
    fan: { blades: 33, dia: 2.33, grow: 1.5, orders: (k, r) => k >= 33 ? (k % 33 ? -17 : -3) : -15 + 13 * Math.max(Math.exp(-(((k - 2.5) / 0.9) ** 2)) * 0.95, Math.exp(-(((k - 5.5) / 1.8) ** 2)) * 0.40, Math.exp(-(((k - 11) / 2.6) ** 2)), Math.exp(-(((k - 17) / 2.4) ** 2)) * 0.8) + r.next() * 5 },
    booster: 0, core: { blades: [47, 58], mix: [0.6, 0.3] }, turbine: [82, 94, 112], gear: 41, clatter: 4,
    starter: { ratio: 6.8, blades: 13, teeth: 27 }, motor: 0.27, motorTau: 6.0, cutout: 0.50, minFuel: 0.18, lightDelay: 1.7,
    spool: 0.0235, accel: 0.095, decel: 0.080, leverCurve: 0.66, fanLag: 0.65, coast: 8, drag: 0.080, egt: [440, 860],
    jet: { speed: 345, peak: [47, 52], hump: [0.75, 0.75], peak2: 128, finePeak: 230, shift: [0.03, 0.03] },
    lv: { fan: 0.055, buzz: 0.072, booster: 0, core: 0.010, shaft: 0.010, inlet: 0.045, starter: 0.022, growl: 0.036, fine: 0.056, jet: 0.076, turbine: 0.020, light: 0.075, abBang: 0, howl: 0, siren: 0.0128, stall: 0.120, boom: 0.050, ahead: 0.46, wash: 0.080 }, // ahead: share of the shaft tones that gets out to the front
  };
  const MID = { rpm: 5900, blades: [37, 45], map: [[0, 0], [0.12, 0.05], [0.25, 0.13], [0.45, 0.30], [0.70, 0.53], [0.85, 0.77], [1.0, 1.0]] };

  // Six engines sing more than a hundred tones at once. Same sound as Tone at a third of the cost: sine from a table, the trembling worked out every 16 samples.
  const N = 2048, QUARTER = N / 4, SINE = Float32Array.from({ length: N + QUARTER + 2 }, (_, i) => Math.sin(i / N * TAU));
  class Quick extends Tone {
    add(out, hz, level, haze = 0.15, len = F.B) {
      const { sr, r } = this, target = hz > sr * 0.45 ? 0 : level * Math.exp(0.22 * this.w1.step() + 0.16 * this.w2.step()), S = 16, h0 = this.hz || hz;
      if (target < 1e-7 && this.g < 1e-7) { this.p = (this.p + hz * len / sr) % 1; this.hz = hz; this.g = 0; return; }
      const bw = 1 - Math.exp(-TAU * (12 + haze * 160) * S / sr), kk = haze * Math.sqrt(1.5 * (2 - bw) / bw), steady = Math.sqrt(1 - haze * haze), dg = (target - this.g) / len, dv = (hz - h0) / len / sr; let p = this.p, q = this.g, v = h0 / sr, a = this.n1, b = this.n2;
      for (let i = 0; i < len; i += S) {
        const da = bw * (r.next() - a) / S, db = bw * (r.next() - b) / S;
        for (let j = i; j < i + S; j++) { p += v; v += dv; q += dg; a += da; b += db; if (p >= 1) p -= 1; const u = p * N, k = u | 0, t = u - k, c = k + QUARTER; out[j] += q * ((SINE[k] + (SINE[k + 1] - SINE[k]) * t) * (steady + a * kk) + (SINE[c] + (SINE[c + 1] - SINE[c]) * t) * b * kk); }
      }
      this.p = p; this.g = target; this.hz = hz; this.n1 = a; this.n2 = b;
    }
  }

  // The voice of this engine: the middle compressor sings, the big fan in front of it chops that song into sum and difference tones.
  // Six of them, never quite in tune with each other, are the siren.
  class ThreeShafts extends Turbofan {
    constructor(sim, o) {
      super(sim, Object.assign({}, o, { lv: Object.assign({}, o.lv) })); const sr = this.sr, r = this.rng; for (const k in this) if (Array.isArray(this[k]) && this[k][0] instanceof Tone) this[k] = this[k].map(() => new Quick(sr, r));
      const [, a, b, c] = this.saw; this.saw = [a, b, b, c]; // the howl of the shaft tones sets in early, not the bare blade tone first
      this.nm = 0; this.strain = 0; this.song = [0, 1, 2, 3, 4, 5].map(() => new Quick(sr, r)); this.aft = [new Quick(sr, r), new Quick(sr, r)];
      this.wave = Math.abs(r.next()); this.beat = 0; this.sway = new Wander(r, sr, 1.6); this.swell = [0, 1, 2].map(k => new Wander(r, sr, 0.35 + 0.2 * k)); this.lump = new Lobe(sr, r, LARGE, 0.05, 0.4); this.tmp = new Float32Array(F.B);
      const own = new Rng(1 + this.wave * 1e6 | 0); this.boom = [0, 1, 2, 3, 4, 5].map(() => new Quick(sr, own)); this.wash = new Lobe(sr, new Rng(7 + this.wave * 1e6 | 0), FINE, 0.05, 0.5); this.buzzing = o.lv.buzz; this.front = 1;
    }
    warm() { super.warm(); this.nm = lerp(MID.map, this.n2); }
    settle() { super.settle(); if (this.running) this.nm = lerp(MID.map, this.n2); }
    step(dt, sim) {
      // In a film of a take-off the tones of the coming aircraft stand 9 to 18 dB above the rush around them, not more. Inside nothing changes.
      const V = sim.views[sim.view], out = !(V && V.inside); this.front = out ? this.o.lv.ahead : 1; this.o.lv.buzz = this.buzzing * this.front; this.rush = out ? this.o.lv.wash : 0;
      super.step(dt, sim); const want = lerp(MID.map, this.n2) * (this.lit ? 1 : 0.75); this.nm += (want - this.nm) * dt / (want > this.nm ? 0.55 : mix(5, 0.7, smooth(0.15, 0.5, this.nm)));
      this.strain += ((this.lit && this.n2 < this.o.idle2 * 0.95 ? 1 : 0) - this.strain) * dt / 1.8; // below idle the blades fight the air: louder than ever after
      this.wave = (this.wave + dt * (0.21 + 0.03 * this.sway.step())) % 1; // the governor hunts a little, every engine at its own pace
    }
    render(len, inlet, nozzle) {
      super.render(len, inlet, nozzle);
      const o = this.o, x = this.nm, f1 = this.n1 * o.rpm1 / 60, fm = x * o.rpmM / 60 * (1 + 0.0022 * Math.sin(this.wave * TAU)), fan = f1 * 33, a = fm * MID.blades[0], b = fm * MID.blades[1];
      if (fm > 0.4) {
        // loudest from idle to half power; near full power the air in the fan runs almost as fast as sound and lets less of it out
        const g = o.lv.siren * Math.pow(smooth(0, 0.60, x), 0.65) * (1 - 0.62 * smooth(0.72, 1, x)) * (1 + 1.8 * this.strain), sw = this.swell.map(w => Math.exp(0.20 * w.step())), low = f => 1 / (1 + Math.pow(f / 2600, 2)); // the shrill end stays bearable
        [[a, 1.0 * sw[0]], [Math.abs(a - fan), 0.80 * sw[1]], [a + fan, 0.55 * sw[2]], [b, 0.50 * sw[1]], [Math.abs(b - fan), 0.50 * sw[0]], [Math.abs(a - 2 * fan), 0.45 * sw[2]]].forEach(([f, q], k) => this.song[k].add(inlet, f, g * q * low(f) * smooth(40, 160, f), 0.10 + 0.03 * k, len));
        this.aft[0].add(nozzle, fan, g * 0.42, 0.45, len); this.aft[1].add(nozzle, Math.abs(a - fan), g * 0.26, 0.5, len);
      }
      const hum = o.lv.boom * Math.pow(smooth(0.15, 1, this.n1), 1.2);
      [1, 0.55, 0.22].forEach((q, k) => { this.boom[k].add(nozzle, 252 * (k + 1) * this.n1 * o.rpm1 / D18.rpm1, hum * q, 0.16, len); this.boom[k + 3].add(inlet, 252 * (k + 1) * this.n1 * o.rpm1 / D18.rpm1, hum * q * 1.1 * this.front, 0.16, len); });
      if (this.rush) this.wash.add(inlet, 700, this.rush * Math.pow(smooth(0.35, 1, this.n1), 1.2), 0.14);
      // while it crawls up to idle the middle compressor chokes and breathes in turns: a throaty flutter, about half as fast as the shaft
      const s = o.lv.stall * this.heat * smooth(0.22, 0.30, this.n2) * (1 - smooth(0.52, 0.64, this.n2)) * (this.lit ? 1 : 0);
      if (s > 1e-5 || this.lump.g > 1e-7) { const t = this.tmp; t.fill(0); this.lump.add(t, 66 + 60 * this.n2, s, 0.2); const w = clamp(fm * 0.47, 3, 30) / this.sr; for (let j = 0; j < len; j++) { this.beat += w; if (this.beat >= 1) this.beat -= 1; const c = 0.5 + 0.5 * Math.sin(this.beat * TAU); nozzle[j] += t[j] * (0.25 + 1.5 * c * c); } }
    }
    state() { return Object.assign(super.state(), { nm: this.nm * 100 }); }
  }

  F.planes.an225 = sim => {
    const sr = sim.sr, rng = new Rng(225), wayOut = roarOf(130), E = o => new Emitter(sr, o), W = [[-3.5, 28.4], [1.0, 20.4], [5.5, 12.4]], PLACE = [...W, ...W.map(([x, y]) => [x, -y]).reverse()]; // front of the inlets, 1 = far left
    const off = [1, 1.0042, 0.9967, 1.0024, 0.9951, 1.0061], eng = PLACE.map((p, i) => new ThreeShafts(sim, Object.assign({}, D18, { rpm1: D18.rpm1 * off[(i + 2) % 6], rpm2: D18.rpm2 * off[(i + 4) % 6], rpmM: MID.rpm * off[i], spool: D18.spool * [1, 0.96, 1.04, 0.98, 1.05, 0.95][i] })));
    const apu = [39000, 38600].map(n => new Apu(sim, { rpm: n / 4, blades: [24, 37], level: 0.024 }));
    const inletDir = x => 0.14 + 0.86 * smooth(-0.4, 0.5, x) * (1 - 0.25 * smooth(0.85, 1, x)), nozzleDir = x => 0.55 - 0.35 * x;
    // hold: bare metal hall between the engines, only the low part comes through; cockpit: far in front of everything
    const both = (s, hold, pit) => ({ hold: Object.assign({ az: 1.4 * s, spread: 0.55, wet: 0.5 }, hold), cockpit: Object.assign({ az: Math.PI - 0.5 * s, spread: 0.6, wet: 0.1 }, pit) });
    const em = [], jets = [];
    PLACE.forEach(([x, y], i) => {
      const s = Math.sign(y), n = [0.7, 0.85, 1][i < 3 ? i : 5 - i]; // the inner ones sit closest to the wall
      em.push(E({ name: 'inlet', pos: [x, y, 4.2], size: 2.3, lfe: 0.08, wet: 0.18, dir: inletDir, shade: () => 2500, /* the lining of the inlet swallows the shrill end */ inside: both(s, { g: 0.50 * n, lp: 420, lfe: 0.12 }, { g: 0.26 * n, lp: 900, lfe: 0.08 }) }),
        E({ name: 'nozzle', pos: [x - 5.4, y, 4.2], size: 2, lfe: 0.26, wet: 0.18, dir: nozzleDir, inside: both(s, { g: 0.62 * n, lp: 260, lfe: 0.40 }, { g: 0.20 * n, lp: 240, lfe: 0.30 }) }));
      jets.push({ pos: [x - 16, y, 4.2], size: 8, lfe: 0.32, wet: 0.26, big: wayOut.big, fine: wayOut.fine, inside: both(s, { g: 0.60 * n, lp: 170, lfe: 0.36, spread: 0.75 }, { g: 0.15 * n, lp: 210, lfe: 0.34, spread: 0.8 }) });
    });
    const side = [1, -1].map(s => E({ name: 'apu', pos: [-8, 4.4 * s, 2.2], size: 1, lfe: 0.05, wet: 0.2, dir: () => 0.9, inside: both(s, { g: 0.30, lp: 600, lfe: 0.08 }, { g: 0.10, lp: 700 }) }));
    const air = E({ name: 'airframe', pos: [0, 0, 5], size: 34, lfe: 0.12, wet: 0.1, dir: () => 1, inside: { hold: { g: 0.7, lp: 700, spread: 1, wet: 0.5, lfe: 0.2 }, cockpit: { g: 1.5, lp: 3200, spread: 1 } } });
    const gear = E({ name: 'wheels', pos: [-3, 0, 1], size: 14, lfe: 0.42, wet: 0.14, dir: () => 1, inside: { hold: { g: 1.2, lp: 700, spread: 0.7, lfe: 0.5, wet: 0.6 }, cockpit: { g: 0.45, lp: 420, az: Math.PI, spread: 0.6, lfe: 0.4 } } });
    const hold = E({ name: 'hold', outside: false, inside: { hold: { g: 1, lp: 9000, spread: 1, lfe: 0.26, wet: 0.1 } } });
    const pit = E({ name: 'cockpit', outside: false, inside: { cockpit: { g: 1, lp: 9000, spread: 1, lfe: 0.04, wet: 0.1 } } });
    em.push(...side, air, gear, hold, pit);

    // the hold: standing waves between its walls and its ceiling, a long echo, chains that clink
    const hall = new Room(sr, [31, 37, 43, 53, 61, 71, 83, 97], 1.7, 420), modes = [[1, 0], [0, 1], [1, 1], [2, 0], [2, 1], [0, 2]].map(([a, b]) => ({ s: new SVF().set(sr, 170 * Math.hypot(a / 6.4, b / 4.4), 5), hz: 170 * Math.hypot(a / 6.4, b / 4.4), w: new Wander(rng, sr, 0.35), g: 0 }));
    const chain = [new Burst(sr, rng), new Burst(sr, rng)], hiss = new NoiseBank(sr, rng, 70, 9000, 1.2, 1.1), wind = new NoiseBank(sr, rng, 40, 9000, 1.3, 1.1), fans = new NoiseBank(sr, rng, 120, 11000, 1.2, 1.1), hum = [new Tone(sr, rng), new Tone(sr, rng), new Tone(sr, rng)];
    const roll = new NoiseBank(sr, rng, 22, 900, 1.4, 1.2), slab = [0, 1, 2, 3].map(() => new Burst(sr, rng)), thud = new Burst(sr, rng), AXLES = [0, 18, 19.8, 21.6, 23.4, 25.2, 27, 28.8]; // nose wheels, then seven rows of main wheels, metres behind each other
    const gust = [0, 1].map(() => [new Wander(rng, sr, 0.22), new Wander(rng, sr, 1.4)]), blow = [1, 1]; // moving air between you and the engines, left and right on their own
    let brake = 1, count = 0, joint = 0, next = 0, hit = 0, gearBang = 0;
    return {
      emitters: em, jets, firstView: 'front', engines: eng, apu,
      flyby: { from: 900, to: 1300, speed: 84, height: 90, side: 0, slant: 0.12, climb: 0.09, ref: 60 },
      views: {
        front: { trim: -0.5, at: [47, 0, 0], ref: 36, facing: Math.PI },
        beside: { at: [2, 44, 0], ref: 20, facing: -Math.PI / 2 },
        behind: { at: [-85, 34, 0], ref: 60, facing: -0.38 },
        hold: { inside: true }, cockpit: { inside: true },
        runway: { at: [480, 75, 0], ref: 62, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      trim: -2.5,
      perf: { accel: 2.2, vr: 78, climb: 9, vmax: 150 },
      thrust: () => eng.reduce((a, e) => a + Math.pow(e.n1, 2.2) * (1 - 1.35 * e.rev), 0) / 6,
      brakes: () => brake,
      control(n, v) {
        const i = +n.slice(-1) - 1, k = n.slice(0, -1);
        if (n === 'throttle') for (const e of eng) e.lever = clamp(v, 0, 1);
        else if (n === 'reverse') for (const e of eng) e.revWant = v && (e.lever < 0.06 || e.revWant) ? 1 : 0;
        else if (n === 'apu') for (const a of apu) a.on = !!v;
        else if (n === 'brake') brake = v;
        else if (n === 'warm') { for (const a of apu) { a.on = true; a.n = 1; } for (const e of eng) e.warm(); }
        else if (eng[i]) { if (k === 'starter') { eng[i].starter = !!v && this.airSource(i); } else if (k === 'fuel') eng[i].fuel = !!v; else if (k === 'throttle') eng[i].lever = clamp(v, 0, 1); }
      },
      // starting air comes from the APUs or from an engine that already runs
      airSource: i => apu.some(a => a.ready) || eng.some((e, k) => k !== i && e.running),
      settle() { for (const e of eng) e.settle(); },
      step(dt, s) {
        const n = eng.filter(e => e.starter).length; // the air is enough for two at once, with more they all turn more slowly
        eng.forEach((e, i) => { if (e.starter && !this.airSource(i)) e.starter = false; e.o.motorTau = D18.motorTau * Math.max(1, n / 2); const ask = e.lever; if (e.revWant) e.lever = Math.min(ask, 0.6); /* the levers reach less far in reverse */ e.step(dt, s); e.lever = ask; if (e.revWant && e.lever > 0.06 && e.rev < 0.02 && e.n1 > 0.5) e.revWant = 0; });
        for (const a of apu) { a.want = n ? 1 : 0.2; a.step(dt); }
        // the seams of the concrete, hit by one row of wheels after the other
        if (s.motion === 'roll' && s.speed > 1.5) { const was = joint; joint += s.speed * dt; for (const a of AXLES) if (Math.floor((joint - a) / 7.5) !== Math.floor((was - a) / 7.5)) { slab[next].hit((a ? 0.25 : 0.13) * clamp(s.speed / 45, 0.12, 1), 34 + 7 * Math.abs(rng.next()), 1.1, 0.005, 0.06, 0.55); next = (next + 1) & 3; } }
        if (s.gearUp > 0.98 && !gearBang) { gearBang = 1; thud.hit(0.20, 44, 1, 0.006, 0.16, 0.5); } if (s.gearUp < 0.5) gearBang = 0;
      },
      render(len, s) {
        const h = hold.buf, inHold = s.view === 'hold'; let push = 0;
        for (let i = 0; i < 6; i++) { jets[i].now = eng[i].now; eng[i].render(len, em[i * 2].buf, em[i * 2 + 1].buf); push += eng[i].now[0] ** 2; } push = Math.sqrt(push / 6) / D18.lv.jet;
        for (const q of [0, 1]) { const g = Math.exp(0.10 * gust[q][0].step() + 0.13 * gust[q][1].step()), d = (g - blow[q]) / len; for (let i = q * 3; i < q * 3 + 3; i++) { const b = em[i * 2].buf; let k = blow[q]; for (let j = 0; j < len; j++) b[j] *= k += d; } blow[q] = g; }
        apu[0].render(len, side[0].buf); apu[1].render(len, side[1].buf);
        const v = s.fly ? 1 : s.speed / 80, run = s.motion === 'roll' ? clamp(v, 0, 1.2) : 0, power = apu.some(a => a.ready) || eng.some(e => e.running) ? 1 : 0;
        if ((count++ & 7) === 0) {
          roll.shape(f => 0.21 * run * Math.exp(-0.30 * Math.pow(Math.log2(f / 52), 2)) + s.gearUp * (1 - s.gearUp) * 0.12 * Math.exp(-0.25 * Math.pow(Math.log2(f / 130), 2)));
          wind.shape(f => 0.030 * v * v * Math.exp(-0.13 * Math.pow(Math.log2(f / 360), 2))); fans.shape(f => (0.0012 + 0.012 * power) * Math.exp(-0.16 * Math.pow(Math.log2(f / 560), 2))); hiss.shape(f => (0.0010 + 0.0045 * power) * Math.exp(-0.2 * Math.pow(Math.log2(f / 300), 2)));
        }
        roll.add(gear.buf, 1, len); for (const q of slab) q.add(gear.buf, len); thud.add(gear.buf, len); wind.add(air.buf, 1, len);
        if (s.view === 'cockpit') { fans.add(pit.buf, 1, len); hum[0].add(pit.buf, 400, 0.0030 * power, 0.03, len); hum[1].add(pit.buf, 1210, 0.0011 * power, 0.05, len); }
        if (!inHold) return;
        hiss.add(h, 1, len); hum[2].add(h, 400, 0.0016 * power, 0.03, len);
        const shake = push + 0.5 * run + 0.10 * eng.filter(e => e.lit).length / 6; for (const m of modes) { const want = 0.052 * shake * Math.exp(0.35 * m.w.step()) * Math.sqrt(3 * sr / (Math.PI * m.hz * m.s.k)), d = (want - m.g) / len; for (let j = 0; j < len; j++) { m.g += d; m.s.run(rng.next()); h[j] += m.s.bp * m.g; } }
        if ((hit -= len / sr) <= 0) { hit = (0.10 + Math.abs(rng.next())) / (0.12 + 3.2 * Math.min(1.2, shake * shake)); if (shake > 0.18) chain[count & 1].hit(0.020 * Math.min(1, shake) * (0.5 + Math.abs(rng.next())), 2500 + 1300 * rng.next(), 16, 0.0006, 0.035); }
        chain[0].add(h, len); chain[1].add(h, len);
        for (let j = 0; j < len; j++) { let x = gear.buf[j] * 0.6; for (let i = 0; i < 12; i++) x += em[i].buf[j]; hall.run(x * 0.16); h[j] += hall.v[0] + hall.v[3]; }
      },
      state: () => ({ engines: eng.map(e => e.state()), apu: { n: Math.max(apu[0].n, apu[1].n) * 100, ready: apu.some(a => a.ready), on: apu[0].on || apu[1].on }, brake, reverse: eng.some(e => e.revWant) }),
    };
  };
})(FlightSound);
