// Avro Vulcan B.2: page entry and the cutaway of its Olympus 202 between the intake that howls and the long jet pipe.
(() => {
  'use strict';
  const { pc, some, fuels, END, jetHear } = PlaneKit, { kit, R0, R1 } = ModelKit, { TAU, mix, clamp, M4, Mesh } = Geo, FOUR = fuels(4);
  const seen = { fire: 0 }; // the drawing cannot ask whether the burners of the rapid start are lit, so the page tells it

  // By hand the crew started one engine after the other with air from the Palouste. The button that starts by itself does
  // what they did in an alert: all fuel cocks open, one button, four engines from the air bottles on board.
  const alert = () => document.querySelector('#auto').textContent === 'Stop', eng = (s, k) => s.engines[k - 1], fine = v => (v < 9.95 ? v.toFixed(1) : Math.round(v)) + '%', up = s => some(s, e => e.running) || s.rapid;
  // The crew had one speed dial per engine, and all their numbers belong to the outer shaft: N1 here.
  const one = (k, text) => {
    const who = 'Engine ' + k;
    return [
      { do: `${who}: Start`, how: text[0], c: ['starter' + k], done: s => eng(s, k).starter || eng(s, k).lit, ready: s => eng(s, k).starter || eng(s, k).lit || eng(s, k).n2 < 38, busy: `${who}: still too fast for the starter. Let it run down first.`, ask: `${who}: press Start. Air from the hose turns it.` },
      { do: `${who}: HP cock at 4%`, how: text[1], c: ['fuel' + k], done: s => eng(s, k).fuel, ready: s => eng(s, k).n1 >= 4 || eng(s, k).lit, now: s => fine(eng(s, k).n1), bar: s => eng(s, k).n1 / 4, busy: s => `${who}: the starter turns it. Fuel goes in at 4% N1, now ${fine(eng(s, k).n1)}.`, ask: `${who}: open the HP cock.` },
      { do: `${who}: wait for idle`, how: text[2], oops: [`Press *Start* again for engine ${k}.`, 'The starter let go too early. The young fire can’t turn the heavy shaft alone yet.'], c: ['starter' + k], ready: s => { const e = eng(s, k); return e.lit && !e.starter && !e.running && e.n2 < 36; }, done: s => eng(s, k).running && eng(s, k).n1 > 24, now: s => fine(eng(s, k).n1), bar: s => eng(s, k).n1 / 24.5, ask: `${who}: the starter let go too early. Press Start again.`,
        busy: s => { const e = eng(s, k); return !e.lit ? `${who}: fuel is in, waiting for the flame.` : e.starter ? `${who}: burning. The starter still helps, N1 ${fine(e.n1)} of 24.5%.` : `${who}: speeds up by itself, N1 ${fine(e.n1)} of 24.5%.`; } },
    ];
  };

  const hear = s => {
    const e = s.engines.reduce((a, b) => b.n1 > a.n1 ? b : a), t = s.engines.find(x => x.lit && !x.running); seen.fire = s.rapid && some(s, x => x.starter) ? 1 : 0;
    if (some(s, x => x.hot > 0.3)) return jetHear(s, {});
    if (seen.fire) return 'The hard hiss is air from the bottles on board. A small burner on each starter heats it up, that’s the bark.';
    if (s.fly !== null) return s.howl > 0.3 ? s.fly < 0.46 ? 'The howl comes out of the intakes, so you hear it while the nose still points at you.' : 'It’s past you, and the howl is gone. From behind you only hear the jets.' : 'No howl at this power or speed, just four bare jets.';
    if (s.view === 'runway' && s.howl > 0.3) return s.place[0] < 420 ? 'It howls all the way down the runway. The pitch rises a little because it’s coming toward you.' : 'The intakes point away from you now. All that’s left is the roar.';
    if (s.howl > 0.3) return s.view === 'behind' ? 'The intakes howl right now, but they point the other way. Go to the front to hear it.' : s.view === 'cockpit' ? 'The howl, dulled by the cabin wall.' : 'The howl: the air in the intakes swings back and forth, like in a bottle when you blow across its top.';
    if (t) return 'The hollow hum is the young flame in the long jet pipe, the climbing whistle is the compressor.';
    if (some(s, x => x.starter)) return 'The Palouste works hard now. Its air hisses through the hose and drives a small turbine on the engine.';
    if (e.lit && e.n1 > 97) return 'Full power, and the howl is gone again. What’s left is the bare jet, tearing at the still air at 2,500 km/h.';
    if (e.lit && e.n1 > 45) return 'A low tearing roar from the back, a thin whine from the intakes. The howl waits a little higher, at about 90%.';
    if (e.lit) return 'Idle: a dull rumble from the long jet pipes, a thin whistle from the compressors in front.';
    return s.apu.on ? 'The Palouste, a small jet engine on a cart. All it does is squeeze air.' : e.n2 > 3 ? 'No fire, just heavy shafts that still turn. The whistle sinks until they stand still.' : 'Cold and dark. Nothing turns.';
  };

  Planes.vulcan = {
    name: 'Avro Vulcan B.2', engine: '4 x Bristol Siddeley Olympus 202', fact: 'Only Vulcans with this engine series howl: at about 90% power the air in the intakes starts to sing.',
    count: 4, sides: ['left outer', 'left inner', 'right inner', 'right outer'], pick: 0, auto: 'Scramble start', view: 'beside', warmSet: { fuel1: 1, fuel2: 1, fuel3: 1, fuel4: 1 }, quit: ['apu'],
    noPower: 'No air yet. The Palouste has to get up to speed first.',
    views: [['beside', 'Beside the wing', [-4.5, -23]], ['front', 'In front', [24, -6]], ['behind', 'Behind', [-36, -17]], ['cockpit', 'Cockpit', [10.4, 0]]],
    groups: [
      { title: 'Air', items: [{ c: 'apu', kind: 'toggle', label: 'Palouste', tip: 'A cart with a small jet engine that blows air through a hose. For the normal start, one engine after the other.' }, { c: 'rapid', kind: 'push', label: 'Rapid start', tip: 'Turns all four engines at once with air from bottles on board. Open the four HP cocks first, or nothing burns.' }] },
      ...[1, 2, 3, 4].map(k => ({ title: 'Engine ' + k, items: [{ c: 'starter' + k, kind: 'push', label: 'Start', hold: 1, tip: 'Needs air from the Palouste or from an engine that already runs. It lets go by itself.' }, { c: 'fuel' + k, kind: 'guard', label: 'HP cock', tip: 'The fuel tap. In the real cockpit it’s the first bit of travel of the throttle lever.' }] })),
    ],
    levers: [1, 2, 3, 4].map(k => ({ c: 'throttle' + k, label: '' + k, main: 1 })), marks: [[0, 'Idle'], [0.86, 'Howl'], [1, 'Full']],
    side: [{ c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      { do: 'Air for the starters', how: ['Flip *Palouste*.', 'The Palouste is a small jet engine on a cart beside the wing. It doesn’t push anything, it only squeezes air into a hose, like the compressor at a gas station. That air will turn the big engines.'],
        get c() { return alert() ? [...FOUR, 'rapid'] : ['apu']; }, ready: s => !alert() || some(s, e => !e.lit && e.n2 < 30), busy: 'The engines still turn too fast for the starters. Let them run down first.', done: (s, u) => alert() ? s.engines.every(e => e.lit || e.starter) : u.apu || up(s), ask: () => alert() ? 'Alert: all four HP cocks open, then one button for all engines.' : 'Switch on the Palouste. It delivers the air for the start.' },
      { do: 'Wait for pressure', how: ['Press nothing, just listen.', 'The little engine has to reach full speed first. The scream that climbs higher and higher is its compressor, a single wheel that turns 570 times a second.'], ready: () => false, done: s => s.apu.ready || up(s), now: s => pc(s.apu.n), bar: s => s.apu.n / 100, busy: s => `The Palouste speeds up, ${pc(s.apu.n)}.` },
      ...one(1, [
        ['Press *Start* for engine 1.', 'The outer one on the left. The air hits a small turbine on the engine and turns the heavy shafts through gears. Nothing burns yet, so all you hear is wind and a rising whistle.'],
        ['Wait for 4%, then flip *HP cock* up for engine 1.', 'HP cock means high-pressure cock, the fuel tap. The percentage (N1) is the speed of the outer shaft. Fuel needs moving air: open the tap too early and the exhaust gets far too hot. Nothing breaks here, so go ahead and try it.'],
        ['Press nothing, it speeds up by itself.', 'Eight flames burn in eight separate tubes, and the hot gas turns the shafts from now on. At about 16% the starter lets go. At 24.5% it idles, which means it runs with nobody pushing.']]),
      ...one(3, [
        ['Press *Start* for engine 3.', 'The inner one on the right wing. One engine at a time, because one hose doesn’t carry enough air for two.'],
        ['Wait for 4%, then flip *HP cock* up for engine 3.', 'Watch *JPT* on the dial, the temperature in the jet pipe. It shoots up when the fire catches and then drops. In a normal start it stays below 700 °C.'],
        ['Press nothing, just listen.', 'A few quick clicks are the sparks, the soft thump is the fire. The hollow hum afterwards is the long pipe behind the engine, sounding like an organ pipe.']]),
      ...one(2, [
        ['Press *Start* for engine 2.', 'This one lies right next to engine 1 and breathes through the same opening in the wing.'],
        ['Wait for 4%, then flip *HP cock* up for engine 2.', 'Still the same order: first air, then fuel, then the spark.'],
        ['Press nothing, it speeds up by itself.', 'Two engines side by side never turn at exactly the same speed. That’s why the whistle slowly swells and fades.']]),
      ...one(4, [
        ['Press *Start* for engine 4.', 'The last one, far right.'],
        ['Wait for 4%, then flip *HP cock* up for engine 4.', 'In an alert nobody had time for all this. Then one button started all four at once, and 20 seconds later everything on board was up and running. That’s what *Scramble start* does.'],
        ['Press nothing, it speeds up by itself.', 'In a moment all four are idling. They’re buried in the wing, so from the front you only see two dark slots.']]),
    ],
    then: [
      { do: 'Palouste off', how: ['Flip *Palouste* off.', 'The engines make their own air now. The hose comes off and the cart drives away.'], c: ['apu'], done: s => !s.apu.on },
      { do: 'Levers to the howl', how: ['Push the four levers| at the bottom right| up to *Howl* and leave them there.', 'At about 90% the air in the intakes starts to swing, like in a bottle when you blow across its top. Push further and it stops again. You hear it best in front and beside the wing, never behind.'], main: 1, done: s => s.howl > 0.5 },
      { do: 'Takeoff or Fly-by', how: ['Press *Takeoff* or *Fly-by*| at the bottom left|.', 'Takeoff: you stand beside the runway, and it comes howling toward you. Once it’s past, there’s only the roar. Fly-by: a slow pass over your head, again first the howl, then the roar.'], act: 1 },
      { do: 'Shut down: HP cocks off', how: ['Levers all the way down, then all four *HP cock* switches off. Or simply press *Shut down*.', END[1]], main: 1, c: FOUR, end: 1 },
    ],
    idle: 'All four idle. Push the levers up to the howl.', hear,
    dials: [['N1', 'n1', 110, '%', 101.5], ['N2', 'n2', 110, '%'], ['JPT', 'egt', 780, ' °C']],
    // probe for refuelling, nose, cockpit, then the big wing with the two kinks of the B.2 in its leading edge, jet pipes, tail cone
    body: [[16.2, 0], [16.2, 0.07], [14.5, 0.09], [14.35, 0.30], [13.6, 0.74], [12.3, 1.18], [10.6, 1.48], [8.6, 1.58], [7.3, 1.62], [6.9, 1.95], [-0.3, 8.0], [-4.7, 13.0], [-9.5, 16.3], [-10.5, 16.85], [-11.2, 16.92], [-12.35, 16.92], [-10.7, 5.05], [-11.7, 4.85], [-11.75, 2.0], [-10.9, 1.75], [-12.2, 1.25], [-13.6, 0.98], [-15.2, 0.92], [-15.9, 0.62], [-16.1, 0]],
    pods: [4.15, 2.65, -2.65, -4.15].map(y => ({ x: 1.4, y: -y, w: 1.1, l: 13.0 })), box: [30, -44, 27.5], tail: null,
    pass: [300, 90, 260, 770], // fly-by: km/h, metres, slowest, fastest
    fly: 'A slow display pass: 300 km/h, 90 m above you, engines at 92%. First the howl, then the roar.', speed: 0.86,
    away: { runway: [420, 60], reach: 900, size: 1.95, turn: 0.16 },
  };

  // --- Bristol Siddeley Olympus 202 ---
  // Five low pressure and seven high pressure stages, eight flame tubes, one turbine for each shaft. In front of it the duct from the square mouth
  // in the wing to the round engine, behind it the long plain jet pipe; both are drawn shorter than they are.
  Models.vulcan = () => {
    const { parts, add, shell, row, drum, pipes, low, high } = kit(), thin = (p, d) => p.map(([x, r], k) => [x, r - (k && k < p.length - 1 ? d : 0.012)]);
    // the duct: its cross section changes from a rounded square to a circle, and the mouth is swept back like the wing
    const X = [-6.15, -5.98, -5.70, -5.40, -5.05, -4.70, -4.38], ring = (x, d = 0) => {
      const t = clamp((x - X[0]) / (X[6] - X[0]), 0, 1), n = mix(7, 2, Math.pow(t, 0.55)), h = mix(0.80, 0.955, t), w = mix(1.02, 0.955, t), out = [];
      for (let k = 0; k <= 72; k++) { const a = mix(R0, R1, k / 72), c = Math.cos(a), s = Math.sin(a), C = Math.abs(c) / h, S = Math.abs(s) / w, r = Math.pow(Math.pow(C, n) + Math.pow(S, n), -1 / n) + d, u = Math.sign(c) * Math.pow(C, n - 1) / h, v = Math.sign(s) * Math.pow(S, n - 1) / w, l = Math.hypot(u, v) || 1; out.push({ p: [x + 0.42 * (1 - t) * (r * s / w + 1), r * c, r * s], n: [0, u / l, v / l] }); }
      return out;
    };
    const hoop = (mesh, line, r, id) => { // a rod bent along such a cross section
      line.forEach(({ p, n }, k) => { for (let j = 0; j <= 8; j++) { const c = Math.cos(j / 8 * TAU), s = Math.sin(j / 8 * TAU), q = mesh.n; mesh.vert([p[0] + s * r, p[1] + n[1] * c * r, p[2] + n[2] * c * r], [s, n[1] * c, n[2] * c], id); if (k && j) mesh.i.push(q - 10, q - 9, q - 1, q - 9, q, q - 1); } });
      return mesh;
    };
    const wall = new Mesh(); for (const d of [0, 0.05]) for (let j = 0; j < 6; j++) { const a = ring(X[j], d), b = ring(X[j + 1], d), q = wall.n; a.forEach((p, k) => { wall.vert(p.p, p.n, 0.2 + d * 6); wall.vert(b[k].p, b[k].n, 0.2 + d * 6); if (k) { const m = q + k * 2; wall.i.push(m - 2, m - 1, m, m - 1, m + 1, m); } }); }
    add(wall, { fill: 0.13, weight: 0.8 });
    add(hoop(new Mesh(), ring(X[0], 0.025), 0.055, 0.6), { fill: 0.28, weight: 0.9 });
    const hoops = new Mesh(); for (const x of [-5.72, -5.29, -4.86]) hoop(hoops, ring(x, 0.07), 0.026, 0.4 + x % 1 * 0.3); add(hoops, { fill: 0.2, weight: 0.55 });

    // case of the engine: wide in front, waist at the end of the compressor, straight over the flame tubes
    const caseO = [[-4.32, 0.955], [-4.28, 1.05], [-4.16, 1.05], [-4.12, 0.99], [-2.76, 0.90], [-2.72, 0.975], [-2.60, 0.975], [-2.56, 0.84], [-2.30, 0.785], [-1.30, 0.705], [-1.12, 0.80], [-0.98, 0.835], [0.26, 0.835], [0.30, 0.91], [0.42, 0.91], [0.46, 0.85], [0.90, 0.865], [0.94, 0.94], [1.06, 0.94]];
    shell(caseO, caseO.map(([x], k) => [x, x < -4.1 ? 0.94 : x < -2.55 ? mix(0.94, 0.80, (x + 4.12) / 1.56) : x < -1.2 ? mix(0.80, 0.655, (x + 2.56) / 1.26) : x < 0.44 ? 0.795 : 0.825]), { fill: 0.16 }, 0.50);
    pipes([[-2.02, 0.80, 2.5], [-1.66, 0.77, 3.4], [-0.72, 0.87, 2.3], [-0.30, 0.87, 3.6], [0.10, 0.87, 2.9]]);
    // still cone in front, held by struts
    drum([[-4.62, 0], [-4.56, 0.11], [-4.42, 0.22], [-4.22, 0.31], [-4.12, 0.33]], null, { fill: 0.2 }, 0.2);
    add(new Mesh().blades({ x: -4.22, r0: 0.31, r1: 0.94, n: 9, c0: 0.16, c1: 0.18, t0: 0, t1: 0, camber: 0.01, nu: 2, nv: 3, a0: R0, a1: R1, id: 0.3 }), { weight: 0.6, fill: 0.16 });
    // five low pressure stages
    drum([[-4.06, 0.34], [-2.72, 0.56], [-2.72, 0.2]], low, {}, 0.35);
    for (let k = 0; k < 5; k++) {
      const t = k / 4, x = mix(-3.92, -2.84, t), hub = mix(0.355, 0.545, t), tip = mix(0.925, 0.815, t);
      add(new Mesh().blades({ x, r0: hub, r1: tip, n: 31 + k * 4, c0: mix(0.19, 0.12, t), c1: mix(0.23, 0.13, t), t0: 0.42, t1: 1.03, camber: 0.1, nu: 4, nv: k ? 4 : 8, id: 0.1 + k * 0.09 }), { turn: low, fill: 0.23, weight: mix(0.78, 0.5, t), blur: k ? 0 : 1 });
      if (k < 4) add(new Mesh().blades({ x: x + 0.145, r0: hub + 0.03, r1: tip, n: 36 + k * 4, c0: 0.08, c1: 0.08, t0: -0.35, t1: -0.3, a0: R0, a1: R1, nu: 1, nv: 2, id: 0.45 }), { weight: 0.32, fill: 0.12 });
    }
    // seven high pressure stages on their own shaft
    drum([[-2.36, 0.2], [-2.36, 0.52], [-1.22, 0.575], [-1.22, 0.2]], high, {}, 0.55);
    for (let k = 0; k < 7; k++) { const t = k / 6; row(mix(-2.27, -1.30, t), mix(0.525, 0.57, t), mix(0.755, 0.645, t), 38 + k * 4, 0.10, high); }
    drum([[-4.1, 0.085], [0.88, 0.085]], low, { fill: 0.24 }, 0.6); drum([[-1.22, 0.165], [0.5, 0.165]], high, { fill: 0.18 }, 0.4);

    // eight flame tubes in a ring, open to the outside so that their fire shows, joined by the short pipes the fire jumps through
    const can = new Mesh(), glow = new Mesh(), bridge = new Mesh(), C = 0.575, prof = [[-1.06, 0.045], [-0.99, 0.105], [-0.82, 0.155], [-0.20, 0.168], [0.08, 0.142], [0.26, 0.118]];
    for (let k = 0; k < 8; k++) {
      const a = 0.91 + k / 8 * TAU, at = M4.mul(M4.rotX(a), M4.move(0, C, 0)); let n = can.n; can.lathe(prof, 0.95, TAU - 0.95, 28, 0.1 + k % 3 * 0.25, 0.9).place(at, n);
      n = glow.n; glow.lathe([[-0.90, 0], [-0.82, 0.065], [-0.52, 0.105], [-0.20, 0.088], [0.12, 0.045], [0.26, 0]], 0, TAU, 18, 0.8).place(at, n);
      const p = []; for (let j = 0; j <= 4; j++) { const b = a + 0.30 + j * 0.046; p.push([-0.70, C * Math.cos(b), C * Math.sin(b)]); } bridge.tube(p, 0.034, 0.6, 8);
    }
    add(can, { heat: 0.9, fill: 0.2, weight: 0.85 }); add(glow, { heat: 2.6, fill: 0.1, weight: 0.5 }); add(bridge, { heat: 1.2, fill: 0.22, weight: 0.7 });
    // one turbine for each shaft, tail cone with its struts
    drum([[0.32, 0.2], [0.32, 0.50], [0.52, 0.50], [0.52, 0.2]], high, { heat: 0.35, fill: 0.14 }, 0.45); row(0.42, 0.50, 0.775, 64, 0.14, high, { heat: 1.1 });
    drum([[0.64, 0.2], [0.64, 0.49], [0.86, 0.49], [0.86, 0.2]], low, { heat: 0.2 }, 0.5); row(0.75, 0.49, 0.81, 60, 0.16, low, { heat: 0.7 });
    add(new Mesh().lathe([[0.92, 0.47], [1.12, 0.45], [1.50, 0.31], [1.80, 0.10], [1.86, 0]], 0, TAU, 48, 0.55), { heat: 0.12, fill: 0.17 });
    add(new Mesh().blades({ x: 1.10, r0: 0.44, r1: 0.82, n: 7, c0: 0.22, c1: 0.18, t0: 0, t1: 0, camber: 0, nu: 2, nv: 2, id: 0.3 }), { fill: 0.18, weight: 0.6, heat: 0.12 });

    // the long jet pipe, nothing in it: no afterburner, a plain narrow end.
    const pipeO = [[1.08, 0.855], [1.40, 0.82], [2.00, 0.80], [4.20, 0.80], [4.75, 0.74], [5.20, 0.665]]; shell(pipeO, thin(pipeO, 0.03), { fill: 0.13, heat: 0.05 }, 0.2);
    const bands = new Mesh(); for (const x of [1.95, 2.75, 3.55, 4.30]) bands.lathe([[x, 0.80], [x + 0.02, 0.855], [x + 0.10, 0.855], [x + 0.12, 0.795]], R0, R1, 80, 0.3 + x % 1 * 0.4); add(bands, { fill: 0.22, weight: 0.7 });

    // under the waist the gearbox with the starter: a turbine as wide as a dinner plate, and in front of it the small burner that only the rapid start lights
    const side = { turn: () => M4.rotX(-0.62) }, box = [[-0.80, 0.30], [-0.94, 0.32], [-1.10, 0.23], [-1.14, 0], [-1.10, -0.23], [-0.94, -0.32], [-0.80, -0.30]];
    add(new Mesh().extrude(box, -2.02, -1.46, 0.3), Object.assign({ fill: 0.2, weight: 0.9 }, side));
    add(new Mesh().lathe([[-2.56, 0], [-2.55, 0.12], [-2.50, 0.185], [-2.30, 0.195], [-2.24, 0.14], [-2.02, 0.14]], 0, TAU, 30, 0.6).place(M4.move(0, -0.99, 0)), Object.assign({ fill: 0.26, weight: 0.95 }, side));
    add(new Mesh().lathe([[-3.26, 0], [-3.24, 0.07], [-3.16, 0.105], [-2.80, 0.105], [-2.70, 0.075], [-2.56, 0.07]], 0, TAU, 26, 0.35).place(M4.move(0, -1.05, 0)), Object.assign({ fill: 0.24, weight: 0.95, warm: () => seen.fire * 1.7 }, side));
    add(new Mesh().tube([[-3.24, -1.05, 0], [-3.40, -1.06, 0.01], [-3.52, -1.12, 0.03], [-3.64, -1.23, 0.05], [-3.74, -1.35, 0.07]], 0.05, 0.9, 12), Object.assign({ fill: 0.23, weight: 0.8 }, side));

    const path = (a, b) => [-7.3, -6.0, -5.3, -4.4, -3.7, -2.7, -2.0, -1.2, -0.55, 0.3, 0.9, 1.8, 3.4, 5.1, 7.6].map((x, k) => [x, a[k], b[k], [0, 0, 0, 0, 0, 0, 0.03, 0.10, 1, 0.92, 0.65, 0.5, 0.45, 0.4, 0.18][k]]);
    const inner = [0.10, 0.12, 0.14, 0.30, 0.39, 0.57, 0.55, 0.585, 0.46, 0.51, 0.50, 0.08, 0.05, 0.04, 0.05], half = [0.62, 0.56, 0.60, 0.68, 0.70, 0.69, 0.63, 0.61, 0.575, 0.64, 0.66, 0.50, 0.46, 0.38, 0.46], outer = [1.05, 0.78, 0.86, 0.91, 0.88, 0.80, 0.71, 0.635, 0.69, 0.765, 0.79, 0.76, 0.75, 0.63, 0.80];
    return { parts, spin: [691, 838, 4.8, 4.2], cam: { c: [-0.78, -0.06, 0], D: 14, yaw: -0.50, pit: 0.24, w: 12.9, h: 3.7 }, air: [{ share: 0.5, p: path(half, outer) }, { share: 0.5, p: path(inner, half) }] };
  };
})();
