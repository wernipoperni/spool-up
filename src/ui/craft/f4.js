// McDonnell F-4E Phantom II: page entry and the cutaway of its General Electric J79, with the smoke it was known for.
(() => {
  'use strict';
  const { pc, some, all, FLY, END, fuels, elsewhere } = PlaneKit, IDLE = 67, fine = v => (v < 9.95 ? v.toFixed(1) : Math.round(v)) + '%';

  // the same five moves for each engine; the shaft is the only one it has, so there is just one speed to watch
  const engine = (k, who, text) => {
    const e = s => s.engines[k - 1];
    return [
      { do: `${who}: Start`, how: text[0], c: ['starter' + k], done: s => e(s).starter || e(s).lit, ready: s => e(s).starter || e(s).lit || e(s).n2 < 35 && !(e(s).spent && !s.apu.on), busy: s => e(s).spent && !s.apu.on ? `${who}: the cartridge burned off without fuel. The crew loads a new one when the engine stands still, ${pc(e(s).n2)}.` : `${who}: still too fast for the starter, ${pc(e(s).n2)}. Let it run down first.`, ask: `${who}: press Start.` },
      { do: `${who}: Fuel at 10%`, how: text[1], c: ['fuel' + k], ready: s => e(s).n2 >= 10 || e(s).lit, now: s => fine(e(s).n2), bar: s => e(s).n2 / 10, busy: s => s.blows || e(s).burst > 0 ? `${who}: it turns. Fuel goes in at 10%, now ${fine(e(s).n2)}.` : `The cart speeds up first, ${pc(s.apu.n)}. Then the air comes.`, done: s => e(s).fuel, ask: `${who}: fuel on.` },
      { do: `${who}: wait for idle`, how: text[2], oops: [`Press *Start* again for engine ${k}.`, 'The air went off too early. The fire is still too weak to turn the heavy shaft alone.'], c: ['starter' + k],
        ready: s => e(s).lit && !e(s).starter && !e(s).running && e(s).n2 < 35, ask: `${who}: the air went off too early. Press Start again.`, done: s => e(s).running, now: s => pc(e(s).n2), bar: s => e(s).n2 / IDLE,
        busy: s => `${who}: ${!e(s).lit ? 'fuel is in, waiting for the flame.' : e(s).starter ? `it burns. The air still helps, ${pc(e(s).n2)} of ${IDLE}%.` : `the air is off, it speeds up by itself. ${pc(e(s).n2)} of ${IDLE}%.`}` },
    ];
  };

  const hear = s => {
    const e = s.engines.reduce((a, b) => b.n1 > a.n1 ? b : a), t = s.engines.find(x => x.lit && !x.running);
    if (some(s, x => x.hot > 0.3)) return 'Hot start: the fuel came before there was enough air. Flames shoot out of the back.';
    if (s.fly !== null) return s.fly < 0.44 ? 'You see it long before you hear it. At low power it would even draw a dark line across the sky.' : 'Two bare jets at full afterburner. The rumble hangs in the air long after it’s gone.';
    if (some(s, x => x.burst > 0.6)) return 'The hard hiss is a cartridge: solid fuel burns off and blows its hot gas onto the starter turbine.';
    if (e.ab > 0.1) return elsewhere(s) || 'Two afterburners. No cool air wraps these jets, so they tear at the air with bare, hard shocks.';
    if (t) return t.n2 < 42 ? 'The fire is burning. The rising whistles are the rows of blades, one note for each row.' : 'The starter has let go. The engine pulls itself up now, faster and faster.';
    if (some(s, x => x.starter)) return s.blows ? 'The hiss is the air from the hose. It drives a small turbine on the engine, and that turns the shaft.' : 'The cart speeds up before it sends its air.';
    if (e.lit && e.n1 > 88) return 'Full dry power. Almost all of it is the roar of the two jets, the whistle drowns in it.';
    if (e.lit && e.n2 > 72) return 'More power and more smoke. The whistle climbs, and the two jets begin to tear at the air.';
    if (all(s, x => x.running)) return 'Idle: two sharp whistles, almost the same. The engines never turn at quite the same speed, so the tone wavers.';
    if (e.lit) return 'Idle: a sharp whistle made of several notes. Each one is a row of blades in the compressor.';
    if (e.n2 > 2) return 'No fire anymore. You hear the bare rows of blades, slower and slower, for more than half a minute.';
    return s.apu.on ? 'The air cart, a small gas turbine on wheels. It idles until somebody asks for air.' : 'Cold and dark. Nothing turns.';
  };

  Planes.f4 = {
    name: 'McDonnell F-4E Phantom II', engine: '2 x General Electric J79 with afterburner', fact: 'Its engines smoked so much that the trail could be seen from 25 miles away.',
    count: 2, sides: ['left', 'right'], pick: 1, auto: 'Start both engines', view: 'beside', warmSet: { fuel1: 1, fuel2: 1 }, quit: ['apu', 'charge'], noPower: 'No air. Switch on the air cart, or use the cartridges.',
    views: [['beside', 'Beside the wing', [-3.6, -9.2]], ['front', 'In front', [12.4, -2.6]], ['behind', 'Behind', [-15.6, -6.8]], ['cockpit', 'Cockpit', [5.6, 0]]],
    groups: [
      { title: 'Aircraft', items: [{ c: 'apu', kind: 'toggle', label: 'Air cart', tip: 'A small gas turbine on wheels. It blows air through a hose into the right side of the aircraft.' }, { c: 'charge', kind: 'toggle', label: 'Cartridges', tip: 'The second way to start, for places without a cart. A block of solid fuel burns off in each starter. Leave the air cart off and press Start.' }] },
      { title: 'Engine 1, left', items: [{ c: 'starter1', kind: 'push', label: 'Start', hold: 1 }, { c: 'fuel1', kind: 'guard', label: 'Fuel', tip: 'In the real cockpit you move the throttle from off to idle while you hold the ignition button.' }] },
      { title: 'Engine 2, right', items: [{ c: 'starter2', kind: 'push', label: 'Start', hold: 1 }, { c: 'fuel2', kind: 'guard', label: 'Fuel', tip: 'In the real cockpit you move the throttle from off to idle while you hold the ignition button.' }] },
    ],
    levers: [{ c: 'throttle1', label: '1', main: 1 }, { c: 'throttle2', label: '2', main: 1 }], gate: 0.72, burner: 'afterburner', marks: [[0, 'Idle'], [0.72, 'Military'], [1, 'Max']],
    side: [{ c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      { do: 'Air cart on', how: ['Flip *Air cart*.', 'A cart with a small gas turbine drives up and plugs in a fat hose. All it does is blow. If you like it rough, flip *Cartridges* instead: then a block of solid fuel does the job, with a bang.'], c: ['apu'], done: (s, u) => u.apu || s.charge || all(s, e => e.running), ask: 'Switch on the air cart.' },
      { do: 'Wait until the cart idles', how: ['Press nothing, just listen.', 'The little turbine starts up and then hums. It takes a break until somebody asks for air.'], ready: () => false, done: s => s.apu.ready || all(s, e => e.running), now: s => pc(s.apu.n), bar: s => s.apu.n / 50, busy: s => `The cart starts up, ${pc(s.apu.n)}.` },
      ...engine(2, 'Engine 2', [
        ['Press *Start* for engine 2.', 'The right engine goes first, as in the real checklist. The cart speeds up, then its air hits a small turbine on the engine, and that turns the big shaft. Like blowing on a pinwheel that’s connected to a truck wheel.'],
        ['Wait for 10%, then flip *Fuel* up for engine 2.', 'The percentage is the speed of the engine’s one shaft. Now fuel sprays into ten flame tubes. Two of them have an igniter, and the fire jumps to the others through short pipes.'],
        ['Press nothing, it speeds up by itself.', 'At about 45% the air goes off, and the engine runs up the rest alone. At 67% it idles, which means it just ticks over.']]),
      ...engine(1, 'Engine 1', [
        ['Press *Start* for engine 1.', 'Now the left one. The same hose feeds it.'],
        ['Wait for 10%, then flip *Fuel* up for engine 1.', 'Same as before: first air, then fuel and the spark.'],
        ['Press nothing, it speeds up by itself.', 'Listen to the whistle when both are running. The engines never turn at quite the same speed, so the tone sways back and forth.']]),
    ],
    then: [
      { do: 'Air cart off', how: ['Flip *Air cart* off.', 'The crew pulls the hose and drives the cart away. Now you hear the Phantom alone.'], c: ['apu'], done: s => !s.apu.on },
      { do: 'Levers past the orange line', how: ['Push both levers| at the bottom right| up, past the orange line.', 'Up to the line the engines smoke more and more. Above it comes the afterburner: more fuel burns in the hot jet, and it burns off most of the smoke too. It lights in steps, listen for the kicks.'], main: 1, done: s => s.engines[0].ab > 0.1 },
      { do: 'Takeoff or Fly-by', how: FLY, act: 1 }, { do: 'Shut down: levers back, fuel off', how: END, main: 1, c: fuels(2), end: 1 }],
    idle: 'Both engines idle. Push the levers past the gate for afterburner.', hear,
    dials: [['RPM', 'n2', 110, '%', 103.5], ['Nozzle', 'nozzle', 100, '%'], ['EGT', 'egt', 700, ' °C']],
    // nose, cockpit, intake with its plate, wing with the notch where the tip folds up, nozzle, thin tail boom, tailplane
    body: [[9.6, 0], [9.2, 0.16], [8.2, 0.42], [6.6, 0.68], [4.6, 0.82], [4.2, 0.98], [3.6, 1.10], [3.5, 1.72], [2.9, 1.80], [2.3, 1.86], [-0.55, 4.12], [-0.28, 4.18], [-2.35, 5.72], [-2.65, 5.85], [-3.55, 5.85], [-3.75, 4.2], [-3.55, 1.78], [-4.05, 1.55], [-4.45, 1.28], [-4.45, 0.52], [-5.6, 0.42], [-6.5, 0.46], [-8.25, 2.55], [-8.55, 2.72], [-9.2, 2.72], [-8.75, 0.42], [-9.5, 0.30], [-9.6, 0]],
    pods: [-0.75, 0.75].map(y => ({ x: -1.8, y, w: 0.92, l: 5.0 })), box: [13.4, -18.6, 12.2], tail: null,
    pass: [900, 60, 330, 1100], // fly-by: km/h, metres, slowest, fastest
    fly: 'Full afterburner: 900 km/h, 60 m above you. Loud, and it stays loud for a long time.', speed: 1,
    away: { runway: [390, 52], reach: 1300, size: 3.1, turn: 0.26 },
  };

  // --- General Electric J79, the left one of two ---
  // One shaft carries all 17 compressor stages and all three turbine stages. Behind the nozzle the smoke, which the afterburner burns away.
  Models.f4 = () => {
    const { kit, R0, R1 } = ModelKit, { TAU, mix, clamp, M4, Mesh } = Geo, { parts, add, shell, row, drum, pipes, high } = kit(), t17 = k => mix(-3.62, -1.22, Math.pow(k / 16, 0.86));
    // case: compressor, flame tubes, turbine, then the long pipe of the afterburner
    const outO = [[-4.02, 0.70], [-3.98, 0.78], [-3.86, 0.78], [-3.82, 0.72], [-2.62, 0.69], [-2.58, 0.76], [-2.48, 0.76], [-2.44, 0.675], [-1.16, 0.62], [-1.02, 0.72], [-0.94, 0.75], [-0.06, 0.75], [-0.02, 0.82], [0.08, 0.82], [0.12, 0.75], [0.72, 0.76], [0.76, 0.84], [0.88, 0.84], [0.92, 0.77], [2.62, 0.77], [2.66, 0.84], [2.78, 0.84]];
    shell(outO, outO.map(([x], k) => [x, x < -3.8 ? 0.68 : x < -1.1 ? mix(0.675, 0.585, (x + 3.82) / 2.7) : x < 0.7 ? 0.705 : 0.735]), { fill: 0.17 }, 0.30);
    pipes([[-1.55, 0.67, 2.5], [-0.78, 0.78, 3.5], [-0.32, 0.78, 2.3], [1.18, 0.80, 3.1]]);
    // rings that turn the vanes, with their little levers; they really move when the engine speeds up
    const vanes = v => M4.rotX(0.11 * clamp((v.n2 - 0.62) / 0.34, 0, 1)), hoops = new Mesh(), arms = new Mesh();
    for (let k = 0; k < 7; k++) { const x = mix(-3.70, -2.72, k / 6), r = mix(0.75, 0.72, k / 6); hoops.lathe([[x, r + 0.045], [x + 0.02, r + 0.085], [x + 0.055, r + 0.085], [x + 0.075, r + 0.045]], R0, R1, 72, 0.1 + k * 0.13); for (let j = 0; j < 22; j++) { const a = R0 + 0.12 + j * 0.198, c = Math.cos(a), s = Math.sin(a); if (a < R1 - 0.05) arms.tube([[x + 0.04, (r + 0.06) * c, (r + 0.06) * s], [x + 0.11, (r + 0.01) * c, (r + 0.01) * s]], 0.011, 0.3 + j % 3 * 0.2, 4); } }
    add(hoops, { fill: 0.24, weight: 0.65, turn: vanes }); add(arms, { fill: 0.26, weight: 0.45, turn: vanes });
    // still cone in front, held by struts; behind them the first row of vanes
    drum([[-4.36, 0], [-4.30, 0.09], [-4.16, 0.19], [-3.98, 0.26], [-3.78, 0.285]], null, { fill: 0.2 }, 0.2);
    add(new Mesh().blades({ x: -3.92, r0: 0.27, r1: 0.68, n: 8, c0: 0.14, c1: 0.16, t0: 0, t1: 0, camber: 0.01, nu: 2, nv: 3, a0: R0, a1: R1, id: 0.3 }), { weight: 0.6, fill: 0.16 });
    add(new Mesh().blades({ x: -3.74, r0: 0.285, r1: 0.675, n: 20, c0: 0.09, c1: 0.10, t0: -0.4, t1: -0.4, camber: 0.05, nu: 2, nv: 3, a0: R0, a1: R1, id: 0.5 }), { weight: 0.5, fill: 0.15 });
    // 17 stages; the first five carry 21, 24, 27, 30 and 33 blades, the notes of its whistle
    drum([[-3.70, 0.12], [-3.70, 0.29], [-2.9, 0.41], [-2.1, 0.48], [-1.16, 0.515], [-1.16, 0.12]], high, {}, 0.35);
    for (let k = 0; k < 17; k++) {
      const x = t17(k), u = k / 16, hub = x < -2.9 ? mix(0.295, 0.41, (x + 3.7) / 0.8) : x < -2.1 ? mix(0.41, 0.48, (x + 2.9) / 0.8) : mix(0.48, 0.515, (x + 2.1) / 0.94), tip = mix(0.665, 0.575, (x + 3.7) / 2.5);
      if (k < 5) add(new Mesh().blades({ x, r0: hub, r1: tip, n: 21 + k * 3, c0: 0.13 - k * 0.012, c1: 0.16 - k * 0.013, t0: 0.42, t1: 1.02, camber: 0.1, nu: 4, nv: k ? 4 : 7, id: 0.1 + k * 0.13 }), { turn: high, fill: 0.23, weight: 0.72 - k * 0.05, blur: k ? 0 : 1 });
      else row(x, hub, tip, 36 + Math.round(u * 34), 0.075, high);
    }
    drum([[-3.7, 0.10], [0.62, 0.10]], high, { fill: 0.24 }, 0.6);
    // ten flame tubes in one ring, open to the outside so that their fire shows, joined by the short pipes the fire jumps through
    const can = new Mesh(), glow = new Mesh(), bridge = new Mesh(), C = 0.545, prof = [[-1.06, 0.035], [-1.00, 0.085], [-0.86, 0.128], [-0.34, 0.135], [-0.14, 0.115], [-0.04, 0.10]];
    for (let k = 0; k < 10; k++) {
      const a = 0.91 + k / 10 * TAU, at = M4.mul(M4.rotX(a), M4.move(0, C, 0)); let n = can.n; can.lathe(prof, 0.95, TAU - 0.95, 26, 0.1 + k % 3 * 0.25, 0.9).place(at, n);
      n = glow.n; glow.lathe([[-0.92, 0], [-0.84, 0.055], [-0.62, 0.085], [-0.34, 0.072], [-0.10, 0.038], [-0.02, 0]], 0, TAU, 16, 0.8).place(at, n);
      const p = []; for (let j = 0; j <= 4; j++) { const b = a + 0.25 + j * 0.032; p.push([-0.76, C * Math.cos(b), C * Math.sin(b)]); } bridge.tube(p, 0.027, 0.6, 7);
    }
    add(can, { heat: 0.9, fill: 0.2, weight: 0.85 }); add(glow, { heat: 2.6, fill: 0.1, weight: 0.5 }); add(bridge, { heat: 1.2, fill: 0.22, weight: 0.7 });
    // three turbine stages on the same shaft, tail cone with its struts
    drum([[0.04, 0.12], [0.04, 0.44], [0.62, 0.42], [0.62, 0.12]], high, { heat: 0.3, fill: 0.14 }, 0.45); [[0.13, 1.1], [0.33, 0.8], [0.54, 0.55]].forEach(([x, h], k) => row(x, 0.435 - k * 0.006, 0.665 + k * 0.012, 62 - k * 6, 0.12, high, { heat: h }));
    add(new Mesh().lathe([[0.66, 0.41], [0.84, 0.38], [1.12, 0.24], [1.34, 0.06], [1.38, 0]], 0, TAU, 48, 0.55), { heat: 0.14, fill: 0.17 });
    add(new Mesh().blades({ x: 0.82, r0: 0.38, r1: 0.73, n: 7, c0: 0.22, c1: 0.18, t0: 0, t1: 0, camber: 0, nu: 2, nv: 2, id: 0.3 }), { weight: 0.7, fill: 0.18, heat: 0.12 });
    // afterburner: three rings that hold the flame, lit from the inside out, and the spray bars in front of them
    const X = 1.52, from = (a, b) => v => clamp((v.ab - a) / (b - a), 0, 1) * 2.0 + v.heat * 0.08; [[0.20, 0, 0.24], [0.40, 0.24, 0.55], [0.60, 0.55, 0.95]].forEach(([r, a, b]) => add(new Mesh().lathe([[X, r - 0.045], [X - 0.09, r], [X, r + 0.045]], 0, TAU, 72, 0.6), { fill: 0.3, weight: 0.9, warm: from(a, b) }));
    const bars = new Mesh(); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, c = Math.cos(a), s = Math.sin(a); bars.tube([[X - 0.18, 0.14 * c, 0.14 * s], [X - 0.18, 0.70 * c, 0.70 * s]], 0.013, 0.2 + k % 3 * 0.2, 5); } add(bars, { fill: 0.3, weight: 0.45, warm: v => v.ab * 0.8 });
    shell([[1.30, 0.725], [2.72, 0.725]], [[1.30, 0.708], [2.72, 0.708]], { fill: 0.1, weight: 0.5, warm: v => v.ab * 0.32 }, 0.15);
    // two nozzles, one inside the other: the inner leaves narrow the hot jet, the outer ones guide the cool air around it
    const leaves = (P, n, d, o) => { const m = new Mesh(); for (let k = 0; k < n; k++) m.lathe(P, k / n * TAU, (k + 0.93) / n * TAU, 5, 0.1 + k % 5 * 0.17).lathe(P.map(([x, r], i) => [x, r - (i < P.length - 1 ? d : 0.012)]), k / n * TAU, (k + 0.93) / n * TAU, 5, 0.15 + k % 5 * 0.17, 0.6); return add(m, o); };
    leaves([[2.80, 0.76], [3.02, 0.70], [3.24, 0.60]], 24, 0.03, { fill: 0.2, weight: 0.8, flare: [2.80, 3.24], warm: v => v.ab * 0.4 });
    leaves([[3.40, 0.90], [3.62, 0.83], [3.84, 0.75]], 24, 0.035, { fill: 0.17, flare: [3.40, 3.84], warm: v => v.ab * 0.2 });
    // in front, under the cone, the small turbine that starts it. Air from the hose turns it, or the gas of the cartridge in the short barrel beside it
    const side = { turn: () => M4.rotX(-0.62) }, box = [[-0.72, 0.24], [-0.83, 0.26], [-0.96, 0.19], [-1.0, 0], [-0.96, -0.19], [-0.83, -0.26], [-0.72, -0.24]]; add(new Mesh().extrude(box, -2.36, -1.72, 0.3), Object.assign({ fill: 0.2, weight: 0.9 }, side));
    add(new Mesh().lathe([[-2.86, 0], [-2.85, 0.10], [-2.80, 0.165], [-2.62, 0.175], [-2.56, 0.12], [-2.36, 0.12]], 0, TAU, 30, 0.6).place(M4.move(0, -0.88, 0)), Object.assign({ fill: 0.26, weight: 0.95 }, side));
    add(new Mesh().tube([[-2.72, -0.98, 0.04], [-2.74, -1.12, 0.09], [-2.64, -1.22, 0.13], [-2.40, -1.25, 0.15], [-1.95, -1.25, 0.15]], 0.06, 0.9, 12).tube([[-2.0, -1.25, 0.15], [-1.90, -1.25, 0.15]], 0.09, 0.5, 14), Object.assign({ fill: 0.24, weight: 0.8 }, side));
    add(new Mesh().lathe([[-1.72, 0.10], [-1.42, 0.10], [-1.38, 0.06], [-1.38, 0]], 0, TAU, 22, 0.7).place(M4.move(0, -0.88, 0)), Object.assign({ fill: 0.22, weight: 0.8 }, side));
    add(new Mesh().lathe([[-3.02, 0], [-3.02, 0.13], [-2.96, 0.15], [-2.66, 0.15], [-2.60, 0.11], [-2.60, 0]], 0, TAU, 26, 0.35).lathe([[-3.06, 0.05], [-3.06, 0.10], [-3.02, 0.10]], 0, TAU, 20, 0.8).place(M4.move(0, -0.92, 0.36)).tube([[-2.72, -0.92, 0.30], [-2.70, -0.90, 0.20], [-2.68, -0.88, 0.10]], 0.05, 0.9, 10), Object.assign({ fill: 0.27, weight: 0.95 }, side));

    // smoke: thin wisps that leave the nozzle and spread while they curl; most of them at half power, none in the afterburner
    const WISPS = 26; let seed = 4, clock = 0, drift = 0; const dice = () => (seed = seed * 16807 % 2147483647) / 2147483647, smoke = v => clamp((v.n1 - 0.20) / 0.28, 0, 1) * (1 - 0.3 * clamp((v.n1 - 0.75) / 0.25, 0, 1)) * clamp(1 - v.ab * 5, 0, 1) * clamp(v.heat * 2, 0, 1);
    for (let k = 0; k < WISPS; k++) {
      const at = dice(), rank = (k + 0.5) / WISPS, m = new Mesh();
      for (let w = 0; w < 5; w++) {
        const a = dice() * TAU, r = 0.52 * Math.sqrt(dice()), from = dice() * 0.8, long = 1.2 + 1.8 * dice(), twist = (dice() - 0.5) * 1.2, curl = 2.5 + 3 * dice(), wide = 0.03 + 0.07 * dice(), thick = 0.004 + 0.007 * dice(), line = [];
        for (let j = 0; j <= 28; j++) { const u = j / 28, x = u * long, b = a + twist * u, e = wide * (0.25 + 0.75 * u); line.push([from + x + e * 0.8 * Math.sin(curl * x), (r + e * Math.cos(curl * x)) * Math.cos(b), (r + e * Math.cos(curl * x + 0.7)) * Math.sin(b)]); }
        m.tube(line.slice(0, 15), 0.0005, 0.2 + w * 0.15, 5, thick).tube(line.slice(14), thick, 0.2 + w * 0.15, 5, 0.0005);
      }
      add(m, { fill: 0.24, weight: 0.12, show: v => { if (!k) { const now = performance.now(); drift += Math.min(0.05, (now - clock) / 1000) * (0.10 + 0.40 * v.n1); clock = now; } return rank < smoke(v); },
        turn: () => { const u = (drift + at) % 1, s = 0.8 + 1.1 * u, M = M4.rotX(0.5 * u); for (let q = 4; q < 12; q++) M[q] *= s; M[12] = 1.6 + 5.2 * u; M[13] = 0.35 * u * u; return M; } });
    }

    return {
      parts, spin: [781, 781, 4.8, 4.8], cam: { c: [0.75, -0.04, 0], D: 13.4, yaw: -0.52, pit: 0.24, w: 11.2, h: 3.5 }, plume: { x: 3.55, r: 0.62, len: 7.0 },
      air: [
        { share: 0.16, p: [[-5.4, 0.86, 1.06, 0], [-4.4, 0.82, 0.92, 0], [-3.0, 0.88, 0.96, 0], [-1.2, 0.82, 0.92, 0], [0.9, 0.88, 0.96, 0], [2.4, 0.88, 0.95, 0], [3.1, 0.80, 0.90, 0], [3.8, 0.62, 0.72, 0.12], [6.6, 0.62, 0.86, 0.1]] },
        { share: 0.84, p: [[-5.4, 0.20, 0.82, 0], [-4.2, 0.22, 0.68, 0], [-3.6, 0.31, 0.66, 0], [-2.8, 0.42, 0.63, 0], [-1.2, 0.52, 0.575, 0.08], [-0.7, 0.42, 0.66, 1], [0.0, 0.44, 0.66, 0.95], [0.6, 0.42, 0.69, 0.65], [1.5, 0.10, 0.70, 0.5], [2.7, 0.05, 0.68, 0.45], [3.3, 0.04, 0.55, 0.4], [6.6, 0.05, 0.62, 0.2]] }],
    };
  };
})();
