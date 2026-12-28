// Hawker Siddeley Harrier GR.3: page entry with the nozzle lever, and the cutaway of its Pegasus with the four nozzles that turn.
(() => {
  'use strict';
  const { pc, END } = PlaneKit, { kit, R0, R1 } = ModelKit, { TAU, mix, clamp, M4, Mesh } = Geo, HOVER = 82 * Math.PI / 180;
  const seen = { nozzles: 0, burn: 0, up: true, ear: [58, 22] }; // what drawing, map and lever cannot ask the sound for, hear() leaves here

  const E = s => s.engines[0], svg = 'http://www.w3.org/2000/svg', NOZZLES = [[1.0, 1.35, 3.4], [1.0, -1.35, 3.4], [-1.2, 1.2, 5.0], [-1.2, -1.2, 5.0]]; // metres forward, metres to the right, length of the jet
  const follow = s => {
    seen.nozzles = s.nozzles; seen.burn = s.hot ? s.starting : 0; seen.up = s.kind === 'up'; seen.ear = s.ear;
    const e = E(s), power = e.lit ? 0.25 + 0.75 * Math.pow(e.n1 / 100, 1.5) : 0, c = Math.cos(s.nozzles * HOVER), d = Math.sin(s.nozzles * HOVER);
    for (const g of document.querySelectorAll('#plan .craft, #map .craft')) { // four jets seen from above: long streaks with the nozzles aft, spots with the nozzles down
      if (!g.jets) g.jets = NOZZLES.map(([x, y, l], k) => { const p = document.createElementNS(svg, 'path'); p.setAttribute('class', 'flame'); if (k < 2) Object.assign(p.style, { fill: 'var(--air)', opacity: 0.6 }); g.prepend(p); return Object.assign(p, { x, y, l }); });
      for (const p of g.jets) { const l = p.l * c * power * (0.95 + Math.random() * 0.1), w = 0.34 + 0.42 * d * power; p.setAttribute('d', power > 0.02 ? `M${p.y - w} ${-p.x}A${w} ${w} 0 0 1 ${p.y + w} ${-p.x}L${p.y + w * 0.6} ${(-p.x + w * 0.8 + l * 0.6).toFixed(2)}L${p.y} ${(-p.x + w * 0.9 + l).toFixed(2)}L${p.y - w * 0.6} ${(-p.x + w * 0.8 + l * 0.6).toFixed(2)}Z` : ''); }
    }
    const lever = document.querySelector('#levers .lever:not(.main)'); // in flight the pilot moves this lever, and the start leaves it at the hover stop
    if (lever && !lever.matches(':active')) { lever.style.setProperty('--v', (1 - s.stick).toFixed(3)); lever.querySelector('.knob').setAttribute('aria-valuenow', Math.round(s.stick * 100)); }
  };

  const hear = s => {
    follow(s); const e = E(s), down = s.nozzles > 0.8, v = s.speed * 3.6;
    if (s.fly !== null) return v < 200 ? 'At this speed the wing carries very little. The jets blow downward and hold the aircraft up, so the roar comes straight down at you.' : v < 245 ? 'Halfway: part of the weight hangs on the wing, the rest on the nozzles.' : 'Nozzles aft. Now it’s an ordinary jet, just with four exhausts.';
    if (s.hang === 1) return s.place[2] < 11 ? 'It rises on nothing but its own noise. The jets hit the ground and spread to all sides, that’s the rumble.' : 'It hangs still. The short hisses are puffers at the nose, tail, and wing tips. They keep it level, because rudders do nothing without wind.';
    if (s.hang === 2) return s.nozzles > 0.04 ? 'The nozzles swing aft, bit by bit. Every bit pushes it forward, and the wing takes over some of the weight.' : 'Now the wing carries everything, and all four jets push it away from you.';
    if (s.motion === 'air') return s.nozzles > 0.04 ? 'Airborne on wing and nozzles together.' : 'Now the wing carries everything, and all four jets push it away from you.';
    if (e.hot > 0.3) return 'The fuel came too early. It burns too hot and speeds up slowly, because there isn’t enough air yet.';
    if (e.starter && !e.lit) return s.spin < 2.3 ? 'The steady hum is an electric motor on top of the engine.' : !s.hot ? 'The motor drags a small gas turbine along. The ticking is its igniter.' : e.n2 < 9 ? 'The small turbine burns now. This rush is louder than the big engine will be at idle.' : 'Out of the rush climbs a whistle: that’s the big engine, starting to turn.';
    if (e.lit && !e.running) return e.starter ? 'The fire has caught. The small turbine still helps, listen to how fast the whistle climbs.' : 'The small turbine has let go. The engine climbs the rest alone, slower and slower.';
    if (s.speed > 1) return down ? '' : s.kind === 'short' ? 'Nozzles aft while it gathers speed. Then they swing halfway down, and it jumps off the ground.' : 'All four nozzles aft, a takeoff like any other jet’s.';
    if (e.lit && e.n1 > 88) return down ? 'Four jets pound the ground and spread out flat. More rumble under you, more hiss from all sides.' : 'A broad, brutal roar with hardly a tone in it. Four jets, and only the rear two are hot.';
    if (e.lit && e.n1 > 35) return 'The whistle of the fan has turned into a scream. With more power the roar swallows it.';
    if (e.lit) return down ? 'Idle with the nozzles down: the same whistle, plus a soft rush along the ground.' : 'The hollow whistle at idle: 26, 45, and 46 fan blades, with nothing in front of them. The second shaft adds the high one.';
    return e.n2 > 3 ? 'No fire, both shafts run down. The whistle sinks until they stand still.' : s.apu.on ? 'The battery is on. A faint hum in the cockpit, nothing else.' : 'Cold and dark. Nothing turns.';
  };

  Planes.harrier = {
    name: 'Hawker Siddeley Harrier GR.3', engine: 'Rolls-Royce Pegasus 103, no afterburner', fact: 'One engine, four nozzles that turn. Point them down, and it stands on its own jets.',
    count: 1, sides: [''], pick: 0, auto: 'Start the engine', view: 'beside', warmSet: { apu: 1, fuel1: 1, nozzles: 1 }, quit: ['apu', 'nozzles'], noPower: 'The start button is dead. Turn on the battery first.',
    // straight up: no runway on the map, and you stand closer
    get off() { return seen.up ? ['Nozzles down, full power. In a moment it weighs nothing.', 'It’s on its way.'] : undefined; },
    views: [['beside', 'Beside the wing', [1.6, -11]], ['front', 'In front', [12.5, -3.5]], ['behind', 'Behind', [-14, -7.5]], ['cockpit', 'Cockpit', [4.7, 0]]],
    groups: [
      { title: 'Aircraft', items: [{ c: 'apu', kind: 'toggle', label: 'Battery', tip: 'Feeds the electric motor that gets the small starter turbine going.' }] },
      { title: 'Engine', items: [{ c: 'starter1', kind: 'push', label: 'Start', hold: 1, tip: 'Runs the small gas turbine on top of the engine. It switches itself off when the engine can do without it.' }, { c: 'fuel1', kind: 'guard', label: 'HP cock', tip: 'The fuel tap of the big engine.' }] },
    ],
    levers: [{ c: 'throttle', label: 'Throttle', main: 1 }, { c: 'nozzles', label: 'Nozzles', down: 1, marks: [[0, 'Aft'], [0.6, 'Short'], [1, 'Hover']] }], marks: [[0, 'Idle'], [1, 'Full']],
    side: [{ c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      { do: 'Battery on', how: ['Flip *Battery*.', 'The Harrier was built to stand in a clearing, far from any airfield. So it carries everything it needs for a start, like a camper with its own stove.'], c: ['apu'], done: (s, u) => u.apu || E(s).running, ask: 'Turn on the battery. The Harrier starts without any help from outside.' },
      { do: 'Start button', how: ['Press *Start*.', 'First you only hear an electric motor hum. It’s far too weak for the big engine. It’s only there to wake up a small gas turbine, the way a match lights the kindling and not the log.'], c: ['starter1'], ready: s => E(s).starter || E(s).lit || E(s).n2 < 30, busy: 'Still too fast for the starter. Let it run down first.', done: s => E(s).starter || E(s).lit, ask: 'Press Start. An electric motor wakes up the small starter turbine.' },
      { do: 'Starter turbine lights', how: ['Press nothing, just listen.', 'The small turbine sits on top of the engine. It whines, ticks, lights, and then roars like a blowtorch. That little thing is louder than the big engine at idle.'], ready: () => false, done: s => (s.hot && s.starting > 0.6) || E(s).n2 > 6 || E(s).lit, now: s => pc(s.starting * 100), bar: s => s.starting / 0.6, busy: s => s.hot ? `The small turbine burns and speeds up, ${pc(s.starting * 100)}.` : 'The electric motor drags the small turbine along until it can light.' },
      { do: 'HP cock on', how: ['Wait until the bar is full, then flip *HP cock* up.', 'HP cock means high-pressure cock, the fuel tap. The small turbine turns the inner shaft now. Fuel needs moving air: open the tap too early and it burns too hot. Go ahead and try it.'], c: ['fuel1'], ready: s => E(s).n2 >= 15 || E(s).lit, now: s => pc(E(s).n2), bar: s => E(s).n2 / 15, busy: s => `The small turbine turns the big engine, now ${pc(E(s).n2)}. Fuel needs a bit more air.`, done: s => E(s).fuel, ask: 'Open the HP cock.' },
      { do: 'Wait for idle', how: ['Press nothing, just listen.', 'The fire catches, the small turbine helps a little longer and then goes quiet. What’s left is the whistle of the Harrier: fan blades right behind two short, open intakes, like blowing across several bottles at once.'], ready: () => false, done: s => E(s).running && E(s).n1 > 22, now: s => pc(E(s).n2), bar: s => E(s).n2 / 55, busy: s => !E(s).lit ? (E(s).starter ? 'Fuel is in, waiting for the flame.' : 'The starter has stopped. Press Start again.') : `${E(s).starter ? 'Burning, the small turbine still helps' : 'It climbs to idle by itself'}, ${pc(E(s).n2)} of 55%.` },
      { do: 'Nozzle check', how: ['Pull the *Nozzles* lever| at the bottom right| all the way down to *Hover*.', 'This lever is what makes a Harrier a Harrier. It turns all four nozzles together, from straight back to straight down. An air motor and motorcycle chains do the work. The pilot has to know that they move before he sits on them.'], c: ['nozzles'], done: s => s.tested, ask: 'Nozzle check: pull the nozzle lever down to the hover stop.' },
    ],
    then: [
      { do: 'Throttle to full', how: ['Push the *Throttle* lever| at the bottom right| up. The up arrow key works too.', 'First the whistle turns into a scream, then the roar swallows everything. Now move the nozzle lever back and forth and listen: aft, the noise goes out the back. Down, it hits the ground and comes at you from all sides.'], main: 1, done: s => E(s).n1 > 90 },
      { do: 'Takeoff or Fly-by', how: ['Press *Takeoff* or *Fly-by*| at the bottom left|.', 'The nozzle lever decides how it takes off. *Hover*: straight up, right in front of you. *Short*: a quick run, then it jumps. *Aft*: like any other jet. Fly-by: so slow that it hangs on its jets.'], act: 1 },
      { do: 'Shut down: HP cock off', how: ['Throttle all the way down, then *HP cock* off. Or simply press *Shut down*.', END[1]], main: 1, c: ['fuel1'], end: 1 },
    ],
    idle: 'It idles with the nozzles ready. Push the throttle, or press Takeoff right away.', hear,
    dials: [['Fan', 'n1', 118, '%', 107], ['Core', 'n2', 118, '%'], ['JPT', 'egt', 800, ' °C']],
    // long nose, the two half-round intakes, the small swept wing, tailplane, the boom with the last puffer
    body: [[7.13, 0], [7.0, 0.10], [6.5, 0.36], [5.6, 0.58], [4.4, 0.70], [3.55, 0.76], [3.45, 1.36], [3.1, 1.56], [1.9, 1.62], [0.75, 1.46], [0.55, 1.50], [-1.30, 3.62], [-1.55, 3.82], [-1.85, 3.875], [-2.60, 3.875], [-2.85, 1.10], [-3.9, 0.72], [-4.75, 0.52], [-6.05, 2.02], [-6.35, 2.12], [-6.85, 2.10], [-6.45, 0.34], [-7.05, 0.18], [-7.14, 0]],
    pods: [{ x: 2.45, y: 0, w: 1.22, l: 3.5 }], box: [15, -17.5, 14.5], tail: null,
    pass: [90, 35, 40, 1100], // fly-by: km/h, metres, slowest, fastest
    fly: 'A slow pass: 90 km/h, 35 m above you. No wing can do that, the four jets carry it.', speed: 0.84,
    away: { get runway() { return seen.ear; }, reach: 270, size: 3.4, turn: 0.18 },
  };

  // --- Rolls-Royce Pegasus 103 ---
  // Three big fan stages with nothing in front of them. Behind the fan a wide chamber: more than half of the air leaves it to the left and right through the cold front
  // nozzles, the rest goes on through eight small stages, the fire and four turbine wheels and splits up into the two hot nozzles at the back.
  Models.harrier = () => {
    const { parts, add, shell, row, drum, pipes, fire, low, high } = kit(), thin = (p, d) => p.map(([x, r], k) => [x, Math.max(0, r - (k && k < p.length - 1 ? d : 0.012))]);
    // case of the fan and the front chamber
    const front = [[-3.72, 1.16], [-3.66, 1.24], [-3.50, 1.24], [-3.44, 1.17], [-2.02, 1.15], [-1.96, 1.23], [-1.84, 1.23], [-1.78, 1.17], [-0.62, 1.17], [-0.40, 1.10], [-0.24, 0.90], [-0.18, 0.76]]; shell(front, thin(front, 0.05), { fill: 0.16 }, 0.15);
    drum([[-3.86, 0], [-3.80, 0.12], [-3.66, 0.24], [-3.46, 0.34], [-3.30, 0.39]], low, { fill: 0.2 }, 0.2);
    drum([[-3.30, 0.39], [-2.10, 0.66], [-2.10, 0.2]], low, {}, 0.35);
    [[-3.12, 26, 0.42, 1.14, 0.30, 0.42], [-2.66, 45, 0.55, 1.13, 0.20, 0.23], [-2.26, 46, 0.63, 1.12, 0.17, 0.18]].forEach(([x, n, r0, r1, c0, c1], k) => add(new Mesh().blades({ x, r0, r1, n, c0, c1, t0: 0.45, t1: 1.10, camber: 0.1, nu: k ? 4 : 7, nv: k ? 6 : 10, id: 0.1 + k * 0.17 }), { turn: low, fill: 0.23, weight: k ? 0.55 : 0.9, blur: k ? 0 : 1 }));
    for (const [x, n, r0] of [[-2.87, 48, 0.52], [-2.46, 50, 0.60], [-2.02, 52, 0.70]]) add(new Mesh().blades({ x, r0, r1: 1.13, n, c0: 0.11, c1: 0.11, t0: -0.4, t1: -0.3, a0: R0, a1: R1, nu: 2, nv: 2, id: 0.45 }), { weight: 0.34, fill: 0.12 });

    // core: its case runs through the middle of the chamber
    const core = [[-1.92, 0.76], [-1.70, 0.76], [-1.30, 0.735], [-0.60, 0.70], [0.02, 0.68], [0.14, 0.74], [0.34, 0.80], [0.92, 0.80], [0.98, 0.86], [1.10, 0.86], [1.16, 0.78], [1.92, 0.86], [1.98, 0.93], [2.08, 0.93]]; shell(core, thin(core, 0.045), { fill: 0.15 }, 0.5);
    pipes([[-0.08, 0.76, 2.4], [0.22, 0.85, 3.4], [0.52, 0.85, 2.7], [0.78, 0.85, 3.7]]);
    drum([[-1.66, 0.2], [-1.66, 0.50], [-0.02, 0.575], [-0.02, 0.2]], high, {}, 0.55);
    for (let k = 0; k < 8; k++) { const t = k / 7; row(mix(-1.58, -0.10, t), mix(0.505, 0.57, t), mix(0.715, 0.635, t), k ? 50 + k * 4 : 42, mix(0.13, 0.09, t), high); }
    drum([[-3.2, 0.09], [1.9, 0.09]], low, { fill: 0.24 }, 0.6); drum([[-1.66, 0.17], [1.36, 0.17]], high, { fill: 0.18 }, 0.4);
    add(new Mesh().lathe([[0.14, 0.60], [0.24, 0.70], [0.50, 0.735], [0.80, 0.70], [0.90, 0.64]], R0 - 0.2, R1 + 0.2, 80, 0.2, 0.8).lathe([[0.14, 0.60], [0.24, 0.50], [0.50, 0.465], [0.80, 0.49], [0.90, 0.53]], R0 - 0.2, R1 + 0.2, 80, 0.25, 0.8), { heat: 1, fill: 0.2 }); fire(0.52, 0.60, 0.26, 0.09);
    drum([[0.98, 0.2], [0.98, 0.50], [1.36, 0.50], [1.36, 0.2]], high, { heat: 0.35, fill: 0.14 }, 0.45); row(1.05, 0.50, 0.75, 56, 0.12, high, { heat: 1.1 }); row(1.27, 0.50, 0.76, 54, 0.12, high, { heat: 0.85 });
    drum([[1.48, 0.2], [1.48, 0.49], [1.86, 0.47], [1.86, 0.2]], low, { heat: 0.2 }, 0.5); row(1.55, 0.49, 0.80, 50, 0.13, low, { heat: 0.65 }); row(1.78, 0.48, 0.83, 50, 0.13, low, { heat: 0.5 });
    // the hot end is blind: a round floor, and one way out to each side
    const tail = [[2.06, 0.88], [2.20, 0.97], [2.42, 1.02], [2.96, 1.02], [3.14, 0.94], [3.28, 0.72], [3.36, 0.40], [3.38, 0]]; shell(tail, thin(tail, 0.045), { fill: 0.16, heat: 0.06 }, 0.3);
    add(new Mesh().lathe([[1.94, 0.46], [2.14, 0.44], [2.50, 0.30], [2.86, 0.10], [2.92, 0]], 0, TAU, 48, 0.55), { heat: 0.14, fill: 0.17 });

    // Nozzles. Each sits on a ring in the side of the engine and is a bend with a few guide vanes in its mouth: turn the ring, and the jet goes where you want.
    const spinTo = X => () => M4.mul(M4.move(X, 0, 0), M4.rotZ(-seen.nozzles * HOVER));
    const nozzle = (X, side, Z, r, hot) => {
      const B = 0.40, L = 0.40, z = q => side * q, turn = spinTo(X), glow = hot ? { heat: 0.30 } : {}, path = [[0, 0, z(Z)]]; for (let k = 0; k <= 9; k++) { const a = k / 9 * Math.PI / 2; path.push([B * (1 - Math.cos(a)), 0, z(Z + 0.10 + B * Math.sin(a))]); } path.push([B + L, 0, z(Z + 0.10 + B)]);
      add(new Mesh().tube(path, r, 0.3, 40, r * 0.94).tube(path, r - 0.03, 0.36, 40, r * 0.94 - 0.03), Object.assign({ fill: 0.19, weight: 0.95, turn }, glow));
      const ring = (q, R, w) => new Mesh().lathe([[-w, R], [-w, R + 0.07], [w, R + 0.07], [w, R]], 0, TAU, 56, 0.7).place(M4.mul(M4.move(0, 0, z(q)), M4.rotY(Math.PI / 2)));
      add(ring(Z + 0.02, r, 0.05), { fill: 0.28, weight: 1, turn }); // teeth of the chain wheel, so that you see it turn
      const teeth = new Mesh(); for (let k = 0; k < 22; k++) { const a = k / 22 * TAU, c = Math.cos(a), s = Math.sin(a), R = r + 0.07; teeth.tube([[c * R, s * R, z(Z + 0.02)], [c * (R + 0.045), s * (R + 0.045), z(Z + 0.02)]], 0.022, k % 2 * 0.4, 5); } add(teeth, { fill: 0.3, weight: 0.6, turn });
      const mouth = new Mesh(), x1 = B + L; mouth.lathe([[x1 - 0.05, r * 0.95], [x1 - 0.05, r * 0.95 + 0.035], [x1 + 0.02, r * 0.95 + 0.035], [x1 + 0.02, r * 0.95 - 0.02]], 0, TAU, 48, 0.8).place(M4.move(0, 0, z(Z + 0.10 + B)));
      for (const q of [-0.45, 0, 0.45]) { const w = Math.sqrt(1 - q * q) * (r * 0.9), zz = z(Z + 0.10 + B) + q * r; mouth.extrude([[-w, zz - 0.009], [w, zz - 0.009], [w, zz + 0.009], [-w, zz + 0.009]], x1 - 0.30, x1 - 0.01, 0.5 + q * 0.4); } add(mouth, Object.assign({ fill: 0.26, weight: 0.8, turn }, glow));
      const stub = new Mesh().tube([[X, 0, z(Z - 0.30)], [X, 0, z(Z - 0.02)]], r + 0.03, 0.4, 40); add(stub, Object.assign({ fill: 0.13, weight: 0.7 }, glow));
      // the jet: threads that run out of the mouth and turn with it, three sets so that nothing jumps
      let seed = 11 + X * 7 + side * 3; const rnd = () => { const v = Math.sin(seed += 12.9898) * 43758.5453; return v - Math.floor(v); }, P = 0.95;
      for (let g = 0; g < 3; g++) { const m = new Mesh(); for (let k = 0; k < 9; k++) { const a = rnd() * TAU, R = Math.sqrt(rnd()) * r * 0.80, u = rnd() * P * 0.4, l = 0.25 + 0.32 * rnd(); for (const n of [0, 1]) { const x = x1 + 0.03 + u + n * P, w = 1 + 0.10 * (x - x1); m.tube([[x, R * Math.cos(a) * w, z(Z + 0.10 + B) + R * Math.sin(a) * w], [x + l, R * Math.cos(a) * (w + 0.05), z(Z + 0.10 + B) + R * Math.sin(a) * (w + 0.05)]], 0.011, rnd(), 4, 0.004); } }
        add(m, { fill: 0.5, weight: 0.35, warm: v => hot ? 1.1 * v.heat : 0, show: v => v.n1 > 0.12, turn: v => M4.mul(turn(), M4.move((v.flow[1] * 5 + g / 3) % 1 * 0.4, 0, 0)) }); }
    };
    for (const side of [1, -1]) { nozzle(-1.10, side, 1.16, 0.42, false); nozzle(2.66, side, 1.01, 0.37, true); }

    // starter on top: electric motor, small gas turbine with its own chimney, shaft down to the inner drum
    const top = M4.move(0, 1.46, -0.22), hot = () => seen.burn * 0.62;
    add(new Mesh().lathe([[-1.62, 0], [-1.60, 0.13], [-1.24, 0.13], [-1.20, 0.09], [-1.12, 0.09]], 0, TAU, 28, 0.3).place(top), { fill: 0.26, weight: 0.95 });
    add(new Mesh().lathe([[-1.12, 0.10], [-1.08, 0.20], [-0.86, 0.22], [-0.80, 0.17], [-0.60, 0.17], [-0.54, 0.21], [-0.28, 0.21], [-0.22, 0.15], [-0.20, 0]], 0, TAU, 32, 0.6).place(top), { fill: 0.22, weight: 0.95, warm: hot });
        add(new Mesh().tube([[-0.44, 1.54, -0.22], [-0.36, 1.76, -0.22], [-0.28, 1.98, -0.22]], 0.12, 0.8, 18, 0.14), { fill: 0.2, weight: 0.9, warm: hot });
    add(new Mesh().extrude([[1.16, -0.40], [1.16, -0.02], [1.34, -0.04], [1.34, -0.38]], -1.30, -0.26, 0.45), { fill: 0.2, weight: 0.8 });
    add(new Mesh().tube([[-1.76, 1.24, -0.20], [-1.76, 0.80, -0.12], [-1.76, 0.42, -0.06]], 0.035, 0.9, 10), { fill: 0.28, weight: 0.8 });

    return {
      parts, spin: [108, 177, 5.0, 4.2], cam: { c: [-0.18, -0.42, 0], D: 13, yaw: -0.52, pit: 0.34, w: 9.6, h: 5.0 },
      air: [
        { share: 0.55, p: [[-5.4, 0.35, 1.30, 0], [-3.7, 0.42, 1.12, 0], [-2.9, 0.62, 1.10, 0], [-2.0, 0.80, 1.10, 0], [-1.5, 0.82, 1.10, 0], [-0.62, 0.84, 1.06, 0]] },
        { share: 0.45, p: [[-5.4, 0.10, 0.80, 0], [-3.7, 0.30, 0.76, 0], [-2.9, 0.50, 0.80, 0], [-1.95, 0.66, 0.74, 0], [-1.5, 0.52, 0.69, 0], [-0.05, 0.58, 0.63, 0.1], [0.5, 0.50, 0.70, 1], [1.0, 0.52, 0.72, 0.95], [1.9, 0.50, 0.80, 0.55], [2.5, 0.38, 0.92, 0.45], [3.1, 0.45, 0.88, 0.35]] }],
    };
  };
})();
