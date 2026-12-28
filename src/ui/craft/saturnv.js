// Saturn V: page entry with the last five minutes of the count, and the cutaway of an F-1 engine.
(() => {
  'use strict';
  const { pc, some, all } = PlaneKit, least = (s, k) => Math.min(...s.engines.map(e => e[k])), run = s => all(s, e => e.running), lift = s => s.motion !== 'stand' && s.rise > 0;
  const count = s => { if (s.clock === null) return ''; const c = Math.max(0, Math.ceil(-s.clock)); return c > 59 ? `T-${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}` : `T-${c} s`; }, past = (s, t) => (s.clock !== null && s.clock > t) || some(s, e => e.lit);

  // seen from the side as it stands: escape tower, spacecraft, third, second and first stage, fins. Metres up, metres to the right.
  const edge = [[110.6, 0], [110.2, 0.4], [106.4, 0.4], [106.1, 0.9], [105.7, 0.4], [104.4, 0.5], [101.0, 1.95], [94.4, 1.95], [86.2, 3.3], [72.6, 3.3], [67.4, 5.03], [9.6, 5.03], [6.0, 6.5], [5.6, 9.4], [3.0, 9.4], [2.9, 0]];
  const BELL = [-4.6, -2.3, 4.6, 2.3, 0], ARMS = [[14, 5.1], [39, 5.1], [44, 5.1], [61, 5.1], [68, 5.0], [75, 3.4], [84, 3.4], [92, 2.5]], CREW = 102;

  // The launch tower with its nine arms and flames of a size that fits: the page itself draws neither.
  const svg = (tag, at) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
  const scenery = s => {
    for (const g of document.querySelectorAll('#plan .craft, #map .craft')) {
      if (!g.fire) { g.fire = BELL.map(y => { const f = svg('path', { class: 'flame' }); g.prepend(f); return f; }); if (g.closest('#plan')) { const t = g.tower = svg('g', {}), line = d => { const p = svg('path', { class: 'hull', d }); p.style.fill = 'none'; t.append(p); return p; }; let d = 'M-29 0V-122H-17V0M-23 -122V-128M-31 -128H-8'; for (let z = 0; z < 122; z += 12.2) d += `M-29 ${-z}L-17 ${-z - 12.2}M-17 ${-z}L-29 ${-z - 12.2}M-29 ${-z}H-17`; line(d + 'M-34 0H-9V5H-34ZM34 0H9V5H34Z').style.opacity = 0.55; g.arms = line(''); g.before(t); } }
      const long = g.tower ? 24 : 70; g.fire.forEach((f, k) => { const e = s.engines[k], x = e.lit ? 0.16 + 0.84 * e.n1 / 100 : 0, l = x * long * (k === 4 ? 1.12 : 1) * (0.92 + Math.random() * 0.16), y = BELL[k], w = 1.1; f.setAttribute('d', l > 0.5 ? `M${y - w} 0L${y - w * 1.5} ${l * 0.4}L${y} ${l}L${y + w * 1.5} ${l * 0.4}L${y + w} 0Z` : ''); });
      if (g.arms) { const out = s.motion === 'stand' ? 1 : 0; g.arms.setAttribute('d', out ? ARMS.map(([z, r]) => `M-17 ${-z}H${-r}`).join('') + `M-17 ${-CREW}H${(-17 + 15 * (1 - s.arm)).toFixed(1)}` : ''); }
    }
  };

  const old = s => Math.max(5, Math.round(s.wait / 5) * 5);
  const hear = s => {
    scenery(s); const w = (Planes.saturnv.map || {}).way || []; for (let k = w.length - 1; k > 0; k--) if (Math.hypot(w[k][0] - w[k - 1][0], w[k][1] - w[k - 1][1]) > 150) { w.splice(0, k); break; } // the line on the map starts where the trip starts, not where you stood before
    const v = s.view, away = v === 'press' || v === 'firing', on = run(s), lit = some(s, e => e.lit);
    if (s.fly !== null) return 'You see it above you before you hear it. The thunder isn’t made at the nozzles but far below them, 80 to 250 meters down the flame.';
    if (lift(s)) {
      if (v === 'cabin') return s.rise < 11 ? 'Now it shakes, in every direction and about twice a second. The noise is severe: the ground throws it back.' : s.rise < 22 ? 'Tower cleared, and all at once it’s quieter. No more echo from the ground.' : s.mach < 0.85 ? 'A steady rumble, a hundred meters behind your back.' : s.mach < 1.3 ? 'Air rushes past the hull. This is the speed of sound, a good minute after liftoff.' : s.rise < 135.4 ? 'Faster than sound: the thunder can’t catch up with you anymore. What’s left comes through the metal.' : 'The center engine went off early, or the push would get too strong for the crew.';
      if (away && s.thunder < 0.05) return 'You see it first. It’s climbing, and here it’s still quiet.';
      if (away && s.rise < s.wait) return 'You see it first. What you hear is the rocket still standing on the pad, 14 seconds ago.';
      if (v === 'firing') return 'On the very first flight, the shaking brought dust and debris down from the ceiling of this building.';
      if (v === 'press') return s.rise < 26 ? 'Now you hear it lift off. Up there it’s already past the tower.' : s.rise < 50 ? 'It left the tower long ago, and the thunder still grows. No trench swallows it now, and the loudest part points your way.' : `The thunder you hear is ${old(s)} seconds old. It gets duller, with single cracks in it.`;
      return s.rise < 5 ? 'It hardly moves. For the first three seconds a cyclist could keep up.' : s.rise < 11 ? 'Still not past the tower. Four engines swivel to keep it upright, the one in the center is fixed.' : s.rise < 26 ? 'Tower cleared. The nozzles are high above you, but the noise is made far below them, so it stays with you.' : 'It fades to a rumble.';
    }
    if (away && lit && s.thunder < 0.05) return 'You see it first. The sound needs 14 seconds to get here.';
    if (away && !lit && s.thunder > 0.05) return 'The fire is out, you can see it. The thunder goes on: this part left the pad before the cutoff.';
    if (on) return { cabin: 'Less than you’d think. Before the release, the crew of Apollo 11 noticed little noise and some shaking.', firing: 'Thick walls let only the bass in. The windows and the ceiling answer.', press: 'Thunder with single cracks. There’s no tone in it anywhere.' }[v] || 'No tone, no beat, just thunder down to the lowest bass. Nobody could stand here. Microphones did, and they read 163 decibels.';
    if (lit) return 'The center engine first, then the others in opposite pairs. Two seconds of lazy flame, then the thrust comes.';
    if (some(s, e => e.n2 > 3)) return s.want ? 'Oxygen rushes through the engines, and the pumps spin up: 55,000 horsepower in each.' : 'The pumps run down, leftover fuel burns off around the nozzles.';
    if (s.want && s.clock === null) return 'The command waits. The swing arm isn’t all the way back yet.';
    if (s.water > 0.05) return 'The hiss is water, more than 100,000 liters a minute for the steel and concrete below.';
    if (s.clock !== null) return s.clock < -150 ? 'Relays click. The sequencer has taken over.' : s.seal < 0.98 ? 'The breathing stops: vents shut, and gas presses on the propellants.' : 'It’s quiet now. The sequencer checks off its list.';
    if (s.arm > 0.02 && s.arm < 0.98) return 'Motors turn the arm away from the hatch.';
    return v === 'press' ? 'A little wind. From here you hear nothing of the pad.' : v === 'firing' ? 'Consoles and cooling air. The windows look toward the pad.' : v === 'cabin' ? 'Fans, and the hum of the power supply. You lie on your back, about 100 meters above the engines.' : 'The breathing is oxygen, colder than minus 180 °C, boiling off.';
  };

  Planes.saturnv = {
    name: 'Saturn V', engine: '5 x Rocketdyne F-1', fact: '363 feet tall. The first stage burns 13 metric tons of propellant every second.',
    count: 5, sides: ['outer', 'outer', 'outer', 'outer', 'center'], pick: 4, auto: 'Run the countdown', view: 'beside', quit: ['arm'], warmSet: { arm: 1, fuel: 1 }, offText: 'Cutoff. The flames die within a second.',
    off: ['All five engines push, and the arms still hold it down.', 'Liftoff. It takes about ten seconds just to pass the tower.'],
    views: [['beside', 'Pad camera, 80 m', [4, 34]], ['press', 'Press site, 4.8 km', [-26, 38]], ['cabin', 'Command module', [101.5, 0]], ['firing', 'Firing room', [-26, -38]]],
    groups: [
      { title: 'Launch tower', items: [{ c: 'arm', kind: 'toggle', label: 'Swing arm', tip: 'The bridge to the hatch. Up: it swings back, away from the spacecraft.' }] },
      { title: 'Firing room', items: [{ c: 'fuel', kind: 'guard', label: 'Firing command', tip: 'Up: hands the count over to the sequencer, which also lights the engines. Down: cutoff.' }] },
    ],
    levers: [], marks: [], side: [], // no lever: an F-1 ran at full thrust or not at all
    steps: [
      { do: 'T-5 min: swing arm back', how: ['Flip *Swing arm* up.', 'The crew walked over this bridge to their hatch. Five minutes before liftoff it swings all the way back. From now on the three are on their own up there, like divers when the boat pulls away.'], c: ['arm'], done: (s, u) => !!u.arm || run(s), ask: 'Swing the arm back. It’s the bridge to the hatch.' },
      { do: 'T-3:07: firing command', how: ['Wait until the arm is back, then flip *Firing command* up.', 'There’s no start button for the engines. A sequencer in the firing room runs the last three minutes, like a washing machine once the door is shut. We skip most of that time. From T-17 s on the clock is real.'], c: ['fuel'], ready: s => s.arm > 0.98 || run(s), now: s => pc(s.arm * 100), bar: s => s.arm, busy: s => `The arm swings back, ${pc(s.arm * 100)}. It takes 12 seconds, as it did for Apollo 11.`, done: (s, u) => !!u.fuel, ask: 'Give the firing command. After that nobody has to press anything.' },
      { do: 'Tanks to flight pressure', how: ['Press nothing, just listen.', 'The oxygen in the tanks boils all the time, that’s the breathing. Now the vents shut, and gas presses on the propellants from above, like your hand on a ketchup bottle.'], ready: () => false, done: s => s.seal > 0.98 || past(s, -50), now: count, bar: s => s.seal, busy: 'The sequencer shuts the vents and puts the tanks under pressure.' },
      { do: 'T-50 s: internal power', how: ['Press nothing.', 'Until now a cable from the ground fed the rocket. Now it runs on its own batteries, like a laptop when you pull the plug.'], ready: () => false, done: s => past(s, -50), now: count, bar: s => s.clock === null ? 0 : (s.clock + 187) / 137, busy: 'Next the rocket switches to its own power.' },
      { do: 'T-17 s: water', how: ['Press nothing.', 'Pumps throw 28,000 gallons a minute onto the steel wedge that splits the flames. It’s there against the heat, not against the noise, like cold water over a hot pan.'], ready: () => false, done: s => s.water > 0.9 && past(s, -17) || some(s, e => e.lit), now: count, bar: s => s.water, busy: 'Water for the pad comes next, eight seconds before ignition.' },
      { do: 'T-8.9 s: ignition', how: ['Press nothing.', 'The valves open, but for two and a half seconds nothing burns: the pumps have to spin up first. Then the center engine lights, and the others follow in opposite pairs, 0.3 seconds apart. Like lowering yourself into an old chair: not all at once.'], ready: () => false, done: s => all(s, e => e.lit), now: count, bar: s => Math.max(...s.engines.map(e => e.n2)) / 40, busy: s => some(s, e => e.n2 > 1) ? 'Valves open. The pumps spin up.' : 'Next: ignition, all by itself.' },
      { do: 'Held down until all five push', how: ['Press nothing, just listen.', 'The rocket pushes and isn’t allowed to go. Big clamps hold it until every engine reports full thrust, like a dog on a leash that has seen a cat. The real one was let go right then. This one stays, so that you can listen.'], ready: () => false, done: run, now: s => pc(least(s, 'n1')), bar: s => least(s, 'n1') / 100, busy: s => `Thrust ${pc(least(s, 'n1'))}. The clamps hold.` },
    ],
    then: [
      { do: 'Listen from the press site', how: ['Click *Press site*| on the left|.', 'Reporters were allowed this close, three miles away. The best way: stay there, shut down, and start the countdown again. You’ll see the fire 14 seconds before you hear it, like someone chopping wood across a lake.'], done: s => s.view === 'press' },
      { do: 'Takeoff or Fly-by', how: ['Press *Takeoff* or *Fly-by*| at the bottom left|.', 'Takeoff: you stay at the place you’ve picked. By the pad it creeps past the tower. On board you’re shaken until the tower is behind you. At the press site the thunder keeps growing long after it’s gone. Fly-by: you stand right under its path.'], act: 1 },
      { do: 'Shut down: cutoff', how: ['Flip *Firing command* down. Or simply press *Shut down*.', 'This is what giving up at the last moment would sound like. Once the sequencer really did stop the count by itself, 30 seconds before the liftoff of Apollo 17: one command was missing. Like an oven that won’t start with the door open.'], c: ['fuel'], end: 1 },
    ],
    idle: 'It pushes with all it has and can’t go. There’s no lever: an F-1 ran at full thrust or not at all.',
    hear,
    dials: [['Thrust', 'n1', 120, '%'], ['rpm', 'turns', 6000, ''], ['kg/s', 'kilos', 3000, '']],
    body: edge, pods: BELL.map(y => ({ x: 2.9, y, w: 2.1, l: 2.9 })), box: [130, -34, 50], tail: null,
    pass: [160, 400, 100, 500], // fly-by: km/h, metres, slowest, fastest
    fly: 'It climbs over you at 160 km/h, 400 m up. The real one went almost straight up.', speed: 1,
    away: { runway: [1750, 0], reach: 470, size: 0.5, turn: 0.22 }, // runway: see state() in the sound file
  };

  // --- F-1, lying on its side: in the middle injector, chamber and the big bell, above it the one pump that feeds it all, driven by a small burner of its own.
  // The spent gas of that burner goes through the fat ring around the bell and lies as a cooler, darker film along the rest of the wall.
  Models.saturnv = () => {
    const { R0, R1 } = ModelKit, { TAU, mix, M4, Mesh } = Geo, { parts, add, shell } = ModelKit.kit(), at = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)], thin = (p, t) => p.map(([x, r]) => [x, Math.max(0.01, r - t)]), burns = v => v.heat > 0.03;
    const bow = p => { const o = []; for (let k = 0; k < p.length - 1; k++) { const a = p[Math.max(0, k - 1)], b = p[k], c = p[k + 1], d = p[Math.min(p.length - 1, k + 2)]; for (let i = 0; i < 6; i++) { const t = i / 6; o.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } } o.push(p[p.length - 1]); return o; };
    // the bell: throat, tubes down to ten times its area, then the bolted-on extension down to sixteen times
    const X0 = -1.25, XJ = 1.16, XE = 3.35, RT = 0.47, RE = 2.07, N = 30, wall = []; for (let k = 0; k <= N; k++) { const t = k / N; wall.push([mix(X0, XE, t), RT + (RE - RT) * (1.62 * t - 0.62 * t * t) * (1 - 0.35 * Math.exp(-t * 13))]); }
    const J = Math.round((XJ - X0) / (XE - X0) * N), upper = wall.slice(0, J + 1), lower = wall.slice(J), out = (p, d) => p.map(([x, r]) => [x, r + d]);
    shell(out(upper, 0.06), upper, { fill: 0.15, warm: v => 0.08 * v.heat }, 0.3); const tubes = new Mesh(); for (let k = 0; k < 76; k++) { const a = R0 + (R1 - R0) * (k + 0.5) / 76; tubes.tube(upper.filter((p, i) => i % 2 === 0).map(([x, r]) => at(x, r - 0.012, a)), 0.014, k % 2 * 0.4, 4, 0.036); } add(tubes, { fill: 0.17, weight: 0.42, warm: v => 0.05 * v.heat }); // kerosene runs through these and keeps the wall from melting
    shell(out(lower, 0.075), lower, { fill: 0.16, warm: v => 0.02 * v.heat }, 0.55); const slots = new Mesh(); for (let k = 0; k < 11; k++) { const t = J + (k + 0.6) / 11.4 * (N - J), i = Math.min(N - 1, t | 0), x = mix(wall[i][0], wall[i + 1][0], t - i), r = mix(wall[i][1], wall[i + 1][1], t - i); slots.lathe([[x, r - 0.004], [x + 0.03, r - 0.035], [x + 0.12, r - 0.012]], R0, R1, 90, 0.15 + k % 2 * 0.3); } add(slots, { fill: 0.2, weight: 0.5 }); // overlapping shingles, the cooler gas comes out between them
    const bands = new Mesh(); for (const k of [5, 8, 11, J + 4, J + 8, N - 1]) { const p = wall[k], d = k > J ? 0.075 : 0.06; bands.lathe([[p[0] - 0.05, p[1] + d - 0.02], [p[0] - 0.05, p[1] + d + 0.06], [p[0] + 0.05, p[1] + d + 0.08], [p[0] + 0.05, p[1] + d]], R0, R1, 90, 0.6); } add(bands, { fill: 0.21, weight: 0.8 });
    // the fat ring gets thinner on its way around: less gas is left in it
    const ring = []; for (let k = 0; k <= 84; k++) ring.push(at(XJ, wall[J][1] + 0.31 - 0.10 * k / 84, mix(R1 - 0.02, R0, k / 84))); add(new Mesh().tube(ring, 0.27, 0.7, 14, 0.14), { fill: 0.2, weight: 0.95, warm: v => 0.10 * v.heat });

    // injector: a copper plate with thousands of holes, divided by baffles into 13 fields, so that no pressure wave can run around
    const pot = [[-2.42, 0.60], [-2.30, 0.61], [-1.92, 0.60], [-1.62, 0.55], [-1.42, 0.50], [X0, RT + 0.06]]; shell(pot, thin(pot, 0.06), { fill: 0.17, warm: v => 0.14 * v.heat }, 0.5);
    const dome = [[-3.02, 0.20], [-2.94, 0.42], [-2.76, 0.57], [-2.56, 0.64], [-2.42, 0.64]]; shell(dome, thin(dome, 0.055), { fill: 0.18 }, 0.2); add(new Mesh().lathe([[-3.30, 0], [-3.28, 0.15], [-3.16, 0.20], [-3.04, 0.15], [-3.00, 0]], 0, TAU, 40, 0.4), { fill: 0.24 }); // dome for the oxygen, and the joint the engine swivels on
    const plate = new Mesh().lathe([[-2.44, 0], [-2.44, 0.55], [-2.34, 0.55], [-2.34, 0]], 0, TAU, 56, 0.6); for (const r of [0.20, 0.38]) plate.lathe([[-2.34, r + 0.012], [-2.18, r + 0.012], [-2.18, r - 0.012], [-2.34, r - 0.012]], 0, TAU, 56, 0.2); add(plate, { fill: 0.25, weight: 0.8, warm: v => 0.10 * v.heat });
    const fins = new Mesh(); for (let k = 0; k < 12; k++) { const from = fins.n; fins.extrude([[0.20, -0.012], [0.55, -0.012], [0.55, 0.012], [0.20, 0.012]], -2.34, -2.18, 0.1 + k % 3 * 0.25).place(M4.rotX(k / 12 * TAU), from); } add(fins, { fill: 0.27, weight: 0.6, warm: v => 0.10 * v.heat });
    add(new Mesh().lathe([[-2.10, 0], [-2.08, 0.34], [-1.90, 0.47], [-1.62, 0.44], [-1.42, 0.38], [X0, 0.33], [-0.95, 0.38], [-0.45, 0.46], [0.15, 0.40], [0.7, 0.22], [1.1, 0]], 0, TAU, 48, 0.8), { heat: 2.6, fill: 0.1, weight: 0.5, show: v => burns(v) && v.ab <= 0.25 });
    // The fire at full thrust. The page's own flame is blue with bright rings, as behind a jet; kerosene with this much soot burns yellow, so it is built here.
    const grow = v => { const k = 0.25 + 0.75 * Math.min(1, v.ab) + 0.012 * Math.sin(v.a1 * 9); return [k, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, XE * (1 - k), 0, 0, 1]; }, full = v => burns(v) && v.ab > 0.25;
    const fire = [[-2.10, 0.02, 2.6], [-2.07, 0.34, 2.6], [-1.90, 0.47, 2.6], [-1.62, 0.44, 2.6], [-1.42, 0.38, 2.55], [X0, 0.33, 2.45], [-0.95, 0.38, 2.3], [-0.45, 0.50, 2.1], [0.1, 0.63, 1.95], [0.6, 0.73, 1.8], [XJ, 0.84, 1.7], [1.9, 0.96, 1.6], [2.6, 1.07, 1.52], [XE, 1.18, 1.44], [3.6, 1.21, 1.30], [3.85, 1.24, 1.12], [4.1, 1.27, 0.93], [4.35, 1.30, 0.74], [4.6, 1.33, 0.56], [4.85, 1.355, 0.40], [5.1, 1.38, 0.26], [5.35, 1.40, 0.14], [5.6, 1.42, 0.05]]; // it fades before the gauges of the page begin
    for (let k = 1; k < fire.length; k++) { const [x0, r0] = fire[k - 1], [x1, r1, h] = fire[k]; add(new Mesh().lathe([[x0, r0], [x1, r1]], 0, TAU, 64, 0.8), { heat: h, fill: Math.min(0.1, 0.05 + 0.05 * h), weight: 0.001, show: full, ...(x1 > XE + 0.01 ? { turn: grow } : {}) }); }

    // turbopump: two pump wheels and two turbine wheels on one shaft, no gears
    const Y = 1.66, Z = -0.12, M = M4.move(0, Y, Z), put = m => m.place(M), spin = v => M4.mul(M, M4.rotX(v.a2));
    const hull = [[-3.72, 0.30], [-3.50, 0.34], [-3.34, 0.56], [-2.86, 0.60], [-2.72, 0.44], [-2.52, 0.44], [-2.38, 0.58], [-1.92, 0.58], [-1.78, 0.40], [-1.56, 0.42], [-1.46, 0.60], [-0.96, 0.60]]; put(shell(hull, thin(hull, 0.05), { fill: 0.16, warm: v => 0.02 * v.heat }, 0.35));
    add(new Mesh().lathe([[-3.62, 0], [-3.46, 0.09], [-3.30, 0.12], [-1.50, 0.12], [-1.46, 0.30], [-1.02, 0.30], [-0.98, 0]], 0, TAU, 40, 0.3), { fill: 0.2, turn: spin });
    const wheels = new Mesh(); for (const x of [-3.06, -2.12]) wheels.lathe([[x + 0.14, 0.13], [x + 0.12, 0.24], [x + 0.03, 0.42], [x - 0.05, 0.49], [x - 0.09, 0.49], [x - 0.09, 0.13]].map(([a, r]) => [2 * x - a, r]).reverse(), 0, TAU, 48, 0.25); // each throws the liquid outwards
    wheels.blades({ x: -3.12, r0: 0.15, r1: 0.48, n: 6, c0: 0.24, c1: 0.12, t0: 0.6, t1: 0.2, camber: 0.2, nu: 4, nv: 5, id: 0.4 }); wheels.blades({ x: -2.18, r0: 0.15, r1: 0.48, n: 10, c0: 0.20, c1: 0.11, t0: 0.6, t1: 0.2, camber: 0.2, nu: 4, nv: 5, id: 0.4 }); wheels.blades({ x: -3.40, r0: 0.10, r1: 0.27, n: 4, c0: 0.22, c1: 0.28, t0: 0.9, t1: 1.2, nu: 5, nv: 3, id: 0.6 }); add(wheels, { fill: 0.23, weight: 0.65, turn: spin });
    for (const [x, h, n] of [[-1.34, 0.8, 54], [-1.12, 0.6, 60]]) add(new Mesh().blades({ x, r0: 0.30, r1: 0.52, n, c0: 0.12, c1: 0.12, t0: 0.6, t1: 0.9, nu: 3, nv: 3, id: 0.1 }), { heat: h, fill: 0.2, weight: 0.45, turn: spin });
    // its burner, and behind the turbine the heat exchanger that narrows down to the ring
    const can = [[-0.34, 0.12], [-0.30, 0.24], [0.42, 0.24], [0.50, 0.14]], G = M4.mul(M4.move(-1.52, Y + 1.02, Z), M4.rotZ(-0.12)); shell(can, thin(can, 0.045), { fill: 0.2, warm: v => 0.04 * v.heat }, 0.1).place(G); add(new Mesh().lathe([[-0.24, 0], [-0.20, 0.13], [0.20, 0.15], [0.44, 0.07], [0.48, 0]], 0, TAU, 30, 0.8).place(G), { heat: 1.7, fill: 0.1, weight: 0.5, show: burns });
    const cone = [[-0.96, 0.60], [-0.70, 0.58], [0.20, 0.45], [0.55, 0.34]]; put(shell(cone, thin(cone, 0.045), { fill: 0.17, warm: v => 0.08 * v.heat }, 0.6)); const coil = []; for (let k = 0; k <= 130; k++) { const a = k / 130 * TAU * 6; coil.push([mix(-0.72, 0.30, k / 130), Y + mix(0.42, 0.30, k / 130) * Math.cos(a), Z + mix(0.42, 0.30, k / 130) * Math.sin(a)]); } add(new Mesh().tube(coil, 0.032, 0.4, 7), { fill: 0.24, weight: 0.55 });
    add(new Mesh().tube(bow([[0.52, Y, Z], [0.80, Y + 0.04, Z - 0.02], [1.02, Y + 0.10, Z - 0.10], [XJ, Y + 0.17, Z - 0.22]]), 0.32, 0.5, 16, 0.27).tube(bow([[-1.06, Y + 0.96, Z], [-0.92, Y + 0.86, Z], [-0.98, Y + 0.68, Z], [-1.16, Y + 0.56, Z]]), 0.15, 0.3, 12), { fill: 0.2, weight: 0.9, warm: v => 0.12 * v.heat });
    // from the tanks: oxygen straight into the shaft end, kerosene from the side; from the pumps: two lines each, so that nothing pushes the shaft sideways
    const ways = new Mesh().tube([[-4.55, Y, Z], [-4.1, Y, Z], [-3.70, Y, Z]], 0.31, 0.7, 20).tube(bow([[-4.55, Y + 0.98, Z - 0.35], [-3.6, Y + 0.98, Z - 0.35], [-2.95, Y + 0.92, Z - 0.30], [-2.62, Y + 0.70, Z - 0.16], [-2.58, Y + 0.42, Z - 0.05]]), 0.21, 0.5, 16);
    for (const z of [-0.42, 0.30]) { ways.tube(bow([[-3.06, Y - 0.50, z * 0.9 + Z], [-3.02, 0.98, z * 1.1], [-2.92, 0.76, z * 0.9], [-2.80, 0.52, z * 0.6]]), 0.14, 0.4, 12); ways.tube(bow([[-2.12, Y - 0.50, z * 0.9 + Z], [-2.14, 0.98, z * 1.1], [-2.28, 0.78, z], [-2.36, 0.60, z * 0.7]]), 0.12, 0.8, 12); } add(ways, { fill: 0.2, weight: 0.85 });
    const belt = []; for (let k = 0; k <= 60; k++) belt.push(at(-2.34, 0.70, R0 + (R1 - R0) * k / 60)); add(new Mesh().tube(belt, 0.09, 0.2, 12), { fill: 0.2, weight: 0.9 }); // spreads the kerosene around the injector

    // The dark film: it leaves the nozzle as a sleeve around the fire and burns only further out.
    add(new Mesh().lathe([...thin(lower, 0.10), [3.8, 2.02], [4.6, 2.06], [5.4, 2.05]], R0, R1, 90, 0.15), { fill: 0.09, weight: 0.25, show: v => v.ab > 0.3 });
    return {
      parts, spin: [100, 92, 4.0, 6.0], cam: { c: [-0.15, 0.42, 0], D: 14.4, yaw: -0.48, pit: 0.20, w: 10.1, h: 5.6 },
      air: [ // [x, inner, outer, heat, up]: oxygen and kerosene through the pump into the chamber, and the gas of the small burner through the ring along the wall
        { share: 0.62, p: [[-4.6, 0, 0.24, 0, Y], [-3.4, 0.1, 0.28, 0, Y], [-3.05, 0.25, 0.45, 0, Y], [-2.95, 0.02, 0.16, 0, 0.90], [-2.75, 0.05, 0.40, 0, 0], [-2.35, 0.02, 0.48, 0.3, 0], [-2.0, 0.02, 0.46, 1, 0], [X0, 0.02, 0.38, 1, 0], [0, 0.05, 1.05, 0.9, 0], [XJ, 0.08, 1.45, 0.8, 0], [XE, 0.1, 1.80, 0.65, 0], [6.8, 0.2, 2.0, 0.4, 0]] },
        { share: 0.38, p: [[-1.7, 0, 0.16, 0.5, Y + 1.0], [-1.2, 0.02, 0.18, 0.6, Y + 0.95], [-1.3, 0.32, 0.50, 0.5, Y], [-0.8, 0.30, 0.50, 0.35, Y], [0.4, 0.05, 0.32, 0.25, Y], [XJ, 1.50, 1.62, 0.18, 0], [2.2, 1.80, 1.88, 0.12, 0], [XE, 1.98, 2.05, 0.10, 0], [6.4, 2.0, 2.15, 0.22, 0]] }],
    };
  };
})();
