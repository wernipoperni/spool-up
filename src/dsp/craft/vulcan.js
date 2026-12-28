// Avro Vulcan B.2: four Bristol Siddeley Olympus 202, pure turbojets buried in the wing roots, behind the intakes that howl.
(F => {
  'use strict';
  const { clamp, smooth, Rng, Wander, OnePole, SVF, Line, NoiseBank, Tone, Lobe, LARGE, Emitter, Turbofan, Apu, Burst, lerp, roarOf, drowned } = F;

  // Engine: the 202 and not the stronger 301, because only the 200 series howls (Just Flight, flyajetfighter.com, Simple Flying after the Vulcan to
  // the Sky Trust) and it is the 201 with the rapid starter. 5 + 7 compressor stages, 8 flame tubes, 75.6 kN: Wikipedia (Olympus variants).
  // Howl: resonance of the intakes, Michael Carley, University of Bath (hushkit.substack.com); the other story, two engines quarrelling over one intake,
  // has no source behind it. Lever: 87 to 95 % power (the Trust, on its own 200 series aircraft), about 90 % (Wikipedia), gone below 93 % (crew,
  // pprune.org), loudest at 95 to 97 % and weak at 100 % (Just Flight): built between 87 and 98 %, strongest at 92. Heard while flying slowly, far ahead of
  // the aircraft. Pitch (296 to 319 Hz at rest), neighbouring lines, harmonics, flutter, onset, share of the whole sound, silence behind and the howl all through
  // the take-off run: measured in public videos of XL426 ground runs and XH558 flights. The videos do not show the lever: that the run is made at howling power
  // is worked out from them. Balance of a quiet cruising pass without a howl: measured in one recording.
  // Start: reference cards of XM655 (cock open at 4 %, starter light out by 16 %, idle not below 24.5 %, JPT peak below 700 C, cart off at the end);
  // rapid start: bottles at 3,300 psi and a burner on every starter (theaviationgeekclub.com), burning and past idle in 3 to 4 seconds (crews, pprune.org).
  // Palouste: 34,000 rpm, one centrifugal stage (HandWiki). Jet 700 m/s worked out from the thrust and 100 kg of air a second at howling power.
  // Estimated, nothing published: rpm of the shafts (blade tips at 350 m/s on a compressor 1 m across), blade counts and so the pitch of every whine, N2 at
  // idle, JPT at full power, colour of the long jet pipes, direction of the howl to the side and below, the Palouste's blades, how fast the engine speeds up.
  const OLYMPUS = {
    rpm1: 6600, rpm2: 8000, idle2: 0.55, max1: 1.0, max2: 1.0,
    map: [[0, 0], [0.10, 0.03], [0.17, 0.085], [0.25, 0.130], [0.35, 0.165], [0.45, 0.205], [0.55, 0.258], [0.65, 0.39], [0.75, 0.54], [0.85, 0.71], [0.92, 0.84], [0.96, 0.915], [1.0, 1.0]],
    // the tips barely reach the speed of sound: a faint rasp spread over all shaft tones
    fan: { blades: 31, dia: 1.0, blades2: 43, grow: 1.0, orders: (k, r) => k >= 31 ? (k % 31 ? -20 : -8) : -6 - 5 * Math.pow(Math.log2(k / 14), 2) + r.next() * 6 },
    booster: 0, core: { blades: [37, 49], mix: [1, 0.6] }, turbine: [82, 91], gear: 31,
    starter: { ratio: 5.6, blades: 11, teeth: 25 }, motor: 0.25, motorTau: 5.0, cutout: 0.40, minFuel: 0.17, lightDelay: 1.3,
    spool: 0.036, accel: 0.088, decel: 0.090, leverCurve: 0.60, fanLag: 0.42, coast: 7, drag: 0.090, egt: [400, 610],
    jet: { speed: 700, peak: [132, 100], hump: [0.62, 0.78], peak2: 400, finePeak: 1250, shift: [0.33, 0.33] },
    // the long jet pipe, closed by the turbine and open at the back, hums along with the young flame
    howl: { from: 0.15, to: 0.62, pitch: [[0.15, 71], [0.35, 76], [0.62, 84]], over: [1, 0.16, 0.50, 0.10, 0.28, 0.06] },
    lv: { fan: 0.036, buzz: 0.060, booster: 0, core: 0.011, shaft: 0.007, inlet: 0.024, starter: 0.030, growl: 0.040, fine: 0.040, jet: 0.100, turbine: 0.012, light: 0.135, abBang: 0, howl: 0.014 },
  };
  const COLD = { motor: 0.25, motorTau: 5.0, cutout: 0.40, minFuel: 0.17, lightDelay: 1.3 }, RAPID = { motor: 0.85, motorTau: 3.4, cutout: 0.47, minFuel: 0.10, lightDelay: 0.55 };
  const PITCH = [300, 310, 305, 314]; // of the howl, one line for every duct; that there is one for each is a guess, two or three at a time stand out

  // The howl of one duct: a clear line that never stands still, three weak overtones and the breath of the air that makes it.
  class Howl {
    constructor(sr, rng, hz) {
      const W = s => new Wander(rng, sr, s); this.sr = sr; this.r = rng; this.hz = hz; this.t = [0, 1, 2, 3].map(() => new Tone(sr, rng)); this.near = new SVF(); this.wide = new SVF(); this.g = [0, 0];
      this.drift = W(1.3); this.jitter = W(0.22); this.win = W(0.55); this.beat = W(0.11); this.p = Math.abs(rng.next()); this.swing = 0; this.high = 0;
    }
    add(out, want, level, len, slide) { // slide: what all four do together
      const { sr } = this, dt = len / sr; if (this.swing < 0.02 && want > 0.05) this.high = 0.10; // it starts too high and falls into place within a second
      this.swing += (want - this.swing) * (1 - Math.exp(-dt / (want > this.swing ? 0.20 : 0.28))); this.high *= Math.exp(-dt / 0.42);
      const s = this.swing, f = this.hz * (1 + this.high + slide + 0.005 * this.drift.step() + 0.0022 * this.jitter.step()); this.p = (this.p + 7.8 * dt * (1 + 0.15 * this.drift.v)) % 1;
      // near the edges the air only catches now and then; which duct leads changes all the time
      const x = (0.56 + 0.5 * (1 - s)) * clamp(this.win.step(), -2.6, 1.3) + 0.14 * this.beat.step() + 0.12 * Math.sin(this.p * 2 * Math.PI), g = level * s * Math.exp(x - 0.16);
      this.t[0].add(out, f, g, 0.22, len); this.t[1].add(out, f * 2, g * 0.20, 0.45, len); this.t[2].add(out, f * 3, g * 0.15, 0.50, len); this.t[3].add(out, f * 4, g * 0.09, 0.55, len);
      const a = g * 0.34 * Math.sqrt(3 * 9 * sr / Math.PI / f), b = level * s * 0.42 * Math.sqrt(3 * 1.7 * sr / Math.PI / 490), [a0, b0] = this.g, da = (a - a0) / len, db = (b - b0) / len; this.g = [a, b]; if (a + b + a0 + b0 < 1e-6) return;
      this.near.set(sr, f, 9); this.wide.set(sr, 490, 1.7); let q = a0, w = b0; for (let j = 0; j < len; j++) { q += da; w += db; this.near.run(this.r.next() * q); this.wide.run(this.r.next() * w); out[j] += this.near.bp + this.wide.bp; }
    }
  }

  F.planes.vulcan = sim => {
    const sr = sim.sr, rng = new Rng(558), wayOut = roarOf(138, 14, OLYMPUS), E = o => new Emitter(sr, o), T = () => new Tone(sr, rng), N = (lo, hi, oct = 1.1, q = 1.2) => new NoiseBank(sr, rng, lo, hi, oct, q), hit = () => new Burst(sr, rng), hill = (f, mid, w) => Math.exp(-w * Math.pow(Math.log2(f / mid), 2)), two = f => [0, 1].map(f), four = f => [0, 1, 2, 3].map(f);
    const Y = [4.15, 2.65, -2.65, -4.15], eng = Y.map((y, i) => new Turbofan(sim, Object.assign({}, OLYMPUS, { rpm1: 6600 + [0, 17, -13, 9][i], rpm2: 8000 + [0, -26, 19, 11][i], spool: OLYMPUS.spool * [1, 1.04, 0.97, 1.02][i] })));
    const SPOOL = eng.map(e => e.o.spool), cart = new Apu(sim, { rpm: 34000, blades: [7, 17], level: 0.028 });
    const pit = (g, lp, az, spread, lfe) => ({ cockpit: { g, lp, az, spread, lfe, wet: 0.12 } }), em = [], jets = [], pair = two(q => ({ get n1() { return Math.max(eng[q * 2].n1, eng[q * 2 + 1].n1); }, o: OLYMPUS }));
    // One wide mouth in each wing root feeds two engines. It is swept back like the wing, so it looks forward and to its own side; the wing hides it from below, and behind there is no howl.
    const under = dir => (x, y, z) => dir(x, y) * (1 - 0.6 * z * z), mouth = side => under((x, y) => 0.012 + 0.988 * smooth(-0.30, 0.45, 0.80 * x + 0.70 * side * y));
    const inlets = two(q => E({ name: 'intakes', pos: [4.6, q ? -3.4 : 3.4, 2.5], size: 2.6, lfe: 0.04, wet: 0.16, dir: under(drowned(x => 0.13 + 0.87 * smooth(-0.4, 0.5, x), pair[q], 5)), shade: () => 5600, inside: pit(0.26, 1100, q ? -2.3 : 2.3, 0.45, 0.05) }));
    const moan = two(q => E({ name: 'howl', pos: [4.6, q ? -3.4 : 3.4, 2.5], size: 1.8, lfe: 0.02, wet: 0.24, dir: mouth(q ? -1 : 1), inside: pit(0.30, 900, q ? -2.2 : 2.2, 0.5, 0.03) }));
    const nozzles = two(q => E({ name: 'jet pipes', pos: [-11.8, q ? -3.4 : 3.4, 2.1], size: 2.0, lfe: 0.20, wet: 0.18, dir: x => 0.55 - 0.45 * x, inside: pit(0.30, 400, q ? -2.8 : 2.8, 0.5, 0.3) }));
    const bay = two(q => E({ name: 'starters', pos: [-1.5, q ? -3.4 : 3.4, 1.8], size: 2.0, lfe: 0.06, wet: 0.18, dir: () => 1, inside: pit(0.24, 1200, q ? -2.5 : 2.5, 0.5, 0.1) }));
    for (const y of Y) jets.push({ pos: [-16, y * 1.15, 2.1], size: 6.5, lfe: 0.42, wet: 0.28, big: wayOut.big, fine: wayOut.fine, split: wayOut.split, inside: pit(0.36, 240, y > 0 ? 2.9 : -2.9, 0.8, 0.5) });
    const hose = E({ name: 'Palouste', pos: [-1, 10.5, 1.1], size: 1.4, lfe: 0.05, wet: 0.2, dir: () => 1, inside: pit(0.13, 900, 2.4, 0.4, 0.05) });
    const gear = E({ name: 'wheels', pos: [-1, 0, 0.6], size: 8, lfe: 0.34, wet: 0.12, dir: () => 1, inside: pit(0.9, 900, Math.PI, 0.7, 0.4) });
    const air = E({ name: 'airframe', pos: [0, 0, 3], size: 22, lfe: 0.14, wet: 0.1, dir: () => 0.3, inside: pit(1.3, 3000, 0, 1, 0.12) });
    const pod = E({ name: 'cockpit', outside: false, inside: pit(1, 9000, 0, 0.9, 0.04) });
    const ground = E({ name: 'ground shake', pos: [-17, 0, 1], size: 18, lfe: 0.60, wet: 0, dir: x => 0.7 - 0.3 * x, inside: pit(0.4, 200, Math.PI, 1, 0.6) });
    em.push(...inlets, ...moan, ...nozzles, ...bay, hose, gear, air, pod, ground);

    const howl = four(i => new Howl(sr, rng, PITCH[i])), scream = four(T), shake = [new Lobe(sr, rng, LARGE, 0.12, 0.9), new Lobe(sr, rng, LARGE, 0.07, 0.6)];
    const pipe = two(() => N(48, 420, 3.2, 4.2)), cloth = two(() => N(420, 8000, 1.1)), blast = two(() => N(140, 9000, 1.1)), breath = two(() => N(450, 6500, 1.4, 1.6)), hiss = N(500, 9000, 1.0), cool = N(120, 11000), wind = N(30, 9000), roll = N(25, 1200, 1.2);
    const hum = [T(), T(), T()], tear = four(() => [new Wander(rng, sr, 0.018), new Wander(rng, sr, 0.075), new Wander(rng, sr, 0.9)]), fed = two(() => new Wander(rng, sr, 0.9)), sway = new Wander(rng, sr, 5);
    const kick = two(hit), torch = two(hit), joint = hit(), relay = hit(), land = hit();
    // The ducts are long and their walls turbulent. That shakes every tone on the way out, so none leaves as a pure line: delay by 0.08 ms, strength by 0.35.
    const loose = new Rng(73), shaky = (hz, rms) => { const a = new OnePole().set(sr, hz), b = new OnePole().set(sr, hz), g = rms / (0.577 * Math.sqrt(a.a / 4)); return () => b.run(a.run(loose.next() * g)); };
    const raw = new Float32Array(128), duct = two(() => new Line(10)), late = two(() => shaky(60, 0.00008 * sr)), strong = two(() => shaky(70, 0.35));
    const dull = two(() => [new OnePole().set(sr, 600), new OnePole().set(sr, 600)]), quick = [0, 0, 0, 0], fire = [0, 0]; let brake = 0, count = 0, live = 0, road = 0, was = '', sings = 0; // quick: seconds since the rapid start of this engine, 0 = none
    // How well the ducts are fed for the howl, by N1. In flight only while it is slow: later the air comes in by itself.
    const pull = (e, i, s) => { const x = e.n1 + [0, 0.005, -0.006, 0.003][i]; return smooth(0.862, 0.905, x) * (1 - smooth(0.940, 0.982, x)) * (e.running ? 1 : 0) * (1 - smooth(125, 190, s.fly ? s.fly.f.speed : s.speed)); };

    const self = {
      emitters: em, jets, firstView: 'beside', engines: eng, apu: cart,
      // a slow display pass: 160 knots, just under the 300 feet the display rules allowed, with the power where it howls
      flyby: { from: 900, to: 1000, speed: 83.3, height: 90, side: 0, slant: 0.16, climb: 0.10, ref: 78 },
      views: {
        beside: { trim: -2.5, at: [-4.5, 23, 0], ref: 23.5, facing: -Math.PI / 2 },
        front: { trim: -1.9, lift: 1.2, at: [24, 6, 0], ref: 21, facing: Math.PI },
        behind: { trim: -4, at: [-62, 26, 0], ref: 33, facing: -0.44 },
        cockpit: { inside: true },
        runway: { at: [420, 60, 0], ref: 60, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 4.3, vr: 77, climb: 30, vmax: 260 }, // off the ground at 150 knots, then steeply up as at every display
      thrust: () => eng.reduce((a, e) => a + Math.pow(e.n1, 2), 0) / 4,
      brakes: () => brake,
      control(n, v) {
        const i = +n.slice(-1) - 1, k = n.slice(0, -1), set = (e, x) => { e.set = clamp(x, 0, 1); };
        if (n === 'throttle') for (const e of eng) set(e, v);
        else if (n === 'apu') cart.on = !!v;
        else if (n === 'brake') brake = v;
        else if (n === 'rapid') { if (v) eng.forEach((e, q) => { if (!e.lit && e.n2 < 0.30 && !quick[q]) { quick[q] = 0.001; e.starter = true; } }); }
        else if (n === 'warm') { cart.on = false; for (const e of eng) e.warm(); live = 1; }
        else if (eng[i]) { if (k === 'starter') eng[i].starter = quick[i] ? eng[i].starter : !!v && self.airSource(i); else if (k === 'fuel') eng[i].fuel = !!v; else if (k === 'throttle') set(eng[i], v); }
      },
      settle() { for (const e of eng) { e.lever = e.set || 0; e.settle(); } }, // it flies past with the power the levers say: that decides whether it howls
      airSource: i => cart.ready || eng.some((e, k) => k !== i && e.running),
      step(dt, s) {
        eng.forEach((e, i) => {
          e.lever = Math.min(e.set || 0, s.view === 'runway' && s.motion !== 'air' ? 0.87 : 1); // it howls all the way down the runway; full power comes after lift-off
          if (quick[i]) { e.opened = 1; // here the fuel cock is open before the start, that is the right order
            // air at 200 times the normal pressure and a burner in the starter: a kick instead of a push
            if (quick[i] < 0.01) kick[i >> 1].hit(0.09, 210, 0.6, 0.006, 0.16, 0.8); const t = quick[i]; quick[i] += dt; if (t < 0.28 && quick[i] >= 0.28) torch[i >> 1].hit(0.10, 95, 0.7, 0.03, 0.26, 0.7);
            if (e.lit) e.n1 += Math.max(0, lerp(OLYMPUS.map, e.n2) - e.n1) * dt * 0.8; // hot gas at full blast drags the outer shaft along
            if ((e.running && e.n1 > 0.235) || quick[i] > 9 || (quick[i] > 1 && !e.starter && !e.lit)) quick[i] = 0;
          } else if (e.starter && !self.airSource(i)) e.starter = false;
          Object.assign(e.o, quick[i] ? RAPID : COLD); e.o.spool = quick[i] ? 0.17 : SPOOL[i]; if (quick[i] > 6) e.starter = false; // the bottles are empty
          e.step(dt, s); if (e.spark.on && !e.spark.t) e.spark.level = 0.075;
        });
        for (const q of [0, 1]) fire[q] += ((quick[q * 2] && eng[q * 2].starter ? 0.5 : 0) + (quick[q * 2 + 1] && eng[q * 2 + 1].starter ? 0.5 : 0) - fire[q]) * dt * (fire[q] > 0.6 ? 9 : 12);
        cart.want = eng.some((e, i) => e.starter && !quick[i]) ? 1 : 0.15; cart.step(dt);
        const power = eng.some(e => e.n1 > 0.22) ? 1 : 0; if (power && live < 0.01) relay.hit(0.05, 520, 1.5, 0.001, 0.03, 0.7); live = clamp(live + (power ? dt / 1.5 : -dt / 2), 0, 1); // the alternators cut in at 22 %
        if (was === 'air' && s.motion === 'roll') land.hit(0.34, 46, 1, 0.006, 0.15, 0.5); was = s.motion;
        if (s.motion === 'roll' && s.speed > 3) { road += s.speed * dt / 7.5; if (road > 1) { road -= 1; joint.hit(0.05 * clamp(s.speed / 60, 0.15, 1.1), 46, 1.2, 0.004, 0.06, 0.6); } }
      },
      render(len, s) {
        let force = 0, idle = 0; sings = 0; const slide = 0.008 * sway.step(); const slow = s.fly ? 1.35 : 1;
        for (const q of [0, 1]) {
          const O = nozzles[q].buf, I = inlets[q].buf, G = bay[q].buf; raw.fill(0); let loud = 0, sum = 0;
          for (const i of [q * 2, q * 2 + 1]) {
            const e = eng[i], x = e.n1; e.render(len, raw, O); idle += e.heat * (1 - smooth(0.40, 0.80, x)) / 4; loud = Math.max(loud, e.heat * smooth(0.45, 0.95, x)); sum += e.now[1] * 0.5;
            // Nothing wraps this jet in cool air. It tears in jerks, every engine on its own.
            const v = e.now, w = tear[i], hard = smooth(0.35, 0.95, x), a = w[0].step(), b = w[1].step(), rip = Math.exp(clamp(0.13 * hard * a + 0.12 * hard * b + 0.07 * w[2].step(), -0.6, 0.30)); v[0] *= rip; v[1] *= rip * rip * (0.45 + 2.6 * Math.pow(hard, 4)); v[5] *= 1 + 0.22 * a * hard; v[7] *= 0.7 + 0.3 * hard; jets[i].now = v; force += Math.pow(x, 6) * e.heat / 4;
            const want = pull(e, i, s); sings = Math.max(sings, howl[i].swing); howl[i].add(moan[q].buf, want, 0.047 * slow, len, slide);
            // small turbine of the starter: a whistle on the cart's air, a scream on the burner
            const f = e.n2 * e.o.rpm2 / 60 * 5.6; scream[i].add(G, f * 11, quick[i] ? 0.014 * e.air * clamp(e.n2 * 5, 0.1, 1) : 0.010 * e.air * clamp(0.3 + 2 * e.n2, 0, 1), quick[i] ? 0.55 : 0.35, len);
          }
          const far = s.fly ? 1 - smooth(0.66, 0.86, Math.max(eng[q * 2].n1, eng[q * 2 + 1].n1)) : 0; if (far > 0) { const [a, b] = dull[q]; for (let j = 0; j < len; j++) O[j] += far * (b.run(a.run(O[j])) - O[j]); } // cruising, the long pipes let only the deep part out, and no whine stands out of the intakes: measured in the recording of a quiet pass
          duct[q].push(raw, len); const m = 1 + 0.09 * fed[q].step() * loud; for (let j = 0; j < len; j++) I[j] += duct[q].read(j, 64 + clamp(late[q](), -60, 60)) * m * (1 + clamp(strong[q](), -0.9, 1.5)) * (1 - 0.75 * far);
          kick[q].add(G, len); torch[q].add(G, len);
          const h = Math.max(eng[q * 2].heat, eng[q * 2 + 1].heat), y = Math.max(eng[q * 2].n1, eng[q * 2 + 1].n1), young = h * (1 - smooth(0.30, 0.75, y)), full = 0.05 * h * Math.pow(y, 2.6);
          if ((count & 7) === q * 3) { // a pipe closed at one end answers at 1, 3, 5, 7 times its lowest note; the hot gas lifts that to about 25 Hz
            pipe[q].shape(f => (0.042 * young + full) * (hill(f, 74, 22) + 0.8 * hill(f, 123, 26) + 0.6 * hill(f, 172, 30) + 0.4 * hill(f, 221, 34)));
            cloth[q].shape(f => 0.34 * sum * (0.08 + 0.92 * loud * loud) * hill(f, 1500, 0.26)); blast[q].shape(f => fire[q] * (0.032 * hill(f, 420, 0.30) + 0.022 * hill(f, 2600, 0.34)));
            const t = Math.max(200, eng[q * 2 + 1].n1 * 110 * 31); // at idle the first blades whisper their tone, with power the wide mouth rushes around 1 kHz
            breath[q].shape(f => 0.010 * idle * (hill(f, t, 4) + 0.6 * hill(f, t * 1.39, 5)) + 0.020 * loud * hill(f, 1100, 0.55));
          }
          pipe[q].add(O, 1, len); breath[q].add(I, 1, len); cloth[q].add(O, clamp(1 + 0.5 * tear[q * 2][0].v * loud, 0.2, 2.6), len); blast[q].add(G, 1, len);
        }
        const g = Math.sqrt(force) * (s.fly ? 0.7 : 1); shake[0].add(ground.buf, 36, 0.090 * g, 0.24); shake[1].add(ground.buf, 58, 0.062 * g, 0.22);
        cart.render(len, hose.buf);
        const speed = s.fly ? s.fly.f.speed : s.speed, v = speed / 95;
        if ((count++ & 7) === 6) {
          hiss.shape(f => (cart.want > 0.5 ? 0.0076 * cart.n * cart.n : 0) * hill(f, 2300, 0.35));
          cool.shape(f => (0.0012 + 0.015 * live) * hill(f, 800, 0.14)); wind.shape(f => 0.026 * v * v * (s.fly ? hill(f, 300, 0.32) : hill(f, 430, 0.12))); roll.shape(f => (s.motion === 'roll' ? 0.045 * clamp(v, 0, 1.2) : 0) * hill(f, 76, 0.25));
        }
        hiss.add(hose.buf, 1, len); cool.add(pod.buf, 1, len); wind.add(air.buf, 1, len); roll.add(gear.buf, 1, len); joint.add(gear.buf, len); land.add(gear.buf, len); relay.add(pod.buf, len);
        // three phases with 200 volts at 400 hertz for everything on board
        hum[0].add(pod.buf, 400, 0.0046 * live, 0.05, len); hum[1].add(pod.buf, 800, 0.0014 * live, 0.08, len); hum[2].add(pod.buf, 2400, 0.0008 * live, 0.10, len);
      },
      state: () => ({ engines: eng.map(e => e.state()), apu: { n: cart.n * 100, ready: cart.ready, on: cart.on }, rapid: quick.some(q => q > 0), howl: sings, brake }),
    };
    return self;
  };
})(FlightSound);
