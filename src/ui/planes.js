// What the page knows about each aircraft: switches, levers, the way it is started, its outline from above.
// Outlines: [metres forward, metres to the right], right half only, the left one is mirrored.
// More aircraft sit in ui/craft, one file each: Planes.f14 = { ... }, with the help of PlaneKit.
const PlaneKit = {}, Planes = (() => {
  'use strict';
  const pc = v => Math.round(v) + ' %', all = (s, f) => s.engines.every(f), some = (s, f) => s.engines.some(f);
  const ellipse = (line, half, chord, n = 14) => { const a = [], b = []; for (let k = 0; k <= n; k++) { const y = half * Math.sin(k / n * Math.PI / 2), c = chord * Math.cos(k / n * Math.PI / 2); a.push([line + c / 4, y]); b.unshift([line - c * 0.75, y]); } return [...a, ...b]; };

  // steps of a start, for the checklist, the hints and the automatic start.
  // do: line in the checklist, de: what to press and why, in German for beginners (*switch name*), c: switches, now: small number beside it, bar: 0..1 while waiting
  const up = list => s => list.every(k => s.engines[k - 1].running), least = (s, list) => Math.min(...list.map(k => s.engines[k - 1].n2)), weak = (s, list, at) => list.filter(k => { const e = s.engines[k - 1]; return e.lit && !e.starter && !e.running && e.n2 < at; });
  const spin = (list, at, idle, who, how, de, help, two = list.length > 1) => [ // help: below this N2 it needs the starter
    { do: `${who.replace(' and ', ' + ')}: Start`, de: de[0], c: list.map(k => 'starter' + k), done: s => list.every(k => s.engines[k - 1].starter || s.engines[k - 1].lit), ready: s => list.every(k => { const e = s.engines[k - 1]; return e.starter || e.lit || e.n2 < help * 1.17; }), busy: s => `${who}: still too fast for the starter, N2 ${pc(least(s, list))}.`, ask: `${who}: turn on the starter${two ? 's' : ''}. ${how}` },
    { do: `${who.replace(' and ', ' + ')}: Fuel at ${at} %`, de: de[1], c: list.map(k => 'fuel' + k), ready: s => list.every(k => s.engines[k - 1].n2 >= at || s.engines[k - 1].lit), now: s => pc(least(s, list)), bar: s => least(s, list) / at, busy: s => `${who}: the starter${two ? 's turn the cores' : ' turns the core'}. Fuel goes in at ${at} % N2, now ${pc(least(s, list))}.`, done: s => list.every(k => s.engines[k - 1].fuel), ask: `${who}: fuel on.` },
    { do: `${who.replace(' and ', ' + ')}: wait for idle`, de: de[2], oops: [`Schalte *Start* bei Engine ${list.join(' und ')} noch mal ein.`, 'Der Anlasser hat zu früh losgelassen. Das junge Feuer ist noch zu schwach und schafft es nicht allein. Es braucht noch ein bisschen Anschub.'], ready: s => weak(s, list, help).length > 0, want: s => weak(s, list, help).map(k => 'starter' + k), ask: `${who}: the starter let go too early. Turn it on again.`, done: up(list), now: s => pc(least(s, list)), bar: s => least(s, list) / idle, busy: s => { const e = s.engines[list[0] - 1]; return !e.lit ? `${who}: fuel is in, waiting for the flame.` : e.starter ? `${who}: burning. The starter${two ? 's still help' : ' still helps'}, N2 ${pc(e.n2)} of ${idle} %.` : `${who}: the starter${two ? 's have let go, they run up by themselves' : ' has let go, it runs up by itself'}. N2 ${pc(e.n2)} of ${idle} %.`; } },
  ];
  const power = (name, ask, de) => [
    { do: `${name} on`, de: de[0], c: ['apu'], done: (s, u) => u.apu || s.engines.every(e => e.running), ask },
    { do: `${name}: wait for full speed`, de: de[1], ready: () => false, done: s => s.apu.ready || s.engines.every(e => e.running), now: s => pc(s.apu.n), bar: s => s.apu.n / 100, busy: s => `${name} spooling up, ${pc(s.apu.n)}.` },
  ];
  const FLY = ['Drück *Take-off* oder *Fly-by*| links unten|.', 'Take-off: Du stehst neben der Startbahn und der Flieger rast an dir vorbei. Fly-by: Er fliegt über deinen Kopf, einmal quer durch deine Lautsprecher.'];
  const END = ['Hebel ganz nach unten, dann *Fuel* aus. Oder einfach *Shut down* drücken.', 'Ohne Kerosin geht das Feuer sofort aus. Die schweren Schaufeln drehen aber noch lange weiter, hör mal hin.'];
  const fuels = n => Array.from({ length: n }, (_, k) => 'fuel' + (k + 1));

  const rush = (turning, power) => Math.round(Math.hypot(turning, 340 * (0.08 + 0.42 * power)) * 3.6 / 10) * 10; // km/h, same sum as in the sound
  const jetHear = (s, o) => {
    const e = s.engines.reduce((a, b) => b.n1 > a.n1 ? b : a), lit = some(s, x => x.lit), t = s.engines.find(x => x.lit && !x.running);
    if (some(s, x => x.hot > 0.3)) return 'Hot start: the fuel came before there was enough air. Flames shoot out of the back.';
    if (e.ab > 0.1) return 'Crackle: the jet is so fast that pressure waves pile up into shocks, more than a hundred each second.';
    if (some(s, x => x.reverser > 0.5 && x.n1 > 45)) return 'Reverse thrust: the cold stream is thrown forward through the gap in the cowling.';
    if (t && o.moan && t.n2 > 20 && t.n2 < 63) return 'The moan: the flame ring hums with the air column behind it, only while the engine crawls up to idle.';
    if (t) return 'The low growl is the young flame, the rising whistle the front stages of the compressor.';
    if (some(s, x => x.starter)) return o.starter;
    if (e.n1 > o.buzz) return `Buzz-saw: the blade tips are faster than sound (${o.tip(e.n1)} km/h) and every blade drags its own little sonic boom.`;
    if (lit && e.n1 > 45) return 'The deep roar is the jet mixing with still air behind you, the whine the blades of the fan.';
    if (lit) return 'Idle: compressor whistle from the front, a soft rumble from the combustor at the back.';
    if (s.apu.on) return o.apu; return 'Cold and dark. Nothing turns.';
  };

  Object.assign(PlaneKit, { pc, all, some, ellipse, up, least, weak, spin, power, FLY, END, fuels, rush, jetHear });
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
      levers: [{ c: 'throttle1', label: '1', main: 1 }, { c: 'throttle2', label: '2', main: 1 }, { c: 'flaps', label: 'Flaps', stops: [0, 0.2, 0.5, 0.75, 1], down: 1, marks: [[0, 'Up'], [1, '30']] }], marks: [[0, 'Idle'], [1, 'Take-off']],
      side: [{ c: 'reverse', kind: 'toggle', label: 'Reverse', tip: 'Only from idle. Then push the levers for reverse thrust.' }, { c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
      steps: [
        ...power('APU', 'Switch on the APU, the small turbine in the tail. It makes the air that starts the big ones.', [
          ['Leg den Schalter *APU* um.', 'Die APU ist ein kleines Hilfstriebwerk hinten im Heck. Die großen Triebwerke sind viel zu schwer, um allein loszulaufen. Die kleine pustet ihnen gleich Druckluft zu, wie wenn du ein Windrad anpustest. Strom macht sie auch.'],
          ['Nichts drücken, nur zuhören.', 'Die kleine Turbine muss erst selbst auf Touren kommen. Das Pfeifen, das immer höher wird, ist sie. Am lautesten ist sie hinten:| links| auf *Behind* klicken.']]),
        ...spin([2], 22, 66, 'Engine 2', 'Compressed air spins up the core.', [
          ['Dreh bei Engine 2 den Knopf *Start*.', 'Jetzt strömt die Druckluft ins rechte Triebwerk und dreht es an. Noch brennt nichts, es wird nur angepustet.'],
          ['Warte auf 22 %, dann *Fuel* bei Engine 2 nach oben.', 'Fuel ist das Kerosin, die Prozentzahl (N2) die Drehzahl im Inneren. Erst muss genug Luft durchströmen, sonst gibt es eine Stichflamme statt eines ruhigen Feuers. Drück ruhig mal absichtlich zu früh.'],
          ['Nichts drücken, es läuft allein hoch.', 'Innen brennt es jetzt. Die heiße Luft schießt hinten raus und dreht dabei die Schaufeln, die vorne neue Luft ansaugen. So hält es sich selbst am Laufen. Idle heißt Leerlauf, wie beim Auto an der Ampel.']], 54), ...spin([1], 22, 66, 'Engine 1', 'Compressed air spins up the core.', [
          ['Dreh bei Engine 1 den Knopf *Start*.', 'Das Gleiche noch mal links. Nacheinander, weil die Druckluft der kleinen Turbine nur für eins auf einmal gedacht ist.'],
          ['Warte auf 22 %, dann *Fuel* bei Engine 1 nach oben.', 'Wie eben: erst Luft, dann Kerosin, dann Funke.'],
          ['Nichts drücken, es läuft allein hoch.', 'Achte auf das tiefe Jaulen beim Hochlaufen. Das ist typisch für dieses Triebwerk.']], 54),
      ],
      then: [{ do: 'Both levers up', de: ['Schieb die Hebel *1* und *2*| rechts unten| nach oben. Die Pfeiltaste nach oben geht auch.', 'Das ist das Gaspedal: mehr Kerosin, mehr Hitze, alles dreht schneller. Ab etwa 78 % N1 sägt es. Dann sind die Spitzen der Schaufeln schneller als der Schall.'], main: 1, done: s => s.engines[0].n1 > 90 }, { do: 'Take-off or Fly-by', de: FLY, act: 1 }, { do: 'Shut down: levers back, fuel off', de: END, main: 1, c: fuels(2), end: 1 }],
      idle: 'Both engines idle. Push the levers with the mouse or the arrow keys.',
      hear: s => s.view === 'cabin' && some(s, x => x.n1 > 80) ? 'Through the wall only the deep shaft tones get in. A growl like this has been measured in real 777 cabins.' : jetHear(s, { moan: true, buzz: 78, apu: 'The APU, a small jet engine. It makes electricity and the compressed air for the start.', starter: 'A turbine no bigger than a cooking pot, driven by compressed air, turns the heavy core.', tip: n => rush(n / 100 * 2355 / 60 * Math.PI * 3.256, n / 104) }),
      dials: [['N1', 'n1', 116, ' %', 110.5], ['N2', 'n2', 121, ' %'], ['EGT', 'egt', 1090, ' °C']],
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
          ['Leg den Schalter *APUs* um.', 'Das sind zwei kleine Hilfstriebwerke, eins in jedem Triebwerkspaar. Die großen können nicht von allein loslaufen. Die kleinen drehen sie gleich über Zahnräder an.'],
          ['Nichts drücken, nur zuhören.', 'Die beiden Kleinen müssen erst auf volle Drehzahl kommen, sonst fehlt ihnen die Kraft. Du hörst, wie ihr Pfeifen immer höher wird.']]),
        ...spin([2, 3], 17, 76, 'Engines 2 and 3', 'The APU turns the core through a gearbox.', [
          ['Drück *Start* bei Engine 2 und bei Engine 3.', 'Das sind die beiden inneren Triebwerke. Sie werden jetzt nur angedreht, noch ganz ohne Feuer, wie ein Fahrrad, das du anschiebst.'],
          ['Warte auf 17 %, dann *Fuel* bei 2 und 3 nach oben.', 'Fuel ist das Kerosin, die Prozentzahl (N2) die Drehzahl im Inneren. Erst muss genug Luft durchströmen, sonst gibt es eine Stichflamme statt eines ruhigen Feuers. Drück ruhig mal absichtlich zu früh.'],
          ['Nichts drücken, sie laufen allein hoch.', 'Innen brennt es jetzt. Die heiße Luft schießt hinten raus und dreht dabei die Schaufeln, die vorne neue Luft ansaugen. So halten sie sich selbst am Laufen. Idle heißt Leerlauf, wie beim Auto an der Ampel.']], 47), ...spin([1, 4], 17, 76, 'Engines 1 and 4', 'The APU turns the core through a gearbox.', [
          ['Drück *Start* bei Engine 1 und bei Engine 4.', 'Jetzt die beiden äußeren, genau wie eben. Immer zwei auf einmal, denn jedes Paar hat seine eigene kleine Turbine.'],
          ['Warte auf 17 %, dann *Fuel* bei 1 und 4 nach oben.', 'Wie eben: erst Luft, dann Kerosin, dann Funke.'],
          ['Nichts drücken, sie laufen allein hoch.', 'Gleich laufen alle vier. Hör dir den Unterschied zu vorhin an, als es nur zwei waren.']], 47),
      ],
      then: [{ do: 'Levers past the orange line', de: ['Schieb die vier Hebel| rechts unten| nach oben, über die orange Linie hinaus.', 'Bis zur Linie ist normales Vollgas. Darüber kommt der Nachbrenner: Hinten im heißen Strahl wird noch mal Kerosin eingespritzt und angezündet. Viel mehr Schub, riesiger Durst, und es kracht richtig.'], main: 1, done: s => s.engines[0].ab > 0.1 }, { do: 'Take-off or Fly-by', de: FLY, act: 1 }, { do: 'Shut down: levers back, fuel off', de: END, main: 1, c: fuels(4), end: 1 }],
      idle: 'All four idle. Push the levers past the gate for afterburner.',
      hear: s => s.sweeping && s.fly === null ? 'The wings move on two screws, each driven by hydraulic motors. The real one takes 52 seconds.' : jetHear(s, { buzz: 72, apu: 'Two small jet engines, one in each engine pair. They turn the gearboxes the starters hang on.', starter: 'The whine is the APU working through gears, the rising whistle the compressor.', tip: n => rush(n / 100 * 7650 / 60 * Math.PI * 1.14, n / 100) }),
      dials: [['N1', 'n1', 110, ' %', 104.5], ['N2', 'n2', 110, ' %'], ['EGT', 'egt', 1000, ' °C']],
      body: [[27, 0], [26.2, 0.45], [23, 1.05], [18, 1.45], [13, 1.9], [8.5, 3], [5, 4.7], [2.6, 6], [-5.5, 6], [-8, 5.7], [-10.2, 5.6], [-10.2, 2.4], [-10.8, 1.7], [-15.8, 6.8], [-17.3, 6.9], [-17.4, 6.4], [-15.4, 0.9], [-17.6, 0.4], [-17.6, 0]],
      wing: { pivot: [0.4, 5.3], pts: [[3.2, 4.4], [-1.0, 20.6], [-1.9, 21], [-2.8, 20.8], [-4.4, 4.6]], from: 0, to: 52.5 },
      pods: [4.7, 3.0, -3.0, -4.7].map(y => ({ x: 1.4, y: -y, w: 1.35, l: 11.6 })), box: [36, -52, 32], tail: null,
      pass: [950, 70, 400, 1100], // fly-by: km/h, metres, slowest, fastest
      fly: 'Low and fast with full afterburner: 950 km/h, 70 m above you. First you see it, then you hear it.', speed: 1,
      away: { runway: [420, 65], reach: 1500, size: 1.35, turn: 0.22 },
    },

    spitfire: {
      name: 'Supermarine Spitfire IX', engine: 'Rolls-Royce Merlin 66, V12 with 27 litres', fact: 'About 1,700 horsepower. Each cylinder barks through its own short open stub.',
      count: 1, sides: [''], pick: 0, auto: 'Start the Merlin', view: 'beside', warmSet: { fuel: 1, magL: 1, magR: 1 },
      views: [['beside', 'Beside the exhausts', [1.6, -5.4]], ['front', 'In front', [5.3, -1.6]], ['cockpit', 'Cockpit', [-1.35, 0]]],
      groups: [
        { title: 'Fuel', items: [{ c: 'fuel', kind: 'guard', label: 'Fuel cock' }, { c: 'prime', kind: 'pump', label: 'Primer', tip: 'Hand pump. Sprays raw petrol into the cold engine.' }] },
        { title: 'Ignition', items: [{ c: 'magL', kind: 'toggle', label: 'Magneto 1', tip: 'Every cylinder has two spark plugs on two circuits. Switch one off while it runs: it drops a little.' }, { c: 'magR', kind: 'toggle', label: 'Magneto 2' }] },
        { title: 'Start', items: [{ c: 'starter', kind: 'push', label: 'Starter', hold: 1 }] },
        { title: 'Cockpit', items: [{ c: 'canopy', kind: 'toggle', label: 'Canopy', tip: 'Open or shut. You hear it from the cockpit.' }, { c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }] },
      ],
      levers: [{ c: 'throttle', label: 'Throttle', main: 1 }, { c: 'rpm', label: 'Propeller', at: 1, marks: [[0, '1800'], [1, '3000']] }], marks: [[0, 'Idle'], [1, '+18 lb']], side: [],
      steps: [
        { do: 'Fuel cock on', de: ['Leg *Fuel cock* um.', 'Das ist der Benzinhahn. Solange er zu ist, kommt kein Tropfen vom Tank zum Motor.'], c: ['fuel'], done: (s, u) => u.fuel, ask: 'Open the fuel cock.' }, { do: 'Primer: 4 strokes', de: ['Drück viermal auf *Primer*.', 'Eine kleine Handpumpe, die Benzin direkt in den Motor spritzt. In einem kalten Motor zündet Benzin schlecht, darum bekommt er am Anfang eine Extraportion.'], c: ['prime'], now: s => Math.min(4, Math.round(s.prime + 0.2)) + ' of 4', done: (s, u) => { u.primed = s.prime > 3.4 || (u.primed && s.prime > 1); return s.engines[0].running || u.primed; }, ask: s => `Pump the primer four times: ${Math.min(4, Math.round(s.prime + 0.2))} of 4.` },
        { do: 'Magnetos 1 and 2 on', de: ['Schalte *Magneto 1* und *Magneto 2* ein.', 'Sie machen den Strom für die Zündkerzen, ganz ohne Batterie. Es gibt zwei, damit der Motor weiterläuft, wenn einer ausfällt.'], c: ['magL', 'magR'], done: (s, u) => (u.magL && u.magR) || s.engines[0].running, ask: 'Switch on both magnetos. Now the spark plugs are live.' }, { do: 'Starter', de: ['Drück *Starter*.', 'Ein Elektromotor dreht den dicken Motor samt Propeller an, so wie der Zündschlüssel im Auto.'], c: ['starter'], done: s => s.engines[0].running || s.engines[0].starter, ask: 'Press the starter.' },
        { do: 'Wait until it catches', de: ['Nichts drücken, nur zuhören.', 'Erst hustet ein Zylinder, dann noch einer, dann alle zwölf. Der Rauch ist Benzin, das noch nicht richtig verbrannt ist. Springt er nicht an: noch zwei-, dreimal *Primer*.'], ready: () => false, now: s => Math.round(s.engines[0].rpm / 10) * 10 + ' rpm', bar: s => s.engines[0].rpm / 600, busy: s => s.engines[0].running ? 'It has caught. Listen to it settle.' : s.prime < 1 ? 'It turns but does not catch. It wants more petrol: pump the primer.' : 'The starter turns the propeller, one cylinder after the other catches.', done: (s, u) => { u.since = s.engines[0].running ? u.since || s.t : 0; return u.since > 0 && s.t - u.since > 4; } }, // a moment to read and listen
      ],
      then: [{ do: 'Open the throttle', de: ['Schieb den Hebel *Throttle*| rechts unten| nach oben. Die Pfeiltaste nach oben geht auch.', 'Das ist der Gashebel. Zwölf Zylinder, und jeder knallt durch sein eigenes kurzes Rohr nach draußen, ganz ohne Auspufftopf.'], main: 1, done: s => s.engines[0].rpm > 2300 }, { do: 'Take-off or Fly-by', de: FLY, act: 1 }, { do: 'Shut down: throttle back, fuel off', de: ['Hebel ganz nach unten, dann *Fuel cock* aus. Oder einfach *Shut down* drücken.', 'Ohne Benzin geht der Motor aus. Der Propeller dreht noch ein paar Runden und bleibt dann stehen.'], main: 1, c: ['fuel'], end: 1 }],
      idle: 'The Merlin idles. Open the throttle with the mouse or the arrow keys.',
      hear: s => { const e = s.engines[0]; if (!e.running) return e.rpm > 20 ? 'The hum is the starter motor, the coughs are single cylinders. Smoke comes from petrol that has not burnt.' : 'Cold and quiet.'; if (e.rpm < 1100) return 'Lumpy idle: every cylinder burns a little differently, now and then one misses.'; if (e.flame > 0.4 && e.boost < 0) return 'Throttle shut: left-over mixture pops in the hot exhaust stubs.'; if (e.rpm > 2500) return 'Twelve open stubs, close to 300 bangs a second, and under it the beat of the propeller.'; return 'Every bang is worked out from a cylinder that breathes, burns and blows. No recording.'; },
      dials: [['RPM', 'rpm', 3300, '', 3000], ['Boost', 'boost', 20, ' lb', null, -10], ['Coolant', 'temp', 130, ' °C']],
      body: [[3.55, 0], [3.4, 0.16], [2.95, 0.36], [2.8, 0.38], [1.2, 0.46], ...ellipse(0.2, 5.6, 2.5).filter(p => p[1] > 0.46), [-1.8, 0.48], [-3.2, 0.34], [-4.55, 0.18], ...ellipse(-5.0, 1.65, 1.35).filter(p => p[1] > 0.18), [-5.9, 0.08], [-5.95, 0]],
      pods: [{ x: 2.6, y: 0, w: 0.62, l: 2.4 }], prop: [2.95, 1.64], box: [6.6, -7.4, 6.3], tail: null,
      pass: [540, 28, 160, 680], // fly-by: km/h, metres, slowest, fastest
      fly: 'Full power, 540 km/h, 28 m above your head.', speed: 0.92,
      away: { runway: [130, 20], reach: 520, size: 5.6, turn: 0.32 }, preset: [['mags', 1]],
    },
  };
})();
