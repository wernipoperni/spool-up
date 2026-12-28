// Fairchild Republic A-10C: page entry with the trigger, and the cutaway of its General Electric TF34.
(() => {
  'use strict';
  const { pc, some, all, power, fuels } = PlaneKit, IDLE = 64, svg = 'http://www.w3.org/2000/svg';

  // Seen from above: the muzzle in the nose, and its flash. Light is faster than any shell, so on the map you see the shots before you hear anything.
  const follow = s => {
    for (const g of document.querySelectorAll('#plan .craft, #map .craft')) {
      if (!g.flash) {
        const put = (d, css) => { const p = document.createElementNS(svg, 'path'); p.setAttribute('d', d); Object.assign(p.style, { vectorEffect: 'non-scaling-stroke', pointerEvents: 'none' }, css); g.append(p); return p; };
        put('M-0.13 -8.35L-0.13 -7.1M0.13 -8.35L0.13 -7.1M-0.13 -8.35L0.13 -8.35', { fill: 'none', stroke: 'var(--line)', strokeWidth: '1px' }); g.flash = put('', { fill: 'var(--hot, #ffb36b)', stroke: 'none' });
      }
      const l = s.firing ? 1.6 + Math.random() * 1.1 : 0, w = 0.30 + Math.random() * 0.12; g.flash.setAttribute('d', l ? `M${-w * 0.5} -8.4L${-w} ${(-8.4 - l * 0.45).toFixed(2)}L0 ${(-8.4 - l).toFixed(2)}L${w} ${(-8.4 - l * 0.45).toFixed(2)}L${w * 0.5} -8.4Z` : '');
    }
  };

  const engine = (k, who, text) => {
    const e = s => s.engines[k - 1];
    return [
      { do: `${who}: Off to Idle`, how: text[0], c: ['fuel' + k], ready: s => s.air || e(s).fuel, busy: 'No air for the start. The APU has to run at full speed first.', done: s => e(s).fuel, ask: `${who}: throttle from Off to Idle.` },
      { do: `${who}: wait for idle`, how: text[1], ready: () => false, done: s => e(s).calm, now: s => pc(e(s).n2), bar: s => e(s).n2 / IDLE,
        busy: s => e(s).lit ? (e(s).past ? `${who}: a touch too fast. Now it settles.` : e(s).turned ? `${who}: it burns, and the air still helps. Core ${pc(e(s).n2)} of ${IDLE}%.` : `${who}: it speeds up by itself. Core ${pc(e(s).n2)} of ${IDLE}%.`) : e(s).turned ? `${who}: air from the APU turns the core, now ${pc(e(s).n2)}. The fuel follows by itself.` : s.air ? `${who}: still too fast for a new start. Let it run down first.` : 'No air for the start. The APU has to run at full speed first.' },
    ];
  };

  const hear = s => {
    follow(s); const e = s.engines.reduce((a, b) => b.n1 > a.n1 ? b : a), young = s.engines.find(x => x.lit && !x.running), turning = s.engines.find(x => x.turned && !x.lit), inside = s.view === 'cockpit';
    if (inside && s.firing) return 'No crack in here, only a deep shaking. The whole airframe hums along.';
    if (s.fly !== null && (!s.fired || s.near && (s.gun === 'out' || s.gun === 'shells'))) return 'The shells fly three times as fast as their own sound. So first you hear them crack and hit, and only then the gun.';
    if (s.gun === 'gun' || s.gun === 'echo') return s.toward ? 'Now the gun: 65 shots a second melt into one growl. It flies toward you, so the growl sounds higher.' : 'The same 65 shots a second. It flies away from you, so the growl sounds lower.';
    if (s.gun === 'out') return 'It fires, but the sound still has to travel back to you.';
    if (s.fly !== null) return s.speed * 3.6 > 620 ? 'More power, more rush. The howl of the fan is still on top.' : 'The howl: 28 fan blades, their tips almost as fast as sound. It’s not one tone, it’s a whole chord.';
    if (s.motion === 'air') return 'Two soft, slow jets. For a military aircraft it leaves quietly.';
    if (s.denied < 5) return 'The gun only fires in flight. Press Fly-by, then the trigger works.';
    if (s.speed > 1) return 'It gathers speed without hurry. The fans howl, the jets only rush.';
    if (s.engines.some(x => x.past)) return 'The whines shoot just past idle, then they drop back and settle.';
    if (young) return young.n2 < 36 ? 'A deep hum, near 60 hertz at first. That’s the young flame, and it carries the whole engine.' : young.n2 < 46 ? 'The hum climbs, frays, and dissolves. The whines take over.' : 'Now only the whines climb, one for each row of blades in the core.';
    if (turning) return 'Cold air rushes through the engine. Nothing burns yet.';
    if (e.lit && e.n1 > 88) return inside ? 'Full power. In here it’s a dark rush from behind.' : 'Full power, and still no thunder: a big slow stream of air makes much less noise than a thin fast one.';
    if (e.lit && e.n1 > 52) return 'There it is, the howl. The tips of the 28 fan blades get close to the speed of sound.';
    if (e.lit && e.n1 > 36) return 'The rush grows, and the fan starts to sing.';
    if (all(s, x => x.running)) return 'Idle: a bright rush and a bundle of thin whines. The right engine runs a little faster, so every whine is there twice.';
    if (e.lit) return 'Idle: a bright rush and a bundle of thin whines from the first blades of the core.';
    if (e.n2 > 3) return 'No fire anymore. The whines sink, and the big fan keeps turning for a long time.';
    if (s.apu.on && s.apu.n > 1) return s.apu.n < 45 ? 'The APU lights: whines shoot up and out of hearing, then a hot rumble.' : s.apu.ready ? 'The APU, a small jet engine between the two big ones. Nothing but rush, about as loud as a big engine at idle.' : 'A hum climbs under the rush. It’s gone when the APU reaches full speed.';
    return s.battery ? 'The battery is on. A thin hum in the cockpit, nothing else.' : 'Cold and dark. Nothing turns.';
  };

  Planes.a10 = {
    name: 'Fairchild Republic A-10C Thunderbolt II', engine: '2 x General Electric TF34-GE-100', fact: 'Two quiet fans high on the tail, away from dirt and stones. The rest is built around one gun.',
    count: 2, sides: ['left', 'right'], pick: 0, auto: 'Start both engines', view: 'beside', warmSet: { battery: 1, fuel1: 1, fuel2: 1 }, quit: ['apu', 'battery'], offText: 'Throttles off.',
    views: [['beside', 'Beside the engine', [-2.5, -11]], ['front', 'In front', [12, -3.6]], ['behind', 'Behind', [-14.5, -6.5]], ['cockpit', 'Cockpit', [5.4, 0]]],
    groups: [
      { title: 'Aircraft', items: [{ c: 'battery', kind: 'toggle', label: 'Battery', tip: 'Battery and inverter: the electricity that wakes up the APU.' }, { c: 'apu', kind: 'toggle', label: 'APU', tip: 'Small turbine in the tail, between the two engines. Makes electricity and starting air.' }] },
      { title: 'Engine 1, left', items: [{ c: 'fuel1', kind: 'guard', label: 'Idle', tip: 'Throttle from Off to Idle. Air, spark, and fuel come by themselves.' }] },
      { title: 'Engine 2, right', items: [{ c: 'fuel2', kind: 'guard', label: 'Idle', tip: 'Throttle from Off to Idle. Air, spark, and fuel come by themselves.' }] },
    ],
    levers: [{ c: 'throttle1', label: '1', main: 1 }, { c: 'throttle2', label: '2', main: 1 }], marks: [[0, 'Idle'], [1, 'Max']],
    side: [{ c: 'trigger', kind: 'push', label: 'Trigger', tip: 'One press, one burst of two seconds. Only in flight.' }, { c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      { do: 'Battery on', how: ['Flip *Battery*.', 'The A-10 needs nobody to plug anything in. The battery is just strong enough for one job: it wakes up the small turbine in the tail.'], c: ['battery'], done: (s, u) => u.battery || all(s, e => e.running), ask: 'Turn on the battery.' },
      ...power('APU', 'Switch on the APU, the small turbine in the tail.', [
        ['Flip the *APU* switch.', 'The APU is a small extra engine between the two big ones. It makes electricity and compressed air. The air is what turns the big engines, the way you blow on a pinwheel.'],
        ['Press nothing, just listen.', 'It has to get up to speed first. Whines shoot up until you can’t hear them anymore, then comes a hot rumble, and in the end only a loud rush is left.']]),
      ...engine(1, 'Engine 1', [
        ['Flip *Idle* for engine 1.', 'The left one goes first. In the real cockpit you lift the throttle over a small step, from Off to Idle, and that’s all. The air valve opens, the spark plugs tick, and the fuel comes in when the core is fast enough.'],
        ['Press nothing, just listen.', 'First only a cold rush. Then the flame catches, and for ten seconds a deep hum carries everything. It climbs, frays, and dissolves, and thin whines take over. They shoot a little too high and settle. The percentage is the speed of the core, the inner part.']]),
      ...engine(2, 'Engine 2', [
        ['Flip *Idle* for engine 2.', 'Now the right one, with air from the same small turbine.'],
        ['Press nothing, just listen.', 'The same hum again, a bit slower this time. The new whines stop just above the old ones, because no two engines run exactly alike.']]),
    ],
    then: [
      { do: 'APU off', how: ['Flip *APU* off.', 'Both engines make their own electricity and air now. Listen to how much of the noise was the small one.'], c: ['apu'], done: s => !s.apu.on },
      { do: 'Levers to the middle', how: ['Push both levers| at the bottom right| up, about halfway. The up arrow key works too.', 'This is where the A-10 howls. The tips of the fan blades get almost as fast as sound, and the whole wheel sings like a siren. Push on to the top, and the rush covers it.'], main: 1, done: s => s.engines[0].n1 > 60 },
      { do: 'Takeoff or Fly-by', how: ['Press *Takeoff* or *Fly-by*| at the bottom left|.', 'Fly-by: it comes at you and fires at a target near you. The shells arrive first, the sound of the gun comes after them. As long as it’s in the air, *Trigger* fires another burst.'], act: 1 },
      { do: 'Shut down: levers back, both off', how: ['Levers all the way down, then *Idle* off for both. Or simply press *Shut down*.', 'Without fuel the fire goes out at once. But the big fan keeps turning for a long time, just listen.'], main: 1, c: fuels(2), end: 1 }],
    idle: 'Both engines idle. Push the levers, or press Fly-by to hear the gun.', hear,
    dials: [['Fan', 'n1', 110, '%'], ['Core', 'n2', 110, '%'], ['ITT', 'egt', 1000, ' °C']],
    // nose, straight wing with the wheel pods in its front edge, tail boom, tailplane with a fin at each end
    body: [[8.08, 0], [8.0, 0.16], [7.6, 0.34], [6.6, 0.54], [5.2, 0.66], [3.2, 0.72], [1.95, 0.74], [1.95, 2.44], [2.85, 2.50], [3.08, 2.68], [2.85, 2.86], [1.95, 2.92], [1.90, 3.6], [1.42, 8.2], [1.05, 8.68], [0.60, 8.76], [-0.55, 8.76], [-0.72, 8.4], [-1.08, 3.6], [-1.08, 0.74], [-4.0, 0.66], [-5.75, 0.50], [-5.80, 2.74], [-5.10, 2.80], [-5.10, 2.94], [-7.95, 2.94], [-7.95, 2.80], [-7.42, 2.74], [-7.42, 0.36], [-8.05, 0.26], [-8.15, 0]],
    pods: [-1.70, 1.70].map(y => ({ x: -0.75, y, w: 1.44, l: 3.55 })), box: [14, -17.5, 12.5], tail: [-6.6, 0],
    pass: [480, 60, 260, 700], // fly-by: km/h, metres, slowest, fastest
    fly: 'A gun run at 480 km/h. The target is 80 m away from you.', speed: 0.45,
    away: { runway: [430, 45], reach: 1350, size: 3.45, turn: 0.27 },
  };

  // --- General Electric TF34-GE-100 ---
  // One big fan wheel in front and nothing else on it, a long thin core with fourteen small stages, two turbine wheels for the core and four for the fan. Two separate ways out:
  // the cold stream leaves through the wide ring halfway, the hot one through the thin pipe behind it. Blade numbers of the fan and the first two core rows as worked out from the sound, all others estimated.
  Models.a10 = () => {
    const { kit, R0, R1 } = ModelKit, { TAU, mix, M4, Mesh } = Geo, { parts, add, shell, row, drum, pipes, fire, low, high } = kit();
    const cowlO = [[-2.95, 1.21], [-2.92, 1.30], [-2.80, 1.38], [-2.50, 1.46], [-1.80, 1.52], [-0.80, 1.52], [0.20, 1.44], [1.00, 1.30], [1.45, 1.19]], cowlI = [[-2.95, 1.21], [-2.92, 1.15], [-2.80, 1.105], [-2.50, 1.085], [-1.80, 1.135], [-0.80, 1.17], [0.20, 1.15], [1.00, 1.12], [1.45, 1.16]];
    shell(cowlO.slice(0, 4), cowlI.slice(0, 4), { fill: 0.25 }, 0.10); shell(cowlO.slice(3, 7), cowlI.slice(3, 7), { fill: 0.17 }, 0.30); shell(cowlO.slice(6), cowlI.slice(6), { fill: 0.20 }, 0.36);
    // spinner and the single fan
    const sp = []; for (let k = 0; k <= 12; k++) { const t = k / 12; sp.push([-2.36 + 0.50 * t, 0.355 * Math.pow(t, 0.60)]); } drum(sp, low, { fill: 0.2 }, 0.2); drum([[-1.86, 0.355], [-1.42, 0.44], [-1.42, 0.20]], low, { fill: 0.16 }, 0.4);
    add(new Mesh().blades({ x: -1.64, r0: 0.38, r1: 1.115, n: 28, c0: 0.25, c1: 0.37, t0: 0.35, t1: 1.06, camber: 0.1, nu: 7, nv: 12, id: 0.1 }), { turn: low, fill: 0.24, blur: 1 });
    add(new Mesh().blades({ x: -0.72, r0: 0.70, r1: 1.16, n: 44, c0: 0.20, c1: 0.20, t0: -0.25, t1: -0.18, a0: R0, a1: R1, nv: 3, id: 0.2 }), { weight: 0.6, fill: 0.15 });
    // the long thin case of the core
    const caseO = [[-1.32, 0.60], [-1.22, 0.655], [-1.00, 0.68], [-0.50, 0.655], [0.30, 0.565], [0.58, 0.545], [0.68, 0.595], [0.84, 0.635], [1.16, 0.635], [1.30, 0.62], [1.62, 0.645], [2.24, 0.715], [2.50, 0.72], [2.90, 0.635], [3.22, 0.56]];
    shell(caseO, caseO.map(([x, r], k) => [x, r - (k ? k > 12 ? 0.03 : 0.045 : 0.01)]), { fill: 0.15 }, 0.50); pipes([[-0.16, 0.655, 2.6], [0.44, 0.60, 3.4], [0.76, 0.675, 2.4], [1.06, 0.68, 3.3], [1.42, 0.68, 2.7]]);
    drum([[-1.06, 0.20], [-1.06, 0.345], [0.54, 0.43], [0.54, 0.20]], high, {}, 0.35);
    for (let k = 0; k < 14; k++) { const t = k / 13; row(mix(-1.00, 0.49, t), mix(0.35, 0.425, t), mix(0.615, 0.49, t), k === 0 ? 30 : k === 1 ? 38 : 40 + k * 3, mix(0.080, 0.052, t), high); }
    drum([[-1.60, 0.085], [2.28, 0.085]], low, { fill: 0.24 }, 0.6);
    const chO = [[0.62, 0.465], [0.68, 0.555], [0.84, 0.585], [1.02, 0.560], [1.12, 0.505]], chI = [[0.62, 0.465], [0.68, 0.375], [0.84, 0.345], [1.02, 0.370], [1.12, 0.425]];
    add(new Mesh().lathe(chO, R0 - 0.2, R1 + 0.2, 80, 0.2, 0.8).lathe(chI, R0 - 0.2, R1 + 0.2, 80, 0.25, 0.8), { heat: 1, fill: 0.2 }); fire(0.86, 0.465, 0.17, 0.070);
    drum([[1.17, 0.20], [1.17, 0.42], [1.50, 0.42], [1.50, 0.20]], high, { heat: 0.35, fill: 0.14 }, 0.45); row(1.24, 0.42, 0.575, 46, 0.10, high, { heat: 1.1 }); row(1.42, 0.42, 0.590, 48, 0.10, high, { heat: 0.8 });
    drum([[1.58, 0.20], [1.58, 0.415], [2.28, 0.385], [2.28, 0.20]], low, { heat: 0.1 }, 0.5); [1.66, 1.84, 2.02, 2.20].forEach((x, k) => row(x, 0.412 - k * 0.008, [0.605, 0.630, 0.650, 0.668][k], 48, 0.10, low, { heat: 0.55 - k * 0.1 }));
    // hot way out: eight struts, the cone, and the open pipe around it
    add(new Mesh().blades({ x: 2.42, r0: 0.38, r1: 0.675, n: 8, c0: 0.16, c1: 0.16, t0: 0, t1: 0, camber: 0, nu: 2, nv: 2, id: 0.3 }), { weight: 0.6, fill: 0.16, heat: 0.12 });
    add(new Mesh().lathe([[2.32, 0.385], [2.58, 0.365], [2.94, 0.265], [3.30, 0.10], [3.40, 0]], 0, TAU, 48, 0.55), { heat: 0.12, fill: 0.17 });
    // pumps and generator under the core, driven by a thin shaft from the inside
    const under = M4.move(0, -0.90, 0.10); add(new Mesh().lathe([[-0.40, 0], [-0.40, 0.09], [-0.12, 0.09], [-0.12, 0.13], [0.06, 0.13], [0.06, 0.08], [0.36, 0.08], [0.36, 0]], 0, TAU, 28, 0.6).place(under), { fill: 0.22, weight: 0.85 });
    add(new Mesh().tube([[-0.04, -0.80, 0.09], [-0.10, -0.60, 0.05], [-0.18, -0.38, 0]], 0.030, 0.9, 10), { fill: 0.28, weight: 0.8 });
    return {
      parts, spin: [775, 1866, 5.4, 4.3], cam: { c: [0.10, -0.04, 0], D: 12.0, yaw: -0.60, pit: 0.27, w: 8.0, h: 4.4 },
      air: [ // [x, inner, outer, heat]
        { share: 0.72, p: [[-4.4, 0.95, 1.42, 0], [-2.7, 0.66, 1.06, 0], [-1.2, 0.72, 1.12, 0], [0.2, 0.68, 1.13, 0], [1.45, 0.70, 1.14, 0], [5.2, 0.66, 1.05, 0]] },
        { share: 0.28, p: [[-4.4, 0.50, 0.95, 0], [-2.7, 0.36, 0.80, 0], [-1.25, 0.44, 0.60, 0], [-0.2, 0.40, 0.56, 0], [0.54, 0.435, 0.485, 0.1], [0.86, 0.41, 0.53, 1], [1.24, 0.43, 0.565, 0.95], [2.24, 0.40, 0.655, 0.55], [3.0, 0.27, 0.58, 0.4], [5.2, 0.24, 0.56, 0.22]] }],
    };
  };
})();
