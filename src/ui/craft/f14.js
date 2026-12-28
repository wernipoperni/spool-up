// Grumman F-14 Tomcat: the page entry and the cutaway of its General Electric F110-GE-400.
(() => {
  'use strict';
  const { spin, power, some, FLY, END, fuels, rush, jetHear } = PlaneKit;

  // the switch is called ENG CRANK here, and the wings and the cart make steps of their own
  const crank = (k, who, text) => spin([k], 20, 70, who, 'Air from the hose drives the starter turbine.', text, 42).map((q, i) => i === 0 ? Object.assign(q, { do: `${who}: Crank` }) : i === 2 ? Object.assign(q, { oops: [`Press *Crank* again for engine ${k}.`, q.oops[1]] }) : q);

  Planes.f14 = {
    name: 'Grumman F-14 Tomcat', engine: '2 x General Electric F110-GE-400 with afterburner', fact: 'In flight the wings swing by themselves: a computer picks the right angle for every speed.',
    count: 2, sides: ['left', 'right'], pick: 1, auto: 'Start both engines', view: 'beside', warmSet: { fuel1: 1, fuel2: 1 }, noPower: 'The starter has no air yet. The air cart has to run first.',
    views: [['beside', 'Beside the wing', [-6, -11.6]], ['front', 'In front', [13, -2.6]], ['behind', 'Behind', [-19, -7.6]], ['cockpit', 'Cockpit', [5.6, 0]]],
    groups: [
      { title: 'Aircraft', items: [{ c: 'apu', kind: 'toggle', label: 'Air cart', tip: 'A cart beside the aircraft with a small turbine. Brings electricity, and compressed air through a hose.' }, { c: 'canopy', kind: 'toggle', label: 'Canopy', tip: 'Open or shut. You hear it from the cockpit.' }] },
      { title: 'Engine 1, left', items: [{ c: 'starter1', kind: 'push', label: 'Crank', hold: 1 }, { c: 'fuel1', kind: 'guard', label: 'Fuel', tip: 'In the real cockpit you move the throttle from off to idle. That opens the fuel and starts the spark.' }] },
      { title: 'Engine 2, right', items: [{ c: 'starter2', kind: 'push', label: 'Crank', hold: 1 }, { c: 'fuel2', kind: 'guard', label: 'Fuel', tip: 'In the real cockpit you move the throttle from off to idle. That opens the fuel and starts the spark.' }] },
    ],
    levers: [{ c: 'throttle1', label: '1', main: 1 }, { c: 'throttle2', label: '2', main: 1 }, { c: 'sweep', label: 'Wings', down: 1, at: 1, marks: [[0, '20°'], [1, '68°']] }], gate: 0.72, marks: [[0, 'Idle'], [0.72, 'Military'], [1, 'Max']],
    side: [{ c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      ...power('Air cart', 'Switch on the air cart. The Tomcat has no small turbine of its own to start with.', [
        ['Flip the *Air cart* switch.', 'The Tomcat has no small extra engine of its own, which saves weight. So on the aircraft carrier a cart drives up and plugs in a fat air hose and a power cable. Like a fuel truck, except that it brings air.'],
        ['Press nothing, just listen.', 'An electric motor whirrs and turns a small turbine in the cart, then it lights. Only at full speed does enough pressure come through the hose. Like a kettle: it’s on right away, but it takes a while to boil.']]),
      ...crank(2, 'Engine 2', [
        ['Press *Crank* for engine 2.', 'To crank means to turn by force. In the real checklist the right engine goes first. The air from the hose blows on a small wheel, and that turns the heavy core through gears. Nothing burns yet.'],
        ['Wait for 20%, then flip *Fuel* up for engine 2.', 'The fuel is kerosene, and the percentage (N2) is the speed of the inner part. If it comes too early, there’s not enough air, and it flares up like a lighter that’s turned up far too high. Go ahead and press it too early on purpose.'],
        ['Press nothing, it speeds up by itself.', 'A thump, the fire is burning. At 50% the starter lets go and the hiss stops. From then on the engine keeps itself going, like a sled once it tips over the edge of a hill. Idle means it just ticks over.']]),
      ...crank(1, 'Engine 1', [
        ['Press *Crank* for engine 1.', 'Now the left one. The right one already makes its own electricity. One after the other, because one hose only carries air for one engine.'],
        ['Wait for 20%, then flip *Fuel* up for engine 1.', 'Same as before: first air, then fuel, then the spark.'],
        ['Press nothing, it speeds up by itself.', 'Listen to the whistle when both are running. They never turn at quite the same speed, so the tone sways back and forth. Like two people walking side by side: sometimes they step together, sometimes in turn.']]),
    ],
    then: [
      { do: 'Air cart off', how: ['Switch *Air cart* off again.', 'Both are running and need no more help. The crew unplugs the hose and the cable and drives the cart away. Only now do you hear the Tomcat all by itself.'], c: ['apu'], done: s => !s.apu.on },
      { do: 'Wings forward', how: ['Push the *Wings* lever| at the bottom right| up, to 20°.', 'This is what makes the Tomcat special: it can fold its wings back like a bird. That way it fits on the crowded ship. For takeoff it spreads them wide, which gives more lift. It only works once an engine is running and drives the pumps.'], c: ['sweep'], done: s => s.sweep < 0.03 },
      { do: 'Levers past the orange line', how: ['Push both levers| at the bottom right| up, past the orange line.', 'Up to the line is normal full power. Above it comes the afterburner: at the back, more fuel is lit in the hot jet, one ring after the other, from the inside out. Like a gas stove when you keep turning it up. Listen for the short kicks.'], main: 1, done: s => s.engines[0].ab > 0.1 },
      { do: 'Takeoff or Fly-by', how: FLY, act: 1 }, { do: 'Shut down: levers back, fuel off', how: END, main: 1, c: fuels(2), end: 1 }],
    idle: 'Both engines idle. Push the levers past the gate for afterburner.',
    hear: s => {
      const e = s.engines[0], run = some(s, x => x.running), still = s.motion === 'stand' && s.fly === null;
      if (still && s.sweeping) return run ? 'The whine is two hydraulic motors turning long screws. From full back to full forward takes about six seconds.' : 'The wings are driven by hydraulics. They only move once an engine runs.';
      if (s.canopy > 0.01 && s.canopy < 0.99) return 'Compressed gas moves the canopy. With it open, the whine of the engines comes straight in.';
      if (still && run && e.ab < 0.05 && e.n1 > 88 && s.view !== 'front') return 'The slow throb: the two fans turn at almost the same speed, but never quite, so their hum swells and fades.';
      return jetHear(s, { buzz: 74, apu: 'A small jet engine on a cart beside the nose. It makes the compressed air for the starters.', starter: 'The hiss is the air from the hose, the rising whistle is the starter turbine it drives.', tip: n => rush(n / 100 * 8600 / 60 * Math.PI * 0.97, n / 100) });
    },
    dials: [['N1', 'n1', 110, '%', 104.5], ['N2', 'n2', 110, '%'], ['EGT', 'egt', 1040, ' °C']],
    // nose, cockpit, air intake, the glove the wings slide into, nacelle, tailplane, fin seen from above, nozzle, flat tail between the engines
    body: [[10.2, 0], [9.3, 0.28], [7.8, 0.56], [5.8, 0.78], [3.7, 0.88], [3.5, 1.05], [3.2, 2.3], [0.5, 3.42], [-0.2, 3.42], [-1.3, 2.75], [-4.3, 2.45], [-7.0, 4.85], [-8.0, 5.05], [-8.5, 4.95], [-7.5, 2.3],
      [-8.45, 2.5], [-7.2, 2.5], [-3.7, 2.1], [-7.4, 2.1], [-7.5, 1.95], [-8.2, 1.9], [-8.2, 0.9], [-7.0, 0.8], [-8.4, 0.55], [-8.8, 0.3], [-8.8, 0]],
    wing: { pivot: [0, 2.72], pts: [[0.72, 2.3], [-1.85, 9.45], [-2.15, 9.77], [-3.05, 9.72], [-3.25, 3.3], [-2.9, 2.3]], from: 0, to: 48 },
    pods: [-1.4, 1.4].map(y => ({ x: -1.9, y, w: 1.1, l: 6.3 })), box: [15, -22, 13.6], tail: null,
    pass: [1000, 50, 250, 1100], // fly-by: km/h, metres, slowest, fastest
    fly: 'Low, wings swept back, full afterburner: 1,000 km/h, 50 m up, right past you. First you see it, then you hear it.', speed: 1,
    boom: ['Mach 1.2. It is faster than its own sound, so you hear nothing yet.', 'That was the bang: the wall of air it drags along has just swept over you.', 'The roar only comes behind it. What still rumbles is the bang, coming back from the hills.'],
    away: { runway: [400, 55], reach: 1350, size: 3.1, turn: 0.28 },
  };

  // Slim and long: three fan stages, a short hot core, then the long empty tail pipe that only the Tomcat's version has,
  // so that the nozzle ends where the older engine's did.
  Models.f14 = () => {
    const { kit, CUT0, R0, R1 } = ModelKit, { TAU, mix, clamp, M4, Mesh } = Geo, { parts, add, shell, row, drum, pipes, fire, low, high } = kit();
    const outO = [[-4.05, 0.78], [-4.0, 0.86], [-3.88, 0.86], [-3.84, 0.80], [-2.72, 0.80], [-2.68, 0.88], [-2.56, 0.88], [-2.5, 0.82], [-1.2, 0.84], [-0.2, 0.86], [-0.16, 0.92], [-0.06, 0.92], [-0.02, 0.86], [1.42, 0.86], [1.46, 0.92], [1.56, 0.92], [1.6, 0.86], [2.86, 0.86], [2.9, 0.93], [3.02, 0.93]], outI = outO.map(([x], k) => [x, x < -2.6 ? 0.755 : x < -1 ? 0.775 : 0.81]);
    shell(outO, outI, { fill: 0.17 }, 0.30);
    // front frame, nose cone, three fan stages with their guide vanes
    add(new Mesh().blades({ x: -3.86, r0: 0.23, r1: 0.755, n: 18, c0: 0.18, c1: 0.2, t0: 0.02, t1: 0.06, camber: 0.02, nu: 3, nv: 4, a0: R0, a1: R1, id: 0.2 }), { weight: 0.6, fill: 0.14 });
    drum([[-4.18, 0], [-4.1, 0.09], [-3.95, 0.18], [-3.76, 0.24]], null, { fill: 0.2 }, 0.2);
    drum([[-3.74, 0.25], [-3.2, 0.33], [-2.66, 0.39], [-2.66, 0.16]], low, {}, 0.4);
    [[-3.56, 0.27, 32, 0.30, 0.42], [-3.18, 0.33, 40, 0.24, 0.48], [-2.84, 0.375, 46, 0.20, 0.52]].forEach(([x, r, n, c, t], k) => add(new Mesh().blades({ x, r0: r, r1: 0.745, n, c0: c * 0.85, c1: c, t0: t, t1: 1.05, camber: 0.1, nu: 4, nv: 7, id: 0.1 + k * 0.2 }), { turn: low, fill: 0.24 - k * 0.01, weight: 0.75, blur: k ? 0 : 1 }));
    [[-3.38, 0.31, 42], [-3.01, 0.355, 48], [-2.62, 0.39, 54]].forEach(([x, r, n], k) => add(new Mesh().blades({ x, r0: r, r1: 0.75, n, c0: 0.12, c1: 0.12, t0: -0.35, t1: -0.25, a0: R0, a1: R1, nv: 3, nu: 3, id: 0.2 + k * 0.1 }), { weight: 0.45, fill: 0.13 }));
    // core: case, nine compressor stages, burner, one high and two low pressure turbine stages
    const caseO = [[-2.46, 0.60], [-2.3, 0.62], [-1.7, 0.57], [-1.28, 0.49], [-1.1, 0.545], [-0.72, 0.555], [-0.4, 0.58], [-0.1, 0.61], [0.12, 0.60]];
    shell(caseO, caseO.map(([x, r], k) => [x, r - (k ? 0.04 : 0.01)]), { fill: 0.15 }, 0.50);
    pipes([[-2.05, 0.64, 2.7], [-1.62, 0.60, 3.4], [-1.18, 0.575, 2.4], [-0.55, 0.61, 3.6]]);
    drum([[-2.36, 0.16], [-2.36, 0.36], [-1.32, 0.42], [-1.32, 0.16]], high, {}, 0.35);
    for (let k = 0; k < 9; k++) { const t = k / 8; row(mix(-2.29, -1.38, t), mix(0.36, 0.42, t), mix(0.575, 0.475, t), 36 + k * 3, 0.085, high); }
    drum([[-3.7, 0.075], [0.1, 0.075]], low, { fill: 0.24 }, 0.6);
    const chO = [[-1.24, 0.41], [-1.2, 0.49], [-1.04, 0.51], [-0.82, 0.49], [-0.74, 0.45]], chI = [[-1.24, 0.41], [-1.2, 0.33], [-1.04, 0.31], [-0.82, 0.34], [-0.74, 0.38]];
    add(new Mesh().lathe(chO, R0 - 0.2, R1 + 0.2, 80, 0.2, 0.8).lathe(chI, R0 - 0.2, R1 + 0.2, 80, 0.25, 0.8), { heat: 1, fill: 0.2 });
    fire(-0.99, 0.41, 0.18, 0.066);
    drum([[-0.69, 0.16], [-0.69, 0.385], [-0.5, 0.385], [-0.5, 0.16]], high, { heat: 0.35, fill: 0.14 }, 0.45); row(-0.6, 0.385, 0.53, 40, 0.12, high, { heat: 1.1 });
    drum([[-0.42, 0.16], [-0.42, 0.37], [0.06, 0.355], [0.06, 0.16]], low, { heat: 0.12 }, 0.5); row(-0.32, 0.37, 0.555, 44, 0.11, low, { heat: 0.6 }); row(-0.07, 0.36, 0.565, 44, 0.11, low, { heat: 0.4 });
    add(new Mesh().lathe([[0.12, 0.36], [0.35, 0.335], [0.65, 0.22], [0.92, 0.05], [0.95, 0]], 0, TAU, 48, 0.55), { heat: 0.12, fill: 0.17 });
    // chutes that fold cold and hot stream into each other, then the long pipe with its cooling liner
    add(new Mesh().blades({ x: 0.30, r0: 0.45, r1: 0.73, n: 20, c0: 0.34, c1: 0.2, t0: 0, t1: 0, camber: 0, nu: 2, nv: 2, id: 0.3 }), { weight: 0.6, fill: 0.16, heat: 0.12 });
    shell([[0.55, 0.79], [2.95, 0.79]], [[0.55, 0.772], [2.95, 0.772]], { fill: 0.1, weight: 0.5, warm: v => v.ab * 0.30 }, 0.15);
    const seams = new Mesh(); for (let k = 0; k < 11; k++) seams.lathe([[0.72 + k * 0.21, 0.771], [0.735 + k * 0.21, 0.755], [0.75 + k * 0.21, 0.771]], R0, R1, 72, 0.1 + k % 2 * 0.4); add(seams, { fill: 0.12, weight: 0.35, warm: v => v.ab * 0.30 });
    // afterburner: pilot ring, middle ring, outer gutters light one after the other, as in the sound
    const X = 1.72, from = (a, b) => v => clamp((v.ab - a) / (b - a), 0, 1) * 1.9 + v.heat * 0.08, ring = r => new Mesh().lathe([[X, r - 0.042], [X - 0.08, r], [X, r + 0.042]], 0, TAU, 72, 0.6);
    add(ring(0.20), { fill: 0.3, weight: 0.8, warm: from(0, 0.16) }); add(ring(0.42), { fill: 0.3, weight: 0.8, warm: from(0.16, 0.44) });
    const gut = new Mesh(), bars = new Mesh();
    for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, c = Math.cos(a), s = Math.sin(a); gut.tube([[X, 0.47 * c, 0.47 * s], [X + 0.03, 0.74 * c, 0.74 * s]], 0.030, 0.2 + k % 2 * 0.3, 5); if (k % 2) bars.tube([[X - 0.24, 0.12 * c, 0.12 * s], [X - 0.24, 0.755 * c, 0.755 * s]], 0.011, 0.2 + k % 3 * 0.2, 5); }
    add(gut, { fill: 0.28, weight: 0.7, warm: from(0.44, 1) }); add(bars, { fill: 0.3, weight: 0.4, warm: v => v.ab * 0.8 });
    // nozzle that narrows and widens again, moved by rods all around
    const petal = new Mesh(), n = 24, P = [[3.0, 0.90], [3.36, 0.79], [3.66, 0.66], [4.2, 0.76]]; for (let k = 0; k < n; k++) petal.lathe(P, k / n * TAU, (k + 0.93) / n * TAU, 5, 0.1 + (k % 5) * 0.17).lathe(P.map(([x, r], i) => [x, r - (i < 3 ? 0.05 : 0.012)]), k / n * TAU, (k + 0.93) / n * TAU, 5, 0.15 + (k % 5) * 0.17, 0.6);
    add(petal, { fill: 0.18, flare: [3.02, 4.2], warm: v => v.ab * 0.28 });
    const rods = new Mesh(); for (let k = 0; k < 10; k++) { const a = R0 + 0.16 + k * 0.52, c = Math.cos(a), s = Math.sin(a); if (a < R1) rods.tube([[2.05, 0.92 * c, 0.92 * s], [2.62, 0.925 * c, 0.925 * s]], 0.036, 0.5, 8).tube([[2.6, 0.925 * c, 0.925 * s], [3.12, 0.90 * c, 0.90 * s]], 0.016, 0.8, 6); } add(rods, { fill: 0.24, weight: 0.7 });
    // gearbox slung under the case, in front of it the starter turbine with the pipe the hose is plugged into
    const box = [[-0.86, 0.34], [-0.98, 0.36], [-1.12, 0.26], [-1.16, 0], [-1.12, -0.26], [-0.98, -0.36], [-0.86, -0.34]]; add(new Mesh().extrude(box, -2.32, -1.72, 0.3), { fill: 0.2, weight: 0.9 });
    add(new Mesh().lathe([[-2.72, 0], [-2.72, 0.12], [-2.66, 0.155], [-2.42, 0.155], [-2.32, 0.10]], 0, TAU, 26, 0.6).place(M4.move(0, -1.02, 0.14)), { fill: 0.25, weight: 0.9 });
    add(new Mesh().lathe([[-1.72, 0.13], [-1.40, 0.13], [-1.36, 0.09], [-1.36, 0]], 0, TAU, 26, 0.7).place(M4.move(0, -1.0, 0.16)).lathe([[-1.72, 0.10], [-1.5, 0.10], [-1.5, 0]], 0, TAU, 22, 0.4), { fill: 0.22, weight: 0.8 });
    add(new Mesh().tube([[-2.56, -1.10, 0.18], [-2.56, -1.22, 0.24], [-2.44, -1.31, 0.29], [-2.2, -1.33, 0.31], [-1.75, -1.33, 0.32]], 0.065, 0.9, 12).tube([[-1.80, -1.33, 0.32], [-1.70, -1.33, 0.32]], 0.10, 0.5, 14), { fill: 0.24, weight: 0.8 });
    return {
      parts, spin: [860, 1480, 4.9, 4.5], cam: { c: [0.45, -0.12, 0], D: 12.4, yaw: -0.56, pit: 0.25, w: 10.0, h: 3.4 }, plume: { x: 4.2, r: 0.68, len: 7.0 },
      air: [
        { share: 0.42, p: [[-5.3, 0.62, 0.98, 0], [-4.0, 0.48, 0.75, 0], [-2.55, 0.64, 0.75, 0], [-1.2, 0.60, 0.76, 0], [0.1, 0.63, 0.78, 0.05], [1.6, 0.55, 0.74, 0.2], [3.6, 0.42, 0.62, 0.3], [6.9, 0.50, 0.82, 0.15]] },
        { share: 0.58, p: [[-5.3, 0.28, 0.75, 0], [-4.0, 0.22, 0.58, 0], [-2.5, 0.40, 0.58, 0], [-1.35, 0.43, 0.48, 0.1], [-1.0, 0.36, 0.46, 1], [-0.6, 0.39, 0.52, 0.95], [0.1, 0.37, 0.56, 0.6], [1.0, 0.14, 0.62, 0.45], [3.6, 0.05, 0.58, 0.4], [6.9, 0.05, 0.62, 0.25]] }],
    };
  };
})();
