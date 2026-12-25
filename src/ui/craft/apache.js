// Boeing AH-64D Apache: the first helicopter. Its page entry, and a T700 as cutaway with the shafts that lead from it up to the rotor.
(() => {
  'use strict';
  const { pc } = PlaneKit, E = (s, k) => s.engines[k - 1], IDLE = 66, HELP = 44, FUEL = 17; // NG in percent: idle, below HELP it needs the starter

  // Three moves for each engine. The real power lever has the places Off, Idle and Fly, here they are two switches.
  const start = (k, de) => { const who = `Engine ${k}`, ng = s => E(s, k).n2, weak = s => { const e = E(s, k); return e.lit && !e.starter && !e.running && e.n2 < HELP; }; return [
    { do: `${who}: Start`, de: de[0], c: ['starter' + k], ready: s => { const e = E(s, k); return e.starter || e.lit || e.n2 < 40; }, busy: s => `${who}: still too fast for the starter, NG ${pc(ng(s))}.`, done: s => E(s, k).starter || E(s, k).lit, ask: `${who}: press Start. Air from the APU turns the core.` },
    { do: `${who}: Idle at ${FUEL} %`, de: de[1], c: ['fuel' + k], ready: s => ng(s) >= FUEL || E(s, k).lit, now: s => pc(ng(s)), bar: s => ng(s) / FUEL, busy: s => `${who}: the starter turns the core. Fuel goes in at ${FUEL} % NG, now ${pc(ng(s))}.`, done: s => E(s, k).fuel, ask: `${who}: power lever from Off to Idle. That opens the fuel.` },
    { do: `${who}: wait for idle`, de: de[2], oops: [`Drück *Start* bei Engine ${k} noch mal.`, 'Der Anlasser hat zu früh losgelassen. Das junge Feuer schafft es noch nicht allein und braucht noch etwas Anschub.'], ready: weak, want: s => weak(s) ? ['starter' + k] : [], ask: `${who}: the starter let go too early. Press Start again.`, done: s => E(s, k).running, now: s => pc(ng(s)), bar: s => ng(s) / IDLE,
      busy: s => { const e = E(s, k); return !e.lit ? `${who}: fuel is in, waiting for the flame.` : `${who}: ${e.starter ? 'burning, the starter still helps' : 'the starter has let go, it runs up by itself'}. NG ${pc(e.n2)} of ${IDLE} %.`; } },
  ]; };

  // seen from above: a thin ring for the circle the blades sweep, and two of the four blades, the other half is mirrored
  const disc = (() => { const R = 7.32, p = [], at = (r, a) => [r * Math.cos(a), r * Math.sin(a)], deg = Math.PI / 180; for (let a = 0; a <= 180; a += 6) p.push(at(R, a * deg)); for (let a = 180; a >= 0; a -= 5) { p.push(at(R - 0.09, a * deg)); if (a === 135 || a === 45) { const d = 0.27; p.push(at(R - 0.09, (a + 1) * deg), at(0.5, (a + d / 0.5 * 28) * deg), at(0.5, (a - d / 0.5 * 28) * deg), at(R - 0.09, (a - 1) * deg)); } } return p; })();

  Planes.apache = {
    name: 'Boeing AH-64D Apache', engine: '2 x General Electric T700-GE-701C, about 1,900 horsepower each', fact: 'The rotor turns less than five times a second, yet its tips do almost 800 km/h.',
    count: 2, sides: ['left', 'right'], pick: 0, auto: 'Start both engines', view: 'beside', quit: ['fly1', 'fly2'], flight: ['fly1', 'fly2'], offText: 'Power levers off.', off: ['The blades bite, it gets light on its wheels.', 'Nose down, and away past you.'], noPower: 'The starters have no air yet. The APU has to run first.', warmSet: { fuel1: 1, fuel2: 1, fly1: 1, fly2: 1 },
    views: [['beside', 'Beside it', [-0.5, -13.5]], ['under', 'Under the rotor', [2.6, -3.6]], ['front', 'In front', [15, -3.5]], ['behind', 'Behind', [-17, -7]], ['cockpit', 'Cockpit', [2.4, 0]]],
    groups: [
      { title: 'Aircraft', items: [{ c: 'apu', kind: 'toggle', label: 'APU', tip: 'Small turbine behind the rotor. Makes the air for the starters, electricity and oil pressure.' }, { c: 'stopper', kind: 'toggle', label: 'Rotor brake', tip: 'Stops the rotor sooner after shutdown. Bites only below 50 % and with both engines off.' }] },
      ...[1, 2].map(k => ({ title: `Engine ${k}, ${k === 1 ? 'left' : 'right'}`, items: [{ c: 'starter' + k, kind: 'push', label: 'Start', hold: 1, tip: 'Air from the APU turns the core. Lets go by itself at 52 % NG.' }, { c: 'fuel' + k, kind: 'guard', label: 'Idle', tip: 'Power lever from Off to Idle. Opens the fuel.' }, { c: 'fly' + k, kind: 'toggle', label: 'Fly', tip: 'Power lever from Idle to Fly. A governor now keeps the rotor at full speed.' }] })),
    ],
    levers: [{ c: 'throttle', label: 'Collective', main: 1 }], marks: [[0, 'Flat'], [1, 'Full']],
    side: [{ c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      { do: 'APU on', de: ['Leg den Schalter *APU* um.', 'Die APU ist eine kleine Turbine gleich hinter dem Rotor. Sie macht Druckluft und Strom, sonst kommen die beiden großen nicht in Gang. Sie selbst wird mit Öldruck aus einem Speicher angeworfen, wie ein Springteufel aus der Schachtel: vorher zusammengedrückt, jetzt losgelassen.'], c: ['apu'], done: (s, u) => u.apu || s.engines.every(e => e.running), ask: 'Switch on the APU. It makes the air that starts the engines.' },
      { do: 'APU: wait for full speed', de: ['Nichts drücken, nur zuhören.', 'Sie heult sich hoch und bleibt dann laut. Das stimmt so: Die kleine Turbine pfeift ungedämpft nach draußen, wie ein Föhn auf höchster Stufe direkt neben dem Ohr.'], ready: () => false, done: s => s.apu.ready || s.engines.every(e => e.running), now: s => pc(s.apu.n), bar: s => s.apu.n / 100, busy: s => `APU spooling up, ${pc(s.apu.n)}.` },
      ...start(1, [
        ['Drück *Start* bei Engine 1.', 'Druckluft von der APU bläst auf ein kleines Rad, und das dreht das linke Triebwerk an. Noch brennt nichts. Der Rotor steht auch noch still, obwohl sich innen schon alles dreht.'],
        [`Warte auf ${FUEL} %, dann *Idle* bei Engine 1 nach oben.`, 'Idle heißt Leerlauf. Im echten Cockpit schiebst du dafür einen Hebel von Off auf Idle, und das Kerosin fließt. Die Prozentzahl (NG) ist die Drehzahl im Inneren. Drückst du zu früh, fehlt Luft und es wird viel zu heiß, wie beim Grill, wenn jemand Spiritus nachkippt. Probier es ruhig aus.'],
        ['Nichts drücken, es läuft allein hoch.', 'Ein dumpfes Wuff, das Feuer brennt. Bei 52 % lässt der Anlasser los. Ab da hält es sich selbst in Gang, wie ein Kamin, in den du nicht mehr pusten musst.']]),
      { do: 'Listen: the rotor wakes up', de: ['Nichts drücken, hör auf das Wupp, Wupp.', 'Das ist das Besondere am Hubschrauber: Zwischen dem Feuer und dem Rotor gibt es keine feste Verbindung, nur heißen Wind. Er bläst auf ein zweites Rad, und das dreht die vier Blätter. Wie zwei Ventilatoren, die sich anschauen: Schaltest du einen ein, dreht sich der andere langsam mit. Jedes Wupp ist ein einzelnes Blatt.'], ready: () => false, done: s => s.rotor > 20 || E(s, 2).starter || E(s, 2).lit, now: s => pc(s.rotor), bar: s => s.rotor / 20, busy: s => s.rotor < 2 ? 'The hot gas pushes against a heavy rotor. In a moment the blades begin to move.' : `The blades move, one after the other goes past you. Rotor ${pc(s.rotor)}.` },
      ...start(2, [
        ['Drück *Start* bei Engine 2.', 'Jetzt das rechte. Beide arbeiten gleich für denselben Rotor. Fällt eins im Flug aus, kommt er trotzdem heim, wie ein Ruderboot mit zwei Leuten: Einer allein ist langsamer, aber er kommt an.'],
        [`Warte auf ${FUEL} %, dann *Idle* bei Engine 2 nach oben.`, 'Vorn saugt es die Luft durch eine enge Kurve. Sand und Staub sind zu schwer dafür, sie fliegen nach außen und landen in einem Abfallkanal. Genau wie das Wasser in der Salatschleuder.'],
        ['Nichts drücken, es läuft allein hoch.', 'Die Schläge rücken immer dichter zusammen, bis du sie nicht mehr zählen kannst. Wie ein Stock, den du immer schneller an einem Gartenzaun entlangziehst.']]),
      { do: 'Both power levers to Fly', de: ['Schalte *Fly* bei Engine 1 und bei Engine 2 ein.', 'Idle war nur zum Aufwärmen. Auf Fly übernimmt ein Regler. Er hält den Rotor von jetzt an immer gleich schnell, egal was du verlangst, wie ein Tempomat, der auch bergauf nicht langsamer wird.'], c: ['fly1', 'fly2'], done: (s, u) => !!(u.fly1 && u.fly2), ask: 'Both power levers to Fly. A governor takes over and brings the rotor to full speed.' },
      { do: 'Wait: rotor to 100 %', de: ['Nichts drücken, nur zuhören.', 'Knapp fünf Umdrehungen in der Sekunde mal vier Blätter, das sind 19 Schläge. Dazu knurrt es von hinten: der Heckrotor. Er hält den Schwanz fest, sonst würde sich der ganze Hubschrauber andersherum drehen als sein Rotor, wie du auf einem Bürostuhl, wenn du die Arme herumreißt.'], ready: () => false, done: s => s.rotor > 97, now: s => pc(s.rotor), bar: s => s.rotor / 100, busy: s => `The governor brings the rotor up, ${pc(s.rotor)}.` },
    ],
    then: [
      { do: 'APU off', de: ['Schalte *APU* wieder aus.', 'Strom und Öldruck macht jetzt der große Rotor nebenbei mit, über Zahnräder, wie der Dynamo am Fahrrad. Ohne das Pfeifen hörst du den Apache zum ersten Mal ganz allein.'], c: ['apu'], done: s => !s.apu.on },
      { do: 'Pull the collective', de: ['Schieb den Hebel *Collective*| rechts unten| nach oben. Die Pfeiltaste nach oben geht auch.', 'Das ist kein Gaspedal. Der Rotor dreht nicht schneller, sondern alle vier Blätter stellen sich schräger und packen mehr Luft. Wie deine Hand aus dem Autofenster: Flach gleitet sie durch, gekippt reißt es sie hoch. Ein echter Apache würde jetzt abheben. Hier bleibt er stehen, damit du in Ruhe zuhören kannst.'], main: 1, done: s => s.pitch > 0.8 },
      { do: 'Take-off or Fly-by', de: ['Drück *Take-off* oder *Fly-by*| links unten|.', 'Take-off: Er steigt senkrecht hoch, bleibt kurz in der Luft stehen, senkt die Nase und zieht an dir vorbei. Fly-by: Erst hörst du nur ein hartes Klatschen von vorn. Da trifft ein Blatt auf den Luftwirbel, den das Blatt davor hinterlassen hat, wie ein Motorboot, das über die Welle eines anderen knallt.'], act: 1 },
      { do: 'Shut down: lever down, Idle off', de: ['Hebel ganz nach unten, dann *Fly* und *Idle* aus. Oder einfach *Shut down* drücken.', 'Die Turbinen sind gleich still, der schwere Rotor läuft noch lange aus. Unter 50 % kannst du mit *Rotor brake* nachhelfen. Sie klemmt eine Scheibe ein, wie zwei Finger eine Münze, die auf dem Tisch kreiselt.'], main: 1, c: ['fuel1', 'fuel2'], end: 1 },
    ],
    idle: 'Rotor at full speed, blades flat. Pull the collective with the mouse or the arrow keys.',
    hear: s => {
      const lit = s.engines.some(e => e.lit), young = s.engines.some(e => e.lit && !e.running), nr = s.rotor;
      if (s.engines.some(e => e.hot > 0.3)) return 'Hot start: the fuel came before there was enough air. The exhaust roars and the temperature shoots up.';
      if (s.fly !== null) return 'First the slap from ahead, then the thump right above you, then the hiss of two turbines and the growl of the tail rotor.';
      if (s.motion !== 'stand' && s.slap > 0.45) return 'Blade slap: a blade cuts through the swirl the one before it left behind. Every cut is a short, hard crack.';
      if (s.motion === 'air') return 'The blades carry eight tonnes. Every beat is a push of air that you feel as much as you hear it.';
      if (s.stopper > 0.05) return 'The scrape is the rotor brake, two pads on a spinning disc.';
      if (young && nr < 5) return 'A dull whoomp, then a growl: the young flame. The rising whistle is the compressor.';
      if (s.engines.some(e => e.starter) && nr < 5) return 'The hiss is air from the APU, the rising whistle the compressor. The blades still stand.';
      if (nr > 5 && nr < 70) return lit ? 'Whop, whop: each blade by itself. Only hot gas turns the rotor, nothing solid connects it to the core.' : 'The rotor coasts. The beats fall apart into single blades again.';
      if (nr >= 70 && s.pitch > 0.45) return 'The blades bite: nineteen deep beats a second. The rotor turns no faster, it only takes more air.';
      if (nr >= 70 && s.view === 'cockpit') return 'The big gearbox sits right behind the seats. In here its whine is louder than both engines.';
      if (nr >= 70 && s.view === 'behind') return 'The growl is the tail rotor. Its four blades have uneven gaps, that makes it sound rough instead of whining.';
      if (nr >= 70) return 'Blades flat, they only slice the air: light beats, the whine of the gearbox, the hiss of two turbines.';
      if (lit) return 'Idle: compressor whistle from the front, a warm rush from the back. The rotor is about to move.';
      return s.apu.on ? 'The APU, a small and hoarse turbine behind the rotor. It makes the air and the power for the start.' : 'Cold and quiet. The long blades hang down a little.';
    },
    dials: [['NG', 'n2', 110, ' %', 102.2], ['Rotor', 'rotor', 120, ' %'], ['Torque', 'torque', 130, ' %'], ['TGT', 'egt', 950, ' °C']],
    // seen from above: sensor nose, two seats behind each other, cheeks, stub wing with a rocket pod and missiles, thin tail boom, tailplane
    body: [[5.35, 0], [5.3, 0.24], [5.0, 0.34], [4.75, 0.42], [4.2, 0.5], [3.3, 0.62], [2.9, 0.98], [0.9, 1.06], [0.1, 1.0], [-0.1, 1.3], [-0.1, 1.42], [0.75, 1.46], [0.85, 1.62], [0.75, 1.8], [-0.12, 1.84], [-0.14, 2.14], [0.5, 2.18], [0.5, 2.58], [-0.16, 2.62], [-0.2, 2.7], [-0.95, 2.7], [-1.0, 2.62], [-1.25, 2.58], [-1.25, 2.18], [-1.02, 2.14], [-1.05, 1.84], [-1.35, 1.8], [-1.35, 1.46], [-1.1, 1.42], [-1.15, 0.95], [-2.5, 0.72], [-3.4, 0.42], [-6.0, 0.30], [-8.5, 0.21], [-8.6, 1.7], [-9.35, 1.7], [-9.45, 0.19], [-9.8, 0.13], [-9.9, 0]],
    wing: { pivot: [0, 0], pts: disc, from: 0, to: 0 },
    pods: [-1.35, 1.35].map(y => ({ x: 0.9, y, w: 0.92, l: 3.0 })), box: [17.6, -19.6, 15.2], tail: null,
    pass: [260, 25, 60, 290], // fly-by: km/h, metres, slowest, fastest
    fly: 'Low over your head at 260 km/h, 25 m up. You hear the blades long before it is here.', speed: 0.9,
    away: { runway: [90, 20], reach: 640, size: 3.4, turn: 0.22 },
  };

  // --- T700: sand separator, five axial stages and a centrifugal one, one ring of fire, two turbines for itself and two for the rotor.
  // The shaft of the last two runs forward through everything, round two corners and up to the rotor. The rotor is drawn far too small, the real one is twelve times as wide as the engine is long.
  Models.apache = () => {
    const { CUT0, R0, R1 } = ModelKit, { PI, TAU, mix, M4, Mesh } = Geo, { parts, add, shell, row, drum, pipes, fire, low, high } = ModelKit.kit(), at = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)];
    const thin = (p, t) => p.map(([x, r], k) => [x, k ? r - t : r - 0.01]), still = (x, r0, r1, n, c, t = -0.4, o = {}) => add(new Mesh().blades({ x, r0, r1, n, c0: c, c1: c, t0: t, t1: t * 0.7, a0: R0, a1: R1, nu: 2, nv: 2, id: 0.2 }), Object.assign({ weight: 0.4, fill: 0.13 }, o));
    // sand separator: swirl vanes, a belly, and a lip that sends the clean air in and the sand out
    const belly = [[-3.12, 0.72], [-3.02, 0.78], [-2.72, 0.86], [-2.38, 1.02], [-2.05, 1.07], [-1.86, 1.05], [-1.80, 0.76]]; shell(belly, [[-3.12, 0.72], [-3.02, 0.70], [-2.72, 0.78], [-2.38, 0.94], [-2.05, 0.99], [-1.86, 0.97], [-1.80, 0.70]], { fill: 0.19 }, 0.12);
    const hub = [[-3.14, 0.16], [-3.06, 0.34], [-2.76, 0.48], [-2.46, 0.64], [-2.22, 0.68], [-1.98, 0.56], [-1.80, 0.43]]; shell(hub, thin(hub, 0.035), { fill: 0.17 }, 0.35);
    still(-2.80, 0.46, 0.80, 16, 0.30, 0.55, { fill: 0.2, weight: 0.7 }); const lip = [[-2.20, 0.815], [-2.10, 0.835], [-1.92, 0.77], [-1.80, 0.70]]; shell(lip, thin(lip, 0.03), { fill: 0.22 }, 0.6);
    const scroll = []; for (let k = 0; k <= 60; k++) scroll.push(at(-1.98, 1.05, R0 + (R1 - R0) * k / 60)); add(new Mesh().tube(scroll, 0.07, 0.7, 12, 0.13), { fill: 0.2 }); // collects the sand
    // its blower on top, and the pipe that throws the sand overboard
    const TOP = -0.62, up = (x, r) => M4.mul(M4.rotX(TOP), M4.move(x, r, 0)); add(new Mesh().lathe([[-0.16, 0], [-0.16, 0.22], [-0.08, 0.27], [0.10, 0.27], [0.16, 0.2], [0.16, 0]], 0, TAU, 32, 0.4).place(up(-1.72, 1.24)), { fill: 0.22, weight: 0.9 });
    add(new Mesh().tube([at(-1.72, 1.45, TOP - 0.06), at(-1.45, 1.52, TOP - 0.10), at(-1.0, 1.50, TOP - 0.12), at(-0.3, 1.36, TOP - 0.12), at(0.5, 1.22, TOP - 0.12), at(1.5, 1.12, TOP - 0.12)], 0.115, 0.55, 14), { fill: 0.2, weight: 0.9 });
    add(new Mesh().extrude([[0.92, -0.34], [0.92, 0.34], [1.22, 0.30], [1.22, -0.30]], -1.5, -0.62, 0.2).place(M4.rotX(TOP)), { fill: 0.2, weight: 0.9 }); // gearbox for pump, starter and generator
    add(new Mesh().lathe([[-0.60, 0], [-0.60, 0.16], [-0.30, 0.19], [-0.02, 0.19], [0.02, 0.12], [0.02, 0]], 0, TAU, 28, 0.7).place(M4.mul(M4.rotX(TOP - 0.24), M4.move(0.0, 1.12, 0))), { fill: 0.24, weight: 0.9 });

    // core
    const wall = [[-1.80, 0.70], [-1.72, 0.71], [-0.80, 0.62], [-0.64, 0.64], [-0.46, 0.84], [-0.34, 0.96], [-0.22, 1.0], [0.06, 1.0], [0.20, 0.90], [0.80, 0.86], [0.88, 0.80], [1.34, 0.80], [1.42, 0.86], [2.00, 0.90], [2.04, 0.96], [2.14, 0.96]]; shell(wall, thin(wall, 0.045), { fill: 0.15 }, 0.5);
    pipes([[-1.50, 0.75, 2.6], [-1.22, 0.73, 3.3], [0.42, 0.93, 3.0], [0.60, 0.92, 2.2], [1.10, 0.85, 3.4]]);
    drum([[-1.76, 0.14], [-1.76, 0.37], [-0.70, 0.45], [-0.70, 0.14]], high, {}, 0.35);
    for (let k = 0; k < 5; k++) { const t = k / 4; row(mix(-1.66, -0.84, t), mix(0.38, 0.44, t), mix(0.655, 0.565, t), [20, 24, 28, 30, 32][k], mix(0.13, 0.10, t), high); if (k < 4) still(mix(-1.56, -0.74, t), mix(0.39, 0.45, t), mix(0.65, 0.57, t), 30, 0.055); }
    // centrifugal stage: takes the air in at the front near the shaft and throws it outwards
    drum([[-0.64, 0.14], [-0.64, 0.42], [-0.48, 0.46], [-0.33, 0.58], [-0.25, 0.80], [-0.20, 0.80], [-0.20, 0.14]], high, { fill: 0.18 }, 0.3);
    const H = [[-0.62, 0.43], [-0.47, 0.47], [-0.33, 0.59], [-0.26, 0.79]], T = [[-0.62, 0.575], [-0.52, 0.60], [-0.43, 0.68], [-0.36, 0.79]], along = (c, t) => { const q = Math.min(2.999, t * 3), k = Math.floor(q); return [mix(c[k][0], c[k + 1][0], q - k), mix(c[k][1], c[k + 1][1], q - k)]; }, wheel = new Mesh();
    for (let b = 0; b < 26; b++) for (let k = 0; k <= 9; k++) { const t = k / 9, a = b / 26 * TAU + 0.34 * (1 - t) * (1 - t), n = [0, -Math.sin(a), Math.cos(a)], [x, r] = along(H, t), [y, q] = along(T, t); wheel.vert(at(x, r, a), n, 0.1 + b % 7 * 0.11, 0.5); wheel.vert(at(y, q, a), n, 0.1 + b % 7 * 0.11); if (k) { const v = wheel.n - 4; wheel.i.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } } add(wheel, { fill: 0.27, weight: 0.6, turn: high });
    still(-0.29, 0.82, 0.95, 26, 0.10, 1.2, { fill: 0.18, weight: 0.5 }); // guides the air round the corner
    const out = [[0.00, 0.70], [0.08, 0.79], [0.28, 0.82], [0.58, 0.76], [0.74, 0.66]], inn = [[0.00, 0.70], [0.08, 0.53], [0.28, 0.47], [0.58, 0.48], [0.74, 0.50]]; add(new Mesh().lathe(out, R0 - 0.2, R1 + 0.2, 80, 0.2, 0.8).lathe(inn, R0 - 0.2, R1 + 0.2, 80, 0.25, 0.8), { heat: 1, fill: 0.2 }); fire(0.30, 0.645, 0.20, 0.09);
    const jets = new Mesh(); for (let k = 0; k < 9; k++) { const a = R0 + 0.12 + k * 0.5; if (a < R1) jets.tube([at(-0.06, 1.06, a), at(-0.02, 0.92, a), at(0.06, 0.74, a)], 0.024, 0.3 + k % 2 * 0.3, 7); } add(jets, { fill: 0.28, weight: 0.6 });
    // two hot stages for the compressor, a gap, two for the rotor: only gas connects the pairs
    still(0.80, 0.50, 0.70, 26, 0.09, 0.8, { heat: 1.1 }); drum([[0.84, 0.14], [0.84, 0.475], [1.28, 0.475], [1.28, 0.14]], high, { heat: 0.35, fill: 0.14 }, 0.45); row(0.93, 0.475, 0.70, 38, 0.12, high, { heat: 1.1 }); row(1.19, 0.475, 0.72, 38, 0.12, high, { heat: 0.8 });
    still(1.42, 0.47, 0.78, 26, 0.10, 0.7, { heat: 0.5 }); drum([[1.50, 0.12], [1.50, 0.46], [1.98, 0.44], [1.98, 0.12]], low, { heat: 0.12, fill: 0.16 }, 0.5); row(1.60, 0.46, 0.79, 42, 0.13, low, { heat: 0.55 }); row(1.88, 0.445, 0.82, 42, 0.13, low, { heat: 0.4 });
    add(new Mesh().lathe([[2.06, 0.42], [2.30, 0.38], [2.62, 0.22], [2.86, 0.06], [2.90, 0]], 0, TAU, 48, 0.55), { heat: 0.12, fill: 0.17 }); still(2.26, 0.38, 0.84, 5, 0.34, 0, { heat: 0.12, weight: 0.8 });
    const pipe = [[2.14, 0.96], [2.24, 0.90], [2.6, 0.92], [3.15, 1.0]]; shell(pipe, thin(pipe, 0.035), { fill: 0.16, warm: v => 0.07 * v.heat }, 0.3);

    // the way of the power: shaft forward, bevel gears in the nose, across to the main gearbox and up
    drum([[-4.02, 0], [-4.02, 0.078], [1.9, 0.078]], low, { fill: 0.27 }, 0.6);
    const NOSE = -3.92, nose = [[-4.42, 0.10], [-4.38, 0.34], [-4.20, 0.44], [-3.62, 0.44], [-3.46, 0.34], [-3.40, 0.14]]; shell(nose, thin(nose, 0.035), { fill: 0.18 }, 0.4); drum([[-3.86, 0.08], [-3.86, 0.10], [-3.66, 0.22], [-3.60, 0.22], [-3.60, 0.08]], low, { fill: 0.26 }, 0.8);
    let angle = PI / 4, clock = 0; const spin = v => { const now = performance.now(), dt = Math.min(0.05, (now - clock) / 1000), w = 30.3 * v.rev / 0.04; clock = now; angle += dt * 4.4 * Math.log(1 + w / 1.2) / Math.log(1 + 30.3 / 1.2); return angle; }; // true speed while it is slow, slower than life when the eye could not follow
    const MX = -1.35, MZ = -2.15, dir = [MX - NOSE, 0.42, MZ], L = Math.hypot(...dir), across = M4.mul(M4.move(NOSE, 0, 0), M4.mul(M4.rotY(Math.atan2(-dir[2], dir[0])), M4.rotZ(Math.asin(dir[1] / L)))), rolling = v => M4.mul(across, M4.rotX(angle * 3));
    const link = new Mesh().lathe([[0.12, 0], [0.12, 0.23], [0.18, 0.23], [0.30, 0.09], [L, 0.09]], 0, TAU, 28, 0.35); for (const x of [0.62, L - 0.75]) { link.lathe([[x, 0.09], [x, 0.17], [x + 0.07, 0.17], [x + 0.07, 0.09]], 0, TAU, 28, 0.6); for (let k = 0; k < 6; k++) { const from = link.n; link.lathe([[x - 0.03, 0], [x - 0.03, 0.026], [x, 0.026]], 0, TAU, 8, 0.9).place(M4.move(0, 0.13 * Math.cos(k / 6 * TAU), 0.13 * Math.sin(k / 6 * TAU)), from); } } add(link, { fill: 0.27, turn: rolling });
    const post = M4.mul(M4.move(MX, 0, MZ), M4.rotZ(PI / 2)), RY = 2.62; // from here on x points up
    add(new Mesh().lathe([[-0.9, 0], [-0.9, 0.55], [-0.75, 0.70], [0.55, 0.74], [0.62, 0.82], [0.74, 0.82], [0.80, 0.70], [1.10, 0.52], [1.30, 0.32], [1.95, 0.24], [1.95, 0]], 0, TAU, 60, 0.25).place(post), { fill: 0.16 });
    const ribs = new Mesh(); for (let k = 0; k < 12; k++) { const from = ribs.n; ribs.extrude([[0.70, -0.02], [0.70, 0.02], [0.50, 0.02], [0.50, -0.02]], 0.80, 1.06, 0.6).place(M4.rotX(k / 12 * TAU), from); } add(ribs.place(post), { fill: 0.2, weight: 0.7 });
    const turning = v => M4.mul(post, M4.rotX(spin(v))), mast = new Mesh().lathe([[1.9, 0.14], [RY + 0.20, 0.14], [RY + 0.26, 0.09], [RY + 0.26, 0]], 0, TAU, 24, 0.4).lathe([[2.06, 0.14], [2.06, 0.36], [2.14, 0.38], [2.20, 0.36], [2.20, 0.14]], 0, TAU, 36, 0.7).lathe([[RY - 0.11, 0.14], [RY - 0.11, 0.34], [RY + 0.11, 0.34], [RY + 0.11, 0.14]], 0, TAU, 36, 0.55);
    for (let k = 0; k < 4; k++) { const from = mast.n; mast.lathe([[0.30, 0.10], [0.62, 0.10], [0.66, 0.075], [0.92, 0.075]], 0, TAU, 14, 0.8).place(M4.mul(M4.move(RY, 0, 0), M4.mul(M4.rotX(k / 4 * TAU), M4.rotZ(PI / 2))), from); const a = (k + 0.5) / 4 * TAU + 0.36, b = k / 4 * TAU + 0.62; mast.tube([at(2.16, 0.33, a - 0.36), at(RY - 0.02, 0.44, b - 0.3)], 0.026, 0.9, 7); } // hub, four arms, and the rods that tilt the blades
    add(mast, { fill: 0.25, turn: turning });
    add(new Mesh().blades({ x: RY, r0: 0.86, r1: 2.90, n: 4, c0: 0.25, c1: 0.25, t0: PI / 2 - 0.20, t1: PI / 2 - 0.05, camber: 0.05, nu: 4, nv: 14, id: 0.2, tip: 1.6 }).place(M4.rotX(-PI / 4)), { fill: 0.21, turn: v => M4.mul(post, M4.rotX(angle)) }); // blades() starts half a gap further on

    return {
      parts, spin: [348, 745, 5.0, 4.4], cam: { c: [-0.75, 0.86, 0], D: 12.6, yaw: -0.56, pit: 0.25, w: 8.6, h: 5.0 },
      air: [ // [x, inner, outer, heat]: the sandy outer part turns off into the scroll, the clean part goes through the engine
        { share: 0.16, p: [[-5.3, 0.70, 0.95, 0], [-3.9, 0.60, 0.78, 0], [-3.1, 0.58, 0.69, 0], [-2.72, 0.66, 0.77, 0], [-2.36, 0.84, 0.93, 0], [-2.08, 0.88, 0.98, 0], [-1.88, 0.90, 0.96, 0]] },
        { share: 0.84, p: [[-5.3, 0.50, 0.90, 0], [-3.9, 0.46, 0.76, 0], [-3.1, 0.36, 0.68, 0], [-2.72, 0.50, 0.74, 0], [-2.32, 0.69, 0.82, 0], [-1.98, 0.59, 0.72, 0], [-1.72, 0.41, 0.65, 0], [-0.76, 0.46, 0.56, 0.05], [-0.50, 0.49, 0.60, 0.05], [-0.28, 0.78, 0.84, 0.1], [-0.12, 0.84, 0.94, 0.1], [0.05, 0.60, 0.80, 0.4], [0.30, 0.52, 0.76, 1], [0.78, 0.51, 0.68, 0.95], [1.20, 0.48, 0.71, 0.75], [1.90, 0.45, 0.80, 0.5], [2.35, 0.42, 0.84, 0.42], [3.15, 0.12, 0.92, 0.35], [6.2, 0.15, 1.05, 0.18]] }],
    };
  };
})();
