// What the page knows about each aircraft: switches, levers, the way it is started, its outline from above.
// Outlines: [metres forward, metres to the right], right half only, the left one is mirrored.
// More aircraft sit in ui/craft, one file each: Planes.f14 = { ... }, with the help of PlaneKit.
const PlaneKit = {}, Planes = (() => {
  'use strict';
  const pc = v => Math.round(v) + '%', all = (s, f) => s.engines.every(f), some = (s, f) => s.engines.some(f);
  const ellipse = (line, half, chord, n = 14) => { const a = [], b = []; for (let k = 0; k <= n; k++) { const y = half * Math.sin(k / n * Math.PI / 2), c = chord * Math.cos(k / n * Math.PI / 2); a.push([line + c / 4, y]); b.unshift([line - c * 0.75, y]); } return [...a, ...b]; };

  // steps of a start, for the checklist, the hints and the automatic start.
  // do: line in the checklist, how: what to press and why, for beginners (*switch name*), c: switches, now: small number beside it, bar: 0..1 while waiting
  const up = list => s => list.every(k => s.engines[k - 1].running), least = (s, list) => Math.min(...list.map(k => s.engines[k - 1].n2)), weak = (s, list, at) => list.filter(k => { const e = s.engines[k - 1]; return e.lit && !e.starter && !e.running && e.n2 < at; });
  const spin = (list, at, idle, who, how, text, help, two = list.length > 1) => [ // help: below this N2 it needs the starter
    { do: `${who.replace(' and ', ' + ')}: Start`, how: text[0], c: list.map(k => 'starter' + k), done: s => list.every(k => s.engines[k - 1].starter || s.engines[k - 1].lit), ready: s => list.every(k => { const e = s.engines[k - 1]; return e.starter || e.lit || e.n2 < help * 1.17; }), busy: s => `${who}: still too fast for the starter, N2 ${pc(least(s, list))}.`, ask: `${who}: turn on the starter${two ? 's' : ''}. ${how}` },
    { do: `${who.replace(' and ', ' + ')}: Fuel at ${at}%`, how: text[1], c: list.map(k => 'fuel' + k), ready: s => list.every(k => s.engines[k - 1].n2 >= at || s.engines[k - 1].lit), now: s => pc(least(s, list)), bar: s => least(s, list) / at, busy: s => `${who}: the starter${two ? 's turn the cores' : ' turns the core'}. Fuel goes in at ${at}% N2, now ${pc(least(s, list))}.`, done: s => list.every(k => s.engines[k - 1].fuel), ask: `${who}: fuel on.` },
    { do: `${who.replace(' and ', ' + ')}: wait for idle`, how: text[2], oops: [`Switch *Start* on again for engine${list.length > 1 ? 's' : ''} ${list.join(' and ')}.`, 'The starter let go too early. The young fire is still too weak to manage alone. It needs a little more push.'], ready: s => weak(s, list, help).length > 0, want: s => weak(s, list, help).map(k => 'starter' + k), ask: `${who}: the starter let go too early. Turn it on again.`, done: up(list), now: s => pc(least(s, list)), bar: s => least(s, list) / idle, busy: s => { const e = s.engines[list[0] - 1]; return !e.lit ? `${who}: fuel is in, waiting for the flame.` : e.starter ? `${who}: burning. The starter${two ? 's still help' : ' still helps'}, N2 ${pc(e.n2)} of ${idle}%.` : `${who}: the starter${two ? 's have let go, they speed up by themselves' : ' has let go, it speeds up by itself'}. N2 ${pc(e.n2)} of ${idle}%.`; } },
  ];
  const power = (name, ask, text) => [
    { do: `${name} on`, how: text[0], c: ['apu'], done: (s, u) => u.apu || s.engines.every(e => e.running), ask },
    { do: `${name}: wait for full speed`, how: text[1], ready: () => false, done: s => s.apu.ready || s.engines.every(e => e.running), now: s => pc(s.apu.n), bar: s => s.apu.n / 100, busy: s => `${name} spooling up, ${pc(s.apu.n)}.` },
  ];
  const FLY = ['Press *Takeoff* or *Fly-by*| at the bottom left|.', 'Takeoff: you stand beside the runway and the aircraft races past you. Fly-by: it flies over your head, straight through your speakers.'];
  const END = ['Lever all the way down, then *Fuel* off. Or simply press *Shut down*.', 'Without fuel the fire goes out at once. But the heavy blades keep turning for a long time, just listen.'];
  const fuels = n => Array.from({ length: n }, (_, k) => 'fuel' + (k + 1));

  const rush = (turning, power) => Math.round(Math.hypot(turning, 340 * (0.08 + 0.42 * power)) * 3.6 / 10) * 10; // km/h, same sum as in the sound
  // the shocks run out backwards at an angle: in front of the aircraft and inside it there is no crackle to talk about
  const elsewhere = s => s.view === 'front' ? 'The crackle leaves towards the back. Walk behind the aircraft to hear it.' : s.view === 'cockpit' || s.view === 'cabin' ? 'In here you feel the burner more than you hear it: the noise stays behind you.' : '';
  const jetHear = (s, o) => {
    const e = s.engines.reduce((a, b) => b.n1 > a.n1 ? b : a), lit = some(s, x => x.lit), t = s.engines.find(x => x.lit && !x.running);
    if (some(s, x => x.hot > 0.3)) return 'Hot start: the fuel came before there was enough air. Flames shoot out of the back.';
    if (e.ab > 0.1) return elsewhere(s) || 'Crackle: the jet is so fast that pressure waves pile up into shocks, more than a hundred each second.';
    if (some(s, x => x.reverser > 0.5 && x.n1 > 45)) return 'Reverse thrust: the cold stream is thrown forward through the gap in the cowling.';
    if (t && o.moan && t.n2 > 20 && t.n2 < 63) return 'The moan: the flame ring hums with the air column behind it, only while the engine crawls up to idle.';
    if (t) return 'The low growl is the young flame, the rising whistle is the front stages of the compressor.';
    if (some(s, x => x.starter)) return o.starter;
    if (e.n1 > o.buzz && o.hidden) return `The blade tips are faster than sound (${o.tip(e.n1)} km/h). On a big fan you’d hear that as a buzz-saw, here the roar of the jet covers it.`;
    if (e.n1 > o.buzz && o.ahead && s.view !== 'front') return `The blade tips are faster than sound (${o.tip(e.n1)} km/h). Their buzz-saw goes out to the front, back here the roar of the jet covers it.`;
    if (e.n1 > o.buzz) return `Buzz-saw: the blade tips are faster than sound (${o.tip(e.n1)} km/h) and every blade drags its own little sonic boom.`;
    if (lit && e.n1 > 45) return 'The deep roar is the jet mixing with still air behind you, the whine is the blades of the fan.';
    if (lit) return 'Idle: compressor whistle from the front, a soft rumble from the combustor at the back.';
    if (s.apu.on) return o.apu; return 'Cold and dark. Nothing turns.';
  };

  // nothing burns, but it flies: the same for all of them
  const glides = s => (s.fly !== null || s.motion === 'air') && s.glide === undefined && s.rotor === undefined && s.boosters === undefined && s.thunder === undefined && s.engines.every(e => !e.lit && !e.running) ? 'No engine burns now, it glides. What was already on its way still reaches you, then only the rush of the air is left.' : '';

  Object.assign(PlaneKit, { glides, pc, all, some, ellipse, up, least, weak, spin, power, FLY, END, fuels, rush, elsewhere, jetHear });
  return {
    b777: {
      name: 'Boeing 777-300ER', engine: '2 x General Electric GE90-115B', fact: 'The fan alone is 3.25 m across. One engine is as wide as the body of a Boeing 737.',
      count: 2, sides: ['left', 'right'], pick: 1, auto: 'Start both engines', view: 'front', warmSet: { apu: 1, fuel1: 1, fuel2: 1 },
      views: [['front', 'In front', [31, 0]], ['beside', 'Beside engine 1', [6, -26]], ['behind', 'Behind', [-55, -30]], ['cabin', 'Seat over the wing', [-5, 2.2]], ['cockpit', 'Cockpit', [26.5, 0]]],
      groups: [
        { title: 'Aircraft', items: [{ c: 'apu', kind: 'toggle', label: 'APU', tip: 'Small turbine in the tail. Makes electricity and starting air.' }, { c: 'bleed', kind: 'toggle', label: 'Packs', on: 1, tip: 'Air conditioning. The big hiss in the cabin. Pauses while an engine starts.' }, { c: 'hydraulics', kind: 'toggle', label: 'Hydraulics', tip: 'Electric pumps, a whine under the floor.' }, { c: 'chime', kind: 'push', label: 'Chime', v: 2, tip: 'The two-tone bell. Best heard from the cabin seat.' }] },
        { title: 'Engine 1, left', items: [{ c: 'starter1', kind: 'knob', label: 'Start' }, { c: 'fuel1', kind: 'guard', label: 'Fuel' }] },
        { title: 'Engine 2, right', items: [{ c: 'starter2', kind: 'knob', label: 'Start' }, { c: 'fuel2', kind: 'guard', label: 'Fuel' }] },
      ],
      levers: [{ c: 'throttle1', label: '1', main: 1 }, { c: 'throttle2', label: '2', main: 1 }, { c: 'flaps', label: 'Flaps', stops: [0, 0.2, 0.5, 0.75, 1], down: 1, marks: [[0, 'Up'], [1, '30']] }], marks: [[0, 'Idle'], [1, 'Takeoff']],
      side: [{ c: 'reverse', kind: 'toggle', label: 'Reverse', tip: 'Only from idle. Then push the levers for reverse thrust.' }, { c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
      steps: [
        ...power('APU', 'Switch on the APU, the small turbine in the tail. It makes the air that starts the big ones.', [
          ['Flip the *APU* switch.', 'The APU is a small extra engine at the back of the tail. The big engines are far too heavy to start turning by themselves. In a moment the small one blows compressed air at them, the way you blow on a pinwheel. It makes electricity too.'],
          ['Press nothing, just listen.', 'The small turbine has to get up to speed itself first. The whistle that climbs higher and higher is the turbine. It’s loudest at the back:| on the left| click *Behind*.']]),
        ...spin([2], 22, 66, 'Engine 2', 'Compressed air spins up the core.', [
          ['Turn the *Start* knob for engine 2.', 'Now the compressed air rushes into the right engine and turns it. Nothing burns yet, it’s only being blown around.'],
          ['Wait for 22%, then flip *Fuel* up for engine 2.', 'The fuel is kerosene, and the percentage (N2) is the speed of the inner part. Enough air has to flow through first, or you get a burst of flame instead of a steady fire. Go ahead and press it too early on purpose.'],
          ['Press nothing, it speeds up by itself.', 'Now it burns inside. The hot air shoots out at the back and turns the blades on its way, and those suck in new air at the front. That’s how it keeps itself running. Idle means it just ticks over, like a car at a red light.']], 54), ...spin([1], 22, 66, 'Engine 1', 'Compressed air spins up the core.', [
          ['Turn the *Start* knob for engine 1.', 'The same again on the left. One after the other, because the air from the small turbine is meant for one at a time.'],
          ['Wait for 22%, then flip *Fuel* up for engine 1.', 'Same as before: first air, then fuel, then the spark.'],
          ['Press nothing, it speeds up by itself.', 'Listen for the deep howl as it speeds up. That’s typical of this engine.']], 54),
      ],
      then: [{ do: 'Both levers up', how: ['Push levers *1* and *2*| at the bottom right| up. The up arrow key works too.', 'This is the gas pedal: more fuel, more heat, everything spins faster. From about 78% N1 you hear a sawing buzz. That’s when the tips of the blades go faster than sound.'], main: 1, done: s => s.engines[0].n1 > 90 }, { do: 'Takeoff or Fly-by', how: FLY, act: 1 }, { do: 'Shut down: levers back, fuel off', how: END, main: 1, c: fuels(2), end: 1 }],
      idle: 'Both engines idle. Push the levers with the mouse or the arrow keys.',
      hear: s => s.view === 'cabin' && some(s, x => x.n1 > 80) ? 'Through the wall only the deep shaft tones get in. A growl like this has been measured in real 777 cabins.' : jetHear(s, { moan: true, buzz: 78, apu: 'The APU, a small jet engine. It makes electricity and the compressed air for the start.', starter: 'A turbine no bigger than a cooking pot, driven by compressed air, turns the heavy core.', tip: n => rush(n / 100 * 2355 / 60 * Math.PI * 3.256, n / 104) }),
      dials: [['N1', 'n1', 116, '%', 110.5], ['N2', 'n2', 121, '%'], ['EGT', 'egt', 1090, ' °C']],
      body: [[31, 0], [30.6, 0.7], [29.5, 1.5], [27, 2.4], [23.5, 3], [20, 3.1], [3.5, 3.1], [-16.4, 31.5], [-20.4, 32.4], [-21.7, 32.4], [-19.6, 27], [-15.6, 10.5], [-16.6, 3.1], [-27, 3.1], [-34, 2.3], [-42, 9.6], [-44.6, 10.8], [-45, 10.4], [-41, 1.1], [-43.2, 0.35], [-43.4, 0]],
      pods: [[5.5, 9.6, 3.5, 9], [5.5, -9.6, 3.5, 9]].map(([x, y, w, l]) => ({ x, y: -y, w, l })), box: [38, -62, 36], tail: [-42.5, 0],
      pass: [310, 95, 250, 650], // fly-by: km/h, metres, slowest, fastest
      fly: 'A 777 on departure passes over your head at 310 km/h.', speed: 0.93,
      away: { runway: [480, 70], reach: 900, size: 0.95, turn: 0.10 }, // like views.runway and flyby in the sound code; size on the little map
    },

    b1b: {
      name: 'Rockwell B-1B Lancer', engine: '4 x General Electric F101-GE-102 with afterburner', fact: 'Four afterburners at once burn the contents of a bathtub every three seconds.',
      count: 4, sides: ['left outer', 'left inner', 'right inner', 'right outer'], pick: 1, auto: 'Alert start', view: 'beside', warmSet: { apu: 1, fuel1: 1, fuel2: 1, fuel3: 1, fuel4: 1 },
      views: [['beside', 'Beside the wing', [-15, -24]], ['front', 'In front', [32, -5]], ['behind', 'Behind', [-46, -22]], ['cockpit', 'Cockpit', [21.5, 0]]],
      groups: [{ title: 'Aircraft', items: [{ c: 'apu', kind: 'toggle', label: 'APUs', tip: 'Two small turbines, one in each engine pair.' }] },
        ...[1, 2, 3, 4].map(k => ({ title: 'Engine ' + k, items: [{ c: 'starter' + k, kind: 'push', label: 'Start', hold: 1 }, { c: 'fuel' + k, kind: 'guard', label: 'Fuel' }] }))],
      levers: [1, 2, 3, 4].map(k => ({ c: 'throttle' + k, label: '' + k, main: 1 })).concat([{ c: 'sweep', label: 'Wings', down: 1, marks: [[0, '15°'], [1, '67.5°']] }]), gate: 0.72, marks: [[0, 'Idle'], [0.72, 'Military'], [1, 'Max']],
      side: [{ c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
      steps: [
        ...power('APUs', 'Switch on the two APUs. They deliver the power for the starters.', [
          ['Flip the *APUs* switch.', 'These are two small extra engines, one in each pair of engines. The big ones can’t start turning by themselves. In a moment the small ones turn them through gears.'],
          ['Press nothing, just listen.', 'The two small ones have to reach full speed first, or they aren’t strong enough. You can hear their whistle climb higher and higher.']]),
        ...spin([2, 3], 17, 76, 'Engines 2 and 3', 'The APU turns the core through a gearbox.', [
          ['Press *Start* for engine 2 and engine 3.', 'These are the two inner engines. For now they’re only being turned, with no fire at all, like a bicycle that you push along.'],
          ['Wait for 17%, then flip *Fuel* up for 2 and 3.', 'The fuel is kerosene, and the percentage (N2) is the speed of the inner part. Enough air has to flow through first, or you get a burst of flame instead of a steady fire. Go ahead and press it too early on purpose.'],
          ['Press nothing, they speed up by themselves.', 'Now it burns inside. The hot air shoots out at the back and turns the blades on its way, and those suck in new air at the front. That’s how they keep themselves running. Idle means they just tick over, like a car at a red light.']], 47), ...spin([1, 4], 17, 76, 'Engines 1 and 4', 'The APU turns the core through a gearbox.', [
          ['Press *Start* for engine 1 and engine 4.', 'Now the two outer ones, exactly as before. Always two at a time, because each pair has its own small turbine.'],
          ['Wait for 17%, then flip *Fuel* up for 1 and 4.', 'Same as before: first air, then fuel, then the spark.'],
          ['Press nothing, they speed up by themselves.', 'In a moment all four are running. Compare it with the sound from before, when there were only two.']], 47),
      ],
      then: [{ do: 'Levers past the orange line', how: ['Push the four levers| at the bottom right| up, past the orange line.', 'Up to the line is normal full power. Above it comes the afterburner: more fuel is sprayed into the hot jet at the back and set on fire. Much more thrust, an enormous thirst, and a crackle like tearing cloth.'], main: 1, done: s => s.engines[0].ab > 0.1 }, { do: 'Takeoff or Fly-by', how: FLY, act: 1 }, { do: 'Shut down: levers back, fuel off', how: END, main: 1, c: fuels(4), end: 1 }],
      idle: 'All four idle. Push the levers past the gate for afterburner.',
      hear: s => s.sweeping && s.fly === null ? 'The wings move on two screws, each driven by hydraulic motors. The real one takes 52 seconds.' : jetHear(s, { buzz: 72, ahead: true, apu: 'Two small jet engines, one in each engine pair. They turn the gearboxes the starters hang on.', starter: 'The whine is the APU working through gears, the rising whistle is the compressor.', tip: n => rush(n / 100 * 7650 / 60 * Math.PI * 1.14, n / 100) }),
      dials: [['N1', 'n1', 110, '%', 104.5], ['N2', 'n2', 110, '%'], ['EGT', 'egt', 1000, ' °C']],
      body: [[27, 0], [26.2, 0.45], [23, 1.05], [18, 1.45], [13, 1.9], [8.5, 3], [5, 4.7], [2.6, 6], [-5.5, 6], [-8, 5.7], [-10.2, 5.6], [-10.2, 2.4], [-10.8, 1.7], [-15.8, 6.8], [-17.3, 6.9], [-17.4, 6.4], [-15.4, 0.9], [-17.6, 0.4], [-17.6, 0]],
      wing: { pivot: [0.4, 5.3], pts: [[3.2, 4.4], [-1.0, 20.6], [-1.9, 21], [-2.8, 20.8], [-4.4, 4.6]], from: 0, to: 52.5 },
      pods: [4.7, 3.0, -3.0, -4.7].map(y => ({ x: 1.4, y: -y, w: 1.35, l: 11.6 })), box: [36, -52, 32], tail: null,
      pass: [950, 70, 400, 1100], // fly-by: km/h, metres, slowest, fastest
      fly: 'Low and fast with full afterburner: 950 km/h, 70 m above you. First you see it, then you hear it.', speed: 1,
      away: { runway: [420, 65], reach: 1500, size: 1.35, turn: 0.22 },
    },

    spitfire: {
      name: 'Supermarine Spitfire IX', engine: 'Rolls-Royce Merlin 66, V12 with 27 liters', fact: 'About 1,700 horsepower. Each cylinder barks through its own short open stub.',
      count: 1, sides: [''], pick: 0, auto: 'Start the Merlin', view: 'beside', warmSet: { fuel: 1, magL: 1, magR: 1 },
      views: [['beside', 'Beside the exhausts', [1.6, -5.4]], ['front', 'In front', [5.3, -1.6]], ['cockpit', 'Cockpit', [-1.35, 0]]],
      groups: [
        { title: 'Fuel', items: [{ c: 'fuel', kind: 'guard', label: 'Fuel cock' }, { c: 'prime', kind: 'pump', label: 'Primer', tip: 'Hand pump. Sprays raw fuel into the cold engine.' }] },
        { title: 'Ignition', items: [{ c: 'magL', kind: 'toggle', label: 'Magneto 1', tip: 'Every cylinder has two spark plugs on two circuits. Switch one off while it runs: it drops a little.' }, { c: 'magR', kind: 'toggle', label: 'Magneto 2' }] },
        { title: 'Start', items: [{ c: 'starter', kind: 'push', label: 'Starter', hold: 1 }] },
        { title: 'Cockpit', items: [{ c: 'canopy', kind: 'toggle', label: 'Canopy', tip: 'Open or shut. You hear it from the cockpit.' }, { c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }] },
      ],
      levers: [{ c: 'throttle', label: 'Throttle', main: 1 }, { c: 'rpm', label: 'Propeller', at: 1, marks: [[0, '1800'], [1, '3000']] }], marks: [[0, 'Idle'], [1, '+18 lb']], side: [],
      steps: [
        { do: 'Fuel cock on', how: ['Flip *Fuel cock*.', 'This is the fuel tap. As long as it is shut, not a drop gets from the tank to the engine.'], c: ['fuel'], done: (s, u) => u.fuel, ask: 'Open the fuel cock.' }, { do: 'Primer: 4 strokes', how: ['Press *Primer* four times.', 'A small hand pump that squirts fuel straight into the engine. Fuel doesn’t like to burn in a cold engine, so it gets an extra helping at the start.'], c: ['prime'], now: s => Math.min(4, Math.round(s.prime + 0.2)) + ' of 4', done: (s, u) => { u.primed = s.prime > 3.4 || (u.primed && s.prime > 1); return s.engines[0].running || u.primed; }, ask: s => `Pump the primer four times: ${Math.min(4, Math.round(s.prime + 0.2))} of 4.` },
        { do: 'Magnetos 1 and 2 on', how: ['Switch on *Magneto 1* and *Magneto 2*.', 'They make the electricity for the spark plugs, without any battery. There are two of them, so the engine keeps running if one fails.'], c: ['magL', 'magR'], done: (s, u) => (u.magL && u.magR) || s.engines[0].running, ask: 'Switch on both magnetos. Now the spark plugs are live.' }, { do: 'Starter', how: ['Press *Starter*.', 'An electric motor turns the big engine and its propeller, just like when you turn the key in a car.'], c: ['starter'], done: s => s.engines[0].running || s.engines[0].starter, ask: 'Press the starter.' },
        { do: 'Wait until it catches', how: ['Press nothing, just listen.', 'First one cylinder coughs, then another, then all twelve. The smoke is fuel that hasn’t burned properly yet. If it doesn’t catch: *Primer* two or three more times.'], ready: () => false, now: s => Math.round(s.engines[0].rpm / 10) * 10 + ' rpm', bar: s => s.engines[0].rpm / 600, busy: s => s.engines[0].running ? 'It has caught. Listen to it settle.' : s.prime < 1 ? 'It turns but doesn’t catch. It wants more fuel: pump the primer.' : 'The starter turns the propeller, one cylinder after the other catches.', done: (s, u) => { u.since = s.engines[0].running ? u.since || s.t : 0; return u.since > 0 && s.t - u.since > 4; } }, // a moment to read and listen
      ],
      then: [{ do: 'Open the throttle', how: ['Push the *Throttle* lever| at the bottom right| up. The up arrow key works too.', 'This is the throttle. Twelve cylinders, and each one bangs out through its own short pipe, with no muffler at all.'], main: 1, done: s => s.engines[0].rpm > 2300 }, { do: 'Takeoff or Fly-by', how: FLY, act: 1 }, { do: 'Shut down: throttle back, fuel off', how: ['Lever all the way down, then *Fuel cock* off. Or simply press *Shut down*.', 'Without fuel the engine stops. The propeller turns a few more times and then stops.'], main: 1, c: ['fuel'], end: 1 }],
      idle: 'The Merlin idles. Open the throttle with the mouse or the arrow keys.',
      hear: s => { const e = s.engines[0]; if (!e.running) return e.rpm > 20 ? 'The hum is the starter motor, the coughs are single cylinders. Smoke comes from fuel that hasn’t burned.' : 'Cold and quiet.'; if (e.rpm < 1100) return 'Lumpy idle: every cylinder burns a little differently, now and then one misses.'; if (e.flame > 0.4 && e.boost < 0) return 'Throttle shut: left-over mixture pops in the hot exhaust stubs.'; if (e.rpm > 2500) return 'Twelve open stubs, close to 300 bangs a second, and under it the beat of the propeller.'; return 'Every bang is worked out from a cylinder that breathes, burns and blows. No recording.'; },
      dials: [['RPM', 'rpm', 3300, '', 3000], ['Boost', 'boost', 20, ' lb', null, -10], ['Coolant', 'temp', 130, ' °C']],
      body: [[3.55, 0], [3.4, 0.16], [2.95, 0.36], [2.8, 0.38], [1.2, 0.46], ...ellipse(0.2, 5.6, 2.5).filter(p => p[1] > 0.46), [-1.8, 0.48], [-3.2, 0.34], [-4.55, 0.18], ...ellipse(-5.0, 1.65, 1.35).filter(p => p[1] > 0.18), [-5.9, 0.08], [-5.95, 0]],
      pods: [{ x: 2.6, y: 0, w: 0.62, l: 2.4 }], prop: [2.95, 1.64], box: [6.6, -7.4, 6.3], tail: null,
      pass: [540, 28, 160, 680], // fly-by: km/h, metres, slowest, fastest
      fly: 'Full power, 540 km/h, 28 m above your head.', speed: 0.92,
      away: { runway: [130, 20], reach: 520, size: 5.6, turn: 0.32 }, preset: [['mags', 1]],
    },
  };
})();
