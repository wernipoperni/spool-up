// Lockheed SR-71 Blackbird: switches, start with the Buick carts, outline from above, and the J58 as a cutaway model.
(() => {
  'use strict';
  const { some, up, weak, FLY, END, fuels, jetHear } = PlaneKit, { kit, R0, R1 } = ModelKit, { PI, TAU, mix, M4, Mesh } = Geo;
  const round = v => (Math.round(v / 50) * 50).toLocaleString('en-US'), rpm = v => round(v) + ' rpm', LIGHT = 1000, OUT = 3200, IDLE = 3950, SHOTS = 16;
  const seen = { spike: 0, pull: false }; // what the drawing shows besides the engine itself; hear() is told about it 30 times a second

  // one engine: probe in, 1,000 rpm, fuel and TEB, "Buicks out" at 3,200, idle at 3,950
  const light = (k, de) => {
    const e = s => s.engines[k - 1], who = 'Engine ' + k, slow = s => weak(s, [k], OUT / 74 - 1).length > 0;
    return [
      { do: `${who}: Engage`, de: de[0], c: ['starter' + k], ready: s => e(s).starter || e(s).lit || e(s).turns < OUT * 0.95, busy: s => `${who}: still too fast for the cart, ${rpm(e(s).turns)}.`, done: s => e(s).starter || e(s).lit, ask: `${who}: engage the Buicks. Their shaft goes up into the engine from below.` },
      { do: `${who}: Fuel at ${rpm(LIGHT)}`, de: de[1], c: ['fuel' + k], ready: s => e(s).turns >= LIGHT || e(s).lit, now: s => rpm(e(s).turns), bar: s => e(s).turns / LIGHT, busy: s => `${who}: the Buicks pull. Fuel goes in at ${rpm(LIGHT)}, now ${round(e(s).turns)}.`, done: s => e(s).fuel, ask: `${who}: fuel on.` },
      ...(de[3] ? [{ do: `${who}: green flash`, de: de[3], ready: () => false, now: s => e(s).teb + ' of ' + SHOTS, busy: s => e(s).lit ? `${who}: lit. One shot of TEB is gone, ${e(s).teb} are left.` : `${who}: a shot of TEB goes in.`, done: s => e(s).running || (e(s).lit && (e(s).turns > 1900 || !e(s).starter)) }] : []),
      { do: `${who}: wait for idle`, de: de[2], oops: [`Drück *Engage* bei ${who} noch mal.`, 'Der Wagen hat zu früh losgelassen. Das Feuer ist noch zu schwach, um das schwere Triebwerk allein zu drehen, und braucht noch mal Hilfe.'], ready: slow, want: s => slow(s) ? ['starter' + k] : [], ask: `${who}: the cart let go too early. Engage it again.`, done: up([k]), now: s => rpm(e(s).turns), bar: s => e(s).turns / IDLE, busy: s => !e(s).lit ? `${who}: fuel is in, waiting for the flame.` : e(s).starter ? `${who}: burning. The Buicks help until ${rpm(OUT)}, now ${round(e(s).turns)}.` : `${who}: "Buicks out." It runs up by itself, ${round(e(s).turns)} of ${rpm(IDLE)}.` },
    ];
  };

  Planes.sr71 = {
    name: 'Lockheed SR-71 Blackbird', engine: '2 x Pratt & Whitney J58 with afterburner', fact: 'No spark plug can light its fuel. Each engine carries 16 shots of a chemical that burns green as soon as it meets air.',
    count: 2, sides: ['left', 'right'], pick: 1, auto: 'Start both engines', view: 'beside', warmSet: { apu: 1, fuel1: 1, fuel2: 1 }, noPower: 'The Blackbird has no starter of its own. Switch on the start carts first.',
    views: [['beside', 'Beside engine 2', [-7, 20]], ['front', 'In front', [27, -4]], ['behind', 'Behind', [-31, -14]], ['cockpit', 'Cockpit', [14, 0]]],
    groups: [
      { title: 'Ground crew', items: [{ c: 'apu', kind: 'toggle', label: 'Start carts', tip: 'One cart under each engine, two Buick V8 car engines in each.' }] },
      { title: 'Engine 1, left', items: [{ c: 'starter1', kind: 'push', label: 'Engage', hold: 1, tip: 'The pilot calls: Engage Buicks.' }, { c: 'fuel1', kind: 'guard', label: 'Fuel' }] },
      { title: 'Engine 2, right', items: [{ c: 'starter2', kind: 'push', label: 'Engage', hold: 1, tip: 'The pilot calls: Engage Buicks.' }, { c: 'fuel2', kind: 'guard', label: 'Fuel' }] },
    ],
    levers: [{ c: 'throttle1', label: '1', main: 1 }, { c: 'throttle2', label: '2', main: 1 }, { c: 'spike', label: 'Spikes', down: 1, marks: [[0, 'Front'], [1, 'Back']] }], gate: 0.72, marks: [[0, 'Idle'], [0.72, 'Military'], [1, 'Max']],
    side: [{ c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      { do: 'Start carts on', de: ['Leg den Schalter *Start carts* um.', 'Die Blackbird kann sich nicht selbst starten. Unter jedem Triebwerk steht ein Wagen mit zwei großen Automotoren der amerikanischen Marke Buick. Jeder hat acht Zylinder, das nennt man V8, und jeder Zylinder hat ein eigenes Rohr ins Freie, ganz ohne Schalldämpfer.'], c: ['apu'], done: (s, u) => u.apu || up([1, 2])(s), ask: 'Switch on the start carts. Four car engines have to wake up first.' },
      { do: 'Carts: let the V8s warm up', de: ['Nichts drücken, nur zuhören.', 'Kalte Motoren husten und laufen unrund. Gleich müssen sie richtig schuften, also dürfen sie erst kurz wach werden, wie du morgens vor dem Sportunterricht.'], ready: () => false, now: s => rpm(s.apu.rpm), bar: s => s.apu.n / 100, busy: 'The Buicks cough, catch and settle.', done: s => s.apu.ready || up([1, 2])(s) },
      ...light(2, [
        ['Drück *Engage* bei Engine 2.', 'Vom Wagen fährt eine Stange von unten ins Triebwerk und dreht es an. Beide V8 geben jetzt Vollgas und ziehen, wie zwei Leute, die zusammen ein liegen gebliebenes Auto anschieben. Je schneller sich das Triebwerk dreht, desto höher heulen sie.'],
        ['Warte auf 1.000 Umdrehungen, dann *Fuel* bei Engine 2 nach oben.', 'Fuel ist der Treibstoff. Der hier ist so träge, dass ein Streichholz darin ausgeht. Das muss so sein, weil der Flieger bei dreifacher Schallgeschwindigkeit außen heißer wird als ein Backofen.'],
        ['Nichts drücken. Bei 3.200 lassen die Buicks los.', 'Das Feuer ist jetzt stark genug und dreht das Triebwerk allein weiter. Der Pilot ruft „Buicks out“, die V8 dürfen durchatmen. Bei etwa 3.950 Umdrehungen ist Leerlauf.'],
        ['Nichts drücken, schau hinten aufs Triebwerk.', 'Weil keine Zündkerze diesen Treibstoff anbekommt, spritzt ein Schuss TEB hinein. Diese Flüssigkeit brennt von allein, sobald sie Luft berührt, und zwar grün wie eine Silvesterrakete. 16 Schuss hat jedes Triebwerk, die Anzeige *TEB* zählt mit.']]),
      ...light(1, [
        ['Drück *Engage* bei Engine 1.', 'Das Gleiche links, mit dem zweiten Wagen. Der rechte hat Feierabend und wird abgestellt.'],
        ['Warte auf 1.000 Umdrehungen, dann *Fuel* bei Engine 1 nach oben.', 'Drück ruhig mal absichtlich zu früh. Dann ist noch zu wenig Luft da, es rumst kräftiger und wird sofort richtig heiß.'],
        ['Nichts drücken, es läuft allein hoch.', 'Hör auf das Pfeifen: Hier sitzt alles auf einer einzigen langen Stange, darum steigen alle Töne zusammen, wie bei einer Schallplatte, die immer schneller läuft.']]),
    ],
    then: [{ do: 'Past the orange line', de: ['Schieb die Hebel *1* und *2*| rechts unten| nach oben, über die orange Linie hinaus.', 'Darüber zündet der Nachbrenner: Hinten im heißen Strahl wird noch mal Treibstoff verbrannt. Auch das geht nur mit TEB, also blitzt es wieder grün und dann knallt es. Fast nie zünden beide im selben Moment, da zuckte beim echten Flieger die Nase zur Seite.'], main: 1, now: s => s.engines[0].teb + ' shots', done: s => s.engines.some(e => e.ab > 0.1) }, { do: 'Take-off or Fly-by', de: FLY, act: 1 }, { do: 'Shut down: levers back, fuel off', de: END, main: 1, c: fuels(2), end: 1 }],
    idle: 'Both engines idle, the carts are off. Push the levers past the gate for afterburner.',
    hear: s => {
      seen.spike = s.spike; seen.pull = s.apu.pull; const flash = s.engines.find(e => e.green > 0.1), top = Math.max(...s.engines.map(e => e.n1)), dry = s.engines.find(e => e.running && !e.teb);
      if (flash) return `Green flash: a shot of TEB, which burns as soon as it touches air. ${flash.teb} of ${SHOTS} shots left.`;
      if (some(s, e => e.hot > 0.3)) return jetHear(s, {});
      if (s.apu.pull) return 'Buick V8s with open pipes drag the heavy shaft round. The faster it turns, the higher they scream, up to 4,900 rpm.';
      if (dry && dry.ab < 0.1) return `Engine ${s.engines.indexOf(dry) + 1} has used up its TEB. No shot, no afterburner. The crew fills up after a flight or a shutdown.`;
      if (s.apu.on && top < 30) return 'Idling car engines. They burble because each row of pipes fires at uneven gaps.';
      if (some(s, e => e.ab > 0.1)) return 'Crackle: the jet leaves three times as fast as sound. Shocks pile up in it, and bright diamonds stand still in the flame.';
      if (s.view === 'cockpit' && top < 75) return 'Sealed in a pressure suit: cooling air and your own breath. The engines are far behind you.';
      if (s.spike > 0.05 && top > 40) return 'The spikes slide back and narrow the inlet, the whine gets caught inside. In flight they only do this above Mach 1.6.';
      if (some(s, e => e.running) && top < 60) return 'Idle: everything sits on one shaft, so all whistles rise and fall together. The hollow tone is the long tailpipe.';
      return jetHear(s, { buzz: 78, apu: '', starter: '', tip: n => Math.round(Math.hypot(n / 100 * 7400 / 60 * PI * 1.15, 340 * (0.08 + 0.42 * n / 100)) * 3.6 / 10) * 10 });
    },
    dials: [['RPM', 'turns', 8400, '', 7450], ['EGT', 'egt', 1000, ' °C'], ['TEB', 'teb', SHOTS, '']],
    // chines, inlet spikes, delta wing; the last corners before the tail draw one fin, leaning inwards over the nacelle
    body: [[19.3, 0], [18.4, 0.28], [16.8, 0.66], [14.5, 1.05], [11.5, 1.42], [8, 1.64], [4.4, 1.76], [2.6, 1.98], [1.4, 2.4], [-1.0, 3.78], [1.2, 3.86], [1.25, 4.1], [2.7, 4.6], [1.25, 5.1], [1.2, 5.34], [-3.7, 5.42], [-8.4, 8.1], [-9.3, 8.45], [-10.3, 8.35], [-10.7, 5.4], [-11.4, 5.25], [-11.4, 3.95], [-10.5, 3.8], [-10.6, 4.6], [-5.9, 4.6], [-8.0, 3.4], [-9.9, 3.2], [-10.5, 3.8], [-10.2, 1.5], [-10.5, 1.05], [-12.4, 0.3], [-13.2, 0]],
    pods: [-4.6, 4.6].map(y => ({ x: 0.9, y, w: 1.5, l: 12.3 })), box: [31, -36, 24], tail: null,
    pass: [1010, 65, 380, 1100], // fly-by: km/h, metres, slowest, fastest
    fly: 'Low and fast in full afterburner: 1,010 km/h, 65 m above you. First you see it, then you hear it.', speed: 1,
    away: { runway: [420, 65], reach: 1550, size: 1.85, turn: 0.18 },
  };

  // --- Pratt & Whitney J58 with its inlet and the ejector behind it ---
  Models.sr71 = () => {
    const { parts, add, shell, row, drum, pipes, fire, low } = kit(), ring = (x, r, w) => new Mesh().lathe([[x, r - w], [x - w * 1.7, r], [x, r + w]], 0, TAU, 72, 0.6);
    // inlet: a cowl with a sharp lip, in it the spike that slides back by 66 centimetres
    const lip = [[-4.62, 1.15], [-4.45, 1.19], [-3.9, 1.27], [-3.2, 1.31], [-2.62, 1.31]]; shell(lip, [[-4.62, 1.15], [-4.45, 1.13], [-3.9, 1.06], [-3.2, 1.01], [-2.62, 1.02]], { fill: 0.17 }, 0.30);
    const back = () => M4.move(seen.spike * 0.52, 0, 0);
    add(new Mesh().lathe([[-6.15, 0], [-6.13, 0.012], [-4.62, 0.60]], 0, TAU, 64, 0.2), { fill: 0.22, turn: back });
    add(new Mesh().lathe([[-4.62, 0.60], [-4.40, 0.665], [-4.25, 0.69]], 0, TAU, 64, 0.42), { fill: 0.15, turn: back }); // slots that suck the slow air off the cone
    add(new Mesh().lathe([[-4.25, 0.69], [-4.0, 0.705], [-3.7, 0.67], [-3.35, 0.585], [-3.3, 0.56], [-3.3, 0.3]], 0, TAU, 64, 0.22), { fill: 0.2, turn: back });
    drum([[-3.75, 0.40], [-3.0, 0.45], [-2.72, 0.46], [-2.72, 0.2]], null, { fill: 0.16 }, 0.5);
    add(new Mesh().blades({ x: -2.98, r0: 0.45, r1: 1.01, n: 4, c0: 0.36, c1: 0.40, t0: 0, t1: 0, camber: 0, nu: 2, nv: 3, a0: R0 - 0.4, a1: R1 - 0.4, id: 0.2 }), { weight: 0.7, fill: 0.16 });
    // engine case, drawn in where the compressor gets narrow
    const caseO = [[-2.6, 1.05], [-2.1, 1.03], [-1.72, 1.0], [-1.45, 0.93], [-0.85, 0.83], [-0.55, 0.80], [-0.45, 0.84], [0.15, 0.85], [0.35, 0.83], [0.85, 0.86], [1.1, 0.98], [1.2, 1.0]]; shell(caseO, caseO.map(([x, r], k) => [x, r - (k ? 0.04 : 0.01)]), { fill: 0.15 }, 0.50);
    pipes([[-2.25, 1.07, 3.1], [-0.72, 0.86, 2.6], [-0.05, 0.89, 3.4], [0.5, 0.88, 2.5]]);
    add(new Mesh().blades({ x: -2.62, r0: 0.46, r1: 1.0, n: 20, c0: 0.13, c1: 0.15, t0: 0.05, t1: 0.1, camber: 0.03, nu: 2, nv: 3, a0: R0, a1: R1, id: 0.2 }), { weight: 0.5, fill: 0.13 });
    // nine stages on one shaft, the tubes branch off behind the fourth
    drum([[-2.5, 0.2], [-2.5, 0.44], [-1.62, 0.58], [-0.72, 0.66], [-0.72, 0.2]], low, {}, 0.35);
    [-2.40, -2.16, -1.94, -1.74, -1.50, -1.32, -1.15, -0.99, -0.84].forEach((x, k) => add(new Mesh().blades({ x, r0: [0.45, 0.49, 0.525, 0.56, 0.60, 0.62, 0.635, 0.65, 0.66][k], r1: [1.0, 0.985, 0.97, 0.95, 0.89, 0.86, 0.835, 0.81, 0.79][k], n: 32 + k * 3, c0: mix(0.17, 0.09, k / 8), c1: mix(0.20, 0.08, k / 8), t0: 0.45, t1: 1.02, camber: 0.1, nu: 3, nv: k < 2 ? 6 : 3, id: 0.1 + k * 0.03 }), { turn: low, fill: 0.23 - k * 0.006, weight: k ? 0.5 : 0.8, blur: k ? 0 : 1 }));
    drum([[-2.7, 0.10], [0.72, 0.10]], low, { fill: 0.24 }, 0.6);
    // six fat tubes past the hot part, straight into the afterburner; pushed together a little so that none hides the inside
    shell([[-1.70, 1.02], [-1.68, 1.12], [-1.46, 1.12], [-1.44, 0.96]], [[-1.70, 1.0], [-1.66, 1.09], [-1.48, 1.09], [-1.44, 0.94]], { fill: 0.22 }, 0.70);
    const at = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)];
    [-0.27, 2.09, 2.87, 3.65, 4.43, 5.21].forEach((a, k) => add(new Mesh().tube([[-1.57, 0.98], [-1.50, 1.09], [-1.36, 1.145], [-1.1, 1.145], [-0.2, 1.10], [0.7, 1.12], [0.98, 1.10], [1.16, 1.02], [1.26, 0.93]].map(([x, r]) => at(x, r, a)), 0.135, 0.15 + k * 0.12, 20), { fill: 0.24, heat: 0.03 }));
    // eight burner cans in a ring
    const can = new Mesh(); for (let k = 0; k < 8; k++) { const a = (k + 0.42) / 8 * TAU, from = can.n; can.lathe([[-0.52, 0], [-0.52, 0.05], [-0.44, 0.105], [-0.2, 0.125], [0.05, 0.125], [0.20, 0.10]], 0, TAU, 22, 0.1 + (k % 4) * 0.21).place(M4.move(...at(0, 0.62, a)), from); } add(can, { heat: 1.15, fill: 0.2, weight: 0.9 });
    fire(-0.12, 0.62, 0.30, 0.045); drum([[-0.62, 0.2], [-0.62, 0.42], [0.22, 0.42], [0.22, 0.2]], null, { fill: 0.12, heat: 0.1 }, 0.3);
    drum([[0.28, 0.2], [0.28, 0.5], [0.78, 0.5], [0.78, 0.2]], low, { heat: 0.3, fill: 0.14 }, 0.45); row(0.38, 0.5, 0.78, 42, 0.13, low, { heat: 1.1 }); row(0.64, 0.5, 0.81, 38, 0.14, low, { heat: 0.7 });
    add(new Mesh().lathe([[0.84, 0.48], [1.05, 0.44], [1.4, 0.24], [1.62, 0.05], [1.65, 0]], 0, TAU, 48, 0.55), { heat: 0.12, fill: 0.17 });
    // afterburner: spray bars, four flame rings, a long glowing duct
    const spray = new Mesh(); for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; spray.tube([at(1.42, 0.22, a), at(1.42, 0.9, a)], 0.011, 0.2 + k % 3 * 0.2, 5); } add(spray, { fill: 0.3, weight: 0.4, warm: v => v.ab });
    for (const r of [0.22, 0.43, 0.64, 0.84]) add(ring(1.78, r, 0.042), { fill: 0.3, weight: 0.8, warm: v => v.ab * 1.9 + v.heat * 0.10 });
    shell([[1.2, 1.0], [2.0, 1.0], [2.02, 1.05], [2.12, 1.05], [2.14, 1.0], [3.0, 1.0]], [[1.2, 0.96], [2.0, 0.96], [2.02, 0.96], [2.12, 0.96], [2.14, 0.96], [3.0, 0.96]], { fill: 0.13, weight: 0.8, warm: v => v.ab * 0.30 }, 0.15);
    const leaf = (prof, n, from, share, o) => { const m = new Mesh(); for (let k = 0; k < n; k++) m.lathe(prof, from + k / n * TAU, from + (k + share) / n * TAU, 4, 0.1 + (k % 5) * 0.17); add(m, o); };
    leaf([[3.02, 1.0], [3.3, 0.88], [3.58, 0.76]], 26, 0, 0.94, { fill: 0.18, flare: [3.05, 3.58], warm: v => v.ab * 0.35 });
    // ejector around it: a fixed ring, doors that suck in outside air while it is slow, loose flaps at the very end
    const hoop = [[2.62, 1.30], [2.66, 1.33], [3.02, 1.33], [3.06, 1.30]]; shell(hoop, hoop.map(([x, r], k) => [x, r - (k % 3 ? 0.05 : 0.01)]), { fill: 0.2 }, 0.75);
    leaf([[3.10, 1.31], [3.42, 1.19]], 16, 0.05, 0.80, { fill: 0.13, weight: 0.8 });
    const band = [[3.46, 1.27], [3.5, 1.30], [3.68, 1.29], [3.72, 1.26]]; shell(band, band.map(([x, r], k) => [x, r - (k % 3 ? 0.05 : 0.01)]), { fill: 0.2 }, 0.35);
    leaf([[3.74, 1.26], [4.45, 1.04]], 24, 0, 0.94, { fill: 0.16, warm: v => v.ab * 0.10 });
    // the shaft of the start cart comes up from below while it pulls
    const drive = new Mesh().lathe([[-1.95, 0.07], [-1.06, 0.07]], 0, TAU, 14, 0.4).lathe([[-1.16, 0.07], [-1.16, 0.12], [-1.06, 0.12]], 0, TAU, 18, 0.7).blades({ x: -1.5, r0: 0.06, r1: 0.11, n: 4, c0: 0.8, c1: 0.8, t0: 0, t1: 0, camber: 0, nu: 1, nv: 1, id: 0.2 });
    add(drive, { fill: 0.34, show: v => seen.pull && v.n2 > 0.001 && v.n2 < 0.45, turn: v => M4.mul(M4.mul(M4.move(-2.0, 0, 0.12), M4.rotZ(PI / 2)), M4.rotX(v.a1 * 1.5)) });
    return {
      parts, spin: [123, 123, 6.4, 6.4], cam: { c: [-0.98, -0.05, 0], D: 14, yaw: -0.50, pit: 0.24, w: 11.6, h: 3.6 }, plume: { x: 3.55, r: 0.76, len: 6.4 },
      air: [
        { share: 0.42, p: [[-7.6, 0.75, 1.3, 0], [-4.6, 0.86, 1.10, 0], [-3.2, 0.78, 0.99, 0], [-2.4, 0.75, 0.98, 0], [-1.5, 0.76, 0.88, 0], [-0.7, 0.72, 0.78, 0.1], [-0.3, 0.60, 0.74, 1], [0.4, 0.64, 0.78, 0.95], [1.0, 0.62, 0.88, 0.6], [2.2, 0.45, 0.92, 0.45], [3.5, 0.40, 0.72, 0.4], [6.9, 0.45, 0.85, 0.2]] },
        { share: 0.58, p: [[-7.6, 0.05, 0.9, 0], [-6.2, 0.10, 0.95, 0], [-4.6, 0.72, 1.02, 0], [-3.2, 0.62, 0.92, 0], [-2.4, 0.50, 0.88, 0], [-1.5, 0.62, 0.80, 0], [-0.7, 0.68, 0.75, 0.1], [-0.3, 0.50, 0.66, 1], [0.4, 0.52, 0.72, 0.95], [1.0, 0.50, 0.78, 0.6], [1.8, 0.10, 0.85, 0.45], [3.5, 0.03, 0.66, 0.4], [6.9, 0.03, 0.70, 0.25]] }],
    };
  };
})();
