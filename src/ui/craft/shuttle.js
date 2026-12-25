// Space Shuttle: the first rocket. Its page entry with the last minutes of the countdown, and the cutaway of an RS-25.
(() => {
  'use strict';
  const { pc, some, all } = PlaneKit, FUELS = ['fuel3', 'fuel2', 'fuel1'], least = (s, k) => Math.min(...s.engines.map(e => e[k])), lift = s => s.motion !== 'stand';

  // seen as it stands, from the side of the orbiter: the tank behind it, one booster on each side. Metres up, metres to the right.
  // The line runs down the tank, up round the orbiter and back again, so that both have their edge.
  const nose = [[17.5, 3.1], [22, 2.8], [36, 2.75], [39.5, 2.45], [42, 1.7], [43.6, 0.7], [43.9, 0.02]], tank = [[56.5, 0], [55.6, 0.5], [53, 1.75], [50, 3.0], [47, 3.8], [44, 4.2], [26.4, 4.2]], wing = [[24, 4.1], [21.4, 5.0], [14.8, 9.2], [11.2, 11.9], [8.6, 11.9], [7.6, 3.1], [7.0, 2.9], [8.6, 2.6], [8.6, 0]];
  const strake = [[31, 2.85], [27, 3.6]], edge = [...tank, ...strake.slice().reverse(), ...nose.filter(p => p[0] > 31), ...nose.filter(p => p[0] > 31).reverse(), ...strake, ...wing];
  const booster = [[47.2, 6.35], [45.4, 5.4], [43.6, 4.6], [41, 4.5], [6.5, 4.5], [2.4, 3.9], [2.4, 8.8], [6.5, 8.2], [41, 8.2], [43.6, 8.1], [45.4, 7.3]];

  // The page draws flames only for engines with a gauge, and short ones. Here the boosters get theirs, the main engines a pale one, and the stack leans while it is held down.
  const svg = 'http://www.w3.org/2000/svg', BELLS = [[7.9, 0], [6.6, -1.75], [6.6, 1.75]], blaze = s => {
    for (const g of document.querySelectorAll('#plan .craft, #map .craft')) {
      if (!g.fire) g.fire = [[6.35, 1.7, -2.4], [-6.35, 1.7, -2.4], ...BELLS.map(([x, y]) => [y, 0.95, 3.0 - x])].map(([y, w, top], k) => { const f = document.createElementNS(svg, 'path'); f.setAttribute('class', 'flame'); if (k > 1) Object.assign(f.style, { fill: 'var(--air)', opacity: 0.45 }); g.prepend(f); return Object.assign(f, { y, w, top }); });
      g.fire.forEach((f, k) => { const l = (k < 2 ? s.boosters * 26 : Math.min(1, s.engines[k - 2].n1 / 100) * 10) * (0.93 + Math.random() * 0.14), w = f.w * (k < 2 ? 1.5 : 1); f.setAttribute('d', l > 0.5 ? `M${f.y - f.w} ${f.top}L${f.y - w} ${f.top + l * 0.35}L${f.y} ${f.top + l}L${f.y + w} ${f.top + l * 0.35}L${f.y + f.w} ${f.top}Z` : ''); });
      if (g.closest('#plan')) g.setAttribute('transform', `rotate(${(-1.6 * s.bend * (lift(s) ? 0 : 1)).toFixed(2)})`);
    }
  };

  Planes.shuttle = {
    name: 'Space Shuttle', engine: '3 x Rocketdyne RS-25 and two solid rocket boosters', fact: 'Eight and a half minutes after lift-off it flies 28,000 km/h, twenty-three times as fast as sound.',
    count: 3, sides: ['top', 'lower left', 'lower right'], pick: 0, auto: 'Run the countdown', view: 'beside', quit: ['sparks', 'water', 'apu'], flight: ['apu', 'vents', 'water'], offText: 'Main engines off.',
    off: ['Main engines at full power, the clamps still hold.', 'Lift-off. It climbs past the tower, slowly at first.'], noPower: 'The computers do not listen yet. Hydraulic power comes first.', warmSet: { apu: 1, vents: 1, water: 1, fuel1: 1, fuel2: 1, fuel3: 1 },
    views: [['beside', 'On the pad', [2, 19]], ['trench', 'Flame trench', [-8, -13]], ['crawlerway', 'Crawlerway, 420 m', [2, -23]], ['cabin', 'Crew cabin', [38, 0]]],
    groups: [
      { title: 'Shuttle', items: [{ c: 'apu', kind: 'toggle', label: 'Hydraulics', tip: 'Three small turbines in the tail. They burn hydrazine and make the pressure that moves the engine valves and swivels the nozzles.' }, { c: 'vents', kind: 'toggle', label: 'Tank vents', tip: 'Up: vents shut, helium presses on the fuel. Down: cold oxygen boils off into the open.' }] },
      { title: 'Launch pad', items: [{ c: 'water', kind: 'toggle', label: 'Water', tip: 'Floods the pad to swallow part of the noise. The real tower tank is empty in less than a minute, this one keeps running.' }, { c: 'sparks', kind: 'toggle', label: 'Igniters', tip: 'Sparklers under the main engines. They burn off loose hydrogen before it can gather. The real ones last only a few seconds.' }] },
      { title: 'Main engines', items: [1, 2, 3].map(k => ({ c: 'fuel' + k, kind: 'guard', label: '' + k, tip: `Opens the valves of engine ${k}. All that are switched on together start 0.12 seconds apart: 3, 2, 1.` })) },
      { title: 'Boosters', items: [{ c: 'starter', kind: 'guard', label: 'Ignite', tip: 'Solid fuel. Works only with all three main engines running, and nothing can switch it off again.' }] },
    ],
    levers: [{ c: 'throttle', label: 'Throttle', main: 1, at: 0.75 }], marks: [[0, '67 %'], [0.75, '100 %'], [1, '104 %']],
    side: [],
    steps: [
      { do: 'T-5 min: hydraulics on', de: ['Leg den Schalter *Hydraulics* um.', 'Drei kleine Turbinen im Heck springen an, eine nach der anderen. Sie drücken Öl durch Leitungen, und dieses Öl bewegt später die schweren Ventile und schwenkt die Düsen. Wie beim Bagger: Ohne Öldruck hängt die Schaufel nur herum.'], c: ['apu'], done: (s, u) => u.apu || all(s, e => e.running), ask: 'Switch on the hydraulics. Without oil pressure no engine valve will move.' },
      { do: 'Wait for full pressure', de: ['Nichts drücken, nur zuhören.', 'Sie knattern, weil ihr Treibstoff in einzelnen Stößen kommt: ein Schuss, kurz warten, noch ein Schuss. Wie jemand, der eine Schaukel immer nur dann anschubst, wenn sie langsamer wird.'], ready: () => false, done: s => s.apu.ready || all(s, e => e.running), now: s => pc(s.apu.n), bar: s => s.apu.n / 100, busy: s => `Three turbines spooling up, ${pc(s.apu.n)}.` },
      { do: 'T-3 min: tank vents shut', de: ['Schalte *Tank vents* ein.', 'Der Sauerstoff im Tank ist minus 183 Grad kalt und kocht trotzdem ständig vor sich hin. Bis jetzt durfte der Dampf oben raus, das ist das leise Hauchen. Nun geht die Klappe zu, und Helium drückt von oben auf den Treibstoff, wie dein Daumen auf ein Trinkpäckchen.'], c: ['vents'], done: (s, u) => !!u.vents, ask: 'Shut the tank vents. The breathing from the top stops, helium presses on the fuel.' },
      { do: 'T-16 s: water', de: ['Schalte *Water* ein.', 'Gleich wird es so laut, dass der Schall vom Beton zurückprallen und das Shuttle beschädigen könnte. Darum stürzt vorher ein ganzer Wasserturm auf die Rampe. Die Tropfen schlucken den Krach, so wie frischer Schnee eine Straße still macht.'], c: ['water'], done: (s, u) => !!u.water, ask: 'Open the water. It is there to swallow noise, not to cool.' },
      { do: 'T-10 s: igniters', de: ['Warte, bis die Flut voll da ist, dann *Igniters* einschalten.', 'Das sind riesige Wunderkerzen unter den Düsen. Sie zünden nicht die Triebwerke, sie verbrennen nur Wasserstoff, der zu früh herausweht. Lass sie ruhig mal weg: Dann sammelt er sich und knallt, wie beim Gasherd, wenn man zu spät anzündet.'], c: ['sparks'], ready: s => s.water > 0.96, bar: s => s.water, now: s => pc(s.water * 100), busy: s => `The flood builds up, ${pc(s.water * 100)}.`, done: (s, u) => !!u.sparks || some(s, e => e.lit), ask: 'Light the igniters under the nozzles.' },
      { do: 'T-6.6 s: main engines', de: ['Schalte *1*, *2* und *3* bei Main engines ein.', 'Die Computer warten kurz und öffnen dann die Ventile, immer 0,12 Sekunden versetzt: erst 3, dann 2, dann 1. Alle auf einmal gäbe einen Schlag, der zu hart wäre. Wie drei Leute, die nacheinander ins Boot steigen statt zusammen hineinzuspringen.'], c: FUELS, ready: s => s.sparks > 2.6 || some(s, e => e.fuel || e.lit), bar: s => s.sparks / 2.6, now: s => s.sparks > 0 ? 'T-' + Math.max(7, Math.round(10 - s.sparks)) + ' s' : '', busy: () => 'Sparks are flying. The engines come next.', done: s => all(s, e => e.fuel), ask: 'Main engines on, all three switches.' },
      { do: 'Wait for 100 %', de: ['Nichts drücken, nur zuhören.', 'Das Kreischen sind die Pumpen: von null auf 35.000 Umdrehungen in der Minute, in wenigen Sekunden. Alle zusammen könnten ein Gartenschwimmbecken in einer halben Minute leer saugen. Dabei biegt sich das ganze Shuttle ein Stück zur Seite und schwingt zurück, wie ein Baum im Wind. Es ist noch festgeschraubt.'], ready: () => false, done: s => all(s, e => e.running), now: s => pc(least(s, 'n1')), bar: s => least(s, 'n1') / 100, busy: s => !s.apu.ready ? 'The engine valves need hydraulic power. Switch on the hydraulics.' : some(s, e => e.lit) ? `Thrust ${pc(least(s, 'n1'))}. The stack is still bolted down.` : 'Valves open. The pumps scream up before the flame stands.' },
    ],
    then: [
      { do: 'Throttle down to 67 %', de: ['Zieh den Hebel *Throttle*| rechts unten| ganz nach unten und schieb ihn wieder hoch.', 'Weniger als 67 % geht nicht, sonst wird die Flamme unruhig. Im echten Flug passiert das nach einer halben Minute von allein: Die Luft drückt dann so stark gegen das Shuttle, dass es kurz vom Gas geht. Wie du auf dem Rad vor einer Bodenwelle.'], main: 1, done: s => s.engines[0].n1 < 74 },
      { do: 'T-0: boosters', de: ['Leg den Schalter *Ignite* bei Boosters um.', 'Die beiden weißen Röhren sind mit festem Treibstoff gefüllt, hart wie Radiergummi. Einmal angezündet, hält sie nichts mehr auf, genau wie eine Silvesterrakete. Echt sprengt es im selben Moment die Schrauben weg, und es fliegt. Hier bleibt es festgehalten, damit du zuhören kannst: zwei Minuten lang.'], c: ['starter'], done: s => s.boosters > 0.6 },
      { do: 'Take-off or Fly-by', de: ['Drück *Take-off* oder *Fly-by*| links unten|.', 'Take-off: Du stehst am Strand, 600 Meter weg, viel näher, als je jemand durfte. Der Schlag kommt zwei Sekunden nach dem Licht. Dann steigt es über dich und aufs Meer hinaus. Fly-by: Du stehst genau unter seinem Weg. Erst siehst du es über dir, dann erst hörst du es, wie beim Gewitter.'], act: 1 },
      { do: 'Shut down: a pad abort', de: ['Schalte *1*, *2* und *3* aus. Oder einfach *Shut down* drücken.', 'Bis T-0 darf man das noch. Fünfmal ist es wirklich passiert: Triebwerke an, ein Messwert falsch, Computer schaltet ab, alle atmen durch. Brennen die Booster schon, laufen sie weiter, bis sie leer sind. Wie eine Zahnpastatube ohne Deckel, auf der jemand steht.'], c: ['fuel1', 'fuel2', 'fuel3'], end: 1 },
    ],
    idle: 'Main engines at 67 %, as low as they go. Push the throttle with the mouse or the arrow keys.',
    hear: s => {
      blaze(s); const run = some(s, e => e.running), young = some(s, e => e.fuel && !e.running && e.n2 > 2), in_ = s.view === 'cabin';
      if (s.refused) return 'Refused: the computers fire the boosters only with three healthy main engines.';
      if (s.fly !== null) return 'You see it above you before you hear it: at 400 m the sound needs more than a second. Then the crackle tears open.';
      if (s.motion === 'air') return 'The crackle is made of shock waves from the boosters. It comes from high above now, and seconds late.';
      if (lift(s)) return 'The blow you just heard is the boosters. The light was here two seconds earlier.';
      if (some(s, e => e.hot > 0.25)) return 'That bang was loose hydrogen under the nozzles. The igniters are there to burn it off in time.';
      if (s.boosters > 0.1) return in_ ? 'Everything shakes. The roar comes through the seat more than through the air.' : `Ragged tearing: solid fuel burns unevenly, and the pressure waves pile up into shocks. Nothing can stop it, ${Math.round(s.left)} s left.`;
      if (young && s.apu.ready) return 'The scream is a pump the size of a car engine with the power of about twenty railway engines. Then the pops of a flame that is not steady yet.';
      if (!run && !s.apu.on && some(s, e => e.fuel)) return 'Nothing happens: without hydraulic power the engine valves stay shut.';
      if (run && !s.apu.on) return 'No hydraulic power: the valves are stuck where they are. You can shut down, but not throttle.';
      if (run && Math.abs(s.bend - 1) > 0.25) return 'A dense, bright roar. The stack sways: the engines push off centre and it is still bolted down.';
      if (run) return in_ ? 'A deep hum from below and behind. The cabin lies on its back, 35 metres above the flames.' : 'Three main engines alone: a smooth, bright roar without crackle. Hydrogen burns so clean that the flame is almost invisible.';
      if (some(s, e => e.n2 > 8)) return 'The pumps run down, helium blows the pipes clean.';
      if (s.sparks > 0) return 'The fizzing: sparklers under the nozzles, throwing their sparks about five metres far.';
      if (s.water > 0.05) return 'More than a million litres rush down from a tower beside the pad, in less than a minute.';
      if (s.apu.on) return 'Three turbines, each fed in short shots of fuel. That is why they chatter.';
      return s.vents > 0.5 ? 'Tanks shut and under pressure. It is quiet now.' : 'The breathing at the top is oxygen, colder than minus 180 degrees, boiling off.';
    },
    dials: [['Thrust', 'n1', 120, ' %', 104.5], ['Pumps', 'n2', 120, ' %'], ['Gas', 'egt', 900, ' °C']], // gas: what drives the pumps, far cooler than the 3,300 °C in the chamber
    body: edge, wing: { pivot: [0, 0], pts: booster, from: 0, to: 0 },
    pods: BELLS.map(([x, y]) => ({ x, y, w: 2.3, l: 3.2 })), box: [60, -25, 27], tail: null,
    pass: [240, 400, 150, 900], // fly-by: km/h, metres, slowest, fastest
    fly: 'It climbs over you at 240 km/h, 400 m up. The real climb is steeper.', speed: 1,
    away: { runway: [600, 80], reach: 470, size: 0.9, turn: 0.22 },
  };

  // --- RS-25, lying on its side: in the middle the injector, the small chamber and the big bell, above and below it the two pumps, each with its own
  // little burner. The hot gas of the burners turns the pumps and then flows on into the chamber.
  Models.shuttle = () => {
    const { R0, R1 } = ModelKit, { TAU, mix, M4, Mesh } = Geo, { parts, add, shell, drum, fire } = ModelKit.kit(), at = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)];
    const thin = (p, t) => p.map(([x, r]) => [x, Math.max(0.01, r - t)]);
    // a few points become a smooth pipe
    const bow = p => { const o = []; for (let k = 0; k < p.length - 1; k++) { const a = p[Math.max(0, k - 1)], b = p[k], c = p[k + 1], d = p[Math.min(p.length - 1, k + 2)]; for (let i = 0; i < 6; i++) { const t = i / 6; o.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } } o.push(p[p.length - 1]); return o; };
    // bell nozzle: throat 0.26 m, mouth 2.30 m
    const X0 = -0.62, X1 = 3.55, RT = 0.20, RE = 1.62, bell = []; for (let k = 0; k <= 26; k++) { const t = k / 26; bell.push([mix(X0, X1, t), RT + (RE - RT) * (1.78 * t - 0.78 * t * t) * (1 - 0.35 * Math.exp(-t * 14))]); }
    const out = bell.map(([x, r], k) => [x, r + 0.055]); shell(out, bell, { fill: 0.15, warm: v => 0.05 * v.heat }, 0.3);
    const tubes = new Mesh(); for (let k = 0; k < 84; k++) { const a = R0 + (R1 - R0) * (k + 0.5) / 84; tubes.tube(bell.filter((p, i) => i % 2 === 0).map(([x, r]) => at(x, r - 0.012, a)), 0.012, k % 2 * 0.4, 4, 0.034); } add(tubes, { fill: 0.17, weight: 0.42 }); // hydrogen runs through these and keeps the wall from melting
    const bands = new Mesh(); for (const t of [0.24, 0.36, 0.48, 0.60, 0.72, 0.84]) { const p = out[Math.round(t * 26)]; bands.lathe([[p[0] - 0.05, p[1] - 0.02], [p[0] - 0.05, p[1] + 0.075], [p[0] + 0.05, p[1] + 0.095], [p[0] + 0.05, p[1]]], R0, R1, 90, 0.6); } add(bands, { fill: 0.21, weight: 0.8 });
    for (const [x, r, w] of [[X1 - 0.05, RE + 0.10, 0.10], [X0 + 0.42, 0.62, 0.10]]) { const p = []; for (let k = 0; k <= 80; k++) p.push(at(x, r, R0 + (R1 - R0) * k / 80)); add(new Mesh().tube(p, w, 0.7, 12), { fill: 0.2, weight: 0.9 }); } // rings that feed and collect it
    const feed = new Mesh(); for (const a of [3.3, 5.0]) feed.tube(bow([at(X0 + 0.42, 0.66, a), at(X0 + 1.2, 1.10, a), at(X0 + 2.4, 1.62, a), at(X1 - 0.4, 1.84, a), at(X1 - 0.05, 1.74, a)]), 0.07, 0.4, 10); add(feed, { fill: 0.2, weight: 0.8 });

    // chamber with the injector plate in front: hundreds of little nozzles
    const wall = [[-1.72, 0.40], [-1.60, 0.42], [-1.16, 0.40], [-0.90, 0.31], [X0, RT + 0.07]]; shell(wall, thin(wall, 0.055), { fill: 0.17, warm: v => 0.12 * v.heat }, 0.5);
    add(new Mesh().lathe([[-1.72, 0], [-1.72, 0.36], [-1.66, 0.36], [-1.66, 0]], 0, TAU, 48, 0.6), { fill: 0.24 }); const studs = new Mesh(); for (const [n, r] of [[1, 0], [6, 0.10], [12, 0.20], [18, 0.30]]) for (let k = 0; k < n; k++) { const from = studs.n; studs.lathe([[-1.67, 0.024], [-1.60, 0.024], [-1.60, 0]], 0, TAU, 7, 0.2 + k % 3 * 0.3).place(M4.move(0, r * Math.cos(k / n * TAU), r * Math.sin(k / n * TAU)), from); } add(studs, { fill: 0.3, weight: 0.5, warm: v => 0.15 * v.heat });
    add(new Mesh().lathe([[-1.52, 0], [-1.50, 0.20], [-1.32, 0.27], [-1.10, 0.25], [-0.86, 0.17], [X0, 0.11], [-0.30, 0.12], [0.1, 0.06], [0.3, 0]], 0, TAU, 44, 0.8), { heat: 2.6, fill: 0.1, weight: 0.5, show: v => v.heat > 0.03 });
    // ball between the pumps: collects the gas that has turned them, oxygen comes in from the front
    const ball = [[-2.60, 0.16], [-2.52, 0.36], [-2.36, 0.52], [-2.14, 0.58], [-1.92, 0.54], [-1.76, 0.44]]; shell(ball, thin(ball, 0.05), { fill: 0.18, warm: v => 0.05 * v.heat }, 0.2);
    add(new Mesh().tube([[-3.75, 0, 0], [-3.1, 0, 0], [-2.5, 0, 0], [-1.74, 0, 0]], 0.11, 0.7, 18), { fill: 0.23, weight: 0.9 });

    // one pump: burner in front, two turbine wheels behind it, then the pump wheels on the same shaft
    const pump = (Y, S, n, tones) => {
      const M = M4.move(0, Y, 0), put = m => m.place(M), spin = v => M4.mul(M, M4.rotX(v.a2 * tones)), R = r => r * S;
      const hull = [[-3.62, R(0.10)], [-3.56, R(0.34)], [-3.36, R(0.46)], [-3.04, R(0.47)], [-2.92, R(0.52)], [-2.40, R(0.52)], [-2.28, R(0.46)], [-2.16, R(0.62)], [-0.98, R(0.62)], [-0.88, R(0.50)], [-0.80, R(0.30)]]; put(shell(hull, thin(hull, 0.05), { fill: 0.16, warm: v => 0.03 * v.heat }, 0.35));
      put(add(new Mesh().lathe([[-3.44, 0], [-3.42, R(0.26)], [-3.24, R(0.36)], [-3.02, R(0.33)], [-2.94, R(0.16)], [-2.92, 0]], 0, TAU, 40, 0.8), { heat: 1.7, fill: 0.1, weight: 0.5, show: v => v.heat > 0.03 }));
      const plate = new Mesh(); plate.lathe([[-3.50, 0], [-3.50, R(0.33)], [-3.45, R(0.35)], [-3.45, 0]], 0, TAU, 36, 0.4); put(add(plate, { fill: 0.24 }));
      add(new Mesh().lathe([[-2.86, 0], [-2.84, R(0.12)], [-2.80, R(0.27)], [-2.46, R(0.27)], [-2.44, R(0.11)], [-0.72, R(0.11)], [-0.66, 0]], 0, TAU, 40, 0.3), { fill: 0.2, turn: spin });
      for (const [x, h] of [[-2.72, 0.95], [-2.54, 0.6]]) add(new Mesh().blades({ x, r0: R(0.27), r1: R(0.45), n: 34, c0: 0.10, c1: 0.10, t0: 0.6, t1: 0.9, nu: 3, nv: 3, id: 0.1 }), { heat: h, fill: 0.2, weight: 0.45, turn: spin });
      // pump wheels: each throws the ice-cold liquid outwards
      const wheels = new Mesh(); for (let q = 0; q < n; q++) { const x = mix(-1.98, -1.16, n > 1 ? q / (n - 1) : 0.5); wheels.lathe([[x + 0.12, R(0.13)], [x + 0.10, R(0.22)], [x + 0.02, R(0.44)], [x - 0.04, R(0.50)], [x - 0.08, R(0.50)], [x - 0.08, R(0.13)]], 0, TAU, 48, 0.25 + q * 0.2); wheels.blades({ x: x + 0.05, r0: R(0.16), r1: R(0.49), n: 12, c0: 0.16, c1: 0.09, t0: 0.5, t1: 0.15, camber: 0.2, nu: 3, nv: 4, id: 0.4 }); }
      wheels.blades({ x: -0.86, r0: R(0.11), r1: R(0.27), n: 4, c0: 0.24, c1: 0.30, t0: 0.9, t1: 1.2, nu: 5, nv: 3, id: 0.6 }); add(wheels, { fill: 0.23, weight: 0.65, turn: spin });
      const scroll = []; for (let k = 0; k <= 50; k++) scroll.push(at(-1.57, R(0.66), R0 + (R1 - R0) * k / 50)); put(add(new Mesh().tube(scroll, 0.075, 0.6, 12), { fill: 0.2 }));
      return M;
    };
    const UP = 1.28, DOWN = -1.20; pump(UP, 1.06, 3, 1); pump(DOWN, 0.94, 2, 0.8);
    // hot gas crosses from the turbines into the ball, cold fuel comes up from the tanks
    const ways = new Mesh(); for (const z of [-0.17, 0.17]) { ways.tube([[-2.36, UP - 0.44, z], [-2.32, 0.78, z], [-2.22, 0.48, z]], 0.13, 0.3, 12); ways.tube([[-2.36, DOWN + 0.40, z], [-2.32, -0.74, z], [-2.22, -0.48, z]], 0.13, 0.3, 12); } add(ways, { fill: 0.2, warm: v => 0.16 * v.heat });
    const lines = new Mesh(); lines.tube(bow([[-4.0, UP + 0.80, -0.55], [-3.0, UP + 0.82, -0.55], [-1.6, UP + 0.82, -0.50], [-0.70, UP + 0.66, -0.30], [-0.36, UP + 0.30, -0.08], [-0.52, UP + 0.04, 0], [-0.80, UP, 0]]), 0.15, 0.5, 16);
    lines.tube(bow([[-4.0, DOWN - 0.72, -0.5], [-3.0, DOWN - 0.75, -0.5], [-1.6, DOWN - 0.75, -0.45], [-0.70, DOWN - 0.60, -0.25], [-0.38, DOWN - 0.28, -0.05], [-0.54, DOWN - 0.03, 0], [-0.80, DOWN, 0]]), 0.14, 0.7, 16); add(lines, { fill: 0.19, weight: 0.9 });
    add(new Mesh().tube(bow([[-1.57, UP - 0.62, -0.35], [-1.30, 0.62, -0.42], [-0.75, 0.62, -0.30], [X0 + 0.42, 0.60, -0.10]]), 0.075, 0.8, 10).tube(bow([[-1.57, DOWN - 0.45, -0.45], [-2.6, DOWN - 0.45, -0.62], [-3.75, -0.95, -0.45], [-4.02, -0.42, -0.15], [-3.94, -0.08, 0], [-3.70, 0, 0]]), 0.085, 0.8, 12), { fill: 0.22, weight: 0.8 });

    // The flame of hydrogen can hardly be seen, only the disc where the first shock stands is bright.
    const DX = X1 + 1.22, lit = v => v.ab > 0.02; add(new Mesh().lathe([[DX - 0.05, 0], [DX - 0.03, 0.28], [DX, 0.42], [DX + 0.03, 0.28], [DX + 0.05, 0]], 0, TAU, 44, 0.1), { fill: 0.05, weight: 0.2, show: lit, warm: v => 2.3 * Math.min(1, v.ab * 20) });
    return {
      parts, spin: [100, 590, 4.0, 6.2], cam: { c: [0.55, 0.02, 0], D: 13.5, yaw: -0.50, pit: 0.22, w: 10.6, h: 5.0 }, plume: { x: X1, r: 1.42, len: 70 },
      air: [ // [x, inner, outer, heat, up]: hydrogen through the upper pump, oxygen through the lower one, both meet in the chamber
        { share: 0.5, p: [[-4.4, 0, 0.10, 0, UP], [-3.40, 0.05, 0.30, 0.2, UP], [-3.1, 0.05, 0.32, 1, UP], [-2.6, 0.28, 0.44, 0.9, UP], [-2.34, 0.05, 0.16, 0.7, 0.85], [-2.1, 0.12, 0.42, 0.6, 0], [-1.65, 0.02, 0.32, 0.9, 0], [-1.1, 0.02, 0.30, 1, 0], [X0, 0.01, 0.17, 1, 0], [0.4, 0.05, 0.78, 0.8, 0], [1.7, 0.1, 1.28, 0.5, 0], [X1, 0.1, 1.55, 0.3, 0], [6.6, 0.2, 1.35, 0.12, 0]] },
        { share: 0.5, p: [[-4.4, 0, 0.10, 0, DOWN], [-3.40, 0.05, 0.27, 0.2, DOWN], [-3.1, 0.05, 0.29, 1, DOWN], [-2.6, 0.25, 0.40, 0.9, DOWN], [-2.34, 0.05, 0.16, 0.7, -0.82], [-2.1, 0.12, 0.42, 0.6, 0], [-1.65, 0.02, 0.32, 0.9, 0], [-1.1, 0.02, 0.30, 1, 0], [X0, 0.01, 0.17, 1, 0], [0.4, 0.05, 0.78, 0.8, 0], [1.7, 0.1, 1.28, 0.5, 0], [X1, 0.1, 1.55, 0.3, 0], [6.6, 0.2, 1.35, 0.12, 0]] }],
    };
  };
})();
