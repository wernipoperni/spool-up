// Saab 37 Viggen: the page entry and the cutaway of its Volvo RM8B inside the rear fuselage with the three reverser flaps.
(() => {
  'use strict';
  const { pc, spin, FLY, END, fuels, rush, jetHear } = PlaneKit;

  // One switch runs the whole start, so the little turbine on board gets a line of its own between "Start" and "Fuel".
  const [go, light, idle] = spin([1], 15, 60, 'Engine', 'It wakes up the little turbine on board, and that one turns the big engine.', [
    ['Drück *Start*.', 'Das Besondere am Viggen: Er hat eine kleine Turbine zum Anlassen im Bauch und braucht keinen Wagen daneben. So kann er mitten im Wald von einer Landstraße starten. Ein Elektromotor dreht erst die kleine an, die kleine dreht dann die große, wie beim Domino mit immer größeren Steinen.'],
    ['Warte auf 15 %, dann *Fuel* nach oben.', 'Das Prozent (N2) zeigt, wie schnell sich der Kern dreht. Jetzt weht genug Luft durch, und das Kerosin darf hinein. Drückst du zu früh, ist zu viel Sprit für zu wenig Luft da, und es faucht hinten eine Flamme heraus.'],
    ['Nichts drücken, es läuft allein hoch.', 'Das schnelle Wummern am Anfang ist das Feuer. Es springt in neun Brennkammern von einer zur nächsten, wie eine Kerze, die die andere ansteckt. Bei 42 % geht die kleine Turbine von selbst aus. Bei 60 % ist Leerlauf, auf Englisch Idle.']], 40);
  idle.oops = ['Drück *Start* noch mal.', 'Die kleine Turbine hat zu früh losgelassen. Das Feuer ist noch zu schwach, um das schwere Triebwerk allein zu drehen, und braucht noch einen Schubs.'];
  const turbine = {
    do: 'Start turbine runs up', de: ['Nichts drücken, nur zuhören.', 'Erst brummt nur der Elektromotor. Dann macht es leise plopp, die kleine Turbine brennt, und ihr Pfeifen klettert nach oben. Gleich ruckt es: Eine Kupplung packt zu, wie beim Auto, wenn du losfährst. Ab da zieht sie das große Triebwerk mit.'],
    ready: () => false, now: s => pc(s.gts), bar: s => s.gts / 95, busy: s => s.gts < 17 ? 'An electric motor turns the start turbine.' : `The start turbine burns and runs up, ${pc(s.gts)}.`, done: s => s.engines[0].n2 > 1 || s.engines[0].lit,
  };

  Planes.viggen = {
    name: 'Saab 37 Viggen', engine: '1 x Volvo RM8B with afterburner', fact: 'Three flaps behind the nozzle can throw the jet forward. It stops on a short piece of road and can even roll backwards.',
    count: 1, sides: [''], pick: 0, auto: 'Start the engine', view: 'beside', warmSet: { apu: 1, cock: 1, fuel1: 1 }, quit: ['cock', 'apu'], noPower: 'The start switch is dead. Turn on the main power first.',
    views: [['beside', 'Beside the wing', [-5.4, -8.6]], ['front', 'In front', [10.6, -2.4]], ['behind', 'Behind', [-15.6, -6.2]], ['cockpit', 'Cockpit', [4.4, 0]]],
    groups: [
      { title: 'Aircraft', items: [{ c: 'apu', kind: 'toggle', label: 'Main power', tip: 'The battery. Without it the start switch does nothing.' }, { c: 'cock', kind: 'toggle', label: 'Fuel cock', tip: 'The main tap between tank and engine. Shut it while the engine runs: the pipes last for three more seconds.' }] },
      { title: 'Engine', items: [{ c: 'starter1', kind: 'push', label: 'Start', hold: 1, tip: 'Runs the start turbine on board. It switches itself off when the engine can do without it.' }, { c: 'fuel1', kind: 'guard', label: 'Fuel', tip: 'In the real cockpit you move the throttle from stop to idle.' }] },
    ],
    levers: [{ c: 'throttle1', label: 'Throttle', main: 1 }], gate: 0.72, burner: 'afterburner', marks: [[0, 'Idle'], [0.72, 'Dry'], [0.87, 'Stage 2'], [1, 'Stage 3']],
    side: [{ c: 'reverse', kind: 'toggle', label: 'Reverse', tip: 'Select it at idle, then push the lever. In the air it only arms: the flaps wait until the wheels touch the ground.' }, { c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      { do: 'Main power on', de: ['Leg den Schalter *Main power* um.', 'Das ist die Batterie. Es klackt, Lüfter und Kreisel im Cockpit laufen an. Ohne Strom ist der Startknopf tot, wie die Klingel an der Haustür bei Stromausfall.'], c: ['apu'], ready: (s, u) => !u.apu, busy: 'The battery is on, fans and gyros run up.', done: s => s.apu.ready || s.engines[0].running, ask: 'Switch on the main power. The start switch needs it.' },
      { do: 'Fuel cock on', de: ['Leg *Fuel cock* um.', 'Der Haupthahn zwischen Tank und Triebwerk, wie der Wasserhahn für das ganze Haus. Eine Pumpe summt leise los und drückt das Kerosin in die Leitung. Auch die kleine Turbine trinkt davon.'], c: ['cock'], done: (s, u) => u.cock || s.engines[0].running, ask: 'Open the fuel cock. A pump starts to hum.' },
      go, turbine, light, idle,
    ],
    then: [
      { do: 'Lever past the orange line', de: ['Schieb den Hebel *Throttle*| rechts unten| nach oben, über die orange Linie hinaus.', 'Bis zur Linie ist normales Vollgas. Darüber zündet der Nachbrenner, drei Stufen nacheinander. Jede gibt dir einen Tritt, wie beim Schalten im Rennauto. Bleib mal bei *Stage 2* stehen und schieb dann ganz hoch.'], main: 1, done: s => s.engines[0].ab > 0.1 },
      { do: 'Take-off or Fly-by', de: FLY, act: 1 },
      { do: 'Reverse, then lever up', de: ['Hebel ganz nach unten, dann *Reverse* an. Warte auf den Schlag und schieb den Hebel wieder hoch.', 'So bremst er nach der Landung. Drei Klappen schnappen hinter der Düse zu, und der Strahl schießt durch Schlitze im Rumpf nach vorne. Wie wenn du den Daumen auf den Gartenschlauch hältst. Der Pilot wählt das schon in der Luft, zuschnappen dürfen sie erst, wenn das Bugrad den Boden berührt.'], main: 1, c: ['reverse'], done: s => s.engines[0].reverser > 0.9 && s.engines[0].n1 > 50 },
      { do: 'Shut down: lever back, fuel off', de: ['Hebel ganz nach unten, dann *Fuel* aus. Oder einfach *Shut down* drücken.', END[1]], main: 1, c: fuels(1), end: 1 }],
    idle: 'The engine idles. Push the lever past the gate for afterburner.',
    hear: s => {
      const e = s.engines[0], shut = e.reverser > 0.5;
      if (s.reverse && s.motion === 'air') return 'Reverse is armed. The flaps wait until the wheels are on the ground.';
      if (shut && e.n1 > 45) return 'The jet hits three closed flaps and leaves forward through slots around the fuselage. That is why it is so rough.';
      if (e.reverser > 0.02 && !shut) return 'Compressed air moves the three flaps. The knocks are the flaps hitting their stops.';
      if (e.starter && !e.lit && e.hot < 0.3) return s.gts < 17 ? 'The dull whirr is an electric motor. It turns the start turbine until that one burns.' : e.n2 < 1 ? 'The start turbine under the fuselage, a small jet engine of its own.' : 'The clutch is in: the start turbine drags the heavy core along, and its whine sags a little.';
      if (e.lit && e.n2 < 32 && e.hot < 0.3) return 'The quick beats are nine flame cans catching fire one after the other.';
      if (!e.lit && !e.starter && e.n2 > 2) return 'The fire is out. What is left is the breath of the blades, sinking slowly.';
      if (e.ab > 0.1 && s.zone < 3) return `Afterburner, stage ${s.zone} of 3. Every stage lights another ring of fuel, with a shove of its own.`;
      return jetHear(s, { buzz: 72, apu: s.cock ? 'The hum is the fuel pump. Everything waits for the start switch.' : 'Fans and gyros run on the battery. Nothing burns yet.', starter: 'The start turbine turns the core.', tip: n => rush(n / 100 * 8600 / 60 * Math.PI * 1.03, n / 100) });
    },
    dials: [['N1', 'n1', 110, ' %', 102], ['N2', 'n2', 110, ' %'], ['EGT', 'egt', 900, ' °C']],
    // probe, nose, cockpit, air intake, the small wing in front, the big one with its kink, tail, nozzle
    body: [[8.9, 0], [8.0, 0.06], [7.9, 0.14], [6.9, 0.42], [5.4, 0.64], [3.9, 0.74], [3.7, 0.80], [3.55, 1.22], [2.5, 1.30], [-0.15, 2.66], [-0.50, 2.74], [-0.95, 2.72], [-0.95, 1.55], [-1.75, 2.45], [-2.35, 2.95], [-5.35, 5.10], [-5.75, 5.30], [-6.35, 5.28], [-6.25, 1.05], [-7.1, 0.92], [-7.55, 0.80], [-7.55, 0]],
    pods: [{ x: -0.7, y: 0, w: 1.25, l: 6.3 }], box: [12.6, -18.4, 11.4], tail: null,
    pass: [1000, 40, 300, 1100], // fly-by: km/h, metres, slowest, fastest
    fly: 'Low over the trees, all three stages lit: 1,000 km/h, 40 m above you. First you see it, then you hear it.', speed: 1,
    away: { runway: [330, 45], reach: 1350, size: 3.6, turn: 0.24 },
  };

  // The big single engine as it lies in the tail: fans, nine separate flame cans, the long afterburner with three rings,
  // and behind the nozzle the end of the fuselage with its slots and the three flaps. The slots sit at x = 0,
  // because the drawing lets reversed air leave there.
  Models.viggen = () => {
    const { kit, CUT0, CUT1, R0, R1 } = ModelKit, { TAU, mix, clamp, M4, Mesh } = Geo, { parts, add, shell, row, drum, pipes, low, high } = kit();
    const outO = [[-7.62, 0.63], [-7.58, 0.69], [-7.46, 0.69], [-7.42, 0.64], [-6.02, 0.66], [-5.98, 0.73], [-5.86, 0.73], [-5.82, 0.67], [-4.3, 0.70], [-3.62, 0.73], [-3.58, 0.80], [-3.46, 0.80], [-3.42, 0.76], [-1.42, 0.78], [-1.38, 0.85], [-1.26, 0.85]];
    shell(outO, outO.map(([x], k) => [x, x < -6 ? 0.605 : x < -3.6 ? 0.64 : 0.725]), { fill: 0.17 }, 0.30);
    // inlet struts and nose cone, three fans, three stages of the low pressure compressor on the same shaft
    add(new Mesh().blades({ x: -7.44, r0: 0.17, r1: 0.60, n: 19, c0: 0.15, c1: 0.17, t0: 0.02, t1: 0.05, camber: 0.02, nu: 3, nv: 4, a0: R0, a1: R1, id: 0.2 }), { weight: 0.6, fill: 0.14 });
    drum([[-7.80, 0], [-7.72, 0.08], [-7.58, 0.145], [-7.36, 0.18]], null, { fill: 0.2 }, 0.2);
    drum([[-7.34, 0.18], [-6.9, 0.24], [-6.22, 0.29], [-6.22, 0.12]], low, {}, 0.4);
    [[-7.14, 0.21, 30, 0.27, 0.42], [-6.74, 0.26, 36, 0.22, 0.48], [-6.38, 0.285, 42, 0.19, 0.52]].forEach(([x, r, n, c, t], k) => add(new Mesh().blades({ x, r0: r, r1: 0.595, n, c0: c * 0.85, c1: c, t0: t, t1: 1.05, camber: 0.1, nu: 4, nv: 7, id: 0.1 + k * 0.2 }), { turn: low, fill: 0.24 - k * 0.01, weight: 0.75, blur: k ? 0 : 1 }));
    [[-6.94, 0.24, 40], [-6.55, 0.275, 46], [-6.17, 0.29, 52]].forEach(([x, r, n], k) => add(new Mesh().blades({ x, r0: r, r1: 0.60, n, c0: 0.11, c1: 0.11, t0: -0.35, t1: -0.25, a0: R0, a1: R1, nv: 3, nu: 3, id: 0.2 + k * 0.1 }), { weight: 0.45, fill: 0.13 }));
    const caseO = [[-6.06, 0.455], [-5.9, 0.47], [-5.2, 0.45], [-4.55, 0.415], [-4.42, 0.50], [-3.5, 0.52], [-3.1, 0.50], [-2.62, 0.55], [-2.42, 0.54]];
    shell(caseO, caseO.map(([x, r], k) => [x, r - (k ? 0.032 : 0.008)]), { fill: 0.15 }, 0.50); pipes([[-5.66, 0.50, 2.6], [-5.02, 0.48, 3.3], [-4.36, 0.545, 2.3], [-3.0, 0.54, 3.5]]);
    drum([[-5.98, 0.12], [-5.98, 0.29], [-5.46, 0.31], [-5.46, 0.12]], low, {}, 0.45); [-5.9, -5.72, -5.54].forEach((x, k) => row(x, 0.29 + k * 0.007, 0.43 - k * 0.006, 38 + k * 4, 0.095, low));
    drum([[-5.34, 0.12], [-5.34, 0.28], [-4.52, 0.33], [-4.52, 0.12]], high, {}, 0.35); for (let k = 0; k < 7; k++) { const t = k / 6; row(mix(-5.27, -4.58, t), mix(0.28, 0.33, t), mix(0.41, 0.375, t), 34 + k * 4, 0.075, high); }
    drum([[-7.3, 0.055], [-2.4, 0.055]], low, { fill: 0.24 }, 0.6);
    // nine flame cans in a ring, each open to the outside so that its fire shows, joined by the tubes the fire jumps through
    const can = new Mesh(), glow = new Mesh(), bridge = new Mesh(), C = 0.375, prof = [[-4.40, 0.035], [-4.34, 0.075], [-4.22, 0.103], [-3.70, 0.108], [-3.50, 0.092], [-3.40, 0.082]];
    for (let k = 0; k < 9; k++) {
      const a = 0.91 + k / 9 * TAU, at = M4.mul(M4.rotX(a), M4.move(0, C, 0)); let n = can.n; can.lathe(prof, 0.95, TAU - 0.95, 26, 0.1 + k % 3 * 0.25, 0.9).place(at, n);
      n = glow.n; glow.lathe([[-4.27, 0], [-4.20, 0.045], [-4.0, 0.066], [-3.72, 0.056], [-3.45, 0.03], [-3.38, 0]], 0, TAU, 16, 0.8).place(at, n);
      const p = []; for (let j = 0; j <= 4; j++) { const b = a + 0.285 + j * 0.032; p.push([-4.12, C * Math.cos(b), C * Math.sin(b)]); } bridge.tube(p, 0.024, 0.6, 7);
    }
    add(can, { heat: 0.9, fill: 0.2, weight: 0.85 }); add(glow, { heat: 2.6, fill: 0.1, weight: 0.5 }); add(bridge, { heat: 1.2, fill: 0.22, weight: 0.7 });
    // one high and three low pressure turbines, tail cone, chutes that fold cold and hot air into each other
    drum([[-3.34, 0.12], [-3.34, 0.31], [-3.16, 0.31], [-3.16, 0.12]], high, { heat: 0.35, fill: 0.14 }, 0.45); row(-3.25, 0.31, 0.45, 40, 0.11, high, { heat: 1.1 });
    drum([[-3.08, 0.12], [-3.08, 0.30], [-2.46, 0.285], [-2.46, 0.12]], low, { heat: 0.12 }, 0.5); [-3.0, -2.78, -2.56].forEach((x, k) => row(x, 0.30 - k * 0.006, 0.46 + k * 0.022, 44, 0.10, low, { heat: 0.65 - k * 0.12 }));
    add(new Mesh().lathe([[-2.40, 0.29], [-2.2, 0.27], [-1.98, 0.17], [-1.80, 0.04], [-1.77, 0]], 0, TAU, 48, 0.55), { heat: 0.12, fill: 0.17 });
    add(new Mesh().blades({ x: -2.26, r0: 0.40, r1: 0.63, n: 18, c0: 0.30, c1: 0.18, t0: 0, t1: 0, camber: 0, nu: 2, nv: 2, id: 0.3 }), { weight: 0.6, fill: 0.16, heat: 0.12 });
    // afterburner: three rings, one for every stage, and the ribbed liner that keeps the pipe cool
    const X = -1.62, from = (a, b) => v => clamp((v.ab - a) / (b - a), 0, 1) * 2.0 + v.heat * 0.08; [[0.17, 0, 0.16], [0.37, 0.31, 0.60], [0.57, 0.64, 0.98]].forEach(([r, a, b]) => add(new Mesh().lathe([[X, r - 0.045], [X - 0.09, r], [X, r + 0.045]], 0, TAU, 72, 0.6), { fill: 0.3, weight: 0.85, warm: from(a, b) }));
    const bars = new Mesh(); for (let k = 0; k < 18; k++) { const a = k / 18 * TAU, c = Math.cos(a), s = Math.sin(a); bars.tube([[X - 0.16, 0.12 * c, 0.12 * s], [X - 0.16, 0.71 * c, 0.71 * s]], 0.012, 0.2 + k % 3 * 0.2, 5); } add(bars, { fill: 0.3, weight: 0.4, warm: v => v.ab * 0.8 });
    const seams = new Mesh(); for (let k = 0; k < 9; k++) { const x = -3.2 + k * 0.215; seams.lathe([[x, 0.715], [x + 0.02, 0.70], [x + 0.04, 0.715]], R0, R1, 72, 0.1 + k % 2 * 0.4); } add(seams, { fill: 0.12, weight: 0.35, warm: v => v.ab * 0.28 });
    // nozzle leaves, opened by the afterburner
    const petal = new Mesh(), n = 20, P = [[-1.28, 0.82], [-0.96, 0.75], [-0.62, 0.62], [-0.26, 0.66]]; for (let k = 0; k < n; k++) petal.lathe(P, k / n * TAU, (k + 0.93) / n * TAU, 5, 0.1 + k % 5 * 0.17).lathe(P.map(([x, r], i) => [x, r - (i < 3 ? 0.045 : 0.012)]), k / n * TAU, (k + 0.93) / n * TAU, 5, 0.15 + k % 5 * 0.17, 0.6); add(petal, { fill: 0.18, flare: [-1.26, -0.26], warm: v => v.ab * 0.28 });
    // the end of the fuselage around it, in two rings with the slots between them
    const skin = (a, b) => shell(a, b, { fill: 0.13, weight: 0.8 }, 0.12); skin([[-1.95, 1.17], [-1.2, 1.18], [-0.34, 1.16]], [[-1.95, 1.13], [-1.2, 1.12], [-0.34, 1.02]]); skin([[0.06, 1.14], [0.8, 1.09], [1.42, 1.00], [1.5, 0.97]], [[0.06, 1.03], [0.8, 1.01], [1.42, 0.96], [1.5, 0.965]]);
    const ribs = new Mesh(); for (const q of [CUT0 - 0.10, CUT1 + 0.10, CUT1 + 0.10 + (R1 - R0 - 0.2) / 2 + 0.05]) ribs.extrude([[1.03, -0.05], [1.15, -0.05], [1.15, 0.05], [1.03, 0.05]], -0.36, 0.08, 0.4).place(M4.rotX(q), ribs.n - 24); add(ribs, { fill: 0.24, weight: 0.9 });
    // Three flaps lie against the wall and swing in until their tips meet; they show the jet its new way at the same time.
    const L = 1.06, H = 0.98, SHUT = 1.16, half = t => { // half the width of a flap, so that its edges lie on those of its neighbours once it is shut
      let a = 0, b = 1.03; for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (H * Math.sin(m) < Math.tan(TAU / 6) * (H - L * t * Math.sin(SHUT) + H * (Math.cos(m) - 1) * Math.cos(SHUT))) a = m; else b = m; } return a; };
    const leaf = () => {
      const m = new Mesh(), U = 14, V = 10;
      for (const d of [0, 0.045]) { const b = m.n; for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const t = j / V, a = (i / U * 2 - 1) * half(t), r = H - d; m.vert([0.16 + L * t, r * Math.cos(a), r * Math.sin(a)], [0, d ? -Math.cos(a) : Math.cos(a), d ? -Math.sin(a) : Math.sin(a)], 0.35 + (d ? 0.2 : 0)); }
        for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const q = b + j * (U + 1) + i; m.i.push(q, q + 1, q + U + 1, q + 1, q + U + 2, q + U + 1); } }
      return m; };
    const air = [
      { share: 0.46, p: [[-8.9, 0.50, 0.80, 0], [-7.6, 0.40, 0.59, 0], [-6.1, 0.48, 0.59, 0], [-4.5, 0.55, 0.62, 0], [-3.1, 0.56, 0.63, 0.05], [-1.6, 0.46, 0.68, 0.2], [-0.4, 0.32, 0.56, 0.3], [1.0, 0.36, 0.66, 0.22], [3.6, 0.42, 0.80, 0.12]] },
      { share: 0.54, p: [[-8.9, 0.20, 0.60, 0], [-7.6, 0.17, 0.44, 0], [-6.1, 0.30, 0.42, 0], [-4.6, 0.335, 0.37, 0.1], [-4.0, 0.33, 0.43, 1], [-3.3, 0.32, 0.44, 0.95], [-2.4, 0.30, 0.50, 0.6], [-1.5, 0.10, 0.52, 0.45], [-0.4, 0.04, 0.50, 0.4], [1.0, 0.05, 0.54, 0.32], [3.6, 0.05, 0.62, 0.22]] }];
    const TURNED = [[[0.12, 0.35, 0.85], [-0.12, 1.22, 1.36], [-1.9, 2.1, 2.9]], [[0.30, 0.10, 0.80], [-0.10, 1.18, 1.34], [-1.7, 1.9, 2.7]]], ways = air.map((g, i) => g.p.slice(-3).map((p, k) => [p, p.slice(), TURNED[i][k]]));
    const follow = rev => { for (const w of ways) for (const [p, open, shut] of w) for (let q = 0; q < 3; q++) p[q] = mix(open[q], shut[q], rev); };
    [0, 1, 2].forEach(k => add(leaf(), { fill: 0.24, weight: 0.95, warm: v => v.rev * v.heat * 0.25, turn: v => { if (!k) follow(v.rev); return M4.mul(M4.rotX(0.91 + k * TAU / 3), M4.mul(M4.move(0.16, H, 0), M4.mul(M4.rotZ(-SHUT * v.rev), M4.move(-0.16, -H, 0)))); } }));
    // the start turbine hangs low on the side of the case: a small jet engine of its own with a gearbox behind it
    const side = { turn: () => M4.rotX(-0.62) };
    const box = [[-0.66, 0.27], [-0.78, 0.29], [-0.92, 0.21], [-0.96, 0], [-0.92, -0.21], [-0.78, -0.29], [-0.66, -0.27]]; add(new Mesh().extrude(box, -4.95, -4.42, 0.3), Object.assign({ fill: 0.2, weight: 0.9 }, side));
    add(new Mesh().lathe([[-5.95, 0.10], [-5.93, 0.14], [-5.7, 0.15], [-5.55, 0.115], [-5.42, 0.115], [-5.38, 0.155], [-5.12, 0.155], [-5.06, 0.09], [-4.94, 0.09]], 0, TAU, 28, 0.6).place(M4.move(0, -0.84, 0)), Object.assign({ fill: 0.25, weight: 0.9 }, side));
    add(new Mesh().blades({ x: -5.95, r0: 0.03, r1: 0.10, n: 11, c0: 0.07, c1: 0.06, t0: 0.5, t1: 0.9, nu: 3, nv: 2, id: 0.2 }).place(M4.move(0, -0.84, 0)), Object.assign({ fill: 0.3, weight: 0.6 }, side));
    add(new Mesh().tube([[-5.26, -0.96, 0.02], [-5.24, -1.07, 0.05], [-5.12, -1.13, 0.07], [-4.9, -1.14, 0.07]], 0.062, 0.9, 12).lathe([[-4.42, 0.10], [-4.16, 0.10], [-4.12, 0.06], [-4.12, 0]], 0, TAU, 22, 0.7).place(M4.move(0, -0.83, 0), 52), Object.assign({ fill: 0.23, weight: 0.8 }, side));
    return { parts, air, spin: [860, 1225, 4.9, 4.4], cam: { c: [-3.0, -0.06, 0], D: 13.4, yaw: -0.52, pit: 0.24, w: 11.6, h: 3.6 }, plume: { x: -0.28, r: 0.62, len: 7.2 } };
  };
})();
