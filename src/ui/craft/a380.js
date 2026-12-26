// Airbus A380: page entry and cutaway drawing of the Engine Alliance GP7200.
(() => {
  'use strict';
  const { pc, some, up, least, power, FLY, END, fuels, rush, jetHear } = PlaneKit;

  // One pair of engines. There is no starter button: the computer runs the whole start once the master is on.
  const pair = (a, b, who, text) => {
    const list = [a, b], E = s => list.map(k => s.engines[k - 1]);
    return [
      { do: `Engines ${a} + ${b}: Master on`, how: text[0], c: ['fuel' + a, 'fuel' + b], done: s => E(s).every(e => e.master), ask: `Engines ${a} and ${b}: only the master switches. The computer does the rest.` },
      { do: `Engines ${a} + ${b}: wait for idle`, how: text[1], ready: () => false, done: up(list), now: s => pc(least(s, list)), bar: s => least(s, list) / 64, busy: s => {
        const e = E(s).reduce((x, y) => y.n2 < x.n2 ? y : x), n = pc(e.n2);
        return !e.starter && !e.lit ? e.n2 > 25 ? `${who}: still too fast, the computer waits until the core is slow enough. N2 ${n}.` : `${who}: the computer waits for starting air.` : !e.fuel ? `${who}: the computer has opened the air valves, the cores turn. N2 ${n}.` : !e.lit ? `${who}: 20% reached. Sparks first, now the fuel goes in.` : e.starter ? `${who}: burning, the starters still help. N2 ${n} of 64%.` : `${who}: the computer has let go of the starters. N2 ${n} of 64%.`;
      } },
    ];
  };

  Planes.a380 = {
    name: 'Airbus A380-800', engine: '4 x Engine Alliance GP7200', fact: 'Each fan is almost 3 m across and moves more than a tonne of air every second. And yet it’s one of the quietest big airliners.',
    count: 4, sides: ['left outer', 'left inner', 'right inner', 'right outer'], pick: 1, auto: 'Start all four', view: 'front', quit: ['bleed'], offText: 'Masters off.', warmSet: { apu: 1, ignition: 1, fuel1: 1, fuel2: 1, fuel3: 1, fuel4: 1 },
    views: [['front', 'In front', [37.5, 0]], ['beside', 'Beside engine 1', [4, -40]], ['behind', 'Behind', [-56, -30]], ['cabin', 'Seat over the wing', [1, -2.2]], ['cockpit', 'Cockpit', [28.5, 0]]],
    groups: [
      { title: 'Aircraft', items: [{ c: 'apu', kind: 'toggle', label: 'APU', tip: 'Small turbine in the tail. Strong enough to start two engines at once.' }, { c: 'bleed', kind: 'toggle', label: 'Packs', on: 1, tip: 'Air conditioning for two decks. Pauses while an engine starts.' }, { c: 'hydraulics', kind: 'toggle', label: 'Hydraulics', tip: 'Electric pumps under the floor, a low hum. They work at 350 bar, most airliners at 210.' }, { c: 'chime', kind: 'push', label: 'Chime', v: 2, tip: 'The soft bell for the crew. Best heard from the cabin seat.' }] },
      { title: 'Engine start', items: [{ c: 'ignition', kind: 'knob', label: 'Ign / Start', tip: 'Selector for the start. Wakes the engine computers. Without it the master switches start nothing.' }] },
      ...[1, 2, 3, 4].map(k => ({ title: 'Engine ' + k, items: [{ c: 'fuel' + k, kind: 'guard', label: 'Master', tip: 'One switch for everything: air valve, starter, spark and fuel follow by themselves.' }] })),
    ],
    levers: [1, 2, 3, 4].map(k => ({ c: 'throttle' + k, label: '' + k, main: 1 })).concat([{ c: 'flaps', label: 'Flaps', stops: [0, 0.25, 0.5, 0.75, 1], down: 1, marks: [[0, '0'], [1, 'Full']] }]), marks: [[0, 'Idle'], [1, 'Takeoff']],
    side: [{ c: 'reverse', kind: 'toggle', label: 'Reverse', tip: 'Only the two inner engines, 2 and 3, have reverse thrust. The outer ones hang over the grass and would blow stones around, so they stay at idle.' }, { c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      ...power('APU', 'Switch on the APU, the small turbine in the tail. It makes the starting air.', [
        ['Flip the *APU* switch.', 'The APU is a small extra engine at the very back of the tail. It makes electricity and compressed air. Without compressed air nothing moves in the four big engines, like a bicycle pump that nobody pushes.'],
        ['Press nothing, just listen.', 'It has to reach full speed first. This one is strong enough to start two big engines at once.']]),
      { do: 'Selector to Ign / Start', how: ['Turn the *Ign / Start* knob.', 'This tells the computers: here we go. Every engine has its own computer. It wakes up now and checks itself. There’s nothing to hear yet.'], c: ['ignition'], done: (s, u) => u.ignition || s.engines.every(e => e.running), ask: 'Turn the selector to "Ign / Start". It wakes the engine computers.' },
      ...pair(1, 2, 'Engines 1 and 2', [
        ['Flip *Master* for engine 1 and engine 2.', 'That’s all you have to do, and that’s what makes this aircraft special. In others you decide yourself when the fuel goes in. Here the computer does it, like a washing machine where you just press start.'],
        ['Press nothing, listen to the computer at work.', 'First compressed air hisses and turns the inner part. At 20% (N2, the speed inside) the spark ticks, then fuel comes in and there’s a soft thump. At 55% it lets go of the starter. At 64% it idles, with a deep hum.']]),
      ...pair(3, 4, 'Engines 3 and 4', [
        ['Now flip *Master* for engine 3 and engine 4.', 'The same again on the right. Always two together: there wouldn’t be enough compressed air for all four at once. Imagine having to blow up four balloons at the same time.'],
        ['Press nothing, they speed up by themselves.', 'If the computer notices that something is wrong, it shuts the fuel off again by itself. In a moment all four are humming, each one a tiny bit differently. That’s why the sound seems to float.']]),
    ],
    then: [{ do: 'All four levers up', how: ['Push the four levers| at the bottom right| up. The up arrow key works too.', 'More fuel, more thrust. Most of the thrust comes from the big fan at the front, which pushes a lot of air backwards slowly. A lot of air at low speed makes little noise, so it only rushes, deep and soft.'], main: 1, done: s => s.engines[1].n1 > 88 }, { do: 'Takeoff or Fly-by', how: FLY, act: 1 }, { do: 'Shut down: masters off', how: [END[0].replace('lever', 'levers').replace('Lever', 'Levers').replace('*Fuel*', 'all four *Master*'), END[1]], main: 1, c: fuels(4), end: 1 }],
    idle: 'All four idle. Push the levers with the mouse or the arrow keys.',
    hear: s => {
      const e = s.engines[1], t = s.engines.find(x => x.lit && !x.running);
      if (s.flapsRun > 0.3 && e.n1 < 60) return 'The low whine: motors turn a long shaft through the wing and push the flaps out with it.';
      if (s.reverse && e.reverser > 0.5 && e.n1 > 45) return 'Reverse thrust, but only from engines 2 and 3. The outer two stay at idle.';
      if (!t && some(s, x => x.master && !x.starter && !x.lit && x.n2 < 1)) return s.ignition ? 'A master switch is on, but there’s no starting air yet. The computer waits.' : 'A master switch is on, but the selector isn’t at "Ign / Start". The computer waits.';
      if (t) return t.n2 < 42 ? 'A soft thump, then the growl of the young flame. The rising whistle is the compressor.' : 'The deep hum that slides up to idle is the flame ring. Two engines, two hums, never quite the same.';
      if (s.engines.some(x => x.starter && x.fuel)) return 'The ticking is the igniters, a spark every half second. The fuel is on its way.';
      if (e.running && e.n1 < 30 && !some(s, x => x.starter)) return 'Idle: a deep hum that swells and fades, because no two engines turn at exactly the same speed.';
      if (some(s, x => x.n1 > 45) && e.n1 < 86) return 'A soft wide rush: most of the air never sees the fire, it only flows around the hot core, cool and slow.';
      return jetHear(s, { buzz: 86, apu: 'The APU, a small jet engine in the tail. It makes electricity and the compressed air for the start.', starter: 'The computer has opened the valve: compressed air drives a small turbine that turns the heavy core.', tip: n => rush(n / 100 * 2467 / 60 * Math.PI * 2.96, n / 100) }).replace('Buzz-saw:', 'A gentle buzz:');
    },
    dials: [['N1', 'n1', 116, '%', 111], ['N2', 'n2', 118.75, '%'], ['EGT', 'egt', 1077, ' °C']] /* limits of the GP7270, EASA sheet E.IM.E.026: N2 118.75 %, EGT 1,002 °C at take-off, where the red begins */,
    // nose rounder than on other airliners, wings 80 m from tip to tip with small fences at the ends
    body: [[33, 0], [32.7, 0.9], [31.8, 1.8], [30, 2.7], [27.5, 3.3], [24.5, 3.57], [15, 3.57], [11.5, 4.6], [-12.4, 36.8], [-13.6, 39.3], [-13.4, 39.9], [-17.6, 39.9], [-17.2, 38.8], [-11.4, 26], [-7.2, 14.2], [-7.6, 4.4], [-10.5, 3.57], [-19, 3.45], [-23.4, 2.6], [-33.4, 14.2], [-35.2, 15.2], [-37.3, 15.2], [-36.9, 13.4], [-32.6, 1.5], [-37.4, 0.6], [-38.2, 0.3], [-38.4, 0]],
    pods: [[2.4, 25.7], [9.4, 14.9], [9.4, -14.9], [2.4, -25.7]].map(([x, y]) => ({ x, y: -y, w: 3.5, l: 8.2 })), box: [44, -64, 44], tail: [-38, 0],
    pass: [290, 100, 250, 600], // fly-by: km/h, metres, slowest, fastest
    fly: 'An A380 on departure passes 100 m over your head at 290 km/h. Listen to how little noise 500 tonnes make.', speed: 0.93,
    away: { runway: [500, 82], reach: 950, size: 0.83, turn: 0.12 },
  };

  // --- Engine Alliance GP7200: 24 broad swept fan blades, 5 + 9 compressor and 2 + 6 turbine stages, a long slim core ---
  Models.a380 = () => {
    const { kit, R0, R1 } = ModelKit, { TAU, mix, M4, Mesh } = Geo, { parts, add, shell, row, drum, pipes, fire, low, high } = kit();
    // Short round cowling: thick lip, widest over the fan, then drawn in early, so that the core sticks out far behind it.
    const cowlO = [[-2.72, 1.50], [-2.70, 1.60], [-2.58, 1.70], [-2.35, 1.79], [-1.95, 1.87], [-1.35, 1.90], [-0.6, 1.85], [0.1, 1.72], [0.7, 1.55], [1.05, 1.44]], cowlI = [[-2.72, 1.50], [-2.70, 1.43], [-2.58, 1.38], [-2.35, 1.355], [-1.95, 1.385], [-1.35, 1.43], [-0.6, 1.44], [0.1, 1.41], [0.7, 1.39], [1.05, 1.41]];
    shell(cowlO.slice(0, 4), cowlI.slice(0, 4), { fill: 0.27 }, 0.10); shell(cowlO.slice(3, 7), cowlI.slice(3, 7), { fill: 0.17 }, 0.30);
    shell(cowlO.slice(6), cowlI.slice(6), { fill: 0.17, turn: v => M4.move(v.rev * 0.40, 0, 0) }, 0.34);
    const cascade = new Mesh(); for (let k = 0; k < 6; k++) cascade.lathe([[-0.56 + k * 0.066, 1.49], [-0.53 + k * 0.066, 1.78]], R0, R1, 72, 0.1 + k * 0.13); add(cascade, { weight: 0.7, fill: 0.10, show: v => v.rev > 0.02 });
    // pointed spinner with a white comma on it, as they paint it so that people see it turn
    const cone = t => [-2.42 + 0.86 * t, 0.42 * Math.pow(t, 0.80)], sp = []; for (let k = 0; k <= 12; k++) sp.push(cone(k / 12));
    drum(sp, low, { fill: 0.22 }, 0.2); drum([[-1.56, 0.42], [-1.0, 0.52], [-1.0, 0.2]], low, { fill: 0.16 }, 0.4);
    const mark = new Mesh(); for (let k = 0; k <= 22; k++) { const t = 0.52 + 0.34 * k / 22, a = k / 22 * 2.3, [x, r] = cone(t), w = 0.62 * Math.sin(Math.PI * Math.pow(k / 22, 0.6)) + 0.02, N = [-0.6, 0.8 * Math.cos(a), 0.8 * Math.sin(a)], q = r + 0.008; mark.vert([x, q * Math.cos(a), q * Math.sin(a)], N, 0.9); mark.vert([x, q * Math.cos(a + w), q * Math.sin(a + w)], N, 0.9); if (k) { const b = mark.n - 4; mark.i.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } add(mark, { turn: low, fill: 0.85 });
    add(swept(Mesh, mix, TAU), { turn: low, fill: 0.25, blur: 1 });
    add(new Mesh().blades({ x: -0.62, r0: 0.86, r1: 1.43, n: 26, c0: 0.30, c1: 0.24, t0: -0.28, t1: -0.18, a0: R0, a1: R1, nv: 3, id: 0.2 }), { weight: 0.65, fill: 0.15 });
    const caseO = [[-0.98, 0.80], [-0.75, 0.855], [-0.1, 0.84], [0.28, 0.70], [0.55, 0.60], [1.10, 0.545], [1.28, 0.58], [1.62, 0.60], [1.95, 0.62], [2.10, 0.70], [2.55, 0.83], [3.10, 0.84], [3.52, 0.72]];
    shell(caseO, caseO.map(([x, r], k) => [x, r - (k ? 0.045 : 0.01)]), { fill: 0.15 }, 0.50);
    pipes([[0.36, 0.75, 2.3], [0.62, 0.665, 3.4], [0.86, 0.65, 2.6], [1.40, 0.66, 3.7], [1.72, 0.68, 2.2], [1.86, 0.70, 3.2]]);
    // low pressure compressor: five stages on the fan shaft
    drum([[-0.92, 0.3], [-0.92, 0.55], [-0.06, 0.575], [-0.06, 0.3]], low, {});
    [-0.84, -0.66, -0.48, -0.30, -0.13].forEach((x, k) => row(x, 0.555 + k * 0.004, 0.80 - k * 0.004, 38, 0.11, low));
    // high pressure compressor: nine stages, each smaller than the one before
    drum([[0.30, 0.2], [0.30, 0.33], [1.16, 0.43], [1.16, 0.2]], high, {}, 0.35);
    for (let k = 0; k < 9; k++) { const t = k / 8; row(mix(0.36, 1.13, t), mix(0.335, 0.43, t), mix(0.63, 0.50, Math.pow(t, 0.7)), 30 + k * 4, mix(0.10, 0.065, t), high); }
    drum([[-1.0, 0.10], [3.25, 0.10]], low, { fill: 0.24 }, 0.6);
    const chO = [[1.22, 0.45], [1.26, 0.535], [1.40, 0.555], [1.62, 0.54], [1.72, 0.49]], chI = [[1.22, 0.45], [1.26, 0.375], [1.40, 0.355], [1.62, 0.375], [1.72, 0.425]];
    add(new Mesh().lathe(chO, R0 - 0.2, R1 + 0.2, 80, 0.2, 0.8).lathe(chI, R0 - 0.2, R1 + 0.2, 80, 0.25, 0.8), { heat: 1, fill: 0.2 }); fire(1.46, 0.455, 0.19, 0.068);
    drum([[1.76, 0.2], [1.76, 0.42], [2.04, 0.42], [2.04, 0.2]], high, { heat: 0.35, fill: 0.14 }, 0.45); row(1.83, 0.42, 0.565, 44, 0.10, high, { heat: 1.1 }); row(1.98, 0.42, 0.59, 44, 0.10, high, { heat: 0.8 });
    // low pressure turbine: six stages, opening out like a trumpet
    drum([[2.12, 0.2], [2.12, 0.41], [3.16, 0.44], [3.16, 0.2]], low, { heat: 0.1 }, 0.5);
    [2.20, 2.38, 2.56, 2.74, 2.92, 3.09].forEach((x, k) => row(x, 0.415 + k * 0.005, [0.665, 0.72, 0.765, 0.785, 0.79, 0.785][k], 46, 0.115, low, { heat: 0.5 - k * 0.08 }));
    add(new Mesh().lathe([[3.20, 0.44], [3.42, 0.42], [3.78, 0.29], [4.16, 0.09], [4.26, 0]], 0, TAU, 48, 0.55), { heat: 0.12, fill: 0.17 });
    return {
      parts, spin: [257, 1200, 6.6, 4.6], cam: { c: [0.05, -0.12, 0], D: 12.2, yaw: -0.74, pit: 0.25, w: 7.9, h: 5.6 }, // seen a bit more from the front than the GE90
      air: [
        { share: 0.66, p: [[-4.2, 1.35, 1.9, 0], [-2.5, 0.9, 1.33, 0], [-1.0, 0.92, 1.36, 0], [1.05, 0.80, 1.36, 0], [3.4, 0.84, 1.24, 0], [5.4, 0.80, 1.16, 0]] },
        { share: 0.34, p: [[-4.2, 0.75, 1.3, 0], [-2.5, 0.5, 1.0, 0], [-1.0, 0.60, 0.79, 0], [-0.05, 0.59, 0.77, 0], [0.34, 0.36, 0.62, 0], [1.14, 0.44, 0.49, 0.1], [1.42, 0.40, 0.51, 1], [1.85, 0.43, 0.56, 0.95], [3.12, 0.46, 0.77, 0.5], [5.4, 0.36, 0.62, 0.22]] }],
    };
  };

  // The broad fan blades: narrow and steep at the hub, widest at two thirds, the leading edge swings back,
  // forward and far back again at the tip like a scimitar. Mesh.blades knows no such edge, so they are built here.
  function swept(Mesh, mix, TAU) {
    const m = new Mesh(), n = 24, nu = 8, nv = 14;
    for (let b = 0; b < n; b++) {
      const ang = TAU * (b + 0.5) / n, base = m.n, P = [];
      for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) {
        const t = v / nv, q = u / nu, r = mix(0.43, 1.40, t), chord = 0.40 + 0.36 * Math.sin(Math.PI * Math.min(1, t * 0.78)) - 0.16 * Math.pow(t, 6), twist = mix(0.18, 1.06, Math.pow(t, 0.9)), cam = 0.10 * chord * 4 * q * (1 - q);
        const edge = -1.60 - 0.10 * Math.sin(Math.PI * Math.min(1, t * 1.35)) + 0.30 * Math.pow(t, 3.2), along = q * chord; // edge: where the blade starts, along the axis
        const a = ang + ((along - chord * 0.5) * Math.sin(twist) + cam * Math.cos(twist)) / r;
        P.push([edge + along * Math.cos(twist) - cam * Math.sin(twist), r * Math.cos(a), r * Math.sin(a), t]);
      }
      const at = (v, u) => P[Math.max(0, Math.min(nv, v)) * (nu + 1) + Math.max(0, Math.min(nu, u))];
      for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) {
        const p = at(v, u), a = at(v, u - 1), c = at(v, u + 1), d = at(v - 1, u), e = at(v + 1, u), U = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], V = [e[0] - d[0], e[1] - d[1], e[2] - d[2]], N = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], l = Math.hypot(...N) || 1;
        m.vert(p, [N[0] / l, N[1] / l, N[2] / l], 0.1 + (b % 7) * 0.11, mix(0.35, 1, p[3]));
      }
      for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const q = base + v * (nu + 1) + u; m.i.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); }
    }
    return m;
  }
})();
