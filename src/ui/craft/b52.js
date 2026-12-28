// Boeing B-52H Stratofortress: page entry with the cart start, and the cutaway of its TF33 beside its twin in the common pod.
(() => {
  'use strict';
  const { pc, some, least, weak, spin, FLY, END, jetHear } = PlaneKit, FUEL = 14, IDLE = 60, HELP = 36, REST = [1, 2, 3, 6, 7, 8]; // N2 for fuel, at idle, below which it still needs the starter; the six that start on the air of the others
  const seen = { burn: 0 }; // the drawing cannot ask whether the cartridge of the engine it shows burns, so the page tells it

  // By hand you choose: cartridges or the cart with the hose. The button that starts by itself takes the cartridges, as the crews do when it has to be quick.
  const alert = () => document.querySelector('#auto').textContent === 'Stop', rest = s => REST.map(k => s.engines[k - 1]), up = s => some(s, e => e.running);

  const hear = s => {
    const e = s.engines.reduce((a, b) => b.n1 > a.n1 ? b : a), shown = +(document.querySelector('#which').textContent.match(/\d/) || [5])[0], t = s.engines.find(x => x.lit && !x.running), six = rest(s); seen.burn = s.engines[shown - 1].burst;
    if (some(s, x => x.hot > 0.3)) return jetHear(s, {});
    if (s.fly !== null) return s.fly < 0.45 ? 'The scream comes first. It’s the second row of fan blades, and it goes out to the front.' : 'It’s past you. The scream drops and fades, and now eight jets roar.';
    if (s.view === 'runway' && s.motion !== 'stand') return s.place[0] < 800 ? 'The scream comes toward you, and it sounds higher than it is because the plane chases its own sound.' : 'Now the fans point away from you. What’s left is a wide, dirty roar.';
    if (some(s, x => x.burst > 0.4)) return 'A bang, then the hard hiss: a block of solid fuel burns off and blows its gas onto the starter turbine. The whistle inside it is the engine speeding up.';
    if (six.some(x => x.starter)) return s.apu.on ? 'The hose blows, and six engines wind up. Every whistle is one of them, none at the same pitch.' : 'Engines 4 and 5 run faster now and blow the other six up. Every rising whistle is one engine.';
    if (some(s, x => x.starter)) return s.blows ? 'The hiss is the air from the hose. It drives a small turbine on the engine, and that turns the inner shaft.' : 'The cart speeds up before it sends its air.';
    if (t) return 'The low growl is the young flame, the rising whistle is the first row of blades behind the fan.';
    if (e.lit && e.n1 > 80) return s.view === 'front' ? 'The scream: a row of 32 fan blades that turns up to 100 times a second. The rasp below it comes from blade tips that are faster than sound.' : s.view === 'cockpit' ? 'The engines hang far behind you. In here you get the low end of eight jets and the wind of the cabin fans.' : 'Eight jets side by side, none quite like the next. That’s why the roar never holds still.';
    if (e.lit && e.n1 > 45) return 'The whistle climbs with the fan. It’s so loud because the fan sits right up front, with vanes in its way and next to no lining.';
    if (s.engines.every(x => x.running)) return 'Idle: eight whistles close together, no two at the same pitch. They rub against each other, and the sound shivers.';
    if (e.lit) return 'Idle: a clear whistle from the fan, and higher copies of it on top.';
    if (e.n2 > 2) return 'No fire anymore. The shafts run down, and each whistle sinks at its own pace.';
    return s.apu.on ? 'The air cart, a small gas turbine on wheels. It idles until somebody asks for air.' : 'Cold and dark. Nothing turns.';
  };

  Planes.b52 = {
    name: 'Boeing B-52H Stratofortress', engine: '8 x Pratt & Whitney TF33-P-3', fact: 'The youngest one left the factory in 1962. When it has to be quick, the crew starts it with two cartridges of solid fuel.',
    count: 8, sides: ['far left', 'left outer pod', 'left inner pod', 'inner left', 'inner right', 'right inner pod', 'right outer pod', 'far right'], pick: 3, auto: 'Cart start', view: 'front', warmSet: { fuel1: 1, fuel4: 1, fuel5: 1, fuel8: 1 }, quit: ['apu', 'charge'],
    noPower: 'Nothing can turn it yet. Load the cartridges or switch on the air cart.',
    views: [['front', 'In front', [31, -5]], ['beside', 'Beside engine 1', [5, -31]], ['behind', 'Behind', [-40, -22]], ['cockpit', 'Cockpit', [20.4, 0]]],
    groups: [
      { title: 'Start with', items: [{ c: 'charge', kind: 'toggle', label: 'Cartridges', tip: 'A cartridge of solid fuel in the starters of engines 4 and 5. The battery fires it when you press Start. Leave the air cart off.' }, { c: 'apu', kind: 'toggle', label: 'Air cart', tip: 'A small gas turbine on wheels that blows air through a hose. The B-52 has no such turbine on board.' }] },
      ...[[1, 'Engines 1 to 3', 'Three engines at once, with air from the ones that already run.'], [4, 'Engine 4'], [5, 'Engine 5'], [8, 'Engines 6 to 8', 'Three engines at once, with air from the ones that already run.']].map(([k, title, tip]) => ({ title, items: [{ c: 'starter' + k, kind: 'push', label: 'Start', hold: 1, tip }, { c: 'fuel' + k, kind: 'guard', label: 'Fuel' }] })),
    ],
    levers: [1, 2, 3, 4, 5, 6, 7, 8].map(k => ({ c: 'throttle' + k, label: '' + k, main: 1 })), marks: [[0, 'Idle'], [1, 'Takeoff']],
    side: [{ c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      { do: 'Cartridges or air cart', how: ['Flip *Cartridges*, or *Air cart* if you like it calmer.', 'The B-52 can’t start alone. Normally a cart on the ground blows air into it. If there’s no cart or no time, cartridges do the job: a block of about 8 pounds of solid fuel for each of two engines, like the motor of a small rocket.'],
        get c() { return alert() ? ['charge'] : ['charge', 'apu']; }, done: s => s.charge || s.apu.on || up(s), ask: 'Load the cartridges, or switch on the air cart.' },
      { do: 'Ready to blow', how: ['Press nothing.', 'The cartridges are ready at once. The cart needs a few seconds until its little turbine runs by itself.'], ready: () => false, done: s => s.apu.ready || up(s), now: s => pc(s.apu.n), bar: s => s.apu.n / 50, busy: s => `The air cart starts up, ${pc(s.apu.n)}.` },
      ...spin([4, 5], FUEL, IDLE, 'Engines 4 and 5', 'They go first.', [
        ['Press *Start* for engine 4 and engine 5.', 'The two next to the body. With cartridges you hear a bang, then a hard hiss and lots of smoke: the hot gas hits a small turbine on the engine, like a firecracker under a pinwheel. With the cart it’s only air.'],
        [`Wait for ${FUEL}%, then flip *Fuel* up for 4 and 5.`, 'The percentage (N2) is the speed of the inner shaft. First enough air has to flow, then the fuel goes in and eight flames catch. The cartridge is quick, so don’t blink.'],
        ['Press nothing, they speed up by themselves.', 'At 60% they idle. That means they keep themselves running, but hardly push yet.']], HELP).map((q, k) => k ? q : Object.assign(q, { ask: 'Engines 4 and 5: press Start.', ready: s => [3, 4].every(k => { const x = s.engines[k]; return x.starter || x.lit || x.n2 < HELP * 1.17 && !(x.spent && !s.apu.on); }), busy: s => !s.apu.on && [3, 4].some(k => s.engines[k].spent && !s.engines[k].lit) ? `The cartridge burned off without fuel. The crew loads a new one when the engine stands still, N2 ${pc(least(s, [4, 5]))}.` : `Engines 4 and 5: still too fast for the starter, N2 ${pc(least(s, [4, 5]))}.` })),
      { do: 'The other six: Start', how: ['Press *Start* for engines 1 to 3 and for 6 to 8.', 'Engines 4 and 5 can now do what the cart does: blow. They run up to about 70% and send air to all the others through pipes in the wing. Like lighting six candles with the first two.'], c: ['starter1', 'starter8'],
        done: s => rest(s).every(e => e.starter || e.lit), ready: s => !some(s, e => e.burst > 0.02) && rest(s).every(e => e.starter || e.lit || e.n2 < HELP * 1.1), busy: s => some(s, e => e.burst > 0.02) ? 'Engines 4 and 5 idle. The cartridges burn out, then it’s the others’ turn.' : 'The other six still turn too fast for the starters. Let them run down first.', ask: 'The other six: press both Start buttons.' },
      { do: `The other six: Fuel at ${FUEL}%`, how: [`Wait for ${FUEL}%, then flip both *Fuel* switches up.`, 'Six engines wind up at once, and none of them is as fast as the next. B-52 crews do it like this too: air for all, then fuel for each one as soon as it turns fast enough.'], c: ['fuel1', 'fuel8'],
        ready: s => least(s, REST) >= FUEL || rest(s).every(e => e.lit), done: s => rest(s).every(e => e.fuel), now: s => pc(least(s, REST)), bar: s => least(s, REST) / FUEL, busy: s => `The air turns six engines. Fuel goes in at ${FUEL}% N2, now ${pc(least(s, REST))}.`, ask: 'The other six: fuel on.' },
      { do: 'Wait for all eight', how: ['Press nothing, listen to the choir.', 'One whistle after the other climbs up and joins in. At the end they’re close together but never equal, and that makes the sound shiver.'], oops: ['Press the two *Start* buttons again.', 'The air went off too early. The young fires are still too weak to turn the heavy shafts alone.'],
        ready: s => weak(s, REST, HELP).length > 0, want: s => [...new Set(weak(s, REST, HELP).map(k => k < 4 ? 'starter1' : 'starter8'))], c: ['starter1', 'starter8'], ask: 'The air went off too early. Press Start again.', done: s => s.engines.every(e => e.running), now: s => pc(least(s, REST)), bar: s => least(s, REST) / IDLE,
        busy: s => rest(s).some(e => !e.lit) ? 'Fuel is in, waiting for the flames.' : rest(s).some(e => e.starter) ? `All six burn. The air still helps, N2 ${pc(least(s, REST))} of ${IDLE}%.` : `They speed up by themselves, N2 ${pc(least(s, REST))} of ${IDLE}%.` },
    ],
    then: [
      { do: 'Air cart off', how: ['If you used it, flip *Air cart* off.', 'The crew pulls the hose and drives the cart away. Now you hear the B-52 alone.'], c: ['apu'], done: s => !s.apu.on },
      { do: 'Eight levers up', how: ['Push the levers| at the bottom right| up. They all move together. The up arrow key works too.', 'One lever for each engine, eight in a row. The higher you push, the higher the scream. Stand in front for that, and behind for the roar.'], main: 1, done: s => s.engines[3].n1 > 90 },
      { do: 'Takeoff or Fly-by', how: FLY, act: 1 }, { do: 'Shut down: levers back, fuel off', how: END, main: 1, c: ['fuel1', 'fuel4', 'fuel5', 'fuel8'], end: 1 }],
    idle: 'All eight idle. Push the levers with the mouse or the arrow keys.', hear,
    dials: [['N1', 'n1', 110, '%', 103], ['N2', 'n2', 110, '%'], ['EGT', 'egt', 700, '°']],
    // slim body, wing with the fixed tanks near the tips, tailplane: span and length published, the wing worked out from its area, taper and sweep
    body: [[23, 0], [22.9, 0.45], [22.3, 1.0], [21.2, 1.4], [19.5, 1.5], [9.7, 1.5], [-6.5, 23.0], [-4.9, 23.15], [-4.4, 23.5], [-4.9, 23.85], [-7.1, 24.0], [-9.9, 27.6], [-10.4, 28.2], [-13.9, 28.25], [-14.0, 27.9], [-11.8, 23.95], [-12.4, 23.5], [-11.3, 23.05], [0.5, 1.5], [-14.6, 1.35], [-15.0, 1.3], [-20.9, 7.6], [-21.4, 7.93], [-23.4, 7.93], [-22.6, 1.0], [-24.6, 0.8], [-25.4, 0.5], [-25.5, 0]],
    pods: [[1.8, -18.9], [1.8, -17.1], [7, -11.3], [7, -9.5], [7, 9.5], [7, 11.3], [1.8, 17.1], [1.8, 18.9]].map(([x, y]) => ({ x, y, w: 1.55, l: 5.8 })), box: [35, -45, 34], tail: null,
    pass: [300, 90, 240, 720], // fly-by: km/h, metres, slowest, fastest
    fly: 'A slow, low pass: 300 km/h, 90 m above you. First the scream, then the roar.', speed: 0.7,
    away: { runway: [800, 72], reach: 900, size: 1.15, turn: 0.14 },
  };

  // --- Pratt & Whitney TF33-P-3 ---
  // Two big fan rows behind a ring of still vanes, a duct that ends right behind them, and in the middle the slim engine it was made from.
  // Six more low pressure and seven high pressure stages, eight flame tubes, one turbine for the inner shaft, three for the fan.
  Models.b52 = () => {
    const { kit, R0, R1 } = ModelKit, { TAU, mix, clamp, M4, Mesh } = Geo, { parts, add, shell, row, drum, pipes, low, high } = kit(), thin = (p, d) => p.map(([x, r], k) => [x, r - (k && k < p.length - 1 ? d : 0.012)]);
    const cowlO = [[-3.62, 1.24], [-3.59, 1.32], [-3.46, 1.40], [-3.20, 1.455], [-2.70, 1.485], [-2.10, 1.47], [-1.50, 1.41], [-1.02, 1.325]], cowlI = [[-3.62, 1.24], [-3.59, 1.19], [-3.46, 1.165], [-3.20, 1.165], [-2.70, 1.18], [-2.10, 1.185], [-1.50, 1.21], [-1.02, 1.305]];
    shell(cowlO.slice(0, 4), cowlI.slice(0, 4), { fill: 0.24 }, 0.10); shell(cowlO.slice(3), cowlI.slice(3), { fill: 0.16 }, 0.32);
    // still cone in front with the ring of inlet guide vanes
    drum([[-3.40, 0], [-3.35, 0.13], [-3.20, 0.27], [-3.02, 0.36], [-2.86, 0.40]], null, { fill: 0.2 }, 0.2);
    add(new Mesh().blades({ x: -3.00, r0: 0.37, r1: 1.17, n: 22, c0: 0.17, c1: 0.19, t0: -0.12, t1: -0.22, camber: 0.04, nu: 3, nv: 5, a0: R0, a1: R1, id: 0.4 }), { weight: 0.62, fill: 0.15 });
    // the fan: 35 blades, then 32, much longer than everything behind them
    drum([[-2.84, 0.2], [-2.84, 0.41], [-2.02, 0.53], [-2.02, 0.2]], low, { fill: 0.16 }, 0.35);
    add(new Mesh().blades({ x: -2.66, r0: 0.42, r1: 1.165, n: 35, c0: 0.22, c1: 0.28, t0: 0.36, t1: 1.06, camber: 0.1, nu: 5, nv: 9, id: 0.1 }), { turn: low, fill: 0.24, weight: 0.8, blur: 1 });
    add(new Mesh().blades({ x: -2.40, r0: 0.48, r1: 1.165, n: 40, c0: 0.12, c1: 0.13, t0: -0.34, t1: -0.26, a0: R0, a1: R1, nv: 3, id: 0.5 }), { weight: 0.42, fill: 0.12 });
    add(new Mesh().blades({ x: -2.16, r0: 0.51, r1: 1.165, n: 32, c0: 0.22, c1: 0.28, t0: 0.40, t1: 1.06, camber: 0.1, nu: 5, nv: 8, id: 0.2 }), { turn: low, fill: 0.23, weight: 0.72 });
    add(new Mesh().blades({ x: -1.72, r0: 0.80, r1: 1.19, n: 36, c0: 0.22, c1: 0.22, t0: -0.26, t1: -0.18, a0: R0, a1: R1, nv: 3, id: 0.3 }), { weight: 0.55, fill: 0.14 });
    // the slim engine behind the fan
    const caseO = [[-1.90, 0.745], [-1.72, 0.80], [-1.30, 0.80], [-0.72, 0.74], [-0.66, 0.80], [-0.56, 0.80], [-0.50, 0.70], [0.30, 0.625], [0.46, 0.72], [0.56, 0.775], [1.62, 0.775], [1.66, 0.85], [1.78, 0.85], [1.82, 0.79], [2.52, 0.83], [2.56, 0.90], [2.68, 0.90]];
    shell(caseO, caseO.map(([x], k) => [x, !k ? 0.735 : x < -0.6 ? mix(0.745, 0.685, (x + 1.8) / 1.2) : x < 0.32 ? mix(0.675, 0.575, (x + 0.6) / 0.9) : x < 1.64 ? 0.735 : mix(0.745, 0.80, (x - 1.64) / 0.9)]), { fill: 0.16 }, 0.50);
    pipes([[-1.08, 0.80, 2.6], [-0.30, 0.72, 3.4], [0.02, 0.69, 2.2], [0.86, 0.81, 3.5], [1.20, 0.81, 2.5]]);
    drum([[-1.86, 0.2], [-1.86, 0.55], [-0.78, 0.59], [-0.78, 0.2]], low, {}, 0.28); for (let k = 0; k < 6; k++) { const t = k / 5; row(mix(-1.76, -0.88, t), mix(0.55, 0.585, t), mix(0.725, 0.675, t), k ? 48 + k * 4 : 51, 0.115, low); }
    drum([[-0.50, 0.2], [-0.50, 0.49], [0.34, 0.515], [0.34, 0.2]], high, { fill: 0.15 }, 0.55); for (let k = 0; k < 7; k++) { const t = k / 6; row(mix(-0.42, 0.26, t), mix(0.49, 0.515, t), mix(0.655, 0.575, t), 44 + k * 4, 0.075, high); }
    drum([[-2.1, 0.085], [2.55, 0.085]], low, { fill: 0.24 }, 0.6); drum([[0.32, 0.165], [1.90, 0.165]], high, { fill: 0.18 }, 0.4);

    // eight flame tubes in one ring, joined by the short pipes the fire jumps through
    const can = new Mesh(), glow = new Mesh(), bridge = new Mesh(), C = 0.545, prof = [[0.46, 0.045], [0.53, 0.10], [0.70, 0.150], [1.24, 0.160], [1.46, 0.135], [1.60, 0.110]];
    for (let k = 0; k < 8; k++) {
      const a = 0.91 + k / 8 * TAU, at = M4.mul(M4.rotX(a), M4.move(0, C, 0)); let n = can.n; can.lathe(prof, 0.95, TAU - 0.95, 28, 0.1 + k % 3 * 0.25, 0.9).place(at, n);
      n = glow.n; glow.lathe([[0.60, 0], [0.68, 0.062], [0.96, 0.100], [1.24, 0.084], [1.50, 0.043], [1.60, 0]], 0, TAU, 18, 0.8).place(at, n);
      const p = []; for (let j = 0; j <= 4; j++) { const b = a + 0.30 + j * 0.046; p.push([0.80, C * Math.cos(b), C * Math.sin(b)]); } bridge.tube(p, 0.032, 0.6, 8);
    }
    add(can, { heat: 0.9, fill: 0.2, weight: 0.85 }); add(glow, { heat: 2.6, fill: 0.1, weight: 0.5 }); add(bridge, { heat: 1.2, fill: 0.22, weight: 0.7 });
    drum([[1.68, 0.2], [1.68, 0.47], [1.86, 0.47], [1.86, 0.2]], high, { heat: 0.35, fill: 0.14 }, 0.45); row(1.77, 0.47, 0.725, 62, 0.13, high, { heat: 1.1 });
    drum([[1.94, 0.2], [1.94, 0.47], [2.54, 0.44], [2.54, 0.2]], low, { heat: 0.15 }, 0.5); [2.03, 2.24, 2.45].forEach((x, k) => row(x, 0.465 - k * 0.01, [0.745, 0.765, 0.785][k], 58, 0.135, low, { heat: 0.7 - k * 0.15 }));
    add(new Mesh().blades({ x: 2.78, r0: 0.42, r1: 0.79, n: 9, c0: 0.22, c1: 0.18, t0: 0, t1: 0, camber: 0, nu: 2, nv: 2, a0: R0, a1: R1, id: 0.3 }), { fill: 0.17, weight: 0.6, heat: 0.12 });
    add(new Mesh().lathe([[2.62, 0.43], [2.84, 0.41], [3.20, 0.28], [3.50, 0.09], [3.56, 0]], 0, TAU, 48, 0.55), { heat: 0.12, fill: 0.17 });
    const pipeO = [[2.70, 0.84], [3.00, 0.80], [3.35, 0.72], [3.62, 0.655]]; shell(pipeO, thin(pipeO, 0.03), { fill: 0.15, heat: 0.05 }, 0.2);

    // Its twin in the same pod, farther away from you: only the skin, the fan in its mouth and the pipe behind it. Between them the pylon both hang on.
    const Z = -2.98, side = M4.move(0, 0, Z), twin = { fill: 0.11, weight: 0.55 };
    add(new Mesh().lathe(cowlO, 0, TAU, 72, 0.15).lathe(cowlI.slice(0, 4), 0, TAU, 72, 0.25, 0.6).place(side), twin);
    add(new Mesh().lathe([[-1.02, 0.80], [-0.60, 0.80], [0.30, 0.74], [0.60, 0.82], [2.60, 0.90], [3.00, 0.80], [3.62, 0.655], [3.62, 0.60]], 0, TAU, 56, 0.45).place(side), twin);
    add(new Mesh().lathe([[-3.40, 0], [-3.35, 0.13], [-3.20, 0.27], [-3.02, 0.36], [-2.86, 0.40]], 0, TAU, 32, 0.6).blades({ x: -3.00, r0: 0.37, r1: 1.17, n: 22, c0: 0.17, c1: 0.19, t0: -0.12, t1: -0.22, camber: 0.04, nu: 2, nv: 3, id: 0.4 }).place(side), { fill: 0.13, weight: 0.45 });
    add(new Mesh().extrude([[0.95, -1.8], [1.28, -1.4], [1.72, 0.7], [1.72, 2.7], [0.95, 2.2]], -0.13, 0.13, 0.7).place(M4.mul(M4.move(0, 0, Z / 2), M4.rotY(Math.PI / 2))), { fill: 0.14, weight: 0.6 });

    // under the waist the gearbox with the starter; the thick can on it holds the cartridge and glows while it burns
    const low2 = { turn: () => M4.rotX(-0.55) }, box = [[-0.76, 0.28], [-0.90, 0.30], [-1.05, 0.22], [-1.09, 0], [-1.05, -0.22], [-0.90, -0.30], [-0.76, -0.28]];
    add(new Mesh().extrude(box, -0.62, -0.06, 0.3), Object.assign({ fill: 0.2, weight: 0.9 }, low2));
    add(new Mesh().lathe([[-0.06, 0.13], [0.10, 0.13], [0.16, 0.19], [0.36, 0.19], [0.42, 0.12], [0.44, 0]], 0, TAU, 30, 0.6).place(M4.move(0, -0.95, 0)), Object.assign({ fill: 0.26, weight: 0.95 }, low2));
    add(new Mesh().lathe([[0.44, 0.10], [0.50, 0.10], [0.54, 0.235], [0.60, 0.25], [1.02, 0.25], [1.08, 0.235], [1.10, 0.10], [1.12, 0]], 0, TAU, 34, 0.35).place(M4.move(0, -0.95, 0)), Object.assign({ fill: 0.24, weight: 1, warm: () => seen.burn * 0.75 }, low2));
    add(new Mesh().tube([[0.26, -1.10, 0], [0.27, -1.24, 0.01], [0.33, -1.36, 0.02], [0.44, -1.44, 0.03]], 0.085, 0.9, 12), Object.assign({ fill: 0.23, weight: 0.8, warm: () => seen.burn * 0.6 }, low2));

    // smoke: thin wisps that spread while they curl. Behind the pipe the soot of the engine, most of it at high power; under the starter the smoke of the cartridge.
    let seed = 52, clock = 0, drift = 0; const dice = () => (seed = seed * 16807 % 2147483647) / 2147483647, flow = v => { const now = performance.now(); drift += Math.min(0.05, (now - clock) / 1000) * (0.14 + 0.36 * v.n1); clock = now; };
    const cloud = (n, wide, long, amount, where) => {
      for (let k = 0; k < n; k++) {
        const at = dice(), rank = (k + 0.5) / n, m = new Mesh();
        for (let w = 0; w < 5; w++) {
          const a = dice() * TAU, r = wide * Math.sqrt(dice()), from = dice() * 0.8, l = long * (0.7 + dice()), twist = (dice() - 0.5) * 1.2, curl = 2.5 + 3 * dice(), e0 = wide * (0.06 + 0.14 * dice()), thick = 0.004 + 0.007 * dice(), line = [];
          for (let j = 0; j <= 28; j++) { const u = j / 28, x = u * l, b = a + twist * u, e = e0 * (0.25 + 0.75 * u); line.push([from + x + e * 0.8 * Math.sin(curl * x), (r + e * Math.cos(curl * x)) * Math.cos(b), (r + e * Math.cos(curl * x + 0.7)) * Math.sin(b)]); }
          m.tube(line.slice(0, 15), 0.0005, 0.2 + w * 0.15, 5, thick).tube(line.slice(14), thick, 0.2 + w * 0.15, 5, 0.0005);
        }
        add(m, { fill: 0.24, weight: 0.12, show: v => { if (!k && where === soot) flow(v); return rank < amount(v); }, turn: () => { const u = (drift * (where === soot ? 1 : 2.2) + at) % 1, s = 0.8 + 1.1 * u, M = M4.rotX(0.5 * u); for (let q = 4; q < 12; q++) M[q] *= s; where(M, u); return M; } });
      }
    };
    const soot = (M, u) => { M[12] = 2.6 + 1.5 * u; M[13] = 0.25 * u * u; }, powder = (M, u) => { M[12] = 0.1 + 2.9 * u; M[13] = -1.25 - 0.55 * u; M[14] = 0.75 + 0.3 * u; };
    cloud(26, 0.54, 1.2, v => clamp((v.n1 - 0.30) / 0.35, 0, 1) * clamp(v.heat * 2, 0, 1), soot); cloud(22, 0.42, 1.1, () => clamp(seen.burn * 1.4, 0, 1), powder);

    return {
      parts, spin: [628, 1026, 5.6, 4.6], cam: { c: [-0.10, 0.02, -0.8], D: 13.6, yaw: -0.56, pit: 0.27, w: 10.0, h: 4.4 },
      air: [ // [x, inner, outer, heat]
        { share: 0.58, p: [[-5.2, 1.05, 1.52, 0], [-3.6, 0.82, 1.15, 0], [-2.4, 0.84, 1.13, 0], [-1.7, 0.86, 1.16, 0], [-1.0, 0.88, 1.26, 0], [1.0, 0.98, 1.28, 0], [5.4, 0.92, 1.22, 0]] },
        { share: 0.42, p: [[-5.2, 0.30, 1.05, 0], [-3.6, 0.30, 0.82, 0], [-2.7, 0.46, 0.82, 0], [-1.8, 0.58, 0.72, 0], [-0.8, 0.60, 0.67, 0.03], [0.3, 0.52, 0.565, 0.10], [0.9, 0.43, 0.65, 1], [1.7, 0.48, 0.70, 0.92], [2.5, 0.46, 0.77, 0.6], [3.2, 0.32, 0.70, 0.45], [3.6, 0.12, 0.61, 0.4], [5.6, 0.06, 0.70, 0.18]] }],
    };
  };
})();
