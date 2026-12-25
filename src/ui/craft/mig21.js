// MiG-21bis: the page entry and the cutaway of its Tumansky R-25-300, with the nose and its cone moved up close to the engine.
(() => {
  'use strict';
  const { pc, spin, FLY, END, fuels, rush, jetHear } = PlaneKit, seen = { cone: 0, at: 0 }; // seen: what the drawing needs to know beyond the engine

  const [go, light, idle] = spin([1], 12, 50, 'Engine', 'An electric motor turns it over, slowly and roughly.', [
    ['Drück *Start*.', 'Hier zieht kein kleines Triebwerk und keine Druckluft, sondern ein Elektromotor an der Batterie. Er bekommt den Strom in Stufen, darum klackt es zweimal, und das Schleifen wird jedes Mal schneller. Wie ein Karussell, das man nicht mit einem Ruck anwirft.'],
    ['Warte auf 12 %, dann *Fuel* nach oben.', 'Das Prozent (N2) zeigt, wie schnell sich der innere Teil dreht. Jetzt kommt das Kerosin für alle zehn Brennrohre dazu und fängt an den kleinen Flammen Feuer. Du hörst ein dumpfes Wumm, wie beim Gasherd, wenn du zu spät das Streichholz hinhältst.'],
    ['Nichts drücken, es läuft allein hoch.', 'Feuer und Elektromotor schieben jetzt zusammen. Bei 34 % schaltet sich der Motor ab. Von da an macht er das Gegenteil: Das Triebwerk dreht ihn, und er lädt die Batterie, wie der Dynamo am Fahrrad. Bei 50 % ist Leerlauf, auf Englisch Idle.']], 32);
  idle.oops = ['Drück *Start* noch mal.', 'Der Elektromotor hat zu früh losgelassen. Das Feuer ist noch zu schwach, um die schweren Schaufeln allein zu drehen, und braucht noch einen Schubs.'];
  const igniters = {
    do: 'Two igniter flames', de: ['Nichts drücken, nur zuhören.', 'Es tickt schnell, das sind die Zündfunken. Dann macht es zweimal leise puff: Zwei kleine Zündflammen brennen. Sie sind das Anzündholz für das große Feuer, denn dicke Scheite gehen mit einem Funken allein nicht an.'],
    ready: () => false, now: s => pc(s.engines[0].n2), bar: s => s.engines[0].n2 / 7.2, busy: s => s.pump ? 'The starter grinds, sparks tick. Two small flames light first.' : 'The starter turns, but the igniters get no fuel. Turn on the fuel pump.', done: s => s.pilot > 1 || s.engines[0].lit,
  };

  Planes.mig21 = {
    name: 'MiG-21bis', engine: '1 x Tumansky R-25-300 with afterburner', fact: 'Its emergency afterburner gives up to 97 kN, more than twice the dry thrust, but only low down and for a few minutes.',
    count: 1, sides: [''], pick: 0, auto: 'Start the engine', view: 'beside', warmSet: { apu: 1, pump: 1, fuel1: 1 }, quit: ['boost', 'pump', 'apu'], noPower: 'The start button is dead. Turn on the battery first.',
    views: [['beside', 'Beside the wing', [-4.6, -7.2]], ['front', 'In front', [10.0, -2.3]], ['behind', 'Behind', [-14.2, -5.4]], ['cockpit', 'Cockpit', [3.6, 0]]],
    groups: [
      { title: 'Aircraft', items: [{ c: 'apu', kind: 'toggle', label: 'Battery', tip: 'Runs the gyros and the starter. Without it the start button does nothing.' }, { c: 'pump', kind: 'toggle', label: 'Fuel pump', tip: 'Pushes fuel from the tank to the engine. Turn it off while the engine runs: the pipes last for three more seconds.' }, { c: 'cone', kind: 'toggle', label: 'Nose cone', tip: 'Pushes the cone in the air intake forward. In flight it moves by itself, from one and a half times the speed of sound. Best heard from the front.' }] },
      { title: 'Engine', items: [{ c: 'starter1', kind: 'push', label: 'Start', hold: 1, tip: 'An electric motor turns the engine. It lets go by itself at 34 %.' }, { c: 'fuel1', kind: 'guard', label: 'Fuel', tip: 'In the real cockpit you move the throttle from stop to idle.' }] },
    ],
    levers: [{ c: 'throttle1', label: 'Throttle', main: 1 }], gate: 0.72, burner: 'afterburner', marks: [[0, 'Idle'], [0.72, 'Dry'], [1, 'Max']],
    side: [{ c: 'boost', kind: 'toggle', label: 'ChR', tip: 'Chrezvychayny rezhim, emergency mode. Works only with the lever at the very top. A second pump pours in more fuel. The engine stands that for a few minutes only, here it is three.' }, { c: 'chute', kind: 'toggle', label: 'Brake chute', tip: 'A parachute in the tail. It is thrown out as soon as the wheels are back on the runway: take off, pull the lever down and wait.' }, { c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      { do: 'Battery on', de: ['Leg den Schalter *Battery* um.', 'Es klackt, und im Cockpit laufen die Kreisel hoch. Das sind kleine Brummkreisel, die dem Piloten auch in den Wolken zeigen, wo oben ist. Ohne Batterie ist der Startknopf tot.'], c: ['apu'], ready: (s, u) => !u.apu, busy: 'The battery is on, the gyros run up.', done: s => s.apu.ready || s.engines[0].running, ask: 'Switch on the battery. The starter needs it.' },
      { do: 'Fuel pump on', de: ['Leg *Fuel pump* um.', 'Eine Pumpe im Tank summt los und drückt das Kerosin nach vorne zum Triebwerk, wie das Herz das Blut. Auch die kleinen Zündflammen trinken gleich davon.'], c: ['pump'], done: (s, u) => u.pump || s.engines[0].running, ask: 'Turn on the fuel pump. It starts to hum.' },
      go, igniters, light, idle,
    ],
    then: [
      { do: 'Lever past the orange line', de: ['Schieb den Hebel *Throttle*| rechts unten| nach oben, über die orange Linie hinaus.', 'Bis zur Linie ist normales Vollgas, trocken und fauchend. Darüber spritzt Kerosin in den heißen Strahl hinter der Turbine und brennt dort noch einmal. Das ist der Nachbrenner.'], main: 1, done: s => s.engines[0].ab > 0.1 },
      { do: 'ChR on, lever at the top', de: ['Schalte *ChR* ein und lass den Hebel ganz oben.', 'Das Besondere an der MiG-21bis: ein Notfall-Gang über dem Vollgas. Eine zweite Pumpe kippt noch mehr Kerosin hinein, und du bekommst einen Extratritt. Nach drei Minuten ist hier Schluss, sonst wird es dem Triebwerk zu heiß. Wie ein Sprint: Den hältst du auch nicht lange durch.'], main: 1, c: ['boost'], done: s => s.chr },
      { do: 'Take-off or Fly-by', de: FLY, act: 1 },
      { do: 'Shut down: lever back, fuel off', de: ['Hebel ganz nach unten, dann *Fuel* aus. Oder einfach *Shut down* drücken.', END[1]], main: 1, c: fuels(1), end: 1 }],
    idle: 'The engine idles. Push the lever past the gate for afterburner.',
    hear: s => {
      const e = s.engines[0], moving = Math.abs(s.cone - seen.at) > 0.0005; seen.cone = seen.at = s.cone;
      if (s.chute === 1) return 'The brake chute is out. The bang was the cloth snapping open, now it flutters and pulls.';
      if (s.packed && s.motion === 'air') return 'The brake chute is ready. It waits until the wheels are on the ground.';
      if (moving && e.n1 < 60) return 'The nose cone is on its way, pushed by oil pressure. It narrows the mouth of the intake.';
      if (e.starter && !e.lit && e.hot < 0.3) return s.pilot ? 'Two small igniter flames burn. Under them the electric starter grinds on.' : s.pump ? 'The rough grinding is the electric starter. Every clack gives it more voltage. The ticking is the sparks.' : 'The rough grinding is the electric starter. Without the fuel pump nothing can light.';
      if (e.lit && e.n2 < 30 && e.hot < 0.3) return 'The dull whoomp: ten flame tubes caught fire from two small flames.';
      if (!e.lit && !e.starter && e.n2 > 2) return 'The fire is out. What is left is the breath of the blades, sinking quickly.';
      if (s.chr) return `Emergency afterburner: a second pump, the compressor at 106 %. ${Math.ceil(s.left)} seconds are left.`;
      if (e.ab > 0.1) return s.left <= 0 ? 'The three minutes are over, the emergency mode is off. This is the normal afterburner.' : 'Afterburner. No cool air wraps this jet, so it tears at the air with bare, hard shocks.';
      if (e.running && e.n1 < 50) return 'Idle: the howl comes from the air intake in the nose, the dry hiss from the bare jet at the back.';
      return jetHear(s, { buzz: 74, apu: s.pump ? 'The hum is the fuel pump. Everything waits for the start button.' : 'The gyros run on the battery. Nothing burns yet.', starter: 'The electric starter turns the core.', tip: n => rush(n / 100 * 11150 / 60 * Math.PI * 0.77, n / 100) });
    },
    dials: [['N1', 'n1', 110, ' %', 102], ['N2', 'n2', 110, ' %'], ['EGT', 'egt', 900, ' °C']],
    // cone, lip of the intake, slim body, delta wing, tailplane with the little rods at its tips, nozzle
    body: [[7.45, 0], [6.75, 0.24], [6.72, 0.45], [5.6, 0.56], [3.6, 0.62], [1.75, 0.64], [-2.75, 3.42], [-2.95, 3.58], [-3.35, 3.58], [-3.45, 0.66], [-4.55, 0.62], [-5.95, 1.72], [-5.55, 1.80], [-5.55, 1.88], [-6.85, 1.88], [-6.35, 0.60], [-6.75, 0.52], [-6.95, 0.44], [-6.95, 0]],
    pods: [{ x: -2.3, y: 0, w: 0.86, l: 4.6 }], box: [11.6, -16.6, 10.2], tail: null,
    pass: [1000, 35, 350, 1100], // fly-by: km/h, metres, slowest, fastest
    fly: 'Low and fast in full afterburner: 1,000 km/h, 35 m above you. First you see it, then you hear it.', speed: 1,
    away: { runway: [330, 45], reach: 1350, size: 4.1, turn: 0.26 },
  };

  // The engine lies in the tail, the intake is the nose. Between them runs a duct of about seven metres past the cockpit;
  // the drawing shortens it, so that the cone and the short compressor behind it fit into one picture.
  Models.mig21 = () => {
    const { kit, R0, R1 } = ModelKit, { TAU, mix, clamp, M4, Mesh } = Geo, { parts, add, shell, row, drum, pipes, low, high } = kit();
    // skin of the nose with its sharp lip, and the duct
    shell([[-9.30, 0.700], [-9.10, 0.745], [-8.60, 0.82], [-7.90, 0.90], [-7.40, 0.94]], [[-9.30, 0.695], [-9.10, 0.69], [-8.60, 0.70], [-7.90, 0.72], [-7.40, 0.73]], { fill: 0.20 }, 0.12);
    const wall = [[-7.32, 0.735], [-6.9, 0.715], [-6.4, 0.675], [-6.02, 0.64]]; shell(wall, wall.map(([x, r]) => [x, r - 0.03]), { fill: 0.11, weight: 0.7 }, 0.34);
    const hoops = new Mesh(); for (let k = 0; k < 3; k++) { const x = -7.12 + k * 0.40, r = mix(0.735, 0.68, k / 2); hoops.lathe([[x, r], [x + 0.02, r + 0.05], [x + 0.05, r + 0.05], [x + 0.07, r]], R0, R1, 72, 0.2 + k * 0.2); } add(hoops, { fill: 0.2, weight: 0.6 });
    // the cone slides forward on its rod; three pushes of oil bring it all the way
    let slide = 0; const cone = () => { slide += (seen.cone - slide) * 0.25; return M4.move(-0.52 * slide, 0, 0); };
    add(new Mesh().lathe([[-9.95, 0], [-9.62, 0.13], [-9.30, 0.27], [-9.02, 0.40], [-8.84, 0.445], [-8.60, 0.44], [-8.42, 0.40]], 0, TAU, 64, 0.2), { turn: cone, fill: 0.27, weight: 1 });
    add(new Mesh().lathe([[-8.42, 0.395], [-8.05, 0.33], [-7.62, 0.19], [-7.35, 0.06], [-7.30, 0]], 0, TAU, 56, 0.55), { fill: 0.18, weight: 0.8 });
    add(new Mesh().lathe([[-8.75, 0.16], [-7.9, 0.16]], 0, TAU, 24, 0.7), { turn: cone, fill: 0.2, weight: 0.6 });
    add(new Mesh().blades({ x: -8.05, r0: 0.34, r1: 0.715, n: 4, c0: 0.42, c1: 0.36, t0: 0, t1: 0, camber: 0, nu: 3, nv: 3, id: 0.4 }), { fill: 0.2, weight: 0.8 });

    // case of the engine: compressor, bulge of the combustor, turbine, long afterburner pipe
    const outO = [[-5.98, 0.63], [-5.94, 0.71], [-5.82, 0.71], [-5.78, 0.655], [-4.90, 0.625], [-4.86, 0.69], [-4.76, 0.69], [-4.72, 0.60], [-4.06, 0.575], [-3.90, 0.68], [-3.02, 0.70], [-2.98, 0.77], [-2.86, 0.77], [-2.82, 0.70], [-2.30, 0.69], [-2.26, 0.76], [-2.14, 0.76], [-2.10, 0.70], [-1.42, 0.72], [-1.38, 0.80], [-1.26, 0.80]];
    shell(outO, outO.map(([x], k) => [x, x < -5.7 ? 0.61 : x < -4.8 ? 0.59 : x < -4 ? mix(0.565, 0.54, (x + 4.8) / 0.8) : x < -2.2 ? 0.655 : 0.675]), { fill: 0.17 }, 0.30); pipes([[-4.44, 0.62, 2.6], [-3.66, 0.72, 3.4], [-3.3, 0.73, 2.2], [-1.86, 0.74, 3.0]]);
    // three wide low pressure stages right at the front, no guide vanes before them, then five short high pressure ones: that is the whole compressor
    drum([[-6.06, 0], [-6.02, 0.09], [-5.94, 0.16], [-5.84, 0.205], [-5.58, 0.235], [-5.02, 0.30], [-5.02, 0.12]], low, { fill: 0.17 }, 0.2);
    [[-5.70, 0.215, 24, 0.27, 0.40], [-5.38, 0.255, 31, 0.21, 0.46], [-5.09, 0.29, 37, 0.17, 0.50]].forEach(([x, r, n, c, t], k) => add(new Mesh().blades({ x, r0: r, r1: 0.60 - k * 0.006, n, c0: c * 0.85, c1: c, t0: t, t1: 1.05, camber: 0.1, nu: 4, nv: 7, id: 0.1 + k * 0.2 }), { turn: low, fill: 0.24 - k * 0.01, weight: 0.75, blur: k ? 0 : 1 }));
    [[-5.54, 0.24, 34], [-5.23, 0.275, 40], [-4.93, 0.305, 46]].forEach(([x, r, n], k) => add(new Mesh().blades({ x, r0: r, r1: 0.595, n, c0: 0.09, c1: 0.09, t0: -0.35, t1: -0.25, a0: R0, a1: R1, nv: 3, nu: 3, id: 0.2 + k * 0.1 }), { weight: 0.45, fill: 0.13 }));
    drum([[-4.84, 0.12], [-4.84, 0.31], [-4.10, 0.40], [-4.10, 0.12]], high, {}, 0.35); for (let k = 0; k < 5; k++) { const t = k / 4; row(mix(-4.76, -4.17, t), mix(0.315, 0.40, t), mix(0.565, 0.525, t), 41 + k * 6, 0.09, high); }
    drum([[-5.9, 0.055], [-2.4, 0.055]], low, { fill: 0.24 }, 0.6);
    // ten flame tubes in one ring, open to the outside so that their fire shows, joined by the short pipes the fire jumps through
    const can = new Mesh(), glow = new Mesh(), bridge = new Mesh(), C = 0.475, prof = [[-3.98, 0.03], [-3.93, 0.075], [-3.80, 0.112], [-3.36, 0.118], [-3.16, 0.10], [-3.06, 0.088]];
    for (let k = 0; k < 10; k++) {
      const a = 0.91 + k / 10 * TAU, at = M4.mul(M4.rotX(a), M4.move(0, C, 0)); let n = can.n; can.lathe(prof, 0.95, TAU - 0.95, 26, 0.1 + k % 3 * 0.25, 0.9).place(at, n);
      n = glow.n; glow.lathe([[-3.86, 0], [-3.80, 0.05], [-3.6, 0.072], [-3.36, 0.062], [-3.12, 0.034], [-3.04, 0]], 0, TAU, 16, 0.8).place(at, n);
      const p = []; for (let j = 0; j <= 4; j++) { const b = a + 0.25 + j * 0.032; p.push([-3.72, C * Math.cos(b), C * Math.sin(b)]); } bridge.tube(p, 0.024, 0.6, 7);
    }
    add(can, { heat: 0.9, fill: 0.2, weight: 0.85 }); add(glow, { heat: 2.6, fill: 0.1, weight: 0.5 }); add(bridge, { heat: 1.2, fill: 0.22, weight: 0.7 });
    // one turbine for each shaft, tail cone with its struts
    drum([[-2.94, 0.12], [-2.94, 0.37], [-2.74, 0.37], [-2.74, 0.12]], high, { heat: 0.35, fill: 0.14 }, 0.45); row(-2.84, 0.37, 0.60, 58, 0.13, high, { heat: 1.1 });
    drum([[-2.66, 0.12], [-2.66, 0.36], [-2.46, 0.36], [-2.46, 0.12]], low, { heat: 0.2 }, 0.5); row(-2.56, 0.36, 0.63, 71, 0.14, low, { heat: 0.75 });
    add(new Mesh().lathe([[-2.42, 0.35], [-2.24, 0.32], [-1.98, 0.19], [-1.80, 0.05], [-1.76, 0]], 0, TAU, 48, 0.55), { heat: 0.14, fill: 0.17 });
    add(new Mesh().blades({ x: -2.28, r0: 0.33, r1: 0.665, n: 6, c0: 0.22, c1: 0.18, t0: 0, t1: 0, camber: 0, nu: 2, nv: 2, id: 0.3 }), { weight: 0.7, fill: 0.18, heat: 0.12 });
    // afterburner: two rings that hold the flame, and the spray bars of the second pump that glow only in the emergency mode
    const X = -1.62, from = (a, b) => v => clamp((v.ab - a) / (b - a), 0, 1) * 2.0 + v.heat * 0.08; [[0.23, 0, 0.28], [0.49, 0.32, 0.76]].forEach(([r, a, b]) => add(new Mesh().lathe([[X, r - 0.05], [X - 0.10, r], [X, r + 0.05]], 0, TAU, 72, 0.6), { fill: 0.3, weight: 0.9, warm: from(a, b) }));
    const bars = new Mesh(); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, c = Math.cos(a), s = Math.sin(a); bars.tube([[X - 0.18, 0.14 * c, 0.14 * s], [X - 0.18, 0.66 * c, 0.66 * s]], 0.014, 0.2 + k % 3 * 0.2, 5); } add(bars, { fill: 0.3, weight: 0.5, warm: v => v.ab * 0.4 + 2.2 * clamp((v.ab - 0.8) / 0.18, 0, 1) });
    // nozzle leaves, opened by the afterburner, and the end of the fuselage around them
    const petal = new Mesh(), n = 24, P = [[-1.28, 0.77], [-0.96, 0.71], [-0.62, 0.59], [-0.26, 0.61]]; for (let k = 0; k < n; k++) petal.lathe(P, k / n * TAU, (k + 0.93) / n * TAU, 5, 0.1 + k % 5 * 0.17).lathe(P.map(([x, r], i) => [x, r - (i < 3 ? 0.045 : 0.012)]), k / n * TAU, (k + 0.93) / n * TAU, 5, 0.15 + k % 5 * 0.17, 0.6); add(petal, { fill: 0.18, flare: [-1.26, -0.26], warm: v => v.ab * 0.28 });
    shell([[-1.75, 1.00], [-1.1, 0.98], [-0.55, 0.92], [-0.42, 0.895]], [[-1.75, 0.96], [-1.1, 0.94], [-0.55, 0.89], [-0.42, 0.89]], { fill: 0.13, weight: 0.8 }, 0.12);
    // under the compressor the gearbox with the starter, the electric motor that later charges the battery: smooth case, brush covers, cooling pipe
    const side = { turn: () => M4.rotX(-0.62) }, box = [[-0.62, 0.25], [-0.74, 0.27], [-0.88, 0.20], [-0.92, 0], [-0.88, -0.20], [-0.74, -0.27], [-0.62, -0.25]]; add(new Mesh().extrude(box, -4.62, -4.20, 0.3), Object.assign({ fill: 0.2, weight: 0.9 }, side));
    add(new Mesh().lathe([[-5.42, 0], [-5.40, 0.09], [-5.36, 0.13], [-5.20, 0.135], [-5.19, 0.15], [-5.10, 0.15], [-5.09, 0.135], [-4.72, 0.135], [-4.70, 0.16], [-4.62, 0.16]], 0, TAU, 28, 0.6).place(M4.move(0, -0.80, 0)), Object.assign({ fill: 0.26, weight: 0.95 }, side));
    add(new Mesh().tube([[-5.30, -0.90, 0.04], [-5.32, -1.0, 0.07], [-5.20, -1.05, 0.08], [-4.70, -1.05, 0.08], [-4.45, -0.96, 0.06]], 0.045, 0.9, 10).lathe([[-4.20, 0.10], [-3.92, 0.10], [-3.88, 0.06], [-3.88, 0]], 0, TAU, 22, 0.7).place(M4.move(0, -0.79, 0), 55), Object.assign({ fill: 0.23, weight: 0.8 }, side));
    const path = (a, b) => [[-10.9, a[0], b[0], 0], [-9.3, a[1], b[1], 0], [-8.6, a[2], b[2], 0], [-7.4, a[3], b[3], 0], [-6.1, a[4], b[4], 0], [-5.0, a[5], b[5], 0], [-4.1, a[6], b[6], 0.08], [-3.6, a[7], b[7], 1], [-2.9, a[8], b[8], 0.9], [-2.2, a[9], b[9], 0.55], [-1.2, a[10], b[10], 0.45], [-0.3, a[11], b[11], 0.4], [2.6, a[12], b[12], 0.2]];
    return { parts, spin: [1115, 1140, 4.9, 4.6], cam: { c: [-4.75, -0.06, 0], D: 13.4, yaw: -0.52, pit: 0.24, w: 12.4, h: 3.5 }, plume: { x: -0.28, r: 0.56, len: 7.4 },
      air: [{ share: 0.5, p: path([0.45, 0.50, 0.58, 0.46, 0.42, 0.45, 0.47, 0.47, 0.49, 0.44, 0.34, 0.28, 0.34], [0.85, 0.68, 0.69, 0.70, 0.60, 0.58, 0.53, 0.56, 0.60, 0.64, 0.62, 0.54, 0.66]) }, { share: 0.5, p: path([0.10, 0.36, 0.47, 0.20, 0.20, 0.31, 0.41, 0.39, 0.38, 0.30, 0.06, 0.04, 0.05], [0.45, 0.50, 0.58, 0.46, 0.42, 0.45, 0.47, 0.47, 0.49, 0.44, 0.34, 0.28, 0.34]) }],
    };
  };
})();
