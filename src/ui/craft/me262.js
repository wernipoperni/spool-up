// Messerschmitt Me 262 A: page entry with the slow start in four moves, and the cutaway of its Junkers Jumo 004 B with the two-stroke motor in the nose.
(() => {
  'use strict';
  const { some, all, fuels } = PlaneKit, PETROL = 800, MAIN = 2020, IDLE = 3230, seen = { tug: 0, run: 0, hz: 0, cone: 0 }; // seen: what the drawing needs to know beyond the engine
  const rpm = v => (Math.round(v / 10) * 10).toLocaleString('en-US');

  const engine = (k, who, first, text) => {
    const e = s => s.engines[k - 1], going = q => q.riedel === 'run' || q.lit;
    return [
      Object.assign({ how: text[0], done: s => going(e(s)) || e(s).running, now: s => rpm(e(s).turns) }, first(e)),
      { do: `${who}: gasoline and sparks`, how: text[1], c: ['starterPetrol' + k], ready: s => e(s).turns > PETROL && e(s).riedel === 'run', done: s => e(s).lit, now: s => rpm(e(s).turns), bar: s => e(s).turns / 1050,
        busy: s => `${who}: the little motor drags the jet engine up, now ${rpm(e(s).turns)} of ${rpm(PETROL)} turns a minute.`, ask: `${who}: gasoline and sparks on.` },
      { do: `${who}: main fuel`, how: text[2], c: ['fuel' + k], ready: s => e(s).lit && e(s).turns > MAIN, done: (s, u) => u['fuel' + k] || e(s).running, now: s => rpm(e(s).turns), bar: s => e(s).turns / MAIN,
        busy: s => e(s).riedel ? `${who}: motor and flame push together, now ${rpm(e(s).turns)} turns a minute.` : `${who}: only the flame is left. Listen to it. Now ${rpm(e(s).turns)} of ${rpm(MAIN)}.`, ask: `${who}: now the main fuel.` },
      { do: `${who}: wait for idle`, how: text[3], ready: () => false, done: s => e(s).running, now: s => rpm(e(s).turns), bar: s => e(s).turns / IDLE,
        busy: s => e(s).lit ? `${who}: it climbs by itself, now ${rpm(e(s).turns)} of ${rpm(IDLE)}.` : `${who}: the fire is out. Let it stop, then start again.` },
    ];
  };

  const hear = s => {
    const i = Math.max(0, [...document.querySelectorAll('#gauges .engine')].findIndex(g => g.classList.contains('picked'))), p = s.engines[i] || s.engines[0]; Object.assign(seen, { tug: p.tug ? 1 : 0, run: p.riedel === 'run' ? 1 : 0, hz: p.buzz, cone: p.lit ? Math.max(0, Math.min(1, (p.n1 - 45) / 45)) : 0 });
    const e = s.engines.reduce((a, b) => b.n1 > a.n1 ? b : a), inside = s.view === 'cockpit', r = s.engines.find(x => x.riedel === 'run'), pull = s.engines.find(x => x.riedel === 'pull'), young = s.engines.find(x => x.lit && !x.running);
    if (some(s, x => x.choke)) return 'Too much fuel, too little air. It rumbles, and the needle for the heat shoots up. Pull the lever back, or wait until it recovers.';
    if (pull) return pull.pulls < 3 ? 'The rope, and a cough. Pull again.' : 'It catches.';
    if (some(s, x => x.riedel === 'crank')) return 'An electric motor cranks the two-stroke. The same coughs, only without the rope.';
    if (r && !r.lit) return r.turns < 200 ? 'A lawnmower? Almost. The two-stroke motor in the nose races, then the clutch grabs and the heavy blades hold it back.' : 'Rattling, and very slowly higher. Ten horsepower pull at the whole engine.';
    if (r) return 'A deep hum under the rattle, near 55 hertz. That’s the young flame. Fire and motor now push together.';
    if (young && young.main < 0.02) return 'The motor has let go. Nothing is left but the hum of the flame, one low, trembling note.';
    if (young && young.main < 1) return 'The hum sinks for a moment. The flame changes from gasoline to the main fuel.';
    if (young) return young.turns < 3150 ? 'Now the whines climb out of the hum. The strongest comes from the first rows of blades, 27 in each.' : 'The hum dissolves, and everything else comes up at once.';
    if (s.fly !== null) return 'First a whine, then a dry roar pulls past. The engines hang free under the wings, so nothing hides them.';
    if (s.motion === 'air') return 'It leaves. The whine goes first, the roar stays longer.';
    if (s.speed > 1) return 'A long run. Two early jet engines push, and it takes its time.';
    if (e.lit && e.n1 > 85) return inside ? 'Full power. The whines come from left and right, the roar stays behind you.' : 'Full power: a thin, dry roar and a shrill whine. We found no recording of this, so it’s worked out from the blades and the thrust.';
    if (e.lit && e.n1 > 48) return 'The whine climbs, and behind it the jet begins to hiss and rasp.';
    if (all(s, x => x.running)) return 'Idle: a howl with a second one close beside it, over a coarse rush. The right engine turns a touch slower, so the two rub against each other.';
    if (e.lit) return 'Idle: a howl near 1,450 hertz with a second one close beside it, and a coarse rush.';
    if (e.turns > 500) return 'The fire is out. The howl slides down.';
    if (e.turns > 3) return 'Nothing but breath and a rattle, slower and slower.';
    return 'Cold and dark. Nothing turns.';
  };

  const twoStroke = k => [{ c: 'starter' + k, kind: 'push', label: 'Electric', hold: 1, tip: 'The usual way: an electric motor cranks the small two-stroke.' }, { c: 'ring' + k, kind: 'pump', label: 'Pull ring', tip: 'The way without electricity: a ring on a rope, in the very tip of the engine.' }, { c: 'starterPetrol' + k, kind: 'push', label: 'Gasoline', hold: 1, tip: 'Sprays gasoline and turns on the sparks. Lights once the engine turns fast enough. Lets go by itself.' }, { c: 'fuel' + k, kind: 'guard', label: 'Main fuel', tip: 'In the real cockpit you move the throttle from stop to idle.' }];

  Planes.me262 = {
    name: 'Messerschmitt Me 262 A', engine: '2 x Junkers Jumo 004 B', fact: 'The first jet fighter in service. Its engines lasted only 10 to 25 hours, then they were worn out.',
    count: 2, sides: ['left', 'right'], pick: 0, auto: 'Start both engines', view: 'beside', warmSet: { fuel1: 1, fuel2: 1 },
    views: [['beside', 'Beside the engine', [-0.4, -8.4]], ['front', 'In front', [8.0, -3.6]], ['behind', 'Behind', [-9.6, -5.4]], ['cockpit', 'Cockpit', [0.5, 0]]],
    groups: [{ title: 'Engine 1, left', items: twoStroke(1) }, { title: 'Engine 2, right', items: twoStroke(2) }],
    levers: [{ c: 'throttle1', label: '1', main: 1 }, { c: 'throttle2', label: '2', main: 1 }], marks: [[0, 'Idle'], [1, 'Max']], side: [{ c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      ...engine(1, 'Engine 1', e => ({ do: 'Engine 1: pull the ring', c: ['ring1'], ready: s => !e(s).riedel && e(s).turns < 300, busy: s => e(s).riedel === 'pull' ? 'The rope runs back.' : 'It still turns. Wait until it stands almost still.', ask: s => ['Engine 1: pull the ring in its nose.', 'Only a cough. Pull again.', 'It wants to. Once more.'][Math.min(2, e(s).pulls)] }), [
        ['Press *Pull ring*, three times.', 'Yes, a jet engine with a pull rope. A small two-stroke motor sits in its nose, built like the one in a chainsaw. Normally electricity starts it. The rope is for the day when there is none. And like every chainsaw, it coughs first.'],
        ['Wait for 800 turns a minute, then press *Gasoline*.', 'The two-stroke pulls the heavy blades up to speed, and you hear how hard that is. Then gasoline sprays into the six burner cans, and sparks light it. Gasoline, because it catches fire far more easily than the main fuel, the way you light coal with paper.'],
        ['Press nothing until *Main fuel* lights up, then flip it.', 'At about 1,900 turns the little motor has done its job and lets go. For a few seconds only the flame carries the engine, with one deep hum. It’s the quietest moment of the whole start, so don’t miss it.'],
        ['Press nothing, just listen.', 'The blades push more and more air, the fire gets stronger, and that turns the blades faster. One whine after the other climbs out of the hum. Just before idle, the hum dissolves and a rush takes over.']]),
      ...engine(2, 'Engine 2', e => ({ do: 'Engine 2: electric start', c: ['starter2'], ready: s => !e(s).riedel && e(s).turns < 300, busy: s => e(s).riedel ? 'The electric motor cranks.' : 'It still turns. Wait until it stands almost still.', ask: 'Engine 2: the easy way, with electricity.' }), [
        ['Press *Electric* for engine 2.', 'This was the normal way. An electric motor cranks the two-stroke, the two-stroke cranks the jet engine. A small one wakes a bigger one, like a row of dominoes that grow.'],
        ['Wait for 800 turns, then press *Gasoline*.', 'Same as before. Listen for the deep thump when the six cans catch.'],
        ['Press nothing until *Main fuel* lights up, then flip it.', 'The second flame is hard to hear, because the first engine is already howling. In front of the right engine it would be easier.'],
        ['Press nothing, just listen.', 'In the end there are two howls. They aren’t quite the same height, so the sound swells and fades, like two guitar strings that are almost in tune.']]),
    ],
    then: [
      { do: 'Levers up, gently', how: ['Push both levers| at the bottom right| up. Take three seconds for it.', 'Below 6,000 turns this engine is touchy. It gets faster only slowly, and until then there isn’t enough air for much fuel. So pilots moved the levers as if there were a full cup of coffee on them.'], main: 1, done: s => all(s, e => e.turns > 6500) },
      { do: 'Takeoff or Fly-by', how: ['Press *Takeoff* or *Fly-by*| at the bottom left|.', 'Takeoff: a long run, you stand beside the runway. Fly-by: 700 km/h, low over your head.'], act: 1 },
      { do: 'And now too fast', how: ['Levers all the way down, wait for idle. Then shove them to the top in one go.', 'Too much fuel pours into too little air. The engine rumbles, gets far too hot, and hardly speeds up. A real one could lose its fire that way or burn its turbine blades. This one forgives you.'], main: 1, done: s => some(s, e => e.hot > 0.5) },
      { do: 'Shut down: levers back, fuel off', how: ['Levers all the way down, then both *Main fuel* switches off. Or simply press *Shut down*.', 'Both fires go out at once. The howls slide down, slower and slower, and at the very end the blades only tick.'], main: 1, c: fuels(2), end: 1 }],
    idle: 'Both engines idle. Push the levers up slowly.',
    hear,
    dials: [['RPM', 'turns', 9500, '', 8750], ['EGT', 'egt', 900, ' °C']],
    // round nose, wing swept by 18.5 degrees in front and almost straight behind, long tail with a small tailplane
    body: [[5.40, 0], [5.25, 0.16], [4.80, 0.32], [4.00, 0.45], [2.80, 0.54], [1.35, 0.58], [-0.42, 5.95], [-0.62, 6.20], [-0.92, 6.25], [-1.50, 6.18], [-1.22, 2.60], [-1.25, 0.52], [-2.60, 0.40], [-3.55, 0.28], [-4.15, 1.75], [-4.35, 1.92], [-4.75, 1.90], [-4.72, 0.16], [-5.10, 0.07], [-5.20, 0]],
    pods: [{ x: 2.3, y: -2.15, w: 0.88, l: 3.9 }, { x: 2.3, y: 2.15, w: 0.88, l: 3.9 }], box: [9.2, -10.8, 9.4],
    pass: [700, 40, 300, 830], // fly-by: km/h, metres, slowest, fastest
    fly: 'A low pass at 700 km/h, 40 m above you. Turn around in time.', speed: 0.9,
    away: { runway: [560, 45], reach: 1350, size: 5.6, turn: 0.26 },
  };

  // From left to right: the two-stroke in the nose cone, eight compressor stages, six separate burner cans, one turbine stage, and the "onion" that slides back and forth in the nozzle.
  // Known are the length, the diameter, the stages, the cans, 27 blades in the first rows, and 61 in the turbine; the other blade counts are only drawn.
  Models.me262 = () => {
    const { kit, R0, R1 } = ModelKit, { TAU, mix, M4, Mesh } = Geo, { parts, add, shell, row, drum, pipes, low } = kit(), still = (x, r0, r1, n, c, o) => add(new Mesh().blades({ x, r0, r1, n, c0: c, c1: c, t0: -0.4, t1: -0.28, a0: R0, a1: R1, nv: 3, nu: 3, id: 0.25 }), Object.assign({ weight: 0.45, fill: 0.13 }, o));
    // smooth ring around the mouth: it holds the small tanks of the two-stroke
    shell([[-4.30, 0.735], [-4.27, 0.80], [-4.12, 0.88], [-3.80, 0.94], [-3.30, 0.97], [-3.02, 0.97]], [[-4.30, 0.73], [-4.24, 0.69], [-4.05, 0.655], [-3.70, 0.638], [-3.30, 0.63], [-3.02, 0.625]], { fill: 0.18 }, 0.12);
    // nose cone, open where the case is open, so that the motor in it can be seen
    const skin = [[-4.92, 0.075], [-4.86, 0.15], [-4.70, 0.25], [-4.45, 0.335], [-4.10, 0.385], [-3.55, 0.395], [-3.18, 0.375]]; shell(skin, skin.map(([x, r]) => [x, r - 0.022]), { fill: 0.15, weight: 0.9 }, 0.4);
    add(new Mesh().blades({ x: -3.36, r0: 0.38, r1: 0.64, n: 6, c0: 0.30, c1: 0.30, t0: 0, t1: 0, camber: 0, nu: 3, nv: 3, id: 0.4 }), { fill: 0.2, weight: 0.8 });
    // the two-stroke: crankcase, two finned cylinders left and right, pistons that meet in the middle, flywheel
    let pull = 0, angle = 0, onion = 0; const warm = () => 0.32 * seen.run, ring = () => { pull += (seen.tug - pull) * 0.3; return M4.move(-0.62 * pull, 0, 0); }, crank = () => { angle += Math.min(0.9, seen.hz * 0.012); return M4.rotX(angle); };
    add(new Mesh().lathe([[-4.32, 0], [-4.32, 0.10], [-4.27, 0.135], [-3.98, 0.135], [-3.92, 0.10], [-3.92, 0]], 0, TAU, 32, 0.5), { fill: 0.26, weight: 0.9, warm });
    for (const s of [1, -1]) {
      const at = M4.mul(M4.move(-4.12, 0, 0), M4.rotX(s * Math.PI / 2 + 0.35)), fins = new Mesh(), P = [[0.12, 0.075]]; for (let k = 0; k < 5; k++) { const x = 0.135 + k * 0.035; P.push([x, 0.075], [x, 0.105], [x + 0.016, 0.105], [x + 0.016, 0.075]); } P.push([0.315, 0.075], [0.325, 0.05], [0.325, 0]);
      fins.lathe(P, 0, TAU, 24, 0.7).place(M4.mul(at, M4.rotZ(Math.PI / 2))); add(fins, { fill: 0.24, weight: 0.85, warm });
    }
    add(new Mesh().lathe([[-3.86, 0.05], [-3.86, 0.20], [-3.78, 0.20], [-3.78, 0.05]], 0, TAU, 40, 0.3).blades({ x: -3.82, r0: 0.06, r1: 0.19, n: 5, c0: 0.10, c1: 0.10, t0: 0, t1: 0, camber: 0, nu: 2, nv: 2, id: 0.8 }), { turn: crank, fill: 0.24, weight: 0.9 });
    add(new Mesh().lathe([[-3.74, 0], [-3.74, 0.15], [-3.42, 0.17], [-3.36, 0.12], [-3.10, 0.10]], 0, TAU, 32, 0.6), { fill: 0.2, weight: 0.8 }); // gear and clutch
    // the ring on its rope
    const loop = [], R = 0.115; for (let k = 0; k <= 24; k++) { const a = k / 24 * TAU; loop.push([-5.10 + R * Math.cos(a), R * Math.sin(a), 0]); } add(new Mesh().tube(loop, 0.018, 0.2, 8).tube([[-4.99, 0, 0], [-4.34, 0, 0]], 0.012, 0.6, 6), { turn: ring, fill: 0.4, weight: 1.2 });

    // case: compressor, burner cans, turbine, long nozzle
    const out = [[-3.00, 0.90], [-2.96, 0.72], [-2.86, 0.70], [-1.10, 0.70], [-1.04, 0.80], [-0.92, 0.80], [-0.86, 0.90], [0.66, 0.90], [0.72, 0.96], [0.84, 0.96], [0.90, 0.88], [1.22, 0.86], [1.27, 0.93], [1.38, 0.93], [1.43, 0.84], [2.40, 0.79], [3.40, 0.665], [3.62, 0.65]];
    shell(out, out.map(([x, r]) => [x, x < -2.9 ? 0.625 : x < -1 ? 0.625 : x < -0.9 ? 0.70 : x < 0.8 ? 0.865 : r - 0.045 - (r > 0.9 ? 0.06 : 0)]), { fill: 0.16 }, 0.30); pipes([[-2.30, 0.72, 2.7], [-1.60, 0.72, 3.2], [1.08, 0.89, 2.6]]);
    // eight stages of blades between eight rings that stand still
    drum([[-3.06, 0.12], [-3.06, 0.345], [-1.02, 0.455], [-1.02, 0.12]], low, { fill: 0.15 }, 0.2);
    for (let k = 0; k < 8; k++) { const x = mix(-2.90, -1.20, k / 7), r = mix(0.355, 0.445, k / 7); row(x, r, 0.615, k < 3 ? 27 : 32, mix(0.15, 0.10, k / 7), low, k ? {} : { blur: 1, weight: 0.6 }); still(x + 0.12, r + 0.008, 0.62, k < 3 ? 32 : 38, 0.075); }
    drum([[-3.30, 0.06], [1.10, 0.06]], low, { fill: 0.24 }, 0.6);
    // six cans side by side, each cut open to the outside, with its own flame
    const can = new Mesh(), glow = new Mesh(), C = 0.585, prof = [[-0.90, 0.085], [-0.80, 0.165], [-0.62, 0.225], [0.18, 0.232], [0.42, 0.205], [0.62, 0.165], [0.72, 0.150]], tube = [[-0.58, 0.10], [-0.52, 0.150], [0.10, 0.170], [0.44, 0.150], [0.66, 0.120]];
    for (let k = 0; k < 6; k++) {
      const at = M4.mul(M4.rotX(0.91 + k / 6 * TAU), M4.move(0, C, 0)); let n = can.n; can.lathe(prof, 0.95, TAU - 0.95, 36, 0.1 + k % 3 * 0.25, 0.9).place(at, n); n = can.n; can.lathe(tube, 1.15, TAU - 1.15, 28, 0.4 + k % 2 * 0.2, 0.7).place(at, n);
      n = glow.n; glow.lathe([[-0.48, 0], [-0.40, 0.075], [-0.12, 0.115], [0.24, 0.095], [0.56, 0.05], [0.70, 0]], 0, TAU, 20, 0.8).place(at, n);
    }
    add(can, { heat: 0.7, fill: 0.2, weight: 0.85 }); add(glow, { heat: 2.6, fill: 0.1, weight: 0.5 });
    // one turbine stage, hollow blades
    still(0.92, 0.50, 0.80, 35, 0.15, { heat: 0.9, fill: 0.16 }); drum([[1.02, 0.12], [1.02, 0.49], [1.18, 0.49], [1.18, 0.12]], low, { heat: 0.4, fill: 0.15 }, 0.45); row(1.10, 0.49, 0.80, 61, 0.15, low, { heat: 1.2 });
    // the onion: forward it opens the nozzle for the start, back it narrows the gap at full power
    add(new Mesh().lathe([[1.24, 0.47], [1.60, 0.44], [2.02, 0.36], [2.10, 0.34]], 0, TAU, 48, 0.55), { heat: 0.16, fill: 0.16 }); add(new Mesh().blades({ x: 1.72, r0: 0.42, r1: 0.79, n: 5, c0: 0.26, c1: 0.22, t0: 0, t1: 0, camber: 0, nu: 2, nv: 2, id: 0.3 }), { weight: 0.7, fill: 0.18, heat: 0.12 });
    add(new Mesh().lathe([[1.92, 0.325], [2.20, 0.40], [2.48, 0.44], [2.76, 0.425], [3.05, 0.33], [3.36, 0.17], [3.56, 0.045], [3.60, 0]], 0, TAU, 56, 0.2), { turn: () => { onion += (seen.cone - onion) * 0.05; return M4.move(0.50 * onion, 0, 0); }, heat: 0.28, fill: 0.24, weight: 1 });
    // gearbox on top of the compressor, driven through one of the struts
    const box = [[0.66, 0.24], [0.84, 0.26], [0.95, 0.17], [0.97, 0], [0.95, -0.17], [0.84, -0.26], [0.66, -0.24]], top = { turn: () => M4.rotX(-0.55) }; add(new Mesh().extrude(box, -2.86, -2.46, 0.3), Object.assign({ fill: 0.2, weight: 0.9 }, top));
    add(new Mesh().lathe([[-2.44, 0.12], [-2.02, 0.12], [-1.98, 0.08], [-1.98, 0]], 0, TAU, 24, 0.7).place(M4.move(0, 0.83, 0.10)), Object.assign({ fill: 0.24, weight: 0.85 }, top)); add(new Mesh().tube([[-2.0, 0.84, 0.10], [-1.7, 0.84, 0.10], [-1.3, 0.82, 0.06], [-0.98, 0.94, 0.02], [-0.72, 0.94, 0]], 0.03, 0.9, 8), Object.assign({ fill: 0.2, weight: 0.7 }, top));

    const path = (a, b) => [-6.0, -4.6, -4.0, -3.3, -2.6, -1.1, -0.7, 0.0, 0.8, 1.3, 2.4, 3.5, 6.2].map((x, k) => [x, a[k], b[k], [0, 0, 0, 0, 0, 0, 0.08, 1, 0.9, 0.6, 0.5, 0.42, 0.2][k]]);
    return { parts, spin: [911, 911, 4.6, 4.6], cam: { c: [-0.62, -0.02, 0], D: 12.2, yaw: -0.54, pit: 0.24, w: 10.0, h: 2.9 }, plume: { x: 3.64, r: 0.55, len: 6.4 },
      air: [{ share: 0.5, p: path([0.40, 0.48, 0.52, 0.51, 0.51, 0.53, 0.55, 0.60, 0.66, 0.66, 0.60, 0.46, 0.34], [0.85, 0.72, 0.64, 0.62, 0.60, 0.60, 0.74, 0.76, 0.78, 0.78, 0.74, 0.60, 0.66]) }, { share: 0.5, p: path([0.06, 0.30, 0.41, 0.40, 0.40, 0.46, 0.42, 0.44, 0.52, 0.52, 0.45, 0.10, 0.05], [0.40, 0.48, 0.52, 0.51, 0.51, 0.53, 0.55, 0.60, 0.66, 0.66, 0.60, 0.46, 0.34]) }],
    };
  };
})();
