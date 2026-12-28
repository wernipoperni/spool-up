// Mikoyan MiG-29: page entry with the slots it breathes through on the ground, and the cutaway of its Klimov RD-33.
(() => {
  'use strict';
  const { pc, some, all, END, fuels, elsewhere } = PlaneKit, FUEL = 22, IDLE = 70, svg = 'http://www.w3.org/2000/svg';
  const seen = { spin: 0 }; // what the drawing cannot ask the sound for, hear() leaves here

  // Seen from above: five slots on each wing root, blue while the engine draws its air through them, and the two fins.
  const SLOTS = [[3.10, 1.18], [2.72, 1.36], [2.34, 1.54], [1.96, 1.70], [1.58, 1.86]], FIN = [[-2.7, 1.86], [-5.3, 2.42], [-6.55, 2.50], [-6.35, 1.92]];
  const follow = s => {
    seen.spin = s.spool;
    for (const g of document.querySelectorAll('#plan .craft, #map .craft')) {
      if (!g.slots) {
        const put = (d, css) => { const p = document.createElementNS(svg, 'path'); p.setAttribute('d', d); Object.assign(p.style, { vectorEffect: 'non-scaling-stroke', pointerEvents: 'none' }, css); g.append(p); return p; };
        g.slots = [-1, 1].map(k => { put('M' + FIN.map(([x, y]) => `${y * k} ${-x}`).join('L') + 'Z', { fill: '#14171b', stroke: 'var(--line)', strokeWidth: '1px' }); return put(SLOTS.map(([x, y]) => `M${0.92 * k} ${-x}L${y * k} ${-x}`).join(''), { fill: 'none' }); });
      }
      g.slots.forEach((p, k) => { const e = s.engines[k], shut = 1 - e.door, air = shut * Math.min(1, e.n2 / 45); p.style.stroke = air > 0.3 ? 'var(--air)' : 'var(--line)'; p.style.strokeWidth = (0.8 + 1.8 * air).toFixed(2) + 'px'; p.style.opacity = (0.45 + 0.55 * air).toFixed(2); });
    }
  };

  const engine = (k, who, text) => {
    const e = s => s.engines[k - 1], weak = s => e(s).lit && !e(s).starter && !e(s).running && e(s).n2 < 42;
    return [
      { do: `${who}: Start`, how: text[0], c: ['starter' + k], done: s => e(s).starter || e(s).lit, ready: s => e(s).starter || e(s).lit || (s.apu.ready || some(s, x => x.running)) && e(s).n2 < 40, busy: s => e(s).n2 < 40 ? 'The cable is in, the lights come on.' : `${who}: still too fast for the starter, N2 ${pc(e(s).n2)}. Let it run down first.`, ask: `${who}: press Start.` },
      { do: `${who}: Fuel at ${FUEL}%`, how: text[1], c: ['fuel' + k], ready: s => e(s).n2 >= FUEL || e(s).lit, now: s => pc(e(s).n2), bar: s => e(s).n2 / FUEL, done: s => e(s).fuel, ask: `${who}: fuel on.`,
        busy: s => !e(s).turned ? (s.rushing ? `${who} has to wait. The small turbine can only turn one engine at a time.` : 'The small turbine needs a short break before it starts again.') : e(s).n2 < 1 ? 'The small turbine is running. Now it takes hold of the engine.' : `${who}: it turns. Fuel goes in at ${FUEL}% N2, now ${pc(e(s).n2)}.` },
      { do: `${who}: wait for idle`, how: text[2], oops: [`Press *Start* again for engine ${k}.`, 'The starter let go too early. The young fire is still too weak to turn the engine alone.'], c: ['starter' + k],
        ready: weak, ask: `${who}: the starter let go too early. Press Start again.`, done: s => e(s).calm, now: s => pc(e(s).n2), bar: s => e(s).running ? 1 : e(s).n2 / IDLE,
        busy: s => `${who}: ${!e(s).lit ? 'fuel is in, waiting for the flame.' : e(s).starter ? `it burns, and the small turbine still pushes. N2 ${pc(e(s).n2)} of ${IDLE}%.` : e(s).running ? 'it shot past idle. Now it swings back and settles.' : `the small turbine has let go. N2 ${pc(e(s).n2)} of ${IDLE}%.`}` },
    ];
  };

  const hear = s => {
    follow(s); const e = s.engines.reduce((a, b) => b.n1 > a.n1 ? b : a), t = s.engines.find(x => x.lit && !x.running), swing = s.engines.find(x => x.running && !x.calm), v = s.speed * 3.6, slots = some(s, x => x.running && x.door < 0.5);
    if (some(s, x => x.hot > 0.3)) return 'Hot start: the fuel came before there was enough air. Flames shoot out of the back.';
    if (s.fly !== null) return s.fly < 0.44 ? 'It comes almost silently. At this speed the noise hardly gets ahead of the aircraft.' : 'Two dry, hard jets. The whistle from the ground is gone, the roar has swallowed it.';
    if (s.motion === 'air') return 'The intakes are wide open now, and the two jets point back at you.';
    if (s.speed > 1) return v < 200 ? 'It still breathes through the slots on top, so it can’t suck in stones from the runway.' : 'Past 200 km/h. The intake doors have swung open, and more of the whistle comes straight out of the front.';
    if (e.ab > 0.1) return elsewhere(s) || 'Two afterburners. Not a single note is left in it, only a hard, dry tearing.';
    if (swing) return 'Listen to the scream: it shoots past its idle speed, falls back, and swings a few times until it settles.';
    if (t) return t.starter ? 'The fire has caught. A growl from the back, and two whistles climb side by side: the small turbine’s gears and the big engine’s blades.' : 'The rush has stopped dead. The engine pulls itself up now, and the scream takes over.';
    if (s.rushing) return some(s, x => x.turned && x.n2 > 9) ? 'The clean, climbing notes are the gears between the small turbine and the big engine.' : 'It’s there at once: a broad rush, about as loud as the big engine will be at idle.';
    if (e.lit && e.n1 > 88) return 'Full dry power. The scream drowns in the roar of the two jets.';
    if (e.lit && e.n1 > 45) return 'The scream climbs with the lever, and the jets begin to tear at the air.';
    if (all(s, x => x.running)) return slots && s.view === 'front' ? 'The big intakes in front of you are shut. The scream comes out through the slots on top of the wings.' : 'Idle: a sharp scream near 2,900 hertz, and a second one just below it. That’s the left engine, a little slower.';
    if (e.lit) return 'Idle: a sharp scream near 2,900 hertz. Under it a low hum.';
    if (e.n2 > 3) return 'No fire anymore. Without the rush of air you hear every row of blades by itself, a whole bundle of falling whistles.';
    return s.apu.on ? 'The hum is the power cart beside the nose.' : 'Cold and dark. Nothing turns.';
  };

  Planes.mig29 = {
    name: 'Mikoyan MiG-29', engine: '2 x Klimov RD-33 with afterburner', fact: 'On the ground it shuts its intakes and breathes through slots on top of the wings, so that it doesn’t swallow stones.',
    count: 2, sides: ['left', 'right'], pick: 1, auto: 'Start both engines', view: 'beside', warmSet: { fuel1: 1, fuel2: 1 }, quit: ['apu'], noPower: 'The start button is dead. Switch on the ground power first.',
    views: [['beside', 'Beside the wing', [-3.6, -9.2]], ['front', 'In front', [12, -2.6]], ['behind', 'Behind', [-15.2, -6.8]], ['cockpit', 'Cockpit', [5.4, 0]]],
    groups: [
      { title: 'Aircraft', items: [{ c: 'apu', kind: 'toggle', label: 'Ground power', tip: 'A cart with a generator, plugged in with a cable. It only brings electricity, no air.' }] },
      { title: 'Engine 1, left', items: [{ c: 'starter1', kind: 'push', label: 'Start', hold: 1, tip: 'Wakes up the small gas turbine that turns the engine. It switches itself off.' }, { c: 'fuel1', kind: 'guard', label: 'Fuel', tip: 'In the real cockpit the throttle goes to idle before you press Start, and the rest runs by itself.' }] },
      { title: 'Engine 2, right', items: [{ c: 'starter2', kind: 'push', label: 'Start', hold: 1, tip: 'Wakes up the small gas turbine that turns the engine. It switches itself off.' }, { c: 'fuel2', kind: 'guard', label: 'Fuel', tip: 'In the real cockpit the throttle goes to idle before you press Start, and the rest runs by itself.' }] },
    ],
    levers: [{ c: 'throttle1', label: '1', main: 1 }, { c: 'throttle2', label: '2', main: 1 }], gate: 0.72, burner: 'afterburner', marks: [[0, 'Idle'], [0.72, 'Military'], [1, 'Max']],
    side: [{ c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      { do: 'Ground power on', how: ['Flip *Ground power*.', 'A cart plugs in a cable, like a jump start for a car. It doesn’t bring any air. The MiG turns its engines with a small gas turbine of its own.'], c: ['apu'], done: (s, u) => u.apu || all(s, e => e.running), ask: 'Switch on the ground power.' },
      ...engine(2, 'Engine 2', [
        ['Press *Start* for engine 2.', 'The right engine goes first. The rush is there at once, like a blowtorch: that’s the small turbine. It takes a few seconds to get a grip on the big one.'],
        [`Wait for ${FUEL}%, then flip *Fuel* up for engine 2.`, 'The percentage (N2) is the speed of the inner shaft. The notes climb together because they all hang on one set of gears, like a bicycle: pedal faster, and everything turns faster.'],
        ['Press nothing, just listen.', 'At about half speed the small turbine stops dead. Now comes the best part: the scream climbs too far, falls back, and swings until it settles, like a scale when you drop something on it. The doors in the intakes swing shut now. Look at the aircraft from above: it breathes through the blue slots.']]),
      ...engine(1, 'Engine 1', [
        ['Press *Start* for engine 1.', 'Now the left one. It’s the same small turbine, it can only turn one engine at a time.'],
        [`Wait for ${FUEL}%, then flip *Fuel* up for engine 1.`, 'Same as before. This time it goes faster, because the small turbine is still warm.'],
        ['Press nothing, just listen.', 'The second scream climbs up to the first one and stops just below it. Like two people who almost sing the same note.']]),
    ],
    then: [
      { do: 'Ground power off', how: ['Flip *Ground power* off.', 'The crew pulls the cable and drives the cart away. Both engines make their own electricity now.'], c: ['apu'], done: s => !s.apu.on },
      { do: 'Levers past the orange line', how: ['Push both levers| at the bottom right| up, past the orange line.', 'Up to the line the roar swallows the scream, bit by bit. Above it comes the afterburner: more fuel burns in the hot jet. The noise gets hard and dry, like tearing thick cloth.'], main: 1, done: s => s.engines[0].ab > 0.1 },
      { do: 'Takeoff or Fly-by', how: ['Press *Takeoff* or *Fly-by*| at the bottom left|.', 'Takeoff: you stand beside the runway. At 200 km/h the intake doors swing open, and from then on it breathes through the front like any other jet. Fly-by: it flies over your head, straight through your speakers.'], act: 1 },
      { do: 'Shut down: levers back, fuel off', how: END, main: 1, c: fuels(2), end: 1 }],
    idle: 'Both engines idle. Push the levers past the gate for afterburner.', hear,
    dials: [['N1', 'n1', 110, '%'], ['N2', 'n2', 110, '%'], ['EGT', 'egt', 900, ' °C']],
    // probe, nose, cockpit, the wide wing root that starts beside it, wing, tail boom, tailplane, nozzle, the flat tail between the engines
    body: [[9.45, 0], [8.55, 0.05], [8.4, 0.16], [7.4, 0.42], [6.2, 0.60], [5.2, 0.70], [4.75, 0.74], [4.2, 0.98], [3.2, 1.42], [2.1, 1.90], [1.35, 2.32], [-1.62, 5.45], [-1.90, 5.68], [-2.78, 5.68], [-3.22, 2.26], [-4.5, 2.24], [-6.25, 3.72], [-6.65, 3.89], [-7.55, 3.89], [-7.0, 2.10], [-6.5, 1.72], [-7.2, 1.55], [-7.2, 0.62], [-6.5, 0.48], [-6.85, 0.36], [-6.85, 0]],
    pods: [-1.05, 1.05].map(y => ({ x: -2.9, y, w: 0.98, l: 4.25 })), box: [13, -18.2, 12], tail: null,
    pass: [950, 50, 260, 1100], // fly-by: km/h, metres, slowest, fastest
    fly: 'Low, full afterburner: 950 km/h, 50 m above you. First you see it, then you hear it.', speed: 1,
    away: { runway: [330, 50], reach: 1350, size: 3.45, turn: 0.27 },
  };

  // --- Klimov RD-33, the right one of two ---
  // Short and simple: four fan stages, nine compressor stages, a ring of fire, one turbine wheel for each shaft. The gearbox sits on top, where a mechanic
  // reaches it from above. The place of the small starter turbine beside it, all proportions inside, and the number of leaves are estimated.
  Models.mig29 = () => {
    const { kit, R0, R1 } = ModelKit, { TAU, mix, clamp, M4, Mesh } = Geo, { parts, add, shell, row, drum, pipes, fire, low, high } = kit(), thin = (p, d) => p.map(([x, r]) => [x, r - d]);
    // case: narrow at the front, widest at the afterburner
    const caseO = [[-3.62, 0.66], [-3.58, 0.74], [-3.46, 0.74], [-3.42, 0.68], [-2.30, 0.68], [-2.26, 0.76], [-2.12, 0.76], [-2.06, 0.71], [-0.92, 0.75], [-0.88, 0.82], [-0.76, 0.82], [-0.72, 0.76], [0.30, 0.79], [0.34, 0.87], [0.46, 0.87], [0.50, 0.82], [1.98, 0.84], [2.02, 0.92], [2.16, 0.92]];
    shell(caseO, thin(caseO, 0).map(([x], k) => [x, x < -2.2 ? 0.635 : x < -0.8 ? 0.675 : x < 0.32 ? 0.725 : 0.785]), { fill: 0.17 }, 0.30);
    // four fan stages, between them the standing rows
    drum([[-3.78, 0], [-3.72, 0.08], [-3.58, 0.17], [-3.40, 0.235]], low, { fill: 0.2 }, 0.2); drum([[-3.40, 0.24], [-2.90, 0.32], [-2.36, 0.385], [-2.36, 0.16]], low, {}, 0.4);
    [[-3.28, 0.255, 28, 0.23, 0.34], [-2.98, 0.31, 36, 0.17, 0.27], [-2.72, 0.345, 42, 0.14, 0.22], [-2.48, 0.375, 46, 0.12, 0.18]].forEach(([x, r, n, c, t], k) => add(new Mesh().blades({ x, r0: r, r1: 0.625, n, c0: c * 0.85, c1: c, t0: 0.32 + t * 0.4, t1: 1.02, camber: 0.1, nu: k ? 4 : 6, nv: k ? 6 : 9, id: 0.1 + k * 0.16 }), { turn: low, fill: 0.24, weight: k ? 0.6 : 0.9, blur: k ? 0 : 1 }));
    for (const [x, r, n] of [[-3.12, 0.29, 40], [-2.85, 0.33, 46], [-2.60, 0.36, 50], [-2.36, 0.385, 54]]) add(new Mesh().blades({ x, r0: r, r1: 0.63, n, c0: 0.09, c1: 0.09, t0: -0.35, t1: -0.25, a0: R0, a1: R1, nv: 2, nu: 2, id: 0.45 }), { weight: 0.36, fill: 0.12 });
    // core: nine compressor stages, ring combustor, one turbine wheel for the inner and one for the outer shaft
    const coreO = [[-2.14, 0.545], [-2.02, 0.560], [-1.55, 0.535], [-0.98, 0.500], [-0.86, 0.555], [-0.78, 0.585], [-0.34, 0.585], [-0.24, 0.565], [0.02, 0.590], [0.26, 0.605]]; shell(coreO, coreO.map(([x, r], k) => [x, r - (k ? 0.036 : 0.01)]), { fill: 0.15 }, 0.50);
    pipes([[-1.80, 0.585, 2.6], [-1.34, 0.565, 3.5], [-0.66, 0.625, 2.9], [-0.46, 0.625, 3.6]]);
    drum([[-2.06, 0.16], [-2.06, 0.345], [-1.02, 0.425], [-1.02, 0.16]], high, {}, 0.55); for (let k = 0; k < 9; k++) { const t = k / 8; row(mix(-2.00, -1.07, t), mix(0.35, 0.42, t), mix(0.520, 0.468, t), 36 + k * 4, mix(0.095, 0.062, t), high); }
    drum([[-3.5, 0.070], [0.2, 0.070]], low, { fill: 0.24 }, 0.6);
    const lineO = [[-0.90, 0.445], [-0.84, 0.515], [-0.68, 0.540], [-0.46, 0.525], [-0.34, 0.480]], lineI = [[-0.90, 0.445], [-0.84, 0.375], [-0.68, 0.350], [-0.46, 0.370], [-0.34, 0.410]];
    add(new Mesh().lathe(lineO, R0 - 0.2, R1 + 0.2, 80, 0.2, 0.8).lathe(lineI, R0 - 0.2, R1 + 0.2, 80, 0.25, 0.8), { heat: 1, fill: 0.2 }); fire(-0.62, 0.445, 0.20, 0.062);
    const jets = new Mesh(); for (let k = 0; k < 24; k++) { const a = (k + 0.5) / 24 * TAU, c = Math.cos(a), s = Math.sin(a); if (a > R0 - 0.1 && a < R1 + 0.1 || a + TAU < R1) jets.tube([[-0.92, 0.60 * c, 0.60 * s], [-0.90, 0.52 * c, 0.52 * s], [-0.84, 0.445 * c, 0.445 * s]], 0.014, 0.8, 6); } add(jets, { fill: 0.3, weight: 0.5 });
    drum([[-0.28, 0.16], [-0.28, 0.40], [-0.08, 0.40], [-0.08, 0.16]], high, { heat: 0.35, fill: 0.14 }, 0.45); row(-0.18, 0.40, 0.535, 46, 0.12, high, { heat: 1.1 });
    drum([[0.00, 0.12], [0.00, 0.385], [0.22, 0.375], [0.22, 0.12]], low, { heat: 0.2 }, 0.5); row(0.10, 0.385, 0.560, 50, 0.13, low, { heat: 0.65 });
    add(new Mesh().lathe([[0.26, 0.37], [0.46, 0.34], [0.72, 0.21], [0.92, 0.05], [0.95, 0]], 0, TAU, 48, 0.55), { heat: 0.12, fill: 0.17 });
    // mixer: folds the little cool air of the bypass into the hot jet, then the flame holders and the pipe
    add(new Mesh().blades({ x: 0.44, r0: 0.46, r1: 0.755, n: 18, c0: 0.30, c1: 0.18, t0: 0, t1: 0, camber: 0, nu: 2, nv: 2, id: 0.3 }), { weight: 0.6, fill: 0.16, heat: 0.12 });
    const X = 1.06, glow = (a, b) => v => clamp((v.ab - a) / (b - a), 0, 1) * 1.9 + v.heat * 0.08, ring = r => new Mesh().lathe([[X, r - 0.040], [X - 0.08, r], [X, r + 0.040]], 0, TAU, 72, 0.6), arms = new Mesh(), bars = new Mesh();
    add(ring(0.30), { fill: 0.3, weight: 0.8, warm: glow(0, 0.4) }); add(ring(0.56), { fill: 0.3, weight: 0.8, warm: glow(0.2, 0.9) });
    for (let k = 0; k < 20; k++) { const a = k / 20 * TAU, c = Math.cos(a), s = Math.sin(a); if (k % 2) arms.tube([[X, 0.14 * c, 0.14 * s], [X + 0.03, 0.745 * c, 0.745 * s]], 0.026, 0.5, 5); bars.tube([[X - 0.22, 0.16 * c, 0.16 * s], [X - 0.22, 0.765 * c, 0.765 * s]], 0.010, 0.2 + k % 3 * 0.2, 5); }
    add(arms, { fill: 0.28, weight: 0.7, warm: glow(0.1, 1) }); add(bars, { fill: 0.3, weight: 0.4, warm: v => v.ab * 0.8 });
    shell([[0.72, 0.765], [2.10, 0.765]], [[0.72, 0.748], [2.10, 0.748]], { fill: 0.1, weight: 0.5, warm: v => v.ab * 0.30 }, 0.15);
    const seams = new Mesh(); for (let k = 0; k < 6; k++) seams.lathe([[1.24 + k * 0.15, 0.747], [1.255 + k * 0.15, 0.731], [1.27 + k * 0.15, 0.747]], R0, R1, 72, 0.1 + k % 2 * 0.4); add(seams, { fill: 0.12, weight: 0.35, warm: v => v.ab * 0.30 });
    // nozzle: leaves that make it narrow and wide again, pushed by rods all around
    const leaf = new Mesh(), n = 16, P = [[2.14, 0.90], [2.52, 0.80], [2.86, 0.63], [3.50, 0.76]]; for (let k = 0; k < n; k++) leaf.lathe(P, k / n * TAU, (k + 0.92) / n * TAU, 6, 0.1 + (k % 5) * 0.17).lathe(P.map(([x, r], i) => [x, r - (i < 3 ? 0.05 : 0.012)]), k / n * TAU, (k + 0.92) / n * TAU, 6, 0.15 + (k % 5) * 0.17, 0.6); add(leaf, { fill: 0.18, flare: [2.16, 3.50], warm: v => v.ab * 0.28 });
    const rods = new Mesh(); for (let k = 0; k < 12; k++) { const a = R0 + 0.12 + k * 0.42, c = Math.cos(a), s = Math.sin(a); if (a < R1) rods.tube([[1.34, 0.90 * c, 0.90 * s], [1.80, 0.905 * c, 0.905 * s]], 0.034, 0.5, 8).tube([[1.78, 0.905 * c, 0.905 * s], [2.24, 0.90 * c, 0.90 * s]], 0.015, 0.8, 6); } add(rods, { fill: 0.24, weight: 0.7 });
    // On top: the gearbox on its shaft from the core, pumps and generator in front and behind, beside them the small turbine that starts both engines.
    add(new Mesh().extrude([[0.80, -0.44], [0.98, -0.46], [1.10, -0.34], [1.14, 0], [1.10, 0.34], [0.98, 0.46], [0.80, 0.44]], -2.04, -1.62, 0.3), { fill: 0.2, weight: 0.95 });
    add(new Mesh().tube([[-1.84, 0.80, 0.02], [-1.90, 0.56, 0.01], [-1.96, 0.34, 0]], 0.032, 0.9, 10), { fill: 0.28, weight: 0.8 });
    add(new Mesh().lathe([[-1.62, 0.13], [-1.18, 0.13], [-1.14, 0.09], [-1.14, 0]], 0, TAU, 28, 0.7).place(M4.move(0, 1.00, 0.22)), { fill: 0.23, weight: 0.85 });
    add(new Mesh().lathe([[-2.40, 0], [-2.40, 0.08], [-2.36, 0.105], [-2.08, 0.105], [-2.04, 0.08]], 0, TAU, 24, 0.5).place(M4.move(0, 0.99, 0.26)), { fill: 0.23, weight: 0.85 });
    const hot = () => seen.spin * 0.62, at = M4.move(0, 1.02, -0.22);
    add(new Mesh().lathe([[-1.62, 0.08], [-1.50, 0.08], [-1.46, 0.17], [-1.22, 0.19], [-1.16, 0.14], [-0.98, 0.14], [-0.92, 0.18], [-0.68, 0.18], [-0.62, 0.12], [-0.60, 0]], 0, TAU, 32, 0.6).place(at), { fill: 0.22, weight: 0.95, warm: hot });
    add(new Mesh().lathe([[0.10, 0.095], [0.42, 0.125], [0.42, 0.108], [0.10, 0.080]], 0, TAU, 26, 0.8).place(M4.mul(M4.move(-0.84, 1.04, -0.22), M4.rotZ(1.05))), { fill: 0.2, weight: 0.9, warm: hot }); // its exhaust
    return {
      parts, spin: [720, 1240, 4.9, 4.3], cam: { c: [-0.10, 0.16, 0], D: 11.6, yaw: -0.54, pit: 0.27, w: 8.5, h: 3.4 }, plume: { x: 3.5, r: 0.68, len: 6.4 },
      air: [
        { share: 0.33, p: [[-4.9, 0.50, 0.80, 0], [-3.6, 0.44, 0.62, 0], [-2.25, 0.565, 0.625, 0], [-1.6, 0.58, 0.665, 0], [-0.7, 0.61, 0.70, 0], [0.2, 0.62, 0.71, 0.05], [1.0, 0.54, 0.73, 0.2], [2.7, 0.42, 0.60, 0.3], [5.8, 0.50, 0.82, 0.15]] },
        { share: 0.67, p: [[-4.9, 0.20, 0.62, 0], [-3.6, 0.20, 0.54, 0], [-2.2, 0.39, 0.54, 0], [-1.02, 0.43, 0.465, 0.1], [-0.66, 0.38, 0.51, 1], [-0.28, 0.41, 0.52, 0.95], [0.24, 0.39, 0.56, 0.65], [0.95, 0.12, 0.60, 0.5], [2.8, 0.05, 0.55, 0.45], [5.8, 0.05, 0.62, 0.25]] }],
    };
  };
})();
