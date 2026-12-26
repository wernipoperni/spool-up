// Concorde: page entry and cutaway of the Olympus 593 with intake, reheat pipe and the two buckets of the rear nozzle.
(() => {
  'use strict';
  const { spin, up, fuels, FLY, END, pc, some, jetHear } = PlaneKit;
  const { PI, TAU, mix, clamp, M4, Mesh } = Geo, { kit, R0, R1 } = ModelKit;

  const one = (k, text) => spin([k], 15, 65, 'Engine ' + k, k === 3 || k === 2 ? 'Air from the ground cart turns it.' : `Engine ${k === 4 ? 3 : 2} next to it lends the air.`, text, 42);
  const hear = s => {
    const e = s.engines.reduce((a, b) => b.n1 > a.n1 ? b : a), t = s.engines.find(x => x.lit && !x.running);
    if (some(s, x => x.hot > 0.3)) return jetHear(s, {});
    if (s.noseMoves) return 'Hydraulics move the visor and the nose. The knock at the end is the lock.';
    if (e.ab > 0.1) return jetHear(s, {});
    if (s.fly === null && s.speed < 31 && e.n1 > 97 && s.engines[3].n1 < 92) return 'Engine 4 is held back until 60 knots, as on the real one: air rolling off the wing would shake its blades.';
    if (t) return 'The hollow howl is the air in the long pipe behind the young flame, the climbing whistle is the compressor.';
    if (some(s, x => x.starter)) return s.engines.filter(x => x.running).length < 2 ? 'The diesel of the cart works hard now. Its air hisses through the hose and turns the shaft.' : 'The engine next door gives away some of its compressed air. That turns the shaft.';
    if (e.lit && e.n1 > 60) return 'Tearing: no slow air wraps this jet as on a modern airliner. It rips into still air at 2,700 km/h.';
    if (e.lit) return 'Idle: a hollow howl out of the long engine pipes, a thin whistle from the compressor in front.';
    return s.apu.on ? 'The diesel of the ground cart. It drives the pump that fills the air hose.' : 'Cold and dark. Nothing turns.';
  };

  Planes.concorde = {
    name: 'Concorde', engine: '4 x Rolls-Royce/Snecma Olympus 593 with reheat', fact: 'With reheat the exhaust leaves at about 3,200 km/h. The aircraft itself cruised at 2,150.',
    count: 4, sides: ['left outer', 'left inner', 'right inner', 'right outer'], pick: 2, auto: 'Start all four', view: 'beside', burner: 'reheat', warmSet: { fuel1: 1, fuel2: 1, fuel3: 1, fuel4: 1 },
    noPower: 'No air yet. The ground cart has to build up pressure first.',
    views: [['beside', 'Beside engine 1', [-13, -26]], ['front', 'In front', [29, -9]], ['behind', 'Behind the fence', [-45, -21]], ['cabin', 'Cabin', [9, 0]], ['cockpit', 'Cockpit', [36, 0]]],
    groups: [{ title: 'Ground', items: [{ c: 'apu', kind: 'toggle', label: 'Ground air', tip: 'A cart with a big diesel. It blows compressed air into the aircraft, which has no small turbine of its own.' }] },
      ...[1, 2, 3, 4].map(k => ({ title: 'Engine ' + k, items: [{ c: 'starter' + k, kind: 'push', label: 'Start', hold: 1 }, { c: 'fuel' + k, kind: 'guard', label: 'Fuel' }] }))],
    levers: [1, 2, 3, 4].map(k => ({ c: 'throttle' + k, label: '' + k, main: 1 })).concat([{ c: 'nose', label: 'Nose', down: 1, stops: [0, 0.33, 0.67, 1], marks: [[0, 'Up'], [0.33, 'Visor'], [0.67, '5°'], [1, '12.5°']] }]), gate: 0.75, marks: [[0, 'Idle'], [0.75, 'Full'], [1, 'Reheat']],
    side: [{ c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      { do: 'Ground air on', how: ['Flip the *Ground air* switch.', 'Concorde has no small extra engine on board: that would only be dead weight. So a truck with a big diesel engine stands next to it and blows compressed air in through a hose. Like jump-starting a car, only with air instead of electricity.'], c: ['apu'], done: (s, u) => u.apu || some(s, e => e.running), ask: 'Switch on the ground air. A cart beside the aircraft delivers the air for the start.' },
      { do: 'Ground air: wait for pressure', how: ['Press nothing, just listen.', 'The diesel has to get up to speed first and fill the hose. Like a bouncy castle: the blower runs right away, but it takes a while until the castle stands firm.'], ready: () => false, done: s => s.apu.ready || some(s, e => e.running), now: s => pc(s.apu.n), bar: s => s.apu.n / 100, busy: s => `The diesel of the cart speeds up, ${pc(s.apu.n)}.` },
      ...one(3, [
        ['Press *Start* for engine 3.', 'This is the inner engine on the right wing, the one they started with on the real Concorde. The air from the hose turns it like a stream turns a mill wheel, still with no fire at all.'],
        ['Wait for 15%, then flip *Fuel* up for engine 3.', 'The fuel is kerosene, and the percentage (N2) is the speed of the inner part. Fire needs air, just like a barbecue: too much lighter fluid, too little air, and it flares up wildly. Go ahead and press it too early on purpose.'],
        ['Press nothing, it speeds up by itself.', 'The hot air shoots out at the back and turns a wheel of blades on its way. That wheel sits on one shaft with the blades at the front, and those suck in new air, so it goes on and on. The hollow howl sounds like wind blowing through a chimney at night.']]),
      ...one(2, [
        ['Press *Start* for engine 2.', 'The inner one on the left wing. Only one at a time: the truck has just one hose full of air. Two people can’t drink through one straw either.'],
        ['Wait for 15%, then flip *Fuel* up for engine 2.', 'Same again. Listen closely afterwards: a few quiet clicks, those are the sparks. Then a dull thud, and the fire is burning.'],
        ['Press nothing, it speeds up by itself.', 'After that the truck has done its job. Its diesel just chugs along.']]),
      ...one(4, [
        ['Press *Start* for engine 4.', 'Now the air no longer comes from the truck. Engine 3 right next to it is already running and shares some of its compressed air. Like candles: you light the next one with the first.'],
        ['Wait for 15%, then flip *Fuel* up for engine 4.', 'Again air first, then fuel, then the spark.'],
        ['Press nothing, it speeds up by itself.', 'Listen for the thin whistle that climbs higher and higher. Those are the blades at the front, squeezing the air together.']]),
      ...one(1, [
        ['Press *Start* for engine 1.', 'The last one, far left. It borrows its air from engine 2. On the real Concorde the two outer ones often had to wait until it had been pushed back from the gate.'],
        ['Wait for 15%, then flip *Fuel* up for engine 1.', 'By now you can do this in your sleep.'],
        ['Press nothing, it speeds up by itself.', 'In a moment all four are running. None of them turns exactly like the others, so the sound floats gently up and down, like two alarm clocks ticking on a shelf: sometimes together, sometimes not.']]),
    ],
    then: [{ do: 'Nose down to 5°', how: ['Pull the *Nose* lever| at the bottom right| to 5°.', 'The nose is so long and pointed that the pilots could hardly see the runway from the ground. So it’s folded out of the way: first the glass visor slides down, then the whole nose drops. For landing it goes even lower.'], c: ['nose'], done: s => s.nose > 4.9 },
      { do: 'Levers past the orange line', how: ['Push the four levers| at the bottom right| up, past the orange line.', 'Up to the line is normal full power, and even that tears the air to shreds. Above it comes the afterburner, here called *Reheat*: fuel straight into the hot jet. Among airliners only this one and the Russian Tu-144 had it.'], main: 1, done: s => s.engines[0].ab > 0.1 }, { do: 'Takeoff or Fly-by', how: FLY, act: 1 }, { do: 'Shut down: levers back, fuel off', how: END, main: 1, c: fuels(4), end: 1 }],
    idle: 'All four idle. Push the levers past the gate for reheat.', hear,
    dials: [['N1', 'n1', 110, '%', 103], ['N2', 'n2', 110, '%'], ['EGT', 'egt', 1000, ' °C']],
    // needle nose, then the leading edge swings outwards in an S and rounds off at the tip
    body: [[44, 0], [43.2, 0.1], [40.5, 0.42], [37, 0.85], [33, 1.2], [29, 1.38], [25, 1.46], [21, 1.78], [17, 2.5], [13, 3.65], [9, 5.15], [5, 6.8], [1, 8.55], [-2, 9.95], [-5, 11.3], [-7, 12.1], [-9, 12.7], [-10.2, 12.8], [-11, 12.3], [-11.2, 1.35], [-13.6, 0.95], [-16.5, 0.35], [-17.7, 0]],
    pods: [5.8, 4.1, -4.1, -5.8].map(y => ({ x: 3.6, y: -y, w: 1.55, l: 15.2 })), box: [48, -50, 34], tail: null,
    pass: [520, 85, 300, 1100], // fly-by: km/h, metres, slowest, fastest
    fly: 'Just after takeoff, all four reheats lit: 520 km/h, 85 m above you.', speed: 1,
    away: { runway: [430, 65], reach: 1350, size: 0.97, turn: 0.15 },
  };

  // --- Rolls-Royce/Snecma Olympus 593 ---
  Models.concorde = () => {
    const { parts, add, shell, row, drum, pipes, fire, low, high } = kit(), thin = (p, d) => p.map(([x, r], k) => [x, r - (k && k < p.length - 1 ? d : 0.012)]);
    // flat plate through four points, with a little thickness d
    const plate = (m, q, id, d = [0, 0, 0]) => {
      const face = (a, b, c, e, i) => { const u = b.map((v, k) => v - a[k]), w = e.map((v, k) => v - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, N = n.map(v => v / l), s = m.n; for (const p of [a, b, c, e]) m.vert(p, N, i); m.i.push(s, s + 1, s + 2, s, s + 2, s + 3); };
      const o = q.map(p => p.map((v, k) => v + d[k])); face(...q, id); if (d.some(v => v)) { face(...o, id + 0.05); for (let k = 0; k < 4; k++) face(q[k], q[(k + 1) % 4], o[(k + 1) % 4], o[k], id + 0.12); } return m;
    };

    // square intake: slanted mouth, two ramps in the roof, a flap in the floor that opens for take-off
    const H = 1.10, Z0 = -1.10, Z1 = 0.10, X1 = -3.72;
    add(plate(new Mesh(), [[-5.45, H, Z0], [X1, H, Z0], [X1, -H, Z0], [-4.95, -H, Z0]], 0.1, [0, 0, -0.06]), { fill: 0.11, weight: 0.9 });
    add(plate(new Mesh(), [[-4.95, -H, Z0], [-4.55, -H, Z0], [-4.55, -H, Z1], [-4.95, -H, Z1]], 0.3, [0, -0.06, 0]), { fill: 0.17, weight: 0.9 });
    add(plate(new Mesh(), [[-4.05, -H, Z0], [X1, -H, Z0], [X1, -H, Z1], [-4.05, -H, Z1]], 0.4, [0, -0.06, 0]), { fill: 0.17, weight: 0.9 });
    const hinge = (x, y, f) => v => M4.mul(M4.move(x, y, 0), M4.mul(M4.rotZ(f(v)), M4.move(-x, -y, 0)));
    add(plate(new Mesh(), [[-4.54, -H, Z0 + 0.06], [-4.06, -H, Z0 + 0.06], [-4.06, -H, Z1], [-4.54, -H, Z1]], 0.6, [0, -0.045, 0]), { fill: 0.24, weight: 0.8, turn: hinge(-4.06, -H, v => -0.65 * clamp((v.n1 - 0.45) * 3, 0, 1)) });
    add(plate(new Mesh(), [[-5.45, H, Z0], [X1, H, Z0], [X1, H, Z1], [-5.45, H, Z1]], 0.5, [0, 0.06, 0]), { fill: 0.15, weight: 0.9 });
    add(plate(new Mesh(), [[-5.38, H - 0.02, Z0 + 0.03], [-4.62, H - 0.30, Z0 + 0.03], [-4.62, H - 0.30, Z1 - 0.02], [-5.38, H - 0.02, Z1 - 0.02]], 0.7, [0, 0.04, 0]), { fill: 0.24, weight: 0.8 });
    add(plate(new Mesh(), [[-4.44, H - 0.30, Z0 + 0.03], [X1, H - 0.06, Z0 + 0.03], [X1, H - 0.06, Z1 - 0.02], [-4.44, H - 0.30, Z1 - 0.02]], 0.85, [0, 0.04, 0]), { fill: 0.24, weight: 0.8 });

    // compressor and turbine case in one: wide in front, waist at the end of the compressor, belly over the flame
    const caseO = [[-3.62, 1.03], [-3.6, 1.10], [-3.48, 1.11], [-3.44, 1.04], [-2.6, 0.99], [-1.78, 0.91], [-1.74, 0.99], [-1.58, 0.99], [-1.54, 0.89], [-1.25, 0.82], [-0.35, 0.74], [-0.18, 0.76], [-0.02, 0.89], [0.72, 0.90], [0.86, 0.86], [1.30, 0.93]];
    shell(caseO, thin(caseO, 0.045), { fill: 0.15 }, 0.50);
    pipes([[-2.28, 1.01, 2.4], [-1.40, 0.90, 3.2], [-0.92, 0.83, 2.2], [-0.62, 0.81, 3.5], [0.18, 0.94, 2.6], [0.52, 0.94, 3.6]]);
    // front bearing: five struts and a still cone
    drum([[-3.86, 0], [-3.8, 0.12], [-3.66, 0.25], [-3.48, 0.34], [-3.42, 0.34]], null, { fill: 0.2 }, 0.2);
    add(new Mesh().blades({ x: -3.52, r0: 0.33, r1: 1.03, n: 7, c0: 0.14, c1: 0.16, t0: 0, t1: 0, camber: 0.01, nu: 2, nv: 3, id: 0.3 }), { weight: 0.6, fill: 0.16 });

    // seven low-pressure stages, then seven high-pressure ones turning the other way round here so that both shafts can be told apart
    drum([[-3.36, 0.38], [-1.86, 0.62], [-1.86, 0.2]], low, {}, 0.35);
    for (let k = 0; k < 7; k++) {
      const t = k / 6, x = mix(-3.24, -1.94, t), hub = mix(0.39, 0.61, t), tip = mix(0.99, 0.875, t);
      add(new Mesh().blades({ x, r0: hub, r1: tip, n: 31 + k * 3, c0: mix(0.17, 0.10, t), c1: mix(0.20, 0.10, t), t0: 0.45, t1: 1.02, camber: 0.1, nu: 3, nv: k ? 3 : 7, id: 0.1 + k * 0.07 }), { turn: low, fill: 0.23, weight: mix(0.75, 0.45, t), blur: k ? 0 : 1 });
      if (k < 6) add(new Mesh().blades({ x: x + 0.115, r0: hub + 0.03, r1: tip, n: 34 + k * 3, c0: 0.07, c1: 0.07, t0: -0.35, t1: -0.3, a0: R0, a1: R1, nu: 1, nv: 2, id: 0.45 }), { weight: 0.3, fill: 0.12 });
    }
    drum([[-1.34, 0.2], [-1.34, 0.54], [-0.30, 0.62], [-0.30, 0.2]], high, {}, 0.55);
    for (let k = 0; k < 7; k++) { const t = k / 6; row(mix(-1.26, -0.38, t), mix(0.55, 0.615, t), mix(0.775, 0.695, t), 40 + k * 3, 0.095, high); }
    drum([[-3.42, 0.09], [1.18, 0.09]], low, { fill: 0.24 }, 0.6); drum([[-0.3, 0.17], [0.9, 0.17]], high, { fill: 0.18 }, 0.4);

    // one flame ring, fed by sixteen bent vaporisers
    const chO = [[-0.06, 0.62], [0.0, 0.74], [0.2, 0.79], [0.55, 0.77], [0.74, 0.70]], chI = [[-0.06, 0.62], [0.0, 0.52], [0.2, 0.48], [0.55, 0.50], [0.74, 0.55]];
    add(new Mesh().lathe(chO, R0 - 0.2, R1 + 0.2, 80, 0.2, 0.8).lathe(chI, R0 - 0.2, R1 + 0.2, 80, 0.25, 0.8), { heat: 1, fill: 0.2 });
    fire(0.36, 0.635, 0.25, 0.09);
    const cane = new Mesh(); for (let k = 0; k < 16; k++) { const a = (k + 0.5) / 16 * TAU, at = (x, r) => [x, r * Math.cos(a), r * Math.sin(a)]; cane.tube([at(-0.10, 0.63), at(0.10, 0.63), at(0.20, 0.66), at(0.21, 0.71), at(0.10, 0.73)], 0.024, 0.2 + k % 3 * 0.2, 6); } add(cane, { fill: 0.32, weight: 0.6, heat: 0.5 });
    // one turbine for each shaft
    drum([[0.80, 0.2], [0.80, 0.55], [0.96, 0.55], [0.96, 0.2]], high, { heat: 0.35, fill: 0.14 }, 0.45); row(0.88, 0.55, 0.81, 46, 0.14, high, { heat: 1.1 });
    drum([[1.06, 0.2], [1.06, 0.53], [1.24, 0.53], [1.24, 0.2]], low, { heat: 0.2 }, 0.5); row(1.15, 0.53, 0.86, 44, 0.16, low, { heat: 0.7 });

    // jet pipe with tail cone, one spray ring and one flame holder
    const pipeO = [[1.30, 0.93], [1.32, 1.02], [1.42, 1.02], [1.44, 0.96], [2.84, 0.96], [2.86, 1.02], [2.94, 1.02]]; shell(pipeO, thin(pipeO, 0.03), { fill: 0.13, warm: v => v.ab * 0.22 }, 0.2);
    add(new Mesh().lathe([[1.28, 0.50], [1.5, 0.48], [1.85, 0.33], [2.12, 0.12], [2.18, 0]], 0, TAU, 48, 0.55), { heat: 0.12, fill: 0.17 });
    add(new Mesh().blades({ x: 1.42, r0: 0.48, r1: 0.93, n: 8, c0: 0.16, c1: 0.16, t0: 0, t1: 0, camber: 0, nu: 1, nv: 2, id: 0.3 }), { fill: 0.18, weight: 0.6, heat: 0.12 });
    add(new Mesh().lathe([[1.74, 0.57], [1.70, 0.60], [1.74, 0.63], [1.78, 0.60], [1.74, 0.57]], 0, TAU, 72, 0.7), { fill: 0.34, weight: 0.8, warm: v => v.ab * 0.9 });
    add(new Mesh().lathe([[2.10, 0.50], [1.96, 0.60], [2.10, 0.70]], 0, TAU, 72, 0.6), { fill: 0.3, weight: 0.9, warm: v => v.ab * 2.0 + v.heat * 0.08 });
    const arms = new Mesh(); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, c = Math.cos(a), s = Math.sin(a); arms.tube([[1.74, 0.62 * c, 0.62 * s], [1.74, 0.93 * c, 0.93 * s]], 0.014, 0.3 + k % 3 * 0.2, 5).tube([[2.04, 0.68 * c, 0.68 * s], [2.04, 0.93 * c, 0.93 * s]], 0.014, 0.3 + k % 3 * 0.2, 5); } add(arms, { fill: 0.3, weight: 0.4, warm: v => v.ab * 0.8 });

    // front nozzle of 36 leaves: opens when the reheat lights
    const leaf = new Mesh(), n = 36; for (let k = 0; k < n; k++) leaf.lathe([[2.95, 0.98], [3.18, 0.90], [3.52, 0.74]], k / n * TAU, (k + 0.92) / n * TAU, 4, 0.1 + (k % 5) * 0.17).lathe([[2.95, 0.94], [3.18, 0.86], [3.52, 0.725]], k / n * TAU, (k + 0.92) / n * TAU, 4, 0.15 + (k % 5) * 0.17, 0.6);
    add(leaf, { fill: 0.18, flare: [2.98, 3.52], warm: v => v.ab * 0.35 });
    // rear nozzle: a collar and two buckets, one above and one below, that swing together for the brake after landing
    const collarO = [[2.98, 1.16], [3.02, 1.23], [3.62, 1.23], [3.66, 1.18]]; shell(collarO, thin(collarO, 0.05), { fill: 0.17 }, 0.3);
    for (const s of [0, 1]) {
      const mid = s * PI, w = 1.16, O = [[3.50, 1.27], [3.72, 1.29], [4.30, 1.21], [4.66, 1.10]], I = [[3.50, 1.24], [3.72, 1.24], [4.30, 1.16], [4.66, 1.085]];
      add(new Mesh().lathe(O, mid - w, mid + w, 40, 0.15 + s * 0.4).lathe(I, mid - w, mid + w, 40, 0.2 + s * 0.4, 0.6).cap(O, I, mid - w, 0.8).cap(O, I, mid + w, 0.8), { fill: 0.2, warm: v => v.ab * 0.10, turn: hinge(3.62, 0, v => (s ? -1 : 1) * 0.13 * clamp(v.n1 * 1.5 - 0.2, 0, 1)) });
    }
    // pumps, gearbox and oil tank hanging under the waist
    const can = (x0, x1, r, y, z, id) => new Mesh().lathe([[x0, 0], [x0, r * 0.8], [x0 + 0.05, r], [x1 - 0.05, r], [x1, r * 0.8], [x1, 0]], 0, TAU, 24, id).place(M4.move(0, y, z));
    for (const [x0, x1, r, y, z, id] of [[-2.05, -1.35, 0.15, -1.02, 0.42, 0.2], [-1.28, -0.62, 0.19, -0.96, 0.34, 0.5], [-1.75, -0.95, 0.14, -1.16, 0.06, 0.7], [-0.86, -0.36, 0.12, -1.02, 0.02, 0.35]]) add(can(x0, x1, r, y, z, id), { fill: 0.22, weight: 0.8 });

    return {
      parts, spin: [681, 893, 4.8, 4.2], cam: { c: [-0.72, -0.04, 0], D: 14, yaw: -0.50, pit: 0.23, w: 11.2, h: 3.7 }, plume: { x: 3.5, r: 0.74, len: 6.5 },
      air: [ // a thin cool stream around the engine that joins at the rear nozzle, everything else goes through the fire
        { share: 0.14, p: [[-6.6, 0.75, 1.0, 0], [-4.4, 0.90, 1.05, 0], [-3.5, 1.13, 1.22, 0], [-0.5, 1.02, 1.20, 0], [2.6, 1.05, 1.16, 0], [3.5, 0.98, 1.15, 0], [4.7, 0.92, 1.06, 0.1], [6.9, 0.95, 1.15, 0.05]] },
        { share: 0.86, p: [[-6.6, 0.15, 0.98, 0], [-5.2, 0.15, 0.92, 0], [-4.4, 0.15, 0.78, 0], [-3.6, 0.36, 0.98, 0], [-1.9, 0.62, 0.86, 0.02], [-1.35, 0.55, 0.77, 0.04], [-0.3, 0.63, 0.69, 0.1], [0.3, 0.54, 0.72, 1], [0.9, 0.56, 0.79, 0.95], [1.3, 0.52, 0.88, 0.7], [2.1, 0.15, 0.88, 0.6], [2.9, 0.05, 0.90, 0.55], [3.5, 0.05, 0.70, 0.5], [6.9, 0.05, 0.85, 0.28]] }],
    };
  };
})();
