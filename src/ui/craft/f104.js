// Lockheed F-104G Starfighter: page entry and the cutaway of its General Electric J79, with the cool air that flows around the engine and makes it howl.
(() => {
  'use strict';
  const { pc, FLY, END, fuels, elsewhere } = PlaneKit, IDLE = 67, fine = v => (v < 9.95 ? v.toFixed(1) : Math.round(v)) + '%', one = s => s.engines[0];

  const hear = s => {
    const e = one(s), high = s.tone === 1;
    if (e.hot > 0.3) return 'Hot start: the fuel came before there was enough air. Flames shoot out of the back.';
    if (s.fly !== null) return s.howl > 0.3 ? s.fly < 0.44 ? 'Almost nothing yet. The howl comes out of the back, so an approaching Starfighter is quiet.' : 'There it is, the Starfighter howl. It’s strongest behind the aircraft, and it drops in pitch because the aircraft flies away from you.' : e.ab > 0.1 ? 'Full afterburner. At this power it roars and doesn’t howl.' : 'No howl at this power. It needs part throttle.';
    if (s.howl > 0.3) return s.view === 'cockpit' ? 'The howl, but dulled. It’s made at the other end of the aircraft.' : high ? 'The howl has jumped to a second, higher note. A little more power and it’s gone.' : 'The howl: cool air that flowed around the engine meets the hot exhaust in the nozzle, and the mix starts to sing. More power makes it climb.';
    if (e.ab > 0.1) return elsewhere(s) || 'Afterburner. No cool air wraps this jet, so it tears at the air with bare, hard shocks.';
    if (e.lit && !e.running) return e.n2 < 40 ? 'The fire is burning. The rising whistles are the rows of blades, one note for each row.' : 'The cart has let go. The engine pulls itself up now, faster and faster.';
    if (e.starter) return s.blows ? 'The hiss is the air from the hose. It drives a small turbine on the engine, and that turns the shaft.' : 'The cart winds up. Its air valve opens when it’s at full speed.';
    if (e.lit && e.n1 > 88) return 'Full dry power: a hard hissing roar, and the whistle has only one note left.';
    if (e.lit && e.n2 > 72) return 'The whistle climbs with the engine. The howl waits between about 82 and 89%.';
    if (e.lit) return 'Idle: a thin, sharp whistle made of several notes. Each one is a row of blades in the compressor.';
    if (e.n2 > 2) return 'No fire anymore. You hear the bare rows of blades, slower and slower, for more than half a minute.';
    return s.apu.on ? 'The air cart, a small gas turbine on wheels. It idles until somebody asks for air.' : 'Cold and dark. Nothing turns.';
  };

  Planes.f104 = {
    name: 'Lockheed F-104G Starfighter', engine: '1 x General Electric J79 with afterburner', fact: 'It howls at part throttle. And the front edge of its wings is thinner than half a millimeter.',
    count: 1, sides: [''], pick: 0, auto: 'Start the engine', view: 'beside', warmSet: { fuel1: 1 }, quit: ['apu'], noPower: 'No air. The cart has to run first.',
    views: [['beside', 'Beside the wing', [-4.2, -7.4]], ['front', 'In front', [11.2, -2.4]], ['behind', 'Behind', [-15.2, -5.6]], ['cockpit', 'Cockpit', [4.6, 0]]],
    groups: [
      { title: 'Aircraft', items: [{ c: 'apu', kind: 'toggle', label: 'Air cart', tip: 'A small gas turbine on wheels. It blows air through a hose into the aircraft. The Starfighter can’t start without it.' }] },
      { title: 'Engine', items: [{ c: 'starter1', kind: 'push', label: 'Start', hold: 1, tip: 'Asks the cart for air. The air goes off by itself at about 40%.' }, { c: 'fuel1', kind: 'guard', label: 'Fuel', tip: 'In the real cockpit you move the throttle from off to idle. That opens the fuel and turns on the igniters.' }] },
    ],
    levers: [{ c: 'throttle1', label: 'Throttle', main: 1 }], gate: 0.72, burner: 'afterburner', marks: [[0, 'Idle'], [0.34, 'Howl'], [0.72, 'Dry'], [1, 'Max']],
    side: [{ c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      { do: 'Air cart on', how: ['Flip *Air cart*.', 'The Starfighter has nothing on board that could turn its engine. So a cart drives up with a small gas turbine and plugs in a fat hose. All it does is blow, like the air pump at a gas station.'], c: ['apu'], done: (s, u) => u.apu || one(s).running, ask: 'Switch on the air cart. The Starfighter can’t start alone.' },
      { do: 'Wait until the cart idles', how: ['Press nothing, just listen.', 'The little turbine starts up and then hums on several notes at once. It takes a break until somebody asks for air.'], ready: () => false, done: s => s.apu.ready || one(s).running, now: s => pc(s.apu.n), bar: s => s.apu.n / 43, busy: s => `The cart starts up, ${pc(s.apu.n)}.` },
      { do: 'Start', how: ['Press *Start*.', 'Now the cart screams up to full speed, and only then does the air shoot through the hose. It hits a small turbine at the front of the engine, and that turns the big shaft. Like blowing on a pinwheel that’s connected to a truck wheel.'], c: ['starter1'], done: s => one(s).starter || one(s).lit, ready: s => one(s).starter || one(s).lit || one(s).n2 < 35, busy: s => `Still too fast for the starter, ${pc(one(s).n2)}. Let it run down first.`, ask: 'Press Start. The cart will speed up and send its air.' },
      { do: 'Fuel at 10%', how: ['Wait for 10%, then flip *Fuel* up.', 'The percentage is the speed of the engine’s one shaft. Pilots moved the throttle around a corner here, from off to idle. That opens the fuel and turns on two igniters. Too early means too little air, and the fire shoots out of the back.'], c: ['fuel1'], ready: s => one(s).n2 >= 10 || one(s).lit, now: s => fine(one(s).n2), bar: s => one(s).n2 / 10, busy: s => s.blows ? `The air turns the engine. Fuel goes in at 10%, now ${fine(one(s).n2)}.` : `The cart winds up first, ${pc(s.apu.n)}. Then the air comes.`, done: s => one(s).fuel, ask: 'Fuel on.' },
      { do: 'Wait for idle', how: ['Press nothing, it speeds up by itself.', 'Listen to the whistles as they climb. Each row of blades sings its own note, and there are 17 rows one behind the other. At about 40% the air goes off, and the engine runs up the rest alone. At 67% it idles, which means it just ticks over.'], oops: ['Press *Start* again.', 'The air went off too early. The fire is still too weak to turn the heavy shaft alone.'],
        c: ['starter1'], ready: s => { const e = one(s); return e.lit && !e.starter && !e.running && e.n2 < 35; }, ask: 'The air went off too early. Press Start again.', done: s => one(s).running, now: s => pc(one(s).n2), bar: s => one(s).n2 / IDLE, busy: s => { const e = one(s); return !e.lit ? 'Fuel is in, waiting for the flame.' : e.starter ? `It burns. The air still helps, ${pc(e.n2)} of ${IDLE}%.` : `The air is off, it speeds up by itself. ${pc(e.n2)} of ${IDLE}%.`; } },
    ],
    then: [
      { do: 'Air cart off', how: ['Flip *Air cart* off.', 'The crew pulls the hose and drives the cart away. Now you hear the engine alone: a thin, sharp whistle.'], c: ['apu'], done: s => !s.apu.on },
      { do: 'Lever to the howl', how: ['Push the *Throttle* lever| at the bottom right| slowly up to *Howl*.', 'At 82% it suddenly starts to howl, and the note climbs with the engine. At 87% it jumps to a higher one, and at about 89% it’s gone. It’s made in the nozzle, where cool air from around the engine runs into the hot exhaust. Like blowing across a bottle, only that one blows with a few thousand horsepower.'], main: 1, done: s => s.howl > 0.5 },
      { do: 'Takeoff or Fly-by', how: [FLY[0], 'Fly-by: it comes fast at part throttle and almost without a sound. The howl follows when it’s already past you. Takeoff: you stand beside the runway, full afterburner, no howl.'], act: 1 },
      { do: 'Shut down: lever back, fuel off', how: ['Lever all the way down, then *Fuel* off. Or simply press *Shut down*.', END[1]], main: 1, c: fuels(1), end: 1 },
    ],
    idle: 'The engine idles. Push the lever slowly up to the howl.', hear,
    dials: [['RPM', 'n2', 110, '%', 103.5], ['Nozzle', 'nozzle', 100, '%'], ['EGT', 'egt', 800, ' °C']],
    // probe, needle nose, intakes, the tiny wing, the tailplane that sits on top of the fin, nozzle
    body: [[9.1, 0], [9.1, 0.03], [7.5, 0.06], [7.3, 0.17], [6.0, 0.42], [4.6, 0.58], [2.7, 0.66], [2.6, 0.86], [2.2, 0.95], [0.4, 1.0], [-0.1, 1.0], [-1.28, 3.16], [-1.40, 3.31], [-2.95, 3.31], [-3.85, 0.95], [-5.4, 0.80], [-6.05, 0.70], [-6.5, 1.72], [-6.65, 1.82], [-7.55, 1.82], [-7.70, 0.46], [-7.85, 0.42], [-7.85, 0]],
    pods: [{ x: -2.6, y: 0, w: 0.86, l: 5.2 }], box: [12.6, -17.6, 11.0], tail: null,
    pass: [600, 60, 330, 1100], // fly-by: km/h, metres, slowest, fastest
    fly: 'Fast, at part throttle: 600 km/h, 60 m above you. The howl comes when it’s already past.', speed: 0.40,
    away: { runway: [380, 48], reach: 1250, size: 3.6, turn: 0.24 },
  };

  // --- General Electric J79 in the tail of the Starfighter ---
  // One shaft carries all 17 compressor stages and all three turbine stages. The first vanes can be turned: rings around the case move them, all at once.
  Models.f104 = () => {
    const { kit, R0, R1 } = ModelKit, { TAU, mix, clamp, M4, Mesh } = Geo, { parts, add, shell, row, drum, pipes, high } = kit(), t17 = k => mix(-3.62, -1.22, Math.pow(k / 16, 0.86));
    // the fuselage around it, and between the two the gap for the cool air
    shell([[-4.55, 0.99], [-3.6, 1.03], [-3.1, 1.03]], [[-4.55, 0.96], [-3.6, 1.0], [-3.1, 1.02]], { fill: 0.12, weight: 0.8 }, 0.12);
    shell([[1.35, 1.03], [2.3, 1.01], [3.1, 0.96], [3.42, 0.93]], [[1.35, 1.02], [2.3, 0.98], [3.1, 0.93], [3.42, 0.92]], { fill: 0.12, weight: 0.8 }, 0.12);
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
    // in front, under the cone, the small air turbine that starts it; under the case the gearbox it drives
    const side = { turn: () => M4.rotX(-0.62) }, box = [[-0.72, 0.24], [-0.83, 0.26], [-0.96, 0.19], [-1.0, 0], [-0.96, -0.19], [-0.83, -0.26], [-0.72, -0.24]]; add(new Mesh().extrude(box, -2.36, -1.72, 0.3), Object.assign({ fill: 0.2, weight: 0.9 }, side));
    add(new Mesh().lathe([[-2.86, 0], [-2.85, 0.10], [-2.80, 0.165], [-2.62, 0.175], [-2.56, 0.12], [-2.36, 0.12]], 0, TAU, 30, 0.6).place(M4.move(0, -0.88, 0)), Object.assign({ fill: 0.26, weight: 0.95 }, side));
    add(new Mesh().tube([[-2.72, -0.98, 0.04], [-2.74, -1.12, 0.09], [-2.64, -1.22, 0.13], [-2.40, -1.25, 0.15], [-1.95, -1.25, 0.15]], 0.06, 0.9, 12).tube([[-2.0, -1.25, 0.15], [-1.90, -1.25, 0.15]], 0.09, 0.5, 14), Object.assign({ fill: 0.24, weight: 0.8 }, side));
    add(new Mesh().lathe([[-1.72, 0.10], [-1.42, 0.10], [-1.38, 0.06], [-1.38, 0]], 0, TAU, 22, 0.7).place(M4.move(0, -0.88, 0)), Object.assign({ fill: 0.22, weight: 0.8 }, side));

    return {
      parts, spin: [781, 781, 4.8, 4.8], cam: { c: [0.15, -0.06, 0], D: 13, yaw: -0.52, pit: 0.24, w: 10.6, h: 3.5 }, plume: { x: 3.55, r: 0.60, len: 7.0 },
      air: [ // the cool air passes the engine on the outside and meets the hot jet in the nozzle
        { share: 0.24, p: [[-5.4, 0.86, 1.10, 0], [-4.4, 0.82, 0.95, 0], [-3.0, 0.86, 0.98, 0], [-1.2, 0.80, 0.98, 0], [0.9, 0.87, 0.99, 0], [2.4, 0.86, 0.97, 0], [3.1, 0.80, 0.90, 0], [3.8, 0.62, 0.72, 0.12], [6.6, 0.62, 0.86, 0.1]] },
        { share: 0.76, p: [[-5.4, 0.20, 0.82, 0], [-4.2, 0.22, 0.68, 0], [-3.6, 0.31, 0.66, 0], [-2.8, 0.42, 0.63, 0], [-1.2, 0.52, 0.575, 0.08], [-0.7, 0.42, 0.66, 1], [0.0, 0.44, 0.66, 0.95], [0.6, 0.42, 0.69, 0.65], [1.5, 0.10, 0.70, 0.5], [2.7, 0.05, 0.68, 0.45], [3.3, 0.04, 0.55, 0.4], [6.6, 0.05, 0.62, 0.2]] }],
    };
  };
})();
