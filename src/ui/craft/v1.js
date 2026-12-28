// V-1 flying bomb: page entry with the start by hose and spark plug, and the cutaway of its pulse jet, whose flaps beat in slow motion.
(() => {
  'use strict';
  const { pc } = PlaneKit, HOT = 60, seen = { on: null, air: false, plug: true }; // seen: what the drawing needs to know beyond the engine
  const e = s => s.engines[0];

  const hear = s => {
    const x = e(s), up = s.fly !== null || s.motion === 'air'; Object.assign(seen, { on: x.lit, air: x.air, plug: !x.running && s.fly === null && s.motion === 'stand' });
    if (up && s.glide) return 'Silence. Only the wind on the wings. People on the ground knew what it meant: the bomb was coming down.';
    if (s.fly !== null) return 'A hoarse stutter, high while it comes and more than an octave lower once it’s past. It could be heard ten miles away.';
    if (s.motion === 'air') return 'The bang was the steam piston leaving the ramp. Now the engine is on its own, and you’ll hear it for a long time.';
    if (s.motion === 'roll') return 'The hiss is steam. It pushes a piston along the ramp, and the bomb hangs on that piston.';
    if (x.said === 'stale') return 'One thud, and the flame is out: gas, but no fresh air. Blow air through first.';
    if (x.said === 'early') return 'Unplugged too early. The tube wasn’t hot enough yet to light the next charge by itself.';
    if (x.said === 'cold') return 'It only coughs. In a cold tube gasoline hardly burns. Acetylene goes first.';
    if (x.lit && !x.fuel) return 'There at once, with a single bang. It’s running on acetylene for now.';
    if (x.running && s.view === 'bunker') return 'Concrete all around and one narrow slit. The roar stays outside, the beat comes in.';
    if (x.running && s.view === 'front') return 'The clatter is the flaps. They slam shut with every bang and open again after it. The drawing shows it about 50 times slower.';
    if (x.running && s.view === 'behind') return 'Every bang comes out here, and each one drags a short tail of roar behind it.';
    if (x.running && x.n1 > 90) return 'Full fuel: louder and rougher. But the beat hardly moves, because the length of the tube sets it.';
    if (x.lit) return 'This isn’t a hum, it’s about 48 bangs a second, and no two are alike. Nothing turns, so nothing whines.';
    if (x.gas) return 'A finer hiss on top: acetylene.';
    if (x.air) return 'Air hisses through the flaps, and the long tube hums along, like a bottle you blow across.';
    if (x.warmth > 5) return 'Quiet at once. There’s no shaft and no blade that could run down.';
    return 'A steel tube with a grid of flaps in front. Nothing in it turns.';
  };

  Planes.v1 = {
    name: 'V-1 flying bomb', engine: '1 x Argus pulse jet', fact: 'A weapon aimed at cities: it killed 6,184 people in the London area alone. Concentration camp prisoners were forced to build it.',
    count: 1, sides: [''], pick: 0, auto: 'Start the engine', view: 'beside', warmSet: { fuel: 1 }, offText: 'Fuel off. No shaft, no blades, so don’t blink.',
    off: ['The engine runs on the ramp. Steam pressure builds up.', 'A steam piston throws it up the ramp.'],
    views: [['beside', 'Beside the tail pipe', [-2.6, -6.5]], ['front', 'In front of the flaps', [4.6, -2.4]], ['behind', 'Behind', [-12, -4.4]], ['bunker', 'Control bunker', [1.6, 6.4]]],
    groups: [
      { title: 'Hose and cable', items: [{ c: 'starterAir', kind: 'push', label: 'Air', hold: 1, tip: 'Compressed air from a hose. It blows through the flaps until the engine breathes by itself.' }, { c: 'starterGas', kind: 'push', label: 'Acetylene', hold: 1, tip: 'The gas welders use. It lights easily, even in a cold tube.' }, { c: 'starterSpark', kind: 'push', label: 'Spark', hold: 1, tip: 'One spark plug, fed by a cable from the ground.' }, { c: 'unplug', kind: 'push', label: 'Unplug', tip: 'Takes off the hose and the cable. From then on the engine has to light itself.' }] },
      { title: 'Engine', items: [{ c: 'fuel', kind: 'guard', label: 'Fuel', tip: 'Gasoline. In flight nobody could switch it off by hand. Here you can.' }] },
    ],
    levers: [{ c: 'throttle', label: 'Fuel flow', main: 1 }], marks: [[0, '55%'], [1, '100%']], side: [],
    steps: [
      { do: 'Compressed air on', how: ['Press *Air*.', 'A hose blows air through the flaps in front. Once it runs, the engine breathes by itself. Until then somebody has to do it, the way you blow on a campfire.'], c: ['starterAir'], done: s => e(s).air || e(s).lit, ask: 'Compressed air on. The tube can’t breathe by itself yet.' },
      { do: 'Acetylene on', how: ['Press *Acetylene*.', 'It’s the gas in a welding torch, and it lights far more easily than gasoline. Try *Fuel* without it: a cold tube only coughs.'], c: ['starterGas'], done: s => e(s).gas || e(s).lit, ask: 'Acetylene on, the gas for the first bang.' },
      { do: 'Spark', how: ['Wait a second, then press *Spark*.', 'One spark plug, that’s all it takes. It’s loud at once: there’s nothing to spool up, because nothing in here turns.'], c: ['starterSpark'], ready: s => e(s).mist > 0.8 || e(s).lit, bar: s => e(s).mist / 0.8, busy: 'Gas and air fill the tube.', done: s => e(s).lit, ask: 'Now the spark. It gets loud at once.' },
      { do: 'Fuel on', how: ['Flip *Fuel* up.', 'Gasoline takes over from the acetylene, and every bang gets a bit stronger.'], c: ['fuel'], ready: s => e(s).lit, busy: 'It isn’t burning yet.', done: (s, u) => !!u.fuel && e(s).lit, ask: 'It runs. Now the main fuel.' },
      { do: 'Hose and spark off', how: ['Wait until the tube is hot, then press *Unplug*.', 'From here on it lights itself. The bang rushes out through the long tube and leaves suction behind. That pulls the flaps open and fresh air in, and hot gas left over from the last bang lights the next one. Like a row of dominoes that stands itself up again.'], c: ['unplug'], ready: s => e(s).warmth > HOT, now: s => pc(e(s).warmth), bar: s => e(s).warmth / HOT, busy: s => `The tube heats up, ${pc(e(s).warmth)}.`, done: s => e(s).running, ask: 'Hot enough. Hose and cable off, it lights itself now.' },
    ],
    then: [
      { do: 'Fuel flow up and down', how: ['Push the *Fuel flow* lever| at the bottom right| up and pull it back down.', 'More fuel makes each bang stronger, and that’s about all. The beat stays where it is, because the length of the tube sets it, as in an organ pipe. We found no lower limit for this engine. A pulse jet built today can go down to 55% thrust, so the lever stops there.'], main: 1, done: s => e(s).n1 > 90 },
      { do: 'Takeoff or Fly-by', how: ['Press *Takeoff* or *Fly-by*| at the bottom left|.', 'Takeoff: steam throws it up a ramp, because by itself it would never get fast enough to fly. Fly-by: flip *Fuel* off while it’s coming toward you. The real one fell silent when it tipped into its dive and the fuel stopped flowing.'], act: 1 },
      { do: 'Shut down: fuel off', how: ['Flip *Fuel* off. Or simply press *Shut down*.', 'Most engines here take their time to run down. This one needs less than half a second.'], main: 1, c: ['fuel'], end: 1 },
    ],
    idle: 'It runs by itself. Push the lever, or press Fly-by.',
    hear,
    dials: [['Beats/s', 'beat', 60, ''], ['Thrust', 'n1', 110, '%'], ['Tube heat', 'warmth', 100, '%']],
    // round nose, small straight wings, the engine tube above the tail and beyond it
    body: [[3.92, 0], [3.82, 0.07], [3.5, 0.21], [2.9, 0.35], [2.1, 0.41], [0.78, 0.42], [0.74, 2.60], [0.66, 2.68], [-0.28, 2.68], [-0.36, 2.60], [-0.36, 0.41], [-1.6, 0.33], [-2.92, 0.20], [-2.97, 0.98], [-3.05, 1.05], [-3.50, 1.05], [-3.58, 0.98], [-3.60, 0.10], [-3.72, 0]],
    pods: [{ x: -0.8, y: 0, w: 0.56, l: 3.6 }], box: [7.0, -13.4, 8.2],
    pass: [640, 80, 350, 800], // fly-by: km/h, metres, slowest, fastest
    fly: 'It comes at 640 km/h, 80 m above you. Most flew higher. Flip Fuel off while it’s on its way.', speed: 1,
    away: { runway: [170, 60], reach: 1500, size: 7, turn: 0.26 },
  };

  // From left to right: intake, grid of spring flaps, fuel nozzles, chamber, long tail pipe. A sketch of how it works, not to scale.
  Models.v1 = () => {
    const { TAU, mix, clamp, M4, Mesh } = Geo, { parts, add, shell } = ModelKit.kit(), bell = x => Math.exp(-x * x), soft = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
    const bow = p => { const o = []; for (let k = 0; k < p.length - 1; k++) { const a = p[Math.max(0, k - 1)], b = p[k], c = p[k + 1], d = p[Math.min(p.length - 1, k + 2)]; for (let i = 0; i < 6; i++) { const t = i / 6; o.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } } o.push(p[p.length - 1]); return o; };

    // One beat takes a good second here. q runs from bang to bang, gap = how far the flaps stand open.
    const slow = { q: 0.62, at: 0, gap: 0, wave: 0 }, burning = v => seen.on === null ? v.heat > 0.1 : seen.on, beat = v => {
      const now = performance.now(), dt = Math.min(0.1, (now - slow.at) / 1000); if (dt < 0.004) return slow; slow.at = now; const on = burning(v); if (on) slow.q = (slow.q + dt * 0.92) % 1; slow.wave += dt; const q = slow.q;
      const want = on ? soft(0.30, 0.44, q) * (1 - soft(0.90, 0.985, q)) : seen.air ? 0.72 + 0.16 * Math.sin(slow.wave * 23) * Math.sin(slow.wave * 7.1) : 0; slow.gap += (want - slow.gap) * Math.min(1, dt * (on ? 40 : 9)); return slow;
    };

    // intake, chamber, pipe
    shell([[-3.60, 0.66], [-3.57, 0.70], [-3.42, 0.745], [-3.0, 0.77], [-2.10, 0.775]], [[-3.60, 0.65], [-3.55, 0.615], [-3.40, 0.605], [-3.0, 0.69], [-2.10, 0.735]], { fill: 0.18 }, 0.12);
    const hull = (p, o, id) => shell(p, p.map(([x, r]) => [x, r - 0.035]), o, id), near = x => v => burning(v) ? 0.24 * Math.exp(-1.5 * beat(v).q) * bell((x - mix(-1.25, 5.0, beat(v).q / 0.50)) / 0.9) : 0; // the wall lights up where the flame passes
    hull([[-2.10, 0.775], [-1.95, 0.76], [-0.95, 0.76], [-0.70, 0.735], [0.35, 0.49], [0.55, 0.47]], { fill: 0.16, heat: 0.26, warm: near(-1.0) }, 0.3);
    hull([[0.55, 0.47], [1.60, 0.46]], { fill: 0.16, heat: 0.22, warm: near(1.0) }, 0.3); hull([[1.60, 0.46], [2.70, 0.46]], { fill: 0.16, heat: 0.16, warm: near(2.1) }, 0.3); hull([[2.70, 0.46], [3.72, 0.46], [3.78, 0.475]], { fill: 0.16, heat: 0.10, warm: near(3.2) }, 0.3);
    for (const [x, r] of [[-2.10, 0.775], [0.55, 0.47], [2.70, 0.46]]) add(new Mesh().lathe([[x - 0.05, r - 0.01], [x - 0.05, r + 0.05], [x + 0.05, r + 0.05], [x + 0.05, r - 0.01]], ModelKit.R0, ModelKit.R1, 80, 0.7), { fill: 0.22, weight: 0.85 }); // seams

    // the grid: bars across the opening, and on each bar two rows of thin steel flaps that spring together
    const S = 0.49, ROWS = 6, D = 2 * S / ROWS, X = -2.56, L = 0.185, SHUT = Math.asin((D / 2 - 0.022) / L), bars = new Mesh(), nose = [[0, 0.13], [0.026, 0.03], [0.026, 0], [-0.026, 0], [-0.026, 0.03]];
    for (let k = 0; k <= ROWS; k++) { const from = bars.n; bars.extrude(nose, -S, S, 0.1 + k % 2 * 0.4); bars.place(M4.mul(M4.move(X, k * D - S, 0), M4.rotY(-Math.PI / 2)), from); } add(bars, { fill: 0.24, weight: 0.9 });
    add(new Mesh().extrude([[-S - 0.03, -S - 0.04], [S + 0.03, -S - 0.04], [S + 0.03, -S], [-S - 0.03, -S]], X - 0.13, X + 0.26, 0.3), { fill: 0.17, weight: 0.8 });
    for (let k = 0; k <= ROWS; k++) for (const up of [1, -1]) {
      if (k + up < 0 || k + up > ROWS) continue; const m = new Mesh(); for (let c = 0; c < 3; c++) { const z = mix(-S, S, c / 3) + 0.012, w = 2 * S / 3 - 0.024; m.extrude([[-0.007, z], [0.007, z], [0.007, z + w], [-0.007, z + w]], 0, L, 0.2 + c * 0.27); }
      add(m, { fill: 0.30, weight: 0.85, turn: v => M4.mul(M4.move(X, k * D - S + up * 0.018, 0), M4.rotZ(up * SHUT * (1 - 0.92 * beat(v).gap))) });
    }
    // fuel nozzles behind it, on three bars
    const jets = new Mesh(); for (const y of [-0.27, 0, 0.27]) { jets.tube([[-2.12, y, -0.62], [-2.12, y, 0], [-2.12, y, 0.36]], 0.022, 0.5, 8); for (const z of [-0.28, 0, 0.28]) { const from = jets.n; jets.lathe([[-0.05, 0], [-0.05, 0.036], [0.06, 0.036], [0.13, 0.014], [0.13, 0]], 0, TAU, 14, 0.8).place(M4.move(-2.10, y, z), from); } } add(jets, { fill: 0.27, weight: 0.75 });
    add(new Mesh().tube(bow([[-2.12, -0.66, -0.62], [-2.12, 0, -0.66], [-2.12, 0.55, -0.62], [-2.05, 0.86, -0.40], [-1.7, 0.90, -0.30], [-0.9, 0.88, -0.30]]), 0.03, 0.4, 8), { fill: 0.2, weight: 0.7 });

    // The flame is born in the chamber, runs out through the pipe and dies in the open. What is left of it creeps back and lights the next charge.
    const wide = x => x < -0.8 ? 0.62 : x < 0.4 ? mix(0.62, 0.36, (x + 0.8) / 1.2) : x < 3.7 ? 0.36 : 0.36 + 0.16 * (x - 3.7), drop = [[-1, 0], [-0.86, 0.22], [-0.6, 0.52], [-0.25, 0.80], [0.12, 0.95], [0.45, 0.88], [0.72, 0.62], [0.88, 0.32], [0.95, 0]];
    const put = (x, l, r) => new Float32Array([l, 0, 0, 0, 0, r, 0, 0, 0, 0, r, 0, x, 0, 0, 1]), flame = (id, size, at, len, bright) => add(new Mesh().lathe(drop, 0, TAU, 40, id), { fill: 0.05, weight: 0, show: v => burning(v) && size(beat(v).q) > 0.03, warm: v => bright(beat(v).q, v), turn: v => { const q = beat(v).q, k = size(q); return put(at(q), len(q) * k, wide(at(q)) * k); } });
    // it fades by getting smaller, not darker: a dark flame would look like a solid thing
    flame(0.5, q => (0.75 + 0.25 * soft(0, 0.08, q)) * (1 - soft(0.36, 0.5, q)), q => mix(-1.25, 5.0, q / 0.50), q => 0.62 + 1.5 * q, (q, v) => (0.6 + 0.4 * v.n1) * 1.8 * Math.exp(-q * 1.2));
    flame(0.9, q => (0.42 + 0.10 * Math.sin(q * 40)) * soft(0.52, 0.72, q), q => mix(2.3, -0.9, soft(0.55, 1, q)), () => 0.7, () => 0.75);

    // spark plug, its cable, and the air hose with three jets in front of the grid: they are only there for the start
    const plugged = () => seen.plug, up = M4.mul(M4.move(-1.35, 0.70, 0), M4.rotZ(Math.PI / 2)); add(new Mesh().lathe([[-0.10, 0], [-0.10, 0.018], [0.02, 0.022], [0.04, 0.075], [0.12, 0.075], [0.13, 0.045], [0.26, 0.04], [0.29, 0]], 0, TAU, 20, 0.6).place(up), { fill: 0.27, weight: 0.9, warm: () => seen.on === false ? 0 : 0.03 });
    add(new Mesh().tube(bow([[-1.35, 0.98, 0], [-1.38, 1.16, 0.02], [-1.60, 1.36, 0.08], [-2.1, 1.50, 0.16], [-2.8, 1.58, 0.30], [-3.3, 1.72, 0.45]]), 0.02, 0.3, 7), { fill: 0.3, weight: 0.9, show: plugged });
    const hose = new Mesh().tube(bow([[-4.24, -1.72, 1.12], [-4.34, -1.30, 0.75], [-4.30, -0.72, 0.42], [-4.08, -0.20, 0.14], [-3.80, 0, 0], [-3.55, 0, 0]]), 0.075, 0.4, 14); hose.tube([[-3.55, -0.27, 0], [-3.55, 0, 0], [-3.55, 0.27, 0]], 0.034, 0.7, 10);
    for (const y of [-0.27, 0, 0.27]) { const from = hose.n; hose.lathe([[0, 0], [0, 0.045], [0.14, 0.04], [0.30, 0.018], [0.30, 0]], 0, TAU, 14, 0.2).place(M4.move(-3.55, y, 0), from); } add(hose, { fill: 0.24, weight: 0.9, show: plugged });

    return { parts, spin: [1, 1, 0, 0], cam: { c: [-0.10, -0.06, 0], D: 12.2, yaw: -0.50, pit: 0.22, w: 9.8, h: 3.1 },
      air: [ // [x, inner, outer, heat]
        { share: 0.35, p: [[-5.4, 0.05, 0.85, 0], [-3.6, 0.03, 0.56, 0], [-2.7, 0.03, 0.48, 0], [-2.1, 0.03, 0.52, 0], [-1.6, 0.03, 0.60, 0.5], [-0.9, 0.03, 0.60, 1], [0.4, 0.02, 0.38, 1], [3.8, 0.02, 0.38, 0.7], [6.4, 0.05, 0.55, 0.3]] },
        { share: 0.25, p: [[-1.2, 0.05, 0.55, 1], [0.4, 0.02, 0.38, 1], [3.8, 0.02, 0.38, 0.8], [6.8, 0.05, 0.62, 0.25]] }] };
  };
})();
