// Antonov An-225 Mriya: what the page knows about it, and the Progress D-18T with its three shafts as a cutaway.
// Outline and engine places measured from photos, so good to about a metre. No start order of the real crews was found: from the inside out is our choice.
(() => {
  'use strict';
  const { pc, some, spin, power, END, fuels, rush, jetHear } = PlaneKit, AT = 20, HELP = 43, FREE = 50, IDLE = 70; // N3 for fuel, below which it still needs the starter, at which the starter lets go, at idle
  const three = list => list.map(q => q.busy ? Object.assign(q, { busy: (old => s => old(s).replace('N2', 'N3'))(q.busy) }) : q); // here the starter turns the third shaft

  // One engine as a single line: starter, fuel, and on to the next as soon as the starter has let go.
  const one = (k, what, why, last) => {
    const e = s => s.engines[k - 1], who = `Engine ${k}`, want = s => { const x = e(s); return x.lit || x.n2 > FREE * 1.05 ? x.lit && !x.starter && x.n2 < HELP ? ['starter' + k] : [] : !x.starter ? ['starter' + k] : x.n2 >= AT && !x.fuel ? ['fuel' + k] : []; };
    return {
      do: `${who}: Start, then fuel`, de: [what, why], c: ['starter' + k, 'fuel' + k], want, ready: s => want(s).length > 0, done: s => e(s).running || (!last && e(s).lit && !e(s).starter && e(s).n2 >= FREE * 0.98),
      now: s => pc(e(s).n2), bar: s => e(s).n2 / (!e(s).lit ? AT : last ? IDLE : FREE), ask: s => want(s)[0] === 'fuel' + k ? `${who}: fuel on.` : e(s).lit ? `${who}: the starter let go too early. Turn it on again.` : `${who}: turn on the starter.`,
      busy: s => { const x = e(s); return x.lit && !x.starter ? `${who}: the starter has let go, it runs up by itself. N3 ${pc(x.n2)} of ${IDLE} %.` : x.lit && last ? `${who}: burning. The starter still helps, N3 ${pc(x.n2)} of ${FREE} %.` : x.lit ? `${who}: burning. The starter still helps, N3 ${pc(x.n2)} of ${FREE} %. Then the air is free for the next one.` : x.fuel ? `${who}: fuel is in, waiting for the flame.` : x.starter ? `${who}: the starter turns the core. Fuel goes in at ${AT} % N3, now ${pc(x.n2)}.` : `${who}: still too fast for the starter, N3 ${pc(x.n2)}.`; },
    };
  };
  const press = (k, where) => `Drück *Start* bei Engine ${k}${where}. Bei ${AT} % dann *Fuel* nach oben.`;

  Planes.an225 = {
    name: 'Antonov An-225 Mriya', engine: '6 x Progress D-18T', fact: 'The largest aircraft ever flown: 88 m across, up to 640 tonnes, on 32 wheels. Only one was ever finished. It was destroyed in February 2022.',
    count: 6, sides: ['far left', 'left', 'inner left', 'inner right', 'right', 'far right'], pick: 2, auto: 'Start all six', view: 'front', warmSet: { apu: 1, fuel1: 1, fuel2: 1, fuel3: 1, fuel4: 1, fuel5: 1, fuel6: 1 },
    noPower: 'The starters have no air yet. The two APUs have to run first.',
    views: [['front', 'In front', [43, 0]], ['beside', 'Beside engine 1', [5, -40]], ['behind', 'Behind', [-58, -30]], ['hold', 'Cargo hold', [-4, 0]], ['cockpit', 'Cockpit', [30, 0]]],
    groups: [{ title: 'Aircraft', items: [{ c: 'apu', kind: 'toggle', label: 'APUs', tip: 'Two small turbines in the fairings beside the wheels. They make the air for the starters.' }] },
      ...[1, 2, 3, 4, 5, 6].map(k => ({ title: 'Engine ' + k, items: [{ c: 'starter' + k, kind: 'push', label: 'Start', hold: 1 }, { c: 'fuel' + k, kind: 'guard', label: 'Fuel' }] }))],
    levers: [1, 2, 3, 4, 5, 6].map(k => ({ c: 'throttle' + k, label: '' + k, main: 1 })), marks: [[0, 'Idle'], [1, 'Take-off']],
    side: [{ c: 'reverse', kind: 'toggle', label: 'Reverse', tip: 'Only from idle. Then push the levers for reverse thrust.' }, { c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      ...power('APUs', 'Switch on the two APUs, the small turbines beside the wheels. They make the air that starts the big ones.', [
        ['Leg den Schalter *APUs* um.', 'Das sind zwei kleine Hilfstriebwerke in den dicken Beulen neben den Rädern. Die sechs großen kommen nicht allein in Gang. Sie brauchen jemanden, der sie mit Druckluft anpustet, wie ein Segelboot bei Flaute.'],
        ['Nichts drücken, nur zuhören.', 'Der dumpfe Schlag ist die Zündung der Kleinen. Danach steigt ihr Pfeifen, bis sie genug Luft liefern, wie ein Föhn, der erst auf Touren kommen muss.']]),
      ...three(spin([3], AT, IDLE, 'Engine 3', 'Compressed air spins up the core.', [
        ['Drück *Start* bei Engine 3, innen links.', 'Die Druckluft dreht jetzt das Innerste des Triebwerks an. Es brennt noch nichts. In welcher Reihenfolge die echte Crew startete, ließ sich nicht sicher herausfinden. Wir gehen von innen nach außen.'],
        [`Warte auf ${AT} %, dann *Fuel* bei Engine 3 nach oben.`, 'Fuel ist das Kerosin, die Prozentzahl (N3) die Drehzahl ganz innen. Es ist wie beim Lagerfeuer: Mit genug Luft brennt es sauber, ohne Luft gibt es Qualm und Stichflammen. Drück ruhig mal absichtlich zu früh.'],
        ['Nichts drücken, hör auf das Flattern und dann auf das Heulen.', 'Zuerst verschluckt sich das Triebwerk ein bisschen an der Luft, das ist das tiefe Flattern. Dann läuft es rund und fängt an zu singen, immer höher. Idle heißt Leerlauf: Es läuft, schiebt aber noch kaum.']], HELP)),
      one(4, press(4, ', innen rechts'), 'Das Gleiche noch mal rechts. In jedem dieser Triebwerke stecken drei Wellen ineinander, wie die Rohre eines Fernrohrs zum Ausziehen. Jede dreht in ihrem eigenen Tempo und macht ihren eigenen Ton. Darum hörst du nicht einen Ton, sondern gleich mehrere.'),
      one(2, press(2, ''), 'Du musst nicht warten, bis das vorige ganz oben ist. Sobald sein Anlasser loslässt, ist die Druckluft frei für das nächste. Wie mit einer Luftpumpe für zwei Fahrräder: Ist der eine Reifen voll, kommt der andere dran.'),
      one(5, press(5, ''), 'Hör auf das Wabern zwischen den Tönen. Kein Triebwerk läuft haargenau so schnell wie das andere. Wie bei zwei Autos, die nebeneinander blinken: mal im Takt, mal gegeneinander.'),
      one(1, press(1, ', ganz links außen'), 'Bis Engine 6 auf der anderen Seite sind es über 50 Meter. So lang sind gut vier Reisebusse hintereinander.'),
      one(6, press(6, ', ganz rechts außen'), 'Das letzte. Zusammen schieben die sechs gleich mit rund 140 Tonnen. Damit könnte man zwei Kampfpanzer senkrecht in die Luft heben.', true),
    ],
    then: [{ do: 'All levers up', de: ['Schieb die sechs Hebel| rechts unten| nach oben. Die Pfeiltaste nach oben geht auch.', 'Ein Gaspedal für jedes Triebwerk, sie gehen alle zusammen. Erst klettert das Heulen, ab etwa 75 % N1 kommt ein raues Sägen dazu. Dann sind die Spitzen der Schaufeln schneller als der Schall, und jede knallt wie eine kleine Peitsche.'], main: 1, done: s => s.engines[2].n1 > 90 },
      { do: 'Take-off or Fly-by', de: ['Drück *Take-off* oder *Fly-by*| links unten|.', 'Take-off: Du stehst neben der Startbahn. Achte auf das tiefe Rumpeln, da rollen 32 Räder über die Fugen im Beton, wie ein langer Güterzug. Fly-by: Sie fliegt über deinen Kopf, einmal quer durch deine Lautsprecher.'], act: 1 }, { do: 'Shut down: levers back, fuel off', de: END, main: 1, c: fuels(6), end: 1 }],
    idle: 'All six idle. Push the levers with the mouse or the arrow keys.',
    hear: s => {
      const top = Math.max(...s.engines.map(e => e.n1)), lit = some(s, e => e.lit);
      if (s.view === 'hold' && s.fly === null && s.motion === 'stand' && top > 45) return 'Bare metal lets the low end through, and the hold, 43 m long and empty, booms along with it.';
      if (some(s, e => e.fuel && !e.lit && e.n2 < 1)) return 'The fuel switch is on, but nothing turns yet. Fuel without air only makes a big flame later.';
      if (!some(s, e => e.hot > 0.3 || e.reverser > 0.5)) {
        if (some(s, e => e.lit && e.n2 > 24 && e.n2 < 58)) return 'The deep flutter is a compressor that chokes and breathes in turns. The chord climbing out of it is the siren of this engine.';
        if (lit && top < 45) return 'The siren: one compressor sings, the big fan in front of it chops the song into more tones. No two engines agree on the pitch.';
        if (lit && top < 75) return 'The siren climbs with the shafts, the wind of six fans rushes in underneath.';
      }
      return jetHear(s, { buzz: 75, apu: 'Two small jet engines beside the wheels. They make the compressed air for the start.', starter: 'A small wheel driven by compressed air turns the innermost of three shafts. The rest follows in the wind.', tip: n => rush(n / 100 * 3450 / 60 * Math.PI * 2.33, n / 100) });
    },
    dials: [['N1', 'n1', 110, ' %', 104], ['N2', 'nm', 110, ' %'], ['N3', 'n2', 110, ' %'], ['EGT', 'egt', 1000, ' °C']],
    body: [[36.5, 0], [36.2, 0.9], [35.2, 2], [33, 3], [29.5, 3.7], [26, 3.8], [11, 3.8], [6, 5], [2, 10], [-18.6, 43.6], [-20.4, 44.2], [-22.6, 44.1], [-14.2, 17], [-12.8, 3.8], [-24, 3.8], [-32, 3.1], [-35, 2.7], [-40, 15.5], [-37.8, 15.9], [-37.8, 16.6], [-47.4, 16.9], [-47.4, 16.2], [-45.2, 15.6], [-42.6, 1.9], [-44.6, 0.8], [-45, 0]],
    pods: [[-3.5, -28.4], [1, -20.4], [5.5, -12.4], [5.5, 12.4], [1, 20.4], [-3.5, 28.4]].map(([x, y]) => ({ x, y, w: 3, l: 7.4 })), box: [48, -64, 47], tail: null,
    pass: [300, 90, 250, 600], // fly-by: km/h, metres, slowest, fastest
    fly: 'The largest aircraft ever flown passes 90 m above your head at 300 km/h.', speed: 0.93,
    away: { runway: [480, 75], reach: 900, size: 0.71, turn: 0.12 },
  };

  // --- Progress D-18T ---
  const { kit, R0, R1 } = ModelKit, { TAU, mix, M4, Mesh } = Geo;
  Models.an225 = () => {
    const { parts, add, shell, row, drum, pipes, fire, low, high } = kit(), mid = v => M4.rotX(0.35 * v.a1 - 0.60 * v.a2); // the middle shaft turns faster than the fan and slower than the core
    const cowlO = [[-2.78, 1.30], [-2.76, 1.39], [-2.64, 1.47], [-2.36, 1.56], [-1.9, 1.63], [-1.2, 1.67], [-0.4, 1.66], [0.2, 1.59], [0.8, 1.46], [1.12, 1.36]], cowlI = [[-2.78, 1.30], [-2.76, 1.23], [-2.64, 1.195], [-2.36, 1.18], [-1.9, 1.20], [-1.2, 1.245], [-0.4, 1.25], [0.2, 1.24], [0.8, 1.27], [1.12, 1.33]];
    shell(cowlO.slice(0, 4), cowlI.slice(0, 4), { fill: 0.25 }, 0.10); shell(cowlO.slice(3, 7), cowlI.slice(3, 7), { fill: 0.17 }, 0.30);
    shell(cowlO.slice(6), cowlI.slice(6), { fill: 0.17, turn: v => M4.move(v.rev * 0.42, 0, 0) }, 0.34); // slides back for reverse thrust and bares the grids
    const grid = new Mesh(); for (let k = 0; k < 6; k++) grid.lathe([[-0.36 + k * 0.07, 1.31], [-0.33 + k * 0.07, 1.58]], R0, R1, 72, 0.1 + k * 0.13); add(grid, { weight: 0.7, fill: 0.10, show: v => v.rev > 0.02 });
    // pointed cone and 33 slim blades
    const nose = []; for (let k = 0; k <= 10; k++) { const t = k / 10; nose.push([-2.42 + 0.76 * t, 0.40 * Math.pow(t, 0.86)]); } drum(nose, low, { fill: 0.22 }, 0.2); drum([[-1.66, 0.40], [-1.12, 0.47], [-1.12, 0.2]], low, { fill: 0.16 }, 0.4);
    const paint = new Mesh(); for (let k = 0; k <= 24; k++) { const t = 0.30 + 0.55 * k / 24, a = 2.6 * t, x = -2.42 + 0.76 * t, r = 0.40 * Math.pow(t, 0.86) + 0.005, w = 0.10 + 0.16 * t; for (const b of [a, a + w]) paint.vert([x, r * Math.cos(b), r * Math.sin(b)], [-0.45, 0.9 * Math.cos(b), 0.9 * Math.sin(b)], 0.9); if (k) { const q = paint.n - 4; paint.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    add(paint, { turn: low, fill: 0.85, weight: 0.5 }); // a painted stroke shows how it turns
    add(new Mesh().blades({ x: -1.38, r0: 0.42, r1: 1.215, n: 33, c0: 0.34, c1: 0.42, t0: 0.32, t1: 1.10, camber: 0.09, sweep: 0.05, nu: 6, nv: 10, id: 0.1 }), { turn: low, fill: 0.24, weight: 0.8, blur: 1 });
    add(new Mesh().blades({ x: -0.72, r0: 0.80, r1: 1.24, n: 44, c0: 0.24, c1: 0.24, t0: -0.28, t1: -0.18, a0: R0, a1: R1, nv: 3, id: 0.2 }), { weight: 0.55, fill: 0.14 });
    const caseO = [[-0.98, 0.70], [-0.78, 0.79], [-0.3, 0.80], [0.2, 0.72], [0.5, 0.64], [0.66, 0.63], [1.34, 0.58], [1.5, 0.66], [1.95, 0.69], [2.3, 0.74], [2.6, 0.82], [3.1, 0.87], [3.35, 0.80], [3.7, 0.66]];
    shell(caseO, caseO.map(([x, r], k) => [x, r - (k ? 0.045 : 0.01)]), { fill: 0.15 }, 0.50); pipes([[0.42, 0.72, 2.6], [0.74, 0.69, 3.4], [1.16, 0.67, 2.3], [1.62, 0.74, 3.6], [1.82, 0.75, 2.5]]);
    // middle shaft: seven stages, high-pressure shaft: seven more
    drum([[-0.92, 0.2], [-0.92, 0.44], [0.40, 0.50], [0.40, 0.2]], mid, {}, 0.28); for (let k = 0; k < 7; k++) { const t = k / 6; row(mix(-0.84, 0.32, t), mix(0.44, 0.50, t), mix(0.725, 0.605, t), 37 + k * 5, 0.115, mid); }
    drum([[0.62, 0.2], [0.62, 0.38], [1.32, 0.44], [1.32, 0.2]], high, { fill: 0.15 }, 0.55); for (let k = 0; k < 7; k++) { const t = k / 6; row(mix(0.67, 1.27, t), mix(0.38, 0.44, t), mix(0.575, 0.525, t), 47 + k * 4, 0.066, high); }
    drum([[-1.2, 0.09], [3.15, 0.09]], low, { fill: 0.26 }, 0.6); drum([[0.38, 0.145], [2.36, 0.145]], mid, { fill: 0.22 }, 0.8); drum([[1.30, 0.21], [2.06, 0.21]], high, { fill: 0.18 }, 0.1);
    const chO = [[1.40, 0.47], [1.45, 0.575], [1.60, 0.605], [1.82, 0.58], [1.94, 0.53]], chI = [[1.40, 0.47], [1.45, 0.38], [1.60, 0.355], [1.82, 0.38], [1.94, 0.43]];
    add(new Mesh().lathe(chO, R0 - 0.2, R1 + 0.2, 80, 0.2, 0.8).lathe(chI, R0 - 0.2, R1 + 0.2, 80, 0.25, 0.8), { heat: 1, fill: 0.2 }); fire(1.66, 0.48, 0.2, 0.075);
    // six turbine wheels on three shafts: one, one and four
    drum([[1.99, 0.2], [1.99, 0.44], [2.13, 0.44], [2.13, 0.2]], high, { heat: 0.35, fill: 0.14 }, 0.45); row(2.06, 0.44, 0.63, 44, 0.13, high, { heat: 1.1 });
    drum([[2.22, 0.2], [2.22, 0.44], [2.37, 0.44], [2.37, 0.2]], mid, { heat: 0.22, fill: 0.15 }, 0.75); row(2.29, 0.44, 0.67, 46, 0.13, mid, { heat: 0.8 });
    drum([[2.47, 0.2], [2.47, 0.45], [3.18, 0.42], [3.18, 0.2]], low, { heat: 0.1 }, 0.5); [2.55, 2.73, 2.91, 3.09].forEach((x, k) => row(x, 0.45 - k * 0.008, [0.74, 0.78, 0.81, 0.81][k], 50, 0.12, low, { heat: 0.5 - k * 0.1 }));
    add(new Mesh().blades({ x: 3.34, r0: 0.42, r1: 0.76, n: 14, c0: 0.2, c1: 0.2, t0: 0.05, t1: 0.05, camber: 0.02, a0: R0, a1: R1, nu: 2, nv: 2, id: 0.3 }), { weight: 0.6, fill: 0.14, heat: 0.12 });
    add(new Mesh().lathe([[3.22, 0.42], [3.45, 0.40], [3.78, 0.27], [4.08, 0.09], [4.16, 0]], 0, TAU, 48, 0.55), { heat: 0.12, fill: 0.17 });
    return {
      parts, spin: [361, 942, 6.2, 4.4], cam: { c: [0.24, -0.08, 0], D: 12.0, yaw: -0.60, pit: 0.26, w: 7.9, h: 5.0 },
      air: [ // [x, inner, outer, heat]
        { share: 0.60, p: [[-4.2, 1.15, 1.65, 0], [-2.6, 0.80, 1.16, 0], [-0.8, 0.86, 1.20, 0], [1.1, 0.84, 1.24, 0], [5.4, 0.74, 1.08, 0]] },
        { share: 0.40, p: [[-4.2, 0.65, 1.12, 0], [-2.5, 0.46, 0.80, 0], [-0.9, 0.50, 0.70, 0], [0.4, 0.51, 0.59, 0.05], [0.65, 0.42, 0.56, 0.08], [1.35, 0.45, 0.52, 0.15], [1.65, 0.42, 0.54, 1], [2.06, 0.46, 0.61, 0.95], [3.2, 0.44, 0.78, 0.5], [3.7, 0.36, 0.62, 0.4], [5.4, 0.30, 0.56, 0.2]] }],
    };
  };
})();
