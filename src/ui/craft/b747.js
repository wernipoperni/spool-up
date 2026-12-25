// Boeing 747-400 with General Electric CF6-80C2: switches, start in the real order, cutaway drawing.
(() => {
  'use strict';
  const { all, some, spin, power, fuels, rush, jetHear } = PlaneKit, { kit, R0, R1 } = ModelKit, { TAU, mix, M4, Mesh } = Geo;
  const Y = [21.2, 11.9, -11.9, -21.2], X = [1.0, 9.5, 9.5, 1.0]; // engines 1 to 4, like AT in the sound code
  const thief = s => s.bleed && !all(s, e => e.running) && some(s, e => e.starter); // packs left on during the start
  // After a shutdown the packs are still on. The start works all the same, only slowly, so every waiting line says what is wrong.
  const mind = list => list.map((q, k) => { const w = k ? 'busy' : 'ask', old = q[w]; q[w] = s => s.bleed && !all(s, e => e.running) ? k ? 'Switch Packs off. They take the air the starter needs, so it turns far too slowly.' : 'Switch Packs off first, they take the air the starter needs. Then press Start.' : typeof old === 'function' ? old(s) : old; return q; });

  Planes.b747 = {
    name: 'Boeing 747-400', engine: '4 x General Electric CF6-80C2', fact: 'At take-off each engine swallows about 800 kg of air every second, the weight of a small car.',
    count: 4, sides: ['left outer', 'left inner', 'right inner', 'right outer'], pick: 3, auto: 'Start all four', view: 'front', quit: ['bleed'], warmSet: { apu: 1, bleed: 1, fuel1: 1, fuel2: 1, fuel3: 1, fuel4: 1 },
    views: [['front', 'In front', [35, 0]], ['beside', 'Beside engine 1', [3, -34]], ['behind', 'Behind', [-52, -29]], ['cabin', 'Upper deck', [14, -1.3]], ['cockpit', 'Cockpit', [25.5, 0]]],
    groups: [
      { title: 'Aircraft', items: [{ c: 'apu', kind: 'toggle', label: 'APU', tip: 'Small turbine in the tail. Makes electricity and starting air.' }, { c: 'bleed', kind: 'toggle', label: 'Packs', tip: 'Air conditioning. Off while engines start, it lives on the same compressed air.' }] },
      ...[1, 2, 3, 4].map(k => ({ title: 'Engine ' + k, items: [{ c: 'starter' + k, kind: 'push', label: 'Start', hold: 1 }, { c: 'fuel' + k, kind: 'guard', label: 'Fuel', tip: 'Fuel control switch: up is run, down is cut-off.' }] })),
    ],
    levers: [...[1, 2, 3, 4].map(k => ({ c: 'throttle' + k, label: '' + k, main: 1 })), { c: 'flaps', label: 'Flaps', stops: [0, 0.12, 0.27, 0.42, 0.65, 0.82, 1], down: 1, marks: [[0, 'Up'], [1, '30']] }], marks: [[0, 'Idle'], [1, 'Take-off']],
    side: [{ c: 'reverse', kind: 'toggle', label: 'Reverse', tip: 'Only from idle. Then push the levers for reverse thrust.' }, { c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      ...power('APU', 'Switch on the APU, the small turbine in the tail. It makes the air for the starters.', [
        ['Leg den Schalter *APU* um.', 'Die APU ist eine kleine Turbine ganz hinten im Heck. Sie macht Strom und vor allem Druckluft. Mit der Luft werden gleich die großen Triebwerke angedreht, so wie du einen Kreisel mit einem Strohhalm anpusten kannst.'],
        ['Nichts drücken, nur zuhören.', 'Sie muss erst selbst in Fahrt kommen, wie ein Staubsauger nach dem Einschalten, nur viel langsamer. Von der Nase bis zu ihr sind es 70 Meter. Näher dran bist du hinten:| links| auf *Behind* klicken.']]),
      ...mind(spin([4], 15, 62, 'Engine 4', 'Compressed air turns the core.', [
        ['*Packs* muss noch aus sein. Dann drück *Start* bei Engine 4.', 'Packs ist die Klimaanlage, sie würde dem Anlasser die Luft wegnehmen. Zuerst ist das Triebwerk ganz rechts außen dran, weil an ihm die Pumpe für die Bremsen hängt. Druckluft rauscht hinein und dreht es an, brennen tut noch nichts.'],
        ['Warte auf 15 %, dann *Fuel* bei Engine 4 nach oben.', 'Das ist der Kerosinhahn. Die Prozentzahl (N2) sagt, wie schnell sich der Kern innen dreht. Kommt das Kerosin, bevor genug Luft durchströmt, gibt es hinten eine Stichflamme. Hier geht nichts kaputt, drück ruhig mal absichtlich zu früh.'],
        ['Nichts drücken, es läuft allein hoch.', 'Es brennt. Die heiße Luft dreht die Schaufeln jetzt selbst. Bis etwa 48 % schiebt der Anlasser noch mit, wie eine Hand am Fahrradsattel, dann lässt er los. Idle heißt Leerlauf.']], 41)),
      ...mind(spin([3], 15, 62, 'Engine 3', 'Compressed air turns the core.', [
        ['Drück *Start* bei Engine 3.', 'Das innere auf der rechten Seite, auch wieder allein. Die Luft der kleinen Turbine soll immer nur für eins reichen müssen.'],
        ['Warte auf 15 %, dann *Fuel* bei Engine 3 nach oben.', 'Die Reihenfolge ist immer gleich: Luft, Kerosin, Funke.'],
        ['Nichts drücken, nur hinhören.', 'Das Pfeifen klettert hoch, bis beide fast den gleichen Ton haben. Aber nur fast, darum schwillt es langsam an und ab, wie bei zwei Gitarrensaiten, die nicht ganz gleich gestimmt sind.']], 41)),
      ...mind(spin([2, 1], 15, 62, 'Engines 2 and 1', 'Two at once, now there is air enough.', [
        ['Drück *Start* bei Engine 2 und bei Engine 1.', 'Die linke Seite startet im Doppelpack. Die beiden rechten laufen schon und geben von ihrer Druckluft etwas ab, da reicht es für zwei auf einmal.'],
        ['Warte auf 15 %, dann *Fuel* bei 2 und 1 nach oben.', 'Zwei Hähne, eine Regel: Erst muss genug Luft durchströmen, dann darf Kerosin hinein.'],
        ['Nichts drücken, sie laufen allein hoch.', 'Gleich singen alle vier, jedes einen Hauch anders, wie ein Chor. An diesem langsamen Schweben erkennst du einen Jumbo mit geschlossenen Augen.']], 41)),
      { do: 'Packs on', de: ['Leg den Schalter *Packs* um.', 'Jetzt darf die Klimaanlage an. Sie lebt auch von Druckluft und hätte sie den Anlassern weggenommen, wie wenn du duschst und in der Küche jemand den Hahn aufdreht. In der 777 passt ein Computer darauf auf, im Jumbo müssen die Piloten selbst daran denken.'], c: ['bleed'], done: (s, u) => !!u.bleed && all(s, e => e.running), ask: 'All four run. Now the air conditioning may have its share: packs on.' },
    ],
    then: [
      { do: 'All four levers up', de: ['Schieb die Hebel *1* bis *4*| rechts unten| nach oben. Die Pfeiltaste nach oben geht auch.', 'Das ist das Gas. Bleib mal auf halbem Weg stehen: So heult ein Jumbo beim Landeanflug. Ab etwa 82 % N1 sägt es dann richtig. Die Spitzen der Schaufeln sind jetzt schneller als der Schall, und jede knallt ein kleines bisschen anders.'], main: 1, done: s => s.engines[0].n1 > 95 },
      { do: 'Take-off or Fly-by', de: ['Drück *Take-off* oder *Fly-by*| links unten|.', 'Take-off: Du stehst neben der Startbahn, und fast 400 Tonnen rollen mit Vollgas an dir vorbei. Fly-by: Du stehst am Strand vor der Landebahn, und er kommt ganz tief über deinen Kopf herein.'], act: 1 },
      { do: 'Shut down: levers back, fuel off', de: ['Hebel ganz nach unten, dann alle vier *Fuel* aus. Oder einfach *Shut down* drücken.', 'Ohne Kerosin geht das Feuer sofort aus. Die großen Schaufeln laufen noch lange nach, wie ein Karussell, das keiner mehr anschiebt.'], main: 1, c: fuels(4), end: 1 },
    ],
    idle: 'All four idle, almost in tune. Push the levers with the mouse or the arrow keys.',
    hear: s => thief(s) ? 'The packs take the air the starter needs. It turns far too slowly. Switch the packs off.'
      : some(s, e => e.fuel && !e.lit && e.n2 < 1) ? 'The fuel switch is on, but nothing turns yet. Fuel without air only makes a big flame later.'
      : s.view === 'cabin' && some(s, e => e.n1 > 86) ? 'Up here you sit ahead of the inlets. The saw of the fans comes through the wall, the jets stay behind you.'
      : s.fly !== null ? 'Four fans howl at part power, the pitch drops as they pass. Gear and flaps add a deep rush of air.'
      : all(s, e => e.running && e.n1 < 30) ? 'Four fans whistle almost the same note. The slow swelling is the beat between them.'
      : jetHear(s, { buzz: 83, apu: 'The APU in the tail, a small jet engine. It makes electricity and the compressed air for the start.', starter: 'Compressed air drives a small turbine on the gearbox, and that one turns the heavy core.', tip: n => rush(n / 100 * 3280 / 60 * Math.PI * 2.36, n / 110) }),
    dials: [['N1', 'n1', 125, ' %', 117.5], ['N2', 'n2', 123, ' %'], ['EGT', 'egt', 1030, ' °C']],
    body: [[32, 0], [31.6, 0.8], [30.4, 1.6], [28.4, 2.4], [25.4, 3.0], [22, 3.25], [15, 3.3], [12.6, 3.5], [-11.6, 31.4], [-13.4, 32.3], [-16.6, 32.6], [-16.0, 31.3], [-5.2, 12.4], [-2.6, 3.3], [-19, 3.2], [-26, 2.6], [-28.6, 2.2], [-36.6, 10.6], [-38.6, 11.1], [-39.3, 10.9], [-36.0, 1.2], [-37.8, 0.5], [-38, 0]],
    pods: Y.map((y, k) => ({ x: X[k], y: -y, w: 2.9, l: 6.9 })), box: [40, -61, 37.5], tail: [-37.5, 0],
    pass: [270, 34, 250, 650], // fly-by: km/h, metres, slowest, fastest
    fly: 'Landing over the beach: 34 m above your head at 270 km/h, gear and flaps out.', speed: 0.36,
    away: { runway: [500, 78], reach: 820, size: 0.86, turn: 0.10 },
  };

  // --- General Electric CF6-80C2 ---
  // Short fan cowl, and behind it the long core cowl that carries the hot jet far to the rear. 38 slim fan blades, braced
  // against each other by a ring half way up, 4 + 14 compressor stages, 2 + 5 turbine stages.
  Models.b747 = () => {
    const { parts, add, shell, row, drum, pipes, fire, low, high } = kit();
    const cowlO = [[-3.0, 1.37], [-2.98, 1.46], [-2.88, 1.54], [-2.65, 1.61], [-2.2, 1.68], [-1.4, 1.72], [-0.42, 1.68], [0.2, 1.59], [0.7, 1.47], [1.05, 1.36]], cowlI = [[-3.0, 1.37], [-2.98, 1.31], [-2.88, 1.27], [-2.65, 1.25], [-2.2, 1.30], [-1.4, 1.36], [-0.42, 1.35], [0.2, 1.31], [0.7, 1.29], [1.05, 1.33]];
    shell(cowlO.slice(0, 4), cowlI.slice(0, 4), { fill: 0.25 }, 0.10);
    shell(cowlO.slice(3, 7), cowlI.slice(3, 7), { fill: 0.17 }, 0.30);
    shell(cowlO.slice(6), cowlI.slice(6), { fill: 0.17, turn: v => M4.move(v.rev * 0.42, 0, 0) }, 0.34); // slides back for reverse thrust
    const cascade = new Mesh(); for (let k = 0; k < 6; k++) cascade.lathe([[-0.38 + k * 0.07, 1.40], [-0.35 + k * 0.07, 1.64]], R0, R1, 72, 0.1 + k * 0.13); add(cascade, { weight: 0.7, fill: 0.10, show: v => v.rev > 0.02 });
    // pointed spinner with the white comma
    drum([[-2.62, 0], [-2.58, 0.05], [-2.08, 0.40]], low, { fill: 0.2 }, 0.2); drum([[-2.08, 0.40], [-1.72, 0.47], [-1.72, 0.2]], low, {}, 0.4);
    const sw = new Mesh(); for (let k = 0; k <= 30; k++) { const t = 0.10 + 0.72 * k / 30, a = 1.0 + t * 4.6, r = 0.05 + 0.35 * t + 0.008, x = -2.58 + 0.5 * t, w = 0.55 * Math.sin(Math.PI * Math.min(1, 0.15 + k / 34)), N = [-0.57, 0.82 * Math.cos(a), 0.82 * Math.sin(a)]; for (const q of [0, w]) sw.vert([x, r * Math.cos(a + q), r * Math.sin(a + q)], N, 0.9); if (k) { const b = sw.n - 4; sw.i.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } add(sw, { turn: low, fill: 0.85 });
    add(new Mesh().blades({ x: -1.93, r0: 0.41, r1: 1.33, n: 38, c0: 0.30, c1: 0.38, t0: 0.30, t1: 1.10, camber: 0.10, nu: 6, nv: 10, id: 0.1 }), { turn: low, fill: 0.24, blur: 1, weight: 0.9 });
    add(new Mesh().lathe([[-2.13, 0.945], [-2.13, 0.985], [-1.90, 0.985], [-1.90, 0.945]], 0, TAU, 114, 0.7), { turn: low, fill: 0.34, weight: 0.8 });
    add(new Mesh().blades({ x: -1.10, r0: 0.93, r1: 1.355, n: 40, c0: 0.24, c1: 0.24, t0: -0.25, t1: -0.18, a0: R0, a1: R1, nv: 3, id: 0.2 }), { weight: 0.6, fill: 0.15 });
    // the core: case, then the long cowl around it
    const caseO = [[-1.62, 0.84], [-1.35, 0.90], [-1.0, 0.88], [-0.72, 0.74], [0.0, 0.70], [0.72, 0.62], [0.98, 0.68], [1.34, 0.70], [1.72, 0.72], [2.55, 0.83], [2.75, 0.80]];
    shell(caseO, caseO.map(([x, r], k) => [x, r - (k ? 0.045 : 0.01)]), { fill: 0.15 }, 0.50);
    const long = [[-1.2, 0.93], [-0.7, 0.985], [0.2, 1.01], [1.0, 1.0], [1.8, 0.97], [2.5, 0.90], [3.05, 0.76], [3.5, 0.62]];
    shell(long, long.map(([x, r]) => [x, r - 0.03]), { fill: 0.20, weight: 1.1 }, 0.72);
    shell([[2.75, 0.80], [3.1, 0.70], [3.5, 0.60]], [[2.75, 0.78], [3.1, 0.68], [3.5, 0.585]], { heat: 0.10, fill: 0.14 }, 0.15); // hot nozzle inside it
    pipes([[-0.45, 0.80, 2.4], [-0.05, 0.78, 3.4], [0.35, 0.75, 2.8], [0.80, 0.76, 3.7], [1.10, 0.78, 2.2], [1.52, 0.78, 3.3]]);
    drum([[-1.66, 0.3], [-1.66, 0.58], [-1.0, 0.61], [-1.0, 0.3]], low, {});
    [-1.58, -1.41, -1.24, -1.07].forEach((x, k) => row(x, 0.58 + k * 0.01, [0.81, 0.83, 0.83, 0.82][k], 42, 0.115, low));
    drum([[-0.78, 0.2], [-0.78, 0.44], [0.70, 0.535], [0.70, 0.2]], high, {}, 0.35);
    for (let k = 0; k < 14; k++) { const t = k / 13; row(mix(-0.73, 0.65, t), mix(0.45, 0.535, t), mix(0.69, 0.585, Math.pow(t, 0.8)), 34 + k * 3, 0.068, high); }
    drum([[-1.75, 0.10], [2.6, 0.10]], low, { fill: 0.24 }, 0.6);
    const chO = [[0.76, 0.52], [0.80, 0.61], [0.95, 0.635], [1.15, 0.61], [1.26, 0.56]], chI = [[0.76, 0.52], [0.80, 0.42], [0.95, 0.40], [1.15, 0.43], [1.26, 0.48]];
    add(new Mesh().lathe(chO, R0 - 0.2, R1 + 0.2, 80, 0.2, 0.8).lathe(chI, R0 - 0.2, R1 + 0.2, 80, 0.25, 0.8), { heat: 1, fill: 0.2 });
    fire(1.0, 0.515, 0.20, 0.08);
    drum([[1.30, 0.2], [1.30, 0.47], [1.62, 0.47], [1.62, 0.2]], high, { heat: 0.35, fill: 0.14 }, 0.45);
    row(1.37, 0.47, 0.645, 42, 0.12, high, { heat: 1.1 }); row(1.55, 0.47, 0.665, 42, 0.12, high, { heat: 0.8 });
    drum([[1.74, 0.2], [1.74, 0.47], [2.62, 0.47], [2.62, 0.2]], low, { heat: 0.1 }, 0.5);
    [1.80, 1.98, 2.16, 2.34, 2.52].forEach((x, k) => row(x, 0.475, [0.67, 0.70, 0.73, 0.76, 0.78][k], 48, 0.12, low, { heat: 0.55 - k * 0.09 }));
    add(new Mesh().blades({ x: 2.86, r0: 0.43, r1: 0.755, n: 11, c0: 0.2, c1: 0.2, t0: 0, t1: 0, camber: 0, nu: 2, nv: 2, a0: R0, a1: R1, id: 0.3 }), { heat: 0.2, weight: 0.6, fill: 0.14 });
    add(new Mesh().lathe([[2.70, 0.46], [3.0, 0.44], [3.35, 0.35], [3.75, 0.18], [4.0, 0.05], [4.02, 0]], 0, TAU, 48, 0.55), { heat: 0.12, fill: 0.17 });
    return {
      parts, spin: [343, 1029, 7.0, 4.4], cam: { c: [-0.12, -0.08, 0], D: 12.2, yaw: -0.60, pit: 0.26, w: 7.5, h: 4.9 },
      air: [
        { share: 0.60, p: [[-4.4, 1.15, 1.7, 0], [-2.7, 0.85, 1.22, 0], [-1.4, 0.97, 1.32, 0], [0.4, 1.04, 1.28, 0], [1.05, 1.02, 1.30, 0], [2.5, 0.94, 1.22, 0], [5.2, 0.80, 1.12, 0]] },
        { share: 0.40, p: [[-4.4, 0.65, 1.1, 0], [-2.7, 0.42, 0.82, 0], [-1.6, 0.60, 0.80, 0], [-0.75, 0.46, 0.68, 0], [0.68, 0.54, 0.575, 0.1], [0.98, 0.45, 0.57, 1], [1.4, 0.48, 0.64, 0.95], [2.6, 0.48, 0.76, 0.55], [3.5, 0.32, 0.57, 0.4], [5.2, 0.12, 0.56, 0.2]] }],
    };
  };
})();
