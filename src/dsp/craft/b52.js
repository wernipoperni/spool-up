// Boeing B-52H Stratofortress: eight Pratt & Whitney TF33-P-3 in four pods. They scream at you when they come and roar when they are gone.
(F => {
  'use strict';
  const { TAU, clamp, mix, smooth, db, Rng, Wander, NoiseBank, Tone, Lobe, LARGE, Emitter, Turbofan, AirCart, Burst, lerp, roarOf, drowned } = F;

  // Fan: 35 blades in the first row, 32 in the second (Marsh, Zwieback, Thompson: ground runs of a JT3D, the civil sister, NASA conference on aircraft noise);
  // 4,696 rpm on approach (NASA TM X-71591) and a tone of about 2,500 Hz there (McDonnell Douglas, NASA reports on quiet nacelles) make 32 to a turn.
  // Films of the B-52H say the same: beside the main line lie 14, 15, 16 .. 23 to a turn, whole numbers only if the main line is the 32. It stands at
  // 3,200 Hz at take-off, Doppler shift taken out, so 100 % = 6,000 rpm. Eight engines idle at 1,027, 1,030, 1,058, 1,066, 1,103, 1,119, 1,126 and 1,135 Hz,
  // 32 to 35 % of that, with 2, 3 and 4 times the line and rows of 51 and 83 (= 32 + 51) to a turn. A hum of 95 to 103 Hz at idle fits the inner shaft at 60 %.
  // From idle to full power in about 9 s: same films. Bypass 1.4, 17,000 lb of thrust, 2 fan + 6 + 7 compressor stages, 8 flame tubes, 1 + 3 turbine stages:
  // Wikipedia (JT3D). With 460 lb of air a second that makes about 465 m/s for the hot jet and 290 m/s for the cold one (worked out).
  // Start: no turbine of its own on board, air cart and generator on the ground start two engines, the rest follow; cartridges of 8 pounds in engines 4 and 5,
  // fired by the battery (taskandpurpose.com). They hold solid fuel made of ammonium nitrate (MXU-4/A: DTIC AD0269662, MIL-C-27505). The two run up to about 70 % and then blow the other six up at once (a B-52H commander, rec.aviation.military).
  // Lift-off speed (68 m/s) from the pitch of a film. Estimated: rpm of the inner shaft at 100 %, light-up, starter cut-out, EGT, how long a cartridge burns (15 s) and
  // how it sounds, blades of the starter, places of the pods (from the published span and drawings), the air cart (lines of the one measured beside an F-4).
  const TF33 = {
    rpm1: 6000, rpm2: 9800, idle2: 0.60, max1: 1, max2: 1,
    map: [[0, 0], [0.10, 0.02], [0.20, 0.06], [0.30, 0.11], [0.40, 0.17], [0.50, 0.245], [0.60, 0.34], [0.70, 0.48], [0.80, 0.65], [0.90, 0.83], [1, 1]],
    fan: { blades: 32, dia: 1.28, orders: (k, r) => k % 32 === 0 ? -24 : k > 23 ? -13 - 0.5 * (k - 23) : k > 13 ? r.next() * 2 : -3 - 1.2 * (13 - k) },
    booster: 0, core: { blades: [], mix: [] }, turbine: [], gear: 1, starter: { ratio: 1, blades: 1, teeth: 1 },
    motor: 0.28, motorTau: 6, cutout: 0.42, minFuel: 0.13, lightDelay: 1.1, spool: 0.034, accel: 0.088, decel: 0.13, leverCurve: 0.62, fanLag: 0.40, coast: 9, drag: 0.075, egt: [330, 540],
    jet: { speed: 465, peak: [118, 96], hump: [0.92, 0.92], peak2: 300, finePeak: 1000, shift: [0.13, 0.13] },
    lv: { fan: 0, buzz: 0.0210, booster: 0, core: 0, shaft: 0, inlet: 0, starter: 0, turbine: 0, howl: 0, growl: 0.028, fine: 0.036, jet: 0.062, light: 0.105, abBang: 0, rows: 0.0088, breath: 0.0100, hum: 0.011, grit: 0.13, whistle: 0.016 },
  };
  const IDLE = [1030, 1058, 1103, 1126, 1119, 1135, 1066, 1027], OFF = [0.012, -0.012, 0.022, -0.004, 0.034, 0, -0.008, 0.005]; // blade tone of each engine at idle in Hz; how far each is off at full power
  const FIRST = [3, 4], GROUP = { 1: [2, 1, 0], 4: [3], 5: [4], 8: [5, 6, 7] }, WAIT = [2.3, 1.2, 0, 0, 0, 0.5, 1.7, 2.8], CHARGE = 15; // switch -> engines, the order in which their air valves open, seconds a cartridge burns

  // All blade lines of one shaft in one go: sine from a table, the trembling worked out every 16 samples. [to a turn, dB at idle, dB at full power, haze]
  const ROWS = [[32, 0, 8, 0.42], [64, -2, -3, 0.46], [96, -8, -9, 0.5], [128, -12, -17, 0.5], [51, -8, -15, 0.45], [83, -11, -20, 0.5]];
  const N = 2048, Q = N / 4, SINE = Float32Array.from({ length: N + Q + 2 }, (_, i) => Math.sin(i / N * TAU));
  class Lines {
    constructor(sr, r, n) { this.sr = sr; this.r = r; this.s = Array.from({ length: n }, () => ({ p: Math.abs(r.next()), g: 0, f: 0, a: 0, b: 0, w: new Wander(r, sr, 0.06), v: new Wander(r, sr, 0.4) })); }
    add(out, i, hz, level, haze, len) {
      const s = this.s[i], { sr, r } = this, S = 16, want = hz > sr * 0.45 ? 0 : level * Math.exp(0.22 * s.w.step() + 0.18 * s.v.step()), f0 = s.f || hz; s.f = hz; if (want < 1e-7 && s.g < 1e-7) { s.g = 0; return; }
      const bw = 1 - Math.exp(-TAU * (12 + haze * 160) * S / sr), kk = haze * Math.sqrt(1.5 * (2 - bw) / bw), still = Math.sqrt(1 - haze * haze), dg = (want - s.g) / len, df = (hz - f0) / len / sr; let { p, g, a, b } = s, v = f0 / sr;
      for (let k = 0; k < len; k += S) {
        const da = bw * (r.next() - a) / S, dc = bw * (r.next() - b) / S;
        for (let j = k; j < k + S; j++) { p += v; v += df; g += dg; a += da; b += dc; if (p >= 1) p -= 1; const u = p * N, q = u | 0, t = u - q, c = q + Q; out[j] += g * ((SINE[q] + (SINE[q + 1] - SINE[q]) * t) * (still + a * kk) + (SINE[c] + (SINE[c + 1] - SINE[c]) * t) * b * kk); }
      }
      s.p = p; s.g = want; s.a = a; s.b = b;
    }
  }

  class Tf33 extends Turbofan {
    constructor(sim, i) {
      const rpm1 = 6000 * (1 + OFF[i]), own = IDLE[i] / 32 / (rpm1 / 60) / 0.34; // no two of them idle at the same speed, at full power they are much closer
      super(sim, Object.assign({}, TF33, { rpm1, rpm2: 9800 * (1 + 0.8 * OFF[(i + 3) % 8]), map: TF33.map.map(([x, y]) => [x, y * mix(own, 1, smooth(0.6, 1, x))]), accel: TF33.accel * (1 + 5 * OFF[(i + 5) % 8]) }));
      const sr = this.sr, r = this.rng, W = s => new Wander(r, sr, s); this.lines = new Lines(sr, r, ROWS.length + 5); this.rip = [W(0.02), W(0.09), W(0.8)];
    }
    // hot: gas of the cartridge instead of cool air
    render(len, inlet, nozzle, start, hot) {
      super.render(len, inlet, nozzle);
      const lv = this.o.lv, x = this.n1, f1 = x * this.o.rpm1 / 60, f2 = this.n2 * this.o.rpm2 / 60, L = this.lines, up = smooth(0.45, 1, x), h = this.heat, v = this.now;
      const g = lv.rows * Math.pow(clamp(x / 0.34, 0, 1), 1.3) * (0.45 + 0.55 * h) * db(4 * up);
      ROWS.forEach(([n, idle, full, haze], k) => L.add(inlet, k, f1 * n, g * db(mix(idle, full, up)), haze, len));
      const k = ROWS.length; L.add(nozzle, k, f2, lv.hum * Math.pow(clamp(this.n2 / 0.6, 0, 1.2), 2) * h * (1 - 0.5 * up), 0.35, len); L.add(nozzle, k + 1, f1, lv.hum * 1.5 * x * x * h, 0.35, len);
      // while it starts: front row of the inner compressor, the small turbine of the starter and its gears
      const young = 1 - smooth(0.45, 0.62, this.n2), a = this.air * lv.whistle; L.add(inlet, k + 2, f2 * 33, lv.whistle * 0.55 * young * smooth(0.02, 0.25, this.n2) * (this.starter || this.lit ? 1 : 0.6), 0.4, len);
      L.add(start, k + 3, f2 * 62, a * (hot ? 1.5 : 0.62) * clamp(0.25 + 3 * this.n2, 0, 1), hot ? 0.6 : 0.4, len); L.add(start, k + 4, f2 * 141, a * (hot ? 0.8 : 0.3) * smooth(0, 0.2, this.n2), 0.5, len);
      // one cold and one hot stream, badly mixed: it flaps and tears, each engine on its own
      const hard = smooth(0.35, 0.95, x), p = this.rip[0].step(), q = this.rip[1].step(), rip = Math.exp(clamp(0.13 * hard * p + 0.12 * hard * q + 0.09 * this.rip[2].step(), -0.6, 0.35)); v[0] *= rip; v[1] *= rip * rip; v[7] *= 0.75 + 0.25 * hard; this.tearing = 0.5 * p + 0.6 * q;
    }
  }

  F.planes.b52 = sim => {
    const sr = sim.sr, rng = new Rng(52), wayOut = roarOf(138, 13, TF33), E = o => new Emitter(sr, o), B = (lo, hi, oct = 1.1, q = 1.2) => new NoiseBank(sr, rng, lo, hi, oct, q), hit = () => new Burst(sr, rng), T = () => new Tone(sr, rng), hill = (f, mid, w) => Math.exp(-w * Math.pow(Math.log2(f / mid), 2)), four = f => [0, 1, 2, 3].map(f), two = f => [0, 1].map(f);
    const POD = [[1.8, 18.0], [7.0, 10.4], [7.0, -10.4], [1.8, -18.0]], eng = IDLE.map((_, i) => new Tf33(sim, i)), at = i => [POD[i >> 1][0], POD[i >> 1][1] + (i & 1 ? -0.9 : 0.9)]; // front of the pods; number 1 sits far left
    const cart = new AirCart(sim, { hz: 700, idle: 0.50, up: 4.0, wind: 3.5, level: 0.012, noise: 1.0, lines: [[0.2014, -2, -1, 0.14], [0.23, -4, -3, 0.14], [1, 2, 1, 0.2], [2.716, 0, 0, 0.2], [1.86, -8, -12, 0.25]] });
    const pit = (g, lp, az, spread, lfe) => ({ cockpit: { g, lp, az, spread, lfe, wet: 0.12 } }), em = [], jets = [], pair = four(q => ({ get n1() { return Math.max(eng[q * 2].n1, eng[q * 2 + 1].n1); }, o: TF33 }));
    // The two engines of a pod hang side by side, less than two metres apart: one place for both intakes, one for both jets' whine.
    const inlets = POD.map(([x, y], q) => E({ name: 'inlets', pos: [x, y, 2.6], size: 2.6, lfe: 0.04, wet: 0.18, dir: drowned(u => 0.20 + 0.80 * smooth(-0.55, 0.50, u), pair[q], 2.0, 1.2), shade: () => 7500, inside: pit(0.30, 1300, Math.sign(y) * (Math.PI - 0.5 - 0.02 * Math.abs(y)), 0.5, 0.05) }));
    const nozzles = POD.map(([x, y]) => E({ name: 'nozzles', pos: [x - 5.6, y, 2.6], size: 2.4, lfe: 0.24, wet: 0.18, dir: u => 0.60 - 0.40 * u, inside: pit(0.28, 380, Math.sign(y) * 2.8, 0.6, 0.3) }));
    eng.forEach((e, i) => { const [x, y] = at(i); jets.push({ pos: [x - 11, y, 2.6], size: 7, lfe: 0.40, wet: 0.28, big: wayOut.big, fine: wayOut.fine, split: wayOut.split, now: e.now, inside: pit(0.20, 230, Math.sign(y) * 2.9, 0.8, 0.45) }); });
    const bay = POD.map(([x, y]) => E({ name: 'starters', pos: [x - 2.2, y, 1.9], size: 1.8, lfe: 0.14, wet: 0.2, dir: () => 1, inside: pit(0.36, 1300, Math.sign(y) * 2.7, 0.5, 0.2) }));
    const hose = E({ name: 'air cart', pos: [4, 4.5, 0.9], size: 1.4, lfe: 0.06, wet: 0.2, dir: () => 1, inside: pit(0.14, 1000, 2.6, 0.4, 0.05) });
    const gear = E({ name: 'wheels', pos: [0, 0, 0.7], size: 9, lfe: 0.38, wet: 0.12, dir: () => 1, inside: pit(0.7, 800, Math.PI, 0.7, 0.4) });
    const air = E({ name: 'airframe', pos: [0, 0, 4], size: 30, lfe: 0.14, wet: 0.1, dir: () => 1, inside: pit(1.3, 3200, 0, 1, 0.14) });
    const pod = E({ name: 'cockpit', outside: false, inside: pit(1, 9000, 0, 0.9, 0.04) });
    const ground = E({ name: 'ground shake', pos: [-10, 0, 1], size: 36, lfe: 0.60, wet: 0, dir: u => 0.7 - 0.3 * u, inside: pit(0.35, 200, Math.PI, 1, 0.55) });
    em.push(...inlets, ...nozzles, ...bay, hose, gear, air, pod, ground);

    const breath = four(() => B(300, 9500, 1.2, 1.3)), grit = four(() => B(300, 8000)), gas = two(() => B(90, 11000, 1.7, 1.6)), rush = B(500, 9000, 1.0), cool = B(120, 11000), wind = B(30, 9000), roll = B(25, 1200, 1.2), shake = [new Lobe(sr, rng, LARGE, 0.12, 0.9), new Lobe(sr, rng, LARGE, 0.07, 0.6)];
    const bang = two(hit), crack = two(hit), spit = two(hit), relay = hit(), land = hit(), joint = hit(), hum = [T(), T()], rough = two(() => [new Wander(rng, sr, 0.012), new Wander(rng, sr, 0.09)]);
    const crank = eng.map(() => 0), wait = eng.map(() => 0), fire = [0, 0], shot = [0, 0], burn = [0, 0], free = [0, 0]; let brake = 0, live = 0, count = 0, road = 0, was = '', charges = 0, bleed = 0;
    const flying = s => s.fly ? s.fly.f.speed : s.motion === 'stand' ? 0 : s.speed, runs = () => eng.some(e => e.running), late = e => e.n2 >= e.o.cutout;

    const start = (i, v) => {
      const e = eng[i], c = FIRST.indexOf(i); if (!v) { if (!late(e) && !(c >= 0 && fire[c])) { crank[i] = 0; e.starter = false; } return; } if (late(e) || crank[i]) return;
      if (c >= 0 && charges && !shot[c] && !cart.on) { shot[c] = 1; free[c] = 0; fire[c] = CHARGE + 0.18; relay.hit(0.05, 640, 1.5, 0.001, 0.03, 0.7); } // the battery fires it, a moment later it goes off
      else if (cart.ready || runs()) { crank[i] = 1; wait[i] = WAIT[i]; }
    };
    return {
      emitters: em, jets, firstView: 'front', engines: eng, cart,
      // a slow, low pass: 160 knots with the wheels up
      flyby: { from: 900, to: 1100, speed: 83.3, height: 90, side: 0, slant: 0.14, climb: 0.08, ref: 140 },
      views: {
        front: { at: [38, 5, 0], ref: 26, facing: Math.PI },
        beside: { at: [5, 33, 0], ref: 17, facing: -Math.PI / 2 },
        behind: { trim: -1, at: [-62, 27, 0], ref: 40, facing: -0.40 },
        cockpit: { inside: true },
        runway: { at: [800, 72, 0], ref: 72, fall: 0.85, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 3.1, vr: 70, climb: 11, vmax: 230 },
      thrust: () => eng.reduce((a, e) => a + Math.pow(e.n1, 2.1), 0) / 8,
      brakes: () => brake,
      airSource: i => cart.ready || eng.some((e, k) => k !== i && e.running) || FIRST.includes(i) && !!charges && !shot[FIRST.indexOf(i)] || !!fire[FIRST.indexOf(i)],
      control(n, v) {
        const at = n.slice(-1), k = n.slice(0, -1), list = GROUP[at] || [];
        if (n === 'throttle') for (const e of eng) e.set = clamp(v, 0, 1);
        else if (n === 'apu') { if (!!v !== cart.on) relay.hit(0.05, v ? 480 : 390, 1.5, 0.001, 0.035, 0.7); cart.on = !!v; }
        else if (n === 'charge') charges = v ? 1 : 0;
        else if (n === 'brake') brake = v;
        else if (n === 'warm') { cart.on = false; crank.fill(0); fire.fill(0); for (const e of eng) e.warm(); live = 1; }
        else if (k === 'throttle' && eng[at - 1]) eng[at - 1].set = clamp(v, 0, 1);
        else if (k === 'starter') for (const i of list) start(i, v);
        else if (k === 'fuel') for (const i of list) eng[i].fuel = !!v;
      },
      settle() { for (const e of eng) { e.lever = e.set || 0; e.settle(); } }, // it passes with the power the levers say
      step(dt, s) {
        const n = crank.reduce((a, c) => a + c, 0), first = FIRST.filter(i => eng[i].running), all = eng.every(e => e.running); cart.want = n > 0; cart.step(dt);
        // no cart on the ground: the engines that run already blow the others up, and for that they run faster
        bleed = clamp(bleed + (n && !cart.on && first.length ? dt / 1.5 : -dt / 1.5), 0, 1);
        for (const q of [0, 1]) if (fire[q]) {
          const t = CHARGE + 0.18 - fire[q], u = t + dt; fire[q] = Math.max(0, fire[q] - dt); if (t < 0.18 && u >= 0.18) { bang[q].hit(0.46, 58, 0.8, 0.010, 0.17, 0.55); crack[q].hit(0.26, 850, 0.5, 0.003, 0.09); }
          if (fire[q] < 1.6 && fire[q] > 0.1 && rng.next() > 1 - dt * 14) spit[q].hit(0.05, 700 + 500 * Math.abs(rng.next()), 0.8, 0.002, 0.03); // the last crumbs
        }
        eng.forEach((e, i) => {
          const c = FIRST.indexOf(i), hot = c >= 0 && fire[c] > 0 && fire[c] < CHARGE; const flows = cart.on ? cart.blows : bleed > 0.6; if (flows) wait[i] = Math.max(0, wait[i] - dt); if (c >= 0 && !fire[c] && e.n2 < 0.05 && !e.lit) shot[c] = 0; // the crew puts in a new one
          if (hot && late(e)) free[c] = 1; // once the starter has let go, the rest of the cartridge blows past it
          e.o.motor = hot ? 0.66 : 0.28; e.o.motorTau = hot ? 8.5 : 5.4 * (cart.on ? Math.max(1, n / 2) : 1); e.o.spool = hot ? 0.047 : TF33.spool;
          if (crank[i] && !cart.on && !runs()) crank[i] = 0; const pulled = e.starter = hot && !free[c] && !late(e) || !!crank[i] && !wait[i] && (e.starter || flows);
          e.lever = Math.max(e.set || 0, c >= 0 && !all ? 0.115 * smooth(0, 1, bleed) : 0); e.step(dt, s); if (pulled && !e.starter) crank[i] = 0; if (e.lit && e.running) crank[i] = 0;
        });
        for (const q of [0, 1]) burn[q] += ((fire[q] && fire[q] < CHARGE ? smooth(0, 2.2, fire[q]) : 0) - burn[q]) * Math.min(1, dt * (burn[q] < 0.5 ? 14 : 7));
        live = clamp(live + (cart.on || runs() || fire[0] || fire[1] ? dt / 1.5 : -dt / 2), 0, 1);
        if (was === 'air' && s.motion === 'roll') land.hit(0.40, 42, 1, 0.006, 0.16, 0.5); was = s.motion;
        if (s.motion === 'roll' && s.speed > 3) { road += s.speed * dt / 7.5; if (road > 1) { road -= 1; joint.hit(0.10 * clamp(s.speed / 55, 0.15, 1.1), 40, 1.1, 0.005, 0.07, 0.6); } } // eight main wheels on four legs
      },
      render(len, s) {
        let force = 0;
        for (const q of [0, 1, 2, 3]) {
          const I = inlets[q].buf, O = nozzles[q].buf, S = bay[q].buf, c = q - 1, a = eng[q * 2], b = eng[q * 2 + 1], hot = c === 0 || c === 1 ? burn[c] : 0; a.render(len, I, O, S, c === 1 && hot > 0.1); b.render(len, I, O, S, c === 0 && hot > 0.1);
          const x = Math.max(a.n1, b.n1), h = Math.max(a.heat * smooth(0, 0.2, a.n1), b.heat * smooth(0, 0.2, b.n1)), up = smooth(0.42, 0.90, x), hard = smooth(0.35, 0.95, x); force += Math.pow(x, 5) * h / 4;
          if ((count & 3) === q) { // one bed of noise for both engines of a pod: the air between the blades hisses where the blades whistle
            const m = Math.max(500, x * 100 * 32), g = TF33.lv.breath * Math.pow(clamp(x / 0.34, 0, 1), 1.6) * (0.4 + 0.6 * h);
            breath[q].shape(f => g * mix(1, 3.2, up) * (hill(f, m, mix(1.8, 2.4, up)) + mix(0.75, 0.35, up) * hill(f, m * 2, 1.6) + mix(0.42, 0.62, up) * hill(f, m * 0.5, 0.7)));
            const d = TF33.lv.grit * Math.hypot(a.now[1], b.now[1]) * (0.35 + 0.65 * hard); grit[q].shape(f => d * hill(f, 1050, 0.24) + 0.0045 * h * (1 - up) * hill(f, 420, 0.3));
          }
          breath[q].add(I, 1, len); grit[q].add(O, clamp(1 + 0.45 * hard * a.tearing, 0.25, 2.4), len);
          if (hot > 0.001 || burn[c] === 0 && spit[c].on) { // burning cartridge: a hard hiss that rattles, and a deep blow under it
            const [w0, w1] = rough[c], r = Math.exp(0.22 * w0.step() + 0.16 * w1.step()); if ((count & 3) === c) { const z = CHARGE - fire[c], k = 0.052 * hot * (0.58 + 0.42 * Math.exp(-z / 2.2)), m = 1700 + 1100 * Math.exp(-z / 3); gas[c].shape(f => k * (hill(f, m, 0.34) + (0.45 + 0.35 * smooth(0, 5, z)) * hill(f, 190, 0.50))); }
            gas[c].add(S, r, len);
          }
          if (c === 0 || c === 1) { bang[c].add(S, len); crack[c].add(S, len); spit[c].add(S, len); }
        }
        const g = Math.sqrt(force) * (s.fly ? 0.7 : 1); shake[0].add(ground.buf, 34, 0.080 * g, 0.26); shake[1].add(ground.buf, 54, 0.060 * g, 0.24);
        if (s.view !== 'runway' && !s.fly) { cart.render(len, hose.buf); relay.add(hose.buf, len); }
        const flow = flying(s) / 95;
        if ((count++ & 7) === 5) {
          const blow = crank.reduce((a, c, i) => a + (c && eng[i].air), 0); rush.shape(f => 0.010 * Math.sqrt(blow) * hill(f, 2600, 0.40));
          cool.shape(f => (0.0012 + 0.015 * live) * hill(f, 850, 0.14)); wind.shape(f => 0.026 * flow * flow * hill(f, 430, 0.12)); roll.shape(f => (s.motion === 'roll' ? 0.060 * clamp(flow, 0, 1.2) : 0) * hill(f, 66, 0.25));
        }
        for (const q of [1, 2]) rush.add(bay[q].buf, 0.7, len);
        cool.add(pod.buf, 1, len); wind.add(air.buf, 1, len); roll.add(gear.buf, 1, len); joint.add(gear.buf, len); land.add(gear.buf, len);
        hum[0].add(pod.buf, 400, 0.0046 * live, 0.05, len); hum[1].add(pod.buf, 1200, 0.0013 * live, 0.10, len);
      },
      state: () => ({ engines: eng.map((e, i) => Object.assign(e.state(), { starter: !!crank[i] || e.starter, burst: burn[FIRST.indexOf(i)] || 0, spent: FIRST.includes(i) && !!shot[FIRST.indexOf(i)] && (!fire[FIRST.indexOf(i)] || !!free[FIRST.indexOf(i)]) })), apu: { n: cart.n * 100, ready: cart.ready || !!charges || fire[0] > 0 || fire[1] > 0, on: cart.on }, blows: cart.blows || bleed > 0.6, bleed, charge: !!charges, brake }),
    };
  };
})(FlightSound);
