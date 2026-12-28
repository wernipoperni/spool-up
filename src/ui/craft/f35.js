// Lockheed Martin F-35B: page entry with the button that turns a jet into something that hovers, and the cutaway of its F135 with the swivel nozzle, the clutch and the lift fan.
(() => {
  'use strict';
  const { pc, END, elsewhere } = PlaneKit, { kit, R0, R1 } = ModelKit, { TAU, mix, clamp, M4, Mesh } = Geo, svg = 'http://www.w3.org/2000/svg';
  const seen = { swivel: 0, lift: 0, door: 0, below: 0, grip: 0, up: false, ear: [330, 50] }; // what drawing and map cannot ask the sound for, hear() leaves here

  // Seen from above: the two fins, the round lift fan behind the cockpit with the extra intakes behind it, and what the jets do.
  const E = s => s.engines[0], FIN = [[-2.7, 1.22], [-5.1, 1.62], [-6.2, 2.32], [-5.5, 2.36]], FAN = 1.9;
  const follow = s => {
    seen.swivel = s.swivel; seen.lift = s.lift; seen.door = s.doors[0]; seen.below = s.doors[2]; seen.grip = s.slip; seen.up = s.kind === 'up'; seen.ear = s.ear;
    const e = E(s), power = e.lit ? 0.25 + 0.75 * Math.pow(e.n1 / 100, 1.5) : 0, d = Math.sin(s.swivel), blow = Math.min(1, s.lift);
    for (const g of document.querySelectorAll('#plan .craft, #map .craft')) {
      if (!g.extra) {
        const put = (tag, at, css) => { const p = document.createElementNS(svg, tag); for (const k in at) p.setAttribute(k, at[k]); Object.assign(p.style, { vectorEffect: 'non-scaling-stroke', pointerEvents: 'none' }, css); g.append(p); return p; }, line = { stroke: 'var(--line)', strokeWidth: '1px' };
        for (const k of [-1, 1]) put('path', { d: 'M' + FIN.map(([x, y]) => `${y * k} ${-x}`).join('L') + 'Z' }, Object.assign({ fill: '#14171b' }, line));
        const slot = [-1, 1].map(k => put('rect', { x: k * 0.36 - 0.27, y: -1.02, width: 0.54, height: 0.62 }, Object.assign({ fill: 'none' }, line)));
        g.extra = { slot, fan: put('circle', { cx: 0, cy: -FAN, r: 0.64 }, Object.assign({ fill: 'none' }, line)), air: put('circle', { cx: 0, cy: -FAN, r: 0.5 }, { fill: 'var(--air)' }), posts: [-1, 1].map(k => put('circle', { cx: k * 3.0, cy: 0.9, r: 0.2 }, { fill: 'var(--air)' })), jet: put('circle', { cx: 0, cy: 5.7, r: 0.8 }, { fill: 'var(--fire, #ff9a4d)' }) };
      }
      const q = g.extra; q.fan.style.opacity = (0.35 + 0.65 * s.doors[0]).toFixed(2); q.slot.forEach(p => { p.style.opacity = (0.8 * s.doors[1]).toFixed(2); }); q.air.style.opacity = (0.75 * blow).toFixed(2); q.posts.forEach(p => { p.style.opacity = (0.7 * d * power * (s.doors[3] > 0.9 ? 1 : 0)).toFixed(2); });
      q.jet.style.opacity = (0.75 * d * power).toFixed(2); q.jet.setAttribute('r', (0.45 + 0.6 * d * power * (0.94 + Math.random() * 0.12)).toFixed(2));
    }
  };

  const hear = s => {
    follow(s); const e = E(s), v = s.speed * 3.6, some = s.doors.some(d => d > 0.02);
    if (s.fly !== null) return v < 200 ? 'At this speed the wing carries very little. The fan in front and the nozzle at the back hold it up, and the fan sings two notes at once.' : v < 650 ? 'No afterburner, all doors shut. At this speed it’s an ordinary jet with one engine.' : 'One engine, full afterburner. The roar only arrives when the jet itself points at you.';
    if (s.hang === 1) return s.place[2] < 1 ? s.locked ? 'Full power, and it gets light.' : 'It waits until the lift fan is up to speed.' : s.place[2] < 11 ? 'It rises on a cold jet in front and a hot one at the back. Both hit the ground and spread out flat, that’s the rumble.' : 'It hangs still. The two clear notes are the lift fan: two rows of blades that turn against each other.';
    if (s.hang === 2) return 'The nozzle swings aft, bit by bit, and pushes it forward. The notes of the fan climb: the engine gives all it has.';
    if (s.motion === 'air') return s.lift > 0.12 && s.hang === 3 ? 'The clutch has let go. The fan runs down, the doors close, and the wing carries everything.' : e.ab > 0.1 ? 'The jet points back at you now. Not a single note is left in it.' : 'The wing carries it now, and the jet points back at you.';
    if (s.speed > 1) return 'No doors, no fan: a takeoff like any other fighter’s, with full afterburner.';
    if (e.lit && e.running) {
      if (s.button && !s.locked) return s.doors[4] < 1 ? 'The doors open one after another: above the lift fan, behind it, below it, under the wings, and at the back.' : s.slip < 0.01 ? 'The whirring is the nozzle. Its rings turn against each other, and the whole pipe bends down.' : 'The clutch takes hold and rubs. It has to bring the fan up to speed from a standstill.';
      if (!s.button && some) return s.lift > 0.24 ? 'The clutch has let go. The fan runs down by itself, listen to its notes sink.' : s.swivel > 0.05 ? 'The nozzle swings back up.' : 'The doors close in reverse order.';
      if (s.locked) return e.n1 > 75 ? 'Two clear notes a little apart, and a broad roar around them. This is what a hover sounds like.' : 'Locked: engine and fan turn as one. The two notes belong to the fan, they climb with the lever.';
    }
    if (e.ab > 0.1) return elsewhere(s) || 'Full afterburner. The tearing comes from shock waves in the jet, more than a hundred each second.';
    if (e.lit && !e.running) return e.since < 3 ? 'Fire. Within three seconds the groan is buried under a roar.' : 'Everything climbs at once: the core first, the fan at the front a few seconds behind.';
    if (e.starter) return 'The groan is an electric motor that turns the whole core. Later, the same machine is the generator.';
    if (e.lit && e.n1 > 88) return 'Full power without afterburner. The roar has buried the notes of the fan.';
    if (e.lit && e.n1 > 52) return 'The notes of the fan climb with the lever, and the roar of the jet grows underneath.';
    if (e.lit) return s.view === 'behind' ? 'From behind, idle sounds darker: less hiss, more rush.' : 'A bright hiss with two thin notes in it, and hardly any bass. That’s the fan, heard from the front.';
    if (e.n2 > 3) return 'No fire. The notes slide down until the blades stand still.';
    if (s.apu.n > 3) return !s.apu.on ? 'The small turbine of the power package is the last to stop.' : s.apu.ready ? 'A steady rush, with a handful of thin notes that never climb.' : 'A small gas turbine speeds up. It will make the electricity for the start.';
    return s.battery ? 'The battery is on. A faint hum in the cockpit, nothing else.' : 'Cold and dark. Nothing turns.';
  };

  Planes.f35 = {
    name: 'F-35B Lightning II', engine: '1 x Pratt & Whitney F135, lift fan', fact: 'At the press of a button, a clutch ties the engine to a second fan behind the cockpit. Then the jet can stand in the air.',
    count: 1, sides: [''], pick: 0, auto: 'Start the engine', view: 'beside', warmSet: { battery: 1, apu: 1, fuel1: 1 }, quit: ['battery', 'apu', 'stovl'],
    // straight up: no runway on the map, and you stand closer
    get off() { return seen.up ? ['Nozzle down, fan at full speed. In a moment it lifts off.', 'It’s on its way.'] : undefined; },
    views: [['beside', 'Beside the wing', [-0.5, -11.4]], ['front', 'In front', [13.2, -2.8]], ['behind', 'Behind', [-17.5, -7.6]], ['cockpit', 'Cockpit', [4.7, 0]]],
    groups: [
      { title: 'Aircraft', items: [{ c: 'battery', kind: 'toggle', label: 'Battery', tip: 'Electricity until the power package runs.' }, { c: 'apu', kind: 'toggle', label: 'IPP', tip: 'Integrated power package: a small gas turbine that makes electricity for the start, and cooling air.' }] },
      { title: 'Engine', items: [{ c: 'fuel1', kind: 'guard', label: 'Engine', tip: 'Off or run. The computer does the rest: motor, spark, fuel.' }, { c: 'stovl', kind: 'toggle', label: 'STOVL', tip: 'Short takeoff and vertical landing. In the F-35C, the version for aircraft carriers, the same button lowers the tailhook.' }] },
    ],
    levers: [{ c: 'throttle1', label: 'Throttle', main: 1 }], gate: 0.72, marks: [[0, 'Idle'], [0.72, 'Military'], [1, 'Max']],
    side: [{ c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      { do: 'Battery on', how: ['Flip *Battery*.', 'This start is all electric. No air hose, no cart, no cartridge. The battery only has to wake up the next bigger thing.'], c: ['battery'], done: (s, u) => u.battery || E(s).running, ask: 'Turn on the battery.' },
      { do: 'IPP on', how: ['Flip *IPP*.', 'IPP means integrated power package. It’s a small gas turbine inside the aircraft. Think of a power generator on a construction site: it runs so that the big machine can start.'], c: ['apu'], done: (s, u) => u.apu || E(s).running, ask: 'Turn on the IPP, the small gas turbine that makes the electricity.' },
      { do: 'IPP: wait for full speed', how: ['Press nothing, just listen.', 'It whistles its way up, lights, and settles into a steady rush. From then on you hear a few thin notes that never move. They stay when everything else is climbing.'], ready: () => false, done: s => s.apu.ready || E(s).running, now: s => pc(s.apu.n), bar: s => s.apu.n / 100, busy: s => s.apu.on ? `The IPP speeds up, ${pc(s.apu.n)}.` : 'The IPP needs the battery first.' },
      { do: 'Engine to run', how: ['Flip *Engine* up.', 'That’s all the pilot does. In older jets you count percentages and open the fuel at the right moment. Here a computer does that, so there is nothing you can do too early.'], c: ['fuel1'], done: s => E(s).fuel, ask: 'Engine switch to run. The rest happens by itself.' },
      { do: 'Motor turns the core', how: ['Press nothing, just listen.', 'The electricity goes to the generator on the engine. For now it’s used the other way around, as a motor, and it groans under the load. Fuel and spark come once enough air flows through.'], ready: () => false, done: s => E(s).lit, now: s => pc(E(s).n2), bar: s => s.motored / 17.6, busy: s => s.late ? s.apu.ready ? 'It still turns too fast for the motor. It has to run down first.' : 'No electricity for the motor. The IPP has to run first.' : 'The motor turns the core. The computer waits for the right moment.' },
      { do: 'Wait for idle', how: ['Press nothing, it speeds up by itself.', 'The groan turns into a roar within three seconds. Then the core shoots up and the fan follows. At the end most of the bass is gone, and a bright hiss is left.'], ready: () => false, done: s => E(s).running && (E(s).since < 0 || E(s).since > 16), now: s => pc(E(s).n2), bar: s => E(s).n2 / 70, busy: s => `It burns and climbs to idle, N2 ${pc(E(s).n2)} of 70%.` },
      { do: 'STOVL on', how: ['Flip *STOVL*.', 'Now the jet rebuilds itself. First the doors open, one after another. Then the nozzle at the back swivels down. Look at the drawing while it happens.'], c: ['stovl'], done: s => s.button || s.tested, ask: 'Press STOVL and watch the drawing.' },
      { do: 'Clutch engages', how: ['Press nothing, just listen.', 'A clutch like in a car, only for tens of thousands of horsepower. It grabs while the engine idles, rubs for a few seconds, and locks. After that the engine turns the lift fan behind the cockpit through a long shaft.'], ready: () => false, done: s => s.tested, bar: s => (s.doors.reduce((a, b) => a + b, 0) / 5 + s.swivel / 1.57 + s.slip) / 3, busy: s => s.doors[4] < 1 ? 'The doors open one after another.' : s.slip < 0.01 ? 'The nozzle swivels down.' : `The clutch takes hold, the fan speeds up. ${pc(s.slip * 100)}.` },
    ],
    then: [
      { do: 'Throttle up, then back', how: ['Push the *Throttle* lever| at the bottom right| up to the orange line. The up arrow key works too.', 'Two notes climb out of the noise. Those are the two rows of blades in the lift fan. They turn against each other at the same speed, but one has more blades than the other. Above the line nothing more happens: with the nozzle down there is no afterburner.'], main: 1, done: s => s.locked && E(s).n1 > 80 },
      { do: 'Takeoff or Fly-by', how: ['Press *Takeoff* or *Fly-by*| at the bottom left|.', 'With STOVL on it rises straight up, right in front of you. A real one can only do that when it’s light on fuel, with a load it needs a short run. With STOVL off it takes off like any other fighter. Fly-by slower than 200 km/h: it comes hanging on its fan.'], act: 1 },
      { do: 'STOVL off', how: ['Flip *STOVL* back.', 'Everything runs backwards: the clutch lets go, the fan runs down, the nozzle swings up, and the doors close.'], c: ['stovl'], done: s => s.tested && !s.button && s.swivel < 0.05 },
      { do: 'Lever past the orange line', how: ['Push the *Throttle* lever| at the bottom right| up, past the orange line.', 'Now the whole engine blows out the back again. Above the line more fuel burns in the jet itself. That makes 41,000 pounds of thrust instead of 27,000, all from one engine.'], main: 1, done: s => E(s).ab > 0.1 },
      { do: 'Shut down: lever back, engine off', how: ['Lever all the way down, then *Engine* off. Or simply press *Shut down*.', END[1]], main: 1, c: ['fuel1'], end: 1 },
    ],
    offText: 'Engine off.',
    get idle() { return seen.grip >= 1 ? 'Engine and lift fan are locked together. Push the throttle, or press Takeoff right away.' : 'It idles. Press STOVL to turn it into a hovering jet, or push the lever past the gate for afterburner.'; }, hear,
    dials: [['Fan', 'n1', 110, '%', 104], ['Core', 'n2', 110, '%'], ['EGT', 'egt', 1040, ' °C'], ['Lift fan', 'lift', 110, '%']],
    // sharp nose, the edge along the body, intakes, thick wing, tailplanes that reach far behind the nozzle
    body: [[7.8, 0], [7.35, 0.20], [6.4, 0.50], [5.2, 0.78], [4.0, 0.98], [3.75, 1.04], [3.45, 1.62], [2.9, 1.80], [2.2, 1.92], [-0.18, 5.30], [-1.78, 5.34], [-2.55, 2.06], [-3.75, 1.96], [-5.55, 3.40], [-6.95, 3.42], [-7.75, 1.50], [-7.55, 1.20], [-5.6, 1.08], [-5.4, 0.74], [-6.6, 0.60], [-6.72, 0]],
    pods: [{ x: -0.6, y: 0, w: 1.25, l: 5.9 }], box: [14.6, -19.4, 13.4], tail: null,
    pass: [950, 50, 80, 1100], // fly-by: km/h, metres, slowest, fastest
    fly: 'Low, all doors shut, full afterburner: 950 km/h, 50 m above you. First you see it, then you hear it.', speed: 1,
    away: { get runway() { return seen.ear; }, get reach() { return seen.up ? 700 : 1350; }, size: 3.1, turn: 0.27 },
  };

  // --- Pratt & Whitney F135-PW-600 with the Rolls-Royce lift system ---
  // Three fan stages, six compressor stages, one wheel and two more behind the fire. The pipe at the back is cut twice at a slant: turn the middle piece half a turn, and it bends down.
  // From the front of the engine a shaft runs forward to the clutch and into a bevel gear, which drives two fans in opposite directions.
  const TILT = 95 / 4 * Math.PI / 180, P2 = 3.36, P3 = 4.22, FX = -5.95; // slant of the two cuts, where they cross the axis, axis of the lift fan
  const about = (x, b, a) => [M4.move(x, 0, 0), M4.rotZ(b), M4.rotX(a), M4.rotZ(-b), M4.move(-x, 0, 0)].reduce(M4.mul); // turns by a round an axis that leans by b
  const BEND = Array.from({ length: 61 }, (_, k) => { const f = Math.max(0.002, k / 60 * Math.PI), m = M4.mul(about(P2, TILT, f), about(P3, -TILT, -f)); return [Math.acos(clamp(m[0], -1, 1)), f, Math.PI - Math.atan2(m[2], m[1])]; }); // how far it bends when the middle piece has turned by f, and by how much the first ring must turn to keep that straight down
  const bent = () => { const a = clamp(seen.swivel, BEND[0][0], BEND[60][0]); let k = 1; while (k < 60 && BEND[k][0] < a) k++; const [p, q] = [BEND[k - 1], BEND[k]], t = clamp((a - p[0]) / (q[0] - p[0]), 0, 1), f = mix(p[1], q[1], t), A = M4.rotX(mix(p[2], q[2], t)), B = M4.mul(A, about(P2, TILT, f)); return [A, B, M4.mul(B, about(P3, -TILT, -f))]; };

  Models.f35 = () => {
    const { parts, add, shell, row, drum, pipes, fire, low, high } = kit();
    const outO = [[-2.34, 0.78], [-2.29, 0.86], [-2.16, 0.86], [-2.12, 0.80], [-0.86, 0.82], [-0.82, 0.90], [-0.70, 0.90], [-0.66, 0.84], [0.60, 0.85], [1.30, 0.86], [1.34, 0.92], [1.44, 0.92], [1.48, 0.86], [2.66, 0.86], [2.70, 0.94], [2.80, 0.94]], outI = outO.map(([x], k) => [x, x < -0.8 ? 0.765 : x < 0.6 ? 0.79 : 0.815]);
    shell(outO, outI, { fill: 0.17 }, 0.30);
    // guide vanes, nose cone, three fan stages
    add(new Mesh().blades({ x: -2.17, r0: 0.22, r1: 0.76, n: 20, c0: 0.17, c1: 0.2, t0: 0.02, t1: 0.08, camber: 0.02, nu: 3, nv: 4, a0: R0, a1: R1, id: 0.2 }), { weight: 0.6, fill: 0.14 });
    drum([[-2.56, 0.09], [-2.42, 0.14], [-2.24, 0.20], [-2.06, 0.24]], null, { fill: 0.2 }, 0.2); drum([[-2.04, 0.25], [-1.50, 0.34], [-0.92, 0.42], [-0.92, 0.16]], low, {}, 0.4);
    [[-1.84, 0.28, 20, 0.40, 0.42], [-1.42, 0.35, 38, 0.24, 0.48], [-1.06, 0.40, 40, 0.20, 0.52]].forEach(([x, r, n, c, t], k) => add(new Mesh().blades({ x, r0: r, r1: 0.755, n, c0: c * 0.85, c1: c, t0: t, t1: 1.05, camber: 0.1, nu: 4, nv: 7, id: 0.1 + k * 0.2 }), { turn: low, fill: 0.24 - k * 0.01, weight: 0.75, blur: k ? 0 : 1 }));
    [[-1.62, 0.32, 42], [-1.24, 0.375, 48], [-0.86, 0.42, 54]].forEach(([x, r, n], k) => add(new Mesh().blades({ x, r0: r, r1: 0.76, n, c0: 0.12, c1: 0.12, t0: -0.35, t1: -0.25, a0: R0, a1: R1, nv: 3, nu: 3, id: 0.2 + k * 0.1 }), { weight: 0.45, fill: 0.13 }));
    // core: six compressor stages, ring of fire, one high and two low pressure turbine wheels
    const caseO = [[-0.68, 0.64], [-0.52, 0.66], [0.10, 0.60], [0.50, 0.53], [0.66, 0.59], [1.04, 0.60], [1.36, 0.62], [1.66, 0.655], [1.88, 0.65]]; shell(caseO, caseO.map(([x, r], k) => [x, r - (k ? 0.04 : 0.01)]), { fill: 0.15 }, 0.50); pipes([[-0.30, 0.69, 2.7], [0.16, 0.635, 3.4], [0.58, 0.625, 2.4], [1.20, 0.655, 3.6]]);
    drum([[-0.60, 0.16], [-0.60, 0.40], [0.46, 0.46], [0.46, 0.16]], high, {}, 0.35); for (let k = 0; k < 6; k++) { const t = k / 5; row(mix(-0.52, 0.38, t), mix(0.40, 0.455, t), mix(0.62, 0.52, t), 32 + k * 5, mix(0.13, 0.09, t), high); }
    drum([[-2.0, 0.085], [1.86, 0.085]], low, { fill: 0.24 }, 0.6);
    add(new Mesh().lathe([[0.54, 0.45], [0.58, 0.53], [0.74, 0.55], [0.94, 0.53], [1.02, 0.49]], R0 - 0.2, R1 + 0.2, 80, 0.2, 0.8).lathe([[0.54, 0.45], [0.58, 0.37], [0.74, 0.35], [0.94, 0.38], [1.02, 0.42]], R0 - 0.2, R1 + 0.2, 80, 0.25, 0.8), { heat: 1, fill: 0.2 }); fire(0.78, 0.45, 0.17, 0.066);
    drum([[1.06, 0.16], [1.06, 0.42], [1.28, 0.42], [1.28, 0.16]], high, { heat: 0.35, fill: 0.14 }, 0.45); row(1.17, 0.42, 0.565, 44, 0.13, high, { heat: 1.1 });
    drum([[1.36, 0.16], [1.36, 0.41], [1.84, 0.39], [1.84, 0.16]], low, { heat: 0.12 }, 0.5); row(1.46, 0.41, 0.595, 46, 0.12, low, { heat: 0.6 }); row(1.72, 0.395, 0.61, 46, 0.12, low, { heat: 0.4 });
    add(new Mesh().lathe([[1.90, 0.39], [2.10, 0.37], [2.36, 0.26], [2.62, 0.06], [2.65, 0]], 0, TAU, 48, 0.55), { heat: 0.12, fill: 0.17 });
    // the thick vanes behind the turbine hold the flame of the afterburner, no rings stand in the way
    add(new Mesh().blades({ x: 2.14, r0: 0.38, r1: 0.80, n: 15, c0: 0.36, c1: 0.42, t0: 0.12, t1: 0.05, camber: 0.10, nu: 4, nv: 3, a0: R0, a1: R1, id: 0.3 }), { weight: 0.7, fill: 0.18, heat: 0.14, warm: v => v.ab * 1.0 });
    const bars = new Mesh(); for (let k = 0; k < 15; k++) { const a = R0 + (R1 - R0) * (k + 0.5) / 15, c = Math.cos(a), s = Math.sin(a); bars.tube([[2.40, 0.34 * c, 0.34 * s], [2.40, 0.78 * c, 0.78 * s]], 0.020, 0.2 + k % 3 * 0.2, 6); } add(bars, { fill: 0.3, weight: 0.5, warm: v => clamp(v.ab * 3, 0, 1) * 1.9 });

    // The swivel nozzle: three pieces of pipe with rings of teeth between them. Each is a straight pipe whose ends are cut at a slant.
    const cut = (p, q, a, b, r0, r1, id) => { // from x = p to q, leaning by a and b there
      const m = new Mesh(), n = 6, out = Array.from({ length: n + 1 }, (_, k) => [mix(p, q, k / n), mix(r0, r1, k / n)]); m.lathe(out, 0, TAU, 72, id).lathe(out.map(([x, r]) => [x, r - 0.035]), 0, TAU, 72, id + 0.05, 0.6);
      for (let k = 0; k < m.v.length; k += 8) m.v[k] += m.v[k + 1] * mix(a, b, (m.v[k] - p) / (q - p)); return m;
    };
    const lean = Math.tan(TILT), ringAt = (x, r, b, teeth, id) => { const m = new Mesh().lathe([[-0.045, r - 0.02], [-0.045, r + 0.07], [0.045, r + 0.07], [0.045, r - 0.02]], 0, TAU, 72, id); for (let k = 0; k < teeth; k++) { const a = k / teeth * TAU, c = Math.cos(a), s = Math.sin(a); m.tube([[0, (r + 0.07) * c, (r + 0.07) * s], [0, (r + 0.10) * c, (r + 0.10) * s]], 0.017, k % 2 * 0.4, 4); } return m.place(M4.mul(M4.move(x, 0, 0), M4.rotZ(b))); };
    const [ta, tb, tc] = [0, 1, 2].map(k => () => bent()[k]), glow = { warm: v => v.ab * 0.34 + v.heat * 0.03 };
    add(cut(2.84, P2 - 0.03, 0, -lean, 0.86, 0.84, 0.15), Object.assign({ fill: 0.18, weight: 0.95, turn: ta }, glow)); add(ringAt(2.84, 0.86, 0, 40, 0.7), { fill: 0.28, weight: 0.9, turn: ta });
    add(cut(P2 + 0.03, P3 - 0.03, -lean, lean, 0.84, 0.80, 0.45), Object.assign({ fill: 0.18, weight: 0.95, turn: tb }, glow)); add(ringAt(P2, 0.84 / Math.cos(TILT) - 0.05, TILT, 44, 0.7), { fill: 0.28, weight: 0.9, turn: tb });
    add(cut(P3 + 0.03, 4.78, lean, 0, 0.80, 0.78, 0.75), Object.assign({ fill: 0.18, weight: 0.95, turn: tc }, glow)); add(ringAt(P3, 0.80 / Math.cos(TILT) - 0.05, -TILT, 42, 0.7), { fill: 0.28, weight: 0.9, turn: tc });
    const petal = new Mesh(), n = 15, P = [[4.76, 0.83], [5.06, 0.76], [5.30, 0.67], [5.72, 0.70]]; for (let k = 0; k < n; k++) petal.lathe(P, k / n * TAU, (k + 0.94) / n * TAU, 5, 0.1 + (k % 5) * 0.17).lathe(P.map(([x, r], i) => [x, r - (i < 3 ? 0.045 : 0.012)]), k / n * TAU, (k + 0.94) / n * TAU, 5, 0.15 + (k % 5) * 0.17, 0.6);
    add(petal, { fill: 0.18, flare: [4.8, 5.72], turn: tc, warm: v => v.ab * 0.30 + v.heat * 0.05 });

    // --- lift fan: built lying down like everything else, then stood up. Its x points to the ground ---
    const stand = M4.mul(M4.move(FX, 0, 0), M4.rotZ(-Math.PI / 2)), fan = { a: 0, was: 0, air: 0 }, W = 0.92;
    const roll = v => { const d = v.a1 - fan.was; fan.was = v.a1; if (d > 0 && d < 1.5) { fan.a += d * clamp(seen.lift / Math.max(0.05, v.n1), 0, 1.6); fan.air += d * clamp(seen.lift, 0, 1); } return fan.a; };
    const upper = v => M4.mul(stand, M4.rotX(roll(v))), lower = () => M4.mul(stand, M4.rotX(-fan.a)), open = M4.mul(stand, M4.rotX(0.62)), fixed = () => open, input = v => M4.rotX(fan.a);
    const duct = [[-0.62, 1.06], [-0.58, 1.10], [-0.50, 1.06], [-0.40, 0.99], [0.44, 0.99], [0.50, 1.05], [0.58, 1.05], [0.62, 0.99], [0.92, 0.95]]; shell(duct, duct.map(([x], k) => [x, k === 0 ? 1.05 : x < -0.45 ? W + 0.05 : W]), { fill: 0.17, turn: fixed }, 0.2);
    add(new Mesh().blades({ x: -0.26, r0: 0.40, r1: W - 0.02, n: 24, c0: 0.22, c1: 0.28, t0: 0.5, t1: 1.0, camber: 0.1, nu: 4, nv: 6, id: 0.1 }), { turn: upper, fill: 0.24, weight: 0.8 }); add(new Mesh().blades({ x: 0.24, r0: 0.40, r1: W - 0.02, n: 28, c0: 0.20, c1: 0.24, t0: -0.5, t1: -1.0, camber: -0.1, nu: 4, nv: 6, id: 0.4 }), { turn: lower, fill: 0.22, weight: 0.7 });
    add(new Mesh().lathe([[-0.54, 0], [-0.52, 0.10], [-0.45, 0.24], [-0.36, 0.34], [-0.30, 0.38], [-0.16, 0.40], [-0.16, 0.33]], R0 - 0.35, R1, 56, 0.3), { turn: fixed, fill: 0.17 }); // hub, open towards you
    add(new Mesh().lathe([[-0.34, 0.33], [-0.34, 0.40], [-0.17, 0.40], [-0.17, 0.33], [-0.34, 0.33]], 0, TAU, 48, 0.6), { turn: upper, fill: 0.2, weight: 0.7 }); add(new Mesh().lathe([[0.17, 0.33], [0.17, 0.40], [0.34, 0.40], [0.34, 0.33], [0.17, 0.33]], 0, TAU, 48, 0.6), { turn: lower, fill: 0.2, weight: 0.7 });
    add(new Mesh().lathe([[0.36, 0.39], [0.60, 0.32], [0.80, 0.16], [0.86, 0]], 0, TAU, 48, 0.4), { turn: fixed, fill: 0.17 }); add(new Mesh().blades({ x: 0.52, r0: 0.36, r1: W, n: 18, c0: 0.16, c1: 0.16, t0: 0.2, t1: 0.2, camber: 0.05, nu: 2, nv: 2, a0: R0, a1: R1, id: 0.5 }), { turn: fixed, fill: 0.13, weight: 0.45 });
    // bevel gears: a small wheel on the shaft between two big ones, so one goes left and the other right
    const bevel = (r0, r1, x0, x1, teeth, id) => { const m = new Mesh().lathe([[x0, 0.05], [x0, r0], [x1, r1], [x1, 0.05]], 0, TAU, 40, id); for (let k = 0; k < teeth; k++) { const a = k / teeth * TAU, c = Math.cos(a), s = Math.sin(a); m.tube([[x0, r0 * c, r0 * s], [x1, r1 * c, r1 * s]], 0.013, k % 2 * 0.5, 4); } return m; };
    add(bevel(0.29, 0.20, -0.16, -0.09, 30, 0.8), { turn: upper, fill: 0.27, weight: 0.8 }); add(bevel(0.20, 0.29, 0.09, 0.16, 30, 0.8), { turn: lower, fill: 0.27, weight: 0.8 });
    add(bevel(0.08, 0.15, 0.19, 0.28, 16, 0.2).place(M4.move(FX, 0, 0)), { turn: input, fill: 0.3, weight: 0.8 });
    // shaft and clutch: the rear plates always turn with the engine, the front ones only when it has taken hold
    drum([[-4.42, 0.075], [-2.0, 0.075]], low, { fill: 0.25 }, 0.6); const mark = new Mesh(); for (const x of [-4.36, -3.5, -2.72]) mark.lathe([[x, 0.07], [x, 0.125], [x + 0.10, 0.125], [x + 0.10, 0.07]], 0, TAU, 32, 0.8); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; for (const x of [-4.36, -3.5, -2.72]) mark.tube([[x - 0.02, 0.10 * Math.cos(a), 0.10 * Math.sin(a)], [x + 0.12, 0.10 * Math.cos(a), 0.10 * Math.sin(a)]], 0.014, 0.1, 5); } add(mark, { turn: low, fill: 0.28, weight: 0.8 });
    const plates = (list, id) => { const m = new Mesh(); for (const x of list) { m.lathe([[x, 0.10], [x, 0.31], [x + 0.03, 0.31], [x + 0.03, 0.10]], 0, TAU, 48, id); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; m.tube([[x + 0.015, 0.31 * Math.cos(a), 0.31 * Math.sin(a)], [x + 0.015, 0.345 * Math.cos(a), 0.345 * Math.sin(a)]], 0.018, 0.5, 4); } } return m; }, rubs = () => clamp(seen.grip < 1 ? Math.sin(Math.PI * seen.grip) * 0.4 : 0, 0, 1);
    add(plates([-4.50, -4.62, -4.74], 0.3), { turn: v => M4.mul(M4.move(0.05 * (1 - Math.min(1, seen.grip * 5)), 0, 0), low(v)), fill: 0.26, weight: 0.8, warm: rubs }); add(plates([-4.56, -4.68, -4.80], 0.7), { turn: input, fill: 0.2, weight: 0.8, warm: rubs });
    drum([[-5.70, 0.06], [-4.52, 0.06]], input, { fill: 0.25 }, 0.4); const bell = [[-4.92, 0.12], [-4.88, 0.40], [-4.42, 0.40], [-4.38, 0.14]]; shell(bell, bell.map(([x, r]) => [x, r - 0.03]), { fill: 0.16 }, 0.3);

    // doors: the big one over the fan opens like the hood of a car, below hangs the one on the far side, the near one is left out
    const leaf = (w, l) => { const p = []; for (let k = 0; k <= 10; k++) { const z = mix(-w, w, k / 10); p.push([0.10 * (1 - z * z / w / w), z]); } return new Mesh().extrude(p, -l, 0, 0.5, false).extrude(p.map(([y, z]) => [y + 0.035, z]), -l, 0, 0.55, false).extrude([[0, -w], [0.035, -w], [0.035, w], [0, w]], -l, -l + 0.03, 0.9); };
    add(leaf(1.02, 2.2), { fill: 0.15, weight: 0.8, turn: () => M4.mul(M4.move(FX + 1.12, 0.70, 0), M4.rotZ(-1.12 * seen.door)) });
    add(new Mesh().extrude([[0, 0], [0, 1.0], [0.03, 1.0], [0.03, 0]], -1.05, 1.05, 0.5), { fill: 0.14, weight: 0.7, turn: () => M4.mul(M4.move(FX, -1.06, -1.04), M4.rotX(1.45 * seen.below)) });

    // Moving air as threads: down through the fan, out of the nozzle whichever way it points, and the two pipes under the wings that keep it level.
    let seed = 17; const rnd = () => { const v = Math.sin(seed += 12.9898) * 43758.5453; return v - Math.floor(v); }, PATH = 1.0;
    const threads = (x0, reps, r0, spread, count, o) => { for (let g = 0; g < 3; g++) { const m = new Mesh(); for (let k = 0; k < count; k++) { const a = rnd() * TAU, R = Math.sqrt(0.06 + 0.94 * rnd()) * r0, u = rnd() * PATH * 0.6, l = 0.28 + 0.34 * rnd(); for (let j = 0; j < reps; j++) { const x = x0 + u + j * PATH, w = 1 + spread * (x - x0); m.tube([[x, R * Math.cos(a) * w, R * Math.sin(a) * w], [x + l, R * Math.cos(a) * (w + spread * l), R * Math.sin(a) * (w + spread * l)]], 0.011, rnd(), 4, 0.004); } } o(m, g); } };
    const slide = (q, g) => M4.move((q + g / 3) % 1 * 0.4, 0, 0);
    threads(-2.5, 2, 0.88, -0.06, 11, (m, g) => add(m, { fill: 0.5, weight: 0.35, show: () => seen.lift > 0.10 && seen.door > 0.9, turn: () => M4.mul(M4.move(-0.14, 0, 0), M4.mul(stand, slide(fan.air * 0.9, g))) }));
    threads(0.95, 3, 0.80, 0.05, 12, (m, g) => add(m, { fill: 0.5, weight: 0.35, show: () => seen.lift > 0.10, turn: () => M4.mul(stand, slide(fan.air * 0.9, g)) }));
    threads(5.55, 3, 0.56, 0.07, 12, (m, g) => add(m, { fill: 0.5, weight: 0.35, warm: v => 1.0 * v.heat, show: v => v.n1 > 0.12 && v.ab < 0.02, turn: v => M4.mul(tc(), slide(v.flow[1] * 5, g)) }));
    for (const side of [1, -1]) add(new Mesh().tube([[-0.48, -0.60, side * 0.62], [-0.48, -0.70, side * 1.05], [-0.48, -0.76, side * 1.45], [-0.48, -0.90, side * 1.66], [-0.48, -1.16, side * 1.70]], 0.13, 0.3, 20, 0.11), { fill: 0.2, weight: 0.8 });
    // the starter-generator hangs under the core
    add(new Mesh().lathe([[-0.02, 0], [0, 0.15], [0.12, 0.19], [0.62, 0.19], [0.70, 0.14], [0.72, 0]], 0, TAU, 32, 0.6).place(M4.move(0.10, -1.10, 0.12)), { fill: 0.25, weight: 0.9 }); add(new Mesh().extrude([[-0.90, 0.36], [-1.02, 0.34], [-1.28, 0.22], [-1.28, -0.10], [-1.02, -0.22], [-0.90, -0.24]], -0.10, 0.10, 0.3), { fill: 0.2, weight: 0.9 });

    return {
      parts, spin: [942, 1571, 4.9, 4.5], cam: { c: [-0.50, -0.45, 0], D: 17.5, yaw: -0.50, pit: 0.24, w: 14.6, h: 6.0 }, plume: { x: 5.72, r: 0.66, len: 6.4 },
      air: [
        { share: 0.36, p: [[-3.5, 0.66, 0.98, 0], [-2.3, 0.48, 0.76, 0], [-0.8, 0.68, 0.76, 0], [0.4, 0.64, 0.78, 0], [1.7, 0.68, 0.80, 0.05], [2.3, 0.62, 0.79, 0.15], [3.2, 0.56, 0.76, 0.25]] },
        { share: 0.64, p: [[-3.5, 0.30, 0.80, 0], [-2.3, 0.22, 0.60, 0], [-0.75, 0.43, 0.61, 0], [0.42, 0.465, 0.52, 0.1], [0.78, 0.40, 0.50, 1], [1.1, 0.43, 0.56, 0.95], [1.8, 0.40, 0.61, 0.6], [2.5, 0.20, 0.64, 0.45], [3.2, 0.06, 0.58, 0.4]] }],
    };
  };
})();
